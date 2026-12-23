import Link from "next/link";
import { useRouter } from "next/router";
import type { IconType } from "react-icons";
import { FiCalendar, FiClock, FiSun, FiUser, FiUsers } from "react-icons/fi";
import { usePendingLeave, useRotaMe } from "../../react-query/rota";

type Tab = { label: string; href: string; show: boolean; icon: IconType };

/**
 * Section switcher shared by the rota pages: one pill per section, sized to its content.
 * It never needs its own scrollbar (the old underline tabs did, from a negative margin).
 */
export default function RotaTabs() {
  const router = useRouter();
  const meQuery = useRotaMe();
  const me = meQuery.data;
  const isManager =
    !!me && (me.isRotaAdmin || me.level === "manager" || me.level === "admin");
  const pending = usePendingLeave({ enabled: isManager });
  const pendingCount = isManager ? (pending.data?.length ?? 0) : 0;

  const tabs: Tab[] = [
    { label: "Rota", href: "/rota", show: true, icon: FiCalendar },
    { label: "Leave", href: "/rota/leave", show: isManager, icon: FiSun },
    { label: "Attendance", href: "/rota/attendance", show: isManager, icon: FiClock },
    { label: "Staff", href: "/rota/staff", show: isManager, icon: FiUsers },
    { label: "Me", href: "/rota/me", show: !!me?.profile, icon: FiUser },
  ];

  const isActive = (href: string) =>
    href === "/rota"
      ? router.pathname === "/rota"
      : router.pathname === href || router.pathname.startsWith(`${href}/`);

  return (
    <nav aria-label="Rota sections" className="flex max-w-full">
      <ul className="m-0 flex max-w-full list-none flex-wrap items-center gap-1 rounded-2xl border border-line bg-panel p-1">
        {tabs
          .filter((tab) => tab.show)
          .map((tab) => {
            const active = isActive(tab.href);
            const Icon = tab.icon;
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm font-semibold no-underline transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-main-color sm:px-4 ${
                    active
                      ? "bg-fg text-surface shadow-sm"
                      : "text-fg-muted hover:bg-hover hover:text-fg"
                  }`}
                >
                  <Icon aria-hidden="true" className="shrink-0" size={15} />
                  {tab.label}
                  {tab.href === "/rota/leave" && pendingCount > 0 && (
                    <span
                      aria-label={`${pendingCount} pending`}
                      className="rounded-full bg-main-color px-1.5 text-[11px] font-semibold leading-5 text-white"
                    >
                      {pendingCount}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
      </ul>
    </nav>
  );
}
