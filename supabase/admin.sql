-- =============================================================================
-- Ritrato ni Max — give an account editing rights
-- =============================================================================
-- 1. Supabase -> Authentication -> Users -> Add user -> Create new user.
--    Enter Max's email and a password, tick "Auto Confirm User".
-- 2. Put that email below, then run this in the SQL editor.
-- 3. Recommended: Authentication -> Sign In / Providers -> turn OFF
--    "Allow new users to sign up", so nobody else can make an account.
-- =============================================================================

insert into public.admins (user_id)
select id from auth.users where lower(email) = lower('PUT-MAX-EMAIL-HERE@example.com')
on conflict do nothing;

-- check: expect the email listed
select u.email from public.admins a join auth.users u on u.id = a.user_id;
