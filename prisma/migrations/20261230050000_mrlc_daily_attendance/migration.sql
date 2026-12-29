-- One daily register per class. Marks hang off that row. A second save the
-- same day updates the same register instead of adding another day.

CREATE TABLE "daily_class_attendance" (
    "id" UUID NOT NULL,
    "centerId" UUID NOT NULL,
    "sectionId" UUID NOT NULL,
    "takenOn" DATE NOT NULL,
    "revision" INTEGER NOT NULL,
    "lastClientSaveId" TEXT NOT NULL,
    "recordedById" UUID NOT NULL,
    "deviceId" UUID,
    "savedAt" TIMESTAMP(3) NOT NULL,
    "createdOffline" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_class_attendance_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "daily_class_attendance_marks" (
    "id" UUID NOT NULL,
    "dailyAttendanceId" UUID NOT NULL,
    "learnerId" UUID NOT NULL,
    "status" "AttendanceStatus" NOT NULL,
    "reasonCode" "AbsenceReasonCode",

    CONSTRAINT "daily_class_attendance_marks_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "daily_class_attendance_lastClientSaveId_key" ON "daily_class_attendance"("lastClientSaveId");
CREATE UNIQUE INDEX "daily_class_attendance_sectionId_takenOn_key" ON "daily_class_attendance"("sectionId", "takenOn");
CREATE INDEX "daily_class_attendance_centerId_takenOn_idx" ON "daily_class_attendance"("centerId", "takenOn");
CREATE UNIQUE INDEX "daily_class_attendance_marks_dailyAttendanceId_learnerId_key" ON "daily_class_attendance_marks"("dailyAttendanceId", "learnerId");
CREATE INDEX "daily_class_attendance_marks_learnerId_idx" ON "daily_class_attendance_marks"("learnerId");

ALTER TABLE "daily_class_attendance" ADD CONSTRAINT "daily_class_attendance_centerId_fkey" FOREIGN KEY ("centerId") REFERENCES "centers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "daily_class_attendance" ADD CONSTRAINT "daily_class_attendance_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "daily_class_attendance" ADD CONSTRAINT "daily_class_attendance_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "daily_class_attendance" ADD CONSTRAINT "daily_class_attendance_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "devices"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "daily_class_attendance_marks" ADD CONSTRAINT "daily_class_attendance_marks_dailyAttendanceId_fkey" FOREIGN KEY ("dailyAttendanceId") REFERENCES "daily_class_attendance"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "daily_class_attendance_marks" ADD CONSTRAINT "daily_class_attendance_marks_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "learner_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
