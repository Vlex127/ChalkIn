import { describe, expect, it } from "vitest";
import {
  canonicalSession,
  canonicalSubmission,
  type SessionPayload,
  type SubmissionPayload,
} from "@/lib/crypto/canonical";

const submission: SubmissionPayload = {
  id: "11111111-1111-4111-8111-111111111111",
  courseId: "22222222-2222-4222-8222-222222222222",
  codeEntered: "482913",
  clientTs: "2026-12-01T09:30:00.000Z",
  lat: 6.5244,
  lng: 3.3792,
  accuracyM: 12,
};

const session: SessionPayload = {
  id: "33333333-3333-4333-8333-333333333333",
  courseId: "22222222-2222-4222-8222-222222222222",
  code: "482913",
  openedAt: "2026-12-01T09:00:00.000Z",
  closedAt: "2026-12-01T09:05:00.000Z",
  lat: 6.5,
  lng: 3.3,
};

describe("canonicalSubmission", () => {
  it("produces the exact signed format", () => {
    expect(canonicalSubmission(submission)).toBe(
      "chalkin:submission:v1|11111111-1111-4111-8111-111111111111|22222222-2222-4222-8222-222222222222|482913|2026-12-01T09:30:00.000Z|6.524400|3.379200|12",
    );
  });

  it("renders null location fields as empty strings", () => {
    const noLocation = canonicalSubmission({
      ...submission,
      lat: null,
      lng: null,
      accuracyM: null,
    });
    expect(noLocation.endsWith("|||")).toBe(true);
  });

  it("cannot be replayed as a session signature", () => {
    expect(canonicalSubmission(submission)).not.toBe(
      canonicalSession({ ...session, id: submission.id }),
    );
  });
});

describe("canonicalSession", () => {
  it("produces the exact signed format", () => {
    expect(canonicalSession(session)).toBe(
      "chalkin:session:v1|33333333-3333-4333-8333-333333333333|22222222-2222-4222-8222-222222222222|482913|2026-12-01T09:00:00.000Z|2026-12-01T09:05:00.000Z|6.500000|3.300000",
    );
  });

  it("renders a null closedAt as an empty field", () => {
    const open = canonicalSession({ ...session, closedAt: null });
    expect(open).toContain("2026-12-01T09:00:00.000Z||6.500000");
  });
});
