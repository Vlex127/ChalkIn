import { AnimatedWordmark } from "@/components/AnimatedWordmark";

export default function Loading() {
  return (
    <div
      className="brand-canvas flex min-h-screen flex-col items-center justify-center px-6 text-ink"
      role="status"
      aria-live="polite"
    >
      <AnimatedWordmark size="xl" />
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.22em] text-ink/45">
        Preparing your class
      </p>
      <div className="mt-8 h-1.5 w-44 overflow-hidden rounded-full bg-ink/10">
        <div className="h-full w-1/3 animate-loading-bar rounded-full bg-coral" />
      </div>
      <span className="sr-only">Loading ChalkIn</span>
    </div>
  );
}
