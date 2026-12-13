"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail, friendlyError, fromZod, ok, runAction, type ActionResult } from "@/lib/actions";
import {
  announcementSchema,
  commentSchema,
  groupDetailsSchema,
  postSchema,
  reportSchema,
  sessionSchema,
} from "@/lib/validation";
import { REACTIONS, type AttendanceStatus, type ReportStatus, type ReportTarget } from "@/lib/constants";
import { isISODate } from "@/lib/dates";
import type { TablesInsert } from "@/lib/supabase/database.types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TARGETS: ReportTarget[] = ["post", "comment", "prayer_request"];

function refreshCommunity() {
  revalidatePath("/community", "layout");
  revalidatePath("/home");
}

export async function respondLeadership(
  assignmentId: string,
  response: "accept" | "decline" | "replacement",
  reason?: string,
): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(assignmentId) || !["accept", "decline", "replacement"].includes(response)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error } = await supabase.rpc("respond_leadership_assignment", {
      p_assignment: assignmentId,
      p_response: response,
      p_reason: reason?.slice(0, 500) || undefined,
    });
    if (error) return fail(friendlyError(error));
    refreshCommunity();
    return ok(
      null,
      response === "accept"
        ? "Thank you for leading this week."
        : "Thanks for letting us know. Another member has been invited.",
    );
  });
}

export async function createPost(groupId: string, input: unknown, sessionId?: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(groupId) || (sessionId && !UUID.test(sessionId))) return fail("Invalid request.");
    const parsed = postSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const supabase = await createClient();
    const { error } = await supabase
      .from("group_posts")
      .insert({ group_id: groupId, body: parsed.data.body, session_id: sessionId ?? null });
    if (error) return fail(friendlyError(error));
    refreshCommunity();
    return ok(null, "Posted to your group.");
  });
}

export async function updatePost(postId: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(postId)) return fail("Invalid request.");
    const parsed = postSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const supabase = await createClient();
    const { error, count } = await supabase.from("group_posts").update({ body: parsed.data.body }, { count: "exact" }).eq("id", postId);
    if (error) return fail(friendlyError(error));
    if (!count) return fail("You can only edit your own posts.");
    refreshCommunity();
    return ok(null, "Post updated.");
  });
}

export async function deletePost(postId: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(postId)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error, count } = await supabase.from("group_posts").delete({ count: "exact" }).eq("id", postId);
    if (error) return fail(friendlyError(error));
    if (!count) return fail("You can't delete this post.");
    refreshCommunity();
    return ok(null, "Post deleted.");
  });
}

export async function createComment(postId: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(postId)) return fail("Invalid request.");
    const parsed = commentSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const supabase = await createClient();
    // group_id is copied from the post by a BEFORE INSERT trigger (clients cannot write it).
    const row = { post_id: postId, body: parsed.data.body } satisfies Omit<TablesInsert<"group_comments">, "group_id">;
    const { error } = await supabase.from("group_comments").insert(row as TablesInsert<"group_comments">);
    if (error) return fail(friendlyError(error));
    refreshCommunity();
    return ok(null);
  });
}

export async function deleteComment(commentId: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(commentId)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error, count } = await supabase.from("group_comments").delete({ count: "exact" }).eq("id", commentId);
    if (error) return fail(friendlyError(error));
    if (!count) return fail("You can't delete this comment.");
    refreshCommunity();
    return ok(null, "Comment deleted.");
  });
}

export async function toggleReaction(postId: string, reaction: string): Promise<ActionResult<{ active: boolean }>> {
  return runAction<{ active: boolean }>(async () => {
    if (!UUID.test(postId) || !REACTIONS.some((r) => r.value === reaction)) return fail("Invalid request.");
    const supabase = await createClient();
    const { data: claims } = await supabase.auth.getClaims();
    const uid = claims?.claims?.sub;
    if (!uid) return fail("Please sign in again.");
    const { count } = await supabase
      .from("group_reactions")
      .delete({ count: "exact" })
      .eq("post_id", postId)
      .eq("user_id", uid)
      .eq("reaction", reaction);
    if (count) {
      refreshCommunity();
      return ok({ active: false });
    }
    const { error } = await supabase.from("group_reactions").insert({ post_id: postId, reaction });
    if (error) return fail(friendlyError(error));
    refreshCommunity();
    return ok({ active: true });
  });
}

export async function createAnnouncement(groupId: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(groupId)) return fail("Invalid request.");
    const parsed = announcementSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const supabase = await createClient();
    const { error } = await supabase.from("group_announcements").insert({
      group_id: groupId,
      title: parsed.data.title,
      body: parsed.data.body,
      is_pinned: parsed.data.isPinned,
    });
    if (error) return fail(friendlyError(error, "Only group leaders can post announcements."));
    refreshCommunity();
    return ok(null, "Announcement shared with your group.");
  });
}

