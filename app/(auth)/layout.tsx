import Link from "next/link";
import { AnimatedWordmark } from "@/components/AnimatedWordmark";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="brand-canvas min-h-dvh">
      <header className="border-b border-ink/15 bg-chalk">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center"
            aria-label="ChalkIn home"
          >
            <AnimatedWordmark size="sm" decorative />
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-ink/70 transition-colors hover:text-ink"
          >
            Back to site
          </Link>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16 lg:py-16"
      >
        <aside className="hidden pt-5 lg:block" aria-label="How ChalkIn works">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink/65">
            Product note 01
          </p>
          <p className="mt-4 max-w-md text-pretty font-display text-4xl font-bold leading-tight tracking-tight">
            Built around the lecture hall, not a perfect connection.
          </p>
          <p className="mt-5 max-w-md leading-7 text-ink/70">
            ChalkIn keeps the attendance record on the phone first, then sends
            it when the network is ready.
          </p>

          <ol className="mt-10 max-w-md border-y border-ink/20">
            {[
              ["01", "Save locally", "The check-in is written to the device."],
              ["02", "Sync later", "A connection can return after class."],
              ["03", "Verify once", "The server checks the code and class list."],
            ].map(([number, title, body]) => (
              <li
                key={number}
                className="grid grid-cols-[2.5rem_1fr] gap-4 border-b border-ink/15 py-4 last:border-b-0"
              >
                <span className="font-mono text-xs font-semibold tabular-nums text-coralDeep">
                  {number}
                </span>
                <div>
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="mt-1 text-sm leading-6 text-ink/65">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </aside>

        <section className="w-full max-w-lg justify-self-center lg:justify-self-end">
          <div className="rounded-2xl border border-ink/20 bg-paper p-6 shadow-[5px_5px_0_rgba(37,35,43,0.08)] sm:p-8">
            {children}
          </div>
          <p className="mt-6 text-center text-xs font-semibold uppercase tracking-[0.16em] text-ink/65">
            Offline attendance for Nigerian universities
          </p>
        </section>
      </main>
    </div>
  );
}
