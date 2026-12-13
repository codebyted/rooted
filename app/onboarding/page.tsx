import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { Logo } from "@/components/shared/logo";
import { OnboardingWizard } from "./wizard";

export const metadata: Metadata = { title: "Welcome" };

export default async function OnboardingPage() {
  const viewer = await requireUser();
  if (viewer.onboarded) redirect("/home");

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-5 py-5">
        <Logo href="/onboarding" />
        <form action="/auth/signout" method="post">
          <button type="submit" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Sign out
          </button>
        </form>
      </header>
      <main className="mx-auto max-w-2xl px-5 pb-16">
        <OnboardingWizard userId={viewer.id} initialName={viewer.fullName} initialAvatar={viewer.avatarUrl} initialTimezone={viewer.timezone} />
      </main>
    </div>
  );
}
