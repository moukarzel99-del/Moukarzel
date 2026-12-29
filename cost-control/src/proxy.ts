import type { NextRequest } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";

// Next.js 16 calls this file "proxy"; it was "middleware" before.
export function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Everything except the app's own static files and images
  matcher: ["/((?!_next/static|_next/image|icon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
