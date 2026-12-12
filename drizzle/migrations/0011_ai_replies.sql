-- The AI assistant's replies to clients (scope 5 and 6), written by Grok.
-- A client's text sets when the AI should answer that conversation (ai_due_at). A job that runs
-- every minute answers the conversations that are due, and claims each one (ai_claimed_at) so it
-- is answered once. More texts in a row move the time back, so they're answered together.
ALTER TABLE public.clients
  ADD COLUMN ai_due_at timestamptz,
  ADD COLUMN ai_claimed_at timestamptz;

CREATE INDEX clients_ai_due_idx ON public.clients (ai_due_at) WHERE ai_due_at IS NOT NULL;

-- The provider's time zone (e.g. Australia/Perth), saved by the app from the phone, so the AI
-- talks about times in her local time. Empty until the app has saved it.
ALTER TABLE public.profiles
  ADD COLUMN time_zone text NOT NULL DEFAULT '';
