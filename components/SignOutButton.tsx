"use client";

import { useRef, useState } from "react";
import { signOut } from "@/lib/auth/actions";
import { countUnsent } from "@/lib/offline/outbox";
import { trySync } from "@/lib/offline/sync";
import { getSupabaseClient } from "@/lib/supabase/client";

export function SignOutButton() {
  const submitted = useRef(false);
  const [pending, setPending] = useState(false);

  const unsyncedCount = async (): Promise<number> => {
    try {
      const {
        data: { user },
      } = await getSupabaseClient().auth.getUser();
      if (!user) return 0;
      return await countUnsent(user.id);
    } catch {
      return 0;
    }
  };

  return (
    <form
      action={signOut}
      onSubmit={async (event) => {
        if (submitted.current) return;

        event.preventDefault();
        setPending(true);
        const form = event.currentTarget;
        let proceed = false;

        try {
          // Flush the offline queue first; warn if records still have not
          // reached the server so the user does not lose track of them.
          let unsent = await unsyncedCount();
          if (unsent > 0 && navigator.onLine) {
            try {
              const {
                data: { user },
              } = await getSupabaseClient().auth.getUser();
              if (user) await trySync(user.id, { force: true });
              unsent = await unsyncedCount();
            } catch {
              // Fall through to the warning below.
            }
          }

          if (unsent > 0) {
            const offline = !navigator.onLine;
            const message = offline
              ? `${unsent} record${unsent === 1 ? "" : "s"} on this device have not synced yet. They stay saved here and will sync the next time you sign in on this device. Sign out anyway?`
              : `${unsent} record${unsent === 1 ? "" : "s"} could not be sent to the server. They stay saved on this device and will retry automatically. Sign out anyway?`;
            if (!window.confirm(message)) {
              setPending(false);
              return;
            }
          }

          if ("caches" in window) {
            const keys = await caches.keys();
            await Promise.all(
              keys
                .filter((key) => key.startsWith("chalkin-pages-"))
                .map((key) => caches.delete(key)),
            );
          }
          proceed = true;
        } catch {
          // Cache cleanup failed — still sign out.
          proceed = true;
        } finally {
          if (proceed) {
            submitted.current = true;
            form.requestSubmit();
          }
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
