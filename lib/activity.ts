import "server-only";
import { createClient } from "@/lib/supabase/server";

const ACTIVITY_REFRESH_MS = 10 * 60 * 1000;

/** Record that the member is active, at most once every ten minutes. */
export async function refreshLastActive(lastActiveAt: string | null): Promise<void> {
  if (lastActiveAt && Date.now() - new Date(lastActiveAt).getTime() <= ACTIVITY_REFRESH_MS) return;
  const supabase = await createClient();
  await supabase.rpc("touch_last_active");
}
