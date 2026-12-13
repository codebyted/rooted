import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function signOut(request: NextRequest, query: string) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL(`/login${query}`, request.nextUrl.origin), {
    status: 303,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: NextRequest) {
  return signOut(request, "");
}

/** Used when a suspended account is detected mid-session. */
export async function GET(request: NextRequest) {
  const reason = request.nextUrl.searchParams.get("reason");
  return signOut(request, reason === "suspended" ? "?error=suspended" : reason === "deleted" ? "?deleted=1" : "");
}
