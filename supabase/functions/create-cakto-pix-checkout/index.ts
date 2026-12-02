import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { CAKTO_PIX_PLANS } from '../_shared/cakto-pix-contract.ts';
import { createCaktoPixCharge } from '../_shared/cakto-checkout.ts';

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN') || 'https://wed-moment-capture.vercel.app';
  const cors = { 'Access-Control-Allow-Origin': origin === allowedOrigin || origin?.startsWith('http://localhost:') ? origin : allowedOrigin, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin' };
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: cors });
  if (Deno.env.get('CAKTO_PIX_ENABLED') !== 'true') return Response.json({ error: 'Pix checkout disabled' }, { status: 503, headers: cors });
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const caktoToken = Deno.env.get('CAKTO_API_TOKEN');
  if (!supabaseUrl || !anonKey || !serviceKey || !caktoToken) return Response.json({ error: 'Checkout unavailable' }, { status: 503, headers: cors });
  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return Response.json({ error: 'Unauthorized' }, { status: 401, headers: cors });
  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401, headers: cors });
  let body: { eventId?: string; planType?: keyof typeof CAKTO_PIX_PLANS };
  try { body = await req.json(); } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }); }
  const planType = body.planType;
  if (!body.eventId || !planType || !(planType in CAKTO_PIX_PLANS)) return Response.json({ error: 'Invalid event or plan' }, { status: 400, headers: cors });
  const plan = CAKTO_PIX_PLANS[planType];
  const offerId = Deno.env.get(plan.offerIdEnv);
  if (!offerId) return Response.json({ error: 'Offer unavailable' }, { status: 503, headers: cors });
  const db = createClient(supabaseUrl, serviceKey);
  const { data: event } = await db.from('events').select('id,user_id').eq('id', body.eventId).maybeSingle();
  if (!event || event.user_id !== user.id) return Response.json({ error: 'Event ownership mismatch' }, { status: 403, headers: cors });
  const { data: active } = await db.from('subscriptions').select('id').eq('event_id', event.id).eq('status', 'active').maybeSingle();
  if (active) return Response.json({ error: 'Event already paid' }, { status: 409, headers: cors });
  const { data: existing } = await db.from('cakto_pix_orders').select('*').eq('event_id', event.id).eq('status', 'pending').maybeSingle();
  let order = existing;
  if (order && order.plan_type !== planType) return Response.json({ error: 'Pending order uses a different plan' }, { status: 409, headers: cors });
  if (!order) {
    const callbackToken = crypto.randomUUID();
    const { data, error } = await db.from('cakto_pix_orders').insert({ user_id: user.id, event_id: event.id, plan_type: planType, amount_cents: plan.amountCents, currency: 'BRL', offer_id: offerId, callback_token: callbackToken }).select('*').single();
    if (error || !data) return Response.json({ error: 'Could not reserve order' }, { status: 409, headers: cors });
    order = data;
  }
  if (!order.provider_order_id) {
    const charge = await createCaktoPixCharge({ token: caktoToken, offerId, planType, orderId: order.id });
    const { data, error } = await db.from('cakto_pix_orders').update({ provider_order_id: charge.id, checkout_url: charge.checkoutUrl, pix_qr_code: charge.pix?.qrCode, pix_copy_paste: charge.pix?.qrCode, expires_at: charge.pix?.expirationDate }).eq('id', order.id).is('provider_order_id', null).select('*').single();
    if (error || !data) return Response.json({ error: 'Could not attach Pix charge' }, { status: 409 });
    order = data;
  }
  return Response.json({ orderId: order.id, providerOrderId: order.provider_order_id, status: order.status, amountCents: order.amount_cents, currency: order.currency, checkoutUrl: order.checkout_url, pixQrCode: order.pix_qr_code, pixCopyPaste: order.pix_copy_paste, expiresAt: order.expires_at }, { status: 200, headers: cors });
});
