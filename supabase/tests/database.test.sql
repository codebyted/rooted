-- Rooted database tests: group allocation, rebalancing, leadership rotation,
-- account suspension, the email and push delivery queue, and account deletion.
--
-- Run against a database seeded with supabase/seed/dev_seed.sql, as the postgres role
-- (Supabase SQL editor, `psql`, or the Supabase MCP execute_sql tool):
--
--   psql "$DATABASE_URL" -f supabase/tests/database.test.sql
--
-- Everything runs inside one DO block. It always finishes by raising an exception, so
-- every change it makes is rolled back. Success is the message
--   ROOTED_DB_TESTS_PASSED (n checks)
-- and any other message names the failing check.

do $$
declare
  v_checks integer := 0;
  v_cs uuid;
  v_lw uuid;
  v_new uuid;
  v_rot uuid;
  v_user uuid;
  v_other uuid;
  v_moved integer;
  v_diff integer;
  v_week date;
  v_first_week date := private.week_start_of(current_date) + 70;  -- ten weeks ahead, clear of real data
  v_id uuid;
  v_id2 uuid;
  v_leaders uuid[] := '{}';
  v_members uuid[];
  v_excluded uuid;
  v_live integer;
  v_admin uuid;
  v_acct uuid;
  i integer;
begin
  select id into v_cs from public.groups where name = 'Cornerstone' and status = 'active';
  select id into v_lw from public.groups where name = 'Living Water' and status = 'active';
  if v_cs is null or v_lw is null then
    raise exception 'SETUP FAILED: run supabase/seed/dev_seed.sql first';
  end if;

  ---------------------------------------------------------------- rebalancing
  -- Make the groups lopsided, then rebalance.
  for v_user in
    select m.user_id from public.group_memberships m
    where m.group_id = v_lw and m.left_at is null
      and m.user_id not in (select leader_id from public.groups where leader_id is not null)
    order by m.joined_at limit 3
  loop
    perform private.move_member(v_user, v_cs, 'manual', null, 'database test');
  end loop;

  v_moved := private.rebalance_groups(null);
  select max(c) - min(c) into v_diff
  from (select count(m.id) as c from public.groups g
        left join public.group_memberships m on m.group_id = g.id and m.left_at is null
        where g.status = 'active' group by g.id) sizes;
  if v_moved < 1 then raise exception 'CHECK FAILED: rebalance moved nobody from a lopsided split'; end if;
  if v_diff > 1 then raise exception 'CHECK FAILED: rebalance left groups % apart', v_diff; end if;
  v_checks := v_checks + 2;

  if exists (select 1 from public.groups g where g.leader_id is not null and not exists (
      select 1 from public.group_memberships m where m.group_id = g.id and m.user_id = g.leader_id and m.left_at is null)) then
    raise exception 'CHECK FAILED: rebalance moved a group leader out of their group';
  end if;
  v_checks := v_checks + 1;

  if exists (select user_id from public.group_memberships where left_at is null group by user_id having count(*) > 1) then
    raise exception 'CHECK FAILED: someone is in two groups at once';
  end if;
  v_checks := v_checks + 1;

  if private.rebalance_groups(null) <> 0 then
    raise exception 'CHECK FAILED: rebalancing balanced groups moved people';
  end if;
  v_checks := v_checks + 1;

  ---------------------------------------------------------------- allocation
  insert into public.groups (name, description, timezone, capacity) values ('DB Test Group', '', 'UTC', 2) returning id into v_new;

  select m.user_id into v_user from public.group_memberships m
  where m.left_at is null and m.user_id not in (select leader_id from public.groups where leader_id is not null)
  order by m.joined_at desc limit 1;
  update public.group_memberships set left_at = now() where user_id = v_user and left_at is null;
  if private.allocate_user(v_user, 'auto', null) <> v_new then
    raise exception 'CHECK FAILED: allocation did not choose the smallest group';
  end if;
  v_checks := v_checks + 1;

  if private.allocate_user(v_user, 'auto', null) <> v_new
     or (select count(*) from public.group_memberships where user_id = v_user and left_at is null) <> 1 then
    raise exception 'CHECK FAILED: allocating an already placed member changed their group';
  end if;
  v_checks := v_checks + 1;

  -- A second member also goes to the new group: it is still the smallest.
  select m.user_id into v_other from public.group_memberships m
  where m.left_at is null and m.group_id <> v_new
    and m.user_id not in (select leader_id from public.groups where leader_id is not null)
  order by m.joined_at desc limit 1;
  update public.group_memberships set left_at = now() where user_id = v_other and left_at is null;
  if private.allocate_user(v_other, 'auto', null) <> v_new then
    raise exception 'CHECK FAILED: allocation did not fill the smallest group first';
  end if;
  v_checks := v_checks + 1;

  -- Now the new group is full (capacity 2), so the next member goes elsewhere.
  select m.user_id into v_other from public.group_memberships m
  where m.left_at is null and m.group_id <> v_new
    and m.user_id not in (select leader_id from public.groups where leader_id is not null)
  order by m.joined_at desc limit 1;
  update public.group_memberships set left_at = now() where user_id = v_other and left_at is null;
  if private.allocate_user(v_other, 'auto', null) = v_new then
    raise exception 'CHECK FAILED: allocation overfilled a group at capacity';
  end if;
  v_checks := v_checks + 1;

  update public.profiles set status = 'suspended' where id = v_other;
  update public.group_memberships set left_at = now() where user_id = v_other and left_at is null;
  if private.allocate_user(v_other, 'auto', null) is not null then
    raise exception 'CHECK FAILED: a suspended member was placed in a group';
  end if;
  update public.profiles set status = 'active' where id = v_other;
  perform private.allocate_user(v_other, 'auto', null);
  v_checks := v_checks + 1;

  ---------------------------------------------------------------- rotation
  -- A fresh group with four members and no leadership history.
  insert into public.groups (name, description, timezone) values ('DB Rotation Group', '', 'UTC') returning id into v_rot;
  select array_agg(user_id) into v_members from (
    select m.user_id from public.group_memberships m
    where m.left_at is null and m.group_id <> v_new
      and m.user_id not in (select leader_id from public.groups where leader_id is not null)
    order by m.joined_at limit 4) picked;
  if cardinality(v_members) < 4 then raise exception 'SETUP FAILED: not enough members for the rotation test'; end if;
  foreach v_user in array v_members loop
    perform private.move_member(v_user, v_rot, 'manual', null, 'database test');
  end loop;

  for i in 0..7 loop
    v_week := v_first_week + 7 * i;
    v_id := private.rotate_group_leader(v_rot, v_week);
    if v_id is null then raise exception 'CHECK FAILED: no leader assigned for week %', v_week; end if;
    update public.leadership_assignments set status = 'completed', completed_at = now() where id = v_id
      returning user_id into v_user;
    v_leaders := v_leaders || v_user;
  end loop;

  -- Everyone leads once before anyone leads twice, and the order then repeats.
  if (select count(distinct x) from unnest(v_leaders[1:4]) x) <> 4 then
    raise exception 'CHECK FAILED: someone led twice before everyone had a turn: %', v_leaders;
  end if;
  if v_leaders[1:4] <> v_leaders[5:8] then
    raise exception 'CHECK FAILED: the rotation order is not stable: %', v_leaders;
  end if;
  for i in 2..8 loop
    if v_leaders[i] = v_leaders[i - 1] then raise exception 'CHECK FAILED: the same person led two weeks in a row'; end if;
  end loop;
  v_checks := v_checks + 3;

  -- Idempotent: running again for a week that has a leader changes nothing.
  v_week := v_first_week + 56;
  v_id := private.rotate_group_leader(v_rot, v_week);
  v_id2 := private.rotate_group_leader(v_rot, v_week);
  select count(*) into v_live from public.leadership_assignments
  where group_id = v_rot and week_start = v_week and status in ('scheduled', 'accepted', 'completed');
  if v_id is distinct from v_id2 or v_live <> 1 then
    raise exception 'CHECK FAILED: rotation is not idempotent (% live assignments)', v_live;
  end if;
  v_checks := v_checks + 1;

  -- Declining hands the week to someone else, never back to the person who declined.
  select user_id into v_user from public.leadership_assignments where id = v_id;
  update public.leadership_assignments set status = 'declined' where id = v_id;
  v_id2 := private.rotate_group_leader(v_rot, v_week, 'replacement');
  if v_id2 is null or (select user_id from public.leadership_assignments where id = v_id2) = v_user then
    raise exception 'CHECK FAILED: a declined week went back to the same member';
  end if;
  v_checks := v_checks + 1;

  -- Excluded and opted-out members are skipped.
  v_excluded := v_members[1];
  insert into public.leadership_eligibility (user_id, admin_excluded) values (v_excluded, true)
  on conflict (user_id) do update set admin_excluded = true;
  insert into public.leadership_eligibility (user_id, opted_out) values (v_members[2], true)
  on conflict (user_id) do update set opted_out = true;
  for i in 9..14 loop
    v_id := private.rotate_group_leader(v_rot, v_first_week + 7 * i);
    if (select user_id from public.leadership_assignments where id = v_id) in (v_excluded, v_members[2]) then
      raise exception 'CHECK FAILED: an excluded or opted-out member was asked to lead';
    end if;
    update public.leadership_assignments set status = 'completed', completed_at = now() where id = v_id;
  end loop;
  v_checks := v_checks + 1;

  -- With only one eligible member left, they may lead consecutive weeks rather than leave a gap.
  insert into public.leadership_eligibility (user_id, opted_out) values (v_members[3], true)
  on conflict (user_id) do update set opted_out = true;
  if private.rotate_group_leader(v_rot, v_first_week + 105) is null then
    raise exception 'CHECK FAILED: the last eligible member was not asked to lead';
  end if;
  v_checks := v_checks + 1;

  -- Week starts must be Mondays.
  begin
    perform private.rotate_group_leader(v_rot, v_first_week + 1);
    raise exception 'CHECK FAILED: a non-Monday week start was accepted';
  exception when sqlstate '22023' then
    v_checks := v_checks + 1;
  end;

  ---------------------------------------------------------------- accounts
  -- A throwaway account, signed in through JWT claims as the `authenticated` role,
  -- exactly as a browser request would be. Rolled back with everything else.
  select r.user_id into v_admin from public.user_roles r join public.profiles p on p.id = r.user_id
  where r.role = 'admin' and p.status = 'active' order by r.created_at limit 1;
  if v_admin is null then raise exception 'SETUP FAILED: no active administrator'; end if;

  v_acct := gen_random_uuid();
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, email_confirmed_at, created_at, updated_at)
  values (v_acct, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          'db-test-' || v_acct || '@rooted.test', '{"full_name": "Database Test"}'::jsonb, now(), now(), now());
  if not exists (select 1 from public.profiles where id = v_acct and status = 'active')
     or not exists (select 1 from public.user_roles where user_id = v_acct and role = 'member') then
    raise exception 'CHECK FAILED: a new account did not get a profile and the member role';
  end if;
  v_checks := v_checks + 1;

  -- An administrator suspends and restores the account; suspension also bans sign-in.
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.admin_set_user_status(v_acct, 'suspended', 'database test');
  reset role;
  if (select banned_until from auth.users where id = v_acct) is null
     or (select status from public.profiles where id = v_acct) <> 'suspended' then
    raise exception 'CHECK FAILED: suspension did not block the account';
  end if;
  set local role authenticated;
  perform public.admin_set_user_status(v_acct, 'active', 'database test');
  reset role;
  if (select banned_until from auth.users where id = v_acct) is not null then
    raise exception 'CHECK FAILED: restoring the account did not lift the ban';
  end if;
  v_checks := v_checks + 2;

  -- The only administrator cannot delete their own account.
  if (select count(*) from public.user_roles r join public.profiles p on p.id = r.user_id
      where r.role = 'admin' and p.status = 'active') = 1 then
    begin
      set local role authenticated;
      perform public.delete_my_account();
      raise exception 'CHECK FAILED: the only administrator deleted their account';
    exception when sqlstate '22023' then
      v_checks := v_checks + 1;
    end;
    reset role;
  end if;

  ---------------------------------------------------------------- delivery queue
  -- A notification is queued for push only when the member has a device, and for
  -- email only when they turned email on for that kind of notification.
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_acct, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.register_push_subscription(
    'https://fcm.googleapis.com/fcm/send/db-test-' || v_acct, repeat('B', 87), repeat('A', 22), 'database test');
  update public.notification_preferences set email_enabled = true where user_id = v_acct and category = 'prayer_update';
  update public.notification_preferences set push_enabled = false where user_id = v_acct and category = 'achievement';
  reset role;
  perform private.notify(v_acct, 'prayer_update', 'Database test', 'Queued for email and push');
  perform private.notify(v_acct, 'achievement', 'Database test', 'Not queued: push and email are off');
  if (select array_agg(d.channel::text order by d.channel) from private.notification_deliveries d
      join public.notifications n on n.id = d.notification_id
      where d.user_id = v_acct and n.category = 'prayer_update') is distinct from array['email', 'push'] then
    raise exception 'CHECK FAILED: a notification was not queued for the channels the member chose';
  end if;
  if exists (select 1 from private.notification_deliveries d join public.notifications n on n.id = d.notification_id
             where d.user_id = v_acct and n.category = 'achievement') then
    raise exception 'CHECK FAILED: a notification was queued for a channel the member turned off';
  end if;
  v_checks := v_checks + 2;

  -- A member deletes their own account: the login and everything owned by it go,
  -- including their devices and any email or push still waiting to be sent.
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_acct, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.delete_my_account();
  reset role;
  if exists (select 1 from auth.users where id = v_acct) or exists (select 1 from public.profiles where id = v_acct)
     or exists (select 1 from public.push_subscriptions where user_id = v_acct)
     or exists (select 1 from private.notification_deliveries where user_id = v_acct) then
    raise exception 'CHECK FAILED: account deletion left the account behind';
  end if;
  v_checks := v_checks + 1;
  perform set_config('request.jwt.claims', '', true);

  raise exception 'ROOTED_DB_TESTS_PASSED (% checks)', v_checks;
end;
$$;
