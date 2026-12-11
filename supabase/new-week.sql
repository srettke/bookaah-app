-- Starts a new Bookaah week for one account: 1,000 credits for the next 7 days.
--
-- Use it while payments and top-ups aren't switched on in the app: when a week ends,
-- texts stop with "Not sent: your week has ended" until a new week starts.
--
-- Run it in Supabase's SQL editor. It uses sam@rettke.com.au; change the email on the
-- second-last line to start a week for someone else.
--
-- It should show one row: the new credits and when the week ends (in UTC).

UPDATE public.accounts
   SET credits        = 1000,
       period_ends_at = now() + interval '7 days'
 WHERE user_id = (SELECT id FROM auth.users WHERE email = 'sam@rettke.com.au')
RETURNING credits, period_ends_at;
