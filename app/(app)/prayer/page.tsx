import type { Metadata } from "next";
import { HandHeart, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { SubNav } from "@/components/shared/sub-nav";
import { PrayerCard, type PrayerView } from "@/components/prayer/prayer-card";
import { PrayerFormDialog } from "@/components/prayer/prayer-form-dialog";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getProfilesMap } from "@/lib/data/group";
import { formatShortDate, timeAgo } from "@/lib/dates";

export const metadata: Metadata = { title: "Prayer" };

const TABS = ["mine", "group", "answered", "archived"] as const;
type Tab = (typeof TABS)[number];

export default async function PrayerPage({ searchParams }: PageProps<"/prayer">) {
  const viewer = await requireMember();
  const params = await searchParams;
  const tab: Tab = TABS.includes(params.tab as Tab) ? (params.tab as Tab) : "mine";
  const supabase = await createClient();

  let query = supabase
    .from("prayer_requests")
    .select("id, user_id, title, details, category, visibility, status, remind, is_hidden, answer_reflection, answered_at, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (tab === "mine") query = query.eq("user_id", viewer.id).eq("status", "active");
  if (tab === "group") query = query.eq("visibility", "group").eq("status", "active").not("group_id", "is", null);
  if (tab === "answered") {
    // Your own answered prayers plus those shared in your current group (never other groups).
    query = query.eq("status", "answered");
    query = viewer.group ? query.or(`user_id.eq.${viewer.id},group_id.eq.${viewer.group.id}`) : query.eq("user_id", viewer.id);
  }
  if (tab === "archived") query = query.eq("user_id", viewer.id).eq("status", "archived");
  if (tab === "group" && viewer.group) query = query.eq("group_id", viewer.group.id);

  const { data: requests } = tab === "group" && !viewer.group ? { data: [] } : await query;
  const ids = (requests ?? []).map((r) => r.id);
  const { data: interactions } = ids.length
    ? await supabase.from("prayer_interactions").select("id, request_id, user_id, kind, message, created_at").in("request_id", ids).order("created_at")
    : { data: [] };
  const profiles = await getProfilesMap(supabase, [
    ...(requests ?? []).map((r) => r.user_id),
    ...(interactions ?? []).map((i) => i.user_id),
  ]);

  const views: PrayerView[] = (requests ?? []).map((r) => {
    const mine = r.user_id === viewer.id;
    const forRequest = (interactions ?? []).filter((i) => i.request_id === r.id);
    const author = mine ? { fullName: viewer.fullName, avatarUrl: viewer.avatarUrl } : profiles.get(r.user_id);
    return {
      id: r.id,
      title: r.title,
      details: r.details,
      category: r.category,
      visibility: r.visibility,
      status: r.status,
      remind: r.remind,
      isHidden: r.is_hidden,
      answerReflection: r.answer_reflection,
      createdLabel: timeAgo(r.created_at),
      answeredLabel: r.answered_at ? formatShortDate(r.answered_at) : null,
      author: { name: author?.fullName ?? "A member", avatarUrl: author?.avatarUrl ?? null },
      isMine: mine,
      prayingCount: forRequest.filter((i) => i.kind === "praying").length,
      iAmPraying: forRequest.some((i) => i.kind === "praying" && i.user_id === viewer.id),
      encouragements: forRequest
        .filter((i) => i.kind === "encouragement" && i.message)
        .map((i) => {
          const p = i.user_id === viewer.id ? { fullName: viewer.fullName, avatarUrl: viewer.avatarUrl } : profiles.get(i.user_id);
          return { id: i.id, authorName: p?.fullName ?? "A member", avatarUrl: p?.avatarUrl ?? null, message: i.message ?? "", mine: i.user_id === viewer.id, when: timeAgo(i.created_at) };
        }),
    };
  });

  const empty: Record<Tab, { title: string; text: string }> = {
    mine: { title: "No active prayer requests", text: "Bring what's on your heart to God. Keep it private, or invite your group to pray with you." },
    group: viewer.group
      ? { title: "No group requests right now", text: "When members share prayer requests, they'll appear here so you can pray together." }
      : { title: "You're not in a group yet", text: "Once you're placed in a group, you can share requests and pray for one another." },
    answered: { title: "No answered prayers yet", text: "When a prayer is answered, mark it so you can remember God's faithfulness." },
    archived: { title: "Nothing archived", text: "Requests you archive are kept here." },
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Prayer"
        title="Pray without ceasing"
        description="Your requests, your group's needs, and a record of God's faithfulness."
        actions={
          <PrayerFormDialog
            hasGroup={Boolean(viewer.group)}
            trigger={<Button><Plus className="size-4" aria-hidden="true" />New request</Button>}
          />
        }
      />
      <SubNav
        label="Prayer views"
        items={[
          { href: "/prayer", label: "My requests", active: tab === "mine" },
          { href: "/prayer?tab=group", label: "Group", active: tab === "group" },
          { href: "/prayer?tab=answered", label: "Answered", active: tab === "answered" },
          { href: "/prayer?tab=archived", label: "Archived", active: tab === "archived" },
        ]}
      />
      {views.length === 0 ? (
        <EmptyState icon={HandHeart} title={empty[tab].title} description={empty[tab].text} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {views.map((v) => (
            <PrayerCard key={v.id} prayer={v} canModerate={viewer.isGroupLeader || viewer.isAdmin} hasGroup={Boolean(viewer.group)} />
          ))}
        </div>
      )}
    </div>
  );
}
