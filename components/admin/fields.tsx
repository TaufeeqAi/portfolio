"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { useAdminForm, useFieldError } from "./admin-form";
import { buttonClass, fieldClass } from "./styles";

/**
 * Admin form fields. Ids come from useId: Activity keeps visited pages in the
 * DOM, so a fixed id could exist twice. Each field shows its hint and its
 * server-side error, both linked with aria-describedby.
 */

function describedBy(...ids: (string | false | undefined)[]): string | undefined {
  const list = ids.filter(Boolean).join(" ");
  return list || undefined;
}

function Label({
  htmlFor,
  children,
  required,
}: {
  htmlFor: string;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <label htmlFor={htmlFor} className="text-sm font-medium">
      {children}
      {required ? <span className="text-text-subtle font-normal"> (required)</span> : null}
    </label>
  );
}

function Hint({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="text-text-subtle mt-1 text-sm">
      {children}
    </p>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="text-danger mt-2 text-sm">
      {message}
    </p>
  );
}

type TextFieldProps = {
  name: string;
  label: string;
  defaultValue?: string | null;
  hint?: ReactNode;
  required?: boolean;
  maxLength?: number;
  type?: "text" | "email" | "url" | "date" | "search";
  placeholder?: string;
  autoComplete?: string;
  inputMode?: "text" | "email" | "url" | "numeric";
  disabled?: boolean;
  className?: string;
  onValueChange?: (value: string) => void;
};

