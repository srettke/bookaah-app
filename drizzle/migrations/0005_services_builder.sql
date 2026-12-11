-- Services builder (scope v1.6, section 4.4): what each service includes and its extras, picked
-- from the list in src/lib/service-list.ts or added by the user; lengths with separate incall and
-- outcall prices; fees; who the provider sees; and the state each booking is in, so services
-- without protection can be switched off where they are an offence.

ALTER TABLE public.profiles
  ADD COLUMN who_i_see jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN home_state text CHECK (home_state IN ('WA','NT','SA','QLD','NSW','ACT','VIC','TAS'));

ALTER TABLE public.work_periods
  ADD COLUMN state text CHECK (state IN ('WA','NT','SA','QLD','NSW','ACT','VIC','TAS'));

ALTER TABLE public.services
  ADD COLUMN copied_from uuid REFERENCES public.services(id) ON DELETE SET NULL;

CREATE TABLE public.service_lengths (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  minutes integer NOT NULL CHECK (minutes > 0),
  incall_price_cents integer CHECK (incall_price_cents >= 0),
  outcall_price_cents integer CHECK (outcall_price_cents >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX service_lengths_service_idx ON public.service_lengths (service_id, minutes);

-- Items a user adds themselves when the list doesn't have them.
CREATE TABLE public.own_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  words text NOT NULL DEFAULT '' CHECK (char_length(words) <= 200),
  no_protection boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX own_items_user_idx ON public.own_items (user_id);

-- One row per item in a service: included, or an extra with its price. An item appears once per
-- service; it can be included in one service and an extra in another.
CREATE TABLE public.service_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  item_key text CHECK (char_length(item_key) BETWEEN 1 AND 60),
  own_item_id uuid REFERENCES public.own_items(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('included','extra')),
  extra_price_cents integer CHECK (extra_price_cents >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((item_key IS NULL) <> (own_item_id IS NULL)),
  CHECK (kind = 'included' OR extra_price_cents IS NOT NULL)
);
CREATE UNIQUE INDEX service_items_list_key ON public.service_items (service_id, item_key) WHERE item_key IS NOT NULL;
CREATE UNIQUE INDEX service_items_own_key ON public.service_items (service_id, own_item_id) WHERE own_item_id IS NOT NULL;

-- Fees on every booking: per booking (travel, after 11 pm, short notice, hotel room) or per 15
-- minutes (extra time). Per distance band waits until addresses have distances.
CREATE TABLE public.fees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  price_cents integer NOT NULL CHECK (price_cents >= 0),
  charge text NOT NULL DEFAULT 'booking' CHECK (charge IN ('booking','per_15_min')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX fees_user_idx ON public.fees (user_id);

-- price_cents stays the booking's total; extras and fees keep what each cost.
ALTER TABLE public.bookings
  ADD COLUMN service_id uuid REFERENCES public.services(id) ON DELETE SET NULL,
  ADD COLUMN extras jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN fees jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN state text CHECK (state IN ('WA','NT','SA','QLD','NSW','ACT','VIC','TAS'));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_lengths, public.own_items, public.service_items, public.fees TO authenticated;
GRANT ALL ON public.service_lengths, public.own_items, public.service_items, public.fees TO service_role;

ALTER TABLE public.service_lengths ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.own_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fees ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Own items" ON public.own_items FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own fees" ON public.fees FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
-- Lengths and items can only be added to the user's own services, and own items only their own.
CREATE POLICY "Own service lengths" ON public.service_lengths FOR ALL TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (
    user_id = (select auth.uid())
    AND EXISTS (SELECT 1 FROM public.services s WHERE s.id = service_id AND s.user_id = (select auth.uid()))
  );
CREATE POLICY "Own service items" ON public.service_items FOR ALL TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (
    user_id = (select auth.uid())
    AND EXISTS (SELECT 1 FROM public.services s WHERE s.id = service_id AND s.user_id = (select auth.uid()))
    AND (own_item_id IS NULL OR EXISTS (
      SELECT 1 FROM public.own_items o WHERE o.id = own_item_id AND o.user_id = (select auth.uid())
    ))
  );

-- Move what services already had. Each old length keeps its price for whichever of incall and
-- outcall the service offered; each old extra becomes the user's own item, added as an extra.
INSERT INTO public.service_lengths (user_id, service_id, minutes, incall_price_cents, outcall_price_cents)
SELECT s.user_id, s.id, (o->>'minutes')::integer,
       CASE WHEN s.incall THEN greatest((o->>'price_cents')::integer, 0) END,
       CASE WHEN s.outcall THEN greatest((o->>'price_cents')::integer, 0) END
  FROM public.services s
 CROSS JOIN LATERAL jsonb_array_elements(s.options) o
 WHERE jsonb_typeof(s.options) = 'array' AND (o->>'minutes')::integer > 0;

INSERT INTO public.own_items (user_id, name)
SELECT DISTINCT s.user_id, left(trim(e->>'name'), 60)
  FROM public.services s
 CROSS JOIN LATERAL jsonb_array_elements(s.extras) e
 WHERE jsonb_typeof(s.extras) = 'array' AND trim(coalesce(e->>'name', '')) <> '';

INSERT INTO public.service_items (user_id, service_id, own_item_id, kind, extra_price_cents)
SELECT DISTINCT ON (s.id, oi.id) s.user_id, s.id, oi.id, 'extra', greatest((e->>'price_cents')::integer, 0)
  FROM public.services s
 CROSS JOIN LATERAL jsonb_array_elements(s.extras) e
  JOIN public.own_items oi ON oi.user_id = s.user_id AND oi.name = left(trim(e->>'name'), 60)
 WHERE jsonb_typeof(s.extras) = 'array';

ALTER TABLE public.services DROP COLUMN options, DROP COLUMN extras;
