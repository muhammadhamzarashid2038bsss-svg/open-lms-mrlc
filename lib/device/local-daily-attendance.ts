// Daily class sheets kept on the phone. IndexedDB is not encrypted.
// One row is one class on one centre day. Saving again replaces that row.
// The phone keeps the revision it saw, so a late sync can be refused if a
// newer sheet is already on the server.

import type { AccountRef } from "./offline-decisions";
import { closeWorkingDatabase, localRequest, openWorkingDatabase, runLocalTransaction } from "./local-db";
import {
  draftsForSheet,
  isClientSaveId,
  type DailyDraft,
  type DailyLearner,
  type DailyMark,
} from "@/lib/lms/daily-attendance";
import { isUuid } from "@/lib/lms/timetable";

const DEVICE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type LocalDailySheet = {
  id: string;
  centerId: string;
  userId: string;
  localDeviceId: string;
  sectionId: string;
  takenOn: string;
  baseRevision: number;
  revision: number;
  clientSaveId: string;
  marks: DailyMark[];
  pending: boolean;
  savedAt: string;
};

function sheetId(owner: AccountRef, sectionId: string, takenOn: string): string {
  return `${owner.centerId}:${owner.userId}:${sectionId}:${takenOn}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseSheet(value: unknown): LocalDailySheet | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== "string" || typeof value.centerId !== "string" || typeof value.userId !== "string") return null;
  if (typeof value.localDeviceId !== "string" || !DEVICE_ID.test(value.localDeviceId)) return null;
  if (typeof value.sectionId !== "string" || !isUuid(value.sectionId)) return null;
  if (typeof value.takenOn !== "string" || typeof value.clientSaveId !== "string" || !isClientSaveId(value.clientSaveId)) {
    return null;
  }
  if (typeof value.baseRevision !== "number" || typeof value.revision !== "number") return null;
  if (typeof value.pending !== "boolean" || typeof value.savedAt !== "string") return null;
  if (!Array.isArray(value.marks)) return null;
  const marks: DailyMark[] = [];
  for (const row of value.marks) {
    if (!isRecord(row) || typeof row.learnerId !== "string") return null;
    if (row.status !== "PRESENT" && row.status !== "ABSENT" && row.status !== "LATE" && row.status !== "EXCUSED") return null;
    const reasonCode = row.reasonCode === null || typeof row.reasonCode === "string" ? (row.reasonCode as DailyMark["reasonCode"]) : null;
    marks.push({ learnerId: row.learnerId, status: row.status, reasonCode: reasonCode ?? null });
  }
  return {
    id: value.id,
    centerId: value.centerId,
    userId: value.userId,
    localDeviceId: value.localDeviceId.toLowerCase(),
    sectionId: value.sectionId,
    takenOn: value.takenOn,
    baseRevision: value.baseRevision,
    revision: value.revision,
    clientSaveId: value.clientSaveId,
    marks,
    pending: value.pending,
    savedAt: value.savedAt,
  };
}

async function deviceIdFor(factory: IDBFactory): Promise<string | null> {
  const opened = await openWorkingDatabase(factory);
  if (!opened.ok) return null;
  try {
    const existing = await runLocalTransaction(opened.db, ["meta"], "readonly", (tx) =>
      localRequest(tx.objectStore("meta").get("device")),
    );
    if (isRecord(existing) && existing.key === "device" && typeof existing.localDeviceId === "string" && DEVICE_ID.test(existing.localDeviceId)) {
      return existing.localDeviceId.toLowerCase();
    }
    const created = crypto.randomUUID();
    await runLocalTransaction(opened.db, ["meta"], "readwrite", (tx) =>
      localRequest(tx.objectStore("meta").put({ key: "device", localDeviceId: created })).then(() => undefined),
    );
    return created;
  } finally {
    closeWorkingDatabase(opened.db);
  }
}

export async function readLocalDailySheet(
  factory: IDBFactory,
  owner: AccountRef,
  sectionId: string,
  takenOn: string,
): Promise<LocalDailySheet | null> {
  const opened = await openWorkingDatabase(factory);
  if (!opened.ok) return null;
  try {
    const raw = await runLocalTransaction(opened.db, ["dailySheets"], "readonly", (tx) =>
      localRequest(tx.objectStore("dailySheets").get(sheetId(owner, sectionId, takenOn))),
    );
    const sheet = parseSheet(raw);
    if (!sheet || sheet.centerId !== owner.centerId || sheet.userId !== owner.userId) return null;
    return sheet;
  } finally {
    closeWorkingDatabase(opened.db);
  }
}

export async function readPendingDailySheets(factory: IDBFactory, owner: AccountRef): Promise<LocalDailySheet[]> {
  const opened = await openWorkingDatabase(factory);
  if (!opened.ok) return [];
  try {
    const rows = await runLocalTransaction(opened.db, ["dailySheets"], "readonly", (tx) =>
      localRequest(tx.objectStore("dailySheets").index("byOwner").getAll([owner.centerId, owner.userId])),
    );
    return (Array.isArray(rows) ? rows : [])
      .map(parseSheet)
      .filter((sheet): sheet is LocalDailySheet => Boolean(sheet && sheet.pending));
  } finally {
    closeWorkingDatabase(opened.db);
  }
}

export async function saveLocalDailySheet(input: {
  factory: IDBFactory;
  owner: AccountRef;
  sectionId: string;
  takenOn: string;
  baseRevision: number;
  clientSaveId: string;
  marks: DailyMark[];
  savedAt: Date;
}): Promise<{ ok: true; sheet: LocalDailySheet } | { ok: false; message: string }> {
  const localDeviceId = await deviceIdFor(input.factory);
  if (!localDeviceId) {
    return { ok: false, message: "Local attendance saving is unavailable on this phone. The marks were not stored." };
  }
  const sheet: LocalDailySheet = {
    id: sheetId(input.owner, input.sectionId, input.takenOn),
    centerId: input.owner.centerId,
    userId: input.owner.userId,
    localDeviceId,
    sectionId: input.sectionId,
    takenOn: input.takenOn,
    baseRevision: input.baseRevision,
    revision: input.baseRevision,
    clientSaveId: input.clientSaveId,
    marks: input.marks,
    pending: true,
    savedAt: input.savedAt.toISOString(),
  };
  const opened = await openWorkingDatabase(input.factory);
  if (!opened.ok) {
    return { ok: false, message: "Local attendance saving is unavailable on this phone. The marks were not stored." };
  }
  try {
    await runLocalTransaction(opened.db, ["dailySheets"], "readwrite", (tx) =>
      localRequest(tx.objectStore("dailySheets").put(sheet)).then(() => undefined),
    );
    const readBack = await runLocalTransaction(opened.db, ["dailySheets"], "readonly", (tx) =>
      localRequest(tx.objectStore("dailySheets").get(sheet.id)),
    );
    const stored = parseSheet(readBack);
    if (!stored || stored.clientSaveId !== sheet.clientSaveId) {
      return { ok: false, message: "This phone's saved attendance could not be read. The marks were not stored." };
    }
    return { ok: true, sheet: stored };
  } finally {
    closeWorkingDatabase(opened.db);
  }
}

export async function rebaseLocalDailySheet(
  factory: IDBFactory,
  owner: AccountRef,
  sectionId: string,
  takenOn: string,
  baseRevision: number,
): Promise<void> {
  const current = await readLocalDailySheet(factory, owner, sectionId, takenOn);
  if (!current) return;
  const opened = await openWorkingDatabase(factory);
  if (!opened.ok) return;
  try {
    await runLocalTransaction(opened.db, ["dailySheets"], "readwrite", (tx) =>
      localRequest(
        tx.objectStore("dailySheets").put({
          ...current,
          pending: true,
          baseRevision,
          revision: baseRevision,
        }),
      ).then(() => undefined),
    );
  } finally {
    closeWorkingDatabase(opened.db);
  }
}

export async function markLocalDailySheetSynced(
  factory: IDBFactory,
  owner: AccountRef,
  sectionId: string,
  takenOn: string,
  revision: number,
): Promise<void> {
  const current = await readLocalDailySheet(factory, owner, sectionId, takenOn);
  if (!current) return;
  const opened = await openWorkingDatabase(factory);
  if (!opened.ok) return;
  try {
    await runLocalTransaction(opened.db, ["dailySheets"], "readwrite", (tx) =>
      localRequest(
        tx.objectStore("dailySheets").put({
          ...current,
          pending: false,
          revision,
          baseRevision: revision,
        }),
      ).then(() => undefined),
    );
  } finally {
    closeWorkingDatabase(opened.db);
  }
}

/// Reopening uses the phone sheet when it is still waiting to send, or when
/// it is at least as new as the server. Otherwise the server marks win.
export function draftsFromLocalOrServer(
  learners: DailyLearner[],
  serverMarks: DailyMark[] | null,
  serverRevision: number,
  local: LocalDailySheet | null,
): DailyDraft[] {
  if (local && (local.pending || local.revision >= serverRevision)) {
    return draftsForSheet(learners, local.marks);
  }
  return draftsForSheet(learners, serverMarks);
}
