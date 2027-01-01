// Who may add or remove students in a class. Directors and admins may manage
// any class in their scope. A class teacher may manage only the class they
// head now, from ClassTeacherAssignment — not subject-teacher assignments.

import type { Actor } from "../auth/permissions";
import { canManageCourse } from "../auth/permissions";
import { prisma } from "../db";

type Db = typeof prisma;

export async function sectionForStudentRoster(
  actor: Actor,
  sectionId: string,
  db: Db = prisma,
): Promise<{ id: string; centerId: string; name: string } | null> {
  const section = await db.section.findUnique({
    where: { id: sectionId },
    select: { id: true, centerId: true, name: true },
  });
  if (!section) return null;
  if (canManageCourse(actor, section.centerId)) return section;
  if (actor.role !== "TEACHER" || actor.centerId !== section.centerId) return null;
  const head = await db.classTeacherAssignment.findFirst({
    where: { sectionId: section.id, teacherId: actor.id, endsOn: null },
    select: { id: true },
  });
  return head ? section : null;
}

export function actorMayManageCentreRoster(actor: Actor, centerId: string): boolean {
  return canManageCourse(actor, centerId);
}