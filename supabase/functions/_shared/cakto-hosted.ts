import { CAKTO_PIX_PLANS } from './cakto-pix-contract.ts';

export const CAKTO_HOSTED_OFFERS = { basico: '38qd9yp_1363798', standard: 'qh9podk', premium: 'sqaywnk' } as const;

// O sufixo identifica o checkout; o webhook identifica a oferta sem ele.
export const caktoOfferId = (checkout: string) => checkout.split('_')[0];

export function caktoPlan(value: unknown) {
  if (typeof value !== 'string' || !Object.prototype.hasOwnProperty.call(CAKTO_PIX_PLANS, value)) throw new Error('Plano inválido');
  return value as keyof typeof CAKTO_PIX_PLANS;
}

export function caktoCheckoutUrl(offer: string, sessionId: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(offer)) throw new Error('Oferta Cakto inválida');
  const url = new URL(`https://pay.cakto.com.br/${offer}`);
  url.searchParams.set('callback', sessionId);
  return url.href;
}

export function validateHostedPayment(data: Record<string, unknown>, order: {
  id: string; offer_id: string; amount_cents: number; email: string; provider_order_id?: string | null;
}, event: string) {
  const offer = data.offer as { id?: string } | undefined;
  const customer = data.customer as { email?: string } | undefined;
  const statuses: Record<string, string[]> = {
    purchase_approved: ['paid'], refund: ['refunded'], chargeback: ['chargedback', 'MED'],
  };
  if (!statuses[event]?.includes(String(data.status)) || typeof data.id !== 'string' || !data.id ||
    (order.provider_order_id && order.provider_order_id !== data.id) || data.callback !== order.id ||
    offer?.id !== order.offer_id || data.currency !== 'BRL' ||
    typeof data.amount !== 'number' || !Number.isFinite(data.amount) || Math.round(data.amount * 100) !== order.amount_cents ||
    customer?.email?.trim().toLowerCase() !== order.email.trim().toLowerCase()) {
    throw new Error('Pagamento incompatível com o pedido');
  }
}
