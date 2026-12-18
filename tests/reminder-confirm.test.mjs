// Smart Timeline confirmation email: who gets it, and when the endpoint refuses.
import test from 'node:test';
import assert from 'node:assert/strict';
import {buildConfirmationEmail, reminderConfirmHandler} from '../lib/reminder-confirm.js';

const TRIP = '11111111-1111-4111-8111-111111111111', TOKEN = '22222222-2222-4222-8222-222222222222';
const res = () => { const r = {code: 0, body: null, headers: {}}; return Object.assign(r, {
  setHeader: (k, v) => { r.headers[k] = v; }, status: c => { r.code = c; return r; }, json: b => { r.body = b; return r; } }); };
const env = {BREVO_API_KEY: 'k'}; // no rate-limit env: the limiter allows
const reply = (ok, data) => ({ok, status: ok ? 200 : 401, json: async () => data, text: async () => JSON.stringify(data)});

function fetcher(calls, {user = {id: 'u1', email: 'a@b.c'}, trip = {id: TRIP, smart_reminders: true, reminder_lang: 'fa', reminder_token: TOKEN,
  travel_date: '2027-01-20', destination_city: 'Vienna'}} = {}) {
  return async (url, opts = {}) => {
    calls.push({url, opts});
    if (url.endsWith('/auth/v1/user')) return reply(Boolean(user), user);
    if (url.includes('/rest/v1/trips?')) return reply(true, trip ? [trip] : []);
    if (url.includes('/rest/v1/trip_reminders?')) return reply(true, [{title: {en: 'Rabies vaccine', fa: 'واکسن هاری'}, remind_on: '2026-12-26', deadline: '2026-12-30'}]);
    if (url.includes('brevo')) return reply(true, {messageId: 'm'});
    throw new Error('unexpected ' + url);
  };
}
const req = (extra = {}) => ({method: 'POST', headers: {authorization: 'Bearer user-jwt'}, body: {tripId: TRIP}, ...extra});

test('sends one email to the signed-in member, in the trip language, with the stop link', async () => {
  const calls = [], r = res();
  await reminderConfirmHandler(req(), r, env, fetcher(calls));
  assert.equal(r.code, 200);
  const mail = JSON.parse(calls.find(c => c.url.includes('brevo')).opts.body);
  assert.deepEqual(mail.to, [{email: 'a@b.c'}]);
  assert.match(mail.subject, /Vienna/);
  assert.match(mail.textContent, /واکسن هاری/);
  assert.match(mail.headers['List-Unsubscribe'], new RegExp(TOKEN));
  assert.ok(calls.filter(c => !c.url.includes('brevo')).every(c => c.opts.headers.Authorization === 'Bearer user-jwt'), 'reads with the member’s own session');
});

test('refuses without a session, a valid trip id, POST, or when reminders are off', async () => {
  for (const [request, code] of [[req({headers: {}}), 400], [req({body: {tripId: 'x'}}), 400], [req({method: 'GET'}), 405]]) {
    const r = res(); await reminderConfirmHandler(request, r, env, fetcher([])); assert.equal(r.code, code);
  }
  let r = res(); await reminderConfirmHandler(req(), r, env, fetcher([], {user: null})); assert.equal(r.code, 401);
  r = res(); await reminderConfirmHandler(req(), r, env, fetcher([], {trip: null})); assert.equal(r.code, 404);
  const calls = []; r = res();
  await reminderConfirmHandler(req(), r, env, fetcher(calls, {trip: {id: TRIP, smart_reminders: false, reminder_token: TOKEN}}));
  assert.equal(r.code, 409); assert.ok(!calls.some(c => c.url.includes('brevo')), 'no email when reminders are off');
});

test('email lists each reminder date; English fallback', () => {
  const m = buildConfirmationEmail({trip: {reminder_lang: 'xx', destination: 'Rome', travel_date: '2027-02-01', reminder_token: TOKEN},
    reminders: [{title: {en: 'Vet health letter'}, remind_on: '2027-01-29', deadline: '2027-01-31'}]});
  assert.equal(m.lang, 'en'); assert.match(m.text, /Email on 29 January 2027: Vet health letter/); assert.match(m.html, /unsubscribe\?r=/);
});
