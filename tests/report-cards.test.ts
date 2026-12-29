import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadActor } from "../lib/auth/load-actor";
import {
  addClassSubjects,
  assignClassSubjectTeacher,
  createClass,
  createStudentAccount,
  createTeacherAccount,
  setClassTeacher,
} from "../lib/data/class-setup";
import { saveRegistration, type RegistrationInput } from "../lib/data/registration";
import {
  listReportCardClasses,
  listReportCardStudents,
  readReportCard,
  readReportCardPrint,
  saveReportCard,
} from "../lib/data/report-cards";
import { prisma } from "../lib/db";
import { assertConnectedTestDatabase } from "../lib/test-db/connect";

function blankRegistration(overrides: Partial<RegistrationInput> = {}): RegistrationInput {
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

describe("MRLC report cards", () => {
  const ids = {
    centerId: "",
    director: "",
    classTeacher: "",
    subjectTeacher: "",
    classA: "",
    studentA: "",
    studentB: "",
    studentUserA: "",
    englishId: "",
    mathsId: "",
  };

  async function actor(id: string) {
    const loaded = await loadActor(id);
    if (!loaded) throw new Error(id);
    return loaded;
  }

  async function removeCenter(centerId: string) {
    await prisma.reportCardMark.deleteMany({ where: { reportCard: { centerId } } });
    await prisma.reportCard.deleteMany({ where: { centerId } });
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
      data: { name: "Report card test", code: `RC${suffix}`, timezone: "UTC" },
      select: { id: true },
    });
    ids.centerId = center.id;
    const director = await prisma.user.create({
      data: {
        centerId: center.id,
        role: "CENTER_DIRECTOR",
        email: `director-${suffix}@report.test`,
        passwordHash: "report-card-not-a-password",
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

  it("lets the class teacher save marks and blocks other teachers and students", async () => {
    const director = await actor(ids.director);
    const classTeacher = await createTeacherAccount(director, {
      displayName: "Class Teacher Example",
      email: `class-${ids.centerId.slice(0, 8)}@report.test`,
      password: "report-card-password",
    });
    const subjectTeacher = await createTeacherAccount(director, {
      displayName: "Subject Teacher Example",
      email: `subject-${ids.centerId.slice(0, 8)}@report.test`,
      password: "report-card-password",
    });
    expect(classTeacher.ok && subjectTeacher.ok).toBe(true);
    if (!classTeacher.ok || !subjectTeacher.ok) return;
    ids.classTeacher = classTeacher.teacherId;
    ids.subjectTeacher = subjectTeacher.teacherId;

    const created = await createClass(director, { name: "Report Class" });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    ids.classA = created.sectionId;
    expect(await setClassTeacher(director, { sectionId: ids.classA, teacherId: ids.classTeacher })).toEqual({ ok: true });
    expect(await addClassSubjects(director, { sectionId: ids.classA, titles: ["English", "Maths"] })).toEqual({ ok: true });

    const english = await prisma.courseOffering.findFirst({
      where: { sectionId: ids.classA, course: { title: "English" } },
      select: { id: true },
    });
    const maths = await prisma.courseOffering.findFirst({
      where: { sectionId: ids.classA, course: { title: "Maths" } },
      select: { id: true },
    });
    ids.englishId = english?.id ?? "";
    ids.mathsId = maths?.id ?? "";
    expect(await assignClassSubjectTeacher(director, { offeringId: ids.englishId, teacherId: ids.subjectTeacher })).toEqual({
      ok: true,
    });

    expect(
      await createStudentAccount(director, {
        sectionId: ids.classA,
        displayName: "Student Ada",
        learnerCode: `RCA${ids.centerId.slice(0, 4)}`,
        ageBand: "AGE_9_11",
        pin: "1234",
      }),
    ).toEqual({ ok: true });
    expect(
      await createStudentAccount(director, {
        sectionId: ids.classA,
        displayName: "Student Ben",
        learnerCode: `RCB${ids.centerId.slice(0, 4)}`,
        ageBand: "AGE_9_11",
        pin: "1234",
      }),
    ).toEqual({ ok: true });

    const learners = await prisma.learnerProfile.findMany({
      where: { centerId: ids.centerId },
      select: { id: true, displayName: true, userId: true },
    });
    ids.studentA = learners.find((row) => row.displayName === "Student Ada")?.id ?? "";
    ids.studentB = learners.find((row) => row.displayName === "Student Ben")?.id ?? "";
    ids.studentUserA = learners.find((row) => row.displayName === "Student Ada")?.userId ?? "";

    const teacher = await actor(ids.classTeacher);
    const otherTeacher = await actor(ids.subjectTeacher);
    const student = await actor(ids.studentUserA);

    expect(await listReportCardClasses(otherTeacher)).toEqual([]);
    expect(await listReportCardStudents(otherTeacher, ids.classA)).toBeNull();
    expect(await readReportCard(otherTeacher, ids.classA, ids.studentA)).toBeNull();
    expect(await listReportCardClasses(student)).toBeNull();
    expect(await readReportCard(student, ids.classA, ids.studentA)).toBeNull();
    expect(await saveReportCard(otherTeacher, {
      sectionId: ids.classA,
      learnerId: ids.studentA,
      term1Attendance: "",
      term2Attendance: "",
      term1Attitude: "",
      term2Attitude: "",
      term1Comments: "",
      term2Comments: "",
      extracurricular: "",
      marks: [],
    })).toEqual({ ok: false, message: "You cannot save this report card." });

    const saved = await saveReportCard(teacher, {
      sectionId: ids.classA,
      learnerId: ids.studentA,
      term1Attendance: "40 days",
      term2Attendance: "",
      term1Attitude: "Good",
      term2Attitude: "",
      term1Comments: "Reads well",
      term2Comments: "",
      extracurricular: "Choir",
      marks: [
        { offeringId: ids.englishId, term1Mark: "70", term2Mark: "" },
        { offeringId: ids.mathsId, term1Mark: "", term2Mark: "" },
      ],
    });
    expect(saved).toEqual({ ok: true });

    const card = await readReportCard(teacher, ids.classA, ids.studentA);
    expect(card?.subjects.find((row) => row.title === "Maths")?.term1Mark).toBeNull();
    expect(card?.term1.total).toBeNull();
    expect(card?.term1.percentage).toBeNull();
    expect(card?.term1.grade).toBeNull();
    expect(card?.term1Position).toBeNull();
    expect(card?.extracurricular).toBe("Choir");
    expect(await readReportCard(director, ids.classA, ids.studentA)).not.toBeNull();
  });

  it("shows position only when every student has every mark, and shares equal totals", async () => {
    const teacher = await actor(ids.classTeacher);
    await saveReportCard(teacher, {
      sectionId: ids.classA,
      learnerId: ids.studentA,
      term1Attendance: "40 days",
      term2Attendance: "",
      term1Attitude: "Good",
      term2Attitude: "",
      term1Comments: "Reads well",
      term2Comments: "",
      extracurricular: "Choir",
      marks: [
        { offeringId: ids.englishId, term1Mark: "80", term2Mark: "" },
        { offeringId: ids.mathsId, term1Mark: "80", term2Mark: "" },
      ],
    });
    let ada = await readReportCard(teacher, ids.classA, ids.studentA);
    expect(ada?.term1.total).toBe(160);
    expect(ada?.term1Position).toBeNull();

    await saveReportCard(teacher, {
      sectionId: ids.classA,
      learnerId: ids.studentB,
      term1Attendance: "",
      term2Attendance: "",
      term1Attitude: "",
      term2Attitude: "",
      term1Comments: "",
      term2Comments: "",
      extracurricular: "",
      marks: [
        { offeringId: ids.englishId, term1Mark: "80", term2Mark: "" },
        { offeringId: ids.mathsId, term1Mark: "80", term2Mark: "" },
      ],
    });
    ada = await readReportCard(teacher, ids.classA, ids.studentA);
    const ben = await readReportCard(teacher, ids.classA, ids.studentB);
    expect(ada?.term1.total).toBe(160);
    expect(ada?.term1.percentage).toBe(80);
    expect(ada?.term1.grade).toBe("A");
    expect(ada?.term1Position).toBe(1);
    expect(ben?.term1Position).toBe(1);
  });

  it("fills the print pages from registration and leaves parent UN ID blank", async () => {
    const director = await actor(ids.director);
    const saved = await saveRegistration(
      director,
      blankRegistration({
        learnerId: ids.studentA,
        displayName: "Student Ada",
        sectionId: ids.classA,
        gender: "FEMALE",
        dateOfBirth: "2015-03-12",
        placeOfBirth: "Example Town",
        nationality: "Example Nation",
        siblingCount: "1",
        unhcrNumber: "UNHCR-DEMO-ADA",
        fatherName: "Father Example",
        fatherNationality: "Example Nation",
        fatherPhone: "000",
        motherName: "Mother Example",
        homeAddress: "Demo Street 1",
      }),
    );
    expect(saved.ok).toBe(true);
    const teacher = await actor(ids.classTeacher);
    const printed = await readReportCardPrint(teacher, ids.classA, ids.studentA);
    expect(printed?.displayName).toBe("Student Ada");
    expect(printed?.dateOfBirth).toBe("2015-03-12");
    expect(printed?.unhcrNumber).toBe("UNHCR-DEMO-ADA");
    expect(printed?.gender).toBe("Female");
    expect(printed?.homeAddress).toBe("Demo Street 1");
    expect(printed?.fatherName).toBe("Father Example");
    expect(printed?.fatherUnhcr).toBe("");
    expect(printed?.classYears.some((row) => row.className === "Report Class")).toBe(true);
  });
});
