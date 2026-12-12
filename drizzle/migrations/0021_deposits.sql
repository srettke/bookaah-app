-- Deposit rules (owner's request, 12 Dec 2026): her PayID, and which bookings need a deposit
-- ([{"applies": "all|outcall|over|colour", "colour", "over_cents", "amount_type": "dollar|percent",
-- "amount"}]). Bookaah never handles the money: clients pay her PayID directly.
ALTER TABLE public.profiles
  ADD COLUMN payid text NOT NULL DEFAULT '',
  ADD COLUMN payid_name text NOT NULL DEFAULT '',
  ADD COLUMN deposit_rules jsonb NOT NULL DEFAULT '[]'::jsonb;

-- The deposit a booking waits on, and when the client said it was paid.
ALTER TABLE public.bookings
  ADD COLUMN deposit_cents integer,
  ADD COLUMN deposit_paid_at timestamptz;
