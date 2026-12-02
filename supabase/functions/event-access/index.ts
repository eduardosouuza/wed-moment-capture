import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { MAX_UPLOAD_BYTES, sha256, validateMedia, mediaFormat } from '../_shared/media-security.ts';
import { verifyEventPassword } from '../_shared/password.ts';
import { corsHeaders } from '../_shared/cors.ts';

serve(async req => {
  const headers = {
    ...corsHeaders(req.headers.get('origin'), [Deno.env.get('ALLOWED_ORIGINS'), Deno.env.get('ALLOWED_ORIGIN'), Deno.env.get('FRONTEND_URL')]),
    'Cache-Control': 'no-store',
  };
  const respond = (value: unknown, status = 200) => Response.json(value, { status, headers });
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return respond({ error: 'Método inválido' }, 405);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const limit = async (key: string, count: number, seconds = 60) => {
    const { data, error } = await db.rpc('consume_security_limit', { p_key: key, p_limit: count, p_seconds: seconds });
    if (error || data !== true) throw new Error('Muitas tentativas. Aguarde e tente novamente.');
  };
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const ipKey = await sha256(`${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}:${ip}`);
    await limit(`access:${ipKey}`, 120);
    if (Number(req.headers.get('content-length') || 0) > MAX_UPLOAD_BYTES + 65536) return respond({ error: 'Arquivo muito grande' }, 413);
    const isUpload = req.headers.get('content-type')?.includes('multipart/form-data');
    // Bound streamed requests too; Content-Length alone is attacker controlled.
    const reader = req.body?.getReader();
    if (!reader) return respond({ error: 'Corpo obrigatório' }, 400);
    const chunks: Uint8Array[] = [];
    const maxBody = isUpload ? MAX_UPLOAD_BYTES + 65536 : 8192;
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > maxBody) { await reader.cancel(); return respond({ error: 'Arquivo muito grande' }, 413); }
      chunks.push(value);
    }
    const buffer = new Uint8Array(total);
    let cursor = 0;
    for (const chunk of chunks) { buffer.set(chunk, cursor); cursor += chunk.length; }
    const parsed = new Request(req.url, { method: 'POST', headers: req.headers, body: buffer });
    const body = isUpload ? await parsed.formData() : await parsed.json();
    const value = (key: string) => isUpload ? body.get(key) : body[key];
    const action = isUpload ? 'upload' : value('action');
    const eventId = value('eventId');
    const slug = value('slug');
    if ((!eventId && !slug) || (eventId && typeof eventId !== 'string') || (slug && typeof slug !== 'string')) return respond({ error: 'Evento inválido' }, 400);
    const { data: event, error } = await db.from('events').select('*').eq(eventId ? 'id' : 'slug', eventId || slug).single();
    if (error || !event) return respond({ error: 'Evento indisponível' }, 404);
    let owner = false;
    const jwt = req.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
    if (jwt) {
      const { data: { user } } = await db.auth.getUser(jwt);
      if (user) {
        owner = user.id === event.user_id;
        if (!owner) {
          const { data: profile } = await db.from('profiles').select('role').eq('id', user.id).single();
          owner = profile?.role === 'admin';
        }
      }
    }
    const { data: paid, error: paidError } = await db.rpc('event_is_paid', { p_event_id: event.id });
    if (paidError || (!owner && paid !== true)) return respond({ error: 'Evento indisponível' }, 403);
    let authorized = owner;
    const guestToken = value('guestToken');
    if (!authorized && typeof guestToken === 'string' && guestToken.length <= 128) {
      const { data: guest } = await db.from('event_guest_sessions').select('password_version,expires_at')
        .eq('token_hash', await sha256(guestToken)).eq('event_id', event.id).maybeSingle();
      authorized = !!guest && Date.parse(guest.expires_at) > Date.now() && guest.password_version === event.password_hash;
    }
    if (action === 'info' && !authorized && event.requires_password) {
      return respond({ locked: true, event: { id: event.id, slug: event.slug, name: event.name, theme_color: event.theme_color, is_active: true, requires_password: true } });
    }
    let issuedToken: string | undefined;
    if (!authorized && (action === 'unlock' || (action === 'info' && !event.requires_password))) {
      await limit(`unlock:${event.id}:${ipKey}`, 10, 600);
      await limit(`unlock-event:${event.id}`, 300, 600);
      if (event.requires_password) {
        const password = value('password');
        if (typeof password !== 'string' || password.length > 256 || !await verifyEventPassword(password.trim(), event.password_hash)) {
          return respond({ error: 'Senha incorreta' }, 403);
        }
      }
      issuedToken = crypto.randomUUID() + crypto.randomUUID();
      const { error } = await db.from('event_guest_sessions').insert({
        token_hash: await sha256(issuedToken), event_id: event.id, password_version: event.password_hash,
        expires_at: new Date(Date.now() + 2 * 3600_000).toISOString(),
      });
      if (error) throw error;
      authorized = true;
    }
    if (!authorized) return respond({ error: 'Entre novamente no evento para continuar.' }, 403);
    if (action === 'info' || action === 'unlock') {
      // Payment/account fields and password hashes never leave the service endpoint.
      const { password_hash, user_id, subscription_id, payment_id, amount_paid, paid_at, ...publicEvent } = event;
      return respond({ event: publicEvent, guestToken: issuedToken, locked: false });
    }
    if (action === 'list') {
      const offset = Number(value('offset') || 0);
      const count = Math.min(100, Math.max(1, Number(value('limit') || 20)));
      if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(count)) return respond({ error: 'Página inválida' }, 400);
      let query = db.from('media').select('id,media_type,file_path,uploaded_at,moderation_status')
        .eq('event_id', event.id).order('uploaded_at', { ascending: false }).order('id').range(offset, offset + count - 1);
      if (!owner) query = query.eq('is_approved', true).eq('moderation_status', 'approved');
      else if (value('pending')) query = query.eq('moderation_status', 'pending');
      const { data, error } = await query;
      if (error) throw error;
      const items = await Promise.all(data.map(async item => {
        const { data: signed, error } = await db.storage.from('media-bucket').createSignedUrl(item.file_path, 300);
        if (error) throw error;
        return { id: item.id, media_type: item.media_type, uploaded_at: item.uploaded_at, url: signed.signedUrl };
      }));
      return respond({ items });
    }
    if (action === 'upload') {
      if (paid !== true) return respond({ error: 'Evento indisponível' }, 403);
      await limit(`upload:${event.id}:${ipKey}`, 20);
      await limit(`upload-event:${event.id}`, 300);
      const file = value('file');
      if (!(file instanceof File) || file.size > MAX_UPLOAD_BYTES) return respond({ error: 'Arquivo inválido' }, 400);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const type = validateMedia(bytes, file.type);
      const format = mediaFormat(file.type);
      const id = crypto.randomUUID();
      const path = `${event.id}/${id}.${format.extension}`;
      const { error: reserveError } = await db.rpc('reserve_media_upload', { p_event: event.id, p_type: type, p_id: id, p_path: path });
      if (reserveError) return respond({ error: 'Limite de mídia atingido ou evento indisponível.' }, 409);
      try {
        const { error } = await db.storage.from('media-bucket').upload(path, bytes, { contentType: format.mime, upsert: false });
        if (error) throw error;
        const { error: finishError } = await db.rpc('finish_media_upload', { p_id: id, p_size: file.size });
        if (finishError) throw finishError;
      } catch (error) {
        const { error: cleanupError } = await db.storage.from('media-bucket').remove([path]);
        if (!cleanupError) await db.from('media_upload_reservations').delete().eq('id', id);
        throw error;
      }
      // Uploaders keep their local preview; unapproved files never get a public URL.
      return respond({ mediaId: id });
    }
    return respond({ error: 'Ação inválida' }, 400);
  } catch (error) {
    console.error('event-access failed', error instanceof Error ? error.name : 'Error');
    return respond({ error: 'Não foi possível concluir. Confira o acesso e tente novamente.' }, 400);
  }
});
