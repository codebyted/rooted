import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PostgrestError } from "@supabase/supabase-js";
import type { TablesInsert } from "@/lib/supabase/database.types";
import { configured, signIn, type Client } from "./clients";

/**
 * Exercises every direct table write and RPC that app/actions/* performs, as the
 * role that performs it in the app, through the publishable key and RLS.
 *
 * A missing grant, a policy that rejects a legitimate write, or a trigger that
 * calls a function the role cannot execute all surface here as errors. Every test
 * restores what it changes. Rows that members are not allowed to delete (study
 * sessions, moderation reports) are marked with MARK and removed afterwards by
 * supabase/seed/integration_cleanup.sql.
 */
const MARK = "[integration]";

function noError(result: { error: PostgrestError | null }, what: string) {
  expect(result.error, `${what}: ${result.error?.message} (${result.error?.code})`).toBeNull();
}

function farFutureMonday(): string {
  // A fixed Monday far in the future keeps test sessions out of every real week.
  return "2099-01-05";
}

describe.skipIf(!configured)("write paths used by the app", () => {
  let grace: Client;
  let graceId: string;
  let daniel: Client;
  let danielId: string;
  let samuel: Client;
  let admin: Client;
  let groupId: string;
  const startedAt = new Date().toISOString();

  beforeAll(async () => {
    ({ client: grace, userId: graceId } = await signIn("member@rooted.test"));
    ({ client: daniel, userId: danielId } = await signIn("leader@rooted.test"));
    ({ client: samuel } = await signIn("other@rooted.test"));
    ({ client: admin } = await signIn("admin@rooted.test"));
    const { data } = await grace.from("group_memberships").select("group_id").eq("user_id", graceId).is("left_at", null).single();
    groupId = data!.group_id;
  });

  afterAll(async () => {
    // Notifications created for the test accounts by the flows below.
    for (const client of [grace, daniel]) {
      if (client) await client.from("notifications").delete().gte("created_at", startedAt);
    }
  });

  describe("profile and settings", () => {
    it("updates the profile and restores it", async () => {
      const { data: before } = await grace.from("profiles").select("full_name, bio, avatar_url").eq("id", graceId).single();
      noError(await grace.from("profiles").update({ full_name: before!.full_name, bio: `${MARK} bio` }).eq("id", graceId), "profile update");
      noError(await grace.from("profiles").update({ avatar_url: before!.avatar_url }).eq("id", graceId), "avatar update");
      noError(await grace.from("profiles").update({ bio: before!.bio }).eq("id", graceId), "profile restore");
    });

    it("only accepts an avatar from the member's own storage folder", async () => {
      const own = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${graceId}/photo.webp`;
      const { data: before } = await grace.from("profiles").select("avatar_url").eq("id", graceId).single();
      noError(await grace.from("profiles").update({ avatar_url: own }).eq("id", graceId), "own avatar");
      for (const bad of [
        "https://tracker.example/pixel.gif",
        `https://tracker.example/storage/v1/object/public/avatars/${danielId}/photo.webp`,
        own.replace(graceId, danielId),
      ]) {
        const { error } = await grace.from("profiles").update({ avatar_url: bad }).eq("id", graceId);
        expect(error?.code, bad).toBe("23514");
      }
      noError(await grace.from("profiles").update({ avatar_url: before!.avatar_url }).eq("id", graceId), "avatar restore");
    });

    it("updates preferences, including the timezone, and restores them", async () => {
      const { data: before } = await grace.from("user_preferences").select("*").eq("user_id", graceId).single();
      const changed = await grace
        .from("user_preferences")
        .update({
          timezone: "Africa/Nairobi",
          reading_time: "06:30",
          prayer_time: "21:00",
          preferred_translation: before!.preferred_translation,
          leaderboard_opt_in: !before!.leaderboard_opt_in,
          study_interests: ["prayer"],
          spiritual_goals: ["read_daily"],
        })
        .eq("user_id", graceId);
      noError(changed, "preferences update");
      const restored = await grace
        .from("user_preferences")
        .update({
          timezone: before!.timezone,
          reading_time: before!.reading_time,
          prayer_time: before!.prayer_time,
          leaderboard_opt_in: before!.leaderboard_opt_in,
          study_interests: before!.study_interests,
          spiritual_goals: before!.spiritual_goals,
        })
        .eq("user_id", graceId);
      noError(restored, "preferences restore");
    });

    it("rejects an unknown timezone with a validation error, not a permission error", async () => {
      const { error } = await grace.from("user_preferences").update({ timezone: "Mars/Olympus" }).eq("user_id", graceId);
      expect(error?.code).toBe("22023");
    });

    it("switches a notification category off and on", async () => {
      const { data } = await grace.from("notification_preferences").select("category, enabled").eq("user_id", graceId).limit(1).single();
      noError(await grace.from("notification_preferences").update({ enabled: !data!.enabled }).eq("user_id", graceId).eq("category", data!.category), "notification pref");
      noError(await grace.from("notification_preferences").update({ enabled: data!.enabled }).eq("user_id", graceId).eq("category", data!.category), "notification pref restore");
    });

    it("updates leadership availability and restores it", async () => {
      const { data: before } = await grace.from("leadership_eligibility").select("opted_out, unavailable_until").eq("user_id", graceId).single();
      const r = await grace.from("leadership_eligibility").update({ opted_out: before!.opted_out, unavailable_until: "2099-01-01" }).eq("user_id", graceId).select("user_id");
      noError(r, "eligibility update");
      expect(r.data).toHaveLength(1);
      noError(await grace.from("leadership_eligibility").update({ unavailable_until: before!.unavailable_until }).eq("user_id", graceId), "eligibility restore");
    });
  });

  describe("habits", () => {
    it("creates, edits, pauses, reorders and deletes a custom habit", async () => {
      const created = await grace
        .from("user_habits")
        .insert({ name: `${MARK} Walk`, description: "", icon: "footprints", daily_target: 1, weekly_goal: 3, reminder_time: null, position: 199 })
        .select("id")
        .single();
      noError(created, "habit insert");
      const id = created.data!.id;
      noError(await grace.from("user_habits").update({ name: `${MARK} Walk outside`, daily_target: 2 }).eq("id", id), "habit update");
      noError(await grace.from("user_habits").update({ is_active: false }).eq("id", id), "habit pause");
      noError(await grace.from("user_habits").update({ position: 198 }).eq("id", id), "habit reorder");
      const deleted = await grace.from("user_habits").delete({ count: "exact" }).eq("id", id);
      noError(deleted, "habit delete");
      expect(deleted.count).toBe(1);
    });
  });

  describe("Bible study", () => {
    it("saves, edits and deletes study notes", async () => {
      const { data: studies } = await grace.from("bible_studies").select("id").eq("status", "published");
      const { data: notes } = await grace.from("study_notes").select("study_id");
      const taken = new Set((notes ?? []).map((n) => n.study_id));
      const free = studies!.find((s) => !taken.has(s.id));
      if (!free) return;
      const created = await grace
        .from("study_notes")
        .insert({ study_id: free.id, answers: {}, reflection: `${MARK} reflection`, application: "", key_verse: "" })
        .select("id")
        .single();
      noError(created, "notes insert");
      noError(await grace.from("study_notes").update({ application: `${MARK} apply` }).eq("id", created.data!.id), "notes update");
      noError(await grace.from("study_notes").delete().eq("id", created.data!.id), "notes delete");
    });

    it("saves a verse, edits its note and removes it", async () => {
      const { data: translation } = await grace.from("bible_translations").select("id").eq("is_default", true).single();
      const { data: verse } = await grace
        .from("bible_verses")
        .select("text")
        .eq("translation_id", translation!.id)
        .eq("book_id", 43)
        .eq("chapter", 3)
        .eq("verse", 16)
        .single();
      const created = await grace
        .from("saved_verses")
        .insert({ translation_id: translation!.id, book_id: 43, chapter: 3, verse_start: 16, verse_end: 16, text_snapshot: verse!.text, note: MARK })
        .select("id")
        .single();
      noError(created, "saved verse insert");
      noError(await grace.from("saved_verses").update({ note: `${MARK} edited` }).eq("id", created.data!.id), "saved verse update");
      noError(await grace.from("saved_verses").delete().eq("id", created.data!.id), "saved verse delete");
    });

    it("starts a plan, completes and un-completes a day, pauses, resumes and leaves", async () => {
      const { data: plans } = await grace.from("reading_plans").select("id").eq("status", "published");
      const { data: mine } = await grace.from("user_reading_plans").select("plan_id").eq("user_id", graceId);
      const enrolled = new Set((mine ?? []).map((m) => m.plan_id));
      const plan = plans!.find((p) => !enrolled.has(p.id));
      if (!plan) return;
      const { data: day } = await grace.from("reading_plan_days").select("id").eq("plan_id", plan.id).eq("day_number", 1).single();
      noError(await grace.rpc("manage_reading_plan", { p_plan: plan.id, p_action: "start" }), "plan start");
      noError(await grace.rpc("set_plan_day_complete", { p_day: day!.id, p_complete: true }), "day complete");
      noError(await grace.rpc("set_plan_day_complete", { p_day: day!.id, p_complete: false }), "day un-complete");
      noError(await grace.rpc("manage_reading_plan", { p_plan: plan.id, p_action: "pause" }), "plan pause");
      noError(await grace.rpc("manage_reading_plan", { p_plan: plan.id, p_action: "resume" }), "plan resume");
      noError(await grace.rpc("manage_reading_plan", { p_plan: plan.id, p_action: "leave" }), "plan leave");
    });
  });

  describe("prayer", () => {
    it("runs a group request through support, encouragement, answer and deletion", async () => {
      const created = await grace
        .from("prayer_requests")
        .insert({ title: `${MARK} Exams`, details: "", category: "other", visibility: "group", remind: true })
        .select("id")
        .single();
      noError(created, "prayer insert");
      const id = created.data!.id;
      noError(await grace.from("prayer_requests").update({ details: `${MARK} details` }).eq("id", id), "prayer update");

      const on = await daniel.rpc("toggle_prayer_support", { p_request: id });
      noError(on, "praying on");
      expect(on.data).toBe(true);
      const off = await daniel.rpc("toggle_prayer_support", { p_request: id });
      noError(off, "praying off");
      expect(off.data).toBe(false);

      const enc = await daniel
        .from("prayer_interactions")
        .insert({ request_id: id, kind: "encouragement", message: `${MARK} Praying with you` })
        .select("id")
        .single();
      noError(enc, "encouragement insert");
      noError(await daniel.from("prayer_interactions").delete().eq("id", enc.data!.id).eq("kind", "encouragement"), "encouragement delete");

      noError(await grace.from("prayer_requests").update({ status: "answered", answer_reflection: MARK, remind: false }).eq("id", id), "answered");
      noError(await grace.from("prayer_requests").update({ status: "active" }).eq("id", id), "reopen");
      const deleted = await grace.from("prayer_requests").delete({ count: "exact" }).eq("id", id);
      noError(deleted, "prayer delete");
      expect(deleted.count).toBe(1);
    });

    it("does not let someone outside the group support a group request", async () => {
      const created = await grace
        .from("prayer_requests")
        .insert({ title: `${MARK} Family`, details: "", category: "other", visibility: "group", remind: false })
        .select("id")
        .single();
      const { error } = await samuel.rpc("toggle_prayer_support", { p_request: created.data!.id });
      expect(error).not.toBeNull();
      await grace.from("prayer_requests").delete().eq("id", created.data!.id);
    });
  });

  describe("group community", () => {
    it("runs a discussion post through comments, reactions, reporting and moderation", async () => {
      const post = await grace.from("group_posts").insert({ group_id: groupId, body: `${MARK} What stood out to you?`, session_id: null }).select("id").single();
      noError(post, "post insert");
      const postId = post.data!.id;
      noError(await grace.from("group_posts").update({ body: `${MARK} What stood out this week?` }).eq("id", postId), "post update");

      // group_id is copied from the post by a trigger, as in app/actions/community.ts.
      const commentRow = { post_id: postId, body: `${MARK} Verse 5` } as TablesInsert<"group_comments">;
      const comment = await daniel.from("group_comments").insert(commentRow).select("id, group_id").single();
      noError(comment, "comment insert");
      expect(comment.data!.group_id).toBe(groupId);

      noError(await daniel.from("group_reactions").insert({ post_id: postId, reaction: "amen" }), "reaction insert");
      noError(await daniel.from("group_reactions").delete().eq("post_id", postId).eq("user_id", danielId), "reaction delete");

      const report = await grace.rpc("report_content", { p_target: "comment", p_target_id: comment.data!.id, p_reason: `${MARK} testing reports` });
      noError(report, "report");
      noError(await daniel.rpc("moderate_content", { p_target: "comment", p_target_id: comment.data!.id, p_hide: true, p_reason: MARK }), "hide");
      noError(await daniel.rpc("moderate_content", { p_target: "comment", p_target_id: comment.data!.id, p_hide: false }), "restore");

      const second = await grace.rpc("report_content", { p_target: "post", p_target_id: postId, p_reason: `${MARK} second report` });
      noError(second, "second report");
      noError(await admin.rpc("resolve_report", { p_report: second.data!, p_status: "dismissed", p_note: MARK }), "resolve");

      noError(await daniel.from("group_comments").delete().eq("id", comment.data!.id), "comment delete");
      const deleted = await grace.from("group_posts").delete({ count: "exact" }).eq("id", postId);
      noError(deleted, "post delete");
      expect(deleted.count).toBe(1);
    });

    it("lets the group leader post, pin and remove announcements, and nobody else", async () => {
      const refused = await grace.from("group_announcements").insert({ group_id: groupId, title: MARK, body: MARK, is_pinned: false });
      expect(refused.error).not.toBeNull();

      const created = await daniel.from("group_announcements").insert({ group_id: groupId, title: `${MARK} Picnic`, body: "Saturday", is_pinned: false }).select("id").single();
      noError(created, "announcement insert");
      noError(await daniel.from("group_announcements").update({ is_pinned: true }).eq("id", created.data!.id), "announcement pin");
      const deleted = await daniel.from("group_announcements").delete({ count: "exact" }).eq("id", created.data!.id);
      noError(deleted, "announcement delete");
      expect(deleted.count).toBe(1);
    });

    it("lets the group leader update meeting details", async () => {
      const { data: g } = await daniel.from("groups").select("description, meeting_location, meeting_day, meeting_time").eq("id", groupId).single();
      const r = await daniel.rpc("update_group_details", {
        p_group: groupId,
        p_description: g!.description,
        p_location: g!.meeting_location,
        p_meeting_day: g!.meeting_day as number,
        p_meeting_time: g!.meeting_time as string,
      });
      noError(r, "group details");
    });

    it("lets the group leader prepare a session, take attendance and complete it", async () => {
      const week = farFutureMonday();
      const saved = await daniel.rpc("save_study_session", {
        p_group: groupId,
        p_week: week,
        p_session_type: "prayer_meeting",
        p_topic: `${MARK} session`,
        p_scripture: "Philippians 4:6–7",
        p_questions: ["What are you thankful for?"],
        p_notes: MARK,
      });
      noError(saved, "session save");
      const attendance = await daniel.rpc("record_attendance", { p_session: saved.data!, p_entries: [{ user_id: graceId, status: "excused" }] });
      noError(attendance, "attendance");
      expect(attendance.data).toBe(1);
      noError(await daniel.rpc("complete_study_session", { p_session: saved.data!, p_summary: MARK }), "session complete");

      const refused = await grace.rpc("save_study_session", { p_group: groupId, p_week: week, p_session_type: "prayer_meeting" });
      expect(refused.error?.code).toBe("42501");
    });
  });

  describe("notifications", () => {
    it("marks notifications read and deletes them", async () => {
      const { data } = await daniel.from("notifications").select("id").gte("created_at", startedAt).limit(1);
      if (!data?.length) return;
      noError(await daniel.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", data[0].id), "mark read");
      noError(await daniel.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null), "mark all read");
      noError(await daniel.from("notifications").delete().eq("id", data[0].id), "delete notification");
    });
  });

  describe("administration", () => {
    it("creates and edits a draft study with questions", async () => {
      const created = await admin
        .from("bible_studies")
        .insert({
          title: `${MARK} Study`,
          theme: "Test",
          topic: "",
          introduction: "Draft created by the integration tests.",
          book_id: 43,
          chapter_start: 15,
          verse_start: 1,
          chapter_end: 15,
          verse_end: 11,
          key_verse: "",
          status: "draft",
          study_date: null,
          position: 999,
        })
        .select("id")
        .single();
      noError(created, "study insert");
      const id = created.data!.id;
      noError(await admin.from("bible_studies").update({ theme: "Edited" }).eq("id", id).select("id").single(), "study update");
      noError(await admin.rpc("admin_save_study_questions", { p_study: id, p_questions: ["One?", "Two?"] }), "study questions");
    });

    it("creates a draft plan, adds and removes a day", async () => {
      const slug = `integration-${Date.now()}`;
      const plan = await admin
        .from("reading_plans")
        .insert({ title: `${MARK} Plan`, slug, summary: "", description: "", category: "Test", status: "draft" })
        .select("id")
        .single();
      noError(plan, "plan insert");
      const day = await admin
        .from("reading_plan_days")
        .insert({ plan_id: plan.data!.id, day_number: 1, title: "Day one", book_id: 19, chapter_start: 23, verse_start: null, chapter_end: 23, verse_end: null, reflection_prompt: "" })
        .select("id")
        .single();
      noError(day, "plan day insert");
      noError(await admin.from("reading_plan_days").update({ title: "Day one, edited" }).eq("id", day.data!.id), "plan day update");
      noError(await admin.from("reading_plans").update({ summary: "Edited" }).eq("id", plan.data!.id).select("id").single(), "plan update");
      noError(await admin.from("reading_plan_days").delete().eq("id", day.data!.id), "plan day delete");
    });

    it("adds and removes a daily verse", async () => {
      const created = await admin.from("daily_verses").insert({ book_id: 19, chapter: 46, verse_start: 10, verse_end: 10, theme: MARK }).select("id").single();
      noError(created, "daily verse insert");
      noError(await admin.from("daily_verses").delete().eq("id", created.data!.id), "daily verse delete");
    });

    it("updates a setting and a point rule and restores them", async () => {
      const { data: viewer } = await admin.auth.getUser();
      const { data: setting } = await admin.from("app_settings").select("value").eq("key", "leaderboards_enabled").single();
      noError(await admin.from("app_settings").update({ value: setting!.value, updated_by: viewer.user!.id }).eq("key", "leaderboards_enabled"), "setting");
      const { data: rule } = await admin.from("point_rules").select("key, points, is_active").eq("key", "journaling").single();
      const r = await admin.from("point_rules").update({ points: rule!.points, is_active: rule!.is_active, updated_by: viewer.user!.id }).eq("key", rule!.key).select("key");
      noError(r, "point rule");
      expect(r.data).toHaveLength(1);
    });

    it("refuses the same writes from a member", async () => {
      const study = await grace.from("bible_studies").insert({ title: MARK, book_id: 43, chapter_start: 1, verse_start: 1, chapter_end: 1, verse_end: 1, status: "draft" });
      expect(study.error).not.toBeNull();
      const setting = await grace.from("app_settings").update({ value: false }).eq("key", "leaderboards_enabled").select("key");
      expect(setting.data ?? []).toHaveLength(0);
      const rule = await grace.from("point_rules").update({ points: 1000 }).eq("key", "journaling").select("key");
      expect(rule.data ?? []).toHaveLength(0);
    });
  });
});
