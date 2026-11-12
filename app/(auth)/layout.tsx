import Link from "next/link";
import { AnimatedWordmark } from "@/components/AnimatedWordmark";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="brand-canvas flex min-h-screen items-center justify-center px-6 py-12">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="mx-auto mb-8 flex justify-center"
          aria-label="ChalkIn home"
        >
          <AnimatedWordmark size="md" />
        </Link>
        <div className="relative overflow-hidden rounded-3xl border border-ink/10 bg-white/80 p-6 shadow-soft backdrop-blur sm:p-8">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-coral via-lavender to-coral"
          />
          {children}
        </div>
        <p className="mt-6 text-center text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-ink/40">
          Offline attendance for Nigerian universities
        </p>
      </div>
    </div>
  );
}
