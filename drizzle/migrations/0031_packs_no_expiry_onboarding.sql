-- 0031 (owner's decisions, 13 Dec 2026):
-- * Packs: $200 for 1,000 messages (the sign-up, with the number free), $100 for 400 and $30 for
--   100. Each payment keeps the credits it bought (payments.credits), and they go on as soon as
--   it's paid, the sign-up included.
-- * Credits never expire: texts no longer stop when a week ends. period_ends_at stays, unused.
-- * Auto top-up buys the pack she picks (profiles.auto_topup_pack).
-- * Texts to new users (onboarding) are claimed in accounts.onboard_sent, so none goes twice;
--   out_of_credits_at is when her credits ran out, for the "we miss you" texts.
-- * Referrals: each account has a code for bookaah.com/r/<code> (the last 4 digits of her mobile,
--   a letter added if taken). A friend who signs up from it is linked (referred_by), and when the
--   friend pays the sign-up, the referrer gets 250 credits, once (referral_credited_at).
-- * profiles.last_seen_at: when she last opened Bookaah. bookings.made_by: who made a booking.

ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS credits integer CHECK (credits > 0);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS auto_topup_pack text NOT NULL DEFAULT 'p400'
    CHECK (auto_topup_pack IN ('p1000', 'p400', 'p100')),
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;

ALTER TABLE public.accounts
  ADD COLUMN IF NOT EXISTS onboard_sent jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS out_of_credits_at timestamptz,
  ADD COLUMN IF NOT EXISTS referral_code text,
  ADD COLUMN IF NOT EXISTS referred_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS referral_credited_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS accounts_referral_code_idx ON public.accounts (referral_code);

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS made_by text NOT NULL DEFAULT 'her'
    CHECK (made_by IN ('her', 'ai', 'assistant'));

-- Her referral code, made the first time it's asked for: the last 4 digits of her mobile, then
-- 4a, 4b … if another account has them.
CREATE OR REPLACE FUNCTION public.referral_code_for(p_user uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  existing text;
  base text;
  letters text := 'abcdefghjkmnpqrstuvwxyz';
  candidate text;
  i int := 0;
BEGIN
  SELECT referral_code INTO existing FROM public.accounts WHERE user_id = p_user;
  IF existing IS NOT NULL THEN
    RETURN existing;
  END IF;
  SELECT right(regexp_replace(coalesce(primary_mobile, ''), '\D', '', 'g'), 4) INTO base
    FROM public.profiles WHERE id = p_user;
  IF base IS NULL OR length(base) < 4 THEN
    base := substr(md5(p_user::text), 1, 4);
  END IF;
  candidate := base;
  WHILE EXISTS (SELECT 1 FROM public.accounts WHERE referral_code = candidate) LOOP
    i := i + 1;
    IF i <= length(letters) THEN
      candidate := base || substr(letters, i, 1);
    ELSE
      candidate := base || substr(letters, 1 + (i / length(letters)) % length(letters), 1)
        || substr(letters, 1 + i % length(letters), 1);
    END IF;
  END LOOP;
  UPDATE public.accounts SET referral_code = candidate
   WHERE user_id = p_user AND referral_code IS NULL;
  SELECT referral_code INTO existing FROM public.accounts WHERE user_id = p_user;
  RETURN existing;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.referral_code_for(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.referral_code_for(uuid) TO service_role;

-- Applies a paid payment once: its credits are added (a balance below zero, from reminders sent
-- at zero, comes off them), and a sign-up marks the account paid and pays any referral.
-- Returns the kind, or 'already' if it was applied before.
CREATE OR REPLACE FUNCTION public.apply_payment(p_payment uuid, p_intent text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  p public.payments;
  a public.accounts;
  added integer;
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
  -- Payments started before packs had their credits: 20c a message.
  added := coalesce(p.credits, p.amount_cents / 20);
  UPDATE public.accounts
     SET credits = credits + added,
         signup_paid_at = CASE WHEN p.kind = 'signup' THEN coalesce(signup_paid_at, now())
                               ELSE signup_paid_at END,
         warned = '{}'::jsonb,
         out_of_credits_at = NULL,
         auto_topup_failed_at = NULL
   WHERE user_id = p.user_id
  RETURNING * INTO a;
  IF p.kind = 'signup' AND a.referred_by IS NOT NULL AND a.referral_credited_at IS NULL
     AND a.referred_by <> p.user_id THEN
    UPDATE public.accounts SET referral_credited_at = now() WHERE user_id = p.user_id;
    UPDATE public.accounts SET credits = credits + 250 WHERE user_id = a.referred_by;
  END IF;
  RETURN p.kind;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.apply_payment(uuid, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_payment(uuid, text) TO service_role;

-- Takes the credits for one waiting text and marks it as sending, in one step, so a text is never
-- charged or sent twice. Credits no longer expire, so only the balance is checked.
CREATE OR REPLACE FUNCTION public.claim_text_send(p_user uuid, p_message uuid, p_credits integer)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_credits < 1 THEN RETURN 'not_waiting'; END IF;

  UPDATE public.messages
     SET delivery = 'sending', credits = p_credits, send_error = NULL
   WHERE id = p_message AND user_id = p_user AND direction = 'out' AND delivery = 'waiting';
  IF NOT FOUND THEN RETURN 'not_waiting'; END IF;

  UPDATE public.accounts
     SET credits = credits - p_credits
   WHERE user_id = p_user
     AND number_status = 'active'
     AND bookaah_number IS NOT NULL
     AND credits >= p_credits;
  IF NOT FOUND THEN
    UPDATE public.messages SET delivery = 'failed', send_error = 'no_credits' WHERE id = p_message;
    RETURN 'no_credits';
  END IF;

  RETURN 'ok';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_text_send(uuid, uuid, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_text_send(uuid, uuid, integer) TO service_role;

-- Paid sign-ups still waiting for a number got their credits with the number until now; they
-- paid at 10c a message (2,000 messages), so they get those now and keep them.
UPDATE public.accounts
   SET credits = credits + 2000
 WHERE signup_paid_at IS NOT NULL
   AND bookaah_number IS NULL
   AND credits <= 0;

-- Claims one onboarding text for an account (true the first time only), and notes it as the latest
-- text unless it's one that doesn't count towards the one-a-day spacing.
CREATE OR REPLACE FUNCTION public.claim_onboard(p_user uuid, p_key text, p_count_last boolean)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.accounts
     SET onboard_sent = onboard_sent
           || jsonb_build_object(p_key, now())
           || CASE WHEN p_count_last THEN jsonb_build_object('last', now()) ELSE '{}'::jsonb END
   WHERE user_id = p_user AND NOT (onboard_sent ? p_key);
  RETURN FOUND;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_onboard(uuid, text, boolean) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_onboard(uuid, text, boolean) TO service_role;
