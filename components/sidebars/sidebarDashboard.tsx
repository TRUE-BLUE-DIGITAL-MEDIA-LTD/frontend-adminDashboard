import { useRouter } from "next/router";
import { forwardRef, useMemo } from "react";
import { MenuSidebar, menusSidebar } from "../../data/menus";
import { Partner, User } from "../../models";
import { usePendingLeave, useRotaMe } from "../../react-query/rota";
import SidbarList from "./SidbarList";

function isMenuVisible(
  menu: (typeof menusSidebar)[number],
  user: User & { partner: Partner },
  hasRotaProfile: boolean,
) {
  // Rota-only accounts see nothing but the Rota entry.
  if (user.role === "staff") {
    return menu.title === "Rota";
  }

  if (user.role === "admin") {
    return true;
  }

  if (menu.title === "Rota") {
    return hasRotaProfile;
  }

  if (menu.title === "Site Content") {
    return false;
  }

  if (user.role === "partner" && menu.title === "Control Center") {
    return false;
  }
  if (
    (user.role === "manager" || user.role === "partner") &&
    menu.title === "Submissions"
  ) {
    return false;
  }

  if (
    !user.partner.isAllowManagePartner &&
    menu.title === "Control Center"
  ) {
    return false;
  }

  if (
    !user.partner.isAllowLandingPageManage &&
    menu.title === "Landing Pages"
  ) {
    return false;
  }

  if (
    !user.partner.isAllowDomainManage &&
    menu.title === "Domains Library"
  ) {
    return false;
  }

  return true;
}

function withFilteredChildren(
  menu: (typeof menusSidebar)[number],
  user: User & { partner: Partner },
) {
  if (menu.title === "Oxy Tools" && menu.childs) {
    return {
      ...menu,
      childs: menu.childs.filter((child) => {
        if (
          !user.partner.isAllowUsingSmsBerry &&
          child.title === "Oxy Berry"
        ) {
          return false;
        }
        if (
          !user.partner.isAllowUsingSmsGetatext &&
          child.title === "OxyGT"
        ) {
          return false;
        }
        return true;
      }),
    };
  }
  return menu;
}

/** Match current path to a menu url (supports nested routes like /domain/[id]). */
function menuMatchesPath(menuUrl: string, pathname: string): boolean {
  if (menuUrl === "/") {
    return (
      pathname === "/" ||
      pathname.startsWith("/landingPages") ||
      pathname.startsWith("/landingpage")
    );
  }
  return pathname === menuUrl || pathname.startsWith(`${menuUrl}/`);
}

const SidebarDashboard = forwardRef<
  HTMLUListElement,
  { user: User & { partner: Partner } }
>(({ user }, ref) => {
  const router = useRouter();
  const pathname = router.pathname;
  // Admins already know their answer; everyone else needs /rota/me (also for the leave count).
  const rotaMe = useRotaMe({
    enabled: user.role !== "admin",
  });
  const hasRotaProfile = !!rotaMe.data?.profile;
  const canDecideLeave =
    user.role === "admin" ||
    (!!rotaMe.data &&
      (rotaMe.data.isRotaAdmin ||
        rotaMe.data.level === "manager" ||
        rotaMe.data.level === "admin"));
  // Same query (and key) as the Rota tabs, so it is fetched once.
  const pending = usePendingLeave({ enabled: canDecideLeave });
  const pendingCount = canDecideLeave ? (pending.data?.length ?? 0) : 0;

  const visibleMenus = useMemo(
    () =>
      menusSidebar
        .filter((menu) => isMenuVisible(menu, user, hasRotaProfile))
        .map((menu) => withFilteredChildren(menu, user)),
    [user, hasRotaProfile],
  );

  const currentMenuIndex = useMemo(() => {
    const index = visibleMenus.findIndex((menu) =>
      menuMatchesPath(menu.url, pathname),
    );
    return index === -1 ? undefined : index;
  }, [visibleMenus, pathname]);

  return (
    <ul
      ref={ref}
      className="fixed left-0 top-0 z-40 flex h-[100dvh] w-60 flex-col gap-0.5 overflow-y-auto overflow-x-hidden border-r border-line bg-surface py-16 pl-1 pr-1.5"
    >
      {visibleMenus.map((list, index) => {
        return (
          <SidbarList
            key={list.url}
            list={list as MenuSidebar}
            isSelect={currentMenuIndex === index}
            badge={list.title === "Rota" ? pendingCount : undefined}
          />
        );
      })}
    </ul>
  );
});

SidebarDashboard.displayName = "SidebarDashboard";

export default SidebarDashboard;
