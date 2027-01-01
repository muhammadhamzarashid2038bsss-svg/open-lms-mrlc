import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadActor } from "../lib/auth/load-actor";
import { canManageRegistration, canOpenStudentRegistration } from "../lib/auth/permissions";
import { createClass, createStudentAccount, setClassTeacher } from "../lib/data/class-setup";
import {
  listRegistrations,
  listUnregisteredStudents,
  readRegistration,
  registrationChoices,
  saveRegistration,
  type RegistrationInput,
} from "../lib/data/registration";
import { prisma } from "../lib/db";
import { assertConnectedTestDatabase } from "../lib/test-db/connect";

function blankForm(overrides: Partial<RegistrationInput> = {}): RegistrationInput {
  return {
    displayName: "",
    sectionId: "",
    gender: "",
    dateOfBirth: "",
    placeOfBirth: "",
    nationality: "",
    spokenDialect: "",
    siblingCount: "",
    myanmarLevel: "",
    arrivedInMalaysiaOn: "",
    previousStudyPlace: "",
    previousStudyDuration: "",
    unhcrNumber: "",
    passportNumber: "",
    communityCardNumber: "",
    fatherName: "",
    fatherAge: "",
    fatherNationality: "",
    fatherTribe: "",
    fatherPhone: "",
    fatherEmail: "",
    motherName: "",
    motherAge: "",
    motherNationality: "",
    motherTribe: "",
    motherPhone: "",
    motherEmail: "",
    homeAddress: "",
    ...overrides,
  };
}

