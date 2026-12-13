-- Rooted · 0300 · Internal functions (schema `private`, never exposed through the API).
-- Authorization helpers used by RLS, the audit trail, notifications, points, achievements,
-- group allocation, leadership rotation, and the triggers that keep these consistent.

------------------------------------------------------------------------------
-- Authorization helpers (granted to `authenticated` in 0500 so policies can call them)
------------------------------------------------------------------------------
create or replace function private.is_admin(p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r
    join public.profiles p on p.id = r.user_id
    where r.user_id = p_uid and r.role = 'admin' and p.status = 'active'
  );
$$;

create or replace function private.active_group_id(p_uid uuid default auth.uid())
returns uuid language sql stable security definer set search_path = '' as $$
  select m.group_id from public.group_memberships m
  join public.groups g on g.id = m.group_id
  where m.user_id = p_uid and m.left_at is null and g.status = 'active'
  limit 1;
$$;

create or replace function private.is_group_member(p_group uuid, p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_memberships m
    where m.group_id = p_group and m.user_id = p_uid and m.left_at is null
  );
$$;

create or replace function private.is_group_leader(p_group uuid, p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.groups g
    where g.id = p_group and g.leader_id = p_uid and g.status = 'active'
  );
$$;

create or replace function private.can_manage_group(p_group uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin() or private.is_group_leader(p_group);
$$;

create or replace function private.shares_group(p_other uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_memberships a
    join public.group_memberships b on b.group_id = a.group_id
    where a.user_id = auth.uid() and a.left_at is null
      and b.user_id = p_other and b.left_at is null
  );
$$;

create or replace function private.is_week_leader(p_group uuid, p_week date, p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.leadership_assignments la
    where la.group_id = p_group and la.week_start = p_week and la.user_id = p_uid
      and la.status in ('scheduled', 'accepted', 'completed')
  );
$$;

create or replace function private.can_lead_session(p_group uuid, p_week date)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.can_manage_group(p_group)
      or (private.is_group_member(p_group) and private.is_week_leader(p_group, p_week));
$$;

------------------------------------------------------------------------------
-- Time helpers. Weeks start on Monday (ISO-8601) everywhere in Rooted.
------------------------------------------------------------------------------
create or replace function private.is_valid_timezone(p_tz text)
returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz);
$$;

create or replace function private.user_timezone(p_uid uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select up.timezone from public.user_preferences up where up.user_id = p_uid), 'UTC');
$$;

create or replace function private.user_today(p_uid uuid)
returns date language sql stable security definer set search_path = '' as $$
  select (now() at time zone private.user_timezone(p_uid))::date;
$$;

create or replace function private.week_start_of(p_date date)
returns date language sql immutable set search_path = '' as $$
  select p_date - (extract(isodow from p_date)::int - 1);
$$;

create or replace function private.setting_bool(p_key text, p_default boolean default false)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select (s.value #>> '{}')::boolean from public.app_settings s where s.key = p_key), p_default);
$$;

------------------------------------------------------------------------------
-- Audit trail
------------------------------------------------------------------------------
create or replace function private.audit(
  p_action text, p_entity_type text, p_entity_id text,
  p_details jsonb default '{}', p_actor uuid default auth.uid()
) returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    case when exists (select 1 from public.profiles where id = p_actor) then p_actor end,
    p_action, p_entity_type, p_entity_id, coalesce(p_details, '{}')
  );
end;
$$;

-- Generic trigger for administrator-managed tables: records who changed what (field names only).
create or replace function private.audit_row_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_changed text[];
begin
  if tg_op = 'UPDATE' then
    select coalesce(array_agg(n.key order by n.key), '{}') into v_changed
    from jsonb_each(to_jsonb(new)) n
    where n.key not in ('updated_at') and (to_jsonb(old) -> n.key) is distinct from n.value;
    if cardinality(v_changed) = 0 then return new; end if;
  end if;
  perform private.audit(
    lower(tg_table_name) || '.' || lower(tg_op),
    tg_table_name,
    coalesce(v_row ->> 'id', v_row ->> 'key'),
    jsonb_build_object('changed_fields', to_jsonb(v_changed), 'title', coalesce(v_row ->> 'title', v_row ->> 'name', v_row ->> 'label'))
  );
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

