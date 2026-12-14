import { describe, expect, it } from "vitest";
import { parseRosterCsv } from "@/lib/courses/csv";

describe("parseRosterCsv", () => {
  it("parses a headerless matric,name file", () => {
    const { rows, skipped } = parseRosterCsv("A1234567,Ada Lovelace\nB7654321,Grace Hopper");
    expect(skipped).toBe(0);
    expect(rows).toEqual([
      { matric_no: "A1234567", full_name: "Ada Lovelace" },
      { matric_no: "B7654321", full_name: "Grace Hopper" },
    ]);
  });

  it("recognises common header spellings and skips the header row", () => {
    const { rows } = parseRosterCsv("Matric No,Full Name\na1,Bola Ahmed\n");
    expect(rows).toEqual([{ matric_no: "A1", full_name: "Bola Ahmed" }]);
  });

  it("uppercases matric numbers and collapses duplicates", () => {
    const { rows } = parseRosterCsv("matric_no,full_name\na123,First\nA123,Second\n");
    expect(rows).toHaveLength(1);
    expect(rows[0].matric_no).toBe("A123");
    expect(rows[0].full_name).toBe("Second");
  });

  it("strips a UTF-8 BOM", () => {
    const { rows } = parseRosterCsv("\uFEFFmatric_no,full_name\nA1,Bola\n");
    expect(rows).toEqual([{ matric_no: "A1", full_name: "Bola" }]);
  });

  it("handles quoted fields containing commas", () => {
    const { rows } = parseRosterCsv('matric_no,full_name\nA1,"Doe, John"\n');
    expect(rows[0].full_name).toBe("Doe, John");
  });

  it("counts invalid rows as skipped", () => {
    const { rows, skipped } = parseRosterCsv("matric_no,full_name\n,No Matric\nA1,Ok\n");
    expect(rows).toHaveLength(1);
    expect(skipped).toBe(1);
  });

  it("returns empty for blank input", () => {
    expect(parseRosterCsv("")).toEqual({ rows: [], skipped: 0 });
    expect(parseRosterCsv("\n\n")).toEqual({ rows: [], skipped: 0 });
  });
});
