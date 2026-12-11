
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  primary_mobile text NOT NULL DEFAULT '',
  working_name text NOT NULL DEFAULT '',
  assistant_name text NOT NULL DEFAULT '',
  tone_mode text NOT NULL DEFAULT 'describe' CHECK (tone_mode IN ('describe','examples')),
  tone_style jsonb NOT NULL DEFAULT '{}'::jsonb,
  tone_examples jsonb NOT NULL DEFAULT '[]'::jsonb,
  signature_on boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'off' CHECK (status IN ('working','off','paused')),
  weekly_hours jsonb NOT NULL DEFAULT '[]'::jsonb,
  buffer_minutes integer NOT NULL DEFAULT 30 CHECK (buffer_minutes BETWEEN 0 AND 240),
  emergency_name text NOT NULL DEFAULT '',
  emergency_mobile text NOT NULL DEFAULT '',
  im_safe_on boolean NOT NULL DEFAULT false,
  personal_link text NOT NULL DEFAULT '',
  call_forward_number text NOT NULL DEFAULT '',
  templates jsonb NOT NULL DEFAULT '{}'::jsonb,
  ai_stops_after_booking boolean NOT NULL DEFAULT false,
  notifications jsonb NOT NULL DEFAULT '{}'::jsonb,
  auto_topup boolean NOT NULL DEFAULT false,
  setup_step integer NOT NULL DEFAULT 2,
  setup_done_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Providers read own profile" ON public.profiles FOR SELECT TO authenticated USING (id = (select auth.uid()));
CREATE POLICY "Providers update own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE TABLE public.accounts (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  bookaah_number text,
  credits integer NOT NULL DEFAULT 0,
  period_ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.accounts TO authenticated;
GRANT ALL ON public.accounts TO service_role;
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Providers read own account" ON public.accounts FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, primary_mobile)
  VALUES (NEW.id, left(coalesce(NEW.raw_user_meta_data->>'primary_mobile', ''), 20))
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.accounts (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  incall boolean NOT NULL DEFAULT true,
  outcall boolean NOT NULL DEFAULT false,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  extras jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX services_user_idx ON public.services (user_id, created_at);

CREATE TABLE public.work_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  start_date date NOT NULL,
  end_date date NOT NULL,
  location text NOT NULL,
  ai_description text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);
CREATE INDEX work_periods_user_idx ON public.work_periods (user_id, start_date);

CREATE TABLE public.day_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  day date NOT NULL,
  is_off boolean NOT NULL DEFAULT true,
  start_time text,
  end_time text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, day)
);

CREATE TABLE public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  phone text NOT NULL,
  nickname text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  blocked boolean NOT NULL DEFAULT false,
  opted_out boolean NOT NULL DEFAULT false,
  is_spam boolean NOT NULL DEFAULT false,
  ai_on boolean NOT NULL DEFAULT true,
  last_message_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, phone)
);
CREATE INDEX clients_phone_idx ON public.clients (phone);

CREATE TABLE public.bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  service_name text NOT NULL,
  minutes integer NOT NULL CHECK (minutes > 0),
  price_cents integer NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
  kind text NOT NULL DEFAULT 'incall' CHECK (kind IN ('incall','outcall')),
  address text NOT NULL DEFAULT '',
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'booked' CHECK (status IN ('pending','booked','confirmed','cancelled')),
  attendance text NOT NULL DEFAULT 'unknown' CHECK (attendance IN ('unknown','arrived','no_show')),
  rating text CHECK (rating IN ('green','orange','red')),
  rated_at timestamptz,
  running_late boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);
CREATE INDEX bookings_user_idx ON public.bookings (user_id, starts_at);
CREATE INDEX bookings_client_idx ON public.bookings (client_id, starts_at);

CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  direction text NOT NULL CHECK (direction IN ('in','out')),
  sender text NOT NULL CHECK (sender IN ('client','ai','user','system')),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1600),
  credits integer NOT NULL DEFAULT 0,
  delivery text NOT NULL DEFAULT 'waiting' CHECK (delivery IN ('waiting','sent','failed','received')),
  booking_id uuid REFERENCES public.bookings(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_client_idx ON public.messages (client_id, created_at);
CREATE INDEX messages_user_idx ON public.messages (user_id, created_at desc);
CREATE INDEX messages_booking_idx ON public.messages (booking_id);

CREATE TABLE public.client_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL,
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX client_groups_user_idx ON public.client_groups (user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.services, public.work_periods, public.day_overrides, public.clients, public.bookings, public.messages, public.client_groups TO authenticated;
GRANT ALL ON public.services, public.work_periods, public.day_overrides, public.clients, public.bookings, public.messages, public.client_groups TO service_role;

ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.day_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_groups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Own services" ON public.services FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own work periods" ON public.work_periods FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own day changes" ON public.day_overrides FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own clients" ON public.clients FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own bookings" ON public.bookings FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own messages" ON public.messages FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own client groups" ON public.client_groups FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

-- One rating per booking, changeable for 24 hours after it was first given.
CREATE OR REPLACE FUNCTION public.guard_booking_rating()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.rating IS DISTINCT FROM OLD.rating THEN
    IF OLD.rating IS NOT NULL AND OLD.rated_at IS NOT NULL AND OLD.rated_at < now() - interval '24 hours' THEN
      RAISE EXCEPTION 'A rating can only be changed within 24 hours';
    END IF;
    IF OLD.rating IS NULL THEN
      NEW.rated_at := now();
    ELSE
      NEW.rated_at := OLD.rated_at;
    END IF;
  ELSE
    NEW.rated_at := OLD.rated_at;
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER bookings_guard_rating BEFORE UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.guard_booking_rating();

-- Totals behind the shared traffic lights. Only the server can call this; it returns numbers, never names or messages.
CREATE OR REPLACE FUNCTION public.network_stats(p_user uuid)
RETURNS TABLE (phone text, bookings integer, providers integer, attended integer, no_shows integer, red_providers integer, orange_ratings integer, ratings integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.phone,
    count(*)::int,
    count(DISTINCT b.user_id)::int,
    count(*) FILTER (WHERE b.attendance = 'arrived')::int,
    count(*) FILTER (WHERE b.attendance = 'no_show')::int,
    count(DISTINCT b.user_id) FILTER (WHERE b.rating = 'red')::int,
    count(*) FILTER (WHERE b.rating = 'orange')::int,
    count(*) FILTER (WHERE b.rating IS NOT NULL)::int
  FROM public.bookings b
  JOIN public.clients c ON c.id = b.client_id
  WHERE c.phone IN (SELECT phone FROM public.clients WHERE user_id = p_user)
    AND b.status IN ('booked','confirmed')
    AND b.starts_at <= now()
    AND b.starts_at > now() - interval '12 months'
  GROUP BY c.phone;
$$;
REVOKE EXECUTE ON FUNCTION public.network_stats(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.network_stats(uuid) TO service_role;
