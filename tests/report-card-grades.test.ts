import { describe, expect, it } from "vitest";
import { classPositions, letterForMark, parseMark, PASS_MARK, termResult } from "../lib/report-card-grades";
import { isPlainPrintPath } from "../lib/print-path";

describe("report card grades", () => {
  it("keeps the pass mark at 50 and maps letters from the editable ranges", () => {
    expect(PASS_MARK).toBe(50);
    expect(letterForMark(80)).toBe("A");
    expect(letterForMark(50)).toBe("D");
    expect(letterForMark(49)).toBe("F");
  });

  it("leaves total, percentage, and grade blank when a mark is missing", () => {
    expect(termResult([70, null, 80])).toEqual({
      complete: false,
      total: null,
      percentage: null,
      grade: null,
    });
    expect(termResult([70, 80])).toEqual({
      complete: true,
      total: 150,
      percentage: 75,
      grade: "B",
    });
  });

  it("does not treat a blank typed mark as zero", () => {
    expect(parseMark("")).toEqual({ ok: true, mark: null });
    expect(parseMark("0")).toEqual({ ok: true, mark: 0 });
  });

  it("hides position until every student has a total, and shares equal totals", () => {
    const incomplete = classPositions([
      { learnerId: "a", total: 180 },
      { learnerId: "b", total: null },
    ]);
    expect(incomplete.get("a")).toBeNull();
    expect(incomplete.get("b")).toBeNull();

    const tied = classPositions([
      { learnerId: "a", total: 180 },
      { learnerId: "b", total: 160 },
      { learnerId: "c", total: 160 },
      { learnerId: "d", total: 140 },
    ]);
    expect(tied.get("a")).toBe(1);
    expect(tied.get("b")).toBe(2);
    expect(tied.get("c")).toBe(2);
    expect(tied.get("d")).toBe(4);
  });

  it("prints report cards without the signed-in frame", () => {
    expect(isPlainPrintPath("/report-cards/class-1/student-1/print")).toBe(true);
    expect(isPlainPrintPath("/report-cards/class-1/student-1")).toBe(false);
  });
});
