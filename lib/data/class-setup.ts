// One-page class setup for the MRLC copy.
// Reassignment here ends the old teacher and starts the new one. It does not
// create a handoff report, and it does not give the new teacher the old notes
// or marks. Those stay with the director.

import type { AgeBand, Semester } from "../../generated/prisma/client";
import { canManageCourse, type Actor } from "../auth/permissions";
import { normalizeEmail } from "../auth/login";
import { hashSecret } from "../auth/password";
import { prisma } from "../db";
import { createCourse } from "./courses";
import { createLearnerGroup, enrolLearner, updateLearnerGroup } from "./learner-groups";
import { assignOfferingTeacher, createOffering, endOfferingTeacher } from "./offerings";
import { writeAuditEvent } from "./audit";
import { STANDARD_SUBJECTS } from "../class-setup-subjects";
import { sectionForStudentRoster } from "./class-roster-access";

export { STANDARD_SUBJECTS };

type Db = typeof prisma;

const SUBJECT_CODES: Record<string, string> = {
  English: "ENG",
  Maths: "MATH",
  Science: "SCI",
  Bible: "BIBLE",
  Computer: "COMP",
  Myanmar: "MYAN",
  Literature: "LIT",
  Writing: "WRIT",
  "Social Studies": "SOC",
};

const AGE_BANDS: AgeBand[] = ["UNDER_6", "AGE_6_8", "AGE_9_11", "AGE_12_14", "AGE_15_17", "AGE_18_24", "AGE_25_PLUS"];

export type ClassListItem = {
  id: string;
  name: string;
  centreName: string;
  classTeacherName: string | null;
  studentCount: number;
  subjects: string[];
};

export type ClassTeacherChoice = { id: string; name: string; email: string | null };

export type ClassSubject = {
  offeringId: string;
  title: string;
  teachers: { assignmentId: string; teacherId: string; name: string }[];
};

export type ClassStudent = {
  learnerId: string;
  learnerCode: string;
  displayName: string;
};

export type ClassDetail = {
  id: string;
  name: string;
  centerId: string;
  centreName: string;
  classTeacher: { assignmentId: string; teacherId: string; name: string } | null;
  classTeacherHistory: { name: string; startsOn: string; endsOn: string | null }[];
  subjects: ClassSubject[];
  students: ClassStudent[];
  otherStudents: ClassStudent[];
  teachers: ClassTeacherChoice[];
  unusedSubjects: string[];
};

function todayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function dayText(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function currentYear(): number {
  return new Date().getUTCFullYear();
}

function currentSemester(): Semester {
  return new Date().getUTCMonth() >= 6 ? "SEMESTER_2" : "SEMESTER_1";
}

function subjectCode(title: string): string {
  const known = SUBJECT_CODES[title];
  if (known) return known;
  const compact = title.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  return compact.length >= 2 ? compact : "SUBJ";
}

async function managedClass(actor: Actor, sectionId: string, db: Db) {
  const section = await db.section.findUnique({
    where: { id: sectionId },
    select: { id: true, name: true, centerId: true },
  });
  if (!section || !canManageCourse(actor, section.centerId)) return null;
  return section;
}

export async function listClasses(actor: Actor, db: Db = prisma): Promise<ClassListItem[] | null> {
  if (actor.role !== "ADMIN" && actor.role !== "CENTER_DIRECTOR") return null;
  const rows = await db.section.findMany({
    where: actor.role === "ADMIN" ? {} : { centerId: actor.centerId },
    select: {
      id: true,
      name: true,
      center: { select: { name: true } },
      enrollments: { where: { status: "ACTIVE" }, select: { id: true } },
      offerings: { where: { active: true }, select: { course: { select: { title: true } } } },
      classTeachers: {
        where: { endsOn: null },
        select: { teacher: { select: { displayName: true } } },
        take: 1,
      },
    },
    orderBy: [{ center: { name: "asc" } }, { name: "asc" }],
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    centreName: row.center.name,
    classTeacherName: row.classTeachers[0]?.teacher.displayName ?? null,
    studentCount: row.enrollments.length,
    subjects: row.offerings.map((offering) => offering.course.title),
  }));
}

