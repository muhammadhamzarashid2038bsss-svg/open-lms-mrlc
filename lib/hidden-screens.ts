// Old subject attendance, gradebook, and handoff screens stay in the code
// and in the database. MRLC does not use them, so a visit is sent home
// instead of opening the old page. Tables and records are left as they are.

import { redirect } from "next/navigation";
import { getActor } from "@/lib/auth/actor";
import { homeForRole } from "@/lib/auth/permissions";

export async function hideScreen(): Promise<never> {
  const actor = await getActor();
  redirect(actor ? homeForRole(actor.role) : "/");
}
