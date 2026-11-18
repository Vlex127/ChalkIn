import Link from "next/link";
import { AnimatedWordmark } from "@/components/AnimatedWordmark";
import { SignOutButton } from "@/components/SignOutButton";

export function AppHeader({
  homeHref = "/dashboard",
  homeLabel = "ChalkIn dashboard",
  section,
}: {
  homeHref?: string;
  homeLabel?: string;
  section?: string;
}) {
  return (
    <header className="border-b border-ink/15 bg-chalk">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <Link
            href={homeHref}
            className="inline-flex min-h-11 shrink-0 items-center"
            aria-label={homeLabel}
          >
            <AnimatedWordmark size="sm" decorative />
          </Link>
          {section ? (
            <>
              <span
                aria-hidden="true"
                className="hidden h-6 w-px bg-ink/20 sm:block"
              />
              <p className="hidden truncate text-xs font-semibold uppercase tracking-[0.16em] text-ink/65 sm:block">
                {section}
              </p>
            </>
          ) : null}
        </div>
        <SignOutButton />
      </div>
    </header>
  );
}
