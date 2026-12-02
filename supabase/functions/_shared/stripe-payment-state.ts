import Stripe from 'npm:stripe@14.11.0';

// Checkout remains "paid" after refunds. Check the underlying charge as well.
export async function assertChargeUsable(stripe: Stripe, session: Stripe.Checkout.Session) {
  const intentId = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
  if (!intentId) throw new Error('Pagamento sem confirmação financeira.');
  const intent = await stripe.paymentIntents.retrieve(intentId, { expand: ['latest_charge'] });
  const charge = intent.latest_charge as Stripe.Charge | null;
  if (intent.status !== 'succeeded' || !charge || typeof charge === 'string' || charge.refunded || charge.disputed) {
    throw new Error('Pagamento estornado, contestado ou não confirmado.');
  }
}
