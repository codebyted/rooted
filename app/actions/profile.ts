"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fail, friendlyError, fromZod, ok, runAction, type ActionResult } from "@/lib/actions";
import { NOTIFICATION_CATEGORIES, type NotificationCategory } from "@/lib/constants";
import { onboardingSchema, preferencesSchema, profileSchema, resetPasswordSchema } from "@/lib/validation";
import { env } from "@/lib/env";

async function currentUserId() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, uid: data?.claims?.sub ?? null };
}

const validCategories = new Set(NOTIFICATION_CATEGORIES.map((c) => c.value));

export async function completeOnboarding(input: unknown): Promise<ActionResult<{ groupName: string | null }>> {
  return runAction(async () => {
    const parsed = onboardingSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const v = parsed.data;
    const { supabase, uid } = await currentUserId();
    if (!uid) return fail("Your session has ended. Please sign in again.");

    const disabled = v.disabledCategories.filter((c): c is NotificationCategory => validCategories.has(c as NotificationCategory));
    const { data, error } = await supabase.rpc("complete_onboarding", {
      p_full_name: v.fullName,
      p_bio: v.bio || undefined,
      p_interests: v.interests,
      p_goals: v.goals,
      p_reading_time: v.readingTime || undefined,
      p_prayer_time: v.prayerTime || undefined,
      p_timezone: v.timezone,
      p_disabled_categories: disabled,
    });
    if (error) return fail(friendlyError(error));

    const groupId = (data as { group_id?: string | null } | null)?.group_id ?? null;
    let groupName: string | null = null;
    if (groupId) {
      const { data: group } = await supabase.from("groups").select("name").eq("id", groupId).maybeSingle();
      groupName = group?.name ?? null;
    }
    // No revalidation here: it would re-render /onboarding, which sends onboarded members
    // straight to /home before they see the welcome screen. Every member page is dynamic.
    return ok({ groupName });
  });
}

export async function updateProfile(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = profileSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const { supabase, uid } = await currentUserId();
    if (!uid) return fail("Your session has ended. Please sign in again.");
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: parsed.data.fullName, bio: parsed.data.bio || null })
      .eq("id", uid);
    if (error) return fail(friendlyError(error));
    revalidatePath("/", "layout");
    return ok(null, "Profile saved.");
  });
}

export async function updatePreferences(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = preferencesSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const v = parsed.data;
    const { supabase, uid } = await currentUserId();
    if (!uid) return fail("Your session has ended. Please sign in again.");
    const { error } = await supabase
      .from("user_preferences")
      .update({
        timezone: v.timezone,
        reading_time: v.readingTime || null,
        prayer_time: v.prayerTime || null,
        preferred_translation: v.preferredTranslation,
        leaderboard_opt_in: v.leaderboardOptIn,
        study_interests: v.interests,
        spiritual_goals: v.goals,
      })
      .eq("user_id", uid);
    if (error) return fail(friendlyError(error, "We couldn't save your preferences. Check the timezone and try again."));
    revalidatePath("/", "layout");
    return ok(null, "Preferences saved.");
  });
}

/** Store the public URL of an avatar the member just uploaded to their own storage folder. */
export async function setAvatar(path: string | null): Promise<ActionResult<{ url: string | null }>> {
  return runAction(async () => {
    const { supabase, uid } = await currentUserId();
    if (!uid) return fail("Your session has ended. Please sign in again.");
    let url: string | null = null;
    if (path) {
      if (!/^[0-9a-f-]{36}\/[\w.-]{1,100}$/.test(path) || !path.startsWith(`${uid}/`)) return fail("Invalid upload.");
      url = `${env.supabaseUrl}/storage/v1/object/public/avatars/${path}`;
    }
    const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", uid);
    if (error) return fail(friendlyError(error));
    revalidatePath("/", "layout");
    return ok({ url }, path ? "Photo updated." : "Photo removed.");
  });
}

export async function setLeadershipAvailability(optedOut: boolean, unavailableUntil: string | null): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase, uid } = await currentUserId();
    if (!uid) return fail("Your session has ended. Please sign in again.");
    if (unavailableUntil && !/^\d{4}-\d{2}-\d{2}$/.test(unavailableUntil)) return fail("Choose a valid date.");
    const { error } = await supabase
      .from("leadership_eligibility")
      .update({ opted_out: optedOut, unavailable_until: unavailableUntil })
      .eq("user_id", uid);
    if (error) return fail(friendlyError(error));
    revalidatePath("/profile");
    return ok(null, "Leadership availability saved.");
  });
}

export async function requestGroupPlacement(): Promise<ActionResult> {
  return runAction(async () => {
    const { supabase } = await currentUserId();
    const { error } = await supabase.rpc("request_group_allocation");
    if (error) return fail(friendlyError(error));
    revalidatePath("/", "layout");
    return ok(null, "You've been placed in a group.");
  });
}

/**
 * Permanently delete the account. Avatar files are removed through the Storage API
 * first (SQL cannot delete storage objects); the database function then deletes the
 * auth user, cascading to every row the member owns.
 */
export async function deleteAccount(confirmation: string): Promise<ActionResult> {
  return runAction(async () => {
    if (confirmation !== "DELETE") return fail('Type DELETE to confirm.');
    const { supabase, uid } = await currentUserId();
    if (!uid) return fail("Your session has ended. Please sign in again.");

    const { data: files } = await supabase.storage.from("avatars").list(uid, { limit: 100 });
    if (files && files.length > 0) {
      await supabase.storage.from("avatars").remove(files.map((f) => `${uid}/${f.name}`));
    }
    const { error } = await supabase.rpc("delete_my_account");
    if (error) return fail(friendlyError(error));
    await supabase.auth.signOut({ scope: "local" });
    redirect("/login?deleted=1");
  });
}

/** Re-verifies the current password before setting a new one. */
export async function changePassword(currentPassword: string, newPassword: string, confirmPassword: string): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = resetPasswordSchema.safeParse({ password: newPassword, confirmPassword });
    if (!parsed.success) return fromZod(parsed.error);
    if (!currentPassword) return fail("Enter your current password.");
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const email = typeof data?.claims?.email === "string" ? data.claims.email : null;
    if (!email) return fail("Your session has ended. Please sign in again.");
    const { error: verifyError } = await supabase.auth.signInWithPassword({ email, password: currentPassword });
    if (verifyError) return fail("Your current password is incorrect.");
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (error) {
      if (/same|different/i.test(error.message)) return fail("Choose a password you haven't used here before.");
      if (/weak|pwned|should/i.test(error.message)) return fail("Please choose a stronger password.");
      return fail("We couldn't update your password. Please try again.");
    }
    return ok(null, "Password changed.");
  });
}
