"use client";

import { useActionState } from "react";
import { AuthSubmitButton } from "@/components/auth/AuthSubmitButton";
import { FormError } from "@/components/auth/FormError";
import { FormField } from "@/components/auth/FormField";
import { createCourse, type CourseFormState } from "@/lib/courses/actions";

const initial: CourseFormState = { error: null };

export function CreateCourseForm() {
  const [state, formAction, pending] = useActionState(createCourse, initial);

  return (
    <form
      action={formAction}
      aria-busy={pending}
      aria-describedby={state.error ? "course-form-error" : undefined}
      className="mt-6 space-y-5"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField
          label="Course code"
          name="code"
          placeholder="CSC 301"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={24}
          required
        />
        <FormField
          label="Semester"
          name="semester"
          placeholder="2026/2027-1"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={24}
          required
        />
      </div>
      <FormField
        label="Course title"
        name="title"
        placeholder="Data Structures"
        maxLength={160}
        hint="Optional. A title helps students recognise the course."
      />
      <FormError message={state.error} id="course-form-error" />
      <AuthSubmitButton
        pending={pending}
        label="Create course"
        pendingLabel="Creating course…"
      />
    </form>
  );
}
