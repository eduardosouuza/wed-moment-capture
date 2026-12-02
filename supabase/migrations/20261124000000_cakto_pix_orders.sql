BEGIN;
CREATE TABLE public.cakto_pix_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  event_id uuid NOT NULL REFERENCES public.events(id),
  plan_type text NOT NULL CHECK (plan_type IN ('basico','standard','premium')),
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  currency text NOT NULL DEFAULT 'BRL' CHECK (currency = 'BRL'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','expired','refunded')),
  provider_order_id text UNIQUE,
  offer_id text NOT NULL,
  callback_token text NOT NULL UNIQUE,
  checkout_url text,
  pix_qr_code text,
  pix_copy_paste text,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(event_id)
);
CREATE UNIQUE INDEX cakto_pix_subscription_once ON public.subscriptions(event_id) WHERE payment_gateway='cakto_pix';
ALTER TABLE public.cakto_pix_orders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cakto_pix_orders FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.cakto_pix_orders TO service_role;

CREATE TABLE public.cakto_pix_events (
  provider_event_id text PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES public.cakto_pix_orders(id),
  event_name text NOT NULL,
  payload jsonb NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.cakto_pix_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.cakto_pix_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.cakto_pix_events TO service_role;

CREATE OR REPLACE FUNCTION public.apply_cakto_pix_event(
  p_provider_event_id text, p_order_id uuid, p_target_status text, p_event_payload jsonb
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o public.cakto_pix_orders%ROWTYPE;
BEGIN
  SELECT * INTO o FROM public.cakto_pix_orders WHERE id=p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order not found'; END IF;
  IF EXISTS (SELECT 1 FROM public.cakto_pix_events WHERE provider_event_id=p_provider_event_id) THEN RETURN false; END IF;
  IF o.status=p_target_status THEN RETURN false; END IF;
  IF NOT ((o.status='pending' AND p_target_status IN ('paid','expired')) OR
          (o.status='paid' AND p_target_status='refunded') OR o.status=p_target_status) THEN
    RAISE EXCEPTION 'invalid order state transition';
  END IF;
  INSERT INTO public.cakto_pix_events(provider_event_id,order_id,event_name,payload)
    VALUES(p_provider_event_id,p_order_id,coalesce(p_event_payload->>'event','unknown'),p_event_payload);
  UPDATE public.cakto_pix_orders SET status=p_target_status, updated_at=now() WHERE id=p_order_id;
  IF p_target_status='paid' AND o.status='pending' THEN
    INSERT INTO public.subscriptions(user_id,event_id,plan_type,status,payment_gateway,external_subscription_id,amount,currency)
      VALUES(o.user_id,o.event_id,o.plan_type,'active','cakto_pix',o.provider_order_id,o.amount_cents/100.0,'BRL')
      ON CONFLICT (event_id) DO UPDATE SET status='active',plan_type=EXCLUDED.plan_type,amount=EXCLUDED.amount,payment_gateway='cakto_pix',external_subscription_id=EXCLUDED.external_subscription_id
      WHERE subscriptions.payment_gateway='cakto_pix';
    UPDATE public.events SET payment_status='paid' WHERE id=o.event_id AND user_id=o.user_id;
  ELSIF p_target_status='refunded' THEN
    UPDATE public.subscriptions SET status='canceled' WHERE event_id=o.event_id AND user_id=o.user_id AND payment_gateway='cakto_pix';
    UPDATE public.events SET payment_status='unpaid' WHERE id=o.event_id AND user_id=o.user_id;
  END IF;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.apply_cakto_pix_event(text,uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.apply_cakto_pix_event(text,uuid,text,jsonb) TO service_role;
COMMIT;
