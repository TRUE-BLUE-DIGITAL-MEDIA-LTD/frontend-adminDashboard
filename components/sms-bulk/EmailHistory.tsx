import React, { useState } from "react";
import moment from "moment";
import { useGetHistorySmsBulkEmail } from "../../react-query";
import EmailHtmlModal from "./EmailHtmlModal";

type Props = {
  /** Re-open a finished address for another OTP; only rows that got an OTP qualify. */
  onReorder: (id: string) => void;
};

function EmailHistory({ onReorder }: Props) {
  const [page, setPage] = useState(1);
  const [viewHtml, setViewHtml] = useState<string | null>(null);
  const history = useGetHistorySmsBulkEmail({ page, limit: 50 });
  const totalPage = history.data?.totalPage ?? 0;

  return (
    <>
      <header className="flex flex-col items-center">
        <h1 className="text-xl font-semibold text-fg">Email History</h1>
      </header>
      <div className="mt-1 w-full overflow-auto px-4 sm:px-0 lg:w-10/12 xl:w-10/12 2xl:w-7/12">
        <table className="w-max min-w-full border">
          <thead>
            <tr className="bg-panel-raised">
              <th className="px-2">Date</th>
              <th className="px-2">Email</th>
              <th className="px-2">Site</th>
              <th className="px-2">OTP</th>
            </tr>
          </thead>
          <tbody>
            {history.data?.data.map((email) => (
              <tr key={email.id} className="h-16 border-b">
                <td>
                  <section className="flex flex-col gap-1 px-2">
                    <span className="font-semibold leading-none">{moment(email.createAt).format("DD MMMM YYYY")}</span>
                    <span className="text-xs text-fg-muted">At {moment(email.createAt).format("HH:mm")}</span>
                  </section>
                </td>
                <td>
                  <div className="flex items-center justify-center px-2">{email.emailAddress ?? "-"}</div>
                </td>
                <td>
                  <div className="flex items-center justify-center px-2 text-xs">{email.site}</div>
                </td>
                <td>
                  <div className="flex w-64 items-center justify-center gap-2 text-center">
                    {email.isGetSms ? (
                      <>
                        <div className="rounded-md bg-green-500/20 px-2 py-1 text-sm text-green-600">
                          ${email.price.toFixed(2)} - {email.otpValue}
                        </div>
                        {email.htmlMessage && (
                          <button
                            onClick={() => setViewHtml(email.htmlMessage as string)}
                            className="min-h-10 rounded border px-3 text-xs hover:bg-hover hover:text-fg"
                          >
                            view
                          </button>
                        )}
                        <button
                          onClick={() => onReorder(email.id)}
                          title="Re-open this address for another OTP (charged again)"
                          className="min-h-10 rounded bg-blue-500/15 px-3 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:bg-blue-500/20"
                        >
                          Reorder
                        </button>
                      </>
                    ) : (
                      <div className="w-20 rounded-md bg-red-500/20 px-2 text-sm text-red-600">NO OTP</div>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPage > 1 && (
        <div className="flex items-center gap-3">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="min-h-10 rounded border px-3 py-1 disabled:opacity-40">
            Prev
          </button>
          <span className="text-sm">
            {page} / {totalPage}
          </span>
          <button disabled={page >= totalPage} onClick={() => setPage((p) => p + 1)} className="min-h-10 rounded border px-3 py-1 disabled:opacity-40">
            Next
          </button>
        </div>
      )}
      {viewHtml && (
        <EmailHtmlModal html={viewHtml} onClose={() => setViewHtml(null)} />
      )}
    </>
  );
}

export default EmailHistory;
