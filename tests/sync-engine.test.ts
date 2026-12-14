import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { OutboxItem } from "@/lib/offline/db";

const outboxStore = new Map<string, OutboxItem>();
const mockGetSession = vi.fn();
const mockRefreshRows = vi.fn();
const mockBgSyncRegister = vi.fn();

vi.mock("@/lib/offline/db", () => ({
  getDb: async () => ({
    get: async (_store: string, key: string) => outboxStore.get(key),
    put: async (_store: string, value: OutboxItem) => {
      outboxStore.set(value.id, value);
    },
    delete: async (_store: string, key: string) => {
      outboxStore.delete(key);
    },
    getAllFromIndex: async (
      _store: string,
      _index: string,
      userId: string,
    ) => [...outboxStore.values()].filter((item) => item.userId === userId),
  }),
}));

vi.mock("@/lib/supabase/client", () => ({
  getSupabaseClient: () => ({
    auth: { getSession: mockGetSession },
    from: () => ({
      select: () => ({
        in: mockRefreshRows,
      }),
    }),
  }),
}));

import { subscribeToSync, trySync } from "@/lib/offline/sync";

function makeItem(
  id: string,
  overrides: Partial<OutboxItem> = {},
): OutboxItem {
  return {
    id,
    userId: "user-1",
    createdAt: 1000,
    signature: "sig-1",
    state: "queued",
    attempts: 0,
    nextAttemptAt: 0,
    kind: "submission",
    payload: {
      id,
      courseId: "course-1",
      codeEntered: "123456",
      clientTs: "2026-12-01T09:00:00.000Z",
      lat: 6.5244,
      lng: 3.3792,
      accuracyM: 10,
    },
    ...overrides,
  } as OutboxItem;
}

describe("sync engine", () => {
  beforeEach(() => {
    outboxStore.clear();
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      data: { session: { access_token: "tok-1" } },
    });
    mockRefreshRows.mockResolvedValue({ data: [], error: null });
    mockBgSyncRegister.mockResolvedValue(undefined);

    vi.stubGlobal("navigator", {
      onLine: true,
      serviceWorker: {
        getRegistration: async () => ({
          sync: { register: mockBgSyncRegister },
        }),
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does nothing when offline or when there is no access token", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    outboxStore.set("sub-1", makeItem("sub-1"));

    vi.stubGlobal("navigator", { onLine: false });
    expect(await trySync("user-1")).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();

    vi.stubGlobal("navigator", { onLine: true });
    mockGetSession.mockResolvedValue({ data: { session: null } });
    expect(await trySync("user-1")).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("recovers stuck sending items and splits >20 items into ordered batches", async () => {
    for (let i = 0; i < 25; i += 1) {
      const id = `sub-${String(i).padStart(2, "0")}`;
      outboxStore.set(
        id,
        makeItem(id, {
          createdAt: 25 - i,
          state: i === 0 ? "sending" : "queued",
        }),
      );
    }

    const batchSizes: number[] = [];
    const firstIds: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        const parsed = JSON.parse(String(init?.body)) as {
          items: Array<{ payload: { id: string } }>;
        };
        batchSizes.push(parsed.items.length);
        firstIds.push(parsed.items[0].payload.id);
        return new Response(
          JSON.stringify({
            results: parsed.items.map((it) => ({
              id: it.payload.id,
              ok: true,
              status: "verified",
              reason: null,
            })),
          }),
          { status: 200 },
        );
      }),
    );

    const listener = vi.fn();
    const unsubscribe = subscribeToSync(listener);
    const sent = await trySync("user-1");
    unsubscribe();

    expect(sent).toBe(25);
    expect(batchSizes).toEqual([20, 5]);
    expect(firstIds[0]).toBe("sub-24");
    expect(listener).toHaveBeenCalledWith(25);
    expect(outboxStore.get("sub-00")?.state).toBe("sent");
    expect(outboxStore.get("sub-00")?.serverStatus).toBe("verified");
  });

  it("retries server_error with backoff and registers background sync", async () => {
    outboxStore.set("sub-1", makeItem("sub-1"));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            results: [{ id: "sub-1", ok: false, error: "server_error" }],
          }),
          { status: 200 },
        ),
      ),
    );

    const before = Date.now();
    const sent = await trySync("user-1");
    expect(sent).toBe(0);

    const item = outboxStore.get("sub-1");
    expect(item?.state).toBe("queued");
    expect(item?.attempts).toBe(1);
    expect(item?.lastError).toBe("server_error");
    expect(item?.nextAttemptAt).toBeGreaterThanOrEqual(before + 29_000);
    expect(mockBgSyncRegister).toHaveBeenCalledWith("chalkin-sync");
  });

  it("marks permanent errors as rejected without retrying", async () => {
    outboxStore.set("sub-1", makeItem("sub-1"));
    outboxStore.set("sub-2", makeItem("sub-2"));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            results: [
              { id: "sub-1", ok: false, error: "bad_signature" },
              { id: "sub-2", ok: false, error: "no_active_device" },
            ],
          }),
          { status: 200 },
        ),
      ),
    );

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const sent = await trySync("user-1");
    warn.mockRestore();

    expect(sent).toBe(0);
    expect(outboxStore.get("sub-1")?.state).toBe("sent");
    expect(outboxStore.get("sub-1")?.serverStatus).toBe("rejected");
    expect(outboxStore.get("sub-1")?.serverReason).toContain("phone key");
    expect(outboxStore.get("sub-2")?.serverReason).toContain("registered phone");
  });

  it("honors Retry-After on 429 and stops remaining batches", async () => {
    for (let i = 0; i < 22; i += 1) {
      const id = `sub-${i}`;
      outboxStore.set(id, makeItem(id, { createdAt: i }));
    }

    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ error: "rate_limited" }), {
          status: 429,
          headers: { "retry-after": "45" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const before = Date.now();
    await trySync("user-1");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const first = outboxStore.get("sub-0");
    expect(first?.state).toBe("queued");
    expect(first?.lastError).toBe("http_429");
    expect(first?.nextAttemptAt).toBeGreaterThanOrEqual(before + 44_000);
    expect(outboxStore.get("sub-21")?.state).toBe("queued");
  });

  it("records auth on 401 and network on fetch rejection", async () => {
    outboxStore.set("sub-1", makeItem("sub-1"));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("nope", { status: 401 })),
    );
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await trySync("user-1");
    warn.mockRestore();
    expect(outboxStore.get("sub-1")?.lastError).toBe("auth");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    await trySync("user-1", { force: true });
    expect(outboxStore.get("sub-1")?.lastError).toBe("network");
  });

  it("skips items with future nextAttemptAt unless force is true", async () => {
    outboxStore.set(
      "sub-future",
      makeItem("sub-future", { nextAttemptAt: Date.now() + 120_000 }),
    );
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          results: [{ id: "sub-future", ok: true, status: "pending" }],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    expect(await trySync("user-1")).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();

    expect(await trySync("user-1", { force: true })).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refreshes pending and flagged statuses from Supabase", async () => {
    outboxStore.set(
      "sub-pending",
      makeItem("sub-pending", {
        state: "sent",
        serverStatus: "pending",
      }),
    );
    mockRefreshRows.mockResolvedValue({
      data: [
        {
          id: "sub-pending",
          status: "flagged",
          flag_reason: "Location about 400 m from class",
        },
      ],
      error: null,
    });
    vi.stubGlobal("fetch", vi.fn());

    await trySync("user-1");

    const updated = outboxStore.get("sub-pending");
    expect(updated?.serverStatus).toBe("flagged");
    expect(updated?.serverReason).toBe("Location about 400 m from class");
  });
});
