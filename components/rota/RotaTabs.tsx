import Link from "next/link";
import { useRouter } from "next/router";
import { usePendingLeave, useRotaMe } from "../../react-query/rota";

type Tab = { label: string; href: string; show: boolean };

/** Tab bar shared by the rota pages. Active tab follows `router.pathname`. */
export default function RotaTabs() {
  const router = useRouter();
  const meQuery = useRotaMe();
  const me = meQuery.data;
  const isManager =
    !!me && (me.isRotaAdmin || me.level === "manager" || me.level === "admin");
  const pending = usePendingLeave({ enabled: isManager });
  const pendingCount = isManager ? (pending.data?.length ?? 0) : 0;

  const tabs: Tab[] = [
    { label: "Rota", href: "/rota", show: true },
    { label: "Leave", href: "/rota/leave", show: isManager },
    { label: "Staff", href: "/rota/staff", show: isManager },
    { label: "Me", href: "/rota/me", show: !!me?.profile },
  ];

  const isActive = (href: string) =>
    href === "/rota"
      ? router.pathname === "/rota"
      : router.pathname === href || router.pathname.startsWith(`${href}/`);

  return (
    <nav
      aria-label="Rota sections"
      className="flex w-full gap-1 overflow-x-auto border-b border-line"
    >
      {tabs
        .filter((tab) => tab.show)
        .map((tab) => {
          const active = isActive(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`-mb-px inline-flex min-h-11 items-center gap-2 whitespace-nowrap border-b-2 px-4 text-sm font-semibold no-underline transition ${
                active
                  ? "border-main-color text-main-color"
                  : "border-transparent text-fg-muted hover:text-fg"
              }`}
            >
              {tab.label}
              {tab.href === "/rota/leave" && pendingCount > 0 && (
                <span className="rounded-full bg-main-color px-2 py-0.5 text-xs font-semibold text-white">
                  {pendingCount}
                </span>
              )}
            </Link>
          );
        })}
    </nav>
  );
}
