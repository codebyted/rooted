"use server";

import { revalidatePath } from "next/cache";
import { getViewer } from "@/lib/auth";
import { createClient, type ServerClient } from "@/lib/supabase/server";
import { fail, friendlyError, fromZod, ok, runAction, type ActionResult } from "@/lib/actions";
import {
  adminGroupSchema,
  adminPlanDaySchema,
  adminPlanSchema,
  adminStudySchema,
  pointRuleSchema,
  reasonSchema,
} from "@/lib/validation";
import { isISODate } from "@/lib/dates";
import type { AppRole } from "@/lib/constants";

/*
 * Administrator actions. Every write below is also guarded in the database: admin
 * RPCs call private.require_admin(), and direct table writes pass RLS policies that
 * check private.is_admin(). The viewer check here only gives a faster, clearer error.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROLES: AppRole[] = ["group_leader", "admin"];
const SETTINGS = ["leaderboards_enabled", "auto_allocation_enabled"] as const;
type SettingKey = (typeof SETTINGS)[number];

async function adminClient(): Promise<ServerClient | null> {
  const viewer = await getViewer();
  if (!viewer?.isAdmin || viewer.status !== "active") return null;
  return createClient();
}

const NOT_ADMIN = "Only administrators can do that.";

function refreshAdmin(...paths: string[]) {
  revalidatePath("/admin", "layout");
  for (const path of paths) revalidatePath(path, "layout");
}

/* ------------------------------------------------------------------ members */

export async function setUserStatus(userId: string, status: "active" | "suspended", reason?: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(userId) || !["active", "suspended"].includes(status)) return fail("Invalid request.");
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const { error } = await supabase.rpc("admin_set_user_status", {
      p_user: userId,
      p_status: status,
      p_reason: reason?.trim().slice(0, 500) || undefined,
    });
    if (error) return fail(friendlyError(error));
    refreshAdmin();
    return ok(null, status === "suspended" ? "Account suspended. They can no longer sign in." : "Account restored.");
  });
}

export async function setUserRole(userId: string, role: AppRole, granted: boolean): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(userId) || !ROLES.includes(role)) return fail("Invalid request.");
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const { error } = await supabase.rpc("admin_set_user_role", { p_user: userId, p_role: role, p_granted: granted });
    if (error) return fail(friendlyError(error));
    refreshAdmin();
    return ok(null, granted ? "Role granted." : "Role removed.");
  });
}

export async function setLeadershipExclusion(userId: string, excluded: boolean, note?: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(userId)) return fail("Invalid request.");
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const { error } = await supabase.rpc("admin_set_leadership_exclusion", {
      p_user: userId,
      p_excluded: excluded,
      p_note: note?.trim().slice(0, 300) || undefined,
    });
    if (error) return fail(friendlyError(error));
    refreshAdmin();
    return ok(null, excluded ? "They won't be included in the leadership rotation." : "They're back in the leadership rotation.");
  });
}

export async function moveMember(userId: string, groupId: string, reason?: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(userId) || !UUID.test(groupId)) return fail("Invalid request.");
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const { error } = await supabase.rpc("admin_move_member", {
      p_user: userId,
      p_group: groupId,
      p_reason: reason?.trim().slice(0, 500) || undefined,
    });
    if (error) return fail(friendlyError(error));
    refreshAdmin("/community");
    return ok(null, "Member moved.");
  });
}

export async function removeMember(userId: string, reason?: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(userId)) return fail("Invalid request.");
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const { error } = await supabase.rpc("admin_remove_member", {
      p_user: userId,
      p_reason: reason?.trim().slice(0, 500) || undefined,
    });
    if (error) return fail(friendlyError(error));
    refreshAdmin("/community");
    return ok(null, "Removed from their group.");
  });
}

/* ------------------------------------------------------------------- groups */

function groupRow(data: ReturnType<typeof adminGroupSchema.parse>) {
  return {
    name: data.name,
    description: data.description,
    meeting_day: data.meetingDay,
    meeting_time: data.meetingTime || null,
    timezone: data.timezone,
    meeting_location: data.location,
    capacity: data.capacity,
  };
}

export async function createGroup(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction<{ id: string }>(async () => {
    const parsed = adminGroupSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const { data, error } = await supabase.from("groups").insert(groupRow(parsed.data)).select("id").single();
    if (error) {
      if (error.code === "23505") return fail("An active group already has that name.", { name: "An active group already has that name." });
      return fail(friendlyError(error));
    }
    refreshAdmin();
    return ok({ id: data.id }, "Group created.");
  });
}

