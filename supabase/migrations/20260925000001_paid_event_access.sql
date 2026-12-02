BEGIN;
-- Only receipts created by the verified Stripe flow grant access.
CREATE OR REPLACE FUNCTION public.has_paid_access(p_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.subscriptions s
    JOIN public.stripe_payment_receipts r ON r.subscription_id = s.id AND r.user_id = s.user_id
    WHERE s.user_id = p_user_id AND s.status = 'active'
      AND (s.expires_at IS NULL OR s.expires_at > now()));
$$;
REVOKE ALL ON FUNCTION public.has_paid_access(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.my_paid_access() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT public.has_paid_access(auth.uid());
$$;
REVOKE ALL ON FUNCTION public.my_paid_access() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.my_paid_access() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.event_is_paid(p_event_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.events e
    JOIN public.subscriptions s ON s.id = e.subscription_id AND s.user_id = e.user_id
    JOIN public.stripe_payment_receipts r ON r.subscription_id = s.id AND r.user_id = s.user_id
    WHERE e.id = p_event_id AND e.is_active AND s.status = 'active'
      AND (s.expires_at IS NULL OR s.expires_at > now()));
$$;
REVOKE ALL ON FUNCTION public.event_is_paid(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.event_is_paid(uuid) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.enforce_paid_event() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.subscriptions%ROWTYPE;
BEGIN
  -- Serialize creates for the same account so limits cannot be raced.
  PERFORM 1 FROM public.profiles WHERE id = NEW.user_id FOR UPDATE;
  IF TG_OP = 'UPDATE' AND auth.role() IN ('anon','authenticated') AND
    (NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.subscription_id IS DISTINCT FROM OLD.subscription_id OR
     NEW.plan IS DISTINCT FROM OLD.plan OR NEW.payment_status IS DISTINCT FROM OLD.payment_status OR
     NEW.max_photos IS DISTINCT FROM OLD.max_photos OR NEW.max_videos IS DISTINCT FROM OLD.max_videos OR
     NEW.payment_id IS DISTINCT FROM OLD.payment_id OR NEW.paid_at IS DISTINCT FROM OLD.paid_at) THEN
    RAISE EXCEPTION 'Payment fields are server managed' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'INSERT' THEN
    SELECT sub.* INTO s FROM public.subscriptions sub
      JOIN public.stripe_payment_receipts r ON r.subscription_id = sub.id AND r.user_id = sub.user_id
      WHERE sub.user_id = NEW.user_id AND sub.status = 'active'
        AND (sub.expires_at IS NULL OR sub.expires_at > now())
        AND (NEW.subscription_id IS NULL OR sub.id = NEW.subscription_id)
      ORDER BY (sub.plan_type = 'premium') DESC, sub.created_at DESC LIMIT 1;
    IF NOT FOUND THEN RAISE EXCEPTION 'Pagamento confirmado obrigatório para criar evento'; END IF;
    -- Existing pricing advertises one active event, unlimited on Premium.
    IF s.plan_type <> 'premium' AND EXISTS (SELECT 1 FROM public.events WHERE user_id = NEW.user_id AND is_active) THEN
      RAISE EXCEPTION 'Seu plano permite um evento ativo';
    END IF;
    NEW.subscription_id := s.id;
    NEW.plan := s.plan_type;
    NEW.payment_status := 'paid';
    NEW.max_photos := CASE s.plan_type WHEN 'basico' THEN 30 WHEN 'standard' THEN 300 ELSE 9999 END;
    NEW.max_videos := CASE s.plan_type WHEN 'basico' THEN 0 WHEN 'standard' THEN 50 ELSE 9999 END;
  ELSIF NEW.is_active AND NOT OLD.is_active THEN
    SELECT * INTO s FROM public.subscriptions WHERE id = NEW.subscription_id;
    IF NOT public.has_paid_access(NEW.user_id) THEN RAISE EXCEPTION 'Pagamento obrigatório'; END IF;
    IF s.plan_type <> 'premium' AND EXISTS (SELECT 1 FROM public.events WHERE user_id = NEW.user_id AND is_active AND id <> NEW.id) THEN
      RAISE EXCEPTION 'Seu plano permite um evento ativo';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enforce_paid_event() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER enforce_paid_event BEFORE INSERT OR UPDATE ON public.events
FOR EACH ROW EXECUTE FUNCTION public.enforce_paid_event();

-- Restrictive policies remain effective even if old permissive policies exist.
CREATE POLICY paid_events_visibility ON public.events AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (user_id = auth.uid() OR public.is_lume_admin() OR public.event_is_paid(id));
CREATE POLICY paid_media_read ON public.media AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM public.events e WHERE e.id = event_id AND e.user_id = auth.uid()) OR
    public.is_lume_admin() OR (public.event_is_paid(event_id) AND is_approved AND moderation_status = 'approved'));
CREATE POLICY paid_media_insert ON public.media AS RESTRICTIVE FOR INSERT TO anon, authenticated
  WITH CHECK (public.event_is_paid(event_id));
COMMIT;
