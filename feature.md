# ChalkIn Features

ChalkIn is an offline-first class attendance app for Nigerian universities. A
lecturer opens a live session, students check in from their phones without a
network, and signed records sync when a connection returns.

This file describes the features that exist in the repository today. It also
separates known gaps so the document does not imply work that is still pending.

## Product features

- Public landing page with product story, workflow, principles, login/signup
  calls to action, metadata, Open Graph image, and PWA registration
  (`app/page.tsx`, `app/layout.tsx`, `app/opengraph-image.tsx`).
- Responsive app shell with shared header, sign out, loading, error, and
  not-found screens (`components/AppHeader.tsx`, `app/loading.tsx`,
  `app/error.tsx`, `app/not-found.tsx`).
- Installable PWA with app manifest, service worker, offline fallback page, and
  Android/iOS install guidance (`public/manifest.json`, `public/sw.js`,
  `public/offline.html`, `components/PwaRegister.tsx`).
- Private pages are marked noindex; `/api/` and `/admin/` are disallowed in
  `robots.txt` (`app/robots.ts`, `app/sitemap.ts`).

## Roles and access

- Three roles: `student`, `lecturer`, and `admin` (departmental head).
- Email/password signup for students and lecturers with friendly auth errors
  (`app/(auth)/`, `lib/auth/actions.ts`).
- Students are approved immediately and routed to `/home`.
- Lecturers start unapproved, wait on `/pending`, and are approved or revoked by
  an admin from `/admin/lecturers`.
- Admins are promoted manually in the database and use `/dashboard`.
- Middleware refreshes sessions and protects `/dashboard`, `/home`, `/courses`,
  `/pending`, `/bind`, `/mark`, and `/admin` (`middleware.ts`).
- Admin-only server guard and RPCs prevent non-admins from approval and
  cross-course attendance actions (`lib/admin/guard.ts`, `lib/admin/actions.ts`).

## Student features

- Course picker that remembers the last selected course.
- Six-digit code keypad with automatic submission after six digits
  (`components/student/CodeKeypad.tsx`).
- Check-in receipt after the record is queued locally.
- Local duplicate guard to prevent repeated same-course check-ins.
- Fresh high-accuracy GPS capture with a coarse fallback when high accuracy
  fails (`lib/offline/outbox.ts`).
- Recent check-ins with status badges and human-readable reasons:
  verified, flagged with distance reason, rejected/expired reason, pending, and
  queued (`lib/offline/useRecentCheckIns.ts`,
  `components/student/StudentCheckIn.tsx`).
- Attendance summary with per-course percentages and an advisory marker below
  75% (`components/student/AttendanceSummary.tsx`).
- Manual `Sync now` control plus automatic sync triggers.
- Background Sync registration (`chalkin-sync`) so Android/Chrome can wake the
  app to flush the queue when connectivity returns; iOS falls back to the
  app-open and visibility triggers.
- Sync status badge showing online/offline, pending count, ready, and syncing
  state (`components/offline/SyncPill.tsx`,
  `components/offline/SyncStatus.tsx`).
- Server-confirmed syncs refresh server-rendered pages in place via
  `router.refresh()`, so attendance totals update without a manual reload.
- Sign-out first tries to flush the queue and warns before leaving with
  unsynced records (`components/SignOutButton.tsx`).

## Lecturer features

- Course dashboard with course cards, roster counts, and session counts
  (`app/(lecturer)/courses/page.tsx`).
- Course creation with validated server action (`components/courses/CreateCourseForm.tsx`,
  `lib/courses/actions.ts`).
- CSV roster upload with a 1 MB / 3,000-row limit, BOM handling, common matric
  and name headers, uppercase matric numbers, and deduplication
  (`components/courses/RosterUploadForm.tsx`, `lib/courses/csv.ts`).
- Course detail page with roster table, latest sessions, attendance summary,
  and flagged check-ins (`app/(lecturer)/courses/[id]/page.tsx`).
- Flagged check-in review with reason display and Verify/Reject actions
  (`components/courses/ReviewSubmissionForm.tsx`,
  `lib/courses/actions.ts`).
- Phone rebind request approval for enrolled students on `/courses` and
  `/courses/[id]` (`components/courses/CourseDeviceRebindForm.tsx`,
  `approveStudentDeviceRebind` → `revoke_student_device`).
- Admins can review flagged check-ins too, from the course drilldown at
  `/admin/attendance/[courseId]` (`review_submission` allows `is_admin()`).
- Attendance CSV export at `GET /api/export/attendance`: department-wide for
  admins, per-course for the teaching lecturer or an admin. Links on the
  course page and `/admin/attendance`.
- Offline live-session capture at `/mark/[courseId]`
  (`components/lecturer/SessionControl.tsx`):
  - six-digit session code;
  - five-minute default session;
  - `+5 min` extension;
  - live countdown;
  - Wake Lock support where available;
  - local session finalization at the planned end;
  - expired-session cleanup on app start;
  - guard against starting a second live session;
  - post-close sync count and copy explaining that counts appear after sync.
- Session codes avoid reuse for the same course in the last 24 hours
  (`lib/offline/outbox.ts`).

## Admin / departmental head features

- Admin branch of `/dashboard` with lecturer counts, course counts, average
  attendance, pending lecturer approvals, and attendance by course
  (`app/dashboard/page.tsx`).
- Lecturer approval/revocation UI (`app/admin/lecturers/page.tsx`,
  `components/admin/LecturerApprovalForm.tsx`).
- Cross-course attendance overview with totals and course table
  (`app/admin/attendance/page.tsx`).
- Per-course attendance drilldown with status counts, student attendance table,
  and session table (`app/admin/attendance/[courseId]/page.tsx`).
