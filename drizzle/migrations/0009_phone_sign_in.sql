-- Sign-in by text code (Dec 2026): accounts sign up and sign in with their mobile and a texted
-- code. A new account's primary mobile is the number it signed up with (Supabase keeps phone
-- numbers without the plus).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, primary_mobile)
  VALUES (
    NEW.id,
    left(coalesce(
      nullif(NEW.raw_user_meta_data->>'primary_mobile', ''),
      CASE WHEN coalesce(NEW.phone, '') <> '' THEN '+' || ltrim(NEW.phone, '+') END,
      ''
    ), 20)
  )
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.accounts (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END; $$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;

-- Accounts made with an email before this sign in with the mobile they gave, unless another
-- account already has that number.
UPDATE auth.users u
SET phone = substr(p.primary_mobile, 2),
    phone_confirmed_at = coalesce(u.phone_confirmed_at, now())
FROM public.profiles p
WHERE p.id = u.id
  AND coalesce(u.phone, '') = ''
  AND p.primary_mobile ~ '^\+614[0-9]{8}$'
  AND NOT EXISTS (SELECT 1 FROM auth.users o WHERE o.phone = substr(p.primary_mobile, 2));
