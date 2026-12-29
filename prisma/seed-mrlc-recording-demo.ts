// Invented recording demo for the MRLC copy. Names end in "Sample" so a
// screen recording cannot be mistaken for a real child. Identity numbers
// stay empty on purpose: a demo must not look like a stored UNHCR, passport,
// or community card.
//
// Safe to run twice. The script only inserts missing rows and renames
// placeholder students such as "Student Form 1 1". It never deletes a row.
// Esther Sample is left with no registration and no marks so those screens
// can be filled on camera.
//
// New Standard 5 students use the same PIN as the other invented MRLC
// students from the local class setup.

import type { AgeBand, Gender } from "../generated/prisma/client";
import { hashSecret } from "../lib/auth/password";
import { prisma } from "../lib/db";

const STUDENT_PIN = "1357";

const PLACEHOLDER_NAMES: Record<string, string> = {
  "FORM1-1": "Farah Sample",
  "FORM1-2": "Grace Sample",
  "FORM2-1": "Hassan Sample",
  "FORM2-2": "Iris Sample",
  "FORM3-1": "Jamal Sample",
  "FORM3-2": "Kira Sample",
  "K1A-1": "Leo Sample",
  "K1A-2": "Maya Sample",
  "K1B-1": "Noah Sample",
  "K1B-2": "Olivia Sample",
  "K2-1": "Priya Sample",
  "K2-2": "Quinn Sample",
  "STANDARD1-1": "Rosa Sample",
  "STANDARD1-2": "Sam Sample",
  "STANDARD2-1": "Tara Sample",
  "STANDARD2-2": "Umar Sample",
  "STANDARD3-1": "Vera Sample",
  "STANDARD3-2": "Will Sample",
  "STANDARD4-1": "Yasmin Sample",
  "STANDARD4-2": "Zara Sample",
  "STANDARD5-1": "Anna Sample",
  "STANDARD5-2": "Ben Sample",
  "STANDARD6-1": "Adam Sample",
  "STANDARD6-2": "Bella Sample",
};

const STANDARD_FIVE = [
  { learnerCode: "STANDARD5-1", displayName: "Anna Sample" },
  { learnerCode: "STANDARD5-2", displayName: "Ben Sample" },
  { learnerCode: "STANDARD5-3", displayName: "Clara Sample" },
  { learnerCode: "STANDARD5-4", displayName: "David Sample" },
  { learnerCode: "STANDARD5-5", displayName: "Esther Sample" },
] as const;

type FamilySeed = {
  fatherName: string;
  fatherAge: number;
  fatherNationality: string;
  fatherTribe: string;
  fatherPhone: string;
  fatherEmail: string;
  motherName: string;
  motherAge: number;
  motherNationality: string;
  motherTribe: string;
  motherPhone: string;
  motherEmail: string;
  homeAddress: string;
};

type RegistrationSeed = {
  displayName: string;
  gender: Gender;
  dateOfBirth: string;
  placeOfBirth: string;
  nationality: string;
  spokenDialect: string;
  siblingCount: number;
  myanmarLevel: string;
  arrivedInMalaysiaOn: string;
  previousStudyPlace: string;
  previousStudyDuration: string;
  familyKey: "anna" | "siblings" | "david";
};

type ReportSeed = {
  displayName: string;
  marks: Record<string, { term1: number; term2: number }>;
  term1Attendance: string;
  term2Attendance: string;
  term1Attitude: string;
  term2Attitude: string;
  term1Comments: string;
  term2Comments: string;
  extracurricular: string;
};

