"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FormError } from "@/components/auth/FormError";
import { CodeKeypad } from "@/components/student/CodeKeypad";
import { SyncPill } from "@/components/offline/SyncPill";
import type { StudentCourse } from "@/lib/attendance";
import { hasLocalKey } from "@/lib/crypto/deviceKey";
import { hasWebCrypto } from "@/lib/crypto/secure";
import {
  enqueueSubmission,
  findRecentSubmission,
  receiptCode,
} from "@/lib/offline/outbox";
import { trySync } from "@/lib/offline/sync";
import {
  useRecentCheckIns,
  type CheckInStatus,
} from "@/lib/offline/useRecentCheckIns";
import { useSyncStatus } from "@/lib/offline/useSyncStatus";

const LAST_COURSE_KEY = "chalkin:last-course";

type Duplicate = {
  code: string;
  receipt: string;
  courseCode: string;
};

type Receipt = {
  id: string;
  courseCode: string;
  at: Date;
};

const timeFormat = new Intl.DateTimeFormat("en-NG", {
  hour: "2-digit",
  minute: "2-digit",
});

const STATUS_LABEL: Record<CheckInStatus, string> = {
  queued: "On this phone",
  pending: "Pending",
  verified: "Verified",
  flagged: "Flagged",
  rejected: "Rejected",
  expired: "Expired",
};

const STATUS_TONE: Record<CheckInStatus, string> = {
  queued: "border-ink/20 bg-chalk text-ink/70",
  pending: "border-amber-400 bg-amber-50 text-amber-900",
  verified: "border-green-700 bg-green-50 text-green-900",
  flagged: "border-coral bg-coral/10 text-coralDeep",
  rejected: "border-red-500 bg-red-50 text-red-800",
  expired: "border-ink/20 bg-ink/5 text-ink/70",
};

