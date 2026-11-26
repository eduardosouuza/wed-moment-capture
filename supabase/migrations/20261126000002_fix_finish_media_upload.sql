-- Fix: Recreate finish_media_upload without SET search_path = ''
-- Same issue as enforce_media_limits: %ROWTYPE can't resolve public.events

BEGIN;

DROP FUNCTION IF EXISTS public.finish_media_upload(uuid,integer);

CREATE OR REPLACE FUNCTION public.finish_media_upload(p_id uuid,p_size integer)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    r public.media_upload_reservations%ROWTYPE;
BEGIN
    SELECT * INTO r FROM public.media_upload_reservations WHERE id=p_id AND expires_at>now() FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Upload expirado'; END IF;
    INSERT INTO public.media(id,event_id,file_path,media_type,file_size)
      VALUES(r.id,r.event_id,r.file_path,r.media_type,p_size);
    DELETE FROM public.media_upload_reservations WHERE id=p_id;
    RETURN p_id;
END $$;

REVOKE ALL ON FUNCTION public.finish_media_upload(uuid,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_media_upload(uuid,integer) TO service_role;

COMMIT;