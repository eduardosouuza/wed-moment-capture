// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import { captureServerProductEvent } from '../../supabase/functions/_shared/product-analytics';
afterEach(() => { vi.unstubAllGlobals(); });
it('never sends events before a PostHog project is configured', async () => {
  const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
  expect(await captureServerProductEvent({ event: 'payment_approved', reference: 'provider-fixture', properties: {} })).toBe(false);
  expect(fetch).not.toHaveBeenCalled();
});
it('uses stable deduplication and hashes anonymous purchase references', async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: true }); vi.stubGlobal('fetch', fetch);
  const input = { projectKey: 'phc_fixture', host: 'https://us.i.posthog.com', event: 'payment_approved', reference: 'provider-fixture', properties: { amount: 29.9 } };
  await captureServerProductEvent(input); await captureServerProductEvent(input);
  const first = JSON.parse(fetch.mock.calls[0][1].body);
  const second = JSON.parse(fetch.mock.calls[1][1].body);
  expect(first.uuid).toBe(second.uuid);
  expect(first.properties.distinct_id).not.toContain('provider-fixture');
  expect(first.properties.amount).toBe(29.9);
});
it('does not turn a tracking failure into a payment failure', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  expect(await captureServerProductEvent({ projectKey: 'phc_fixture', host: 'https://us.i.posthog.com', event: 'payment_approved', reference: 'fixture', properties: {} })).toBe(false);
});
