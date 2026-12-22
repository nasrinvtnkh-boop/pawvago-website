import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
// api/*.js are ESM without "type":"module"; load them like tests/api-hardening.test.mjs does.
const load = async file => (await import(`data:text/javascript;base64,${Buffer.from(await readFile(new URL(file, import.meta.url), 'utf8')).toString('base64')}`)).default;
const handler = await load('../api/places-page.js');
const unsubscribe = await load('../api/unsubscribe.js');

const rows = [
  { id: '11111111-1111-1111-1111-111111111111', name: 'Clinique <script>alert(1)</script>', category: 'vet', slug: 'clinique-75011', district: 'Paris 11e',
    address: '1 rue X, 75011, Paris', latitude: 48.86, longitude: 2.37, phone: '+33143552211', website_url: 'https://vet.example', opening_hours: 'Mo-Fr 09:00-19:00',
    species: ['dog', 'cat', 'bird'], pet_policy: 'unknown', plan: 'free', is_claimed: false, verified_at: null, description: null, osm_key: 'node/1', updated_at: '2026-12-07T10:00:00Z' },
  { id: '22222222-2222-2222-2222-222222222222', name: 'Hôtel Canin', category: 'hotel', slug: 'hotel-canin-75004', district: 'Paris 4e', address: null,
    latitude: 48.85, longitude: 2.35, phone: null, website_url: null, opening_hours: null, species: ['dog'], pet_policy: 'leashed', plan: 'featured',
    is_claimed: true, verified_at: '2026-12-01', description: null, osm_key: 'way/2', updated_at: '2026-12-07T10:00:00Z' }
];
function res() {
  return { code: 0, body: '', headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(n) { this.code = n; return this; },
    send(b) { this.body = b; return this; }, end() { return this; } };
}
async function run(query, data = rows, fn = handler, method = 'GET') {
  const orig = global.fetch; const calls = [];
  global.fetch = async (url, opts) => { calls.push({ url: String(url), opts }); return { ok: true, status: 200, json: async () => structuredClone(data) }; };
  try { const r = res(); await fn({ method, query }, r); return { r, calls }; } finally { global.fetch = orig; }
}

test('the country guide and planner appear together on city, category and detail pages', async () => {
  for (const q of [{}, {category:'vet'}, {category:'vet', slug:'clinique-75011'}]) {
    const { r } = await run({city:'paris', ...q}, [rows[0]]);
    assert.equal(r.code, 200);
    assert.equal((r.body.match(/href="\/fr\/guides\/france"/g) || []).length, 1);
    assert.match(r.body, /href="\/fr\/\?hl=fr&amp;place=paris#journey-lab"/);
  }
  assert.doesNotMatch((await run({})).r.body, /class="pvp-entry"/);
});

test('city page lists places, escapes names and puts featured first', async () => {
  const { r, calls } = await run({ city: 'paris' });
  assert.equal(r.code, 200);
  assert.ok(!r.body.includes('<script>alert(1)'), 'name must be escaped');
  assert.ok(r.body.indexOf('Hôtel Canin') < r.body.indexOf('Clinique &lt;script'), 'featured first');
  assert.match(r.body, /lang="fr"/);
  assert.match(r.body, /hreflang="fa"/);
  assert.match(calls[0].url, /is_active=eq\.true/);
  assert.match(r.body, /data-species="bird"/);
});

test('place page has JSON-LD, claim form and Persian RTL', async () => {
  const { r, calls } = await run({ city: 'paris', category: 'vet', slug: 'clinique-75011', hl: 'fa' }, [rows[0]]);
  assert.equal(r.code, 200);
  assert.match(r.body, /dir="rtl"/);
  assert.match(r.body, /"@type":"VeterinaryCare"/);
  assert.match(r.body, /data-form="claim"/);
  assert.ok(!/<\/script><script>alert/.test(r.body));
  assert.match(calls[0].url, /slug=eq\.clinique-75011/);
});

test('unknown city, category or slug returns 404 without querying', async () => {
  assert.equal((await run({ city: 'atlantis' })).r.code, 404);
  const bad = await run({ city: 'paris', category: 'casino' });
  assert.equal(bad.r.code, 404); assert.equal(bad.calls.length, 0);
  assert.equal((await run({ city: 'paris', category: 'vet', slug: 'nope' }, [])).r.code, 404);
  assert.equal((await run({ city: '__proto__' })).r.code, 404);
});

test('unsubscribe validates token and only acts on POST', async () => {
  assert.equal((await run({ t: 'x' }, true, unsubscribe)).r.code, 400);
  const get = await run({ t: '33333333-3333-3333-3333-333333333333' }, true, unsubscribe);
  assert.equal(get.r.code, 200); assert.equal(get.calls.length, 0);
  const post = await run({ t: '33333333-3333-3333-3333-333333333333' }, true, unsubscribe, 'POST');
  assert.equal(post.r.code, 200); assert.match(post.calls[0].url, /outreach_unsubscribe/);
});

test('page cities match data/places-cities.json and API files avoid import.meta', async () => {
  const json = JSON.parse(await readFile(new URL('../data/places-cities.json', import.meta.url), 'utf8'));
  const src = await readFile(new URL('../api/places-page.js', import.meta.url), 'utf8');
  for (const [id, c] of Object.entries(json)) {
    assert.ok(src.includes(`${/^[a-z]+$/.test(id) ? id : `'${id}'`}: { name: '${c.name}'`), `city ${id} missing in api/places-page.js`);
  }
  for (const f of ['../api/places-page.js', '../api/unsubscribe.js']) {
    assert.ok(!(await readFile(new URL(f, import.meta.url), 'utf8')).includes('import.meta'), f);
  }
});

test('Barcelona page opens in Spanish', async () => {
  const { r } = await run({ city: 'barcelona' });
  assert.equal(r.code, 200);
  assert.match(r.body, /lang="es"/);
  assert.match(r.body, /Barcelona con tu mascota/);
  assert.match(r.body, /hreflang="es"/);
});

test('index page lists every city by country, and Tehran opens in Persian', async () => {
  const { r, calls } = await run({});
  assert.equal(r.code, 200); assert.equal(calls.length, 0);
  for (const name of ['Paris', 'London', 'Tokyo', 'Tehran', 'São Paulo', 'Auckland']) assert.ok(r.body.includes(name), name);
  const t = await run({ city: 'tehran' });
  assert.match(t.r.body, /lang="fa" dir="rtl"/);
});

test('directory, city, category and detail pages link to the localized journey planner', async () => {
  for (const hl of ['en','fr','fa','es']) {
    for (const path of [{},{city:'paris'},{city:'paris',category:'vet'},{city:'paris',category:'vet',slug:'clinique-75011'}]) {
      const language = hl === (path.city ? 'fr' : 'en') ? {} : {hl};
      const {r} = await run({...path,...language}, [rows[0]]);
      assert.equal(r.code,200);
      const home = hl === 'fr' ? '/fr/' : '/';
      const href = home + '?hl=' + hl + '&amp;place=' + (path.city || 'directory') + '#journey-lab';
      assert.ok(r.body.includes('href="' + href + '"'),href);
      assert.equal((r.body.match(/#journey-lab/g)||[]).length,1);
    }
  }
});
