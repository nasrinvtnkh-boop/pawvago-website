import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { airlinePage, carrierPage, carrierData, fitsListedSize, CARRIER_BASE } from '../api/airline-page.js';
import { guidePage } from '../api/guide-page.js';
import { buildSitemap } from '../api/sitemap.js';

const read = f => readFile(new URL('../' + f, import.meta.url), 'utf8');
const snap = JSON.parse(await read('data/pet-policy-snapshot.json'));
const guides = JSON.parse(await read('data/destination-guides.json'));
const sized = carrierData(snap).sized;

test('a size match must use one complete option in order and respect any recorded total', () => {
  const row = {a:{}, variants:[{d:[55,40,20]},{d:[40,30,25]}]};
  assert.equal(fitsListedSize(row,[55,40,20]),true);
  assert.equal(fitsListedSize(row,[40,30,25]),true);
  assert.equal(fitsListedSize(row,[55,40,25]),false);
  assert.equal(fitsListedSize(row,[40,55,20]),false);
  row.a.cabin_max_linear_cm = 100;
  assert.equal(fitsListedSize(row,[55,40,20]),false);
  assert.equal(fitsListedSize(row,[50,30,20]),true);
});

test('visible comparison numbers and dates follow the reviewed records in both languages', async () => {
  const rows = sized.map(r => r.a);
  const latest = rows.map(a => a.reviewed_on).sort().at(-1);
  const xml = buildSitemap([],snap,null);
  for (const lang of ['en','fr']) {
    const html = carrierPage(snap,lang);
    const url = 'https://www.pawvago.com' + CARRIER_BASE[lang];
    const schema = JSON.parse(html.match(/ld\+json">(.*?)<\/script>/s)[1]);
    const article = schema.find(x => x['@type'] === 'Article');
    assert.equal(article.mainEntityOfPage,url);
    assert.equal(article.dateModified,latest);
    assert.equal(article.author.name,'PawVago');
    assert.equal(article.inLanguage,lang);
    // The sitemap can also reflect meaningful updates to the page itself.
    // The visible policy review dates and Article dateModified remain tied to reviewed records.
    const lastmod = xml.split(`<loc>${url}</loc><lastmod>`)[1]?.split('</lastmod>')[0];
    assert.match(lastmod, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(lastmod >= latest);
    assert.ok((await read((lang === 'fr' ? 'fr/' : '')+'index.html')).includes(`href="${CARRIER_BASE[lang]}"`));
    for (const bag of [[46,28,24],[45,39,21],[40,30,20]]) {
      const expected = sized.filter(r => fitsListedSize(r,bag)).length;
      const count = lang === 'fr' ? `${expected} compagnies sur ${rows.length}` : `${expected} of ${rows.length} airlines`;
      assert.ok(html.includes(count));
    }
    assert.equal((html.match(/data-pvc-max=/g) || []).length,rows.length);
    assert.ok(html.includes('data-pv-brief="carrier"'));
    assert.match(html,/id="pvc-check" class="pvc-check" hidden/);
    for (const a of rows) assert.ok(html.includes('href="' + a.source.replaceAll('&','&amp;') + '"'));
  }
});

test('only reviewed policy pages and guide excerpts opt into local copying', () => {
  for (const lang of ['en','fr']) {
    for (const a of snap.airlines) {
      const html = airlinePage(a,snap,lang);
      const reviewed = a.policy_status === 'reviewed';
      assert.equal(html.includes('data-pv-brief="airline"'), reviewed);
      assert.equal(html.includes('/source-brief.js'),reviewed);
      if (reviewed) assert.ok(html.includes('data-review="' + a.reviewed_on + '"'));
    }
    for (const c of guides.countries) {
      const html = guidePage(c,guides,lang);
      assert.ok(html.includes('data-pv-brief="country"'));
      assert.ok(html.includes('data-pv-evidence'));
      assert.ok(html.includes('data-review="' + (c.reviewed_on || guides.reviewed_on) + '"'));
    }
  }
});

test('export and comparison scripts use no network, storage or account fields', async () => {
  for (const f of ['source-brief.js','carrier-compare.js']) {
    assert.doesNotMatch(await read(f), /fetch\(|sendBeacon|XMLHttpRequest|document\.cookie|localStorage|sessionStorage|innerHTML|location\.(href|search)|window\.open\(/);
  }
});
