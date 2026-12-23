"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import AnnoucementShow from "../components/Annoucement/AnnoucementShow";
import DashboardNavbar from "../components/navbars/dashboardNavbar";
import SidebarDashboard from "../components/sidebars/sidebarDashboard";
import useClickOutside from "../hooks/useClickOutside";
import { User } from "../models";
import { useGetLatestAnnouncement, useGetUser } from "../react-query";
import { syncDeveloperChatUser } from "../services/tawk";
import { staffLandingPath } from "../utils/rota/access";

export default function DashboardLayout({
  children,
  user,
}: {
  children: React.ReactNode;
  user: User;
}) {
  const [triggerSidebar, setTriggerSidebar] = useState<boolean>(false);
  const annoucement = useGetLatestAnnouncement();
  const divRef = useRef<HTMLUListElement>(null);
  const userFetch = useGetUser();
  const router = useRouter();
  const pathname = usePathname() ?? "";

  // Rota-only accounts may not stay on any other dashboard page.
  const role = user?.role ?? userFetch.data?.role;
  useEffect(() => {
    if (role !== "staff") return;
    const landing = staffLandingPath(pathname);
    if (landing) router.replace(landing);
  }, [role, pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // A chat opened by the previous user must not carry over to the next one.
  const userId = user?.id ?? userFetch.data?.id;
  useEffect(() => {
    if (userId) syncDeveloperChatUser(userId);
  }, [userId]);

  useClickOutside(divRef, () => {
    setTriggerSidebar(() => false);
  });
  return (
    <>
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
