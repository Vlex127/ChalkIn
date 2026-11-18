"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { parseRosterCsv, type RosterRow } from "./csv";

export type CourseFormState = { error: string | null };
export type RosterFormState = { error: string | null; message: string | null };

const NOT_CONFIGURED = "Supabase is not configured yet.";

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
