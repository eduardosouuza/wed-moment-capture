import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import Stripe from 'npm:stripe@14.11.0';
import { rateLimit, getClientIp } from '../_shared/rate-limit.ts';

import { validatePaidSession, validatePaymentOwner, publicPaymentSummary } from '../_shared/payment-security.ts';
import { assertChargeUsable } from '../_shared/stripe-payment-state.ts';
import { corsHeaders } from '../_shared/cors.ts';

function buildCorsHeaders(origin: string | null) {
  return corsHeaders(origin, [Deno.env.get('ALLOWED_ORIGINS'), Deno.env.get('ALLOWED_ORIGIN'), Deno.env.get('FRONTEND_URL')]);
}

serve(async (req) => {
  const origin = req.headers.get('origin');
  const headers = buildCorsHeaders(origin);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers });
  }

  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers });

  // Rate limit: 15 verify requests per minute per IP
  const { allowed, headers: rlHeaders } = await rateLimit('verify-payment:' + getClientIp(req), 15, 60_000);
  if (!allowed) {
    return new Response(
      JSON.stringify({ error: 'Too many requests. Try again later.' }),
      { headers: { ...headers, ...rlHeaders, 'Content-Type': 'application/json' }, status: 429 }
    );
  }

  try {
    const { sessionId, userId, action } = await req.json();

    if (!sessionId) {
      throw new Error('Missing sessionId');
    }

    // Billing mode is deployment configuration, never request input.
        const isTestMode = Deno.env.get('STRIPE_MODE') === 'test';
    const secretKey = isTestMode 
      ? Deno.env.get('STRIPE_SECRET_KEY_TEST') 
      : Deno.env.get('STRIPE_SECRET_KEY');

    if (!secretKey) {
      throw new Error('Stripe API key not configured');
    }

    const stripe = new Stripe(secretKey, {
      apiVersion: '2023-10-16',
      httpClient: Stripe.createFetchHttpClient(),
    });

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const planType = validatePaidSession(session, isTestMode);
    await assertChargeUsable(stripe, session);

    if (action === 'claim') {
      const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
      const token = req.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
      if (!token) return new Response(JSON.stringify({ error: 'Autenticação obrigatória' }), { status: 401, headers });
      const { data: { user }, error: authError } = await supabase.auth.getUser(token);
      if (authError || !user || (userId && userId !== user.id)) {
        return new Response(JSON.stringify({ error: 'Autenticação inválida' }), { status: 401, headers });
      }
      validatePaymentOwner(session, user);
      const { error } = await supabase.rpc('fulfill_stripe_payment', {
        p_session_id: session.id, p_user_id: user.id, p_plan: planType,
        p_amount: session.amount_total! / 100,
        p_event_id: session.metadata?.event_id || null,
      });
      if (error) throw new Error('Não foi possível ativar o pagamento. Tente novamente.');
      return new Response(JSON.stringify({ success: true, claimed: true, planType }), {
        status: 200, headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }
    if (action) throw new Error('Ação inválida');

    // === DEFAULT: just verify payment ===
    return new Response(
      JSON.stringify(publicPaymentSummary(session, planType)),
      { headers: { ...headers, 'Content-Type': 'application/json' }, status: 200 }
    );
  } catch (caught: unknown) {
        const error = caught instanceof Error ? caught : new Error("Unexpected error");
    console.error('verify-payment error:', error.message);
    return new Response(
      JSON.stringify({ error: 'Nao foi possivel verificar ou ativar o pagamento. Confirme seu email e tente novamente.' }),
      { headers: { ...headers, 'Content-Type': 'application/json' }, status: 400 }
    );
  }
});
