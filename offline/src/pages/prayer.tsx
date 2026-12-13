import { useSearchParams } from "next/navigation";
import { HandHeart, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PageSkeleton } from "@/components/shared/page-skeleton";
import { SubNav } from "@/components/shared/sub-nav";
import { PrayerCard, type PrayerView } from "@/components/prayer/prayer-card";
import { PrayerFormDialog } from "@/components/prayer/prayer-form-dialog";
import { formatShortDate, timeAgo } from "@/lib/dates";
import { getAll } from "@offline/db/idb";
import type { Prayer } from "@offline/db/types";
import { useLive } from "@offline/data/live";
import { getViewer } from "@offline/data/profile";
import { useTitle } from "@offline/ui/title";

const TABS = ["mine", "answered", "archived"] as const;
type Tab = (typeof TABS)[number];

const EMPTY: Record<Tab, { title: string; text: string }> = {
  mine: { title: "No active prayer requests", text: "Bring what's on your heart to God. Your requests are kept privately on this phone." },
  answered: { title: "No answered prayers yet", text: "When a prayer is answered, mark it so you can remember God's faithfulness." },
  archived: { title: "Nothing archived", text: "Requests you archive are kept here." },
};

const STATUS: Record<Tab, Prayer["status"]> = { mine: "active", answered: "answered", archived: "archived" };

export default function PrayerPage() {
  useTitle("Prayer");
  const params = useSearchParams();
  const tab: Tab = TABS.includes(params.get("tab") as Tab) ? (params.get("tab") as Tab) : "mine";
  const data = useLive(async () => ({ viewer: await getViewer(), prayers: await getAll<Prayer>("prayers") }), []);
  if (!data) return <PageSkeleton />;
  const { viewer, prayers } = data;

  const views: PrayerView[] = prayers
    .filter((p) => p.status === STATUS[tab])
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((p) => ({
      id: p.id,
      title: p.title,
      details: p.details,
      category: p.category,
      visibility: "private",
      status: p.status,
      remind: p.remind,
      isHidden: false,
      answerReflection: p.answerReflection,
      createdLabel: timeAgo(p.createdAt),
      answeredLabel: p.answeredAt ? formatShortDate(p.answeredAt) : null,
      author: { name: viewer.fullName, avatarUrl: null },
      isMine: true,
      prayingCount: 0,
      iAmPraying: false,
      encouragements: [],
    }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Prayer"
        title="Pray without ceasing"
        description="Your requests and a record of God's faithfulness, kept on this phone."
        actions={<PrayerFormDialog hasGroup={false} trigger={<Button><Plus className="size-4" aria-hidden="true" />New request</Button>} />}
      />
      <SubNav
        label="Prayer views"
        items={[
          { href: "/prayer", label: "My requests", active: tab === "mine" },
          { href: "/prayer?tab=answered", label: "Answered", active: tab === "answered" },
          { href: "/prayer?tab=archived", label: "Archived", active: tab === "archived" },
        ]}
      />
      {views.length === 0 ? (
        <EmptyState icon={HandHeart} title={EMPTY[tab].title} description={EMPTY[tab].text} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {views.map((v) => (
            <PrayerCard key={v.id} prayer={v} canModerate={false} hasGroup={false} />
          ))}
        </div>
      )}
    </div>
  );
}
