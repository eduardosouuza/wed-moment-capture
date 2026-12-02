BEGIN;
CREATE FUNCTION public.protect_media_identity() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user IN ('anon','authenticated') AND
    (NEW.id IS DISTINCT FROM OLD.id OR NEW.event_id IS DISTINCT FROM OLD.event_id OR
     NEW.file_path IS DISTINCT FROM OLD.file_path OR NEW.media_type IS DISTINCT FROM OLD.media_type OR
     NEW.file_size IS DISTINCT FROM OLD.file_size) THEN
    RAISE EXCEPTION 'Media identity is server managed' USING ERRCODE='42501';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER protect_media_identity BEFORE UPDATE ON public.media FOR EACH ROW EXECUTE FUNCTION public.protect_media_identity();
REVOKE INSERT ON public.analytics FROM anon,authenticated;
COMMIT;
