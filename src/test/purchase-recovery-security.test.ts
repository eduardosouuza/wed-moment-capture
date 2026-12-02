import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { describe, it, expect, vi } from 'vitest';
import { corsHeaders } from '../../supabase/functions/_shared/cors';

async function fixture(user: { id: string; email?: string; email_confirmed_at?: string } | null) {
  const source = (await readFile('supabase/functions/recover-cakto-purchases/index.ts', 'utf8')).replace(/^import .*;\r?\n/gm, '');
  const filters: unknown[][] = [];
  const rows = [
    { id: 'own', user_id: 'buyer', status: 'paid' },
    { id: 'guest', user_id: null, status: 'paid' },
    { id: 'another-account', user_id: 'other', status: 'paid' },
  ];
  const chain = { select: vi.fn(() => chain), eq: vi.fn((...args) => { filters.push(args); return chain; }), order: vi.fn(() => chain), limit: vi.fn(async () => ({ data: rows, error: null as null })) };
  const from = vi.fn(() => chain);
  let handler!: (req: Request) => Promise<Response>;
  const sandbox = { Response, corsHeaders, rateLimit: async () => ({ allowed: true }), getClientIp: () => 'fixture',
    createClient: () => ({ auth: { getUser: async () => ({ data: { user }, error: null as null }) }, from }),
    Deno: { env: { get: () => 'fixture' }, serve: (value: typeof handler) => { handler = value; } } };
  runInNewContext(ts.transpile(source, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None }), sandbox);
  const request = new Request('https://fixture/recovery', { method: 'POST', headers: { Authorization: 'Bearer fixture' }, body: JSON.stringify({ email: 'victim@example.test', userId: 'other' }) });
  return { response: await handler(request), filters, from };
}
describe('purchase recovery ownership', () => {
  it('requires a confirmed authenticated email before querying purchases', async () => {
    for (const user of [null, { id: 'buyer', email: 'buyer@example.test' }]) {
      const { response, from } = await fixture(user);
      expect(response.status).toBe(401);
      expect(from).not.toHaveBeenCalled();
    }
  });
  it('ignores supplied email and user id and omits purchases bound to another account', async () => {
    const { response, filters } = await fixture({ id: 'buyer', email: 'Buyer@Example.test', email_confirmed_at: 'confirmed' });
    expect(response.status).toBe(200);
    expect(filters).toEqual([['email', 'buyer@example.test']]);
    expect(await response.json()).toEqual({ orders: [{ id: 'own', status: 'paid' }, { id: 'guest', status: 'paid' }] });
  });
});
