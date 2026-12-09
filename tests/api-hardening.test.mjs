import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const load = async file => (await import(`data:text/javascript;base64,${Buffer.from((await readFile(new URL(file, import.meta.url), 'utf8')).replace("from '../lib/rate-limit.js'", `from '${new URL('../lib/rate-limit.js', import.meta.url)}'`).replace("from '../lib/flight-routes.js'", `from '${new URL('../lib/flight-routes.js', import.meta.url)}'`).replace("from '../lib/rail-route.js'", `from '${new URL('../lib/rail-route.js', import.meta.url)}'`)).toString('base64')}`)).default;
const route = await load('../api/route.js');
const geocode = await load('../api/geocode.js');
function response() {
  return { code: 0, body: null, headers: {}, setHeader(k, v) { this.headers[k] = v; },
    status(n) { this.code = n; return this; }, json(v) { this.body = v; return this; } };
}
async function withKey(fn) {
  const key = process.env.ORS_API_KEY; process.env.ORS_API_KEY = 'test-only';
  try { await fn(); } finally { if (key === undefined) delete process.env.ORS_API_KEY; else process.env.ORS_API_KEY = key; }
}

test('route rejects out-of-range coordinates before calling the provider', async () => withKey(async () => {
  const original = global.fetch; global.fetch = () => { throw Error('network must not be called'); };
  try {
    const res = response();
    await route({ method: 'POST', body: { start: [500, 10], end: [2, 48] } }, res);
    assert.equal(res.code, 400);
  } finally { global.fetch = original; }
}));

test('route never echoes provider error bodies', async () => withKey(async () => {
  const original = global.fetch;
  global.fetch = async () => ({ ok: false, status: 403, json: async () => ({ error: 'key quota exceeded for account 123' }) });
  try {
    const res = response();
    await route({ method: 'POST', body: { start: [2.35, 48.85], end: [-73.56, 45.5] } }, res);
    assert.equal(res.code, 502);
    assert.equal(JSON.stringify(res.body).includes('account'), false);
  } finally { global.fetch = original; }
}));

test('geocode search accepts GET only and bounds the query', async () => withKey(async () => {
  const original = global.fetch; global.fetch = () => { throw Error('network must not be called'); };
  try {
    const post = response(); await geocode({ method: 'POST', query: { text: 'Paris' } }, post); assert.equal(post.code, 405);
    const long = response(); await geocode({ method: 'GET', query: { text: 'x'.repeat(121) } }, long); assert.equal(long.code, 400);
  } finally { global.fetch = original; }
}));

test('geocode never echoes provider error bodies', async () => withKey(async () => {
  const original = global.fetch;
  global.fetch = async () => ({ ok: false, status: 401, json: async () => ({ error: 'invalid api_key abc' }) });
  try {
    const res = response(); await geocode({ method: 'GET', query: { text: 'Paris' } }, res);
    assert.equal(res.code, 502); assert.equal(JSON.stringify(res.body).includes('api_key'), false);
  } finally { global.fetch = original; }
}));
