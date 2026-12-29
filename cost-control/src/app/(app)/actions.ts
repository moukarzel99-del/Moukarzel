"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PROJECT_COOKIE, projectCookieOptions } from "@/lib/project-cookie";
import { getProjects } from "@/lib/session";

/** Opens the project chosen in the navbar, if this person may: the same page, or the first one. */
export async function chooseProject(form: FormData) {
  const id = String(form.get("project") ?? "");
  const page = String(form.get("path") ?? "").match(/^\/projects\/[^/]+\/([a-z-]+)$/)?.[1];
  const { projects } = await getProjects();
  if (!projects.some((project) => project.id === id)) redirect("/");

  (await cookies()).set(PROJECT_COOKIE, id, projectCookieOptions);
  redirect(page ? `/projects/${id}/${page}` : "/");
}
