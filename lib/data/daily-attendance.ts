// Daily class register. One row per class per centre day. A later save
// updates that row. An older baseRevision is refused so a phone that syncs
// late cannot wipe a newer sheet.

import type { Actor } from "../auth/permissions";
import { canOpenDailyAttendance } from "../auth/permissions";
import { prisma } from "../db";
import {
  centreDayKey,
  centreTimeZone,
  dailySaveDecision,
  dateOnlyUtc,
  draftsForSheet,
  isClientSaveId,
  isoDateFromDb,
  normalizeDailyMarks,
  sameDailyMarks,
  takenOnAllowed,
  type DailyDraft,
  type DailyLearner,
  type DailyMark,
} from "../lms/daily-attendance";
import { isUuid } from "../lms/timetable";
import { registerOfflinePhone } from "./sync-attendance";

export type DailyClassChoice = { id: string; name: string };

export type DailySheet = {
  sectionId: string;
  sectionName: string;
  takenOn: string;
  timeZone: string;
  revision: number;
  saved: boolean;
  learners: DailyDraft[];
};

export type DailySaveInput = {
  sectionId: string;
  takenOn: string;
  baseRevision: number;
  clientSaveId: string;
  marks: unknown;
  createdOffline: boolean;
  localDeviceId?: string | null;
  now?: Date;
};

export type DailySaveResult =
  | { ok: true; outcome: "accepted" | "already_accepted"; revision: number; takenOn: string }
  | { ok: false; code: "forbidden" | "stale" | "invalid" | "unavailable"; message: string; revision?: number };

async function currentClassTeacherId(sectionId: string): Promise<string | null> {
  const row = await prisma.classTeacherAssignment.findFirst({
    where: { sectionId, endsOn: null },
    select: { teacherId: true },
    orderBy: { startsOn: "desc" },
  });
  return row?.teacherId ?? null;
}

export async function canTakeDailyAttendance(actor: Actor, sectionId: string): Promise<boolean> {
  if (!canOpenDailyAttendance(actor) || !isUuid(sectionId)) return false;
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    select: { id: true, centerId: true },
  });
  if (!section) return false;
  if (actor.role === "ADMIN") return actor.centerId === section.centerId;
  if (actor.centerId !== section.centerId) return false;
  if (actor.role === "CENTER_DIRECTOR") return true;
  if (actor.role !== "TEACHER") return false;
  return (await currentClassTeacherId(section.id)) === actor.id;
}

