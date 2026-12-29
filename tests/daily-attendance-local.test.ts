import { IDBFactory } from "fake-indexeddb";
import { describe, expect, it } from "vitest";
import { draftsFromLocalOrServer, readLocalDailySheet, saveLocalDailySheet } from "../lib/device/local-daily-attendance";

const owner = { userId: "user-daily", centerId: "center-daily" };
const sectionId = "33333333-3333-4333-8333-333333333333";
const learners = [
  { id: "11111111-1111-4111-8111-111111111111", displayName: "Student Ada", learnerCode: "ADA1" },
  { id: "22222222-2222-4222-8222-222222222222", displayName: "Student Ben", learnerCode: "BEN1" },
];

describe("daily attendance on the phone", () => {
  it("reopens today's sheet with the saved marks", async () => {
    const factory = new IDBFactory();
    const saved = await saveLocalDailySheet({
      factory,
      owner,
      sectionId,
      takenOn: "2026-12-30",
      baseRevision: 0,
      clientSaveId: "daily-local-save-1",
      marks: [
        { learnerId: learners[0]!.id, status: "ABSENT", reasonCode: null },
        { learnerId: learners[1]!.id, status: "PRESENT", reasonCode: null },
      ],
      savedAt: new Date("2026-12-30T01:00:00.000Z"),
    });
    expect(saved.ok).toBe(true);
    const local = await readLocalDailySheet(factory, owner, sectionId, "2026-12-30");
    expect(local?.pending).toBe(true);
    const drafts = draftsFromLocalOrServer(learners, null, 0, local);
    expect(drafts.map((row) => row.status)).toEqual(["ABSENT", "PRESENT"]);
  });
});