export function TextField({
  name,
  label,
  defaultValue,
  hint,
  required,
  maxLength,
  type = "text",
  placeholder,
  autoComplete = "off",
  inputMode,
  disabled,
  className,
  onValueChange,
}: TextFieldProps) {
  const id = useId();
  const error = useFieldError(name);
  return (
    <div className={className}>
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      {hint ? <Hint id={`${id}-hint`}>{hint}</Hint> : null}
      <input
        id={id}
        name={name}
        type={type}
        defaultValue={defaultValue ?? ""}
        required={required}
        maxLength={maxLength}
        placeholder={placeholder}
        autoComplete={autoComplete}
        inputMode={inputMode}
        disabled={disabled}
        onChange={onValueChange ? (event) => onValueChange(event.target.value) : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(hint ? `${id}-hint` : undefined, error && `${id}-error`)}
        className={fieldClass}
      />
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

export function TextArea({
  name,
  label,
  defaultValue,
  hint,
  required,
  maxLength,
  rows = 4,
  className,
}: {
  name: string;
  label: string;
  defaultValue?: string | null;
  hint?: ReactNode;
  required?: boolean;
  maxLength?: number;
  rows?: number;
  className?: string;
}) {
  const id = useId();
  const error = useFieldError(name);
  const [length, setLength] = useState(defaultValue?.length ?? 0);
  return (
    <div className={className}>
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      {hint ? <Hint id={`${id}-hint`}>{hint}</Hint> : null}
      <textarea
        id={id}
        name={name}
        rows={rows}
        defaultValue={defaultValue ?? ""}
        required={required}
        maxLength={maxLength}
        onInput={(event) => setLength(event.currentTarget.value.length)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(hint ? `${id}-hint` : undefined, error && `${id}-error`)}
        className={cn(fieldClass, "leading-relaxed")}
      />
      {maxLength ? (
        <p className="text-text-subtle mt-1 text-right font-mono text-xs">
          {length.toLocaleString("en")} / {maxLength.toLocaleString("en")}
        </p>
      ) : null}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

export function SelectField({
  name,
  label,
  defaultValue,
  options,
  hint,
  required,
  className,
}: {
  name: string;
  label: string;
  defaultValue?: string | null;
  options: readonly { value: string; label: string }[];
  hint?: ReactNode;
  required?: boolean;
  className?: string;
}) {
  const id = useId();
  const error = useFieldError(name);
  return (
    <div className={className}>
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      {hint ? <Hint id={`${id}-hint`}>{hint}</Hint> : null}
      <select
        id={id}
        name={name}
        defaultValue={defaultValue ?? ""}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(hint ? `${id}-hint` : undefined, error && `${id}-error`)}
        className={fieldClass}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

export function CheckboxField({
  name,
  label,
  defaultChecked,
  hint,
  className,
  onCheckedChange,
}: {
  name: string;
  label: string;
  defaultChecked?: boolean;
  hint?: ReactNode;
  className?: string;
  onCheckedChange?: (checked: boolean) => void;
}) {
  const id = useId();
  const error = useFieldError(name);
  return (
    <div className={className}>
      <div className="flex min-h-11 items-center gap-3">
        <input
          id={id}
          name={name}
          type="checkbox"
          defaultChecked={defaultChecked}
          onChange={
            onCheckedChange ? (event) => onCheckedChange(event.currentTarget.checked) : undefined
          }
          aria-describedby={describedBy(hint ? `${id}-hint` : undefined, error && `${id}-error`)}
          className="accent-accent size-5 shrink-0"
        />
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="text-text-subtle text-sm sm:pl-8">
          {hint}
        </p>
      ) : null}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

export function CheckboxGroup({
  name,
  legend,
  options,
  defaultValues,
  hint,
  className,
}: {
  name: string;
  legend: string;
  options: readonly { value: string; label: string; detail?: string }[];
  defaultValues: readonly string[];
  hint?: ReactNode;
  className?: string;
}) {
  const id = useId();
  const error = useFieldError(name);
  return (
    <fieldset
      className={className}
      aria-describedby={describedBy(hint ? `${id}-hint` : undefined, error && `${id}-error`)}
    >
      <legend className="text-sm font-medium">{legend}</legend>
      {hint ? <Hint id={`${id}-hint`}>{hint}</Hint> : null}
      <div className="mt-2 grid gap-x-6 sm:grid-cols-2">
        {options.map((option) => (
          <label key={option.value} className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              name={name}
              value={option.value}
              defaultChecked={defaultValues.includes(option.value)}
              className="accent-accent size-5 shrink-0"
            />
            <span>
              {option.label}
              {option.detail ? <span className="text-text-subtle"> · {option.detail}</span> : null}
            </span>
          </label>
        ))}
      </div>
      <FieldError id={`${id}-error`} message={error} />
    </fieldset>
  );
}

/**
 * A list of short items (technologies, tags, interests) edited as chips. Enter
 * or comma adds the typed item; leaving the box adds it too, so nothing typed
 * is lost on save. Each item is submitted as a repeated `name` field.
 */
export function ListField({
  name,
  label,
  defaultValue,
  hint,
  maxItems,
  maxLength,
  placeholder = "Type and press Enter",
  className,
}: {
  name: string;
  label: string;
  defaultValue: readonly string[];
  hint?: ReactNode;
  maxItems: number;
  maxLength: number;
  placeholder?: string;
  className?: string;
}) {
  const id = useId();
  const error = useFieldError(name);
  const { markDirty } = useAdminForm();
  const [items, setItems] = useState<string[]>([...defaultValue]);
  const [draft, setDraft] = useState("");
  const full = items.length >= maxItems;

  function commit() {
    const value = draft.trim();
    if (value === "" || full) return;
    if (!items.some((item) => item.toLowerCase() === value.toLowerCase())) {
      setItems([...items, value]);
      markDirty();
    }
    setDraft("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      commit();
    } else if (event.key === "Backspace" && draft === "" && items.length > 0) {
      setItems(items.slice(0, -1));
      markDirty();
    }
  }

  return (
    <fieldset
      className={className}
      aria-describedby={describedBy(hint ? `${id}-hint` : undefined, error && `${id}-error`)}
    >
      <legend className="text-sm font-medium">{label}</legend>
      {hint ? <Hint id={`${id}-hint`}>{hint}</Hint> : null}
      {items.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label={`${label}: ${items.length} added`}>
          {items.map((item) => (
            <li
              key={item}
              className="border-border bg-bg-soft text-text inline-flex items-center gap-1 rounded-full border py-0.5 pr-1 pl-3 font-mono text-xs"
            >
              {item}
              <button
                type="button"
                onClick={() => {
                  setItems(items.filter((existing) => existing !== item));
                  markDirty();
                }}
                aria-label={`Remove ${item}`}
                className="text-text-subtle hover:text-text flex size-7 items-center justify-center rounded-full"
              >
                <X aria-hidden="true" className="size-3.5" />
              </button>
              <input type="hidden" name={name} value={item} />
            </li>
          ))}
        </ul>
      ) : null}
      <div className="mt-2 flex gap-2">
        <label htmlFor={id} className="sr-only">
          Add to {label}
        </label>
        <input
          id={id}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          onBlur={commit}
          maxLength={maxLength}
          disabled={full}
          placeholder={full ? `Limit of ${maxItems} reached` : placeholder}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          className={cn(fieldClass, "mt-0")}
        />
        <button
          type="button"
          onClick={commit}
          disabled={full}
          className={buttonClass("secondary", "shrink-0")}
        >
          Add
        </button>
      </div>
      <FieldError id={`${id}-error`} message={error} />
    </fieldset>
  );
}
