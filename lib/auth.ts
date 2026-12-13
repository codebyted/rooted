import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/lib/constants";
import { todayIn } from "@/lib/dates";

export interface Viewer {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  bio: string | null;
  status: "active" | "suspended";
  onboarded: boolean;
  lastActiveAt: string | null;
  roles: AppRole[];
  isAdmin: boolean;
  timezone: string;
  today: string;
  preferredTranslation: string;
  leaderboardOptIn: boolean;
  group: { id: string; name: string; leaderId: string | null } | null;
  isGroupLeader: boolean;
}

/**
 * The signed-in member, read once per request. Identity comes from verified JWT
 * claims; everything else is read through RLS as that member.
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (!claims?.sub) return null;
  const uid = claims.sub;

  const [profileRes, rolesRes, prefsRes, membershipRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, avatar_url, bio, status, onboarding_completed_at, last_active_at")
      .eq("id", uid)
      .maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", uid),
    supabase.from("user_preferences").select("timezone, preferred_translation, leaderboard_opt_in").eq("user_id", uid).maybeSingle(),
    supabase
      .from("group_memberships")
      .select("group_id, groups(id, name, leader_id)")
      .eq("user_id", uid)
      .is("left_at", null)
      .maybeSingle(),
  ]);

  const profile = profileRes.data;
  if (!profile) return null;

  const roles = (rolesRes.data ?? []).map((r) => r.role);
  const timezone = prefsRes.data?.timezone ?? "UTC";
  const g = membershipRes.data?.groups ?? null;

  return {
    id: uid,
    email: typeof claims.email === "string" ? claims.email : "",
    fullName: profile.full_name,
    avatarUrl: profile.avatar_url,
    bio: profile.bio,
    status: profile.status,
    onboarded: profile.onboarding_completed_at !== null,
    lastActiveAt: profile.last_active_at,
    roles,
    isAdmin: roles.includes("admin") && profile.status === "active",
    timezone,
    today: todayIn(timezone),
    preferredTranslation: prefsRes.data?.preferred_translation ?? "BSB",
    leaderboardOptIn: prefsRes.data?.leaderboard_opt_in ?? false,
    group: g ? { id: g.id, name: g.name, leaderId: g.leader_id } : null,
    isGroupLeader: Boolean(g && g.leader_id === uid),
  };
});

/** Any signed-in, non-suspended account (onboarding may be incomplete). */
export async function requireUser(): Promise<Viewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  if (viewer.status === "suspended") redirect("/auth/signout?reason=suspended");
  return viewer;
}

/** A member who has finished onboarding. */
export async function requireMember(): Promise<Viewer> {
  const viewer = await requireUser();
  if (!viewer.onboarded) redirect("/onboarding");
  return viewer;
}

/** An active administrator. The database enforces the same rule on every admin function. */
export async function requireAdmin(): Promise<Viewer> {
  const viewer = await requireMember();
  if (!viewer.isAdmin) redirect("/home");
  return viewer;
}
