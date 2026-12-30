// Weekly SEO work: guides with their own title, short answer and table by departure country.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { guidePage, guidesIndex, GUIDE_BASE } from '../api/guide-page.js';
import { airlineSlug, indexable } from '../api/airline-page.js';

const load = async n => JSON.parse(await readFile(new URL(`../data/${n}.json`, import.meta.url), 'utf8'));
const guides = await load('destination-guides'), snap = await load('pet-policy-snapshot');
const gb = guides.countries.find(c => c.code === 'GB');
const decode = s => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const text = h => decode(h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
const LANGS = ['en', 'fr'];

test('guides with their own metadata: title within 60 characters with the brand, description within 155', () => {
  const own = guides.countries.filter(c => c.title_en || c.desc_en);
  assert.ok(own.includes(gb));
  for (const c of own) for (const lang of LANGS) {
    const html = guidePage(c, guides, lang);
    const title = decode(html.match(/<title>(.*?)<\/title>/)[1]), desc = decode(html.match(/name="description" content="(.*?)"/)[1]);
    assert.ok(title.length <= 60, `${c.code} ${lang}: title ${title.length}`);
    assert.ok(desc.length >= 60 && desc.length <= 155, `${c.code} ${lang}: description ${desc.length}`);
    assert.doesNotMatch(html, /\{year\}|undefined/);
    assert.match(title, new RegExp(c.reviewed_on.slice(0, 4)), 'the year is the review year');
  }
});

test('Great Britain guide answers the question first: document, 21 days, tapeworm, cargo by plane, ferry or Eurotunnel', () => {
  const wanted = {
    en: [/EU pet passport is accepted/, /21 full days/, /1 to 5 days before arrival/, /as cargo, not in the cabin/, /Eurotunnel Le Shuttle/],
    fr: [/passeport européen est accepté/, /21 jours pleins/, /1 à 5 jours avant l’arrivée/, /en fret, pas en cabine/, /Eurotunnel Le Shuttle/]
  };
  for (const lang of LANGS) {
    const html = guidePage(gb, guides, lang);
    const lead = html.match(/pva-answer">(.*?)<\/p>/s)[1];
    for (const re of wanted[lang]) assert.match(text(lead), re);
    assert.ok(html.indexOf('pva-answer') < html.indexOf('id="documents-by-origin"'));
    assert.ok(html.indexOf('id="documents-by-origin"') < html.indexOf('<section class="pva-box">'));
  }
});

test('Great Britain table agrees with the reviewed UK list of departure countries', () => {
  const listed = snap.gb_requirements.listed_origins;
  for (const code of ['NO', 'CH', 'IS', 'US', 'CA', 'AE', 'JP', 'AU']) assert.ok(listed.includes(code), `${code} is listed: no blood test`);
  for (const code of ['TR', 'MA', 'TN', 'TH', 'IN', 'BR', 'ZA']) assert.ok(!listed.includes(code), `${code} is not listed: blood test`);
  for (const lang of LANGS) {
    const o = gb.origins, rows = o[`rows_${lang}`];
    assert.equal(rows.length, o.rows_en.length);
    for (const r of rows) assert.equal(r.length, o[`cols_${lang}`].length);
    const yes = rows.filter(r => /^(Yes|Oui)/.test(r[2]));
    assert.equal(yes.length, 1); assert.match(yes[0][0], lang === 'fr' ? /Turquie.*Maroc/ : /Türkiye.*Morocco/);
    const html = guidePage(gb, guides, lang);
    for (const u of o.sources) assert.ok(html.includes(`href="${u}"`), u);
  }
});

test('Great Britain rules cite official pages only, and internal links lead to indexable pages', () => {
  for (const r of gb.rules) for (const u of [r.source, r.source2].filter(Boolean)) assert.match(u, /^https:\/\/www\.(gov\.uk|eurostar\.com)\//);
  const pages = new Set(LANGS.flatMap(l => [
    ...guides.countries.map(c => `${GUIDE_BASE[l]}/${l === 'fr' ? c.slug_fr : c.slug}`),
    ...snap.airlines.filter(indexable).map(a => `${l === 'fr' ? '/fr/compagnies-aeriennes' : '/airlines'}/${airlineSlug(a.name)}`)]));
  for (const c of guides.countries.filter(x => x.links)) for (const l of c.links) for (const lang of LANGS) {
    assert.ok(pages.has(l[lang]), l[lang]);
    assert.ok(guidePage(c, guides, lang).includes(`href="${l[lang]}"`));
  }
});

test('the guides index keeps its short row for Great Britain', () => {
  assert.match(guidesIndex(guides, 'en'), /Great Britain<\/a><\/th><td data-label="In short">Yes, if your pet is microchipped/);
});
