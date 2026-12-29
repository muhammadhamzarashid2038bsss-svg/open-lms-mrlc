// Report cards for the MRLC copy. The class teacher enters marks out of 100
// for both terms. A blank mark stays blank. Print pages read registration
// details so the cover and student page fill themselves. Photos are not stored.

import type { Gender } from "../../generated/prisma/client";
import { canManageCourse, canOpenReportCards, type Actor } from "../auth/permissions";
import { prisma } from "../db";
import { classPositions, parseMark, termResult, type TermResult } from "../report-card-grades";

type Db = typeof prisma;

export type ReportCardClassItem = {
  id: string;
  name: string;
  centreName: string;
  studentCount: number;
};

export type ReportCardStudentItem = {
  learnerId: string;
  displayName: string;
};

export type ReportCardSubjectMark = {
  offeringId: string;
  title: string;
  term1Mark: number | null;
  term2Mark: number | null;
};

export type ReportCardEditor = {
  sectionId: string;
  className: string;
  centreName: string;
  learnerId: string;
  displayName: string;
  academicYear: number;
  canEdit: boolean;
  subjects: ReportCardSubjectMark[];
  term1Attendance: string;
  term2Attendance: string;
  term1Attitude: string;
  term2Attitude: string;
  term1Comments: string;
  term2Comments: string;
  extracurricular: string;
  term1: TermResult;
  term2: TermResult;
  term1Position: number | null;
  term2Position: number | null;
};

export type ReportCardPrint = ReportCardEditor & {
  dateOfBirth: string;
  unhcrNumber: string;
  classYears: { year: string; className: string }[];
  gender: string;
  nationality: string;
  placeOfBirth: string;
  homeAddress: string;
  siblingCount: string;
  fatherName: string;
  fatherNationality: string;
  fatherUnhcr: string;
  fatherPhone: string;
  fatherEmail: string;
  motherName: string;
  motherNationality: string;
  motherUnhcr: string;
  motherPhone: string;
  motherEmail: string;
};

export type ReportCardSaveInput = {
  sectionId: string;
  learnerId: string;
  term1Attendance: string;
  term2Attendance: string;
  term1Attitude: string;
  term2Attitude: string;
  term1Comments: string;
  term2Comments: string;
  extracurricular: string;
  marks: { offeringId: string; term1Mark: string; term2Mark: string }[];
};

function academicYearNow(): number {
  return new Date().getUTCFullYear();
}

function blankToNull(value: string, max: number): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  return trimmed.slice(0, max);
}

function genderLabel(gender: Gender | null | undefined): string {
  if (gender === "FEMALE") return "Female";
  if (gender === "MALE") return "Male";
  if (gender === "NONBINARY") return "Non-binary";
  if (gender === "PREFER_NOT_TO_SAY") return "Prefer not to say";
  return "";
}

function dayText(value: Date | null | undefined): string {
  return value ? value.toISOString().slice(0, 10) : "";
}

async function currentClassTeacherId(sectionId: string, db: Db): Promise<string | null> {
  const row = await db.classTeacherAssignment.findFirst({
    where: { sectionId, endsOn: null },
    select: { teacherId: true },
  });
  return row?.teacherId ?? null;
}

async function classAccess(
  actor: Actor,
  sectionId: string,
  db: Db,
): Promise<{ id: string; name: string; centerId: string; centreName: string; canEdit: boolean } | null> {
  if (!canOpenReportCards(actor)) return null;
  const section = await db.section.findUnique({
    where: { id: sectionId },
    select: { id: true, name: true, centerId: true, center: { select: { name: true } } },
  });
  if (!section) return null;
  if (actor.role === "ADMIN") {
    return { id: section.id, name: section.name, centerId: section.centerId, centreName: section.center.name, canEdit: true };
  }
  if (actor.centerId !== section.centerId) return null;
  if (actor.role === "CENTER_DIRECTOR") {
    return { id: section.id, name: section.name, centerId: section.centerId, centreName: section.center.name, canEdit: true };
  }
  const classTeacherId = await currentClassTeacherId(section.id, db);
  if (actor.role === "TEACHER" && classTeacherId === actor.id) {
    return { id: section.id, name: section.name, centerId: section.centerId, centreName: section.center.name, canEdit: true };
  }
  return null;
}

