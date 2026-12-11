CREATE UNIQUE INDEX messages_inbound_ref_key ON public.messages (user_id, supplier_id) WHERE direction = 'in' AND supplier_id IS NOT NULL;

-- Saves one reply sent to a Bookaah number. Returns what happened: saved, duplicate or no_account.
CREATE OR REPLACE FUNCTION public.receive_text(p_to text, p_from text, p_body text, p_ref text, p_stop boolean)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user uuid;
  v_client uuid;
BEGIN
  SELECT user_id INTO v_user FROM public.accounts
   WHERE bookaah_number = p_to AND number_status = 'active';
  IF v_user IS NULL THEN RETURN 'no_account'; END IF;

  INSERT INTO public.clients (user_id, phone) VALUES (v_user, p_from)
  ON CONFLICT (user_id, phone) DO UPDATE SET phone = EXCLUDED.phone
  RETURNING id INTO v_client;

  BEGIN
    INSERT INTO public.messages (user_id, client_id, direction, sender, body, credits, delivery, supplier_id)
    VALUES (v_user, v_client, 'in', 'client', p_body, 0, 'received', p_ref);
  EXCEPTION WHEN unique_violation THEN
    RETURN 'duplicate';
  END;

  UPDATE public.clients
     SET last_message_at = now(),
         opted_out = opted_out OR p_stop
   WHERE id = v_client;

  RETURN 'saved';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.receive_text(text, text, text, text, boolean) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.receive_text(text, text, text, text, boolean) TO service_role;