describe("MRLC registration details", () => {
  const ids = {
    centerId: "",
    director: "",
    admin: "",
    teacher: "",
    subjectTeacher: "",
    studentUser: "",
    classA: "",
    classB: "",
    existingLearner: "",
  };

  async function actor(id: string) {
    const loaded = await loadActor(id);
    if (!loaded) throw new Error(id);
    return loaded;
  }

  async function removeCenter(centerId: string) {
    await prisma.studentRegistration.deleteMany({ where: { centerId } });
    await prisma.familyRecord.deleteMany({ where: { centerId } });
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
      data: { name: "Registration test", code: `RG${suffix}`, timezone: "UTC" },
      select: { id: true },
    });
    ids.centerId = center.id;
    const director = await prisma.user.create({
      data: {
        centerId: center.id,
        role: "CENTER_DIRECTOR",
        email: `director-${suffix}@reg.test`,
        passwordHash: "registration-not-a-password",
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
        email: `admin-${suffix}@reg.test`,
        passwordHash: "registration-not-a-password",
        displayName: "Admin Example",
        active: true,
      },
      select: { id: true },
    });
    ids.admin = admin.id;
    const teacher = await prisma.user.create({
      data: {
        centerId: center.id,
        role: "TEACHER",
        email: `teacher-${suffix}@reg.test`,
        passwordHash: "registration-not-a-password",
        displayName: "Teacher Example",
        active: true,
      },
      select: { id: true },
    });
    ids.teacher = teacher.id;
    const subjectTeacher = await prisma.user.create({
      data: {
        centerId: center.id,
        role: "TEACHER",
        email: "subject-" + suffix + "@reg.test",
        passwordHash: "registration-not-a-password",
        displayName: "Subject Teacher",
        active: true,
      },
      select: { id: true },
    });
    ids.subjectTeacher = subjectTeacher.id;

    const directorActor = await actor(ids.director);
    const classA = await createClass(directorActor, { name: "Class Teacher Registration" });
    const classB = await createClass(directorActor, { name: "Other Class Registration" });
    if (!classA.ok || !classB.ok) throw new Error("registration test classes");
    ids.classA = classA.sectionId;
    ids.classB = classB.sectionId;
    const assigned = await setClassTeacher(directorActor, { sectionId: ids.classA, teacherId: ids.teacher });
    if (!assigned.ok) throw new Error("class teacher assignment");
  });

  afterAll(async () => {
    await assertConnectedTestDatabase();
    if (ids.centerId) await removeCenter(ids.centerId);
    await prisma.$disconnect();
  });

  it("keeps centre-wide registration for directors and admins while allowing the assigned class teacher", async () => {
    const director = await actor(ids.director);
    const admin = await actor(ids.admin);
    const teacher = await actor(ids.teacher);
    const subjectTeacher = await actor(ids.subjectTeacher);
    expect(canManageRegistration(director)).toBe(true);
    expect(canManageRegistration(admin)).toBe(true);
    expect(canManageRegistration(teacher)).toBe(false);
    expect(canOpenStudentRegistration(teacher)).toBe(true);
    expect(canOpenStudentRegistration(subjectTeacher)).toBe(false);

    const choices = await registrationChoices(teacher);
    expect(choices?.classes.map((item) => item.id)).toEqual([ids.classA]);
    expect(await listRegistrations(teacher)).toEqual([]);
    expect(await listUnregisteredStudents(teacher)).toEqual([]);

    const saved = await saveRegistration(
      teacher,
      blankForm({ displayName: "Class Teacher Student", sectionId: ids.classA, fatherName: "Teacher Parent" }),
    );
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    expect(await readRegistration(teacher, saved.registrationId)).toMatchObject({
      displayName: "Class Teacher Student",
      className: "Class Teacher Registration",
      fatherName: "Teacher Parent",
    });
    expect((await listRegistrations(teacher))?.map((item) => item.displayName)).toEqual(["Class Teacher Student"]);

    const refused = await saveRegistration(
      teacher,
      blankForm({ displayName: "Other Class Forgery", sectionId: ids.classB }),
    );
    expect(refused.ok).toBe(false);

    const directorRegistration = await saveRegistration(
      director,
      blankForm({ displayName: "Other Class Student", sectionId: ids.classB }),
    );
    expect(directorRegistration.ok).toBe(true);
    if (!directorRegistration.ok) return;
    expect(await readRegistration(teacher, directorRegistration.registrationId)).toBeNull();
    const forgedExisting = await saveRegistration(
      teacher,
      blankForm({
        displayName: "Other Class Student",
        learnerId: directorRegistration.learnerId,
        sectionId: ids.classA,
      }),
    );
    expect(forgedExisting.ok).toBe(false);
    expect((await listRegistrations(teacher))?.map((item) => item.displayName)).not.toContain("Other Class Student");
    expect((await registrationChoices(teacher))?.students.map((item) => item.displayName))
      .not.toContain("Other Class Student");
    const subjectRefused = await saveRegistration(
      subjectTeacher,
      blankForm({ displayName: "Subject Teacher Forgery", sectionId: ids.classA }),
    );
    expect(subjectRefused.ok).toBe(false);
  });

  it("keeps registration pages restricted to class teachers, directors and admins", () => {
    const pages = [
      "app/(signed)/registration/page.tsx",
      "app/(signed)/registration/new/page.tsx",
      "app/(signed)/registration/[registrationId]/page.tsx",
    ];
    for (const page of pages) {
      const source = readFileSync(resolve(page), "utf8");
      expect(source).toContain("canOpenStudentRegistration");
      expect(source).toContain("homeForRole");
    }
    const action = readFileSync(resolve("app/actions/registration.ts"), "utf8");
    expect(action).toContain("canOpenStudentRegistration");
  });

  it("saves with only a name and class, and puts a new student in that class", async () => {
    const director = await actor(ids.director);
    const created = { ok: true as const, sectionId: ids.classA };

    const saved = await saveRegistration(
      director,
      blankForm({ displayName: "Student New", sectionId: ids.classA }),
    );
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const enrolled = await prisma.enrollment.findFirst({
      where: { learnerId: saved.learnerId, sectionId: ids.classA, status: "ACTIVE" },
    });
    expect(enrolled).not.toBeNull();
    const learners = await prisma.learnerProfile.count({
      where: { centerId: ids.centerId, displayName: "Student New" },
    });
    expect(learners).toBe(1);
  });

  it("attaches registration to a student already added on the Classes page", async () => {
    const director = await actor(ids.director);
    const student = await createStudentAccount(director, {
      sectionId: ids.classA,
      displayName: "Student Existing",
      learnerCode: `EX${ids.centerId.slice(0, 6).toUpperCase()}`,
      ageBand: "AGE_9_11",
      pin: "2468",
    });
    expect(student).toEqual({ ok: true });
    const existing = await prisma.learnerProfile.findFirstOrThrow({
      where: { centerId: ids.centerId, displayName: "Student Existing" },
      select: { id: true },
    });
    ids.existingLearner = existing.id;
    const before = await prisma.learnerProfile.count({ where: { centerId: ids.centerId } });

    const saved = await saveRegistration(
      director,
      blankForm({ displayName: "Student Existing", sectionId: ids.classA }),
    );
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    expect(saved.learnerId).toBe(ids.existingLearner);
    const after = await prisma.learnerProfile.count({ where: { centerId: ids.centerId } });
    expect(after).toBe(before);
  });

  it("lets two children share one family record and hides identity numbers from the list", async () => {
    const director = await actor(ids.director);
    const first = await saveRegistration(
      director,
      blankForm({
        displayName: "Student Sibling A",
        sectionId: ids.classA,
        fatherName: "Father Example",
        unhcrNumber: "UNHCR-DEMO-111",
      }),
    );
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const firstDetail = await readRegistration(director, first.registrationId);
    expect(firstDetail?.familyId).toBeTruthy();
    const second = await saveRegistration(
      director,
      blankForm({
        displayName: "Student Sibling B",
        sectionId: ids.classA,
        familyId: firstDetail?.familyId,
        fatherName: "Father Example",
      }),
    );
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    const secondDetail = await readRegistration(director, second.registrationId);
    expect(secondDetail?.familyId).toBe(firstDetail?.familyId);

    const list = await listRegistrations(director);
    const listed = list?.find((row) => row.id === first.registrationId);
    expect(listed).toBeTruthy();
    expect(JSON.stringify(listed)).not.toContain("UNHCR-DEMO-111");
    expect(firstDetail?.unhcrNumber).toBe("UNHCR-DEMO-111");

    const teacher = await actor(ids.teacher);
    expect((await readRegistration(teacher, first.registrationId))?.unhcrNumber).toBe("UNHCR-DEMO-111");
  });

  it("refuses a student account even if a registration id is known", async () => {
    const director = await actor(ids.director);
    const saved = await saveRegistration(
      director,
      blankForm({ displayName: "Student Guard", sectionId: ids.classA }),
    );
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const learner = await prisma.learnerProfile.findUniqueOrThrow({
      where: { id: saved.learnerId },
      select: { userId: true },
    });
    ids.studentUser = learner.userId;
    const student = await actor(ids.studentUser);
    expect(canManageRegistration(student)).toBe(false);
    expect(await listRegistrations(student)).toBeNull();
    expect(await readRegistration(student, saved.registrationId)).toBeNull();
  });
});
