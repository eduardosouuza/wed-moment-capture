import { describe, expect, it } from 'vitest';
import { validatePaidSession, validatePaymentOwner, type PaidSession } from '../../supabase/functions/_shared/payment-security';

const paid: PaidSession = {
  id: 'cs_live_example', livemode: true, mode: 'payment', payment_status: 'paid',
  amount_total: 2990, currency: 'brl', metadata: { plan_type: 'basico' },
  customer_email: 'buyer@example.com',
};
describe('Stripe payment authorization', () => {
  it('accepts a confirmed payment for the correct environment and price', () => {
    expect(validatePaidSession(paid, false)).toBe('basico');
  });
  it.each([
    { payment_status: 'unpaid' }, { livemode: false }, { amount_total: 1 },
    { currency: 'usd' }, { mode: 'subscription' },
    { metadata: { plan_type: 'premium' } }, { metadata: { plan_type: '__proto__' } },
  ])('rejects incompatible session %j', (change) => {
    expect(() => validatePaidSession({ ...paid, ...change }, false)).toThrow();
  });
  it('requires the verified checkout email for guest purchases', () => {
    expect(() => validatePaymentOwner(paid, { id: 'a', email: 'buyer@example.com' })).toThrow();
    expect(() => validatePaymentOwner(paid, { id: 'a', email: 'other@example.com', email_confirmed_at: 'today' })).toThrow();
    expect(() => validatePaymentOwner(paid, { id: 'a', email: 'BUYER@example.com', email_confirmed_at: 'today' })).not.toThrow();
  });
  it('does not let a different account claim an authenticated checkout', () => {
    const session = { ...paid, metadata: { ...paid.metadata, user_id: 'owner' } };
    expect(() => validatePaymentOwner(session, { id: 'attacker' })).toThrow();
    expect(() => validatePaymentOwner(session, { id: 'owner' })).not.toThrow();
  });
});
