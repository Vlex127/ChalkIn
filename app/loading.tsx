import { AnimatedWordmark } from "@/components/AnimatedWordmark";

export default function Loading() {
  return (
    <main
      id="main-content"
      className="brand-canvas flex min-h-dvh flex-col items-center justify-center px-6 text-ink"
      role="status"
      aria-live="polite"
    >
      <AnimatedWordmark size="md" decorative />
      <p className="mt-6 text-sm font-semibold text-ink/70">
        Opening ChalkIn…
      </p>
      <div className="mt-8 h-1.5 w-44 overflow-hidden rounded-full bg-ink/10">
        <div className="h-full w-1/3 animate-loading-bar rounded-full bg-coral" />
      </div>
    </main>
  );
}
