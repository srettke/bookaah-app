-- Moves your existing Bookaah number (0420 166 231) onto your account in the new app.
--
-- Run it ONCE in Supabase's SQL editor, AFTER you have signed up on the new app and
-- BEFORE you press "Finish and get my number" on the last setup step. If setup
-- finishes first, the app orders (and pays for) a second number.
--
-- It uses sam@rettke.com.au, the email on your old Bookaah account. If you signed up
-- on the new app with a different email, change it on the second-last line first.
--
-- The values were copied from the old app on 11 December 2026: 997 credits, the week
-- ending 17 December 2026 at 11:36 pm Perth time, and the number renewing on
-- 10 December 2027. If you have sent texts from the old app since, change 997 to the
-- credits it shows now. If that week has already ended, run new-week.sql afterwards.
--
-- It should show one row: your number, credits, week end and renew date.

UPDATE public.accounts
   SET bookaah_number   = '+61420166231',
       number_status    = 'active',
       number_error     = NULL,
       number_order_key = NULL,
       credits          = 997,
       period_ends_at   = '2026-12-17 15:36:29.896+00',
       number_renews_on = '2027-12-10'
 WHERE user_id = (SELECT id FROM auth.users WHERE email = 'sam@rettke.com.au')
RETURNING bookaah_number, credits, period_ends_at, number_renews_on;
