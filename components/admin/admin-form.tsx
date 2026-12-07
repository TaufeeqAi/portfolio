"use client";

import {
  createContext,
  use,
  useEffect,
  useId,
  useState,
  useTransition,
  type FormEvent,
  type ReactNode,
} from "react";
import type { ActionResult, FieldErrors } from "@/lib/admin/result";
import { runAction } from "./run-action";
import { buttonClass, type ButtonVariant } from "./styles";
import { toast } from "./toaster";
import { setFormDirty } from "./unsaved-changes";

type FormContextValue = {
  errors: FieldErrors;
  pending: boolean;
  dirty: boolean;
  markDirty: () => void;
};

const FormContext = createContext<FormContextValue>({
  errors: {},
  pending: false,
  dirty: false,
  markDirty: () => {},
});

export function useFieldError(name: string): string | undefined {
  return use(FormContext).errors[name]?.[0];
}

export function useAdminForm(): FormContextValue {
  return use(FormContext);
}

/**
 * Every admin form. Submits to a Server Action without React's automatic form
 * reset, so a rejected submission keeps what was typed; shows field errors
 * inline and the outcome as a toast; ignores repeat submits while one is in
 * flight; and reports unsaved edits to the leave-page guard.
 */
export function AdminForm({
  action,
  children,
  className,
  label,
  resetOnSuccess = false,
  trackChanges = true,
  onSuccess,
}: {
  action: (form: FormData) => Promise<ActionResult>;
  children: ReactNode;
  className?: string;
  /** Accessible name, for pages with several forms. */
  label?: string;
  /** Clear the inputs after a successful submit (forms that add a new entry). */
  resetOnSuccess?: boolean;
  trackChanges?: boolean;
  onSuccess?: () => void;
}) {
  const formKey = useId();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!trackChanges) return;
    setFormDirty(formKey, dirty);
    return () => setFormDirty(formKey, false);
  }, [formKey, dirty, trackChanges]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const data = new FormData(form, submitter);
    startTransition(async () => {
      const result = await runAction(() => action(data));
      if (result.ok) {
        setErrors({});
        setDirty(false);
        toast.success(result.message);
        if (resetOnSuccess) form.reset();
        onSuccess?.();
      } else {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.message);
        window.requestAnimationFrame(() => {
          form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
        });
      }
    });
  }

  return (
    <FormContext value={{ errors, pending, dirty, markDirty: () => setDirty(true) }}>
      <form
        onSubmit={submit}
        onInput={() => setDirty(true)}
        onChange={() => setDirty(true)}
        noValidate
        aria-label={label}
        aria-busy={pending}
        className={className}
      >
        {children}
      </form>
    </FormContext>
  );
}

export function SubmitButton({
  children,
  pendingLabel = "Saving…",
  variant = "primary",
  className,
  name,
  value,
}: {
  children: ReactNode;
  pendingLabel?: string;
  variant?: ButtonVariant;
  className?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useAdminForm();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      className={buttonClass(variant, className)}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
