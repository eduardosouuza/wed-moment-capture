import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';
import { rateLimit, getClientIp } from '../_shared/rate-limit.ts';

Deno.serve(async req => {
  const headers = corsHeaders(req.headers.get('origin'), [Deno.env.get('ALLOWED_ORIGINS'), Deno.env.get('ALLOWED_ORIGIN'), Deno.env.get('FRONTEND_URL')]);
  const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return reply({ error: 'Método inválido' }, 405);
  const { allowed } = await rateLimit('recover-cakto:' + getClientIp(req), 10, 60_000);
  if (!allowed) return reply({ error: 'Aguarde um minuto e tente novamente.' }, 429);
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const token = req.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
    const { data: { user }, error } = await db.auth.getUser(token || '');
    if (error || !user?.email || !user.email_confirmed_at) return reply({ error: 'Confirme seu email para recuperar a compra.' }, 401);
    // Never accept a customer email or user id from the browser.
    const { data: orders, error: queryError } = await db.from('cakto_orders')
      .select('id,status,plan_type,amount_cents,user_id,created_at')
      .eq('email', user.email.trim().toLowerCase()).order('created_at', { ascending: false }).limit(50);
    if (queryError) return reply({ error: 'Não foi possível consultar suas compras.' }, 503);
    return reply({ orders: (orders || []).filter(order => !order.user_id || order.user_id === user.id)
      .map(({ user_id: _owner, ...order }) => order) });
  } catch { return reply({ error: 'Não foi possível recuperar suas compras.' }, 503); }
});
