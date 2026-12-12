-- Texts she sends from her own mobile (for example a reply to a booking text) land in her hidden
-- "Me" conversation (0014). Leave them out of the app icon's number and the unread counts: that
-- conversation isn't in her lists, so she could never open it to clear them.
CREATE OR REPLACE FUNCTION public.badge_count(p_user uuid DEFAULT auth.uid())
RETURNS integer LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT (
    SELECT count(*)
      FROM public.messages m
      JOIN public.clients c ON c.id = m.client_id
     WHERE m.user_id = p_user
       AND m.direction = 'in'
       AND NOT c.blocked
       AND NOT c.is_spam
       AND NOT c.is_me
       AND m.created_at > coalesce(c.last_read_at, '-infinity'::timestamptz)
  )::integer + (
    SELECT count(*)
      FROM public.bookings b
     WHERE b.user_id = p_user
       AND b.status = 'pending'
       AND b.ends_at > now()
  )::integer;
$$;
REVOKE EXECUTE ON FUNCTION public.badge_count(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.badge_count(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.unread_texts()
RETURNS TABLE (client_id uuid, unread integer) LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT m.client_id, count(*)::integer
    FROM public.messages m
    JOIN public.clients c ON c.id = m.client_id
   WHERE m.user_id = (select auth.uid())
     AND m.direction = 'in'
     AND NOT c.blocked
     AND NOT c.is_spam
     AND NOT c.is_me
     AND m.created_at > coalesce(c.last_read_at, '-infinity'::timestamptz)
   GROUP BY m.client_id;
$$;
REVOKE EXECUTE ON FUNCTION public.unread_texts() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.unread_texts() TO authenticated;