export function StudentCheckIn({
  userId,
  courses,
}: {
  userId: string;
  courses: StudentCourse[];
}) {
  const sync = useSyncStatus(userId);
  const recentCheckIns = useRecentCheckIns(userId);
  const courseCodeById = new Map(
    courses.map((course) => [course.courseId, course.courseCode]),
  );
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<Duplicate | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [bound, setBound] = useState<"checking" | "yes" | "no">("checking");
  const [secure, setSecure] = useState<boolean | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    let active = true;
    setSecure(hasWebCrypto());
    hasLocalKey(userId)
      .then((ok) => {
        if (active) setBound(ok ? "yes" : "no");
      })
      .catch(() => {
        if (active) setBound("no");
      });
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (courses.length === 0) {
      setSelectedCourseId("");
      return;
    }

    let saved: string | null = null;
    try {
      saved = localStorage.getItem(LAST_COURSE_KEY);
    } catch {
      saved = null;
    }

    setSelectedCourseId((current) => {
      if (current && courses.some((course) => course.courseId === current)) {
        return current;
      }
      if (saved && courses.some((course) => course.courseId === saved)) {
        return saved;
      }
      return courses[0].courseId;
    });
  }, [courses]);

  const selectedCourse =
    courses.find((course) => course.courseId === selectedCourseId) ?? null;

  const chooseCourse = (courseId: string) => {
    setSelectedCourseId(courseId);
    setCode("");
    setError(null);
    setDuplicate(null);
    setReceipt(null);
    try {
      localStorage.setItem(LAST_COURSE_KEY, courseId);
    } catch {
      // The picker still works without a remembered course.
    }
  };

  const submit = async (raw: string, force = false) => {
    if (submittingRef.current || !selectedCourse || !/^\d{6}$/.test(raw)) {
      return;
    }

    if (!hasWebCrypto()) {
      setSecure(false);
      setCode("");
      return;
    }

    submittingRef.current = true;
    setBusy(true);
    setError(null);

    try {
      if (!(await hasLocalKey(userId))) {
        setBound("no");
        setCode("");
        return;
      }

      if (!force) {
        const recent = await findRecentSubmission(userId, selectedCourse.courseId);
        if (recent) {
          setDuplicate({
            code: raw,
            receipt: receiptCode(recent.id),
            courseCode: selectedCourse.courseCode,
          });
          setCode("");
          return;
        }
      }

      const { id } = await enqueueSubmission(
        userId,
        selectedCourse.courseId,
        raw,
      );
      setReceipt({
        id,
        courseCode: selectedCourse.courseCode,
        at: new Date(),
      });
      setDuplicate(null);
      setCode("");
      void trySync(userId).catch(() => {});
    } catch {
      setError(
        "Could not save this check-in on the phone. Check that private browsing is off and try again.",
      );
      setCode("");
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  };

  const handleDigit = (digit: string) => {
    if (busy || receipt || duplicate || bound === "no" || secure !== true) {
      return;
    }
    const next = (code + digit).slice(0, 6);
    setCode(next);
    if (next.length === 6) void submit(next);
  };

  const handleBackspace = () => {
    if (busy || receipt || duplicate || bound === "no" || secure !== true) {
      return;
    }
    setCode(code.slice(0, -1));
  };

  const handleDone = () => {
    setReceipt(null);
    setCode("");
    setError(null);
  };

  const handleCancelDuplicate = () => {
    setDuplicate(null);
    setCode("");
  };

  const rate =
    selectedCourse && selectedCourse.totalSessions > 0
      ? Math.round(
          (selectedCourse.attended / selectedCourse.totalSessions) * 100,
        )
      : null;

  return (
    <section
      aria-labelledby="checkin-heading"
      className="border-2 border-ink bg-paper"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/20 px-5 py-4 sm:px-7">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-coralDeep">
            Check in
          </p>
          <h2
            id="checkin-heading"
            className="mt-1 font-display text-2xl font-bold"
          >
            Mark attendance
          </h2>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <SyncPill {...sync} />
          <button
            type="button"
            onClick={() => void sync.syncNow()}
            disabled={!sync.online || sync.syncing}
            className="inline-flex min-h-8 items-center rounded-full border border-ink/30 px-3 py-1 text-xs font-semibold transition-colors hover:bg-chalk disabled:cursor-not-allowed disabled:opacity-50"
          >
            {sync.syncing ? "Syncing…" : "Sync now"}
          </button>
        </div>
      </div>

      <div className="px-5 py-6 sm:px-7">
        {secure === false ? (
          <div role="alert" className="border-l-4 border-coral bg-coral/10 px-4 py-4">
            <p className="font-semibold">Open this page over HTTPS</p>
            <p className="mt-2 text-sm leading-6 text-ink/70">
              Check-ins are signed with this phone&apos;s security key, which
              only works over HTTPS or on localhost. On a phone, open the
              deployed HTTPS link.
            </p>
          </div>
        ) : bound === "no" ? (
          <div className="border-l-4 border-coral bg-coral/10 px-4 py-4">
            <p className="font-semibold">Register this phone first</p>
            <p className="mt-1 text-sm leading-6 text-ink/70">
              Check-ins are signed with a key stored only on this phone. It takes
              one online step.
            </p>
            <Link
              href="/bind"
              className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-ink px-4 font-semibold text-chalk transition-colors hover:bg-ink/90"
            >
              Register this phone
            </Link>
          </div>
        ) : courses.length === 0 ? (
          <div className="border-2 border-dashed border-ink/30 px-5 py-7">
            <p className="font-semibold">No courses on your class list yet</p>
            <p className="mt-2 text-sm leading-6 text-ink/70">
              Ask your lecturer to add your matric number to the course roster,
              then refresh this page.
            </p>
          </div>
        ) : receipt ? (
          <div className="text-center">
            <div
              aria-hidden="true"
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-green-700 text-3xl text-green-700"
            >
              ✓
            </div>
            <h3 className="mt-4 font-display text-2xl font-bold">
              Saved on your phone
            </h3>
            <p className="mt-2 font-mono text-sm font-bold tracking-[0.12em] text-ink/70">
              Receipt #{receiptCode(receipt.id)}
            </p>
            <p className="mt-1 text-sm text-ink/70">
              {receipt.courseCode} · {timeFormat.format(receipt.at)}
            </p>
            <p className="mt-5 text-sm leading-6 text-ink/70">
              Not confirmed yet. Tap Sync now above, or it will send
              automatically when you next have data.
            </p>
            <p className="mt-2 text-sm font-semibold leading-6">
              Double-check the code on the board.
            </p>
            <button
              type="button"
              onClick={handleDone}
              className="mt-6 min-h-12 w-full rounded-lg bg-ink px-4 font-semibold text-chalk transition-colors hover:bg-ink/90"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <div>
              <label
                htmlFor="checkin-course"
                className="text-sm font-semibold text-ink/80"
              >
                Course
              </label>
              <select
                id="checkin-course"
                value={selectedCourseId}
                onChange={(event) => chooseCourse(event.target.value)}
                disabled={busy}
                className="mt-2 min-h-12 w-full rounded-lg border border-ink/50 bg-paper px-3.5 py-2.5 text-base text-ink transition-colors focus-visible:border-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-coral/20 disabled:cursor-not-allowed disabled:bg-ink/5"
              >
                {courses.map((course) => (
                  <option key={course.courseId} value={course.courseId}>
                    {course.courseCode}
                    {course.courseTitle ? ` · ${course.courseTitle}` : ""}
                  </option>
                ))}
              </select>
              {selectedCourse ? (
                <p className="mt-2 text-xs leading-5 text-ink/65">
                  {selectedCourse.totalSessions === 0
                    ? "No sessions synced for this course yet."
                    : `${selectedCourse.attended} of ${selectedCourse.totalSessions} sessions${
                        rate === null ? "" : ` · ${rate}%`
                      }`}
                </p>
              ) : null}
            </div>

            <div className="mt-6">
              <p className="text-sm font-semibold text-ink/80">
                Enter the 6-digit code
              </p>
              <div
                role="group"
                className="mt-3 flex gap-2"
                aria-label={`Code entered: ${code || "empty"}`}
              >
                {Array.from({ length: 6 }).map((_, index) => (
                  <span
                    key={index}
                    aria-hidden="true"
                    className={`flex h-14 flex-1 items-center justify-center rounded-lg border-2 font-mono text-3xl font-bold tabular-nums ${
                      code[index]
                        ? "border-ink bg-paper"
                        : "border-ink/20 bg-paper/60 text-ink/30"
                    }`}
                  >
                    {code[index] ?? "·"}
                  </span>
                ))}
              </div>
              <p className="sr-only" aria-live="polite">
                {code.length} of 6 digits entered
              </p>
            </div>

            <div className="mt-5">
              <CodeKeypad
                onDigit={handleDigit}
                onBackspace={handleBackspace}
                disabled={busy || bound === "checking" || secure !== true}
              />
            </div>

            <p className="mt-4 text-xs leading-5 text-ink/65">
              Location is used only to confirm you are in class. If you deny it,
              the check-in is still saved but may be flagged.
            </p>

            {duplicate ? (
              <div
                role="alert"
                className="mt-4 border-l-4 border-coral bg-coral/10 px-4 py-3"
              >
                <p className="font-semibold">
                  You already submitted for {duplicate.courseCode} just now.
                </p>
                <p className="mt-1 text-sm leading-6 text-ink/70">
                  Receipt #{duplicate.receipt}. If the lecturer changed the code,
                  you can submit again.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void submit(duplicate.code, true)}
                    disabled={busy}
                    className="min-h-11 rounded-lg bg-ink px-4 text-sm font-semibold text-chalk transition-colors hover:bg-ink/90 disabled:opacity-60"
                  >
                    Submit anyway
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelDuplicate}
                    className="min-h-11 rounded-lg border border-ink/30 px-4 text-sm font-semibold transition-colors hover:bg-chalk"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}

            <div className="mt-4">
              <FormError message={error} id="checkin-error" />
            </div>
          </>
        )}
      </div>

      {recentCheckIns.length > 0 ? (
        <div className="border-t-2 border-ink/20 px-5 py-6 sm:px-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-xl font-semibold">
              Recent check-ins
            </h3>
            <p className="text-xs text-ink/60">Latest 10</p>
          </div>

          <ul className="mt-4 divide-y divide-ink/10">
            {recentCheckIns.map((checkIn) => (
              <li key={checkIn.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">
                    {courseCodeById.get(checkIn.courseId) ?? "Course"}
                  </p>
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${STATUS_TONE[checkIn.status]}`}
                  >
                    {STATUS_LABEL[checkIn.status]}
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink/60">
                  Receipt #{receiptCode(checkIn.id)} · Code {checkIn.code} ·{" "}
                  <time dateTime={checkIn.at.toISOString()}>
                    {timeFormat.format(checkIn.at)}
                  </time>
                </p>

                {checkIn.status === "flagged" ? (
                  <p
                    role="status"
                    className="mt-3 border-l-4 border-coral bg-coral/10 px-3 py-2 text-sm leading-6 text-ink"
                  >
                    This attendance was flagged:{" "}
                    {checkIn.reason ?? "Location needs review."}
                  </p>
                ) : null}

                {checkIn.status === "rejected" ||
                checkIn.status === "expired" ? (
                  <p className="mt-3 border-l-4 border-red-500 bg-red-50 px-3 py-2 text-sm leading-6 text-red-900">
                    This attendance was not accepted:{" "}
                    {checkIn.reason ?? "No reason given."}
                  </p>
                ) : null}

                {checkIn.status === "verified" ? (
                  <p className="mt-2 text-sm leading-6 text-green-900">
                    Counted for attendance.
                  </p>
                ) : null}

                {checkIn.status === "pending" ? (
                  <p className="mt-2 text-sm leading-6 text-ink/65">
                    Sent. Waiting for the lecturer’s session.
                  </p>
                ) : null}

                {checkIn.status === "queued" ? (
                  <p className="mt-2 text-sm leading-6 text-ink/65">
                    Saved on this phone. Waiting to sync.
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
