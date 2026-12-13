# Database design

Postgres on Supabase. The schema lives in `supabase/migrations/` and is applied in filename order:

| Migration | Contents |
| --- | --- |
| `0100_foundation` | Extensions, the `private` schema, enums |
| `0200_tables` | All tables, constraints and indexes |
| `0300_internals` | `private.*` helpers: permissions, time, points, allocation, rotation, audit, notifications |
| `0400_rpc` | `public.*` functions callable through the API |
| `0500_security` | RLS policies, column-level grants, triggers |
| `0600_reference_data` | Bible books, translations, point rules, achievements, habit definitions, settings |
| `0700_starter_content` | Original studies, reading plans and verse-of-the-day list |
| `0800_storage_cron` | `avatars` bucket and its policies; pg_cron jobs |
| `0900_fk_indexes` | Indexes for every foreign key |
| `1000_timezone_check_grant` | Lets the timezone validation trigger run for signed-in users |
| `1100_avatar_url_check` | Restricts `profiles.avatar_url` to the member's own avatar folder |
| `1200_email_push_delivery` | pg_net; email and push choices per category; push devices; the delivery queue, worker functions and every-minute cron job |
| `1300_delivery_grants` | Narrows the default grants Supabase gives new tables and functions: members may only read and delete their own devices |

## Entity relationship diagram

```mermaid
erDiagram
  auth_users ||--|| profiles : "has"
  profiles ||--|| user_preferences : "has"
  profiles ||--o{ user_roles : "holds"
  profiles ||--o{ notification_preferences : "sets"
  profiles ||--o{ notifications : "receives"
  profiles ||--o{ push_subscriptions : "registers"
  notifications ||--o{ notification_deliveries : "sent as"
  profiles ||--o| leadership_eligibility : "has"

  bible_translations ||--o{ bible_verses : "contains"
  bible_books ||--o{ bible_verses : "contains"
  bible_books ||--o{ bible_studies : "passage of"
  bible_studies ||--o{ bible_study_questions : "asks"
  bible_studies ||--o{ study_notes : "answered in"
  bible_studies ||--o{ bible_study_completions : "completed by"
  profiles ||--o{ study_notes : "writes"
  profiles ||--o{ saved_verses : "saves"
  reading_plans ||--o{ reading_plan_days : "has"
  reading_plans ||--o{ user_reading_plans : "enrolled in"
  reading_plan_days ||--o{ reading_plan_progress : "completed in"
  profiles ||--o{ user_reading_plans : "follows"

  habit_definitions ||--o{ user_habits : "template for"
  profiles ||--o{ user_habits : "tracks"
  user_habits ||--o{ habit_completions : "logged as"
  profiles ||--o{ journal_entries : "writes (owner only)"

  point_rules ||--o{ points_ledger : "awards"
  profiles ||--o{ points_ledger : "earns"
  achievements ||--o{ user_achievements : "earned as"
  profiles ||--o{ user_achievements : "earns"

  groups ||--o{ group_memberships : "has"
  profiles ||--o{ group_memberships : "joins"
  groups ||--o{ leadership_assignments : "rotates"
  profiles ||--o{ leadership_assignments : "leads"
  groups ||--o{ study_sessions : "meets in"
  study_sessions ||--o{ group_attendance : "records"
  groups ||--o{ group_posts : "discusses"
  group_posts ||--o{ group_comments : "has"
  group_posts ||--o{ group_reactions : "has"
  groups ||--o{ group_announcements : "announces"
  groups ||--o{ moderation_reports : "reviews"

  profiles ||--o{ prayer_requests : "asks"
  groups ||--o{ prayer_requests : "shared with"
  prayer_requests ||--o{ prayer_interactions : "receives"

  profiles ||--o{ audit_logs : "acts in"
```

## Tables by area

