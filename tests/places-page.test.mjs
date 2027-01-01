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

const title = b => b.match(/<title>(.*?)<\/title>/)[1];
const desc = b => b.match(/<meta name="description" content="(.*?)">/)[1];
const { hoursText, searchTitle, categoryTitle, placeTitle, CITIES } = await import('../api/places-page.js');

test('opening hours are put in plain words only when they are simple and unambiguous', () => {
  assert.equal(hoursText('Mo-Fr 08:00-18:00; Sa 08:30-12:00; Su off', 'en'), 'Mon–Fri 08:00–18:00, Sat 08:30–12:00');
  assert.equal(hoursText('Mo-Fr 09:00-12:00,14:00-19:00', 'fr'), 'lun–ven 09:00–12:00 / 14:00–19:00');
  assert.equal(hoursText('Mo-Su 10:00-20:00; PH off', 'es'), 'todos los días 10:00–20:00');
  assert.equal(hoursText('10:00-22:00', 'en'), 'daily 10:00–22:00');
  assert.equal(hoursText('24/7', 'fa'), '24/7');
  // Overlapping rules, comments, dates, wrapped weeks and empty values are never guessed.
  for (const raw of ['Mo-Fr 08:00-17:00; Mo-Sa 07:30-15:00', 'Mo-Su 09:00-20:00; Su off', '"nach Vereinbarung"', 'Sa-Fr 12:00-20:00',
    'Mo-Fr 08:00-12:00+', 'Mo-Sa 09:00-20:00; Aug 15 off', 'Mo-Fr 09:00-12:00 open "x"', '<b>', '', null]) assert.equal(hoursText(raw, 'en'), '', String(raw));
});

test('search titles stay within 60 characters when they carry extra details', () => {
  assert.equal(searchTitle('A', ': b'), 'A: b | PawVago');
  assert.equal(searchTitle('x'.repeat(50), ': details'), 'x'.repeat(50) + ': details');
  assert.equal(searchTitle('x'.repeat(58), ': details'), 'x'.repeat(58));
});

test('category titles give the count and country, and promise contact details only when most listings have them', () => {
  const many = (n, phones, hours) => Array.from({ length: n }, (_, i) => ({ phone: i < phones ? '+431' : null, opening_hours: i < hours ? '24/7' : null }));
  assert.equal(categoryTitle('pet_shop', CITIES.vienna, many(86, 18, 64), 'en'), '86 pet stores in Vienna, Austria: opening hours and map');
  assert.equal(categoryTitle('vet', CITIES.montpellier, many(23, 11, 10), 'fr'), '23 vétérinaires à Montpellier : carte et liste | PawVago');
  assert.equal(categoryTitle('vet', CITIES.rennes, many(17, 14, 16), 'fr'), '17 vétérinaires à Rennes : téléphone et horaires | PawVago');
  assert.equal(categoryTitle('vet', CITIES['hong-kong'], many(48, 0, 0), 'en'), '48 vets in Hong Kong: map and list | PawVago');
  assert.match(categoryTitle('boarding', CITIES.paris, many(1, 1, 1), 'en'), /^Pet boarding in Paris, France/, 'no "1 pet boarding"');
  for (const hl of ['fr', 'en', 'es', 'fa']) for (const cat of ['vet', 'pet_shop', 'grooming', 'boarding', 'hotel', 'dog_park']) for (const c of Object.values(CITIES))
    assert.ok(categoryTitle(cat, c, many(300, 200, 200), hl).length <= 60, `${hl} ${cat} ${c.name}`);
});

test('place titles name the kind of place once and mention only the details we have', () => {
  const p = { name: 'North Harbour Veterinary Clinic', category: 'vet', address: 'Auckland', phone: '+6494796034', opening_hours: 'Mo-Fr 08:00-18:00' };
  assert.equal(placeTitle(p, CITIES.auckland, 'en'), 'North Harbour Veterinary Clinic, Auckland: phone and hours');
  assert.equal(placeTitle({ ...p, name: 'Ziggy', category: 'pet_shop', address: 'Paris', opening_hours: null }, CITIES.paris, 'fr'), 'Ziggy — Animalerie, Paris : téléphone et itinéraire');
  assert.equal(placeTitle({ ...p, name: 'Domvet', address: 'Paris', phone: null, opening_hours: null }, CITIES.paris, 'fr'), 'Domvet — Vétérinaire, Paris | PawVago');
});

