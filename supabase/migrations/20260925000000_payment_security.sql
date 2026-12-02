-- Apply in staging first. This migration does not delete existing customer data.
BEGIN;

CREATE OR REPLACE FUNCTION public.is_lume_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin');
$$;
REVOKE ALL ON FUNCTION public.is_lume_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_lume_admin() TO anon, authenticated, service_role;

-- Replace every historical profile policy, including recursive admin policies.
DO $$ DECLARE p record; BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles'
  LOOP EXECUTE format('DROP POLICY %I ON public.profiles', p.policyname); END LOOP;
END $$;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profile_read ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_lume_admin());
CREATE POLICY profile_update ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid() OR public.is_lume_admin())
  WITH CHECK (id = auth.uid() OR public.is_lume_admin());

CREATE OR REPLACE FUNCTION public.protect_profile_billing() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') AND
     (NEW.id IS DISTINCT FROM OLD.id OR NEW.role IS DISTINCT FROM OLD.role OR
      NEW.plan IS DISTINCT FROM OLD.plan OR NEW.email IS DISTINCT FROM OLD.email) THEN
    RAISE EXCEPTION 'Profile billing and identity fields are server managed' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER protect_profile_billing BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_profile_billing();

-- Financial tables are never writable from a browser, even with a forged profile.
DO $$ DECLARE t text; p record; f record; BEGIN
  FOREACH t IN ARRAY ARRAY['subscriptions', 'pending_subscriptions', 'payment_transactions'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, t);
    END LOOP;
  END LOOP;
  FOR f IN SELECT oid::regprocedure AS signature FROM pg_proc
    WHERE pronamespace = 'public'::regnamespace AND proname IN
    ('claim_pending_subscription','convert_trial_to_paid','activate_trial_on_event','expire_pending_subscriptions') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f.signature);
  END LOOP;
END $$;
GRANT SELECT ON public.subscriptions, public.payment_transactions TO authenticated;
CREATE POLICY subscription_read ON public.subscriptions FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_lume_admin());
CREATE POLICY transaction_read ON public.payment_transactions FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.id = subscription_id AND s.user_id = auth.uid()) OR public.is_lume_admin());

-- A separate immutable receipt prevents replay, without rewriting legacy subscriptions.
CREATE TABLE public.stripe_payment_receipts (
  session_id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  subscription_id uuid NOT NULL REFERENCES public.subscriptions(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.stripe_payment_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.stripe_payment_receipts FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.stripe_payment_receipts TO service_role;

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
