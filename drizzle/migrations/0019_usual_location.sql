-- Her usual location in her own words, for clients ("Perth city", "a hotel near Crown"), never her
-- exact address (owner's request, 12 Dec 2026). The AI gives it on days without a tour, and each
-- Calendar day shows it, with a way to change it for that day.
ALTER TABLE public.profiles ADD COLUMN location_text text NOT NULL DEFAULT '';
