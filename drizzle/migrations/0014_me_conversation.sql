-- Her own mobile as a conversation ("Me", scope 7): booking alerts are texted to her primary mobile
-- from her Bookaah number through it, so they take credits like any text. It's hidden from her
-- client lists and bulk sends, and later holds the texts she sends her assistant.
ALTER TABLE public.clients
  ADD COLUMN is_me boolean NOT NULL DEFAULT false;
