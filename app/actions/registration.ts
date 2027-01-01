"use server";

import { redirect } from "next/navigation";
import { getActor } from "@/lib/auth/actor";
import { canOpenStudentRegistration, homeForRole } from "@/lib/auth/permissions";
import { saveRegistration, type RegistrationInput } from "@/lib/data/registration";

export type FormState = { error?: string };

async function manager() {
  const actor = await getActor();
  if (!actor) redirect("/");
  if (!canOpenStudentRegistration(actor)) redirect(homeForRole(actor.role));
  return actor;
}

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "");
}

function fromForm(formData: FormData): RegistrationInput {
  return {
    registrationId: field(formData, "registrationId"),
    learnerId: field(formData, "learnerId"),
    familyId: field(formData, "familyId"),
    displayName: field(formData, "displayName"),
    sectionId: field(formData, "sectionId"),
    gender: field(formData, "gender"),
    dateOfBirth: field(formData, "dateOfBirth"),
    placeOfBirth: field(formData, "placeOfBirth"),
    nationality: field(formData, "nationality"),
    spokenDialect: field(formData, "spokenDialect"),
    siblingCount: field(formData, "siblingCount"),
    myanmarLevel: field(formData, "myanmarLevel"),
    arrivedInMalaysiaOn: field(formData, "arrivedInMalaysiaOn"),
    previousStudyPlace: field(formData, "previousStudyPlace"),
    previousStudyDuration: field(formData, "previousStudyDuration"),
    unhcrNumber: field(formData, "unhcrNumber"),
    passportNumber: field(formData, "passportNumber"),
    communityCardNumber: field(formData, "communityCardNumber"),
    fatherName: field(formData, "fatherName"),
    fatherAge: field(formData, "fatherAge"),
    fatherNationality: field(formData, "fatherNationality"),
    fatherTribe: field(formData, "fatherTribe"),
    fatherPhone: field(formData, "fatherPhone"),
    fatherEmail: field(formData, "fatherEmail"),
    motherName: field(formData, "motherName"),
    motherAge: field(formData, "motherAge"),
    motherNationality: field(formData, "motherNationality"),
    motherTribe: field(formData, "motherTribe"),
    motherPhone: field(formData, "motherPhone"),
    motherEmail: field(formData, "motherEmail"),
    homeAddress: field(formData, "homeAddress"),
  };
}

export async function saveRegistrationAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await manager();
  const result = await saveRegistration(actor, fromForm(formData));
  if (!result.ok) return { error: result.message };
  redirect(`/registration/${result.registrationId}`);
}
