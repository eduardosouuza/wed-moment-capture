// JavaScript · verify-cakto-deployment.mjs · Lume production smoke checks · Windows · Node.js
import { readFile, writeFile } from 'node:fs/promises';
const env = Object.fromEntries((await readFile('.env', 'utf8')).split(/\r?\n/).filter(line => /^[A-Z_]+=/.test(line)).map(line => {
  const at = line.indexOf('='); return [line.slice(0, at), line.slice(at + 1).trim().replace(/^["']|["']$/g, '')];
}));
const base = env.VITE_SUPABASE_URL;
const origin = process.argv.find(value => value.startsWith('--origin='))?.slice('--origin='.length) || 'https://wed-moment-capture.vercel.app';
const headers = { 'Content-Type': 'application/json', apikey: env.VITE_SUPABASE_ANON_KEY, Authorization: `Bearer ${env.VITE_SUPABASE_ANON_KEY}`, Origin: origin };
// Negative requests exercise the live handlers without reserving orders,
// creating charges, or modifying customer accounts.
const checks = [
  ['create-cakto-checkout', { planType: 'invalid', email: 'fixture@example.invalid' }, 400],
  ['verify-cakto-payment', { sessionId: 'invalid' }, 400],
  ['cakto-webhook', { event: 'purchase_approved' }, 401],
  ['event-access', { action: 'info', slug: 'lume-nonexistent-cakto-smoke-fixture' }, 404],
];
const results = await Promise.all(checks.map(async ([endpoint, body, expected]) => {
  const preflight = await fetch(`${base}/functions/v1/${endpoint}`, { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,apikey,content-type,x-client-info' } });
  const cors = preflight.ok && preflight.headers.get('Access-Control-Allow-Origin') === origin;
  const response = await fetch(`${base}/functions/v1/${endpoint}`, { method: 'POST', headers, body: JSON.stringify(body) });
  const postCors = endpoint === 'cakto-webhook' || response.headers.get('Access-Control-Allow-Origin') === origin;
  const result = { endpoint, status: response.status, expected, cors: endpoint === 'cakto-webhook' || cors, passed: response.status === expected && postCors && (endpoint === 'cakto-webhook' || cors) };
  if (!result.passed) result.error = (await response.text()).slice(0, 300);
  return result;
}));
console.log(JSON.stringify(results, null, 2));
if (results.some(result => !result.passed)) process.exitCode = 1;

if (process.argv.includes('--site')) {
  const response = await fetch(origin + '/payment', { cache: 'no-store' });
  const html = await response.text();
  const entry = html.match(/<script[^>]+src="([^"]+\.js)"/)?.[1];
  if (!response.ok || !entry) throw new Error('Production frontend unavailable');
  const script = await fetch(new URL(entry, origin)).then(result => result.text());
  const checkoutChunk = script.match(/assets\/PaymentCheckout-[A-Za-z0-9_-]+\.js/)?.[0];
  const helperChunk = script.match(/(?:assets\/|\.\/)checkout-[A-Za-z0-9_-]+\.js/)?.[0];
  const helper = helperChunk ? await fetch(new URL(helperChunk.replace(/^\.\//, '/assets/'), origin)).then(result => result.text()) : '';
  const ready = (script + helper).includes('create-cakto-checkout') && !!checkoutChunk;
  const redesignedCheckout = /Seu evento come/.test(script);
  const legacyCheckoutText = /via Stripe/.test(script);
  console.log(JSON.stringify({ site: origin, status: response.status, caktoFrontendReady: ready, redesignedCheckout, legacyCheckoutText, entry }));
  if (!ready) process.exitCode = 1;
}

if (process.argv.includes('--reserve')) {
  const email = `lume-smoke-${crypto.randomUUID()}@example.invalid`;
  const reserved = [];
  try {
    for (const [planType, offer] of [['basico', '38qd9yp_1363798'], ['standard', 'qh9podk'], ['premium', 'sqaywnk']]) {
      const response = await fetch(`${base}/functions/v1/create-cakto-checkout`, { method: 'POST', headers, body: JSON.stringify({ planType, email }) });
      const order = await response.json();
      if (!response.ok || !/^ck_[a-f0-9-]{36}$/.test(order.sessionId)) throw new Error(`Checkout ${planType}: ${response.status}`);
      reserved.push(order.sessionId);
      const checkout = new URL(order.checkoutUrl);
      if (checkout.origin !== 'https://pay.cakto.com.br' || checkout.pathname !== `/${offer}` || checkout.searchParams.get('callback') !== order.sessionId) throw new Error(`Invalid ${planType} checkout URL`);
      const status = await fetch(`${base}/functions/v1/verify-cakto-payment`, { method: 'POST', headers, body: JSON.stringify({ sessionId: order.sessionId }) });
      if (status.status !== 202 || (await status.json()).success !== false) throw new Error('Unpaid checkout granted access');
      console.log(JSON.stringify({ planType, reserved: true, unpaidAccessBlocked: true }));
    }
  } finally {
    await writeFile('.cakto-runtime/reserved-smoke-orders.json', JSON.stringify({ email, ids: reserved }));
    // Exact generated pending fixtures only; no customer order or provider charge.
    const ids = reserved.map(id => `'${id}'`).join(',');
    if (ids) await writeFile('.cakto-runtime/cleanup-smoke-orders.sql', `DELETE FROM public.cakto_orders WHERE id IN (${ids}) AND email='${email}' AND status='pending' AND provider_order_id IS NULL RETURNING id;`);
  }
}
