import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { cleanDeletedMedia, cleanupAuthorized, type DeletionJob } from '../_shared/media-deletion.ts';

// Server-only POST, using service_role bearer. Never expose this key to the browser.
serve(async req => {
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!cleanupAuthorized(req.headers.get('Authorization'), serviceKey)) return new Response('Unauthorized', { status: 401 });
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey!);
  try {
    const result = await cleanDeletedMedia({
      async claim() {
        const { data, error } = await db.rpc('claim_media_deletions', { p_limit: 50 });
        if (error) throw error;
        return data as DeletionJob[];
      },
      async remove(path) {
        const { error } = await db.storage.from('media-bucket').remove([path]);
        if (error) throw error;
      },
      async finish(job, success) {
        const { data, error } = await db.rpc('finish_media_deletion', {
          p_path: job.file_path, p_lease: job.lease_id, p_success: success,
        });
        if (error || data !== true) throw new Error('Deletion acknowledgement failed');
      },
    });
    return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json({ error: 'Media cleanup failed' }, { status: 500 });
  }
});
