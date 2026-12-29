"use client";

import { useOptimistic, useTransition } from "react";
import { chooseProject } from "@/app/(app)/actions";

type Props = { projects: { id: string; code: string; name: string }[]; currentId: string };

export function ProjectSwitcher({ projects, currentId }: Props) {
  const [shown, show] = useOptimistic(currentId);
  const [pending, startTransition] = useTransition();

  return (
    <select
      aria-label="Project"
      aria-busy={pending}
      value={shown}
      onChange={(event) => {
        const id = event.target.value;
        const form = new FormData();
        form.set("project", id);
        startTransition(async () => {
          show(id);
          await chooseProject(form);
        });
      }}
      className="h-10 w-full cursor-pointer border border-line-strong bg-surface px-2 font-medium"
    >
      {projects.map((project) => (
        <option key={project.id} value={project.id}>
          {project.code} · {project.name}
        </option>
      ))}
    </select>
  );
}
