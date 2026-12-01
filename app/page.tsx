import type { Metadata } from "next";
import Link from "next/link";
import { AnimatedWordmark } from "@/components/AnimatedWordmark";

export const metadata: Metadata = {
  title: "Offline Attendance for Nigerian Universities",
  description:
    "ChalkIn lets lecturers take class attendance without internet, then syncs automatically when the network returns. Built for large classes and patchy data.",
  alternates: {
    canonical: "/",
  },
};

const GITHUB_URL = "https://github.com/Vlex127/ChalkIn";

const constraints = [
  {
    title: "One sheet moves through the room",
    body: "In a large class, attendance can take longer than the opening lecture notes.",
  },
  {
    title: "A crowded hall weakens the signal",
    body: "Online-only tools stall at the exact moment hundreds of students need them.",
  },
  {
    title: "Names are difficult to verify",
    body: "A signature confirms that someone held the pen, not that the right student attended.",
  },
  {
    title: "The same record gets typed twice",
    body: "Paper attendance still has to become a spreadsheet before anyone can use it.",
  },
];

const workflow = [
  {
    title: "Open the session",
    body: "The lecturer starts attendance for one course and receives a short-lived code.",
  },
  {
    title: "Save the check-in",
    body: "The student enters the code. ChalkIn writes the record to the phone before upload.",
  },
  {
    title: "Verify on sync",
    body: "When data returns, the server checks the time window, class list, and duplicates.",
  },
];

const principles = [
  {
    title: "Local-first record",
    body: "A weak connection does not erase a check-in that was already saved on the device.",
  },
  {
    title: "Short-lived session codes",
    body: "Each code belongs to one class period and stops working when the session closes.",
  },
  {
    title: "Class-list checks",
    body: "Matric and staff details are matched against the records the institution recognises.",
  },
  {
    title: "Traceable receipts",
    body: "Every queued submission keeps an identifier so its path from phone to server can be followed.",
  },
];

