-- MRLC class setup. Existing groups, subjects, enrolments, notes, and marks stay.
-- A class teacher is stored separately from subject teachers, because a
-- volunteer can teach one subject without looking after the whole class.

CREATE TABLE "class_teacher_assignments" (
    "id" UUID NOT NULL,
    "sectionId" UUID NOT NULL,
    "teacherId" UUID NOT NULL,
    "startsOn" DATE NOT NULL,
    "endsOn" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "class_teacher_assignments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "class_teacher_assignments_sectionId_teacherId_startsOn_key" ON "class_teacher_assignments"("sectionId", "teacherId", "startsOn");
CREATE INDEX "class_teacher_assignments_teacherId_endsOn_idx" ON "class_teacher_assignments"("teacherId", "endsOn");
CREATE INDEX "class_teacher_assignments_sectionId_endsOn_idx" ON "class_teacher_assignments"("sectionId", "endsOn");

-- One open class teacher per class, and one class per class teacher.
CREATE UNIQUE INDEX "class_teacher_assignments_one_open_section" ON "class_teacher_assignments"("sectionId") WHERE "endsOn" IS NULL;
CREATE UNIQUE INDEX "class_teacher_assignments_one_open_teacher" ON "class_teacher_assignments"("teacherId") WHERE "endsOn" IS NULL;

ALTER TABLE "class_teacher_assignments" ADD CONSTRAINT "class_teacher_assignments_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "class_teacher_assignments" ADD CONSTRAINT "class_teacher_assignments_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A student belongs to one class at a time. Older withdrawn or completed rows stay as history.
CREATE UNIQUE INDEX "enrollments_one_active_learner" ON "enrollments"("learnerId") WHERE "status" = 'ACTIVE';
