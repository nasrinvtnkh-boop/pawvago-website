// EU and Great Britain entry rules, compared with the official pages on 30 December 2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const C = require('../compliance-engine.js');
const read = p => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const P = read('../data/pet-policy-snapshot.json'), G = read('../data/destination-guides.json');
const run = (from, species = 'dog', to = 'GB') => C.requirements({ from, to, species, date: '2027-06-15' }, P, { today: '2026-12-30' });
const item = (r, id) => r.items.find(i => i.id === id);

test('EU antibody-test exemptions match Annexes I and II of Regulation (EU) 2026/636', () => {
  const official = 'AD CH FO GI GL IS LI MC SM VA AE AG AR AU AW BA BB BH BM BQ CA CL CW FJ FK GB GG HK IM JM JP JE KN KY LC ME MS MK MU MX MY NC NZ PF PM RS SG SH SX TT TW US AS GU MP PR VI VC VG VU WF'.split(' ');
  // NO is not in the annexes: Norway applies the EU rules itself.
  assert.deepEqual([...P.eu_requirements.titre_exempt_origins].sort(), [...official, 'NO'].sort());
});

test('Great Britain: every trip needs the non-commercial declaration', () => {
  for (const from of ['FR', 'US', 'TR']) {
    const d = item(run(from), 'gb-declaration');
    assert.equal(d.mandatory, true, from);
    assert.match(d.source, /gov\.uk\/government\/publications\/pet-travel-declaration/);
    assert.equal(d.due.latest, '2027-06-15');
  }
});

test('Great Britain: the document depends on the departure country', () => {
  assert.match(item(run('FR'), 'gb-document').detail.en, /pet passport from the EU/);
  const us = item(run('US'), 'gb-document').detail.en;
  assert.match(us, /within 10 days/);
  assert.doesNotMatch(us, /passport from the EU/);
});

test('Northern Ireland to Great Britain: no passport, certificate or blood test', () => {
  const r = run('GB-NIR');
  assert.deepEqual(r.items.map(i => i.id), ['gb-from-ni']);
  assert.equal(r.items[0].mandatory, false);
});

test('Great Britain: tapeworm treatment is not required on direct trips from the four exempt countries', () => {
  for (const from of ['FI', 'IE', 'MT', 'NO']) {
    const t = item(run(from), 'tapeworm');
    assert.equal(t.mandatory, false, from);
    assert.equal(t.due, null, from);
    assert.match(t.detail.en, /^Not needed if your dog comes directly/);
  }
  assert.equal(item(run('FR'), 'tapeworm').mandatory, true);
});

test('Great Britain: extra certificates from Australia (cats) and Peninsular Malaysia', () => {
  assert.ok(item(run('AU', 'cat'), 'gb-hendra'));
  assert.equal(item(run('AU', 'dog'), 'gb-hendra'), undefined);
  assert.ok(item(run('MY', 'cat'), 'gb-nipah'));
  assert.equal(item(run('SG', 'dog'), 'gb-nipah'), undefined);
});

test('the Great Britain guide says the same in English and French', () => {
  const gb = G.countries.find(c => c.code === 'GB');
  const rule = t => gb.rules.find(r => r.title_en === t);
  assert.match(rule('Microchip first').en, /or at the same time/);
  assert.match(rule('Microchip first').fr, /ou en même temps/);
  assert.match(rule('Declaration: you are not selling the pet').fr, /ni vendre ni céder/);
  // GOV.UK states the six-month limit in two ways: both are shown, with both sources.
  const back = rule('Coming home to Great Britain after a trip');
  assert.match(back.en, /count from the day of issue/);
  assert.match(back.fr, /comptez à partir de la délivrance/);
  assert.ok(back.source && back.source2);
  assert.equal(gb.checklist_en.length, gb.checklist_fr.length);
});

test('EU guides explain when a pet passport is enough and allow a same-day microchip', async () => {
  const { guidePage } = await import('../api/guide-page.js');
  const spain = G.countries.find(c => c.code === 'ES');
  const en = guidePage(spain, G, 'en'), fr = guidePage(spain, G, 'fr');
  assert.match(en, /when a pet passport is enough/);
  assert.match(fr, /quand le passeport suffit/);
  assert.match(en, /or on the same day/);
  assert.match(fr, /ou le même jour/);
  assert.match(en, /for 6 months, or until the rabies vaccination expires/);
  assert.doesNotMatch(en, /576\/2013/);
});