export async function listReportCardClasses(actor: Actor, db: Db = prisma): Promise<ReportCardClassItem[] | null> {
  if (!canOpenReportCards(actor)) return null;
  if (actor.role === "TEACHER") {
    const rows = await db.classTeacherAssignment.findMany({
      where: { teacherId: actor.id, endsOn: null, section: { centerId: actor.centerId } },
      select: {
        section: {
          select: {
            id: true,
            name: true,
            center: { select: { name: true } },
            enrollments: { where: { status: "ACTIVE" }, select: { id: true } },
          },
        },
      },
    });
    return rows.map((row) => ({
      id: row.section.id,
      name: row.section.name,
      centreName: row.section.center.name,
      studentCount: row.section.enrollments.length,
    }));
  }
  if (actor.role !== "ADMIN" && actor.role !== "CENTER_DIRECTOR") return null;
  if (actor.role === "CENTER_DIRECTOR" && !canManageCourse(actor, actor.centerId)) return null;
  const rows = await db.section.findMany({
    where: actor.role === "ADMIN" ? {} : { centerId: actor.centerId },
    select: {
      id: true,
      name: true,
      center: { select: { name: true } },
      enrollments: { where: { status: "ACTIVE" }, select: { id: true } },
    },
    orderBy: [{ center: { name: "asc" } }, { name: "asc" }],
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    centreName: row.center.name,
    studentCount: row.enrollments.length,
  }));
}

export async function listReportCardStudents(
  actor: Actor,
  sectionId: string,
  db: Db = prisma,
): Promise<{ className: string; students: ReportCardStudentItem[] } | null> {
  const access = await classAccess(actor, sectionId, db);
  if (!access) return null;
  const enrollments = await db.enrollment.findMany({
    where: { sectionId: access.id, status: "ACTIVE" },
    orderBy: { learner: { displayName: "asc" } },
    select: { learner: { select: { id: true, displayName: true } } },
  });
  return {
    className: access.name,
    students: enrollments.map((row) => ({ learnerId: row.learner.id, displayName: row.learner.displayName })),
  };
}

async function loadClassMarks(sectionId: string, academicYear: number, db: Db) {
  const [offerings, enrollments, cards] = await Promise.all([
    db.courseOffering.findMany({
      where: { sectionId, active: true },
      orderBy: { course: { title: "asc" } },
      select: { id: true, course: { select: { title: true } } },
    }),
    db.enrollment.findMany({
      where: { sectionId, status: "ACTIVE" },
      select: { learnerId: true },
    }),
    db.reportCard.findMany({
      where: { sectionId, academicYear },
      select: {
        learnerId: true,
        marks: { select: { offeringId: true, term1Mark: true, term2Mark: true } },
      },
    }),
  ]);
  return { offerings, learnerIds: enrollments.map((row) => row.learnerId), cards };
}

function marksForLearner(
  offerings: { id: string }[],
  card: { marks: { offeringId: string; term1Mark: number | null; term2Mark: number | null }[] } | undefined,
  term: 1 | 2,
): Array<number | null> {
  return offerings.map((offering) => {
    const row = card?.marks.find((mark) => mark.offeringId === offering.id);
    if (!row) return null;
    return term === 1 ? row.term1Mark : row.term2Mark;
  });
}

async function positionsForClass(sectionId: string, academicYear: number, db: Db) {
  const loaded = await loadClassMarks(sectionId, academicYear, db);
  const byLearner = new Map(loaded.cards.map((card) => [card.learnerId, card]));
  const term1Rows = loaded.learnerIds.map((learnerId) => ({
    learnerId,
    total: termResult(marksForLearner(loaded.offerings, byLearner.get(learnerId), 1)).total,
  }));
  const term2Rows = loaded.learnerIds.map((learnerId) => ({
    learnerId,
    total: termResult(marksForLearner(loaded.offerings, byLearner.get(learnerId), 2)).total,
  }));
  return { loaded, term1: classPositions(term1Rows), term2: classPositions(term2Rows) };
}

