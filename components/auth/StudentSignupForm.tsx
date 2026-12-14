"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUpStudent, type AuthState } from "@/lib/auth/actions";
import { AuthSubmitButton } from "./AuthSubmitButton";
import { FormError } from "./FormError";
import { FormField } from "./FormField";

const initial: AuthState = { error: null };

export function StudentSignupForm() {
  const [state, formAction, pending] = useActionState(signUpStudent, initial);

  return (
    <>
      <form
        action={formAction}
        aria-busy={pending}
        aria-describedby={state.error ? "auth-form-error" : undefined}
        className="mt-7 space-y-5"
      >
        <FormField
          label="Full name"
          name="fullName"
          autoComplete="name"
          maxLength={120}
          required
        />
        <FormField
          label="Matric number"
          name="matricNo"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={40}
          hint="Use the number shown on your class list."
          required
        />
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
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          hint="Use at least 8 characters."
          required
        />
        <FormError message={state.error} />
        <AuthSubmitButton
          pending={pending}
          label="Create student account"
          pendingLabel="Creating account…"
        />
      </form>

      <p className="mt-5 border-l-2 border-coral pl-3 text-sm leading-6 text-ink/70">
        Your matric number must match the lecturer&apos;s class list before an
        attendance record can be accepted.
      </p>
      <div className="mt-6 space-y-1 border-t border-ink/15 pt-4 text-sm text-ink/70">
        <p>
          Already have an account?{" "}
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center font-semibold text-ink underline decoration-coral decoration-2 underline-offset-4"
          >
            Log in
          </Link>
        </p>
        <p>
          Signing up as a lecturer?{" "}
          <Link
            href="/signup/lecturer"
            className="inline-flex min-h-11 items-center font-semibold text-ink underline decoration-coral decoration-2 underline-offset-4"
          >
            Use the lecturer form
          </Link>
        </p>
      </div>
    </>
  );
}
