BEGIN;
CREATE TABLE public.stripe_payment_revocations (
  session_id text PRIMARY KEY, reason text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.stripe_payment_revocations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.stripe_payment_revocations FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.stripe_payment_revocations TO service_role;
CREATE FUNCTION public.revoke_stripe_payment(p_session_id text,p_reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended(p_session_id,0));
  INSERT INTO public.stripe_payment_revocations(session_id,reason) VALUES(p_session_id,p_reason)
    ON CONFLICT(session_id) DO NOTHING;
  UPDATE public.subscriptions SET status='canceled' WHERE external_subscription_id=p_session_id;
END $$;
REVOKE ALL ON FUNCTION public.revoke_stripe_payment(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_stripe_payment(text,text) TO service_role;
CREATE FUNCTION public.prevent_revoked_subscription() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.status='active' AND EXISTS(SELECT 1 FROM public.stripe_payment_revocations WHERE session_id=NEW.external_subscription_id) THEN
    RAISE EXCEPTION 'Payment revoked';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER prevent_revoked_subscription BEFORE INSERT OR UPDATE ON public.subscriptions
FOR EACH ROW EXECUTE FUNCTION public.prevent_revoked_subscription();
COMMIT;
