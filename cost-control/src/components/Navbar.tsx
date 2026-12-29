import { Suspense } from "react";
import Link from "next/link";
import { logOut } from "@/app/(auth)/actions";
import { ROLES, type Role } from "@/lib/roles";
import { getMember, getProjects } from "@/lib/session";
import { Logo } from "./Logo";
import { ProjectSwitcher } from "./ProjectSwitcher";

export function Navbar() {
  return (
    <header className="border-b border-line-strong bg-surface">
      <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center gap-x-8 gap-y-3 px-5 py-3">
        <Link href="/">
          <Logo />
        </Link>
        {/* On a phone the switcher takes the second row */}
        <div className="order-last w-full sm:order-none sm:w-auto">
          <Suspense fallback={<div className="h-10 bg-line sm:w-96" />}>
            <Projects />
          </Suspense>
        </div>
        <div className="ml-auto flex min-w-0 items-center gap-3">
          <Suspense fallback={<div className="h-6 w-32 bg-line" />}>
            <Person />
          </Suspense>
          <form action={logOut}>
            <button type="submit" className="h-10 border border-line-strong px-3 whitespace-nowrap hover:bg-paper">
              Log out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}

async function Projects() {
  const { projects, current } = await getProjects();
  if (!current) return <span className="text-muted">No projects yet</span>;
  return <ProjectSwitcher projects={projects.map(({ id, code, name }) => ({ id, code, name }))} currentId={current.id} />;
}

async function Person() {
  const member = await getMember();
  return (
    <>
      <span className="truncate font-medium" title={member.email}>
        {member.name}
      </span>
      {member.role && <RoleBadge role={member.role} />}
    </>
  );
}

const BADGES: Record<Role, string> = {
  PM: "border-brand bg-brand text-white",
  QS: "border-[#8a5a00] bg-[#fdf1d8] text-[#6b4600]",
  Engineer: "border-[#2b5c8a] bg-[#e4eef8] text-[#1f4a72]",
};

function RoleBadge({ role }: { role: Role }) {
  return (
    <span title={ROLES.find((r) => r.value === role)?.name} className={`border px-2 py-0.5 text-sm font-medium ${BADGES[role]}`}>
      {role}
    </span>
  );
}
