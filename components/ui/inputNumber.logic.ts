export type NumberFormatOptions = {
  mode?: "decimal" | "currency";
  currency?: string;
  locale?: "en-US";
  prefix?: string;
  min?: number;
  max?: number;
  minFractionDigits?: number;
  maxFractionDigits?: number;
};

/** What the user is typing: the text, the caret and the number it stands for. */
export type NumberEdit = { text: string; caret: number; value: number | null };

const createFormatter = (options: NumberFormatOptions) =>
  new Intl.NumberFormat(options.locale ?? "en-US", {
    style: options.mode ?? "decimal",
    currency: options.mode === "currency" ? options.currency : undefined,
    minimumFractionDigits: options.minFractionDigits,
    maximumFractionDigits: options.maxFractionDigits,
  });

const isMissing = (
  value: number | null | undefined,
): value is null | undefined =>
  value === null || value === undefined || Number.isNaN(value);

export const formatNumber = (
  value: number | null | undefined,
  options: NumberFormatOptions,
) =>
  isMissing(value)
    ? ""
    : `${options.prefix ?? ""}${createFormatter(options).format(value)}`;

/** Whole numbers only, unless a currency, digits, bounds or prefix is set. */
const getFractionLimit = (options: NumberFormatOptions) => {
  const allowsFraction =
    options.mode === "currency" ||
    options.minFractionDigits !== undefined ||
    options.maxFractionDigits !== undefined ||
    options.min !== undefined ||
    options.max !== undefined ||
    Boolean(options.prefix);
  return allowsFraction
    ? createFormatter(options).resolvedOptions().maximumFractionDigits ?? 0
    : 0;
};

export const clampNumber = (
  value: number | null,
  { min, max }: NumberFormatOptions,
) => {
  if (value === null) return null;
  if (min !== undefined && value < min) return min;
  if (max !== undefined && value > max) return max;
  return value;
};

/** Adds without binary noise such as 0.1 + 0.2 = 0.30000000000000004. */
export const stepNumber = (
  value: number | null | undefined,
  direction: 1 | -1,
  options: NumberFormatOptions,
) => clampNumber(Number(((value ?? 0) + direction).toFixed(10)), options);

/** Reads what is now in the field. Returns null when the edit is not a number. */
export const readNumberEdit = (
  raw: string,
  caret: number,
  options: NumberFormatOptions,
): NumberEdit | null => {
  const prefix = options.prefix?.trim();
  const symbol = createFormatter(options)
    .formatToParts(0)
    .find((part) => part.type === "currency")?.value;
  let plain = raw;
  if (prefix) plain = plain.replace(prefix, "");
  if (symbol) plain = plain.replace(symbol, "");
  plain = plain.replace(/[\s,]/g, "");

  const match = plain.match(/^(-?)(\d*)(?:(\.)(\d*))?$/);
  if (!match) return null;
  const [, minus, whole, point = "", fraction = ""] = match;
  if (minus && options.min !== undefined && options.min >= 0) return null;

  const limit = getFractionLimit(options);
  if (point && limit === 0) return null;
  const surplus = Math.max(0, fraction.length - limit);
  const text = surplus ? raw.trimEnd().slice(0, -surplus) : raw;

  const digits = `${whole}${point}${fraction.slice(0, limit)}`;
  const value = /\d/.test(digits) ? Number(`${minus}${digits}`) : null;
  return { text, caret: Math.min(caret, text.length), value };
};

/** Frame around a field. Defaults apply only where the caller sets none. */
export const fieldFrame = (className = "", defaultWidth = "") =>
  [
    "min-h-[40px] max-w-full items-center focus-within:border-main-color focus-within:ring-2 focus-within:ring-main-color/40",
    /(^|\s)rounded/.test(className) ? "" : "rounded-lg",
    /(^|\s)border(\s|$)/.test(className) ? "" : "border border-line",
    /(^|\s)bg-/.test(className) ? "" : "bg-panel-raised",
    /(^|\s)(w-|flex-1)/.test(className) ? "" : defaultWidth,
    className,
  ]
    .filter(Boolean)
    .join(" ");
