import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";
import AnnoucementShow from "../components/Annoucement/AnnoucementShow";
import TawkToChat from "../components/common/Chat";
import SpinLoading from "../components/loadings/spinLoading";
import DashboardNavbar from "../components/navbars/dashboardNavbar";
import SidebarDashboard from "../components/sidebars/sidebarDashboard";
import useClickOutside from "../hooks/useClickOutside";
import { User } from "../models";
import { useGetLatestAnnouncement, useGetUser } from "../react-query";
import { staffLandingPath } from "../utils/rota/access";

export default function DashboardLayout({
  children,
  user,
}: {
  children: React.ReactNode;
  user: User;
}) {
  const [loadingChat, setLoadingChat] = useState(false);
  const [triggerSidebar, setTriggerSidebar] = useState<boolean>(false);
  const annoucement = useGetLatestAnnouncement();
  const divRef = useRef<HTMLUListElement>(null);
  const userFetch = useGetUser();
  const router = useRouter();

  // Rota-only accounts may not stay on any other dashboard page.
  const role = user?.role ?? userFetch.data?.role;
  useEffect(() => {
    if (role !== "staff") return;
    const landing = staffLandingPath(router.pathname);
    if (landing) router.replace(landing);
  }, [role, router.pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  useClickOutside(divRef, () => {
    setTriggerSidebar(() => false);
  });
  return (
    <>
      {loadingChat && (
        <div className="fixed bottom-0  right-0 z-50 ">
          <SpinLoading />
        </div>
      )}
      {user && <TawkToChat user={user} />}

      <DashboardNavbar setTriggerSidebar={setTriggerSidebar} />
      {triggerSidebar && userFetch.data && (
        <SidebarDashboard user={userFetch.data} ref={divRef} />
      )}
      {children}
      {annoucement.data && <div className="h-14"></div>}
      {annoucement.data && <AnnoucementShow announcement={annoucement.data} />}
    </>
  );
}
