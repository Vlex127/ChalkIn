"use client";

import { useRef } from "react";
import { signOut } from "@/lib/auth/actions";

export function SignOutButton() {
  const submitted = useRef(false);

  return (
    <form
      action={signOut}
      onSubmit={async (event) => {
        if (submitted.current) return;

        event.preventDefault();
        submitted.current = true;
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
        className="rounded-full border border-ink/15 bg-white/60 px-4 py-2 text-sm font-semibold text-ink/70 transition hover:border-ink/30 hover:bg-white hover:text-ink"
      >
        Sign out
      </button>
    </form>
  );
}
