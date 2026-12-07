"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { signIn, type SignInState } from "@/app/admin/actions";

const initialState: SignInState = { error: null };

const fieldClass =
  "mt-2 block w-full rounded-[var(--radius-control)] border border-border bg-surface px-3 py-2.5 text-text placeholder:text-text-subtle";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(signIn, initialState);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} className="mt-8 grid gap-5" noValidate>
      <div>
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          className={fieldClass}
          aria-describedby={state.error ? "login-error" : undefined}
        />
      </div>
      <div>
        <label htmlFor="password" className="text-sm font-medium">
          Password
        </label>
        <div className="relative">
          {/* Shown as text, a password must not reach spellcheck services or autocorrect. */}
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            className={`${fieldClass} pr-12`}
            aria-describedby={state.error ? "login-error" : undefined}
          />
          {/* One fixed name plus aria-pressed, so screen readers announce the state. */}
          <button
            type="button"
            onClick={() => setShowPassword((shown) => !shown)}
            aria-label="Show password"
            aria-pressed={showPassword}
            aria-controls="password"
            className="text-text-subtle hover:text-text absolute right-0 bottom-0 flex size-11 items-center justify-center rounded-r-[var(--radius-control)]"
          >
            {showPassword ? (
              <EyeOff aria-hidden="true" className="size-[1.125rem]" />
            ) : (
              <Eye aria-hidden="true" className="size-[1.125rem]" />
            )}
          </button>
        </div>
      </div>
      {state.error ? (
        <p id="login-error" role="alert" className="text-danger text-sm">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="bg-accent text-bg min-h-11 rounded-full px-6 py-3 text-sm font-medium disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
