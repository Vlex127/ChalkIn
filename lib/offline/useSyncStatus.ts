"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { countUnsent } from "./outbox";
import { startSyncTriggers, subscribeToSync, trySync } from "./sync";

export type SyncStatus = {
  online: boolean;
  pending: number;
  ready: boolean;
  syncing: boolean;
  syncNow: () => Promise<void>;
};

/** Starts the sync loop for this user and reports the queue state. */
export function useSyncStatus(userId: string): SyncStatus {
  const router = useRouter();
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [ready, setReady] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const count = await countUnsent(userId);
      setPending(count);
    } catch {
      // IndexedDB can be unavailable in private modes; leave the count as is.
    } finally {
      setReady(true);
    }
  }, [userId]);

  useEffect(() => {
    setOnline(navigator.onLine);

    const stop = startSyncTriggers(userId);
    // When the server confirms new records, refresh server-rendered data
    // (attendance totals, session lists) so pages are not stale after sync.
    const unsubscribe = subscribeToSync((sent) => {
      void refresh();
      if (sent > 0) router.refresh();
    });
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);

    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    void refresh();

    return () => {
      stop();
      unsubscribe();
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, [userId, refresh, router]);

  const syncNow = useCallback(async () => {
    if (!navigator.onLine) return;
    setSyncing(true);
    try {
      await trySync(userId, { force: true });
      await refresh();
    } finally {
      setSyncing(false);
    }
  }, [userId, refresh]);

  return { online, pending, ready, syncing, syncNow };
}
