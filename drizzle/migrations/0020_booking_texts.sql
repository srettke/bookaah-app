-- Clock-based booking texts (owner's rules, 12 Dec 2026): when each went, so each goes once.
ALTER TABLE public.bookings
  ADD COLUMN confirm_sent_at timestamptz,
  ADD COLUMN reminder_sent_at timestamptz,
  ADD COLUMN unconfirmed_alert_at timestamptz,
  ADD COLUMN rate_prompt_at timestamptz;
CREATE INDEX bookings_upcoming_texts ON public.bookings (starts_at) WHERE status IN ('booked','confirmed');

-- After the AI books a client and stops, it still handles that client's booking (changes,
-- cancelling, arriving) and nothing else.
ALTER TABLE public.clients ADD COLUMN ai_booking_only boolean NOT NULL DEFAULT false;

-- Credit warnings already sent this week: {"period": period_ends_at, "sent": ["100","2d",...]}.
ALTER TABLE public.accounts ADD COLUMN warned jsonb NOT NULL DEFAULT '{}'::jsonb;
