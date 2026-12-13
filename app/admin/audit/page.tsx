import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ScrollText } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { NativeSelect } from "@/components/admin/native-select";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { getProfilesMap } from "@/lib/data/group";
import { formatDateTime } from "@/lib/dates";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Audit log" };

const PAGE_SIZE = 50;

const ACTION_LABEL: Record<string, string> = {
  "account.deleted": "Deleted their account",
  "group.archived": "Archived a group",
  "group.leader_changed": "Changed a group leader",
  "group.member_allocated": "Placed a member in a group",
  "group.member_moved": "Moved a member",
  "group.member_removed": "Removed a member from a group",
  "group.rebalanced": "Rebalanced groups",
  "groups.insert": "Created a group",
  "groups.update": "Edited a group",
  "leadership.assigned": "Assigned a weekly leader",
  "leadership.accept": "Accepted a leadership week",
  "leadership.decline": "Declined a leadership week",
  "leadership.replacement": "Asked for a leadership replacement",
  "leadership.eligibility_changed": "Changed leadership eligibility",
  "leadership.no_eligible_member": "No eligible leader found",
  "leadership.overridden": "Overrode a weekly leader",
  "leadership.rotation_run": "Ran the leadership rotation",
  "moderation.hidden": "Hid content",
  "moderation.restored": "Restored content",
  "moderation.report_actioned": "Resolved a report",
  "moderation.report_dismissed": "Dismissed a report",
  "session.attendance_recorded": "Recorded attendance",
  "session.completed": "Completed a session",
  "session.saved": "Prepared a session",
  "user.role_granted": "Granted a role",
  "user.role_revoked": "Removed a role",
  "user.status_suspended": "Suspended an account",
  "user.status_active": "Restored an account",
  "bible_studies.insert": "Created a Bible study",
  "bible_studies.update": "Edited a Bible study",
  "bible_studies.delete": "Deleted a Bible study",
  "reading_plans.insert": "Created a reading plan",
  "reading_plans.update": "Edited a reading plan",
  "reading_plans.delete": "Deleted a reading plan",
  "point_rules.update": "Changed participation points",
  "app_settings.update": "Changed a setting",
};

const AREAS = [
  { value: "", label: "Everything" },
  { value: "profile", label: "Members" },
  { value: "group", label: "Groups" },
  { value: "group_membership", label: "Group membership" },
  { value: "leadership_assignment", label: "Leadership" },
  { value: "session", label: "Group sessions" },
  { value: "moderation", label: "Moderation" },
  { value: "content", label: "Content" },
  { value: "settings", label: "Settings & points" },
] as const;

const AREA_ENTITY: Record<string, string[]> = {
  profile: ["profile"],
  group: ["group", "groups"],
  group_membership: ["group_membership"],
  leadership_assignment: ["leadership_assignment"],
  session: ["study_session"],
  moderation: ["moderation_report", "group_posts", "group_comments", "prayer_requests", "post", "comment", "prayer_request"],
  content: ["bible_studies", "reading_plans"],
  settings: ["app_settings", "point_rules"],
};

