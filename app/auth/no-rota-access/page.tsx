"use client";

import { useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import { useRouter } from "next-nprogress-bar";
import { destroyCookie } from "nookies";
import ThemeToggle from "../../../components/common/ThemeToggle";
import { endDeveloperChat } from "../../../services/tawk";

// Terminal page for a signed-in user with no usable rota profile. It has no
// guard on purpose: any guard redirect here could loop.
function NoRotaAccess() {
  const router = useRouter();
  const queryClient = useQueryClient();

  // Same steps as signOut in components/navbars/dashboardNavbar.tsx.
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
    <div className="flex min-h-[100dvh] w-full flex-col items-center justify-between bg-gradient-to-b from-second-color to-supper-main-color text-fg dark:from-panel dark:to-surface">
      <div className="fixed right-4 top-4 z-50">
        <ThemeToggle compact />
      </div>
      <div className="mt-20 flex sm:mt-32 w-11/12 max-w-md flex-col items-center justify-center gap-4 text-center">
        <div className="relative h-10 w-10 overflow-hidden rounded-full bg-surface">
          <Image
            src="/favicon.ico"
            fill
            className="object-contain"
            alt="logo oxyclick.com"
          />
        </div>
        <h1 className="font-Poppins text-xl font-semibold md:text-3xl">
          You don&apos;t have rota access
        </h1>
        <p className="break-words font-Poppins text-base text-cyan-800 dark:text-icon-color [overflow-wrap:anywhere] md:text-lg">
          Your staff record is not active. Ask your manager or an admin to
          restore it.
        </p>
        <button
          type="button"
          onClick={signOut}
          className="mt-4 rounded-lg bg-blue-500 px-10 py-2 font-Poppins text-lg font-semibold text-white ring-blue-200 transition duration-150 hover:bg-blue-600 hover:ring-2 active:scale-110"
        >
          Sign out
        </button>
      </div>
      <footer className="mb-4 font-Poppins text-xs text-cyan-800 dark:text-icon-color">
        Oxyclick.com
      </footer>
    </div>
  );
}

export default NoRotaAccess;
