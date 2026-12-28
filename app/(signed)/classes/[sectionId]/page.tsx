import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ClassSetupForms } from "@/components/class-setup-forms";
import { Shell } from "@/components/ui";
import { getActor } from "@/lib/auth/actor";
import { homeForRole } from "@/lib/auth/permissions";
import { readClass } from "@/lib/data/class-setup";

export const instant = false;

export default function ClassDetailPage({ params }: { params: Promise<{ sectionId: string }> }) {
  return (
    <Suspense fallback={<p className="p-4 text-lg">Loading class…</p>}>
      <ClassDetail params={params} />
    </Suspense>
  );
}

async function ClassDetail({ params }: { params: Promise<{ sectionId: string }> }) {
  const { sectionId } = await params;
  const actor = await getActor();
  if (!actor) redirect("/");
  if (actor.role !== "CENTER_DIRECTOR" && actor.role !== "ADMIN") redirect(homeForRole(actor.role));
  const detail = await readClass(actor, sectionId);
  if (!detail) redirect("/classes");
  return (
    <Shell title={detail.name} lede={`${detail.centreName}. Set up this class without leaving the page.`}>
      <p className="text-lg">
        <Link className="underline" href="/classes">
          All classes
        </Link>
      </p>
      <ClassSetupForms detail={detail} />
    </Shell>
  );
}
