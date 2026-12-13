-- Rooted · 1200 · Email and push delivery for notifications.
--
-- Every notification is still created in the database (private.notify,
-- private.dispatch_reminders). This migration adds two optional delivery channels:
--
--   * email  : sent over SMTP by the Next.js worker route
--   * push   : Web Push (VAPID) to the member's installed app or browser
--
-- A trigger queues one delivery per enabled channel. pg_cron pings the worker route
-- every minute when something is due. The worker claims deliveries through a
-- function guarded by a shared secret (only its SHA-256 is stored here), sends
-- them, and reports the results. No service-role key is involved: members still
-- reach their data only through RLS, and the worker sees only what the claim
-- function returns.

create extension if not exists pg_net with schema extensions;

------------------------------------------------------------------------------
-- Channel choices, per category. In-app ("enabled") stays the master switch.
------------------------------------------------------------------------------
alter table public.notification_preferences
  add column email_enabled boolean not null default false,
  add column push_enabled boolean not null default true;

grant update (email_enabled, push_enabled) on public.notification_preferences to authenticated;

------------------------------------------------------------------------------
-- Push subscriptions: one row per browser or installed app.
-- The endpoint is a URL our server will POST to, so only the public push services
-- of the major browsers are accepted (prevents server-side request forgery).
------------------------------------------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (
    char_length(endpoint) <= 1000
    and endpoint ~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'
  ),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}={0,2}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,30}={0,2}$'),
  user_agent text check (char_length(user_agent) <= 300),
  created_at timestamptz not null default now(),
  last_success_at timestamptz
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
create policy push_subscriptions_owner_select on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy push_subscriptions_owner_delete on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));
-- Inserts go through register_push_subscription (an endpoint may move between accounts
-- when people share a device), so no insert or update grant.
grant select, delete on public.push_subscriptions to authenticated;

------------------------------------------------------------------------------
-- Delivery queue and configuration live in the private schema: no API access.
------------------------------------------------------------------------------
create type private.delivery_channel as enum ('email', 'push');
create type private.delivery_status as enum ('pending', 'sending', 'sent', 'failed', 'skipped');

create table private.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid not null references public.notifications (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  channel private.delivery_channel not null,
  status private.delivery_status not null default 'pending',
  attempts smallint not null default 0,
  next_attempt_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at timestamptz,
  last_error text check (char_length(last_error) <= 500),
  created_at timestamptz not null default now(),
  unique (notification_id, channel)
);
create index notification_deliveries_due_idx on private.notification_deliveries (next_attempt_at)
  where status in ('pending', 'sending');
create index notification_deliveries_user_idx on private.notification_deliveries (user_id);

create table private.delivery_config (
  id boolean primary key default true check (id),
  worker_secret_sha256 text check (worker_secret_sha256 ~ '^[0-9a-f]{64}$'),
  delivery_url text check (delivery_url ~ '^https?://'),
  updated_at timestamptz not null default now()
);
insert into private.delivery_config (id) values (true);

/**
 * Run once per environment from the SQL editor (see docs/DEPLOYMENT.md):
 *   select private.configure_delivery('<sha256 of NOTIFICATION_WORKER_SECRET>', 'https://your-domain/api/notifications/deliver');
 * Pass null as the URL to stop the scheduler from calling the app (e.g. in development).
 */
create or replace function private.configure_delivery(p_worker_secret_sha256 text, p_delivery_url text)
returns void language sql security definer set search_path = '' as $$
  update private.delivery_config
  set worker_secret_sha256 = lower(p_worker_secret_sha256), delivery_url = p_delivery_url, updated_at = now()
  where id;
$$;

create or replace function private.require_worker(p_secret text)
returns void language plpgsql stable security definer set search_path = '' as $$
declare v_hash text;
begin
  select worker_secret_sha256 into v_hash from private.delivery_config where id;
  if v_hash is null or p_secret is null or char_length(p_secret) < 32
     or encode(extensions.digest(p_secret, 'sha256'), 'hex') <> v_hash then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
