-- Rooted · 0500 · Security: Row Level Security, table/column grants and function grants.
--
-- Principles
--  * RLS is enabled on every table; the `anon` role has no access at all.
--  * Tables that hold derived or audited data (points, completions, memberships,
--    leadership, attendance, audit logs) have NO client write grants: they change only
--    through SECURITY DEFINER functions that authorize and validate the caller.
--  * Where clients may write directly, column grants restrict which columns.
--  * Journals, study notes and private prayer requests are readable by their owner only.
--    There is no administrator policy on those tables.

------------------------------------------------------------------------------
-- RLS on, anon off
------------------------------------------------------------------------------
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end;
$$;

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon, public;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon, public;

-- Private schema: only the helpers that RLS policies call are executable by clients.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function
  private.is_admin(uuid),
  private.active_group_id(uuid),
  private.is_group_member(uuid, uuid),
  private.is_group_leader(uuid, uuid),
  private.can_manage_group(uuid),
  private.shares_group(uuid),
  private.is_week_leader(uuid, date, uuid),
  private.can_lead_session(uuid, date)
to authenticated;

-- Public RPCs: authenticated only.
grant execute on all functions in schema public to authenticated;

------------------------------------------------------------------------------
-- Column-level write grants for `authenticated`
------------------------------------------------------------------------------
revoke insert, update, delete on all tables in schema public from authenticated;

grant update (full_name, avatar_url, bio) on public.profiles to authenticated;
grant update (timezone, spiritual_goals, study_interests, reading_time, prayer_time, preferred_translation, leaderboard_opt_in)
  on public.user_preferences to authenticated;
grant update (enabled) on public.notification_preferences to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant delete on public.notifications to authenticated;

grant insert, update, delete on public.app_settings to authenticated;           -- admins only (RLS)
grant update (label, description, points, is_active, updated_by) on public.point_rules to authenticated; -- admins only (RLS)
grant insert, update, delete on public.reading_plans to authenticated;          -- admins only (RLS)
grant insert, update, delete on public.reading_plan_days to authenticated;      -- admins only (RLS)
grant insert, update, delete on public.bible_studies to authenticated;          -- admins only (RLS)
grant insert, update, delete on public.bible_study_questions to authenticated;  -- admins only (RLS)
grant insert, update, delete on public.daily_verses to authenticated;           -- admins only (RLS)
grant insert (name, description, meeting_day, meeting_time, timezone, meeting_location, capacity) on public.groups to authenticated; -- admins (RLS)
grant update (name, description, meeting_day, meeting_time, timezone, meeting_location, capacity) on public.groups to authenticated; -- admins (RLS)

grant insert (study_id, answers, reflection, application, key_verse) on public.study_notes to authenticated;
grant update (answers, reflection, application, key_verse) on public.study_notes to authenticated;
grant delete on public.study_notes to authenticated;

grant insert (translation_id, book_id, chapter, verse_start, verse_end, text_snapshot, note) on public.saved_verses to authenticated;
grant update (note) on public.saved_verses to authenticated;
grant delete on public.saved_verses to authenticated;

grant insert (name, description, icon, daily_target, weekly_goal, reminder_time, position, is_active) on public.user_habits to authenticated;
grant update (name, description, icon, daily_target, weekly_goal, reminder_time, position, is_active) on public.user_habits to authenticated;
grant delete on public.user_habits to authenticated;

grant insert (title, content, category, scripture_reference, answered_at) on public.journal_entries to authenticated;
grant update (title, content, category, scripture_reference, answered_at) on public.journal_entries to authenticated;
grant delete on public.journal_entries to authenticated;

grant insert (title, details, category, visibility, remind, status, answer_reflection) on public.prayer_requests to authenticated;
grant update (title, details, category, visibility, remind, status, answer_reflection) on public.prayer_requests to authenticated;
grant delete on public.prayer_requests to authenticated;

grant insert (request_id, kind, message) on public.prayer_interactions to authenticated;
grant delete on public.prayer_interactions to authenticated;

grant insert (group_id, body, session_id) on public.group_posts to authenticated;
grant update (body) on public.group_posts to authenticated;
grant delete on public.group_posts to authenticated;

