-- 0027: test bookings (owner's request, 12 Dec 2026). When she texts her assistant "put a test
-- booking in at 12pm tomorrow", it's added like any booking but marked with demo_until: no client
-- is texted about it, and the every-minute job deletes it at that time (an hour after she asked).
ALTER TABLE public.bookings ADD COLUMN demo_until timestamptz;
CREATE INDEX bookings_demo_idx ON public.bookings (demo_until) WHERE demo_until IS NOT NULL;