end;
$$;

------------------------------------------------------------------------------
-- Queue deliveries when a notification is created.
------------------------------------------------------------------------------
create or replace function private.queue_notification_deliveries()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.notification_deliveries (notification_id, user_id, channel)
  select new.id, new.user_id, 'email'
  where exists (
      select 1 from public.notification_preferences np
      where np.user_id = new.user_id and np.category = new.category and np.enabled and np.email_enabled)
    and exists (
      select 1 from auth.users u
      where u.id = new.user_id and u.email is not null and u.email_confirmed_at is not null);

  insert into private.notification_deliveries (notification_id, user_id, channel)
  select new.id, new.user_id, 'push'
  where exists (
      select 1 from public.notification_preferences np
      where np.user_id = new.user_id and np.category = new.category and np.enabled and np.push_enabled)
    and exists (select 1 from public.push_subscriptions s where s.user_id = new.user_id);

  return new;
end;
$$;

create trigger notifications_queue_deliveries
  after insert on public.notifications
  for each row execute function private.queue_notification_deliveries();

------------------------------------------------------------------------------
-- Member API
------------------------------------------------------------------------------
create or replace function public.register_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;

  -- Keep at most ten devices per member: forget the oldest ones.
  delete from public.push_subscriptions
  where id in (
    select id from public.push_subscriptions
    where user_id = v_uid and endpoint <> p_endpoint
    order by created_at desc offset 9
  );

  begin
    insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
    values (v_uid, p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
    on conflict (endpoint) do update
      set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
          user_agent = excluded.user_agent, created_at = now()
    returning id into v_id;
  exception when check_violation then
    raise exception 'This browser''s push service is not supported' using errcode = '22023';
  end;
  return v_id;
end;
$$;

------------------------------------------------------------------------------
-- Worker API (called by the Next.js route with the publishable key, no session).
------------------------------------------------------------------------------
create or replace function public.claim_notification_deliveries(p_worker_secret text, p_limit integer default 50)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_items jsonb;
begin
  perform private.require_worker(p_worker_secret);

  -- Reminders are only useful close to their time.
  update private.notification_deliveries
  set status = 'skipped', last_error = 'Expired before it could be delivered'
  where status in ('pending', 'sending') and created_at < now() - interval '12 hours';

  -- Respect changes made after the delivery was queued.
  update private.notification_deliveries d
  set status = 'skipped', last_error = 'Turned off by the member'
  from public.notifications n
  where d.notification_id = n.id and d.status = 'pending'
    and (
      not exists (select 1 from public.profiles p where p.id = d.user_id and p.status = 'active')
      or not exists (
        select 1 from public.notification_preferences np
        where np.user_id = d.user_id and np.category = n.category and np.enabled
          and case d.channel when 'email' then np.email_enabled else np.push_enabled end)
      or (d.channel = 'push' and not exists (select 1 from public.push_subscriptions s where s.user_id = d.user_id))
    );

  with picked as (
    select d.id from private.notification_deliveries d
    where (d.status = 'pending' and d.next_attempt_at <= now())
       or (d.status = 'sending' and d.claimed_at < now() - interval '10 minutes')
    order by d.created_at
    limit greatest(1, least(coalesce(p_limit, 50), 200))
    for update skip locked
  ), claimed as (
    update private.notification_deliveries d
    set status = 'sending', claimed_at = now(), attempts = d.attempts + 1
    from picked where d.id = picked.id
    returning d.id, d.notification_id, d.user_id, d.channel
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id,
      'channel', c.channel,
      'userId', c.user_id,
      'category', n.category,
      'title', n.title,
      'body', n.body,
      'link', n.link,
      'name', p.full_name,
      'email', case when c.channel = 'email' then u.email end,
      'subscriptions', case when c.channel = 'push' then (
        select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth)), '[]'::jsonb)
        from public.push_subscriptions s where s.user_id = c.user_id) end
    ) order by n.created_at), '[]'::jsonb)
  into v_items
  from claimed c
  join public.notifications n on n.id = c.notification_id
  join public.profiles p on p.id = c.user_id
  left join auth.users u on u.id = c.user_id;

  return v_items;