grant insert (post_id, body) on public.group_comments to authenticated;
grant update (body) on public.group_comments to authenticated;
grant delete on public.group_comments to authenticated;

grant insert (post_id, reaction) on public.group_reactions to authenticated;
grant delete on public.group_reactions to authenticated;

grant insert (group_id, title, body, is_pinned) on public.group_announcements to authenticated;
grant update (title, body, is_pinned) on public.group_announcements to authenticated;
grant delete on public.group_announcements to authenticated;

grant update (opted_out, unavailable_until) on public.leadership_eligibility to authenticated;

------------------------------------------------------------------------------
-- Policies
------------------------------------------------------------------------------

-- profiles: yourself, people in your group, administrators
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_group(id) or (select private.is_admin()));
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- user_preferences: owner only
create policy user_preferences_owner_select on public.user_preferences for select to authenticated
  using (user_id = (select auth.uid()));
create policy user_preferences_owner_update on public.user_preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- user_roles: own roles; administrators see all (changes via admin RPCs only)
create policy user_roles_select on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

-- app_settings: everyone signed in reads; administrators write
create policy app_settings_select on public.app_settings for select to authenticated using (true);
create policy app_settings_admin_insert on public.app_settings for insert to authenticated with check ((select private.is_admin()));
create policy app_settings_admin_update on public.app_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy app_settings_admin_delete on public.app_settings for delete to authenticated using ((select private.is_admin()));

-- audit_logs: administrators read; nobody writes directly
create policy audit_logs_admin_select on public.audit_logs for select to authenticated using ((select private.is_admin()));

-- Reference data readable by all signed-in users
create policy bible_translations_select on public.bible_translations for select to authenticated using (true);
create policy bible_books_select on public.bible_books for select to authenticated using (true);
create policy bible_verses_select on public.bible_verses for select to authenticated using (true);
create policy habit_definitions_select on public.habit_definitions for select to authenticated using (true);
create policy achievements_select on public.achievements for select to authenticated using (true);
create policy point_rules_select on public.point_rules for select to authenticated using (true);
create policy point_rules_admin_update on public.point_rules for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy daily_verses_select on public.daily_verses for select to authenticated using (true);
create policy daily_verses_admin_insert on public.daily_verses for insert to authenticated with check ((select private.is_admin()));
create policy daily_verses_admin_update on public.daily_verses for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy daily_verses_admin_delete on public.daily_verses for delete to authenticated using ((select private.is_admin()));

-- Reading plans & studies: published content for members, everything for administrators
create policy reading_plans_select on public.reading_plans for select to authenticated
  using (status = 'published' or (select private.is_admin()));
create policy reading_plans_admin_insert on public.reading_plans for insert to authenticated with check ((select private.is_admin()));
create policy reading_plans_admin_update on public.reading_plans for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy reading_plans_admin_delete on public.reading_plans for delete to authenticated using ((select private.is_admin()));

create policy reading_plan_days_select on public.reading_plan_days for select to authenticated
  using ((select private.is_admin()) or exists (select 1 from public.reading_plans p where p.id = plan_id and p.status = 'published'));
create policy reading_plan_days_admin_insert on public.reading_plan_days for insert to authenticated with check ((select private.is_admin()));
create policy reading_plan_days_admin_update on public.reading_plan_days for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy reading_plan_days_admin_delete on public.reading_plan_days for delete to authenticated using ((select private.is_admin()));

create policy bible_studies_select on public.bible_studies for select to authenticated
  using (status = 'published' or (select private.is_admin()));
create policy bible_studies_admin_insert on public.bible_studies for insert to authenticated with check ((select private.is_admin()));
create policy bible_studies_admin_update on public.bible_studies for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy bible_studies_admin_delete on public.bible_studies for delete to authenticated using ((select private.is_admin()));

create policy bible_study_questions_select on public.bible_study_questions for select to authenticated
  using ((select private.is_admin()) or exists (select 1 from public.bible_studies s where s.id = study_id and s.status = 'published'));
create policy bible_study_questions_admin_insert on public.bible_study_questions for insert to authenticated with check ((select private.is_admin()));
create policy bible_study_questions_admin_update on public.bible_study_questions for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy bible_study_questions_admin_delete on public.bible_study_questions for delete to authenticated using ((select private.is_admin()));

