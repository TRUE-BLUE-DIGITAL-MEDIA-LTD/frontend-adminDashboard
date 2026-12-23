import Image from "next/image";
import Countdown from "react-countdown";
import { services } from "../../data/services";
import { ErrorMessages, SmsPva } from "../../models";
import { useState } from "react";
import { IoMdEye, IoMdEyeOff } from "react-icons/io";
import { useCreateSmsReport } from "../../react-query";
import Swal from "../ui/swal";
import { MdReport } from "react-icons/md";

type Props = {
  smsPva: SmsPva;
  sms?: {
    code?: string;
    fullText?: string;
    status: string;
  };
  onCancel: (smsPvaId: string) => void;
  onBlock: (smsPvaId: string) => void;
};
function ActiceNumber({ smsPva, sms, onBlock, onCancel }: Props) {
  const [triggerHide, setTriggerHide] = useState(false);
  const report = useCreateSmsReport();

  const handleReportSms = async () => {
    try {
      const text = await Swal.fire({
        input: "text",
        title: "Reporting SMS",
        inputLabel: "Please describe the issue",
        inputPlaceholder: "Type your issue here...",
        showCancelButton: true,
        inputValidator: (value) => {
          if (!value) {
            return "You need to write something!";
          }
        },
      });

      if (text.isConfirmed) {
        await report.mutateAsync({
          sms_id: smsPva.id,
          type: "SMSPVA",
          issue: text.value || "No issue specified",
        });
        Swal.fire({
          title: "Success",
          text: "SMS has been reported successfully.",
          icon: "success",
        });
      }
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
    <div className=" w-full rounded-md bg-panel p-3 ring-1 ring-line-strong drop-shadow-xl">
      {triggerHide === false && (
        <div className="flex flex-col gap-2 ">
          <div className="flex  items-center justify-start gap-2 border-b border-line-strong pb-2">
            <div className="relative h-5 w-7 overflow-hidden ">
              <Image
                src={`/image/flags/1x1/${smsPva.country}.svg`}
                alt="country flag"
                fill
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                className="object-contain"
              />
            </div>
            <h3 className="text-lg font-semibold">{smsPva.phoneNumber}</h3>
          </div>
          <div className="flex flex-wrap items-center justify-start gap-2">
            <h3 className="rounded-sm bg-green-500/20 p-1 px-3 text-sm font-normal">
              <Countdown
                date={new Date(smsPva.expireAt)}
                intervalDelay={0}
                precision={3}
                onComplete={() => {}}
                renderer={({ hours, minutes, seconds }) => {
                  return (
                    <span>
                      {minutes}:{seconds}
                    </span>
                  );
                }}
              />
            </h3>

            <div className="flex flex-wrap items-center justify-center gap-1">
              <button
                onClick={() => onCancel(smsPva.id)}
                className="flex min-h-10 w-16 items-center justify-center rounded-sm bg-red-300 p-1 px-3 text-red-700 dark:bg-red-500/20 dark:text-red-400"
              >
                refund
              </button>
              <button
                onClick={() => onBlock(smsPva.id)}
                className="flex min-h-10 w-16 items-center justify-center rounded-sm bg-panel-raised p-1 px-3 text-fg-muted"
              >
                Ban
              </button>
              <button
                onClick={handleReportSms}
                className="flex h-10 w-max items-center justify-center rounded-sm bg-orange-300 p-1 px-3 text-orange-700 dark:bg-orange-500/20 dark:text-orange-400"
              >
                <MdReport /> report
              </button>
            </div>
          </div>
        </div>
      )}
      {triggerHide === false && (
        <div className="mt-2 flex w-full justify-start gap-2">
          <div className="relative h-5 w-7 overflow-hidden ">
            <Image
              src={
                services.find((service) => service.code === smsPva.serviceCode)
                  ?.icon as string
              }
              alt="Service Icon"
              fill
              className="object-contain"
            />
          </div>
          <span>
            {
              services.find((service) => service.code === smsPva.serviceCode)
                ?.title as string
            }{" "}
            : ({smsPva.price}$)
          </span>
        </div>
      )}
      {triggerHide === false && (
        <div className="py-2">
          {sms?.code || sms?.fullText ? (
            <ul className="max-h-40 overflow-auto">
              <li className="flex w-full flex-col gap-1 break-words py-2">
                <span>{sms.code}</span>
                <span>Message: {sms.fullText}</span>
              </li>
            </ul>
          ) : (
            <p>
              An SMS with a code will appear here after you use the number to
              receive SMS ({sms?.status})
            </p>
          )}
        </div>
      )}
      <div className="flex w-full justify-end">
        <button
          onClick={() => setTriggerHide((prev) => !prev)}
          className="flex min-h-10 items-center justify-center gap-2 rounded-lg border p-1 px-3 hover:bg-hover hover:text-fg"
        >
          {triggerHide === false ? (
            <>
              <IoMdEyeOff /> hide
            </>
          ) : (
            <>
              <IoMdEye /> show
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export default ActiceNumber;
