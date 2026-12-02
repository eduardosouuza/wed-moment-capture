import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN') || 'https://wed-moment-capture.vercel.app';
  const cors = { 'Access-Control-Allow-Origin': origin === allowedOrigin || origin?.startsWith('http://localhost:') ? origin : allowedOrigin, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin' };
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: cors });
  if (Deno.env.get('CAKTO_PIX_ENABLED') !== 'true') return Response.json({ error: 'Pix checkout disabled' }, { status: 503, headers: cors });
  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const auth = req.headers.get('Authorization') ?? '';
  if (!url || !anonKey || !serviceKey || !auth.startsWith('Bearer ')) return Response.json({ error: 'Unauthorized' }, { status: 401, headers: cors });
  const userClient = createClient(url, anonKey, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401, headers: cors });
  let body: { orderId?: string };
  try { body = await req.json(); } catch { return Response.json({ error: 'Invalid request' }, { status: 400 }); }
  if (!body.orderId) return Response.json({ error: 'Missing orderId' }, { status: 400, headers: cors });
  const db = createClient(url, serviceKey);
  const { data: order } = await db.from('cakto_pix_orders').select('id,status,amount_cents,currency,checkout_url,pix_qr_code,pix_copy_paste,expires_at').eq('id', body.orderId).eq('user_id', user.id).maybeSingle();
  if (!order) return Response.json({ error: 'Order not found' }, { status: 404, headers: cors });
  return Response.json({ orderId: order.id, status: order.status, amountCents: order.amount_cents, currency: order.currency, checkoutUrl: order.checkout_url, pixQrCode: order.pix_qr_code, pixCopyPaste: order.pix_copy_paste, expiresAt: order.expires_at }, { headers: cors });
});
