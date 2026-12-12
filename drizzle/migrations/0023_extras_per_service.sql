-- Extras are set inside each service (owner's request, 12 Dec 2026): each item is ticked Included
-- or Extra, and an extra has its own price for that service. The Extras box that applied to every
-- service is gone, so each extra on it is copied into every one of her services as an extra at
-- the same price, unless that service already has the item. profiles.extras is no longer read;
-- it is kept, unchanged, as a record of what was copied.
INSERT INTO public.service_items (user_id, service_id, item_key, own_item_id, kind, extra_price_cents)
SELECT s.user_id, s.id, x.item_key, x.own_item_id, 'extra', x.price_cents
  FROM public.services s
  JOIN public.profiles p ON p.id = s.user_id
  CROSS JOIN LATERAL (
    SELECT DISTINCT ON (coalesce(e->>'key', e->>'ownId'))
           nullif(e->>'key', '') AS item_key,
           CASE WHEN e->>'key' IS NULL THEN (e->>'ownId')::uuid END AS own_item_id,
           (e->>'price_cents')::int AS price_cents
      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p.extras) = 'array' THEN p.extras ELSE '[]'::jsonb END) e
     WHERE jsonb_typeof(e) = 'object'
       AND jsonb_typeof(e->'price_cents') = 'number'
       AND (e->>'price_cents')::numeric >= 0
       AND (
         char_length(coalesce(e->>'key', '')) BETWEEN 1 AND 60
         OR (e->>'key' IS NULL AND e->>'ownId' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
       )
  ) x
 WHERE (x.own_item_id IS NULL OR EXISTS (
         SELECT 1 FROM public.own_items o WHERE o.id = x.own_item_id AND o.user_id = s.user_id))
   AND NOT EXISTS (
         SELECT 1 FROM public.service_items si
          WHERE si.service_id = s.id
            AND (si.item_key = x.item_key OR si.own_item_id = x.own_item_id))
ON CONFLICT DO NOTHING;
