"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getProjects, PROJECT_COOKIE } from "@/lib/session";

/** Remembers the project chosen in the navbar, if this person may open it. */
export async function chooseProject(form: FormData) {
  const id = String(form.get("project") ?? "");
  const { projects } = await getProjects();
  if (projects.some((project) => project.id === id)) {
    (await cookies()).set(PROJECT_COOKIE, id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  redirect("/");
}
