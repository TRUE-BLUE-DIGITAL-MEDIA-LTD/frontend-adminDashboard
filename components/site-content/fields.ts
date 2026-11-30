// Pure helpers for the site content editor. A site's content is a tree of
// groups (objects), lists (arrays) and text (strings); the site's defaults
// fix its shape, and the editor builds its form from that shape.

export type Path = (string | number)[];
export type FieldKind = "image" | "longText" | "text";
export type PublishState = "idle" | "publishing" | "live" | "failed";

const IMAGE_RE = /\.(png|jpe?g|webp|gif|svg|avif)(\?.*)?$/i;
const LONG_TEXT = 80;
const UPPERCASE_WORDS = new Set(["seo", "url", "faq", "cta", "id"]);

export const isGroup = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);

/** Which input a text field gets, judged from its default and current text. */
export function fieldKind(defaultText: string, value: string): FieldKind {
  if (IMAGE_RE.test(defaultText) || IMAGE_RE.test(value)) return "image";
  const long = (text: string) => text.length > LONG_TEXT || text.includes("\n");
  return long(defaultText) || long(value) ? "longText" : "text";
}

/** "heroTitle" → "Hero title", "seoTitle" → "SEO title". */
export function humanize(key: string): string {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((word) => (UPPERCASE_WORDS.has(word) ? word.toUpperCase() : word));
  const label = words.join(" ");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** The same shape with every text and list emptied: a new, unfilled list item. */
export function blankOf(shape: unknown): unknown {
  if (typeof shape === "string") return "";
  if (Array.isArray(shape)) return [];
  if (isGroup(shape)) {
    return Object.fromEntries(
      Object.entries(shape).map(([key, value]) => [key, blankOf(value)]),
    );
  }
  return shape;
}

/** A copy of `root` with the value at `path` replaced; nothing is mutated. */
export function setIn<T>(root: T, path: Path, value: unknown): T {
  if (path.length === 0) return value as T;
  const [head, ...rest] = path;
  if (Array.isArray(root)) {
    const copy = root.slice();
    copy[head as number] = setIn(copy[head as number], rest, value);
    return copy as T;
  }
  const group = (root ?? {}) as Record<string, unknown>;
  return { ...group, [head]: setIn(group[head as string], rest, value) } as T;
}

/** A copy of `list` with the item at `from` moved to `to`; out-of-range moves return it unchanged. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const copy = list.slice();
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

/** A short line that tells list items apart: the item's first non-empty text. */
export function summarize(item: unknown, max = 60): string {
  const text = firstText(item).replace(/\s+/g, " ").trim();
  return text.length > max ? text.slice(0, max - 1) + "…" : text;
}

function firstText(value: unknown): string {
  if (typeof value === "string") return IMAGE_RE.test(value) ? "" : value;
  if (Array.isArray(value) || isGroup(value)) {
    for (const child of Object.values(value)) {
      const text = firstText(child);
      if (text) return text;
    }
  }
  return "";
}

/** Where an image value can be previewed: site paths are served by the live site. */
export function imagePreviewUrl(value: string, siteUrl: string): string {
  if (!value) return "";
  return /^(https?:)?\/\//.test(value) || value.startsWith("data:")
    ? value
    : siteUrl.replace(/\/$/, "") + (value.startsWith("/") ? value : "/" + value);
}

// A rebuild started by a save shows up as a new deploy a moment later, and the
// two clocks (ours and Netlify's) can differ slightly, hence the allowance.
const CLOCK_ALLOWANCE_MS = 10_000;

/**
 * Whether the content saved at `savedAt` is live yet, judged from the site's
 * newest deploy. Until a deploy newer than the save appears, it is still
 * publishing.
 */
export function publishState(
  savedAt: string | null,
  deploy: { state: string; createdAt: string } | null,
): PublishState {
  if (!savedAt) return "idle";
  if (!deploy) return "publishing";
  const isNewer =
    new Date(deploy.createdAt).getTime() >=
    new Date(savedAt).getTime() - CLOCK_ALLOWANCE_MS;
  if (!isNewer) return "publishing";
  if (deploy.state === "ready") return "live";
  if (deploy.state === "error") return "failed";
  return "publishing";
}
