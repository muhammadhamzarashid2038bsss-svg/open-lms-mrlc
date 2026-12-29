// Sends daily class sheets that are waiting on this phone.
// The health route must answer first. navigator.onLine is not enough.
// A stale older sheet is left on the phone as not pending only after the
// server says a newer sheet is already stored. The newer marks stay.

import type { AccountRef } from "@/lib/device/offline-decisions";
import {
  markLocalDailySheetSynced,
  readLocalDailySheet,
  readPendingDailySheets,
  rebaseLocalDailySheet,
  type LocalDailySheet,
} from "@/lib/device/local-daily-attendance";
import { SYNC_HEALTH_PATH } from "@/lib/sync/run";

export const DAILY_SYNC_PATH = "/api/daily-attendance/sync";

export type DailySyncResult = {
  sent: number;
  stale: number;
  waiting: number;
  message: string;
};

async function healthOk(): Promise<boolean> {
  try {
    const response = await fetch(SYNC_HEALTH_PATH, { method: "GET", credentials: "same-origin", cache: "no-store" });
    return response.ok;
  } catch {
    return false;
  }
}

async function sendSheet(sheet: LocalDailySheet): Promise<"accepted" | "stale" | "retry"> {
  try {
    const response = await fetch(DAILY_SYNC_PATH, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        localDeviceId: sheet.localDeviceId,
        clientSaveId: sheet.clientSaveId,
        sectionId: sheet.sectionId,
        takenOn: sheet.takenOn,
        baseRevision: sheet.baseRevision,
        marks: sheet.marks,
      }),
    });
    const body = (await response.json()) as { outcome?: string; code?: string; revision?: number };
    if (response.ok && (body.outcome === "accepted" || body.outcome === "already_accepted")) return "accepted";
    if (body.code === "stale") return "stale";
    return "retry";
  } catch {
    return "retry";
  }
}

export async function syncDailyAttendance(factory: IDBFactory, owner: AccountRef): Promise<DailySyncResult> {
  const pending = await readPendingDailySheets(factory, owner);
  if (pending.length === 0) return { sent: 0, stale: 0, waiting: 0, message: "All attendance sent." };
  if (!(await healthOk())) {
    return { sent: 0, stale: 0, waiting: pending.length, message: "Attendance is waiting to send." };
  }
  let sent = 0;
  let stale = 0;
  for (let pass = 0; pass < 4; pass += 1) {
    const batch = pass === 0 ? pending : await readPendingDailySheets(factory, owner);
    if (batch.length === 0) break;
    let progressed = false;
    for (const sheet of batch) {
      const outcome = await sendSheet(sheet);
      if (outcome === "accepted") {
        const latest = await readLocalDailySheet(factory, owner, sheet.sectionId, sheet.takenOn);
        const nextRevision = sheet.baseRevision + 1;
        if (latest && latest.clientSaveId !== sheet.clientSaveId) {
          // A newer save replaced this row while the older one was in flight.
          // Keep the newer sheet pending and send it against the revision just stored.
          await rebaseLocalDailySheet(factory, owner, sheet.sectionId, sheet.takenOn, nextRevision);
        } else {
          await markLocalDailySheetSynced(factory, owner, sheet.sectionId, sheet.takenOn, nextRevision);
        }
        sent += 1;
        progressed = true;
      } else if (outcome === "stale") {
        // Keep the local marks for the teacher to see, but stop retrying a save
        // the server has already replaced with a newer sheet.
        await markLocalDailySheetSynced(factory, owner, sheet.sectionId, sheet.takenOn, sheet.baseRevision);
        stale += 1;
        progressed = true;
      }
    }
    if (!progressed) break;
  }
  const waiting = (await readPendingDailySheets(factory, owner)).length;
  if (stale > 0) {
    return { sent, stale, waiting, message: "A newer attendance sheet is already saved. This older save was not applied." };
  }
  if (waiting > 0) return { sent, stale, waiting, message: "Attendance is waiting to send." };
  return { sent, stale, waiting, message: "All attendance sent." };
}
