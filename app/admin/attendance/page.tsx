import type { Metadata } from "next";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import type { AdminCourseAttendance } from "@/lib/attendance";
import { requireAdmin } from "@/lib/admin/guard";
import { isSupabaseConfigured } from "@/lib/supabase/configured";

export const metadata: Metadata = {
  title: "Department attendance",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

const percentage = (attended: number, expected: number) =>
  expected > 0 ? Math.round((attended / expected) * 100) : null;

export default async function AdminAttendancePage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.rpc("admin_course_attendance");
  const courses = (data ?? []) as AdminCourseAttendance[];

  const sessions = courses.reduce(
    (total, course) => total + course.total_sessions,
    0,
  );
  const students = courses.reduce(
    (total, course) => total + course.roster_count,
    0,
  );
  const verified = courses.reduce(
    (total, course) => total + course.verified_count,
    0,
  );
  const flagged = courses.reduce(
    (total, course) => total + course.flagged_count,
    0,
  );
  const expected = courses.reduce(
    (total, course) => total + course.roster_count * course.total_sessions,
    0,
  );
  const average = percentage(verified, expected);

  return (
    <div className="min-h-dvh bg-chalk">
      <AppHeader section="Departmental head" />
      <main
        id="main-content"
        className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14"
      >
        <header className="max-w-3xl">
          <Link
            href="/dashboard"
            className="text-sm font-semibold text-ink/65 underline decoration-coral decoration-2 underline-offset-4 hover:text-ink"
          >
            Back to overview
          </Link>
          <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-ink/65">
            Department records
          </p>
          <h1 className="mt-3 font-display text-4xl font-bold tracking-tight">
            Attendance
          </h1>
          <p className="mt-4 max-w-2xl leading-7 text-ink/70">
            Every course, its synced sessions, and the check-ins verified
            against those sessions. Open a course to see the student breakdown.
          </p>
          <a
            href="/api/export/attendance"
            className="mt-5 inline-flex min-h-11 items-center rounded-lg border border-ink/40 bg-paper px-4 text-sm font-semibold text-ink/75 transition-colors hover:border-ink/60 hover:text-ink"
          >
            Export CSV
          </a>
        </header>

        {error ? (
          <div
            role="alert"
            className="mt-8 border-l-4 border-red-500 bg-red-50 px-5 py-4 text-sm leading-6 text-red-800"
          >
            Attendance totals could not be loaded. Refresh the page or try again.
          </div>
        ) : (
          <>
            <dl className="mt-10 grid border-y-2 border-ink bg-paper sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-ink/20">
              <div className="p-6">
                <dt className="text-sm font-semibold text-ink/65">Courses</dt>
                <dd className="mt-3 font-display text-4xl font-black tabular-nums">
                  {courses.length}
                </dd>
              </div>
              <div className="border-t border-ink/20 p-6 sm:border-t-0 lg:border-t-0">
                <dt className="text-sm font-semibold text-ink/65">
                  Synced sessions
                </dt>
                <dd className="mt-3 font-display text-4xl font-black tabular-nums">
                  {sessions}
                </dd>
              </div>
              <div className="border-t border-ink/20 p-6 sm:border-t-0">
                <dt className="text-sm font-semibold text-ink/65">
                  Roster entries
                </dt>
                <dd className="mt-3 font-display text-4xl font-black tabular-nums">
                  {students}
                </dd>
              </div>
              <div className="border-t border-ink/20 p-6 sm:border-t-0">
                <dt className="text-sm font-semibold text-ink/65">
                  Verified check-ins
                </dt>
                <dd className="mt-3 font-display text-4xl font-black tabular-nums">
                  {verified}
                </dd>
                {average !== null ? (
                  <p className="mt-1 text-xs text-ink/60">
                    {average}% overall · {flagged} flagged
                  </p>
                ) : null}
              </div>
            </dl>

            {courses.length === 0 ? (
              <p className="mt-10 border-2 border-dashed border-ink/25 px-5 py-8 text-sm leading-6 text-ink/65">
                No courses yet. Attendance appears after an approved lecturer
                creates a course and syncs a session.
              </p>
            ) : (
              <div className="mt-10 overflow-x-auto border border-ink/20 bg-paper">
                <table className="w-full min-w-[900px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-ink/20 bg-chalk/60 text-xs uppercase tracking-[0.12em] text-ink/60">
                      <th className="px-4 py-3 font-bold">Course</th>
                      <th className="px-4 py-3 font-bold">Lecturer</th>
                      <th className="px-4 py-3 text-right font-bold">
                        Sessions
                      </th>
                      <th className="px-4 py-3 text-right font-bold">Roster</th>
                      <th className="px-4 py-3 text-right font-bold">
                        Verified
                      </th>
                      <th className="px-4 py-3 text-right font-bold">
                        Flagged
                      </th>
                      <th className="px-4 py-3 text-right font-bold">
                        Pending
                      </th>
                      <th className="px-4 py-3 text-right font-bold">
                        Attendance
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink/10">
                    {courses.map((course) => {
                      const rate = percentage(
                        course.verified_count,
                        course.roster_count * course.total_sessions,
                      );
                      return (
                        <tr key={course.course_id}>
                          <td className="px-4 py-3">
                            <Link
                              href={`/admin/attendance/${course.course_id}`}
                              className="font-semibold underline decoration-coral decoration-2 underline-offset-4 hover:text-ink/70"
                            >
                              {course.course_code}
                            </Link>
                            <p className="mt-1 max-w-64 truncate text-xs text-ink/60">
                              {course.course_title ?? course.semester}
                            </p>
                          </td>
                          <td className="max-w-56 truncate px-4 py-3 text-ink/70">
                            {course.lecturers}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {course.total_sessions}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {course.roster_count}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {course.verified_count}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {course.flagged_count}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {course.pending_count}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums">
                            {rate === null ? "—" : `${rate}%`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
