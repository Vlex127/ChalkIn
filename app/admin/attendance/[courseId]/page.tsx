import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { ReviewSubmissionForm } from "@/components/courses/ReviewSubmissionForm";
import type { AdminCourseAttendance } from "@/lib/attendance";
import { requireAdmin } from "@/lib/admin/guard";
import { isSupabaseConfigured } from "@/lib/supabase/configured";

export const metadata: Metadata = {
  title: "Course attendance",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

type Course = {
  id: string;
  code: string;
  title: string | null;
  semester: string;
};

type SummaryRow = {
  student_id: string | null;
  matric_no: string;
  full_name: string | null;
  total_sessions: number;
  attended: number;
};

type Session = {
  id: string;
  code: string;
  opened_at: string;
  closed_at: string | null;
  received_at: string;
};

type SubmissionStatus = {
  student_id: string;
  status: string;
};

type FlaggedSubmission = {
  id: string;
  student_id: string;
  code_entered: string;
  client_ts: string;
  received_at: string;
  flag_reason: string | null;
};

type StudentProfile = {
  id: string;
  full_name: string | null;
  matric_no: string | null;
};

type Lecturer = {
  full_name: string;
  staff_no: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const dateFormat = new Intl.DateTimeFormat("en-NG", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Lagos",
});

const formatDate = (value: string | null) =>
  value ? dateFormat.format(new Date(value)) : "—";

const percentage = (attended: number, expected: number) =>
  expected > 0 ? Math.round((attended / expected) * 100) : null;

export default async function AdminCourseAttendancePage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const { courseId } = await params;
  if (!UUID.test(courseId)) notFound();

  const { supabase } = await requireAdmin();

  const [courseResult, summaryResult, sessionResult, linkResult, aggregateResult, statusResult, flaggedResult] =
    await Promise.all([
      supabase
        .from("courses")
        .select("id, code, title, semester")
        .eq("id", courseId)
        .maybeSingle(),
      supabase
        .from("attendance_summary")
        .select("student_id, matric_no, full_name, total_sessions, attended")
        .eq("course_id", courseId)
        .order("matric_no"),
      supabase
        .from("sessions")
        .select("id, code, opened_at, closed_at, received_at")
        .eq("course_id", courseId)
        .order("opened_at", { ascending: false })
        .limit(50),
      supabase
        .from("course_lecturers")
        .select("lecturer_id")
        .eq("course_id", courseId),
      supabase.rpc("admin_course_attendance"),
      supabase
        .from("submissions")
        .select("student_id, status")
        .eq("course_id", courseId),
      supabase
        .from("submissions")
        .select(
          "id, student_id, code_entered, client_ts, received_at, flag_reason",
        )
        .eq("course_id", courseId)
        .eq("status", "flagged")
        .order("received_at", { ascending: false })
        .limit(50),
    ]);

  const course = courseResult.data as Course | null;
  if (!course) notFound();

  const summary = (summaryResult.data ?? []) as SummaryRow[];
  const sessions = (sessionResult.data ?? []) as Session[];
  const lecturerIds = (linkResult.data ?? []).map(
    (link: { lecturer_id: string }) => link.lecturer_id,
  );
  const lecturerResult = lecturerIds.length
    ? await supabase
        .from("profiles")
        .select("full_name, staff_no")
        .in("id", lecturerIds)
    : { data: [] as Lecturer[] };
  const lecturers = (lecturerResult.data ?? []) as Lecturer[];

  const flaggedRows = (flaggedResult.data ?? []) as FlaggedSubmission[];
  const flaggedStudentIds = [...new Set(flaggedRows.map((row) => row.student_id))];
  const flaggedProfiles = new Map<string, StudentProfile>();
  if (flaggedStudentIds.length > 0) {
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name, matric_no")
      .in("id", flaggedStudentIds);
    for (const student of (data ?? []) as StudentProfile[]) {
      flaggedProfiles.set(student.id, student);
    }
  }
  const aggregate = (
    (aggregateResult.data ?? []) as AdminCourseAttendance[]
  ).find((row) => row.course_id === courseId);

  const statusCounts = new Map<
    string,
    { flagged: number; pending: number; rejected: number }
  >();
  for (const submission of (statusResult.data ?? []) as SubmissionStatus[]) {
    const current = statusCounts.get(submission.student_id) ?? {
      flagged: 0,
      pending: 0,
      rejected: 0,
    };
    if (submission.status === "flagged") current.flagged += 1;
    if (submission.status === "pending") current.pending += 1;
    if (submission.status === "rejected") current.rejected += 1;
    statusCounts.set(submission.student_id, current);
  }

  const rosterCount = aggregate?.roster_count ?? summary.length;
  const sessionCount = aggregate?.total_sessions ?? sessions.length;
  const verified =
    aggregate?.verified_count ??
    summary.reduce((total, row) => total + row.attended, 0);
  const flagged =
    aggregate?.flagged_count ??
    [...statusCounts.values()].reduce((total, row) => total + row.flagged, 0);
  const pending =
    aggregate?.pending_count ??
    [...statusCounts.values()].reduce((total, row) => total + row.pending, 0);
  const expected = rosterCount * sessionCount;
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
            href="/admin/attendance"
            className="text-sm font-semibold text-ink/65 underline decoration-coral decoration-2 underline-offset-4 hover:text-ink"
          >
            Back to attendance
          </Link>
          <p className="mt-6 font-mono text-xs font-bold uppercase tracking-[0.16em] text-coralDeep">
            {course.semester}
          </p>
          <h1 className="mt-2 break-words font-display text-4xl font-bold tracking-tight">
            {course.code}
          </h1>
          {course.title ? (
            <p className="mt-2 text-lg leading-7 text-ink/70">{course.title}</p>
          ) : null}
          <p className="mt-4 text-sm leading-6 text-ink/65">
            {lecturers.length > 0
              ? lecturers
                  .map((lecturer) =>
                    lecturer.staff_no
                      ? `${lecturer.full_name} (${lecturer.staff_no})`
                      : lecturer.full_name,
                  )
                  .join(", ")
              : "No lecturer linked"}
          </p>
          <a
            href={`/api/export/attendance?course=${course.id}`}
            className="mt-5 inline-flex min-h-11 items-center rounded-lg border border-ink/40 bg-paper px-4 text-sm font-semibold text-ink/75 transition-colors hover:border-ink/60 hover:text-ink"
          >
            Export CSV
          </a>
        </header>

        <dl className="mt-8 grid border-y-2 border-ink bg-paper sm:grid-cols-2 lg:grid-cols-5 lg:divide-x lg:divide-ink/20">
          <div className="p-5 sm:p-6">
            <dt className="text-sm font-semibold text-ink/65">Roster</dt>
            <dd className="mt-2 font-display text-3xl font-black tabular-nums">
              {rosterCount}
            </dd>
          </div>
          <div className="border-t border-ink/20 p-5 sm:border-t-0 lg:border-t-0 sm:p-6">
            <dt className="text-sm font-semibold text-ink/65">Sessions</dt>
            <dd className="mt-2 font-display text-3xl font-black tabular-nums">
              {sessionCount}
            </dd>
          </div>
          <div className="border-t border-ink/20 p-5 sm:border-t-0 sm:p-6">
            <dt className="text-sm font-semibold text-ink/65">Verified</dt>
            <dd className="mt-2 font-display text-3xl font-black tabular-nums">
              {verified}
            </dd>
          </div>
          <div className="border-t border-ink/20 p-5 sm:border-t-0 sm:p-6">
            <dt className="text-sm font-semibold text-ink/65">Flagged</dt>
            <dd className="mt-2 font-display text-3xl font-black tabular-nums">
              {flagged}
            </dd>
          </div>
          <div className="border-t border-ink/20 p-5 sm:border-t-0 sm:p-6">
            <dt className="text-sm font-semibold text-ink/65">Attendance</dt>
            <dd className="mt-2 font-display text-3xl font-black tabular-nums">
              {average === null ? "—" : `${average}%`}
            </dd>
            <p className="mt-1 text-xs text-ink/60">{pending} pending</p>
          </div>
        </dl>

        {flaggedRows.length > 0 ? (
          <section className="mt-12" aria-labelledby="flagged-heading">
            <div className="flex items-baseline justify-between gap-4 border-b-2 border-ink pb-3">
              <h2
                id="flagged-heading"
                className="font-display text-2xl font-bold"
              >
                Flagged check-ins
              </h2>
              <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-ink/65">
                {flaggedRows.length} to review
              </p>
            </div>

            <ul className="mt-5 divide-y divide-ink/15 border-y border-ink/20 bg-paper">
              {flaggedRows.map((submission) => {
                const student = flaggedProfiles.get(submission.student_id);
                return (
                  <li
                    key={submission.id}
                    className="flex flex-wrap items-start justify-between gap-4 px-5 py-4"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {student?.full_name || "Unknown student"}
                      </p>
                      <p className="mt-1 font-mono text-xs text-ink/65">
                        {student?.matric_no || "No matric no."}
                        {" · "}Code {submission.code_entered}
                      </p>
                      <p className="mt-2 text-sm leading-6 text-ink/75">
                        {submission.flag_reason || "Flagged for review"}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-ink/55">
                        Submitted {formatDate(submission.client_ts)} · Synced{" "}
                        {formatDate(submission.received_at)}
                      </p>
                    </div>
                    <ReviewSubmissionForm
                      courseId={course.id}
                      submissionId={submission.id}
                    />
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        <section className="mt-12" aria-labelledby="students-heading">
          <div className="flex items-baseline justify-between gap-4 border-b-2 border-ink pb-3">
            <h2
              id="students-heading"
              className="font-display text-2xl font-bold"
            >
              Student attendance
            </h2>
            <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-ink/65">
              {summary.length} students
            </p>
          </div>

          {summaryResult.error ? (
            <div
              role="alert"
              className="mt-5 border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800"
            >
              Student attendance could not be loaded. Refresh the page.
            </div>
          ) : summary.length === 0 ? (
            <div className="mt-5 border-2 border-dashed border-ink/30 bg-paper px-5 py-7">
              <p className="font-semibold">No class list yet</p>
              <p className="mt-2 max-w-lg text-sm leading-6 text-ink/70">
                Attendance appears after the lecturer uploads a roster and syncs
                a session.
              </p>
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto border border-ink/20 bg-paper">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b-2 border-ink bg-chalk/60 text-xs uppercase tracking-[0.12em] text-ink/60">
                    <th className="px-4 py-3 font-bold">Matric no.</th>
                    <th className="px-4 py-3 font-bold">Full name</th>
                    <th className="px-4 py-3 text-right font-bold">Verified</th>
                    <th className="px-4 py-3 text-right font-bold">Flagged</th>
                    <th className="px-4 py-3 text-right font-bold">Pending</th>
                    <th className="px-4 py-3 text-right font-bold">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/10">
                  {summary.map((row) => {
                    const statuses = row.student_id
                      ? statusCounts.get(row.student_id)
                      : undefined;
                    const rate = percentage(row.attended, row.total_sessions);
                    return (
                      <tr key={row.matric_no}>
                        <td className="px-4 py-2.5 font-mono text-xs">
                          {row.matric_no}
                        </td>
                        <td className="px-4 py-2.5">{row.full_name || "—"}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {row.attended} / {row.total_sessions}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {statuses?.flagged ?? 0}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums">
                          {statuses?.pending ?? 0}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <span className="font-bold tabular-nums">
                            {rate === null ? "—" : `${rate}%`}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="mt-12" aria-labelledby="sessions-heading">
          <div className="flex items-baseline justify-between gap-4 border-b-2 border-ink pb-3">
            <h2 id="sessions-heading" className="font-display text-2xl font-bold">
              Sessions
            </h2>
            <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-ink/65">
              Latest 50
            </p>
          </div>

          {sessionResult.error ? (
            <div
              role="alert"
              className="mt-5 border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800"
            >
              Sessions could not be loaded. Refresh the page.
            </div>
          ) : sessions.length === 0 ? (
            <div className="mt-5 border-2 border-dashed border-ink/30 bg-paper px-5 py-7">
              <p className="font-semibold">No sessions recorded</p>
              <p className="mt-2 max-w-lg text-sm leading-6 text-ink/70">
                Sessions appear after a lecturer starts and syncs attendance from
                a phone.
              </p>
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto border border-ink/20 bg-paper">
              <table className="w-full min-w-[38rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b-2 border-ink bg-chalk/60 text-xs uppercase tracking-[0.12em] text-ink/60">
                    <th className="px-4 py-3 font-bold">Opened</th>
                    <th className="px-4 py-3 font-bold">Closed</th>
                    <th className="px-4 py-3 font-bold">Code</th>
                    <th className="px-4 py-3 font-bold">Synced</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/10">
                  {sessions.map((session) => (
                    <tr key={session.id}>
                      <td className="px-4 py-2.5">
                        {formatDate(session.opened_at)}
                      </td>
                      <td className="px-4 py-2.5">
                        {formatDate(session.closed_at)}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-xs">
                        {session.code}
                      </td>
                      <td className="px-4 py-2.5 text-ink/70">
                        {formatDate(session.received_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
