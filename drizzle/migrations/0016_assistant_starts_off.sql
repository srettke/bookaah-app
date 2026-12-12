-- New accounts start with the assistant switched off (owner's decision, 12 Dec 2026): nothing is
-- sent to clients until she turns it on, and until then client texts come to her as
-- notifications. Accounts that already exist keep their setting.
ALTER TABLE public.profiles ALTER COLUMN ai_on SET DEFAULT false;
