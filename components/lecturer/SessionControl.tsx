"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { FormError } from "@/components/auth/FormError";
import { SyncPill } from "@/components/offline/SyncPill";
import { hasLocalKey } from "@/lib/crypto/deviceKey";
import { hasWebCrypto } from "@/lib/crypto/secure";
import { getDb, requestPersistence, type LiveSession } from "@/lib/offline/db";
import {
  closeSession,
  countUnsent,
  extendSession,
  finalizeExpiredSessions,
  startSession,
} from "@/lib/offline/outbox";
import { trySync } from "@/lib/offline/sync";
import { useSyncStatus } from "@/lib/offline/useSyncStatus";

const EXTEND_MS = 5 * 60_000;

const countdown = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
};

export function SessionControl({
  userId,
  courseId,
  courseCode,
  courseTitle,
}: {
  userId: string;
  courseId: string;
  courseCode: string;
  courseTitle: string | null;
}) {
  const sync = useSyncStatus(userId);
  const [live, setLive] = useState<LiveSession | null>(null);
  const [otherLive, setOtherLive] = useState<LiveSession | null>(null);
  const [binding, setBinding] = useState<"checking" | "ok" | "missing">(
    "checking",
  );
  const [secure, setSecure] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const [closedUnsent, setClosedUnsent] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const closingRef = useRef(false);
  const startingRef = useRef(false);

  useEffect(() => {
    let active = true;

    const open = async () => {
      try {
        const secureNow = hasWebCrypto();
        setSecure(secureNow);
        if (!secureNow) return;

        const hasKey = await hasLocalKey(userId).catch(() => false);
        if (!active) return;
        setBinding(hasKey ? "ok" : "missing");
        if (!hasKey) return;

        await finalizeExpiredSessions(userId);
        const db = await getDb();
        const sessions = await db.getAllFromIndex("live", "by-user", userId);
        if (!active) return;
        const current =
          sessions.find((session) => session.courseId === courseId) ?? null;
        setLive(current);
        if (current) setNow(Date.now());
        setOtherLive(
          sessions.find((session) => session.courseId !== courseId) ?? null,
        );
      } catch {
        if (active) {
          setError(
            "Could not open the offline store on this phone. Check that private browsing is off and try again.",
          );
        }
      } finally {
        if (active) setReady(true);
      }
    };

    void open();

    return () => {
      active = false;
    };
  }, [userId, courseId]);

  const liveId = live?.id;
  const liveEndsAt = live?.plannedEndAt;

  useEffect(() => {
    if (!liveId || liveEndsAt === undefined) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [liveId, liveEndsAt]);

  const handleClose = useCallback(async () => {
    if (!live || closingRef.current) return;
    closingRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await closeSession(userId, live.id);
      setLive(null);
      setClosed(true);
      const pendingCount = await countUnsent(userId).catch(() => 1);
      setClosedUnsent(pendingCount);
      void trySync(userId)
        .then(async () => {
          const left = await countUnsent(userId).catch(() => pendingCount);
          setClosedUnsent(left);
        })
        .catch(() => {});
    } catch {
      setError(
        "Could not close this session. Try again before leaving this page.",
      );
    } finally {
      setBusy(false);
      closingRef.current = false;
    }
  }, [userId, live]);

  useEffect(() => {
    if (!live || now < live.plannedEndAt || closingRef.current) return;
    void handleClose();
  }, [live, now, handleClose]);

  useEffect(() => {
    if (!liveId) return;

    type Sentinel = { release: () => Promise<void> };
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<Sentinel> };
    };

    let sentinel: Sentinel | null = null;
    let stopped = false;

    const acquire = async () => {
      if (stopped || !nav.wakeLock || document.visibilityState !== "visible") {
        return;
      }
      try {
        sentinel = await nav.wakeLock.request("screen");
      } catch {
        sentinel = null;
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible" && !sentinel) {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", onVisibility);
      if (sentinel) void sentinel.release().catch(() => {});
    };
  }, [liveId]);

  const handleStart = async () => {
    if (startingRef.current || busy || otherLive) return;
    if (!hasWebCrypto()) {
      setSecure(false);
      return;
    }
    startingRef.current = true;
    setBusy(true);
    setError(null);
    try {
      if (!(await hasLocalKey(userId))) {
        setBinding("missing");
        return;
      }
      const session = await startSession(userId, courseId);
      await requestPersistence();
      setLive(session);
      setClosed(false);
      setClosedUnsent(null);
      setNow(Date.now());
    } catch {
      setError("Could not start a session on this phone. Try again.");
    } finally {
      startingRef.current = false;
      setBusy(false);
    }
  };

  const handleExtend = async () => {
    if (!live || busy) return;
    setBusy(true);
    setError(null);
    try {
      await extendSession(userId, live.id, 5);
      setLive({ ...live, plannedEndAt: live.plannedEndAt + EXTEND_MS });
    } catch {
      setError("Could not extend this session. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const remaining = live ? live.plannedEndAt - now : 0;

  return (
    <section aria-labelledby="session-heading" className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-coralDeep">
            Session
          </p>
          <h2 id="session-heading" className="mt-1 font-display text-2xl font-bold">
            {courseCode}
          </h2>
          {courseTitle ? (
            <p className="mt-1 text-sm leading-6 text-ink/65">{courseTitle}</p>
          ) : null}
        </div>
        <SyncPill {...sync} />
      </div>

      <div className="mt-5">
        <FormError message={error} id="session-error" />
      </div>

      {!ready ? (
        <p className="mt-5 text-sm leading-6 text-ink/70">
          Opening the offline store…
        </p>
      ) : secure === false ? (
        <div role="alert" className="border-l-4 border-coral bg-coral/10 px-4 py-4">
          <p className="font-semibold">Open this page over HTTPS</p>
          <p className="mt-2 text-sm leading-6 text-ink/70">
            Sessions are signed with this phone&apos;s security key, which only
            works over HTTPS or on localhost. On a phone, open the deployed
            HTTPS link.
          </p>
        </div>
      ) : binding === "missing" ? (
        <div className="border-l-4 border-coral bg-coral/10 px-4 py-4">
          <p className="font-semibold">Register this phone first</p>
          <p className="mt-1 text-sm leading-6 text-ink/70">
            Sessions are signed with a key stored only on this phone.
          </p>
          <Link
            href="/bind"
            className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-ink px-4 font-semibold text-chalk transition-colors hover:bg-ink/90"
          >
            Register this phone
          </Link>
        </div>
      ) : live ? (
        <div className="border-2 border-ink bg-paper">
          <div className="border-b border-ink/20 px-5 py-4 sm:px-7">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink/65">
              Write this on the board
            </p>
          </div>
          <div className="px-5 py-6 text-center sm:px-7">
            <div
              role="group"
              className="flex justify-center gap-1.5 sm:gap-3"
              aria-label={`Session code ${live.code.split("").join(" ")}`}
            >
              {live.code.split("").map((digit, index) => (
                <span
                  key={index}
                  aria-hidden="true"
                  className="flex h-16 w-11 items-center justify-center rounded-lg border-2 border-ink bg-chalk font-mono text-4xl font-black tabular-nums sm:h-24 sm:w-20 sm:text-6xl"
                >
                  {digit}
                </span>
              ))}
            </div>

            <p className="mt-6 text-sm font-semibold text-ink/70">
              Open for{" "}
              <span className="font-mono text-lg tabular-nums text-ink">
                {countdown(remaining)}
              </span>
            </p>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => void handleExtend()}
                disabled={busy}
                className="min-h-12 flex-1 rounded-lg border-2 border-ink px-4 font-semibold transition-colors hover:bg-chalk disabled:opacity-60"
              >
                +5 min
              </button>
              <button
                type="button"
                onClick={() => void handleClose()}
                disabled={busy}
                className="min-h-12 flex-1 rounded-lg bg-ink px-4 font-semibold text-chalk transition-colors hover:bg-ink/90 disabled:cursor-wait disabled:opacity-60"
              >
                {busy ? "Closing…" : "Close session"}
              </button>
            </div>

            <p className="mt-5 text-xs leading-5 text-ink/65">
              Counts appear after you sync. Students&apos; phones keep their own
              receipts offline.
            </p>
          </div>
        </div>
      ) : closed ? (
        <div className="border-2 border-ink bg-paper px-5 py-6 sm:px-7">
          <p className="inline-flex items-center gap-2 font-semibold">
            <span aria-hidden="true" className="h-2.5 w-2.5 bg-green-600" />
            Session saved on this phone
          </p>
          <p className="mt-3 text-sm leading-6 text-ink/70">
            {closedUnsent === 0
              ? "Synced to the server."
              : sync.online
                ? "Waiting to sync. Keep the app open or tap Sync now."
                : "Offline. It will send when you reconnect."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                void trySync(userId)
                  .then(async () => {
                    setClosedUnsent(await countUnsent(userId).catch(() => null));
                  })
                  .catch(() => {});
              }}
              disabled={!sync.online || busy}
              className="min-h-11 rounded-lg border border-ink/30 px-4 text-sm font-semibold transition-colors hover:bg-chalk disabled:opacity-60"
            >
              Sync now
            </button>
            <button
              type="button"
              onClick={() => setClosed(false)}
              className="min-h-11 rounded-lg bg-ink px-4 text-sm font-semibold text-chalk transition-colors hover:bg-ink/90"
            >
              Start another session
            </button>
          </div>
          <Link
            href={`/courses/${courseId}`}
            className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-ink/70 underline decoration-coral decoration-2 underline-offset-4 transition-colors hover:text-ink"
          >
            Back to course
          </Link>
        </div>
      ) : otherLive ? (
        <div className="border-l-4 border-coral bg-coral/10 px-4 py-4">
          <p className="font-semibold">
            You already have a live session for another course
          </p>
          <p className="mt-1 text-sm leading-6 text-ink/70">
            Close that session before starting a new one.
          </p>
          <Link
            href={`/mark/${otherLive.courseId}`}
            className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-ink px-4 font-semibold text-chalk transition-colors hover:bg-ink/90"
          >
            Open that session
          </Link>
        </div>
      ) : (
        <div className="border-2 border-ink bg-paper px-5 py-6 sm:px-7">
          <p className="font-display text-2xl font-bold">Start a session</p>
          <p className="mt-2 max-w-xl text-sm leading-6 text-ink/70">
            Write the code on the board and keep this screen open. This works
            without internet; students&apos; check-ins sync later.
          </p>
          <p className="mt-3 text-xs leading-5 text-ink/65">
            Location permission is requested once so the server can flag
            check-ins far from the class.
          </p>
          <button
            type="button"
            onClick={() => void handleStart()}
            disabled={busy}
            className="mt-6 min-h-14 w-full rounded-lg bg-ink px-4 text-lg font-semibold text-chalk transition-colors hover:bg-ink/90 disabled:cursor-wait disabled:opacity-60"
          >
            {busy ? "Starting…" : "Start session"}
          </button>
        </div>
      )}
    </section>
  );
}