- Admin aggregate RPC `admin_course_attendance` guarded by `public.is_admin()`
  (`supabase/migrations/20261118120000_admin_approvals.sql`).

## Offline and sync features

- IndexedDB database `chalkin` v1 with stores for `outbox`, `keys`, `live`, and
  `cache` (`lib/offline/db.ts`).
- Storage persistence request where the browser supports it.
- Client record states `queued`, `sending`, and `sent`, plus server status
  `pending`, `verified`, `flagged`, `rejected`, or `expired`.
- Device binding at `/bind`:
  - non-extractable ECDSA P-256 private key in the browser;
  - public JWK sent to `bind_device`;
  - one active device per account;
  - local checks for already-bound, bound-elsewhere, and not-bound states;
  - secure-context warning for plain HTTP LAN addresses;
  - self-service rebind: a student who lost their phone requests a reset from
    `/bind` (`request_device_rebind`, once per 24h); the request appears under
    "Phone rebind requests" on `/admin/lecturers` (for admins) and on `/courses`
    and `/courses/[id]` (for teaching lecturers), and approving revokes the old
    device (`approveDeviceRebind` / `approveStudentDeviceRebind` →
    `revoke_student_device`).
- Canonical signed payloads:
  - `chalkin:submission:v1` for check-ins;
  - `chalkin:session:v1` for lecturer sessions;
  - latitude/longitude rounded to six decimals and accuracy to whole meters.
- Sync engine (`lib/offline/sync.ts`):
  - batches of 20 items;
  - backoff at 30 seconds, 2 minutes, 8 minutes, capped at 10 minutes;
  - retries transient `server_error`;
  - marks permanent failures rejected;
  - refreshes server status for sent submissions still pending or flagged;
  - triggers on app open, visibility change, online event, and a 60-second
    interval;
  - exposes `syncNow()` through `useSyncStatus`.
- `POST /api/sync`:
  - Zod validation;
  - max 50 items per request;
  - bearer token authentication;
  - per-user rate limit via `consume_sync_quota` (60 requests/minute, 429 +
    `Retry-After` when exceeded);
  - device signature verification;
  - user and device identity taken from the token lookup, never the request
    body;
  - service-role calls to `ingest_submissions` and `ingest_sessions`.

## Attendance verification rules

- Six-digit code matching against a session in the same course and time window.
- Two-minute matching slack, with a fallback window of `opened_at + 15 minutes`
  when `closed_at` is null.
- Class-list membership check by matric number.
- Submissions arriving more than 48 hours after `client_ts` expire.
- Phone clocks more than five minutes ahead are flagged.
- Missing location is flagged.
- Distance from session location uses a threshold of `150 + accuracy_m` meters;
  far check-ins are flagged, not rejected.
- Duplicate check-ins per student per session are rejected.
- Pending records older than seven days with no matching session can be swept
  by `sweep_pending()`.
- Students get attendance totals through `my_attendance()` instead of reading
  session codes.

## Database and security model

- Tables: `profiles`, `courses`, `course_lecturers`, `enrollments`, `devices`,
  `sessions`, and `submissions`
  (`supabase/migrations/20261112192000_init.sql`).
- Enrollments are keyed by matric number so rosters can be uploaded before
  students sign up.
- One active device per user.
- A unique index keeps one submission per student per session.
- RLS helpers: `is_admin()`, `teaches(course)`, `my_matric()`, and
  `teaches_matric(matric)`.
- RLS is enabled on all app tables.
- Clients cannot directly insert, update, or delete attendance records; writes
  go through `/api/sync` and server-only RPCs.
- Students cannot read `sessions`, so session codes are not exposed through
  client reads.
- The service-role client is server-only and throws if env vars are missing
  (`lib/supabase/admin.ts`).
- The service-role key must never use a `NEXT_PUBLIC_` prefix.

## Tooling and operations

- Next.js 15 App Router, React 19, strict TypeScript, Tailwind CSS.
- Supabase Auth, Postgres, and RLS; Zod validation; `idb` for IndexedDB;
  Web Crypto ECDSA P-256.
- Scripts: `pnpm dev`, `pnpm dev:https`, `pnpm build`, `pnpm start`,
  `pnpm lint`, and `pnpm test` (`package.json`).
- CI runs install, `tsc --noEmit`, lint, tests, and build
  (`.github/workflows/ci.yml`).
- Vitest unit and route tests cover the canonical signing strings, the code
  generator, the roster CSV parser, the IndexedDB outbox, the offline sync
  engine, `/api/sync`, `/api/export/attendance`, and the course/admin server
  actions (`tests/`).
- `dev:https` supports phone testing where Web Crypto requires HTTPS.
- Sample roster fixture: `class-list-test.csv`.

## Verification already performed

- Signed `/api/sync` integration test passed: all sessions synced, near check-in
  verified, far check-in flagged with distance reason, no-location flagged,
  wrong code pending, duplicate rejected, non-roster rejected, review verified,
  and attendance count correct.
- Seeded browser UI test passed: recent check-ins, flagged reason, rejected
  reason, and verified status visible with no console errors.
- Final live browser E2E passed against a production build and live Supabase:
  near GPS check-in verified, far GPS check-in flagged, and the student UI showed
  `This attendance was flagged: Location about 111195 m from class`.
- Final checks passed: `pnpm exec tsc --noEmit`, `pnpm lint`, and
  `pnpm run build`.

## Known gaps and limitations

- The 75% marker is advisory only and is not enforced.
- The IndexedDB `cache` store is declared but unused.
- Matric-number squatting and phone-clock mismatch remain pilot risks.
- `sweep_pending()` requires `pg_cron` to be enabled and scheduled in Supabase.
- `/api/sync` rate limiting is per-user only (no IP-level or global limit).
- Some older archive/flow docs still describe earlier designs.
