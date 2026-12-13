"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { fail, friendlyError, fromZod, ok, runAction, type ActionResult } from "@/lib/actions";
import { studyNotesSchema } from "@/lib/validation";
import { getBook } from "@/lib/bible/books";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function saveStudyNotes(studyId: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(studyId)) return fail("Invalid request.");
    const parsed = studyNotesSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const v = parsed.data;
    const answers = Object.fromEntries(Object.entries(v.answers).filter(([k]) => UUID.test(k)).slice(0, 30));
    const supabase = await createClient();

    const { data: existing } = await supabase.from("study_notes").select("id").eq("study_id", studyId).maybeSingle();
    const fields = { answers, reflection: v.reflection, application: v.application, key_verse: v.keyVerse };
    const { error } = existing
      ? await supabase.from("study_notes").update(fields).eq("id", existing.id)
      : await supabase.from("study_notes").insert({ study_id: studyId, ...fields });
    if (error) return fail(friendlyError(error));
    revalidatePath(`/bible/study/${studyId}`);
    return ok(null, "Notes saved.");
  });
}

export async function completeStudy(studyId: string): Promise<ActionResult<{ points: number }>> {
  return runAction(async () => {
    if (!UUID.test(studyId)) return fail("Invalid request.");
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("complete_bible_study", { p_study: studyId });
    if (error) return fail(friendlyError(error));
    revalidatePath("/bible", "layout");
    revalidatePath("/home");
    revalidatePath("/progress");
    const points = (data as { points?: number } | null)?.points ?? 0;
    return ok({ points }, points > 0 ? `Study complete. +${points} participation points.` : "Study complete.");
  });
}

const PLAN_ACTIONS = ["start", "pause", "resume", "restart", "leave"] as const;
type PlanAction = (typeof PLAN_ACTIONS)[number];

export async function managePlan(planId: string, action: PlanAction): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(planId) || !PLAN_ACTIONS.includes(action)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error } = await supabase.rpc("manage_reading_plan", { p_plan: planId, p_action: action });
    if (error) return fail(friendlyError(error));
    revalidatePath("/bible", "layout");
    revalidatePath("/home");
    const messages: Record<PlanAction, string> = {
      start: "Plan started. Enjoy the journey.",
      pause: "Plan paused. Pick it up whenever you're ready.",
      resume: "Welcome back.",
      restart: "Plan restarted from day one.",
      leave: "You've left this plan.",
    };
    return ok(null, messages[action]);
  });
}

export async function setPlanDayComplete(
  dayId: string,
  complete: boolean,
): Promise<ActionResult<{ done: number; total: number; planCompleted: boolean }>> {
  return runAction(async () => {
    if (!UUID.test(dayId)) return fail("Invalid request.");
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("set_plan_day_complete", { p_day: dayId, p_complete: complete });
    if (error) return fail(friendlyError(error));
    const result = data as { done: number; total: number; plan_completed: boolean };
    revalidatePath("/bible", "layout");
    revalidatePath("/home");
    revalidatePath("/progress");
    return ok(
      { done: result.done, total: result.total, planCompleted: result.plan_completed },
      result.plan_completed ? "You finished the plan. Well done, faithful reader." : undefined,
    );
  });
}

export async function saveVerse(input: {
  translationId: string;
  bookId: number;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  note?: string;
}): Promise<ActionResult> {
  return runAction(async () => {
    const { translationId, bookId, chapter, verseStart, verseEnd } = input;
    const book = getBook(bookId);
    if (!book || !Number.isInteger(chapter) || chapter < 1 || chapter > book.chapters) return fail("Invalid passage.");
    if (!Number.isInteger(verseStart) || !Number.isInteger(verseEnd) || verseStart < 1 || verseEnd < verseStart || verseEnd - verseStart > 60) {
      return fail("Choose up to 60 verses in one chapter.");
    }
    if (!/^[A-Za-z0-9]{2,16}$/.test(translationId)) return fail("Invalid translation.");
    const supabase = await createClient();

    // Snapshot the text from the database so the bookmark always shows what was saved.
    const { data: verses, error: versesError } = await supabase
      .from("bible_verses")
      .select("verse, text")
      .eq("translation_id", translationId)
      .eq("book_id", bookId)
      .eq("chapter", chapter)
      .gte("verse", verseStart)
      .lte("verse", verseEnd)
      .order("verse");
    if (versesError || !verses?.length) return fail("Those verses aren't available in this translation.");
    const text = verses.map((v) => v.text).join(" ").slice(0, 4000);

    const { error } = await supabase.from("saved_verses").insert({
      translation_id: translationId,
      book_id: bookId,
      chapter,
      verse_start: verseStart,
      verse_end: verseEnd,
      text_snapshot: text,
      note: (input.note ?? "").slice(0, 2000),
    });
    if (error) return fail(friendlyError(error));
    revalidatePath("/bible/saved");
    return ok(null, "Saved to your verses.");
  });
}

export async function updateSavedVerseNote(id: string, note: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(id)) return fail("Invalid request.");
    if (note.length > 2000) return fail("Notes can be up to 2000 characters.");
    const supabase = await createClient();
    const { error } = await supabase.from("saved_verses").update({ note }).eq("id", id);
    if (error) return fail(friendlyError(error));
    revalidatePath("/bible/saved");
    return ok(null, "Note saved.");
  });
}

export async function deleteSavedVerse(id: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(id)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error } = await supabase.from("saved_verses").delete().eq("id", id);
    if (error) return fail(friendlyError(error));
    revalidatePath("/bible/saved");
    return ok(null, "Removed from saved verses.");
  });
}
