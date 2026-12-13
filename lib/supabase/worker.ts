import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import type { Database } from "@/lib/supabase/database.types";

/**
 * A session-less client for background work (notification delivery, one-click
 * unsubscribe). It uses the publishable key like every other client, so it has the
 * anonymous role's rights only: it can call the worker functions, which require the
 * shared worker secret, and nothing else.
 */
export function createWorkerClient() {
  return createClient<Database>(env.supabaseUrl, env.supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
