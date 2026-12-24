"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { destroyCookie, parseCookies } from "nookies";
import React, { useEffect, useRef, useState } from "react";
import { BiCaretDown, BiCaretUp } from "react-icons/bi";
import { BsChatDots, BsPlusCircleFill } from "react-icons/bs";
import { FaWallet } from "react-icons/fa6";
import { IoMenu } from "react-icons/io5";
import { useGetTimezone, useGetUser, useSetTimezone } from "../../react-query";
import { timezones } from "../../data/timezones";
import { GetImpersonateUser } from "../../services/admin/user";
import ImpersonateNavBar from "./impersonateNavBar";
import ThemeToggle from "../common/ThemeToggle";
import Image from "next/image";
import { endDeveloperChat, openDeveloperChat } from "../../services/tawk";

function DashboardNavbar({
  setTriggerSidebar,
}: {
  setTriggerSidebar: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [triggerAccountMenu, setTriggerAccountMenu] = useState(false);
  const user = useGetUser();
  const { data: timezone } = useGetTimezone();
  const setTimezone = useSetTimezone();
  const impersonateUser = useQuery({
    queryKey: ["user-impersonate"],
    queryFn: () => {
      const cookies = parseCookies();
      const impersonate_access_token = cookies.impersonate_access_token;
      if (!impersonate_access_token) return null;
      return GetImpersonateUser({ impersonate_access_token });
    },
  });
  const points = user.data?.oxyclick_points ?? 0;
  const holdingPoints = user.data?.pending_points ?? 0;
  const accountRef = useRef<HTMLLIElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [chatState, setChatState] = useState<"idle" | "opening" | "failed">(
    "idle",
  );

  useEffect(() => {
    if (!triggerAccountMenu) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) {
        setTriggerAccountMenu(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setTriggerAccountMenu(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [triggerAccountMenu]);

  const contactDeveloper = async () => {
    if (!user.data) return;
    setChatState("opening");
    try {
      await openDeveloperChat(user.data);
      setChatState("idle");
      setTriggerAccountMenu(false);
    } catch (err) {
      console.log(err);
      setChatState("failed");
    }
  };

  const signOut = () => {
    const chatInPage = endDeveloperChat();
    destroyCookie(null, "access_token", { path: "/" });
    // Otherwise the next person on this browser could switch back to the admin.
    destroyCookie(null, "impersonate_access_token", { path: "/" });
    queryClient.removeQueries();

    // Only a full page load removes a loaded chat widget completely.
    if (chatInPage) {
      window.location.assign("/auth/sign-in");
      return;
    }
    router.push("/auth/sign-in");
  };
  return (
    <nav className="sticky top-0 z-50 flex h-14 w-full items-center justify-between border-b border-line bg-surface pl-4 font-Poppins md:h-16 md:pl-5">
      <div className="flex items-center justify-center gap-2">
        <button
          onClick={() => {
            setTriggerSidebar((prev) => {
              return !prev;
            });
          }}
          className="flex h-10 w-10 shrink-0 items-center justify-center text-3xl text-fg transition hover:text-main-color md:text-4xl"
        >
          <IoMenu invaild-click-outside="true" />
        </button>

        <Link
          href="/"
          className="relative ml-2 hidden h-9 w-20 overflow-hidden rounded-full bg-white md:block md:h-10 md:w-40" // logo needs a white pill in both themes — theme-audit-ignore
        >
          <Image
            src="/faviconFull.png"
            fill
            className="object-contain"
            alt="favicon"
          />
        </Link>
      </div>
      {impersonateUser.data && (
        <ImpersonateNavBar impersonateUser={impersonateUser} />
      )}

      <ul className="relative flex h-full w-max items-center justify-end gap-2 pr-2 text-sm font-semibold">
        <li ref={accountRef} className="relative flex items-center">
          <button
            ref={triggerRef}
            type="button"
            aria-label="Account menu"
            aria-expanded={triggerAccountMenu}
            aria-controls="account-menu"
            onClick={() => setTriggerAccountMenu((open) => !open)}
            className="flex min-h-10 min-w-10 cursor-pointer select-none items-center justify-center gap-2 rounded-full bg-surface p-1.5 font-semibold transition duration-100 hover:bg-hover md:p-2"
          >
            {user && (
              <span className="flex w-max items-center justify-center gap-2">
                <span className="relative block h-9 w-9 overflow-hidden rounded-full border border-line-strong bg-panel-raised md:h-10 md:w-10">
                  <Image
                    src={user.data?.image ?? ""}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 100vw"
                    alt="user image picture"
                  />
                </span>
                <span className="hidden max-w-[14rem] truncate text-fg md:block">
                  {user?.data?.name}
                </span>
                <span className="text-fg">
                  {triggerAccountMenu ? <BiCaretUp /> : <BiCaretDown />}
                </span>
              </span>
            )}
          </button>

          {triggerAccountMenu && (
            <div
              id="account-menu"
              className="absolute right-0 top-12 z-50 flex max-h-[calc(100dvh-4.5rem)] w-64 overflow-y-auto flex-col gap-2 rounded-xl border border-line bg-surface p-3 text-fg shadow-xl md:top-14 md:w-72">
              {user.data?.role !== "staff" && user.data?.partner.isShowWallet && (
                <Link
                  href={"/account-billing"}
                  className="group flex w-full items-center gap-3 rounded-xl border border-line-strong bg-panel-raised px-3 py-2.5 transition hover:border-main-color hover:bg-main-color/10"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="rounded-full border border-line-strong bg-surface p-2">
                    <FaWallet className="text-base text-main-color" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[10px] font-medium uppercase tracking-wide text-fg-subtle">
                      Wallet
                    </span>
                    <span className="truncate text-sm font-semibold text-fg">
                      {holdingPoints !== 0 && (
                        <>
                          <span className="text-fg-subtle">
                            {(holdingPoints / 100).toFixed(2)}
                          </span>{" "}
                          /{" "}
                        </>
                      )}
                      {(points / 100).toFixed(2)} $
                    </span>
                  </div>
                  <BsPlusCircleFill className="shrink-0 text-lg text-main-color" />
                </Link>
              )}

              <label className="flex w-full flex-col gap-1.5 px-0.5">
                <span className="text-[10px] font-medium uppercase tracking-wide text-fg-subtle">
                  Timezone
                </span>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  className="h-10 w-full rounded-lg border border-line-strong bg-surface px-2.5 text-xs text-fg focus:border-main-color focus:outline-none focus:ring-1 focus:ring-main-color"
                >
                  {timezones.map((tz) => (
                    <option key={tz} value={tz} className="bg-surface text-fg">
                      {tz}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex w-full flex-col gap-1.5 px-0.5">
                <span className="text-[10px] font-medium uppercase tracking-wide text-fg-subtle">
                  Theme
                </span>
                <ThemeToggle />
              </div>

              <div className="my-0.5 h-px w-full bg-line" />

              <ul className="flex w-full flex-col gap-0.5 text-sm font-medium">
                {user.data?.role !== "staff" && (
                  <Link
                    href={"/account-history"}
                    className="flex min-h-10 w-full items-center rounded-lg px-2.5 py-2 capitalize transition hover:bg-hover hover:text-main-color"
                  >
                    Account history
                  </Link>
                )}
                <Link
                  href={"/account-setting"}
                  className="flex min-h-10 w-full items-center rounded-lg px-2.5 py-2 capitalize transition hover:bg-hover hover:text-main-color"
                >
                  Account settings
                </Link>
                {user.data?.role !== "staff" && (
                  <Link
                    href={"/account/devices"}
                    className="flex min-h-10 w-full items-center rounded-lg px-2.5 py-2 transition hover:bg-hover hover:text-main-color"
                  >
                    Trusted Devices
                  </Link>
                )}
                <li>
                  <button
                    type="button"
                    onClick={contactDeveloper}
                    disabled={chatState === "opening"}
                    className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition hover:bg-hover hover:text-main-color disabled:opacity-60"
                  >
                    <BsChatDots className="shrink-0" aria-hidden />
                    {chatState === "opening"
                      ? "Opening chat..."
                      : "Contact developer"}
                  </button>
                  {chatState === "failed" && (
                    <p role="alert" className="px-2.5 pb-1 text-xs text-red-500">
                      Could not open the chat. Check your connection or ad
                      blocker, then try again.
                    </p>
                  )}
                </li>
                <li>
                  <button
                    type="button"
                    onClick={signOut}
                    className="min-h-10 w-full rounded-lg px-2.5 py-2 text-left transition hover:bg-hover hover:text-main-color"
                  >
                    Sign Out
                  </button>
                </li>
              </ul>
            </div>
          )}
        </li>
      </ul>
    </nav>
  );
}

export default DashboardNavbar;
