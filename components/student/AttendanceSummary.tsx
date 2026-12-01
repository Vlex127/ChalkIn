import type { StudentCourse } from "@/lib/attendance";

export function AttendanceSummary({ courses }: { courses: StudentCourse[] }) {
  return (
    <section aria-labelledby="attendance-heading" className="border-t-2 border-ink pt-6">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="attendance-heading" className="font-display text-2xl font-bold">
          My attendance
        </h2>
        <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-ink/65">
          Synced records
        </p>
      </div>
      <p className="mt-2 text-sm leading-6 text-ink/70">
        Counts update after your phone syncs. A check-in saved offline is not
        counted until it reaches the server.
      </p>

      {courses.length === 0 ? (
        <div className="mt-5 border-2 border-dashed border-ink/30 bg-paper px-5 py-7">
          <p className="font-semibold">No courses yet</p>
          <p className="mt-2 text-sm leading-6 text-ink/70">
            Ask your lecturer to add your matric number to the class list.
          </p>
        </div>
      ) : (
        <ul className="mt-5 space-y-4">
          {courses.map((course) => {
            const rate =
              course.totalSessions > 0
                ? Math.round((course.attended / course.totalSessions) * 100)
                : null;

            return (
              <li
                key={course.courseId}
                className="border border-ink/20 bg-paper p-4 sm:p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="break-words font-semibold">
                      {course.courseCode}
                    </p>
                    {course.courseTitle ? (
                      <p className="mt-0.5 break-words text-sm leading-6 text-ink/65">
                        {course.courseTitle}
                      </p>
                    ) : null}
                  </div>
                  <p className="shrink-0 font-display text-2xl font-black tabular-nums">
                    {rate === null ? "—" : `${rate}%`}
                  </p>
                </div>

                <div className="relative mt-3 h-2 bg-ink/10">
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-[75%] z-10 w-px bg-ink/50"
                  />
                  {rate !== null ? (
                    <span
                      className="block h-full bg-coral"
                      style={{ width: `${rate}%` }}
                    />
                  ) : null}
                </div>

                <p className="mt-2 text-xs leading-5 text-ink/65">
                  {rate === null
                    ? "No sessions synced for this course yet."
                    : `${course.attended} of ${course.totalSessions} sessions`}
                  {rate !== null && rate < 75 ? (
                    <span className="font-semibold text-coralDeep">
                      {" "}
                      · below 75%
                    </span>
                  ) : null}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
