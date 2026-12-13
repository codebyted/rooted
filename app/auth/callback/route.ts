import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/redirects";

const OTP_TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/**
 * Completes email links from Supabase Auth: PKCE codes (`?code=`) and token hashes
 * (`?token_hash=&type=`) for sign-up confirmation, password recovery and email change.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  let next = safeNext(searchParams.get("next"), "/home");

  const supabase = await createClient();
  let failed = true;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    failed = Boolean(error);
  } else if (tokenHash && type && OTP_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    failed = Boolean(error);
    if (!error && type === "recovery") next = "/reset-password";
  }

  // Never stored by the browser: the outcome depends on the session (see lib/supabase/proxy.ts).
  const headers = { "Cache-Control": "no-store" };
  if (failed) {
    return NextResponse.redirect(new URL("/login?error=link", origin), { headers });
  }
  return NextResponse.redirect(new URL(next, origin), { headers });
}
