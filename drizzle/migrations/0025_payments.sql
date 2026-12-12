-- 0025: Stripe payments (owner's request, 12 Dec 2026): $200 at sign-up (number and first week),
-- $100 top-ups, and auto top-up from a saved card. Only server code writes any of this.

ALTER TABLE public.accounts
  ADD COLUMN signup_paid_at timestamptz,
  ADD COLUMN stripe_customer_id text,
  ADD COLUMN stripe_payment_method text,
  ADD COLUMN card_label text NOT NULL DEFAULT '',
  ADD COLUMN auto_topup_failed_at timestamptz;

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('signup', 'topup', 'auto')),
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed')),
  stripe_session_id text UNIQUE,
  stripe_payment_intent text UNIQUE,
  error text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz,
  applied_at timestamptz
);
CREATE INDEX payments_user_idx ON public.payments (user_id, created_at DESC);
-- One auto top-up at a time per account, so two runs of the minute job can't both charge.
CREATE UNIQUE INDEX payments_one_auto_pending ON public.payments (user_id)
  WHERE kind = 'auto' AND status = 'pending';

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own payments" ON public.payments FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
GRANT SELECT ON public.payments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payments TO service_role;

-- Applies a paid payment once: sign-up marks the account paid (the number brings its first
-- 1,000 credits); a top-up adds 1,000 credits and restarts the 7 days. Credits left in a week
-- that has ended don't carry over, but a balance below zero (reminders sent at zero) is taken
-- off the new pack. Returns the kind, or 'already' if it was applied before.
CREATE OR REPLACE FUNCTION public.apply_payment(p_payment uuid, p_intent text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  p public.payments;
BEGIN
  UPDATE public.payments
     SET status = 'paid',
         error = '',
         paid_at = coalesce(paid_at, now()),
         applied_at = now(),
         stripe_payment_intent = coalesce(stripe_payment_intent, nullif(p_intent, ''))
   WHERE id = p_payment AND applied_at IS NULL
  RETURNING * INTO p;
  IF NOT FOUND THEN
    RETURN 'already';
  END IF;
  IF p.kind = 'signup' THEN
    UPDATE public.accounts
       SET signup_paid_at = coalesce(signup_paid_at, now()), auto_topup_failed_at = NULL
     WHERE user_id = p.user_id;
  ELSE
    UPDATE public.accounts
       SET credits = (CASE WHEN period_ends_at > now() THEN credits ELSE least(credits, 0) END) + 1000,
           period_ends_at = now() + interval '7 days',
           warned = '{}'::jsonb,
           auto_topup_failed_at = NULL
     WHERE user_id = p.user_id;
  END IF;
  RETURN p.kind;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.apply_payment(uuid, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_payment(uuid, text) TO service_role;
