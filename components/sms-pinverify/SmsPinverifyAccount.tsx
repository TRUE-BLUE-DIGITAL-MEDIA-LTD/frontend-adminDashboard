import React from "react";
import {
  ErrorMessages,
  SmsPinverifyAccount as TypeSmsPinverifyAccount,
  User,
} from "../../models";
import moment from "moment";
import {
  useGetSmsPinverifyAccounts,
  useUpdateSmsPinverifyAccount,
} from "../../react-query";
import Swal from "../ui/swal";
type Props = {
  account: TypeSmsPinverifyAccount;
  user: User;
};
function SmsPinverifyAccount({ user, account }: Props) {
  const update = useUpdateSmsPinverifyAccount();
  const accounts = useGetSmsPinverifyAccounts();

  const handleSwichAccount = async () => {
    try {
      Swal.fire({
        title: "Loading",
        html: "Please wait.",
        allowEscapeKey: false,
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        },
      });
      await update.mutateAsync({
        query: {
          id: account.id,
        },
        body: {
          isActive: true,
        },
      });
      await accounts.refetch();
      Swal.fire({
        title: "Success",
        text: "Operation has been successfully completed.",
        icon: "success",
      });
    } catch (error) {
      console.log(error);
      let result = error as ErrorMessages;
      Swal.fire({
        title: result.error ? result.error : "Something went wrong!",
        text: result.message.toString(),
        footer: result.statusCode
          ? "Error code: " + result.statusCode?.toString()
          : "",
        icon: "error",
      });
    }
  };
  return (
    <li className="relative flex h-max w-max max-w-full flex-col gap-3 rounded-lg border p-3 font-Poppins">
      <h1 className="w-max max-w-full break-all border-b pr-20 text-lg font-bold">
        <span className="text-base text-fg-subtle">Username: </span>
        {account.username}
      </h1>
      {account.isActive ? (
        <div className=" absolute right-2 top-2 bg-green-500/15 px-3 text-green-600">
          Active
        </div>
      ) : (
        <div className=" absolute right-2 top-2 bg-panel-raised px-3 text-fg-muted">
          Disable
        </div>
      )}
      <h1 className="mt-2  text-base ">
        <span className="text-sm text-fg-subtle">Last Active At: </span>
        {moment(account.lastActiveAt).format("DD/MM/YYYY HH:mm:ss")}
      </h1>
      <button
        onClick={handleSwichAccount}
        disabled={update.isPaused}
        className="flex h-10 w-full items-center justify-center rounded-lg bg-panel text-fg "
      >
        {update.isPending ? "Loading.." : "Activate"}
      </button>
    </li>
  );
}

export default SmsPinverifyAccount;
