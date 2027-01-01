// Registration details for the MRLC copy. One family row is shared by siblings.
// A student already added on the Classes page is reused. A new student created
// here is enrolled in the chosen class so the class list stays complete.
// Identity numbers are returned only to director and admin screens, and those
// screens hide the numbers until someone clicks Show.

import { randomBytes, randomInt } from "node:crypto";
import type { AgeBand, Gender } from "../../generated/prisma/client";
import { canManageRegistration, canOpenStudentRegistration, type Actor } from "../auth/permissions";
import { hashSecret } from "../auth/password";
import { prisma } from "../db";
import { writeAuditEvent } from "./audit";
import { moveStudentToClass } from "./class-setup";
import { enrolLearner } from "./learner-groups";
import { sectionForStudentRoster } from "./class-roster-access";

type Db = typeof prisma;

const GENDERS: Gender[] = ["FEMALE", "MALE", "NONBINARY", "PREFER_NOT_TO_SAY"];

export type FamilyFields = {
  fatherName: string;
  fatherAge: string;
  fatherNationality: string;
  fatherTribe: string;
  fatherPhone: string;
  fatherEmail: string;
  motherName: string;
  motherAge: string;
  motherNationality: string;
  motherTribe: string;
  motherPhone: string;
  motherEmail: string;
  homeAddress: string;
};

export type RegistrationInput = FamilyFields & {
  registrationId?: string;
  learnerId?: string;
  familyId?: string;
  displayName: string;
  sectionId: string;
  gender: string;
  dateOfBirth: string;
  placeOfBirth: string;
  nationality: string;
  spokenDialect: string;
  siblingCount: string;
  myanmarLevel: string;
  arrivedInMalaysiaOn: string;
  previousStudyPlace: string;
  previousStudyDuration: string;
  unhcrNumber: string;
  passportNumber: string;
  communityCardNumber: string;
};

export type RegistrationListItem = {
  id: string;
  learnerId: string;
  displayName: string;
  className: string;
  familyId: string;
  siblingNames: string[];
};

export type UnregisteredStudent = {
  learnerId: string;
  displayName: string;
  className: string;
  sectionId: string;
};

export type RegistrationDetail = RegistrationInput & {
  id: string;
  learnerId: string;
  familyId: string;
  className: string;
  ageYears: number | null;
};

export type RegistrationChoices = {
  classes: { id: string; name: string; centreName: string }[];
  families: { id: string; label: string }[];
  students: { learnerId: string; displayName: string; sectionId: string; className: string }[];
};

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function parseOptionalInt(value: string, label: string): { ok: true; value: number | null } | { ok: false; message: string } {
  const trimmed = value.trim();
  if (trimmed.length === 0) return { ok: true, value: null };
  if (!/^\d{1,3}$/.test(trimmed)) return { ok: false, message: `${label} must be a whole number.` };
  return { ok: true, value: Number(trimmed) };
}

