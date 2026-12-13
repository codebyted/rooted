import { requireMember } from "@/lib/auth";
import { refreshLastActive } from "@/lib/activity";
import { AppShell } from "@/components/app/app-shell";
import { AppProviders } from "@/components/app/providers";
import { PushSync } from "@/components/notifications/push-sync";
import { pushConfigured } from "@/lib/env.server";

export default async function MemberLayout({ children }: LayoutProps<"/">) {
  const viewer = await requireMember();

  await refreshLastActive(viewer.lastActiveAt);

  return (
    <AppProviders>
      <AppShell
        user={{
          fullName: viewer.fullName,
          avatarUrl: viewer.avatarUrl,
          groupName: viewer.group?.name ?? null,
          isAdmin: viewer.isAdmin,
        }}
      >
        {children}
      </AppShell>
      {pushConfigured() ? <PushSync /> : null}
    </AppProviders>
  );
}
