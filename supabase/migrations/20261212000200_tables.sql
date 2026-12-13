-- Rooted · 0200 · Tables, constraints and indexes.
-- Row Level Security, grants and policies are defined in 0500_security.sql.

------------------------------------------------------------------------------
-- Identity & preferences
------------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 500),
  bio text check (bio is null or char_length(bio) <= 500),
  status public.account_status not null default 'active',
  onboarding_completed_at timestamptz,
  last_active_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 64),
  spiritual_goals text[] not null default '{}' check (cardinality(spiritual_goals) <= 12),
  study_interests text[] not null default '{}' check (cardinality(study_interests) <= 20),
  reading_time time,
  prayer_time time,
  preferred_translation text not null default 'BSB',
  leaderboard_opt_in boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null,
  granted_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);
create index user_roles_role_idx on public.user_roles (role);

create table public.app_settings (
  key text primary key check (key ~ '^[a-z_]+$'),
  value jsonb not null,
  description text not null default '',
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);
create index audit_logs_actor_idx on public.audit_logs (actor_id);

------------------------------------------------------------------------------
-- Bible content
------------------------------------------------------------------------------
create table public.bible_translations (
  id text primary key check (id ~ '^[A-Z0-9]{2,10}$'),
  name text not null,
  language text not null default 'en',
  license text not null,
  source_url text,
  attribution text,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index bible_translations_one_default on public.bible_translations (is_default) where is_default;

alter table public.user_preferences
  add constraint user_preferences_translation_fk
  foreign key (preferred_translation) references public.bible_translations (id) on update cascade;

create table public.bible_books (
  id smallint primary key check (id between 1 and 66),
  name text not null unique,
  slug text not null unique,
  abbreviation text not null,
  testament text not null check (testament in ('OT', 'NT')),
  chapter_count smallint not null check (chapter_count > 0)
);

create table public.bible_verses (
  translation_id text not null references public.bible_translations (id) on delete cascade,
  book_id smallint not null references public.bible_books (id),
  chapter smallint not null check (chapter > 0),
  verse smallint not null check (verse > 0),
  text text not null,
  search tsvector generated always as (to_tsvector('english', text)) stored,
  primary key (translation_id, book_id, chapter, verse)
);
create index bible_verses_search_idx on public.bible_verses using gin (search);

create table public.daily_verses (
  id smallint generated always as identity primary key,
  book_id smallint not null references public.bible_books (id),
  chapter smallint not null check (chapter > 0),
  verse_start smallint not null check (verse_start > 0),
  verse_end smallint not null check (verse_end >= verse_start),
  theme text not null default ''
);

create table public.reading_plans (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  summary text not null default '' check (char_length(summary) <= 300),
  description text not null default '' check (char_length(description) <= 4000),
  category text not null default '' check (char_length(category) <= 60),
  status public.content_status not null default 'draft',
  published_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index reading_plans_status_idx on public.reading_plans (status);

create table public.reading_plan_days (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.reading_plans (id) on delete cascade,
  day_number smallint not null check (day_number between 1 and 400),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  book_id smallint not null references public.bible_books (id),
  chapter_start smallint not null check (chapter_start > 0),
  verse_start smallint check (verse_start > 0),
  chapter_end smallint check (chapter_end > 0),
  verse_end smallint check (verse_end > 0),
  reflection_prompt text not null default '' check (char_length(reflection_prompt) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (plan_id, day_number),
  check (chapter_end is null or chapter_end >= chapter_start)
);
create index reading_plan_days_book_idx on public.reading_plan_days (book_id);

create table public.user_reading_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  plan_id uuid not null references public.reading_plans (id) on delete cascade,
  status public.plan_enrollment_status not null default 'active',
  started_at timestamptz not null default now(),
  paused_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (user_id, plan_id)
);
create index user_reading_plans_plan_idx on public.user_reading_plans (plan_id);

create table public.reading_plan_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  plan_day_id uuid not null references public.reading_plan_days (id) on delete cascade,
  plan_id uuid not null references public.reading_plans (id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, plan_day_id)
);
create index reading_plan_progress_plan_idx on public.reading_plan_progress (user_id, plan_id);
create index reading_plan_progress_day_idx on public.reading_plan_progress (plan_day_id);

create table public.bible_studies (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  theme text not null default '' check (char_length(theme) <= 120),
  topic text not null default '' check (char_length(topic) <= 120),
  book_id smallint not null references public.bible_books (id),
  chapter_start smallint not null check (chapter_start > 0),
  verse_start smallint check (verse_start > 0),
  chapter_end smallint check (chapter_end > 0),
  verse_end smallint check (verse_end > 0),
  introduction text not null default '' check (char_length(introduction) <= 6000),
  key_verse text not null default '' check (char_length(key_verse) <= 300),
  study_date date unique,
  position integer not null default 0,
  status public.content_status not null default 'draft',
  published_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (chapter_end is null or chapter_end >= chapter_start)
);
create index bible_studies_status_idx on public.bible_studies (status, position);
create index bible_studies_book_idx on public.bible_studies (book_id);

create table public.bible_study_questions (
  id uuid primary key default gen_random_uuid(),
  study_id uuid not null references public.bible_studies (id) on delete cascade,
  position smallint not null default 0,
  question text not null check (char_length(btrim(question)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index bible_study_questions_study_idx on public.bible_study_questions (study_id, position);

create table public.study_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  study_id uuid not null references public.bible_studies (id) on delete cascade,
  answers jsonb not null default '{}' check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) < 60000),
  reflection text not null default '' check (char_length(reflection) <= 10000),
  application text not null default '' check (char_length(application) <= 5000),
  key_verse text not null default '' check (char_length(key_verse) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, study_id)
);
create index study_notes_study_idx on public.study_notes (study_id);

create table public.bible_study_completions (
  user_id uuid not null references public.profiles (id) on delete cascade,
  study_id uuid not null references public.bible_studies (id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, study_id)
);
create index bible_study_completions_study_idx on public.bible_study_completions (study_id);
create index bible_study_completions_date_idx on public.bible_study_completions (completed_at);

create table public.saved_verses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  translation_id text not null references public.bible_translations (id),
  book_id smallint not null references public.bible_books (id),
  chapter smallint not null check (chapter > 0),
  verse_start smallint not null check (verse_start > 0),
  verse_end smallint not null,
  text_snapshot text not null check (char_length(text_snapshot) between 1 and 4000),
  note text not null default '' check (char_length(note) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (verse_end >= verse_start),
  unique (user_id, translation_id, book_id, chapter, verse_start, verse_end)
);
create index saved_verses_user_idx on public.saved_verses (user_id, created_at desc);
create index saved_verses_book_idx on public.saved_verses (book_id);
create index saved_verses_translation_idx on public.saved_verses (translation_id);

------------------------------------------------------------------------------
-- Points & achievements (point_rules precedes habits: habits reference rules)
------------------------------------------------------------------------------
create table public.point_rules (
  key text primary key check (key ~ '^[a-z_]+$'),
  label text not null check (char_length(label) between 1 and 80),
  description text not null default '' check (char_length(description) <= 300),
  points smallint not null check (points between 0 and 500),
  is_active boolean not null default true,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.points_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  rule_key text not null references public.point_rules (key),
  points smallint not null check (points >= 0),
  activity_date date not null,
  source_type text not null,
  source_id text,
  created_at timestamptz not null default now(),
  reversed_at timestamptz,
  reversal_reason text
);
-- One live award per user, activity and day. Reversed rows stay for auditing.
create unique index points_ledger_once_per_day
  on public.points_ledger (user_id, rule_key, activity_date) where reversed_at is null;
create index points_ledger_user_date_idx on public.points_ledger (user_id, activity_date);
create index points_ledger_date_idx on public.points_ledger (activity_date);
create index points_ledger_rule_idx on public.points_ledger (rule_key);

create table public.achievements (
  key text primary key check (key ~ '^[a-z_0-9]+$'),
  name text not null,
  description text not null,
  icon text not null default 'award',
  criteria text not null check (criteria in (
    'study_completions', 'participation_streak', 'journal_days', 'memorization_days',
    'group_study_attendance', 'plan_completions'
  )),
  threshold integer not null check (threshold > 0),
  position smallint not null default 0
);

create table public.user_achievements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  achievement_key text not null references public.achievements (key) on delete cascade,
  awarded_at timestamptz not null default now(),
  primary key (user_id, achievement_key)
);
create index user_achievements_key_idx on public.user_achievements (achievement_key);

