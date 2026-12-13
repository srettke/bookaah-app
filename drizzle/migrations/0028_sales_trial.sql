-- 0028: trialling first messages in the Sales area (13 Dec 2026). Each lead keeps which trial
-- message it was sent (TRIAL_MESSAGES' key in src/lib/sales.ts), so replies and sign-ups can be
-- counted per message. Null for leads texted the ordinary first message.
ALTER TABLE public.sales_leads ADD COLUMN IF NOT EXISTS variant text;
