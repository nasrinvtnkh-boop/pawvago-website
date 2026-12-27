// Per-IP + global rate limiting for public proxy endpoints (protects paid Geoapify / OpenRouteService quotas).
// Counters live in Supabase (pv_quota_private.rate_hits) behind public.hit_rate_limit, which only accepts
// calls carrying the server secret, so browsers cannot reset or inflate them.
import { createHash } from 'node:crypto';

export function clientIp(req) {
  const h = req.headers || {};
  const raw = h['x-real-ip'] || String(h['x-forwarded-for'] || '').split(',')[0] || '';
  return String(raw).trim().slice(0, 64) || 'unknown';
}

const hashIp = ip => createHash('sha256').update('pawvago:' + ip).digest('hex').slice(0, 32); // no raw IPs stored

export async function hit(key, limit, windowSec, env, fetcher) {
  const r = await fetcher(`${env.PV_AI_SUPABASE_URL}/rest/v1/rpc/hit_rate_limit`, {
    method: 'POST', signal: AbortSignal.timeout(3000),
    headers: { apikey: env.PV_AI_SUPABASE_ANON_KEY, Authorization: `Bearer ${env.PV_AI_SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_secret: env.PV_AI_QUOTA_SECRET, p_key: key, p_limit: limit, p_window: windowSec })
  });
  if (!r.ok) throw new Error('rate limit ' + r.status);
  return (await r.json()) === true;
}

/** Returns true if the request may proceed; otherwise sends 429 and returns false.
 *  Fails open (allows) if the limiter itself is unavailable, so the site keeps working. */
export async function allow(req, res, name, { perIp, windowSec = 600, globalPerDay }, env = process.env, fetcher = fetch) {
  if (!env.PV_AI_SUPABASE_URL || !env.PV_AI_SUPABASE_ANON_KEY || !env.PV_AI_QUOTA_SECRET) return true;
  try {
    const [ipOk, globalOk] = await Promise.all([
      hit(`${name}:ip:${hashIp(clientIp(req))}`, perIp, windowSec, env, fetcher),
      globalPerDay ? hit(`${name}:global`, globalPerDay, 86400, env, fetcher) : true
    ]);
    if (ipOk && globalOk) return true;
    res.setHeader('Retry-After', String(ipOk ? 3600 : windowSec));
    res.setHeader('Cache-Control', 'no-store');
    res.status(429).json({ error: 'Too many requests. Please try again later.', results: [] });
    return false;
  } catch (error) {
    console.warn('rate-limit unavailable', error?.message);
    return true;
  }
}
