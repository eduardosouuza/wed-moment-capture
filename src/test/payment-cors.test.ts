import { describe, expect, it } from 'vitest';
import { corsHeaders } from '../../supabase/functions/_shared/cors';
describe('payment origins', () => {
  it.each(['https://wed-moment-capture.vercel.app', 'https://lume-cabine-de-fotos-virtual.vercel.app'])('authorizes %s on preflight and POST responses', origin => {
    const headers = corsHeaders(origin, ['https://wed-moment-capture.vercel.app']);
    expect(headers['Access-Control-Allow-Origin']).toBe(origin);
    expect(headers['Access-Control-Allow-Methods']).toContain('POST');
    expect(headers['Access-Control-Allow-Headers']).toContain('authorization');
    expect(headers.Vary).toBe('Origin');
  });
  it('does not authorize a lookalike domain', () => {
    const origin = 'https://lume-cabine-de-fotos-virtual.vercel.app.evil.example';
    expect(corsHeaders(origin)['Access-Control-Allow-Origin']).not.toBe(origin);
  });
  it('accepts additional configured origins without replacing existing aliases', () => {
    expect(corsHeaders('https://lume.example', ['https://lume.example,https://www.lume.example'])['Access-Control-Allow-Origin']).toBe('https://lume.example');
  });
});
