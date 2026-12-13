"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import { safeNext } from "@/lib/redirects";
import { fail, fromZod, ok, type ActionResult } from "@/lib/actions";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/lib/validation";

function authMessage(message: string | undefined, fallback: string): string {
  const m = (message ?? "").toLowerCase();
  if (m.includes("invalid login credentials")) return "That email and password don't match our records.";
  if (m.includes("email not confirmed")) return "Please confirm your email first. We can send the link again.";
  if (m.includes("banned") || m.includes("suspended")) return "This account is suspended. Please contact your community administrator.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many attempts. Please wait a few minutes and try again.";
  if (m.includes("weak") || m.includes("pwned") || m.includes("password should")) {
    return "Please choose a stronger password that is hard to guess.";
  }
  if (m.includes("same password") || m.includes("different from the old")) return "Choose a password you haven't used here before.";
  return fallback;
}

export async function signIn(input: unknown, next?: string): Promise<ActionResult<{ unconfirmed?: boolean }>> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return fromZod(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    const unconfirmed = /email not confirmed/i.test(error.message);
    return { ok: false, error: authMessage(error.message, "We couldn't sign you in. Please try again."), fieldErrors: unconfirmed ? { unconfirmed: "1" } : undefined };
  }
  redirect(safeNext(next));
}

export async function signUp(input: unknown, timezone: string): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return fromZod(parsed.error);
  const { email, password, fullName } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${env.siteUrl}/auth/callback?next=/onboarding`,
      data: { full_name: fullName, timezone: timezone.slice(0, 64) },
    },
  });
  if (error) return fail(authMessage(error.message, "We couldn't create your account. Please try again."));

  // When email confirmation is disabled Supabase signs the user in immediately.
  if (data.session) redirect("/onboarding");
  redirect(`/check-email?email=${encodeURIComponent(email)}`);
}

export async function resendConfirmation(email: string): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse({ email });
  if (!parsed.success) return fromZod(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: { emailRedirectTo: `${env.siteUrl}/auth/callback?next=/onboarding` },
  });
  if (error) return fail(authMessage(error.message, "We couldn't resend the email. Please try again shortly."));
  return ok(null, "If that address is waiting for confirmation, a new link is on its way.");
}

export async function requestPasswordReset(input: unknown): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return fromZod(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${env.siteUrl}/auth/callback?next=/reset-password`,
  });
  if (error && /rate limit|too many/i.test(error.message)) {
    return fail(authMessage(error.message, ""));
  }
  // Same answer whether or not the account exists.
  return ok(null, "If an account exists for that email, a reset link is on its way.");
}

export async function updatePassword(input: unknown): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return fromZod(parsed.error);
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return fail("Your reset link has expired. Please request a new one.");
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail(authMessage(error.message, "We couldn't update your password. Please try again."));
  return ok(null, "Your password has been updated.");
}