export async function updateGroup(groupId: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(groupId)) return fail("Invalid request.");
    const parsed = adminGroupSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const { error } = await supabase.from("groups").update(groupRow(parsed.data)).eq("id", groupId).eq("status", "active");
    if (error) {
      if (error.code === "23505") return fail("An active group already has that name.", { name: "An active group already has that name." });
      return fail(friendlyError(error));
    }
    refreshAdmin("/community");
    return ok(null, "Group saved.");
  });
}

export async function setGroupLeader(groupId: string, userId: string | null): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(groupId) || (userId !== null && !UUID.test(userId))) return fail("Invalid request.");
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const { error } = await supabase.rpc("admin_set_group_leader", {
      p_group: groupId,
      // The function accepts null to clear the leader; the generated type is narrower.
      p_user: userId as string,
    });
    if (error) return fail(friendlyError(error));
    refreshAdmin("/community");
    return ok(null, userId ? "Group leader updated." : "Group leader cleared.");
  });
}

export async function archiveGroup(groupId: string, reallocate: boolean): Promise<ActionResult<{ members: number }>> {
  return runAction<{ members: number }>(async () => {
    if (!UUID.test(groupId)) return fail("Invalid request.");
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const { data, error } = await supabase.rpc("admin_archive_group", { p_group: groupId, p_reallocate: reallocate });
    if (error) return fail(friendlyError(error));
    refreshAdmin("/community");
    const members = data ?? 0;
    return ok(
      { members },
      reallocate ? `Group archived. ${members} member${members === 1 ? "" : "s"} placed in other groups.` : "Group archived.",
    );
  });
}

export async function rebalanceGroups(): Promise<ActionResult<{ moved: number }>> {
  return runAction<{ moved: number }>(async () => {
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const { data, error } = await supabase.rpc("admin_rebalance_groups");
    if (error) return fail(friendlyError(error));
    refreshAdmin("/community");
    const moved = data ?? 0;
    return ok({ moved }, moved === 0 ? "Groups are already balanced." : `Rebalanced: ${moved} member${moved === 1 ? "" : "s"} moved.`);
  });
}

export async function allocateUnassigned(): Promise<ActionResult<{ placed: number }>> {
  return runAction<{ placed: number }>(async () => {
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const { data, error } = await supabase.rpc("admin_allocate_unassigned");
    if (error) return fail(friendlyError(error));
    refreshAdmin("/community");
    const placed = data ?? 0;
    return ok({ placed }, placed === 0 ? "Everyone already has a group." : `${placed} member${placed === 1 ? "" : "s"} placed in groups.`);
  });
}

/* --------------------------------------------------------------- leadership */

export async function overrideLeader(groupId: string, weekStart: string, userId: string, reason: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(groupId) || !UUID.test(userId) || !isISODate(weekStart)) return fail("Invalid request.");
    const parsed = reasonSchema.safeParse({ reason });
    if (!parsed.success) return fromZod(parsed.error);
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const { error } = await supabase.rpc("admin_override_leader", {
      p_group: groupId,
      p_week: weekStart,
      p_user: userId,
      p_reason: parsed.data.reason,
    });
    if (error) return fail(friendlyError(error));
    refreshAdmin("/community");
    return ok(null, "Leader reassigned. Both members have been notified.");
  });
}

export async function runLeadershipRotation(): Promise<ActionResult<{ assigned: number }>> {
  return runAction<{ assigned: number }>(async () => {
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const { data, error } = await supabase.rpc("admin_run_leadership_rotation");
    if (error) return fail(friendlyError(error));
    refreshAdmin("/community");
    const assigned = data ?? 0;
    return ok(
      { assigned },
      assigned === 0 ? "Every group already has a leader for this week and next." : `${assigned} new leadership assignment${assigned === 1 ? "" : "s"} made.`,
    );
  });
}

/* ------------------------------------------------------------------ content */

interface PassageInput {
  bookId: number;
  chapterStart: number;
  verseStart: number | null;
  chapterEnd: number | null;
  verseEnd: number | null;
}

