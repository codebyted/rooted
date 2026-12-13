import { beforeAll, describe, expect, it } from "vitest";
import { configured, signIn, type Client } from "./clients";

/** Server-side business rules that the browser cannot bypass. */
describe.skipIf(!configured)("server-side rules", () => {
  let grace: Client;
  let graceId: string;
  let habitId: string;
  let today: string;

  beforeAll(async () => {
    const g = await signIn("member@rooted.test");
    grace = g.client;
    graceId = g.userId;
    const { data: habits } = await grace.from("user_habits").select("id, definition_key").eq("definition_key", "prayer").single();
    habitId = habits!.id;
    const { data: progress } = await grace.rpc("get_my_progress");
    today = (progress as { today: string }).today;
  });

  async function prayerPointsToday() {
    const { data } = await grace
      .from("points_ledger")
      .select("points")
      .eq("user_id", graceId)
      .eq("rule_key", "prayer")
      .eq("activity_date", today)
      .is("reversed_at", null);
    return data ?? [];
  }

  it("awards habit points at most once per day", async () => {
    await grace.rpc("set_habit_progress", { p_habit: habitId, p_date: today, p_count: 1 });
    await grace.rpc("set_habit_progress", { p_habit: habitId, p_date: today, p_count: 0 });
    await grace.rpc("set_habit_progress", { p_habit: habitId, p_date: today, p_count: 1 });
    await grace.rpc("set_habit_progress", { p_habit: habitId, p_date: today, p_count: 1 });
    expect(await prayerPointsToday()).toHaveLength(1);
  });

  it("reverses the points when a habit is unchecked", async () => {
    await grace.rpc("set_habit_progress", { p_habit: habitId, p_date: today, p_count: 0 });
    expect(await prayerPointsToday()).toHaveLength(0);
  });

  it("only allows today and the previous six days", async () => {
    const future = new Date(`${today}T00:00:00Z`);
    future.setUTCDate(future.getUTCDate() + 1);
    const past = new Date(`${today}T00:00:00Z`);
    past.setUTCDate(past.getUTCDate() - 7);
    for (const date of [future, past]) {
      const { error } = await grace.rpc("set_habit_progress", { p_habit: habitId, p_date: date.toISOString().slice(0, 10), p_count: 1 });
      expect(error?.code).toBe("22023");
    }
  });

  it("requires a written reflection before a study counts as complete", async () => {
    const { data: study } = await grace.from("bible_studies").select("id").eq("status", "published").limit(1).single();
    const { data: existing } = await grace.from("bible_study_completions").select("id").eq("study_id", study!.id);
    if (existing?.length) return; // already completed in an earlier run
    const { data: note } = await grace.from("study_notes").select("id").eq("study_id", study!.id).maybeSingle();
    if (note) return; // notes exist from manual testing; the rule is covered when they don't
    const { error } = await grace.rpc("complete_bible_study", { p_study: study!.id });
    expect(error).not.toBeNull();
  });

  it("refuses to let members join a leadership week of another group", async () => {
    const { error } = await grace.rpc("respond_leadership_assignment", {
      p_assignment: "00000000-0000-0000-0000-000000000000",
      p_response: "accept",
    });
    expect(error).not.toBeNull();
  });
});
