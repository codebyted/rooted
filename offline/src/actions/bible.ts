// Offline versions of app/actions/bible.ts: study notes, completions, reading plans and
// saved verses, kept on the device. Study and plan content is bundled with the app.
import { fail, fromZod, ok, runAction, type ActionResult } from "@/lib/actions";
import { studyNotesSchema } from "@/lib/validation";
import { getBook } from "@/lib/bible/books";
import { get, getAll, newId, put, remove } from "@offline/db/idb";
import type { PlanEnrollment, PlanProgress, SavedVerse, StudyCompletion, StudyNote } from "@offline/db/types";
import { getChapter, getPlans, getStudies } from "@offline/data/content";
import { awardPoints, checkAchievements, reversePoints } from "@offline/data/rules";
import { today } from "@offline/data/profile";
import { refreshAll } from "@offline/data/live";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function saveStudyNotes(studyId: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = studyNotesSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const v = parsed.data;
    const answers = Object.fromEntries(Object.entries(v.answers).filter(([k]) => UUID.test(k)).slice(0, 30));
    const existing = await get<StudyNote>("studyNotes", studyId);
    const now = new Date().toISOString();
    await put<StudyNote>("studyNotes", {
      id: studyId,
      answers,
      reflection: v.reflection,
      application: v.application,
      keyVerse: v.keyVerse,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    await refreshAll();
    return ok(null, "Notes saved.");
  });
}

export async function completeStudy(studyId: string): Promise<ActionResult<{ points: number }>> {
  return runAction(async () => {
    const studies = await getStudies();
    if (!studies.some((s) => s.id === studyId)) return fail("Study not found");
    const notes = await get<StudyNote>("studyNotes", studyId);
    const written =
      notes &&
      (notes.reflection.trim() !== "" || notes.application.trim() !== "" || Object.values(notes.answers).some((a) => a.trim() !== ""));
    if (!written) return fail("Write a short reflection before marking this study complete");
    if (!(await get<StudyCompletion>("studyCompletions", studyId))) {
      await put<StudyCompletion>("studyCompletions", { id: studyId, completedAt: new Date().toISOString() });
    }
    const points = await awardPoints("study_reflection", await today(), "bible_study", studyId);
    await checkAchievements();
    await refreshAll();
    return ok({ points }, points > 0 ? `Study complete. +${points} participation points.` : "Study complete.");
  });
}

const PLAN_ACTIONS = ["start", "pause", "resume", "restart", "leave"] as const;
type PlanAction = (typeof PLAN_ACTIONS)[number];

async function clearProgress(planId: string) {
  const progress = await getAll<PlanProgress>("planProgress");
  await remove("planProgress", ...progress.filter((p) => p.planId === planId).map((p) => p.id));
}

export async function managePlan(planId: string, action: PlanAction): Promise<ActionResult> {
  return runAction(async () => {
    if (!PLAN_ACTIONS.includes(action)) return fail("Invalid request.");
    if (!(await getPlans()).some((p) => p.id === planId)) return fail("Reading plan not found");
    const enrollment = await get<PlanEnrollment>("planEnrollments", planId);
    const now = new Date().toISOString();
    const fresh: PlanEnrollment = { id: planId, status: "active", startedAt: now, pausedAt: null, completedAt: null };
    if (action === "start") {
      if (!enrollment) await put("planEnrollments", fresh);
    } else if (action === "pause") {
      if (enrollment?.status !== "active") return fail("Only an active plan can be paused");
      await put<PlanEnrollment>("planEnrollments", { ...enrollment, status: "paused", pausedAt: now });
    } else if (action === "resume") {
      if (enrollment?.status !== "paused") return fail("This plan is not paused");
      await put<PlanEnrollment>("planEnrollments", { ...enrollment, status: "active", pausedAt: null });
    } else if (action === "restart") {
      await clearProgress(planId);
      await put("planEnrollments", fresh);
    } else {
      await clearProgress(planId);
      await remove("planEnrollments", planId);
    }
    await refreshAll();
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
    const plan = (await getPlans()).find((p) => p.days.some((d) => d.id === dayId));
    if (!plan) return fail("Reading not found");
    const enrollment = await get<PlanEnrollment>("planEnrollments", plan.id);
    if (!enrollment) return fail("Start this plan to track your readings");
    if (enrollment.status === "paused") return fail("Resume this plan to keep tracking readings");
    const date = await today();
    if (complete) {
      if (!(await get<PlanProgress>("planProgress", dayId))) {
        await put<PlanProgress>("planProgress", { id: dayId, planId: plan.id, completedAt: new Date().toISOString() });
      }
      await awardPoints("bible_reading", date, "plan_day", dayId);
    } else {
      await remove("planProgress", dayId);
      await reversePoints("bible_reading", date, "plan_day", dayId);
    }
    const dayIds = new Set(plan.days.map((d) => d.id));
    const done = (await getAll<PlanProgress>("planProgress")).filter((p) => p.planId === plan.id && dayIds.has(p.id)).length;
    const total = plan.days.length;
    const planCompleted = total > 0 && done >= total;
    if (planCompleted) {
      await put<PlanEnrollment>("planEnrollments", { ...enrollment, status: "completed", completedAt: enrollment.completedAt ?? new Date().toISOString() });
      await checkAchievements();
    } else if (enrollment.status === "completed") {
      await put<PlanEnrollment>("planEnrollments", { ...enrollment, status: "active", completedAt: null });
    }
    await refreshAll();
    return ok({ done, total, planCompleted }, planCompleted ? "You finished the plan. Well done, faithful reader." : undefined);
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
    const verses = (await getChapter(translationId, bookId, chapter)).filter((v) => v.verse >= verseStart && v.verse <= verseEnd);
    if (verses.length === 0) return fail("Those verses aren't available in this translation.");
    const saved = await getAll<SavedVerse>("savedVerses");
    const same = saved.find(
      (s) => s.translationId === translationId && s.bookId === bookId && s.chapter === chapter && s.verseStart === verseStart && s.verseEnd === verseEnd,
    );
    if (same) return fail("That already exists.");
    const now = new Date().toISOString();
    await put<SavedVerse>("savedVerses", {
      id: newId(),
      translationId,
      bookId,
      chapter,
      verseStart,
      verseEnd,
      text: verses.map((v) => v.text).join(" ").slice(0, 4000),
      note: (input.note ?? "").slice(0, 2000),
      createdAt: now,
      updatedAt: now,
    });
    await refreshAll();
    return ok(null, "Saved to your verses.");
  });
}

export async function updateSavedVerseNote(id: string, note: string): Promise<ActionResult> {
  return runAction(async () => {
    if (note.length > 2000) return fail("Notes can be up to 2000 characters.");
    const verse = await get<SavedVerse>("savedVerses", id);
    if (!verse) return fail("We couldn't find that.");
    await put<SavedVerse>("savedVerses", { ...verse, note, updatedAt: new Date().toISOString() });
    await refreshAll();
    return ok(null, "Note saved.");
  });
}

export async function deleteSavedVerse(id: string): Promise<ActionResult> {
  return runAction(async () => {
    await remove("savedVerses", id);
    await refreshAll();
    return ok(null, "Removed from saved verses.");
  });
}