export async function listDailyAttendanceClasses(actor: Actor): Promise<DailyClassChoice[]> {
  if (!canOpenDailyAttendance(actor)) return [];
  if (actor.role === "TEACHER") {
    const rows = await prisma.classTeacherAssignment.findMany({
      where: { teacherId: actor.id, endsOn: null, section: { centerId: actor.centerId } },
      select: { section: { select: { id: true, name: true } } },
      orderBy: { section: { name: "asc" } },
    });
    return rows.map((row) => row.section);
  }
  const rows = await prisma.section.findMany({
    where: { centerId: actor.centerId },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  return rows;
}

async function rosterFor(sectionId: string): Promise<DailyLearner[]> {
  const rows = await prisma.enrollment.findMany({
    where: { sectionId, status: "ACTIVE" },
    select: { learner: { select: { id: true, displayName: true, learnerCode: true } } },
    orderBy: { learner: { displayName: "asc" } },
  });
  return rows.map((row) => row.learner);
}

export async function readDailySheet(actor: Actor, sectionId: string, now: Date = new Date()): Promise<DailySheet | null> {
  if (!(await canTakeDailyAttendance(actor, sectionId))) return null;
  const section = await prisma.section.findUnique({
    where: { id: sectionId },
    select: { id: true, name: true, center: { select: { timezone: true } } },
  });
  if (!section) return null;
  const timeZone = centreTimeZone(section.center.timezone);
  const takenOn = centreDayKey(now, timeZone);
  if (!takenOn) return null;
  const learners = await rosterFor(section.id);
  const saved = await prisma.dailyClassAttendance.findUnique({
    where: { sectionId_takenOn: { sectionId: section.id, takenOn: dateOnlyUtc(takenOn) } },
    select: {
      revision: true,
      marks: { select: { learnerId: true, status: true, reasonCode: true } },
    },
  });
  const savedMarks: DailyMark[] | null = saved
    ? saved.marks.map((mark) => ({
        learnerId: mark.learnerId,
        status: mark.status,
        reasonCode: mark.reasonCode,
      }))
    : null;
  return {
    sectionId: section.id,
    sectionName: section.name,
    takenOn,
    timeZone,
    revision: saved?.revision ?? 0,
    saved: Boolean(saved),
    learners: draftsForSheet(learners, savedMarks),
  };
}

export async function saveDailyAttendance(actor: Actor, input: DailySaveInput): Promise<DailySaveResult> {
  const now = input.now ?? new Date();
  if (!(await canTakeDailyAttendance(actor, input.sectionId))) {
    return { ok: false, code: "forbidden", message: "You cannot take attendance for this class." };
  }
  if (!isClientSaveId(input.clientSaveId)) {
    return { ok: false, code: "invalid", message: "The save id was not valid." };
  }
  const section = await prisma.section.findUnique({
    where: { id: input.sectionId },
    select: { id: true, centerId: true, center: { select: { timezone: true } } },
  });
  if (!section) return { ok: false, code: "forbidden", message: "You cannot take attendance for this class." };
  const timeZone = centreTimeZone(section.center.timezone);
  if (!takenOnAllowed(input.takenOn, now, timeZone)) {
    return { ok: false, code: "invalid", message: "This sheet is not for today." };
  }
  const learners = await rosterFor(section.id);
  const marks = normalizeDailyMarks(learners, input.marks);
  if (!marks.ok) return { ok: false, code: "invalid", message: marks.message };

  let deviceId: string | null = null;
  if (input.localDeviceId) {
    const device = await registerOfflinePhone(actor, input.localDeviceId, now);
    if (!device.ok) return { ok: false, code: "unavailable", message: device.error };
    deviceId = device.deviceId;
  }

  const takenOnDate = dateOnlyUtc(input.takenOn);
  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.dailyClassAttendance.findUnique({
        where: { sectionId_takenOn: { sectionId: section.id, takenOn: takenOnDate } },
        select: {
          id: true,
          revision: true,
          lastClientSaveId: true,
          marks: { select: { learnerId: true, status: true, reasonCode: true } },
        },
      });
      if (existing?.lastClientSaveId === input.clientSaveId) {
        const stored = existing.marks.map((mark) => ({
          learnerId: mark.learnerId,
          status: mark.status,
          reasonCode: mark.reasonCode,
        }));
        if (!sameDailyMarks(stored, marks.marks)) {
          return { ok: false, code: "invalid", message: "This save id was already used for a different sheet." };
        }
        return { ok: true, outcome: "already_accepted", revision: existing.revision, takenOn: input.takenOn };
      }
      const currentRevision = existing?.revision ?? 0;
      if (dailySaveDecision(currentRevision, input.baseRevision) === "stale") {
        return {
          ok: false,
          code: "stale",
          message: "A newer attendance sheet is already saved. This older save was not applied.",
          revision: currentRevision,
        };
      }
      const nextRevision = currentRevision + 1;
      if (!existing) {
        const created = await tx.dailyClassAttendance.create({
          data: {
            centerId: section.centerId,
            sectionId: section.id,
            takenOn: takenOnDate,
            revision: nextRevision,
            lastClientSaveId: input.clientSaveId,
            recordedById: actor.id,
            deviceId,
            savedAt: now,
            createdOffline: input.createdOffline,
            marks: {
              create: marks.marks.map((mark) => ({
                learnerId: mark.learnerId,
                status: mark.status,
                reasonCode: mark.reasonCode,
              })),
            },
          },
          select: { revision: true },
        });
        return { ok: true, outcome: "accepted", revision: created.revision, takenOn: input.takenOn };
      }
      await tx.dailyClassAttendanceMark.deleteMany({ where: { dailyAttendanceId: existing.id } });
      await tx.dailyClassAttendance.update({
        where: { id: existing.id },
        data: {
          revision: nextRevision,
          lastClientSaveId: input.clientSaveId,
          recordedById: actor.id,
          deviceId,
          savedAt: now,
          createdOffline: input.createdOffline,
          marks: {
            create: marks.marks.map((mark) => ({
              learnerId: mark.learnerId,
              status: mark.status,
              reasonCode: mark.reasonCode,
            })),
          },
        },
      });
      return { ok: true, outcome: "accepted", revision: nextRevision, takenOn: input.takenOn };
    });
  } catch {
    const raced = await prisma.dailyClassAttendance.findUnique({
      where: { sectionId_takenOn: { sectionId: section.id, takenOn: takenOnDate } },
      select: { revision: true, lastClientSaveId: true },
    });
    if (raced?.lastClientSaveId === input.clientSaveId) {
      return { ok: true, outcome: "already_accepted", revision: raced.revision, takenOn: input.takenOn };
    }
    if (raced && dailySaveDecision(raced.revision, input.baseRevision) === "stale") {
      return {
        ok: false,
        code: "stale",
        message: "A newer attendance sheet is already saved. This older save was not applied.",
        revision: raced.revision,
      };
    }
    return { ok: false, code: "unavailable", message: "The save did not finish. Save again to retry." };
  }
}

