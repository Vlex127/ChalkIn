import { getSupabaseClient } from '../supabase/client';
import { getDb, type OutboxItem, type ServerStatus } from './db';

const BATCH = 20;

// 30s, 2m, 8m, then every 10m. Gentle on weak 2G and small data bundles.
const backoffMs = (attempts: number) =>
  Math.min(30_000 * 4 ** Math.max(0, attempts - 1), 600_000);

type Result = {
  id: string;
  ok: boolean;
  status?: ServerStatus;
  reason?: string | null;
  error?: string;
};

const ERROR_TEXT: Record<string, string> = {
  bad_signature: 'This phone key was not accepted. Request a new phone registration.',
  no_active_device: 'No registered phone for this account. Register this phone first.',
  wrong_role: 'This account cannot upload this kind of record.',
  not_allowed: 'You are not allowed to upload this.',
  bad_payload: 'The record was invalid.',
};

// ---- tiny subscription so the UI can re-render sync badges ----------------
// The listener receives how many outbox items the server confirmed, so pages
// can refresh server-rendered data only when something actually changed.
const listeners = new Set<(sent: number) => void>();
export const subscribeToSync = (cb: (sent: number) => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};
const notify = (sent: number) => listeners.forEach((f) => f(sent));

let running = false;

/** Ask the browser to wake us for a background sync when connectivity returns. */
export async function requestBackgroundSync(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const sync = (reg as ServiceWorkerRegistration & {
      sync?: { register(tag: string): Promise<void> };
    })?.sync;
    await sync?.register("chalkin-sync");
  } catch {
    // Unsupported (iOS Safari) or denied — the interval/online triggers cover it.
  }
}

async function retryLater(
  items: OutboxItem[],
  why: string,
  delayMs?: number,
) {
  const db = await getDb();
  for (const it of items) {
    const attempts = it.attempts + 1;
    await db.put('outbox', {
      ...it,
      state: 'queued',
      attempts,
      lastError: why,
      nextAttemptAt:
        Date.now() + (delayMs ?? backoffMs(attempts)),
    });
  }
}

async function applyResults(
  batch: OutboxItem[],
  results: Result[],
): Promise<number> {
  const db = await getDb();
  const byId = new Map(results.map((r) => [r.id, r]));
  const retry: OutboxItem[] = [];
  let sent = 0;

  for (const it of batch) {
    const r = byId.get(it.id);
    if (!r || r.error === 'server_error') {
      retry.push(it);
    } else if (r.ok) {
      sent += 1;
      await db.put('outbox', {
        ...it,
        state: 'sent',
        lastError: undefined,
        serverStatus: r.status ?? 'pending',
        serverReason: r.reason ?? null,
      });
    } else {
      // Permanent failure: do not retry, show the reason to the user.
      console.warn('[chalkin] sync rejected', {
        id: it.id,
        kind: it.kind,
        error: r.error ?? 'unknown',
      });
      await db.put('outbox', {
        ...it,
        state: 'sent',
        serverStatus: 'rejected',
        serverReason: ERROR_TEXT[r.error ?? ''] ?? 'Rejected by server.',
      });
    }
  }
  if (retry.length) await retryLater(retry, 'server_error');
  return sent;
}

/** Pull the latest verdict for submissions that were still pending or flagged. */
async function refreshStatuses(userId: string) {
  const db = await getDb();
  const supabase = getSupabaseClient();
  const open = (await db.getAllFromIndex('outbox', 'by-user', userId)).filter(
    (i) =>
      i.kind === 'submission' &&
      i.state === 'sent' &&
      (i.serverStatus === 'pending' || i.serverStatus === 'flagged'),
  );
  if (!open.length) return;

  // Students can read their own submissions through RLS.
  const { data, error } = await supabase
    .from('submissions')
    .select('id,status,flag_reason')
    .in('id', open.slice(0, 100).map((i) => i.id));
  if (error || !data) return;

  for (const row of data) {
    const cur = open.find((i) => i.id === row.id);
    if (cur) {
      await db.put('outbox', {
        ...cur,
        serverStatus: row.status as ServerStatus,
        serverReason: row.flag_reason,
      });
    }
  }
}

