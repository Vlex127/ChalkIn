export type RosterRow = {
  matric_no: string;
  full_name: string | null;
};

const MATRIC_HEADERS = new Set([
  "matric",
  "matric no",
  "matric_no",
  "matric number",
  "matricno",
  "student id",
]);

const NAME_HEADERS = new Set([
  "name",
  "full name",
  "full_name",
  "student name",
  "student_name",
]);

const parseRecords = (text: string): string[][] => {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      quoted = true;
      continue;
    }

    if (char === ",") {
      record.push(field);
      field = "";
      continue;
    }

    if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      record.push(field);
      field = "";
      if (record.some((cell) => cell.trim() !== "")) records.push(record);
      record = [];
      continue;
    }

    field += char;
  }

  record.push(field);
  if (record.some((cell) => cell.trim() !== "")) records.push(record);

  return records;
};

/**
 * Reads a class list with `matric_no,full_name` columns. A header row is
 * optional; common header spellings are recognised. Matric numbers are
 * uppercased and duplicates are collapsed so a re-upload updates the roster.
 */
export function parseRosterCsv(input: string): {
  rows: RosterRow[];
  skipped: number;
} {
  const text = input.replace(/^\uFEFF/, "");
  const records = parseRecords(text);
  if (records.length === 0) return { rows: [], skipped: 0 };

  const header = records[0].map((cell) => cell.trim().toLowerCase());
  const matricHeader = header.findIndex((cell) => MATRIC_HEADERS.has(cell));
  const nameHeader = header.findIndex((cell) => NAME_HEADERS.has(cell));
  const hasHeader = matricHeader !== -1 || nameHeader !== -1;

  const matricIndex = matricHeader !== -1 ? matricHeader : 0;
  const nameIndex = nameHeader !== -1 ? nameHeader : 1;
  const start = hasHeader ? 1 : 0;

  const rows = new Map<string, RosterRow>();
  let skipped = 0;

  for (let i = start; i < records.length; i += 1) {
    const record = records[i];
    const matric = (record[matricIndex] ?? "").trim().toUpperCase();
    const name = (record[nameIndex] ?? "").trim();

    if (!matric || matric.length > 40) {
      skipped += 1;
      continue;
    }

    rows.set(matric, { matric_no: matric, full_name: name || null });
  }

  return { rows: [...rows.values()], skipped };
}
