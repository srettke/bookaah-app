-- Home (Dec 2026): one switch for the assistant in place of Working now / Off / AI paused. It can
-- switch itself at ai_switch_at: back on after being off for a while, or off at a set time.
ALTER TABLE public.profiles
  ADD COLUMN ai_on boolean NOT NULL DEFAULT true,
  ADD COLUMN ai_switch_at timestamptz;
UPDATE public.profiles SET ai_on = (status <> 'paused');

-- Once a client books, the AI stops replying to them unless the provider keeps it on.
ALTER TABLE public.profiles ALTER COLUMN ai_stops_after_booking SET DEFAULT true;
UPDATE public.profiles SET ai_stops_after_booking = true;
