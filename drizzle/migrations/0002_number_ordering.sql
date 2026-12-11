ALTER TABLE public.accounts
  ADD COLUMN number_status text NOT NULL DEFAULT 'none' CHECK (number_status IN ('none','ordering','active','failed')),
  ADD COLUMN number_error text,
  ADD COLUMN number_order_key uuid,
  ADD COLUMN number_ordered_at timestamptz,
  ADD COLUMN number_renews_on date;

UPDATE public.accounts SET number_status = 'active' WHERE bookaah_number IS NOT NULL;

CREATE UNIQUE INDEX accounts_bookaah_number_key ON public.accounts (bookaah_number) WHERE bookaah_number IS NOT NULL;

-- Only one order can run per account. A stuck order can be picked up again after 2 minutes
-- and reuses its key, so the supplier never charges twice for it.
CREATE OR REPLACE FUNCTION public.claim_number_order(p_user uuid)
RETURNS uuid LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.accounts
     SET number_status = 'ordering',
         number_order_key = coalesce(number_order_key, gen_random_uuid()),
         number_ordered_at = now(),
         number_error = NULL
   WHERE user_id = p_user
     AND bookaah_number IS NULL
     AND (number_status <> 'ordering' OR number_ordered_at < now() - interval '2 minutes')
  RETURNING number_order_key;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_number_order(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_number_order(uuid) TO service_role;