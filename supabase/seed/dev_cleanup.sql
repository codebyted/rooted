-- Rooted · Remove all development seed data (rooted.test accounts, the two dev groups and
-- groups created by the end-to-end tests). Run this before inviting real members to a
-- project that was seeded for development.
delete from auth.users where email like '%@rooted.test';
delete from public.groups where name in ('Cornerstone', 'Living Water') or name like 'E2E e2e-%';
