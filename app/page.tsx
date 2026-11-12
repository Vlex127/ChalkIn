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

const steps = [
  {
    title: "Start a session",
    body: "The lecturer opens the course and starts a session. ChalkIn generates a short check-in code that is only valid for that class period.",
  },
  {
    title: "Students check in offline",
    body: "Students enter the code on their phone. No data connection is needed — the check-in is saved on the device and queued for sync.",
  },
  {
    title: "Sync when there is signal",
    body: "Once the phone reaches a network, queued check-ins upload and the lecturer sees a clean attendance record for the session.",
  },
];

const problems = [
  {
    title: "Proxy attendance",
    body: "A friend signs for a friend. There is no reliable way to tell who was actually in the room.",
  },
  {
    title: "Lost sheets",
    body: "Sheets get misplaced or damaged, and the course record is incomplete before the semester ends.",
  },
  {
    title: "Manual entry",
    body: "Someone has to type names into a spreadsheet, which costs time and introduces errors.",
  },
];

const features = [
  {
    title: "Works without network",
    body: "Check-ins are written to the device first. A dead network in a 400-seat lecture hall does not stop the class.",
  },
  {
    title: "Built for low-end phones",
    body: "A small install, light pages, and no video. The app targets the Android phones students actually carry.",
  },
  {
    title: "Time-boxed check-in codes",
    body: "Codes expire when the session ends, so a code shared after class does not count.",
  },
  {
    title: "One record per student",
    body: "A student cannot check in twice for the same session. Duplicates are rejected on sync.",
  },
  {
    title: "Lecturer reports",
    body: "See attendance per session, per course, and per student, then export the sheet for departmental records.",
  },
  {
    title: "No paper sheets",
    body: "No signing a ragged sheet at the door and no transcribing names into a spreadsheet later.",
  },
];