export async function readClass(actor: Actor, sectionId: string, db: Db = prisma): Promise<ClassDetail | null> {
  const section = await managedClass(actor, sectionId, db);
  if (!section) return null;
  const row = await db.section.findUnique({
    where: { id: section.id },
    select: {
      id: true,
      name: true,
      centerId: true,
      center: { select: { name: true } },
      classTeachers: {
        orderBy: { startsOn: "desc" },
        select: {
          id: true,
          teacherId: true,
          startsOn: true,
          endsOn: true,
          teacher: { select: { displayName: true } },
        },
      },
      offerings: {
        where: { active: true },
        orderBy: { course: { title: "asc" } },
        select: {
          id: true,
          course: { select: { title: true } },
          teachers: {
            where: { endsOn: null, accessClosed: false },
            select: { id: true, teacherId: true, teacher: { select: { displayName: true } } },
          },
        },
      },
      enrollments: {
        where: { status: "ACTIVE" },
        orderBy: { learner: { displayName: "asc" } },
        select: { learner: { select: { id: true, learnerCode: true, displayName: true } } },
      },
    },
  });
  if (!row) return null;
  const teachers = await db.user.findMany({
    where: { centerId: row.centerId, role: "TEACHER", active: true },
    select: { id: true, displayName: true, email: true },
    orderBy: { displayName: "asc" },
  });
  const enrolledIds = new Set(row.enrollments.map((enrollment) => enrollment.learner.id));
  const centreStudents = await db.learnerProfile.findMany({
    where: { centerId: row.centerId },
    select: { id: true, learnerCode: true, displayName: true },
    orderBy: { displayName: "asc" },
  });
  const openClassTeacher = row.classTeachers.find((item) => item.endsOn === null) ?? null;
  const used = new Set(row.offerings.map((offering) => offering.course.title));
  return {
    id: row.id,
    name: row.name,
    centerId: row.centerId,
    centreName: row.center.name,
    classTeacher: openClassTeacher
      ? {
          assignmentId: openClassTeacher.id,
          teacherId: openClassTeacher.teacherId,
          name: openClassTeacher.teacher.displayName ?? "Teacher",
        }
      : null,
    classTeacherHistory: row.classTeachers.map((item) => ({
      name: item.teacher.displayName ?? "Teacher",
      startsOn: dayText(item.startsOn),
      endsOn: item.endsOn ? dayText(item.endsOn) : null,
    })),
    subjects: row.offerings.map((offering) => ({
      offeringId: offering.id,
      title: offering.course.title,
      teachers: offering.teachers.map((teacher) => ({
        assignmentId: teacher.id,
        teacherId: teacher.teacherId,
        name: teacher.teacher.displayName ?? "Teacher",
      })),
    })),
    students: row.enrollments.map((enrollment) => ({
      learnerId: enrollment.learner.id,
      learnerCode: enrollment.learner.learnerCode,
      displayName: enrollment.learner.displayName,
    })),
    otherStudents: centreStudents
      .filter((student) => !enrolledIds.has(student.id))
      .map((student) => ({
        learnerId: student.id,
        learnerCode: student.learnerCode,
        displayName: student.displayName,
      })),
    teachers: teachers.map((teacher) => ({
      id: teacher.id,
      name: teacher.displayName ?? teacher.email ?? "Teacher",
      email: teacher.email,
    })),
    unusedSubjects: STANDARD_SUBJECTS.filter((title) => !used.has(title)),
  };
}

export async function createClass(
  actor: Actor,
  input: { name: string; centerId?: string | null },
  db: Db = prisma,
) {
  return createLearnerGroup(actor, input, db);
}

export async function renameClass(actor: Actor, sectionId: string, name: string, db: Db = prisma) {
  return updateLearnerGroup(actor, sectionId, name, db);
}

