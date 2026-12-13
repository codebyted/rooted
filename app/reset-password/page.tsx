import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/shared/auth-shell";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { ResetPasswordForm } from "./reset-form";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  return (
    <AuthShell>
      <div className="space-y-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold">Choose a new password</h1>
          <p className="text-muted-foreground">
            {signedIn ? "Pick something memorable to you and hard for others to guess." : "This reset link has expired or was already used."}
          </p>
        </div>
        {signedIn ? (
          <ResetPasswordForm />
        ) : (
          <Button asChild size="lg" className="w-full">
            <Link href="/forgot-password">Request a new link</Link>
          </Button>
        )}
      </div>
    </AuthShell>
  );
}
