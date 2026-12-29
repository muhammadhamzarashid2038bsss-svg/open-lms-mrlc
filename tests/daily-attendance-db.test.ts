import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadActor } from "../lib/auth/load-actor";
import {
  createClass,
  createStudentAccount,
  createTeacherAccount,
  setClassTeacher,
} from "../lib/data/class-setup";
import { readDailySheet, saveDailyAttendance } from "../lib/data/daily-attendance";
import { prisma } from "../lib/db";
import { assertConnectedTestDatabase } from "../lib/test-db/connect";

describe("daily attendance records", () => {
  const ids = {
    centerId: "",
    director: "",
    admin: "",
    classTeacher: "",
    subjectTeacher: "",
    classA: "",
    studentA: "",
    studentB: "",
  };

  async function actor(id: string) {
    const loaded = await loadActor(id);
    if (!loaded) throw new Error(id);
    return loaded;
  }

  async function removeCenter(centerId: string) {
    await prisma.dailyClassAttendanceMark.deleteMany({ where: { dailyAttendance: { centerId } } });
    await prisma.dailyClassAttendance.deleteMany({ where: { centerId } });
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.allow_demo_reset', 'on', true)`;
      await tx.auditLog.deleteMany({ where: { centerId } });
    });
    await prisma.classTeacherAssignment.deleteMany({ where: { section: { centerId } } });
    await prisma.offeringTeacher.deleteMany({ where: { offering: { section: { centerId } } } });
    await prisma.courseOffering.deleteMany({ where: { section: { centerId } } });
    await prisma.enrollment.deleteMany({ where: { section: { centerId } } });
    await prisma.section.deleteMany({ where: { centerId } });
    await prisma.course.deleteMany({ where: { centerId } });
    await prisma.device.deleteMany({ where: { centerId } });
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
      data: { name: "Daily attendance test", code: `DA${suffix}`, timezone: "Asia/Kuala_Lumpur" },
      select: { id: true },
    });
    ids.centerId = center.id;
    const director = await prisma.user.create({
      data: {
        centerId: center.id,
        role: "CENTER_DIRECTOR",
        email: `director-${suffix}@daily.test`,
        passwordHash: "daily-not-a-password",
        displayName: "Director Example",
        active: true,
      },
      select: { id: true },
    });
    ids.director = director.id;
    const admin = await prisma.user.create({
      data: {
        centerId: center.id,
        role: "ADMIN",
        email: `admin-${suffix}@daily.test`,
        passwordHash: "daily-not-a-password",
        displayName: "Admin Example",
        active: true,
      },
      select: { id: true },
    });
    ids.admin = admin.id;
    const directorActor = await actor(ids.director);
    const classTeacher = await createTeacherAccount(directorActor, {
      displayName: "Class Teacher",
      email: `class-${suffix}@daily.test`,
      password: "daily-password",
    });
    const subjectTeacher = await createTeacherAccount(directorActor, {
      displayName: "Subject Teacher",
      email: `subject-${suffix}@daily.test`,
      password: "daily-password",
    });
    expect(classTeacher.ok && subjectTeacher.ok).toBe(true);
    if (!classTeacher.ok || !subjectTeacher.ok) return;
    ids.classTeacher = classTeacher.teacherId;
    ids.subjectTeacher = subjectTeacher.teacherId;
    const created = await createClass(directorActor, { name: "Daily Class" });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    ids.classA = created.sectionId;
    expect(await setClassTeacher(directorActor, { sectionId: ids.classA, teacherId: ids.classTeacher })).toEqual({ ok: true });
    expect(
      await createStudentAccount(directorActor, {
        sectionId: ids.classA,
        displayName: "Student Ada",
        learnerCode: `A${suffix}`.toUpperCase(),
        ageBand: "AGE_9_11",
        pin: "2468",
      }),
    ).toEqual({ ok: true });
    expect(
      await createStudentAccount(directorActor, {
        sectionId: ids.classA,
        displayName: "Student Ben",
        learnerCode: `B${suffix}`.toUpperCase(),
        ageBand: "AGE_9_11",
        pin: "2468",
      }),
    ).toEqual({ ok: true });
    const enrolled = await prisma.enrollment.findMany({
      where: { sectionId: ids.classA, status: "ACTIVE" },
      select: { learnerId: true, learner: { select: { displayName: true } } },
      orderBy: { learner: { displayName: "asc" } },
    });
    ids.studentA = enrolled[0]?.learnerId ?? "";
    ids.studentB = enrolled[1]?.learnerId ?? "";
  });

  afterAll(async () => {
    await assertConnectedTestDatabase();
    if (ids.centerId) await removeCenter(ids.centerId);
    await prisma.$disconnect();
  });

  it("starts Present, saves one row per class per Malaysia day, and reopens with those marks", async () => {
    const teacher = await actor(ids.classTeacher);
    const morning = new Date("2026-12-30T01:00:00.000Z");
    const opened = await readDailySheet(teacher, ids.classA, morning);
    expect(opened?.takenOn).toBe("2026-12-30");
    expect(opened?.saved).toBe(false);
    expect(opened?.learners.map((row) => row.status)).toEqual(["PRESENT", "PRESENT"]);

    const first = await saveDailyAttendance(teacher, {
      sectionId: ids.classA,
      takenOn: "2026-12-30",
      baseRevision: 0,
      clientSaveId: "daily-first-save",
      createdOffline: false,
      now: morning,
      marks: [
        { learnerId: ids.studentA, status: "ABSENT", reasonCode: null },
        { learnerId: ids.studentB, status: "PRESENT", reasonCode: null },
      ],
    });
    expect(first).toMatchObject({ ok: true, outcome: "accepted", revision: 1 });

    const again = await saveDailyAttendance(teacher, {
      sectionId: ids.classA,
      takenOn: "2026-12-30",
      baseRevision: 1,
      clientSaveId: "daily-second-save",
      createdOffline: false,
      now: morning,
      marks: [
        { learnerId: ids.studentA, status: "LATE", reasonCode: null },
        { learnerId: ids.studentB, status: "EXCUSED", reasonCode: null },
      ],
    });
    expect(again).toMatchObject({ ok: true, outcome: "accepted", revision: 2 });
    expect(await prisma.dailyClassAttendance.count({ where: { sectionId: ids.classA } })).toBe(1);

    const reopened = await readDailySheet(teacher, ids.classA, morning);
    expect(reopened?.saved).toBe(true);
    expect(reopened?.learners.map((row) => row.status)).toEqual(["LATE", "EXCUSED"]);
  });

  it("does not let an older offline save overwrite a newer sheet", async () => {
    const teacher = await actor(ids.classTeacher);
    const director = await actor(ids.director);
    const now = new Date("2026-12-30T02:00:00.000Z");
    const newer = await saveDailyAttendance(director, {
      sectionId: ids.classA,
      takenOn: "2026-12-30",
      baseRevision: 2,
      clientSaveId: "daily-newer-save",
      createdOffline: false,
      now,
      marks: [
        { learnerId: ids.studentA, status: "PRESENT", reasonCode: null },
        { learnerId: ids.studentB, status: "ABSENT", reasonCode: null },
      ],
    });
    expect(newer).toMatchObject({ ok: true, revision: 3 });

    const late = await saveDailyAttendance(teacher, {
      sectionId: ids.classA,
      takenOn: "2026-12-30",
      baseRevision: 1,
      clientSaveId: "daily-late-old-save",
      createdOffline: true,
      now,
      marks: [
        { learnerId: ids.studentA, status: "LATE", reasonCode: null },
        { learnerId: ids.studentB, status: "LATE", reasonCode: null },
      ],
    });
    expect(late).toMatchObject({ ok: false, code: "stale" });
    const sheet = await readDailySheet(teacher, ids.classA, now);
    expect(sheet?.learners.map((row) => row.status)).toEqual(["PRESENT", "ABSENT"]);
    expect(sheet?.revision).toBe(3);
  });

  it("lets director and admin cover, and refuses a subject teacher", async () => {
    const now = new Date("2026-12-30T03:00:00.000Z");
    const admin = await actor(ids.admin);
    const subject = await actor(ids.subjectTeacher);
    const adminSave = await saveDailyAttendance(admin, {
      sectionId: ids.classA,
      takenOn: "2026-12-30",
      baseRevision: 3,
      clientSaveId: "daily-admin-cover",
      createdOffline: false,
      now,
      marks: [
        { learnerId: ids.studentA, status: "PRESENT", reasonCode: null },
        { learnerId: ids.studentB, status: "PRESENT", reasonCode: null },
      ],
    });
    expect(adminSave).toMatchObject({ ok: true, revision: 4 });
    expect(await readDailySheet(subject, ids.classA, now)).toBeNull();
    const refused = await saveDailyAttendance(subject, {
      sectionId: ids.classA,
      takenOn: "2026-12-30",
      baseRevision: 4,
      clientSaveId: "daily-subject-try",
      createdOffline: false,
      now,
      marks: [
        { learnerId: ids.studentA, status: "ABSENT", reasonCode: null },
        { learnerId: ids.studentB, status: "ABSENT", reasonCode: null },
      ],
    });
    expect(refused).toMatchObject({ ok: false, code: "forbidden" });
  });
});
