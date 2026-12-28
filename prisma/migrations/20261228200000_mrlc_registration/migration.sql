-- MRLC registration details. Existing learners, classes, and enrolments stay.
-- One family row can belong to several children. Identity numbers are stored
-- only on the student registration row and are not copied into other tables.

CREATE TABLE "family_records" (
    "id" UUID NOT NULL,
    "centerId" UUID NOT NULL,
    "fatherName" TEXT,
    "fatherAge" INTEGER,
    "fatherNationality" TEXT,
    "fatherTribe" TEXT,
    "fatherPhone" TEXT,
    "fatherEmail" TEXT,
    "motherName" TEXT,
    "motherAge" INTEGER,
    "motherNationality" TEXT,
    "motherTribe" TEXT,
    "motherPhone" TEXT,
    "motherEmail" TEXT,
    "homeAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "family_records_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "student_registrations" (
    "id" UUID NOT NULL,
    "centerId" UUID NOT NULL,
    "learnerId" UUID NOT NULL,
    "familyId" UUID NOT NULL,
    "gender" "Gender",
    "dateOfBirth" DATE,
    "placeOfBirth" TEXT,
    "nationality" TEXT,
    "spokenDialect" TEXT,
    "siblingCount" INTEGER,
    "myanmarLevel" TEXT,
    "arrivedInMalaysiaOn" DATE,
    "previousStudyPlace" TEXT,
    "previousStudyDuration" TEXT,
    "unhcrNumber" TEXT,
    "passportNumber" TEXT,
    "communityCardNumber" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_registrations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "family_records_centerId_idx" ON "family_records"("centerId");
CREATE UNIQUE INDEX "student_registrations_learnerId_key" ON "student_registrations"("learnerId");
CREATE INDEX "student_registrations_centerId_idx" ON "student_registrations"("centerId");
CREATE INDEX "student_registrations_familyId_idx" ON "student_registrations"("familyId");

ALTER TABLE "family_records" ADD CONSTRAINT "family_records_centerId_fkey" FOREIGN KEY ("centerId") REFERENCES "centers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "student_registrations" ADD CONSTRAINT "student_registrations_centerId_fkey" FOREIGN KEY ("centerId") REFERENCES "centers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "student_registrations" ADD CONSTRAINT "student_registrations_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "learner_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "student_registrations" ADD CONSTRAINT "student_registrations_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "family_records"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
