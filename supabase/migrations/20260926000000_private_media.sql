BEGIN;
UPDATE storage.buckets SET public = false, file_size_limit = 20971520,
  allowed_mime_types = ARRAY['image/jpeg','video/webm'] WHERE id = 'media-bucket';
-- Service endpoint owns all guest reads/uploads. Old permissive policies cannot bypass this.
CREATE POLICY private_media_storage ON storage.objects AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (bucket_id <> 'media-bucket') WITH CHECK (bucket_id <> 'media-bucket');
CREATE POLICY private_event_details ON public.events AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (user_id = auth.uid() OR public.is_lume_admin());
CREATE POLICY private_media_metadata ON public.media AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (EXISTS(SELECT 1 FROM public.events e WHERE e.id = event_id AND e.user_id = auth.uid()) OR public.is_lume_admin());
REVOKE INSERT ON public.media FROM anon, authenticated;

CREATE TABLE public.event_guest_sessions (
  token_hash text PRIMARY KEY, event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  password_version text, expires_at timestamptz NOT NULL
);
CREATE TABLE public.security_rate_limits (
  key text PRIMARY KEY, hits integer NOT NULL, expires_at timestamptz NOT NULL
);
CREATE TABLE public.media_upload_reservations (
  id uuid PRIMARY KEY, event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  media_type text NOT NULL CHECK(media_type IN ('photo','video')),
  file_path text NOT NULL UNIQUE, expires_at timestamptz NOT NULL
);
ALTER TABLE public.event_guest_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_upload_reservations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.event_guest_sessions, public.security_rate_limits, public.media_upload_reservations FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.event_guest_sessions, public.security_rate_limits, public.media_upload_reservations TO service_role;

CREATE FUNCTION public.consume_security_limit(p_key text, p_limit integer, p_seconds integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE n integer;
BEGIN
  INSERT INTO public.security_rate_limits AS r(key,hits,expires_at)
  VALUES(p_key,1,now()+make_interval(secs=>p_seconds))
  ON CONFLICT(key) DO UPDATE SET
    hits = CASE WHEN r.expires_at <= now() THEN 1 ELSE r.hits+1 END,
    expires_at = CASE WHEN r.expires_at <= now() THEN excluded.expires_at ELSE r.expires_at END
  RETURNING hits INTO n;
  RETURN n <= p_limit;
END $$;

CREATE FUNCTION public.reserve_media_upload(p_event uuid,p_type text,p_id uuid,p_path text)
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

CREATE FUNCTION public.finish_media_upload(p_id uuid,p_size integer)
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
