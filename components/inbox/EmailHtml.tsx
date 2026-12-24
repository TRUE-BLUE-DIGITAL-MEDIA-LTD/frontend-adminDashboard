import { useLayoutEffect, useRef } from "react";
import { sanitizeEmailHtml } from "../../utils/sanitizeEmailHtml";

/**
 * An HTML email on light paper in both themes, because senders design for a white background.
 * The shadow root keeps the email's own <style> rules away from the dashboard, and
 * `contain` keeps its fixed or absolute elements inside the paper.
 */
export default function EmailHtml({ html }: { html: string }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const root = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    root.innerHTML = sanitizeEmailHtml(html);
  }, [html]);

  return (
    <div className="theme-light-scope overflow-x-auto rounded-xl border bg-panel p-4 text-sm text-fg [contain:layout_paint] sm:p-5">
      <div ref={hostRef} />
    </div>
  );
}
