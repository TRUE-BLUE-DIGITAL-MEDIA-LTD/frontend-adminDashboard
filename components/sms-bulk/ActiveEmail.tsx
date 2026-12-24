import { useState } from "react";
import Countdown from "react-countdown";
import Swal from "../ui/swal";
import { SmsBulkEmail } from "../../models";
import EmailHtmlModal from "./EmailHtmlModal";

type Props = {
  email: SmsBulkEmail;
  onCancel: (id: string) => void;
  onDone: (id: string) => void;
  onReorder: (id: string) => void;
};

function ActiveEmail({ email, onCancel, onDone, onReorder }: Props) {
  const [showEmail, setShowEmail] = useState(false);
  const copy = () => {
    if (!email.emailAddress) return;
    navigator.clipboard.writeText(email.emailAddress);
    Swal.fire({
      title: "Copied",
      toast: true,
      position: "top",
      timer: 1200,
      showConfirmButton: false,
    });
  };

  return (
    <>
      <div className="w-full overflow-hidden rounded-md bg-panel p-3 ring-1 ring-line-strong drop-shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-strong pb-2">
          <button
            onClick={copy}
            title="Copy address"
            className="min-w-0 truncate text-left text-lg font-semibold hover:underline"
          >
            {email.emailAddress ?? "provisioning address..."}
          </button>
          <div className="flex shrink-0 items-center gap-2">
            <h3 className="flex h-8 w-16 items-center justify-center rounded-sm bg-green-500/20 p-1 px-3 text-sm font-normal">
              <Countdown
                date={new Date(email.expireAt)}
                renderer={({ minutes, seconds }) => (
                  <span>
                    {minutes}:{String(seconds).padStart(2, "0")}
                  </span>
                )}
              />
            </h3>
            {email.isGetSms ? (
              <>
                <button
                  onClick={() => onReorder(email.id)}
                  title="Re-open this address for another OTP (charged again)"
                  className="flex h-10 w-20 items-center justify-center rounded-sm bg-blue-500/15 p-1 px-2 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-500/20"
                >
                  Reorder
                </button>
                <button
                  onClick={() => onDone(email.id)}
                  className="flex h-10 w-20 items-center justify-center rounded-sm bg-green-600 p-1 px-2 text-xs font-semibold text-white hover:bg-green-700"
                >
                  Done
                </button>
              </>
            ) : (
              <button
                onClick={() => onCancel(email.id)}
                title="Cancel and refund"
                className="flex h-10 w-20 items-center justify-center rounded-sm bg-red-300 p-1 px-2 text-xs text-red-700 dark:bg-red-500/20 dark:text-red-400"
              >
                refund
              </button>
            )}
          </div>
        </div>
        <div className="mt-2 text-sm">
          {email.site} / {email.domain} : (${email.price.toFixed(2)})
        </div>
        <div className="py-2">
          {email.otpValue ? (
            <div className="flex items-center justify-between gap-2 rounded-sm bg-panel-raised p-2">
              <span className="max-w-40 truncate text-2xl font-bold tracking-widest lg:max-w-60">
                {email.otpValue}
              </span>
              {email.htmlMessage && (
                <button
                  onClick={() => setShowEmail(true)}
                  className="min-h-10 shrink-0 rounded border px-3 py-1 text-xs hover:bg-hover hover:text-fg"
                >
                  View email
                </button>
              )}
            </div>
          ) : (
            <p className="text-sm">
              The OTP will appear here after the site sends an email to this
              address.
            </p>
          )}
        </div>
      </div>
      {showEmail && email.htmlMessage && (
        <EmailHtmlModal
          html={email.htmlMessage}
          onClose={() => setShowEmail(false)}
        />
      )}
    </>
  );
}

export default ActiveEmail;
