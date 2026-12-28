// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React, { StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const act = (React as any).act as (cb: () => unknown) => Promise<void>;

const mocks = vi.hoisted(() => ({
  mailboxes: vi.fn(),
  emails: vi.fn(),
  email: vi.fn(),
  markRead: vi.fn(),
  setSpam: vi.fn(),
}));

vi.mock("nookies", () => ({ parseCookies: () => ({ access_token: "t" }) }));
// Next keeps useSearchParams in step with history.pushState; this does the same.
vi.mock("next/navigation", async () => {
  const { useSyncExternalStore } = await import("react");
  const subscribe = (notify: () => void) => {
    window.addEventListener("popstate", notify);
    window.addEventListener("test:navigate", notify);
    return () => {
      window.removeEventListener("popstate", notify);
      window.removeEventListener("test:navigate", notify);
    };
  };
  const router = { replace: vi.fn(), push: vi.fn() };
  return {
    useRouter: () => router,
    usePathname: () => "/inbox",
    useParams: () => ({}),
    useSearchParams: () =>
      new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search)),
  };
});
vi.mock("../../layouts/dashboardLayout", () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("../../services/admin/user", () => ({
  GetUser: async () => ({ id: "u1", role: "admin", TOTPenable: true, partner: {} }),
}));
vi.mock("../../services/announcement", async (original) => ({
  ...(await original<object>()),
  GetAnnouncementService: async () => null,
}));
vi.mock("../../services/admin/inbox", () => ({
  ListMailboxesService: mocks.mailboxes,
  ListInboundEmailsService: mocks.emails,
  GetInboundEmailService: mocks.email,
  MarkEmailReadService: mocks.markRead,
  SetEmailSpamService: mocks.setSpam,
  EnableMailService: vi.fn(),
}));

import InboxPage from "../../app/inbox/page";

const mailbox = (
  id: string,
  localPart: string,
  unreadCount: number,
  lastReceivedAt: string,
  unreadSpamCount = 0,
) => ({
  id,
  localPart,
  label: null,
  unreadCount,
  unreadSpamCount,
  lastReceivedAt,
});
const row = (id: string, subject: string) => ({
  id,
  subject,
  createAt: "2026-12-01T08:00:00.000Z",
  fromAddress: `${id}@example.com`,
  fromName: null,
  isRead: false,
  sizeBytes: 1,
});

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.stubGlobal("CSS", { escape: (value: string) => value });
  vi.stubGlobal("matchMedia", () => ({ addEventListener() {}, removeEventListener() {} }));
  for (const method of ["pushState", "replaceState"] as const) {
    const original = History.prototype[method];
    vi.spyOn(window.history, method).mockImplementation((...args) => {
      original.apply(window.history, args);
      window.dispatchEvent(new Event("test:navigate"));
    });
  }
  History.prototype.replaceState.call(window.history, null, "", "/inbox");
  mocks.mailboxes.mockReset().mockResolvedValue({
    domains: [
      { domainId: "d1", domainName: "old.example", mailboxes: [mailbox("m1", "info", 0, "2026-01-01")] },
      {
        domainId: "d2",
        domainName: "new.example",
        mailboxes: [mailbox("m2", "hello", 2, "2026-12-01", 4), mailbox("m3", "sales", 0, "2026-02-01")],
      },
    ],
  });
  mocks.emails.mockReset().mockResolvedValue({
    data: [row("e1", "First"), row("e2", "Second")],
    meta: { total: 45, lastPage: 3, currentPage: 1, prev: null, next: 2 },
  });
  mocks.email.mockReset().mockImplementation(async (id: string) => ({
    ...row(id, `Subject ${id}`),
    toAddress: "hello@new.example",
    localPart: "hello",
    textBody: "Plain body",
    htmlBody: null,
    attachments: [],
  }));
  mocks.markRead.mockReset().mockResolvedValue({});
  mocks.setSpam.mockReset().mockResolvedValue({});
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const settle = (ms = 0) => act(() => new Promise((done) => setTimeout(done, ms)));

async function open(url = "/inbox") {
  History.prototype.replaceState.call(window.history, null, "", url);
  await act(() =>
    root.render(
      React.createElement(
        StrictMode,
        null,
        React.createElement(
          QueryClientProvider,
          { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
          React.createElement(InboxPage),
        ),
      ),
    ),
  );
  for (let i = 0; i < 5; i++) await settle();
}

const button = (text: string, scope: ParentNode = document) =>
  Array.from(scope.querySelectorAll<HTMLElement>("button")).find(
    (el) => el.getAttribute("aria-label") === text || el.textContent?.includes(text),
  )!;

async function click(el: HTMLElement) {
  await act(() => el.click());
  await settle(20);
  await settle();
}

describe("inbox page", () => {
  it("starts in the mailbox with the newest mail and opens its domain", async () => {
    await open();
    expect(window.location.search).toBe("?mailbox=m2");
    expect(mocks.emails).toHaveBeenCalledWith({ mailboxId: "m2", folder: "inbox", page: 1, limit: 20 });
    const nav = host.querySelector("nav")!;
    expect(button("hello", nav).getAttribute("aria-current")).toBe("true");
    expect(button("info", nav)).toBeUndefined();
  });

  it("opens an email, marks it read, and closes it with one Back after switching emails", async () => {
    await open("/inbox?mailbox=m2");
    await click(button("First"));
    expect(window.location.search).toBe("?mailbox=m2&email=e1");
    expect(host.querySelector("article")?.textContent).toContain("Plain body");
    expect(mocks.markRead).toHaveBeenCalledWith("e1");
    await click(button("Second"));
    expect(window.location.search).toBe("?mailbox=m2&email=e2");
    await act(() => window.history.back());
    await settle(30);
    expect(window.location.search).toBe("?mailbox=m2");
    expect(host.querySelector("article")).toBeNull();
    expect(document.activeElement?.getAttribute("data-email-id")).toBe("e2");
  });

  it("closes an email opened from a link without leaving the inbox", async () => {
    await open("/inbox?mailbox=m2&page=2&email=e1");
    await click(button("Messages"));
    expect(window.location.search).toBe("?mailbox=m2&page=2");
  });

  it("changes page and shows the range", async () => {
    await open("/inbox?mailbox=m2");
    expect(host.textContent).toContain("1–2 of 45");
    await click(button("Next page"));
    expect(mocks.emails).toHaveBeenLastCalledWith({ mailboxId: "m2", folder: "inbox", page: 2, limit: 20 });
    expect(host.textContent).toContain("21–22 of 45");
  });

  it("picks a mailbox from the drawer and closes it", async () => {
    await open("/inbox?mailbox=m2");
    await click(button("Choose mailbox"));
    await click(button("sales", document.querySelector('[role="dialog"]')!));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(window.location.search).toBe("?mailbox=m3");
  });

  it("reports a failed list instead of an empty mailbox, and retries", async () => {
    mocks.emails.mockRejectedValueOnce(new Error("offline"));
    await open("/inbox?mailbox=m2");
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Couldn't load messages");
    expect(host.textContent).not.toContain("No messages yet");
    await click(button("Retry"));
    expect(host.textContent).toContain("First");
  });

  it("explains how to start when there are no mailboxes", async () => {
    mocks.mailboxes.mockResolvedValue({ domains: [] });
    await open();
    expect(host.textContent).toContain("Enable mail on a domain");
    expect(mocks.emails).not.toHaveBeenCalled();
  });

  it("keeps an email's own styles out of the dashboard", async () => {
    mocks.email.mockResolvedValue({
      ...row("e1", "Styled"),
      toAddress: "hello@new.example",
      localPart: "hello",
      textBody: null,
      htmlBody:
        "<p>Hi</p><style>button{display:none}</style><script>alert(1)</script><a href='https://a.example'>x</a>",
      attachments: [],
    });
    await open("/inbox?mailbox=m2&email=e1");
    const article = host.querySelector("article")!;
    const shadow = Array.from(article.querySelectorAll("div")).find((el) => el.shadowRoot)!.shadowRoot!;
    expect(shadow.textContent).toContain("Hi");
    expect(shadow.querySelector("script")).toBeNull();
    expect(shadow.querySelector("a")?.getAttribute("target")).toBe("_blank");
    expect(host.querySelector("style")).toBeNull();
  });
});

describe("spam folder", () => {
  const SCAM_HTML =
    '<style>p{color:red}</style><h1 style="color:red">Update your payment method</h1>' +
    '<a href="https://script.google.com/x"><img src="https://img.example/logo.png">Pay</a>' +
    '<img src="https://script.google.com/x?open=1" width="1" height="1">';
  const detail = (over: object = {}) => ({
    ...row("e1", "Act now"),
    fromAddress: "billing@openai.com",
    toAddress: "hello@new.example",
    localPart: "hello",
    textBody: null,
    htmlBody: SCAM_HTML,
    isSpam: true,
    spamReasons: ["listed_link_host", "a_newer_code"],
    attachments: [
      {
        id: "a1",
        filename: "invoice.pdf",
        contentType: "application/pdf",
        sizeBytes: 3,
        downloadUrl: "https://files.example/invoice.pdf",
      },
    ],
    ...over,
  });
  const folders = () => host.querySelector('[role="group"][aria-label="Folder"]')!;
  const paper = () =>
    Array.from(host.querySelectorAll("article div")).find((el) => el.shadowRoot)!.shadowRoot!;
  const expectNothingLoads = () => {
    expect(paper().textContent).toContain("Update your payment method");
    expect(paper().querySelector("img, style, a, [href], [src], [style]")).toBeNull();
    expect(host.querySelector("article a, article [href], article [src]")).toBeNull();
  };

  it("switches folder through the URL and shows the unread spam count", async () => {
    await open("/inbox?mailbox=m2&page=2&email=e1");
    expect(button("Inbox", folders()).getAttribute("aria-pressed")).toBe("true");
    expect(button("Spam", folders()).textContent).toContain("4 unread");
    await click(button("Spam", folders()));
    expect(window.location.search).toBe("?mailbox=m2&folder=spam");
    expect(mocks.emails).toHaveBeenLastCalledWith({ mailboxId: "m2", folder: "spam", page: 1, limit: 20 });
    await click(button("Next page"));
    expect(window.location.search).toBe("?mailbox=m2&folder=spam&page=2");
    await click(button("Inbox", folders()));
    expect(window.location.search).toBe("?mailbox=m2");
  });

  it("returns to the inbox when the mailbox changes", async () => {
    await open("/inbox?mailbox=m2&folder=spam");
    await click(button("sales", host.querySelector("nav")!));
    expect(window.location.search).toBe("?mailbox=m3");
  });

  it("says so when there is no spam", async () => {
    mocks.emails.mockResolvedValue({
      data: [],
      meta: { total: 0, lastPage: 1, currentPage: 1, prev: null, next: null },
    });
    await open("/inbox?mailbox=m3&folder=spam");
    expect(host.textContent).toContain("No spam");
  });

  it("shows spam as text only, with the reasons in plain words", async () => {
    mocks.email.mockResolvedValue(detail());
    await open("/inbox?mailbox=m2&folder=spam&email=e1");
    expectNothingLoads();
    const banner = host.querySelector('section[aria-label="Spam"]')!;
    expect(banner.textContent).toContain("scammers often use");
    expect(banner.querySelectorAll("li")).toHaveLength(1);
    expect(host.querySelector("article")!.textContent).toContain("invoice.pdf");
  });

  it("is just as strict when spam is opened from an inbox link", async () => {
    mocks.email.mockResolvedValue(detail());
    await open("/inbox?mailbox=m2&email=e1");
    expectNothingLoads();
  });

  it("releases spam without ever showing it as normal mail, then closes it", async () => {
    mocks.email.mockResolvedValue(detail());
    await open("/inbox?mailbox=m2&folder=spam");
    await click(button("First"));
    expect(window.location.search).toBe("?mailbox=m2&folder=spam&email=e1");

    // Every state the email passes through, not only the last one.
    const images: number[] = [];
    const article = host.querySelector("article")!;
    const watcher = new MutationObserver(() => images.push(paper().querySelectorAll("img").length));
    watcher.observe(article, { subtree: true, childList: true, attributes: true });
    watcher.observe(paper(), { subtree: true, childList: true });
    vi.spyOn(window.history, "back").mockImplementation(() => {}); // Back is slow in real browsers
    const listCalls = mocks.emails.mock.calls.length;

    await click(button("Not spam"));
    expect(mocks.setSpam).toHaveBeenCalledWith({ emailId: "e1", isSpam: false });
    expectNothingLoads();
    expect(images.every((count) => count === 0)).toBe(true);
    expect((button("Not spam") as HTMLButtonElement).disabled).toBe(true);
    expect(mocks.emails.mock.calls.length).toBeGreaterThan(listCalls);
    expect(window.history.back).toHaveBeenCalledTimes(1);
    watcher.disconnect();

    vi.mocked(window.history.back).mockRestore();
    await act(() => window.history.back());
    await settle(30);
    expect(window.location.search).toBe("?mailbox=m2&folder=spam");
    expect(host.querySelector("article")).toBeNull();
  });

  it("marks an inbox email as spam, closes it, and reopens it as spam", async () => {
    // isSpam is not set on mail stored before the filter: it is ordinary inbox mail.
    mocks.email.mockResolvedValue(detail({ isSpam: undefined, spamReasons: undefined }));
    await open("/inbox?mailbox=m2&email=e1");
    expect(host.querySelector('section[aria-label="Spam"]')).toBeNull();
    expect(paper().querySelector("img")).not.toBeNull();
    expect(host.querySelector("article a")?.getAttribute("href")).toBe("https://files.example/invoice.pdf");

    await click(button("Mark as spam"));
    expect(mocks.setSpam).toHaveBeenCalledWith({ emailId: "e1", isSpam: true });
    expect(window.location.search).toBe("?mailbox=m2");
    expect(host.querySelector("article")).toBeNull();

    // The refetch never answers, so this is the copy the browser already had.
    mocks.email.mockReturnValue(new Promise(() => {}));
    await click(button("First"));
    expectNothingLoads();
    expect(button("Not spam")).toBeDefined();
  });

  it("keeps the email open and says so when moving it fails", async () => {
    mocks.email.mockResolvedValue(detail());
    mocks.setSpam.mockRejectedValueOnce(new Error("offline"));
    await open("/inbox?mailbox=m2&folder=spam&email=e1");
    await click(button("Not spam"));
    expect(host.querySelector('article [role="alert"]')?.textContent).toContain("Couldn't move this email");
    expect(window.location.search).toBe("?mailbox=m2&folder=spam&email=e1");
    expect((button("Not spam") as HTMLButtonElement).disabled).toBe(false);
    expectNothingLoads();
  });
});
