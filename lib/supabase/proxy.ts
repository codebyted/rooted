import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/supabase/database.types";

const PUBLIC_PATHS = ["/", "/login", "/register", "/forgot-password", "/check-email", "/reset-password", "/unsubscribe"];
const GUEST_ONLY_PATHS = ["/login", "/register", "/forgot-password", "/check-email"];

function isPublic(pathname: string) {
  // /api/notifications/* is called by the scheduler and by mail clients, never with a session.
  return PUBLIC_PATHS.includes(pathname) || pathname.startsWith("/auth/") || pathname.startsWith("/api/notifications/");
}

/**
 * Refreshes the Supabase session cookie on every request and keeps signed-out
 * visitors away from member pages. Role and onboarding checks happen in the
 * server layouts, which can read the database.
 */
/**
 * These redirects depend on who is signed in, so browsers must never store them: on Back
 * they replay stored responses without asking the server, and a stored "/home -> /login"
 * from before sign-in plus "/login -> /home" after it is an endless loop.
 */
const NO_STORE = { "Cache-Control": "no-store" };

export async function updateSession(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // Supabase may send email links to the Site URL with a PKCE code: hand it to the callback.
  if (searchParams.has("code") && !pathname.startsWith("/auth/")) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/callback";
    return NextResponse.redirect(url, { headers: NO_STORE });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
          for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
        },
      },
    },
  );

  // getClaims() verifies the JWT; do not run code between client creation and this call.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  const redirectTo = (path: string, params?: Record<string, string>) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    for (const [key, value] of Object.entries(params ?? {})) url.searchParams.set(key, value);
    const redirect = NextResponse.redirect(url, { headers: NO_STORE });
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  };

  if (!signedIn && !isPublic(pathname)) {
    const next = pathname + (request.nextUrl.search || "");
    return redirectTo("/login", { next });
  }

  if (signedIn && (GUEST_ONLY_PATHS.includes(pathname) || pathname === "/")) {
    return redirectTo("/home");
  }

  return response;
}
