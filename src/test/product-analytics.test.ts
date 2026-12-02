import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const sdk = vi.hoisted(() => ({ init: vi.fn(), capture: vi.fn(), identify: vi.fn(), setPersonProperties: vi.fn(), reset: vi.fn(), register: vi.fn(), startSessionRecording: vi.fn(), stopSessionRecording: vi.fn(), captureException: vi.fn() }));
vi.mock('posthog-js', () => ({ default: sdk }));
beforeEach(() => { vi.resetModules(); vi.clearAllMocks(); vi.stubEnv('VITE_POSTHOG_PROJECT_TOKEN', ''); vi.stubEnv('VITE_POSTHOG_PROJECT_KEY', 'phc_fixture'); vi.stubEnv('VITE_POSTHOG_HOST', 'https://us.i.posthog.com'); vi.stubEnv('VITE_POSTHOG_DEBUG', 'true'); });
afterEach(() => { vi.unstubAllEnvs(); });
describe('product analytics', () => {
  it('stays disabled without a project and never substitutes a personal key', async () => {
    vi.stubEnv('VITE_POSTHOG_PROJECT_KEY', 'phx_personal_fixture');
    const analytics = await import('@/lib/productAnalytics');
    analytics.initProductAnalytics(); analytics.trackProductEvent('checkout_started');
    expect(sdk.init).not.toHaveBeenCalled(); expect(sdk.capture).not.toHaveBeenCalled();
  });
  it('scrubs email, credentials, purchase callbacks and private event routes', async () => {
    const analytics = await import('@/lib/productAnalytics');
    const value = analytics.sanitizeAnalytics({ email: 'private@example.test', password: 'secret',
      url: 'https://example.test/e/private-party?session_id=ck_10000000-0000-0000-0000-000000000001#access_token=private',
      detail: 'buyer@example.test Bearer secret-token', plan_type: 'basico' });
    expect(value).toEqual({ url: 'https://example.test/e/:slug', detail: '[email] [authorization]', plan_type: 'basico' });
  });
  it('identifies by account ID, resets on logout, and stops replay on private URLs', async () => {
    const analytics = await import('@/lib/productAnalytics'); analytics.initProductAnalytics();
    analytics.identifyAnalyticsUser('fixture-buyer', 'standard');
    expect(sdk.identify).toHaveBeenCalledWith('fixture-buyer', { plan: 'standard' });
    analytics.identifyAnalyticsUser(null); expect(sdk.reset).toHaveBeenCalledOnce();
    analytics.trackAnalyticsPage('/payment', true); expect(sdk.stopSessionRecording).toHaveBeenCalledOnce();
    analytics.trackAnalyticsPage('/e/private-name', false); expect(sdk.startSessionRecording).not.toHaveBeenCalled();
    const config = sdk.init.mock.calls[0][1];
    expect(config.session_recording.maskAllInputs).toBe(true);
    expect(config.session_recording.recordBody).toBe(false);
    expect(config.session_recording.blockSelector).toContain('video');
  });
  it('removes private routes from SDK path properties and error text, not only full URLs', async () => {
    const analytics = await import('@/lib/productAnalytics');
    expect(analytics.sanitizeAnalytics({ $pathname: '/e/private-party', detail: 'Failed at /events/private-id/edit after upload' }))
      .toEqual({ $pathname: '/e/:slug', detail: 'Failed at /events/:id/edit after upload' });
    expect(analytics.analyticsPath('/e/private-party?source=qr')).toBe('/e/:slug?source=qr');
  });
  it('does not interrupt product actions if the analytics SDK fails', async () => {
    const analytics = await import('@/lib/productAnalytics'); analytics.initProductAnalytics();
    sdk.capture.mockImplementationOnce(() => { throw new Error('blocked'); });
    expect(() => analytics.trackProductEvent('media_uploaded')).not.toThrow();
  });
});