------------------------------------------------------------------------------
-- Notifications (respect per-category preferences, deduplicated by key)
------------------------------------------------------------------------------
create or replace function private.notify(
  p_user uuid, p_category public.notification_category, p_title text,
  p_body text default '', p_link text default null, p_dedupe text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_user is null then return null; end if;
  if not exists (select 1 from public.profiles p where p.id = p_user and p.status = 'active') then return null; end if;
  if exists (
    select 1 from public.notification_preferences np
    where np.user_id = p_user and np.category = p_category and not np.enabled
  ) then return null; end if;

  insert into public.notifications (user_id, category, title, body, link, dedupe_key)
  values (p_user, p_category, left(p_title, 160), left(coalesce(p_body, ''), 1000), p_link, left(p_dedupe, 200))
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing
  returning id into v_id;
  return v_id;
end;
$$;

-- Set-based variant for fan-out (announcements, new content). Returns rows inserted.
create or replace function private.notify_many(
  p_users uuid[], p_category public.notification_category, p_title text,
  p_body text, p_link text, p_dedupe text
) returns integer language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  insert into public.notifications (user_id, category, title, body, link, dedupe_key)
  select p.id, p_category, left(p_title, 160), left(coalesce(p_body, ''), 1000), p_link, left(p_dedupe, 200)
  from public.profiles p
  where p.id = any (p_users) and p.status = 'active'
    and not exists (
      select 1 from public.notification_preferences np
      where np.user_id = p.id and np.category = p_category and not np.enabled
    )
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

------------------------------------------------------------------------------
-- Participation streak: consecutive days (ending today or yesterday, in the user's
-- timezone) with any recorded activity. Missing a day simply starts a new streak.
------------------------------------------------------------------------------
create or replace function private.participation_streak(p_user uuid)
returns integer language plpgsql stable security definer set search_path = '' as $$
declare
  v_today date := private.user_today(p_user);
  v_days date[];
  v_day date;
  v_streak integer := 0;
begin
  select coalesce(array_agg(d order by d desc), '{}') into v_days from (
    select l.activity_date as d from public.points_ledger l
      where l.user_id = p_user and l.reversed_at is null and l.activity_date between v_today - 800 and v_today
    union
    select c.completed_on from public.habit_completions c
      where c.user_id = p_user and c.completed_on between v_today - 800 and v_today
  ) s;

  v_day := case when v_today = any (v_days) then v_today else v_today - 1 end;
  while v_day = any (v_days) loop
    v_streak := v_streak + 1;
    v_day := v_day - 1;
  end loop;
  return v_streak;
end;
$$;

------------------------------------------------------------------------------
-- Achievements
------------------------------------------------------------------------------
create or replace function private.check_achievements(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  a record;
  v_value integer;
  v_tz text := private.user_timezone(p_user);
begin
  for a in
    select ach.* from public.achievements ach
    where not exists (
      select 1 from public.user_achievements ua where ua.user_id = p_user and ua.achievement_key = ach.key
    )
    order by ach.position
  loop
    v_value := case a.criteria
      when 'study_completions' then
        (select count(*) from public.bible_study_completions where user_id = p_user)
      when 'participation_streak' then
        private.participation_streak(p_user)
      when 'journal_days' then
        (select count(distinct (je.created_at at time zone v_tz)::date) from public.journal_entries je where je.user_id = p_user)
      when 'memorization_days' then
        (select count(*) from public.points_ledger where user_id = p_user and rule_key = 'memorization' and reversed_at is null)
      when 'group_study_attendance' then
        (select count(*) from public.group_attendance where user_id = p_user and status = 'present')
      when 'plan_completions' then
        (select count(*) from public.user_reading_plans where user_id = p_user and status = 'completed')
      else 0
    end;

    if v_value >= a.threshold then
      insert into public.user_achievements (user_id, achievement_key) values (p_user, a.key)
      on conflict do nothing;
      if found then
        perform private.notify(p_user, 'achievement', 'Milestone reached: ' || a.name, a.description, '/progress', 'achievement:' || a.key);
      end if;
    end if;
  end loop;
end;
$$;

------------------------------------------------------------------------------
-- Points ledger. Users can never write to it directly; awards are idempotent per
-- (user, rule, day) thanks to a partial unique index, and reversals keep history.
------------------------------------------------------------------------------
create or replace function private.award_points(
  p_user uuid, p_rule text, p_date date, p_source_type text, p_source_id text
) returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_points smallint;
  v_rows integer;
begin
  select pr.points into v_points from public.point_rules pr where pr.key = p_rule and pr.is_active;
  if v_points is null or v_points = 0 then return 0; end if;

  insert into public.points_ledger (user_id, rule_key, points, activity_date, source_type, source_id)
  values (p_user, p_rule, v_points, p_date, p_source_type, p_source_id)
  on conflict (user_id, rule_key, activity_date) where reversed_at is null do nothing;
  get diagnostics v_rows = row_count;

  if v_rows > 0 then
    perform private.check_achievements(p_user);
    return v_points;
  end if;
  return 0;
end;
$$;

-- Reverses an award only if it came from the same source (so unchecking a habit
-- does not cancel points earned by a different activity on that day).
create or replace function private.reverse_points(
  p_user uuid, p_rule text, p_date date, p_source_type text, p_source_id text, p_reason text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.points_ledger
  set reversed_at = now(), reversal_reason = left(p_reason, 200)
  where user_id = p_user and rule_key = p_rule and activity_date = p_date
    and reversed_at is null and source_type = p_source_type
    and source_id is not distinct from p_source_id;
end;
$$;

------------------------------------------------------------------------------
-- New account bootstrap (fires when Supabase Auth creates a user)
------------------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_name text;
  v_tz text;
begin
  v_name := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');
  if v_name is null then
    v_name := split_part(coalesce(new.email, 'Friend'), '@', 1);
  end if;
  v_name := left(v_name, 120);

  v_tz := coalesce(new.raw_user_meta_data ->> 'timezone', 'UTC');
  if not private.is_valid_timezone(v_tz) then v_tz := 'UTC'; end if;

  insert into public.profiles (id, full_name) values (new.id, v_name);
  insert into public.user_preferences (user_id, timezone) values (new.id, v_tz);
  insert into public.user_roles (user_id, role) values (new.id, 'member');
  insert into public.leadership_eligibility (user_id) values (new.id);
  insert into public.notification_preferences (user_id, category)
    select new.id, c from unnest(enum_range(null::public.notification_category)) c;
  insert into public.user_habits (user_id, definition_key, name, description, icon, position)
    select new.id, d.key, d.name, d.description, d.icon, d.default_position from public.habit_definitions d;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- One-off bootstrap for the first administrator. Not callable through the API:
-- run `select private.grant_admin_by_email('you@example.com');` in the SQL editor.
create or replace function private.grant_admin_by_email(p_email text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(p_email);
  if v_id is null then raise exception 'No account found for %', p_email; end if;
  insert into public.user_roles (user_id, role) values (v_id, 'admin') on conflict do nothing;
  perform private.audit('user.role_granted', 'profile', v_id::text, jsonb_build_object('role', 'admin', 'via', 'bootstrap'), null);
  return v_id;
end;
$$;

------------------------------------------------------------------------------
-- Group allocation. Serialized with a transaction-scoped advisory lock so that
-- simultaneous registrations cannot overfill a group or double-assign a person.
------------------------------------------------------------------------------
create or replace function private.allocate_user(p_user uuid, p_method text default 'auto', p_actor uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_group uuid;
  v_name text;
begin
  perform pg_advisory_xact_lock(hashtext('rooted.group_allocation'));

  select m.group_id into v_group from public.group_memberships m where m.user_id = p_user and m.left_at is null;
  if v_group is not null then return v_group; end if;

  if not exists (select 1 from public.profiles where id = p_user and status = 'active') then
    return null;
  end if;

  -- Smallest active group with room; ties go to the oldest group for stability.
  select g.id, g.name into v_group, v_name
  from public.groups g
  cross join lateral (
    select count(*) as c from public.group_memberships m where m.group_id = g.id and m.left_at is null
  ) mc
  where g.status = 'active' and (g.capacity is null or mc.c < g.capacity)
  order by mc.c asc, g.created_at asc, g.id asc
  limit 1;

  if v_group is null then return null; end if;

  insert into public.group_memberships (group_id, user_id, method, assigned_by)
  values (v_group, p_user, case when p_method in ('auto', 'manual', 'rebalance') then p_method else 'auto' end, p_actor);

  perform private.audit('group.member_allocated', 'group', v_group::text,
    jsonb_build_object('user_id', p_user, 'method', p_method), p_actor);
  perform private.notify(p_user, 'system', 'Welcome to ' || v_name,
    'You have been placed in a Bible study and prayer group. Come and meet everyone.',
    '/community', 'group_joined:' || v_group);
  return v_group;
end;
$$;

------------------------------------------------------------------------------
-- Leadership rotation. Least-recently-led eligible member goes next (never-led
-- members first, longest-standing members breaking ties), and last week's leader
-- is only chosen again when nobody else is eligible. A row lock on the group plus
-- the partial unique index make concurrent runs safe and the job idempotent.
------------------------------------------------------------------------------
create or replace function private.rotate_group_leader(
  p_group uuid, p_week date, p_method text default 'rotation', p_actor uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_existing uuid;
  v_prev uuid;
  v_user uuid;
  v_id uuid;
  v_group_name text;
begin
  if p_week is null or extract(isodow from p_week) <> 1 then
    raise exception 'Week start must be a Monday' using errcode = '22023';
  end if;

  select g.name into v_group_name from public.groups g where g.id = p_group and g.status = 'active' for update;
  if not found then return null; end if;

  select la.id into v_existing from public.leadership_assignments la
  where la.group_id = p_group and la.week_start = p_week and la.status in ('scheduled', 'accepted', 'completed');
  if v_existing is not null then return v_existing; end if;

  select la.user_id into v_prev from public.leadership_assignments la
  where la.group_id = p_group and la.week_start < p_week and la.status in ('scheduled', 'accepted', 'completed', 'missed')
  order by la.week_start desc limit 1;

  select e.user_id into v_user
  from (
    select m.user_id, m.joined_at,
      (select max(la.week_start) from public.leadership_assignments la
        where la.group_id = p_group and la.user_id = m.user_id
          and la.status in ('scheduled', 'accepted', 'completed', 'missed')) as last_led
    from public.group_memberships m
    join public.profiles p on p.id = m.user_id and p.status = 'active'
    left join public.leadership_eligibility le on le.user_id = m.user_id
    where m.group_id = p_group and m.left_at is null
      and not coalesce(le.opted_out, false)
      and not coalesce(le.admin_excluded, false)
      and (le.unavailable_until is null or le.unavailable_until < p_week)
      and not exists (
        select 1 from public.leadership_assignments d
        where d.group_id = p_group and d.week_start = p_week and d.user_id = m.user_id
          and d.status in ('declined', 'replacement_requested', 'overridden', 'cancelled')
      )
  ) e
  order by (e.user_id is not distinct from v_prev) asc,
           e.last_led asc nulls first,
           e.joined_at asc,
           md5(e.user_id::text || p_week::text)
  limit 1;

  if v_user is null then
    perform private.audit('leadership.no_eligible_member', 'group', p_group::text,
      jsonb_build_object('week_start', p_week), p_actor);
    return null;
  end if;

  insert into public.leadership_assignments (group_id, user_id, week_start, method, assigned_by)
  values (p_group, v_user, p_week, p_method, p_actor)
  returning id into v_id;

  perform private.audit('leadership.assigned', 'leadership_assignment', v_id::text,
    jsonb_build_object('group_id', p_group, 'user_id', v_user, 'week_start', p_week, 'method', p_method), p_actor);
  perform private.notify(v_user, 'leadership',
    'You''re leading ' || v_group_name || ' the week of ' || to_char(p_week, 'FMMonth FMDD'),
    'You have been invited to guide this week''s Bible study. Accept the invitation, or ask for a replacement if you are unavailable.',
    '/community/leadership', 'leadership:' || v_id);
  return v_id;
end;
$$;

-- Scheduled (pg_cron, hourly): make sure every active group has a leader for the current
-- and the following week (advance notice), and close out weeks that passed unfinished.
create or replace function private.run_leadership_rotation()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  g record;
  v_week date;
  v_count integer := 0;
begin
  for g in select id, timezone from public.groups where status = 'active' order by created_at loop
    v_week := private.week_start_of((now() at time zone g.timezone)::date);
    if private.rotate_group_leader(g.id, v_week) is not null then v_count := v_count + 1; end if;
    if private.rotate_group_leader(g.id, v_week + 7) is not null then v_count := v_count + 1; end if;
  end loop;

  update public.leadership_assignments
  set status = 'missed'
  where status in ('scheduled', 'accepted')
    and week_start < private.week_start_of(current_date) - 7;
  return v_count;
end;
$$;

------------------------------------------------------------------------------
-- Membership moves (used by manual moves, rebalancing and archiving)
------------------------------------------------------------------------------
create or replace function private.move_member(
  p_user uuid, p_group uuid, p_method text, p_actor uuid, p_reason text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_old uuid;
  v_group_name text;
  v_week record;
begin
  select name into v_group_name from public.groups where id = p_group and status = 'active';
  if v_group_name is null then
    raise exception 'The destination group is not active' using errcode = '22023';
  end if;

  select group_id into v_old from public.group_memberships where user_id = p_user and left_at is null for update;
  if v_old = p_group then return; end if;

  update public.group_memberships set left_at = now() where user_id = p_user and left_at is null;

  if v_old is not null then
    update public.groups set leader_id = null where id = v_old and leader_id = p_user;
    -- Hand any upcoming weekly leadership in the old group to someone else.
    for v_week in
      update public.leadership_assignments set status = 'cancelled'
      where user_id = p_user and group_id = v_old and status in ('scheduled', 'accepted')
        and week_start >= private.week_start_of(current_date)
      returning week_start
    loop
      perform private.rotate_group_leader(v_old, v_week.week_start, 'replacement', p_actor);
    end loop;
  end if;

  insert into public.group_memberships (group_id, user_id, method, assigned_by)
  values (p_group, p_user, case when p_method in ('auto', 'manual', 'rebalance') then p_method else 'manual' end, p_actor);

  -- Requests the person shared with their old group now belong to the new one.
  update public.prayer_requests set group_id = p_group where user_id = p_user and visibility = 'group';

  perform private.audit('group.member_moved', 'group_membership', p_user::text,
    jsonb_build_object('from', v_old, 'to', p_group, 'method', p_method, 'reason', p_reason), p_actor);
  perform private.notify(p_user, 'system', 'Your group has changed',
    'You are now part of ' || v_group_name || '.', '/community',
    'group_moved:' || p_group || ':' || floor(extract(epoch from now()))::bigint);
end;
$$;

-- Move the fewest people needed so that group sizes differ by at most one.
-- Group leaders and members with upcoming leadership duties are never moved.
create or replace function private.rebalance_groups(p_actor uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_moved integer := 0;
  v_big record;
  v_small record;
  v_member uuid;
begin
  perform pg_advisory_xact_lock(hashtext('rooted.group_allocation'));
  loop
    select g.id, count(m.id) as c into v_big
    from public.groups g
    left join public.group_memberships m on m.group_id = g.id and m.left_at is null
    where g.status = 'active'
    group by g.id, g.created_at
    order by count(m.id) desc, g.created_at desc
    limit 1;
    exit when not found;

    select g.id, count(m.id) as c into v_small
    from public.groups g
    left join public.group_memberships m on m.group_id = g.id and m.left_at is null
    where g.status = 'active'
    group by g.id, g.created_at, g.capacity
    having g.capacity is null or count(m.id) < g.capacity
    order by count(m.id) asc, g.created_at asc
    limit 1;
    exit when not found;

    exit when v_big.id = v_small.id or v_big.c - v_small.c <= 1;

    select m.user_id into v_member
    from public.group_memberships m
    join public.groups g on g.id = m.group_id
    where m.group_id = v_big.id and m.left_at is null
      and m.user_id is distinct from g.leader_id
      and not exists (
        select 1 from public.leadership_assignments la
        where la.group_id = m.group_id and la.user_id = m.user_id
          and la.status in ('scheduled', 'accepted')
          and la.week_start >= private.week_start_of(current_date)
      )
    order by m.joined_at desc
    limit 1;
    exit when v_member is null;

    perform private.move_member(v_member, v_small.id, 'rebalance', p_actor, 'Automatic rebalancing');
    v_moved := v_moved + 1;
    exit when v_moved >= 5000;
  end loop;
  return v_moved;
end;
$$;

------------------------------------------------------------------------------
-- Reminder dispatch (pg_cron, every 15 minutes). Each reminder fires at most once
-- per local day thanks to dedupe keys, and only within three hours of its time.
------------------------------------------------------------------------------
create or replace function private.dispatch_reminders()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_total integer := 0;
  v_n integer;
begin
  -- Daily Bible reading
  insert into public.notifications (user_id, category, title, body, link, dedupe_key)
  select c.user_id, 'daily_reading', 'Your daily reading is ready',
         'Take a few quiet minutes with today''s passage whenever you are ready.', '/bible',
         'daily_reading:' || c.local_ts::date
  from (
    select up.user_id, up.reading_time as t, (now() at time zone up.timezone) as local_ts
    from public.user_preferences up
    join public.profiles p on p.id = up.user_id
    where p.status = 'active' and p.onboarding_completed_at is not null and up.reading_time is not null
  ) c
  where c.local_ts >= c.local_ts::date + c.t and c.local_ts < c.local_ts::date + c.t + interval '3 hours'
    and not exists (select 1 from public.notification_preferences np
      where np.user_id = c.user_id and np.category = 'daily_reading' and not np.enabled)
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  get diagnostics v_n = row_count; v_total := v_total + v_n;

  -- Prayer
  insert into public.notifications (user_id, category, title, body, link, dedupe_key)
  select c.user_id, 'prayer_reminder', 'A moment for prayer',
         case when c.flagged > 0 then 'You asked to be reminded about ' || c.flagged || ' prayer request' || case when c.flagged = 1 then '' else 's' end || '.'
              else 'Pause, breathe, and bring today before God.' end,
         '/prayer', 'prayer_reminder:' || c.local_ts::date
  from (
    select up.user_id, up.prayer_time as t, (now() at time zone up.timezone) as local_ts,
      (select count(*) from public.prayer_requests pr where pr.user_id = up.user_id and pr.remind and pr.status = 'active') as flagged
    from public.user_preferences up
    join public.profiles p on p.id = up.user_id
    where p.status = 'active' and p.onboarding_completed_at is not null and up.prayer_time is not null
  ) c
  where c.local_ts >= c.local_ts::date + c.t and c.local_ts < c.local_ts::date + c.t + interval '3 hours'
    and not exists (select 1 from public.notification_preferences np
      where np.user_id = c.user_id and np.category = 'prayer_reminder' and not np.enabled)
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  get diagnostics v_n = row_count; v_total := v_total + v_n;

  -- Individual habit reminders (skipped once the habit is done for the day)
  insert into public.notifications (user_id, category, title, body, link, dedupe_key)
  select c.user_id, 'habit_reminder', 'Reminder: ' || c.name,
         'A small step today still matters.', '/habits',
         'habit:' || c.habit_id || ':' || c.local_ts::date
  from (
    select h.id as habit_id, h.user_id, h.name, h.daily_target, h.reminder_time as t,
           (now() at time zone up.timezone) as local_ts
    from public.user_habits h
    join public.user_preferences up on up.user_id = h.user_id
    join public.profiles p on p.id = h.user_id
    where h.is_active and h.reminder_time is not null and p.status = 'active'
  ) c
  where c.local_ts >= c.local_ts::date + c.t and c.local_ts < c.local_ts::date + c.t + interval '3 hours'
    and not exists (select 1 from public.habit_completions hc
      where hc.user_habit_id = c.habit_id and hc.completed_on = c.local_ts::date and hc.count >= c.daily_target)
    and not exists (select 1 from public.notification_preferences np
      where np.user_id = c.user_id and np.category = 'habit_reminder' and not np.enabled)
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  get diagnostics v_n = row_count; v_total := v_total + v_n;

  -- Weekly group meeting (within the three hours before it starts, group timezone)
  insert into public.notifications (user_id, category, title, body, link, dedupe_key)
  select m.user_id, 'group_meeting', g.name || ' meets today',
         'Your group gathers at ' || to_char(g.meeting_time, 'HH24:MI') ||
           case when g.meeting_location <> '' then ' · ' || g.meeting_location else '' end || '.',
         '/community', 'group_meeting:' || g.id || ':' || g.local_ts::date
  from (
    select gr.*, (now() at time zone gr.timezone) as local_ts from public.groups gr
    where gr.status = 'active' and gr.meeting_day is not null and gr.meeting_time is not null
  ) g
  join public.group_memberships m on m.group_id = g.id and m.left_at is null
  join public.profiles p on p.id = m.user_id and p.status = 'active'
  where extract(isodow from g.local_ts) = g.meeting_day
    and g.local_ts >= g.local_ts::date + g.meeting_time - interval '3 hours'
    and g.local_ts < g.local_ts::date + g.meeting_time
    and not exists (select 1 from public.notification_preferences np
      where np.user_id = m.user_id and np.category = 'group_meeting' and not np.enabled)
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
  get diagnostics v_n = row_count; v_total := v_total + v_n;

  return v_total;
end;
$$;

------------------------------------------------------------------------------
-- Domain triggers
------------------------------------------------------------------------------

-- Validate timezones written to preferences and groups.
create or replace function private.validate_timezone()
returns trigger language plpgsql set search_path = '' as $$
begin
  if not private.is_valid_timezone(new.timezone) then
    raise exception 'Unknown timezone: %', new.timezone using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger user_preferences_validate_tz before insert or update of timezone on public.user_preferences
  for each row execute function private.validate_timezone();
create trigger groups_validate_tz before insert or update of timezone on public.groups
  for each row execute function private.validate_timezone();

-- Journal: one journaling award per day; deleting the entry that earned it reverses it.
create or replace function private.on_journal_entry_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform private.award_points(new.user_id, 'journaling', private.user_today(new.user_id), 'journal', new.id::text);
    return new;
  elsif tg_op = 'DELETE' then
    perform private.reverse_points(old.user_id, 'journaling',
      (old.created_at at time zone private.user_timezone(old.user_id))::date, 'journal', old.id::text, 'Journal entry deleted');
    return old;
  end if;
  return null;
end;
$$;
create trigger journal_entries_points after insert or delete on public.journal_entries
  for each row execute function private.on_journal_entry_change();

-- Prayer requests: group visibility always targets the author's current group.
create or replace function private.on_prayer_request_write()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.visibility = 'group' then
    -- Members cannot write group_id at all (column grants); it is derived here.
    if tg_op = 'INSERT' or old.visibility is distinct from 'group' or new.group_id is null then
      new.group_id := private.active_group_id(new.user_id);
    end if;
    if new.group_id is null then
      raise exception 'Join a group before sharing a prayer request with others' using errcode = '22023';
    end if;
  else
    new.group_id := null;
  end if;

  if new.status = 'answered' and (tg_op = 'INSERT' or old.status is distinct from 'answered') then
    new.answered_at := coalesce(new.answered_at, now());
  elsif new.status <> 'answered' then
    new.answered_at := null;
  end if;
  return new;
end;
$$;
create trigger prayer_requests_write before insert or update on public.prayer_requests
  for each row execute function private.on_prayer_request_write();

create or replace function private.on_prayer_answered()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_users uuid[];
begin
  if new.status = 'answered' and old.status is distinct from 'answered' and new.visibility = 'group' then
    select coalesce(array_agg(distinct pi.user_id), '{}') into v_users
    from public.prayer_interactions pi
    where pi.request_id = new.id and pi.user_id <> new.user_id
      and private.is_group_member(new.group_id, pi.user_id);
    perform private.notify_many(v_users, 'prayer_update', 'A prayer you supported was answered',
      '"' || left(new.title, 80) || '" has been marked as answered.', '/prayer?tab=group', 'prayer_answered:' || new.id);
  end if;
  return new;
end;
$$;
create trigger prayer_requests_answered after update of status on public.prayer_requests
  for each row execute function private.on_prayer_answered();

create or replace function private.on_prayer_encouragement()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_title text;
begin
  if new.kind = 'encouragement' then
    select user_id, title into v_owner, v_title from public.prayer_requests where id = new.request_id;
    if v_owner is distinct from new.user_id then
      perform private.notify(v_owner, 'prayer_update', 'New encouragement on your prayer request',
        left(v_title, 120), '/prayer?tab=group', 'encouragement:' || new.id);
    end if;
  end if;
  return new;
end;
$$;
create trigger prayer_interactions_notify after insert on public.prayer_interactions
  for each row execute function private.on_prayer_encouragement();

-- Comments inherit the post's group so RLS can be evaluated without joins.
create or replace function private.on_comment_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select gp.group_id into new.group_id from public.group_posts gp where gp.id = new.post_id;
  if new.group_id is null then raise exception 'Post not found' using errcode = 'P0002'; end if;
  return new;
end;
$$;
create trigger group_comments_set_group before insert on public.group_comments
  for each row execute function private.on_comment_insert();

-- Mark posts/comments as edited and stop members from un-hiding moderated content.
create or replace function private.on_discussion_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.body is distinct from old.body and tg_table_name = 'group_posts' then
    new.edited_at := now();
  end if;
  return new;
end;
$$;
create trigger group_posts_on_update before update on public.group_posts
  for each row execute function private.on_discussion_update();

create or replace function private.on_announcement_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_users uuid[];
begin
  select coalesce(array_agg(m.user_id), '{}') into v_users
  from public.group_memberships m
  where m.group_id = new.group_id and m.left_at is null and m.user_id is distinct from new.author_id;
  perform private.notify_many(v_users, 'announcement', 'Announcement: ' || left(new.title, 140),
    left(new.body, 200), '/community', 'announcement:' || new.id);
  return new;
end;
$$;
create trigger group_announcements_notify after insert on public.group_announcements
  for each row execute function private.on_announcement_insert();

-- Publishing a study notifies everyone once.
create or replace function private.on_study_published()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    new.published_at := coalesce(new.published_at, now());
  end if;
  return new;
end;
$$;
create trigger bible_studies_published before insert or update of status on public.bible_studies
  for each row execute function private.on_study_published();
create trigger reading_plans_published before insert or update of status on public.reading_plans
  for each row execute function private.on_study_published();

create or replace function private.notify_study_published()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_users uuid[];
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published')
     and (new.study_date is null or new.study_date <= current_date + 1) then
    select coalesce(array_agg(p.id), '{}') into v_users
    from public.profiles p where p.status = 'active' and p.onboarding_completed_at is not null;
    perform private.notify_many(v_users, 'new_content', 'New Bible study: ' || left(new.title, 120),
      coalesce(nullif(new.theme, ''), 'A new study is ready for you.'), '/bible/study/' || new.id, 'study_published:' || new.id);
  end if;
  return new;
end;
$$;
create trigger bible_studies_notify after insert or update of status on public.bible_studies
  for each row execute function private.notify_study_published();

-- Audit administrator-managed tables.
create trigger groups_audit after insert or update or delete on public.groups
  for each row execute function private.audit_row_change();
create trigger reading_plans_audit after insert or update or delete on public.reading_plans
  for each row execute function private.audit_row_change();
create trigger bible_studies_audit after insert or update or delete on public.bible_studies
  for each row execute function private.audit_row_change();
create trigger point_rules_audit after insert or update or delete on public.point_rules
  for each row execute function private.audit_row_change();
create trigger app_settings_audit after insert or update or delete on public.app_settings
  for each row execute function private.audit_row_change();
