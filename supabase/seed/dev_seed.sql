-- Rooted · DEVELOPMENT SEED — never run against a production project with real members.
-- Creates confirmed test accounts on the reserved `rooted.test` domain, two groups and a
-- leadership rotation so every role can be exercised locally and by the E2E suite.
-- Re-runnable: existing rooted.test accounts and the two dev groups are removed first.
-- Remove everything with supabase/seed/dev_cleanup.sql.
--
-- Password for every account: the value of TEST_USER_PASSWORD in .env.local. Set it for this
-- session first (it is never stored in this file):
--   set rooted.seed_password = '<TEST_USER_PASSWORD>';

do $$
declare
  v_password text := nullif(current_setting('rooted.seed_password', true), '');
  v_cornerstone uuid;
  v_living_water uuid;
  u record;
  v_id uuid;
begin
  if v_password is null or length(v_password) < 8 then
    raise exception 'Run: set rooted.seed_password = <TEST_USER_PASSWORD from .env.local>; then run this seed again.';
  end if;

  delete from auth.users where email like '%@rooted.test';
  delete from public.groups where name in ('Cornerstone', 'Living Water');

  -- Explicit created_at: now() is fixed inside one transaction, and allocation breaks
  -- ties by group age, so distinct timestamps keep placement deterministic.
  insert into public.groups (name, description, meeting_day, meeting_time, timezone, meeting_location, created_by, created_at)
  values ('Cornerstone', 'A Tuesday-evening group reading through the Gospels together.', 2, '19:00', 'Africa/Nairobi', 'Fellowship hall, room 2', null, now() - interval '2 minutes')
  returning id into v_cornerstone;
  insert into public.groups (name, description, meeting_day, meeting_time, timezone, meeting_location, created_by, created_at)
  values ('Living Water', 'A Thursday-evening group with a focus on prayer.', 4, '18:30', 'Africa/Nairobi', 'Online (link in announcements)', null, now() - interval '1 minute')
  returning id into v_living_water;

  for u in select * from (values
    (1,  'admin@rooted.test',   'Miriam Okafor',   true,  false),
    (2,  'leader@rooted.test',  'Daniel Mwangi',   true,  true),
    (3,  'other@rooted.test',   'Samuel Otieno',   true,  true),
    (4,  'member@rooted.test',  'Grace Wanjiru',   true,  true),
    (5,  'joy@rooted.test',     'Joy Achieng',     true,  true),
    (6,  'peter@rooted.test',   'Peter Kamau',     true,  true),
    (7,  'faith@rooted.test',   'Faith Chebet',    true,  true),
    (8,  'john@rooted.test',    'John Mutua',      true,  true),
    (9,  'mercy@rooted.test',   'Mercy Atieno',    true,  true),
    (10, 'david@rooted.test',   'David Kiprop',    true,  true),
    (11, 'ruth@rooted.test',    'Ruth Nyambura',   true,  true),
    (12, 'newbie@rooted.test',  'Esther Njeri',    false, false)
  ) as t(ord, email, full_name, onboarded, allocate) order by ord loop
    v_id := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new, email_change_token_current,
      phone_change, phone_change_token, reauthentication_token
    ) values (
      '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', u.email,
      extensions.crypt(v_password, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', u.full_name, 'timezone', 'Africa/Nairobi'),
      now(), now(), '', '', '', '', '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id, v_id::text,
            jsonb_build_object('sub', v_id::text, 'email', u.email, 'email_verified', true),
            'email', now(), now(), now());

    if u.onboarded then
      update public.profiles set onboarding_completed_at = now() where id = v_id;
      update public.user_preferences
      set study_interests = array['Gospels', 'Prayer'], spiritual_goals = array['Read the Bible daily'],
          reading_time = '06:30', prayer_time = '21:00'
      where user_id = v_id;
    end if;
    if u.allocate then
      perform private.allocate_user(v_id, 'auto', null);
    end if;
    if u.email = 'admin@rooted.test' then
      insert into public.user_roles (user_id, role) values (v_id, 'admin');
    end if;
  end loop;

  -- Daniel leads Cornerstone.
  update public.groups set leader_id = (select id from auth.users where email = 'leader@rooted.test') where id = v_cornerstone;
  insert into public.user_roles (user_id, role)
  select id, 'group_leader' from auth.users where email = 'leader@rooted.test';

  perform private.run_leadership_rotation();
end;
$$;