const FAMILIES: Record<RegistrationSeed["familyKey"], FamilySeed> = {
  anna: {
    fatherName: "Daniel Sample",
    fatherAge: 38,
    fatherNationality: "Sample",
    fatherTribe: "Demo",
    fatherPhone: "0100001001",
    fatherEmail: "daniel.sample@example.invalid",
    motherName: "Maria Sample",
    motherAge: 36,
    motherNationality: "Sample",
    motherTribe: "Demo",
    motherPhone: "0100001002",
    motherEmail: "maria.sample@example.invalid",
    homeAddress: "12 Sample Lane, Demo Town",
  },
  siblings: {
    fatherName: "Peter Sample",
    fatherAge: 41,
    fatherNationality: "Sample",
    fatherTribe: "Demo",
    fatherPhone: "0100002001",
    fatherEmail: "peter.sample@example.invalid",
    motherName: "Ruth Sample",
    motherAge: 39,
    motherNationality: "Sample",
    motherTribe: "Demo",
    motherPhone: "0100002002",
    motherEmail: "ruth.sample@example.invalid",
    homeAddress: "8 Example Road, Demo Town",
  },
  david: {
    fatherName: "Joseph Sample",
    fatherAge: 40,
    fatherNationality: "Sample",
    fatherTribe: "Demo",
    fatherPhone: "0100003001",
    fatherEmail: "joseph.sample@example.invalid",
    motherName: "Hannah Sample",
    motherAge: 37,
    motherNationality: "Sample",
    motherTribe: "Demo",
    motherPhone: "0100003002",
    motherEmail: "hannah.sample@example.invalid",
    homeAddress: "3 Practice Street, Demo Town",
  },
};

const REGISTRATIONS: RegistrationSeed[] = [
  {
    displayName: "Anna Sample",
    gender: "FEMALE",
    dateOfBirth: "2015-03-12",
    placeOfBirth: "Demo Town",
    nationality: "Sample",
    spokenDialect: "Sample dialect",
    siblingCount: 1,
    myanmarLevel: "Standard 4",
    arrivedInMalaysiaOn: "2022-06-01",
    previousStudyPlace: "Demo Learning Room",
    previousStudyDuration: "1 year",
    familyKey: "anna",
  },
  {
    displayName: "Ben Sample",
    gender: "MALE",
    dateOfBirth: "2015-07-04",
    placeOfBirth: "Demo Town",
    nationality: "Sample",
    spokenDialect: "Sample dialect",
    siblingCount: 2,
    myanmarLevel: "Standard 4",
    arrivedInMalaysiaOn: "2021-11-15",
    previousStudyPlace: "Demo Learning Room",
    previousStudyDuration: "2 years",
    familyKey: "siblings",
  },
  {
    displayName: "Clara Sample",
    gender: "FEMALE",
    dateOfBirth: "2016-01-20",
    placeOfBirth: "Demo Town",
    nationality: "Sample",
    spokenDialect: "Sample dialect",
    siblingCount: 2,
    myanmarLevel: "Standard 3",
    arrivedInMalaysiaOn: "2021-11-15",
    previousStudyPlace: "Demo Learning Room",
    previousStudyDuration: "2 years",
    familyKey: "siblings",
  },
  {
    displayName: "David Sample",
    gender: "MALE",
    dateOfBirth: "2015-11-08",
    placeOfBirth: "Demo Town",
    nationality: "Sample",
    spokenDialect: "Sample dialect",
    siblingCount: 0,
    myanmarLevel: "Standard 4",
    arrivedInMalaysiaOn: "2023-02-10",
    previousStudyPlace: "None recorded",
    previousStudyDuration: "None",
    familyKey: "david",
  },
];

