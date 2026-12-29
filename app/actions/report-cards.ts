"use server";

import { redirect } from "next/navigation";
import { getActor } from "@/lib/auth/actor";
import { canOpenReportCards, homeForRole } from "@/lib/auth/permissions";
import { saveReportCard, type ReportCardSaveInput } from "@/lib/data/report-cards";

export type FormState = { error?: string };

async function staff() {
  const actor = await getActor();
  if (!actor) redirect("/");
  if (!canOpenReportCards(actor)) redirect(homeForRole(actor.role));
  return actor;
}

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "");
}

export async function saveReportCardAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await staff();
  const sectionId = field(formData, "sectionId");
  const learnerId = field(formData, "learnerId");
  const offeringIds = formData.getAll("offeringId").map((value) => String(value));
  const input: ReportCardSaveInput = {
    sectionId,
    learnerId,
    term1Attendance: field(formData, "term1Attendance"),
    term2Attendance: field(formData, "term2Attendance"),
    term1Attitude: field(formData, "term1Attitude"),
    term2Attitude: field(formData, "term2Attitude"),
    term1Comments: field(formData, "term1Comments"),
    term2Comments: field(formData, "term2Comments"),
    extracurricular: field(formData, "extracurricular"),
    marks: offeringIds.map((offeringId) => ({
      offeringId,
      term1Mark: field(formData, `term1-${offeringId}`),
      term2Mark: field(formData, `term2-${offeringId}`),
    })),
  };
  const result = await saveReportCard(actor, input);
  if (!result.ok) return { error: result.message };
  redirect(`/report-cards/${sectionId}/${learnerId}`);
}
