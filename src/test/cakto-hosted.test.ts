// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { caktoCheckoutUrl, caktoOfferId, caktoPlan, validateHostedPayment } from '../../supabase/functions/_shared/cakto-hosted';

const order = { id: 'ck_10000000-0000-0000-0000-000000000001', offer_id: '38qd9yp', amount_cents: 2990, email: 'buyer@example.test', provider_order_id: null as string | null };
const payment = { id: 'provider-order', callback: order.id, offer: { id: order.offer_id }, customer: { email: order.email }, amount: 29.90, currency: 'BRL', status: 'paid', paymentMethod: 'pix' };
describe('Cakto hosted checkout', () => {
  it('preserves the exact supplied offer links and adds an opaque callback', () => {
    for (const offer of ['38qd9yp_1363798', 'qh9podk', 'sqaywnk']) {
      expect(caktoCheckoutUrl(offer, order.id)).toBe(`https://pay.cakto.com.br/${offer}?callback=${order.id}`);
    }
    expect(() => caktoCheckoutUrl('https://evil.test', order.id)).toThrow();
    expect(caktoOfferId('38qd9yp_1363798')).toBe('38qd9yp');
    expect(() => caktoPlan('__proto__')).toThrow();
  });
  it('accepts Pix and card approval only for the reserved buyer, amount, offer and callback', () => {
    for (const paymentMethod of ['pix', 'credit_card']) expect(() => validateHostedPayment({ ...payment, paymentMethod }, order, 'purchase_approved')).not.toThrow();
    for (const patch of [{ amount: 0.01 }, { currency: 'USD' }, { callback: 'other' }, { offer: { id: 'other' } }, { customer: { email: 'other@example.test' } }, { status: 'waiting_payment' }]) {
      expect(() => validateHostedPayment({ ...payment, ...patch }, order, 'purchase_approved')).toThrow();
    }
    expect(() => validateHostedPayment(payment, { ...order, provider_order_id: 'other' }, 'purchase_approved')).toThrow();
  });
  it('handles refunds and Pix MED as revocations', () => {
    expect(() => validateHostedPayment({ ...payment, status: 'refunded' }, order, 'refund')).not.toThrow();
    expect(() => validateHostedPayment({ ...payment, status: 'MED' }, order, 'chargeback')).not.toThrow();
  });
});
