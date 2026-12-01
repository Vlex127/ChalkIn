"use client";

import { useEffect, useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { getDb, type ServerStatus } from "@/lib/offline/db";
import { subscribeToSync } from "@/lib/offline/sync";

export type CheckInStatus = ServerStatus | "queued";

export type RecentCheckIn = {
  id: string;
  courseId: string;
  code: string;
  at: Date;
  status: CheckInStatus;
  reason: string | null;
};

async function fromServer(userId: string): Promise<RecentCheckIn[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from("submissions")
    .select(
      "id, course_id, code_entered, client_ts, received_at, status, flag_reason",
    )
    .eq("student_id", userId)
    .order("received_at", { ascending: false })
    .limit(10);
  if (error) throw error;

  return (data ?? []).map(
    (row): RecentCheckIn => ({
      id: row.id,
      courseId: row.course_id,
      code: row.code_entered,
      at: new Date(row.client_ts),
      status: row.status as ServerStatus,
      reason: row.flag_reason ?? null,
    }),
  );
}

async function fromOutbox(userId: string): Promise<RecentCheckIn[]> {
  const db = await getDb();
  const rows = await db.getAllFromIndex("outbox", "by-user", userId);
  return rows
    .filter((item) => item.kind === "submission")
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 10)
    .map((item): RecentCheckIn => {
      if (item.kind !== "submission") throw new Error("unreachable");
      return {
        id: item.id,
        courseId: item.payload.courseId,
        code: item.payload.codeEntered,
        at: new Date(item.createdAt),
        status:
          item.state === "sent" ? item.serverStatus ?? "pending" : "queued",
        reason: item.serverReason ?? null,
      };
    });
}

export function useRecentCheckIns(userId: string): RecentCheckIn[] {
  const [checkIns, setCheckIns] = useState<RecentCheckIn[]>([]);

  useEffect(() => {
    let active = true;

    const load = async () => {
      let rows: RecentCheckIn[];
      try {
        rows = await fromServer(userId);
      } catch {
        try {
          rows = await fromOutbox(userId);
        } catch {
          return;
        }
      }
      if (active) setCheckIns(rows);
    };

    const unsubscribe = subscribeToSync(() => void load());
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    void load();

    return () => {
      active = false;
      unsubscribe();
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [userId]);

  return checkIns;
}