/**
 * Safe to call any time, any number of times. Does nothing if offline, already
 * running, or not logged in (the queue is left untouched in that case).
 */
export async function trySync(
  userId: string,
  options: { force?: boolean } = {},
): Promise<number> {
  if (running) return 0;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 0;
  running = true;
  let sent = 0;

  try {
    const db = await getDb();
    const supabase = getSupabaseClient();

    // Anything stuck in 'sending' (tab closed mid-request) goes back in the queue.
    for (const it of await db.getAllFromIndex('outbox', 'by-user', userId)) {
      if (it.state === 'sending') await db.put('outbox', { ...it, state: 'queued' });
    }

    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return 0;

    const now = Date.now();
    const due = (await db.getAllFromIndex('outbox', 'by-user', userId))
      .filter(
        (i) =>
          i.state === 'queued' && (options.force === true || i.nextAttemptAt <= now),
      )
      .sort((a, b) => a.createdAt - b.createdAt);

    for (let i = 0; i < due.length; i += BATCH) {
      const batch = due.slice(i, i + BATCH);
      for (const it of batch) await db.put('outbox', { ...it, state: 'sending' });

      let res: Response;
      try {
        res = await fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            items: batch.map((it) => ({
              kind: it.kind,
              payload: it.payload,
              signature: it.signature,
            })),
          }),
        });
      } catch {
        await retryLater(batch, 'network');
        break; // connection is bad, stop and back off
      }

      if (!res.ok) {
        if (res.status === 401) {
          console.warn('[chalkin] sync auth expired');
        }
        // Honor Retry-After on 429 so we don't hammer the rate limiter.
        const retryAfter = Number(res.headers.get('retry-after'));
        const delay =
          res.status === 429 && Number.isFinite(retryAfter) && retryAfter > 0
            ? retryAfter * 1000
            : undefined;
        await retryLater(
          batch,
          res.status === 401 ? 'auth' : `http_${res.status}`,
          delay,
        );
        break;
      }

      const body = (await res.json()) as { results: Result[] };
      sent += await applyResults(batch, body.results);
    }

    await refreshStatuses(userId);

    // Anything still queued (backoff, offline mid-batch) should wake us via
    // Background Sync when the browser thinks connectivity is back.
    const remaining = await db.getAllFromIndex('outbox', 'by-user', userId);
    if (remaining.some((i) => i.state === 'queued')) {
      await requestBackgroundSync();
    }
    return sent;
  } finally {
    running = false;
    notify(sent);
  }
}

/**
 * Wire this up once after login. Sync fires on: app open, coming back to the
 * foreground, the browser going online, and every 60s while visible.
 * (iPhone has no background sync, so app-open is the main trigger there.)
 */
export function startSyncTriggers(userId: string): () => void {
  const run = () => void trySync(userId);
  const onVisible = () => {
    if (document.visibilityState === 'visible') run();
  };
  // Background Sync (Android/Chrome): the service worker posts this when the
  // OS delivers a 'chalkin-sync' event, even if the page was suspended.
  const onSwMessage = (event: MessageEvent) => {
    if ((event.data as { type?: string } | null)?.type === 'chalkin:sync') run();
  };

  window.addEventListener('online', run);
  document.addEventListener('visibilitychange', onVisible);
  navigator.serviceWorker?.addEventListener('message', onSwMessage);
  const timer = window.setInterval(onVisible, 60_000);
  run();

  return () => {
    window.removeEventListener('online', run);
    document.removeEventListener('visibilitychange', onVisible);
    navigator.serviceWorker?.removeEventListener('message', onSwMessage);
    window.clearInterval(timer);
  };
}
