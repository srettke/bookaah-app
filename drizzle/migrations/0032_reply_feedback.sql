-- Her feedback on her assistant's replies (owner's request, 20 Dec 2026). She checks a few replies
-- (Good, or "I'd say…" with her own words) and they become examples for her assistant only. Grok
-- sums her corrections up in a short style note she can edit. Nothing here is shared with any
-- other provider.

-- Which outgoing texts Grok wrote, so only those are offered for checking (not set texts such as
-- reminders or confirmations).
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS from_grok boolean NOT NULL DEFAULT false;

CREATE TABLE public.reply_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  message_id uuid REFERENCES public.messages(id) ON DELETE SET NULL,
  client_text text NOT NULL DEFAULT '' CHECK (char_length(client_text) <= 1000),
  ai_text text NOT NULL DEFAULT '' CHECK (char_length(ai_text) <= 1000),
  her_text text NOT NULL DEFAULT '' CHECK (char_length(her_text) <= 1000),
  verdict text NOT NULL CHECK (verdict IN ('good', 'edited')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, message_id)
);
CREATE INDEX reply_feedback_user_created ON public.reply_feedback (user_id, created_at DESC);
ALTER TABLE public.reply_feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own feedback" ON public.reply_feedback FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "Give feedback on own replies" ON public.reply_feedback FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (select auth.uid())
    AND (
      message_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.messages m
         WHERE m.id = message_id AND m.user_id = (select auth.uid()) AND m.sender = 'ai'
      )
    )
  );
CREATE POLICY "Remove own feedback" ON public.reply_feedback FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reply_feedback TO service_role;
GRANT SELECT, INSERT, DELETE ON public.reply_feedback TO authenticated;

-- Her style note, written by Grok from her corrections, and editable by her.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS style_note text NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS style_note_at timestamptz;
