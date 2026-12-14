"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  reviewFlaggedSubmission,
  type ReviewFormState,
} from "@/lib/courses/actions";

const initial: ReviewFormState = { error: null, message: null };

function Buttons() {
  const { pending } = useFormStatus();

  return (
    <div className="flex gap-2">
      <button
        type="submit"
        name="decision"
        value="verified"
        disabled={pending}
        className="min-h-10 rounded-lg bg-ink px-3.5 text-sm font-semibold text-chalk transition-colors hover:bg-ink/90 disabled:cursor-wait disabled:opacity-60"
      >
        {pending ? "Saving…" : "Verify"}
      </button>
      <button
        type="submit"
        name="decision"
        value="rejected"
        disabled={pending}
        className="min-h-10 rounded-lg border border-red-700/50 px-3.5 text-sm font-semibold text-red-800 transition-colors hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
      >
        Reject
      </button>
    </div>
  );
}

export function ReviewSubmissionForm({
  courseId,
  submissionId,
}: {
  courseId: string;
  submissionId: string;
}) {
  const [state, action] = useActionState(
    reviewFlaggedSubmission.bind(null, courseId, submissionId),
    initial,
  );

  return (
    <form action={action} className="flex flex-col items-end gap-1.5">
      <Buttons />
      {state.error ? (
        <p role="alert" className="max-w-56 text-right text-xs text-red-700">
          {state.error}
        </p>
      ) : state.message ? (
        <p className="max-w-56 text-right text-xs text-green-800">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
