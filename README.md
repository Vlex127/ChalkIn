# ChalkIn

Offline attendance for Nigerian universities.

ChalkIn lets a lecturer start a class session, students check in from their
phones without a network, and the records sync automatically when a connection
returns. It is built for large classes and patchy data.

## Status

Early build. The landing page, offline core, sync route, initial database
migration, auth screens, PWA shell, lecturer course setup, roster upload, and
attendance reports exist. The migration is applied to a live Supabase project
and the signup trigger, role defaults, login, course RPCs, and RLS were verified
against it. Student check-in and session capture are next.

## Stack

- Next.js 15 (App Router) and React 19
- TypeScript in strict mode
- Tailwind CSS
- Supabase for Postgres, Auth, and row-level security
- Zod for request validation
- `idb` for the IndexedDB queue
- Web Crypto ECDSA P-256 device keys
- Vitest for tests (planned)

## Getting started

Requires Node.js 20+ and pnpm.

```bash
pnpm install
pnpm dev
```

Open <http://localhost:3000>.

## Scripts

```bash
pnpm dev     # local dev server
pnpm build   # production build
pnpm start   # run the production build
pnpm lint    # eslint
```

## Environment variables

Copy `.env.example` to `.env` (or `.env.local`) and fill in real values. Both are
git-ignored.

| Variable                        | Used by         | Notes                          |
| ------------------------------- | --------------- | ------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`      | client + server | Supabase project URL           |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client + server | Publishable or anon key        |
| `SUPABASE_SERVICE_ROLE_KEY`     | server only     | Never expose to the browser    |
| `SUPABASE_DB_PASSWORD`          | Supabase CLI    | Never expose to the browser    |

`/api/sync` needs the service role key. It must never be prefixed with
`NEXT_PUBLIC_`.

## Project structure

```
app/                 routes, landing page, auth pages, /api/sync route
components/          shared React components (auth forms, sign out)
lib/
  auth/              server actions for login, signup, sign out
  crypto/            canonical signing strings, device keys
  offline/           IndexedDB schema, outbox, sync engine
  supabase/          browser, server, and service-role clients
supabase/migrations/ database schema, RLS, and RPCs
docs/                architecture, flows, and notes
public/              static assets, manifest, service worker, offline fallback
middleware.ts        session refresh and route guards
```

## Auth setup

Sign up reads `role`, `full_name`, and `matric_no` or `staff_no` from the
Supabase signup metadata and stores them on `profiles` through the
`handle_new_user` trigger.

- **Students** are active immediately and land on `/home`.
- **Lecturers** are created with `approved = false` and land on `/pending`.
  Approve them from the SQL editor:

  ```sql
  update profiles set approved = true where role = 'lecturer';
  ```

- **Admins** are promoted manually:

  ```sql
  update profiles set role = 'admin' where id = '<auth-user-id>';
  ```

If email confirmation is enabled in Supabase Auth, new users must confirm before
they can log in. Set the project's Site URL to your app origin so confirmation
links resolve. The app works without Supabase env vars for the public landing
page, but auth pages show a setup notice until the variables are set.

## Course setup

Lecturers create courses at `/courses`. Upload the class list as CSV with
`matric_no,full_name` columns; a header row is optional. Matric numbers are
uppercased and deduplicated, and re-uploading updates names without creating
duplicates. Each course page shows the roster, synced sessions, and verified
attendance totals.

## Database setup

The initial migration is `supabase/migrations/20261112192000_init.sql` and is
already applied to the live project. For a fresh project, link it and push:

```bash
supabase link --project-ref <project-ref>
supabase db push
```

Or paste the migration into the Supabase SQL editor. Enable `pg_cron` and
schedule the commented `sweep_pending` job. See
[`docs/architecture.md`](docs/architecture.md) for the RLS and verification
rules.

## How sync works

1. A check-in or session is written to IndexedDB first.
2. `lib/offline/sync.ts` batches queued items and POSTs them to `/api/sync`.
3. The route verifies the device signature and calls the ingest RPCs with the
   service role key.
4. Verification (code, time window, roster, location, duplicates) runs in SQL.

## PWA

`public/sw.js` caches the app shell and static assets, and falls back to
`public/offline.html` when a navigation cannot reach the network. The manifest
and icons live in `public/`. `components/PwaRegister.tsx` registers the service
worker in production builds and shows an install prompt on Android or Add to
Home Screen instructions on iOS. Signing out clears cached pages so the next
account cannot read them offline.

## Testing

No test runner is configured yet. Vitest will be added with the first tests for
the canonical signing strings and the sync queue. Until then, run `pnpm build`
and `pnpm lint` before pushing.

## Roadmap

1. Landing page and project docs (done)
2. Offline core and `/api/sync` (done)
3. Supabase auth screens and role routing (done, verified against a live project)
4. PWA service worker and install prompt (done)
5. Lecturer dashboard, course setup, roster upload, and reports (done)
6. Student check-in and lecturer session capture
7. Vitest coverage for signing, CSV parsing, and sync logic

## Documentation

- [Architecture](docs/architecture.md)
- [Lecturer flow](docs/flows/lecturer.md)
- [Student flow](docs/flows/student.md)
- [Offline queue notes](docs/offline-queue.md)

## License

MIT. See [`LICENSE`](LICENSE).
