"use client";

import {
  useState,
  type ChangeEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type SyntheticEvent,
} from "react";
import { InputContext, useSlottedContext } from "react-aria-components";
import {
  clampNumber,
  fieldFrame,
  formatNumber,
  readNumberEdit,
  stepNumber,
  type NumberFormatOptions,
} from "./inputNumber.logic";

export type InputNumberChangeEvent = {
  /** Its target is the input, so `target.name` is the `name` prop. */
  originalEvent: SyntheticEvent;
  value: number | null;
};
export type InputNumberValueChangeEvent = InputNumberChangeEvent;

export type InputNumberProps = NumberFormatOptions & {
  /** Set on the input itself, so `<label htmlFor>` works. */
  id?: string;
  name?: string;
  value?: number | null;
  /** Accepted for compatibility and ignored: the field is controlled. */
  defaultValue?: number | null;
  type?: "text";
  inputMode?: HTMLAttributes<HTMLInputElement>["inputMode"];
  className?: string;
  inputClassName?: string;
  /** Called on every edit. */
  onChange?: (event: InputNumberChangeEvent) => void;
  /** Called when the value is committed: on blur, Enter or an arrow step. */
  onValueChange?: (event: InputNumberValueChangeEvent) => void;
};

/** Text being typed. `base` is the value prop at the time of the edit. */
type Draft = { text: string; value: number | null; base: number | null };

const DEFAULT_INPUT_CLASS = "w-full bg-transparent px-2 py-1.5 text-fg";

export function InputNumber({
  id,
  name,
  value: valueProp,
  type = "text",
  inputMode = "decimal",
  className,
  inputClassName = DEFAULT_INPUT_CLASS,
  onChange,
  onValueChange,
  defaultValue: _defaultValue,
  ...options
}: InputNumberProps) {
  // Inside a react-aria TextField, this links the input to its Label.
  const field = useSlottedContext(InputContext);
  const [draft, setDraft] = useState<Draft | null>(null);

  const value = valueProp ?? null;
  // Drop the draft when the parent sets some other value. Null and 0 count as
  // the same, because some parents store an empty field as 0.
  const activeDraft =
    draft && (value === draft.base || (value ?? 0) === (draft.value ?? 0))
      ? draft
      : null;
  const text = activeDraft ? activeDraft.text : formatNumber(value, options);
  const current = activeDraft ? activeDraft.value : value;

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const raw = input.value;
    const caret = input.selectionStart ?? raw.length;
    const edit = readNumberEdit(raw, caret, options);
    if (!edit) {
      // Undo the edit here, so that the caret stays where it was.
      const previousCaret = Math.max(0, caret - (raw.length - text.length));
      input.value = text;
      input.setSelectionRange(previousCaret, previousCaret);
      return;
    }

    const { max } = options;
    const isOverMax =
      max !== undefined && edit.value !== null && edit.value > max;
    const nextValue = isOverMax ? max : edit.value;
    const nextText = isOverMax ? formatNumber(max, options) : edit.text;
    if (nextText !== raw) {
      const nextCaret = isOverMax ? nextText.length : edit.caret;
      input.value = nextText;
      input.setSelectionRange(nextCaret, nextCaret);
    }
    setDraft({ text: nextText, value: nextValue, base: value });
    if (nextValue !== current) {
      onChange?.({ originalEvent: event, value: nextValue });
    }
  };

  const commit = (event: SyntheticEvent) => {
    if (!activeDraft) return;
    const nextValue = clampNumber(activeDraft.value, options);
    setDraft(null);
    if (nextValue !== activeDraft.value) {
      onChange?.({ originalEvent: event, value: nextValue });
    }
    if (nextValue !== value) {
      onValueChange?.({ originalEvent: event, value: nextValue });
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      commit(event);
      return;
    }
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const direction = event.key === "ArrowUp" ? 1 : -1;
    const nextValue = stepNumber(current, direction, options);
    if (nextValue === current) return;
    setDraft({
      text: formatNumber(nextValue, options),
      value: nextValue,
      base: value,
    });
    onChange?.({ originalEvent: event, value: nextValue });
    onValueChange?.({ originalEvent: event, value: nextValue });
  };

  return (
    <span className={`flex ${fieldFrame(className, "w-full")}`}>
      <input
        id={id ?? field?.id}
        aria-label={field?.["aria-label"]}
        aria-labelledby={field?.["aria-labelledby"]}
        name={name}
        type={type}
        inputMode={inputMode}
        role="spinbutton"
        aria-valuenow={current ?? undefined}
        aria-valuetext={text || undefined}
        aria-valuemin={options.min}
        aria-valuemax={options.max}
        autoComplete="off"
        value={text}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onBlur={commit}
        className={`min-w-0 outline-none ${inputClassName}`}
      />
    </span>
  );
}
