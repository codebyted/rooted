import "server-only";
import type { ServerClient } from "@/lib/supabase/server";

export interface AdminAnalytics {
  total_users: number;
  active_users_7d: number;
  active_users_30d: number;
  suspended_users: number;
  onboarded_users: number;
  unassigned_users: number;
  total_groups: number;
  group_distribution: { group_id: string; name: string; leader_id: string | null; members: number }[];
  weekly_engagement: { period: string; active_users: number; points: number }[];
  monthly_engagement: { period: string; active_users: number; new_users: number }[];
  study_completions_30d: number;
  habit_completions_30d: number;
  habit_participants_30d: number;
  attendance_30d: {
    bible_study_present: number;
    bible_study_recorded: number;
    prayer_meeting_present: number;
    prayer_meeting_recorded: number;
  };
  reading_plans: { plan_id: string; title: string; enrolled: number; completed: number }[];
  open_reports: number;
  leadership_this_week: { assigned: number; groups: number };
}

const EMPTY: AdminAnalytics = {
  total_users: 0,
  active_users_7d: 0,
  active_users_30d: 0,
  suspended_users: 0,
  onboarded_users: 0,
  unassigned_users: 0,
  total_groups: 0,
  group_distribution: [],
  weekly_engagement: [],
  monthly_engagement: [],
  study_completions_30d: 0,
  habit_completions_30d: 0,
  habit_participants_30d: 0,
  attendance_30d: { bible_study_present: 0, bible_study_recorded: 0, prayer_meeting_present: 0, prayer_meeting_recorded: 0 },
  reading_plans: [],
  open_reports: 0,
  leadership_this_week: { assigned: 0, groups: 0 },
};

export async function getAdminAnalytics(supabase: ServerClient): Promise<{ data: AdminAnalytics; error: boolean }> {
  const { data, error } = await supabase.rpc("admin_get_analytics");
  if (error || !data || typeof data !== "object") return { data: EMPTY, error: true };
  return { data: { ...EMPTY, ...(data as Partial<AdminAnalytics>) }, error: false };
}

export interface AdminUserOverview {
  id: string;
  full_name: string;
  email: string | null;
  avatar_url: string | null;
  bio: string;
  status: "active" | "suspended";
  created_at: string;
  last_active_at: string | null;
  onboarding_completed_at: string | null;
  email_confirmed_at: string | null;
  roles: string[];
  group: { id: string; name: string; joined_at: string } | null;
  eligibility: { admin_excluded: boolean; opted_out: boolean; unavailable_until: string | null; note: string | null } | null;
  points_by_activity: { rule: string; points: number; days: number }[];
  studies_completed: number;
  habit_days_30d: number;
  sessions_attended: number;
  achievements: number;
  membership_history: { group: string; joined_at: string; left_at: string | null; method: string }[];
  leadership_history: { group: string; week_start: string; status: string; method: string }[];
}

export async function getAdminUserOverview(supabase: ServerClient, userId: string): Promise<AdminUserOverview | null> {
  const { data, error } = await supabase.rpc("admin_get_user_overview", { p_user: userId });
  if (error || !data || typeof data !== "object") return null;
  const raw = data as Partial<AdminUserOverview>;
  return {
    roles: [],
    points_by_activity: [],
    membership_history: [],
    leadership_history: [],
    studies_completed: 0,
    habit_days_30d: 0,
    sessions_attended: 0,
    achievements: 0,
    group: null,
    eligibility: null,
    bio: "",
    email: null,
    avatar_url: null,
    last_active_at: null,
    onboarding_completed_at: null,
    email_confirmed_at: null,
    ...raw,
  } as AdminUserOverview;
}

/** Active groups for pickers (move member, filters). */
export async function getActiveGroups(supabase: ServerClient) {
  const { data } = await supabase.from("groups").select("id, name, capacity, leader_id").eq("status", "active").order("name");
  return data ?? [];
}
