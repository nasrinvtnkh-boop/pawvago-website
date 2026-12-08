import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { allow, clientIp } from '../lib/rate-limit.js';

const env = { PV_AI_SUPABASE_URL: 'https://db.example', PV_AI_SUPABASE_ANON_KEY: 'anon', PV_AI_QUOTA_SECRET: 'x'.repeat(72) };
const res = () => { const r = { headers: {}, code: 200, body: null }; r.setHeader = (k, v) => { r.headers[k] = v; }; r.status = c => { r.code = c; return r; }; r.json = b => { r.body = b; return r; }; return r; };
const req = { headers: { 'x-forwarded-for': '203.0.113.9, 10.0.0.1' } };

test('rate limiter: allows under the limit, 429 with Retry-After over it', async () => {
  const ok = await allow(req, res(), 'geocode', { perIp: 5, globalPerDay: 10 }, env, async () => ({ ok: true, json: async () => true }));
  assert.equal(ok, true);
  const r = res();
  const blocked = await allow(req, r, 'geocode', { perIp: 5 }, env, async () => ({ ok: true, json: async () => false }));
  assert.equal(blocked, false); assert.equal(r.code, 429); assert.ok(r.headers['Retry-After']);
});

test('rate limiter: never sends the raw IP and fails open if the store is down', async () => {
  let body = '';
  await allow(req, res(), 'route', { perIp: 5 }, env, async (_u, o) => { body += o.body; return { ok: true, json: async () => true }; });
  assert.doesNotMatch(body, /203\.0\.113\.9/);
  assert.equal(clientIp(req), '203.0.113.9');
  assert.equal(await allow(req, res(), 'route', { perIp: 5 }, env, async () => { throw new Error('down'); }), true);
});

test('the flight route check is rate limited', async () => {
  assert.match(await readFile(new URL('../lib/flight-routes.mjs', import.meta.url), 'utf8'), /await allow\(req, res, 'flight-routes'/);
});

test('paid proxy endpoints are rate limited', async () => {
  for (const f of ['geocode.js', 'route.js', 'pet-places.js']) {
    assert.match(await readFile(new URL(`../api/${f}`, import.meta.url), 'utf8'), /await allow\(req, res,/, f);
  }
});

test('AI endpoints require a signed-in user and a server-side quota', async () => {
  for (const f of ['pet-chat.js', 'travel-assistant.js']) {
    const s = await readFile(new URL(`../api/${f}`, import.meta.url), 'utf8');
    assert.match(s, /status\(401\)/, f); assert.match(s, /reserve_ai_request/, f); assert.match(s, /status\(429\)/, f);
  }
});

test('no secrets in the repository files', async () => {
  const bad = /(xkeysib-[a-z0-9]{20,}|sk-(proj-)?[A-Za-z0-9_-]{24,}|sb_secret_[A-Za-z0-9_-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY|ghp_[A-Za-z0-9]{30,})/;
  const walk = async dir => (await Promise.all((await readdir(dir, { withFileTypes: true }))
    .filter(e => !['.git', 'node_modules', 'social'].includes(e.name))
    .map(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]))).flat();
  for (const f of (await walk('.')).filter(f => /\.(js|mjs|cjs|json|html|yml|md|py|sql|txt)$/.test(f))) {
    assert.doesNotMatch(await readFile(f, 'utf8'), bad, f);
  }
});

test('security headers and pinned GitHub Actions', async () => {
  const v = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  const all = v.headers.flatMap(h => h.headers.map(x => x.key));
  for (const k of ['Content-Security-Policy', 'Strict-Transport-Security', 'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy']) assert.ok(all.includes(k), k);
  for (const f of await readdir(new URL('../.github/workflows/', import.meta.url))) {
    const s = await readFile(new URL(`../.github/workflows/${f}`, import.meta.url), 'utf8');
    for (const m of s.matchAll(/uses:\s*([^\s#]+)/g)) assert.match(m[1], /@[0-9a-f]{40}$/, `${f}: ${m[1]} must be pinned to a commit`);
  }
});

test('fonts are self-hosted: no Google Fonts requests from pages or CSP', async () => {
  const { readFileSync } = await import('node:fs');
  for (const f of ['index.html', 'fr/index.html', 'vercel.json']) {
    const s = readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    if (/fonts\.(googleapis|gstatic)\.com/.test(s)) throw new Error(f + ' still references Google Fonts');
  }
});

test('supabase-js is self-hosted, not loaded from a CDN', async () => {
  const { readFileSync } = await import('node:fs');
  for (const f of ['index.html', 'fr/index.html', 'reset-password.html', 'api/places-page.js', 'vercel.json']) {
    const s = readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    if (/cdn\.jsdelivr\.net\/npm\/@supabase/.test(s)) throw new Error(f + ' still loads supabase-js from a CDN');
  }
});