test('list cards show phone and hours, and descriptions count them', async () => {
  const { r } = await run({ city: 'paris', category: 'vet' }, [rows[0], { ...rows[0], id: '3', slug: 'b', name: 'B', phone: null, opening_hours: '"sur rendez-vous"' }]);
  assert.match(r.body, /<small class="pvp-contact"><bdi dir="ltr">\+33143552211<\/bdi> · <bdi>lun–ven&nbsp;09:00–19:00<\/bdi><\/small>/);
  assert.equal((r.body.match(/pvp-contact/g) || []).length, 1, 'no empty line when nothing is known');
  assert.match(desc(r.body), /1 avec téléphone, 2 avec horaires\.$/);
  assert.doesNotMatch(desc((await run({ city: 'paris', category: 'vet' }, [{ ...rows[0], phone: null, opening_hours: null }])).r.body), /téléphone|horaires|adresses/);
  assert.match(r.body, /<h1>Vétérinaires à Paris<\/h1>/);
});

test('place descriptions start with the opening hours and never promise an address we do not have', async () => {
  const one = async extra => desc((await run({ city: 'paris', category: 'vet', slug: 'clinique-75011', hl: 'en' }, [{ ...rows[0], name: 'Domvet', ...extra }])).r.body);
  assert.equal(await one({}), 'Domvet, vet in Paris 11e, Paris. Open Mon–Fri 09:00–19:00. Phone, website and directions. Pets: dogs, cats, birds.');
  assert.match(await one({ opening_hours: '"by appointment"' }), /Phone, website, opening hours and directions\./);
  assert.match(await one({ phone: null, website_url: null, opening_hours: null, address: 'Paris' }), /Map and directions\./);
  assert.match(await one({ phone: null, website_url: null, opening_hours: null }), /Address and directions\./);
  assert.match(title((await run({ city: 'paris', category: 'vet', slug: 'clinique-75011' }, [{ ...rows[0], name: '<b>' }])).r.body), /^&lt;b&gt; — Vétérinaire, Paris 11e, Paris/);
});

test('searchable lists render escaped street details and a localized, progressive filter', async () => {
  const fixtures = [
    { ...rows[0], category: 'pet_shop', name: 'Futter', address: '7 Straße <West> & Ost', district: 'Neubau' },
    { ...rows[1], category: 'pet_shop', address: 'Vienna', district: null }
  ];
  for (const [lang, hint] of Object.entries({ en: 'Name, street or area', fr: 'Nom, rue ou quartier',
    es: 'Nombre, calle o barrio', fa: 'نام، خیابان یا محله' })) {
    const query = { city: 'vienna', category: 'pet_shop', ...(lang === 'en' ? {} : { hl: lang }) };
    const { r } = await run(query, fixtures);
    assert.equal(r.code, 200);
    assert.ok(r.body.includes('<div class="pvp-find" hidden>'));
    assert.ok(r.body.includes('aria-label="' + hint + '" aria-controls="pvp-results"'));
    assert.ok(r.body.includes('id="pvp-count">2</bdi>'));
    assert.ok(r.body.includes('Neubau · <bdi>7 Straße &lt;West&gt; &amp; Ost</bdi>'));
    assert.ok(!r.body.includes('<bdi>Vienna</bdi>'));
    if (lang === 'en') {
      assert.match(title(r.body), /^Pet stores in Vienna/);
      assert.match(desc(r.body), /2 pet shops.*Search by name or street/);
    }
    const single = (await run(query, [fixtures[0]])).r.body;
    assert.ok(!single.includes('id="pvp-search"'));
  }
  const sparse = await run({ city: 'vienna' }, fixtures.map(p => ({ ...p, address: null, district: null })));
  assert.match(sparse.r.body, /placeholder="Search by name"/);
});

test('sitemap dates advance on multi-place lists without redating singletons or business details', async () => {
  const { buildSitemap } = await import('../api/sitemap.js');
  const xml = buildSitemap(rows.map(p => ({ ...p, city_name: 'Paris' })), null);
  const dated = (path, date) => xml.includes('<loc>https://www.pawvago.com/places/paris' + path + '</loc><lastmod>' + date + '</lastmod>');
  assert.ok(dated('', '2027-01-01'));
  assert.ok(dated('/vet', '2026-12-07'));
  assert.ok(dated('/vet/clinique-75011', '2026-12-07'));
});