------------------------------------------------------------------------------
-- Habits
------------------------------------------------------------------------------
create table public.habit_definitions (
  key text primary key check (key ~ '^[a-z_]+$'),
  name text not null,
  description text not null,
  icon text not null,
  point_rule_key text references public.point_rules (key) on delete set null,
  default_position smallint not null default 0
);
create index habit_definitions_rule_idx on public.habit_definitions (point_rule_key);

create table public.user_habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  definition_key text references public.habit_definitions (key) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 300),
  icon text not null default 'sparkles' check (char_length(icon) <= 40),
  daily_target smallint not null default 1 check (daily_target between 1 and 20),
  weekly_goal smallint not null default 7 check (weekly_goal between 1 and 7),
  reminder_time time,
  position smallint not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, definition_key)
);
create index user_habits_user_idx on public.user_habits (user_id, position);
create index user_habits_definition_idx on public.user_habits (definition_key);

create table public.habit_completions (
  id uuid primary key default gen_random_uuid(),
  user_habit_id uuid not null references public.user_habits (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  completed_on date not null,
  count smallint not null default 1 check (count between 1 and 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_habit_id, completed_on)
);
create index habit_completions_user_date_idx on public.habit_completions (user_id, completed_on);
create index habit_completions_date_idx on public.habit_completions (completed_on);

------------------------------------------------------------------------------
-- Journal (owner-only; no administrative access path exists)
------------------------------------------------------------------------------
create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  content text not null default '' check (char_length(content) <= 50000),
  category public.journal_category not null default 'daily_reflection',
  scripture_reference text check (scripture_reference is null or char_length(scripture_reference) <= 120),
  answered_at timestamptz,
  search tsvector generated always as (
    to_tsvector('english', coalesce(title, '') || ' ' || coalesce(content, ''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index journal_entries_user_idx on public.journal_entries (user_id, created_at desc);
create index journal_entries_user_category_idx on public.journal_entries (user_id, category);
create index journal_entries_search_idx on public.journal_entries using gin (search);

------------------------------------------------------------------------------
-- Groups & community
------------------------------------------------------------------------------
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 1000),
  leader_id uuid references public.profiles (id) on delete set null,
  status public.group_status not null default 'active',
  meeting_day smallint check (meeting_day between 1 and 7), -- ISO weekday, 1 = Monday
  meeting_time time,
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 64),
  meeting_location text not null default '' check (char_length(meeting_location) <= 200),
  capacity smallint check (capacity is null or capacity between 2 and 500),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);
create unique index groups_active_name_idx on public.groups (lower(name)) where status = 'active';
create index groups_leader_idx on public.groups (leader_id);
create index groups_created_by_idx on public.groups (created_by);

create table public.group_memberships (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  method text not null default 'auto' check (method in ('auto', 'manual', 'rebalance')),
  assigned_by uuid references public.profiles (id) on delete set null,
  check (left_at is null or left_at >= joined_at)
);
-- A person belongs to at most one group at a time.
create unique index group_memberships_one_active on public.group_memberships (user_id) where left_at is null;
create index group_memberships_group_active_idx on public.group_memberships (group_id) where left_at is null;
create index group_memberships_group_idx on public.group_memberships (group_id);
create index group_memberships_assigned_by_idx on public.group_memberships (assigned_by);

create table public.group_announcements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  author_id uuid default auth.uid() references public.profiles (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  is_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index group_announcements_group_idx on public.group_announcements (group_id, created_at desc);
create index group_announcements_author_idx on public.group_announcements (author_id);

create table public.leadership_eligibility (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  opted_out boolean not null default false,
  unavailable_until date,
  admin_excluded boolean not null default false,
  note text check (note is null or char_length(note) <= 300),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
create index leadership_eligibility_updated_by_idx on public.leadership_eligibility (updated_by);

-- Assignment rows are the leadership history: they are never deleted, only moved between statuses.
create table public.leadership_assignments (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  status public.leadership_status not null default 'scheduled',
  method text not null default 'rotation' check (method in ('rotation', 'override', 'replacement')),
  assigned_by uuid references public.profiles (id) on delete set null,
  override_reason text check (override_reason is null or char_length(override_reason) <= 500),
  response_reason text check (response_reason is null or char_length(response_reason) <= 500),
  responded_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Exactly one live leader per group per week.
create unique index leadership_one_live_per_week
  on public.leadership_assignments (group_id, week_start)
  where status in ('scheduled', 'accepted', 'completed');
create index leadership_assignments_user_idx on public.leadership_assignments (user_id, week_start desc);
create index leadership_assignments_group_idx on public.leadership_assignments (group_id, week_start desc);
create index leadership_assignments_assigned_by_idx on public.leadership_assignments (assigned_by);

create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  session_type public.session_type not null default 'bible_study',
  topic text not null default '' check (char_length(topic) <= 160),
  scripture_reference text not null default '' check (char_length(scripture_reference) <= 200),
  study_id uuid references public.bible_studies (id) on delete set null,
  questions text[] not null default '{}' check (cardinality(questions) <= 20),
  discussion_notes text not null default '' check (char_length(discussion_notes) <= 10000),
  summary text not null default '' check (char_length(summary) <= 10000),
  scheduled_at timestamptz,
  status public.session_status not null default 'planned',
  completed_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (group_id, week_start, session_type)
);
create index study_sessions_study_idx on public.study_sessions (study_id);
create index study_sessions_created_by_idx on public.study_sessions (created_by);

create table public.group_attendance (
  session_id uuid not null references public.study_sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  status public.attendance_status not null,
  recorded_by uuid references public.profiles (id) on delete set null,
  recorded_at timestamptz not null default now(),
  primary key (session_id, user_id)
);
create index group_attendance_user_idx on public.group_attendance (user_id);
create index group_attendance_group_idx on public.group_attendance (group_id);
create index group_attendance_recorded_by_idx on public.group_attendance (recorded_by);

create table public.group_posts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  session_id uuid references public.study_sessions (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 5000),
  is_hidden boolean not null default false,
  hidden_by uuid references public.profiles (id) on delete set null,
  hidden_reason text check (hidden_reason is null or char_length(hidden_reason) <= 500),
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index group_posts_group_idx on public.group_posts (group_id, created_at desc);
create index group_posts_author_idx on public.group_posts (author_id);
create index group_posts_session_idx on public.group_posts (session_id);
create index group_posts_hidden_by_idx on public.group_posts (hidden_by);

create table public.group_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.group_posts (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  is_hidden boolean not null default false,
  hidden_by uuid references public.profiles (id) on delete set null,
  hidden_reason text check (hidden_reason is null or char_length(hidden_reason) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index group_comments_post_idx on public.group_comments (post_id, created_at);
create index group_comments_group_idx on public.group_comments (group_id);
create index group_comments_author_idx on public.group_comments (author_id);
create index group_comments_hidden_by_idx on public.group_comments (hidden_by);

create table public.group_reactions (
  post_id uuid not null references public.group_posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reaction text not null check (reaction in ('amen', 'heart', 'praying')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id, reaction)
);
create index group_reactions_user_idx on public.group_reactions (user_id);

------------------------------------------------------------------------------
-- Prayer
------------------------------------------------------------------------------
create table public.prayer_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  group_id uuid references public.groups (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  details text not null default '' check (char_length(details) <= 4000),
  category text not null default 'general' check (category in (
    'general', 'health', 'family', 'work', 'spiritual_growth', 'guidance', 'thanksgiving', 'other'
  )),
  visibility public.prayer_visibility not null default 'private',
  status public.prayer_status not null default 'active',
  remind boolean not null default false,
  answered_at timestamptz,
  answer_reflection text not null default '' check (char_length(answer_reflection) <= 4000),
  is_hidden boolean not null default false,
  hidden_by uuid references public.profiles (id) on delete set null,
  hidden_reason text check (hidden_reason is null or char_length(hidden_reason) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index prayer_requests_user_idx on public.prayer_requests (user_id, created_at desc);
create index prayer_requests_group_idx on public.prayer_requests (group_id, created_at desc) where visibility = 'group';
create index prayer_requests_hidden_by_idx on public.prayer_requests (hidden_by);

create table public.prayer_interactions (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.prayer_requests (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('praying', 'encouragement')),
  message text check (message is null or char_length(btrim(message)) between 1 and 1000),
  created_at timestamptz not null default now(),
  check ((kind = 'praying' and message is null) or (kind = 'encouragement' and message is not null))
);
create unique index prayer_interactions_one_praying
  on public.prayer_interactions (request_id, user_id) where kind = 'praying';
create index prayer_interactions_request_idx on public.prayer_interactions (request_id, created_at);
create index prayer_interactions_user_idx on public.prayer_interactions (user_id);

------------------------------------------------------------------------------
-- Notifications
------------------------------------------------------------------------------
create table public.notification_preferences (
  user_id uuid not null references public.profiles (id) on delete cascade,
  category public.notification_category not null,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, category)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  category public.notification_category not null,
  title text not null check (char_length(title) between 1 and 160),
  body text not null default '' check (char_length(body) <= 1000),
  link text check (link is null or (link ~ '^/[^/]' and char_length(link) <= 300)),
  dedupe_key text check (dedupe_key is null or char_length(dedupe_key) <= 200),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index notifications_dedupe_idx on public.notifications (user_id, dedupe_key) where dedupe_key is not null;
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

------------------------------------------------------------------------------
-- Moderation
------------------------------------------------------------------------------
create table public.moderation_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  group_id uuid references public.groups (id) on delete cascade,
  target_type public.report_target not null,
  target_id uuid not null,
  reason text not null check (char_length(btrim(reason)) between 3 and 1000),
  status public.report_status not null default 'open',
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  resolution_note text check (resolution_note is null or char_length(resolution_note) <= 1000),
  created_at timestamptz not null default now()
);
create unique index moderation_reports_open_once
  on public.moderation_reports (reporter_id, target_type, target_id) where status = 'open';
create index moderation_reports_status_idx on public.moderation_reports (status, created_at desc);
create index moderation_reports_group_idx on public.moderation_reports (group_id);
create index moderation_reports_resolved_by_idx on public.moderation_reports (resolved_by);

------------------------------------------------------------------------------
-- updated_at maintenance
------------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'user_preferences', 'app_settings', 'reading_plans', 'reading_plan_days',
    'user_reading_plans', 'bible_studies', 'study_notes', 'saved_verses', 'point_rules',
    'user_habits', 'habit_completions', 'journal_entries', 'groups', 'group_announcements',
    'leadership_eligibility', 'leadership_assignments', 'study_sessions', 'group_posts',
    'group_comments', 'prayer_requests', 'notification_preferences'
  ] loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.touch_updated_at()',
      t || '_touch_updated_at', t
    );
  end loop;
end;
$$;
