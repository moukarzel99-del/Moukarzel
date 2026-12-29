import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { PROJECT_COOKIE, projectCookieOptions } from "@/lib/project-cookie";
import { supabaseEnv } from "./env";

const SIGNED_OUT_PAGES = ["/login", "/signup"];

/** Renews the session on every request and sends people to the right side of the login. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });

  // Keep this directly after createServerClient: it checks the session with Supabase and renews it.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const signedOutPage = SIGNED_OUT_PAGES.includes(path);

  // A Server Action checks the person itself; redirecting its request here would break it.
  if (request.headers.has("next-action") || path === "/auth/callback") return response;

  if (!user && !signedOutPage) return redirectTo("/login");
  if (user && signedOutPage) return redirectTo("/");

  // Opened from a link: that project is now the one the other pages show too
  const project = path.match(/^\/projects\/([0-9a-f-]{36})\//)?.[1];
  if (project && request.cookies.get(PROJECT_COOKIE)?.value !== project) {
    response.cookies.set(PROJECT_COOKIE, project, projectCookieOptions);
  }
  return response;

  // A redirect is a new response, so it must carry the renewed session along.
  function redirectTo(pathname: string) {
    const target = request.nextUrl.clone();
    target.pathname = pathname;
    target.search = "";
    const redirect = NextResponse.redirect(target);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    ["cache-control", "expires", "pragma"].forEach((name) => {
      const value = response.headers.get(name);
      if (value) redirect.headers.set(name, value);
    });
    return redirect;
  }
}