/** Confirm a passage exists in the default translation so studies never point at missing verses. */
async function checkPassage(supabase: ServerClient, p: PassageInput): Promise<string | null> {
  const endChapter = p.chapterEnd ?? p.chapterStart;
  if (endChapter < p.chapterStart) return "The passage must end after it starts.";
  if (endChapter === p.chapterStart && p.verseStart && p.verseEnd && p.verseEnd < p.verseStart) {
    return "The passage must end after it starts.";
  }
  if (p.verseEnd && !p.verseStart) return "Add a starting verse.";
  const { data: translation } = await supabase.from("bible_translations").select("id").eq("is_default", true).maybeSingle();
  if (!translation) return null;
  const exists = async (chapter: number, verse: number) => {
    const { count } = await supabase
      .from("bible_verses")
      .select("verse", { count: "exact", head: true })
      .eq("translation_id", translation.id)
      .eq("book_id", p.bookId)
      .eq("chapter", chapter)
      .eq("verse", verse);
    return (count ?? 0) > 0;
  };
  if (!(await exists(p.chapterStart, p.verseStart ?? 1))) return "That chapter or verse doesn't exist in this book.";
  if ((p.chapterEnd || p.verseEnd) && !(await exists(endChapter, p.verseEnd ?? 1))) {
    return "The end of the passage doesn't exist in this book.";
  }
  return null;
}

export async function saveStudy(studyId: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction<{ id: string }>(async () => {
    if (studyId !== null && !UUID.test(studyId)) return fail("Invalid request.");
    const parsed = adminStudySchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const d = parsed.data;
    const passageError = await checkPassage(supabase, d);
    if (passageError) return fail(passageError, { bookId: passageError });

    const row = {
      title: d.title,
      theme: d.theme,
      topic: d.topic,
      book_id: d.bookId,
      chapter_start: d.chapterStart,
      verse_start: d.verseStart,
      chapter_end: d.chapterEnd,
      verse_end: d.verseEnd,
      introduction: d.introduction,
      key_verse: d.keyVerse,
      study_date: d.studyDate || null,
      position: d.position,
      status: d.status,
    };
    const result = studyId
      ? await supabase.from("bible_studies").update(row).eq("id", studyId).select("id").single()
      : await supabase.from("bible_studies").insert(row).select("id").single();
    if (result.error) {
      if (result.error.code === "23505") {
        return fail("Another study is already scheduled for that date.", { studyDate: "Another study is already scheduled for that date." });
      }
      return fail(friendlyError(result.error));
    }
    const id = result.data.id;
    const { error: qError } = await supabase.rpc("admin_save_study_questions", { p_study: id, p_questions: d.questions });
    if (qError) return fail(friendlyError(qError, "The study was saved, but its questions could not be saved."));
    refreshAdmin("/bible", "/home");
    return ok({ id }, studyId ? "Study saved." : "Study created.");
  });
}

export async function savePlan(planId: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction<{ id: string }>(async () => {
    if (planId !== null && !UUID.test(planId)) return fail("Invalid request.");
    const parsed = adminPlanSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const d = parsed.data;
    if (planId === null && d.status === "published") {
      return fail("Add the plan's days before publishing it. Save it as a draft first.", { status: "Save as a draft first." });
    }
    if (planId !== null && d.status === "published") {
      const { count } = await supabase.from("reading_plan_days").select("id", { count: "exact", head: true }).eq("plan_id", planId);
      if (!count) return fail("Add at least one day before publishing this plan.", { status: "Add at least one day first." });
    }
    const row = { title: d.title, slug: d.slug, summary: d.summary, description: d.description, category: d.category, status: d.status };
    const result = planId
      ? await supabase.from("reading_plans").update(row).eq("id", planId).select("id").single()
      : await supabase.from("reading_plans").insert(row).select("id").single();
    if (result.error) {
      if (result.error.code === "23505") return fail("Another plan already uses that web address.", { slug: "Already in use." });
      return fail(friendlyError(result.error));
    }
    refreshAdmin("/bible");
    return ok({ id: result.data.id }, planId ? "Plan saved." : "Plan created. Now add its days.");
  });
}

export async function savePlanDay(planId: string, dayId: string | null, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(planId) || (dayId !== null && !UUID.test(dayId))) return fail("Invalid request.");
    const parsed = adminPlanDaySchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const d = parsed.data;
    const passageError = await checkPassage(supabase, d);
    if (passageError) return fail(passageError, { bookId: passageError });
    const row = {
      title: d.title,
      book_id: d.bookId,
      chapter_start: d.chapterStart,
      verse_start: d.verseStart,
      chapter_end: d.chapterEnd,
      verse_end: d.verseEnd,
      reflection_prompt: d.reflectionPrompt,
    };
    if (dayId) {
      const { error } = await supabase.from("reading_plan_days").update(row).eq("id", dayId).eq("plan_id", planId);
      if (error) return fail(friendlyError(error));
    } else {
      const { data: last } = await supabase
        .from("reading_plan_days")
        .select("day_number")
        .eq("plan_id", planId)
        .order("day_number", { ascending: false })
        .limit(1)
        .maybeSingle();
      const { error } = await supabase.from("reading_plan_days").insert({ ...row, plan_id: planId, day_number: (last?.day_number ?? 0) + 1 });
      if (error) return fail(friendlyError(error));
    }
    refreshAdmin("/bible");
    return ok(null, dayId ? "Day saved." : "Day added.");
  });
}

