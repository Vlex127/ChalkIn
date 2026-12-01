"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FormError } from "@/components/auth/FormError";
import {
  bindThisPhone,
  getBindingStatus,
  hasLocalKey,
} from "@/lib/crypto/deviceKey";
import { hasWebCrypto } from "@/lib/crypto/secure";
import { requestPersistence } from "@/lib/offline/db";
import { getSupabaseClient } from "@/lib/supabase/client";

type Phase =
  | "checking"
  | "insecure"
  | "not_bound"
  | "bound_here"
  | "bound_elsewhere"
  | "offline";

const errorText = (message: string) => {
  if (message.includes("already_bound")) {
    return "This account already has a registered phone. Ask your lecturer or an admin to reset it before registering a new one.";
  }
  if (message.includes("phone_bound_to_other_user")) {
    return "This phone is registered to another account. Sign out and log in with that account, or use a different phone.";
  }
  if (message.includes("rebind_pending")) {
    return "A new-phone request is already waiting for approval. You will get access after a lecturer or admin approves it.";
  }
  if (message.includes("no_active_device")) {
    return "No phone is registered to this account yet. Try registering again.";
  }
  if (message.includes("not_approved")) {
    return "Your account is still waiting for approval. Register this phone after your lecturer account is approved.";
  }
  if (message.includes("missing_supabase_env")) {
    return "Supabase is not configured for this build.";
  }
  if (/secure context|subtle|generateKey/i.test(message)) {
    return "Phone registration needs HTTPS or localhost. Open the app at its HTTPS address, then try again.";
  }
  return "Could not register this phone. Check your connection and try again.";
};

