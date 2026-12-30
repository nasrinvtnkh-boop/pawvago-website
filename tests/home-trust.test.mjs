// The trust claims on the homepage and the airline directory must come from the data, in every language.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const load = p => import('data:text/javascript;base64,' + Buffer.from(read(p)).toString('base64'));
const snap = JSON.parse(read('data/pet-policy-snapshot.json')), guides = JSON.parse(read('data/destination-guides.json'));
const { indexPage, faIndexPage, indexable, airlineSlug } = await load('api/airline-page.js');
const reviewed = snap.airlines.filter(indexable), countries = guides.countries.length;
const strings = vm.runInNewContext('(' + read('languages.js').match(/const homeTrustStrings=(\{.*\});/)[1] + ')');
const section = html => html.match(/<section class="pv-trust"[\s\S]*?<\/section>/)[0];
const latin = s => s.replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));

test('homepage numbers equal the reviewed data in all nine languages', () => {
  for (const f of ['index.html', 'fr/index.html']) {
    const h = section(read(f)).match(/<h3>[^<]*<\/h3>/g).join(' ');
    assert.ok(h.includes(String(reviewed.length)) && h.includes(String(countries)), f);
  }
  assert.deepEqual(Object.keys(strings).sort(), ['ar', 'de', 'es', 'fa', 'fr', 'hi', 'tr', 'zh']);
  for (const [lang, t] of Object.entries(strings)) {
    const air = Object.keys(t).find(k => /airlines checked$/.test(k)), guide = Object.keys(t).find(k => /country guides$/.test(k) && /^\d/.test(k));
    assert.ok(latin(t[air]).includes(String(reviewed.length)), lang);
    assert.ok(latin(t[guide]).includes(String(countries)), lang);
  }
});

test('homepage links only to reviewed airlines and existing country guides, in the page language', () => {
  for (const [f, air, guide, slug] of [['index.html', '/airlines/', '/guides/', 'slug'], ['fr/index.html', '/fr/compagnies-aeriennes/', '/fr/guides/', 'slug_fr']]) {
    const hrefs = [...section(read(f)).matchAll(/<li><a href="([^"]+)"/g)].map(m => m[1]);
    const known = new Set([...reviewed.map(a => air + airlineSlug(a.name)), ...guides.countries.map(c => guide + c[slug])]);
    assert.equal(hrefs.length, 16);
    for (const h of hrefs) assert.ok(known.has(h), `${f} ${h}`);
  }
});

test('homepage shows no ratings or testimonials that nobody gave', () => {
  for (const f of ['index.html', 'fr/index.html']) assert.doesNotMatch(read(f), /aggregateRating|"Review"|<blockquote|★/);
});

test('airline directory counts reviewed airlines, dates each one and labels the unverified ones', () => {
  for (const lang of ['en', 'fr']) {
    const html = indexPage(snap, lang), lead = html.match(/<p class="pvp-lead">([^<]*)/)[1];
    assert.match(lead, new RegExp(`\\b${reviewed.length}\\b`));
    assert.equal((html.match(/<small class="pva-checked"><?[^<]*<time datetime="\d{4}-\d{2}-\d{2}">/g) || []).length, reviewed.length);
    const open = snap.airlines.filter(a => a.policy_status === 'unverified');
    assert.equal((html.match(/pva-checked pva-unverified/g) || []).length, open.length);
    for (const a of open) assert.ok(html.match(/<p class="pva-note">[^<]*/)[0].includes(a.name));
  }
  assert.equal((faIndexPage(snap).match(/<small class="pva-checked">بررسی: <time/g) || []).length, reviewed.length);
});
