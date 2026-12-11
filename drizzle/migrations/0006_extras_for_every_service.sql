-- The Extras box on the Services screen (Dec 2026): one list of extras for every service, each
-- with its price, as [{"key": "greek", "price_cents": 10000}] ("ownId" for the user's own items).
-- A booking can add any of them that its service doesn't already include.

ALTER TABLE public.profiles
  ADD COLUMN extras jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(extras) = 'array');

-- Extras that were set on one service before carry over to the Extras box.
UPDATE public.profiles p
   SET extras = sub.extras
  FROM (SELECT i.user_id,
               jsonb_agg(jsonb_build_object('key', i.item_key, 'price_cents', i.extra_price_cents)
                         ORDER BY i.created_at) AS extras
          FROM public.service_items i
         WHERE i.kind = 'extra' AND i.item_key IS NOT NULL
         GROUP BY i.user_id) sub
 WHERE p.id = sub.user_id AND p.extras = '[]'::jsonb;
