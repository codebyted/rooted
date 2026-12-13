-- Development only. Puts newbie@rooted.test back into the "not onboarded" state so the
-- onboarding end-to-end test (e2e/onboarding.spec.ts) can run again without a full re-seed.
with u as (select id from auth.users where email = 'newbie@rooted.test')
, del_m as (delete from public.group_memberships where user_id = (select id from u) returning 1)
, del_n as (delete from public.notifications where user_id = (select id from u) returning 1)
update public.profiles set onboarding_completed_at = null where id = (select id from u)
returning full_name, onboarding_completed_at;
