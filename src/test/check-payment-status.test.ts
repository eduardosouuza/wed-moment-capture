import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';

const endpointPath = 'supabase/functions/check-payment-status/index.ts';
type FixtureEvent = {
  id: string; user_id: string; name: string; is_trial: boolean; subscription_id: string | null;
  trial_expires_at: string | null; photo_count: number; photo_limit: number;
};
const event: FixtureEvent = {
  id: 'event-fixture', user_id: 'owner-fixture', name: 'Fixture event', is_trial: true,
  subscription_id: null, trial_expires_at: null, photo_count: 0, photo_limit: 10,
};

async function createHandler(options: { callerId: string; event: FixtureEvent | null }) {
  const source = await readFile(endpointPath, 'utf8');
  const handlerSource = source
    .replace(/^import .*;\r?\n/gm, '')
    .replace('serve(async (req) => {', 'globalThis.__handler = async (req) => {')
    .replace(/\r?\n\}\);\s*$/, '\n};');
  if (handlerSource === source || !handlerSource.includes('globalThis.__handler')) {
    throw new Error('Could not expose check-payment-status handler for its local test harness');
  }

  const calls: string[] = [];
  const createClient = vi.fn((_url: string, key: string) => {
    if (key === 'anon-fixture') {
      return { auth: { getUser: async () => ({ data: { user: { id: options.callerId } }, error: null }) } };
    }
    return {
      from(table: string) {
        calls.push(`from:${table}`);
        const query = {
          select() { return query; },
          eq() { return query; },
          async single(): Promise<{ data: FixtureEvent | null; error: { message: string } | null }> {
            calls.push('single:event');
            return { data: options.event, error: options.event ? null : { message: 'not found' } };
          },
          async maybeSingle(): Promise<{ data: null; error: null }> {
            calls.push('maybeSingle:subscription');
            return { data: null, error: null };
          },
          order() { return query; },
        };
        return query;
      },
    };
  });
  const sandbox: Record<string, unknown> = {
    createClient,
    Deno: { env: { get: (name: string) => ({ SUPABASE_URL: 'fixture-url', SUPABASE_SERVICE_ROLE_KEY: 'service-fixture', ANON_KEY: 'anon-fixture' })[name] } },
    Response,
    console: { error: vi.fn() },
  };
  const js = ts.transpile(handlerSource, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None });
  runInNewContext(js, sandbox);
  return { handler: sandbox.__handler as (req: Request) => Promise<Response>, calls, createClient };
}

const request = (authorization?: string) => new Request('https://fixture.invalid/check-payment-status', {
  method: 'POST', headers: authorization ? { Authorization: authorization } : {},
  body: JSON.stringify({ eventId: event.id }),
});

describe('check-payment-status defensive access', () => {
  it('returns 401 without a token before creating any Supabase client', async () => {
    const harness = await createHandler({ callerId: 'owner-fixture', event });
    const response = await harness.handler(request());
    expect(response.status).toBe(401);
    expect(harness.createClient).not.toHaveBeenCalled();
  });

  it('returns status to the owner', async () => {
    const harness = await createHandler({ callerId: event.user_id, event });
    const response = await harness.handler(request('Bearer user-token-fixture'));
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.event).toMatchObject({ id: event.id, name: event.name });
    expect(harness.calls).toContain('from:subscriptions');
  });

  it('gives another account the same generic denial as a missing event', async () => {
    const foreign = await createHandler({ callerId: 'other-fixture', event });
    const missing = await createHandler({ callerId: 'owner-fixture', event: null });
    const foreignResponse = await foreign.handler(request('Bearer user-token-fixture'));
    const missingResponse = await missing.handler(request('Bearer user-token-fixture'));
    const foreignBody = await foreignResponse.json();
    const missingBody = await missingResponse.json();

    expect(foreignResponse.status).toBe(403);
    expect(missingResponse.status).toBe(403);
    expect(foreignBody).toEqual(missingBody);
    expect(JSON.stringify(foreignBody)).not.toContain(event.id);
    expect(foreign.calls).not.toContain('from:subscriptions');
  });
});
