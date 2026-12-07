import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const mod = await import('../lib/place-event.js');
const handler = mod.placeEvent;
const PLACE = '0b6f1c2e-3d4a-4b5c-8d9e-0f1a2b3c4d5e';
const UA = 'Mozilla/5.0 (iPhone) Safari/605';
const env = { PV_AI_SUPABASE_URL: 'https://x.supabase.co', PV_AI_SUPABASE_ANON_KEY: 'anon', PV_AI_QUOTA_SECRET: 's'.repeat(72) };
const res = () => ({ code: 0, body: null, headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(n) { this.code = n; return this; }, json(v) { this.body = v; return this; } });
const req = (body, ua = UA, ip = '1.2.3.4') => ({ method: 'POST', body, headers: { 'user-agent': ua, 'x-real-ip': ip } });

test('rejects bad input and other methods', async () => {
  let r = res(); await handler({ method: 'GET', headers: {} }, r, env, async () => ({ ok: true, json: async () => true })); assert.equal(r.code, 405);
  r = res(); await handler(req({ place: 'x', kind: 'view' }), r, env); assert.equal(r.code, 400);
  r = res(); await handler(req({ place: PLACE, kind: 'like' }), r, env); assert.equal(r.code, 400);
});

test('bots are not counted', async () => {
  let called = false;
  const r = res(); await handler(req({ place: PLACE, kind: 'view' }, 'Googlebot/2.1'), r, env, async () => { called = true; });
  assert.equal(r.code, 202); assert.equal(called, false);
});

test('sends a hashed visitor id and the server secret, never the raw IP', async () => {
  const calls = [];
  const fetcher = async (url, opts) => { calls.push({ url, body: JSON.parse(opts.body) }); return { ok: true, json: async () => true }; };
  const r = res(); await handler(req({ place: PLACE, kind: 'view' }), r, env, fetcher);
  assert.equal(r.code, 200);
  const rec = calls.find(c => c.url.endsWith('/rpc/record_place_event_server'));
  assert.ok(rec); assert.equal(rec.body.p_place, PLACE); assert.equal(rec.body.p_visitor.length, 32);
  assert.ok(!JSON.stringify(calls).includes('1.2.3.4'));
  assert.notEqual(mod.visitorId(req({}, UA, '1.2.3.4')), mod.visitorId(req({}, UA, '5.6.7.8')));
});

test('browser code no longer calls the stats function directly', () => {
  const js = readFileSync(new URL('../places.js', import.meta.url), 'utf8');
  assert.ok(!js.includes('record_place_event'));
  assert.ok(js.includes('/api/place-event'));
});

test('endpoint is routed through an existing function (Hobby plan: max 12 functions)', () => {
  const v = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.ok(v.rewrites.some(r => r.source === '/api/place-event' && r.destination === '/api/pet-places?action=event'));
  
  assert.ok(readdirSync(new URL('../api/', import.meta.url)).filter(f => /\.(m?js)$/.test(f)).length <= 12);
});