export async function setClassTeacher(
  actor: Actor,
  input: { sectionId: string; teacherId: string },
  db: Db = prisma,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const section = await managedClass(actor, input.sectionId, db);
  if (!section) return { ok: false, message: "That class was not found." };
  const teacher = await db.user.findUnique({
    where: { id: input.teacherId },
    select: { id: true, role: true, active: true, centerId: true },
  });
  if (!teacher || teacher.role !== "TEACHER" || !teacher.active || teacher.centerId !== section.centerId) {
    return { ok: false, message: "That teacher is not at this centre." };
  }

  const today = todayUtc();
  try {
    await db.$transaction(async (tx) => {
      const otherClass = await tx.classTeacherAssignment.findFirst({
        where: { teacherId: teacher.id, endsOn: null, sectionId: { not: section.id } },
        select: { id: true },
      });
      if (otherClass) throw new Error("ONE_CLASS");
      const current = await tx.classTeacherAssignment.findFirst({
        where: { sectionId: section.id, endsOn: null },
        select: { id: true, teacherId: true },
      });
      if (current?.teacherId === teacher.id) return;
      if (current) {
        await tx.classTeacherAssignment.update({ where: { id: current.id }, data: { endsOn: today } });
      }
      await tx.classTeacherAssignment.create({
        data: { sectionId: section.id, teacherId: teacher.id, startsOn: today },
      });
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof Error && error.message === "ONE_CLASS") {
      return { ok: false, message: "That teacher is already the class teacher of another class." };
    }
    return { ok: false, message: "The class teacher could not be saved." };
  }
}

async function findOrCreateSubject(
  actor: Actor,
  centerId: string,
  title: string,
  db: Db,
): Promise<{ ok: true; courseId: string } | { ok: false; message: string }> {
  const academicYear = currentYear();
  const semester = currentSemester();
  const existing = await db.course.findFirst({
    where: { centerId, title, academicYear, semester },
    select: { id: true },
  });
  if (existing) return { ok: true, courseId: existing.id };
  const created = await createCourse(
    actor,
    {
      title,
      code: subjectCode(title),
      academicYear,
      semester,
      centerId,
    },
    db,
  );
  if (created.ok) return created;
  const retry = await db.course.findFirst({
    where: { centerId, title, academicYear, semester },
    select: { id: true },
  });
  if (retry) return { ok: true, courseId: retry.id };
  return created;
}

export async function addClassSubjects(
  actor: Actor,
  input: { sectionId: string; titles: string[] },
  db: Db = prisma,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const section = await managedClass(actor, input.sectionId, db);
  if (!section) return { ok: false, message: "That class was not found." };
  const titles = [...new Set(input.titles.map((title) => title.trim()).filter((title) => title.length >= 3))];
  if (titles.length === 0) return { ok: false, message: "Choose at least one subject." };
  for (const title of titles) {
    const course = await findOrCreateSubject(actor, section.centerId, title, db);
    if (!course.ok) return course;
    const linked = await createOffering(actor, { courseId: course.courseId, sectionId: section.id }, db);
    if (!linked.ok && !linked.message.includes("already taught")) return linked;
  }
  return { ok: true };
}

export async function assignClassSubjectTeacher(
  actor: Actor,
  input: { offeringId: string; teacherId: string },
  db: Db = prisma,
) {
  return assignOfferingTeacher(
    actor,
    { offeringId: input.offeringId, teacherId: input.teacherId, startsOn: dayText(todayUtc()) },
    db,
  );
}

/// Ends the outgoing subject teacher and starts the incoming one.
/// This path does not write a handoff report.
export async function reassignClassSubjectTeacher(
  actor: Actor,
  input: { assignmentId: string; incomingTeacherId: string },
  db: Db = prisma,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const assignment = await db.offeringTeacher.findUnique({
    where: { id: input.assignmentId },
    select: { id: true, offeringId: true, teacherId: true, endsOn: true },
  });
  if (!assignment || assignment.endsOn) return { ok: false, message: "That assignment was not found." };
  if (assignment.teacherId === input.incomingTeacherId) {
    return { ok: false, message: "Choose a different teacher." };
  }
  const ended = await endOfferingTeacher(actor, { assignmentId: assignment.id, endsOn: dayText(todayUtc()) }, db);
  if (!ended.ok) return ended;
  return assignClassSubjectTeacher(actor, { offeringId: assignment.offeringId, teacherId: input.incomingTeacherId }, db);
}

export async function createTeacherAccount(
  actor: Actor,
  input: { displayName: string; email: string; password: string },
  db: Db = prisma,
): Promise<{ ok: true; teacherId: string } | { ok: false; message: string }> {
  if (actor.role !== "ADMIN" && actor.role !== "CENTER_DIRECTOR") {
    return { ok: false, message: "You cannot create a teacher account." };
  }
  const displayName = input.displayName.trim();
  const email = normalizeEmail(input.email);
  if (displayName.length < 2) return { ok: false, message: "Teacher name needs at least 2 characters." };
  if (!email.includes("@")) return { ok: false, message: "Enter an email address for this teacher." };
  if (input.password.length < 8) return { ok: false, message: "Password needs at least 8 characters." };
  try {
    const created = await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          centerId: actor.centerId,
          role: "TEACHER",
          email,
          passwordHash: hashSecret(input.password),
          displayName,
          active: true,
        },
        select: { id: true },
      });
      await writeAuditEvent(tx, {
        actor,
        action: "CREATE",
        entityType: "USER",
        entityId: user.id,
        metadata: { source: "class-setup-teacher", active: true },
      });
      return user;
    });
    return { ok: true, teacherId: created.id };
  } catch {
    return { ok: false, message: "That email is already used." };
  }
}

