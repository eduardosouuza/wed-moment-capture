BEGIN;
-- No FK to events: deletion work must survive the parent's cascade.
CREATE TABLE public.media_deletion_outbox (
  file_path text PRIMARY KEY,
  event_id uuid NOT NULL,
  available_at timestamptz NOT NULL DEFAULT now(),
  lease_id uuid,
  lease_until timestamptz,
  attempts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (split_part(file_path,'/',1) = event_id::text),
  CHECK (file_path ~ '^[0-9a-f-]{36}/[^/]+$' AND file_path !~ '(^|/)\.\.(/|$)')
);
ALTER TABLE public.media_deletion_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.media_deletion_outbox FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.media_deletion_outbox TO service_role;
CREATE INDEX media_deletion_outbox_due ON public.media_deletion_outbox(available_at);

CREATE FUNCTION public.enqueue_deleted_media() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.media_deletion_outbox(file_path,event_id)
  VALUES(OLD.file_path,OLD.event_id) ON CONFLICT(file_path) DO NOTHING;
  RETURN OLD;
END $$;
CREATE TRIGGER enqueue_deleted_media BEFORE DELETE ON public.media
FOR EACH ROW EXECUTE FUNCTION public.enqueue_deleted_media();

CREATE FUNCTION public.enqueue_deleted_event_media() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  -- Capture both completed and in-flight uploads before child cascades.
  -- Delay reservations to let in-flight Storage requests settle before removal.
  INSERT INTO public.media_deletion_outbox(file_path,event_id,available_at)
  SELECT file_path,event_id,now() FROM public.media WHERE event_id=OLD.id
  UNION ALL
  SELECT file_path,event_id,greatest(now()+interval '1 hour',expires_at+interval '1 hour')
    FROM public.media_upload_reservations WHERE event_id=OLD.id
  ON CONFLICT(file_path) DO UPDATE SET available_at=greatest(media_deletion_outbox.available_at,excluded.available_at);
  RETURN OLD;
END $$;
CREATE TRIGGER enqueue_deleted_event_media BEFORE DELETE ON public.events
FOR EACH ROW EXECUTE FUNCTION public.enqueue_deleted_event_media();

CREATE FUNCTION public.claim_media_deletions(p_limit integer DEFAULT 50)
RETURNS SETOF public.media_deletion_outbox
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  WITH batch AS (
    SELECT file_path FROM public.media_deletion_outbox
    WHERE available_at<=now() AND (lease_until IS NULL OR lease_until<=now())
    ORDER BY available_at,file_path LIMIT least(100,greatest(1,p_limit)) FOR UPDATE SKIP LOCKED
  ) UPDATE public.media_deletion_outbox q SET lease_id=gen_random_uuid(),
      lease_until=now()+interval '5 minutes',attempts=q.attempts+1
    FROM batch WHERE q.file_path=batch.file_path RETURNING q.*;
$$;
CREATE FUNCTION public.finish_media_deletion(p_path text,p_lease uuid,p_success boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_success THEN
    DELETE FROM public.media_deletion_outbox WHERE file_path=p_path AND lease_id=p_lease;
  ELSE
    UPDATE public.media_deletion_outbox SET lease_id=NULL,lease_until=NULL,
      available_at=now()+make_interval(secs=>least(3600,30*power(2,least(attempts,6))::integer))
      WHERE file_path=p_path AND lease_id=p_lease;
  END IF;
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.enqueue_deleted_media(),public.enqueue_deleted_event_media(),
  public.claim_media_deletions(integer),public.finish_media_deletion(text,uuid,boolean)
  FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_media_deletions(integer),public.finish_media_deletion(text,uuid,boolean) TO service_role;
COMMIT;
