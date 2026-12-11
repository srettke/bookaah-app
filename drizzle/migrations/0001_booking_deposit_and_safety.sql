ALTER TABLE public.bookings
  ADD COLUMN deposit_requested_at timestamptz,
  ADD COLUMN safe_at timestamptz,
  ADD COLUMN alert_at timestamptz,
  ADD COLUMN alert_reason text CHECK (alert_reason IN ('panic','missed'));