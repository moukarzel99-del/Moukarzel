import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { PROJECT_COOKIE } from "./project-cookie";
import type { Role } from "./roles";

export type Member = { name: string; email: string; role: Role | null };

/** The signed-in person. Sends anyone else to the login page. */
export const getMember = cache(async (): Promise<Member> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name, email, role")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw new Error(`Could not read the profile: ${error.message}`);

  // No profile: the account is older than the database tables, or a PM removed it.
  if (!profile) return { name: user.email ?? "", email: user.email ?? "", role: null };
  return { name: profile.full_name, email: profile.email, role: profile.role };
});

/** Every project this person may open, and the one chosen in the navbar. */
export const getProjects = cache(async () => {
  await getMember();
  const supabase = await createClient();
  const { data: projects, error } = await supabase
    .from("projects")
    .select("id, code, name, location, units, gross_floor_area_m2, start_date, end_date")
    .order("name");
  if (error) throw new Error(`Could not read the projects: ${error.message}`);

  const chosen = (await cookies()).get(PROJECT_COOKIE)?.value;
  return { projects, current: projects.find((project) => project.id === chosen) ?? projects[0] ?? null };
});
