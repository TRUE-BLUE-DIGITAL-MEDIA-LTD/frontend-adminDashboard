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
  EnableMailService: vi.fn(),
}));

import InboxPage from "../../app/inbox/page";

const mailbox = (id: string, localPart: string, unreadCount: number, lastReceivedAt: string) => ({
  id,
  localPart,
  label: null,
  unreadCount,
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
        mailboxes: [mailbox("m2", "hello", 2, "2026-12-01"), mailbox("m3", "sales", 0, "2026-02-01")],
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
    expect(mocks.emails).toHaveBeenCalledWith({ mailboxId: "m2", page: 1, limit: 20 });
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
    expect(mocks.emails).toHaveBeenLastCalledWith({ mailboxId: "m2", page: 2, limit: 20 });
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
