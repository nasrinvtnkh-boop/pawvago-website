#!/usr/bin/env node
// Production SEO smoke test: checks status codes, robots, canonicals and redirects on live URLs,
// then samples the sitemap and checks that every sampled URL is a 200, indexable page whose canonical is itself.
// Usage: node scripts/seo-smoke.mjs [https://www.pawvago.com] [samplesPerType | all]
//   "all" checks every sitemap URL (about 6,500 requests, a few minutes).
const BASE = (process.argv[2] || 'https://www.pawvago.com').replace(/\/$/, '');
const ALL = process.argv[3] === 'all';
const SAMPLE = ALL ? Infinity : Number(process.argv[3] || 8);
const SITE = 'https://www.pawvago.com';

const robotsOf = h => (h.match(/<meta name="robots" content="([^"]+)"/) || h.match(/<meta content="([^"]+)" name="robots"/) || [])[1] || null;
const canonicalOf = h => (h.match(/<link rel="canonical" href="([^"]+)"/) || h.match(/<link href="([^"]+)" rel="canonical"/) || [])[1] || null;

async function get(path) {
  const r = await fetch(BASE + path, { redirect: 'manual', headers: { 'User-Agent': 'PawVago-SEO-smoke/1.0' }, signal: AbortSignal.timeout(20000) });
  const body = r.status >= 300 && r.status < 400 ? '' : await r.text();
  return { status: r.status, location: r.headers.get('location'), xrobots: r.headers.get('x-robots-tag'), body };
}

// [path, expected status, expected robots (null = none / not checked), expected canonical path or Location]
const CHECKS = [
  ['/', 200, 'index,follow', '/'],
  ['/fr/', 200, 'index,follow', '/fr/'],
  ['/fr', 308, null, '/fr/'],
  ['/index.html', 308, null, '/'],
  ['/fr/index.html', 308, null, '/fr/'],
  ['/about.html', 308, null, '/about'],
  ['/about', 200, 'index,follow', '/about'],
  ['/privacy', 200, 'index,follow', '/privacy'],
  ['/airlines', 200, 'index,follow', '/airlines'],
  ['/airlines/air-france', 200, 'index,follow', '/airlines/air-france'],
  ['/airlines/AIR-FRANCE', 301, null, '/airlines/air-france'],
  ['/airlines/no-such-airline', 404, 'noindex', null],
  ['/fr/compagnies-aeriennes/air-france', 200, 'index,follow', '/fr/compagnies-aeriennes/air-france'],
  ['/pet-friendly-airlines', 200, 'index,follow', '/pet-friendly-airlines'],
  ['/airline-pet-carrier-size', 200, 'index,follow', '/airline-pet-carrier-size'],
  ['/which-airlines-take-my-pet', 200, 'index,follow', '/which-airlines-take-my-pet'],
  ['/guides', 200, 'index,follow', '/guides'],
  ['/guides/italy', 200, 'index,follow', '/guides/italy'],
  ['/guides/Italy', 301, null, '/guides/italy'],
  ['/fr/guides/italie', 200, 'index,follow', '/fr/guides/italie'],
  ['/places', 200, 'index,follow', '/places'],
  ['/places/paris', 200, 'index,follow', '/places/paris'],
  ['/places/paris?hl=en', 200, 'index,follow', '/places/paris?hl=en'],
  ['/places/paris?hl=fr', 301, null, '/places/paris'],
  ['/places/paris?hl=es', 200, 'index,follow', '/places/paris?hl=es'],
  ['/places/paris?hl=fa', 200, 'index,follow', '/places/paris?hl=fa'],
  ['/places/paris/vet', 200, 'index,follow', '/places/paris/vet'],
  ['/places/london?hl=fr', 200, 'index,follow', '/places/london?hl=fr'],
  ['/places/paris/vet/clinique-veterinaire-clignancourt-paris-sevetys-75018', 200, 'index,follow', '/places/paris/vet/clinique-veterinaire-clignancourt-paris-sevetys-75018'],
  ['/places/paris/vet/clinique-veterinaire-clignancourt-paris-sevetys-75018?hl=en', 200, 'index,follow', '/places/paris/vet/clinique-veterinaire-clignancourt-paris-sevetys-75018'],
  ['/places/paris/vet/no-such-place', 404, 'noindex', null],
  ['/guides/nowhere', 404, 'noindex', null],
  ['/fr/compagnies-aeriennes', 200, 'index,follow', '/fr/compagnies-aeriennes'],
  ['/fr/guides', 200, 'index,follow', '/fr/guides'],
  ['/places/nowhere', 404, 'noindex', null],
  ['/reset-password.html', 200, 'noindex,nofollow', null],
  ['/this-page-does-not-exist', 404, 'noindex', null]
];

