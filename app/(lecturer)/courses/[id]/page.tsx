import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { RosterUploadForm } from "@/components/courses/RosterUploadForm";
import { ReviewSubmissionForm } from "@/components/courses/ReviewSubmissionForm";
import { CourseDeviceRebindForm } from "@/components/courses/CourseDeviceRebindForm";
import { SyncStatus } from "@/components/offline/SyncStatus";
import { isSupabaseConfigured } from "@/lib/supabase/configured";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Course",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

type Profile = {
  role: string;
  approved: boolean;
};

type Course = {
  id: string;
  code: string;
  title: string | null;
  semester: string;
};

type Enrollment = {
  matric_no: string;
  full_name: string | null;
};

type Session = {
  id: string;
  code: string;
  opened_at: string;
  closed_at: string | null;
  received_at: string;
};

type SummaryRow = {
  matric_no: string;
  full_name: string | null;
  total_sessions: number;
  attended: number;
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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const dateFormat = new Intl.DateTimeFormat("en-NG", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Lagos",
});

const rebindDateFormat = new Intl.DateTimeFormat("en-NG", {
  dateStyle: "medium",
  timeZone: "Africa/Lagos",
});

const formatDate = (value: string | null) =>
  value ? dateFormat.format(new Date(value)) : "—";

