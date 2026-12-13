import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except static assets, image optimisation, the installable-app files and
    // /.well-known (Android app links), which must load without a session.
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt|sw.js|offline.html|manifest.webmanifest|icons/|\\.well-known/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|apk)$).*)",
  ],
};
