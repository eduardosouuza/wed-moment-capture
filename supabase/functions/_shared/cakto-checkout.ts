import { CAKTO_PIX_PLANS } from './cakto-pix-contract.ts';

export interface CaktoChargeResponse {
  id: string; refId?: string; status: string; paymentMethod: string; amount: string;
  externalId?: string; pix?: { qrCode?: string; expirationDate?: string }; checkoutUrl?: string;
}

export async function createCaktoPixCharge(input: {
  token: string; offerId: string; planType: keyof typeof CAKTO_PIX_PLANS; orderId: string; apiBase?: string;
}): Promise<CaktoChargeResponse> {
  const response = await fetch(`${input.apiBase ?? 'https://api.cakto.com.br'}/public_api/payments/`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${input.token}`, 'Content-Type': 'application/json', 'X-Idempotency-Key': input.orderId },
    body: JSON.stringify({ items: [{ offerId: input.offerId, quantity: 1, offerType: 'main' }], paymentMethod: 'pix', refId: input.orderId }),
  });
  if (!response.ok) throw new Error(`Cakto charge failed (${response.status})`);
  const charge = await response.json() as CaktoChargeResponse;
  const plan = CAKTO_PIX_PLANS[input.planType];
  if (charge.paymentMethod !== 'pix' || charge.status !== 'waiting_payment' || Math.round(Number(charge.amount) * 100) !== plan.amountCents || !charge.id || !charge.pix?.qrCode || !charge.pix.expirationDate || !charge.checkoutUrl) {
    throw new Error('Unexpected Cakto Pix response');
  }
  return charge;
}