function describe(action: string): string {
  return ACTION_LABEL[action] ?? action.replace(/[._]/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

function entityHref(type: string, id: string | null): string | null {
  if (!id) return null;
  if (type === "profile" || type === "group_membership") return /^[0-9a-f-]{36}$/i.test(id) ? `/admin/users/${id}` : null;
  if (type === "group" || type === "groups") return `/admin/groups/${id}`;
  if (type === "bible_studies") return `/admin/content/studies/${id}`;
  if (type === "reading_plans") return `/admin/content/plans/${id}`;
  return null;
}

/** Show the readable parts of an audit entry's details. */
function detailParts(details: unknown): string[] {
  if (!details || typeof details !== "object" || Array.isArray(details)) return [];
  const parts: string[] = [];
  for (const [key, value] of Object.entries(details as Record<string, unknown>)) {
    if (value === null || value === undefined || value === "") continue;
    if (key === "changed_fields" && Array.isArray(value)) {
      if (value.length) parts.push(`Changed: ${value.join(", ").replace(/_/g, " ")}`);
    } else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      if (/_id$|^from$|^to$|^replaced$|^user_id$/.test(key)) continue;
      parts.push(`${key.replace(/_/g, " ")}: ${String(value)}`);
    }
  }
  return parts;
}

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

export default async function AdminAuditPage({ searchParams }: PageProps<"/admin/audit">) {
  const viewer = await requireAdmin();
  const params = await searchParams;
  const area = AREAS.some((a) => a.value === one(params.area)) ? one(params.area) : "";
  const page = Math.max(1, Number.parseInt(one(params.page), 10) || 1);
  const supabase = await createClient();

  let query = supabase
    .from("audit_logs")
    .select("id, actor_id, action, entity_type, entity_id, details, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (area) query = query.in("entity_type", AREA_ENTITY[area]);
  const { data: logs, count, error } = await query;
  const actors = await getProfilesMap(supabase, (logs ?? []).map((l) => l.actor_id ?? ""));
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const href = (n: number) => {
    const sp = new URLSearchParams();
    if (area) sp.set("area", area);
    if (n > 1) sp.set("page", String(n));
    const s = sp.toString();
    return s ? `/admin/audit?${s}` : "/admin/audit";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Audit log"
        description="A permanent record of administrative and leadership actions. It never contains journal entries, study notes or private prayers."
      />
      <form method="get" className="flex flex-wrap items-end gap-2">
        <label className="space-y-1.5">
          <span className="block text-sm font-medium">Area</span>
          <NativeSelect name="area" defaultValue={area} className="w-56">
            {AREAS.map((a) => (
              <option key={a.value} value={a.value}>{a.label}</option>
            ))}
          </NativeSelect>
        </label>
        <Button type="submit" variant="outline" className="h-11">Show</Button>
      </form>

      {error ? (
        <p role="alert" className="text-sm text-destructive">We couldn&apos;t load the audit log. Refresh the page to try again.</p>
      ) : !logs?.length ? (
        <EmptyState icon={ScrollText} title="Nothing recorded yet" />
      ) : (
        <ol className="surface divide-y divide-border">
          {logs.map((log) => {
            const link = entityHref(log.entity_type, log.entity_id);
            const parts = detailParts(log.details);
            return (
              <li key={log.id} className="flex flex-col gap-1 px-4 py-3 text-sm sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="min-w-0">
                  <p>
                    <span className="font-medium">{log.actor_id ? actors.get(log.actor_id)?.fullName ?? "A member" : "System"}</span>{" "}
                    <span className="text-muted-foreground">·</span>{" "}
                    {link ? <Link href={link} className="hover:underline">{describe(log.action)}</Link> : describe(log.action)}
                  </p>
                  {parts.length ? <p className="text-xs break-words text-muted-foreground">{parts.join(" · ")}</p> : null}
                </div>
                <time dateTime={log.created_at} className="shrink-0 text-xs text-muted-foreground">
                  {formatDateTime(log.created_at, viewer.timezone)}
                </time>
              </li>
            );
          })}
        </ol>
      )}

      {pages > 1 ? (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
          <Button asChild variant="outline" size="sm" className={page <= 1 ? "pointer-events-none opacity-50" : undefined}>
            <Link href={href(page - 1)} aria-disabled={page <= 1} tabIndex={page <= 1 ? -1 : undefined}>
              <ChevronLeft className="size-4" aria-hidden="true" /> Newer
            </Link>
          </Button>
          <span className="text-sm text-muted-foreground">Page {page} of {pages}</span>
          <Button asChild variant="outline" size="sm" className={page >= pages ? "pointer-events-none opacity-50" : undefined}>
            <Link href={href(page + 1)} aria-disabled={page >= pages} tabIndex={page >= pages ? -1 : undefined}>
              Older <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