export async function createStudentAccount(
  actor: Actor,
  input: { sectionId: string; displayName: string; learnerCode: string; ageBand: string; pin: string },
  db: Db = prisma,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const section = await sectionForStudentRoster(actor, input.sectionId, db);
  if (!section) return { ok: false, message: "That class was not found." };
  const displayName = input.displayName.trim();
  const learnerCode = input.learnerCode.trim().toUpperCase();
  if (displayName.length < 1) return { ok: false, message: "Enter the student's name." };
  if (!/^[A-Z0-9-]{3,20}$/.test(learnerCode)) {
    return { ok: false, message: "Student code uses letters, numbers, and dashes." };
  }
  if (!AGE_BANDS.includes(input.ageBand as AgeBand)) return { ok: false, message: "Choose an age band." };
  if (!/^\d{4}$/.test(input.pin)) return { ok: false, message: "PIN must be 4 digits." };

  try {
    const learner = await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          centerId: section.centerId,
          role: "STUDENT",
          active: true,
        },
        select: { id: true },
      });
      const profile = await tx.learnerProfile.create({
        data: {
          userId: user.id,
          centerId: section.centerId,
          learnerCode,
          displayName,
          ageBand: input.ageBand as AgeBand,
          pinHash: hashSecret(input.pin),
        },
        select: { id: true },
      });
      await writeAuditEvent(tx, {
        actor,
        action: "CREATE",
        entityType: "USER",
        entityId: user.id,
        metadata: { source: "class-setup-student", active: true },
      });
      return profile;
    });
    return enrolLearner(actor, section.id, learner.id, db);
  } catch {
    return { ok: false, message: "That student code is already used." };
  }
}

export async function addExistingStudent(
  actor: Actor,
  sectionId: string,
  learnerId: string,
  db: Db = prisma,
) {
  if (actor.role === "TEACHER") {
    return { ok: false, message: "Only a director can add an existing student from the centre list." };
  }
  return enrolLearner(actor, sectionId, learnerId, db);
}

export async function moveStudentToClass(
  actor: Actor,
  input: { learnerId: string; toSectionId: string },
  db: Db = prisma,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const target = await managedClass(actor, input.toSectionId, db);
  if (!target) return { ok: false, message: "That class was not found." };
  const learner = await db.learnerProfile.findUnique({
    where: { id: input.learnerId },
    select: { id: true, centerId: true },
  });
  if (!learner || learner.centerId !== target.centerId) {
    return { ok: false, message: "That student is not at this centre." };
  }
  const today = todayUtc();
  try {
    await db.$transaction(async (tx) => {
      const current = await tx.enrollment.findFirst({
        where: { learnerId: learner.id, status: "ACTIVE" },
        select: { id: true, sectionId: true },
      });
      if (current?.sectionId === target.id) return;
      if (current) {
        await tx.enrollment.update({
          where: { id: current.id },
          data: { status: "COMPLETED", completedOn: today, withdrawnOn: null },
        });
      }
      const existing = await tx.enrollment.findUnique({
        where: { sectionId_learnerId: { sectionId: target.id, learnerId: learner.id } },
        select: { id: true },
      });
      if (existing) {
        await tx.enrollment.update({
          where: { id: existing.id },
          data: { status: "ACTIVE", enrolledOn: today, withdrawnOn: null, completedOn: null },
        });
      } else {
        await tx.enrollment.create({
          data: { sectionId: target.id, learnerId: learner.id, status: "ACTIVE", enrolledOn: today },
        });
      }
    });
    return { ok: true };
  } catch {
    return { ok: false, message: "The student could not be moved." };
  }
}

export type StudentImportRow = {
  line: number;
  displayName: string;
  learnerCode: string;
  pin: string;
  outcome: "create" | "invalid";
  message: string;
};

export function previewStudentImport(csv: string): StudentImportRow[] {
  const lines = csv.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) return [];
  const start = lines[0]?.toLowerCase().includes("learner") ? 1 : 0;
  return lines.slice(start).map((line, index) => {
    const [displayName = "", learnerCode = "", pin = ""] = line.split(",").map((cell) => cell.trim());
    const code = learnerCode.toUpperCase();
    if (!displayName || !/^[A-Z0-9-]{3,20}$/.test(code) || !/^\d{4}$/.test(pin)) {
      return {
        line: start + index + 1,
        displayName,
        learnerCode: code,
        pin,
        outcome: "invalid" as const,
        message: "Each row needs a name, a student code, and a 4-digit PIN.",
      };
    }
    return {
      line: start + index + 1,
      displayName,
      learnerCode: code,
      pin,
      outcome: "create" as const,
      message: "This student will be created and added to the class.",
    };
  });
}

export async function applyStudentImport(
  actor: Actor,
  sectionId: string,
  csv: string,
  db: Db = prisma,
): Promise<{ ok: true; created: number } | { ok: false; message: string }> {
  const rows = previewStudentImport(csv);
  if (rows.length === 0) return { ok: false, message: "The file has no student rows." };
  if (rows.some((row) => row.outcome !== "create")) {
    return { ok: false, message: "Fix the preview before saving. Nothing was saved." };
  }
  let created = 0;
  for (const row of rows) {
    const result = await createStudentAccount(
      actor,
      {
        sectionId,
        displayName: row.displayName,
        learnerCode: row.learnerCode,
        ageBand: "AGE_9_11",
        pin: row.pin,
      },
      db,
    );
    if (!result.ok) return result;
    created += 1;
  }
  return { ok: true, created };
}