export async function setAnnouncementPinned(id: string, pinned: boolean): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(id)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error, count } = await supabase.from("group_announcements").update({ is_pinned: pinned }, { count: "exact" }).eq("id", id);
    if (error) return fail(friendlyError(error));
    if (!count) return fail("Only group leaders can change announcements.");
    refreshCommunity();
    return ok(null);
  });
}

export async function deleteAnnouncement(id: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(id)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error, count } = await supabase.from("group_announcements").delete({ count: "exact" }).eq("id", id);
    if (error) return fail(friendlyError(error));
    if (!count) return fail("Only group leaders can remove announcements.");
    refreshCommunity();
    return ok(null, "Announcement removed.");
  });
}

export async function saveSession(groupId: string, weekStart: string, input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    if (!UUID.test(groupId) || !isISODate(weekStart)) return fail("Invalid request.");
    const parsed = sessionSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const v = parsed.data;
    let scheduledAt: string | undefined;
    if (v.scheduledAt) {
      const d = new Date(v.scheduledAt);
      if (Number.isNaN(d.getTime())) return fail("Choose a valid date and time.");
      scheduledAt = d.toISOString();
    }
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("save_study_session", {
      p_group: groupId,
      p_week: weekStart,
      p_session_type: v.sessionType,
      p_topic: v.topic,
      p_scripture: v.scripture,
      p_study: v.studyId || undefined,
      p_questions: v.questions.filter((q) => q.trim().length > 0),
      p_notes: v.notes,
      p_scheduled_at: scheduledAt,
    });
    if (error) return fail(friendlyError(error));
    refreshCommunity();
    return ok({ id: data as string }, "Session saved.");
  });
}

const ATTENDANCE: AttendanceStatus[] = ["present", "absent", "excused"];

export async function recordAttendance(
  sessionId: string,
  entries: { userId: string; status: AttendanceStatus }[],
): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(sessionId)) return fail("Invalid request.");
    const clean = entries
      .filter((e) => UUID.test(e.userId) && ATTENDANCE.includes(e.status))
      .slice(0, 500)
      .map((e) => ({ user_id: e.userId, status: e.status }));
    const supabase = await createClient();
    const { error } = await supabase.rpc("record_attendance", { p_session: sessionId, p_entries: clean });
    if (error) return fail(friendlyError(error));
    refreshCommunity();
    return ok(null, "Attendance saved.");
  });
}

export async function completeSession(sessionId: string, summary: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(sessionId)) return fail("Invalid request.");
    if (summary.length > 10000) return fail("Summary can be up to 10,000 characters.");
    const supabase = await createClient();
    const { error } = await supabase.rpc("complete_study_session", { p_session: sessionId, p_summary: summary });
    if (error) return fail(friendlyError(error));
    refreshCommunity();
    return ok(null, "Session marked complete. Thank you for leading.");
  });
}

export async function updateGroupDetails(groupId: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(groupId)) return fail("Invalid request.");
    const parsed = groupDetailsSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const v = parsed.data;
    const supabase = await createClient();
    const { error } = await supabase.rpc("update_group_details", {
      p_group: groupId,
      p_description: v.description,
      p_meeting_day: v.meetingDay,
      p_meeting_time: v.meetingTime,
      p_location: v.location,
    });
    if (error) return fail(friendlyError(error));
    refreshCommunity();
    return ok(null, "Group details updated.");
  });
}

export async function reportContent(target: ReportTarget, targetId: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    if (!TARGETS.includes(target) || !UUID.test(targetId)) return fail("Invalid request.");
    const parsed = reportSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const supabase = await createClient();
    const { error } = await supabase.rpc("report_content", { p_target: target, p_target_id: targetId, p_reason: parsed.data.reason });
    if (error) return fail(friendlyError(error));
    return ok(null, "Thank you. A leader will review this.");
  });
}

export async function moderateContent(target: ReportTarget, targetId: string, hide: boolean, reason?: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!TARGETS.includes(target) || !UUID.test(targetId)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error } = await supabase.rpc("moderate_content", {
      p_target: target,
      p_target_id: targetId,
      p_hide: hide,
      p_reason: reason?.slice(0, 500) || undefined,
    });
    if (error) return fail(friendlyError(error));
    refreshCommunity();
    revalidatePath("/prayer");
    revalidatePath("/admin/moderation");
    return ok(null, hide ? "Content hidden from the group." : "Content restored.");
  });
}

export async function resolveReport(reportId: string, status: ReportStatus, note?: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(reportId) || !["actioned", "dismissed"].includes(status)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error } = await supabase.rpc("resolve_report", { p_report: reportId, p_status: status, p_note: note?.slice(0, 1000) || undefined });
    if (error) return fail(friendlyError(error));
    revalidatePath("/community/moderation");
    revalidatePath("/admin/moderation");
    return ok(null, "Report updated.");
  });
}
