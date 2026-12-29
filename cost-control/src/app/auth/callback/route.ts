import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/server";

/** Where the link in the confirmation email arrives. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    // Opened in another browser than the one used to sign up: the email is confirmed
    // all the same, but this browser has to log in.
    return go(error ? "/login?notice=confirmed" : "/");
  }
  return go("/login?notice=expired");

  function go(path: string) {
    return NextResponse.redirect(new URL(path, request.url));
  }
}
