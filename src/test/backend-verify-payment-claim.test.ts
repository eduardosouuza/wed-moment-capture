import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { corsHeaders } from '../../supabase/functions/_shared/cors';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';
import { validatePaidSession, validatePaymentOwner, publicPaymentSummary, type PaidSession } from '../../supabase/functions/_shared/payment-security';

type FixtureUser = { id: string; email?: string; email_confirmed_at?: string | null };
const paid: PaidSession = {
  id: 'cs_live_fixture_01', livemode: true, mode: 'payment', payment_status: 'paid',
  amount_total: 2990, currency: 'brl', metadata: { plan_type: 'basico' }, customer_email: 'buyer@example.test',
};
const buyer: FixtureUser = { id: 'buyer-fixture', email: 'buyer@example.test', email_confirmed_at: 'fixture-confirmed' };

async function makeHandler(options: { session?: PaidSession; user?: FixtureUser } = {}) {
  const source = await readFile('supabase/functions/verify-payment/index.ts', 'utf8');
  const handlerSource = source
    .replace(/^import .*;\r?\n/gm, '')
    .replace('serve(async (req) => {', 'globalThis.__handler = async (req) => {')
    .replace(/\r?\n\}\);\s*$/, '\n};');
  if (handlerSource === source || !handlerSource.includes('globalThis.__handler')) {
    throw new Error('Could not expose verify-payment handler for its local test harness');
  }

  const session = options.session ?? paid;
  const user = options.user ?? buyer;
  const rpcCalls: Array<{ name: string; args: Record<string, unknown> }> = [];
  const authCalls: string[] = [];
  const retrieved: string[] = [];
  const assertChargeUsable = vi.fn(async () => undefined);
  const createClient = vi.fn(() => ({
    auth: { getUser: async (token: string) => {
      authCalls.push(token);
      return token === 'buyer-token-fixture'
        ? { data: { user }, error: null }
        : { data: { user: null }, error: { message: 'invalid token' } };
    } },
    rpc: async (name: string, args: Record<string, unknown>) => { rpcCalls.push({ name, args }); return { error: null }; },
  }));
  class StripeFixture {
    static createFetchHttpClient() { return {}; }
    checkout = { sessions: { retrieve: async (id: string) => { retrieved.push(id); return session; } } };
    constructor(_key: string, _options: unknown) {}
  }
  const env: Record<string, string> = {
    ALLOWED_ORIGIN: 'https://app.fixture.invalid', STRIPE_MODE: 'live', STRIPE_SECRET_KEY: 'sk_live_fixture',
    SUPABASE_URL: 'https://db.fixture.invalid', SUPABASE_SERVICE_ROLE_KEY: 'service-role-fixture',
  };
  const sandbox: Record<string, unknown> = {
    corsHeaders,
    Stripe: StripeFixture,
    createClient,
    rateLimit: vi.fn(async () => ({ allowed: true, headers: {} })),
    getClientIp: vi.fn(() => 'fixture-ip'),
    validatePaidSession,
    validatePaymentOwner,
    publicPaymentSummary,
    assertChargeUsable,
    Deno: { env: { get: (name: string) => env[name] } },
    Response,
    console: { error: vi.fn() },
  };
  const js = ts.transpile(handlerSource, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None });
  runInNewContext(js, sandbox);
  return {
    handler: sandbox.__handler as (req: Request) => Promise<Response>,
    rpcCalls, authCalls, retrieved, createClient,
  };
}

function claimRequest(options: { token?: string; sessionId?: string; userId?: string } = {}) {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`);
  return new Request('https://fixture.invalid/verify-payment', {
    method: 'POST', headers,
    body: JSON.stringify({ sessionId: options.sessionId ?? paid.id, userId: options.userId, action: 'claim' }),
  });
}

describe('verify-payment claim endpoint with local Stripe/Supabase fixtures', () => {
  it('rejects a missing JWT and the anon key without calling the claim RPC', async () => {
    const missing = await makeHandler();
    expect((await missing.handler(claimRequest())).status).toBe(401);
    expect(missing.rpcCalls).toHaveLength(0);

    const anon = await makeHandler();
    expect((await anon.handler(claimRequest({ token: 'anon-key-fixture' }))).status).toBe(401);
    expect(anon.authCalls).toEqual(['anon-key-fixture']);
    expect(anon.rpcCalls).toHaveLength(0);
  });

  it('accepts the paid purchase for its buyer and forwards repeated claims to the idempotent receipt RPC', async () => {
    const harness = await makeHandler();
    const first = await harness.handler(claimRequest({ token: 'buyer-token-fixture' }));
    const repeated = await harness.handler(claimRequest({ token: 'buyer-token-fixture' }));
    expect(first.status).toBe(200);
    expect(repeated.status).toBe(200);
    expect(harness.rpcCalls).toHaveLength(2);
    expect(harness.rpcCalls.map(call => call.name)).toEqual(['fulfill_stripe_payment', 'fulfill_stripe_payment']);
    expect(harness.rpcCalls.map(call => call.args.p_session_id)).toEqual([paid.id, paid.id]);
    expect(harness.rpcCalls.map(call => call.args.p_user_id)).toEqual([buyer.id, buyer.id]);
  });

  it('rejects a userId mismatch, another account, a different email, and an unconfirmed email', async () => {
    const mismatch = await makeHandler();
    expect((await mismatch.handler(claimRequest({ token: 'buyer-token-fixture', userId: 'attacker-fixture' }))).status).toBe(401);
    expect(mismatch.rpcCalls).toHaveLength(0);

    const foreign = await makeHandler({ session: { ...paid, metadata: { ...paid.metadata, user_id: buyer.id } }, user: { ...buyer, id: 'attacker-fixture' } });
    expect((await foreign.handler(claimRequest({ token: 'buyer-token-fixture' }))).status).toBe(400);
    expect(foreign.rpcCalls).toHaveLength(0);

    const wrongEmail = await makeHandler({ user: { ...buyer, email: 'other@example.test' } });
    expect((await wrongEmail.handler(claimRequest({ token: 'buyer-token-fixture' }))).status).toBe(400);
    expect(wrongEmail.rpcCalls).toHaveLength(0);

    const unconfirmed = await makeHandler({ user: { ...buyer, email_confirmed_at: null } });
    expect((await unconfirmed.handler(claimRequest({ token: 'buyer-token-fixture' }))).status).toBe(400);
    expect(unconfirmed.rpcCalls).toHaveLength(0);
  });

  it.each([
    ['unpaid', { payment_status: 'unpaid' }],
    ['wrong livemode', { livemode: false }],
    ['wrong checkout mode', { mode: 'subscription' }],
    ['wrong price', { amount_total: 1 }],
    ['invalid plan', { metadata: { plan_type: '__proto__' } }],
  ])('rejects a Stripe fixture with %s before claiming', async (_label, change) => {
    const harness = await makeHandler({ session: { ...paid, ...change } as PaidSession });
    const response = await harness.handler(claimRequest({ token: 'buyer-token-fixture' }));
    expect(response.status).toBe(400);
    expect(harness.rpcCalls).toHaveLength(0);
  });
});
