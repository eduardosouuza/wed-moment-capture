import posthog, { type PostHogConfig } from 'posthog-js';

let ready = false;
let lastUser: string | null = null;
const sensitiveKey = /^(?:email|name|full_name|password|authorization|access_token|refresh_token|guestToken|sessionId|checkoutUrl|file|image|video|card|cpf|phone)$/i;
export function analyticsPath(path: string) {
  return path.replace(/\/e\/[^/?#\s]+/g, '/e/:slug').replace(/\/events\/[^/?#\s]+\/edit/g, '/events/:id/edit');
}
function cleanString(value: string): string {
  return value.replace(/Bearer\s+\S+/gi, '[authorization]')
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, '[token]')
    .replace(/\b(?:ck_[a-f0-9-]{36}|cs_(?:test_|live_)?[A-Za-z0-9_]+)\b/g, '[purchase]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/https?:\/\/[^\s"<>]+/g, raw => {
      try { const url = new URL(raw); return url.origin + analyticsPath(url.pathname); } catch { return '[url]'; }
    });
}
export function sanitizeAnalytics(value: unknown, key = ''): unknown {
  if (sensitiveKey.test(key)) return undefined;
  if (typeof value === 'string') return analyticsPath(cleanString(value));
  if (Array.isArray(value)) return value.map(item => sanitizeAnalytics(item));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, sanitizeAnalytics(item, name)]).filter(([, item]) => item !== undefined));
  return value;
}
export function initProductAnalytics() {
  const key = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN || import.meta.env.VITE_POSTHOG_PROJECT_KEY;
  const host = import.meta.env.VITE_POSTHOG_HOST;
  if (ready || !key || !host || !/^phc_[A-Za-z0-9_-]+$/.test(key)) return;
  if (import.meta.env.DEV && import.meta.env.VITE_POSTHOG_DEBUG !== 'true') return;
  const options: Partial<PostHogConfig> = {
    api_host: host,
    defaults: '2026-08-30',
    capture_pageview: false,
    capture_pageleave: true,
    autocapture: true,
    capture_exceptions: true,
    capture_performance: true,
    capture_heatmaps: true,
    rageclick: true,
    person_profiles: 'identified_only',
    mask_all_text: true,
    mask_all_element_attributes: true,
    disable_session_recording: true,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: '*',
      blockSelector: 'img, video, canvas, input[type="file"], [data-private], .ph-no-capture',
      recordHeaders: false,
      recordBody: false,
      recordCrossOriginIframes: false,
    },
    before_send: event => {
      if (!event) return null;
      // rrweb snapshots are already masked at collection time. Do not rewrite
      // their serialized format; sensitive routes never enable recording.
      if (event.event !== '$snapshot') event.properties = sanitizeAnalytics(event.properties) as typeof event.properties;
      return event;
    },
  };
  try { posthog.init(key, options); ready = true; } catch { ready = false; }
}
export function trackProductEvent(name: string, properties: Record<string, unknown> = {}) {
  if (!ready) return;
  try { posthog.capture(name, sanitizeAnalytics(properties) as Record<string, unknown>); } catch { /* Analytics must not interrupt the product. */ }
}
export function identifyAnalyticsUser(id: string | null, plan?: string) {
  if (!ready) return;
  try {
    if (id && id !== lastUser) posthog.identify(id, { plan: plan || 'free' });
    else if (id && plan) posthog.setPersonProperties({ plan });
    if (!id && lastUser) posthog.reset();
    lastUser = id;
  } catch { /* Identity collection must not affect authentication. */ }
}
export function trackAnalyticsPage(path: string, hasPrivateUrl = false) {
  if (!ready) return;
  const normalized = analyticsPath(path);
  try {
    const allowReplay = !hasPrivateUrl && !/^\/(?:e|events)(?:\/|$)/.test(path);
    if (allowReplay) posthog.startSessionRecording(); else posthog.stopSessionRecording();
    posthog.register({ page_route: normalized });
    trackProductEvent('$pageview', { $current_url: window.location.origin + normalized, $pathname: normalized });
  } catch { /* Navigation remains available if collection is blocked. */ }
}
export function captureProductError(error: unknown, area: string) {
  if (!ready) return;
  const clean = new Error(cleanString(error instanceof Error ? error.message : 'Unknown error'));
  if (error instanceof Error && error.stack) clean.stack = cleanString(error.stack);
  try { posthog.captureException(clean, { area }); } catch { /* Avoid error-reporting loops. */ }
}
