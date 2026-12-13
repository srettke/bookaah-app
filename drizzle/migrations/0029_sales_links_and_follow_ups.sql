-- 0029: personal links and follow-ups in the Sales area (13 Dec 2026).
-- Each lead gets a code for her personal link bookaah.com/j/<code>: the last 4 digits of her
-- mobile, with a letter added if another lead already has them. A tap on the link is recorded
-- (clicked_at); the account she signs up with is linked to the lead (user_id), whatever number
-- she signs up on, and paid_at copies when that account paid. followed_up_at marks the one
-- follow-up sent to leads who never replied. On accounts, nudges_sent/nudged_at count the
-- texts sent to people who registered but haven't paid.

ALTER TABLE public.sales_leads
  ADD COLUMN IF NOT EXISTS code text,
  ADD COLUMN IF NOT EXISTS clicked_at timestamptz,
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS paid_at timestamptz,
  ADD COLUMN IF NOT EXISTS followed_up_at timestamptz;

ALTER TABLE public.accounts
  ADD COLUMN IF NOT EXISTS nudges_sent smallint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS nudged_at timestamptz;

-- The last 4 digits of the mobile, then 4a, 4b … if those are taken.
CREATE OR REPLACE FUNCTION public.new_lead_code(p_phone text)
RETURNS text
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  base text := right(regexp_replace(p_phone, '\D', '', 'g'), 4);
  letters text := 'abcdefghjkmnpqrstuvwxyz';
  candidate text := base;
  i int := 0;
BEGIN
  WHILE EXISTS (SELECT 1 FROM public.sales_leads WHERE code = candidate) LOOP
    i := i + 1;
    IF i <= length(letters) THEN
      candidate := base || substr(letters, i, 1);
    ELSE
      candidate := base || substr(letters, 1 + (i / length(letters)) % length(letters), 1)
        || substr(letters, 1 + i % length(letters), 1);
    END IF;
  END LOOP;
  RETURN candidate;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.new_lead_code(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.new_lead_code(text) TO service_role;

CREATE OR REPLACE FUNCTION public.sales_leads_set_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.code IS NULL THEN
    NEW.code := public.new_lead_code(NEW.phone);
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS sales_leads_code ON public.sales_leads;
CREATE TRIGGER sales_leads_code BEFORE INSERT ON public.sales_leads
  FOR EACH ROW EXECUTE FUNCTION public.sales_leads_set_code();

-- Codes for the leads already there, oldest first.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT id, phone FROM public.sales_leads WHERE code IS NULL ORDER BY created_at, phone LOOP
    UPDATE public.sales_leads SET code = public.new_lead_code(r.phone) WHERE id = r.id;
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS sales_leads_code_idx ON public.sales_leads (code);
CREATE INDEX IF NOT EXISTS sales_leads_follow_up_idx ON public.sales_leads (sent_at)
  WHERE status = 'sent' AND followed_up_at IS NULL;

-- Links leads to the accounts that signed up with their mobile, marks them signed up, and
-- copies when those accounts paid. Run by the every-minute job and after a link is claimed.
CREATE OR REPLACE FUNCTION public.refresh_sales_signups()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.sales_leads l
     SET user_id = p.id
    FROM public.profiles p
   WHERE l.user_id IS NULL AND p.primary_mobile = l.phone;
  UPDATE public.sales_leads
     SET status = 'signed_up'
   WHERE user_id IS NOT NULL AND status NOT IN ('signed_up', 'opted_out');
  UPDATE public.sales_leads l
     SET paid_at = a.signup_paid_at
    FROM public.accounts a
   WHERE l.paid_at IS NULL AND a.user_id = l.user_id AND a.signup_paid_at IS NOT NULL;
$$;
REVOKE EXECUTE ON FUNCTION public.refresh_sales_signups() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_sales_signups() TO service_role;
