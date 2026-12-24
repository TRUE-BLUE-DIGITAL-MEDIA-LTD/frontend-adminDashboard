/** Option matching for Dropdown and MultiSelect. Same rules as PrimeReact, so stored values keep matching. */

type Rec = Record<string, unknown>;

/** Reads `a.b.c` style paths; null when anything on the way is missing. */
export function resolveField(data: unknown, field: string): unknown {
  let value: unknown = data;
  for (const key of field.split(".")) {
    if (value === null || value === undefined) return null;
    value = (value as Rec)[key];
  }
  return value;
}

export function deepEquals(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return a !== a && b !== b;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  }
  const x = a as Rec;
  const y = b as Rec;
  // React elements (icons inside options) point at fibers, which are cyclic: never walk into them.
  if ("$$typeof" in x || "$$typeof" in y) return x.type === y.type && x.key === y.key;
  const keys = Object.keys(x);
  if (keys.length !== Object.keys(y).length) return false;
  return keys.every((k) => Object.prototype.hasOwnProperty.call(y, k) && deepEquals(x[k], y[k]));
}

/** Objects are the same when their `key` fields match; without a key they are compared deeply. */
export function sameValue(a: unknown, b: unknown, key?: string): boolean {
  if (key && a && b && typeof a === "object" && typeof b === "object") {
    return deepEquals(resolveField(a, key), resolveField(b, key));
  }
  return deepEquals(a, b);
}

const isEmpty = (v: unknown) =>
  v === null ||
  v === undefined ||
  v === "" ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === "object" && !(v instanceof Date) && Object.keys(v as object).length === 0);

/** An empty `value` (such as "") emits the whole option, unless `optionValue` names the field. */
export function dropdownValue(option: any, optionValue?: string): any {
  if (optionValue) return resolveField(option, optionValue);
  const value = option?.value;
  return isEmpty(value) ? option : value;
}

export const multiSelectValue = (option: any): any =>
  option?.value !== undefined ? option.value : option;

export function optionText(option: any, optionLabel?: string): string {
  if (option === null || option === undefined) return "";
  if (typeof option !== "object") return String(option);
  const label = optionLabel ? resolveField(option, optionLabel) : option.label;
  return label === null || label === undefined ? "" : String(label);
}

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase();

/** Case- and accent-insensitive "contains" on any of the comma-separated fields. */
export function filterOptions<T>(options: readonly T[], query: string, fields: string): readonly T[] {
  const needle = fold(query.trim());
  if (!needle) return options;
  const paths = fields.split(",").map((f) => f.trim());
  return options.filter((option) =>
    typeof option === "object"
      ? paths.some((p) => {
          const v = resolveField(option, p);
          return v !== null && v !== undefined && fold(String(v)).includes(needle);
        })
      : fold(String(option)).includes(needle),
  );
}