/**
 * Days can only be removed while a plan is a draft: members cannot enrol in drafts,
 * so no one's reading progress is lost. Later days move up to close the gap.
 */
export async function deletePlanDay(planId: string, dayId: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(planId) || !UUID.test(dayId)) return fail("Invalid request.");
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const { data: plan } = await supabase.from("reading_plans").select("status").eq("id", planId).maybeSingle();
    if (!plan) return fail("Plan not found.");
    if (plan.status !== "draft") return fail("Days can only be removed while the plan is a draft. Edit the day instead.");
    const { data: day, error } = await supabase
      .from("reading_plan_days")
      .delete()
      .eq("id", dayId)
      .eq("plan_id", planId)
      .select("day_number")
      .maybeSingle();
    if (error) return fail(friendlyError(error));
    if (!day) return fail("Day not found.");
    const { data: later } = await supabase
      .from("reading_plan_days")
      .select("id, day_number")
      .eq("plan_id", planId)
      .gt("day_number", day.day_number)
      .order("day_number", { ascending: true });
    for (const row of later ?? []) {
      const { error: moveError } = await supabase.from("reading_plan_days").update({ day_number: row.day_number - 1 }).eq("id", row.id);
      if (moveError) return fail(friendlyError(moveError));
    }
    refreshAdmin("/bible");
    return ok(null, "Day removed.");
  });
}

export async function addDailyVerse(input: {
  bookId: number;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  theme: string;
}): Promise<ActionResult> {
  return runAction(async () => {
    const { bookId, chapter, verseStart, verseEnd } = input;
    const theme = (input.theme ?? "").trim().slice(0, 60);
    const ints = [bookId, chapter, verseStart, verseEnd];
    if (!ints.every((n) => Number.isInteger(n) && n > 0) || bookId > 66) return fail("Choose a valid passage.");
    if (verseEnd < verseStart) return fail("The passage must end after it starts.");
    if (verseEnd - verseStart > 5) return fail("Keep the verse of the day to six verses or fewer.");
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const passageError = await checkPassage(supabase, { bookId, chapterStart: chapter, verseStart, chapterEnd: null, verseEnd });
    if (passageError) return fail(passageError);
    const { error } = await supabase.from("daily_verses").insert({ book_id: bookId, chapter, verse_start: verseStart, verse_end: verseEnd, theme });
    if (error) return fail(friendlyError(error));
    refreshAdmin("/home");
    return ok(null, "Verse added to the rotation.");
  });
}

export async function deleteDailyVerse(id: number): Promise<ActionResult> {
  return runAction(async () => {
    if (!Number.isInteger(id) || id <= 0) return fail("Invalid request.");
    const supabase = await adminClient();
    if (!supabase) return fail(NOT_ADMIN);
    const { count } = await supabase.from("daily_verses").select("id", { count: "exact", head: true });
    if ((count ?? 0) <= 1) return fail("Keep at least one verse in the rotation.");
    const { error } = await supabase.from("daily_verses").delete().eq("id", id);
    if (error) return fail(friendlyError(error));
    refreshAdmin("/home");
    return ok(null, "Verse removed from the rotation.");
  });
}

/* ----------------------------------------------------------------- settings */

export async function setAppSetting(key: SettingKey, value: boolean): Promise<ActionResult> {
  return runAction(async () => {
    if (!SETTINGS.includes(key) || typeof value !== "boolean") return fail("Invalid request.");
    const viewer = await getViewer();
    const supabase = await adminClient();
    if (!supabase || !viewer) return fail(NOT_ADMIN);
    const { error } = await supabase.from("app_settings").update({ value, updated_by: viewer.id }).eq("key", key);
    if (error) return fail(friendlyError(error));
    refreshAdmin("/progress", "/home");
    return ok(null, "Setting saved.");
  });
}

export async function updatePointRule(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = pointRuleSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const viewer = await getViewer();
    const supabase = await adminClient();
    if (!supabase || !viewer) return fail(NOT_ADMIN);
    const { data, error } = await supabase
      .from("point_rules")
      .update({ points: parsed.data.points, is_active: parsed.data.isActive, updated_by: viewer.id })
      .eq("key", parsed.data.key)
      .select("key")
      .maybeSingle();
    if (error) return fail(friendlyError(error));
    if (!data) return fail("Rule not found.");
    refreshAdmin("/progress");
    return ok(null, "Points updated. New activity uses the new value; past points are unchanged.");
  });
}
