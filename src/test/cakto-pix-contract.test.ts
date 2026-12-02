import { describe, expect, it } from 'vitest';
import { CAKTO_PIX_PLANS, isCaktoPixTransitionAllowed, type CaktoPixOrder } from '../../supabase/functions/_shared/cakto-pix-contract';

describe('Cakto Pix contract (synthetic fixtures, no network)', () => {
  it('pins server-side BRL prices and offer env mapping', () => {
    expect(CAKTO_PIX_PLANS).toEqual({
      basico: { amountCents: 2990, offerIdEnv: 'CAKTO_OFFER_BASICO' },
      standard: { amountCents: 4990, offerIdEnv: 'CAKTO_OFFER_STANDARD' },
      premium: { amountCents: 9990, offerIdEnv: 'CAKTO_OFFER_PREMIUM' },
    });
  });

  it('defines a pending Pix order response with QR and recovery fields', () => {
    const fixture: CaktoPixOrder = {
      orderId: 'order_fixture_001', userId: 'user_fixture_001', eventId: 'event_fixture_001',
      planType: 'basico', amountCents: 2990, currency: 'BRL', status: 'pending',
      checkoutUrl: 'https://checkout.fixture.invalid/order_fixture_001',
      pixQrCode: 'data:image/png;base64,ZmFrZQ==', pixCopyPaste: '000201fixture',
      expiresAt: '2030-01-01T00:00:00.000Z',
    };
    expect(fixture.status).toBe('pending');
    expect(fixture.orderId).toMatch(/^order_fixture_/);
    expect(fixture.pixCopyPaste).toBeTruthy();
  });

  it('allows monotonic pending/paid/expired/refunded transitions only', () => {
    expect(isCaktoPixTransitionAllowed('pending', 'paid')).toBe(true);
    expect(isCaktoPixTransitionAllowed('pending', 'expired')).toBe(true);
    expect(isCaktoPixTransitionAllowed('paid', 'refunded')).toBe(true);
    expect(isCaktoPixTransitionAllowed('expired', 'paid')).toBe(false);
    expect(isCaktoPixTransitionAllowed('refunded', 'paid')).toBe(false);
  });
});
