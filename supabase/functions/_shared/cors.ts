const productionOrigins = [
  'https://wed-moment-capture.vercel.app',
  'https://lume-cabine-de-fotos-virtual.vercel.app',
];

export function corsHeaders(origin: string | null, configuredOrigins: Array<string | undefined> = []) {
  const allowed = new Set(productionOrigins);
  for (const entry of configuredOrigins) {
    for (const value of (entry || '').split(',')) {
      try { allowed.add(new URL(value.trim()).origin); } catch { /* Ignore an empty configuration. */ }
    }
  }
  return {
    'Access-Control-Allow-Origin': origin && allowed.has(origin) ? origin : productionOrigins[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Max-Age': '600',
    'Vary': 'Origin',
  };
}
