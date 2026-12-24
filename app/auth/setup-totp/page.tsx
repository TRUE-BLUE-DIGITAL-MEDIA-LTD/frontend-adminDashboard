"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ErrorMessages, User } from "../../../models";
import Swal from "../../../components/ui/swal";
import {
  GenerateTOTPService,
  VerifyTOTPService,
} from "../../../services/auth/multi-auth";
import Image from "next/image";
import { useRouter } from "next-nprogress-bar";
import DashboardLayout from "../../../layouts/dashboardLayout";
import withAuth from "../../../components/auth/withAuth";

function SetupTotp({ user }: { user: User }) {
  const [qrCode, setQrCode] = useState<string>("");
  const [code, setCode] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  useEffect(() => {
    handleGenerateQrCode();
  }, []);

  const handleGenerateQrCode = async () => {
    try {
      setIsLoading(() => true);
      const url = await GenerateTOTPService();
      const generateQrCode = await QRCode.toDataURL(url.url);
      setQrCode(() => generateQrCode);
      setIsLoading(() => false);
    } catch (error) {
      setIsLoading(() => false);
      console.log(error);
      let result = error as ErrorMessages;
      Swal.fire({
        title: result.error,
        text: result.message.toString(),
        footer: "Error Code :" + result.statusCode?.toString(),
        icon: "error",
      });
    }
  };

  const handleConfirm = async (event: React.FormEvent) => {
    try {
      event.preventDefault();
      Swal.fire({
        title: "Please wait",
        text: "Verifying the code",
        icon: "info",
        showConfirmButton: false,
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        },
      });
      const verify = await VerifyTOTPService({
        code: code,
      });
      console.log(verify);
      Swal.fire({
        title: "Success",
        text: "Two Factor Authentication Setup Successfully",
        icon: "success",
      });
      router.push("/");
    } catch (error) {
      console.log(error);
      let result = error as ErrorMessages;
      Swal.fire({
        title: result.error,
        text: result.message.toString(),
        footer: "Error Code :" + result.statusCode?.toString(),
        icon: "error",
      });
    }
  };
  return (
    <DashboardLayout user={user}>
      <div className="bg-panel-raised">
        <title>Setup Two Factor Authentication</title>

        <main className="flex min-h-screen flex-col items-center justify-center gap-2 px-4">
          <div className="flex min-h-96 w-full max-w-sm flex-col items-center justify-start gap-2 rounded-2xl bg-panel p-5 font-Poppins drop-shadow-lg">
            <h1 className="text-center text-lg font-semibold">
              Setup Two Factor Authentication
            </h1>
            <h2 className="flex items-center justify-center gap-1 text-cyan-800 dark:text-icon-color">
              using google authenticator{" "}
              <Image
                src={"/image/Google_Authenticator.png"}
                height={30}
                width={30}
                alt="logo"
              />
            </h2>
            <div
              className={`relative h-52 w-52 rounded-md p-3 ${isLoading && "animate-pulse bg-panel-raised "}`}
            >
              {qrCode && (
                <Image
                  className="object-contain"
                  src={qrCode}
                  fill
                  alt="qr-code"
                />
              )}
            </div>
            <form onSubmit={handleConfirm} className="flex w-full max-w-[15rem] flex-col gap-2">
              {isLoading ? (
                <div className="h-10 w-full animate-pulse rounded-md bg-panel-raised" />
              ) : (
                <input
                  type="text"
                  onChange={(e) => setCode(e.target.value)}
                  value={code}
                  placeholder="Enter the 6 digit code"
                  className="h-10 w-full rounded-md p-2 text-center ring-1 ring-line-strong 
                focus:outline-none active:outline-none"
                  maxLength={6}
                  minLength={6}
                  pattern="\d{6}"
                  onInput={(e) => {
                    const target = e.target as HTMLInputElement;
                    target.value = target.value.replace(/[^0-9]/g, "");
                  }}
                />
              )}
              {isLoading ? (
                <div className="h-10 w-full animate-pulse rounded-md bg-panel-raised" />
              ) : (
                <button className="h-10 w-full rounded-md bg-panel-raised text-fg hover:bg-hover">
                  Confirm
                </button>
              )}
            </form>
          </div>
        </main>
      </div>
    </DashboardLayout>
  );
}

export default withAuth(SetupTotp, { signedOut: "home-or-dev-sign-in", requireTotp: false });
