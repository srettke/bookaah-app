-- Her own phone talks to her assistant (scope 7; owner's request, 12 Dec 2026).

-- A change the assistant has read back to her, waiting for her YES (and her PIN, for group texts
-- and cancelling more than one booking). Only server code writes it; she can read her own.
CREATE TABLE public.assistant_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  change jsonb NOT NULL,
  summary text NOT NULL DEFAULT '',
  needs_pin boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','done','dropped','failed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  done_at timestamptz
);
CREATE INDEX assistant_actions_waiting
  ON public.assistant_actions (user_id, created_at DESC) WHERE status = 'waiting';
ALTER TABLE public.assistant_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own assistant actions" ON public.assistant_actions
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assistant_actions TO service_role;
GRANT SELECT ON public.assistant_actions TO authenticated;

-- Her 4-digit PIN for group texts and cancelling more than one booking by text, kept as a
-- salted SHA-256 hash ('' until she sets one).
ALTER TABLE public.profiles ADD COLUMN assistant_pin_hash text NOT NULL DEFAULT '';

-- The welcome text from her Bookaah number to her own mobile goes once.
ALTER TABLE public.profiles ADD COLUMN welcome_sent_at timestamptz;
