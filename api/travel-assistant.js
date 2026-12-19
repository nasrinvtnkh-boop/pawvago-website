import { allow } from '../lib/rate-limit.js';
import { runAgent, sanitizeHistory } from '../lib/travel-agent.js';

// PawVago AI travel agent (lib/travel-agent.js): plans a pet trip with read-only tools over
// PawVago's reviewed data. Set PAWVAGO_AGENT=off in Vercel to fall back to the plain chat reply.
const FIELDS = new Set(['message', 'history', 'lang']);

const LEGACY_PROMPT = 'You are PawVago, a pet travel planning assistant. Help users with travel routes, airline pet policies, pet size and breed restrictions, documents, vaccinations and deadlines. Ask for origin, destination, travel date, transit points, airline, pet species, breed, weight and carrier dimensions as needed. Do not pretend to have real-time airline, border, or veterinary regulation data. Explicitly mark rules as unverified and tell users to confirm with the airline, official government/veterinary authority and veterinarian before booking. Never fabricate citations or guarantees. Respond in the user language. Avoid collecting sensitive personal information.';

async function legacyReply(key, message, history) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(25000),
    body: JSON.stringify({ model: process.env.OPENAI_MODEL || 'gpt-6-luna', reasoning_effort: 'none', temperature: 0.3, max_completion_tokens: 650,
      messages: [{ role: 'system', content: LEGACY_PROMPT }, ...history.slice(-8).map(x => ({ role: x.role, content: x.content.slice(0, 1500) })), { role: 'user', content: message }] })
  });
  if (!response.ok) return null;
  const data = await response.json();
  return data.choices?.[0]?.message?.content || 'Please try again.';
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : null;
  if (!body || Object.keys(body).some(k => !FIELDS.has(k))) return res.status(400).json({ error: 'Invalid request.' });
  const { message, history = [], lang = '' } = body;
  if (typeof message !== 'string' || !message.trim() || message.length > 1500) return res.status(400).json({ error: 'Please enter a question up to 1500 characters.' });
  if (!Array.isArray(history) || history.length > 50) return res.status(400).json({ error: 'Conversation history is too long.' });
  if (typeof lang !== 'string' || (lang && !/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/.test(lang))) return res.status(400).json({ error: 'Invalid request.' });

  const token = req.headers?.authorization;
  if (typeof token !== 'string' || !/^Bearer [A-Za-z0-9._-]+$/.test(token) || token.length > 8192) return res.status(401).json({ error: 'Please log in to use PawVago AI.' });
  const key = process.env.OPENAI_API_KEY;
  if (!key) return res.status(503).json({ error: 'AI assistant is not configured yet.' });
  const url = process.env.PV_AI_SUPABASE_URL, anon = process.env.PV_AI_SUPABASE_ANON_KEY, secret = process.env.PV_AI_QUOTA_SECRET;
  if (!url || !anon || !secret) return res.status(503).json({ error: 'AI usage protection is not configured.' });

  // Per-IP burst limit on top of the per-member daily quota below.
  if (!(await allow(req, res, 'travel-agent', { perIp: 30, windowSec: 600 }))) return;
  try {
    const q = await fetch(url + '/rest/v1/rpc/reserve_ai_request', { method: 'POST', headers: { apikey: anon, Authorization: token, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_secret: secret }), signal: AbortSignal.timeout(5000) });
    if (q.status === 401 || q.status === 403) return res.status(401).json({ error: 'Please log in again to use PawVago AI.' });
    if (!q.ok) return res.status(503).json({ error: 'AI usage protection is temporarily unavailable.' });
    if (await q.json() !== true) { res.setHeader('Retry-After', '3600'); return res.status(429).json({ error: 'AI daily usage limit reached. Please try again tomorrow (UTC).' }); }
  } catch { return res.status(503).json({ error: 'AI usage protection is temporarily unavailable.' }); }

  const safeHistory = sanitizeHistory(history);
  if (String(process.env.PAWVAGO_AGENT || '').toLowerCase() === 'off') {
    try {
      const reply = await legacyReply(key, message.trim(), safeHistory);
      return reply ? res.status(200).json({ reply }) : res.status(502).json({ error: 'The assistant is temporarily unavailable.' });
    } catch { return res.status(502).json({ error: 'The assistant is temporarily unavailable.' }); }
  }

  try {
    const out = await runAgent({ message: message.trim(), history: safeHistory, lang, userToken: token });
    if (out.error) return res.status(out.error === 'timeout' ? 504 : 502).json({ error: 'The assistant is temporarily unavailable. Please try again.' });
    return res.status(200).json({
      reply: out.reply, steps: out.steps, sources: out.sources,
      verification: out.sources.length ? 'sources_returned' : 'unverified', checkedAt: new Date().toISOString(), agent: true
    });
  } catch {
    return res.status(502).json({ error: 'The assistant is temporarily unavailable. Please try again.' });
  }
}
