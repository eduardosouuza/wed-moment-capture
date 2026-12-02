import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import Stripe from 'npm:stripe@14.11.0';
import { validatePaidSession } from '../_shared/payment-security.ts';
import { assertChargeUsable } from '../_shared/stripe-payment-state.ts';
import { notifySale } from '../_shared/sale-notification.ts';

serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const testMode = Deno.env.get('STRIPE_MODE') === 'test';
  const stripe = new Stripe(Deno.env.get(testMode ? 'STRIPE_SECRET_KEY_TEST' : 'STRIPE_SECRET_KEY')!, {
    apiVersion: '2023-10-16', httpClient: Stripe.createFetchHttpClient(),
  });
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      await req.text(), req.headers.get('stripe-signature') || '',
      Deno.env.get(testMode ? 'STRIPE_WEBHOOK_SECRET_TEST' : 'STRIPE_WEBHOOK_SECRET')!,
    );
  } catch {
    return new Response('Invalid signature', { status: 400 });
  }
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    if (event.livemode !== !testMode) return new Response('Invalid environment', { status: 400 });
    if (event.type === 'charge.refunded' || event.type === 'charge.dispute.created') {
      const object = event.data.object as Stripe.Charge | Stripe.Dispute;
      if (event.type === 'charge.dispute.created' || (object as Stripe.Charge).refunded) {
        const intent = typeof object.payment_intent === 'string' ? object.payment_intent : object.payment_intent?.id;
        if (!intent) throw new Error('Missing payment intent');
        const sessions = await stripe.checkout.sessions.list({ payment_intent: intent, limit: 100 });
        for (const session of sessions.data) {
          const { error } = await db.rpc('revoke_stripe_payment', { p_session_id: session.id, p_reason: event.type });
          if (error) throw error;
        }
      }
    }
    if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.payment_status !== 'paid') return Response.json({ received: true });
      const plan = validatePaidSession(session, testMode);
      await assertChargeUsable(stripe, session);
      if (session.metadata?.user_id) {
        const { data: receipt, error: receiptError } = await db.from('stripe_payment_receipts').select('session_id').eq('session_id', session.id).maybeSingle();
        if (receiptError) throw receiptError;
        const { error } = await db.rpc('fulfill_stripe_payment', {
          p_session_id: session.id, p_user_id: session.metadata.user_id,
          p_plan: plan, p_amount: session.amount_total! / 100,
          p_event_id: session.metadata.event_id || null,
        });
        if (error) throw error;
        if (!receipt) await notifySale(plan, session.amount_total! / 100, false);
      } else {
        const { data: inserted, error } = await db.from('pending_subscriptions').upsert({
          session_id: session.id,
          email: session.customer_details?.email || session.customer_email,
          plan_type: plan, status: 'pending_registration', payment_gateway: 'stripe',
          amount: session.amount_total! / 100, currency: 'BRL',
          expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          metadata: { payment_intent: session.payment_intent },
        }, { onConflict: 'session_id', ignoreDuplicates: true }).select('id');
        if (error) throw error;
        if (inserted?.length) await notifySale(plan, session.amount_total! / 100, true);
      }
    }
    return Response.json({ received: true });
  } catch (error) {
    console.error('Webhook fulfillment failed', error);
    return Response.json({ error: 'Fulfillment failed' }, { status: 500 });
  }
});
