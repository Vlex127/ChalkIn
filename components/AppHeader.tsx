import Link from "next/link";
import { AnimatedWordmark } from "@/components/AnimatedWordmark";
import { SignOutButton } from "@/components/SignOutButton";

export function AppHeader() {
  return (
    <header className="border-b border-ink/10 bg-chalk/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-4">
        <Link
          href="/dashboard"
          className="inline-flex shrink-0"
          aria-label="ChalkIn dashboard"
        >
          <AnimatedWordmark size="sm" />
        </Link>
        <SignOutButton />
      </div>
    </header>
  );
}
