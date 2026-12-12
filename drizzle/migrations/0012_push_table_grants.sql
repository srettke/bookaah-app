-- The push tables from 0010 were made without table privileges: this Supabase project no longer
-- gives new tables any by default. The server couldn't read or make the notification key, or save
-- a phone, so turning notifications on always failed. Row-level security still limits the browser
-- to its own push subscriptions, and server_keys stays server-only (no browser role, no policies).
GRANT SELECT, INSERT, UPDATE, DELETE ON public.server_keys TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO service_role, authenticated;
