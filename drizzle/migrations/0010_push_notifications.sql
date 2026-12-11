-- Push notifications to the provider's phone, the red badge on the app icon, and what a
-- notification shows on a locked phone.

-- One row per phone or browser that has said yes to Bookaah's notifications.
CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE CHECK (endpoint LIKE 'https://%'),
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_sent_at timestamptz
);
CREATE INDEX push_subscriptions_user_idx ON public.push_subscriptions (user_id);
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own push subscriptions" ON public.push_subscriptions FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

-- Keys that only server code reads, such as the key that signs push notifications. It has no
-- policies, so the browser can never see a row.
CREATE TABLE public.server_keys (
  name text PRIMARY KEY,
  value jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.server_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.server_keys FROM anon, authenticated;

-- What a notification shows on a locked phone: 'private' (just "New text"), 'sender' (who it's
-- from) or 'full' (who it's from and what they said).
ALTER TABLE public.profiles
  ADD COLUMN notify_preview text NOT NULL DEFAULT 'private'
  CHECK (notify_preview IN ('private', 'sender', 'full'));

-- When the provider last opened each conversation. Client texts after it are unread. Everything
-- already there counts as read.
ALTER TABLE public.clients ADD COLUMN last_read_at timestamptz;
UPDATE public.clients SET last_read_at = now();

-- The number on the app icon: unread texts from clients (not blocked or spam) plus booking
-- requests still waiting for an OK. Runs with the caller's rights, so a provider only ever counts
-- her own rows.
CREATE OR REPLACE FUNCTION public.badge_count(p_user uuid DEFAULT auth.uid())
RETURNS integer LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT (
    SELECT count(*)
      FROM public.messages m
      JOIN public.clients c ON c.id = m.client_id
     WHERE m.user_id = p_user
       AND m.direction = 'in'
       AND NOT c.blocked
       AND NOT c.is_spam
       AND m.created_at > coalesce(c.last_read_at, '-infinity'::timestamptz)
  )::integer + (
    SELECT count(*)
      FROM public.bookings b
     WHERE b.user_id = p_user
       AND b.status = 'pending'
       AND b.ends_at > now()
  )::integer;
$$;
REVOKE EXECUTE ON FUNCTION public.badge_count(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.badge_count(uuid) TO authenticated, service_role;

-- Unread client texts per conversation, for the signed-in provider.
CREATE OR REPLACE FUNCTION public.unread_texts()
RETURNS TABLE (client_id uuid, unread integer) LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT m.client_id, count(*)::integer
    FROM public.messages m
    JOIN public.clients c ON c.id = m.client_id
   WHERE m.user_id = (select auth.uid())
     AND m.direction = 'in'
     AND NOT c.blocked
     AND NOT c.is_spam
     AND m.created_at > coalesce(c.last_read_at, '-infinity'::timestamptz)
   GROUP BY m.client_id;
$$;
REVOKE EXECUTE ON FUNCTION public.unread_texts() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.unread_texts() TO authenticated;

-- Marks one of the signed-in provider's conversations as read, by the database's clock.
CREATE OR REPLACE FUNCTION public.mark_read(p_client uuid)
RETURNS void LANGUAGE sql SET search_path = public AS $$
  UPDATE public.clients SET last_read_at = now()
   WHERE id = p_client AND user_id = (select auth.uid());
$$;
REVOKE EXECUTE ON FUNCTION public.mark_read(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.mark_read(uuid) TO authenticated;
