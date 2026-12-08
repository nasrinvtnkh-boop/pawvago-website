// One checklist for every transport mode, saved per trip.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';

const require = createRequire(import.meta.url);
const K = require('../trip-checklist.js');
const C = require('../compliance-engine.js');
const P = JSON.parse(readFileSync(new URL('../data/pet-policy-snapshot.json', import.meta.url)));
const compliance = C.requirements({from: 'FR', to: 'IE', species: 'dog', date: '2027-03-10'}, P, {today: '2026-12-08'});
const MODES = ['air', 'rail', 'road', 'bus', 'ferry'];

test('the universal list has the 16 required items and is identical for all five modes', () => {
  assert.equal(K.UNIVERSAL.length, 16);
  const universal = mode => K.build({mode, compliance}).filter(i => i.section === 'equipment').map(i => i.key).join();
  for (const mode of MODES) assert.equal(universal(mode), universal('air'), mode);
});

test('only the transport-specific items change with the mode', () => {
  for (const mode of MODES) {
    const transport = K.build({mode, compliance}).filter(i => i.section === 'transport');
    assert.ok(transport.length >= 1, mode);
    assert.ok(transport.every(i => i.key.startsWith('mode:' + mode + ':')), mode);
  }
  assert.equal(K.build({mode: '', compliance}).filter(i => i.section === 'transport').length, 0);
});

test('mandatory documents are separate from recommended equipment', () => {
  const items = K.build({mode: 'road', compliance});
  const docs = items.filter(i => i.section === 'documents');
  assert.deepEqual(docs.map(i => i.key), ['doc:microchip', 'doc:rabies', 'doc:eu-passport', 'doc:tapeworm']);
  assert.ok(docs.every(i => i.mandatory));
  assert.ok(items.filter(i => i.section !== 'documents').every(i => !i.mandatory));
  assert.equal(docs.find(i => i.key === 'doc:rabies').due, '2027-02-17');
});

test('completion percentage and mandatory count', () => {
  const items = K.build({mode: 'air', compliance});
  const done = new Set(['doc:microchip', 'doc:rabies', 'eq:leash']);
  const p = K.progress(items, done);
  assert.equal(p.total, items.length);
  assert.equal(p.done, 3);
  assert.equal(p.percent, Math.round(300 / items.length));
  assert.deepEqual([p.mandatoryDone, p.mandatoryTotal], [2, 4]);
  assert.equal(K.progress([], new Set()).percent, 0);
});

test('item keys are stable, so saved ticks survive a mode change and a reload', () => {
  const a = K.build({mode: 'air', compliance}).map(i => i.key);
  const b = K.build({mode: 'rail', compliance}).map(i => i.key);
  const shared = a.filter(k => !k.startsWith('mode:'));
  assert.deepEqual(shared, b.filter(k => !k.startsWith('mode:')));
  assert.equal(new Set(a).size, a.length, 'no duplicate keys');
});

test('saving writes one row per trip and item (upsert on trip_id,item_key)', async () => {
  const calls = [];
  const client = {from(table) { return {
    upsert(row, opts) { calls.push({table, row, opts}); return Promise.resolve({error: null}); },
    select() { return this; }, eq() { return Promise.resolve({data: [
      {item_key: 'eq:leash', status: 'done', task_type: 'equipment'},
      {item_key: 'custom:1', title: 'Muzzle', status: 'todo', task_type: 'custom'}], error: null}); }
  }; }};
  const st = K.store(client, 'user-1', 'trip-1');
  const loaded = await st.load();
  assert.deepEqual([...loaded.done], ['eq:leash']);
  assert.deepEqual(loaded.custom.map(c => c.title), ['Muzzle']);
  const rabies = K.build({mode: 'air', compliance}).find(i => i.key === 'doc:rabies');
  await st.set(rabies, true);
  assert.equal(calls[0].table, 'trip_tasks');
  assert.deepEqual(calls[0].opts, {onConflict: 'trip_id,item_key'});
  assert.equal(calls[0].row.status, 'done');
  assert.equal(calls[0].row.task_type, 'document');
  assert.equal(calls[0].row.mandatory, true);
  assert.equal(calls[0].row.due_date, '2027-02-17');
});

test('migration matches what the checklist writes', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261208_stage3_trip_checklist.sql', import.meta.url), 'utf8');
  assert.match(sql, /unique \(trip_id, item_key\)/);
  assert.match(sql, /task_type in \('document', 'equipment', 'transport', 'custom'\)/);
  assert.match(sql, /t\.user_id = auth\.uid\(\)/, 'tasks can only point at the user’s own trip');
});
