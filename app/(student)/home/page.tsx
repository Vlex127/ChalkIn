import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { AttendanceSummary } from "@/components/student/AttendanceSummary";
import { StudentCheckIn } from "@/components/student/StudentCheckIn";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import type { StudentCourse } from "@/lib/attendance";
import { isSupabaseConfigured } from "@/lib/supabase/configured";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Home",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

type Profile = {
  role: string;
  full_name: string | null;
};

type AttendanceRow = {
  course_id: string;
  course_code: string;
  course_title: string | null;
  total_sessions: number | string;
  attended: number | string;
};

export default async function StudentHomePage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .maybeSingle();
  const profile = data as Profile | null;

  if (!profile) redirect("/login");
  if (profile.role !== "student") redirect("/dashboard");

  const { data: attendanceData, error: attendanceError } =
    await supabase.rpc("my_attendance");
  const courses: StudentCourse[] = ((attendanceData ?? []) as AttendanceRow[])
    .map((row) => ({
      courseId: row.course_id,
      courseCode: row.course_code,
      courseTitle: row.course_title,
      totalSessions: Number(row.total_sessions),
      attended: Number(row.attended),
    }))
    .sort((a, b) => a.courseCode.localeCompare(b.courseCode));

  return (
    <div className="min-h-dvh bg-chalk">
      <AppHeader
        homeHref="/home"
        homeLabel="ChalkIn student home"
        section="Student"
      />
      <main
        id="main-content"
        className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14"
      >
        <header className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink/65">
            Student home
          </p>
          <h1 className="mt-3 break-words text-pretty font-display text-4xl font-bold tracking-tight">
            Welcome{profile.full_name ? `, ${profile.full_name}` : ""}
          </h1>
          <p className="mt-4 max-w-2xl leading-7 text-ink/70">
            Pick your course and enter the code on the board. The check-in is
            saved on this phone first and syncs when you have data. Use Sync now
            to confirm it reached the server.
          </p>
        </header>

        {attendanceError ? (
          <div
            role="alert"
            className="mt-10 border-l-4 border-red-500 bg-red-50 px-5 py-4 text-sm leading-6 text-red-800"
          >
            Your courses could not be loaded. Refresh the page or try again in a
            few minutes.
          </div>
        ) : (
          <div className="mt-10 grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
            <StudentCheckIn userId={user.id} courses={courses} />
            <AttendanceSummary courses={courses} />
          </div>
        )}
      </main>
    </div>
  );
}
