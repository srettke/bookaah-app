-- Each client is tagged with where she was working when they first texted (owner's request,
-- 12 Dec 2026: "Simon – Perth", "Fred – Melbourne" in Messages): that day's Calendar location (a
-- tour), else her home city. She can change it on the client. Group texts by place use it.

-- Her local date, from the state she's based in, else the zone saved from her phone, else Sydney.
CREATE OR REPLACE FUNCTION public.local_day(p_user uuid, p_at timestamptz)
RETURNS date LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT (p_at AT TIME ZONE coalesce(
    CASE p.home_state
      WHEN 'WA' THEN 'Australia/Perth'
      WHEN 'NT' THEN 'Australia/Darwin'
      WHEN 'SA' THEN 'Australia/Adelaide'
      WHEN 'QLD' THEN 'Australia/Brisbane'
      WHEN 'NSW' THEN 'Australia/Sydney'
      WHEN 'ACT' THEN 'Australia/Sydney'
      WHEN 'VIC' THEN 'Australia/Melbourne'
      WHEN 'TAS' THEN 'Australia/Hobart'
    END,
    (SELECT z.name FROM pg_timezone_names z WHERE z.name = nullif(p.time_zone, '') LIMIT 1),
    'Australia/Sydney'))::date
  FROM public.profiles p WHERE p.id = p_user;
$$;
REVOKE EXECUTE ON FUNCTION public.local_day(uuid, timestamptz) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.local_day(uuid, timestamptz) TO service_role;

-- Where she was working on a day: a Calendar location covering it, else her home city.
CREATE OR REPLACE FUNCTION public.working_place(p_user uuid, p_day date)
RETURNS text LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT coalesce(
    (SELECT left(trim(w.location), 60) FROM public.work_periods w
      WHERE w.user_id = p_user AND p_day BETWEEN w.start_date AND w.end_date
        AND trim(w.location) <> ''
      ORDER BY w.created_at DESC LIMIT 1),
    (SELECT left(trim(p.home_city), 60) FROM public.profiles p WHERE p.id = p_user),
    '');
$$;
REVOKE EXECUTE ON FUNCTION public.working_place(uuid, date) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.working_place(uuid, date) TO service_role;

CREATE OR REPLACE FUNCTION public.tag_client_location()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT NEW.is_me AND trim(NEW.location) = '' THEN
    NEW.location := public.working_place(NEW.user_id, public.local_day(NEW.user_id, now()));
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.tag_client_location() FROM public, anon, authenticated;

CREATE TRIGGER clients_tag_location
  BEFORE INSERT ON public.clients
  FOR EACH ROW EXECUTE FUNCTION public.tag_client_location();

-- Clients already saved without a place: where she was working the day they were added.
UPDATE public.clients c
   SET location = public.working_place(c.user_id, public.local_day(c.user_id, c.created_at))
 WHERE NOT c.is_me AND trim(c.location) = '';