// Marks vary on purpose. Ben's first-term Maths mark is below 50 so the
// printed card can show a fail without every subject looking the same.
const REPORTS: ReportSeed[] = [
  {
    displayName: "Anna Sample",
    marks: {
      Science: { term1: 84, term2: 88 },
      English: { term1: 91, term2: 89 },
      Bible: { term1: 86, term2: 90 },
      Maths: { term1: 78, term2: 82 },
      Computer: { term1: 80, term2: 85 },
    },
    term1Attendance: "48 of 50 days",
    term2Attendance: "47 of 50 days",
    term1Attitude: "Careful and kind",
    term2Attitude: "Helps classmates",
    term1Comments: "Anna reads clearly and finishes written work on time.",
    term2Comments: "Anna explains maths steps to others and keeps neat notes.",
    extracurricular: "Class reading helper",
  },
  {
    displayName: "Ben Sample",
    marks: {
      Science: { term1: 67, term2: 71 },
      English: { term1: 73, term2: 70 },
      Bible: { term1: 75, term2: 78 },
      Maths: { term1: 42, term2: 54 },
      Computer: { term1: 69, term2: 72 },
    },
    term1Attendance: "44 of 50 days",
    term2Attendance: "46 of 50 days",
    term1Attitude: "Quiet but willing",
    term2Attitude: "Asks for help sooner",
    term1Comments: "Ben tries hard in class. Maths needs more short practice.",
    term2Comments: "Ben improved in Maths and now checks his answers.",
    extracurricular: "Football club",
  },
  {
    displayName: "Clara Sample",
    marks: {
      Science: { term1: 72, term2: 76 },
      English: { term1: 81, term2: 83 },
      Bible: { term1: 79, term2: 77 },
      Maths: { term1: 68, term2: 74 },
      Computer: { term1: 70, term2: 73 },
    },
    term1Attendance: "49 of 50 days",
    term2Attendance: "48 of 50 days",
    term1Attitude: "Friendly and steady",
    term2Attitude: "Works well in pairs",
    term1Comments: "Clara writes clear sentences and listens carefully.",
    term2Comments: "Clara is more confident when she reads aloud.",
    extracurricular: "Choir",
  },
  {
    displayName: "David Sample",
    marks: {
      Science: { term1: 58, term2: 63 },
      English: { term1: 61, term2: 66 },
      Bible: { term1: 70, term2: 68 },
      Maths: { term1: 55, term2: 60 },
      Computer: { term1: 64, term2: 69 },
    },
    term1Attendance: "41 of 50 days",
    term2Attendance: "45 of 50 days",
    term1Attitude: "Needs reminders",
    term2Attitude: "More focused in class",
    term1Comments: "David understands spoken work better than long written tasks.",
    term2Comments: "David now finishes most class exercises before the bell.",
    extracurricular: "Art club",
  },
];

function dateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function ageFromBirthDate(dateOfBirth: Date, today = new Date()): number {
  let age = today.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const monthDiff = today.getUTCMonth() - dateOfBirth.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getUTCDate() < dateOfBirth.getUTCDate())) age -= 1;
  return age;
}

function ageBandFromYears(age: number): AgeBand {
  if (age < 6) return "UNDER_6";
  if (age <= 8) return "AGE_6_8";
  if (age <= 11) return "AGE_9_11";
  if (age <= 14) return "AGE_12_14";
  if (age <= 17) return "AGE_15_17";
  if (age <= 24) return "AGE_18_24";
  return "AGE_25_PLUS";
}

function isPlaceholderName(name: string): boolean {
  return /^Student .+$/.test(name);
}

async function renamePlaceholders(centerId: string): Promise<number> {
  const learners = await prisma.learnerProfile.findMany({
    where: { centerId },
    select: { id: true, learnerCode: true, displayName: true },
  });
  let renamed = 0;
  for (const learner of learners) {
    const nextName = PLACEHOLDER_NAMES[learner.learnerCode];
    if (!nextName) continue;
    if (!isPlaceholderName(learner.displayName)) continue;
    await prisma.learnerProfile.update({
      where: { id: learner.id },
      data: { displayName: nextName },
    });
    renamed += 1;
  }
  return renamed;
}