-- Personal Bible-study data: owner only (no administrator access)
create policy user_reading_plans_owner_select on public.user_reading_plans for select to authenticated
  using (user_id = (select auth.uid()));
create policy reading_plan_progress_owner_select on public.reading_plan_progress for select to authenticated
  using (user_id = (select auth.uid()));
create policy bible_study_completions_owner_select on public.bible_study_completions for select to authenticated
  using (user_id = (select auth.uid()));

create policy study_notes_owner_select on public.study_notes for select to authenticated using (user_id = (select auth.uid()));
create policy study_notes_owner_insert on public.study_notes for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.bible_studies s where s.id = study_id and s.status = 'published'));
create policy study_notes_owner_update on public.study_notes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy study_notes_owner_delete on public.study_notes for delete to authenticated using (user_id = (select auth.uid()));

create policy saved_verses_owner_select on public.saved_verses for select to authenticated using (user_id = (select auth.uid()));
create policy saved_verses_owner_insert on public.saved_verses for insert to authenticated with check (user_id = (select auth.uid()));
create policy saved_verses_owner_update on public.saved_verses for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy saved_verses_owner_delete on public.saved_verses for delete to authenticated using (user_id = (select auth.uid()));

-- Habits: owner only. Default habits can be paused but not deleted.
create policy user_habits_owner_select on public.user_habits for select to authenticated using (user_id = (select auth.uid()));
create policy user_habits_owner_insert on public.user_habits for insert to authenticated
  with check (user_id = (select auth.uid()) and definition_key is null);
create policy user_habits_owner_update on public.user_habits for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy user_habits_owner_delete on public.user_habits for delete to authenticated
  using (user_id = (select auth.uid()) and definition_key is null);
create policy habit_completions_owner_select on public.habit_completions for select to authenticated
  using (user_id = (select auth.uid()));

-- Journal: owner only, for every operation. Deliberately no administrator policy.
create policy journal_entries_owner_select on public.journal_entries for select to authenticated using (user_id = (select auth.uid()));
create policy journal_entries_owner_insert on public.journal_entries for insert to authenticated with check (user_id = (select auth.uid()));
create policy journal_entries_owner_update on public.journal_entries for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy journal_entries_owner_delete on public.journal_entries for delete to authenticated using (user_id = (select auth.uid()));

-- Points & achievements: owner reads; nobody writes directly
create policy points_ledger_owner_select on public.points_ledger for select to authenticated using (user_id = (select auth.uid()));
create policy user_achievements_owner_select on public.user_achievements for select to authenticated using (user_id = (select auth.uid()));

-- Groups: members see their own group; administrators see all
create policy groups_select on public.groups for select to authenticated
  using (private.is_group_member(id) or (select private.is_admin()));
create policy groups_admin_insert on public.groups for insert to authenticated with check ((select private.is_admin()));
create policy groups_admin_update on public.groups for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy group_memberships_select on public.group_memberships for select to authenticated
  using (user_id = (select auth.uid()) or private.is_group_member(group_id) or (select private.is_admin()));

create policy group_announcements_select on public.group_announcements for select to authenticated
  using (private.is_group_member(group_id) or (select private.is_admin()));
create policy group_announcements_insert on public.group_announcements for insert to authenticated
  with check (author_id = (select auth.uid()) and private.can_manage_group(group_id));
create policy group_announcements_update on public.group_announcements for update to authenticated
  using (private.can_manage_group(group_id)) with check (private.can_manage_group(group_id));
create policy group_announcements_delete on public.group_announcements for delete to authenticated
  using (private.can_manage_group(group_id));

-- Discussions: hidden content stays visible to its author and to moderators only
create policy group_posts_select on public.group_posts for select to authenticated
  using ((select private.is_admin()) or private.is_group_leader(group_id)
         or (private.is_group_member(group_id) and (not is_hidden or author_id = (select auth.uid()))));
create policy group_posts_insert on public.group_posts for insert to authenticated
  with check (author_id = (select auth.uid()) and private.is_group_member(group_id)
              and (session_id is null or exists (select 1 from public.study_sessions s where s.id = session_id and s.group_id = group_posts.group_id)));
