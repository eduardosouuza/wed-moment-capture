import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env' });

const supabase = createClient(
  process.env.VITE_SUPABASE_URL, 
  process.env.SUPABASE_SERVICE_ROLE_KEY, 
  { auth: { autoRefreshToken: false, persistSession: false } }
);

async function applyFix() {
  // Apply the fix migration using direct SQL via pgmeta
  const sql = `
BEGIN;
DROP TRIGGER IF EXISTS enforce_media_limits ON public.media;
DROP FUNCTION IF EXISTS public.enforce_media_limits();
CREATE OR REPLACE FUNCTION public.enforce_media_limits() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
    e public.events%ROWTYPE;
    used bigint;
    limit_count integer;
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
GRANT EXECUTE ON FUNCTION public.enforce_media_limits() TO service_role;
CREATE TRIGGER enforce_media_limits BEFORE INSERT ON public.media
FOR EACH ROW EXECUTE FUNCTION public.enforce_media_limits();
COMMIT;
  `;

  // Use the pgmeta exec_sql RPC if available, otherwise use raw query
  try {
    const { data, error } = await supabase.rpc('exec_sql', { sql });
    console.log('Result:', data, error);
  } catch (e) {
    console.log('exec_sql not available, trying raw...');
    // Try using the postgres connection directly
    const { data, error } = await supabase
      .from('_pgmeta')
      .select('*')
      .limit(1);
    console.log('pgmeta:', data, error);
  }
}

applyFix().catch(console.error);