async function ensureStandardFiveStudent(
  centerId: string,
  sectionId: string,
  learnerCode: string,
  displayName: string,
  pinHash: string,
  enrolledOn: Date,
): Promise<string> {
  const existing = await prisma.learnerProfile.findUnique({
    where: { centerId_learnerCode: { centerId, learnerCode } },
    select: { id: true, displayName: true },
  });
  if (existing) {
    // Only rewrite a leftover placeholder. A name already typed on camera stays.
    if (isPlaceholderName(existing.displayName)) {
      await prisma.learnerProfile.update({
        where: { id: existing.id },
        data: { displayName },
      });
    }
    const enrolled = await prisma.enrollment.findUnique({
      where: { sectionId_learnerId: { sectionId, learnerId: existing.id } },
      select: { id: true },
    });
    if (!enrolled) {
      await prisma.enrollment.create({
        data: { sectionId, learnerId: existing.id, status: "ACTIVE", enrolledOn },
      });
    }
    return existing.id;
  }

  const named = await prisma.learnerProfile.findFirst({
    where: { centerId, displayName },
    select: { id: true },
  });
  if (named) return named.id;

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { centerId, role: "STUDENT", active: true },
    });
    const profile = await tx.learnerProfile.create({
      data: {
        userId: user.id,
        centerId,
        learnerCode,
        displayName,
        ageBand: "AGE_9_11",
        pinHash,
      },
    });
    await tx.enrollment.create({
      data: { sectionId, learnerId: profile.id, status: "ACTIVE", enrolledOn },
    });
    return profile.id;
  });
}

async function familyIdFor(
  centerId: string,
  familyKey: RegistrationSeed["familyKey"],
  siblingLearnerIds: string[],
): Promise<string> {
  if (familyKey === "siblings") {
    const existing = await prisma.studentRegistration.findFirst({
      where: { learnerId: { in: siblingLearnerIds } },
      select: { familyId: true },
    });
    if (existing) return existing.familyId;
  }
  const family = FAMILIES[familyKey];
  const created = await prisma.familyRecord.create({
    data: { centerId, ...family },
    select: { id: true },
  });
  return created.id;
}

async function ensureRegistration(
  centerId: string,
  learnerId: string,
  seed: RegistrationSeed,
  siblingLearnerIds: string[],
): Promise<boolean> {
  const existing = await prisma.studentRegistration.findUnique({
    where: { learnerId },
    select: { id: true },
  });
  if (existing) return false;

  const familyId = await familyIdFor(centerId, seed.familyKey, siblingLearnerIds);
  const dateOfBirth = dateOnly(seed.dateOfBirth);
  await prisma.studentRegistration.create({
    data: {
      centerId,
      learnerId,
      familyId,
      gender: seed.gender,
      dateOfBirth,
      placeOfBirth: seed.placeOfBirth,
      nationality: seed.nationality,
      spokenDialect: seed.spokenDialect,
      siblingCount: seed.siblingCount,
      myanmarLevel: seed.myanmarLevel,
      arrivedInMalaysiaOn: dateOnly(seed.arrivedInMalaysiaOn),
      previousStudyPlace: seed.previousStudyPlace,
      previousStudyDuration: seed.previousStudyDuration,
      unhcrNumber: null,
      passportNumber: null,
      communityCardNumber: null,
    },
  });
  await prisma.learnerProfile.update({
    where: { id: learnerId },
    data: { ageBand: ageBandFromYears(ageFromBirthDate(dateOfBirth)) },
  });
  return true;
}

async function ensureReportCard(
  centerId: string,
  sectionId: string,
  learnerId: string,
  recordedById: string,
  academicYear: number,
  seed: ReportSeed,
  offerings: { id: string; title: string }[],
): Promise<boolean> {
  const existing = await prisma.reportCard.findUnique({
    where: { learnerId_sectionId_academicYear: { learnerId, sectionId, academicYear } },
    select: { id: true, marks: { select: { offeringId: true } } },
  });

  const cardId =
    existing?.id ??
    (
      await prisma.reportCard.create({
        data: {
          centerId,
          sectionId,
          learnerId,
          academicYear,
          term1Attendance: seed.term1Attendance,
          term2Attendance: seed.term2Attendance,
          term1Attitude: seed.term1Attitude,
          term2Attitude: seed.term2Attitude,
          term1Comments: seed.term1Comments,
          term2Comments: seed.term2Comments,
          extracurricular: seed.extracurricular,
          recordedById,
        },
        select: { id: true },
      })
    ).id;

  const present = new Set(existing?.marks.map((row) => row.offeringId) ?? []);
  let addedMarks = false;
  for (const offering of offerings) {
    if (present.has(offering.id)) continue;
    const mark = seed.marks[offering.title];
    if (!mark) continue;
    await prisma.reportCardMark.create({
      data: {
        reportCardId: cardId,
        offeringId: offering.id,
        term1Mark: mark.term1,
        term2Mark: mark.term2,
      },
    });
    addedMarks = true;
  }
  return !existing || addedMarks;
}

