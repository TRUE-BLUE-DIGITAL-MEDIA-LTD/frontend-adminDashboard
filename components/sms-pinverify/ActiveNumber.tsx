import Image from "next/image";
import Countdown from "react-countdown";
import { IoMdEye, IoMdEyeOff } from "react-icons/io";
import Swal from "../ui/swal";
import { ErrorMessages, SmsPinverify, SMSPool } from "../../models";
import {
  useGetCountrySMSPool,
  useResendSMSPool,
} from "../../react-query/sms-pool";
import { useState } from "react";
import { countries } from "../../data/country";

type Props = {
  smsPinverify: SmsPinverify;
  onCancel: (smsPvaId: string) => void;
};
function ActiceNumber({ smsPinverify, onCancel }: Props) {
  const [triggerHide, setTriggerHide] = useState(false);
  const country = countries.find(
    (c) => c.sms_pinverify === smsPinverify.country,
  );

  return (
    <div className=" w-full rounded-md bg-panel p-3 ring-1 ring-line-strong drop-shadow-xl">
      {triggerHide === false && (
        <div className="flex flex-wrap justify-between gap-2 border-b border-line-strong pb-2">
          <div className="flex items-center justify-start gap-2">
            <div className="relative h-5 w-7 overflow-hidden ">
              <Image
                src={country?.flag ?? ""}
                alt="country flag"
                fill
                className="object-contain"
              />
            </div>
            <h3 className="text-lg font-semibold">
              {country?.countryCode} {smsPinverify.phoneNumber}
            </h3>
          </div>
          <div className="flex flex-wrap items-center justify-start gap-2">
            <h3 className="flex h-8 w-16 items-center justify-center rounded-sm bg-green-500/20 p-1 px-3 text-sm font-normal">
              <Countdown
                date={new Date(smsPinverify.expireAt)}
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
                onClick={() => onCancel(smsPinverify.id)}
                className="flex h-10 w-16 items-center justify-center rounded-sm bg-red-300 p-1 px-3 text-red-700 dark:bg-red-500/20 dark:text-red-400"
              >
                refund
              </button>
            </div>
          </div>
        </div>
      )}
      {triggerHide === false && (
        <div className="mt-2 flex w-full justify-start gap-2">
          <span>
            {smsPinverify.serviceCode} : ({smsPinverify.price}$)
          </span>
        </div>
      )}
      {triggerHide === false && (
        <div className="py-2">
          {smsPinverify.message ? (
            <ul className="max-h-40 overflow-auto">
              <li className="flex w-full flex-col gap-1 break-words py-2">
                <span>SMS</span>
                <span>Message: {smsPinverify.message}</span>
              </li>
            </ul>
          ) : (
            <p>
              An SMS with a code will appear here after you use the number to
              receive SMS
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
