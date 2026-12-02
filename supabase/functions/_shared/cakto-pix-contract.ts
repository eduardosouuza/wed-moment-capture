export type CaktoPixStatus = 'pending' | 'paid' | 'expired' | 'refunded';

export interface CaktoPixOrder {
  orderId: string;
  userId: string;
  eventId: string;
  planType: 'basico' | 'standard' | 'premium';
  amountCents: number;
  currency: 'BRL';
  status: CaktoPixStatus;
  checkoutUrl: string;
  pixQrCode: string;
  pixCopyPaste: string;
  expiresAt: string;
}

export const CAKTO_PIX_PLANS = {
  basico: { amountCents: 2990, offerIdEnv: 'CAKTO_OFFER_BASICO' },
  standard: { amountCents: 4990, offerIdEnv: 'CAKTO_OFFER_STANDARD' },
  premium: { amountCents: 9990, offerIdEnv: 'CAKTO_OFFER_PREMIUM' },
} as const;

export function isCaktoPixTransitionAllowed(from: CaktoPixStatus, to: CaktoPixStatus): boolean {
  if (from === to) return true;
  return (from === 'pending' && (to === 'paid' || to === 'expired')) || (from === 'paid' && to === 'refunded');
}
