// "Contact developer" chat (tawk.to). Nothing from Tawk is loaded until the first
// openDeveloperChat call, and the launcher bubble stays hidden at all times.
import type { User } from "../models";

const TAWK_TO_PROPERTY_ID = "65547c8d958be55aeaafc283";
const TAWK_TO_WIDGET_ID = "1hf90d2im";
const SCRIPT_SRC = `https://embed.tawk.to/${TAWK_TO_PROPERTY_ID}/${TAWK_TO_WIDGET_ID}`;
const OWNER_KEY = "oxy-chat-owner"; // the user the stored chat identity belongs to
const LOAD_TIMEOUT_MS = 15000;
const RESTART_TIMEOUT_MS = 3000;

export type ChatUser = Pick<User, "id" | "name" | "email" | "role" | "provider">;

let loading: Promise<void> | null = null;
let ready = false;
let shutDown = false;
let onRestarted: (() => void) | null = null;
let generation = 0; // bumped on sign out so a slow open cannot show up afterwards

const hide = () => window.Tawk_API?.hideWidget?.();

function removeEmbed() {
  document
    .querySelectorAll('script[src*="embed.tawk.to"]')
    .forEach((script) => script.remove());
  const w = window as any;
  delete w.$_Tawk; // the embed skips initialising while this is left over
  // A download that was only slow may still arrive: keep its bubble hidden.
  w.Tawk_API = { onBeforeLoad: hide, onLoad: hide };
}

function load(): Promise<void> {
  if (ready) return Promise.resolve();
  if (loading) return loading;

  loading = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      clearTimeout(timer);
      removeEmbed();
      loading = null;
      reject(new Error("The chat could not be loaded"));
    };
    // The embed script "loading" says nothing about the widget, which is fetched
    // by a second script, so only onLoad counts as success.
    const timer = setTimeout(fail, LOAD_TIMEOUT_MS);

    window.Tawk_API = {
      onBeforeLoad: hide,
      onLoad: () => {
        clearTimeout(timer);
        hide();
        ready = true;
        onRestarted?.();
        resolve();
      },
      onChatMinimized: hide,
    } as unknown as Window["Tawk_API"];
    window.Tawk_LoadStart = new Date();

    script.async = true;
    script.src = SCRIPT_SRC;
    script.charset = "UTF-8";
    script.setAttribute("crossorigin", "*");
    script.onerror = fail;
    document.body.appendChild(script);
  });
  return loading;
}

// Reconnects after endDeveloperChat; a loaded widget cannot be injected again.
function restart(): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      onRestarted = null;
      shutDown = false;
      resolve();
    };
    const timer = setTimeout(done, RESTART_TIMEOUT_MS);
    onRestarted = done;
    window.Tawk_API.start({ showWidget: false });
  });
}

// Tawk remembers a visitor in cookies and web storage; drop them all.
function forgetVisitor() {
  const isTawk = (name: string) => /^(twk_|tawk)/i.test(name);
  const labels = window.location.hostname.split(".");
  const domains = [""];
  for (let i = 0; i < labels.length - 1; i++) {
    const domain = labels.slice(i).join(".");
    domains.push(`; domain=${domain}`, `; domain=.${domain}`);
  }
  document.cookie
    .split(";")
    .map((cookie) => cookie.split("=")[0].trim())
    .filter(isTawk)
    .forEach((name) => {
      domains.forEach((domain) => {
        document.cookie = `${name}=; Max-Age=0; path=/${domain}`;
      });
    });
  for (const storage of [window.localStorage, window.sessionStorage]) {
    Object.keys(storage)
      .filter(isTawk)
      .forEach((key) => storage.removeItem(key));
  }
}

/**
 * Ends the chat and forgets the visitor. Call on sign out. Returns true when the
 * widget is in this page, where only a full page load removes it completely.
 */
export function endDeveloperChat(): boolean {
  if (typeof window === "undefined") return false;
  generation++;
  const inPage = ready || loading !== null;
  if (ready && !shutDown) {
    window.Tawk_API.endChat?.();
    hide();
    window.Tawk_API.shutdown?.();
    shutDown = true;
  }
  forgetVisitor();
  return inPage;
}

/** Ends a chat that belongs to someone other than the user now signed in. */
export function syncDeveloperChatUser(userId: string): void {
  if (typeof window === "undefined" || (!ready && !loading)) return;
  if (window.localStorage.getItem(OWNER_KEY) !== userId) endDeveloperChat();
}

/** Loads the chat if needed and opens it for this user. Rejects if it cannot load. */
export async function openDeveloperChat(user: ChatUser): Promise<void> {
  if (typeof window === "undefined") return;
  const owner = window.localStorage.getItem(OWNER_KEY);
  if (owner && owner !== user.id) endDeveloperChat();
  window.localStorage.setItem(OWNER_KEY, user.id);

  const requested = generation;
  await load();
  if (requested === generation && shutDown) await restart();
  if (requested !== generation) {
    hide();
    return;
  }

  window.Tawk_API.setAttributes(
    {
      name: `${user.name} `,
      email: user.email,
      userid: user.id,
      phone: user.role,
      provider: user.provider,
    },
    (error) => {
      if (error) console.error("Tawk setAttributes Error:", error);
    },
  );
  window.Tawk_API.showWidget();
  window.Tawk_API.maximize();
}
