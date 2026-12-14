import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateServerClient = vi.hoisted(() => vi.fn());
const mockRevalidatePath = vi.hoisted(() => vi.fn());
const mockRedirect = vi.hoisted(() =>
  vi.fn((url: string): never => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
);

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: mockCreateServerClient,
}));

vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));

import {
  approveStudentDeviceRebind,
  createCourse,
  importRoster,
  reviewFlaggedSubmission,
} from "@/lib/courses/actions";
import { approveDeviceRebind, setLecturerApproval } from "@/lib/admin/actions";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";
const VALID_UUID_2 = "22222222-2222-4222-8222-222222222222";

type FakeSupabaseOptions = {
  userId?: string | null;
  profile?: { role: string; approved: boolean } | null;
  rpcResults?: Record<string, { data: unknown; error: { code?: string; message: string } | null }>;
};

function makeFakeSupabase(opts: FakeSupabaseOptions = {}) {
  const userId = opts.userId === undefined ? "user-1" : opts.userId;
  const rpcCalls: Array<{ fn: string; args: Record<string, unknown> }> = [];

  const client = {
    auth: {
      getUser: vi.fn(async () => ({
        data: { user: userId ? { id: userId } : null },
      })),
    },
    from: vi.fn(() => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: opts.profile === undefined ? null : opts.profile,
            error: null,
          }),
        }),
      }),
    })),
    rpc: vi.fn(async (fn: string, args: Record<string, unknown>) => {
      rpcCalls.push({ fn, args });
      return opts.rpcResults?.[fn] ?? { data: null, error: null };
    }),
  };

  return { client, rpcCalls };
}

function formWith(entries: Record<string, string | File>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) {
    fd.set(k, v);
  }
  return fd;
}

