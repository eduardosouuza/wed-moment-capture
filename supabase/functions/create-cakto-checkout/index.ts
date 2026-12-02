import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { caktoPlan, caktoCheckoutUrl, caktoOfferId, CAKTO_HOSTED_OFFERS } from '../_shared/cakto-hosted.ts';
import { CAKTO_PIX_PLANS } from '../_shared/cakto-pix-contract.ts';
import { rateLimit, getClientIp } from '../_shared/rate-limit.ts';
import { corsHeaders } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  const headers = corsHeaders(req.headers.get('origin'), [Deno.env.get('ALLOWED_ORIGINS'), Deno.env.get('ALLOWED_ORIGIN'), Deno.env.get('FRONTEND_URL')]);
  const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  if (Deno.env.get('CAKTO_ENABLED') !== 'true') return reply({ error: 'Pagamento Cakto indisponível' }, 503);
  const { allowed } = await rateLimit('cakto-checkout:' + getClientIp(req), 10, 60_000);
  if (!allowed) return reply({ error: 'Aguarde antes de tentar novamente' }, 429);
  try {
    const body = await req.json();
    const planType = caktoPlan(body.planType);
    const plan = CAKTO_PIX_PLANS[planType];
    const offer = Deno.env.get(plan.offerIdEnv) || CAKTO_HOSTED_OFFERS[planType];
    if (!offer || !Deno.env.get('CAKTO_WEBHOOK_SECRET')) return reply({ error: 'Configure as ofertas e o webhook Cakto' }, 503);
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    let userId: string | null = null;
    let email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (body.eventId) {
      const token = req.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
      const { data: { user }, error } = await db.auth.getUser(token || '');
      if (error || !user) return reply({ error: 'Entre na sua conta' }, 401);
      const { data: event, error: eventError } = await db.from('events').select('id,user_id').eq('id', body.eventId).maybeSingle();
      if (eventError || !event || event.user_id !== user.id) return reply({ error: 'Evento indisponível' }, 403);
      const { data: active, error: activeError } = await db.from('subscriptions').select('id').eq('event_id', event.id).eq('status', 'active').maybeSingle();
      if (activeError) throw activeError;
      if (active) return reply({ error: 'Este evento já está pago' }, 409);
      userId = user.id;
      email = user.email?.trim().toLowerCase() || '';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return reply({ error: 'Informe um email válido' }, 400);
    const sessionId = 'ck_' + crypto.randomUUID();
    const checkoutUrl = caktoCheckoutUrl(offer, sessionId);
    const { error } = await db.from('cakto_orders').insert({ id: sessionId, user_id: userId, email, event_id: body.eventId || null, plan_type: planType, offer_id: caktoOfferId(offer), amount_cents: plan.amountCents });
    if (error) throw error;
    return reply({ sessionId, checkoutUrl, paymentId: sessionId });
  } catch (error) {
    console.error('Cakto checkout failed', error instanceof Error ? error.message : 'unknown');
    return reply({ error: 'Não foi possível iniciar o pagamento. Tente novamente.' }, 400);
  }
});
