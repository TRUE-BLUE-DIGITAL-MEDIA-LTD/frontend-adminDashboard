import { useQuery, UseQueryResult } from "@tanstack/react-query";
import React from "react";
import { GetUser, SignInAsAnoterUserService } from "../../services/admin/user";
import { destroyCookie, parseCookies, setCookie } from "nookies";
import { User } from "../../models";
import Swal from "../ui/swal";

type ImpresonateNavBarProps = {
  impersonateUser: UseQueryResult<User | null, Error>;
};
function ImpersonateNavBar({ impersonateUser }: ImpresonateNavBarProps) {
  const handleStopImpersonate = async ({ email }: { email: string }) => {
    try {
      Swal.fire({
        title: "Backing to Original User",
        html: "Loading....",
        allowEscapeKey: false,
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        },
      });
      const cookies = parseCookies();
      const impersonate_access_token = cookies.impersonate_access_token;
      setCookie(null, "access_token", impersonate_access_token, {
        maxAge: 30 * 24 * 60 * 60, // Cookie expiration time in seconds (e.g., 30 days)
        path: "/", // Cookie path (can be adjusted based on your needs)
      });
      destroyCookie(null, "impersonate_access_token", { path: "/" });

      window.location.reload();
      Swal.fire({
        title: "Success",
        html: `Successfully Back to ${impersonateUser.data?.name}`,
        icon: "success",
      });
    } catch (err: any) {
      console.log(err);
      Swal.fire("error!", err.message?.toString(), "error");
    }
  };
  return (
    <div className="flex w-max items-center justify-center gap-2 text-fg">
      {impersonateUser.data && (
        <button
          onClick={() =>
            handleStopImpersonate({
              email: impersonateUser.data?.email as string,
            })
          }
          className=" min-h-10 w-max rounded-md bg-panel-raised px-3 py-1 font-semibold  
         text-fg transition hover:bg-hover active:scale-105"
        >
          Stop Impersonate
        </button>
      )}
    </div>
  );
}

export default ImpersonateNavBar;
