-- 0026: the owner's Sales area (12 Dec 2026): workers who agreed to hear about Bookaah, texted
-- from the sales number (0420 166 231) with a sales AI answering replies. Only server code reads
-- or writes these tables, after checking the caller is the owner; the browser has no access.

CREATE TABLE public.sales_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone text NOT NULL UNIQUE,
  name text NOT NULL DEFAULT '',
  -- Where they agreed to be contacted: the proof of consent.
  source text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'new' CHECK (status IN (
    'new', 'queued', 'sent', 'replied', 'interested', 'handover', 'not_interested',
    'signed_up', 'opted_out', 'failed')),
  first_message text NOT NULL DEFAULT '',
  ai_on boolean NOT NULL DEFAULT true,
  ai_due_at timestamptz,
  ai_claimed_at timestamptz,
  queued_at timestamptz,
  sent_at timestamptz,
  last_message_at timestamptz,
  unread boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sales_leads_queue_idx ON public.sales_leads (queued_at) WHERE status = 'queued';
CREATE INDEX sales_leads_ai_idx ON public.sales_leads (ai_due_at) WHERE ai_due_at IS NOT NULL;

CREATE TABLE public.sales_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES public.sales_leads(id) ON DELETE CASCADE,
  direction text NOT NULL CHECK (direction IN ('in', 'out')),
  author text NOT NULL DEFAULT 'lead' CHECK (author IN ('lead', 'sam', 'ai')),
  body text NOT NULL,
  delivery text NOT NULL DEFAULT 'received' CHECK (delivery IN ('received', 'sent', 'failed')),
  ref text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sales_messages_lead_idx ON public.sales_messages (lead_id, created_at);

ALTER TABLE public.sales_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_messages ENABLE ROW LEVEL SECURITY;
-- No policies: nobody signed in can read these from the browser.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sales_leads TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sales_messages TO service_role;

-- Claims one due AI reply, so two runs of the minute job never answer the same lead twice.
CREATE OR REPLACE FUNCTION public.claim_sales_reply(p_lead uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH c AS (
    UPDATE public.sales_leads
       SET ai_due_at = NULL, ai_claimed_at = now()
     WHERE id = p_lead AND ai_due_at IS NOT NULL AND ai_due_at <= now()
    RETURNING 1
  )
  SELECT EXISTS (SELECT 1 FROM c);
$$;
REVOKE EXECUTE ON FUNCTION public.claim_sales_reply(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_sales_reply(uuid) TO service_role;

-- Claims the next queued first message, oldest first.
CREATE OR REPLACE FUNCTION public.claim_sales_send()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.sales_leads
     SET status = 'sent', sent_at = now(), last_message_at = now()
   WHERE id = (
     SELECT id FROM public.sales_leads
      WHERE status = 'queued'
      ORDER BY queued_at
      LIMIT 1
      FOR UPDATE SKIP LOCKED)
  RETURNING id;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_sales_send() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_sales_send() TO service_role;
