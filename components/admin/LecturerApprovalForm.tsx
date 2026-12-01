"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  setLecturerApproval,
  type AdminActionState,
} from "@/lib/admin/actions";

const initialState: AdminActionState = { error: null };

function SubmitButton({ approved }: { approved: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className={
        approved
          ? "min-h-10 rounded-lg border border-ink/30 px-3.5 text-sm font-semibold transition-colors hover:bg-chalk disabled:cursor-wait disabled:opacity-60"
          : "min-h-10 rounded-lg bg-ink px-3.5 text-sm font-semibold text-chalk transition-colors hover:bg-ink/90 disabled:cursor-wait disabled:opacity-60"
      }
    >
      {pending
        ? approved
          ? "Revoking…"
          : "Approving…"
        : approved
          ? "Revoke access"
          : "Approve"}
    </button>
  );
}

export function LecturerApprovalForm({
  lecturerId,
  approved,
}: {
  lecturerId: string;
  approved: boolean;
}) {
  const [state, action] = useActionState(setLecturerApproval, initialState);

  return (
    <form action={action} className="flex flex-col items-end gap-1.5">
      <input type="hidden" name="lecturerId" value={lecturerId} />
      <input type="hidden" name="approved" value={String(!approved)} />
      <SubmitButton approved={approved} />
      {state.error ? (
        <p role="alert" className="max-w-56 text-right text-xs text-red-700">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
