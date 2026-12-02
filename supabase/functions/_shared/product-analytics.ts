// Telemetry never participates in payment authorization or fulfillment.
export async function captureServerProductEvent(input: {
  projectKey?: string; host?: string; event: string; userId?: string | null;
  reference: string; properties: Record<string, string | number | boolean>;
}) {
  if (!input.projectKey?.startsWith('phc_') || !input.host) return false;
  try {
    const host = new URL(input.host);
    if (host.protocol !== 'https:') return false;
    const hash = async (text: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))), byte => byte.toString(16).padStart(2, '0')).join('');
    const reference = await hash(input.reference);
    const eventHash = await hash(input.event + ':' + input.reference);
    const uuid = `${eventHash.slice(0, 8)}-${eventHash.slice(8, 12)}-4${eventHash.slice(13, 16)}-a${eventHash.slice(17, 20)}-${eventHash.slice(20, 32)}`;
    const response = await fetch(new URL('/i/v0/e/', host), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(2000),
      body: JSON.stringify({ api_key: input.projectKey, event: input.event, uuid,
        properties: { ...input.properties, distinct_id: input.userId || 'purchase:' + reference, checkout_reference: reference, source: 'server', $process_person_profile: !!input.userId },
        timestamp: new Date().toISOString() }),
    });
    return response.ok;
  } catch { return false; }
}
