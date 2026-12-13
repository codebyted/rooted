import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { SubNav } from "@/components/shared/sub-nav";
import { ModerationQueue } from "@/components/community/moderation-queue";
import { createClient } from "@/lib/supabase/server";
import { getReports } from "@/lib/data/moderation";

export const metadata: Metadata = { title: "Moderation" };

export default async function AdminModerationPage({ searchParams }: PageProps<"/admin/moderation">) {
  const params = await searchParams;
  const view = params.view === "resolved" ? "resolved" : "open";
  const supabase = await createClient();
  const reports = await getReports(supabase, { status: view === "open" ? "open" : "all", limit: 100 });
  const list = view === "open" ? reports : reports.filter((r) => r.status !== "open");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Moderation"
        description="Reports from every group. Group leaders see their own group's reports too. Hidden content stays visible to its author, the group leader and administrators."
      />
      <SubNav
        label="Report views"
        items={[
          { href: "/admin/moderation", label: "Open", active: view === "open" },
          { href: "/admin/moderation?view=resolved", label: "Resolved", active: view === "resolved" },
        ]}
      />
      <ModerationQueue reports={list} showGroup />
    </div>
  );
}
