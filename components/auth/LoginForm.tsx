"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, type AuthState } from "@/lib/auth/actions";
import { AuthSubmitButton } from "./AuthSubmitButton";
import { FormError } from "./FormError";
import { FormField } from "./FormField";

const initial: AuthState = { error: null };

export function LoginForm({ notice }: { notice?: string }) {
  const [state, formAction, pending] = useActionState(login, initial);

  return (
    <>
      {notice ? (
        <p
          role="status"
          aria-live="polite"
          className="mt-5 border-l-4 border-coral bg-coral/10 px-3.5 py-3 text-sm leading-6 text-ink"
        >
          {notice}
        </p>
      ) : null}

      <form
        action={formAction}
        aria-busy={pending}
        aria-describedby={state.error ? "auth-form-error" : undefined}
        className="mt-7 space-y-5"
      >
        <FormField
          label="Email address"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={254}
          required
        />
        <FormField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          maxLength={72}
          required
        />
        <FormError message={state.error} />
        <AuthSubmitButton
          pending={pending}
          label="Log in"
          pendingLabel="Logging in…"
        />
      </form>

      <div className="mt-8 border-t border-ink/15 pt-5">
        <p className="text-sm font-medium text-ink/70">Need an account?</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Link
            href="/signup/student"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-ink/40 px-3 text-sm font-semibold text-ink transition-colors hover:border-ink/60 hover:bg-ink/5"
          >
            Student sign up
          </Link>
          <Link
            href="/signup/lecturer"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-ink/40 px-3 text-sm font-semibold text-ink transition-colors hover:border-ink/60 hover:bg-ink/5"
          >
            Lecturer sign up
          </Link>
        </div>
      </div>
    </>
  );
}
