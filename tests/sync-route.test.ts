import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  canonicalSession,
  canonicalSubmission,
  type SessionPayload,
  type SubmissionPayload,
} from "@/lib/crypto/canonical";

const mockCreateAdmin = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: mockCreateAdmin,
}));

import { POST } from "@/app/api/sync/route";

type RpcCall = {
  fn: string;
  args: Record<string, unknown>;
};

type FakeAdminOptions = {
  userId?: string | null;
  quotaAllowed?: boolean;
  quotaError?: boolean;
  profile?: { role: string; approved: boolean } | null;
  device?: { id: string; public_key: JsonWebKey } | null;
  ingestSubmissionsData?: Array<{
    sub_id: string;
    sub_status: string;
    sub_reason: string | null;
  }>;
  ingestSubmissionsError?: boolean;
  ingestSessionsError?: boolean;
};

async function generateTestKeyPair() {
  const pair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return { privateKey: pair.privateKey, publicJwk };
}

async function signMessage(privateKey: CryptoKey, message: string) {
  const sig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    privateKey,
    new TextEncoder().encode(message),
  );
  return Buffer.from(sig).toString("base64");
}

function makeFakeAdmin(opts: FakeAdminOptions = {}) {
  const rpcCalls: RpcCall[] = [];
  const userId = opts.userId === undefined ? "user-1" : opts.userId;

  const client = {
    auth: {
      getUser: vi.fn(async () =>
        userId
          ? { data: { user: { id: userId } }, error: null }
          : { data: { user: null }, error: { message: "invalid" } },
      ),
    },
    rpc: vi.fn(async (fn: string, args: Record<string, unknown>) => {
      rpcCalls.push({ fn, args });
      if (fn === "consume_sync_quota") {
        if (opts.quotaError) return { data: null, error: { message: "db_down" } };
        return { data: opts.quotaAllowed ?? true, error: null };
      }
      if (fn === "ingest_submissions") {
        if (opts.ingestSubmissionsError) {
          return { data: null, error: { message: "rpc_failed" } };
        }
        return { data: opts.ingestSubmissionsData ?? [], error: null };
      }
      if (fn === "ingest_sessions") {
        if (opts.ingestSessionsError) {
          return { data: null, error: { message: "rpc_failed" } };
        }
        return { data: null, error: null };
      }
      return { data: null, error: null };
    }),
    from: vi.fn((table: string) => ({
      select: () => ({
        eq: () => {
          if (table === "profiles") {
            return {
              maybeSingle: async () => ({
                data: opts.profile === undefined ? null : opts.profile,
                error: null,
              }),
            };
          }
          if (table === "devices") {
            return {
              is: () => ({
                maybeSingle: async () => ({
                  data: opts.device === undefined ? null : opts.device,
                  error: null,
                }),
              }),
            };
          }
          return { maybeSingle: async () => ({ data: null, error: null }) };
        },
      }),
    })),
  };

  return { client, rpcCalls };
}

