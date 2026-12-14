# ChalkIn Architecture

This note explains how ChalkIn is put together and where it is going. It is
written for someone reading the repository cold.

## What it is

ChalkIn is offline-first class attendance for Nigerian universities. A lecturer
starts a session, students check in from their phones without a network, and the
records sync when a connection returns.

## Current state

- Landing page (`app/page.tsx`).
- Offline core modules under `lib/` (device keys, IndexedDB queue, sync engine).
- Server route `app/api/sync/route.ts` that verifies device signatures and calls
  the database ingest functions.
- Initial migration at `supabase/migrations/20261112192000_init.sql` with tables,
  RLS, and RPCs. It is applied to the live project and the signup trigger, role
  defaults, login, and RLS were verified against it.
- PWA shell: `public/sw.js` caches the app shell and static assets,
  `public/manifest.json` and the icons make it installable, and
  `components/PwaRegister.tsx` handles registration and install prompts.
- Auth screens, dashboards, course setup, roster upload, and attendance reports.
- Device registration at `/bind`, student check-in at `/home`, and lecturer
  session capture at `/mark/[courseId]`, plus phone rebind approvals for both
  lecturers (`/courses`, `/courses/[id]`) and admins (`/admin/lecturers`).

Remaining: pilot-risk items below (`pg_cron` scheduling, matric-number
squatting, clock mismatch, IP-level rate limiting).

## Stack

| Layer      | Choice                                        |
| ---------- | --------------------------------------------- |
| Framework  | Next.js 15 (App Router), React 19             |
| Language   | TypeScript, strict mode                       |
| Styling    | Tailwind CSS                                  |
| Backend    | Supabase (Postgres, Auth, RLS)                |
| Validation | Zod                                           |
| Offline    | IndexedDB (`idb`) + service worker (`public/sw.js`) + Background Sync |
| Crypto     | Web Crypto ECDSA P-256 device keys            |
| Tests      | Vitest (`tests/`, `pnpm test`)                 |

## Layout

```
app/
  page.tsx                 landing page
  api/sync/route.ts        verify signatures, call ingest_* with service role
  api/export/attendance/   CSV export (per-course or department-wide)
  bind/page.tsx            one-time phone registration
  (student)/home/page.tsx  check-in and attendance summary
  (lecturer)/mark/[courseId]/page.tsx  live session screen
components/
  PwaRegister.tsx          service worker registration + install prompt
  device/BindPhone.tsx     generate key, bind, and report binding state
  student/StudentCheckIn.tsx  course picker, keypad, receipt, duplicate guard
  lecturer/SessionControl.tsx  start, extend, close, wake lock, sync status
  offline/SyncPill.tsx     shared sync badge
public/
  sw.js                    app-shell and static asset cache
  offline.html             offline fallback
lib/
  attendance.ts            shared student course totals
  code.ts                  6-digit code generator
  crypto/canonical.ts      canonical string shared by signer and verifier
  crypto/deviceKey.ts      generate non-extractable key, bind phone, sign
  offline/db.ts            IndexedDB schema and wrapper
  offline/outbox.ts        enqueue submissions and sessions
  offline/sync.ts          batch sync, retry, status refresh
  offline/useSyncStatus.ts sync triggers and queue badge state
  supabase/client.ts       browser Supabase client
supabase/
  migrations/20261112192000_init.sql tables, RLS policies, verification, RPCs
docs/
  flows/                   lecturer and student screen flows
  offline-queue.md         earlier queue sketch
  archive/                 superseded database sketch
```

## Data model

The migration is the source of truth. Summary:

- `profiles` — one row per auth user, with role and approval state.
- `courses`, `course_lecturers`, `enrollments` — academic structure. Enrollments
  are keyed by matric number so a lecturer can upload a roster before students
  sign up.
- `devices` — one active device per user, storing the ECDSA public key (JWK).
- `sessions` — created on the lecturer's phone with a client-generated id, code,
  and time window.
- `submissions` — created on student phones with a client-generated id. The id
  is the idempotency key. A unique index on `(student_id, session_id)` keeps one
  record per student per session.

## Sync path

