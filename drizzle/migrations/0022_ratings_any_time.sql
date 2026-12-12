-- Rate a client any time (owner's request, 12 Dec 2026), not only after a booking: one colour per
-- provider per number, changeable, and only for numbers that have texted her (so nobody can rate
-- random numbers red). Grey means "not sure" and doesn't count towards a colour.
CREATE TABLE public.client_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  phone text NOT NULL,
  colour text NOT NULL CHECK (colour IN ('green','orange','red','grey')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, phone)
);
ALTER TABLE public.client_ratings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own ratings" ON public.client_ratings FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "Rate numbers that texted you" ON public.client_ratings FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.clients c
       WHERE c.id = client_id AND c.user_id = (select auth.uid()) AND c.phone = client_ratings.phone
         AND NOT c.is_me
         AND EXISTS (SELECT 1 FROM public.messages m WHERE m.client_id = c.id AND m.direction = 'in')
    )
  );
CREATE POLICY "Change own ratings" ON public.client_ratings FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Remove own ratings" ON public.client_ratings FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.client_ratings TO service_role, authenticated;

-- Each provider's colour for each of her clients' numbers: their rating given any time, else
-- their latest booking rating. One per provider, so no one can stack ratings.
CREATE OR REPLACE FUNCTION public.provider_ratings(p_user uuid)
RETURNS TABLE (phone text, user_id uuid, colour text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH mine AS (SELECT DISTINCT phone FROM public.clients WHERE user_id = p_user)
  SELECT cr.phone, cr.user_id, cr.colour
    FROM public.client_ratings cr
   WHERE cr.phone IN (SELECT phone FROM mine)
  UNION ALL
  SELECT x.phone, x.user_id, x.rating FROM (
    SELECT DISTINCT ON (c.phone, b.user_id) c.phone, b.user_id, b.rating
      FROM public.bookings b
      JOIN public.clients c ON c.id = b.client_id
     WHERE c.phone IN (SELECT phone FROM mine)
       AND b.rating IS NOT NULL
     ORDER BY c.phone, b.user_id, b.rated_at DESC NULLS LAST, b.starts_at DESC
  ) x
   WHERE NOT EXISTS (
     SELECT 1 FROM public.client_ratings cr2 WHERE cr2.phone = x.phone AND cr2.user_id = x.user_id
   );
$$;
REVOKE EXECUTE ON FUNCTION public.provider_ratings(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provider_ratings(uuid) TO service_role;

-- How many providers gave each colour, for each of her clients' numbers. Counts only.
CREATE OR REPLACE FUNCTION public.rating_counts(p_user uuid)
RETURNS TABLE (phone text, green integer, orange integer, red integer, grey integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.phone,
    count(*) FILTER (WHERE r.colour = 'green')::int,
    count(*) FILTER (WHERE r.colour = 'orange')::int,
    count(*) FILTER (WHERE r.colour = 'red')::int,
    count(*) FILTER (WHERE r.colour = 'grey')::int
  FROM public.provider_ratings(p_user) r
  GROUP BY r.phone;
$$;
REVOKE EXECUTE ON FUNCTION public.rating_counts(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rating_counts(uuid) TO service_role;

-- The network colour's rating signals now come from one rating per provider, given any time or
-- after a booking. Booking history (attendance, and needing 3 bookings from 2 providers before a
-- colour shows) is unchanged.
CREATE OR REPLACE FUNCTION public.network_stats(p_user uuid)
RETURNS TABLE (phone text, bookings integer, providers integer, attended integer, no_shows integer, red_providers integer, orange_ratings integer, ratings integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH mine AS (SELECT DISTINCT phone FROM public.clients WHERE user_id = p_user),
  hist AS (
    SELECT c.phone,
      count(*)::int AS bookings,
      count(DISTINCT b.user_id)::int AS providers,
      count(*) FILTER (WHERE b.attendance = 'arrived')::int AS attended,
      count(*) FILTER (WHERE b.attendance = 'no_show')::int AS no_shows
    FROM public.bookings b
    JOIN public.clients c ON c.id = b.client_id
    WHERE c.phone IN (SELECT phone FROM mine)
      AND b.status IN ('booked','confirmed')
      AND b.starts_at <= now()
      AND b.starts_at > now() - interval '12 months'
    GROUP BY c.phone
  ),
  rated AS (
    SELECT r.phone,
      count(*) FILTER (WHERE r.colour = 'red')::int AS red_providers,
      count(*) FILTER (WHERE r.colour = 'orange')::int AS orange_ratings,
      count(*) FILTER (WHERE r.colour IN ('green','orange','red'))::int AS ratings
    FROM public.provider_ratings(p_user) r
    GROUP BY r.phone
  )
  SELECT m.phone,
    coalesce(h.bookings, 0), coalesce(h.providers, 0), coalesce(h.attended, 0), coalesce(h.no_shows, 0),
    coalesce(r.red_providers, 0), coalesce(r.orange_ratings, 0), coalesce(r.ratings, 0)
  FROM mine m
  LEFT JOIN hist h ON h.phone = m.phone
  LEFT JOIN rated r ON r.phone = m.phone
  WHERE h.phone IS NOT NULL OR r.phone IS NOT NULL;
$$;
REVOKE EXECUTE ON FUNCTION public.network_stats(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.network_stats(uuid) TO service_role;
