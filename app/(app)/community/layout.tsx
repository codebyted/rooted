import { PageHeader } from "@/components/shared/page-header";
import { SubNav } from "@/components/shared/sub-nav";
import { NoGroup } from "@/components/community/no-group";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getSetting } from "@/lib/data/progress";

export default async function CommunityLayout({ children }: LayoutProps<"/community">) {
  const viewer = await requireMember();
  if (!viewer.group) {
    const supabase = await createClient();
    const autoAllocation = await getSetting(supabase, "auto_allocation_enabled", true);
    return (
      <div>
        <PageHeader eyebrow="Community" title="Your small group" />
        <NoGroup autoAllocation={autoAllocation} />
      </div>
    );
  }
  const items = [
    { href: "/community", label: "Overview", exact: true },
    { href: "/community/sessions", label: "Sessions" },
    { href: "/community/leadership", label: "Leadership" },
    { href: "/community/members", label: "Members" },
    ...(viewer.isGroupLeader || viewer.isAdmin ? [{ href: "/community/moderation", label: "Moderation" }] : []),
  ];
  return (
    <>
      <SubNav items={items} label="Community sections" />
      {children}
    </>
  );
}
