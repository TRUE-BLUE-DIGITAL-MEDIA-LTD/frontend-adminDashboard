import React from "react";
import Swal from "../ui/swal";
import { RiErrorWarningLine } from "react-icons/ri";
import { ErrorMessages, Partner, User } from "../../models";
import {
  useCancelSmsVirtualsms,
  useCompleteSmsVirtualsms,
  useGetSmsVirtualsms,
  useGetSmsVirtualsmsAccounts,
} from "../../react-query";
import ActiveNumber from "./ActiveNumber";
import SelectService from "./SelectService";
import SmsVirtualsmsAccount from "./SmsVirtualsmsAccount";
import SmsVirtualsmsAccountForm from "./SmsVirtualsmsAccountForm";
import SmsVirtualsmsHistory from "./SmsVirtualsmsHistory";

type Props = {
  user: User & { partner: Partner | null };
};

function showError(error: unknown) {
  const result = error as ErrorMessages;
  Swal.fire({
    title: result.error ? result.error : "Something went wrong!",
    text: result.message?.toString(),
    footer: result.statusCode ? "Error code: " + result.statusCode : "",
    icon: "error",
  });
}

function SmsVirtualsms({ user }: Props) {
  const canManageAccounts =
    user.role === "manager" ||
    user.role === "admin" ||
    user.partner?.isAllowSMS_VirtualsmsAccount === true;
  const activeNumbers = useGetSmsVirtualsms({ userId: user.id });
  const cancelSms = useCancelSmsVirtualsms();
  const completeSms = useCompleteSmsVirtualsms();
  const accounts = useGetSmsVirtualsmsAccounts({ enabled: canManageAccounts });

  const handleCancel = async (id: string) => {
    try {
      Swal.fire({
        title: "Loading",
        html: "Please wait.",
        allowEscapeKey: false,
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading(),
      });
      await cancelSms.mutateAsync({ smsVirtualsmsId: id });
      await activeNumbers.refetch();
      Swal.fire({
        title: "Success",
        text: "Number cancelled. Held points will be refunded shortly.",
        icon: "success",
      });
    } catch (error) {
      console.log(error);
      showError(error);
    }
  };

  const handleDone = async (id: string) => {
    const confirm = await Swal.fire({
      title: "Mark as done?",
      text: "The number moves to History and new SMS are no longer tracked.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Done",
    });
    if (!confirm.isConfirmed) return;
    try {
      Swal.fire({
        title: "Loading",
        html: "Please wait.",
        allowEscapeKey: false,
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading(),
      });
      await completeSms.mutateAsync({ smsVirtualsmsId: id });
      await activeNumbers.refetch();
      Swal.fire({
        title: "Success",
        text: "Number marked as done.",
        icon: "success",
      });
    } catch (error) {
      console.log(error);
      showError(error);
      activeNumbers.refetch();
    }
  };

  return (
    <>
      <header className="mt-10 flex w-full flex-col items-center justify-center border-b px-4 pb-5 text-center">
        {canManageAccounts && (
          <div className="flex w-full flex-col items-center gap-3">
            <ul className="flex w-full flex-wrap items-center justify-center gap-3">
              {accounts.data?.map((a) => (
                <SmsVirtualsmsAccount account={a} key={a.id} />
              ))}
            </ul>
            <SmsVirtualsmsAccountForm />
          </div>
        )}
        <h1 className="text-3xl font-semibold text-fg sm:text-4xl">Oxy Virtual</h1>
        <span className="text-sm text-fg-muted">
          Oxy V provides short-term temp phone numbers from many countries for
          receiving verification SMS.
        </span>
        {(user.role === "admin" || user.role === "manager") && (
          <h1 className="mt-5 flex flex-wrap items-center justify-center gap-2 text-2xl sm:text-3xl">
            Balance :{" "}
            <div className="rounded-sm bg-gradient-to-r from-gray-600 to-gray-800 px-2 text-white">
              {activeNumbers.data?.balance.toLocaleString()}$
            </div>
          </h1>
        )}
      </header>
      <main className="mt-5 flex w-full flex-col items-center gap-5 pb-20">
        <section className="flex w-full flex-col items-start justify-start gap-5 px-4 sm:w-10/12 sm:px-0">
          <h1 className="text-lg font-semibold">My numbers</h1>
          {(!activeNumbers.data || activeNumbers.data.data.length === 0) && (
            <div className="flex w-full max-w-96 flex-col items-center justify-center gap-5 rounded-md bg-panel p-5 text-center ring-1 ring-line-strong drop-shadow-xl">
              <RiErrorWarningLine className="text-5xl" />
              <h3 className="text-xl">No operations.</h3>
              <span className="text-sm">
                Order a number and use it to register in the selected
                app/website
              </span>
            </div>
          )}
          <ul className="grid w-full grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-3">
            {activeNumbers.data?.data.map((number) => (
              <ActiveNumber
                key={number.id}
                sms={number}
                onCancel={handleCancel}
                onDone={handleDone}
              />
            ))}
          </ul>
        </section>
        <section className="flex w-full flex-col items-center justify-center gap-5">
          <SelectService activeNumbers={activeNumbers} />
          <SmsVirtualsmsHistory />
        </section>
      </main>
    </>
  );
}

export default SmsVirtualsms;