export async function readReportCard(
  actor: Actor,
  sectionId: string,
  learnerId: string,
  db: Db = prisma,
): Promise<ReportCardEditor | null> {
  const access = await classAccess(actor, sectionId, db);
  if (!access) return null;
  const enrolled = await db.enrollment.findFirst({
    where: { sectionId: access.id, learnerId, status: "ACTIVE" },
    select: { learner: { select: { id: true, displayName: true } } },
  });
  if (!enrolled) return null;
  const academicYear = academicYearNow();
  const card = await db.reportCard.findUnique({
    where: { learnerId_sectionId_academicYear: { learnerId, sectionId: access.id, academicYear } },
    select: {
      term1Attendance: true,
      term2Attendance: true,
      term1Attitude: true,
      term2Attitude: true,
      term1Comments: true,
      term2Comments: true,
      extracurricular: true,
      marks: { select: { offeringId: true, term1Mark: true, term2Mark: true } },
    },
  });
  const ranked = await positionsForClass(access.id, academicYear, db);
  const subjects = ranked.loaded.offerings.map((offering) => {
    const mark = card?.marks.find((row) => row.offeringId === offering.id);
    return {
      offeringId: offering.id,
      title: offering.course.title,
      term1Mark: mark?.term1Mark ?? null,
      term2Mark: mark?.term2Mark ?? null,
    };
  });
  return {
    sectionId: access.id,
    className: access.name,
    centreName: access.centreName,
    learnerId: enrolled.learner.id,
    displayName: enrolled.learner.displayName,
    academicYear,
    canEdit: access.canEdit,
    subjects,
    term1Attendance: card?.term1Attendance ?? "",
    term2Attendance: card?.term2Attendance ?? "",
    term1Attitude: card?.term1Attitude ?? "",
    term2Attitude: card?.term2Attitude ?? "",
    term1Comments: card?.term1Comments ?? "",
    term2Comments: card?.term2Comments ?? "",
    extracurricular: card?.extracurricular ?? "",
    term1: termResult(subjects.map((row) => row.term1Mark)),
    term2: termResult(subjects.map((row) => row.term2Mark)),
    term1Position: ranked.term1.get(learnerId) ?? null,
    term2Position: ranked.term2.get(learnerId) ?? null,
  };
}