async function main() {
  const center = await prisma.center.findUnique({ where: { code: "MRLC" } });
  if (!center) {
    throw new Error("MRLC centre is missing. Run npm run db:seed:mrlc first.");
  }

  const renamed = await renamePlaceholders(center.id);

  const section = await prisma.section.findFirst({
    where: { centerId: center.id, name: "Standard 5" },
    select: { id: true },
  });
  if (!section) {
    throw new Error("Standard 5 is missing. Run npm run db:seed:mrlc first.");
  }

  const pinHash = hashSecret(STUDENT_PIN);
  const enrolledOn = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()));
  const learnerIds = new Map<string, string>();
  for (const student of STANDARD_FIVE) {
    const learnerId = await ensureStandardFiveStudent(
      center.id,
      section.id,
      student.learnerCode,
      student.displayName,
      pinHash,
      enrolledOn,
    );
    learnerIds.set(student.displayName, learnerId);
  }

  const siblingLearnerIds = ["Ben Sample", "Clara Sample"]
    .map((name) => learnerIds.get(name))
    .filter((id): id is string => Boolean(id));

  let registrationsAdded = 0;
  for (const seed of REGISTRATIONS) {
    const learnerId = learnerIds.get(seed.displayName);
    if (!learnerId) continue;
    if (await ensureRegistration(center.id, learnerId, seed, siblingLearnerIds)) registrationsAdded += 1;
  }

  const classTeacher = await prisma.classTeacherAssignment.findFirst({
    where: { sectionId: section.id, endsOn: null },
    select: { teacherId: true },
  });
  const recorder =
    classTeacher ??
    (await prisma.user.findFirst({
      where: { centerId: center.id, role: { in: ["CENTER_DIRECTOR", "ADMIN"] }, active: true },
      select: { id: true },
    }).then((row) => (row ? { teacherId: row.id } : null)));
  if (!recorder) {
    throw new Error("No class teacher, director, or admin can record the demo marks.");
  }

  const offerings = await prisma.courseOffering.findMany({
    where: { sectionId: section.id, active: true },
    select: { id: true, course: { select: { title: true } } },
  });
  const offeringRows = offerings.map((row) => ({ id: row.id, title: row.course.title }));
  const academicYear = new Date().getUTCFullYear();

  let reportsAdded = 0;
  for (const seed of REPORTS) {
    const learnerId = learnerIds.get(seed.displayName);
    if (!learnerId) continue;
    if (await ensureReportCard(center.id, section.id, learnerId, recorder.teacherId, academicYear, seed, offeringRows)) {
      reportsAdded += 1;
    }
  }

  const estherId = learnerIds.get("Esther Sample");
  const esther = estherId
    ? await prisma.learnerProfile.findUnique({
        where: { id: estherId },
        select: { registration: { select: { id: true } }, reportCards: { select: { id: true } } },
      })
    : null;

  console.log(`Renamed ${renamed} placeholder students.`);
  console.log(`Standard 5 now has Anna, Ben, Clara, David, and Esther Sample.`);
  console.log(`Added ${registrationsAdded} registration rows and ${reportsAdded} report cards.`);
  console.log(
    esther && !esther.registration && esther.reportCards.length === 0
      ? "Esther Sample still has no registration and no marks."
      : "Esther Sample already has registration or marks, and this script left them in place.",
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
