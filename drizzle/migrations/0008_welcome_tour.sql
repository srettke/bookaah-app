-- Welcome tour (Dec 2026): a short look around the app, shown once when setup is finished. Set when
-- they finish or skip it; until then, the app shows the tour.
ALTER TABLE public.profiles ADD COLUMN tour_done_at timestamptz;
