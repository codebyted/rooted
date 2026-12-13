-- Supabase's default privileges grant every new public table and function to the API
-- roles. Narrow what migration 1200 created to exactly what the app uses.
revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;

revoke execute on function public.register_push_subscription(text, text, text, text) from public, anon;