export default function HomePage() {
  return (
    <div className="brand-canvas min-h-screen text-ink">
      <header className="sticky top-0 z-30 border-b border-ink/10 bg-chalk/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-4">
          <Link href="/" className="inline-flex shrink-0" aria-label="ChalkIn home">
            <AnimatedWordmark size="sm" />
          </Link>
          <nav aria-label="Primary" className="flex items-center gap-4 text-sm">
            <a
              href="#how-it-works"
              className="hidden text-ink/60 transition hover:text-ink sm:inline"
            >
              How it works
            </a>
            <a
              href="#features"
              className="hidden text-ink/60 transition hover:text-ink sm:inline"
            >
              Features
            </a>
            <Link
              href="/login"
              className="text-ink/60 transition hover:text-ink"
            >
              Log in
            </Link>
            <Link
              href="/signup/student"
              className="rounded-full bg-ink px-4 py-2 font-medium text-chalk transition hover:bg-ink/90"
            >
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div className="mx-auto grid max-w-6xl gap-12 px-6 py-16 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:py-24">
            <div>
              <p className="flex w-fit items-center gap-2 rounded-full border border-coral/30 bg-coral/10 px-3 py-1 text-xs font-semibold text-ink">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-coral"
                />
                Offline-first attendance
              </p>
              <h1 className="mt-6 max-w-2xl text-balance font-display text-4xl font-black leading-[1.02] tracking-[-0.04em] sm:text-5xl lg:text-6xl">
                Attendance that works when the network does not.
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-ink/70">
                ChalkIn lets lecturers take class attendance without internet and
                syncs automatically when signal returns. Built for Nigerian
                universities, where classes are large and data is not always
                there.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/signup/student"
                  className="rounded-full bg-coral px-5 py-3 font-semibold text-ink shadow-soft transition hover:bg-coral/90"
                >
                  Create a student account
                </Link>
                <Link
                  href="/signup/lecturer"
                  className="rounded-full border border-ink/15 bg-white/60 px-5 py-3 font-semibold text-ink transition hover:border-ink/30 hover:bg-white"
                >
                  Lecturer sign up
                </Link>
                <a
                  href="#how-it-works"
                  className="px-2 py-3 text-sm font-medium text-ink/60 transition hover:text-ink"
                >
                  See how it works
                </a>
              </div>
              <dl className="mt-10 grid max-w-lg grid-cols-3 gap-4 border-t border-ink/10 pt-6">
                <div>
                  <dt className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-ink/40">
                    Works offline
                  </dt>
                  <dd className="mt-1 text-sm font-semibold">No signal needed</dd>
                </div>
                <div>
                  <dt className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-ink/40">
                    Built for
                  </dt>
                  <dd className="mt-1 text-sm font-semibold">Large classes</dd>
                </div>
                <div>
                  <dt className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-ink/40">
                    Syncs
                  </dt>
                  <dd className="mt-1 text-sm font-semibold">
                    When data returns
                  </dd>
                </div>
              </dl>
            </div>

            <div className="relative">
              <div
                aria-hidden="true"
                className="absolute -inset-6 rounded-[3rem] bg-gradient-to-br from-coral/20 via-lavender/20 to-transparent blur-2xl"
              />
              <div className="relative rounded-[2rem] border border-ink/10 bg-white/75 p-6 shadow-soft backdrop-blur sm:p-8">
                <AnimatedWordmark size="lg" className="mx-auto" />
                <p className="mt-5 text-center text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-ink/45">
                  Offline attendance for Nigerian universities
                </p>
                <div className="mt-7 space-y-3">
                  {steps.map((step, index) => (
                    <div
                      key={step.title}
                      className="flex items-center gap-3 rounded-2xl border border-ink/10 bg-chalk/70 px-4 py-3"
                    >
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-chalk">
                        {index + 1}
                      </span>
                      <span className="text-sm font-medium">{step.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="problem-heading"
          className="border-y border-ink/10 bg-white/40"
        >
          <div className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
            <h2
              id="problem-heading"
              className="font-display text-3xl font-bold tracking-tight"
            >
              Paper sheets and dead networks
            </h2>
            <p className="mt-3 max-w-2xl leading-7 text-ink/65">
              Most attendance in Nigerian universities still runs on a sheet at
              the door. It is slow, easy to fake, and the data has to be
              re-entered by hand. Online attendance tools assume a connection
              that a packed lecture hall often does not have.
            </p>
            <ul className="mt-8 grid gap-4 sm:grid-cols-3">
              {problems.map((problem) => (
                <li
                  key={problem.title}
                  className="rounded-3xl border border-ink/10 bg-white/60 p-6"
                >
                  <h3 className="font-semibold">{problem.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-ink/60">
                    {problem.body}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          id="how-it-works"
          aria-labelledby="how-heading"
          className="bg-ink text-chalk"
        >
          <div className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2
                  id="how-heading"
                  className="font-display text-3xl font-bold tracking-tight"
                >
                  How it works
                </h2>
                <p className="mt-3 max-w-2xl text-chalk/65">
                  Three steps, no network required at the door.
                </p>
              </div>
              <span className="w-fit rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-chalk/50">
                Offline first
              </span>
            </div>
            <ol className="mt-10 grid gap-5 sm:grid-cols-3">
              {steps.map((step, index) => (
                <li
                  key={step.title}
                  className="rounded-3xl border border-white/10 bg-white/5 p-6"
                >
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-coral text-sm font-bold text-ink">
                    {index + 1}
                  </span>
                  <h3 className="mt-4 font-semibold">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-chalk/65">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="features" aria-labelledby="features-heading">
          <div className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
            <h2
              id="features-heading"
              className="font-display text-3xl font-bold tracking-tight"
            >
              What it is built for
            </h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feature) => (
                <li
                  key={feature.title}
                  className="group rounded-3xl border border-ink/10 bg-white/60 p-6 transition hover:-translate-y-1 hover:border-coral/30 hover:bg-white hover:shadow-soft"
                >
                  <span className="mb-4 block h-1.5 w-8 rounded-full bg-coral transition group-hover:w-12" />
                  <h3 className="font-semibold">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-ink/60">
                    {feature.body}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          aria-labelledby="status-heading"
          className="border-t border-ink/10 bg-lavender/10"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-16 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2
                id="status-heading"
                className="font-display text-3xl font-bold tracking-tight"
              >
                Early build
              </h2>
              <p className="mt-3 max-w-2xl leading-7 text-ink/65">
                ChalkIn is in active development. The offline attendance flow,
                lecturer dashboard, and reports are being built in the open. The
                repository and roadmap are public.
              </p>
            </div>
            <a
              href={GITHUB_URL}
              className="w-fit rounded-full bg-ink px-5 py-3 font-semibold text-chalk transition hover:bg-ink/90"
              target="_blank"
              rel="noreferrer"
            >
              View the repository
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t border-ink/10 bg-chalk/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-8 text-sm text-ink/50 sm:flex-row sm:items-center sm:justify-between">
          <p>
            &copy; {new Date().getFullYear()} ChalkIn. Offline attendance for
            Nigerian universities.
          </p>
          <nav aria-label="Footer" className="flex flex-wrap gap-4">
            <Link href="/login" className="transition hover:text-ink">
              Log in
            </Link>
            <Link href="/signup/student" className="transition hover:text-ink">
              Student sign up
            </Link>
            <Link href="/signup/lecturer" className="transition hover:text-ink">
              Lecturer sign up
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
