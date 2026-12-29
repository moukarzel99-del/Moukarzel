import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ImportBoq } from "@/components/import/ImportBoq";
import { NoRole } from "@/components/Message";
import { getBoqItems } from "@/lib/boq";
import { getMember, getProjects } from "@/lib/session";

export const metadata: Metadata = { title: "Import BOQ" };

type Props = PageProps<"/projects/[id]/import">;

export default function ImportPage({ params }: Props) {
  return (
    <Suspense fallback={<div className="h-10 max-w-md bg-line" />}>
      <Import params={params} />
    </Suspense>
  );
}

async function Import({ params }: Pick<Props, "params">) {
  const [{ id }, member, { projects }] = await Promise.all([params, getMember(), getProjects()]);
  // PM, QS and Engineer may import. The database checks it again (import_boq_items in schema.sql).
  if (!member.role) return <NoRole />;
  const project = projects.find((project) => project.id === id);
  if (!project) notFound();

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Import BOQ</h1>
      <p className="mt-2 text-muted">Bring quantities from a Revit schedule or an Excel BOQ into {project.name}.</p>
      <ImportBoq key={project.id} projectId={project.id} role={member.role} items={await getBoqItems(project.id)} />
    </>
  );
}
