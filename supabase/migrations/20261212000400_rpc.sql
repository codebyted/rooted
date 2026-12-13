-- Rooted · 0400 · Public RPC functions.
-- Every function authenticates the caller with auth.uid() and authorizes inside the
-- function body. Execute rights: `authenticated` only (see 0500_security.sql).

------------------------------------------------------------------------------
-- Profile & onboarding
------------------------------------------------------------------------------
create or replace function public.complete_onboarding(
  p_full_name text,
  p_bio text default null,
  p_interests text[] default '{}',
  p_goals text[] default '{}',
  p_reading_time time default null,
  p_prayer_time time default null,
  p_timezone text default 'UTC',
  p_disabled_categories public.notification_category[] default '{}'
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_group uuid;
  v_interests text[] := coalesce(p_interests, '{}');
  v_goals text[] := coalesce(p_goals, '{}');
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_full_name, ''))) not between 1 and 120 then
    raise exception 'Please enter your name (up to 120 characters)' using errcode = '22023';
  end if;
  if p_bio is not null and char_length(p_bio) > 500 then
    raise exception 'Your introduction can be up to 500 characters' using errcode = '22023';
  end if;
  if cardinality(v_interests) > 20 or cardinality(v_goals) > 12 then
    raise exception 'Too many selections' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(v_interests || v_goals) x where btrim(x) = '' or char_length(x) > 120) then
    raise exception 'Each interest or goal must be 1–120 characters' using errcode = '22023';
  end if;
  if not private.is_valid_timezone(p_timezone) then
    raise exception 'Unknown timezone' using errcode = '22023';
  end if;

  update public.profiles
  set full_name = btrim(p_full_name), bio = nullif(btrim(coalesce(p_bio, '')), ''),
      onboarding_completed_at = coalesce(onboarding_completed_at, now())
  where id = v_uid;

  update public.user_preferences
  set study_interests = v_interests, spiritual_goals = v_goals,
      reading_time = p_reading_time, prayer_time = p_prayer_time, timezone = p_timezone
  where user_id = v_uid;

  update public.notification_preferences
  set enabled = not (category = any (coalesce(p_disabled_categories, '{}')))
  where user_id = v_uid;

  if private.setting_bool('auto_allocation_enabled', true) then
    v_group := private.allocate_user(v_uid, 'auto', null);
  end if;
  return jsonb_build_object('group_id', v_group);
end;
$$;

create or replace function public.touch_last_active()
returns void language sql security definer set search_path = '' as $$
  update public.profiles set last_active_at = now()
  where id = auth.uid() and (last_active_at is null or last_active_at < now() - interval '15 minutes');
$$;

create or replace function public.request_group_allocation()
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and onboarding_completed_at is not null) then
    raise exception 'Finish setting up your profile first' using errcode = '22023';
  end if;
  if not private.setting_bool('auto_allocation_enabled', true) then
    raise exception 'Group placement is currently handled by an administrator' using errcode = '22023';
  end if;
  return private.allocate_user(v_uid, 'auto', null);
end;
$$;

create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  w record;
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if private.is_admin(v_uid) and (
    select count(*) from public.user_roles r join public.profiles p on p.id = r.user_id
    where r.role = 'admin' and p.status = 'active'
  ) <= 1 then
    raise exception 'You are the only administrator. Make someone else an administrator before deleting your account.' using errcode = '22023';
  end if;

  perform private.audit('account.deleted', 'profile', v_uid::text, '{}'::jsonb, null);

  for w in
    update public.leadership_assignments set status = 'cancelled'
    where user_id = v_uid and status in ('scheduled', 'accepted') and week_start >= private.week_start_of(current_date)
    returning group_id, week_start
  loop
    perform private.rotate_group_leader(w.group_id, w.week_start, 'replacement', null);
  end loop;

  delete from auth.users where id = v_uid;
end;
$$;

