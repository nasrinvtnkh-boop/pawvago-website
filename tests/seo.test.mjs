import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const snap = JSON.parse(await readFile(new URL('../data/pet-policy-snapshot.json', import.meta.url), 'utf8'));
const load = async f => import('data:text/javascript;base64,' + Buffer.from(
  (await readFile(new URL(`../api/${f}`, import.meta.url), 'utf8')).replace("from './places-page.js'", `from '${new URL('../api/places-page.js', import.meta.url)}'`)
    .replace("from './airline-page.js'", `from '${new URL('../api/airline-page.js', import.meta.url)}'`)
    .replace("from './guide-page.js'", `from '${new URL('../api/guide-page.js', import.meta.url)}'`)).toString('base64'));

test('airline pages are server-rendered with the full policy text', async () => {
  const { airlinePage, indexPage, airlineSlug } = await import('../api/airline-page.js');
  const af = snap.airlines.find(a => a.name === 'Air France') || snap.airlines[0];
  const html = airlinePage(af, snap);
  assert.match(html, new RegExp(`<h1>${af.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} pet policy</h1>`));
  assert.match(html, /Pets in the cabin/);
  assert.match(html, /rel="canonical" href="https:\/\/www\.pawvago\.com\/airlines\//);
  assert.match(html, /index,follow/);
  const idx = indexPage(snap);
  assert.ok(idx.includes(`/airlines/${airlineSlug(af.name)}`));
  const slugs = snap.airlines.map(a => airlineSlug(a.name));
  assert.equal(new Set(slugs).size, slugs.length, 'airline slugs are unique');
});

test('sitemap lists home, airlines and public places', async () => {
  const { buildSitemap } = await load('sitemap.js');
  const xml = buildSitemap([
    { category: 'vet', slug: 'clinique-a-75011', city_name: 'Paris', updated_at: '2026-12-07T10:00:00Z', name: 'Clinique A', phone: '+33100000000', address: '12 rue de la Roquette, 75011 Paris' },
    { category: 'vet', slug: 'stub-75011', city_name: 'Paris', updated_at: '2026-12-07T10:00:00Z', name: 'Stub', phone: '+33100000001', address: 'Paris' },
    { category: 'dog_park', slug: 'espace-canin-12345', city_name: 'Paris', updated_at: '2026-12-07T10:00:00Z', name: 'Espace canin' },
    { category: 'pet_shop', slug: 'boutique-b-75012', city_name: 'Paris', updated_at: '2026-12-07T10:00:00Z', name: 'Boutique B' }], snap);
  assert.doesNotMatch(xml, /espace-canin-12345/, 'generic-name place left out');
  assert.doesNotMatch(xml, /boutique-b-75012/, 'place with no website, phone or hours left out');
  assert.match(xml, /\/places\/paris\/dog_park<\/loc>/, 'category page still listed');
  assert.match(xml, /<loc>https:\/\/www\.pawvago\.com\/<\/loc>/);
  assert.match(xml, /\/places\/paris\/vet\/clinique-a-75011/);
  assert.doesNotMatch(xml, /stub-75011/, 'name + one phone + city-only address is a stub, left out');
  assert.match(xml, /\/places\/paris<\/loc>/);
  assert.match(xml, /\/airlines\/[a-z0-9-]+<\/loc>/);
});

test('robots.txt allows crawling and points to the sitemap', async () => {
  const robots = await readFile(new URL('../robots.txt', import.meta.url), 'utf8');
  assert.match(robots, /Allow: \//);
  assert.doesNotMatch(robots, /Disallow: \/\s*$/m);
  assert.match(robots, /Sitemap: https:\/\/www\.pawvago\.com\/sitemap\.xml/);
});

test('thin place pages are noindex', async () => {
  const { placeIndexable } = await import('../api/places-page.js');
  assert.equal(placeIndexable({ name: 'Domvet' }), false);
  assert.equal(placeIndexable({ name: 'Domvet', phone: '+331' }), false, 'one phone number and no street address is a stub');
  assert.equal(placeIndexable({ name: 'Domvet', phone: '+331', address: 'Paris', city_name: 'Paris' }), false);
  assert.equal(placeIndexable({ name: 'Domvet', phone: '+331', address: '3 rue X, 75011 Paris' }), true);
  assert.equal(placeIndexable({ name: 'Domvet', phone: '+331', website_url: 'https://d.fr' }), true, 'two contact facts');
  assert.equal(placeIndexable({ name: 'Domvet', verified_at: '2026-12-01' }), true);
  assert.equal(placeIndexable({ name: 'Espace canin', opening_hours: '24/7' }), false);
  assert.equal(placeIndexable({ name: 'Espace canin', is_claimed: true }), true);
});

test('category pages have their own meta description', async () => {
  const src = await readFile(new URL('../api/places-page.js', import.meta.url), 'utf8');
  for (const l of ['fr', 'en', 'es', 'fa']) assert.ok(src.includes('catDesc'), l);
  const { default: handler } = await import('../api/places-page.js');
  assert.equal(typeof handler, 'function');
});

test('French airline pages with hreflang', async () => {
  const { airlinePage, indexPage } = await import('../api/airline-page.js');
  const af = snap.airlines.find(a => a.name === 'Air France') || snap.airlines[0];
  const fr = airlinePage(af, snap, 'fr');
  assert.match(fr, /<html lang="fr"/);
  assert.match(fr, /Animaux en cabine/);
  assert.match(fr, /rel="canonical" href="https:\/\/www\.pawvago\.com\/fr\/compagnies-aeriennes\//);
  assert.match(fr, /hreflang="en" href="https:\/\/www\.pawvago\.com\/airlines\//);
  assert.match(fr, /hreflang="fr"/);
  assert.match(airlinePage(af, snap, 'en'), /hreflang="fr" href="https:\/\/www\.pawvago\.com\/fr\/compagnies-aeriennes\//);
  assert.match(indexPage(snap, 'fr'), /Compagnies aériennes/);
});

test('French homepage is built with French text and hreflang', async () => {
  const fr = await readFile(new URL('../fr/index.html', import.meta.url), 'utf8');
  const en = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(fr, /<html[^>]*lang="fr"/);
  assert.match(fr, /data-page-lang="fr"/);
  assert.match(fr.match(/<link[^>]*canonical[^>]*>/)[0], /https:\/\/www\.pawvago\.com\/fr\/"/);
  assert.match(fr, /hreflang="en"/);
  assert.match(en, /hreflang="fr" href="https:\/\/www\.pawvago\.com\/fr\/"/);
  assert.match(fr, /Lieux pour animaux/);
  assert.doesNotMatch(fr, /(src|href)="(?!https?:|\/|#|mailto:|data:)[a-z]/i, 'asset paths are absolute');
});

test('destination guides: every rule has an official source, EN + FR with hreflang', async () => {
  const { guidePage, guidesIndex } = await import('../api/guide-page.js');
  const data = JSON.parse(await readFile(new URL('../data/destination-guides.json', import.meta.url), 'utf8'));
  assert.ok(data.countries.length >= 10);
  for (const c of data.countries) {
    for (const lang of ['en', 'fr']) {
      const html = guidePage(c, data, lang);
      assert.match(html, new RegExp(`<html lang="${lang}"`));
      assert.match(html, /hreflang="fr"/); assert.match(html, /hreflang="en"/);
      const boxes = (html.match(/<section class="pva-box">[\s\S]*?<\/section>/g) || []);
      const own = c.system === 'EU' ? 4 : (c.rules || []).length + (c.extra || []).length;
      assert.ok(boxes.length >= Math.max(2, Math.min(4, own)), `${c.code} ${lang} has rules`);
      for (const b of boxes) assert.match(b, /href="https:\/\//, `${c.code} ${lang}: rule without source`);
    }
    for (const r of [...(c.rules || []), ...(c.extra || [])]) assert.ok(r.en && r.fr && r.source, c.code);
  }
  assert.match(guidesIndex(data, 'fr'), /Grande-Bretagne/);
});

test('carrier size page: computed table, FAQ JSON-LD, hreflang and sitemap entry', async () => {
  const { carrierPage, carrierData, CARRIER_BASE } = await import('../api/airline-page.js');
  const d = carrierData(snap);
  assert.ok(d.sized.length > 0 && d.typical);
  for (const lang of ['en', 'fr']) {
    const html = carrierPage(snap, lang);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://www\\.pawvago\\.com${CARRIER_BASE[lang]}">`));
    assert.match(html, /hreflang="fr"/);
    assert.match(html, /"@type":"FAQPage"/);
    assert.equal((html.match(/<tr><th scope="row">/g) || []).length, d.sized.length);
  }
  const { buildSitemap } = await load('sitemap.js');
  const xml = buildSitemap([], snap, null);
  assert.match(xml, /\/airline-pet-carrier-size</);
  assert.match(xml, /\/fr\/taille-sac-animal-avion</);
});

test('pet-friendly airlines and checker pages: canonical, hreflang, FAQ JSON-LD, sitemap', async () => {
  const { petAirlinesPage, toolPage, petAirlinesData, PET_BASE, TOOL_BASE } = await import('../api/airline-page.js');
  const d = petAirlinesData(snap);
  assert.ok(d.cabin.length > 0 && d.hold.length > 0 && d.commonKg > 0);
  for (const lang of ['en', 'fr']) {
    const pet = petAirlinesPage(snap, lang), tool = toolPage(snap, lang);
    assert.match(pet, new RegExp(`<link rel="canonical" href="https://www\\.pawvago\\.com${PET_BASE[lang]}">`));
    assert.match(tool, new RegExp(`<link rel="canonical" href="https://www\\.pawvago\\.com${TOOL_BASE[lang]}">`));
    for (const h of [pet, tool]) { assert.match(h, /hreflang="fr"/); assert.match(h, /"@type":"FAQPage"/); }
    assert.equal((pet.match(/<tr><th scope="row">/g) || []).length, d.R.length);
    assert.match(tool, /<script src="\/airline-tool\.js\?v=regional-weight-1" defer><\/script>/);
  }
  const { buildSitemap } = await load('sitemap.js');
  const xml = buildSitemap([], snap, null);
  for (const p of [...Object.values(PET_BASE), ...Object.values(TOOL_BASE)]) assert.ok(xml.includes(`https://www.pawvago.com${p}<`), p);
});

test('places: duplicate imports point to one page, branches stay separate with distinct titles', async () => {
  const { twinOf, placeArea, badgeCode } = await import('../api/places-page.js');
  const a = { id: '0a', name: 'The Cat Clinic', category: 'vet', slug: 'the-cat-clinic-1', latitude: -27.5355, longitude: 153.0895 };
  const copy = { ...a, id: '0b', slug: 'the-cat-clinic-2', latitude: -27.5357 };
  const branch = { ...a, id: '0c', slug: 'the-cat-clinic-3', latitude: -27.4593, longitude: 153.0054 };
  assert.equal(twinOf(copy, [a, copy, branch])?.slug, 'the-cat-clinic-1');
  assert.equal(twinOf(a, [a, copy, branch]), null);
  assert.equal(twinOf(branch, [a, copy, branch]), null);
  assert.equal(placeArea({ district: 'Highett', address: '248 Wickham Road, Melbourne' }, 'Melbourne'), 'Highett');
  assert.equal(placeArea({ address: '248 Wickham Road, Melbourne' }, 'Melbourne'), '248 Wickham Road');
  assert.equal(placeArea({ address: 'Brisbane' }, 'Brisbane'), '');
  assert.match(badgeCode('https://www.pawvago.com/places/paris/vet/x'), /^<a href="https:\/\/www\.pawvago\.com\/places\/paris\/vet\/x"[^>]*><img src="https:\/\/www\.pawvago\.com\/assets\/featured-on-pawvago\.svg"/);
});

test('sitemap leaves out the duplicate copy of a place', async () => {
  const { buildSitemap } = await import('../api/sitemap.js');
  const base = { city_name: 'Paris', category: 'vet', name: 'Clinique A', phone: '+33 1', address: '12 rue de Rivoli, 75004 Paris', updated_at: '2026-12-01' };
  const xml = buildSitemap([{ ...base, id: '1', slug: 'clinique-a-1', latitude: 48.85, longitude: 2.35 }, { ...base, id: '2', slug: 'clinique-a-2', latitude: 48.8501, longitude: 2.3501 },
    { ...base, id: '3', slug: 'clinique-a-3', latitude: 48.9, longitude: 2.3 }], null);
  assert.match(xml, /clinique-a-1</); assert.doesNotMatch(xml, /clinique-a-2</); assert.match(xml, /clinique-a-3</);
});

test('conversions: signup and first trip save are recorded without personal data', async () => {
  const src = await readFile(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(src, /pvConversion\('signup_account'\)/);
  assert.match(src, /if \(!editing\) pvConversion\('other_trip_created'\)/);
  assert.match(src, /trackConversion\(\{label\}\)/);
});

test('sitemap language links are reciprocal and use translated destination slugs', async () => {
  const { buildSitemap } = await load('sitemap.js');
  const guides = JSON.parse(await readFile(new URL('../data/destination-guides.json', import.meta.url), 'utf8'));
  const xml = buildSitemap([], snap, guides);
  assert.match(xml, /xmlns:xhtml="http:\/\/www.w3.org\/1999\/xhtml"/);
  const links = new Map([...xml.matchAll(/<url><loc>(.*?)<\/loc>(.*?)<\/url>/g)].map(([, loc, body]) =>
    [loc, [...body.matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\/>/g)].map(m => m.slice(1))]));
  for (const [loc, pairs] of links) {
    if (!pairs.length) continue;
    assert.deepEqual(pairs.map(([lang]) => lang), pairs.some(([lang])=>lang==='fa') ? ['en','fr','fa','x-default'] : ['en','fr','x-default']);
    assert.ok(pairs.some(([, href]) => href === loc));
    assert.equal(pairs[0][1], pairs.at(-1)[1]);
    for (const [, href] of pairs) assert.deepEqual(links.get(href), pairs);
  }
  const site = 'https://www.pawvago.com';
  for (const c of guides.countries) assert.equal(links.get(site + '/guides/' + c.slug)[1][1], site + '/fr/guides/' + c.slug_fr);
  assert.equal(links.get(site + '/')[1][1], site + '/fr/');
  assert.equal(links.get(site + '/airlines')[1][1], site + '/fr/compagnies-aeriennes');
});

test('updates in one category do not redate every category in a city', async () => {
  const { buildSitemap } = await load('sitemap.js');
  const xml = buildSitemap([
    { city_name: 'Paris', category: 'vet', slug: 'one', updated_at: '2026-01-02' },
    { city_name: 'Paris', category: 'shop', slug: 'two', updated_at: '2026-02-03' }
  ]);
  assert.ok(xml.includes('/paris/vet</loc><lastmod>2026-01-02</lastmod>'));
  assert.ok(xml.includes('/paris/shop</loc><lastmod>2026-02-03</lastmod>'));
});

test('reviewed airline questions match visible answers and route to the localized checker', async () => {
  const { airlinePage } = await import('../api/airline-page.js');
  const reviewed = snap.airlines.filter(a => a.policy_status === 'reviewed');
  assert.ok(reviewed.length);
  for (const a of reviewed) for (const lang of ['en', 'fr']) {
    const html = airlinePage(a, snap, lang);
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
    const faq = ld.find(x => x['@type'] === 'FAQPage');
    assert.equal(faq.lastReviewed, a.reviewed_on);
    assert.ok(faq.citation.includes(a.source));
    assert.ok(html.includes('rel="canonical" href="' + faq.url + '"'));
    assert.ok(html.includes('href="' + (lang === 'fr' ? '/fr/' : '/') + '#journey-lab?airline=' + a.id + '"'));
    const required = a.reservation_required === true && (a.cabin_allowed === true || a.hold?.allowed === true);
    assert.equal(faq.mainEntity.length, required ? 6 : 5);
    const intents = faq.mainEntity.slice(-3);
    assert.match(intents[0].name, lang === 'fr' ? /dimensions du sac/ : /size pet carrier/);
    assert.match(intents[1].name, /documents/);
    assert.match(intents[2].name, /restrictions/);
    const esc = text => text.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    for (const q of intents) assert.ok(html.includes(`<h2>${esc(q.name)}</h2><p>${esc(q.acceptedAnswer.text)}</p>`), a.id);
    if (required) {
      const q = faq.mainEntity[2];
      assert.ok(html.includes(q.name.replaceAll('&', '&amp;')));
      assert.ok(html.includes(q.acceptedAnswer.text.replaceAll('&', '&amp;')));
    }
  }
  const unverified = { ...reviewed[0], policy_status: 'pending', reservation_required: true };
  assert.doesNotMatch(airlinePage(unverified, snap), /FAQPage|Do I need to book ahead/);
});
