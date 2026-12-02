import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
// Dry run by default. Run against a backed-up staging database first.
const apply = process.argv.includes('--apply');
for (const name of ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','STRIPE_SECRET_KEY']) {
  if (!process.env[name]) throw new Error(`Missing ${name}`);
}
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const expected = { basico: 2990, standard: 4990, premium: 9990 };
const summary = { mode: apply ? 'apply' : 'dry-run', verified: 0, skipped: 0, errors: 0 };
for (let offset = 0; ; offset += 100) {
  const { data: subscriptions, error } = await db.from('subscriptions').select('id,user_id,event_id,external_subscription_id').order('id').range(offset,offset+99);
  if (error) throw new Error('Failed to read subscriptions');
  for (const sub of subscriptions) {
    if (!sub.external_subscription_id?.startsWith('cs_')) { summary.skipped++; continue; }
    try {
      const session = await stripe.checkout.sessions.retrieve(sub.external_subscription_id, { expand: ['payment_intent.latest_charge'] });
      const plan = session.metadata?.plan_type;
      const intent = session.payment_intent;
      const charge = intent && typeof intent !== 'string' ? intent.latest_charge : null;
      const { data: { user }, error } = await db.auth.admin.getUserById(sub.user_id);
      if (error || !user) throw new Error('Missing user');
      const email = session.customer_details?.email || session.customer_email;
      const owns = session.metadata?.user_id ? session.metadata.user_id === user.id :
        !!user.email_confirmed_at && !!email && email.toLowerCase() === user.email?.toLowerCase();
      if (!owns || !session.livemode || session.mode !== 'payment' || session.payment_status !== 'paid' ||
          !Object.hasOwn(expected,plan) || session.amount_total !== expected[plan] || session.currency !== 'brl' ||
          !charge || typeof charge === 'string' || charge.refunded || charge.disputed ||
          (session.metadata?.event_id || null) !== sub.event_id) {
        summary.skipped++; continue;
      }
      if (apply) {
        const { error } = await db.rpc('fulfill_stripe_payment', {
          p_session_id: session.id, p_user_id: sub.user_id, p_plan: plan,
          p_amount: session.amount_total / 100, p_event_id: sub.event_id,
        });
        if (error) throw error;
      }
      summary.verified++;
    } catch { summary.errors++; }
  }
  if (subscriptions.length < 100) break;
}
console.log(JSON.stringify(summary,null,2));
if (summary.errors || summary.skipped) process.exitCode = 1;