export function takenOnFromRow(value: Date): string {
  return isoDateFromDb(value);
}

/// Spreadsheet import writes onto the daily class register. A day with no
/// sheet gets a new one. An existing mark is left as it is. Historical dates
/// are allowed here because a paper register may be typed in later.
export async function writeDailyImportMarks(
  actor: Actor,
  marks: {
    sectionId: string;
    takenOn: string;
    learnerId: string;
    status: DailyMark["status"];
    deviceId: string;
    recordedAt: Date;
  }[],
): Promise<void> {
  const byDay = new Map<string, typeof marks>();
  for (const mark of marks) {
    const key = `${mark.sectionId}:${mark.takenOn}`;
    const list = byDay.get(key) ?? [];
    list.push(mark);
    byDay.set(key, list);
  }
  await prisma.$transaction(async (tx) => {
    for (const dayMarks of byDay.values()) {
      const first = dayMarks[0];
      if (!first) continue;
      const takenOnDate = dateOnlyUtc(first.takenOn);
      const section = await tx.section.findUnique({
        where: { id: first.sectionId },
        select: { id: true, centerId: true },
      });
      if (!section || section.centerId !== actor.centerId) throw new Error("import-section");
      const existing = await tx.dailyClassAttendance.findUnique({
        where: { sectionId_takenOn: { sectionId: section.id, takenOn: takenOnDate } },
        select: { id: true, revision: true, marks: { select: { learnerId: true, status: true } } },
      });
      if (!existing) {
        await tx.dailyClassAttendance.create({
          data: {
            centerId: section.centerId,
            sectionId: section.id,
            takenOn: takenOnDate,
            revision: 1,
            lastClientSaveId: `imp-${section.id.slice(0, 8)}-${first.takenOn}-${crypto.randomUUID().slice(0, 8)}`,
            recordedById: actor.id,
            deviceId: first.deviceId,
            savedAt: first.recordedAt,
            createdOffline: false,
            marks: {
              create: dayMarks.map((mark) => ({
                learnerId: mark.learnerId,
                status: mark.status,
                reasonCode: null,
              })),
            },
          },
        });
        continue;
      }
      const have = new Set(existing.marks.map((mark) => mark.learnerId));
      const fresh = dayMarks.filter((mark) => !have.has(mark.learnerId));
      if (fresh.length === 0) continue;
      await tx.dailyClassAttendanceMark.createMany({
        data: fresh.map((mark) => ({
          dailyAttendanceId: existing.id,
          learnerId: mark.learnerId,
          status: mark.status,
          reasonCode: null,
        })),
      });
      await tx.dailyClassAttendance.update({
        where: { id: existing.id },
        data: {
          revision: existing.revision + 1,
          recordedById: actor.id,
          deviceId: first.deviceId,
          savedAt: first.recordedAt,
        },
      });
    }
  });
}
