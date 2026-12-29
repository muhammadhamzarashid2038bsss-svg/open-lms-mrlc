// Daily class attendance for MRLC. One sheet per class per centre day.
// Everyone starts Present. Reopening shows the saved marks. A save carries
// the revision the teacher saw, so an older offline sheet that arrives late
// cannot replace a newer one. Phone clocks are often wrong, so the day comes
// from the centre timezone (Malaysia for this copy).

import {
  isAbsenceReason,
  isAttendanceStatus,
  reasonAllowedFor,
  type AbsenceReasonName,
  type AttendanceStatusName,
} from "./attendance";
import { addCalendarDays, isUuid, isValidTimeZone, localDateOfInstant, parseIsoDate } from "./timetable";

export const MALAYSIA_TIME_ZONE = "Asia/Kuala_Lumpur";

const CLIENT_SAVE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{7,79}$/;

export type DailyMark = {
  learnerId: string;
  status: AttendanceStatusName;
  reasonCode: AbsenceReasonName | null;
};

export type DailyLearner = {
  id: string;
  displayName: string;
  learnerCode: string;
};

export type DailyDraft = DailyLearner & {
  status: AttendanceStatusName;
  reasonCode: AbsenceReasonName | null;
};

export function centreTimeZone(timeZone: string | null | undefined): string {
  if (timeZone && isValidTimeZone(timeZone)) return timeZone;
  return MALAYSIA_TIME_ZONE;
}

export function centreDayKey(now: Date, timeZone: string): string | null {
  const day = localDateOfInstant(now, centreTimeZone(timeZone));
  if (!day) return null;
  const month = String(day.month).padStart(2, "0");
  const date = String(day.day).padStart(2, "0");
  return `${day.year}-${month}-${date}`;
}

export function previousCentreDayKey(now: Date, timeZone: string): string | null {
  const today = centreDayKey(now, timeZone);
  if (!today) return null;
  const parsed = parseIsoDate(today);
  if (!parsed) return null;
  const previous = addCalendarDays(parsed, -1);
  const month = String(previous.month).padStart(2, "0");
  const date = String(previous.day).padStart(2, "0");
  return `${previous.year}-${month}-${date}`;
}

/// Today is the usual save. Yesterday stays open so a sheet saved before
/// midnight can still sync after midnight on a weak connection.
export function takenOnAllowed(takenOn: string, now: Date, timeZone: string): boolean {
  if (!parseIsoDate(takenOn)) return false;
  const today = centreDayKey(now, timeZone);
  const yesterday = previousCentreDayKey(now, timeZone);
  return takenOn === today || takenOn === yesterday;
}

export function dateOnlyUtc(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

export function isoDateFromDb(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function isClientSaveId(value: string): boolean {
  return CLIENT_SAVE_ID.test(value);
}

export function newClientSaveId(): string {
  return `daily-${crypto.randomUUID()}`;
}

/// No saved sheet: every student is Present. A saved sheet keeps those marks.
export function draftsForSheet(learners: DailyLearner[], saved: DailyMark[] | null): DailyDraft[] {
  const byLearner = new Map((saved ?? []).map((mark) => [mark.learnerId, mark]));
  return learners.map((learner) => {
    const mark = byLearner.get(learner.id);
    return {
      ...learner,
      status: mark?.status ?? "PRESENT",
      reasonCode: mark && reasonAllowedFor(mark.status) ? mark.reasonCode : null,
    };
  });
}

export function normalizeDailyMarks(
  learners: DailyLearner[],
  marks: unknown,
): { ok: true; marks: DailyMark[] } | { ok: false; message: string } {
  if (!Array.isArray(marks)) return { ok: false, message: "The attendance list was not saved." };
  const roster = new Set(learners.map((learner) => learner.id));
  const seen = new Set<string>();
  const normalized: DailyMark[] = [];
  for (const row of marks) {
    if (!row || typeof row !== "object") return { ok: false, message: "The attendance list was not saved." };
    const item = row as Record<string, unknown>;
    if (typeof item.learnerId !== "string" || !isUuid(item.learnerId) || !roster.has(item.learnerId)) {
      return { ok: false, message: "That student is not in this class." };
    }
    if (seen.has(item.learnerId)) return { ok: false, message: "The attendance list was not saved." };
    if (typeof item.status !== "string" || !isAttendanceStatus(item.status)) {
      return { ok: false, message: "Choose Present, Absent, Late, or Excused." };
    }
    const reasonRaw = item.reasonCode ?? null;
    let reasonCode: AbsenceReasonName | null = null;
    if (reasonRaw !== null) {
      if (typeof reasonRaw !== "string" || !isAbsenceReason(reasonRaw)) {
        return { ok: false, message: "That absence reason is not on the list." };
      }
      reasonCode = reasonRaw;
    }
    if (!reasonAllowedFor(item.status)) reasonCode = null;
    seen.add(item.learnerId);
    normalized.push({ learnerId: item.learnerId, status: item.status, reasonCode });
  }
  if (seen.size !== roster.size) return { ok: false, message: "Mark every student before saving." };
  return { ok: true, marks: normalized };
}

export function sameDailyMarks(left: DailyMark[], right: DailyMark[]): boolean {
  if (left.length !== right.length) return false;
  const rightById = new Map(right.map((mark) => [mark.learnerId, mark]));
  return left.every((mark) => {
    const other = rightById.get(mark.learnerId);
    return Boolean(other && other.status === mark.status && (other.reasonCode ?? null) === (mark.reasonCode ?? null));
  });
}

/// currentRevision is 0 when the class has no sheet yet.
/// apply: this save is the next one. stale: a newer sheet is already stored.
export function dailySaveDecision(currentRevision: number, baseRevision: number): "apply" | "stale" {
  if (!Number.isInteger(currentRevision) || currentRevision < 0) return "stale";
  if (!Number.isInteger(baseRevision) || baseRevision < 0) return "stale";
  if (baseRevision !== currentRevision) return "stale";
  return "apply";
}
