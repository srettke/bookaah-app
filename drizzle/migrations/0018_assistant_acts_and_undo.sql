-- Her assistant does everyday changes straight away (owner's decision, 12 Dec 2026). Each change
-- keeps what UNDO needs for 15 minutes; a move first asks the client, and waits for their answer
-- until expires_at.
ALTER TABLE public.assistant_actions
  ADD COLUMN undo jsonb,
  ADD COLUMN client_id uuid REFERENCES public.clients(id) ON DELETE CASCADE,
  ADD COLUMN expires_at timestamptz;
ALTER TABLE public.assistant_actions DROP CONSTRAINT IF EXISTS assistant_actions_status_check;
ALTER TABLE public.assistant_actions ADD CONSTRAINT assistant_actions_status_check
  CHECK (status IN ('waiting','asking','done','undone','dropped','failed','expired'));
CREATE INDEX assistant_actions_asking
  ON public.assistant_actions (client_id) WHERE status = 'asking';