**People.**
- `profiles`: name, bio, avatar, status (`active` or `suspended`), onboarding time, last active.
- `user_roles`: `member`, `group_leader`, `admin`.
- `user_preferences`: timezone, reminder times, translation, interests, goals, leaderboard opt-in.
- `notification_preferences`: one row per category. `enabled` (in the app, and the master switch), `email_enabled` (default off) and `push_enabled` (default on, used once a device is registered).
- `notifications`: unique `dedupe_key` per user.
- `push_subscriptions`: one row per device. The endpoint is unique and must be `https` on a known push service. The `p256dh` and `auth` keys are format-checked. At most ten per member.
- `leadership_eligibility`: opted out, unavailable until, excluded by an administrator.

A trigger on `auth.users` creates the profile, preferences, member role, notification
preferences and the seven built-in habits.

**Scripture and study.**
- Scripture text: `bible_translations`, `bible_books` (66) and `bible_verses`.
- Studies: `bible_studies`, `bible_study_questions`, `study_notes` and `bible_study_completions`.
- Saved passages: `saved_verses`, which keeps a text snapshot.
- Reading plans: `reading_plans`, `reading_plan_days`, `user_reading_plans` and `reading_plan_progress`.
- `daily_verses`: the verse-of-the-day rotation.

**Habits and journal.**
- `habit_definitions`: the seven built-ins.
- `user_habits`: up to 30 per member.
- `habit_completions`: one row per habit per day, with a count.
- `journal_entries`.

**Participation.**
- `point_rules`: editable by administrators.
- `points_ledger`: append-only, with `reversed_at` for corrections and at most one live award per user, rule and day.
- `achievements` and `user_achievements`.

**Groups.**
- `groups`: name unique among active groups, capacity, timezone, meeting day and time, leader.
- `group_memberships`: history kept through `left_at`, with at most one open membership per person.
- `leadership_assignments`: at most one live assignment per group per week.
- `study_sessions`: unique per group, week and type.
- `group_attendance`.
- Discussion: `group_posts`, `group_comments` and `group_reactions`.
- `group_announcements` and `moderation_reports`.

**Prayer.**
- `prayer_requests`: visibility `private` or `group`. For group requests, the group is copied from the author's current group.
- `prayer_interactions`: `praying` or `encouragement`.

**Operations.**
- `app_settings`: `leaderboards_enabled`, `auto_allocation_enabled`.
- `audit_logs`: append-only, readable only by administrators.
- `private.notification_deliveries`: one row per notification and channel (`email` or `push`). Status is `pending`, `sending`, `sent`, `failed` or `skipped`. Also holds attempts, next attempt time and last error. Not exposed by the API.
- `private.delivery_config`: a single row holding the SHA-256 of the worker secret and the delivery route URL.

## Enumerations

| Enum | Values |
| --- | --- |
| `app_role` | member, group_leader, admin |
| `account_status` | active, suspended |
| `content_status` | draft, published, archived |
| `journal_category` | daily_reflection, prayer, bible_study_notes, gratitude, testimony, lessons_learned, personal |
| `prayer_visibility` | private, group |
| `prayer_status` | active, answered, archived |
| `group_status` | active, archived |
| `leadership_status` | scheduled, accepted, declined, replacement_requested, completed, missed, overridden, cancelled |
| `session_status` | planned, completed, cancelled |
| `session_type` | bible_study, prayer_meeting |
| `attendance_status` | present, absent, excused |
| `notification_category` | daily_reading, prayer_reminder, habit_reminder, new_content, group_meeting, leadership, announcement, prayer_update, achievement, system |
| `report_status` | open, actioned, dismissed |
| `report_target` | post, comment, prayer_request |
| `plan_enrollment_status` | active, paused, completed |
| `private.delivery_channel` | email, push |
| `private.delivery_status` | pending, sending, sent, failed, skipped |

## Functions

