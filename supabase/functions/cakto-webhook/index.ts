import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { verifyCaktoSignature } from '../_shared/cakto-webhook.ts';
import { validateHostedPayment } from '../_shared/cakto-hosted.ts';
import { captureServerProductEvent } from '../_shared/product-analytics.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const secret = Deno.env.get('CAKTO_WEBHOOK_SECRET');
  if (!secret) return Response.json({ error: 'Webhook unavailable' }, { status: 503 });
  const raw = await req.text();
  if (!await verifyCaktoSignature(secret, req.headers.get('X-Cakto-Timestamp') || '', req.headers.get('X-Cakto-Signature') || '', raw)) return Response.json({ error: 'Invalid signature' }, { status: 401 });
  try {
    const payload = JSON.parse(raw);
    if (!['purchase_approved', 'refund', 'chargeback'].includes(payload.event)) return Response.json({ received: true });
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    for (const data of Array.isArray(payload.data) ? payload.data : [payload.data]) {
      if (!data || typeof data.callback !== 'string' || !/^ck_[a-f0-9-]{36}$/.test(data.callback)) continue;
      const { data: order, error } = await db.from('cakto_orders').select('*').eq('id', data.callback).maybeSingle();
      if (error || !order) throw new Error('Order not found');
      validateHostedPayment(data, order, payload.event);
      const { error: applied } = await db.rpc('apply_cakto_order', { p_id: order.id, p_provider_id: data.id, p_status: payload.event === 'purchase_approved' ? 'paid' : 'revoked' });
      if (applied) throw applied;
      await captureServerProductEvent({
        projectKey: Deno.env.get('POSTHOG_PROJECT_KEY'), host: Deno.env.get('POSTHOG_HOST'),
        event: payload.event === 'purchase_approved' ? 'payment_approved' : payload.event === 'refund' ? 'payment_refunded' : 'payment_chargeback',
        userId: order.user_id, reference: data.id,
        properties: { provider: 'cakto', plan_type: order.plan_type, amount: order.amount_cents / 100, currency: 'BRL' },
      });
    }
    return Response.json({ received: true });
  } catch (error) {
    console.error('Cakto webhook failed', error instanceof Error ? error.message : 'unknown');
    return Response.json({ error: 'Could not apply payment' }, { status: 409 });
  }
});
