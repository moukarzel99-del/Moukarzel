import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/** Supabase for Server Components, Server Actions and Route Handlers. Make a new one for every request. */
export async function createClient() {
  const { url, key } = supabaseEnv();
  // Signed-in content is made for each request, never prepared in advance.
  await io();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // A Server Component cannot write cookies. The proxy already renewed the session.
        }
      },
    },
  });
}
