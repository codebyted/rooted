"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fail, friendlyError, fromZod, ok, runAction, type ActionResult } from "@/lib/actions";
import { journalSchema } from "@/lib/validation";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function refresh() {
  revalidatePath("/journal", "layout");
  revalidatePath("/home");
  revalidatePath("/progress");
}

/** Journal entries are owner-only under RLS: no other member, leader or administrator can read them. */
export async function createJournalEntry(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const parsed = journalSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const v = parsed.data;
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("journal_entries")
      .insert({ title: v.title, content: v.content, category: v.category, scripture_reference: v.scriptureReference || null })
      .select("id")
      .single();
    if (error) return fail(friendlyError(error));
    refresh();
    return ok({ id: data.id }, "Entry saved.");
  });
}

export async function updateJournalEntry(id: string, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(id)) return fail("Invalid request.");
    const parsed = journalSchema.safeParse(input);
    if (!parsed.success) return fromZod(parsed.error);
    const v = parsed.data;
    const supabase = await createClient();
    const { error, count } = await supabase
      .from("journal_entries")
      .update({ title: v.title, content: v.content, category: v.category, scripture_reference: v.scriptureReference || null }, { count: "exact" })
      .eq("id", id);
    if (error) return fail(friendlyError(error));
    if (!count) return fail("Entry not found.");
    refresh();
    return ok(null, "Entry updated.");
  });
}

export async function setJournalAnswered(id: string, answered: boolean): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(id)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error } = await supabase
      .from("journal_entries")
      .update({ answered_at: answered ? new Date().toISOString() : null })
      .eq("id", id);
    if (error) return fail(friendlyError(error));
    refresh();
    return ok(null, answered ? "Marked as answered. Praise God." : "Marked as still praying.");
  });
}

export async function deleteJournalEntry(id: string): Promise<ActionResult> {
  return runAction(async () => {
    if (!UUID.test(id)) return fail("Invalid request.");
    const supabase = await createClient();
    const { error } = await supabase.from("journal_entries").delete().eq("id", id);
    if (error) return fail(friendlyError(error));
    refresh();
    redirect("/journal");
  });
}
