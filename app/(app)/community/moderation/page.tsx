import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { SubNav } from "@/components/shared/sub-nav";
import { ModerationQueue } from "@/components/community/moderation-queue";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getReports } from "@/lib/data/moderation";

export const metadata: Metadata = { title: "Group moderation" };

export default async function GroupModerationPage({ searchParams }: PageProps<"/community/moderation">) {
  const viewer = await requireMember();
  if (!viewer.group || !(viewer.isGroupLeader || viewer.isAdmin)) redirect("/community");
  const params = await searchParams;
  const view = params.view === "resolved" ? "resolved" : "open";
  const supabase = await createClient();
  const reports = await getReports(supabase, { groupId: viewer.group.id, status: view === "open" ? "open" : "all" });
  const list = view === "open" ? reports : reports.filter((r) => r.status !== "open");
  return (
    <div className="space-y-6">
      <PageHeader title="Moderation" description="Review reports from your group with grace. Hidden content stays visible to its author and to you." />
      <SubNav
        label="Report views"
        items={[
          { href: "/community/moderation", label: "Open", active: view === "open" },
          { href: "/community/moderation?view=resolved", label: "Resolved", active: view === "resolved" },
        ]}
      />
      <ModerationQueue reports={list} />
    </div>
  );
}
