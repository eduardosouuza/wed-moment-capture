import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { rateLimit, getClientIp } from '../_shared/rate-limit.ts';
import { corsHeaders } from '../_shared/cors.ts';

Deno.serve(async (req) => {
  const headers = corsHeaders(req.headers.get('origin'), [Deno.env.get('ALLOWED_ORIGINS'), Deno.env.get('ALLOWED_ORIGIN'), Deno.env.get('FRONTEND_URL')]);
  const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  const { allowed } = await rateLimit('verify-cakto:' + getClientIp(req), 30, 60_000);
  if (!allowed) return reply({ error: 'Aguarde antes de tentar novamente' }, 429);
  try {
    const { sessionId, action, userId } = await req.json();
    if (typeof sessionId !== 'string' || !/^ck_[a-f0-9-]{36}$/.test(sessionId) || (action && action !== 'claim')) return reply({ error: 'Pedido inválido' }, 400);
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: order, error } = await db.from('cakto_orders').select('id,status,plan_type,amount_cents').eq('id', sessionId).maybeSingle();
    if (error) return reply({ error: 'A consulta está indisponível. Tente novamente.' }, 503);
    if (!order) return reply({ success: false, status: 'not_found', error: 'Pedido não encontrado' }, 404);
    if (order.status === 'pending') return reply({ success: false, status: 'payment_pending' }, 202);
    if (order.status !== 'paid') return reply({ success: false, status: 'revoked', error: 'Pagamento cancelado, reembolsado ou contestado' }, 409);
    if (action === 'claim') {
      const token = req.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
      const { data: { user }, error: authError } = await db.auth.getUser(token || '');
      if (authError || !user || (userId && userId !== user.id)) return reply({ error: 'Autenticação obrigatória' }, 401);
      const { error: claimError } = await db.rpc('claim_cakto_order', { p_id: sessionId, p_user_id: user.id });
      if (claimError) return reply({ error: 'Confirme o email usado no pagamento para ativar a compra' }, 403);
    }
    return reply({ success: true, claimed: action === 'claim', planType: order.plan_type, amount: order.amount_cents / 100, currency: 'BRL' });
  } catch { return reply({ error: 'Não foi possível verificar o pagamento' }, 400); }
});