function parseOptionalDate(value: string, label: string): { ok: true; value: Date | null } | { ok: false; message: string } {
  const trimmed = value.trim();
  if (trimmed.length === 0) return { ok: true, value: null };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return { ok: false, message: `${label} must be a date.` };
  const date = new Date(`${trimmed}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return { ok: false, message: `${label} must be a date.` };
  return { ok: true, value: date };
}

function dayText(value: Date | null): string {
  return value ? value.toISOString().slice(0, 10) : "";
}

export function ageFromBirthDate(dateOfBirth: Date, today = new Date()): number {
  let age = today.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const monthDiff = today.getUTCMonth() - dateOfBirth.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getUTCDate() < dateOfBirth.getUTCDate())) age -= 1;
  return age;
}

function ageBandFromYears(age: number | null): AgeBand {
  if (age === null) return "AGE_9_11";
  if (age < 6) return "UNDER_6";
  if (age <= 8) return "AGE_6_8";
  if (age <= 11) return "AGE_9_11";
  if (age <= 14) return "AGE_12_14";
  if (age <= 17) return "AGE_15_17";
  if (age <= 24) return "AGE_18_24";
  return "AGE_25_PLUS";
}

function familyData(input: FamilyFields) {
  const fatherAge = parseOptionalInt(input.fatherAge, "Father's age");
  if (!fatherAge.ok) return fatherAge;
  const motherAge = parseOptionalInt(input.motherAge, "Mother's age");
  if (!motherAge.ok) return motherAge;
  return {
    ok: true as const,
    data: {
      fatherName: blankToNull(input.fatherName),
      fatherAge: fatherAge.value,
      fatherNationality: blankToNull(input.fatherNationality),
      fatherTribe: blankToNull(input.fatherTribe),
      fatherPhone: blankToNull(input.fatherPhone),
      fatherEmail: blankToNull(input.fatherEmail),
      motherName: blankToNull(input.motherName),
      motherAge: motherAge.value,
      motherNationality: blankToNull(input.motherNationality),
      motherTribe: blankToNull(input.motherTribe),
      motherPhone: blankToNull(input.motherPhone),
      motherEmail: blankToNull(input.motherEmail),
      homeAddress: blankToNull(input.homeAddress),
    },
  };
}

function familyLabel(family: { fatherName: string | null; motherName: string | null; students: { learner: { displayName: string } }[] }): string {
  const parents = [family.fatherName, family.motherName].filter(Boolean).join(" and ");
  const children = family.students.map((row) => row.learner.displayName).join(", ");
  if (parents && children) return `${parents} (${children})`;
  if (parents) return parents;
  if (children) return `Family of ${children}`;
  return "Family record";
}

async function managedSection(actor: Actor, sectionId: string, db: Db) {
  const section = await db.section.findUnique({
    where: { id: sectionId },
    select: { id: true, name: true, centerId: true },
  });
  if (!section) return null;
  if (canManageRegistration(actor, section.centerId)) return section;
  if (actor.role !== "TEACHER") return null;
  return (await sectionForStudentRoster(actor, sectionId, db)) ? section : null;
}

async function teacherHasRegistrationAccess(actor: Actor, learnerId: string, db: Db): Promise<boolean> {
  if (actor.role !== "TEACHER") return false;
  if (actor.classTeacherSectionIds.length === 0) return false;
  const enrollment = await db.enrollment.findFirst({
    where: {
      learnerId,
      status: "ACTIVE",
      sectionId: { in: actor.classTeacherSectionIds },
      section: { centerId: actor.centerId },
    },
    select: { id: true },
  });
  return Boolean(enrollment);
}

function scopedRegistrationAccess(actor: Actor): boolean {
  return canManageRegistration(actor) || canOpenStudentRegistration(actor);
}

async function activeClass(db: Db, learnerId: string) {
  return db.enrollment.findFirst({
    where: { learnerId, status: "ACTIVE" },
    select: { sectionId: true, section: { select: { name: true } } },
  });
}

async function createStudentForRegistration(
  actor: Actor,
  input: { centerId: string; displayName: string; ageBand: AgeBand },
  db: Db,
): Promise<{ ok: true; learnerId: string; userId: string } | { ok: false; message: string }> {
  // Classes asks for a student code and PIN. Registration only requires a name
  // and class, so this path makes a unique code and a PIN the student can use later.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const learnerCode = `REG-${randomBytes(4).toString("hex").toUpperCase()}`;
    const pin = String(randomInt(0, 10000)).padStart(4, "0");
    try {
      const created = await db.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: { centerId: input.centerId, role: "STUDENT", active: true },
          select: { id: true },
        });
        const profile = await tx.learnerProfile.create({
          data: {
            userId: user.id,
            centerId: input.centerId,
            learnerCode,
            displayName: input.displayName,
            ageBand: input.ageBand,
            pinHash: hashSecret(pin),
          },
          select: { id: true },
        });
        await writeAuditEvent(tx, {
          actor,
          action: "CREATE",
          entityType: "USER",
          entityId: user.id,
          metadata: { source: "registration-student", active: true },
        });
        return { learnerId: profile.id, userId: user.id };
      });
      return { ok: true, ...created };
    } catch {
      continue;
    }
  }
  return { ok: false, message: "The student could not be created. Try again." };
}

export async function listRegistrations(actor: Actor, db: Db = prisma): Promise<RegistrationListItem[] | null> {
  if (!scopedRegistrationAccess(actor)) return null;
  const where =
    actor.role === "ADMIN"
      ? {}
      : actor.role === "CENTER_DIRECTOR"
        ? { centerId: actor.centerId }
        : {
            centerId: actor.centerId,
            learner: {
              enrollments: {
                some: {
                  sectionId: { in: actor.classTeacherSectionIds },
                  status: "ACTIVE" as const,
                },
              },
            },
          };
  const rows = await db.studentRegistration.findMany({
    where,
    select: {
      id: true,
      learnerId: true,
      familyId: true,
      learner: { select: { displayName: true } },
      family: {
        select: {
          students: {
            ...(actor.role === "TEACHER"
              ? {
                  where: {
                    learner: {
                      enrollments: {
                        some: {
                          sectionId: { in: actor.classTeacherSectionIds },
                          status: "ACTIVE" as const,
                        },
                      },
                    },
                  },
                }
              : {}),
            select: { learner: { select: { displayName: true } }, learnerId: true },
          },
        },
      },
    },
    orderBy: { learner: { displayName: "asc" } },
  });
  const items: RegistrationListItem[] = [];
  for (const row of rows) {
    const current = await activeClass(db, row.learnerId);
    items.push({
      id: row.id,
      learnerId: row.learnerId,
      displayName: row.learner.displayName,
      className: current?.section.name ?? "No class",
      familyId: row.familyId,
      siblingNames: row.family.students
        .filter((child) => child.learnerId !== row.learnerId)
        .map((child) => child.learner.displayName),
    });
  }
  return items;
}

export async function listUnregisteredStudents(actor: Actor, db: Db = prisma): Promise<UnregisteredStudent[] | null> {
  if (!scopedRegistrationAccess(actor)) return null;
  const where =
    actor.role === "ADMIN"
      ? {}
      : actor.role === "CENTER_DIRECTOR"
        ? { centerId: actor.centerId }
        : {
            centerId: actor.centerId,
            enrollments: {
              some: {
                sectionId: { in: actor.classTeacherSectionIds },
                status: "ACTIVE" as const,
              },
            },
          };
  const rows = await db.learnerProfile.findMany({
    where: {
      ...where,
      registration: null,
      user: { active: true, role: "STUDENT" },
    },
    select: {
      id: true,
      displayName: true,
      enrollments: {
        where: {
          status: "ACTIVE",
          ...(actor.role === "TEACHER" ? { sectionId: { in: actor.classTeacherSectionIds } } : {}),
        },
        select: { sectionId: true, section: { select: { name: true } } },
        take: 1,
      },
    },
    orderBy: { displayName: "asc" },
  });
  return rows.map((row) => ({
    learnerId: row.id,
    displayName: row.displayName,
    sectionId: row.enrollments[0]?.sectionId ?? "",
    className: row.enrollments[0]?.section.name ?? "No class",
  }));
}

export async function registrationChoices(actor: Actor, db: Db = prisma): Promise<RegistrationChoices | null> {
  if (!scopedRegistrationAccess(actor)) return null;
  const sectionFilter =
    actor.role === "ADMIN"
      ? {}
      : actor.role === "CENTER_DIRECTOR"
        ? { centerId: actor.centerId }
        : { centerId: actor.centerId, id: { in: actor.classTeacherSectionIds } };
  const learnerFilter =
    actor.role === "ADMIN"
      ? {}
      : actor.role === "CENTER_DIRECTOR"
        ? { centerId: actor.centerId }
        : {
            centerId: actor.centerId,
            enrollments: {
              some: {
                sectionId: { in: actor.classTeacherSectionIds },
                status: "ACTIVE" as const,
              },
            },
          };
  const ownClassEnrollment = {
    learner: {
      enrollments: {
        some: {
          sectionId: { in: actor.classTeacherSectionIds },
          status: "ACTIVE" as const,
        },
      },
    },
  };
  const [classes, families, students] = await Promise.all([
    db.section.findMany({
      where: sectionFilter,
      select: { id: true, name: true, center: { select: { name: true } } },
      orderBy: [{ center: { name: "asc" } }, { name: "asc" }],
    }),
    db.familyRecord.findMany({
      where:
        actor.role === "TEACHER"
          ? {
              centerId: actor.centerId,
              students: { some: ownClassEnrollment, every: ownClassEnrollment },
            }
          : actor.role === "ADMIN"
            ? {}
            : { centerId: actor.centerId },
      select: {
        id: true,
        fatherName: true,
        motherName: true,
        students: {
          ...(actor.role === "TEACHER" ? { where: ownClassEnrollment } : {}),
          select: { learner: { select: { displayName: true } } },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.learnerProfile.findMany({
      where: { ...learnerFilter, user: { active: true, role: "STUDENT" } },
      select: {
        id: true,
        displayName: true,
        enrollments: {
          where: {
            status: "ACTIVE",
            ...(actor.role === "TEACHER" ? { sectionId: { in: actor.classTeacherSectionIds } } : {}),
          },
          select: { sectionId: true, section: { select: { name: true } } },
          take: 1,
        },
      },
      orderBy: { displayName: "asc" },
    }),
  ]);
  return {
    classes: classes.map((row) => ({ id: row.id, name: row.name, centreName: row.center.name })),
    families: families.map((row) => ({ id: row.id, label: familyLabel(row) })),
    students: students.map((row) => ({
      learnerId: row.id,
      displayName: row.displayName,
      sectionId: row.enrollments[0]?.sectionId ?? "",
      className: row.enrollments[0]?.section.name ?? "No class",
    })),
  };
}

export async function readRegistration(actor: Actor, registrationId: string, db: Db = prisma): Promise<RegistrationDetail | null> {
  const row = await db.studentRegistration.findUnique({
    where: { id: registrationId },
    select: {
      id: true,
      centerId: true,
      learnerId: true,
      familyId: true,
      gender: true,
      dateOfBirth: true,
      placeOfBirth: true,
      nationality: true,
      spokenDialect: true,
      siblingCount: true,
      myanmarLevel: true,
      arrivedInMalaysiaOn: true,
      previousStudyPlace: true,
      previousStudyDuration: true,
      unhcrNumber: true,
      passportNumber: true,
      communityCardNumber: true,
      learner: { select: { displayName: true } },
      family: true,
    },
  });
  if (!row) return null;
  const allowed =
    canManageRegistration(actor, row.centerId) ||
    (actor.centerId === row.centerId && (await teacherHasRegistrationAccess(actor, row.learnerId, db)));
  if (!allowed) return null;
  const current = await activeClass(db, row.learnerId);
  return {
    id: row.id,
    registrationId: row.id,
    learnerId: row.learnerId,
    familyId: row.familyId,
    displayName: row.learner.displayName,
    sectionId: current?.sectionId ?? "",
    className: current?.section.name ?? "No class",
    gender: row.gender ?? "",
    dateOfBirth: dayText(row.dateOfBirth),
    ageYears: row.dateOfBirth ? ageFromBirthDate(row.dateOfBirth) : null,
    placeOfBirth: row.placeOfBirth ?? "",
    nationality: row.nationality ?? "",
    spokenDialect: row.spokenDialect ?? "",
    siblingCount: row.siblingCount === null ? "" : String(row.siblingCount),
    myanmarLevel: row.myanmarLevel ?? "",
    arrivedInMalaysiaOn: dayText(row.arrivedInMalaysiaOn),
    previousStudyPlace: row.previousStudyPlace ?? "",
    previousStudyDuration: row.previousStudyDuration ?? "",
    unhcrNumber: row.unhcrNumber ?? "",
    passportNumber: row.passportNumber ?? "",
    communityCardNumber: row.communityCardNumber ?? "",
    fatherName: row.family.fatherName ?? "",
    fatherAge: row.family.fatherAge === null ? "" : String(row.family.fatherAge),
    fatherNationality: row.family.fatherNationality ?? "",
    fatherTribe: row.family.fatherTribe ?? "",
    fatherPhone: row.family.fatherPhone ?? "",
    fatherEmail: row.family.fatherEmail ?? "",
    motherName: row.family.motherName ?? "",
    motherAge: row.family.motherAge === null ? "" : String(row.family.motherAge),
    motherNationality: row.family.motherNationality ?? "",
    motherTribe: row.family.motherTribe ?? "",
    motherPhone: row.family.motherPhone ?? "",
    motherEmail: row.family.motherEmail ?? "",
    homeAddress: row.family.homeAddress ?? "",
  };
}

export async function saveRegistration(
  actor: Actor,
  input: RegistrationInput,
  db: Db = prisma,
): Promise<{ ok: true; registrationId: string; learnerId: string } | { ok: false; message: string }> {
  if (!scopedRegistrationAccess(actor)) return { ok: false, message: "You cannot open registration." };
  const displayName = input.displayName.trim();
  if (displayName.length < 1) return { ok: false, message: "Enter the student's name." };
  const section = await managedSection(actor, input.sectionId, db);
  if (!section) return { ok: false, message: "Choose a class." };

  const familyParsed = familyData(input);
  if (!familyParsed.ok) return familyParsed;
  const siblingCount = parseOptionalInt(input.siblingCount, "Number of siblings");
  if (!siblingCount.ok) return siblingCount;
  const dateOfBirth = parseOptionalDate(input.dateOfBirth, "Date of birth");
  if (!dateOfBirth.ok) return dateOfBirth;
  const arrived = parseOptionalDate(input.arrivedInMalaysiaOn, "Arrival in Malaysia");
  if (!arrived.ok) return arrived;
  const gender = blankToNull(input.gender);
  if (gender && !GENDERS.includes(gender as Gender)) return { ok: false, message: "Choose a gender from the list." };

  const ageYears = dateOfBirth.value ? ageFromBirthDate(dateOfBirth.value) : null;
  const ageBand = ageBandFromYears(ageYears);

  let existingFamilyId = "";
  if (actor.role === "TEACHER" && input.registrationId) {
    const existing = await db.studentRegistration.findUnique({
      where: { id: input.registrationId },
      select: { id: true, centerId: true, learnerId: true, familyId: true },
    });
    if (
      !existing ||
      existing.centerId !== actor.centerId ||
      !(await teacherHasRegistrationAccess(actor, existing.learnerId, db))
    ) {
      return { ok: false, message: "That registration was not found in your class." };
    }
    if (input.learnerId?.trim() && input.learnerId.trim() !== existing.learnerId) {
      return { ok: false, message: "This registration belongs to a different student." };
    }
    existingFamilyId = existing.familyId;
  }

  const familyIdToCheck = input.familyId?.trim() || existingFamilyId;
  if (actor.role === "TEACHER" && familyIdToCheck) {
    const family = await db.familyRecord.findUnique({
      where: { id: familyIdToCheck },
      select: { id: true, centerId: true, students: { select: { learnerId: true } } },
    });
    if (!family || family.centerId !== section.centerId) {
      return { ok: false, message: "That family record was not found in your class." };
    }
    for (const child of family.students) {
      if (!(await teacherHasRegistrationAccess(actor, child.learnerId, db))) {
        return { ok: false, message: "That family record is shared outside your class and cannot be changed here." };
      }
    }
  }

  let learnerId = input.learnerId?.trim() || "";
  if (learnerId) {
    const learner = await db.learnerProfile.findUnique({
      where: { id: learnerId },
      select: { id: true, centerId: true, registration: { select: { id: true } } },
    });
    if (!learner || learner.centerId !== section.centerId) return { ok: false, message: "That student was not found." };
    if (actor.role === "TEACHER" && !(await teacherHasRegistrationAccess(actor, learnerId, db))) {
      return { ok: false, message: "That student is not in your class." };
    }
    if (!input.registrationId && learner.registration) {
      return { ok: false, message: "This student already has a registration. Open that record instead." };
    }
  } else {
    // Same name in the same class is treated as the student Classes already added.
    const matches = await db.learnerProfile.findMany({
      where: {
        centerId: section.centerId,
        displayName: { equals: displayName, mode: "insensitive" },
        user: { active: true, role: "STUDENT" },
        enrollments: { some: { sectionId: section.id, status: "ACTIVE" } },
      },
      select: { id: true, registration: { select: { id: true } } },
    });
    if (matches.length > 1) {
      return { ok: false, message: "More than one student in this class has that name. Choose the student from the list." };
    }
    if (matches.length === 1) {
      if (!input.registrationId && matches[0]?.registration) {
        return { ok: false, message: "This student already has a registration. Open that record instead." };
      }
      learnerId = matches[0]?.id ?? "";
    }
  }

  if (!learnerId) {
    const created = await createStudentForRegistration(actor, { centerId: section.centerId, displayName, ageBand }, db);
    if (!created.ok) return created;
    learnerId = created.learnerId;
    const enrolled = await enrolLearner(actor, section.id, learnerId, db);
    if (!enrolled.ok) return enrolled;
  } else {
    const current = await activeClass(db, learnerId);
    if (!current) {
      const enrolled = await enrolLearner(actor, section.id, learnerId, db);
      if (!enrolled.ok) return enrolled;
    } else if (current.sectionId !== section.id) {
      if (actor.role === "TEACHER") return { ok: false, message: "You can only register students in your own class." };
      const moved = await moveStudentToClass(actor, { learnerId, toSectionId: section.id }, db);
      if (!moved.ok) return moved;
    }
    await db.learnerProfile.update({
      where: { id: learnerId },
      data: { displayName, ...(dateOfBirth.value ? { ageBand } : {}) },
    });
  }

  let familyId = input.familyId?.trim() || "";
  if (familyId) {
    const family = await db.familyRecord.findUnique({
      where: { id: familyId },
      select: {
        id: true,
        centerId: true,
        students: { select: { learnerId: true } },
      },
    });
    if (!family || family.centerId !== section.centerId) return { ok: false, message: "That family record was not found." };
    if (actor.role === "TEACHER") {
      for (const child of family.students) {
        if (!(await teacherHasRegistrationAccess(actor, child.learnerId, db))) {
          return { ok: false, message: "That family record is not available for your class." };
        }
      }
    }
    await db.familyRecord.update({ where: { id: familyId }, data: familyParsed.data });
  } else if (input.registrationId) {
    const existing = await db.studentRegistration.findUnique({
      where: { id: input.registrationId },
      select: { familyId: true, centerId: true },
    });
    if (!existing || existing.centerId !== section.centerId) return { ok: false, message: "That registration was not found." };
    familyId = existing.familyId;
    await db.familyRecord.update({ where: { id: familyId }, data: familyParsed.data });
  } else {
    const family = await db.familyRecord.create({
      data: { centerId: section.centerId, ...familyParsed.data },
      select: { id: true },
    });
    familyId = family.id;
  }

  const studentData = {
    familyId,
    gender: (gender as Gender | null) ?? null,
    dateOfBirth: dateOfBirth.value,
    placeOfBirth: blankToNull(input.placeOfBirth),
    nationality: blankToNull(input.nationality),
    spokenDialect: blankToNull(input.spokenDialect),
    siblingCount: siblingCount.value,
    myanmarLevel: blankToNull(input.myanmarLevel),
    arrivedInMalaysiaOn: arrived.value,
    previousStudyPlace: blankToNull(input.previousStudyPlace),
    previousStudyDuration: blankToNull(input.previousStudyDuration),
    unhcrNumber: blankToNull(input.unhcrNumber),
    passportNumber: blankToNull(input.passportNumber),
    communityCardNumber: blankToNull(input.communityCardNumber),
  };

  try {
    if (input.registrationId) {
      const existing = await db.studentRegistration.findUnique({
        where: { id: input.registrationId },
        select: { id: true, centerId: true, learnerId: true },
      });
      if (!existing || existing.centerId !== section.centerId) return { ok: false, message: "That registration was not found." };
      if (existing.learnerId !== learnerId) return { ok: false, message: "This registration belongs to a different student." };
      if (actor.role === "TEACHER" && !(await teacherHasRegistrationAccess(actor, existing.learnerId, db))) {
        return { ok: false, message: "That registration was not found in your class." };
      }
      await db.studentRegistration.update({ where: { id: existing.id }, data: studentData });
      return { ok: true, registrationId: existing.id, learnerId };
    }
    const already = await db.studentRegistration.findUnique({ where: { learnerId }, select: { id: true } });
    if (already) return { ok: false, message: "This student already has a registration. Open that record instead." };
    const created = await db.studentRegistration.create({
      data: { centerId: section.centerId, learnerId, ...studentData },
      select: { id: true },
    });
    return { ok: true, registrationId: created.id, learnerId };
  } catch {
    return { ok: false, message: "The registration could not be saved. Check the details and try again." };
  }
}
