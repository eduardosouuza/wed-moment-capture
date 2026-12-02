-- Catalog-confirmed defaults: free / pending / 300 photos / 50 videos / 15 sec.
-- Existing trigger_auto_activate_trial runs before this zz_ trigger and retains
-- the 30-minute, 5-photo trial. No RLS or guest/upload policy is changed.
BEGIN;
SET LOCAL lock_timeout = '3s';

CREATE OR REPLACE FUNCTION public.guard_event_entitlement_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_role text := COALESCE(NULLIF(auth.role(), ''), current_user);
  v_new jsonb := to_jsonb(NEW);
  v_old jsonb;
  v_field text;
BEGIN
  IF v_role NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Browser-created events remain ordinary pending/free trials. A paid state
    -- or expanded paid limits must be written by a server-controlled path.
    IF (v_new ? 'payment_status' AND COALESCE(v_new->>'payment_status', 'pending') <> 'pending') OR
       (v_new ? 'plan' AND COALESCE(v_new->>'plan', 'free') <> 'free') OR
       (v_new ? 'payment_id' AND v_new->'payment_id' IS DISTINCT FROM 'null'::jsonb) OR
       (v_new ? 'paid_at' AND v_new->'paid_at' IS DISTINCT FROM 'null'::jsonb) OR
       (v_new ? 'subscription_id' AND v_new->'subscription_id' IS DISTINCT FROM 'null'::jsonb) OR
       (v_new ? 'max_photos' AND NULLIF(v_new->>'max_photos', '') IS NOT NULL AND
         (v_new->>'max_photos')::integer > 300) OR
       (v_new ? 'max_videos' AND NULLIF(v_new->>'max_videos', '') IS NOT NULL AND
         (v_new->>'max_videos')::integer > 50) OR
       (v_new ? 'max_video_duration' AND NULLIF(v_new->>'max_video_duration', '') IS NOT NULL AND
         (v_new->>'max_video_duration')::integer > 15) THEN
      RAISE EXCEPTION 'Event payment and entitlement fields are server managed'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  v_old := to_jsonb(OLD);
  FOREACH v_field IN ARRAY ARRAY[
    'user_id', 'plan', 'payment_status', 'payment_id', 'paid_at',
    'subscription_id', 'max_photos', 'max_videos', 'max_video_duration',
    'photo_limit', 'photo_count', 'is_trial', 'trial_started_at', 'trial_expires_at'
  ] LOOP
    -- JSON lookup keeps the trigger compatible with schema generations that
    -- do not have every legacy trial or payment column.
    IF v_new ? v_field AND v_old ? v_field AND
       v_new->v_field IS DISTINCT FROM v_old->v_field THEN
      RAISE EXCEPTION 'Event entitlement fields are server managed'
        USING ERRCODE = '42501';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_event_entitlement_fields() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS zz_guard_event_entitlement_fields ON public.events;
CREATE TRIGGER zz_guard_event_entitlement_fields
BEFORE INSERT OR UPDATE ON public.events
FOR EACH ROW EXECUTE FUNCTION public.guard_event_entitlement_fields();

-- Public SECURITY DEFINER trial RPCs bypass row ownership unless held server-side.
REVOKE ALL ON FUNCTION public.activate_trial_on_event(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.convert_trial_to_paid(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.convert_trial_to_paid(uuid, uuid) TO service_role;

COMMIT;
