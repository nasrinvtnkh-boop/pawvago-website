// UAE, Japan, Canada, Mexico and India: entry rules compared with the official pages on 31 December 2026.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { guidePage } from '../api/guide-page.js';

const require = createRequire(import.meta.url);
const C = require('../compliance-engine.js');
const text = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const P = JSON.parse(text('data/pet-policy-snapshot.json')), G = JSON.parse(text('data/destination-guides.json'));
const lines = (from, to, species = 'dog') => C.requirements({ from, to, species, date: '2027-06-15' }, P, { today: '2026-12-31' });
const page = (code, lang) => guidePage(G.countries.find(c => c.code === code), G, lang).replace(/&#39;/g, '’');

test('Canada and Mexico now have a reviewed official checklist', () => {
  for (const [from, to] of [['FR', 'CA'], ['US', 'CA'], ['FR', 'MX'], ['US', 'MX']]) {
    const r = lines(from, to);
    assert.equal(r.regime, 'official-checklist', `${from}-${to}`);
    assert.ok(r.items.every(i => /^https:/.test(i.source)));
  }
});

test('Mexico: the screwworm certificate is asked of dogs from the United States only', () => {
  const us = JSON.stringify(lines('US', 'MX').items), fr = JSON.stringify(lines('FR', 'MX').items);
  assert.match(us, /no more than 5 days before\. Mexico has required it since 3 August 2026/);
  assert.doesNotMatch(fr, /screwworm/);
  assert.match(fr, /no more than 15 days before/);
  assert.match(page('MX', 'en'), /screwworm inspection certificate/);
  assert.match(page('MX', 'fr'), /lucilie bouchère/);
});

test('India: who may bring a pet comes first, and no dead source is left', () => {
  const r = lines('FR', 'IN');
  assert.match(r.items[0].title.en, /at least two years abroad/);
  assert.match(r.items[1].title.en, /ATITHI 2\.0 portal at least 7 working days/);
  assert.match(page('IN', 'en'), /Tourist visits with a pet are generally not allowed/);
  assert.match(page('IN', 'fr'), /Venir en touriste avec un animal n’est en général pas autorisé/);
  for (const c of [P.countries, G.countries]) assert.doesNotMatch(JSON.stringify(c.find(x => x.code === 'IN')), /cgisf\.gov\.in|cial\.aero/);
});

test('Japan: test validity, microchip numbers and designated regions are covered', () => {
  const all = JSON.stringify(lines('FR', 'JP').items);
  assert.match(all, /no more than 2 years old/);
  assert.match(all, /900 202/);
  assert.match(all, /Dogs may arrive only through 19 designated airports/);
  assert.match(page('JP', 'fr'), /Depuis l’Islande, l’Australie/);
});

test('UAE: item numbers stay in place for the United States advisory, fees come after', () => {
  const entry = P.countries.find(c => c.code === 'AE').pet_entry;
  assert.match(entry.checklist[0], /import permit/);
  assert.match(entry.checklist[4], /How a pet may arrive depends on the airline/);
  assert.match(entry.checklist[5], /AED 200/);
  assert.match(page('AE', 'en'), /last modified on 28 December 2026/);
});

test('the five guides have the same rules in English and French', () => {
  for (const code of ['AE', 'JP', 'CA', 'MX', 'IN']) {
    const c = G.countries.find(x => x.code === code);
    assert.equal(c.reviewed_on, '2026-12-31', code);
    for (const r of c.rules) for (const k of ['title_en', 'title_fr', 'en', 'fr']) assert.ok(r[k]?.trim(), `${code} ${r.title_en} ${k}`);
    for (const r of c.rules) assert.match(r.source, /^https:/);
  }
});

test('the planner asks for the non-commercial declaration, translated in every language', () => {
  const key = 'Signed declaration that the trip is not commercial: the pet is not for sale or transfer';
  assert.ok(text('journey.js').includes(key));
  for (const l of ['fr', 'es', 'de', 'tr', 'ar', 'zh', 'hi']) assert.ok(text(`i18n/${l}.js`).includes(JSON.stringify(key) + ':'), l);
  assert.ok(text('languages.js').includes(JSON.stringify(key) + ':'), 'fa');
});

test('French travellers read the Canada and Mexico checklists in French, Spanish ones the Mexico list', () => {
  const pack = l => { const w = {}; new Function('window', text(`i18n/${l}.js`))(w); return w.PawVagoI18n[l].t; };
  const entry = code => P.countries.find(c => c.code === code).pet_entry;
  const mx = [...entry('MX').checklist, ...entry('MX').us_checklist], fr = pack('fr'), es = pack('es');
  for (const line of [...mx, ...entry('CA').checklist]) assert.ok(fr[line], line);
  for (const line of mx) assert.ok(es[line], line);
});