describe("course and admin server actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createCourse", () => {
    it("validates fields and maps not_approved RPC error", async () => {
      const invalid = await createCourse(
        { error: null },
        formWith({ code: "A", title: "Intro", semester: "2026" }),
      );
      expect(invalid.error).toBe("Enter the course code.");

      const { client } = makeFakeSupabase({
        rpcResults: {
          create_course: { data: null, error: { message: "not_approved" } },
        },
      });
      mockCreateServerClient.mockResolvedValue(client);

      const unapproved = await createCourse(
        { error: null },
        formWith({ code: "CSC 301", title: "Algorithms", semester: "2026/2027-1" }),
      );
      expect(unapproved.error).toContain("waiting for approval");
    });

    it("creates course, revalidates /courses, and redirects", async () => {
      const { client, rpcCalls } = makeFakeSupabase({
        rpcResults: {
          create_course: { data: VALID_UUID, error: null },
        },
      });
      mockCreateServerClient.mockResolvedValue(client);

      await expect(
        createCourse(
          { error: null },
          formWith({ code: "CSC 301", title: "", semester: "2026/2027-1" }),
        ),
      ).rejects.toThrow(`NEXT_REDIRECT:/courses/${VALID_UUID}`);

      expect(rpcCalls[0]).toEqual({
        fn: "create_course",
        args: {
          p_code: "CSC 301",
          p_title: null,
          p_semester: "2026/2027-1",
        },
      });
      expect(mockRevalidatePath).toHaveBeenCalledWith("/courses");
    });
  });

  describe("importRoster", () => {
    it("rejects missing, oversized, or empty CSV files", async () => {
      const noFile = await importRoster(
        VALID_UUID,
        { error: null, message: null },
        new FormData(),
      );
      expect(noFile.error).toBe("Choose a CSV file to upload.");

      const bigFile = new File(["x".repeat(1_000_001)], "big.csv", {
        type: "text/csv",
      });
      const tooBig = await importRoster(
        VALID_UUID,
        { error: null, message: null },
        formWith({ roster: bigFile }),
      );
      expect(tooBig.error).toBe("Keep the file under 1 MB.");

      const blankFile = new File(["matric_no,full_name\n"], "empty.csv", {
        type: "text/csv",
      });
      const empty = await importRoster(
        VALID_UUID,
        { error: null, message: null },
        formWith({ roster: blankFile }),
      );
      expect(empty.error).toContain("No valid rows found");
    });

    it("imports valid CSV rows and returns saved/skipped summary", async () => {
      const { client, rpcCalls } = makeFakeSupabase({
        rpcResults: { import_roster: { data: 2, error: null } },
      });
      mockCreateServerClient.mockResolvedValue(client);

      const file = new File(
        ["matric_no,full_name\nA1,Ada\n,Missing\nB2,Grace\n"],
        "roster.csv",
        { type: "text/csv" },
      );

      const res = await importRoster(
        VALID_UUID,
        { error: null, message: null },
        formWith({ roster: file }),
      );

      expect(res).toEqual({ error: null, message: "Saved 2 rows. 1 row skipped." });
      expect(rpcCalls[0]?.fn).toBe("import_roster");
      expect(mockRevalidatePath).toHaveBeenCalledWith(`/courses/${VALID_UUID}`);
      expect(mockRevalidatePath).toHaveBeenCalledWith("/courses");
    });
  });

  describe("reviewFlaggedSubmission", () => {
    it("validates UUIDs and decisions, maps not_allowed, and revalidates paths", async () => {
      const badId = await reviewFlaggedSubmission(
        "bad",
        VALID_UUID,
        { error: null, message: null },
        formWith({ decision: "verified" }),
      );
      expect(badId.error).toBe("That check-in is not valid.");

      const badDecision = await reviewFlaggedSubmission(
        VALID_UUID,
        VALID_UUID_2,
        { error: null, message: null },
        formWith({ decision: "other" }),
      );
      expect(badDecision.error).toBe("That review action is not valid.");

      const { client } = makeFakeSupabase();
      mockCreateServerClient.mockResolvedValue(client);

      const ok = await reviewFlaggedSubmission(
        VALID_UUID,
        VALID_UUID_2,
        { error: null, message: null },
        formWith({ decision: "verified" }),
      );
      expect(ok).toEqual({ error: null, message: "Check-in verified." });
      expect(mockRevalidatePath).toHaveBeenCalledWith(`/courses/${VALID_UUID}`);
      expect(mockRevalidatePath).toHaveBeenCalledWith(
        `/admin/attendance/${VALID_UUID}`,
      );
    });
  });

  describe("approveStudentDeviceRebind", () => {
    it("rejects invalid UUIDs and non-lecturer/unapproved callers", async () => {
      const bad = await approveStudentDeviceRebind(
        null,
        { error: null },
        formWith({ studentId: "bad" }),
      );
      expect(bad.error).toBe("That request is not valid.");

      const studentCaller = makeFakeSupabase({
        profile: { role: "student", approved: true },
      });
      mockCreateServerClient.mockResolvedValueOnce(studentCaller.client);
      const resStudent = await approveStudentDeviceRebind(
        null,
        { error: null },
        formWith({ studentId: VALID_UUID }),
      );
      expect(resStudent.error).toContain("Only an approved lecturer");

      const unapprovedLecturer = makeFakeSupabase({
        profile: { role: "lecturer", approved: false },
      });
      mockCreateServerClient.mockResolvedValueOnce(unapprovedLecturer.client);
      const resUnapproved = await approveStudentDeviceRebind(
        null,
        { error: null },
        formWith({ studentId: VALID_UUID }),
      );
      expect(resUnapproved.error).toContain("Only an approved lecturer");
    });

    it("maps not_allowed and revokes student device for approved lecturer", async () => {
      const denied = makeFakeSupabase({
        profile: { role: "lecturer", approved: true },
        rpcResults: {
          revoke_student_device: { data: null, error: { message: "not_allowed" } },
        },
      });
      mockCreateServerClient.mockResolvedValueOnce(denied.client);
      const deniedRes = await approveStudentDeviceRebind(
        VALID_UUID_2,
        { error: null },
        formWith({ studentId: VALID_UUID }),
      );
      expect(deniedRes.error).toBe(
        "You do not teach a course this student is enrolled in.",
      );

      const allowed = makeFakeSupabase({
        profile: { role: "lecturer", approved: true },
      });
      mockCreateServerClient.mockResolvedValueOnce(allowed.client);
      const ok = await approveStudentDeviceRebind(
        VALID_UUID_2,
        { error: null },
        formWith({ studentId: VALID_UUID }),
      );
      expect(ok).toEqual({ error: null });
      expect(allowed.rpcCalls[0]).toEqual({
        fn: "revoke_student_device",
        args: { p_student: VALID_UUID },
      });
      expect(mockRevalidatePath).toHaveBeenCalledWith("/courses");
      expect(mockRevalidatePath).toHaveBeenCalledWith(`/courses/${VALID_UUID_2}`);
      expect(mockRevalidatePath).toHaveBeenCalledWith("/admin/lecturers");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/bind");
    });
  });

  describe("admin actions", () => {
    it("enforces admin role and updates lecturer approval", async () => {
      const nonAdmin = makeFakeSupabase({
        profile: { role: "lecturer", approved: true },
      });
      mockCreateServerClient.mockResolvedValueOnce(nonAdmin.client);
      const denied = await setLecturerApproval(
        { error: null },
        formWith({ lecturerId: VALID_UUID, approved: "true" }),
      );
      expect(denied.error).toContain("Only the departmental head");

      const missing = makeFakeSupabase({
        profile: { role: "admin", approved: true },
        rpcResults: {
          set_lecturer_approval: {
            data: null,
            error: { message: "lecturer_not_found" },
          },
        },
      });
      mockCreateServerClient.mockResolvedValueOnce(missing.client);
      const notFound = await setLecturerApproval(
        { error: null },
        formWith({ lecturerId: VALID_UUID, approved: "true" }),
      );
      expect(notFound.error).toBe("That lecturer account no longer exists.");

      const okAdmin = makeFakeSupabase({
        profile: { role: "admin", approved: true },
      });
      mockCreateServerClient.mockResolvedValueOnce(okAdmin.client);
      const ok = await setLecturerApproval(
        { error: null },
        formWith({ lecturerId: VALID_UUID, approved: "true" }),
      );
      expect(ok).toEqual({ error: null });
      expect(mockRevalidatePath).toHaveBeenCalledWith("/dashboard");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/admin/lecturers");
    });

    it("revokes device and revalidates /courses in approveDeviceRebind", async () => {
      const okAdmin = makeFakeSupabase({
        profile: { role: "admin", approved: true },
      });
      mockCreateServerClient.mockResolvedValue(okAdmin.client);

      const res = await approveDeviceRebind(
        { error: null },
        formWith({ studentId: VALID_UUID }),
      );
      expect(res).toEqual({ error: null });
      expect(okAdmin.rpcCalls[0]).toEqual({
        fn: "revoke_student_device",
        args: { p_student: VALID_UUID },
      });
      expect(mockRevalidatePath).toHaveBeenCalledWith("/admin/lecturers");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/courses");
      expect(mockRevalidatePath).toHaveBeenCalledWith("/bind");
    });
  });
});