1. The phone writes a submission or session to IndexedDB first.
2. `lib/offline/sync.ts` batches queued items and POSTs them to `/api/sync` with
   the Supabase access token.
3. `app/api/sync/route.ts` validates the body with Zod, gets the user from the
   token, loads the user's active device, and verifies the ECDSA signature over
   the canonical string.
4. The route calls `ingest_submissions` or `ingest_sessions` with the service
   role key. Student and device ids come from the token and device lookup, never
   from the request body.
5. Verification (code, time window, roster, location, duplicates, expiry) runs
   in SQL. A submission with no matching session stays `pending`.
6. The client stores each result and retries only transient failures.
7. `/api/sync` enforces a per-user quota (`consume_sync_quota`, 60 req/min)
   before any signature work; clients honor `Retry-After` on 429.
8. When items remain queued the client registers a `chalkin-sync` Background
   Sync tag; the service worker relays it to open pages, which run `trySync`.
   iOS has no Background Sync, so app-open/visibility/online/60s triggers
   remain the fallback.
9. Sign-out flushes the queue first and warns if records are still unsynced.

Web Crypto requires a secure context. Device registration and signed check-ins
work on `localhost` or HTTPS, but the UI blocks them on `http://<lan-ip>` and
asks for the HTTPS address.

## RLS rules

- Clients cannot insert or update `submissions` or `sessions`; there are no write
  policies, and write privileges are revoked as a second layer.
- Students cannot read `sessions`, because the code lives there. Students get
  their percentages from the `my_attendance()` function.
- Lecturers see only data for courses they teach, and only when `approved = true`.
- Signup can claim `student` or `lecturer` only. Lecturers start unapproved and
  are approved by a departmental head (`admin`) from `/admin/lecturers`. Admins
  are created by hand.

## Verification rules

For each pending submission, the server checks:

1. A session with the same course and code whose window contains `client_ts`
   (with a few minutes of slack).
2. The student is on the class list.
3. The submission arrived within 48 hours of `client_ts`.
4. Location distance from the session, if both sides have coordinates. Far
   submissions are flagged, not rejected.
5. Duplicates are rejected.

## Supabase setup

- Keep refresh token rotation on and do not set a session time limit, so the app
  stays logged in.
- Start the pilot with email confirmation off; turn it on before rollout.
- Put `SUPABASE_SERVICE_ROLE_KEY` in server-only env vars. Never prefix it with
  `NEXT_PUBLIC_`.
- Enable `pg_cron` and schedule the commented `sweep_pending` job.
- Apply `supabase/migrations/20261112192000_init.sql` and the later migrations
  (`20261118090000_import_roster_dedupe.sql`,
  `20261118120000_admin_approvals.sql`, `20261201000000_hardening.sql`) to a
  fresh dev project before pointing the app at it. The hardening migration adds
  the sync rate limit, rebind requests, admin review, and the wider
  `devices_read` policy — `/api/sync` returns 500 without it.

## Known gaps

- **Matric number squatting.** Anyone can sign up with someone else's matric
  number. Handle disputes by hand in the pilot; later tie signup to a one-time
  PIN on the class list or a school-email check.
- **Clock mismatch.** A phone clock far off will miss the session window.
  Prompt students to enable automatic time.
- **Rebind abuse.** A student can request a new phone from `/bind`
  (`request_device_rebind`, once per 24h); approval revokes the old device.
  Admins approve at `/admin/lecturers` and lecturers approve for their enrolled
  students at `/courses` and `/courses/[id]`.
- **Rate limiting.** `/api/sync` is limited to 60 requests/minute per user via
  `consume_sync_quota`; there is no IP-level or global limit.
- **Tests.** Vitest covers `lib/crypto/canonical.ts`, `lib/code.ts`,
  `lib/courses/csv.ts`, `lib/offline/outbox.ts`, `lib/offline/sync.ts`,
  `app/api/sync/route.ts`, `app/api/export/attendance/route.ts`, and
  `lib/courses/actions.ts` / `lib/admin/actions.ts`.

## Open questions

- How to reduce proxy attendance beyond time-boxed codes: rotating codes, device
  binding, optional location checks.
- Whether a USSD or SMS fallback is needed for phones without a browser.
- How universities and departments are onboarded in the first release.
