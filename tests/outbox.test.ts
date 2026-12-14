import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LiveSession, OutboxItem } from "@/lib/offline/db";

const outboxStore = new Map<string, OutboxItem>();
const liveStore = new Map<string, LiveSession>();
const mockSign = vi.hoisted(() => vi.fn(async () => "mock-signature"));
const mockGenerateCode = vi.hoisted(() => vi.fn());

vi.mock("@/lib/offline/db", () => ({
  getDb: async () => ({
    get: async (store: string, key: string) =>
      store === "live" ? liveStore.get(key) : outboxStore.get(key),
    put: async (store: string, value: OutboxItem | LiveSession) => {
      if (store === "live") {
        liveStore.set(value.id, value as LiveSession);
      } else {
        outboxStore.set(value.id, value as OutboxItem);
      }
    },
    getAllFromIndex: async (
      store: string,
      _index: string,
      userId: string,
    ) => {
      const source =
        store === "live"
          ? [...liveStore.values()]
          : [...outboxStore.values()];
      return source.filter((item) => item.userId === userId);
    },
    transaction: () => ({
      objectStore: (store: string) => ({
        put: async (value: OutboxItem) => {
          if (store === "outbox") outboxStore.set(value.id, value);
        },
        delete: async (key: string) => {
          if (store === "live") liveStore.delete(key);
        },
      }),
      done: Promise.resolve(),
    }),
  }),
}));

vi.mock("@/lib/crypto/deviceKey", () => ({
  sign: mockSign,
}));

vi.mock("@/lib/code", () => ({
  generateCode: mockGenerateCode,
}));

import {
  closeSession,
  countUnsent,
  enqueueSubmission,
  extendSession,
  finalizeExpiredSessions,
  findRecentSubmission,
  receiptCode,
  startSession,
} from "@/lib/offline/outbox";

