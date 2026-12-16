// Smart Timeline: dated reminders worked back from the travel date and the route rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';

const require = createRequire(import.meta.url);
const C = require('../compliance-engine.js');
const S = require('../smart-timeline.js');
const P = JSON.parse(readFileSync(new URL('../data/pet-policy-snapshot.json', import.meta.url)));
const TODAY = '2026-12-10';
const plan = (from, to, species, date, today = TODAY) =>
  S.steps({travelDate: date, compliance: C.requirements({from, to, species, date, mode: 'air'}, P, {today}), today});
const step = (s, key) => s.find(x => x.key === key);

test('France to Spain: rabies vaccine 25 days before, vet letter 3 days before, packing 1 day before', () => {
  const s = plan('FR', 'ES', 'dog', '2027-03-01');
  assert.equal(step(s, 'doc:rabies').remind_on, '2027-02-04');
  assert.equal(step(s, 'doc:rabies').deadline, '2027-02-08');
  assert.equal(step(s, 'vet-letter').remind_on, '2027-02-26');
  assert.equal(step(s, 'packing').remind_on, '2027-02-28');
  assert.equal(step(s, 'vaccines'), undefined, 'the rabies rule already covers vaccines');
  assert.deepEqual(s.map(x => x.remind_on), s.map(x => x.remind_on).slice().sort(), 'chronological');
  for (const x of s) for (const l of ['en', 'fr', 'fa']) assert.ok(x.title[l] && x.detail[l], `${x.key} ${l}`);
});

test('a route that needs an antibody test gets that reminder months ahead, and the official certificate window', () => {
  const s = plan('IR', 'FR', 'dog', '2027-06-15');
  const titre = step(s, 'doc:rabies-titre');
  assert.equal(titre.deadline, '2027-03-07');
  assert.equal(titre.remind_on, '2027-02-21');
  assert.match(titre.detail.en, /If a new EU rabies titre is needed/);
  assert.match(titre.detail.fr, /Si un nouveau titrage est nécessaire/);
  const cert = step(s, 'doc:eu-health-certificate');
  assert.equal(cert.remind_on, '2027-06-03', 'two days before the 10-day window opens');
  assert.equal(step(s, 'vet-letter'), undefined, 'the official certificate replaces the vet letter');
});

test('a route without dated rules still gets the vaccines check, vet letter and packing', () => {
  const s = S.steps({travelDate: '2027-04-30', compliance: null, today: TODAY});
  assert.deepEqual(s.map(x => [x.key, x.remind_on]), [['vaccines', '2027-04-05'], ['vet-letter', '2027-04-27'], ['packing', '2027-04-29']]);
});

test('a trip booked late: reminders that are still useful move to today, missed deadlines are dropped', () => {
  const s = plan('FR', 'ES', 'cat', '2026-12-20');
  assert.equal(step(s, 'doc:rabies'), undefined, 'the 21-day deadline (29 Nov) has passed');
  assert.equal(step(s, 'vet-letter').remind_on, '2026-12-17');
  assert.ok(s.every(x => x.remind_on >= TODAY && x.remind_on <= x.deadline));
  assert.deepEqual(S.steps({travelDate: '2026-12-01', today: TODAY}), [], 'a trip in the past has no reminders');
  assert.deepEqual(S.steps({travelDate: 'soon'}), []);
});

test('reminder email: one email per trip listing each step, in the member’s language, with stop link and legal footer', async () => {
  const { buildReminderEmail } = await import('../scripts/trip-reminder-email.mjs');
  const reminders = plan('FR', 'ES', 'dog', '2027-03-01').filter(x => x.remind_on === '2027-02-04');
  assert.equal(reminders.length, 2, 'microchip and rabies are due the same day');
  const trip = {destination: 'Barcelona', travel_date: '2027-03-01', reminder_token: '11111111-2222-4333-8444-555555555555'};
  const fr = buildReminderEmail({trip: {...trip, reminder_lang: 'fr'}, reminders});
  assert.equal(fr.subject, 'PawVago : 2 rappels pour votre voyage à Barcelona');
  assert.match(fr.text, /Vaccin contre la rage/);
  assert.match(fr.text, /Date limite : 8 février 2027/);
  assert.match(fr.html, /unsubscribe\?r=11111111-2222-4333-8444-555555555555/);
  assert.match(fr.text, /SIREN 133 507 962/);
  const fa = buildReminderEmail({trip: {...trip, reminder_lang: 'fa'}, reminders: reminders.slice(0, 1)});
  assert.match(fa.html, /dir="rtl"/);
  assert.match(fa.subject, /یادآوری پاواگو/);
  const en = buildReminderEmail({trip: {...trip, reminder_lang: 'xx'}, reminders});
  assert.equal(en.lang, 'en');
  assert.doesNotMatch(en.html, /<script/i);
});
