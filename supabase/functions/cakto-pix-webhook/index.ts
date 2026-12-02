import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { mapCaktoPixEvent, sanitizeCaktoWebhookPayload, validateCaktoEvent, verifyCaktoSignature } from '../_shared/cakto-webhook.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const secret = Deno.env.get('CAKTO_WEBHOOK_SECRET');
  const timestamp = req.headers.get('X-Cakto-Timestamp') ?? '';
  const signature = req.headers.get('X-Cakto-Signature') ?? '';
  if (!secret) return Response.json({ error: 'Webhook unavailable' }, { status: 503 });
  const rawBody = await req.text();
  if (!(await verifyCaktoSignature(secret, timestamp, signature, rawBody))) return Response.json({ error: 'Invalid signature' }, { status: 401 });

  let payload: { secret?: string; event?: string; data?: Record<string, unknown> };
  try { payload = JSON.parse(rawBody); } catch { return Response.json({ error: 'Invalid payload' }, { status: 400 }); }
  const eventName = payload.event;
  const data = payload.data;
  const target = eventName ? mapCaktoPixEvent(eventName) : null;
  if (!eventName || !target || !data || typeof data.id !== 'string' || data.paymentMethod !== 'pix') {
    return Response.json({ error: 'Unsupported Pix event' }, { status: 400 });
  }
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return Response.json({ error: 'Webhook unavailable' }, { status: 503 });
  const db = createClient(url, key);
  const { data: order, error: lookupError } = await db.from('cakto_pix_orders')
    .select('id,user_id,event_id,plan_type,amount_cents,currency,status,provider_order_id,offer_id,callback_token')
    .eq('provider_order_id', data.id).maybeSingle();
  if (lookupError || !order) return Response.json({ error: 'Order not found' }, { status: 404 });
  if (!validateCaktoEvent(data as never, order)) {
    return Response.json({ error: 'Order mismatch' }, { status: 409 });
  }
  const sanitizedPayload = sanitizeCaktoWebhookPayload(eventName, data);
  const { error } = await db.rpc('apply_cakto_pix_event', {
    p_provider_event_id: `${data.id}:${eventName}`,
    p_order_id: order.id,
    p_target_status: target,
    p_event_payload: sanitizedPayload,
  });
  if (error) return Response.json({ error: 'Could not apply event' }, { status: 409 });
  return Response.json({ received: true }, { status: 200 });
});
