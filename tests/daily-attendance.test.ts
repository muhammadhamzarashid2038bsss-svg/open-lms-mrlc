import { describe, expect, it } from "vitest";
import { centreDayKey, dailySaveDecision, draftsForSheet } from "../lib/lms/daily-attendance";
import { draftsFromLocalOrServer } from "../lib/device/local-daily-attendance";

const learners = [
  { id: "11111111-1111-4111-8111-111111111111", displayName: "Student Ada", learnerCode: "ADA1" },
  { id: "22222222-2222-4222-8222-222222222222", displayName: "Student Ben", learnerCode: "BEN1" },
];

describe("daily attendance rules", () => {
  it("starts every student as Present when nothing is saved", () => {
    const drafts = draftsForSheet(learners, null);
    expect(drafts.map((row) => row.status)).toEqual(["PRESENT", "PRESENT"]);
  });

  it("reopens with the saved marks, not everyone Present again", () => {
    const drafts = draftsForSheet(learners, [
      { learnerId: learners[0]!.id, status: "ABSENT", reasonCode: null },
      { learnerId: learners[1]!.id, status: "LATE", reasonCode: null },
    ]);
    expect(drafts.map((row) => row.status)).toEqual(["ABSENT", "LATE"]);
  });

  it("uses Malaysia time for the class day", () => {
    expect(centreDayKey(new Date("2026-12-29T15:30:00.000Z"), "Asia/Kuala_Lumpur")).toBe("2026-12-29");
    expect(centreDayKey(new Date("2026-12-29T16:30:00.000Z"), "Asia/Kuala_Lumpur")).toBe("2026-12-30");
  });

  it("refuses an older save once a newer revision is stored", () => {
    expect(dailySaveDecision(0, 0)).toBe("apply");
    expect(dailySaveDecision(1, 1)).toBe("apply");
    expect(dailySaveDecision(2, 1)).toBe("stale");
    expect(dailySaveDecision(1, 0)).toBe("stale");
  });

  it("keeps a waiting phone sheet when the page is reopened", () => {
    const local = {
      id: "sheet",
      centerId: "c",
      userId: "u",
      localDeviceId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      sectionId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      takenOn: "2026-12-30",
      baseRevision: 0,
      revision: 0,
      clientSaveId: "daily-save-1",
      marks: [
        { learnerId: learners[0]!.id, status: "EXCUSED" as const, reasonCode: null },
        { learnerId: learners[1]!.id, status: "PRESENT" as const, reasonCode: null },
      ],
      pending: true,
      savedAt: "2026-12-30T01:00:00.000Z",
    };
    const drafts = draftsFromLocalOrServer(learners, null, 0, local);
    expect(drafts.map((row) => row.status)).toEqual(["EXCUSED", "PRESENT"]);
  });
});
