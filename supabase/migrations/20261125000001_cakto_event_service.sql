-- Additive dependencies of the event-access endpoint used by the frontend.
-- Existing storage visibility and customer media remain unchanged.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE TABLE IF NOT EXISTS public.event_guest_sessions (
  token_hash text PRIMARY KEY, event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  password_version text, expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS public.media_upload_reservations (
  id uuid PRIMARY KEY, event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  media_type text NOT NULL CHECK(media_type IN ('photo','video')),
  file_path text NOT NULL UNIQUE, expires_at timestamptz NOT NULL
);

ALTER TABLE public.event_guest_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_upload_reservations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.event_guest_sessions,public.media_upload_reservations FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.event_guest_sessions,public.media_upload_reservations TO service_role;
CREATE OR REPLACE FUNCTION public.reserve_media_upload(p_event uuid,p_type text,p_id uuid,p_path text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE e public.events%ROWTYPE; used bigint; reserved bigint; cap integer;
BEGIN
  SELECT * INTO e FROM public.events WHERE id=p_event FOR UPDATE;
  IF NOT FOUND OR NOT public.event_is_paid(p_event) THEN RAISE EXCEPTION 'Evento indisponível'; END IF;
  IF p_type NOT IN ('photo','video') OR split_part(p_path,'/',1) <> p_event::text THEN RAISE EXCEPTION 'Upload inválido'; END IF;
  cap := CASE p_type WHEN 'photo' THEN e.max_photos ELSE e.max_videos END;
  SELECT count(*) INTO used FROM public.media WHERE event_id=p_event AND media_type=p_type;
  SELECT count(*) INTO reserved FROM public.media_upload_reservations WHERE event_id=p_event AND media_type=p_type AND expires_at>now();
  IF cap IS NULL OR used+reserved>=cap THEN RAISE EXCEPTION 'Limite de mídia atingido'; END IF;
  INSERT INTO public.media_upload_reservations VALUES(p_id,p_event,p_type,p_path,now()+interval '10 minutes');
END $$;

CREATE OR REPLACE FUNCTION public.finish_media_upload(p_id uuid,p_size integer)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE r public.media_upload_reservations%ROWTYPE;
BEGIN
  SELECT * INTO r FROM public.media_upload_reservations WHERE id=p_id AND expires_at>now() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Upload expirado'; END IF;
  INSERT INTO public.media(id,event_id,file_path,media_type,file_size)
    VALUES(r.id,r.event_id,r.file_path,r.media_type,p_size);
  DELETE FROM public.media_upload_reservations WHERE id=p_id;
  RETURN p_id;
END $$;
REVOKE ALL ON FUNCTION public.consume_security_limit(text,integer,integer), public.reserve_media_upload(uuid,text,uuid,text), public.finish_media_upload(uuid,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.consume_security_limit(text,integer,integer), public.reserve_media_upload(uuid,text,uuid,text), public.finish_media_upload(uuid,integer) TO service_role;

COMMIT;
