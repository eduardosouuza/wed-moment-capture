import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Invoke from a server scheduler with a separate random MAINTENANCE_SECRET.
serve(async req => {
  const secret = Deno.env.get('MAINTENANCE_SECRET');
  if (!secret || req.headers.get('Authorization') !== `Bearer ${secret}`) return new Response('Unauthorized', { status: 401 });
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  try {
    const before = new Date(Date.now() - 3600_000).toISOString();
    const { data, error } = await db.from('media_upload_reservations').select('id,file_path').lt('expires_at', before).limit(100);
    if (error) throw error;
    let removed = 0;
    for (const reservation of data) {
      const { data: media, error: lookupError } = await db.from('media').select('id').eq('id', reservation.id).maybeSingle();
      if (lookupError) throw lookupError;
      if (!media) {
        const { error } = await db.storage.from('media-bucket').remove([reservation.file_path]);
        if (error) throw error;
      }
      const { error } = await db.from('media_upload_reservations').delete().eq('id', reservation.id);
      if (error) throw error;
      removed++;
    }
    const results = await Promise.all([
      db.from('event_guest_sessions').delete().lt('expires_at', before),
      db.from('security_rate_limits').delete().lt('expires_at', before),
    ]);
    if (results.some(result => result.error)) throw new Error('Cleanup failed');
    return Response.json({ removed });
  } catch {
    return Response.json({ error: 'Maintenance failed' }, { status: 500 });
  }
});
