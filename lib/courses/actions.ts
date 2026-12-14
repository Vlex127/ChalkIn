"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseRosterCsv, type RosterRow } from "./csv";

export type CourseFormState = { error: string | null };
export type RosterFormState = { error: string | null; message: string | null };
export type ReviewFormState = { error: string | null; message: string | null };
export type DeviceRebindState = { error: string | null };

const NOT_CONFIGURED = "Supabase is not configured yet.";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const read = (formData: FormData, key: string) => {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
};

const courseSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Enter the course code.")
    .max(24, "Keep the course code under 24 characters."),
  title: z.string().trim().max(160, "Keep the title under 160 characters."),
  semester: z
    .string()
    .trim()
    .min(3, "Enter the semester.")
    .max(24, "Keep the semester under 24 characters."),
});

const courseError = (message: string) => {
  if (message.includes("not_approved")) {
    return "Your lecturer account is still waiting for approval.";
  }
  console.error("create_course failed", message);
  return "The course could not be created. Try again.";
};

export async function createCourse(
  _prev: CourseFormState,
  formData: FormData,
): Promise<CourseFormState> {
  const parsed = courseSchema.safeParse({
    code: read(formData, "code"),
    title: read(formData, "title"),
    semester: read(formData, "semester"),
  });
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Check the form and try again.",
    };
  }

  let supabase;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    return { error: NOT_CONFIGURED };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase.rpc("create_course", {
    p_code: parsed.data.code,
    p_title: parsed.data.title || null,
    p_semester: parsed.data.semester,
  });
  if (error) return { error: courseError(error.message) };
  if (!data) {
    return { error: "The course was created but its id was not returned. Refresh the page." };
  }

  revalidatePath("/courses");
  redirect(`/courses/${String(data)}`);
}

const rosterError = (message: string) => {
  if (message.includes("not_allowed")) {
    return "You do not teach this course.";
  }
  console.error("import_roster failed", message);
  return "The class list could not be saved. Try again.";
};

export async function importRoster(
  courseId: string,
  _prev: RosterFormState,
  formData: FormData,
): Promise<RosterFormState> {
  const file = formData.get("roster");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a CSV file to upload.", message: null };
  }
  if (file.size > 1_000_000) {
    return { error: "Keep the file under 1 MB.", message: null };
  }

  let rows: RosterRow[];
  let skipped = 0;
  try {
    ({ rows, skipped } = parseRosterCsv(await file.text()));
  } catch {
    return { error: "The file could not be read as CSV.", message: null };
  }

  if (rows.length === 0) {
    return {
      error: "No valid rows found. Use a matric_no,full_name CSV.",
      message: null,
    };
  }
  if (rows.length > 3000) {
    return { error: "Upload 3,000 rows or fewer at a time.", message: null };
  }

  let supabase;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    return { error: NOT_CONFIGURED, message: null };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data, error } = await supabase.rpc("import_roster", {
    p_course: courseId,
    p_rows: rows,
  });
  if (error) return { error: rosterError(error.message), message: null };

  const saved = typeof data === "number" ? data : rows.length;
  revalidatePath(`/courses/${courseId}`);
  revalidatePath("/courses");

  const skippedText = skipped > 0 ? ` ${skipped} row${skipped === 1 ? "" : "s"} skipped.` : "";
  return {
    error: null,
    message: `Saved ${saved} row${saved === 1 ? "" : "s"}.${skippedText}`,
  };
}

const reviewError = (message: string) => {
  if (message.includes("not_allowed")) {
    return "You do not teach this course.";
  }
  if (message.includes("bad_status")) {
    return "That review action is not valid.";
  }
  console.error("review_submission failed", message);
  return "The check-in could not be updated. Try again.";
};

export async function reviewFlaggedSubmission(
  courseId: string,
  submissionId: string,
  _prev: ReviewFormState,
  formData: FormData,
): Promise<ReviewFormState> {
  if (!UUID.test(courseId) || !UUID.test(submissionId)) {
    return { error: "That check-in is not valid.", message: null };
  }

  const decision = read(formData, "decision");
  if (decision !== "verified" && decision !== "rejected") {
    return { error: "That review action is not valid.", message: null };
  }

  let supabase;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    return { error: NOT_CONFIGURED, message: null };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase.rpc("review_submission", {
    p_id: submissionId,
    p_status: decision,
  });
  if (error) return { error: reviewError(error.message), message: null };

  revalidatePath(`/courses/${courseId}`);
  revalidatePath("/courses");
  revalidatePath("/home");
  revalidatePath("/dashboard");
  revalidatePath("/admin/attendance");
  revalidatePath(`/admin/attendance/${courseId}`);

  return {
    error: null,
    message: decision === "verified" ? "Check-in verified." : "Check-in rejected.",
  };
}

export async function approveStudentDeviceRebind(
  courseId: string | null,
  _prev: DeviceRebindState,
  formData: FormData,
): Promise<DeviceRebindState> {
  const studentId = read(formData, "studentId");
  if (!UUID.test(studentId) || (courseId !== null && !UUID.test(courseId))) {
    return { error: "That request is not valid." };
  }

  let supabase;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    return { error: NOT_CONFIGURED };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in again to continue." };

  const { data: profileData } = await supabase
    .from("profiles")
    .select("role, approved")
    .eq("id", user.id)
    .maybeSingle();
  const profile = profileData as { role: string; approved: boolean } | null;

  if (
    !profile?.approved ||
    (profile.role !== "lecturer" && profile.role !== "admin")
  ) {
    return {
      error: "Only an approved lecturer or departmental head can reset phones.",
    };
  }

  const { error } = await supabase.rpc("revoke_student_device", {
    p_student: studentId,
  });
  if (error) {
    if (error.message.includes("not_allowed")) {
      return {
        error: "You do not teach a course this student is enrolled in.",
      };
    }
    console.error("approveStudentDeviceRebind failed", {
      code: error.code,
      message: error.message,
    });
    return { error: "Could not reset the phone. Try again." };
  }

  revalidatePath("/courses");
  if (courseId !== null) {
    revalidatePath(`/courses/${courseId}`);
  }
  revalidatePath("/admin/lecturers");
  revalidatePath("/bind");
  return { error: null };
}
