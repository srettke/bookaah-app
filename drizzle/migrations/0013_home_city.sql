-- Where she's based: her city, next to her state (home_state). Her times follow the state's time
-- zone, and on days without a tour the AI tells clients the city when they ask where she is.
ALTER TABLE public.profiles
  ADD COLUMN home_city text NOT NULL DEFAULT '';

-- Setup now starts by asking where she's based (step 1).
ALTER TABLE public.profiles
  ALTER COLUMN setup_step SET DEFAULT 1;
