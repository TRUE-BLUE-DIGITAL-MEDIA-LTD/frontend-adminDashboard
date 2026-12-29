import DOMPurify from "dompurify";

// Email HTML is third-party content rendered directly in the page DOM
// (no iframe), so it must be sanitized; every link is forced to open in
// a new window. Client-side only — callers must not run this during SSR.
export function sanitizeEmailHtml(html: string): string {
  const clean = DOMPurify.sanitize(html);
  const doc = new DOMParser().parseFromString(clean, "text/html");
  doc.querySelectorAll("a").forEach((anchor) => {
    anchor.setAttribute("target", "_blank");
    anchor.setAttribute("rel", "noopener noreferrer");
  });
  return doc.body.innerHTML;
}

const SPAM_TAGS =
  "p div span br hr h1 h2 h3 h4 h5 h6 b strong i em u s small ul ol li blockquote pre table thead tbody tfoot tr td th".split(
    " ",
  );

/**
 * Spam as plain formatted text: no attributes at all, so nothing can load,
 * link or be styled. Loading one image would tell the sender the mailbox is
 * live.
 */
export function sanitizeSpamHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: SPAM_TAGS,
    ALLOWED_ATTR: [],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
}