const fails = [];
const fail = (path, msg) => { fails.push(`${path}: ${msg}`); };
for (const [path, status, robots, target] of CHECKS) {
  let r;
  try { r = await get(path); } catch (e) { fail(path, `fetch failed (${e.message})`); continue; }
  if (r.status !== status) { fail(path, `status ${r.status}, expected ${status}`); continue; }
  if (status >= 300 && status < 400) {
    const loc = r.location ? new URL(r.location, BASE).pathname + new URL(r.location, BASE).search : null;
    if (loc !== target) fail(path, `redirects to ${r.location}, expected ${target}`);
    continue;
  }
  if (robots && robotsOf(r.body) !== robots) fail(path, `robots "${robotsOf(r.body)}", expected "${robots}"`);
  if (robots?.startsWith('index') && r.xrobots && /noindex/i.test(r.xrobots)) fail(path, `X-Robots-Tag ${r.xrobots} on an indexable page`);
  if (target && canonicalOf(r.body) !== SITE + target) fail(path, `canonical ${canonicalOf(r.body)}, expected ${SITE + target}`);
}

// Sitemap sample: every URL must be 200, indexable, canonical = itself.
const sm = await get('/sitemap.xml');
if (sm.status !== 200) fail('/sitemap.xml', `status ${sm.status}`);
const locs = [...sm.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].replace(/&amp;/g, '&'));
if (locs.length < 100) fail('/sitemap.xml', `only ${locs.length} URLs`);
if (new Set(locs).size !== locs.length) fail('/sitemap.xml', 'duplicate URLs');
for (const l of locs) if (!l.startsWith(SITE + '/') || /[?#]|\.html$/.test(l)) fail('/sitemap.xml', `non-canonical URL ${l}`);
const type = l => l.replace(SITE, '').split('/').filter(Boolean).map((s, i) => i < 1 ? s : '*').join('/') + `#${l.replace(SITE, '').split('/').length}`;
const groups = {};
for (const l of locs) (groups[type(l)] ||= []).push(l);
const sample = Object.values(groups).flatMap(g => g.sort(() => Math.random() - 0.5).slice(0, SAMPLE));
// No sitemap URL may redirect, 404, be noindex or point its canonical elsewhere.
async function checkLoc(l) {
  const path = l.slice(SITE.length);
  let r;
  for (let attempt = 0; attempt < 2; attempt++) {
    try { r = await get(path); break; } catch (e) { if (attempt) { fail(path, `fetch failed (${e.message})`); return; } }
  }
  if (r.status !== 200) { fail(path, `sitemap URL returns ${r.status}${r.location ? ' → ' + r.location : ''}`); return; }
  if (robotsOf(r.body) !== 'index,follow') fail(path, `sitemap URL has robots "${robotsOf(r.body)}"`);
  if (r.xrobots && /noindex/i.test(r.xrobots)) fail(path, `sitemap URL has X-Robots-Tag ${r.xrobots}`);
  if (canonicalOf(r.body) !== l) fail(path, `sitemap URL canonical ${canonicalOf(r.body)}`);
}
const queue = [...sample];
await Promise.all(Array.from({ length: ALL ? 6 : 3 }, async () => { while (queue.length) await checkLoc(queue.shift()); }));

console.log(`Checked ${CHECKS.length} fixed URLs and ${sample.length} sitemap URLs (of ${locs.length}) on ${BASE}.`);
if (fails.length) { console.error(`${fails.length} SEO problem(s):\n- ` + fails.join('\n- ')); process.exit(1); }
console.log('All SEO checks passed.');
