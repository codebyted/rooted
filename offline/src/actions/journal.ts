// Offline versions of app/actions/journal.ts. The journal never leaves the phone.
import { fail, fromZod, ok, runAction, type ActionResult } from "@/lib/actions";
import { journalSchema } from "@/lib/validation";
import { todayIn } from "@/lib/dates";
import { get, newId, put, remove } from "@offline/db/idb";
import type { JournalEntry } from "@offline/db/types";
import { awardPoints, reversePoints } from "@offline/data/rules";
import { getViewer } from "@offline/data/profile";
import { refreshAll } from "@offline/data/live";
import { navigate } from "@offline/shims/navigation";

export async function createJournalEntry(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const parsed = journalSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const v = parsed.data;
    const viewer = await getViewer();
    const now = new Date().toISOString();
    const id = newId();
    await put<JournalEntry>("journal", {
      id,
      title: v.title,
      content: v.content,
      category: v.category,
      scriptureReference: v.scriptureReference || null,
      answeredAt: null,
      createdAt: now,
      updatedAt: now,
    });
    await awardPoints("journaling", viewer.today, "journal", id);
    await refreshAll();
    return ok({ id }, "Entry saved.");
  });
}

export async function updateJournalEntry(id: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const parsed = journalSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const v = parsed.data;
    const entry = await get<JournalEntry>("journal", id);
    if (!entry) return fail("Entry not found.");
    await put<JournalEntry>("journal", {
      ...entry,
      title: v.title,
      content: v.content,
      category: v.category,
      scriptureReference: v.scriptureReference || null,
      updatedAt: new Date().toISOString(),
    });
    await refreshAll();
    return ok(null, "Entry updated.");
  });
}

export async function setJournalAnswered(id: string, answered: boolean): Promise<ActionResult> {
  return runAction(async () => {
    const entry = await get<JournalEntry>("journal", id);
    if (!entry) return fail("Entry not found.");
    await put<JournalEntry>("journal", { ...entry, answeredAt: answered ? new Date().toISOString() : null });
    await refreshAll();
    return ok(null, answered ? "Marked as answered. Praise God." : "Marked as still praying.");
  });
}

export async function deleteJournalEntry(id: string): Promise<ActionResult> {
  return runAction(async () => {
    const entry = await get<JournalEntry>("journal", id);
    if (entry) {
      const viewer = await getViewer();
      await remove("journal", id);
      await reversePoints("journaling", todayIn(viewer.timezone, new Date(entry.createdAt)), "journal", id);
    }
    navigate("/journal", { replace: true });
    await refreshAll();
    return ok(null, "Entry deleted.");
  });
}