const percentage = (attended: number, total: number) =>
  total > 0 ? Math.round((attended / total) * 100) : null;

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profileData } = await supabase
    .from("profiles")
    .select("role, approved")
    .eq("id", user.id)
    .maybeSingle();
  const profile = profileData as Profile | null;

  if (!profile) redirect("/login");
  if (profile.role !== "lecturer") redirect("/dashboard");
  if (!profile.approved) redirect("/pending");

  const [
    courseResult,
    rosterResult,
    sessionResult,
    sessionCountResult,
    summaryResult,
    flaggedResult,
    rebindDevicesResult,
  ] = await Promise.all([
      supabase
        .from("courses")
        .select("id, code, title, semester")
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("enrollments")
        .select("matric_no, full_name")
        .eq("course_id", id)
        .order("matric_no"),
      supabase
        .from("sessions")
        .select("id, code, opened_at, closed_at, received_at")
        .eq("course_id", id)
        .order("opened_at", { ascending: false })
        .limit(25),
      supabase
        .from("sessions")
        .select("*", { count: "exact", head: true })
        .eq("course_id", id),
      supabase
        .from("attendance_summary")
        .select("matric_no, full_name, total_sessions, attended")
        .eq("course_id", id)
        .order("matric_no"),
      supabase
        .from("submissions")
        .select(
          "id, student_id, code_entered, client_ts, received_at, flag_reason",
        )
        .eq("course_id", id)
        .eq("status", "flagged")
        .order("received_at", { ascending: false })
        .limit(50),
      supabase
        .from("devices")
        .select("user_id, rebind_requested_at")
        .is("revoked_at", null)
        .not("rebind_requested_at", "is", null)
        .neq("user_id", user.id),
    ]);

  const course = courseResult.data as Course | null;
  if (!course) notFound();

  const roster = (rosterResult.data ?? []) as Enrollment[];
  const sessions = (sessionResult.data ?? []) as Session[];
  const summary = (summaryResult.data ?? []) as SummaryRow[];
  const flagged = (flaggedResult.data ?? []) as FlaggedSubmission[];
  const sessionCount = sessionCountResult.count ?? sessions.length;

  const flaggedStudentIds = [...new Set(flagged.map((row) => row.student_id))];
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

  const rosterMatrics = new Set(roster.map((row) => row.matric_no));
  const rebindDevices = (rebindDevicesResult.data ?? []) as {
    user_id: string;
    rebind_requested_at: string;
  }[];
  const rebindIds = rebindDevices.map((d) => d.user_id);
  const rebindProfiles = new Map<string, StudentProfile>();
  if (rebindIds.length > 0) {
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name, matric_no")
      .eq("role", "student")
      .in("id", rebindIds);
    for (const student of (data ?? []) as StudentProfile[]) {
      rebindProfiles.set(student.id, student);
    }
  }
  const rebinds = rebindDevices
    .flatMap((d) => {
      const student = rebindProfiles.get(d.user_id);
      if (!student || !student.matric_no || !rosterMatrics.has(student.matric_no)) {
        return [];
      }
      return [
        {
          user_id: d.user_id,
          rebind_requested_at: d.rebind_requested_at,
          full_name: student.full_name,
          matric_no: student.matric_no,
        },
      ];
    })
    .sort(
      (a, b) =>
        new Date(a.rebind_requested_at).getTime() -
        new Date(b.rebind_requested_at).getTime(),
    );

  const expected = summary.reduce((total, row) => total + row.total_sessions, 0);
  const attended = summary.reduce((total, row) => total + row.attended, 0);
  const average = percentage(attended, expected);

  return (
    <div className="min-h-dvh bg-chalk">
      <AppHeader section="Lecturer" />
      <main
        id="main-content"
        className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14"
      >
        <header className="max-w-3xl">
          <Link
            href="/courses"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-ink/70 underline decoration-coral decoration-2 underline-offset-4 transition-colors hover:text-ink"
          >
            Back to courses
          </Link>
          <p className="mt-4 font-mono text-xs font-bold uppercase tracking-[0.16em] text-coralDeep">
            {course.semester}
          </p>
          <h1 className="mt-2 break-words text-pretty font-display text-4xl font-bold tracking-tight">
            {course.code}
          </h1>
          {course.title ? (
            <p className="mt-2 text-lg leading-7 text-ink/70">{course.title}</p>
          ) : null}
        </header>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Link
            href={`/mark/${course.id}`}
            className="inline-flex min-h-12 items-center rounded-lg bg-coral px-5 font-semibold text-ink transition-colors hover:bg-coral/90"
          >
            Start session
          </Link>
          <a
            href={`/api/export/attendance?course=${course.id}`}
            className="inline-flex min-h-12 items-center rounded-lg border border-ink/40 bg-paper px-5 text-sm font-semibold text-ink/75 transition-colors hover:border-ink/60 hover:text-ink"
          >
            Export CSV
          </a>
          <SyncStatus userId={user.id} />
        </div>

        <dl className="mt-8 grid border-y-2 border-ink bg-paper sm:grid-cols-3 sm:divide-x sm:divide-ink/20">
          <div className="p-5 sm:p-6">
            <dt className="text-sm font-semibold text-ink/65">Students</dt>
            <dd className="mt-2 font-display text-4xl font-black tabular-nums">
              {roster.length}
            </dd>
          </div>
          <div className="border-t border-ink/20 p-5 sm:border-t-0 sm:p-6">
            <dt className="text-sm font-semibold text-ink/65">Sessions</dt>
            <dd className="mt-2 font-display text-4xl font-black tabular-nums">
              {sessionCount}
            </dd>
          </div>
          <div className="border-t border-ink/20 p-5 sm:border-t-0 sm:p-6">
            <dt className="text-sm font-semibold text-ink/65">
              Average attendance
            </dt>
            <dd className="mt-2 font-display text-4xl font-black tabular-nums">
              {average === null ? "—" : `${average}%`}
            </dd>
          </div>
        </dl>

        <div className="mt-10 grid gap-10 lg:grid-cols-[0.75fr_1.25fr] lg:gap-12">
          <section
            aria-labelledby="roster-upload-heading"
            className="lg:sticky lg:top-8 lg:self-start"
          >
            <div className="border-2 border-ink bg-paper p-5 sm:p-7">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-coralDeep">
                Class list
              </p>
              <h2
                id="roster-upload-heading"
                className="mt-2 font-display text-2xl font-bold"
              >
                Upload roster
              </h2>
              <p className="mt-2 text-sm leading-6 text-ink/70">
                Matric numbers are the link between a student account and this
                course. They must match what students enter when they sign up.
              </p>
              <RosterUploadForm courseId={course.id} />
            </div>
          </section>

          <div className="space-y-12">
            <section aria-labelledby="roster-heading">
              <div className="flex items-baseline justify-between gap-4 border-b-2 border-ink pb-3">
                <h2 id="roster-heading" className="font-display text-2xl font-bold">
                  Roster
                </h2>
                <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-ink/65">
                  {roster.length} students
                </p>
              </div>

              {rosterResult.error ? (
                <div
                  role="alert"
                  className="mt-5 border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800"
                >
                  The class list could not be loaded. Refresh the page.
                </div>
              ) : roster.length === 0 ? (
                <div className="mt-5 border-2 border-dashed border-ink/30 bg-paper px-5 py-7">
                  <p className="font-semibold">No students on the list yet</p>
                  <p className="mt-2 max-w-lg text-sm leading-6 text-ink/70">
                    Upload a CSV with matric numbers and names. You can re-upload
                    after correcting the file.
                  </p>
                </div>
              ) : (
                <div className="mt-5 max-h-96 overflow-auto border border-ink/20 bg-paper">
                  <table className="w-full min-w-[30rem] border-collapse text-left text-sm">
                    <thead className="sticky top-0 bg-chalk">
                      <tr className="border-b-2 border-ink">
                        <th scope="col" className="px-4 py-3 font-semibold">
                          Matric no.
                        </th>
                        <th scope="col" className="px-4 py-3 font-semibold">
                          Full name
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {roster.map((student) => (
                        <tr
                          key={student.matric_no}
                          className="border-b border-ink/10 last:border-b-0"
                        >
                          <td className="px-4 py-2.5 font-mono text-xs">
                            {student.matric_no}
                          </td>
                          <td className="px-4 py-2.5">
                            {student.full_name || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section aria-labelledby="sessions-heading">
              <div className="flex items-baseline justify-between gap-4 border-b-2 border-ink pb-3">
                <h2
                  id="sessions-heading"
                  className="font-display text-2xl font-bold"
                >
                  Sessions
                </h2>
                <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-ink/65">
                  Latest 25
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
                    Sessions appear here after the lecturer app syncs them from a
                    phone.
                  </p>
                </div>
              ) : (
                <div className="mt-5 overflow-x-auto border border-ink/20 bg-paper">
                  <table className="w-full min-w-[38rem] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b-2 border-ink">
                        <th scope="col" className="px-4 py-3 font-semibold">
                          Opened
                        </th>
                        <th scope="col" className="px-4 py-3 font-semibold">
                          Closed
                        </th>
                        <th scope="col" className="px-4 py-3 font-semibold">
                          Code
                        </th>
                        <th scope="col" className="px-4 py-3 font-semibold">
                          Synced
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessions.map((session) => (
                        <tr
                          key={session.id}
                          className="border-b border-ink/10 last:border-b-0"
                        >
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

            {flaggedResult.error || flagged.length > 0 ? (
              <section aria-labelledby="flagged-heading">
                <div className="flex items-baseline justify-between gap-4 border-b-2 border-ink pb-3">
                  <h2
                    id="flagged-heading"
                    className="font-display text-2xl font-bold"
                  >
                    Flagged check-ins
                  </h2>
                  <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-ink/65">
                    {flagged.length} to review
                  </p>
                </div>

                {flaggedResult.error ? (
                  <div
                    role="alert"
                    className="mt-5 border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800"
                  >
                    Flagged check-ins could not be loaded. Refresh the page.
                  </div>
                ) : (
                  <ul className="mt-5 divide-y divide-ink/15 border-y border-ink/20 bg-paper">
                    {flagged.map((submission) => {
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
                )}
              </section>
            ) : null}

            {rebinds.length > 0 ? (
              <section aria-labelledby="rebind-heading">
                <div className="flex items-baseline justify-between gap-4 border-b-2 border-ink pb-3">
                  <h2
                    id="rebind-heading"
                    className="font-display text-2xl font-bold"
                  >
                    Phone rebind requests
                  </h2>
                  <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-ink/65">
                    {rebinds.length} waiting
                  </p>
                </div>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-ink/70">
                  Students on this class list who lost or replaced their phone
                  ask for a new registration here. Approving resets their
                  current device so they can register the new phone at /bind.
                </p>
                <ul className="mt-5 divide-y divide-ink/15 border-y border-ink/20 bg-paper">
                  {rebinds.map((request) => (
                    <li
                      key={request.user_id}
                      className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold">
                          {request.full_name || "Unnamed student"}
                        </p>
                        <p className="mt-1 text-sm text-ink/65">
                          {request.matric_no
                            ? `Matric ${request.matric_no}`
                            : "No matric number"}
                          {" · "}
                          Requested{" "}
                          {rebindDateFormat.format(
                            new Date(request.rebind_requested_at),
                          )}
                        </p>
                      </div>
                      <CourseDeviceRebindForm
                        studentId={request.user_id}
                        courseId={course.id}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section aria-labelledby="attendance-heading">
              <div className="flex items-baseline justify-between gap-4 border-b-2 border-ink pb-3">
                <h2
                  id="attendance-heading"
                  className="font-display text-2xl font-bold"
                >
                  Attendance
                </h2>
                <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-ink/65">
                  Verified records
                </p>
              </div>

              {summaryResult.error ? (
                <div
                  role="alert"
                  className="mt-5 border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800"
                >
                  Attendance totals could not be loaded. Refresh the page.
                </div>
              ) : summary.length === 0 ? (
                <div className="mt-5 border-2 border-dashed border-ink/30 bg-paper px-5 py-7">
                  <p className="font-semibold">Nothing to report yet</p>
                  <p className="mt-2 max-w-lg text-sm leading-6 text-ink/70">
                    Attendance appears once the class list is loaded and sessions
                    have synced.
                  </p>
                </div>
              ) : (
                <div className="mt-5 overflow-x-auto border border-ink/20 bg-paper">
                  <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b-2 border-ink">
                        <th scope="col" className="px-4 py-3 font-semibold">
                          Matric no.
                        </th>
                        <th scope="col" className="px-4 py-3 font-semibold">
                          Full name
                        </th>
                        <th scope="col" className="px-4 py-3 font-semibold">
                          Attended
                        </th>
                        <th scope="col" className="px-4 py-3 font-semibold">
                          Rate
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.map((row) => {
                        const rate = percentage(row.attended, row.total_sessions);
                        return (
                          <tr
                            key={row.matric_no}
                            className="border-b border-ink/10 last:border-b-0"
                          >
                            <td className="px-4 py-2.5 font-mono text-xs">
                              {row.matric_no}
                            </td>
                            <td className="px-4 py-2.5">
                              {row.full_name || "—"}
                            </td>
                            <td className="px-4 py-2.5 tabular-nums">
                              {row.attended} / {row.total_sessions}
                            </td>
                            <td className="px-4 py-2.5">
                              <div className="flex items-center gap-2">
                                <span className="w-10 font-bold tabular-nums">
                                  {rate === null ? "—" : `${rate}%`}
                                </span>
                                {rate !== null ? (
                                  <span
                                    aria-hidden="true"
                                    className="h-1.5 w-16 bg-ink/10"
                                  >
                                    <span
                                      className="block h-full bg-coral"
                                      style={{ width: `${rate}%` }}
                                    />
                                  </span>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
