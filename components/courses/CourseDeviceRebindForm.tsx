"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  approveStudentDeviceRebind,
  type DeviceRebindState,
} from "@/lib/courses/actions";

const initialState: DeviceRebindState = { error: null };

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-10 rounded-lg bg-ink px-3.5 text-sm font-semibold text-chalk transition-colors hover:bg-ink/90 disabled:cursor-wait disabled:opacity-60"
    >
      {pending ? "Resetting…" : "Approve new phone"}
    </button>
  );
}

export function CourseDeviceRebindForm({
  studentId,
  courseId = null,
}: {
  studentId: string;
  courseId?: string | null;
}) {
  const [state, action] = useActionState(
    approveStudentDeviceRebind.bind(null, courseId),
    initialState,
  );

  return (
    <form action={action} className="flex flex-col items-end gap-1.5">
      <input type="hidden" name="studentId" value={studentId} />
      <SubmitButton />
      {state.error ? (
        <p role="alert" className="max-w-56 text-right text-xs text-red-700">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