create policy group_posts_update on public.group_posts for update to authenticated
  using (author_id = (select auth.uid()) and not is_hidden and private.is_group_member(group_id))
  with check (author_id = (select auth.uid()));
create policy group_posts_delete on public.group_posts for delete to authenticated
  using (author_id = (select auth.uid()) or private.can_manage_group(group_id));

create policy group_comments_select on public.group_comments for select to authenticated
  using ((select private.is_admin()) or private.is_group_leader(group_id)
         or (private.is_group_member(group_id) and (not is_hidden or author_id = (select auth.uid()))));
create policy group_comments_insert on public.group_comments for insert to authenticated
  with check (author_id = (select auth.uid()) and private.is_group_member(group_id)
              and exists (select 1 from public.group_posts p where p.id = post_id and not p.is_hidden));
create policy group_comments_update on public.group_comments for update to authenticated
  using (author_id = (select auth.uid()) and not is_hidden) with check (author_id = (select auth.uid()));
create policy group_comments_delete on public.group_comments for delete to authenticated
  using (author_id = (select auth.uid()) or private.can_manage_group(group_id));

create policy group_reactions_select on public.group_reactions for select to authenticated
  using (exists (select 1 from public.group_posts p where p.id = post_id));
create policy group_reactions_insert on public.group_reactions for insert to authenticated
  with check (user_id = (select auth.uid())
              and exists (select 1 from public.group_posts p where p.id = post_id and not p.is_hidden and private.is_group_member(p.group_id)));
create policy group_reactions_delete on public.group_reactions for delete to authenticated using (user_id = (select auth.uid()));

-- Leadership: visible within the group (history is shared openly) and to administrators
create policy leadership_assignments_select on public.leadership_assignments for select to authenticated
  using (user_id = (select auth.uid()) or private.is_group_member(group_id) or (select private.is_admin()));
create policy leadership_eligibility_select on public.leadership_eligibility for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy leadership_eligibility_update on public.leadership_eligibility for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy study_sessions_select on public.study_sessions for select to authenticated
  using (private.is_group_member(group_id) or (select private.is_admin()));

-- Attendance: a member sees their own; leaders and the week's leader see the session
create policy group_attendance_select on public.group_attendance for select to authenticated
  using (user_id = (select auth.uid()) or private.can_manage_group(group_id)
         or exists (select 1 from public.study_sessions s where s.id = session_id and private.is_week_leader(s.group_id, s.week_start)));

-- Prayer requests: private = owner only. Group = active members of that group.
-- Administrators may see group-shared requests (for moderation) but never private ones.
create policy prayer_requests_select on public.prayer_requests for select to authenticated
  using (
    user_id = (select auth.uid())
    or (visibility = 'group' and private.is_group_member(group_id) and (not is_hidden or private.is_group_leader(group_id)))
    or (visibility = 'group' and (select private.is_admin()))
  );
create policy prayer_requests_owner_insert on public.prayer_requests for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy prayer_requests_owner_update on public.prayer_requests for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy prayer_requests_owner_delete on public.prayer_requests for delete to authenticated
  using (user_id = (select auth.uid()));

create policy prayer_interactions_select on public.prayer_interactions for select to authenticated
  using (exists (select 1 from public.prayer_requests r where r.id = request_id));
create policy prayer_interactions_insert on public.prayer_interactions for insert to authenticated
  with check (user_id = (select auth.uid()) and kind = 'encouragement'
              and exists (select 1 from public.prayer_requests r
                          where r.id = request_id and r.visibility = 'group' and not r.is_hidden
                            and private.is_group_member(r.group_id)));
create policy prayer_interactions_delete on public.prayer_interactions for delete to authenticated
  using (user_id = (select auth.uid()));

-- Notifications: owner only
create policy notifications_owner_select on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_owner_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notifications_owner_delete on public.notifications for delete to authenticated using (user_id = (select auth.uid()));
create policy notification_preferences_owner_select on public.notification_preferences for select to authenticated
  using (user_id = (select auth.uid()));
create policy notification_preferences_owner_update on public.notification_preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Moderation reports: reporter, the group's leader, administrators
create policy moderation_reports_select on public.moderation_reports for select to authenticated
  using (reporter_id = (select auth.uid()) or private.is_group_leader(group_id) or (select private.is_admin()));
