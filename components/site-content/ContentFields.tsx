import { FiArrowDown, FiArrowUp, FiPlus, FiTrash2 } from "react-icons/fi";
import ImageField from "./ImageField";
import {
  Path,
  blankOf,
  fieldKind,
  humanize,
  isGroup,
  moveItem,
  summarize,
} from "./fields";

const inputClass =
  "w-full rounded-lg border border-line bg-surface/40 px-3 py-2 text-sm text-fg outline-none transition focus:border-main-color";
const iconButtonClass =
  "inline-flex h-10 w-10 items-center justify-center rounded-full border border-line text-fg-muted transition hover:border-main-color hover:text-main-color disabled:cursor-not-allowed disabled:opacity-30";

export interface ContentFieldProps {
  /** Shown above the field; omitted for the root of a tab and for list items. */
  label?: string;
  /** The matching part of the site's defaults: decides what kind of field this is. */
  shape: unknown;
  value: unknown;
  path: Path;
  siteUrl: string;
  onChange: (path: Path, value: unknown) => void;
}

/** Renders one part of the content tree: a text, an image, a list or a group. */
export default function ContentField(props: ContentFieldProps) {
  const { shape } = props;
  if (typeof shape === "string") return <TextField {...props} />;
  if (Array.isArray(shape)) {
    // A list with no default item has no known item shape, so it cannot be edited.
    return shape.length > 0 ? <ListField {...props} /> : null;
  }
  if (isGroup(shape)) return <GroupField {...props} />;
  return null;
}

function TextField({ label, shape, value, path, siteUrl, onChange }: ContentFieldProps) {
  const text = typeof value === "string" ? value : "";
  const id = "content-" + path.join("-");
  const kind = fieldKind(shape as string, text);
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-xs font-semibold text-fg-muted">
          {label}
        </label>
      )}
      {kind === "image" ? (
        <ImageField
          id={id}
          value={text}
          siteUrl={siteUrl}
          onChange={(next) => onChange(path, next)}
        />
      ) : kind === "longText" ? (
        <textarea
          id={id}
          aria-label={label ? undefined : `Item ${Number(path[path.length - 1]) + 1}`}
          value={text}
          rows={Math.min(12, Math.max(3, Math.ceil(text.length / 90) + text.split("\n").length - 1))}
          onChange={(e) => onChange(path, e.target.value)}
          className={`${inputClass} resize-y leading-relaxed`}
        />
      ) : (
        <input
          id={id}
          aria-label={label ? undefined : `Item ${Number(path[path.length - 1]) + 1}`}
          type="text"
          value={text}
          onChange={(e) => onChange(path, e.target.value)}
          className={inputClass}
        />
      )}
    </div>
  );
}

function GroupField({ label, shape, value, path, siteUrl, onChange }: ContentFieldProps) {
  const group = isGroup(value) ? value : {};
  const fields = Object.entries(shape as Record<string, unknown>).map(([key, child]) => (
    <ContentField
      key={key}
      label={humanize(key)}
      shape={child}
      value={group[key]}
      path={[...path, key]}
      siteUrl={siteUrl}
      onChange={onChange}
    />
  ));
  if (!label) return <div className="flex flex-col gap-4">{fields}</div>;
  return (
    <fieldset className="min-w-0 rounded-xl border border-line p-3 sm:p-4">
      <legend className="px-2 text-sm font-semibold text-fg">{label}</legend>
      <div className="flex flex-col gap-4">{fields}</div>
    </fieldset>
  );
}

function ListField({ label, shape, value, path, siteUrl, onChange }: ContentFieldProps) {
  const itemShape = (shape as unknown[])[0];
  const items = Array.isArray(value) ? value : [];
  const itemsAreText = typeof itemShape === "string";
  const name = label ?? "List";

  const controls = (i: number) => (
    <div className="flex shrink-0 items-center gap-1">
      <button
        type="button"
        aria-label={`Move item ${i + 1} up`}
        disabled={i === 0}
        onClick={() => onChange(path, moveItem(items, i, i - 1))}
        className={iconButtonClass}
      >
        <FiArrowUp size={14} />
      </button>
      <button
        type="button"
        aria-label={`Move item ${i + 1} down`}
        disabled={i === items.length - 1}
        onClick={() => onChange(path, moveItem(items, i, i + 1))}
        className={iconButtonClass}
      >
        <FiArrowDown size={14} />
      </button>
      <button
        type="button"
        aria-label={`Remove item ${i + 1}`}
        onClick={() => onChange(path, items.filter((_, index) => index !== i))}
        className={`${iconButtonClass} hover:border-rose-400 hover:text-rose-900 dark:hover:text-rose-400`}
      >
        <FiTrash2 size={14} />
      </button>
    </div>
  );

  return (
    <fieldset className="min-w-0 rounded-xl border border-line p-3 sm:p-4">
      <legend className="px-2 text-sm font-semibold text-fg">
        {name} <span className="font-normal text-fg-subtle">({items.length})</span>
      </legend>
      <div className="flex flex-col gap-3">
        {items.map((item, i) =>
          itemsAreText ? (
            // Index keys are safe here: every input is controlled, so a moved
            // or removed item re-renders with the right text.
            <div key={i} className="flex flex-col items-end gap-2 sm:flex-row sm:items-start">
              <div className="w-full min-w-0 sm:flex-1">
                <ContentField
                  shape={itemShape}
                  value={item}
                  path={[...path, i]}
                  siteUrl={siteUrl}
                  onChange={onChange}
                />
              </div>
              {controls(i)}
            </div>
          ) : (
            <div key={i} className="rounded-lg border border-line bg-surface/30 p-3">
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="min-w-0 break-words text-xs font-semibold text-fg-muted">
                  <span className="text-main-color">#{i + 1}</span>{" "}
                  {summarize(item)}
                </p>
                {controls(i)}
              </div>
              <ContentField
                shape={itemShape}
                value={item}
                path={[...path, i]}
                siteUrl={siteUrl}
                onChange={onChange}
              />
            </div>
          ),
        )}
        <button
          type="button"
          onClick={() => onChange(path, [...items, blankOf(itemShape)])}
          className="inline-flex min-h-10 items-center gap-2 self-start rounded-full border border-dashed border-line px-3 py-1.5 text-xs font-semibold text-fg-muted transition hover:border-main-color hover:text-main-color"
        >
          <FiPlus />
          Add to {name.toLowerCase()}
        </button>
      </div>
    </fieldset>
  );
}
