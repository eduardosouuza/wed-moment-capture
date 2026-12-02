BEGIN;
SET LOCAL lock_timeout = '5s';
-- Some production installations predate the receipt/rate-limit migrations.
-- Add their prerequisites without replaying historical destructive migrations.
CREATE TABLE IF NOT EXISTS public.stripe_payment_receipts (
  session_id text PRIMARY KEY, user_id uuid NOT NULL REFERENCES auth.users(id),
  subscription_id uuid NOT NULL REFERENCES public.subscriptions(id), created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.stripe_payment_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.stripe_payment_receipts FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.stripe_payment_receipts TO service_role;

CREATE TABLE public.legacy_subscription_access (
  subscription_id uuid PRIMARY KEY REFERENCES public.subscriptions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id), preserved_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.legacy_subscription_access ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.legacy_subscription_access FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.legacy_subscription_access TO service_role;
-- Preserve only access that existed before the Cakto rollout. This is not a
-- provider payment receipt and never accepts future browser-created records.
INSERT INTO public.legacy_subscription_access(subscription_id,user_id)
  SELECT id,user_id FROM public.subscriptions WHERE status='active' AND user_id IS NOT NULL
    AND payment_gateway <> 'cakto';

CREATE TABLE IF NOT EXISTS public.security_rate_limits (
  key text PRIMARY KEY,hits integer NOT NULL,expires_at timestamptz NOT NULL
);
ALTER TABLE public.security_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.security_rate_limits FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.security_rate_limits TO service_role;
CREATE OR REPLACE FUNCTION public.consume_security_limit(p_key text,p_limit integer,p_seconds integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE n integer;
BEGIN
  IF p_limit < 1 OR p_seconds < 1 THEN RETURN false; END IF;
  INSERT INTO public.security_rate_limits AS r(key,hits,expires_at)
    VALUES(p_key,1,now()+make_interval(secs=>p_seconds))
    ON CONFLICT(key) DO UPDATE SET
      hits=CASE WHEN r.expires_at<=now() THEN 1 ELSE r.hits+1 END,
      expires_at=CASE WHEN r.expires_at<=now() THEN excluded.expires_at ELSE r.expires_at END
    RETURNING hits INTO n;
  RETURN n<=p_limit;
END $$;
REVOKE ALL ON FUNCTION public.consume_security_limit(text,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.consume_security_limit(text,integer,integer) TO service_role;

CREATE TABLE public.cakto_orders (
  id text PRIMARY KEY CHECK (id ~ '^ck_[a-f0-9-]{36}$'),
  email text NOT NULL,
  user_id uuid REFERENCES auth.users(id),
  event_id uuid REFERENCES public.events(id),
  plan_type text NOT NULL CHECK (plan_type IN ('basico','standard','premium')),
  offer_id text NOT NULL,
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  provider_order_id text UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','revoked')),
  subscription_id uuid REFERENCES public.subscriptions(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.cakto_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cakto_orders FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.cakto_orders TO service_role;

CREATE FUNCTION public.claim_cakto_order(p_id text, p_user_id uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.cakto_orders%ROWTYPE; s public.subscriptions%ROWTYPE; buyer auth.users%ROWTYPE;
BEGIN
  SELECT * INTO o FROM public.cakto_orders WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR o.status <> 'paid' THEN RAISE EXCEPTION 'Payment not confirmed'; END IF;
  SELECT * INTO buyer FROM auth.users WHERE id=p_user_id;
  IF NOT FOUND OR buyer.email_confirmed_at IS NULL OR lower(trim(buyer.email)) <> lower(trim(o.email)) OR
    (o.user_id IS NOT NULL AND o.user_id <> p_user_id) THEN RAISE EXCEPTION 'Payment ownership mismatch'; END IF;
  IF o.subscription_id IS NOT NULL THEN RETURN o.subscription_id; END IF;
  IF o.event_id IS NOT NULL THEN
    PERFORM 1 FROM public.events WHERE id=o.event_id AND user_id=p_user_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Event ownership mismatch'; END IF;
    SELECT * INTO s FROM public.subscriptions WHERE event_id=o.event_id FOR UPDATE;
    IF FOUND AND s.status='active' THEN RAISE EXCEPTION 'Event already paid'; END IF;
  END IF;
  IF s.id IS NOT NULL THEN
    UPDATE public.subscriptions SET user_id=p_user_id,plan_type=o.plan_type,status='active',payment_gateway='cakto',
      external_subscription_id=o.provider_order_id,amount=o.amount_cents/100.0,currency='BRL' WHERE id=s.id;
  ELSE
    INSERT INTO public.subscriptions(user_id,event_id,plan_type,status,payment_gateway,external_subscription_id,amount,currency)
      VALUES(p_user_id,o.event_id,o.plan_type,'active','cakto',o.provider_order_id,o.amount_cents/100.0,'BRL') RETURNING * INTO s;
  END IF;
  UPDATE public.profiles SET plan=o.plan_type WHERE id=p_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profile missing'; END IF;
  IF o.event_id IS NOT NULL THEN
    UPDATE public.events SET subscription_id=s.id,plan=o.plan_type,payment_status='paid',is_trial=false,trial_expires_at=NULL,
      max_photos=CASE o.plan_type WHEN 'basico' THEN 30 WHEN 'standard' THEN 300 ELSE 9999 END,
      max_videos=CASE o.plan_type WHEN 'basico' THEN 0 WHEN 'standard' THEN 50 ELSE 9999 END
      WHERE id=o.event_id AND user_id=p_user_id;
  END IF;
  UPDATE public.cakto_orders SET user_id=p_user_id,subscription_id=s.id,updated_at=now() WHERE id=p_id;
  RETURN s.id;
END $$;

CREATE FUNCTION public.apply_cakto_order(p_id text,p_provider_id text,p_status text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.cakto_orders%ROWTYPE;
BEGIN
  SELECT * INTO o FROM public.cakto_orders WHERE id=p_id FOR UPDATE;
  IF NOT FOUND OR p_status NOT IN ('paid','revoked') OR p_provider_id IS NULL OR p_provider_id='' THEN RAISE EXCEPTION 'Invalid payment'; END IF;
  IF o.provider_order_id IS NOT NULL AND o.provider_order_id <> p_provider_id THEN RAISE EXCEPTION 'Provider mismatch'; END IF;
  -- Revocation is terminal, including when its webhook arrives before approval.
  IF o.status='revoked' THEN RETURN; END IF;
  UPDATE public.cakto_orders SET status=p_status,provider_order_id=p_provider_id,updated_at=now() WHERE id=p_id;
  IF p_status='paid' AND o.user_id IS NOT NULL THEN
    PERFORM public.claim_cakto_order(p_id,o.user_id);
  ELSIF p_status='revoked' AND o.subscription_id IS NOT NULL THEN
    UPDATE public.subscriptions SET status='canceled' WHERE id=o.subscription_id AND payment_gateway='cakto';
    UPDATE public.events SET payment_status='unpaid' WHERE subscription_id=o.subscription_id;
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.claim_cakto_order(text,uuid) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.apply_cakto_order(text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_cakto_order(text,uuid),public.apply_cakto_order(text,text,text) TO service_role;
CREATE FUNCTION public.subscription_has_receipt(p_subscription uuid,p_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT EXISTS(SELECT 1 FROM public.stripe_payment_receipts WHERE subscription_id=p_subscription AND user_id=p_user)
 OR EXISTS(SELECT 1 FROM public.legacy_subscription_access WHERE subscription_id=p_subscription AND user_id=p_user)
 OR EXISTS(SELECT 1 FROM public.cakto_orders WHERE subscription_id=p_subscription AND user_id=p_user AND status='paid');
$$;
REVOKE ALL ON FUNCTION public.subscription_has_receipt(uuid,uuid) FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.has_paid_access(p_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.subscriptions s
    
    WHERE s.user_id = p_user_id AND public.subscription_has_receipt(s.id,s.user_id) AND s.status = 'active'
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
    
    WHERE public.subscription_has_receipt(s.id,s.user_id) AND e.id = p_event_id AND e.is_active AND s.status = 'active'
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
      
      WHERE sub.user_id = NEW.user_id AND public.subscription_has_receipt(sub.id,sub.user_id) AND sub.status = 'active'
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

-- Run after the existing trial initializer and entitlement guard. Only a
-- server-confirmed Cakto receipt may supply these fields; ordinary trials stay.
CREATE FUNCTION public.attach_cakto_event_entitlement() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE s public.subscriptions%ROWTYPE;
BEGIN
  PERFORM 1 FROM public.profiles WHERE id=NEW.user_id FOR UPDATE;
  SELECT sub.* INTO s FROM public.subscriptions sub JOIN public.cakto_orders o ON o.subscription_id=sub.id
    WHERE sub.user_id=NEW.user_id AND o.user_id=sub.user_id AND o.status='paid' AND sub.status='active'
      AND (sub.expires_at IS NULL OR sub.expires_at>now())
    ORDER BY (sub.plan_type='premium') DESC,sub.created_at DESC LIMIT 1;
  IF NOT FOUND THEN RETURN NEW; END IF;
  IF s.plan_type <> 'premium' AND EXISTS(SELECT 1 FROM public.events WHERE user_id=NEW.user_id AND is_active) THEN
    RAISE EXCEPTION 'Seu plano permite um evento ativo';
  END IF;
  NEW.subscription_id:=s.id; NEW.plan:=s.plan_type; NEW.payment_status:='paid';
  NEW.is_trial:=false; NEW.trial_expires_at:=NULL; NEW.photo_limit:=NULL;
  NEW.max_photos:=CASE s.plan_type WHEN 'basico' THEN 30 WHEN 'standard' THEN 300 ELSE 9999 END;
  NEW.max_videos:=CASE s.plan_type WHEN 'basico' THEN 0 WHEN 'standard' THEN 50 ELSE 9999 END;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.attach_cakto_event_entitlement() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER zzz_attach_cakto_event_entitlement BEFORE INSERT ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.attach_cakto_event_entitlement();
COMMIT;
