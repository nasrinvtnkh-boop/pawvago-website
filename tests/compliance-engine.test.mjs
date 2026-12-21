// One compliance engine: requirements and deadlines from the reviewed snapshot only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';

const require = createRequire(import.meta.url);
const C = require('../compliance-engine.js');
const P = JSON.parse(readFileSync(new URL('../data/pet-policy-snapshot.json', import.meta.url)));
const run = (from, to, species, date, mode = 'air') => C.requirements({from, to, species, date, mode}, P, {today: '2026-12-08'});
const item = (r, id) => r.items.find(i => i.id === id);

test('France to Germany (car): microchip, rabies 21 days ahead and passport', () => {
  const r = run('FR', 'DE', 'dog', '2027-03-10', 'road');
  assert.equal(r.regime, 'eu-passport');
  assert.deepEqual(r.items.map(i => i.id), ['microchip', 'rabies', 'eu-passport']);
  assert.equal(item(r, 'rabies').due.latest, '2027-02-17');
  assert.ok(r.items.every(i => i.mandatory && i.verification === 'verified' && /^https:/.test(i.source)));
});

test('France to Spain needs the same documents whatever the transport', () => {
  const ids = mode => run('FR', 'ES', 'cat', '2027-05-01', mode).items.map(i => i.id + ':' + JSON.stringify(i.due)).join();
  assert.equal(ids('road'), ids('air'));
  assert.equal(ids('rail'), ids('ferry'));
});

test('EU titre planning uses 90 days before the earliest certificate issue date', () => {
  const r = run('IR', 'FR', 'dog', '2027-06-15');
  assert.equal(r.regime, 'eu-third-country');
  assert.equal(item(r, 'rabies-titre').due.latest, '2027-03-07', '90 days before an assumed June 5 certificate');
  assert.equal(item(r, 'rabies').due.latest, '2027-02-05', 'vaccination at least 30 days before the sample');
  assert.equal(item(r, 'microchip').due.latest, '2027-02-05', 'chip before vaccination');
  assert.deepEqual(item(r, 'eu-health-certificate').due, {earliest: '2027-06-05', latest: '2027-06-15'});
  assert.equal(item(r, 'rabies-titre').planningOnly, true);
  assert.match(item(r, 'rabies-titre').detail.en, /90 days before the health certificate is issued/);
  assert.equal((Date.parse(item(r, 'eu-health-certificate').due.earliest) - Date.parse(item(r, 'rabies-titre').due.latest)) / 86400000, 90);
  assert.ok(r.sources.some(s => s.includes('douane.gouv.fr')), 'French customs source for France');
});

test('qualifying EU passport return is explained without declaring a new titre or certificate mandatory', () => {
  const r = run('IR', 'FR', 'dog', '2027-06-15');
  const titre = item(r, 'rabies-titre');
  const cert = item(r, 'eu-health-certificate');
  assert.match(titre.detail.en, /90-day wait does not apply to a pet habitually resident in the EU returning with a favourable result recorded in its passport before leaving the EU/);
  assert.match(titre.detail.en, /no new test is needed.*boosters stay valid without a gap/i);
  assert.match(titre.detail.fa, /پیش از خروج در پاسپورت ثبت شده/);
  assert.equal(titre.mandatory, false);
  assert.match(cert.detail.en, /use its qualifying passport instead/);
  assert.equal(cert.mandatory, false);
});

test('health certificates are not assumed to last 24 hours', () => {
  const cert = item(run('US', 'DE', 'cat', '2027-06-15'), 'eu-health-certificate');
  assert.equal(cert.validity.en, '10 days from issue to entry');
});

test('titre-exempt origin: no antibody test, 21-day rabies wait only', () => {
  const r = run('US', 'FR', 'cat', '2027-06-15');
  assert.equal(item(r, 'rabies-titre'), undefined);
  assert.equal(item(r, 'rabies').due.latest, '2027-05-25');
});

test('tapeworm window stays inside 24-120 hours for any arrival time', () => {
  const r = run('FR', 'IE', 'dog', '2027-03-10');
  assert.deepEqual(item(r, 'tapeworm').due, {earliest: '2027-03-06', latest: '2027-03-08'});
  assert.equal(item(run('FR', 'IE', 'cat', '2027-03-10'), 'tapeworm'), undefined, 'dogs only');
  assert.equal(item(run('FR', 'DE', 'dog', '2027-03-10'), 'tapeworm'), undefined, 'only where required');
});

test('Great Britain: listed origin vs unlisted origin', () => {
  const listed = run('FR', 'GB', 'dog', '2027-03-10');
  assert.equal(listed.regime, 'gb');
  assert.equal(item(listed, 'rabies-titre'), undefined);
  assert.ok(item(listed, 'tapeworm'));
  const unlisted = run('IR', 'GB', 'cat', '2027-06-15');
  assert.equal(item(unlisted, 'rabies-titre').due.latest, '2027-03-15');
});

test('text-only official rules keep their wording and compute no deadline', () => {
  const r = run('FR', 'JP', 'dog', '2027-06-01');
  assert.equal(r.regime, 'official-checklist');
  assert.ok(r.items.length >= 1 && r.items.every(i => i.due === null && /^https:/.test(i.source)));
  assert.equal(r.items[0].title.en, P.countries.find(c => c.code === 'JP').pet_entry.checklist[0]);
});

test('no reviewed rule: "Not verified - contact" instead of invented requirements', () => {
  const us = run('FR', 'US', 'dog', '2027-06-01');
  assert.equal(us.regime, 'unverified');
  assert.equal(us.items.length, 1);
  assert.match(us.items[0].title.en, /^Not verified - contact/);
  assert.equal(us.items[0].verification, 'unavailable');
  assert.equal(run('FR', 'ES', 'rabbit', '2027-06-01').regime, 'species-unverified');
  assert.equal(run('FR', 'XX', 'dog', '2027-06-01').regime, 'unknown');
  assert.equal(run('FR', 'FR', 'dog', '2027-06-01').items.length, 0, 'domestic: no border documents');
});

test('timeline lists dated items in order', () => {
  const dates = C.timeline(run('IR', 'FR', 'dog', '2027-06-15')).map(i => i.due.latest || i.due.earliest);
  assert.deepEqual(dates, [...dates].sort());
  assert.ok(dates.length >= 4);
});

test('the dashboard no longer keeps its own document rules', () => {
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  for (const gone of ['function euTripDocuments', 'function generalTripDocuments', 'euTitreExemptOrigins', ".from('country_rules')", "'Airline booking check',\n"])
    assert.ok(!app.includes(gone), gone);
  assert.match(app, /PawVagoCompliance\.requirements\(ctx, policySnapshot/);
});

test('Armenia USDA checklist applies to departures from the US only', () => {
  const fr = run('FR','AM','dog','2027-03-16');
  const us = run('US','AM','dog','2027-03-16');
  assert.equal(fr.regime,'unverified');
  assert.doesNotMatch(JSON.stringify(fr),/USDA-endorsed|us-armenia/);
  assert.match(JSON.stringify(us),/USDA-endorsed/);
});