describe("outbox", () => {
  beforeEach(() => {
    outboxStore.clear();
    liveStore.clear();
    vi.clearAllMocks();
    mockGenerateCode.mockReturnValue("654321");
    vi.stubGlobal("navigator", {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("formats receiptCode as first 4 uppercase chars", () => {
    expect(receiptCode("a1b2c3d4-0000")).toBe("A1B2");
  });

  it("rejects non-6-digit codes on enqueueSubmission", async () => {
    await expect(enqueueSubmission("user-1", "course-1", "12345")).rejects.toThrow(
      "bad_code",
    );
  });

  it("rounds GPS coordinates, signs canonicalSubmission, and queues locally", async () => {
    vi.stubGlobal("navigator", {
      geolocation: {
        getCurrentPosition: (ok: (pos: GeolocationPosition) => void) => {
          ok({
            coords: {
              latitude: 6.52441234,
              longitude: 3.37929876,
              accuracy: 12.6,
            },
          } as GeolocationPosition);
        },
      },
    });

    const { id } = await enqueueSubmission("user-1", "course-1", "482913");
    const saved = outboxStore.get(id);

    expect(saved?.kind).toBe("submission");
    expect(saved?.state).toBe("queued");
    expect(saved?.signature).toBe("mock-signature");
    if (saved?.kind === "submission") {
      expect(saved.payload.lat).toBe(6.524412);
      expect(saved.payload.lng).toBe(3.379299);
      expect(saved.payload.accuracyM).toBe(13);
    }
    expect(mockSign).toHaveBeenCalledWith(
      "user-1",
      expect.stringContaining("chalkin:submission:v1|"),
    );
  });

  it("falls back to coarse geolocation or null when high accuracy fails", async () => {
    let calls = 0;
    vi.stubGlobal("navigator", {
      geolocation: {
        getCurrentPosition: (
          ok: (pos: GeolocationPosition) => void,
          err: (error: GeolocationPositionError) => void,
          options?: PositionOptions,
        ) => {
          calls += 1;
          if (options?.enableHighAccuracy) {
            err({} as GeolocationPositionError);
          } else {
            ok({
              coords: { latitude: 6.5, longitude: 3.3, accuracy: 80.2 },
            } as GeolocationPosition);
          }
        },
      },
    });

    const first = await enqueueSubmission("user-1", "course-1", "111111");
    expect(calls).toBe(2);
    const saved = outboxStore.get(first.id);
    if (saved?.kind === "submission") {
      expect(saved.payload.accuracyM).toBe(80);
    }

    vi.stubGlobal("navigator", {});
    const second = await enqueueSubmission("user-1", "course-1", "222222");
    const noGps = outboxStore.get(second.id);
    if (noGps?.kind === "submission") {
      expect(noGps.payload.lat).toBeNull();
      expect(noGps.payload.lng).toBeNull();
      expect(noGps.payload.accuracyM).toBeNull();
    }
  });

  it("finds recent submissions only for matching user, course, and window", async () => {
    const now = Date.now();
    outboxStore.set("old", {
      id: "old",
      userId: "user-1",
      kind: "submission",
      signature: "s",
      state: "queued",
      attempts: 0,
      nextAttemptAt: 0,
      createdAt: now - 20 * 60_000,
      payload: {
        id: "old",
        courseId: "course-1",
        codeEntered: "111111",
        clientTs: new Date(now).toISOString(),
        lat: null,
        lng: null,
        accuracyM: null,
      },
    });
    outboxStore.set("recent", {
      id: "recent",
      userId: "user-1",
      kind: "submission",
      signature: "s",
      state: "queued",
      attempts: 0,
      nextAttemptAt: 0,
      createdAt: now - 60_000,
      payload: {
        id: "recent",
        courseId: "course-1",
        codeEntered: "222222",
        clientTs: new Date(now).toISOString(),
        lat: null,
        lng: null,
        accuracyM: null,
      },
    });

    expect((await findRecentSubmission("user-1", "course-1"))?.id).toBe(
      "recent",
    );
    expect(await findRecentSubmission("user-1", "course-2")).toBeUndefined();
  });

  it("starts, avoids recent codes, extends, and closes lecturer sessions", async () => {
    outboxStore.set("prev-sess", {
      id: "prev-sess",
      userId: "lec-1",
      kind: "session",
      signature: "s",
      state: "sent",
      attempts: 0,
      nextAttemptAt: 0,
      createdAt: Date.now() - 1000,
      payload: {
        id: "prev-sess",
        courseId: "course-1",
        code: "111111",
        openedAt: new Date().toISOString(),
        closedAt: new Date().toISOString(),
        lat: null,
        lng: null,
      },
    });

    mockGenerateCode
      .mockReturnValueOnce("111111")
      .mockReturnValueOnce("999999");

    const live = await startSession("lec-1", "course-1");
    expect(live.code).toBe("999999");
    expect(liveStore.has(live.id)).toBe(true);

    const beforeEnd = live.plannedEndAt;
    await extendSession("lec-1", live.id, 5);
    expect(liveStore.get(live.id)?.plannedEndAt).toBe(beforeEnd + 5 * 60_000);

    await closeSession("lec-1", live.id);
    expect(liveStore.has(live.id)).toBe(false);

    const queued = outboxStore.get(live.id);
    expect(queued?.kind).toBe("session");
    expect(queued?.state).toBe("queued");
    expect(mockSign).toHaveBeenCalledWith(
      "lec-1",
      expect.stringContaining("chalkin:session:v1|"),
    );
  });

  it("finalizes expired live sessions at plannedEndAt and counts unsent items", async () => {
    const expiredEnd = Date.now() - 60_000;
    liveStore.set("expired-1", {
      id: "expired-1",
      userId: "lec-1",
      courseId: "course-1",
      code: "123456",
      openedAt: new Date(expiredEnd - 300_000).toISOString(),
      plannedEndAt: expiredEnd,
      lat: null,
      lng: null,
    });
    liveStore.set("active-1", {
      id: "active-1",
      userId: "lec-1",
      courseId: "course-2",
      code: "654321",
      openedAt: new Date().toISOString(),
      plannedEndAt: Date.now() + 300_000,
      lat: null,
      lng: null,
    });

    await finalizeExpiredSessions("lec-1");

    expect(liveStore.has("expired-1")).toBe(false);
    expect(liveStore.has("active-1")).toBe(true);
    const finalized = outboxStore.get("expired-1");
    expect(finalized?.kind).toBe("session");
    if (finalized?.kind === "session") {
      expect(finalized.payload.closedAt).toBe(
        new Date(expiredEnd).toISOString(),
      );
    }

    expect(await countUnsent("lec-1")).toBe(1);
    if (finalized) {
      outboxStore.set(finalized.id, { ...finalized, state: "sent" });
    }
    expect(await countUnsent("lec-1")).toBe(0);
  });
});
