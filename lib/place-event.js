// Served at /api/place-event (rewritten to /api/pet-places?action=event: the Hobby plan allows 12 functions).
// Records a place-page view or click for the business statistics, server-side only.
// One count per visitor (hashed IP + browser), per place, per action, per day; bots ignored; rate limited.
// Browsers can no longer call the stats function directly, so the numbers shown to businesses are not inflatable.
import { createHash } from 'node:crypto';
import { allow, clientIp } from './rate-limit.js';

const KINDS = new Set(['view', 'phone', 'website', 'directions']);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BOT = /bot|crawl|spider|slurp|headless|preview|fetch|curl|wget|python|httpclient|monitor|lighthouse/i;

export function visitorId(req) {
  const ua = String(req.headers?.['user-agent'] || '').slice(0, 300);
  return createHash('sha256').update('pawvago-visit:' + clientIp(req) + '|' + ua).digest('hex').slice(0, 32);
}

export async function placeEvent(req, res, env = process.env, fetcher = fetch) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ ok: false }); }
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const place = String(body?.place || ''), kind = String(body?.kind || '');
  if (!UUID.test(place) || !KINDS.has(kind)) return res.status(400).json({ ok: false });
  const ua = String(req.headers?.['user-agent'] || '');
  if (!ua || BOT.test(ua)) return res.status(202).json({ ok: true, counted: false });
  if (!(await allow(req, res, 'place-event', { perIp: 60, windowSec: 600, globalPerDay: 50000 }, env, fetcher))) return;
  if (!env.PV_AI_SUPABASE_URL || !env.PV_AI_SUPABASE_ANON_KEY || !env.PV_AI_QUOTA_SECRET) return res.status(503).json({ ok: false });
  try {
    const r = await fetcher(`${env.PV_AI_SUPABASE_URL}/rest/v1/rpc/record_place_event_server`, {
      method: 'POST', signal: AbortSignal.timeout(3000),
      headers: { apikey: env.PV_AI_SUPABASE_ANON_KEY, Authorization: `Bearer ${env.PV_AI_SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_secret: env.PV_AI_QUOTA_SECRET, p_place: place, p_kind: kind, p_visitor: visitorId(req) })
    });
    if (!r.ok) return res.status(502).json({ ok: false });
    return res.status(200).json({ ok: true, counted: (await r.json()) === true });
  } catch {
    return res.status(502).json({ ok: false });
  }
}
