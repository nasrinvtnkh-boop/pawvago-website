import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { airlinePage, airlineSlug, indexable, BASE, AIRLINE_PAGE_UPDATED } from '../api/airline-page.js';
import { buildSitemap } from '../api/sitemap.js';
import { urlsFromSitemap } from '../scripts/indexnow-submit.mjs';
const snap = JSON.parse(await readFile(new URL('../data/pet-policy-snapshot.json', import.meta.url), 'utf8'));
const find = id => snap.airlines.find(a => a.id === id);
const faq = html => JSON.parse(html.match(/ld\+json">(.*?)<\/script>/s)[1]).find(n => n['@type'] === 'FAQPage');
const title = html => html.match(/<title>(.*?)<\/title>/)[1];
for (const lang of ['en','fr']) test(`${lang}: Air France size, documents, restrictions and official checklist`, () => {
  const html = airlinePage(find('AF'), snap, lang);
  assert.match(title(html), /Air France.*46 × 28 × 24 cm/);
  assert.match(html, /class="pvp-lead">[^<]*8 kg[^<]*46 × 28 × 24 cm/);
  const questions = faq(html).mainEntity.slice(-3);
  assert.match(questions[0].acceptedAnswer.text, /46 × 28 × 24 cm/);
  assert.match(questions[0].acceptedAnswer.text, /8 kg/);
  assert.match(questions[1].acceptedAnswer.text, lang === 'fr' ? /escales.*destination/ : /transit.*destination/);
  assert.match(questions[2].acceptedAnswer.text, lang === 'fr' ? /à museau court ne sont pas acceptés en soute/ : /Short-nosed dogs and cats are not accepted in the hold/);
  assert.ok(html.includes('Travel-Pets-Checklist-FR.pdf'));
  assert.equal(faq(html).lastReviewed, find('AF').reviewed_on);
});
test('aircraft-specific sizes are not presented as a universal cabin size; no-cabin and unverified stay cautious', () => {
  for (const lang of ['en','fr']) {
    const a=airlinePage(find('AC'),snap,lang);
    assert.match(title(a),lang==='fr'?/selon le vol/:/by aircraft/);
    assert.doesNotMatch(title(a), /\d+ × \d+ × \d+/);
    assert.match(faq(a).mainEntity.at(-3).acceptedAnswer.text,/43 × 40 × 20 cm/);
    const no = airlinePage(find('U2'),snap,lang);
    assert.doesNotMatch(title(no), /\d+ × \d+ × \d+/);
    assert.match(faq(no).mainEntity.at(-2).acceptedAnswer.text,lang==='fr'?/ne sont pas acceptés/:/not accepted/);
    const unverified = airlinePage({...find('AF'),policy_status:'unverified'},snap,lang);
    assert.equal(faq(unverified),undefined);
    assert.doesNotMatch(title(unverified), /46 × 28 × 24/);
  }
});
test('reviewed airline pages with new substantive answers are announced by incremental IndexNow, without changing source dates', () => {
  const xml = buildSitemap([],snap,null);
  const changed=urlsFromSitemap(xml,new Date(AIRLINE_PAGE_UPDATED));
  for (const a of snap.airlines.filter(indexable)) for (const base of Object.values(BASE)) assert.ok(changed.includes(`https://www.pawvago.com${base}/${airlineSlug(a.name)}`),a.id);
});
