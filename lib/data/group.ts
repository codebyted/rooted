import "server-only";
import type { ServerClient } from "@/lib/supabase/server";
import type { LeadershipStatus } from "@/lib/constants";

export const ACTIVE_LEADERSHIP: LeadershipStatus[] = ["scheduled", "accepted", "completed"];

export interface WeekLeader {
  assignmentId: string;
  userId: string;
  fullName: string;
  avatarUrl: string | null;
  status: LeadershipStatus;
  weekStart: string;
}

export async function getWeekLeader(supabase: ServerClient, groupId: string, weekStart: string): Promise<WeekLeader | null> {
  const { data } = await supabase
    .from("leadership_assignments")
    .select("id, user_id, status, week_start")
    .eq("group_id", groupId)
    .eq("week_start", weekStart)
    .in("status", ACTIVE_LEADERSHIP)
    .maybeSingle();
  if (!data) return null;
  const { data: profile } = await supabase.from("profiles").select("full_name, avatar_url").eq("id", data.user_id).maybeSingle();
  return {
    assignmentId: data.id,
    userId: data.user_id,
    fullName: profile?.full_name ?? "A member",
    avatarUrl: profile?.avatar_url ?? null,
    status: data.status,
    weekStart: data.week_start,
  };
}

export interface GroupMember {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  bio: string | null;
  joinedAt: string;
}

export async function getGroupMembers(supabase: ServerClient, groupId: string): Promise<GroupMember[]> {
  const { data: memberships } = await supabase
    .from("group_memberships")
    .select("user_id, joined_at")
    .eq("group_id", groupId)
    .is("left_at", null)
    .order("joined_at");
  if (!memberships?.length) return [];
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name, avatar_url, bio")
    .in("id", memberships.map((m) => m.user_id));
  const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
  return memberships
    .map((m) => {
      const p = byId.get(m.user_id);
      return p ? { id: p.id, fullName: p.full_name, avatarUrl: p.avatar_url, bio: p.bio, joinedAt: m.joined_at } : null;
    })
    .filter((m): m is GroupMember => m !== null)
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

/** Names and avatars for a set of user ids the viewer is allowed to see (RLS filters the rest). */
export async function getProfilesMap(supabase: ServerClient, ids: string[]) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return new Map<string, { fullName: string; avatarUrl: string | null }>();
  const { data } = await supabase.from("profiles").select("id, full_name, avatar_url").in("id", unique);
  return new Map((data ?? []).map((p) => [p.id, { fullName: p.full_name, avatarUrl: p.avatar_url }]));
}