**`public` (callable through the API by signed-in users; all `SECURITY DEFINER`, all check the caller).**
- Account: `complete_onboarding`, `request_group_allocation`, `delete_my_account`, `touch_last_active`.
- Study: `complete_bible_study`, `manage_reading_plan`, `set_plan_day_complete`, `set_habit_progress`.
- Community: `toggle_prayer_support`, `respond_leadership_assignment`, `save_study_session`, `record_attendance`, `complete_study_session`, `update_group_details`.
- Moderation: `report_content`, `moderate_content`, `resolve_report`.
- Read models: `get_my_progress`, `get_group_leaderboard`, `get_group_analytics`.
- Devices: `register_push_subscription` (validates the endpoint and keys, moves an endpoint to its new owner, keeps ten devices).
- Administration (each starts with `private.require_admin()`):
  - Users: `admin_list_users`, `admin_get_user_overview`, `admin_get_analytics`, `admin_set_user_status`, `admin_set_user_role`, `admin_set_leadership_exclusion`.
  - Groups: `admin_move_member`, `admin_remove_member`, `admin_set_group_leader`, `admin_archive_group`, `admin_rebalance_groups`, `admin_allocate_unassigned`.
  - Rotation: `admin_override_leader`, `admin_run_leadership_rotation`.
  - Content: `admin_save_study_questions`, `admin_import_bible_verses`.

**`public`, for the delivery worker only (anonymous role, each requires the worker secret).**
- `claim_notification_deliveries(secret, limit)`: locks and returns due deliveries with what is needed to send them (the email address for email, the devices for push). It skips anything older than 12 hours, switched off since queuing, or for a suspended member.
- `complete_notification_deliveries(secret, results)`: records outcomes, schedules retries (three attempts), deletes devices reported gone.
- `unsubscribe_email_category(secret, user, category)`: turns email off for one category, for the one-click unsubscribe link.

**`private` (not exposed by the API).**
- Permission helpers used by RLS policies. These are the only ones signed-in users may execute:
  `is_admin`, `active_group_id`, `is_group_member`, `is_group_leader`, `can_manage_group`, `shares_group`, `is_week_leader`, `can_lead_session`, `is_valid_timezone`.
- Everything else runs only inside other functions or cron:
  - Allocation and rotation: `allocate_user`, `move_member`, `rebalance_groups`, `rotate_group_leader`, `run_leadership_rotation`.
  - Participation: `award_points`, `reverse_points`, `check_achievements`, `participation_streak`.
  - Notifications and audit: `notify`, `dispatch_reminders`, `audit`.
  - Delivery: `queue_notification_deliveries` (trigger), `require_worker`, `configure_delivery`, `trigger_delivery` (cron).
  - Time: `week_start_of`, `user_today`.
  - Setup: `grant_admin_by_email`.

## Scheduled jobs (pg_cron)

| Job | Schedule | Function |
| --- | --- | --- |
| `rooted-leadership-rotation` | `7 * * * *` (hourly) | `private.run_leadership_rotation()`: this week and next, in each group's timezone |
| `rooted-reminders` | `*/15 * * * *` | `private.dispatch_reminders()`: reading, prayer and habit reminders at local time |
| `rooted-deliver-notifications` | `* * * * *` | `private.trigger_delivery()`: when an email or push is due and a delivery URL is configured, POSTs to it through pg_net |

## Storage

Bucket `avatars`:
- Public read.
- 2 MB limit; JPEG, PNG or WebP only.
- Members may write only inside a folder named with their own user id.

## Key invariants (enforced by the database)

- One open group membership per person. Group capacity is respected under concurrency (advisory lock).
- One live leadership assignment per group per week. Week starts are Mondays.
- Points can be written only by internal functions. A member earns each rule at most once per day.
- Timezones must be real IANA names (trigger on `user_preferences` and `groups`).
- `avatar_url` must point into the member's own avatar folder.
- A push endpoint must be `https` on Google FCM, Mozilla, Apple or Microsoft WNS. Each notification is delivered at most once per channel.
- Journal entries and private prayer requests are readable only by their owner (see [SECURITY.md](SECURITY.md)).
