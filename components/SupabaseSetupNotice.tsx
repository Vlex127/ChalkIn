import { AnimatedWordmark } from "@/components/AnimatedWordmark";

export function SupabaseSetupNotice({
  embedded = false,
}: {
  embedded?: boolean;
}) {
  const isDevelopment = process.env.NODE_ENV !== "production";
  const Root = embedded ? "section" : "main";

  return (
    <Root
      id={embedded ? undefined : "main-content"}
      className="brand-canvas flex min-h-dvh flex-col items-center justify-center px-4 py-16 text-ink sm:px-6"
    >
      <AnimatedWordmark size="md" decorative className="mb-8" />
      <section className="w-full max-w-xl rounded-xl border border-ink/20 border-t-4 border-t-coral bg-paper p-6 shadow-soft sm:p-8">
        <h1 className="text-pretty font-display text-2xl font-bold tracking-tight">
          ChalkIn is not connected
        </h1>
        {isDevelopment ? (
          <p className="mt-3 text-sm leading-6 text-ink/70">
            Add{" "}
            <code className="rounded bg-ink/5 px-1.5 py-0.5 font-mono text-[0.85em]">
              NEXT_PUBLIC_SUPABASE_URL
            </code>{" "}
            and{" "}
            <code className="rounded bg-ink/5 px-1.5 py-0.5 font-mono text-[0.85em]">
              NEXT_PUBLIC_SUPABASE_ANON_KEY
            </code>{" "}
            to{" "}
            <code className="rounded bg-ink/5 px-1.5 py-0.5 font-mono text-[0.85em]">
              .env.local
            </code>
            , then restart the development server.
          </p>
        ) : (
          <p className="mt-3 text-sm leading-6 text-ink/70">
            The app cannot reach its account service right now. Try again in a
            few minutes.
          </p>
        )}
      </section>
    </Root>
  );
}
