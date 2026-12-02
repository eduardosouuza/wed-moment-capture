-- Keep existing Stripe purchases recoverable after the Cakto rollout.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE OR REPLACE FUNCTION public.fulfill_stripe_payment(
  p_session_id text, p_user_id uuid, p_plan text, p_amount numeric, p_event_id uuid DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.subscriptions%ROWTYPE; receipt public.stripe_payment_receipts%ROWTYPE;
BEGIN
  IF p_session_id IS NULL OR p_session_id NOT LIKE 'cs_%' OR p_user_id IS NULL OR
     p_plan IS NULL OR p_plan NOT IN ('basico','standard','premium') OR
     p_amount IS NULL OR p_amount <> (CASE p_plan WHEN 'basico' THEN 29.90 WHEN 'standard' THEN 49.90 ELSE 99.90 END) THEN
    RAISE EXCEPTION 'Invalid payment';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(p_session_id, 0));
  SELECT * INTO receipt FROM public.stripe_payment_receipts WHERE session_id = p_session_id;
  IF FOUND THEN
    IF receipt.user_id <> p_user_id THEN RAISE EXCEPTION 'Payment already claimed'; END IF;
    RETURN receipt.subscription_id;
  END IF;
  IF p_event_id IS NOT NULL THEN
    PERFORM 1 FROM public.events WHERE id = p_event_id AND user_id = p_user_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Event ownership mismatch'; END IF;
  END IF;
  SELECT * INTO s FROM public.subscriptions WHERE external_subscription_id = p_session_id FOR UPDATE;
  IF FOUND THEN
    IF s.user_id IS DISTINCT FROM p_user_id OR s.event_id IS DISTINCT FROM p_event_id THEN
      RAISE EXCEPTION 'Payment ownership mismatch';
    END IF;
    UPDATE public.subscriptions SET status = 'active', plan_type = p_plan, amount = p_amount,
      currency = 'BRL', payment_gateway = 'stripe' WHERE id = s.id;
  ELSE
    INSERT INTO public.subscriptions (user_id,event_id,plan_type,status,payment_gateway,external_subscription_id,amount,currency)
      VALUES (p_user_id,p_event_id,p_plan,'active','stripe',p_session_id,p_amount,'BRL') RETURNING * INTO s;
  END IF;
  INSERT INTO public.stripe_payment_receipts(session_id,user_id,subscription_id) VALUES(p_session_id,p_user_id,s.id);
  UPDATE public.profiles SET plan = p_plan WHERE id = p_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profile missing'; END IF;
  IF p_event_id IS NOT NULL THEN
    UPDATE public.events SET subscription_id = s.id, plan = p_plan, payment_status = 'paid',
      max_photos = CASE p_plan WHEN 'basico' THEN 30 WHEN 'standard' THEN 300 ELSE 9999 END,
      max_videos = CASE p_plan WHEN 'basico' THEN 0 WHEN 'standard' THEN 50 ELSE 9999 END
      WHERE id = p_event_id AND user_id = p_user_id;
  END IF;
  UPDATE public.pending_subscriptions SET status = 'claimed', claimed_at = now() WHERE session_id = p_session_id;
  RETURN s.id;
END $$;
REVOKE ALL ON FUNCTION public.fulfill_stripe_payment(text,uuid,text,numeric,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fulfill_stripe_payment(text,uuid,text,numeric,uuid) TO service_role;
COMMIT;
