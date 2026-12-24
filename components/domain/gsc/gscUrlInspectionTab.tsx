import React, { useState } from "react";
import { searchconsole_v1 } from "googleapis";
import { MdSearch } from "react-icons/md";
import Swal from "../../ui/swal";
import { useInspectUrl } from "../../../react-query/domain";
import SpinLoading from "../../loadings/spinLoading";

function ResultRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex justify-between gap-3 border-b py-2 text-sm last:border-b-0">
      <span className="shrink-0 text-fg-muted">{label}</span>
      <span className="min-w-0 break-all text-right font-medium text-fg">
        {value ?? "—"}
      </span>
    </div>
  );
}

function GscUrlInspectionTab({
  domainId,
  domainName,
}: {
  domainId: string;
  domainName: string;
}) {
  const [url, setUrl] = useState(`https://${domainName}/`);
  const inspect = useInspectUrl();
  const result: searchconsole_v1.Schema$UrlInspectionResult | undefined =
    inspect.data;
  const indexResult = result?.indexStatusResult;

  const handleInspect = async () => {
    try {
      await inspect.mutateAsync({ domainId, url });
    } catch (err: any) {
      Swal.fire("Error!", err.message?.toString(), "error");
    }
  };

  const verdictStyle =
    indexResult?.verdict === "PASS"
      ? "bg-green-500/15 text-green-800 dark:text-green-400"
      : indexResult?.verdict === "FAIL"
        ? "bg-red-500/15 text-red-800 dark:text-red-400"
        : "bg-yellow-500/15 text-yellow-800 dark:text-yellow-400";

  return (
    <div className="space-y-4">
      <p className="text-sm text-fg-muted">
        Checks how Google sees a page on{" "}
        <span className="font-medium">{domainName}</span>. Limited to ~2,000
        inspections per day.
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder={`https://${domainName}/page`}
          className="h-11 w-full min-w-0 rounded-lg sm:flex-1 border border-line px-4 focus:border-blue-500 focus:outline-none"
        />
        <button
          disabled={inspect.isPending}
          onClick={handleInspect}
          className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 font-medium text-white transition hover:bg-blue-700 active:scale-95 disabled:opacity-60"
        >
          {inspect.isPending ? <SpinLoading /> : <MdSearch />} Inspect
        </button>
      </div>

      {indexResult && (
        <div className="rounded-lg border p-4">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${verdictStyle}`}
            >
              {indexResult.verdict ?? "UNKNOWN"}
            </span>
            <span className="font-medium text-fg">
              {indexResult.coverageState}
            </span>
          </div>
          <ResultRow
            label="Last crawl"
            value={
              indexResult.lastCrawlTime
                ? new Date(indexResult.lastCrawlTime).toLocaleString()
                : null
            }
          />
          <ResultRow label="Indexing state" value={indexResult.indexingState} />
          <ResultRow
            label="robots.txt"
            value={indexResult.robotsTxtState}
          />
          <ResultRow
            label="Google canonical"
            value={indexResult.googleCanonical}
          />
          <ResultRow
            label="Referring sitemap"
            value={indexResult.sitemap?.join(", ")}
          />
        </div>
      )}
    </div>
  );
}

export default GscUrlInspectionTab;
