import type { Metadata } from "next";
import { Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { SubNav } from "@/components/shared/sub-nav";
import { AvatarUploader } from "@/components/shared/avatar-uploader";
import { ProfileForm } from "@/components/profile/profile-form";
import { PreferencesForm } from "@/components/profile/preferences-form";
import { NotificationSettings } from "@/components/profile/notification-settings";
import { PushDeviceCard } from "@/components/notifications/push-device-card";
import { EmailTestButton } from "@/components/notifications/email-test-button";
import { InstallAppCard } from "@/components/pwa/install-app-card";
import { APP_NAME } from "@/lib/env";
import { emailConfigured, pushConfigured, serverEnv } from "@/lib/env.server";
import { ChangePasswordForm, DeleteAccount } from "@/components/profile/account-settings";
import { LeadershipAvailability } from "@/components/community/leadership-availability";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getBibleProvider } from "@/lib/bible/provider";
import { ROLE_LABEL } from "@/lib/constants";
import { formatTime } from "@/lib/dates";

export const metadata: Metadata = { title: "Profile & settings" };

const TABS = ["profile", "preferences", "notifications", "account"] as const;
type Tab = (typeof TABS)[number];

export default async function ProfilePage({ searchParams }: PageProps<"/profile">) {
  const viewer = await requireMember();
  const params = await searchParams;
  const tab: Tab = TABS.includes(params.tab as Tab) ? (params.tab as Tab) : "profile";
  const supabase = await createClient();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Profile & settings"
        description={
          <span className="flex flex-wrap items-center gap-2">
            {viewer.roles.map((r) => <Badge key={r} variant={r === "admin" ? "default" : "secondary"}>{ROLE_LABEL[r]}</Badge>)}
            {viewer.group ? <span>Member of {viewer.group.name}</span> : null}
          </span>
        }
      />
      <SubNav
        label="Settings sections"
        items={[
          { href: "/profile", label: "Profile", active: tab === "profile" },
          { href: "/profile?tab=preferences", label: "Preferences", active: tab === "preferences" },
          { href: "/profile?tab=notifications", label: "Notifications", active: tab === "notifications" },
          { href: "/profile?tab=account", label: "Account", active: tab === "account" },
        ]}
      />
      {tab === "profile" ? (
        <section className="surface space-y-6 p-5 sm:p-7" aria-label="Profile">
          <AvatarUploader userId={viewer.id} name={viewer.fullName} initialUrl={viewer.avatarUrl} />
          <ProfileForm email={viewer.email} initial={{ fullName: viewer.fullName, bio: viewer.bio ?? "" }} />
        </section>
      ) : null}
      {tab === "preferences" ? <PreferencesTab userId={viewer.id} supabase={supabase} /> : null}
      {tab === "notifications" ? <NotificationsTab userId={viewer.id} email={viewer.email} supabase={supabase} /> : null}
      {tab === "account" ? (
        <div className="space-y-6">
          <section className="surface space-y-4 p-5 sm:p-7" aria-labelledby="pw-heading">
            <h2 id="pw-heading" className="text-lg font-semibold">Password</h2>
            <ChangePasswordForm />
          </section>
          <section className="surface space-y-4 p-5 sm:p-7" aria-labelledby="lead-heading">
            <h2 id="lead-heading" className="text-lg font-semibold">Weekly leadership</h2>
            <LeadershipTab userId={viewer.id} supabase={supabase} />
          </section>
          <section className="surface space-y-3 p-5 sm:p-7" aria-labelledby="privacy-heading">
            <h2 id="privacy-heading" className="flex items-center gap-2 text-lg font-semibold"><Shield className="size-5 text-sage" aria-hidden="true" />Your privacy</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
              <li>Your journal, study notes, saved verses and private prayers are visible only to you.</li>
              <li>Your group sees your name, photo, introduction, posts and the prayer requests you share.</li>
              <li>Your points appear on the group board only if you opt in.</li>
              <li>Administrators can see account details and participation totals, never your private writing.</li>
            </ul>
          </section>
          <section className="space-y-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-5 sm:p-7" aria-labelledby="delete-heading">
            <h2 id="delete-heading" className="text-lg font-semibold text-destructive">Delete account</h2>
            <p className="text-sm text-muted-foreground">Permanently remove your account and all of your data.</p>
            <DeleteAccount />
          </section>
        </div>
      ) : null}
    </div>
  );
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function PreferencesTab({ userId, supabase }: { userId: string; supabase: Supabase }) {
  const [{ data: prefs }, translations] = await Promise.all([
    supabase
      .from("user_preferences")
      .select("timezone, reading_time, prayer_time, preferred_translation, leaderboard_opt_in, study_interests, spiritual_goals")
      .eq("user_id", userId)
      .single(),
    getBibleProvider(supabase).listTranslations(),
  ]);
  if (!prefs) return null;
  return (
    <section className="surface p-5 sm:p-7" aria-label="Preferences">
      <PreferencesForm
        translations={translations}
        initial={{
          timezone: prefs.timezone,
          readingTime: formatTime(prefs.reading_time),
          prayerTime: formatTime(prefs.prayer_time),
          preferredTranslation: prefs.preferred_translation,
          leaderboardOptIn: prefs.leaderboard_opt_in,
          interests: prefs.study_interests,
          goals: prefs.spiritual_goals,
        }}
      />
    </section>
  );
}

async function NotificationsTab({ userId, email, supabase }: { userId: string; email: string; supabase: Supabase }) {
  const { data } = await supabase
    .from("notification_preferences")
    .select("category, enabled, email_enabled, push_enabled")
    .eq("user_id", userId);
  const emailAvailable = emailConfigured();
  const pushAvailable = pushConfigured();
  const preferences = Object.fromEntries(
    (data ?? []).map((p) => [p.category, { enabled: p.enabled, email: p.email_enabled, push: p.push_enabled }]),
  );
  return (
    <section aria-label="Notification preferences" className="space-y-4">
      <InstallAppCard appName={APP_NAME} />
      {pushAvailable ? <PushDeviceCard appName={APP_NAME} vapidPublicKey={serverEnv.vapid.publicKey} /> : null}
      {emailAvailable ? (
        <section aria-label="Email" className="rounded-2xl border border-border bg-card p-4 sm:p-5">
          <div className="space-y-3">
            <div className="space-y-1">
              <h2 className="font-heading text-base font-semibold">Email</h2>
              <p className="text-sm text-muted-foreground">
                Tick <span className="font-medium text-foreground">Email</span> below for anything you&apos;d like sent to{" "}
                <span className="font-medium text-foreground">{email}</span>. Every email has a link to stop it.
              </p>
            </div>
            <EmailTestButton />
          </div>
        </section>
      ) : null}
      <div className="space-y-2">
        <h2 className="font-heading text-base font-semibold">What to send</h2>
        <p className="text-sm text-muted-foreground">
          {emailAvailable || pushAvailable
            ? "Everything you keep on appears in the app, timed to your timezone. Add email or push for the ones that matter most."
            : "Notifications appear inside the app, timed to your timezone."}
        </p>
      </div>
      <NotificationSettings preferences={preferences} emailAvailable={emailAvailable} pushAvailable={pushAvailable} />
    </section>
  );
}

async function LeadershipTab({ userId, supabase }: { userId: string; supabase: Supabase }) {
  const { data } = await supabase.from("leadership_eligibility").select("opted_out, unavailable_until, admin_excluded").eq("user_id", userId).maybeSingle();
  return <LeadershipAvailability optedOut={data?.opted_out ?? false} unavailableUntil={data?.unavailable_until ?? null} adminExcluded={data?.admin_excluded ?? false} />;
}
