-- Removes the rows that tests/integration/write-paths.test.ts cannot delete
-- through the app's own permissions (members cannot delete study sessions or
-- moderation reports, and the app has no delete for studies or plans).
-- Every such row carries the marker "[integration]".
--
-- Run with service-level access (SQL editor or psql) after the integration tests.
-- Audit log entries are intentionally kept: the audit log is append-only.

begin;

delete from public.group_attendance
where session_id in (select id from public.study_sessions where topic like '[integration]%');
delete from public.study_sessions where topic like '[integration]%';

delete from public.moderation_reports where reason like '[integration]%';

delete from public.bible_studies where title like '[integration]%' and status = 'draft';
delete from public.reading_plans where title like '[integration]%' and status = 'draft';

-- Safety net in case a test failed half way.
delete from public.prayer_requests where title like '[integration]%';
delete from public.group_posts where body like '[integration]%';
delete from public.user_habits where name like '[integration]%';
delete from public.saved_verses where note like '[integration]%';
delete from public.daily_verses where theme = '[integration]';

-- Notifications the tests caused for other members (announcements fan out to the
-- whole group, so the test accounts cannot delete them all themselves).
delete from public.notifications where title like '%[integration]%' or body like '%[integration]%';

-- Test devices from tests/integration/delivery.test.ts and e2e/notifications.spec.ts.
delete from public.push_subscriptions
where endpoint like 'https://fcm.googleapis.com/fcm/send/integration-%'
   or endpoint like 'https://fcm.googleapis.com/fcm/send/e2e-%';

commit;
