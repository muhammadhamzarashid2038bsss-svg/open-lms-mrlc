"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ATTENDANCE_STATUSES, statusLabel, type AttendanceStatusName } from "@/lib/lms/attendance";
import { draftsForSheet, newClientSaveId, type DailyDraft, type DailyMark } from "@/lib/lms/daily-attendance";
import {
  draftsFromLocalOrServer,
  readLocalDailySheet,
  saveLocalDailySheet,
} from "@/lib/device/local-daily-attendance";
import { syncDailyAttendance } from "@/lib/sync/daily-attendance";
import type { AccountRef } from "@/lib/device/offline-decisions";

export function DailyAttendanceSheet({
  owner,
  sectionId,
  takenOn,
  revision,
  saved,
  learners,
}: {
  owner: AccountRef;
  sectionId: string;
  takenOn: string;
  revision: number;
  saved: boolean;
  learners: DailyDraft[];
}) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<DailyDraft[]>(learners);
  const [baseRevision, setBaseRevision] = useState(revision);
  const [message, setMessage] = useState<string | null>(saved ? "Today's saved marks are shown." : "Everyone starts as Present. Change only the exceptions.");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let stop = false;
    async function load() {
      const factory = globalThis.indexedDB;
      if (!factory) return;
      const local = await readLocalDailySheet(factory, owner, sectionId, takenOn);
      if (stop) return;
      const serverMarks: DailyMark[] | null = saved
        ? learners.map((learner) => ({ learnerId: learner.id, status: learner.status, reasonCode: learner.reasonCode }))
        : null;
      setDrafts(draftsFromLocalOrServer(learners, serverMarks, revision, local));
      if (local?.pending) setBaseRevision(local.baseRevision);
      const sync = await syncDailyAttendance(factory, owner);
      if (stop) return;
      if (sync.stale > 0) {
        setMessage(sync.message);
        router.refresh();
      } else if (sync.waiting > 0) {
        setMessage(sync.message);
      }
    }
    void load();
    const onOnline = () => {
      const factory = globalThis.indexedDB;
      if (factory) void syncDailyAttendance(factory, owner);
    };
    window.addEventListener("online", onOnline);
    return () => {
      stop = true;
      window.removeEventListener("online", onOnline);
    };
  }, [learners, owner, revision, saved, sectionId, takenOn]);

  function setStatus(learnerId: string, status: AttendanceStatusName) {
    setDrafts((current) =>
      current.map((draft) => (draft.id === learnerId ? { ...draft, status, reasonCode: null } : draft)),
    );
  }

  async function onSave() {
    setSaving(true);
    try {
      const marks: DailyMark[] = drafts.map((draft) => ({
        learnerId: draft.id,
        status: draft.status,
        reasonCode: draft.reasonCode,
      }));
      const clientSaveId = newClientSaveId();
      const factory = globalThis.indexedDB;
      if (!factory) {
        setMessage("Local attendance saving is unavailable on this phone. The marks were not stored.");
        return;
      }
      const stored = await saveLocalDailySheet({
        factory,
        owner,
        sectionId,
        takenOn,
        baseRevision,
        clientSaveId,
        marks,
        savedAt: new Date(),
      });
      if (!stored.ok) {
        setMessage(stored.message);
        return;
      }
      setDrafts(draftsForSheet(learners, stored.sheet.marks));
      const sync = await syncDailyAttendance(factory, owner);
      if (sync.waiting === 0 && sync.stale === 0) {
        setBaseRevision(baseRevision + 1);
        setMessage("Saved.");
      } else {
        setMessage(sync.message);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {message ? <p className="text-base">{message}</p> : null}
      <ul className="flex flex-col gap-3">
        {drafts.map((learner) => (
          <li key={learner.id} className="rounded-xl border border-ink/15 p-3">
            <p className="text-lg font-medium">{learner.displayName}</p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ATTENDANCE_STATUSES.map((status) => (
                <button
                  key={status}
                  type="button"
                  className={`min-h-11 rounded-lg border px-2 text-sm font-medium ${
                    learner.status === status ? "border-ink bg-ink text-page" : "border-ink/20 bg-transparent"
                  }`}
                  onClick={() => setStatus(learner.id, status)}
                >
                  {statusLabel(status)}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="inline-flex min-h-14 items-center justify-center rounded-xl bg-ink px-4 py-3 text-lg font-semibold text-page"
        disabled={saving || drafts.length === 0}
        onClick={() => void onSave()}
      >
        {saving ? "Saving…" : "Save attendance"}
      </button>
    </div>
  );
}
