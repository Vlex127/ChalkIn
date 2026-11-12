import { AnimatedWordmark } from "@/components/AnimatedWordmark";

export function SupabaseSetupNotice() {
  return (
    <div className="brand-canvas flex min-h-screen flex-col items-center justify-center px-6 py-16 text-ink">
      <AnimatedWordmark size="md" className="mb-8" />
      <div className="w-full max-w-xl rounded-3xl border border-ink/10 bg-white/80 p-8 shadow-soft">
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Supabase is not configured
        </h1>
        <p className="mt-3 text-sm leading-6 text-ink/65">
          Add{" "}
          <code className="rounded bg-ink/5 px-1.5 py-0.5 font-mono text-[0.85em]">
            NEXT_PUBLIC_SUPABASE_URL
          </code>{" "}
          and{" "}
          <code className="rounded bg-ink/5 px-1.5 py-0.5 font-mono text-[0.85em]">
            NEXT_PUBLIC_SUPABASE_ANON_KEY
          </code>{" "}
          to <code className="rounded bg-ink/5 px-1.5 py-0.5 font-mono text-[0.85em]">.env.local</code>,
          then restart the dev server. The README has the full setup.
        </p>
      </div>
    </div>
  );
}
