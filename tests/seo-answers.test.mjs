// Search and AI-answer quality: accurate dates, unique titles and descriptions, guides in step with the reviewed
// entry rules, and links into the planner. Every expectation is computed from the data files.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as airlines from '../api/airline-page.js';
import { guidePage, guidesIndex, guideDates, clip, TITRE_EXEMPT, GUIDE_BASE } from '../api/guide-page.js';
import { CITIES } from '../api/places-page.js';
import { buildSitemap, HOME_UPDATED } from '../api/sitemap.js';
import { sinceFrom } from '../scripts/indexnow-submit.mjs';

const read = p => readFile(new URL('../' + p, import.meta.url), 'utf8');
const snap = JSON.parse(await read('data/pet-policy-snapshot.json'));
const guides = JSON.parse(await read('data/destination-guides.json'));
const SITE = 'https://www.pawvago.com';
const decode = s => s.replace(/&#39;/g, '’').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const titleOf = h => decode(h.match(/<title>(.*?)<\/title>/)[1]);
const descOf = h => decode((h.match(/<meta name="description" content="(.*?)"/) || h.match(/<meta content="([^"]*)" name="description"/))[1]);
const lastmods = xml => Object.fromEntries([...xml.matchAll(/<url><loc>(.*?)<\/loc>(?:<lastmod>(.*?)<\/lastmod>)?/g)].map(m => [m[1], m[2]]));
const today = new Date(Date.now() + 864e5).toISOString().slice(0, 10); // tomorrow in UTC: tolerant of time zones

test('no destination guide is older than the entry rules reviewed for the same country', () => {
  const rules = Object.fromEntries(snap.countries.map(c => [c.code, c.pet_entry?.reviewed_on]));
  const late = guides.countries.filter(c => rules[c.code] && rules[c.code] > guideDates(c, guides).reviewed)
    .map(c => `${c.code}: guide ${guideDates(c, guides).reviewed}, rules ${rules[c.code]}`);
  assert.deepEqual(late, [], 'update the guide text (EN and FR), reviewed_on and updated_on in data/destination-guides.json');
});

test('guides carry the reviewed rules that travellers must not miss', () => {
  const text = (code, lang) => guidePage(guides.countries.find(c => c.code === code), guides, lang);
  for (const [code, en, fr] of [
    ['OM', [/antibody test/, /Rottweiler/, /more than 4 months/], [/Titrage des anticorps/, /plus de 4 mois/]],
    ['AE', [/valid for 90 days/, /Etihad/], [/valable 90 jours/]],
    ['TR', [/90 days from the result/, /within 2 days before travel/], [/90 jours à partir du résultat/]],
    ['AR', [/valid for 60 days/], [/valable 60 jours/]],
    ['CO', [/American Pit Bull Terrier/], [/American Pit Bull Terrier/]]]) {
    for (const re of en) assert.match(text(code, 'en'), re, code);
    for (const re of fr) assert.match(text(code, 'fr'), re, code);
  }
  assert.doesNotMatch(text('AE', 'en'), /valid for 30 days|as manifested cargo/);
});

test('UAE guide shows both official readings for departures from the United States, in both languages', () => {
  const c = guides.countries.find(x => x.code === 'AE');
  for (const [lang, title, days, cargo, no, stay] of [
    ['en', 'From the United States: MOCCAE and USDA do not say the same thing', ['90 days from issue', '30 days'], 'As manifested cargo', 'No', 'within 30 days of its issue'],
    ['fr', 'Au départ des États-Unis : le MOCCAE et l’USDA ne disent pas la même chose', ['90 jours à partir de la délivrance', '30 jours'], 'En fret déclaré', 'Non', 'dans les 30 jours après sa délivrance']]) {
    const html = guidePage(c, guides, lang);
    const block = html.split('id="official-sources-compared"')[1].split('<h2>')[0];
    assert.ok(block.includes(title));
    for (const x of [...days, no]) assert.ok(block.includes(`>${x}</td>`), `${lang}: ${x}`);
    assert.ok(block.includes(cargo)); assert.ok(block.includes(stay));
    for (const u of ['https://www.moccae.gov.ae/en/services/import-permit-pets', 'https://www.aphis.usda.gov/pet-travel/us-to-another-country-export/pet-travel-us-united-arab-emirates']) assert.ok(block.includes(`href="${u}"`), u);
    assert.match(html.match(/pva-answer">(.*?)<\/p>/s)[1], lang === 'fr' ? /Depuis les États-Unis.*30 jours/ : /From the United States.*30 days/);
  }
});

test('official-source comparisons are complete: same rows in English and French, at least two sources', () => {
  for (const c of guides.countries.filter(x => x.compare)) {
    const k = c.compare;
    assert.equal(k.rows_en.length, k.rows_fr.length, c.code); assert.equal(k.advice_en.length, k.advice_fr.length, c.code);
    for (const lang of ['en', 'fr']) for (const r of k[`rows_${lang}`]) assert.equal(r.length, k[`cols_${lang}`].length, c.code);
    assert.ok(k.sources.length >= 2 && k.sources.every(u => u.startsWith('https://')), c.code);
  }
});

test('Saudi guide names every breed on the official MEWA prohibited list, in both languages', () => {
  const c = guides.countries.find(x => x.code === 'SA');
  const rule = c.rules.find(r => r.title_en === 'Banned dog breeds');
  for (const b of ['Pit Bull', 'Rottweiler', 'Boxer', 'Mastiff', 'Tosa', 'Bulldog']) for (const lang of ['en', 'fr']) assert.ok(rule[lang].includes(b), `${lang} ${b}`);
  assert.match(rule.en, /Presa Canario.*crossbred/); assert.match(rule.fr, /Dogue des Canaries.*croisés/);
});

test('dates are real: never in the future, and the page, its JSON-LD and the sitemap agree', () => {
  const xml = lastmods(buildSitemap([], snap, guides));
  for (const c of guides.countries) {
    const { reviewed, modified } = guideDates(c, guides);
    for (const d of [reviewed, modified]) { assert.match(d, /^\d{4}-\d{2}-\d{2}$/); assert.ok(d <= today, `${c.code} ${d}`); }
    assert.ok(modified >= reviewed);
    for (const lang of ['en', 'fr']) {
      const html = guidePage(c, guides, lang);
      const url = `${SITE}${GUIDE_BASE[lang]}/${lang === 'fr' ? c.slug_fr : c.slug}`;
      assert.equal(xml[url], modified, url);
      assert.ok(html.includes(`<time datetime="${reviewed}">`), `${c.code} ${lang}: visible review date`);
      assert.ok(html.includes(`"dateModified":"${modified}"`));
      assert.ok(html.indexOf('<time') < html.indexOf('<h2>'), 'review date sits next to the short answer');
    }
  }
  // One edited guide must not re-announce the others to IndexNow.
  assert.ok(new Set(guides.countries.map(c => guideDates(c, guides).modified)).size > 1);
  assert.equal(xml[SITE + '/'], HOME_UPDATED); assert.equal(xml[SITE + '/fr/'], HOME_UPDATED);
  for (const d of [HOME_UPDATED, ...Object.values(airlines.PAGE_UPDATED)]) assert.ok(d <= today);
});

test('titles and descriptions are present, distinct and not truncated for no reason', async () => {
  const pages = { '/': await read('index.html'), '/fr/': await read('fr/index.html') };
  for (const lang of ['en', 'fr']) {
    pages[airlines.PET_BASE[lang]] = airlines.petAirlinesPage(snap, lang);
    pages[airlines.TOOL_BASE[lang]] = airlines.toolPage(snap, lang);
    pages[airlines.CARRIER_BASE[lang]] = airlines.carrierPage(snap, lang);
    pages[airlines.BASE[lang]] = airlines.indexPage(snap, lang);
    pages[GUIDE_BASE[lang]] = guidesIndex(guides, lang);
    for (const c of guides.countries) pages[`${lang}:${c.code}`] = guidePage(c, guides, lang);
    for (const a of snap.airlines.filter(airlines.indexable)) pages[`${lang}:air:${a.id}`] = airlines.airlinePage(a, snap, lang);
  }
  const titles = new Map(), descs = new Map();
  for (const [path, html] of Object.entries(pages)) {
    const t = titleOf(html), d = descOf(html);
    assert.ok(t.length >= 20 && t.length <= 95, `${path} title ${t.length}`);
    assert.ok(d.length >= 60 && d.length <= 185, `${path} description ${d.length}: ${d}`);
    assert.ok(!titles.has(t), `${path} repeats the title of ${titles.get(t)}`); titles.set(t, path);
    assert.ok(!descs.has(d), `${path} repeats the description of ${descs.get(d)}`); descs.set(d, path);
    assert.equal((html.match(/<h1[ >]/g) || []).length, 1, `${path} has one H1`);
  }
  for (const lang of ['en', 'fr']) assert.ok(airlines.carrierPage(snap, lang).split('id="carrier-table"')[0].includes('#journey-lab"'), 'planner link before the table');
  assert.equal(clip('short'), 'short');
  assert.ok(clip('word '.repeat(60)).length <= 158);
});

test('main pages answer the searched question in their title and first paragraph', async () => {
  const lead = h => decode(h.match(/<p class="pvp-lead">(.*?)<\/p>/s)[1]);
  assert.match(titleOf(await read('index.html')), /pet travel planner/i);
  assert.match(await read('index.html'), /PawVago is a pet travel planner for dogs and cats/);
  assert.match(titleOf(airlines.carrierPage(snap, 'en')), /airline pet carrier size checker/i);
  assert.match(lead(airlines.carrierPage(snap, 'en')), /each airline sets its own cabin limit/);
  assert.match(titleOf(airlines.petAirlinesPage(snap, 'en')), /flying with a dog or cat/i);
  assert.match(titleOf(airlines.petAirlinesPage(snap, 'fr')), /voyager avec son chien en avion/i);
  assert.match(titleOf(guidesIndex(guides, 'en')), /international pet travel requirements/i);
  const d = airlines.petAirlinesData(snap);
  assert.ok(lead(airlines.petAirlinesPage(snap, 'en')).includes(`${d.cabin.length} of the ${d.R.length} airlines`));
});

test('flight page: comparison table, steps, official sources and a planner link, in both languages', () => {
  for (const lang of ['en', 'fr']) {
    const html = airlines.petAirlinesPage(snap, lang);
    assert.equal((html.match(/<tr class="pvf-row">/g) || []).length, 5);
    assert.match(html, /<ol class="pvf-steps">/);
    for (const u of ['https://europa.eu/youreurope/', 'https://www.iata.org/']) assert.ok(html.includes(`href="${u}`), u);
    assert.ok(html.includes(`href="${lang === 'fr' ? '/fr/' : '/'}#journey-lab"`));
    const ld = JSON.parse(html.match(/ld\+json">(.*?)<\/script>/s)[1]);
    assert.equal(ld.find(x => x['@type'] === 'Article').inLanguage, lang);
    assert.equal(ld[0].itemListElement[0].item, SITE + (lang === 'fr' ? '/fr/' : '/'));
    assert.doesNotMatch(html, /undefined|NaN|null kg/);
  }
});

test('requirements index lists every country with a short answer, its official source and its review date', () => {
  for (const lang of ['en', 'fr']) {
    const html = guidesIndex(guides, lang);
    for (const c of guides.countries) assert.ok(html.includes(`href="${GUIDE_BASE[lang]}/${lang === 'fr' ? c.slug_fr : c.slug}"`), c.code);
    assert.equal((html.match(/<tr><th scope="row">/g) || []).length, guides.countries.length);
    assert.ok((html.match(/<time datetime=/g) || []).length >= guides.countries.length);
    assert.doesNotMatch(html, /undefined|NaN/);
  }
});

test('EU guides compare both departures and name only countries on the official exemption list', () => {
  for (const code of TITRE_EXEMPT.codes) assert.ok(snap.eu_requirements.titre_exempt_origins.includes(code), code);
  assert.equal(TITRE_EXEMPT.source, snap.eu_requirements.titre_exempt_source);
  for (const c of guides.countries) {
    const html = guidePage(c, guides, 'en');
    assert.equal(html.includes('From outside the EU</th>'), c.system === 'EU', c.code);
  }
});

test('planner links preselect a real city or airline and add no crawlable URL', () => {
  for (const c of guides.countries) for (const lang of ['en', 'fr']) {
    const html = guidePage(c, guides, lang);
    const links = [...html.matchAll(/href="([^"]*#journey-lab[^"]*)"/g)].map(m => m[1]);
    assert.ok(links.length >= 2, c.code);
    for (const l of links) {
      assert.equal(l.split('#')[0], lang === 'fr' ? '/fr/' : '/');
      const city = /\?place=(.+)$/.exec(l)?.[1];
      if (city) assert.equal(CITIES[city].country_code, c.code, `${c.code} ${city}`);
    }
  }
});

test('home JSON-LD: one linked organisation, site and page per language, matching the visible metadata', async () => {
  for (const [file, path, lang] of [['index.html', '/', 'en'], ['fr/index.html', '/fr/', 'fr']]) {
    const html = await read(file);
    const graph = JSON.parse(html.match(/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
    const of = type => graph.filter(n => n['@type'] === type);
    assert.deepEqual([of('Organization').length, of('WebSite').length, of('WebPage').length], [1, 1, 1]);
    const page = of('WebPage')[0];
    assert.equal(page.url, SITE + path); assert.equal(page.inLanguage, lang);
    assert.equal(page.name, titleOf(html)); assert.equal(page.description, descOf(html));
    assert.equal(page.isPartOf['@id'], of('WebSite')[0]['@id']);
  }
});

test('home page numbers match the data', async () => {
  const reviewed = snap.airlines.filter(airlines.indexable).length, countries = guides.countries.length;
  assert.ok((await read('index.html')).includes(`${reviewed} reviewed airlines and entry guides for ${countries} countries`));
  assert.ok((await read('fr/index.html')).includes(`${reviewed} compagnies aériennes vérifiées et guides d’entrée pour ${countries} pays`));
});

test('IndexNow date window: default two days, an explicit past day, nothing on a wrong value', () => {
  const now = Date.parse('2026-12-24T12:00:00Z');
  assert.equal(sinceFrom(['--all'], now), null);
  assert.equal(sinceFrom([], now).toISOString(), '2026-12-22T12:00:00.000Z');
  assert.equal(sinceFrom(['--days=2', '--since=2026-12-20'], now).toISOString().slice(0, 10), '2026-12-20');
  for (const bad of ['yesterday', '2026-13-01', '2026-02-30', '2027-01-01']) assert.throws(() => sinceFrom([`--since=${bad}`], now), /YYYY-MM-DD/);
});
