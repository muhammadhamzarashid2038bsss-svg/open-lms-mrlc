import type { ReactNode } from "react";

export function AdminDashboard({
  notice,
  sections,
}: {
  notice: ReactNode;
  sections: ReactNode;
}) {
  return (
    <>
      {notice}
      <section id="sections" data-nav-target="" aria-labelledby="sections-heading" className="flex flex-col gap-3">
        <h2 id="sections-heading" className="text-xl font-semibold">
          Sections
        </h2>
        {sections}
      </section>
    </>
  );
}