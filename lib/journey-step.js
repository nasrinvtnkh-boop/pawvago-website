import { allow } from './rate-limit.js';

const steps = new Set(['places_to_planner','planner_start','results_shown','signup_open','signup_requested']);
const automated = /bot|crawl|spider|slurp|headless|preview|fetch|curl|wget|python|httpclient|monitor|lighthouse/i;

export async function journeyStepHandler(req, res, env = process.env, fetcher = fetch) {
  res.setHeader('Cache-Control', 'no-store');
  const end = status => res.status(status).json({ok: status < 300});
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return end(405); }
  const headers = req.headers || {};
  if (!['https://www.pawvago.com', 'https://pawvago.com'].includes(headers.origin)) return end(403);
  const step = req.body?.step;
  if (!steps.has(step) || Object.keys(req.body).length !== 1) return end(400);
  if (!headers['user-agent'] || automated.test(headers['user-agent'])) return end(202);
  const {PV_AI_SUPABASE_URL:url, PV_AI_SUPABASE_ANON_KEY:key, PV_AI_QUOTA_SECRET:secret} = env;
  if (!url || !key || !secret) return end(503);
  if (!(await allow(req, res, 'journey-step', {perIp:60, windowSec:600, globalPerDay:50000}, env, fetcher))) return;
  try {
    const response = await fetcher(url + '/rest/v1/rpc/record_journey_step', {
      method:'POST', signal:AbortSignal.timeout(3000),
      headers:{apikey:key, Authorization:'Bearer ' + key, 'Content-Type':'application/json'},
      body:JSON.stringify({p_secret:secret, p_step:step})
    });
    return end(response.ok && await response.json() === true ? 200 : 502);
  } catch (_) { return end(502); }
}
