import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AdminCourseAttendance } from "@/lib/attendance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const csvCell = (value: string | number | null | undefined) => {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const csv = (header: string[], rows: (string | number | null)[][]) =>
  [header, ...rows]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n") + "\r\n";

const download = (body: string, filename: string) =>
  new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });

const isAdmin = async (supabase: SupabaseClient, userId: string) => {
  const { data } = await supabase
    .from("profiles")
    .select("role, approved")
    .eq("id", userId)
    .maybeSingle();
  const profile = data as { role: string; approved: boolean } | null;
  return profile?.role === "admin" && profile.approved;
};

/**
 * GET /api/export/attendance          -> department-wide CSV (admin only)
 * GET /api/export/attendance?course=…  -> per-course roster CSV (lecturer or admin)
 *
 * Middleware skips /api routes, so auth and authorization happen here.
 * Reads go through the user's own session so RLS still applies.
 */
export async function GET(req: Request) {
  let supabase: SupabaseClient;
  try {
    supabase = await createSupabaseServerClient();
  } catch {
    return new Response("Supabase is not configured.", { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("Sign in required.", { status: 401 });

  const courseId = new URL(req.url).searchParams.get("course");

  if (!courseId) {
    if (!(await isAdmin(supabase, user.id))) {
      return new Response("Forbidden.", { status: 403 });
    }

    const { data, error } = await supabase.rpc("admin_course_attendance");
    if (error) return new Response("Export failed.", { status: 500 });

    const courses = (data ?? []) as AdminCourseAttendance[];
    const body = csv(
      [
        "course_code",
        "course_title",
        "semester",
        "lecturers",
        "total_sessions",
        "roster_count",
        "verified_count",
        "flagged_count",
        "pending_count",
        "rejected_count",
      ],
      courses.map((c) => [
        c.course_code,
        c.course_title,
        c.semester,
        c.lecturers,
        c.total_sessions,
        c.roster_count,
        c.verified_count,
        c.flagged_count,
        c.pending_count,
        c.rejected_count,
      ]),
    );
    return download(body, "chalkin-department-attendance.csv");
  }

  if (!UUID.test(courseId)) {
    return new Response("Bad course id.", { status: 400 });
  }

  const admin = await isAdmin(supabase, user.id);
  if (!admin) {
    const { data: link } = await supabase
      .from("course_lecturers")
      .select("course_id")
      .eq("course_id", courseId)
      .eq("lecturer_id", user.id)
      .maybeSingle();
    if (!link) return new Response("Forbidden.", { status: 403 });
  }

  const [courseResult, summaryResult] = await Promise.all([
    supabase
      .from("courses")
      .select("code, title, semester")
      .eq("id", courseId)
      .maybeSingle(),
    supabase
      .from("attendance_summary")
      .select("matric_no, full_name, total_sessions, attended")
      .eq("course_id", courseId)
      .order("matric_no"),
  ]);

  const course = courseResult.data as {
    code: string;
    title: string | null;
    semester: string;
  } | null;
  if (!course) return new Response("Course not found.", { status: 404 });

  const rows = (summaryResult.data ?? []) as {
    matric_no: string;
    full_name: string | null;
    total_sessions: number;
    attended: number;
  }[];

  const body = csv(
    [
      "course_code",
      "course_title",
      "semester",
      "matric_no",
      "full_name",
      "total_sessions",
      "attended",
      "attendance_pct",
    ],
    rows.map((r) => [
      course.code,
      course.title,
      course.semester,
      r.matric_no,
      r.full_name,
      r.total_sessions,
      r.attended,
      r.total_sessions > 0
        ? Math.round((r.attended / r.total_sessions) * 100)
        : "",
    ]),
  );

  const safeCode = course.code.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  return download(body, `chalkin-${safeCode}-attendance.csv`);
}