function makeRequest(body: unknown, token: string | null = "valid-token") {
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (token !== null) {
    headers.authorization = `Bearer ${token}`;
  }
  return new Request("http://localhost/api/sync", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const sampleSubmission: SubmissionPayload = {
  id: "11111111-1111-4111-8111-111111111111",
  courseId: "22222222-2222-4222-8222-222222222222",
  codeEntered: "482913",
  clientTs: "2026-12-01T09:30:00.000Z",
  lat: 6.5244,
  lng: 3.3792,
  accuracyM: 12,
};

const sampleSession: SessionPayload = {
  id: "33333333-3333-4333-8333-333333333333",
  courseId: "22222222-2222-4222-8222-222222222222",
  code: "482913",
  openedAt: "2026-12-01T09:00:00.000Z",
  closedAt: "2026-12-01T09:05:00.000Z",
  lat: 6.5244,
  lng: 3.3792,
};

describe("POST /api/sync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects missing or non-Bearer authorization", async () => {
    const res1 = await POST(makeRequest({ items: [] }, null));
    expect(res1.status).toBe(401);
    expect(await res1.json()).toEqual({ error: "unauthorized" });

    const req2 = new Request("http://localhost/api/sync", {
      method: "POST",
      headers: { authorization: "Basic abc" },
      body: JSON.stringify({ items: [1] }),
    });
    const res2 = await POST(req2);
    expect(res2.status).toBe(401);
  });

  it("rejects invalid JSON, empty items, and >50 items", async () => {
    const badJson = await POST(makeRequest("{not-json"));
    expect(badJson.status).toBe(400);
    expect(await badJson.json()).toEqual({ error: "bad_payload" });

    const empty = await POST(makeRequest({ items: [] }));
    expect(empty.status).toBe(400);

    const tooMany = await POST(
      makeRequest({ items: Array.from({ length: 51 }, () => ({})) }),
    );
    expect(tooMany.status).toBe(400);
  });

  it("returns 500 when Supabase admin client is misconfigured", async () => {
    mockCreateAdmin.mockImplementation(() => {
      throw new Error("missing_supabase_env");
    });

    const res = await POST(makeRequest({ items: [{}] }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "server_misconfigured" });
  });

  it("returns 401 when auth.getUser rejects the token", async () => {
    const { client } = makeFakeAdmin({ userId: null });
    mockCreateAdmin.mockReturnValue(client);

    const res = await POST(makeRequest({ items: [{}] }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
  });

  it("returns 429 with retry-after when rate limited", async () => {
    const { client } = makeFakeAdmin({ quotaAllowed: false });
    mockCreateAdmin.mockReturnValue(client);

    const res = await POST(makeRequest({ items: [{}] }));
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("60");
    expect(await res.json()).toEqual({ error: "rate_limited" });
  });

  it("returns 403 when user has no profile", async () => {
    const { client } = makeFakeAdmin({ profile: null });
    mockCreateAdmin.mockReturnValue(client);

    const res = await POST(makeRequest({ items: [{}] }));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: "not_allowed" });
  });

  it("rejects items when no active device is bound", async () => {
    const { privateKey } = await generateTestKeyPair();
    const { client } = makeFakeAdmin({
      profile: { role: "student", approved: true },
      device: null,
    });
    mockCreateAdmin.mockReturnValue(client);

    const sig = await signMessage(
      privateKey,
      canonicalSubmission(sampleSubmission),
    );
    const res = await POST(
      makeRequest({
        items: [
          { kind: "submission", payload: sampleSubmission, signature: sig },
        ],
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      results: [
        { id: sampleSubmission.id, ok: false, error: "no_active_device" },
      ],
    });
  });

  it("returns per-item errors for bad_payload, wrong_role, not_allowed, and bad_signature", async () => {
    const studentKey = await generateTestKeyPair();
    const otherKey = await generateTestKeyPair();

    // Case 1: student sending malformed item, a session (wrong_role), and a tampered signature
    const studentAdmin = makeFakeAdmin({
      profile: { role: "student", approved: true },
      device: { id: "dev-1", public_key: studentKey.publicJwk },
    });
    mockCreateAdmin.mockReturnValue(studentAdmin.client);

    const badSig = await signMessage(
      otherKey.privateKey,
      canonicalSubmission(sampleSubmission),
    );
    const sessSig = await signMessage(
      studentKey.privateKey,
      canonicalSession(sampleSession),
    );

    const resStudent = await POST(
      makeRequest({
        items: [
          { kind: "unknown", payload: { id: "bad-1" } },
          { kind: "session", payload: sampleSession, signature: sessSig },
          {
            kind: "submission",
            payload: sampleSubmission,
            signature: badSig,
          },
        ],
      }),
    );
    expect(resStudent.status).toBe(200);
    expect(await resStudent.json()).toEqual({
      results: [
        { id: "bad-1", ok: false, error: "bad_payload" },
        { id: sampleSession.id, ok: false, error: "wrong_role" },
        { id: sampleSubmission.id, ok: false, error: "bad_signature" },
      ],
    });

    // Case 2: unapproved lecturer sending a validly signed session -> not_allowed
    const lecKey = await generateTestKeyPair();
    const lecAdmin = makeFakeAdmin({
      profile: { role: "lecturer", approved: false },
      device: { id: "dev-lec", public_key: lecKey.publicJwk },
    });
    mockCreateAdmin.mockReturnValue(lecAdmin.client);

    const lecSig = await signMessage(
      lecKey.privateKey,
      canonicalSession(sampleSession),
    );
    const resUnapproved = await POST(
      makeRequest({
        items: [
          { kind: "session", payload: sampleSession, signature: lecSig },
        ],
      }),
    );
    expect(resUnapproved.status).toBe(200);
    expect(await resUnapproved.json()).toEqual({
      results: [{ id: sampleSession.id, ok: false, error: "not_allowed" }],
    });
  });

  it("verifies and ingests valid student submissions using JWT user and device id", async () => {
    const key = await generateTestKeyPair();
    const { client, rpcCalls } = makeFakeAdmin({
      userId: "student-uuid",
      profile: { role: "student", approved: true },
      device: { id: "device-uuid", public_key: key.publicJwk },
      ingestSubmissionsData: [
        {
          sub_id: sampleSubmission.id,
          sub_status: "verified",
          sub_reason: null,
        },
      ],
    });
    mockCreateAdmin.mockReturnValue(client);

    const sig = await signMessage(
      key.privateKey,
      canonicalSubmission(sampleSubmission),
    );
    const res = await POST(
      makeRequest({
        items: [
          { kind: "submission", payload: sampleSubmission, signature: sig },
        ],
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      results: [
        {
          id: sampleSubmission.id,
          ok: true,
          status: "verified",
          reason: null,
        },
      ],
    });

    const ingestCall = rpcCalls.find((c) => c.fn === "ingest_submissions");
    expect(ingestCall?.args).toEqual({
      p_user: "student-uuid",
      p_device: "device-uuid",
      p_items: [sampleSubmission],
    });
  });

  it("verifies and ingests valid approved lecturer sessions", async () => {
    const key = await generateTestKeyPair();
    const { client, rpcCalls } = makeFakeAdmin({
      userId: "lecturer-uuid",
      profile: { role: "lecturer", approved: true },
      device: { id: "dev-lec", public_key: key.publicJwk },
    });
    mockCreateAdmin.mockReturnValue(client);

    const sig = await signMessage(
      key.privateKey,
      canonicalSession(sampleSession),
    );
    const res = await POST(
      makeRequest({
        items: [{ kind: "session", payload: sampleSession, signature: sig }],
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      results: [{ id: sampleSession.id, ok: true }],
    });

    const ingestCall = rpcCalls.find((c) => c.fn === "ingest_sessions");
    expect(ingestCall?.args).toEqual({
      p_user: "lecturer-uuid",
      p_device: "dev-lec",
      p_items: [sampleSession],
    });
  });

  it("maps ingest_submissions and ingest_sessions RPC errors to server_error", async () => {
    const key = await generateTestKeyPair();
    const subAdmin = makeFakeAdmin({
      profile: { role: "student", approved: true },
      device: { id: "dev-1", public_key: key.publicJwk },
      ingestSubmissionsError: true,
    });
    mockCreateAdmin.mockReturnValue(subAdmin.client);

    const subSig = await signMessage(
      key.privateKey,
      canonicalSubmission(sampleSubmission),
    );
    const res1 = await POST(
      makeRequest({
        items: [
          { kind: "submission", payload: sampleSubmission, signature: subSig },
        ],
      }),
    );
    expect(await res1.json()).toEqual({
      results: [{ id: sampleSubmission.id, ok: false, error: "server_error" }],
    });

    const sessAdmin = makeFakeAdmin({
      profile: { role: "lecturer", approved: true },
      device: { id: "dev-2", public_key: key.publicJwk },
      ingestSessionsError: true,
    });
    mockCreateAdmin.mockReturnValue(sessAdmin.client);

    const sessSig = await signMessage(
      key.privateKey,
      canonicalSession(sampleSession),
    );
    const res2 = await POST(
      makeRequest({
        items: [{ kind: "session", payload: sampleSession, signature: sessSig }],
      }),
    );
    expect(await res2.json()).toEqual({
      results: [{ id: sampleSession.id, ok: false, error: "server_error" }],
    });
  });
});
