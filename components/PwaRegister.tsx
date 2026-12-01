"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type IosNavigator = Navigator & { standalone?: boolean };

const DISMISS_KEY = "chalkin-install-dismissed";
const APP_ROUTE = /^\/(dashboard|home|courses|pending|bind|mark|admin)(?:\/|$)/;

export function PwaRegister() {
  const pathname = usePathname();
  const isAppRoute = APP_ROUTE.test(pathname);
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

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  useEffect(() => {
    setShowIosHint(false);
    if (!isAppRoute || dismissed) return;

    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as IosNavigator).standalone === true;

    if (!isIos || isStandalone) return;

    const timer = window.setTimeout(() => setShowIosHint(true), 8000);
    return () => window.clearTimeout(timer);
  }, [dismissed, isAppRoute]);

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

  if (dismissed || !isAppRoute) return null;
  if (!promptEvent && !showIosHint) return null;

  return (
    <aside
      role="dialog"
      aria-modal="false"
      aria-labelledby="install-title"
      className="fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md rounded-xl border border-ink/20 bg-paper p-4 shadow-soft"
    >
      <div className="flex items-start gap-3">
        <div
          aria-hidden="true"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-coral text-lg font-black text-ink"
        >
          C
        </div>
        <div className="min-w-0 flex-1">
          <p id="install-title" className="font-semibold text-ink">
            Install ChalkIn
          </p>
          {promptEvent ? (
            <p className="mt-1 text-sm leading-6 text-ink/70">
              Add the app to your home screen so check-ins open fast, even
              offline.
            </p>
          ) : (
            <p className="mt-1 text-sm leading-6 text-ink/70">
              Tap Share, then Add to Home Screen for quicker access to the
              offline shell.
            </p>
          )}
          <div className="mt-3 flex gap-2">
            {promptEvent ? (
              <button
                type="button"
                onClick={install}
                className="min-h-11 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-chalk transition-colors hover:bg-ink/90"
              >
                Install
              </button>
            ) : null}
            <button
              type="button"
              onClick={dismiss}
              className="min-h-11 rounded-lg border border-ink/40 px-4 py-2 text-sm font-semibold text-ink/75 transition-colors hover:border-ink/60 hover:text-ink"
            >
              Not now
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
