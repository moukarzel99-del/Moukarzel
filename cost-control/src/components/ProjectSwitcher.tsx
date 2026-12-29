"use client";

import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { chooseProject } from "@/app/(app)/actions";

type Props = { projects: { id: string; code: string; name: string }[]; currentId: string };

/** The project dropdown, and the links to the pages of the chosen project */
export function ProjectSwitcher({ projects, currentId }: Props) {
  const path = usePathname();
  const { id: openId } = useParams<{ id?: string }>();
  const current = projects.find((project) => project.id === openId)?.id ?? currentId;
  const [shown, show] = useOptimistic(current);
  const [pending, startTransition] = useTransition();
  const importPath = `/projects/${shown}/import`;

  return (
    <div className="flex items-center gap-x-6 gap-y-2">
      <select
        aria-label="Project"
        aria-busy={pending}
        value={shown}
        onChange={(event) => {
          const id = event.target.value;
          const form = new FormData();
          form.set("project", id);
          form.set("path", path);
          startTransition(async () => {
            show(id);
            await chooseProject(form);
          });
        }}
        className="h-10 min-w-0 flex-1 cursor-pointer border border-line-strong bg-surface px-2 font-medium sm:min-w-64"
      >
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.code} · {project.name}
          </option>
        ))}
      </select>
      <Link
        href={importPath}
        aria-current={path === importPath ? "page" : undefined}
        className="whitespace-nowrap underline-offset-8 hover:underline aria-[current=page]:font-medium aria-[current=page]:underline aria-[current=page]:decoration-2"
      >
        Import BOQ
      </Link>
    </div>
  );
}
