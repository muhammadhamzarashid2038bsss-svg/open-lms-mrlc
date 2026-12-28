import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadActor } from "../lib/auth/load-actor";
import { canViewProgressNote } from "../lib/auth/permissions";
import {
  addClassSubjects,
  assignClassSubjectTeacher,
  createClass,
  createStudentAccount,
  createTeacherAccount,
  moveStudentToClass,
  reassignClassSubjectTeacher,
  setClassTeacher,
} from "../lib/data/class-setup";
import { readProgressNote } from "../lib/data/progress-notes";
import { prisma } from "../lib/db";
import { assertConnectedTestDatabase } from "../lib/test-db/connect";

describe("MRLC class setup", () => {
  const ids = {
    centerId: "",
    director: "",
    teacherA: "",
    teacherB: "",
    classA: "",
    classB: "",
    studentId: "",
    offeringId: "",
    assignmentId: "",
    noteId: "",
  };

  async function actor(id: string) {
    const loaded = await loadActor(id);
    if (!loaded) throw new Error(id);
    return loaded;
  }

  async function removeCenter(centerId: string) {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.allow_demo_reset', 'on', true)`;
      await tx.auditLog.deleteMany({ where: { centerId } });
    });
    await prisma.progressNoteVersion.deleteMany({ where: { progressNote: { section: { centerId } } } });
    await prisma.progressNote.deleteMany({ where: { section: { centerId } } });
    await prisma.classTeacherAssignment.deleteMany({ where: { section: { centerId } } });
    await prisma.offeringTeacher.deleteMany({ where: { offering: { section: { centerId } } } });
    await prisma.courseOffering.deleteMany({ where: { section: { centerId } } });
    await prisma.enrollment.deleteMany({ where: { section: { centerId } } });
    await prisma.section.deleteMany({ where: { centerId } });
    await prisma.course.deleteMany({ where: { centerId } });
    await prisma.device.deleteMany({ where: { centerId } });
    // Profile and student account must disappear together. The database
    // refuses a student row that has no learner profile.
    await prisma.$transaction(async (tx) => {
      await tx.learnerProfile.deleteMany({ where: { centerId } });
      await tx.user.deleteMany({ where: { centerId } });
    });
    await prisma.center.deleteMany({ where: { id: centerId } });
  }

  beforeAll(async () => {
    await assertConnectedTestDatabase();
    const suffix = crypto.randomUUID().slice(0, 8);
    const center = await prisma.center.create({
      data: { name: "Class setup test", code: `CS${suffix}`, timezone: "UTC" },
      select: { id: true },
    });
    ids.centerId = center.id;
    const director = await prisma.user.create({
      data: {
        centerId: center.id,
        role: "CENTER_DIRECTOR",
        email: `director-${suffix}@class.test`,
        passwordHash: "class-setup-not-a-password",
        displayName: "Director Example",
        active: true,
      },
      select: { id: true },
    });
    ids.director = director.id;
  });

  afterAll(async () => {
    await assertConnectedTestDatabase();
    if (ids.centerId) await removeCenter(ids.centerId);
    await prisma.$disconnect();
  });

  it("creates teacher accounts, a class, subjects, and students on the class setup path", async () => {
    const director = await actor(ids.director);
    const teacherA = await createTeacherAccount(director, {
      displayName: "Teacher Ada",
      email: `ada-${ids.centerId.slice(0, 8)}@class.test`,
      password: "class-setup-password",
    });
    const teacherB = await createTeacherAccount(director, {
      displayName: "Teacher Ben",
      email: `ben-${ids.centerId.slice(0, 8)}@class.test`,
      password: "class-setup-password",
    });
    expect(teacherA.ok && teacherB.ok).toBe(true);
    if (!teacherA.ok || !teacherB.ok) return;
    ids.teacherA = teacherA.teacherId;
    ids.teacherB = teacherB.teacherId;

    const created = await createClass(director, { name: "Example Class" });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    ids.classA = created.sectionId;

    const classTeacher = await setClassTeacher(director, { sectionId: ids.classA, teacherId: ids.teacherA });
    expect(classTeacher).toEqual({ ok: true });

    const subjects = await addClassSubjects(director, { sectionId: ids.classA, titles: ["English", "Maths"] });
    expect(subjects).toEqual({ ok: true });
    const offering = await prisma.courseOffering.findFirst({
      where: { sectionId: ids.classA, course: { title: "English" } },
      select: { id: true },
    });
    expect(offering).not.toBeNull();
    ids.offeringId = offering?.id ?? "";

    const first = await assignClassSubjectTeacher(director, { offeringId: ids.offeringId, teacherId: ids.teacherA });
    const second = await assignClassSubjectTeacher(director, { offeringId: ids.offeringId, teacherId: ids.teacherB });
    expect(first.ok && second.ok).toBe(true);

    const student = await createStudentAccount(director, {
      sectionId: ids.classA,
      displayName: "Student Cara",
      learnerCode: `ST${ids.centerId.slice(0, 6).toUpperCase()}`,
      ageBand: "AGE_9_11",
      pin: "2468",
    });
    expect(student).toEqual({ ok: true });
    const enrolled = await prisma.enrollment.findFirst({
      where: { sectionId: ids.classA, status: "ACTIVE" },
      select: { learnerId: true },
    });
    ids.studentId = enrolled?.learnerId ?? "";
  });

  it("keeps one class teacher per class and one class per class teacher", async () => {
    const director = await actor(ids.director);
    const other = await createClass(director, { name: "Other Example Class" });
    expect(other.ok).toBe(true);
    if (!other.ok) return;
    ids.classB = other.sectionId;
    const refused = await setClassTeacher(director, { sectionId: ids.classB, teacherId: ids.teacherA });
    expect(refused.ok).toBe(false);
    const moved = await setClassTeacher(director, { sectionId: ids.classA, teacherId: ids.teacherB });
    expect(moved).toEqual({ ok: true });
    const open = await prisma.classTeacherAssignment.findMany({
      where: { sectionId: ids.classA, endsOn: null },
    });
    expect(open).toHaveLength(1);
    expect(open[0]?.teacherId).toBe(ids.teacherB);
  });

  it("reassigns a subject teacher without a handoff report and hides the old notes", async () => {
    const director = await actor(ids.director);
    const assignment = await prisma.offeringTeacher.findFirst({
      where: { offeringId: ids.offeringId, teacherId: ids.teacherA, endsOn: null },
      select: { id: true },
    });
    expect(assignment).not.toBeNull();
    ids.assignmentId = assignment?.id ?? "";

    const deviceId = crypto.randomUUID();
    await prisma.device.create({
      data: { id: deviceId, centerId: ids.centerId, label: "Class setup phone", registeredById: ids.teacherA },
    });
    const note = await prisma.progressNote.create({
      data: {
        learnerId: ids.studentId,
        sectionId: ids.classA,
        offeringId: ids.offeringId,
        authorId: ids.teacherA,
        body: "Old teacher note",
        skillGaps: [],
        deviceId,
        versionVector: { [deviceId]: 1 },
        deviceRecordedAt: new Date(),
        syncedAt: new Date(),
        createdOffline: false,
      },
      select: { id: true },
    });
    ids.noteId = note.id;

    const before = await prisma.handoffReport.count({ where: { sectionId: ids.classA } });
    const volunteer = await createTeacherAccount(director, {
      displayName: "Volunteer Dee",
      email: `dee-${ids.centerId.slice(0, 8)}@class.test`,
      password: "class-setup-password",
    });
    expect(volunteer.ok).toBe(true);
    if (!volunteer.ok) return;
    const reassigned = await reassignClassSubjectTeacher(director, {
      assignmentId: ids.assignmentId,
      incomingTeacherId: volunteer.teacherId,
    });
    expect(reassigned).toEqual({ ok: true });
    const after = await prisma.handoffReport.count({ where: { sectionId: ids.classA } });
    expect(after).toBe(before);

    const incoming = await actor(volunteer.teacherId);
    expect(await readProgressNote(incoming, ids.noteId)).toBeNull();
    expect(
      canViewProgressNote(incoming, {
        centerId: ids.centerId,
        sectionId: ids.classA,
        offeringId: ids.offeringId,
        authorId: ids.teacherA,
      }),
    ).toBe(false);
    const directorView = await readProgressNote(director, ids.noteId);
    expect(directorView?.body).toBe("Old teacher note");
  });

  it("moves a student to another class and keeps the old class in history", async () => {
    const director = await actor(ids.director);
    const moved = await moveStudentToClass(director, { learnerId: ids.studentId, toSectionId: ids.classB });
    expect(moved).toEqual({ ok: true });
    const rows = await prisma.enrollment.findMany({
      where: { learnerId: ids.studentId },
      select: { sectionId: true, status: true },
    });
    expect(rows.some((row) => row.sectionId === ids.classA && row.status === "COMPLETED")).toBe(true);
    expect(rows.some((row) => row.sectionId === ids.classB && row.status === "ACTIVE")).toBe(true);
    expect(rows.filter((row) => row.status === "ACTIVE")).toHaveLength(1);
  });

  it("refuses a teacher who tries to set up a class", async () => {
    const teacher = await actor(ids.teacherA);
    const created = await createClass(teacher, { name: "Teacher Class" });
    expect(created.ok).toBe(false);
  });
});
