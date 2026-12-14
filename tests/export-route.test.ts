import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateServerClient = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: mockCreateServerClient,
}));

import { GET } from "@/app/api/export/attendance/route";

type FakeExportOptions = {
  userId?: string | null;
  profile?: { role: string; approved: boolean } | null;
  adminCourses?: Array<Record<string, unknown>>;
  teachesCourse?: boolean;
  course?: { code: string; title: string | null; semester: string } | null;
  summaryRows?: Array<{
    matric_no: string;
    full_name: string | null;
    total_sessions: number;
    attended: number;
  }>;
};

function makeFakeSupabase(opts: FakeExportOptions = {}) {
  const userId = opts.userId === undefined ? "user-1" : opts.userId;

  return {
    auth: {
      getUser: vi.fn(async () => ({
        data: { user: userId ? { id: userId } : null },
      })),
    },
    rpc: vi.fn(async (fn: string) => {
      if (fn === "admin_course_attendance") {
        return { data: opts.adminCourses ?? [], error: null };
      }
      return { data: null, error: null };
    }),
    from: vi.fn((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: opts.profile === undefined ? null : opts.profile,
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "course_lecturers") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: opts.teachesCourse ? { course_id: "c1" } : null,
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      if (table === "courses") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: opts.course === undefined ? null : opts.course,
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "attendance_summary") {
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({
                data: opts.summaryRows ?? [],
                error: null,
              }),
            }),
          }),
        };
      }
      return {};
    }),
  };
}

describe("GET /api/export/attendance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 503 when Supabase is not configured and 401 when unauthenticated", async () => {
    mockCreateServerClient.mockRejectedValueOnce(new Error("missing_env"));
    const res503 = await GET(new Request("http://localhost/api/export/attendance"));
    expect(res503.status).toBe(503);

    mockCreateServerClient.mockResolvedValue(
      makeFakeSupabase({ userId: null }),
    );
    const res401 = await GET(new Request("http://localhost/api/export/attendance"));
    expect(res401.status).toBe(401);
  });

  it("enforces admin-only for department CSV and quotes CSV cells safely", async () => {
    mockCreateServerClient.mockResolvedValueOnce(
      makeFakeSupabase({ profile: { role: "lecturer", approved: true } }),
    );
    const forbidden = await GET(
      new Request("http://localhost/api/export/attendance"),
    );
    expect(forbidden.status).toBe(403);

    mockCreateServerClient.mockResolvedValueOnce(
      makeFakeSupabase({
        profile: { role: "admin", approved: true },
        adminCourses: [
          {
            course_code: "CSC 301",
            course_title: 'Algorithms, "Part 1"',
            semester: "2026/2027-1",
            lecturers: "Dr. Ada, Dr. Grace",
            total_sessions: 4,
            roster_count: 50,
            verified_count: 180,
            flagged_count: 2,
            pending_count: 1,
            rejected_count: 0,
          },
        ],
      }),
    );

    const res = await GET(
      new Request("http://localhost/api/export/attendance"),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("content-disposition")).toContain(
      "chalkin-department-attendance.csv",
    );

    const text = await res.text();
    expect(text).toContain('"Algorithms, ""Part 1"""');
    expect(text).toContain('"Dr. Ada, Dr. Grace"');
  });

  it("validates course UUID, authorization, missing course, and exports course CSV", async () => {
    mockCreateServerClient.mockResolvedValue(
      makeFakeSupabase({ profile: { role: "lecturer", approved: true } }),
    );
    const badId = await GET(
      new Request("http://localhost/api/export/attendance?course=not-a-uuid"),
    );
    expect(badId.status).toBe(400);

    const courseId = "11111111-1111-4111-8111-111111111111";
    mockCreateServerClient.mockResolvedValueOnce(
      makeFakeSupabase({
        profile: { role: "lecturer", approved: true },
        teachesCourse: false,
      }),
    );
    const forbidden = await GET(
      new Request(`http://localhost/api/export/attendance?course=${courseId}`),
    );
    expect(forbidden.status).toBe(403);

    mockCreateServerClient.mockResolvedValueOnce(
      makeFakeSupabase({
        profile: { role: "lecturer", approved: true },
        teachesCourse: true,
        course: null,
      }),
    );
    const missing = await GET(
      new Request(`http://localhost/api/export/attendance?course=${courseId}`),
    );
    expect(missing.status).toBe(404);

    mockCreateServerClient.mockResolvedValueOnce(
      makeFakeSupabase({
        profile: { role: "lecturer", approved: true },
        teachesCourse: true,
        course: {
          code: "CSC 301",
          title: "Data Structures",
          semester: "2026/2027-1",
        },
        summaryRows: [
          {
            matric_no: "A123",
            full_name: "Ada Lovelace",
            total_sessions: 4,
            attended: 3,
          },
          {
            matric_no: "B456",
            full_name: "Grace Hopper",
            total_sessions: 0,
            attended: 0,
          },
        ],
      }),
    );

    const ok = await GET(
      new Request(`http://localhost/api/export/attendance?course=${courseId}`),
    );
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-disposition")).toContain(
      "chalkin-csc-301-attendance.csv",
    );

    const csvText = await ok.text();
    expect(csvText).toContain("CSC 301,Data Structures,2026/2027-1,A123,Ada Lovelace,4,3,75");
    expect(csvText).toContain("CSC 301,Data Structures,2026/2027-1,B456,Grace Hopper,0,0,");
  });
});
