import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { LecturerApprovalForm } from "@/components/admin/LecturerApprovalForm";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import type {
  AdminCourseAttendance,
  LecturerProfile,
} from "@/lib/attendance";
import { isSupabaseConfigured } from "@/lib/supabase/configured";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Dashboard",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

type Profile = {
  role: string;
  full_name: string | null;
  approved: boolean;
};

const dateFormat = new Intl.DateTimeFormat("en-NG", {
  dateStyle: "medium",
  timeZone: "Africa/Lagos",
});

const percentage = (attended: number, expected: number) =>
  expected > 0 ? Math.round((attended / expected) * 100) : null;

export default async function DashboardPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("profiles")
    .select("role, full_name, approved")
    .eq("id", user.id)
    .maybeSingle();
  const profile = data as Profile | null;

  if (!profile) redirect("/login");
  if (profile.role === "student") redirect("/home");
  if (profile.role === "lecturer" && !profile.approved) redirect("/pending");

  if (profile.role === "admin") {
    const [lecturerResult, attendanceResult] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, full_name, staff_no, approved, created_at")
        .eq("role", "lecturer")
        .order("created_at", { ascending: false }),
      supabase.rpc("admin_course_attendance"),
    ]);

    const lecturers = (lecturerResult.data ?? []) as LecturerProfile[];
    const courses = (attendanceResult.data ?? []) as AdminCourseAttendance[];
    const pending = lecturers.filter((lecturer) => !lecturer.approved);
    const approved = lecturers.filter((lecturer) => lecturer.approved);
    const loadError = lecturerResult.error || attendanceResult.error;
    const verified = courses.reduce(
      (total, course) => total + course.verified_count,
      0,
    );
    const expected = courses.reduce(
      (total, course) =>
        total + course.roster_count * course.total_sessions,
      0,
    );
    const average = percentage(verified, expected);

    return (
      <div className="min-h-dvh bg-chalk">
        <AppHeader section="Departmental head" />
        <main id="main-content" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
          <header className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink/65">
              Departmental head workspace
            </p>
            <h1 className="mt-3 text-pretty font-display text-4xl font-bold tracking-tight">
              Departmental overview
            </h1>
            <p className="mt-4 max-w-2xl leading-7 text-ink/70">
              Approve lecturer access and review attendance across every course
              in the department.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/admin/lecturers"
                className="inline-flex min-h-11 items-center rounded-lg bg-ink px-4 text-sm font-semibold text-chalk transition-colors hover:bg-ink/90"
              >
                Manage lecturer access
              </Link>
              <Link
                href="/admin/attendance"
                className="inline-flex min-h-11 items-center rounded-lg border border-ink/30 px-4 text-sm font-semibold transition-colors hover:bg-paper"
              >
                Open attendance
              </Link>
            </div>
          </header>

          {loadError ? (
            <div
              role="alert"
              className="mt-10 border-l-4 border-red-500 bg-red-50 px-5 py-4 text-sm leading-6 text-red-800"
            >
              Department totals could not be loaded. Refresh the page or try
              again in a few minutes.
            </div>
          ) : (
            <>
              <dl className="mt-10 grid border-y-2 border-ink bg-paper sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-ink/20">
                <div className="p-6">
                  <dt className="text-sm font-semibold text-ink/65">
                    Pending lecturers
                  </dt>
                  <dd className="mt-3 font-display text-4xl font-black tabular-nums">
                    {pending.length}
                  </dd>
                </div>
                <div className="border-t border-ink/20 p-6 sm:border-t-0 lg:border-t-0">
                  <dt className="text-sm font-semibold text-ink/65">
                    Approved lecturers
                  </dt>
                  <dd className="mt-3 font-display text-4xl font-black tabular-nums">
                    {approved.length}
                  </dd>
                </div>
                <div className="border-t border-ink/20 p-6 sm:border-t-0">
                  <dt className="text-sm font-semibold text-ink/65">Courses</dt>
                  <dd className="mt-3 font-display text-4xl font-black tabular-nums">
                    {courses.length}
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
                      {average}% overall attendance
                    </p>
                  ) : null}
                </div>
              </dl>

              <section className="mt-12" aria-labelledby="pending-heading">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-coralDeep">
                      Access control
                    </p>
                    <h2
                      id="pending-heading"
                      className="mt-2 font-display text-2xl font-bold"
                    >
                      Lecturer requests
                    </h2>
                  </div>
                  <Link
                    href="/admin/lecturers"
                    className="text-sm font-semibold text-ink/70 underline decoration-coral decoration-2 underline-offset-4 transition-colors hover:text-ink"
                  >
                    View all lecturers
                  </Link>
                </div>

                {pending.length === 0 ? (
                  <div className="mt-5 border-2 border-dashed border-ink/25 px-5 py-6">
                    <p className="font-semibold">No lecturer requests waiting</p>
                    <p className="mt-1 text-sm leading-6 text-ink/65">
                      New lecturer signups appear here until the departmental
                      head approves them.
                    </p>
                  </div>
                ) : (
                  <ul className="mt-5 divide-y divide-ink/15 border-y border-ink/20 bg-paper">
                    {pending.map((lecturer) => (
                      <li
                        key={lecturer.id}
                        className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold">
                            {lecturer.full_name || "Unnamed lecturer"}
                          </p>
                          <p className="mt-1 text-sm text-ink/65">
                            {lecturer.staff_no
                              ? `Staff ${lecturer.staff_no}`
                              : "No staff number"}
                            {" · "}
                            Requested{" "}
                            {dateFormat.format(new Date(lecturer.created_at))}
                          </p>
                        </div>
                        <LecturerApprovalForm
                          lecturerId={lecturer.id}
                          approved={false}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="mt-12" aria-labelledby="attendance-heading">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-coralDeep">
                      Department records
                    </p>
                    <h2
                      id="attendance-heading"
                      className="mt-2 font-display text-2xl font-bold"
                    >
                      Attendance by course
                    </h2>
                  </div>
                  <Link
                    href="/admin/attendance"
                    className="text-sm font-semibold text-ink/70 underline decoration-coral decoration-2 underline-offset-4 transition-colors hover:text-ink"
                  >
                    Open all attendance
                  </Link>
                </div>

                {courses.length === 0 ? (
                  <div className="mt-5 border-2 border-dashed border-ink/25 px-5 py-6">
                    <p className="font-semibold">No courses yet</p>
                    <p className="mt-1 text-sm leading-6 text-ink/65">
                      Attendance appears after an approved lecturer creates a
                      course and syncs a session.
                    </p>
                  </div>
                ) : (
                  <div className="mt-5 overflow-x-auto border border-ink/20 bg-paper">
                    <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-ink/20 bg-chalk/60 text-xs uppercase tracking-[0.12em] text-ink/60">
                          <th className="px-4 py-3 font-bold">Course</th>
                          <th className="px-4 py-3 font-bold">Lecturer</th>
                          <th className="px-4 py-3 text-right font-bold">
                            Sessions
                          </th>
                          <th className="px-4 py-3 text-right font-bold">
                            Roster
                          </th>
                          <th className="px-4 py-3 text-right font-bold">
                            Verified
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
              </section>
            </>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-chalk">
      <AppHeader section="Lecturer" />
      <main id="main-content" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <header className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink/65">
            Lecturer workspace
          </p>
          <h1 className="mt-3 break-words text-pretty font-display text-4xl font-bold tracking-tight">
            Welcome{profile.full_name ? `, ${profile.full_name}` : ""}
          </h1>
          <p className="mt-4 max-w-2xl leading-7 text-ink/70">
            Courses, class lists, sessions, and attendance records stay in one
            focused workspace.
          </p>
        </header>

        <div className="mt-10 grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
          <section className="border-t-2 border-ink pt-6">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-coralDeep">
              Course workspace
            </p>
            <h2 className="mt-3 font-display text-2xl font-bold">Your courses</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-ink/70">
              Create a course, upload your class list, and open it to review
              attendance as records sync.
            </p>
            <Link
              href="/courses"
              className="mt-6 inline-flex min-h-12 items-center rounded-lg bg-ink px-5 font-semibold text-chalk transition-colors hover:bg-ink/90"
            >
              Open courses
            </Link>
          </section>

          <aside className="border-l-4 border-coral bg-paper px-5 py-5">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink/65">
              Pilot status
            </p>
            <h2 className="mt-3 font-semibold">Pilot flows live</h2>
            <p className="mt-2 text-sm leading-6 text-ink/70">
              Course setup, roster upload, device registration, student
              check-in, and session capture are connected to the offline queue.
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}
