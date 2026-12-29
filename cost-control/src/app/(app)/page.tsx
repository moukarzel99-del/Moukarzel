import { Suspense } from "react";
import { getMember, getProjects } from "@/lib/session";

// The landing page after login. The dashboards replace it in the next phase.
export default function HomePage() {
  return (
    <Suspense fallback={<div className="h-10 max-w-md bg-line" />}>
      <CurrentProject />
    </Suspense>
  );
}

async function CurrentProject() {
  const [member, { current }] = await Promise.all([getMember(), getProjects()]);

  if (!member.role) {
    return (
      <Message title="Your account has no role yet">
        Ask a project manager to give you one. Until then you cannot see any project.
      </Message>
    );
  }
  if (!current) {
    return <Message title="No projects yet">Projects appear here once a project manager adds one.</Message>;
  }

  const facts = [
    ["Code", current.code],
    ["Location", current.location ?? "Not entered"],
    ["Apartments", current.units.toLocaleString("en")],
    ["Floor area", `${current.gross_floor_area_m2.toLocaleString("en")} m²`],
    ["Start", day(current.start_date)],
    ["End", day(current.end_date)],
  ];
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{current.name}</h1>
      <dl className="mt-6 max-w-md divide-y divide-line border-y border-line-strong">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-6 py-2.5">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-4 max-w-prose text-muted">{children}</p>
    </>
  );
}

const day = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
