// Rules read on the airlines' own pages on 30 December 2026 (UTC), after the source monitor reported changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const snap = JSON.parse(read('data/pet-policy-snapshot.json'));
const { airlinePage, faAirlinePage } = await import('data:text/javascript;base64,' + Buffer.from(read('api/airline-page.js')).toString('base64'));
const ctx = { window: {}, Intl };
vm.runInNewContext(read('airline-matcher.js'), ctx);
const get = id => snap.airlines.find(a => a.id === id);
const base = { species: 'dog', petKg: 4, cabinKg: 1, crateKg: 5, breed: 'Labrador', snub: false, placement: 'auto' };
const run = (id, extra) => ctx.window.PawVagoAirMatcher.evaluate([get(id)], { ...base, ...extra }).entries[0];

test('Ethiopian refuses short-nosed breeds in the cabin and the hold, and every page says so', () => {
  const shihTzu = run('ET', { from: 'FR', to: 'ET', breed: 'Shih Tzu', snub: true });
  assert.equal(shihTzu.cabin.kind, 'blocked'); assert.equal(shihTzu.hold.kind, 'blocked');
  assert.notEqual(run('ET', { from: 'FR', to: 'ET' }).cabin.kind, 'blocked');
  assert.match(airlinePage(get('ET'), snap, 'en'), /Short-nosed pets are not accepted in the cabin/);
  assert.match(airlinePage(get('ET'), snap, 'fr'), /museau court ne sont pas acceptés en cabine/);
  assert.match(faAirlinePage(get('ET'), snap), /پوزه‌کوتاه در کابین پذیرفته نمی‌شوند/);
});

test('one-way destination bans block only the published direction', () => {
  for (const [id, from, to] of [['AY', 'FI', 'HK'], ['AY', 'FI', 'AE'], ['TN', 'US', 'PF'], ['WS', 'CA', 'IS'], ['OU', 'HR', 'GB'], ['TP', 'PT', 'GB']])
    assert.equal(run(id, { from, to }).cabin.kind, 'blocked', `${id} ${from}-${to}`);
  for (const [id, from, to] of [['AY', 'HK', 'FI'], ['TN', 'PF', 'US'], ['OU', 'GB', 'HR']])
    assert.notEqual(run(id, { from, to }).cabin.kind, 'blocked', `${id} ${from}-${to}`);
  assert.equal(run('OU', { from: 'IE', to: 'HR' }).hold.kind, 'blocked');
  assert.notEqual(run('OU', { from: 'HR', to: 'IE' }).hold.kind, 'blocked');
  assert.equal(run('WS', { from: 'CA', to: 'CU' }).hold.kind, 'blocked');
  assert.notEqual(run('WS', { from: 'CA', to: 'CU' }).cabin.kind, 'blocked');
});

test('new published limits: Air Tahiti Nui, Royal Jordanian, Croatia Airlines, Thai', () => {
  assert.deepEqual([get('TN').cabin_max_kg, get('TN').dimensions_cm], [8, [40, 35, 20]]);
  assert.equal(run('TN', { from: 'FR', to: 'US', petKg: 8.5 }).cabin.kind, 'blocked');
  assert.deepEqual(get('RJ').dimensions_cm, [50, 40, 26]);
  assert.equal(run('RJ', { from: 'JO', to: 'FR', breed: 'Pug', snub: true }).hold.kind, 'blocked');
  assert.equal(get('OU').max_linear_cm, 118);
  assert.equal(run('TG', { from: 'GB', to: 'TH', petKg: 30, crateKg: 8 }).hold.kind, 'blocked');
  assert.notEqual(run('TG', { from: 'FR', to: 'TH', petKg: 30, crateKg: 8 }).hold.kind, 'blocked');
});

test('a page that was only partly re-read keeps its earlier check date', () => {
  for (const id of ['WS', 'RJ', 'TG', 'AC']) { assert.equal(get(id).policy_updated_on, '2026-12-30', id); assert.ok(get(id).reviewed_on < '2026-12-30', id); }
  for (const id of ['ET', 'OU', 'AY', 'TP', 'TN', 'TB', 'BA', 'H2']) assert.equal(get(id).reviewed_on, '2026-12-30', id);
});