export default function HomePage() {
  return (
    <div className="brand-canvas min-h-dvh overflow-x-hidden text-ink">
      <header className="sticky top-0 z-30 border-b border-ink/15 bg-chalk">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex min-h-11 shrink-0 items-center"
            aria-label="ChalkIn home"
          >
            <AnimatedWordmark size="sm" decorative />
          </Link>
          <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
            <a
              href="#how-it-works"
              className="hidden min-h-11 items-center px-3 text-sm font-semibold text-ink/70 transition-colors hover:text-ink sm:inline-flex"
            >
              How it works
            </a>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center whitespace-nowrap px-2 text-sm font-semibold text-ink/70 transition-colors hover:text-ink sm:px-3"
            >
              Log in
            </Link>
            <Link
              href="/signup/student"
              aria-label="Student sign up"
              className="inline-flex min-h-11 items-center whitespace-nowrap rounded-lg bg-coral px-3 text-xs font-bold text-ink transition-colors hover:bg-coral/85 sm:px-4 sm:text-sm"
            >
              Sign up
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content">
        <section className="border-b border-ink/15">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16 lg:py-24">
            <div>
              <AnimatedWordmark
                size="md"
                animated
                className="mb-10 justify-start"
              />
              <p className="border-l-4 border-coral pl-3 text-xs font-bold uppercase tracking-[0.18em] text-ink/70">
                Built for unreliable networks
              </p>
              <h1 className="mt-6 max-w-3xl text-balance font-display text-[clamp(2.75rem,7vw,4.75rem)] font-black leading-[0.98] tracking-[-0.045em]">
                Take attendance in the room. Sync it when the network returns.
              </h1>
              <p className="mt-6 max-w-xl text-pretty text-lg leading-8 text-ink/75">
                ChalkIn saves check-ins on the student&apos;s phone first, then
                verifies them when data is available. Class can continue while
                the network catches up.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/signup/student"
                  className="inline-flex min-h-12 items-center rounded-lg bg-ink px-5 font-semibold text-chalk transition-colors hover:bg-ink/90"
                >
                  Create student account
                </Link>
                <Link
                  href="/signup/lecturer"
                  className="inline-flex min-h-12 items-center rounded-lg border border-ink/40 bg-paper px-5 font-semibold text-ink transition-colors hover:border-ink/60"
                >
                  Request lecturer access
                </Link>
              </div>
              <p className="mt-7 max-w-lg text-sm leading-6 text-ink/65">
                Early build: account access, database rules, offline queueing,
                and the installable app shell are in place.
              </p>
            </div>

            <aside aria-label="Example offline check-in receipt" className="lg:pl-2">
              <div className="border-2 border-ink bg-paper shadow-[8px_8px_0_#FF725E]">
                <div className="flex items-start justify-between gap-4 border-b-2 border-ink px-5 py-4">
                  <div>
                    <p className="font-mono text-xs font-bold uppercase tracking-[0.14em] text-ink/65">
                      Attendance receipt
                    </p>
                    <p className="mt-1 font-display text-xl font-bold">CSC 301</p>
                  </div>
                  <span className="border border-ink/30 px-2 py-1 font-mono text-xs font-semibold tabular-nums">
                    CHK-0184
                  </span>
                </div>

                <div className="px-5 py-6 sm:px-6">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink/65">
                    Session code
                  </p>
                  <p className="mt-2 font-mono text-[clamp(2.4rem,12vw,4.5rem)] font-black leading-none tracking-[0.08em] tabular-nums">
                    482 193
                  </p>

                  <dl className="mt-7 border-y border-ink/20 text-sm">
                    <div className="grid grid-cols-[7rem_1fr] gap-4 border-b border-ink/15 py-3">
                      <dt className="font-medium text-ink/65">Course</dt>
                      <dd className="font-semibold">Operating Systems</dd>
                    </div>
                    <div className="grid grid-cols-[7rem_1fr] gap-4 border-b border-ink/15 py-3">
                      <dt className="font-medium text-ink/65">Record</dt>
                      <dd className="font-semibold">Saved on this phone</dd>
                    </div>
                    <div className="grid grid-cols-[7rem_1fr] gap-4 py-3">
                      <dt className="font-medium text-ink/65">Network</dt>
                      <dd className="font-semibold">Not required yet</dd>
                    </div>
                  </dl>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 bg-ink px-5 py-4 text-chalk">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <span aria-hidden="true" className="h-2.5 w-2.5 bg-coral" />
                    Waiting to sync
                  </span>
                  <span className="font-mono text-xs uppercase tracking-[0.14em] text-chalk/70">
                    Safe to close
                  </span>
                </div>
              </div>
            </aside>
          </div>
        </section>

        <section className="border-b border-ink/15 bg-paper">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-coralDeep">
                The current process
              </p>
              <h2 className="mt-4 max-w-md text-pretty font-display text-3xl font-bold tracking-tight sm:text-4xl">
                Attendance creates more work after the lecture.
              </h2>
              <p className="mt-4 max-w-md leading-7 text-ink/70">
                Paper is familiar, but it is slow to collect, difficult to
                verify, and disconnected from the records departments need.
              </p>
            </div>

            <ol className="border-t-2 border-ink">
              {constraints.map((constraint, index) => (
                <li
                  key={constraint.title}
                  className="grid gap-2 border-b border-ink/20 py-5 sm:grid-cols-[3rem_0.8fr_1.2fr] sm:gap-5"
                >
                  <span className="font-mono text-xs font-bold tabular-nums text-coralDeep">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h3 className="font-semibold">{constraint.title}</h3>
                  <p className="text-sm leading-6 text-ink/70">
                    {constraint.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="how-it-works" className="bg-ink text-chalk">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-coralDeep">
              One attendance path
            </p>
            <h2 className="mt-4 max-w-2xl text-pretty font-display text-3xl font-bold tracking-tight sm:text-4xl">
              The phone records first. The server verifies later.
            </h2>

            <ol className="mt-10 border-y border-chalk/20 lg:grid lg:grid-cols-3 lg:divide-x lg:divide-chalk/20">
              {workflow.map((step, index) => (
                <li
                  key={step.title}
                  className="border-b border-chalk/20 py-7 last:border-b-0 lg:border-b-0 lg:px-7 lg:first:pl-0 lg:last:pr-0"
                >
                  <span className="font-mono text-xs font-bold tabular-nums text-coralDeep">
                    0{index + 1}
                  </span>
                  <h3 className="mt-4 text-lg font-semibold">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-chalk/70">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="features" className="border-b border-ink/15">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-coralDeep">
                Product principles
              </p>
              <h2 className="mt-4 max-w-md text-pretty font-display text-3xl font-bold tracking-tight sm:text-4xl">
                Designed around what can be verified.
              </h2>
              <p className="mt-4 max-w-md leading-7 text-ink/70">
                The interface stays light because the important work happens in
                the attendance record, not in decorative dashboards.
              </p>
            </div>

            <ul className="border-t-2 border-ink">
              {principles.map((principle) => (
                <li
                  key={principle.title}
                  className="grid gap-2 border-b border-ink/20 py-5 sm:grid-cols-[0.8fr_1.2fr] sm:gap-6"
                >
                  <h3 className="font-semibold">{principle.title}</h3>
                  <p className="text-sm leading-6 text-ink/70">
                    {principle.body}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-coral">
          <div className="mx-auto grid max-w-6xl gap-7 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-ink/70">
                Build status
              </p>
              <h2 className="mt-3 text-pretty font-display text-3xl font-bold tracking-tight">
                The foundations are live. The classroom screens come next.
              </h2>
              <p className="mt-3 max-w-3xl leading-7 text-ink/75">
                Authentication, database rules, offline queueing, sync APIs, and
                the PWA shell are in place. Course setup and the attendance flow
                are the next pilot milestone.
              </p>
            </div>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 w-fit items-center rounded-lg bg-ink px-5 font-semibold text-chalk transition-colors hover:bg-ink/90"
            >
              View the repository
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-ink/20 bg-chalk">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <p className="font-semibold text-ink">ChalkIn</p>
            <p className="mt-1 text-ink/65">
              Offline attendance for Nigerian universities.
            </p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-1">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center px-3 font-semibold text-ink/70 transition-colors hover:text-ink"
            >
              Log in
            </Link>
            <Link
              href="/signup/student"
              className="inline-flex min-h-11 items-center px-3 font-semibold text-ink/70 transition-colors hover:text-ink"
            >
              Student sign up
            </Link>
            <Link
              href="/signup/lecturer"
              className="inline-flex min-h-11 items-center px-3 font-semibold text-ink/70 transition-colors hover:text-ink"
            >
              Lecturer sign up
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
