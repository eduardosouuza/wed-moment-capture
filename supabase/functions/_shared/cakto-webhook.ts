import { isCaktoPixTransitionAllowed, type CaktoPixStatus } from './cakto-pix-contract.ts';

const encoder = new TextEncoder();
const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (value: string) => value.match(/.{2}/g)?.map((v) => parseInt(v, 16)) ?? [];

function equalConstantTime(a: Uint8Array, b: Uint8Array) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function caktoSignature(secret: string, timestamp: string, rawBody: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(`${timestamp}.${rawBody}`));
  return `v1=${hex(new Uint8Array(signature))}`;
}

export async function verifyCaktoSignature(secret: string, timestamp: string, signatureHeader: string, rawBody: string, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!/^\d{10}$/.test(timestamp) || Math.abs(nowSeconds - Number(timestamp)) > 300) return false;
  const expected = await caktoSignature(secret, timestamp, rawBody);
  return equalConstantTime(encoder.encode(expected), encoder.encode(signatureHeader));
}

export function mapCaktoPixEvent(event: string): CaktoPixStatus | null {
  if (event === 'pix_gerado') return 'pending';
  if (event === 'pix_expirado') return 'expired';
  if (event === 'purchase_approved') return 'paid';
  if (event === 'refund') return 'refunded';
  return null;
}

export interface CaktoEventData {
  id: string;
  paymentMethod: string;
  amount: string | number;
  currency: string;
  offer?: { id?: string };
  callback?: string;
}

export function validateCaktoEvent(data: CaktoEventData, order: {
  provider_order_id: string; amount_cents: number; currency: string; offer_id: string; callback_token: string;
}) {
  const amountCents = typeof data.amount === 'string' && /^\d+\.\d{2}$/.test(data.amount)
    ? Math.round(Number(data.amount) * 100)
    : typeof data.amount === 'number' && Number.isFinite(data.amount) ? Math.round(data.amount * 100) : -1;
  return data.paymentMethod === 'pix' && data.id === order.provider_order_id &&
    amountCents === order.amount_cents && data.currency === order.currency &&
    data.offer?.id === order.offer_id && data.callback === order.callback_token;
}

export function sanitizeCaktoWebhookPayload(event: string, data: Record<string, unknown>) {
  const offer = data.offer && typeof data.offer === 'object' ? data.offer as Record<string, unknown> : {};
  return {
    event,
    orderId: typeof data.id === 'string' ? data.id : null,
    paymentMethod: data.paymentMethod === 'pix' ? 'pix' : null,
    amount: typeof data.amount === 'string' || typeof data.amount === 'number' ? data.amount : null,
    currency: typeof data.currency === 'string' ? data.currency : null,
    offerId: typeof offer.id === 'string' ? offer.id : null,
  };
}

export function isCaktoTransitionSafe(from: CaktoPixStatus, to: CaktoPixStatus) {
  return isCaktoPixTransitionAllowed(from, to);
}
