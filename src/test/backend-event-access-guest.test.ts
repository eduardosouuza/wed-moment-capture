import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { corsHeaders } from '../../supabase/functions/_shared/cors';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';

type FixtureEvent = {
  id: string; user_id: string; slug: string; name: string; is_active: boolean; is_trial: boolean;
  requires_password: boolean; password_hash: string; theme_color: string; payment_id: string; amount_paid: number;
};
type GuestSession = { password_version: string; expires_at: string };
const event: FixtureEvent = {
  id: 'event-fixture', user_id: 'owner-fixture', slug: 'legacy-fixture', name: 'Legacy fixture',
  is_active: true, is_trial: false, requires_password: true, password_hash: 'version-fixture',
  theme_color: 'purple', payment_id: 'private-payment-fixture', amount_paid: 29.9,
};

async function makeHandler(options: { event?: FixtureEvent | null; paid: boolean; guest?: GuestSession | null }) {
  const source = await readFile('supabase/functions/event-access/index.ts', 'utf8');
  const handlerSource = source
    .replace(/^import .*;\r?\n/gm, '')
    .replace('serve(async req => {', 'globalThis.__handler = async req => {')
    .replace(/\r?\n\}\);\s*$/, '\n};');
  if (handlerSource === source || !handlerSource.includes('globalThis.__handler')) {
    throw new Error('Could not expose event-access handler for its local test harness');
  }
  const writes: unknown[] = [];
  const reads: string[] = [];
  const createClient = vi.fn(() => ({
    rpc: async (name: string) => ({ data: name === 'event_is_paid' ? options.paid : true, error: null }),
    from(table: string) {
      reads.push(table);
      const filters: Array<[string, unknown]> = [];
      const query = {
        select() { return query; },
        eq(column: string, value: unknown) { filters.push([column, value]); return query; },
        async single(): Promise<{ data: FixtureEvent | null; error: { message: string } | null }> {
          if (table === 'events') return options.event === null
            ? { data: null, error: { message: 'not found' } }
            : { data: options.event ?? event, error: null };
          return { data: null, error: { message: 'not found' } };
        },
        async maybeSingle(): Promise<{ data: GuestSession | null; error: null }> { return { data: options.guest ?? null, error: null }; },
        async insert(row: unknown): Promise<{ error: null }> { writes.push({ table, row, filters }); return { error: null }; },
      };
      return query;
    },
  }));
  const sandbox: Record<string, unknown> = {
    corsHeaders,
    createClient,
    MAX_UPLOAD_BYTES: 20 * 1024 * 1024,
    sha256: async (value: string) => `hash:${value}`,
    validateMedia: vi.fn(),
    mediaFormat: vi.fn(),
    verifyEventPassword: vi.fn(async () => true),
    Deno: { env: { get: (name: string) => ({ FRONTEND_URL: 'https://app.fixture.invalid', SUPABASE_URL: 'https://db.fixture.invalid', SUPABASE_SERVICE_ROLE_KEY: 'service-fixture' })[name] } },
    Request,
    Response,
    crypto: globalThis.crypto,
    console: { error: vi.fn() },
  };
  const js = ts.transpile(handlerSource, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None });
  runInNewContext(js, sandbox);
  return { handler: sandbox.__handler as (req: Request) => Promise<Response>, writes, reads, createClient };
}

function infoRequest(guestToken = 'guest-token-fixture') {
  return new Request('https://fixture.invalid/event-access', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'info', eventId: event.id, guestToken }),
  });
}

describe('event-access guest and trial fixtures', () => {
  it('allows a valid guest session on a paid legacy event and omits private fields', async () => {
    const harness = await makeHandler({
      paid: true,
      guest: { password_version: event.password_hash, expires_at: new Date(Date.now() + 60_000).toISOString() },
    });
    const response = await harness.handler(infoRequest());
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body.event).toMatchObject({ id: event.id, slug: event.slug, name: event.name });
    expect(body.event).not.toHaveProperty('user_id');
    expect(body.event).not.toHaveProperty('password_hash');
    expect(body.event).not.toHaveProperty('payment_id');
    expect(body.event).not.toHaveProperty('amount_paid');
    expect(harness.writes).toHaveLength(0);
  });

  it('denies a trial/unpaid event even when the fixture has a guest token', async () => {
    const trialEvent = { ...event, is_trial: true };
    const harness = await makeHandler({
      event: trialEvent,
      paid: false,
      guest: { password_version: event.password_hash, expires_at: new Date(Date.now() + 60_000).toISOString() },
    });
    const response = await harness.handler(infoRequest());
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: 'Evento indispon\u00edvel' });
    expect(harness.reads).not.toContain('event_guest_sessions');
    expect(harness.writes).toHaveLength(0);
  });

  it('returns the same unavailable status for a missing event fixture', async () => {
    const harness = await makeHandler({ event: null, paid: false });
    const response = await harness.handler(infoRequest());
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Evento indispon\u00edvel' });
    expect(harness.reads).not.toContain('event_guest_sessions');
  });
});
