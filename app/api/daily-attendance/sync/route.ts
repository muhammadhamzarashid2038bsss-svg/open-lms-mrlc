import { loadActor } from "@/lib/auth/load-actor";
import { readSessionUserId } from "@/lib/auth/session";
import { saveDailyAttendance } from "@/lib/data/daily-attendance";
import { healthResponse, syncPostAllowed } from "@/lib/http/sync";
import { toResponse } from "@/lib/http/records";

// Daily class sheet upload. Same cookie and same-origin check as session attendance.
export async function POST(request: Request) {
  if (!syncPostAllowed(request)) {
    return toResponse({ status: 403, body: { error: "This page cannot send marks." } });
  }
  const userId = await readSessionUserId();
  if (!userId) return toResponse(healthResponse("anonymous"));
  const actor = await loadActor(userId);
  if (!actor) return toResponse(healthResponse("disabled"));
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return toResponse({ status: 400, body: { error: "Invalid body." } });
  }
  if (!body || typeof body !== "object") return toResponse({ status: 400, body: { error: "Invalid body." } });
  const input = body as Record<string, unknown>;
  if (
    typeof input.sectionId !== "string" ||
    typeof input.takenOn !== "string" ||
    typeof input.clientSaveId !== "string" ||
    typeof input.baseRevision !== "number" ||
    typeof input.localDeviceId !== "string"
  ) {
    return toResponse({ status: 400, body: { error: "Invalid body." } });
  }
  const result = await saveDailyAttendance(actor, {
    sectionId: input.sectionId,
    takenOn: input.takenOn,
    baseRevision: input.baseRevision,
    clientSaveId: input.clientSaveId,
    marks: input.marks,
    createdOffline: true,
    localDeviceId: input.localDeviceId,
  });
  if (!result.ok) {
    const status = result.code === "forbidden" ? 403 : result.code === "stale" ? 409 : result.code === "unavailable" ? 503 : 400;
    return toResponse({ status, body: { error: result.message, code: result.code, revision: result.revision ?? null } });
  }
  return toResponse({ status: 200, body: { outcome: result.outcome, revision: result.revision, takenOn: result.takenOn } });
}
