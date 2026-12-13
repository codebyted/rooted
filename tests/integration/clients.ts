import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export type Client = SupabaseClient<Database>;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const password = process.env.TEST_USER_PASSWORD;

export const configured = Boolean(url && key && password);

export function anonClient(): Client {
  return createClient<Database>(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } });
}

const cache = new Map<string, Promise<{ client: Client; userId: string }>>();

/** Sign in as a seeded development account (see supabase/seed/dev_seed.sql). */
export function signIn(email: string): Promise<{ client: Client; userId: string }> {
  if (!cache.has(email)) {
    cache.set(
      email,
      (async () => {
        const client = anonClient();
        const { data, error } = await client.auth.signInWithPassword({ email, password: password! });
        if (error || !data.user) throw new Error(`Could not sign in as ${email}: ${error?.message}`);
        return { client, userId: data.user.id };
      })(),
    );
  }
  return cache.get(email)!;
}
