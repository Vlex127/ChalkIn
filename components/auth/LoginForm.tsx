"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, type AuthState } from "@/lib/auth/actions";
import { FormError } from "./FormError";
import { FormField } from "./FormField";

const initial: AuthState = { error: null };

export function LoginForm({ notice }: { notice?: string }) {
  const [state, formAction, pending] = useActionState(login, initial);

  return (
    <>
      {notice ? (
        <p className="mt-4 rounded-xl border border-coral/25 bg-coral/10 px-3 py-2 text-sm text-ink">
          {notice}
        </p>
      ) : null}

      <form action={formAction} className="mt-6 space-y-4">
        <FormField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
        />
        <FormField
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
        <FormError message={state.error} />
        <button
          type="submit"
          disabled={pending}
          className="w-full rounded-xl bg-ink px-4 py-2.5 font-semibold text-chalk transition hover:bg-ink/90 disabled:opacity-60"
        >
          {pending ? "Logging in..." : "Log in"}
        </button>
      </form>

      <p className="mt-6 text-sm text-ink/60">
        New student?{" "}
        <Link
          href="/signup/student"
          className="font-semibold text-ink underline decoration-coral decoration-2 underline-offset-2 transition hover:text-ink/70"
        >
          Create a student account
        </Link>
      </p>
      <p className="mt-2 text-sm text-ink/60">
        Lecturer?{" "}
        <Link
          href="/signup/lecturer"
          className="font-semibold text-ink underline decoration-coral decoration-2 underline-offset-2 transition hover:text-ink/70"
        >
          Create a lecturer account
        </Link>
      </p>
    </>
  );
}
