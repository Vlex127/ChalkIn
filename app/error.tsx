"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      id="main-content"
      className="brand-canvas flex min-h-dvh items-center justify-center px-4 py-16 sm:px-6"
    >
      <div className="w-full max-w-xl border-2 border-ink bg-paper p-6 shadow-[7px_7px_0_#FF725E] sm:p-8">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-coralDeep">
          Application error
        </p>
        <h1 className="mt-3 text-pretty font-display text-4xl font-bold tracking-tight">
          ChalkIn could not open this page.
        </h1>
        <p className="mt-4 max-w-md leading-7 text-ink/70">
          Your saved offline records are not changed. Try the page again, or
          return home if the problem continues.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={reset}
            className="min-h-12 rounded-lg bg-ink px-5 font-semibold text-chalk transition-colors hover:bg-ink/90"
          >
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex min-h-12 items-center rounded-lg border border-ink/40 bg-paper px-5 font-semibold text-ink transition-colors hover:border-ink/60"
          >
            Return home
          </Link>
        </div>
      </div>
    </main>
  );
}
