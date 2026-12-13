import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { NotificationList } from "@/components/notifications/notification-list";
import { requireMember } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { NOTIFICATION_CATEGORIES } from "@/lib/constants";
import { timeAgo } from "@/lib/dates";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  await requireMember();
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, title, body, link, category, read_at, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  const label = (c: string) => NOTIFICATION_CATEGORIES.find((x) => x.value === c)?.label ?? "Update";

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Notifications"
        description={
          <>
            In-app reminders and updates.{" "}
            <Link href="/profile?tab=notifications" className="font-medium text-forest underline underline-offset-4">Choose what you receive</Link>.
          </>
        }
      />
      <NotificationList
        items={(data ?? []).map((n) => ({
          id: n.id,
          title: n.title,
          body: n.body,
          link: n.link,
          when: timeAgo(n.created_at),
          read: Boolean(n.read_at),
          categoryLabel: label(n.category),
        }))}
      />
    </div>
  );
}
