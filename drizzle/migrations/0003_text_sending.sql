ALTER TABLE public.messages DROP CONSTRAINT messages_delivery_check;
ALTER TABLE public.messages
  ADD CONSTRAINT messages_delivery_check CHECK (delivery IN ('waiting','sending','sent','failed','received')),
  ADD COLUMN supplier_id text,
  ADD COLUMN send_error text,
  ADD COLUMN sent_at timestamptz;

-- Takes the credits for one waiting text and marks it as sending, in one step, so a text is never charged or sent twice.
CREATE OR REPLACE FUNCTION public.claim_text_send(p_user uuid, p_message uuid, p_credits integer)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_credits < 1 THEN RETURN 'not_waiting'; END IF;

  UPDATE public.messages
     SET delivery = 'sending', credits = p_credits, send_error = NULL
   WHERE id = p_message AND user_id = p_user AND direction = 'out' AND delivery = 'waiting';
  IF NOT FOUND THEN RETURN 'not_waiting'; END IF;

  UPDATE public.accounts
     SET credits = credits - p_credits
   WHERE user_id = p_user
     AND number_status = 'active'
     AND bookaah_number IS NOT NULL
     AND credits >= p_credits
     AND period_ends_at > now();
  IF NOT FOUND THEN
    UPDATE public.messages SET delivery = 'failed', send_error = 'no_credits' WHERE id = p_message;
    RETURN 'no_credits';
  END IF;

  RETURN 'ok';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_text_send(uuid, uuid, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_text_send(uuid, uuid, integer) TO service_role;

-- Marks a sending text as sent, or as failed with its credits given back.
CREATE OR REPLACE FUNCTION public.settle_text_send(p_user uuid, p_message uuid, p_ok boolean, p_supplier_id text, p_error text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_credits integer;
BEGIN
  IF p_ok THEN
    UPDATE public.messages
       SET delivery = 'sent', supplier_id = p_supplier_id, sent_at = now(), send_error = NULL
     WHERE id = p_message AND user_id = p_user AND delivery = 'sending';
    RETURN;
  END IF;

  UPDATE public.messages
     SET delivery = 'failed', send_error = left(coalesce(p_error, 'failed'), 200)
   WHERE id = p_message AND user_id = p_user AND delivery = 'sending'
  RETURNING credits INTO v_credits;
  IF FOUND THEN
    UPDATE public.accounts SET credits = credits + v_credits WHERE user_id = p_user;
  END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.settle_text_send(uuid, uuid, boolean, text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.settle_text_send(uuid, uuid, boolean, text, text) TO service_role;