end;
$$;

create or replace function public.complete_notification_deliveries(p_worker_secret text, p_results jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v_count integer := 0;
begin
  perform private.require_worker(p_worker_secret);
  if jsonb_typeof(p_results) is distinct from 'array' then
    raise exception 'Results must be a list' using errcode = '22023';
  end if;

  for r in
    select * from jsonb_to_recordset(p_results)
      as x(id uuid, ok boolean, skip boolean, error text, gone_endpoints text[], delivered_endpoints text[])
  loop
    delete from public.push_subscriptions s
    using private.notification_deliveries d
    where d.id = r.id and s.user_id = d.user_id and s.endpoint = any (coalesce(r.gone_endpoints, '{}'));

    update public.push_subscriptions s set last_success_at = now()
    from private.notification_deliveries d
    where d.id = r.id and s.user_id = d.user_id and s.endpoint = any (coalesce(r.delivered_endpoints, '{}'));

    update private.notification_deliveries d
    set status = case
          when coalesce(r.ok, false) then 'sent'
          when coalesce(r.skip, false) then 'skipped'
          when d.attempts < 3 then 'pending'
          else 'failed' end::private.delivery_status,
        sent_at = case when coalesce(r.ok, false) then now() end,
        next_attempt_at = case when coalesce(r.ok, false) then d.next_attempt_at
                               else now() + make_interval(mins => 5 * d.attempts) end,
        last_error = case when coalesce(r.ok, false) then null else left(r.error, 500) end
    where d.id = r.id and d.status = 'sending';
    if found then v_count := v_count + 1; end if;
  end loop;
  return v_count;
end;
$$;

-- One-click unsubscribe from an email. The route checks a signed token first.
create or replace function public.unsubscribe_email_category(
  p_worker_secret text, p_user uuid, p_category public.notification_category
) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_worker(p_worker_secret);
  update public.notification_preferences set email_enabled = false, updated_at = now()
  where user_id = p_user and category = p_category;
end;
$$;

revoke execute on function public.claim_notification_deliveries(text, integer) from public, authenticated;
revoke execute on function public.complete_notification_deliveries(text, jsonb) from public, authenticated;
revoke execute on function public.unsubscribe_email_category(text, uuid, public.notification_category) from public, authenticated;
grant execute on function public.claim_notification_deliveries(text, integer) to anon;
grant execute on function public.complete_notification_deliveries(text, jsonb) to anon;
grant execute on function public.unsubscribe_email_category(text, uuid, public.notification_category) to anon;
grant execute on function public.register_push_subscription(text, text, text, text) to authenticated;

-- New private functions run only inside other functions, triggers and cron.
revoke execute on function private.configure_delivery(text, text) from public, anon, authenticated;
revoke execute on function private.require_worker(text) from public, anon, authenticated;
revoke execute on function private.queue_notification_deliveries() from public, anon, authenticated;

------------------------------------------------------------------------------
-- Scheduler: ping the worker when something is due.
------------------------------------------------------------------------------
create or replace function private.trigger_delivery()
returns void language plpgsql security definer set search_path = '' as $$
declare v_url text;
begin
  select delivery_url into v_url from private.delivery_config where id;
  if v_url is null then return; end if;
  if not exists (
    select 1 from private.notification_deliveries
    where (status = 'pending' and next_attempt_at <= now())
       or (status = 'sending' and claimed_at < now() - interval '10 minutes')
  ) then return; end if;
  perform net.http_post(
    url := v_url,
    body := '{}'::jsonb,
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 25000
  );
end;
$$;

select cron.schedule('rooted-deliver-notifications', '* * * * *', $$select private.trigger_delivery();$$);

revoke execute on function private.trigger_delivery() from public, anon, authenticated;
