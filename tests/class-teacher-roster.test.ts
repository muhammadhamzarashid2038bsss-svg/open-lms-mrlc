import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadActor } from "../lib/auth/load-actor";
import { canOpenAccountManagement } from "../lib/auth/permissions";
import { createClass, createStudentAccount, createTeacherAccount, setClassTeacher } from "../lib/data/class-setup";
import { sectionForStudentRoster } from "../lib/data/class-roster-access";
import { withdrawLearner } from "../lib/data/learner-groups";
import { prisma } from "../lib/db";
import { assertConnectedTestDatabase } from "../lib/test-db/connect";

describe("class teacher student roster", () => {
  const ids = { centerId: "", director: "", classTeacher: "", subjectTeacher: "", classA: "", classB: "", studentUser: "" };

  beforeAll(async () => {
    await assertConnectedTestDatabase();
    const suffix = crypto.randomUUID().slice(0, 8);
    const center = await prisma.center.create({
      data: { name: "Roster test", code: `RT${suffix}`, timezone: "UTC" },
      select: { id: true },
    });
    ids.centerId = center.id;
    const director = await prisma.user.create({
      data: {
        centerId: center.id,
        role: "CENTER_DIRECTOR",
        email: `dir-${suffix}@rt.test`,
        passwordHash: "x",
        displayName: "Director",
        active: true,
      },
      select: { id: true },
    });
    ids.director = director.id;
    const directorActor = await loadActor(director.id);
    if (!directorActor) throw new Error("director");
    const classTeacher = await createTeacherAccount(directorActor, {
      displayName: "Class Teacher",
      email: `ct-${suffix}@rt.test`,
      password: "password123",
    });
    const subjectTeacher = await createTeacherAccount(directorActor, {
      displayName: "Subject Teacher",
      email: `st-${suffix}@rt.test`,
      password: "password123",
    });
    if (!classTeacher.ok || !subjectTeacher.ok) throw new Error("teachers");
    ids.classTeacher = classTeacher.teacherId;
    ids.subjectTeacher = subjectTeacher.teacherId;
    const classA = await createClass(directorActor, { name: "Class A" });
    const classB = await createClass(directorActor, { name: "Class B" });
    if (!classA.ok || !classB.ok) throw new Error("classes");
    ids.classA = classA.sectionId;
    ids.classB = classB.sectionId;
    await setClassTeacher(directorActor, { sectionId: ids.classA, teacherId: ids.classTeacher });
  });

  afterAll(async () => {
    if (!ids.centerId) return;
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.allow_demo_reset', 'on', true)`;
      await tx.enrollment.deleteMany({ where: { section: { centerId: ids.centerId } } });
      await tx.classTeacherAssignment.deleteMany({ where: { section: { centerId: ids.centerId } } });
      await tx.offeringTeacher.deleteMany({ where: { offering: { section: { centerId: ids.centerId } } } });
      await tx.courseOffering.deleteMany({ where: { section: { centerId: ids.centerId } } });
      await tx.section.deleteMany({ where: { centerId: ids.centerId } });
      await tx.learnerProfile.deleteMany({ where: { centerId: ids.centerId } });
      await tx.auditLog.deleteMany({ where: { centerId: ids.centerId } });
      await tx.user.deleteMany({ where: { centerId: ids.centerId } });
      await tx.center.deleteMany({ where: { id: ids.centerId } });
    });
  });

  it("allows the class teacher to create a student only in their class", async () => {
    const teacher = await loadActor(ids.classTeacher);
    if (!teacher) throw new Error("teacher");
    expect(canOpenAccountManagement(teacher)).toBe(true);
    const own = await sectionForStudentRoster(teacher, ids.classA);
    const other = await sectionForStudentRoster(teacher, ids.classB);
    expect(own?.id).toBe(ids.classA);
    expect(other).toBeNull();
    const created = await createStudentAccount(teacher, {
      sectionId: ids.classA,
      displayName: "Roster Student",
      learnerCode: `RS${ids.centerId.slice(0, 6).toUpperCase()}`,
      ageBand: "AGE_9_11",
      pin: "1234",
    });
    expect(created).toEqual({ ok: true });
    const forged = await createStudentAccount(teacher, {
      sectionId: ids.classB,
      displayName: "Forged",
      learnerCode: `FG${ids.centerId.slice(0, 6).toUpperCase()}`,
      ageBand: "AGE_9_11",
      pin: "5678",
    });
    expect(forged.ok).toBe(false);
  });

  it("blocks a subject-only teacher from managing students", async () => {
    const subject = await loadActor(ids.subjectTeacher);
    if (!subject) throw new Error("subject");
    expect(canOpenAccountManagement(subject)).toBe(false);
    expect(await sectionForStudentRoster(subject, ids.classA)).toBeNull();
  });

  it("lets the class teacher withdraw from their class but not another", async () => {
    const teacher = await loadActor(ids.classTeacher);
    const director = await loadActor(ids.director);
    if (!teacher || !director) throw new Error("actors");
    const student = await prisma.learnerProfile.findFirst({
      where: { centerId: ids.centerId, displayName: "Roster Student" },
      select: { id: true },
    });
    expect(student).not.toBeNull();
    if (!student) return;
    const studentB = await createStudentAccount(director, {
      sectionId: ids.classB,
      displayName: "Class B Student",
      learnerCode: `CB${ids.centerId.slice(0, 5).toUpperCase()}`,
      ageBand: "AGE_9_11",
      pin: "9999",
    });
    expect(studentB.ok).toBe(true);
    const learnerB = await prisma.enrollment.findFirst({
      where: { sectionId: ids.classB, status: "ACTIVE" },
      select: { learnerId: true },
    });
    expect(learnerB).not.toBeNull();
    if (!learnerB) return;
    expect(await withdrawLearner(teacher, ids.classA, student.id)).toEqual({ ok: true });
    const blocked = await withdrawLearner(teacher, ids.classB, learnerB.learnerId);
    expect(blocked.ok).toBe(false);
  });
});