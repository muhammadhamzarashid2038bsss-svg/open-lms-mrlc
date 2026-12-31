// Readers of attendance use the daily class register. One saved sheet is
// one class day. A day with no saved sheet is left out, so a missing
// register is not treated as an absence. Old session marks stay in the
// database and are not read here.

import type { AttendanceStatusName } from "../lms/attendance";
import { prisma } from "../db";
import { dateOnlyUtc, isoDateFromDb } from "../lms/daily-attendance";

type Db = {
  dailyClassAttendance: {
    findMany: typeof prisma.dailyClassAttendance.findMany;
  };
};

export type DailyRegisterMark = {
  id: string;
  learnerId: string;
  status: AttendanceStatusName;
  reasonCode: string | null;
};

export type DailyRegisterDay = {
  id: string;
  sectionId: string;
  takenOn: string;
  savedAt: Date;
  marks: DailyRegisterMark[];
};

export async function listDailyRegisterDays(
  input: {
    centerId: string;
    sectionIds?: string[];
    learnerId?: string;
    from?: string;
    to?: string;
  },
  db: Db = prisma,
): Promise<DailyRegisterDay[]> {
  const rows = await db.dailyClassAttendance.findMany({
    where: {
      centerId: input.centerId,
      ...(input.sectionIds ? { sectionId: { in: input.sectionIds } } : {}),
      ...(input.from || input.to
        ? {
            takenOn: {
              ...(input.from ? { gte: dateOnlyUtc(input.from) } : {}),
              ...(input.to ? { lte: dateOnlyUtc(input.to) } : {}),
            },
          }
        : {}),
      ...(input.learnerId ? { marks: { some: { learnerId: input.learnerId } } } : {}),
    },
    orderBy: [{ takenOn: "asc" }, { id: "asc" }],
    select: {
      id: true,
      sectionId: true,
      takenOn: true,
      savedAt: true,
      marks: {
        where: input.learnerId ? { learnerId: input.learnerId } : undefined,
        select: { id: true, learnerId: true, status: true, reasonCode: true },
      },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    sectionId: row.sectionId,
    takenOn: isoDateFromDb(row.takenOn),
    savedAt: row.savedAt,
    marks: row.marks.flatMap((mark) => {
      const status = asStatus(mark.status);
      return status
        ? [{ id: mark.id, learnerId: mark.learnerId, status, reasonCode: mark.reasonCode }]
        : [];
    }),
  }));
}

export function dailyDayStartsAt(takenOn: string): Date {
  // Noon UTC stays on the same calendar day in Malaysia, which is the
  // centre clock for this copy.
  return new Date(`${takenOn}T12:00:00.000Z`);
}

function asStatus(status: string): AttendanceStatusName | null {
  if (status === "PRESENT" || status === "ABSENT" || status === "LATE" || status === "EXCUSED") return status;
  return null;
}
