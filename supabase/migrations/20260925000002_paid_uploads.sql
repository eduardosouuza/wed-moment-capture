BEGIN;
CREATE POLICY paid_storage_upload ON storage.objects AS RESTRICTIVE FOR INSERT TO anon, authenticated
WITH CHECK (bucket_id <> 'media-bucket' OR EXISTS (
  SELECT 1 FROM public.events e WHERE e.id::text = (storage.foldername(name))[1]
    AND public.event_is_paid(e.id)
));
CREATE POLICY no_guest_storage_overwrite ON storage.objects AS RESTRICTIVE FOR UPDATE TO anon, authenticated
USING (bucket_id <> 'media-bucket' OR EXISTS (
  SELECT 1 FROM public.events e WHERE e.id::text = (storage.foldername(name))[1] AND e.user_id = auth.uid()
)) WITH CHECK (bucket_id <> 'media-bucket' OR EXISTS (
  SELECT 1 FROM public.events e WHERE e.id::text = (storage.foldername(name))[1] AND e.user_id = auth.uid()
));

CREATE OR REPLACE FUNCTION public.enforce_media_limits() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE e public.events%ROWTYPE; used bigint; limit_count integer;
BEGIN
  SELECT * INTO e FROM public.events WHERE id = NEW.event_id FOR UPDATE;
  IF NOT FOUND OR NOT public.event_is_paid(e.id) THEN RAISE EXCEPTION 'Evento indisponível'; END IF;
  IF split_part(NEW.file_path, '/', 1) <> e.id::text THEN RAISE EXCEPTION 'Arquivo de outro evento'; END IF;
  IF NEW.media_type NOT IN ('photo','video') THEN RAISE EXCEPTION 'Tipo de mídia inválido'; END IF;
  limit_count := CASE NEW.media_type WHEN 'photo' THEN e.max_photos ELSE e.max_videos END;
  SELECT count(*) INTO used FROM public.media WHERE event_id = e.id AND media_type = NEW.media_type;
  IF limit_count IS NULL OR used >= limit_count THEN RAISE EXCEPTION 'Limite de mídia atingido'; END IF;
  NEW.is_approved := NOT coalesce((to_jsonb(e)->>'moderation_enabled')::boolean, false);
  NEW.moderation_status := CASE WHEN NEW.is_approved THEN 'approved' ELSE 'pending' END;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enforce_media_limits() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER enforce_media_limits BEFORE INSERT ON public.media FOR EACH ROW EXECUTE FUNCTION public.enforce_media_limits();
COMMIT;
