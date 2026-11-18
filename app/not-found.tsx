import Link from "next/link";
import { AnimatedWordmark } from "@/components/AnimatedWordmark";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="brand-canvas flex min-h-dvh items-center justify-center px-4 py-16 sm:px-6"
    >
      <div className="w-full max-w-xl border-2 border-ink bg-paper p-6 shadow-[7px_7px_0_#FF725E] sm:p-8">
        <AnimatedWordmark size="sm" decorative />
        <p className="mt-10 font-mono text-xs font-bold uppercase tracking-[0.16em] text-coralDeep">
          Error 404
        </p>
        <h1 className="mt-3 text-pretty font-display text-4xl font-bold tracking-tight">
          This page is not on the class list.
        </h1>
        <p className="mt-4 max-w-md leading-7 text-ink/70">
          The address may be outdated, or the page may have moved while ChalkIn
          is being built.
        </p>
        <Link
          href="/"
          className="mt-7 inline-flex min-h-12 items-center rounded-lg bg-ink px-5 font-semibold text-chalk transition-colors hover:bg-ink/90"
        >
          Return home
        </Link>
      </div>
    </main>
  );
}
