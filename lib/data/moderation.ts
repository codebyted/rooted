import "server-only";
import type { ServerClient } from "@/lib/supabase/server";
import { getProfilesMap } from "@/lib/data/group";
import { timeAgo } from "@/lib/dates";
import type { ReportStatus, ReportTarget } from "@/lib/constants";

export interface ReportView {
  id: string;
  targetType: ReportTarget;
  targetId: string;
  reason: string;
  status: ReportStatus;
  when: string;
  reporterName: string;
  groupName: string | null;
  content: string | null;
  contentAuthor: string | null;
  contentHidden: boolean;
  resolutionNote: string | null;
}

export async function getReports(
  supabase: ServerClient,
  options: { groupId?: string; status?: ReportStatus | "all"; limit?: number } = {},
): Promise<ReportView[]> {
  let query = supabase
    .from("moderation_reports")
    .select("id, target_type, target_id, reason, status, created_at, reporter_id, group_id, resolution_note")
    .order("created_at", { ascending: false })
    .limit(options.limit ?? 50);
  if (options.groupId) query = query.eq("group_id", options.groupId);
  if (options.status && options.status !== "all") query = query.eq("status", options.status);
  const { data: reports } = await query;
  if (!reports?.length) return [];

  const ids = (type: ReportTarget) => reports.filter((r) => r.target_type === type).map((r) => r.target_id);
  const [posts, comments, prayers, groups] = await Promise.all([
    ids("post").length ? supabase.from("group_posts").select("id, body, author_id, is_hidden").in("id", ids("post")) : Promise.resolve({ data: [] }),
    ids("comment").length ? supabase.from("group_comments").select("id, body, author_id, is_hidden").in("id", ids("comment")) : Promise.resolve({ data: [] }),
    ids("prayer_request").length
      ? supabase.from("prayer_requests").select("id, title, details, user_id, is_hidden").in("id", ids("prayer_request"))
      : Promise.resolve({ data: [] }),
    supabase.from("groups").select("id, name").in("id", [...new Set(reports.map((r) => r.group_id).filter((g): g is string => Boolean(g)))]),
  ]);

  const content = new Map<string, { text: string; author: string; hidden: boolean }>();
  for (const p of posts.data ?? []) content.set(p.id, { text: p.body, author: p.author_id, hidden: p.is_hidden });
  for (const c of comments.data ?? []) content.set(c.id, { text: c.body, author: c.author_id, hidden: c.is_hidden });
  for (const r of prayers.data ?? []) content.set(r.id, { text: `${r.title}${r.details ? ` — ${r.details}` : ""}`, author: r.user_id, hidden: r.is_hidden });

  const profiles = await getProfilesMap(supabase, [
    ...reports.map((r) => r.reporter_id ?? ""),
    ...[...content.values()].map((c) => c.author),
  ]);
  const groupNames = new Map((groups.data ?? []).map((g) => [g.id, g.name]));

  return reports.map((r) => {
    const c = content.get(r.target_id);
    return {
      id: r.id,
      targetType: r.target_type,
      targetId: r.target_id,
      reason: r.reason,
      status: r.status,
      when: timeAgo(r.created_at),
      reporterName: (r.reporter_id && profiles.get(r.reporter_id)?.fullName) || "A member",
      groupName: r.group_id ? (groupNames.get(r.group_id) ?? null) : null,
      content: c?.text ?? null,
      contentAuthor: c ? (profiles.get(c.author)?.fullName ?? "A member") : null,
      contentHidden: c?.hidden ?? false,
      resolutionNote: r.resolution_note,
    };
  });
}
