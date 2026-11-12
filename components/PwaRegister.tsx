"use client";

import { useEffect, useState } from "react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type IosNavigator = Navigator & { standalone?: boolean };

const DISMISS_KEY = "chalkin-install-dismissed";

export function PwaRegister() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(
    null,
  );
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    const stored = window.localStorage.getItem(DISMISS_KEY) === "1";
    setDismissed(stored);

    if (
      process.env.NODE_ENV === "production" &&
      "serviceWorker" in navigator
    ) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const onBeforeInstall = (event: Event) => {
      if (window.localStorage.getItem(DISMISS_KEY) === "1") return;
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as IosNavigator).standalone === true;

    let timer: number | undefined;
    if (isIos && !isStandalone && !stored) {
      timer = window.setTimeout(() => setShowIosHint(true), 3000);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  const dismiss = () => {
    window.localStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
    setShowIosHint(false);
    setPromptEvent(null);
  };

  const install = async () => {
    if (!promptEvent) return;

    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;

    if (choice.outcome === "accepted") {
      setDismissed(true);
      setPromptEvent(null);
    }
  };

  if (dismissed) return null;
  if (!promptEvent && !showIosHint) return null;

  return (
    <aside
      aria-label="Install ChalkIn"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-2xl border border-ink/10 bg-white/95 p-4 shadow-soft backdrop-blur"
    >
      <div className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink text-lg font-semibold text-chalk"
        >
          C
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">Install ChalkIn</p>
          {promptEvent ? (
            <p className="mt-1 text-sm leading-6 text-ink/60">
              Add the app to your home screen so check-ins open fast, even
              offline.
            </p>
          ) : (
            <p className="mt-1 text-sm leading-6 text-ink/60">
              Tap Share, then Add to Home Screen. This keeps unsent check-ins
              safe.
            </p>
          )}
          <div className="mt-3 flex gap-2">
            {promptEvent ? (
              <button
                type="button"
                onClick={install}
                className="rounded-xl bg-ink px-3 py-1.5 text-sm font-semibold text-chalk hover:bg-ink/90"
              >
                Install
              </button>
            ) : null}
            <button
              type="button"
              onClick={dismiss}
              className="rounded-xl border border-ink/15 px-3 py-1.5 text-sm font-semibold text-ink/70 hover:border-ink/30 hover:text-ink"
            >
              Not now
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
