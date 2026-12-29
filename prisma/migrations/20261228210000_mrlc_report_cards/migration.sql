-- MRLC report cards. Existing gradebook rows stay. A missing mark is stored
-- as NULL so it is never counted as zero on the printed card.

CREATE TABLE "report_cards" (
    "id" UUID NOT NULL,
    "centerId" UUID NOT NULL,
    "sectionId" UUID NOT NULL,
    "learnerId" UUID NOT NULL,
    "academicYear" INTEGER NOT NULL,
    "term1Attendance" VARCHAR(40),
    "term2Attendance" VARCHAR(40),
    "term1Attitude" VARCHAR(80),
    "term2Attitude" VARCHAR(80),
    "term1Comments" VARCHAR(1000),
    "term2Comments" VARCHAR(1000),
    "extracurricular" VARCHAR(1000),
    "recordedById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "report_cards_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "report_card_marks" (
    "id" UUID NOT NULL,
    "reportCardId" UUID NOT NULL,
    "offeringId" UUID NOT NULL,
    "term1Mark" INTEGER,
    "term2Mark" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "report_card_marks_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "report_cards_learnerId_sectionId_academicYear_key" ON "report_cards"("learnerId", "sectionId", "academicYear");
CREATE INDEX "report_cards_sectionId_academicYear_idx" ON "report_cards"("sectionId", "academicYear");
CREATE INDEX "report_cards_centerId_idx" ON "report_cards"("centerId");
CREATE UNIQUE INDEX "report_card_marks_reportCardId_offeringId_key" ON "report_card_marks"("reportCardId", "offeringId");
CREATE INDEX "report_card_marks_offeringId_idx" ON "report_card_marks"("offeringId");

ALTER TABLE "report_cards" ADD CONSTRAINT "report_cards_centerId_fkey" FOREIGN KEY ("centerId") REFERENCES "centers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "report_cards" ADD CONSTRAINT "report_cards_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "report_cards" ADD CONSTRAINT "report_cards_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "learner_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "report_cards" ADD CONSTRAINT "report_cards_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "report_card_marks" ADD CONSTRAINT "report_card_marks_reportCardId_fkey" FOREIGN KEY ("reportCardId") REFERENCES "report_cards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "report_card_marks" ADD CONSTRAINT "report_card_marks_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "course_offerings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
