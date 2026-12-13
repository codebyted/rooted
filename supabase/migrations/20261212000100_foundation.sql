-- Rooted · 0100 · Foundation: extensions, schemas, enums, shared trigger helpers.

create extension if not exists pg_trgm with schema extensions;
create extension if not exists pg_cron;

-- Internal functions live in `private`, which PostgREST does not expose.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;
alter default privileges in schema private revoke execute on functions from public;

create type public.app_role as enum ('member', 'group_leader', 'admin');
create type public.account_status as enum ('active', 'suspended');
create type public.content_status as enum ('draft', 'published', 'archived');
create type public.journal_category as enum (
  'daily_reflection', 'prayer', 'bible_study_notes', 'gratitude', 'testimony', 'lessons_learned', 'personal'
);
create type public.prayer_visibility as enum ('private', 'group');
create type public.prayer_status as enum ('active', 'answered', 'archived');
create type public.group_status as enum ('active', 'archived');
create type public.leadership_status as enum (
  'scheduled', 'accepted', 'declined', 'replacement_requested', 'completed', 'missed', 'overridden', 'cancelled'
);
create type public.session_status as enum ('planned', 'completed', 'cancelled');
create type public.session_type as enum ('bible_study', 'prayer_meeting');
create type public.attendance_status as enum ('present', 'absent', 'excused');
create type public.notification_category as enum (
  'daily_reading', 'prayer_reminder', 'habit_reminder', 'new_content', 'group_meeting',
  'leadership', 'announcement', 'prayer_update', 'achievement', 'system'
);
create type public.report_status as enum ('open', 'actioned', 'dismissed');
create type public.report_target as enum ('post', 'comment', 'prayer_request');
create type public.plan_enrollment_status as enum ('active', 'paused', 'completed');

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
