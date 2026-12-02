import { describe, expect, it } from 'vitest';
import { caktoSignature, isCaktoTransitionSafe, mapCaktoPixEvent, sanitizeCaktoWebhookPayload, validateCaktoEvent, verifyCaktoSignature } from '../../supabase/functions/_shared/cakto-webhook';

describe('Cakto signed Pix webhook fixtures', () => {
  const secret = 'fixture-secret-only';
  const timestamp = '1893456000';
  const raw = JSON.stringify({ secret: 'echo-fixture', event: 'purchase_approved', data: { id: 'evt_fixture' } });

  it('verifies raw-body HMAC and rejects changed payload/signature', async () => {
    const signature = await caktoSignature(secret, timestamp, raw);
    expect(await verifyCaktoSignature(secret, timestamp, signature, raw, Number(timestamp))).toBe(true);
    expect(await verifyCaktoSignature(secret, timestamp, signature, raw + ' ', Number(timestamp))).toBe(false);
    expect(await verifyCaktoSignature(secret, timestamp, 'v1=00', raw, Number(timestamp))).toBe(false);
  });

  it('rejects stale timestamps and maps only documented event names', async () => {
    const signature = await caktoSignature(secret, timestamp, raw);
    expect(await verifyCaktoSignature(secret, timestamp, signature, raw, Number(timestamp) + 301)).toBe(false);
    expect(mapCaktoPixEvent('pix_gerado')).toBe('pending');
    expect(mapCaktoPixEvent('pix_expirado')).toBe('expired');
    expect(mapCaktoPixEvent('purchase_approved')).toBe('paid');
    expect(mapCaktoPixEvent('refund')).toBe('refunded');
    expect(mapCaktoPixEvent('subscription_created')).toBeNull();
  });

  it('accepts idempotent replay and blocks out-of-order resurrection', () => {
    expect(isCaktoTransitionSafe('paid', 'paid')).toBe(true);
    expect(isCaktoTransitionSafe('pending', 'paid')).toBe(true);
    expect(isCaktoTransitionSafe('paid', 'refunded')).toBe(true);
    expect(isCaktoTransitionSafe('refunded', 'paid')).toBe(false);
    expect(isCaktoTransitionSafe('expired', 'paid')).toBe(false);
  });

  it('validates documented offer.id and decimal BRL amount and stores no PII or secret', () => {
    const order = { provider_order_id: 'ord_1', amount_cents: 4990, currency: 'BRL', offer_id: 'offer_1', callback_token: 'opaque_1' };
    const data = { id: 'ord_1', paymentMethod: 'pix', amount: '49.90', currency: 'BRL', offer: { id: 'offer_1' }, callback: 'opaque_1' };
    expect(validateCaktoEvent(data, order)).toBe(true);
    expect(validateCaktoEvent({ ...data, amount: '49.91' }, order)).toBe(false);
    expect(validateCaktoEvent({ ...data, paymentMethod: 'card' }, order)).toBe(false);
    const saved = sanitizeCaktoWebhookPayload('purchase_approved', { ...data, email: 'person@example.test', cpf: '00000000000', secret: 'do-not-save' });
    expect(JSON.stringify(saved)).not.toContain('person@example.test');
    expect(JSON.stringify(saved)).not.toContain('00000000000');
    expect(JSON.stringify(saved)).not.toContain('do-not-save');
    expect(saved.offerId).toBe('offer_1');
  });
});