export async function saveReportCard(
  actor: Actor,
  input: ReportCardSaveInput,
  db: Db = prisma,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const access = await classAccess(actor, input.sectionId, db);
  if (!access || !access.canEdit) return { ok: false, message: "You cannot save this report card." };
  const enrolled = await db.enrollment.findFirst({
    where: { sectionId: access.id, learnerId: input.learnerId, status: "ACTIVE" },
    select: { learnerId: true },
  });
  if (!enrolled) return { ok: false, message: "That student is not in this class." };
  const offerings = await db.courseOffering.findMany({
    where: { sectionId: access.id, active: true },
    select: { id: true },
  });
  const offeringIds = new Set(offerings.map((row) => row.id));
  const parsedMarks: { offeringId: string; term1Mark: number | null; term2Mark: number | null }[] = [];
  for (const offering of offerings) {
    const incoming = input.marks.find((row) => row.offeringId === offering.id);
    const term1 = parseMark(incoming?.term1Mark ?? "");
    const term2 = parseMark(incoming?.term2Mark ?? "");
    if (!term1.ok) return term1;
    if (!term2.ok) return term2;
    parsedMarks.push({ offeringId: offering.id, term1Mark: term1.mark, term2Mark: term2.mark });
  }
  for (const row of input.marks) {
    if (!offeringIds.has(row.offeringId)) return { ok: false, message: "That subject is not in this class." };
  }

  const academicYear = academicYearNow();
  await db.$transaction(async (tx) => {
    const card = await tx.reportCard.upsert({
      where: { learnerId_sectionId_academicYear: { learnerId: input.learnerId, sectionId: access.id, academicYear } },
      create: {
        centerId: access.centerId,
        sectionId: access.id,
        learnerId: input.learnerId,
        academicYear,
        term1Attendance: blankToNull(input.term1Attendance, 40),
        term2Attendance: blankToNull(input.term2Attendance, 40),
        term1Attitude: blankToNull(input.term1Attitude, 80),
        term2Attitude: blankToNull(input.term2Attitude, 80),
        term1Comments: blankToNull(input.term1Comments, 1000),
        term2Comments: blankToNull(input.term2Comments, 1000),
        extracurricular: blankToNull(input.extracurricular, 1000),
        recordedById: actor.id,
      },
      update: {
        term1Attendance: blankToNull(input.term1Attendance, 40),
        term2Attendance: blankToNull(input.term2Attendance, 40),
        term1Attitude: blankToNull(input.term1Attitude, 80),
        term2Attitude: blankToNull(input.term2Attitude, 80),
        term1Comments: blankToNull(input.term1Comments, 1000),
        term2Comments: blankToNull(input.term2Comments, 1000),
        extracurricular: blankToNull(input.extracurricular, 1000),
        recordedById: actor.id,
      },
      select: { id: true },
    });
    for (const mark of parsedMarks) {
      await tx.reportCardMark.upsert({
        where: { reportCardId_offeringId: { reportCardId: card.id, offeringId: mark.offeringId } },
        create: {
          reportCardId: card.id,
          offeringId: mark.offeringId,
          term1Mark: mark.term1Mark,
          term2Mark: mark.term2Mark,
        },
        update: { term1Mark: mark.term1Mark, term2Mark: mark.term2Mark },
      });
    }
  });
  return { ok: true };
}

export async function readReportCardPrint(
  actor: Actor,
  sectionId: string,
  learnerId: string,
  db: Db = prisma,
): Promise<ReportCardPrint | null> {
  const editor = await readReportCard(actor, sectionId, learnerId, db);
  if (!editor) return null;
  const [registration, enrollments] = await Promise.all([
    db.studentRegistration.findUnique({
      where: { learnerId },
      select: {
        gender: true,
        dateOfBirth: true,
        placeOfBirth: true,
        nationality: true,
        siblingCount: true,
        unhcrNumber: true,
        family: {
          select: {
            fatherName: true,
            fatherNationality: true,
            fatherPhone: true,
            fatherEmail: true,
            motherName: true,
            motherNationality: true,
            motherPhone: true,
            motherEmail: true,
            homeAddress: true,
          },
        },
      },
    }),
    db.enrollment.findMany({
      where: { learnerId },
      orderBy: { enrolledOn: "asc" },
      select: { enrolledOn: true, section: { select: { name: true } } },
    }),
  ]);
  // Parent UN ID is not on the family record yet. The line stays blank until
  // registration stores it. The student's UN ID prints from registration.
  return {
    ...editor,
    dateOfBirth: dayText(registration?.dateOfBirth),
    unhcrNumber: registration?.unhcrNumber ?? "",
    classYears: enrollments.map((row) => ({
      year: String(row.enrolledOn.getUTCFullYear()),
      className: row.section.name,
    })),
    gender: genderLabel(registration?.gender),
    nationality: registration?.nationality ?? "",
    placeOfBirth: registration?.placeOfBirth ?? "",
    homeAddress: registration?.family.homeAddress ?? "",
    siblingCount: registration?.siblingCount === null || registration?.siblingCount === undefined ? "" : String(registration.siblingCount),
    fatherName: registration?.family.fatherName ?? "",
    fatherNationality: registration?.family.fatherNationality ?? "",
    fatherUnhcr: "",
    fatherPhone: registration?.family.fatherPhone ?? "",
    fatherEmail: registration?.family.fatherEmail ?? "",
    motherName: registration?.family.motherName ?? "",
    motherNationality: registration?.family.motherNationality ?? "",
    motherUnhcr: "",
    motherPhone: registration?.family.motherPhone ?? "",
    motherEmail: registration?.family.motherEmail ?? "",
  };
}