export function BindPhone({
  userId,
  role,
  fullName,
}: {
  userId: string;
  role: "student" | "lecturer";
  fullName: string | null;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("checking");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rebindRequested, setRebindRequested] = useState(false);
  const [rebindBusy, setRebindBusy] = useState(false);
  const [rebindError, setRebindError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const check = async () => {
      if (!hasWebCrypto()) {
        if (active) setPhase("insecure");
        return;
      }

      const local = await hasLocalKey(userId).catch(() => false);

      if (!navigator.onLine) {
        if (active) setPhase(local ? "bound_here" : "offline");
        return;
      }

      try {
        const remote = await getBindingStatus(getSupabaseClient(), userId);
        if (active) setPhase(remote);
      } catch {
        if (active) setPhase(local ? "bound_here" : "offline");
      }
    };

    void check();

    return () => {
      active = false;
    };
  }, [userId, attempt]);

  const register = async () => {
    if (!hasWebCrypto()) {
      setPhase("insecure");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await bindThisPhone(getSupabaseClient(), userId, "This phone");
      await requestPersistence();
      setPhase("bound_here");
    } catch (err) {
      setError(errorText(err instanceof Error ? err.message : ""));
    } finally {
      setBusy(false);
    }
  };

  const requestRebind = async () => {
    setRebindBusy(true);
    setRebindError(null);
    try {
      const { error } = await getSupabaseClient().rpc("request_device_rebind");
      if (error) throw new Error(error.message);
      setRebindRequested(true);
    } catch (err) {
      setRebindError(errorText(err instanceof Error ? err.message : ""));
    } finally {
      setRebindBusy(false);
    }
  };

  const retry = () => {
    setPhase("checking");
    setError(null);
    setAttempt((value) => value + 1);
  };

  const continueToApp = () => {
    router.push(role === "student" ? "/home" : "/courses");
    router.refresh();
  };

  const backHref = role === "student" ? "/home" : "/courses";

  return (
    <div className="mt-8 border-2 border-ink bg-paper">
      <div className="border-b border-ink/20 px-5 py-4 sm:px-7">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink/65">
          Device key
        </p>
        <p className="mt-1 font-semibold">
          {fullName ? `Signed in as ${fullName}` : "Signed in"}
        </p>
      </div>

      <div className="px-5 py-6 sm:px-7">
        {phase === "checking" ? (
          <p className="text-sm leading-6 text-ink/70">
            Checking this phone…
          </p>
        ) : phase === "insecure" ? (
          <div role="alert" className="border-l-4 border-coral bg-coral/10 px-4 py-4">
            <p className="font-semibold">Open this page over HTTPS</p>
            <p className="mt-2 text-sm leading-6 text-ink/70">
              Phone registration uses the browser&apos;s security key support,
              which only works over HTTPS or on localhost. On a phone, open the
              deployed HTTPS link. For local testing, use{" "}
              <span className="font-mono text-xs">next dev --experimental-https</span>{" "}
              and open the <span className="font-mono text-xs">https://</span>{" "}
              address.
            </p>
          </div>
        ) : phase === "bound_here" ? (
          <div>
            <p className="inline-flex items-center gap-2 font-semibold">
              <span aria-hidden="true" className="h-2.5 w-2.5 bg-green-600" />
              This phone is registered
            </p>
            <p className="mt-3 text-sm leading-6 text-ink/70">
              Check-ins and sessions from this phone are signed with a private
              key that never leaves the device.
            </p>
            <button
              type="button"
              onClick={continueToApp}
              className="mt-6 min-h-12 w-full rounded-lg bg-ink px-4 font-semibold text-chalk transition-colors hover:bg-ink/90"
            >
              Continue
            </button>
          </div>
        ) : phase === "not_bound" ? (
          <div>
            <h2 className="font-display text-2xl font-bold">
              Register this phone
            </h2>
            <p className="mt-2 text-sm leading-6 text-ink/70">
              Only this phone can mark attendance for your account. Registering
              creates a key pair on the device and sends only the public half to
              the server. It needs internet once.
            </p>
            <FormError message={error} id="bind-error" />
            <button
              type="button"
              onClick={() => void register()}
              disabled={busy}
              className="mt-6 min-h-12 w-full rounded-lg bg-ink px-4 font-semibold text-chalk transition-colors hover:bg-ink/90 disabled:cursor-wait disabled:opacity-60"
            >
              {busy ? "Registering this phone…" : "Register phone"}
            </button>
          </div>
        ) : phase === "bound_elsewhere" ? (
          <div>
            <p className="font-semibold">Another phone is registered</p>
            <p className="mt-3 text-sm leading-6 text-ink/70">
              This account already has a different phone registered. If you
              lost that phone or got a new one, request a reset below — a
              lecturer or admin approves it, then you can register this phone.
            </p>
            {rebindRequested ? (
              <p className="mt-4 border-l-4 border-lavender bg-chalk px-4 py-3 text-sm leading-6 text-ink/75">
                Request sent. Once a lecturer or admin approves it, come back
                to this page and register this phone.
              </p>
            ) : (
              <>
                <FormError message={rebindError} id="rebind-error" />
                <button
                  type="button"
                  onClick={() => void requestRebind()}
                  disabled={rebindBusy}
                  className="mt-6 min-h-12 w-full rounded-lg bg-ink px-4 font-semibold text-chalk transition-colors hover:bg-ink/90 disabled:cursor-wait disabled:opacity-60"
                >
                  {rebindBusy
                    ? "Sending request…"
                    : "Request a new phone"}
                </button>
              </>
            )}
            <Link
              href={backHref}
              className="mt-4 inline-flex min-h-12 items-center rounded-lg border border-ink/30 px-4 font-semibold transition-colors hover:bg-chalk"
            >
              Back to {role === "student" ? "home" : "courses"}
            </Link>
          </div>
        ) : (
          <div>
            <p className="font-semibold">Connect to the internet</p>
            <p className="mt-3 text-sm leading-6 text-ink/70">
              Registering this phone needs one online step. Once it is done, the
              app works offline.
            </p>
            <button
              type="button"
              onClick={retry}
              className="mt-6 min-h-12 w-full rounded-lg bg-ink px-4 font-semibold text-chalk transition-colors hover:bg-ink/90"
            >
              Try again
            </button>
          </div>
        )}

        <div className="mt-6 border-l-4 border-lavender bg-chalk px-4 py-3">
          <p className="text-xs leading-5 text-ink/70">
            On iPhone, tap Share then Add to Home Screen after registering.
            Otherwise the browser may delete unsent check-ins.
          </p>
        </div>
      </div>
    </div>
  );
}