------------------------------------------------------------------------------
-- Habits
------------------------------------------------------------------------------
create or replace function public.set_habit_progress(p_habit uuid, p_date date, p_count integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  h public.user_habits;
  v_today date;
  v_count integer := greatest(0, least(coalesce(p_count, 0), 20));
  v_rule text;
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  select * into h from public.user_habits where id = p_habit and user_id = v_uid;
  if not found then raise exception 'Habit not found' using errcode = 'P0002'; end if;
  if not h.is_active then raise exception 'This habit is paused' using errcode = '22023'; end if;

  v_today := private.user_today(v_uid);
  if p_date is null or p_date > v_today or p_date < v_today - 6 then
    raise exception 'Habits can be updated for today and the previous six days' using errcode = '22023';
  end if;

  if v_count = 0 then
    delete from public.habit_completions where user_habit_id = p_habit and completed_on = p_date;
  else
    insert into public.habit_completions (user_habit_id, user_id, completed_on, count)
    values (p_habit, v_uid, p_date, v_count)
    on conflict (user_habit_id, completed_on) do update set count = excluded.count;
  end if;

  select d.point_rule_key into v_rule from public.habit_definitions d where d.key = h.definition_key;
  if v_rule is not null then
    if v_count >= h.daily_target then
      perform private.award_points(v_uid, v_rule, p_date, 'habit', p_habit::text);
    else
      perform private.reverse_points(v_uid, v_rule, p_date, 'habit', p_habit::text, 'Habit unchecked');
    end if;
  end if;
  if v_count > 0 then perform private.check_achievements(v_uid); end if;

  return jsonb_build_object('count', v_count, 'completed', v_count >= h.daily_target);
end;
$$;

------------------------------------------------------------------------------
-- Bible study & reading plans
------------------------------------------------------------------------------
create or replace function public.complete_bible_study(p_study uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_points integer;
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if not exists (select 1 from public.bible_studies where id = p_study and status = 'published') then
    raise exception 'Study not found' using errcode = 'P0002';
  end if;
  if not exists (
    select 1 from public.study_notes n
    where n.user_id = v_uid and n.study_id = p_study
      and (btrim(n.reflection) <> '' or btrim(n.application) <> ''
           or exists (select 1 from jsonb_each_text(n.answers) a where btrim(a.value) <> ''))
  ) then
    raise exception 'Write a short reflection before marking this study complete' using errcode = '22023';
  end if;

  insert into public.bible_study_completions (user_id, study_id) values (v_uid, p_study) on conflict do nothing;
  v_points := private.award_points(v_uid, 'study_reflection', private.user_today(v_uid), 'bible_study', p_study::text);
  perform private.check_achievements(v_uid);
  return jsonb_build_object('completed', true, 'points', v_points);
end;
$$;

create or replace function public.manage_reading_plan(p_plan uuid, p_action text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_status public.plan_enrollment_status;
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if not exists (select 1 from public.reading_plans where id = p_plan and status = 'published') then
    raise exception 'Reading plan not found' using errcode = 'P0002';
  end if;
  select status into v_status from public.user_reading_plans where user_id = v_uid and plan_id = p_plan for update;

  if p_action = 'start' then
    insert into public.user_reading_plans (user_id, plan_id) values (v_uid, p_plan)
    on conflict (user_id, plan_id) do nothing;
    return 'active';
  elsif p_action = 'pause' then
    if v_status is distinct from 'active' then raise exception 'Only an active plan can be paused' using errcode = '22023'; end if;
    update public.user_reading_plans set status = 'paused', paused_at = now() where user_id = v_uid and plan_id = p_plan;
    return 'paused';
  elsif p_action = 'resume' then
    if v_status is distinct from 'paused' then raise exception 'This plan is not paused' using errcode = '22023'; end if;
    update public.user_reading_plans set status = 'active', paused_at = null where user_id = v_uid and plan_id = p_plan;
    return 'active';
  elsif p_action = 'restart' then
    delete from public.reading_plan_progress where user_id = v_uid and plan_id = p_plan;
    insert into public.user_reading_plans (user_id, plan_id) values (v_uid, p_plan)
    on conflict (user_id, plan_id) do update set status = 'active', started_at = now(), paused_at = null, completed_at = null;
    return 'active';
  elsif p_action = 'leave' then
    delete from public.reading_plan_progress where user_id = v_uid and plan_id = p_plan;
    delete from public.user_reading_plans where user_id = v_uid and plan_id = p_plan;
    return 'left';
  end if;
  raise exception 'Unknown action' using errcode = '22023';
end;
$$;

create or replace function public.set_plan_day_complete(p_day uuid, p_complete boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_plan uuid;
  v_status public.plan_enrollment_status;
  v_total integer;
  v_done integer;
  v_points integer := 0;
  v_today date;
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  select d.plan_id into v_plan
  from public.reading_plan_days d join public.reading_plans p on p.id = d.plan_id
  where d.id = p_day and p.status = 'published';
  if v_plan is null then raise exception 'Reading not found' using errcode = 'P0002'; end if;

  select status into v_status from public.user_reading_plans where user_id = v_uid and plan_id = v_plan for update;
  if v_status is null then raise exception 'Start this plan to track your readings' using errcode = '22023'; end if;
  if v_status = 'paused' then raise exception 'Resume this plan to keep tracking readings' using errcode = '22023'; end if;

  v_today := private.user_today(v_uid);
  if p_complete then
    insert into public.reading_plan_progress (user_id, plan_day_id, plan_id) values (v_uid, p_day, v_plan)
    on conflict do nothing;
    v_points := private.award_points(v_uid, 'bible_reading', v_today, 'plan_day', p_day::text);
  else
    delete from public.reading_plan_progress where user_id = v_uid and plan_day_id = p_day;
    perform private.reverse_points(v_uid, 'bible_reading', v_today, 'plan_day', p_day::text, 'Reading unmarked');
  end if;

  select count(*) into v_total from public.reading_plan_days where plan_id = v_plan;
  select count(*) into v_done from public.reading_plan_progress where user_id = v_uid and plan_id = v_plan;

  if v_total > 0 and v_done >= v_total then
    update public.user_reading_plans set status = 'completed', completed_at = coalesce(completed_at, now())
    where user_id = v_uid and plan_id = v_plan;
    perform private.check_achievements(v_uid);
  elsif v_status = 'completed' then
    update public.user_reading_plans set status = 'active', completed_at = null where user_id = v_uid and plan_id = v_plan;
  end if;

  return jsonb_build_object('done', v_done, 'total', v_total, 'points', v_points,
                            'plan_completed', v_total > 0 and v_done >= v_total);
end;
$$;

------------------------------------------------------------------------------
-- Prayer
------------------------------------------------------------------------------
create or replace function public.toggle_prayer_support(p_request uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  r record;
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  select pr.id, pr.user_id, pr.title into r from public.prayer_requests pr
  where pr.id = p_request and pr.visibility = 'group' and not pr.is_hidden
    and pr.status <> 'archived' and private.is_group_member(pr.group_id, v_uid);
  if not found then raise exception 'Prayer request not found' using errcode = 'P0002'; end if;

  delete from public.prayer_interactions where request_id = p_request and user_id = v_uid and kind = 'praying';
  if found then return false; end if;

  insert into public.prayer_interactions (request_id, user_id, kind) values (p_request, v_uid, 'praying');
  if r.user_id <> v_uid then
    perform private.notify(r.user_id, 'prayer_update', 'Someone is praying with you',
      'A member of your group is praying for "' || left(r.title, 80) || '".', '/prayer?tab=group',
      'praying:' || p_request || ':' || v_uid);
  end if;
  return true;
end;
$$;

------------------------------------------------------------------------------
-- Leadership & sessions
------------------------------------------------------------------------------
create or replace function public.respond_leadership_assignment(p_assignment uuid, p_response text, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  a public.leadership_assignments;
  v_new uuid;
  v_leader uuid;
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  select * into a from public.leadership_assignments where id = p_assignment for update;
  if not found or a.user_id <> v_uid then raise exception 'Assignment not found' using errcode = 'P0002'; end if;
  if a.status not in ('scheduled', 'accepted') then
    raise exception 'This assignment can no longer be changed' using errcode = '22023';
  end if;

  if p_response = 'accept' then
    update public.leadership_assignments set status = 'accepted', responded_at = now() where id = a.id;
  elsif p_response in ('decline', 'replacement') then
    if a.week_start + 6 < private.user_today(v_uid) then
      raise exception 'This week has already passed' using errcode = '22023';
    end if;
    update public.leadership_assignments
    set status = case when p_response = 'decline' then 'declined'::public.leadership_status else 'replacement_requested'::public.leadership_status end,
        response_reason = nullif(left(btrim(coalesce(p_reason, '')), 500), ''), responded_at = now()
    where id = a.id;
    v_new := private.rotate_group_leader(a.group_id, a.week_start, 'replacement', null);

    select leader_id into v_leader from public.groups where id = a.group_id;
    if v_leader is not null and v_leader <> v_uid then
      perform private.notify(v_leader, 'leadership', 'Weekly leader update',
        case when v_new is null then 'A weekly leader stepped back and no replacement was available. Please choose someone.'
             else 'A weekly leader stepped back and a replacement has been invited.' end,
        '/community/leadership', 'leadership_change:' || a.id);
    end if;
  else
    raise exception 'Unknown response' using errcode = '22023';
  end if;

  perform private.audit('leadership.' || p_response, 'leadership_assignment', a.id::text,
    jsonb_build_object('reason', p_reason, 'replacement_id', v_new), v_uid);
  return jsonb_build_object('status', p_response, 'replacement_id', v_new);
end;
$$;

create or replace function public.save_study_session(
  p_group uuid,
  p_week date,
  p_session_type public.session_type default 'bible_study',
  p_topic text default '',
  p_scripture text default '',
  p_study uuid default null,
  p_questions text[] default '{}',
  p_notes text default '',
  p_scheduled_at timestamptz default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_questions text[];
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if p_week is null or extract(isodow from p_week) <> 1 then
    raise exception 'Week start must be a Monday' using errcode = '22023';
  end if;
  if not private.can_lead_session(p_group, p_week) then
    raise exception 'Only this week''s leader or the group leader can prepare this session' using errcode = '42501';
  end if;
  if p_study is not null and not exists (select 1 from public.bible_studies where id = p_study and status = 'published') then
    raise exception 'Selected study is not available' using errcode = '22023';
  end if;

  select coalesce(array_agg(btrim(q) order by ord), '{}') into v_questions
  from unnest(coalesce(p_questions, '{}')) with ordinality as t(q, ord)
  where btrim(q) <> '';
  if cardinality(v_questions) > 20 or exists (select 1 from unnest(v_questions) q where char_length(q) > 500) then
    raise exception 'Up to 20 questions of 500 characters each' using errcode = '22023';
  end if;

  insert into public.study_sessions (group_id, week_start, session_type, topic, scripture_reference, study_id,
                                     questions, discussion_notes, scheduled_at, created_by)
  values (p_group, p_week, p_session_type, left(btrim(coalesce(p_topic, '')), 160), left(btrim(coalesce(p_scripture, '')), 200),
          p_study, v_questions, coalesce(p_notes, ''), p_scheduled_at, v_uid)
  on conflict (group_id, week_start, session_type) do update
    set topic = excluded.topic, scripture_reference = excluded.scripture_reference, study_id = excluded.study_id,
        questions = excluded.questions, discussion_notes = excluded.discussion_notes, scheduled_at = excluded.scheduled_at
  returning id into v_id;

  perform private.audit('session.saved', 'study_session', v_id::text, jsonb_build_object('group_id', p_group, 'week_start', p_week), v_uid);
  return v_id;
end;
$$;

create or replace function public.record_attendance(p_session uuid, p_entries jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  s record;
  e record;
  v_prev public.attendance_status;
  v_rule text;
  v_date date;
  v_count integer := 0;
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  select ss.id, ss.group_id, ss.week_start, ss.session_type, ss.scheduled_at, g.timezone, g.meeting_day into s
  from public.study_sessions ss join public.groups g on g.id = ss.group_id
  where ss.id = p_session for update of ss;
  if not found then raise exception 'Session not found' using errcode = 'P0002'; end if;
  if not private.can_lead_session(s.group_id, s.week_start) then
    raise exception 'Only this week''s leader or the group leader can record attendance' using errcode = '42501';
  end if;
  if jsonb_typeof(p_entries) is distinct from 'array' then
    raise exception 'Attendance must be a list' using errcode = '22023';
  end if;

  v_rule := case s.session_type when 'bible_study' then 'group_study' else 'prayer_meeting' end;
  -- Deterministic activity date: the scheduled day, otherwise the group's meeting day that week.
  v_date := coalesce((s.scheduled_at at time zone s.timezone)::date, s.week_start + coalesce(s.meeting_day, 1) - 1);

  for e in
    select (x ->> 'user_id')::uuid as user_id, (x ->> 'status')::public.attendance_status as status
    from jsonb_array_elements(p_entries) x
  loop
    continue when e.user_id is null or e.status is null or not private.is_group_member(s.group_id, e.user_id);

    select status into v_prev from public.group_attendance where session_id = p_session and user_id = e.user_id;
    insert into public.group_attendance (session_id, user_id, group_id, status, recorded_by)
    values (p_session, e.user_id, s.group_id, e.status, v_uid)
    on conflict (session_id, user_id) do update
      set status = excluded.status, recorded_by = excluded.recorded_by, recorded_at = now();

    if e.status = 'present' then
      perform private.award_points(e.user_id, v_rule, v_date, 'attendance', p_session::text);
      perform private.check_achievements(e.user_id);
    elsif v_prev = 'present' then
      perform private.reverse_points(e.user_id, v_rule, v_date, 'attendance', p_session::text, 'Attendance updated');
    end if;
    v_count := v_count + 1;
  end loop;

  perform private.audit('session.attendance_recorded', 'study_session', p_session::text, jsonb_build_object('entries', v_count), v_uid);
  return v_count;
end;
$$;

create or replace function public.complete_study_session(p_session uuid, p_summary text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  s public.study_sessions;
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  select * into s from public.study_sessions where id = p_session for update;
  if not found then raise exception 'Session not found' using errcode = 'P0002'; end if;
  if not private.can_lead_session(s.group_id, s.week_start) then
    raise exception 'Only this week''s leader or the group leader can complete this session' using errcode = '42501';
  end if;
  if char_length(coalesce(p_summary, '')) > 10000 then
    raise exception 'Summary is too long' using errcode = '22023';
  end if;

  update public.study_sessions
  set status = 'completed', summary = coalesce(p_summary, ''), completed_at = coalesce(completed_at, now())
  where id = p_session;

  if s.session_type = 'bible_study' then
    update public.leadership_assignments set status = 'completed', completed_at = now()
    where group_id = s.group_id and week_start = s.week_start and status in ('scheduled', 'accepted');
  end if;

  perform private.audit('session.completed', 'study_session', p_session::text, jsonb_build_object('group_id', s.group_id), v_uid);
end;
$$;

create or replace function public.update_group_details(
  p_group uuid, p_description text, p_meeting_day smallint, p_meeting_time time, p_location text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if not private.can_manage_group(p_group) then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.groups
  set description = left(coalesce(p_description, ''), 1000), meeting_day = p_meeting_day,
      meeting_time = p_meeting_time, meeting_location = left(coalesce(p_location, ''), 200)
  where id = p_group and status = 'active';
  if not found then raise exception 'Group not found' using errcode = 'P0002'; end if;
end;
$$;

------------------------------------------------------------------------------
-- Moderation
------------------------------------------------------------------------------
create or replace function private.content_group(p_target public.report_target, p_target_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select case p_target
    when 'post' then (select group_id from public.group_posts where id = p_target_id)
    when 'comment' then (select group_id from public.group_comments where id = p_target_id)
    when 'prayer_request' then (select group_id from public.prayer_requests where id = p_target_id and visibility = 'group')
  end;
$$;

create or replace function public.report_content(p_target public.report_target, p_target_id uuid, p_reason text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_group uuid;
  v_id uuid;
  v_leader uuid;
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  v_group := private.content_group(p_target, p_target_id);
  if v_group is null or not private.is_group_member(v_group, v_uid) then
    raise exception 'Content not found' using errcode = 'P0002';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 3 and 1000 then
    raise exception 'Please describe the concern (3–1000 characters)' using errcode = '22023';
  end if;

  insert into public.moderation_reports (reporter_id, group_id, target_type, target_id, reason)
  values (v_uid, v_group, p_target, p_target_id, btrim(p_reason))
  on conflict (reporter_id, target_type, target_id) where status = 'open' do nothing
  returning id into v_id;

  if v_id is not null then
    select leader_id into v_leader from public.groups where id = v_group;
    perform private.notify(v_leader, 'system', 'Content was reported in your group',
      'Please review the report when you can.', '/community/moderation', 'report:' || v_id);
  end if;
  return v_id;
end;
$$;

create or replace function public.moderate_content(
  p_target public.report_target, p_target_id uuid, p_hide boolean, p_reason text default null
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_group uuid;
  v_reason text := nullif(left(btrim(coalesce(p_reason, '')), 500), '');
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  v_group := private.content_group(p_target, p_target_id);
  if v_group is null then raise exception 'Content not found' using errcode = 'P0002'; end if;
  if not private.can_manage_group(v_group) then raise exception 'Not allowed' using errcode = '42501'; end if;

  if p_target = 'post' then
    update public.group_posts set is_hidden = p_hide, hidden_by = case when p_hide then v_uid end,
      hidden_reason = case when p_hide then v_reason end where id = p_target_id;
  elsif p_target = 'comment' then
    update public.group_comments set is_hidden = p_hide, hidden_by = case when p_hide then v_uid end,
      hidden_reason = case when p_hide then v_reason end where id = p_target_id;
  else
    update public.prayer_requests set is_hidden = p_hide, hidden_by = case when p_hide then v_uid end,
      hidden_reason = case when p_hide then v_reason end where id = p_target_id;
  end if;

  if p_hide then
    update public.moderation_reports set status = 'actioned', resolved_by = v_uid, resolved_at = now(),
      resolution_note = coalesce(v_reason, 'Content hidden')
    where target_type = p_target and target_id = p_target_id and status = 'open';
  end if;

  perform private.audit(case when p_hide then 'moderation.hidden' else 'moderation.restored' end,
    p_target::text, p_target_id::text, jsonb_build_object('group_id', v_group, 'reason', v_reason), v_uid);
end;
$$;

create or replace function public.resolve_report(p_report uuid, p_status public.report_status, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_group uuid;
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if p_status = 'open' then raise exception 'Choose a resolution' using errcode = '22023'; end if;
  select group_id into v_group from public.moderation_reports where id = p_report and status = 'open' for update;
  if not found then raise exception 'Report not found or already resolved' using errcode = 'P0002'; end if;
  if not (private.is_admin() or private.is_group_leader(v_group)) then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.moderation_reports
  set status = p_status, resolved_by = v_uid, resolved_at = now(), resolution_note = nullif(left(btrim(coalesce(p_note, '')), 1000), '')
  where id = p_report;
  perform private.audit('moderation.report_' || p_status, 'moderation_report', p_report::text, '{}'::jsonb, v_uid);
end;
$$;

------------------------------------------------------------------------------
-- Progress, leaderboards and group analytics (aggregates only)
------------------------------------------------------------------------------
create or replace function public.get_my_progress()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_today date;
  v_week date;
  v_month date;
  v_result jsonb;
begin
  if v_uid is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  v_today := private.user_today(v_uid);
  v_week := private.week_start_of(v_today);
  v_month := date_trunc('month', v_today)::date;

  select jsonb_build_object(
    'today', v_today, 'week_start', v_week, 'month_start', v_month,
    'streak', private.participation_streak(v_uid),
    'points_today', coalesce(sum(l.points) filter (where l.activity_date = v_today), 0),
    'points_week', coalesce(sum(l.points) filter (where l.activity_date >= v_week), 0),
    'points_month', coalesce(sum(l.points) filter (where l.activity_date >= v_month), 0),
    'points_total', coalesce(sum(l.points), 0),
    'achievements', (select count(*) from public.user_achievements ua where ua.user_id = v_uid)
  ) into v_result
  from public.points_ledger l
  where l.user_id = v_uid and l.reversed_at is null;
  return v_result;
end;
$$;

-- Friendly, opt-in participation highlights for the caller's own group.
create or replace function public.get_group_leaderboard(p_period text default 'week')
returns table (user_id uuid, full_name text, avatar_url text, points bigint, is_me boolean)
language sql stable security definer set search_path = '' as $$
  with ctx as (
    select auth.uid() as uid,
           private.active_group_id(auth.uid()) as gid,
           private.user_today(auth.uid()) as today
  ), bounds as (
    select ctx.*, case p_period
      when 'month' then date_trunc('month', ctx.today)::date
      when 'all' then date '1900-01-01'
      else private.week_start_of(ctx.today) end as since
    from ctx
  )
  select p.id, p.full_name, p.avatar_url,
         coalesce(sum(l.points), 0)::bigint as points,
         p.id = b.uid as is_me
  from bounds b
  join public.group_memberships m on m.group_id = b.gid and m.left_at is null
  join public.profiles p on p.id = m.user_id and p.status = 'active'
  join public.user_preferences up on up.user_id = m.user_id
  left join public.points_ledger l on l.user_id = m.user_id and l.reversed_at is null and l.activity_date >= b.since
  where b.uid is not null and b.gid is not null
    and private.setting_bool('leaderboards_enabled', true)
    and (up.leaderboard_opt_in or m.user_id = b.uid)
  group by p.id, p.full_name, p.avatar_url, b.uid
  having coalesce(sum(l.points), 0) > 0 or p.id = b.uid
  order by points desc, p.full_name
  limit 25;
$$;

create or replace function public.get_group_analytics(p_group uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_week date := private.week_start_of(current_date);
  v_result jsonb;
begin
  if auth.uid() is null then raise exception 'Not authenticated' using errcode = '42501'; end if;
  if not (private.is_group_member(p_group) or private.is_admin()) then raise exception 'Not allowed' using errcode = '42501'; end if;

  select jsonb_build_object(
    'members', (select count(*) from public.group_memberships where group_id = p_group and left_at is null),
    'sessions', (
      select coalesce(jsonb_agg(x order by x ->> 'week_start'), '[]'::jsonb) from (
        select jsonb_build_object(
          'week_start', s.week_start, 'session_type', s.session_type, 'status', s.status,
          'present', (select count(*) from public.group_attendance a where a.session_id = s.id and a.status = 'present'),
          'recorded', (select count(*) from public.group_attendance a where a.session_id = s.id)
        ) as x
        from public.study_sessions s
        where s.group_id = p_group and s.week_start >= v_week - 7 * 11
      ) t
    ),
    'weekly_active_members', (
      select coalesce(jsonb_agg(jsonb_build_object('week_start', w.ws, 'active', (
        select count(distinct a.user_id) from (
          select l.user_id from public.points_ledger l
          where l.reversed_at is null and l.activity_date between w.ws and w.ws + 6
          union all
          select c.user_id from public.habit_completions c where c.completed_on between w.ws and w.ws + 6
        ) a
        where private.is_group_member(p_group, a.user_id)
      )) order by w.ws), '[]'::jsonb)
      from (select v_week - 7 * i as ws from generate_series(0, 7) i) w
    ),
    'leadership_completed', (select count(*) from public.leadership_assignments where group_id = p_group and status = 'completed')
  ) into v_result;
  return v_result;
end;
$$;

------------------------------------------------------------------------------
-- Administration (every function checks private.is_admin())
------------------------------------------------------------------------------
create or replace function private.require_admin()
returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  return auth.uid();
end;
$$;

create or replace function public.admin_list_users(
  p_search text default null,
  p_status public.account_status default null,
  p_group uuid default null,
  p_role public.app_role default null,
  p_unassigned boolean default false,
  p_limit integer default 25,
  p_offset integer default 0
) returns table (
  id uuid, full_name text, email text, avatar_url text, status public.account_status,
  roles public.app_role[], group_id uuid, group_name text, points_total bigint,
  created_at timestamptz, last_active_at timestamptz, onboarding_completed boolean, total_count bigint
) language sql stable security definer set search_path = '' as $$
  select p.id, p.full_name, u.email::text, p.avatar_url, p.status,
    array(select r.role from public.user_roles r where r.user_id = p.id order by r.role),
    gm.group_id, g.name,
    coalesce((select sum(l.points) from public.points_ledger l where l.user_id = p.id and l.reversed_at is null), 0)::bigint,
    p.created_at, p.last_active_at, p.onboarding_completed_at is not null,
    count(*) over ()
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.group_memberships gm on gm.user_id = p.id and gm.left_at is null
  left join public.groups g on g.id = gm.group_id
  where private.is_admin()
    and (p_search is null or btrim(p_search) = '' or p.full_name ilike '%' || btrim(p_search) || '%' or u.email ilike '%' || btrim(p_search) || '%')
    and (p_status is null or p.status = p_status)
    and (p_group is null or gm.group_id = p_group)
    and (not coalesce(p_unassigned, false) or gm.group_id is null)
    and (p_role is null or exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = p_role))
  order by p.created_at desc
  limit least(greatest(coalesce(p_limit, 25), 1), 100) offset greatest(coalesce(p_offset, 0), 0);
$$;

-- Participation overview for one member. Journal entries, study notes and private
-- prayer requests are deliberately absent: administrators have no path to them.
create or replace function public.admin_get_user_overview(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_result jsonb;
begin
  perform private.require_admin();
  select jsonb_build_object(
    'id', p.id, 'full_name', p.full_name, 'email', u.email, 'avatar_url', p.avatar_url, 'bio', p.bio,
    'status', p.status, 'created_at', p.created_at, 'last_active_at', p.last_active_at,
    'onboarding_completed_at', p.onboarding_completed_at,
    'email_confirmed_at', u.email_confirmed_at,
    'roles', (select coalesce(jsonb_agg(r.role order by r.role), '[]'::jsonb) from public.user_roles r where r.user_id = p.id),
    'group', (select jsonb_build_object('id', g.id, 'name', g.name, 'joined_at', m.joined_at)
              from public.group_memberships m join public.groups g on g.id = m.group_id
              where m.user_id = p.id and m.left_at is null),
    'eligibility', (select to_jsonb(le) - 'user_id' from public.leadership_eligibility le where le.user_id = p.id),
    'points_by_activity', (select coalesce(jsonb_agg(jsonb_build_object('rule', x.rule_key, 'points', x.pts, 'days', x.days) order by x.rule_key), '[]'::jsonb)
       from (select l.rule_key, sum(l.points) as pts, count(*) as days from public.points_ledger l
             where l.user_id = p.id and l.reversed_at is null group by l.rule_key) x),
    'studies_completed', (select count(*) from public.bible_study_completions c where c.user_id = p.id),
    'habit_days_30d', (select count(distinct c.completed_on) from public.habit_completions c where c.user_id = p.id and c.completed_on >= current_date - 30),
    'sessions_attended', (select count(*) from public.group_attendance a where a.user_id = p.id and a.status = 'present'),
    'achievements', (select count(*) from public.user_achievements ua where ua.user_id = p.id),
    'membership_history', (select coalesce(jsonb_agg(jsonb_build_object('group', g.name, 'joined_at', m.joined_at, 'left_at', m.left_at, 'method', m.method) order by m.joined_at desc), '[]'::jsonb)
       from public.group_memberships m join public.groups g on g.id = m.group_id where m.user_id = p.id),
    'leadership_history', (select coalesce(jsonb_agg(jsonb_build_object('group', g.name, 'week_start', la.week_start, 'status', la.status, 'method', la.method) order by la.week_start desc), '[]'::jsonb)
       from (select * from public.leadership_assignments where user_id = p.id order by week_start desc limit 20) la join public.groups g on g.id = la.group_id)
  ) into v_result
  from public.profiles p join auth.users u on u.id = p.id
  where p.id = p_user;
  if v_result is null then raise exception 'User not found' using errcode = 'P0002'; end if;
  return v_result;
end;
$$;

create or replace function public.admin_set_user_status(p_user uuid, p_status public.account_status, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  w record;
begin
  if p_user = v_admin then raise exception 'You cannot change your own account status' using errcode = '22023'; end if;
  update public.profiles set status = p_status where id = p_user;
  if not found then raise exception 'User not found' using errcode = 'P0002'; end if;

  -- Suspension also blocks sign-in and token refresh at the Auth layer.
  update auth.users set banned_until = case when p_status = 'suspended' then now() + interval '100 years' end where id = p_user;

  if p_status = 'suspended' then
    update public.groups set leader_id = null where leader_id = p_user;
    for w in
      update public.leadership_assignments set status = 'cancelled'
      where user_id = p_user and status in ('scheduled', 'accepted') and week_start >= private.week_start_of(current_date)
      returning group_id, week_start
    loop
      perform private.rotate_group_leader(w.group_id, w.week_start, 'replacement', v_admin);
    end loop;
  end if;

  perform private.audit('user.status_' || p_status, 'profile', p_user::text, jsonb_build_object('reason', p_reason), v_admin);
end;
$$;

create or replace function public.admin_set_user_role(p_user uuid, p_role public.app_role, p_granted boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin();
begin
  if p_role = 'member' then raise exception 'Every account keeps the member role' using errcode = '22023'; end if;
  if p_role = 'admin' and not p_granted and p_user = v_admin then
    raise exception 'You cannot remove your own administrator role' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'User not found' using errcode = 'P0002'; end if;
  if p_granted then
    insert into public.user_roles (user_id, role, granted_by) values (p_user, p_role, v_admin) on conflict do nothing;
  else
    delete from public.user_roles where user_id = p_user and role = p_role;
    if p_role = 'group_leader' then update public.groups set leader_id = null where leader_id = p_user; end if;
  end if;
  perform private.audit(case when p_granted then 'user.role_granted' else 'user.role_revoked' end, 'profile', p_user::text,
    jsonb_build_object('role', p_role), v_admin);
end;
$$;

create or replace function public.admin_set_leadership_exclusion(p_user uuid, p_excluded boolean, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin();
begin
  insert into public.leadership_eligibility (user_id, admin_excluded, note, updated_by)
  values (p_user, p_excluded, nullif(left(btrim(coalesce(p_note, '')), 300), ''), v_admin)
  on conflict (user_id) do update set admin_excluded = excluded.admin_excluded, note = excluded.note, updated_by = excluded.updated_by;
  perform private.audit('leadership.eligibility_changed', 'profile', p_user::text, jsonb_build_object('excluded', p_excluded, 'note', p_note), v_admin);
end;
$$;

create or replace function public.admin_set_group_leader(p_group uuid, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_old uuid;
  v_name text;
begin
  select leader_id, name into v_old, v_name from public.groups where id = p_group and status = 'active' for update;
  if v_name is null then raise exception 'Group not found' using errcode = 'P0002'; end if;
  if p_user is not null and not private.is_group_member(p_group, p_user) then
    raise exception 'The group leader must be a member of the group' using errcode = '22023';
  end if;
  if p_user is not null and not exists (select 1 from public.profiles where id = p_user and status = 'active') then
    raise exception 'Suspended members cannot lead a group' using errcode = '22023';
  end if;

  update public.groups set leader_id = p_user where id = p_group;
  if p_user is not null then
    insert into public.user_roles (user_id, role, granted_by) values (p_user, 'group_leader', v_admin) on conflict do nothing;
    perform private.notify(p_user, 'leadership', 'You are now leading ' || v_name,
      'You can post announcements, prepare sessions and care for discussions in your group.', '/community',
      'group_leader:' || p_group || ':' || p_user);
  end if;
  if v_old is not null and v_old is distinct from p_user
     and not exists (select 1 from public.groups where leader_id = v_old and status = 'active') then
    delete from public.user_roles where user_id = v_old and role = 'group_leader';
  end if;
  perform private.audit('group.leader_changed', 'group', p_group::text, jsonb_build_object('from', v_old, 'to', p_user), v_admin);
end;
$$;

create or replace function public.admin_move_member(p_user uuid, p_group uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin();
begin
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'User not found' using errcode = 'P0002'; end if;
  perform pg_advisory_xact_lock(hashtext('rooted.group_allocation'));
  perform private.move_member(p_user, p_group, 'manual', v_admin, coalesce(nullif(btrim(p_reason), ''), 'Moved by an administrator'));
end;
$$;

create or replace function public.admin_remove_member(p_user uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_group uuid;
  w record;
begin
  select group_id into v_group from public.group_memberships where user_id = p_user and left_at is null for update;
  if v_group is null then raise exception 'This person is not in a group' using errcode = '22023'; end if;
  update public.group_memberships set left_at = now() where user_id = p_user and left_at is null;
  update public.groups set leader_id = null where id = v_group and leader_id = p_user;
  for w in
    update public.leadership_assignments set status = 'cancelled'
    where user_id = p_user and group_id = v_group and status in ('scheduled', 'accepted') and week_start >= private.week_start_of(current_date)
    returning week_start
  loop
    perform private.rotate_group_leader(v_group, w.week_start, 'replacement', v_admin);
  end loop;
  update public.prayer_requests set visibility = 'private' where user_id = p_user and visibility = 'group';
  perform private.audit('group.member_removed', 'group_membership', p_user::text, jsonb_build_object('group_id', v_group, 'reason', p_reason), v_admin);
end;
$$;

create or replace function public.admin_rebalance_groups()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin(); v_moved integer;
begin
  v_moved := private.rebalance_groups(v_admin);
  perform private.audit('group.rebalanced', 'group', null, jsonb_build_object('moved', v_moved), v_admin);
  return v_moved;
end;
$$;

create or replace function public.admin_allocate_unassigned()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_user uuid;
  v_count integer := 0;
begin
  for v_user in
    select p.id from public.profiles p
    where p.status = 'active' and p.onboarding_completed_at is not null
      and not exists (select 1 from public.group_memberships m where m.user_id = p.id and m.left_at is null)
    order by p.onboarding_completed_at, p.id
  loop
    if private.allocate_user(v_user, 'auto', v_admin) is not null then v_count := v_count + 1; end if;
  end loop;
  return v_count;
end;
$$;

create or replace function public.admin_archive_group(p_group uuid, p_reallocate boolean default true)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_members uuid[];
  v_user uuid;
begin
  perform pg_advisory_xact_lock(hashtext('rooted.group_allocation'));
  update public.groups set status = 'archived', archived_at = now(), leader_id = null where id = p_group and status = 'active';
  if not found then raise exception 'Group not found or already archived' using errcode = 'P0002'; end if;

  update public.leadership_assignments set status = 'cancelled' where group_id = p_group and status in ('scheduled', 'accepted');
  select coalesce(array_agg(user_id order by joined_at), '{}') into v_members
  from public.group_memberships where group_id = p_group and left_at is null;
  update public.group_memberships set left_at = now() where group_id = p_group and left_at is null;
  update public.prayer_requests set visibility = 'private' where group_id = p_group and visibility = 'group';

  if p_reallocate then
    foreach v_user in array v_members loop
      perform private.allocate_user(v_user, 'auto', v_admin);
    end loop;
  end if;
  perform private.audit('group.archived', 'group', p_group::text,
    jsonb_build_object('members', cardinality(v_members), 'reallocated', p_reallocate), v_admin);
  return cardinality(v_members);
end;
$$;

create or replace function public.admin_override_leader(p_group uuid, p_week date, p_user uuid, p_reason text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := private.require_admin();
  v_current public.leadership_assignments;
  v_id uuid;
  v_name text;
begin
  if p_week is null or extract(isodow from p_week) <> 1 then raise exception 'Week start must be a Monday' using errcode = '22023'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'Please give a reason for the override' using errcode = '22023'; end if;
  select name into v_name from public.groups where id = p_group and status = 'active' for update;
  if v_name is null then raise exception 'Group not found' using errcode = 'P0002'; end if;
  if not private.is_group_member(p_group, p_user) then raise exception 'The new leader must be a member of the group' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles where id = p_user and status = 'active') then
    raise exception 'Suspended members cannot lead' using errcode = '22023';
  end if;

  select * into v_current from public.leadership_assignments
  where group_id = p_group and week_start = p_week and status in ('scheduled', 'accepted', 'completed');
  if found then
    if v_current.status = 'completed' then raise exception 'That week''s session is already complete' using errcode = '22023'; end if;
    if v_current.user_id = p_user then return v_current.id; end if;
    update public.leadership_assignments set status = 'overridden', override_reason = btrim(p_reason) where id = v_current.id;
    perform private.notify(v_current.user_id, 'leadership', 'Your leadership week has changed',
      'An administrator reassigned the week of ' || to_char(p_week, 'FMMonth FMDD') || '. Thank you for being willing to serve.',
      '/community/leadership', 'leadership_overridden:' || v_current.id);
  end if;

  insert into public.leadership_assignments (group_id, user_id, week_start, method, assigned_by, override_reason)
  values (p_group, p_user, p_week, 'override', v_admin, btrim(p_reason))
  returning id into v_id;

  perform private.notify(p_user, 'leadership',
    'You''re leading ' || v_name || ' the week of ' || to_char(p_week, 'FMMonth FMDD'),
    'An administrator has asked you to guide this week''s Bible study.', '/community/leadership', 'leadership:' || v_id);
  perform private.audit('leadership.overridden', 'leadership_assignment', v_id::text,
    jsonb_build_object('group_id', p_group, 'week_start', p_week, 'user_id', p_user, 'replaced', v_current.id, 'reason', p_reason), v_admin);
  return v_id;
end;
$$;

create or replace function public.admin_run_leadership_rotation()
returns integer language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin(); v_count integer;
begin
  v_count := private.run_leadership_rotation();
  perform private.audit('leadership.rotation_run', 'leadership_assignment', null, jsonb_build_object('assigned', v_count), v_admin);
  return v_count;
end;
$$;

create or replace function public.admin_save_study_questions(p_study uuid, p_questions text[])
returns integer language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin(); v_count integer;
begin
  if not exists (select 1 from public.bible_studies where id = p_study) then raise exception 'Study not found' using errcode = 'P0002'; end if;
  delete from public.bible_study_questions where study_id = p_study;
  insert into public.bible_study_questions (study_id, position, question)
  select p_study, (ord - 1)::smallint, btrim(q)
  from unnest(coalesce(p_questions, '{}')) with ordinality as t(q, ord)
  where btrim(q) <> '';
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.admin_import_bible_verses(p_translation text, p_rows jsonb)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_admin uuid := private.require_admin(); v_count integer;
begin
  if not exists (select 1 from public.bible_translations where id = p_translation) then
    raise exception 'Unknown translation %', p_translation using errcode = '22023';
  end if;
  insert into public.bible_verses (translation_id, book_id, chapter, verse, text)
  select p_translation, (r ->> 'b')::smallint, (r ->> 'c')::smallint, (r ->> 'v')::smallint, r ->> 't'
  from jsonb_array_elements(p_rows) r
  where coalesce(btrim(r ->> 't'), '') <> ''
  on conflict (translation_id, book_id, chapter, verse) do update set text = excluded.text;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.admin_get_analytics()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_week date := private.week_start_of(current_date);
  v_result jsonb;
begin
  perform private.require_admin();
  select jsonb_build_object(
    'total_users', (select count(*) from public.profiles),
    'active_users_7d', (select count(*) from public.profiles where last_active_at >= now() - interval '7 days'),
    'active_users_30d', (select count(*) from public.profiles where last_active_at >= now() - interval '30 days'),
    'suspended_users', (select count(*) from public.profiles where status = 'suspended'),
    'onboarded_users', (select count(*) from public.profiles where onboarding_completed_at is not null),
    'unassigned_users', (select count(*) from public.profiles p where p.status = 'active' and p.onboarding_completed_at is not null
                         and not exists (select 1 from public.group_memberships m where m.user_id = p.id and m.left_at is null)),
    'total_groups', (select count(*) from public.groups where status = 'active'),
    'group_distribution', (
      select coalesce(jsonb_agg(jsonb_build_object('group_id', g.id, 'name', g.name, 'leader_id', g.leader_id,
        'members', (select count(*) from public.group_memberships m where m.group_id = g.id and m.left_at is null)) order by g.name), '[]'::jsonb)
      from public.groups g where g.status = 'active'
    ),
    'weekly_engagement', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'period', w.ws,
        'active_users', (select count(distinct a.user_id) from (
            select l.user_id from public.points_ledger l where l.reversed_at is null and l.activity_date between w.ws and w.ws + 6
            union all
            select c.user_id from public.habit_completions c where c.completed_on between w.ws and w.ws + 6) a),
        'points', (select coalesce(sum(l.points), 0) from public.points_ledger l where l.reversed_at is null and l.activity_date between w.ws and w.ws + 6)
      ) order by w.ws), '[]'::jsonb)
      from (select v_week - 7 * i as ws from generate_series(0, 11) i) w
    ),
    'monthly_engagement', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'period', mth.ms,
        'active_users', (select count(distinct a.user_id) from (
            select l.user_id from public.points_ledger l where l.reversed_at is null and l.activity_date >= mth.ms and l.activity_date < (mth.ms + interval '1 month')::date
            union all
            select c.user_id from public.habit_completions c where c.completed_on >= mth.ms and c.completed_on < (mth.ms + interval '1 month')::date) a),
        'new_users', (select count(*) from public.profiles p where p.created_at >= mth.ms and p.created_at < mth.ms + interval '1 month')
      ) order by mth.ms), '[]'::jsonb)
      from (select (date_trunc('month', current_date) - make_interval(months => i))::date as ms from generate_series(0, 5) i) mth
    ),
    'study_completions_30d', (select count(*) from public.bible_study_completions where completed_at >= now() - interval '30 days'),
    'habit_completions_30d', (select count(*) from public.habit_completions where completed_on >= current_date - 30),
    'habit_participants_30d', (select count(distinct user_id) from public.habit_completions where completed_on >= current_date - 30),
    'attendance_30d', (
      select jsonb_build_object(
        'bible_study_present', count(*) filter (where s.session_type = 'bible_study' and a.status = 'present'),
        'bible_study_recorded', count(*) filter (where s.session_type = 'bible_study'),
        'prayer_meeting_present', count(*) filter (where s.session_type = 'prayer_meeting' and a.status = 'present'),
        'prayer_meeting_recorded', count(*) filter (where s.session_type = 'prayer_meeting'))
      from public.group_attendance a join public.study_sessions s on s.id = a.session_id
      where a.recorded_at >= now() - interval '30 days'
    ),
    'reading_plans', (
      select coalesce(jsonb_agg(jsonb_build_object('plan_id', rp.id, 'title', rp.title,
        'enrolled', (select count(*) from public.user_reading_plans u where u.plan_id = rp.id),
        'completed', (select count(*) from public.user_reading_plans u where u.plan_id = rp.id and u.status = 'completed')) order by rp.title), '[]'::jsonb)
      from public.reading_plans rp where rp.status = 'published'
    ),
    'open_reports', (select count(*) from public.moderation_reports where status = 'open'),
    'leadership_this_week', (
      select jsonb_build_object(
        'assigned', count(*) filter (where la.id is not null),
        'groups', count(*))
      from public.groups g
      left join public.leadership_assignments la on la.group_id = g.id and la.week_start = v_week and la.status in ('scheduled', 'accepted', 'completed')
      where g.status = 'active'
    )
  ) into v_result;
  return v_result;
end;
$$;
