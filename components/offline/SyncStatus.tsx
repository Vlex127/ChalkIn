"use client";

import { useSyncStatus } from "@/lib/offline/useSyncStatus";
import { SyncPill } from "./SyncPill";

export function SyncStatus({ userId }: { userId: string }) {
  const status = useSyncStatus(userId);
  return <SyncPill {...status} />;
}
