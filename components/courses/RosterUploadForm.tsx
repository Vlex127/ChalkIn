"use client";

import { useActionState } from "react";
import { AuthSubmitButton } from "@/components/auth/AuthSubmitButton";
import { FormError } from "@/components/auth/FormError";
import { importRoster, type RosterFormState } from "@/lib/courses/actions";

const initial: RosterFormState = { error: null, message: null };

export function RosterUploadForm({ courseId }: { courseId: string }) {
  const [state, formAction, pending] = useActionState(
    importRoster.bind(null, courseId),
    initial,
  );

  return (
    <form
      action={formAction}
      aria-busy={pending}
      aria-describedby="roster-hint"
      className="mt-5 space-y-4"
    >
      <div>
        <label htmlFor="roster" className="text-sm font-semibold text-ink/80">
          Class list CSV
        </label>
        <input
          id="roster"
          name="roster"
          type="file"
          accept=".csv,text/csv"
          required
          className="mt-2 block w-full cursor-pointer rounded-lg border border-dashed border-ink/40 bg-chalk px-3.5 py-3 text-sm text-ink transition-colors hover:border-ink/60 file:mr-3 file:rounded-md file:border-0 file:bg-ink file:px-3 file:py-2 file:text-sm file:font-semibold file:text-chalk"
        />
        <p id="roster-hint" className="mt-2 text-xs leading-5 text-ink/65">
          Two columns: <code className="font-mono">matric_no,full_name</code>. A
          header row is optional. Re-uploading updates names and keeps existing
          attendance records.
        </p>
      </div>

      <div className="border-l-4 border-lavender bg-paper px-4 py-3">
        <p className="font-mono text-xs leading-5 text-ink/70">
          matric_no,full_name
          <br />
          CSC/2021/001,Ada Obi
          <br />
          CSC/2021/002,Tunde Bello
        </p>
      </div>

      {state.message ? (
        <p
          role="status"
          aria-live="polite"
          className="rounded-lg border border-green-300 bg-green-50 px-3.5 py-3 text-sm leading-6 text-green-900"
        >
          {state.message}
        </p>
      ) : null}

      <FormError message={state.error} id="roster-form-error" />
      <AuthSubmitButton
        pending={pending}
        label="Upload class list"
        pendingLabel="Uploading class list…"
      />
    </form>
  );
}
