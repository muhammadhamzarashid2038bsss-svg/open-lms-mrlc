"use server";

import { redirect } from "next/navigation";
import { getActor } from "@/lib/auth/actor";
import { homeForRole } from "@/lib/auth/permissions";
import {
  addClassSubjects,
  addExistingStudent,
  applyStudentImport,
  assignClassSubjectTeacher,
  createClass,
  createStudentAccount,
  createTeacherAccount,
  moveStudentToClass,
  previewStudentImport,
  reassignClassSubjectTeacher,
  renameClass,
  setClassTeacher,
} from "@/lib/data/class-setup";

export type FormState = { error?: string; preview?: string };

async function manager() {
  const actor = await getActor();
  if (!actor) redirect("/");
  if (actor.role !== "CENTER_DIRECTOR" && actor.role !== "ADMIN") {
    redirect(homeForRole(actor.role));
  }
  return actor;
}

function classPath(sectionId: string): string {
  return `/classes/${sectionId}`;
}

export async function createClassAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await manager();
  const result = await createClass(actor, {
    name: String(formData.get("name") ?? ""),
    centerId: String(formData.get("centerId") ?? "") || null,
  });
  if (!result.ok) return { error: result.message };
  redirect(classPath(result.sectionId));
}

export async function createTeacherAccountAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await manager();
  const result = await createTeacherAccount(actor, {
    displayName: String(formData.get("displayName") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!result.ok) return { error: result.message };
  redirect("/classes");
}

export async function renameClassAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await manager();
  const sectionId = String(formData.get("sectionId") ?? "");
  const result = await renameClass(actor, sectionId, String(formData.get("name") ?? ""));
  if (!result.ok) return { error: result.message };
  redirect(classPath(sectionId));
}

export async function setClassTeacherAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await manager();
  const sectionId = String(formData.get("sectionId") ?? "");
  const result = await setClassTeacher(actor, {
    sectionId,
    teacherId: String(formData.get("teacherId") ?? ""),
  });
  if (!result.ok) return { error: result.message };
  redirect(classPath(sectionId));
}

export async function addClassSubjectsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await manager();
  const sectionId = String(formData.get("sectionId") ?? "");
  const ticked = formData.getAll("subject").map((value) => String(value));
  const extra = String(formData.get("extraSubject") ?? "").trim();
  const titles = extra ? [...ticked, extra] : ticked;
  const result = await addClassSubjects(actor, { sectionId, titles });
  if (!result.ok) return { error: result.message };
  redirect(classPath(sectionId));
}

export async function assignSubjectTeacherAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await manager();
  const sectionId = String(formData.get("sectionId") ?? "");
  const result = await assignClassSubjectTeacher(actor, {
    offeringId: String(formData.get("offeringId") ?? ""),
    teacherId: String(formData.get("teacherId") ?? ""),
  });
  if (!result.ok) return { error: result.message };
  redirect(classPath(sectionId));
}

export async function reassignSubjectTeacherAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await manager();
  const sectionId = String(formData.get("sectionId") ?? "");
  const result = await reassignClassSubjectTeacher(actor, {
    assignmentId: String(formData.get("assignmentId") ?? ""),
    incomingTeacherId: String(formData.get("incomingTeacherId") ?? ""),
  });
  if (!result.ok) return { error: result.message };
  redirect(classPath(sectionId));
}

export async function createStudentAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await manager();
  const sectionId = String(formData.get("sectionId") ?? "");
  const result = await createStudentAccount(actor, {
    sectionId,
    displayName: String(formData.get("displayName") ?? ""),
    learnerCode: String(formData.get("learnerCode") ?? ""),
    ageBand: String(formData.get("ageBand") ?? ""),
    pin: String(formData.get("pin") ?? ""),
  });
  if (!result.ok) return { error: result.message };
  redirect(classPath(sectionId));
}

export async function addExistingStudentAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await manager();
  const sectionId = String(formData.get("sectionId") ?? "");
  const learnerId = String(formData.get("learnerId") ?? "");
  const move = String(formData.get("move") ?? "") === "yes";
  const result = move
    ? await moveStudentToClass(actor, { learnerId, toSectionId: sectionId })
    : await addExistingStudent(actor, sectionId, learnerId);
  if (!result.ok) return { error: result.message };
  redirect(classPath(sectionId));
}

export async function previewStudentImportAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await manager();
  const csv = String(formData.get("csv") ?? "");
  const rows = previewStudentImport(csv);
  if (rows.length === 0) return { error: "The file has no student rows." };
  return {
    preview: rows.map((row) => `Line ${row.line}: ${row.displayName} ${row.learnerCode} — ${row.message}`).join("\n"),
  };
}

export async function applyStudentImportAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await manager();
  const sectionId = String(formData.get("sectionId") ?? "");
  if (String(formData.get("confirm") ?? "") !== "yes") {
    return { error: "Confirm the preview before saving." };
  }
  const result = await applyStudentImport(actor, sectionId, String(formData.get("csv") ?? ""));
  if (!result.ok) return { error: result.message };
  redirect(classPath(sectionId));
}
