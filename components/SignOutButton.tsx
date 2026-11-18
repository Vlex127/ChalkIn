"use client";

import { useRef, useState } from "react";
import { signOut } from "@/lib/auth/actions";

export function SignOutButton() {
  const submitted = useRef(false);
  const [pending, setPending] = useState(false);

  return (
    <form
      action={signOut}
      onSubmit={async (event) => {
        if (submitted.current) return;

        event.preventDefault();
        submitted.current = true;
        setPending(true);
        const form = event.currentTarget;

        try {
          if ("caches" in window) {
            const keys = await caches.keys();
            await Promise.all(
              keys
                .filter((key) => key.startsWith("chalkin-pages-"))
                .map((key) => caches.delete(key)),
            );
          }
        } finally {
          form.requestSubmit();
        }
      }}
    >
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 whitespace-nowrap rounded-lg border border-ink/40 bg-paper px-4 py-2 text-sm font-semibold text-ink/75 transition-colors hover:border-ink/60 hover:text-ink disabled:cursor-wait disabled:opacity-60"
      >
        <span aria-live="polite">{pending ? "Signing out…" : "Sign out"}</span>
      </button>
    </form>
  );
}
