// The shared travel engine: one context, one loader, mode-isolated operators, one verification framework.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const snapshot = JSON.parse(read('data/pet-policy-snapshot.json'));
const railData = JSON.parse(read('data/rail-pet-policies.json'));

// Load the engine the way the page does: breed-profile.js, route-scope.js, then travel-engine.js.
function load(fetchImpl) {
  const window = {fetch: fetchImpl};
  const ctx = vm.createContext({window, URL, Intl, Date, Promise, Number, Object, Array, String, Boolean, JSON, Error});
  for (const file of ['breed-profile.js', 'route-scope.js', 'travel-engine.js']) vm.runInContext(read(file), ctx);
  return window.PawVagoEngine;
}
const serve = (map, calls = []) => async url => {
  calls.push(url);
  const body = Object.entries(map).find(([key]) => url.includes(key))?.[1];
  return body ? {ok: true, json: async () => body} : {ok: false, status: 404};
};
const E = load(serve({'pet-policy-snapshot': snapshot, 'rail-pet-policies': railData}));
const airlineIds = new Set(snapshot.airlines.map(a => a.id));

test('Train never returns airline results', () => {
  const ctx = E.context({mode: 'rail', from: 'FR', to: 'DE'});
  const result = E.operators('rail', ctx, {policy: snapshot, rail: railData});
  assert.equal(result.kind, 'rail_operator');
  assert.ok(result.items.length > 0);
  assert.ok(result.items.every(op => !airlineIds.has(op.id) && op.countries), 'rail list holds only rail operators');
  const ids = result.items.map(op => op.id);
  assert.ok(ids.includes('sncf') && ids.includes('db'), ids.join());
  assert.equal(ids[0], 'sncf', 'departure-country operator first');
});

test('Air lists only airlines with a verified flight, never the whole database', () => {
  const none = E.operators('air', E.context({mode: 'air', from: 'FR', to: 'ES'}), {policy: snapshot, rail: railData});
  assert.equal(none.kind, 'airline');
  assert.equal(none.items.length, 0, 'no route data: no airlines');
  const route = {status: 'verified', airlines: [{iata: 'VY', name: 'Vueling', direct: true, connecting: false, itineraries: []}]};
  const result = E.operators('air', E.context({mode: 'air', from: 'FR', to: 'ES'}), {policy: snapshot, route});
  assert.deepEqual(result.items.map(a => a.id), ['VY']);
  assert.equal(result.items[0].policy.policy_status, 'reviewed');
});

test('Road, bus and ferry never borrow airline or rail data', () => {
  for (const mode of ['road', 'bus', 'ferry', 'boat', '']) {
    const result = E.operators(mode, E.context({mode, from: 'FR', to: 'ES'}), {policy: snapshot, rail: railData});
    assert.equal(result.items.length, 0, mode);
  }
  assert.equal(E.MODES.bus.supported, false);
  assert.equal(E.MODES.ferry.supported, false);
});

test('pet information is entered once and reused unchanged when the mode changes', () => {
  const pet = {species: 'Dog', breed: 'Shih Tzu', petKg: '6', carrierKg: '1.5', from: 'fr', to: 'de', date: '2027-03-10'};
  const air = E.context({...pet, mode: 'air'}), rail = E.context({...pet, mode: 'rail'}), road = E.context({...pet, mode: 'road'});
  for (const ctx of [rail, road])
    for (const key of ['species', 'breed', 'petKg', 'carrierKg', 'from', 'to', 'date', 'snub'])
      assert.deepEqual(ctx[key], air[key], key);
  assert.equal(air.species, 'dog');
  assert.equal(air.from, 'FR');
  assert.equal(air.snub, true);
  assert.equal(air.breedProfile.canonical, 'Shih Tzu');
  assert.equal(E.context({mode: 'rail', snub: true, breed: 'Labrador'}).snub, true, 'user can still mark a pet short-nosed');
  assert.equal(E.context({mode: 'plane'}).mode, '');
});

test('verification statuses: verified, needs confirmation, unavailable, outdated', () => {
  const today = '2026-12-08', source = 'https://example.org/policy';
  assert.equal(E.verification({status: 'reviewed', reviewedOn: '2026-12-01', source, today}), 'verified');
  assert.equal(E.verification({reviewedOn: '2026-12-01', source, note: 'Check size rule', today}), 'needs_confirmation');
  assert.equal(E.verification({status: 'unverified', reviewedOn: '2026-12-01', source, today}), 'unavailable');
  assert.equal(E.verification({status: 'reviewed', reviewedOn: '2026-12-01', source: 'http://insecure.example', today}), 'unavailable');
  assert.equal(E.verification({status: 'reviewed', source, today}), 'unavailable');
  assert.equal(E.verification({status: 'reviewed', reviewedOn: '2025-11-01', source, today}), 'outdated');
});

test('each dataset is fetched once per page and a failure is retried', async () => {
  const calls = [];
  const engine = load(serve({'pet-policy-snapshot': snapshot, 'rail-pet-policies': railData}, calls));
  await Promise.all([engine.policy(), engine.policy(), engine.rail(), engine.rail()]);
  assert.equal(calls.length, 2);

  let fail = true;
  const flaky = load(async url => fail ? {ok: false, status: 503} : {ok: true, json: async () => railData});
  await assert.rejects(flaky.rail());
  fail = false;
  assert.equal((await flaky.rail()).reviewed_on, railData.reviewed_on);
});

test('an invalid snapshot is rejected, then the bundled fallback is used', async () => {
  const calls = [];
  const engine = load(async url => { calls.push(url);
    return url.startsWith('/') ? {ok: true, json: async () => ({airlines: []})} : {ok: true, json: async () => snapshot}; });
  assert.equal((await engine.policy()).reviewed_on, snapshot.reviewed_on);
  assert.equal(calls.length, 2);
});

test('no planner fetches policy files directly any more', () => {
  for (const file of ['app.js', 'journey.js', 'ui-fixes.js', 'journey-ground.js']) {
    const src = read(file);
    assert.doesNotMatch(src, /fetch\(['"][^'"]*(pet-policy-snapshot|rail-pet-policies)/, file);
    assert.match(src, /PawVagoEngine/, file);
  }
  for (const page of ['index.html', 'fr/index.html']) {
    const html = read(page), at = s => html.indexOf(s);
    assert.ok(at('breed-profile.js') < at('travel-engine.js') && at('travel-engine.js') < at('app.js?') &&
      at('travel-engine.js') < at('journey-ground.js?'), page);
  }
});
