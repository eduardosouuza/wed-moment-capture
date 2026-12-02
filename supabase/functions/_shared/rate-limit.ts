import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { sha256 } from './media-security.ts';

// Shared database counters survive cold starts and multiple Edge workers.
export async function rateLimit(identifier: string, limit = 30, windowMs = 60000) {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const key = await sha256(`${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}:${identifier}`);
  const { data, error } = await db.rpc('consume_security_limit', {
    p_key: `billing:${key}`, p_limit: limit, p_seconds: Math.ceil(windowMs / 1000),
  });
  return { allowed: !error && data === true, headers: { 'Retry-After': String(Math.ceil(windowMs / 1000)) } };
}
export function getClientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
}
