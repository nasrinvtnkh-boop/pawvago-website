// SEO regression tests: which pages are indexable, where every noindex comes from, canonicals, hreflang,
// redirects and the sitemap. They fail when a change would hide a good page from Google, or expose a thin,
// unverified, duplicate or private one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

const ROOT = new URL('../', import.meta.url);
const read = f => readFile(new URL(f, ROOT), 'utf8');
const SITE = 'https://www.pawvago.com';
const snap = JSON.parse(await read('data/pet-policy-snapshot.json'));
const guides = JSON.parse(await read('data/destination-guides.json'));
const vercel = JSON.parse(await read('vercel.json'));

const robotsOf = html => (html.match(/<meta name="robots" content="([^"]+)"/) || html.match(/<meta content="([^"]+)" name="robots"/) || [])[1];
const canonicalOf = html => (html.match(/<link rel="canonical" href="([^"]+)"/) || html.match(/<link href="([^"]+)" rel="canonical"/) || [])[1];
const hreflangs = html => Object.fromEntries([...html.matchAll(/<link\b[^>]*\bhreflang="[^"]+"[^>]*>/g)]
  .map(m => [m[0].match(/hreflang="([^"]+)"/)[1], m[0].match(/href="([^"]+)"/)[1]]));

// ---- Mock fetch: snapshot and guides from the repo, places from fixtures (no network in tests).
const PLACES = [
  { id: 'a', name: 'Clinique Rich', category: 'vet', slug: 'clinique-rich-75011', address: '12 rue de la Roquette, 75011 Paris', phone: '+33100000000', website_url: 'https://rich.example', opening_hours: 'Mo-Fr 09:00-19:00', latitude: 48.85, longitude: 2.37, species: ['dog', 'cat'], plan: 'free', updated_at: '2026-12-01T00:00:00Z' },
  { id: 'b', name: 'Stub Vet', category: 'vet', slug: 'stub-vet-1', address: 'Paris', phone: '+33100000001', latitude: 48.86, longitude: 2.35, species: [], plan: 'free', updated_at: '2026-12-01T00:00:00Z' },
  { id: 'c', name: 'Espace canin', category: 'dog_park', slug: 'espace-canin-2', address: 'Paris', opening_hours: '24/7', latitude: 48.87, longitude: 2.36, species: ['dog'], plan: 'free', updated_at: '2026-12-01T00:00:00Z' }
];
globalThis.fetch = async (url) => {
  const u = new URL(String(url));
  if (u.pathname === '/data/pet-policy-snapshot.json') return new Response(JSON.stringify(snap));
  if (u.pathname === '/data/destination-guides.json') return new Response(JSON.stringify(guides));
  if (u.hostname.endsWith('supabase.co')) {
    const q = u.searchParams;
    let rows = PLACES;
    if (q.get('category')) rows = rows.filter(r => `eq.${r.category}` === q.get('category'));
    if (q.get('slug')) rows = rows.filter(r => `eq.${r.slug}` === q.get('slug'));
    return new Response(JSON.stringify(rows));
  }
  return new Response('not found', { status: 404 });
};

function call(handler, query, headers = { host: 'www.pawvago.com' }) {
  return new Promise((resolve) => {
    const res = { code: 200, h: {}, body: '',
      setHeader(k, v) { this.h[k.toLowerCase()] = v; return this; },
      status(c) { this.code = c; return this; },
      send(b) { this.body = String(b); resolve(this); return this; },
      end() { resolve(this); return this; } };
    handler({ method: 'GET', query, headers }, res);
  });
}
const places = (await import('../api/places-page.js'));
const airlines = (await import('../api/airline-page.js'));
const guidePages = (await import('../api/guide-page.js'));

// ---------- 1. Where noindex can come from ----------
test('every noindex directive lives in a known place (no global or accidental noindex)', async () => {
  const allowed = {
    'api/places-page.js': 'thin and empty place pages, and 404s',
    'api/airline-page.js': 'unverified airlines and 404s',
    'api/guide-page.js': '404s',
    'api/unsubscribe.js': 'private unsubscribe page',
    'checklist-email.html': 'private confirmation and unsubscribe page',
    'reset-password.html': 'private password reset page',
    '404.html': 'not-found page',
    'vercel.json': 'X-Robots-Tag on /api/ only'
  };
  const files = [];
  const walk = async (dir) => {
    for (const e of await readdir(new URL(dir, ROOT), { withFileTypes: true })) {
      const p = dir + e.name;
      if (e.isDirectory()) { if (!/^(node_modules|tests|docs|social|supabase|vendor|\.git|assets|scripts|data|i18n)$/.test(e.name)) await walk(p + '/'); }
      else if (/\.(html|js|mjs|json)$/.test(e.name)) files.push(p);
    }
  };
  await walk('');
  for (const f of files) {
    const src = await read(f);
    if (/noindex|X-Robots-Tag/i.test(src)) assert.ok(allowed[f], `unexpected noindex/X-Robots-Tag in ${f}`);
  }
  for (const h of vercel.headers) for (const kv of h.headers) {
    if (kv.key.toLowerCase() === 'x-robots-tag') assert.match(h.source, /^\/api\//, `X-Robots-Tag must only apply to /api/, not ${h.source}`);
  }
});

test('robots.txt blocks only /api/ and never a page that relies on its noindex tag', async () => {
  const robots = await read('robots.txt');
  const disallow = [...robots.matchAll(/^Disallow:\s*(\S*)/gm)].map(m => m[1]);
  assert.deepEqual(disallow, ['/api/']);
  assert.match(robots, /^Sitemap: https:\/\/www\.pawvago\.com\/sitemap\.xml$/m);
});

// ---------- 2. Static pages ----------
test('static public pages are indexable with a clean, absolute, self canonical; private pages are noindex', async () => {
  const pub = { 'index.html': '/', 'fr/index.html': '/fr/', 'about.html': '/about', 'privacy.html': '/privacy', 'confidentialite.html': '/confidentialite', 'mentions-legales.html': '/mentions-legales' };
  for (const [f, path] of Object.entries(pub)) {
    const html = await read(f);
    assert.equal(robotsOf(html), 'index,follow', f);
    assert.equal(canonicalOf(html), SITE + path, f);
    assert.ok((await read(f)).length > 1500, `${f} has crawlable HTML content`);
  }
  assert.match(robotsOf(await read('reset-password.html')), /^noindex/);
  assert.match(robotsOf(await read('404.html')), /^noindex/);
  for (const f of ['index.html', 'fr/index.html']) {
    const h = hreflangs(await read(f));
    assert.equal(h.en, SITE + '/'); assert.equal(h.fr, SITE + '/fr/'); assert.equal(h['x-default'], SITE + '/');
  }
});

test('duplicate URLs of static pages redirect permanently to the canonical URL', () => {
  const r = Object.fromEntries((vercel.redirects || []).map(x => [x.source, x]));
  for (const [src, dst] of [['/index.html', '/'], ['/fr/index.html', '/fr/'], ['/fr', '/fr/'], ['/about.html', '/about'], ['/privacy.html', '/privacy'],
    ['/confidentialite.html', '/confidentialite'], ['/mentions-legales.html', '/mentions-legales']]) {
    assert.ok(r[src], `redirect for ${src}`);
    assert.equal(r[src].destination, dst); assert.equal(r[src].permanent, true);
  }
  for (const x of vercel.redirects) assert.notEqual(x.source, x.destination);
});

// ---------- 3. Places ----------
test('place pages: rich page indexable, ?hl= versions canonical to it, stubs and generic names noindex', async () => {
  const rich = await call(places.default, { city: 'paris', category: 'vet', slug: 'clinique-rich-75011' });
  assert.equal(rich.code, 200);
  assert.equal(robotsOf(rich.body), 'index,follow');
  assert.equal(canonicalOf(rich.body), `${SITE}/places/paris/vet/clinique-rich-75011`);
  assert.deepEqual(hreflangs(rich.body), {}, 'place pages are single-language: no hreflang');
  assert.match(rich.body, /"@type":"VeterinaryCare"/);
  assert.match(rich.body, /<h1>Clinique Rich<\/h1>/, 'content is in the server HTML');

  // ?hl= versions repeat the same business data: canonical to the city-language page, not noindex.
  for (const hl of ['en', 'es', 'fa']) {
    const v = await call(places.default, { city: 'paris', category: 'vet', slug: 'clinique-rich-75011', hl });
    assert.equal(v.code, 200);
    assert.equal(robotsOf(v.body), 'index,follow', hl);
    assert.equal(canonicalOf(v.body), `${SITE}/places/paris/vet/clinique-rich-75011`, hl);
    assert.deepEqual(hreflangs(v.body), {});
  }
  const stubEn = await call(places.default, { city: 'paris', category: 'vet', slug: 'stub-vet-1', hl: 'en' });
  assert.equal(robotsOf(stubEn.body), 'noindex,follow');
  for (const slug of ['stub-vet-1']) assert.equal(robotsOf((await call(places.default, { city: 'paris', category: 'vet', slug })).body), 'noindex,follow');
  assert.equal(robotsOf((await call(places.default, { city: 'paris', category: 'dog_park', slug: 'espace-canin-2' })).body), 'noindex,follow');
});

test('places: redundant or unknown ?hl= redirects to the clean URL; missing pages are 404 noindex', async () => {
  for (const hl of ['fr', 'xx']) {
    const r = await call(places.default, { city: 'paris', category: 'vet', hl });
    assert.equal(r.code, 301); assert.equal(r.h.location, '/places/paris/vet');
  }
  const idx = await call(places.default, { hl: 'en' });
  assert.equal(idx.code, 301); assert.equal(idx.h.location, '/places');
  for (const q of [{ city: 'nowhere' }, { city: 'paris', category: 'nope' }, { city: 'paris', category: 'vet', slug: 'missing' }]) {
    const r = await call(places.default, q);
    assert.equal(r.code, 404); assert.match(robotsOf(r.body), /^noindex/); assert.equal(canonicalOf(r.body), undefined);
  }
});

test('valid city and category pages are indexable in all 4 languages, with self canonical', async () => {
  for (const id of Object.keys(places.CITIES)) {
    const def = places.cityLang(places.CITIES[id]);
    for (const hl of ['fr', 'en', 'es', 'fa']) {
      const q = hl === def ? { city: id } : { city: id, hl };
      const r = await call(places.default, q);
      if (id !== 'paris') continue; // fixtures only hold Paris places; other cities render empty (noindex) here
      assert.equal(r.code, 200); assert.equal(robotsOf(r.body), 'index,follow', `${id} ${hl}`);
      assert.equal(canonicalOf(r.body), `${SITE}/places/${id}${hl === def ? '' : '?hl=' + hl}`);
      const v = await call(places.default, { ...q, category: 'vet' });
      assert.equal(robotsOf(v.body), 'index,follow', `${id}/vet ${hl}`);
    }
  }
});

test('city and category pages: indexable with reciprocal hreflang and English x-default; empty listings are noindex', async () => {
  const city = await call(places.default, { city: 'paris' });
  assert.equal(robotsOf(city.body), 'index,follow');
  assert.equal(canonicalOf(city.body), `${SITE}/places/paris`);
  const h = hreflangs(city.body);
  assert.deepEqual(h, { fr: `${SITE}/places/paris`, en: `${SITE}/places/paris?hl=en`, es: `${SITE}/places/paris?hl=es`, fa: `${SITE}/places/paris?hl=fa`, 'x-default': `${SITE}/places/paris?hl=en` });
  const es = await call(places.default, { city: 'paris', hl: 'es' });
  assert.equal(canonicalOf(es.body), `${SITE}/places/paris?hl=es`);
  assert.deepEqual(hreflangs(es.body), h, 'every language version lists the same set');
  assert.match(es.body, /"url":"https:\/\/www\.pawvago\.com\/places\/paris\?hl=es"/, 'JSON-LD url matches the canonical');
  const empty = await call(places.default, { city: 'paris', category: 'pet_taxi' });
  assert.equal(robotsOf(empty.body), 'noindex,follow');
  assert.deepEqual(hreflangs(empty.body), {});
});

// ---------- 4. Airlines and guides ----------
test('airline pages: reviewed indexable, unverified/ceased noindex, one URL per airline, 404 without canonical', async () => {
  for (const a of snap.airlines) for (const lang of ['en', 'fr']) {
    const html = airlines.airlinePage(a, snap, lang);
    const expected = a.policy_status === 'reviewed' ? 'index,follow' : 'noindex,follow';
    assert.equal(robotsOf(html), expected, `${a.name} ${lang}`);
    assert.equal(canonicalOf(html), `${SITE}${airlines.BASE[lang]}/${airlines.airlineSlug(a.name)}`);
    if (expected === 'index,follow') {
      assert.match(html, /<dl class="pva-facts">/, `${a.name}: policy facts are in the HTML`);
      assert.match(html, lang === 'fr' ? /href="\/fr\/guides"/ : /href="\/guides"/, `${a.name}: links to destination guides`);
    }
  }
  const up = await call(airlines.default, { slug: 'AIR-FRANCE' });
  assert.equal(up.code, 301); assert.equal(up.h.location, '/airlines/air-france');
  const nf = await call(airlines.default, { slug: 'no-such-airline' });
  assert.equal(nf.code, 404); assert.equal(robotsOf(nf.body), 'noindex'); assert.equal(canonicalOf(nf.body), undefined);
});

test('destination guides: indexable, sourced, linked to airline hubs, one URL per guide, no redundant ?hl= links', async () => {
  for (const c of guides.countries) for (const lang of ['en', 'fr']) {
    const html = guidePages.guidePage(c, guides, lang);
    assert.equal(robotsOf(html), 'index,follow');
    assert.match(html, lang === 'fr' ? /href="\/fr\/compagnies-aeriennes-animaux"/ : /href="\/pet-friendly-airlines"/);
    for (const m of html.matchAll(/href="\/places\/([a-z-]+)\?hl=fr"/g)) assert.notEqual(places.cityLang(places.CITIES[m[1]]), 'fr', `${c.code}: ?hl=fr on a French city`);
  }
  const up = await call(guidePages.default, { slug: 'Italy' });
  assert.equal(up.code, 301); assert.equal(up.h.location, '/guides/italy');
  const nf = await call(guidePages.default, { slug: 'nowhere' });
  assert.equal(nf.code, 404); assert.match(robotsOf(nf.body), /^noindex/);
});

// ---------- 5. Sitemap: only canonical, indexable URLs ----------
test('sitemap holds only canonical, indexable URLs, each once', async () => {
  const { buildSitemap } = await import('data:text/javascript;base64,' + Buffer.from((await read('api/sitemap.js'))
    .replace("from './places-page.js'", `from '${new URL('api/places-page.js', ROOT)}'`)
    .replace("from './airline-page.js'", `from '${new URL('api/airline-page.js', ROOT)}'`)
    .replace("from './guide-page.js'", `from '${new URL('api/guide-page.js', ROOT)}'`)).toString('base64'));
  const rows = PLACES.map(p => ({ ...p, city_name: 'Paris' }));
  const xml = buildSitemap(rows, snap, guides);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].replace(/&amp;/g, '&'));
  assert.equal(new Set(locs).size, locs.length, 'no duplicates');
  for (const l of locs) {
    assert.ok(l.startsWith(SITE + '/'), l);
    assert.doesNotMatch(l, /[?#]|\.html$/, l);
  }
  // Every airline/guide URL in the sitemap renders as indexable with itself as canonical.
  const bySlug = Object.fromEntries(snap.airlines.map(a => [airlines.airlineSlug(a.name), a]));
  for (const l of locs) {
    const path = l.slice(SITE.length);
    let m;
    if ((m = path.match(/^\/airlines\/(.+)$/)) || (m = path.match(/^\/fr\/compagnies-aeriennes\/(.+)$/))) {
      const lang = path.startsWith('/fr/') ? 'fr' : 'en';
      const html = airlines.airlinePage(bySlug[m[1]], snap, lang);
      assert.equal(robotsOf(html), 'index,follow', l); assert.equal(canonicalOf(html), l);
    }
    if ((m = path.match(/^\/places\/paris\/([a-z_]+)\/(.+)$/))) {
      const p = rows.find(r => r.slug === decodeURIComponent(m[2]));
      assert.ok(places.placeIndexable(p, 'Paris'), `${l} must be indexable`);
    }
  }
  assert.ok(locs.includes(`${SITE}/places/paris/vet/clinique-rich-75011`));
  assert.ok(!locs.some(l => /stub-vet-1|espace-canin-2/.test(l)), 'stubs are not in the sitemap');
  assert.equal(locs.filter(l => l.startsWith(SITE+'/airlines/') && /\/airlines\/[^/]+$/.test(l)).length, snap.airlines.filter(airlines.indexable).length);
  assert.equal(locs.filter(l => /\/guides\/[^/]+$/.test(l) && !l.includes('/fr/')).length, guides.countries.length);
});
