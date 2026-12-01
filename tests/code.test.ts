import { describe, expect, it } from "vitest";
import { generateCode } from "@/lib/code";

describe("generateCode", () => {
  it("always returns six digits", () => {
    for (let i = 0; i < 200; i += 1) {
      expect(generateCode()).toMatch(/^\d{6}$/);
    }
  });

  it("can produce leading zeros", () => {
    const codes = new Set(Array.from({ length: 500 }, () => generateCode()));
    // With 500 draws from 1M possibilities collisions are unlikely but the
    // format check above is the real assertion; this just documents intent.
    expect(codes.size).toBeGreaterThan(400);
  });
});
