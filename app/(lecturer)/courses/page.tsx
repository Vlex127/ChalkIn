import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { SupabaseSetupNotice } from "@/components/SupabaseSetupNotice";
import { CreateCourseForm } from "@/components/courses/CreateCourseForm";
import { CourseDeviceRebindForm } from "@/components/courses/CourseDeviceRebindForm";
import { isSupabaseConfigured } from "@/lib/supabase/configured";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Courses",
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

type CourseLink = {
  course_id: string;
  courses: Course | Course[] | null;
};

const groupCounts = (rows: Array<{ course_id: string }>) => {
  const counts = new Map<string, number>();
  for (const row of rows) {
    counts.set(row.course_id, (counts.get(row.course_id) ?? 0) + 1);
  }
  return counts;
};

const dateFormat = new Intl.DateTimeFormat("en-NG", {
  dateStyle: "medium",
  timeZone: "Africa/Lagos",
});

export default async function LecturerCoursesPage() {
  if (!isSupabaseConfigured()) return <SupabaseSetupNotice />;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("profiles")
    .select("role, approved")
    .eq("id", user.id)
    .maybeSingle();
  const profile = data as Profile | null;

  if (!profile) redirect("/login");
  if (profile.role !== "lecturer") redirect("/dashboard");
  if (!profile.approved) redirect("/pending");

  const { data: links, error: linksError } = await supabase
    .from("course_lecturers")
    .select("course_id, courses(id, code, title, semester)")
    .eq("lecturer_id", user.id);

  const courses = ((links ?? []) as CourseLink[])
    .map((link) => (Array.isArray(link.courses) ? link.courses[0] : link.courses))
    .filter((course): course is Course => Boolean(course))
    .sort((a, b) => a.code.localeCompare(b.code));

  const ids = courses.map((course) => course.id);
  const [enrollments, sessions] = ids.length
    ? await Promise.all([
        supabase.from("enrollments").select("course_id").in("course_id", ids),
        supabase.from("sessions").select("course_id").in("course_id", ids),
      ])
    : [{ data: [] }, { data: [] }];

  const rosterCounts = groupCounts(
    (enrollments.data ?? []) as Array<{ course_id: string }>,
  );
  const sessionCounts = groupCounts(
    (sessions.data ?? []) as Array<{ course_id: string }>,
  );

  const { data: rebindDevices } = await supabase
    .from("devices")
    .select("user_id, rebind_requested_at")
    .is("revoked_at", null)
    .not("rebind_requested_at", "is", null)
    .neq("user_id", user.id);

  const rebindIds = (rebindDevices ?? []).map((d) => d.user_id as string);
  const rebindProfiles = new Map<
    string,
    { full_name: string | null; matric_no: string | null }
  >();
  if (rebindIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, matric_no")
      .eq("role", "student")
      .in("id", rebindIds);
    for (const student of (profiles ?? []) as {
      id: string;
      full_name: string | null;
      matric_no: string | null;
    }[]) {
      rebindProfiles.set(student.id, student);
    }
  }

  const rebinds = ((rebindDevices ?? []) as {
    user_id: string;
    rebind_requested_at: string;
  }[])
    .flatMap((d) => {
      const student = rebindProfiles.get(d.user_id);
      if (!student) return [];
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

  return (
    <div className="min-h-dvh bg-chalk">
      <AppHeader section="Lecturer" />
      <main
        id="main-content"
        className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14"
      >
        <header className="max-w-3xl">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-ink/70 underline decoration-coral decoration-2 underline-offset-4 transition-colors hover:text-ink"
          >
            Back to dashboard
          </Link>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-ink/65">
            Lecturer workspace
          </p>
          <h1 className="mt-3 text-pretty font-display text-4xl font-bold tracking-tight">
            Courses
          </h1>
          <p className="mt-4 max-w-2xl leading-7 text-ink/70">
            Create a course, load the class list, and open it when you are ready
            to take attendance.
          </p>
        </header>

        <div className="mt-10 grid gap-10 lg:grid-cols-[1.3fr_0.7fr] lg:gap-12">
          <div className="space-y-12">
            <section aria-labelledby="course-list-heading">
              <div className="flex items-baseline justify-between gap-4 border-b-2 border-ink pb-3">
                <h2
                  id="course-list-heading"
                  className="font-display text-2xl font-bold"
                >
                  Your courses
                </h2>
                <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-ink/65">
                  {courses.length} total
                </p>
              </div>

              {linksError ? (
                <div
                  role="alert"
                  className="mt-6 border-l-4 border-red-500 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800"
                >
                  Courses could not be loaded. Refresh the page or try again.
                </div>
              ) : courses.length === 0 ? (
                <div className="mt-6 border-2 border-dashed border-ink/30 bg-paper px-5 py-8 sm:px-7">
                  <p className="font-semibold">No courses yet</p>
                  <p className="mt-2 max-w-lg text-sm leading-6 text-ink/70">
                    Use the form to create your first course. You can upload the
                    class list as soon as it exists.
                  </p>
                </div>
              ) : (
                <ul className="mt-6 grid gap-4 sm:grid-cols-2">
                  {courses.map((course) => (
                    <li key={course.id}>
                      <Link
                        href={`/courses/${course.id}`}
                        className="group flex h-full flex-col border-2 border-ink bg-paper p-5 transition-[border-color,box-shadow,transform] hover:-translate-y-0.5 hover:border-coral hover:shadow-soft"
                      >
                        <p className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-coralDeep">
                          {course.semester}
                        </p>
                        <h3 className="mt-2 break-words font-display text-2xl font-bold">
                          {course.code}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-sm text-ink/70">
                          {course.title || "No title added"}
                        </p>
                        <dl className="mt-auto grid grid-cols-2 gap-4 border-t border-ink/15 pt-4 text-sm">
                          <div>
                            <dt className="text-ink/65">Students</dt>
                            <dd className="mt-0.5 font-bold tabular-nums">
                              {rosterCounts.get(course.id) ?? 0}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-ink/65">Sessions</dt>
                            <dd className="mt-0.5 font-bold tabular-nums">
                              {sessionCounts.get(course.id) ?? 0}
                            </dd>
                          </div>
                        </dl>
                        <span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-ink">
                          Open course
                          <span aria-hidden="true">→</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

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
                  Students enrolled in your courses who lost or replaced their
                  phone ask for a new registration here. Approving resets their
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
                          {dateFormat.format(
                            new Date(request.rebind_requested_at),
                          )}
                        </p>
                      </div>
                      <CourseDeviceRebindForm studentId={request.user_id} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>

          <aside className="lg:sticky lg:top-8 lg:self-start">
            <section
              aria-labelledby="new-course-heading"
              className="border-2 border-ink bg-paper p-5 sm:p-7"
            >
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-coralDeep">
                New course
              </p>
              <h2
                id="new-course-heading"
                className="mt-2 font-display text-2xl font-bold"
              >
                Set up a class
              </h2>
              <p className="mt-2 text-sm leading-6 text-ink/70">
                Courses are private to you until a student is on the class list.
              </p>
              <CreateCourseForm />
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
