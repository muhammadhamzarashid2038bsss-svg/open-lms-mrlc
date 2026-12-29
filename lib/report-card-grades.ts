// Grade letters and the pass mark live here so MRLC can change them in one
// place after they confirm the real ranges. The sample card is inconsistent
// (61 as C+, 64 as C), so these bands are a starting guess only.
// TO BE CONFIRMED.

export const PASS_MARK = 50;

/// Highest minimum first. A mark at or above `min` gets that letter.
/// TO BE CONFIRMED.
export const GRADE_RANGES: { min: number; letter: string }[] = [
  { min: 80, letter: "A" },
  { min: 70, letter: "B" },
  { min: 60, letter: "C" },
  { min: 50, letter: "D" },
  { min: 0, letter: "F" },
];

export type TermResult = {
  complete: boolean;
  total: number | null;
  percentage: number | null;
  grade: string | null;
};

export function letterForMark(mark: number): string {
  const band = GRADE_RANGES.find((row) => mark >= row.min);
  return band?.letter ?? "F";
}

export function passed(mark: number): boolean {
  return mark >= PASS_MARK;
}

/// A missing mark stays blank. It is never treated as zero, so total,
/// percentage, and overall grade stay empty until every subject has a mark.
export function termResult(marks: Array<number | null>): TermResult {
  if (marks.length === 0 || marks.some((mark) => mark === null)) {
    return { complete: false, total: null, percentage: null, grade: null };
  }
  const numbers = marks as number[];
  const total = numbers.reduce((sum, mark) => sum + mark, 0);
  const percentage = Math.round((total / numbers.length) * 10) / 10;
  return { complete: true, total, percentage, grade: letterForMark(percentage) };
}

/// Position is shown only when every student in the class has every mark
/// for that term. Equal totals share a position. The next place is skipped
/// (1, 2, 2, 4), which is the usual class-rank rule.
export function classPositions(
  rows: Array<{ learnerId: string; total: number | null }>,
): Map<string, number | null> {
  const positions = new Map<string, number | null>();
  if (rows.length === 0 || rows.some((row) => row.total === null)) {
    for (const row of rows) positions.set(row.learnerId, null);
    return positions;
  }
  const ranked = [...rows].sort((a, b) => (b.total ?? 0) - (a.total ?? 0));
  let lastTotal: number | null = null;
  let lastPosition = 0;
  ranked.forEach((row, index) => {
    const total = row.total ?? 0;
    if (lastTotal === null || total !== lastTotal) {
      lastPosition = index + 1;
      lastTotal = total;
    }
    positions.set(row.learnerId, lastPosition);
  });
  return positions;
}

export function parseMark(value: string): { ok: true; mark: number | null } | { ok: false; message: string } {
  const trimmed = value.trim();
  if (trimmed.length === 0) return { ok: true, mark: null };
  if (!/^\d{1,3}$/.test(trimmed)) return { ok: false, message: "Each mark must be a whole number from 0 to 100." };
  const mark = Number(trimmed);
  if (mark < 0 || mark > 100) return { ok: false, message: "Each mark must be a whole number from 0 to 100." };
  return { ok: true, mark };
}
