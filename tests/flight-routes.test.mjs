// Airline route filtering: stage 1 (verified flight on the exact route and date) is separate from
// stage 2 (pet policy). Uses SYNTHETIC Duffel-shaped fixtures to test the logic; see fixtures file.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {validateQuery, pickPlace, summarizeOffers, verifyRoute, isoMinutes, NO_ROUTE_MESSAGE, MAX_DAYS_AHEAD} from '../lib/flight-routes.js';
import {PLACES, OFFERS, duffelFetcher} from './fixtures/duffel-shaped.mjs';

const now = new Date('2026-12-09T08:00:00Z');
const run = (fromCity, fromCountry, toCity, toCountry, date = '2027-03-10', calls = []) =>
  verifyRoute({fromCity, fromCountry, toCity, toCountry, date}, {token: 'test', fetcher: duffelFetcher(calls), now});
const codes = r => r.airlines.map(a => a.iata).sort();

const snapshot = JSON.parse(readFileSync(new URL('../data/pet-policy-snapshot.json', import.meta.url)));
function engine() {
  const window = {fetch: async () => ({ok: false})};
  const ctx = vm.createContext({window, URL, URLSearchParams, Intl, Date, Promise, Number, Object, Array, String, Boolean, JSON, Error, Map, Set});
  for (const f of ['breed-profile.js', 'route-scope.js', 'travel-engine.js']) vm.runInContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'), ctx);
  return window.PawVagoEngine;
}
const E = engine();

test('step 1: exact airports, in the selected country only', () => {
  assert.deepEqual(pickPlace(PLACES.paris, 'Paris', 'FR'), {code: 'PAR', kind: 'city', name: 'Paris', airports: ['CDG', 'ORY', 'BVA']});
  assert.equal(pickPlace(PLACES.paris, 'Paris', 'US').code, 'PRX', 'Paris, Texas is not Paris, France');
  assert.equal(pickPlace(PLACES.london, 'London', 'GB').code, 'LON');
  assert.equal(pickPlace(PLACES.london, 'London', 'CA').code, 'YXU');
  assert.equal(pickPlace(PLACES.nantes, 'Nantes', 'FR').code, 'NTE');
  assert.equal(pickPlace(PLACES.yerevan, 'Yerevan', 'AM').code, 'EVN');
  assert.equal(pickPlace(PLACES.lyon, 'Lyon', 'FR').code, 'LYS');
  assert.equal(pickPlace(PLACES['new york'], 'New York', 'US').code, 'NYC');
  assert.equal(pickPlace(PLACES.yerevan, 'Yerevan', 'FR'), null);
});

test('travel date is checked: no past dates, nothing beyond published schedules', () => {
  const q = {fromCity: 'Paris', fromCountry: 'FR', toCity: 'Yerevan', toCountry: 'AM'};
  assert.equal(validateQuery({...q, date: '2026-12-01'}, '2026-12-09').code, 'past_date');
  assert.equal(validateQuery({...q, date: '2028-06-01'}, '2026-12-09').code, 'too_far');
  assert.ok(validateQuery({...q, date: '2026-12-09'}, '2026-12-09').value);
  assert.ok(validateQuery({...q, fromCountry: 'France', date: '2027-01-01'}, '2026-12-09').error);
  assert.ok(MAX_DAYS_AHEAD <= 365);
});

test('Paris → Yerevan: only airlines with a flight that day; direct and connecting', async () => {
  const calls = [];
  const r = await run('Paris', 'FR', 'Yerevan', 'AM', '2027-03-10', calls);
  assert.equal(r.status, 'verified');
  assert.deepEqual(codes(r), ['A9', 'AF']);
  const af = r.airlines.find(a => a.iata === 'AF'), a9 = r.airlines.find(a => a.iata === 'A9');
  assert.equal(af.direct, true);
  assert.equal(af.itineraries.length, 1, 'duplicate fares for one flight are merged');
  assert.equal(a9.connecting, true);
  assert.deepEqual(a9.itineraries[0].connections, ['TBS']);
  const body = JSON.parse(calls.find(c => c.url.includes('offer_requests')).init.body).data;
  assert.deepEqual(body.slices, [{origin: 'PAR', destination: 'EVN', departure_date: '2027-03-10'}]);
  assert.equal(body.max_connections, 1);
  assert.ok(r.checked_at && r.source && r.source_url.startsWith('https://'));
});

test('Nantes → London: a connecting itinerary lists each operating airline and the connection airport', async () => {
  const r = await run('Nantes', 'FR', 'London', 'GB');
  assert.deepEqual(codes(r), ['AF']);
  const it = r.airlines[0].itineraries[0];
  assert.equal(it.type, 'connecting');
  assert.deepEqual(it.segments.map(s => s.from + '-' + s.to + ':' + s.operating.iata), ['NTE-CDG:AF', 'CDG-LHR:AF']);
});

test('Paris → New York: codeshare shows the operating airline, not the seller', async () => {
  const r = await run('Paris', 'FR', 'New York', 'US');
  assert.deepEqual(codes(r), ['AF', 'DL', 'KL']);
  const dl = r.airlines.find(a => a.iata === 'DL').itineraries[0].segments[0];
  assert.equal(dl.codeshare, true);
  assert.equal(dl.marketing.iata, 'AF');
  assert.equal(dl.operating.iata, 'DL');
  const af = r.airlines.find(a => a.iata === 'AF');
  assert.ok(af.itineraries.every(it => it.segments.every(s => s.operating.iata === 'AF')), 'AF is listed only for flights it operates');
});

test('Lyon → Istanbul: both Istanbul airports count, nothing else is added', async () => {
  const r = await run('Lyon', 'FR', 'Istanbul', 'TR');
  assert.deepEqual(codes(r), ['PC', 'TK']);
});

test('no flight on the route: the fixed message and no airlines at all', async () => {
  const r = await run('Tromso', 'NO', 'Saint-Pierre', 'PM');
  assert.equal(r.status, 'no_connection');
  assert.equal(r.message, NO_ROUTE_MESSAGE);
  assert.equal(r.airlines.length, 0);
});

test('without the API key nothing is claimed', async () => {
  const r = await verifyRoute({fromCity: 'Paris', fromCountry: 'FR', toCity: 'Yerevan', toCountry: 'AM', date: '2027-03-10'}, {token: '', now});
  assert.equal(r.status, 'not_configured');
  assert.equal(r.airlines.length, 0);
  assert.equal(r.message, NO_ROUTE_MESSAGE);
});

test('provider failure is an error, never a list', async () => {
  await assert.rejects(verifyRoute({fromCity: 'Paris', fromCountry: 'FR', toCity: 'Yerevan', toCountry: 'AM', date: '2027-03-10'},
    {token: 't', now, fetcher: async () => ({ok: false, status: 500, json: async () => ({})})}));
});

test('stage 2: the airline database never adds airlines; route airlines without a reviewed policy say so', async () => {
  const route = await run('Paris', 'FR', 'New York', 'US');
  route.airlines.push({iata: 'ZZ', name: 'Example Regional Air', direct: true, connecting: false, itineraries: []});
  const items = E.operators('air', {from: 'FR', to: 'US'}, {policy: snapshot, route}).items;
  assert.deepEqual(items.map(i => i.id).sort(), ['AF', 'DL', 'KL', 'ZZ']);
  assert.ok(items.filter(i => i.id !== 'ZZ').every(i => i.policy && i.routeVerification === 'verified'));
  const zz = items.find(i => i.id === 'ZZ');
  assert.equal(zz.policy, null);
  assert.equal(zz.verification, 'unavailable');
  for (const status of ['not_configured', 'no_connection', 'unavailable', 'invalid'])
    assert.equal(E.operators('air', {}, {policy: snapshot, route: {status, airlines: []}}).items.length, 0, status);
  assert.equal(E.operators('air', {}, {policy: snapshot}).items.length, 0, 'no route data, no airlines');
});

test('the planners no longer filter airlines by continent', () => {
  for (const f of ['journey.js', 'app.js', 'travel-engine.js']) {
    const src = readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /PawVagoRouteScope\??\.scope\(/, f);
  }
  const journey = readFileSync(new URL('../journey.js', import.meta.url), 'utf8');
  assert.match(journey, /PawVagoEngine\.flightRoutes\(/);
  assert.doesNotMatch(journey, /filtered by departure and destination continents/);
});

test('API: /api/flight-routes is served by the existing route function', async () => {
  const v = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.ok(v.rewrites.some(r => r.source === '/api/flight-routes' && r.destination === '/api/route?action=flights'));
  const {default: route} = await import('../api/route.js');
  const r = {headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }};
  const saved = process.env.DUFFEL_ACCESS_TOKEN; delete process.env.DUFFEL_ACCESS_TOKEN;
  await route({method: 'GET', headers: {}, query: {action: 'flights', fromCity: 'Paris', fromCountry: 'FR', toCity: 'Yerevan', toCountry: 'AM', date: '2099-01-01'}}, r);
  if (saved) process.env.DUFFEL_ACCESS_TOKEN = saved;
  assert.ok(Array.isArray(r.body.airlines) && r.body.airlines.length === 0);
});

test('API handler: GET only, and no key means no airlines', async () => {
  const {flightRoutesHandler: handler} = await import('../lib/flight-routes.js');
  const res = () => { const r = {headers: {}, code: 0, body: null};
    r.setHeader = (k, v) => { r.headers[k] = v; }; r.status = c => { r.code = c; return r; }; r.json = b => { r.body = b; return r; }; return r; };
  const post = res(); await handler({method: 'POST', query: {}, headers: {}}, post);
  assert.equal(post.code, 405);
  const saved = process.env.DUFFEL_ACCESS_TOKEN; delete process.env.DUFFEL_ACCESS_TOKEN;
  const get = res();
  await handler({method: 'GET', headers: {}, query: {fromCity: 'Paris', fromCountry: 'FR', toCity: 'Yerevan', toCountry: 'AM', date: '2099-01-01'}}, get);
  assert.equal(get.body.airlines.length, 0);
  if (saved) process.env.DUFFEL_ACCESS_TOKEN = saved;
});

test('durations come from the offer, not from local clock times in different zones', () => {
  assert.equal(isoMinutes('PT8H25M'), 505);
  assert.equal(isoMinutes('P1DT2H'), 1560);
  assert.equal(isoMinutes(''), null);
  const [it] = summarizeOffers([{slices: [{duration: 'PT8H25M', segments: OFFERS['PAR-NYC'][0].slices[0].segments}]}])[0].itineraries;
  assert.equal(it.duration_min, 505);
});

test('Duffel test mode is never shown as a verified route', async () => {
  const q = {fromCity: 'Paris', fromCountry: 'FR', toCity: 'Yerevan', toCountry: 'AM', date: '2027-03-10'};
  const calls = [];
  const byToken = await verifyRoute(q, {token: 'duffel_test_abc', fetcher: duffelFetcher(calls), now});
  assert.equal(byToken.status, 'not_configured');
  assert.equal(byToken.code, 'test_token');
  assert.equal(byToken.airlines.length, 0);
  assert.equal(calls.length, 0, 'a test token is not even used');

  // Real sandbox shape seen on 2026-12-09: Duffel Airways (ZZ) next to real-looking airlines.
  const sandbox = async (url, init) => new URL(url).pathname === '/air/offer_requests'
    ? {ok: true, json: async () => ({data: {offers: [
        {live_mode: false, slices: [{segments: [{origin: {iata_code: 'BVA'}, destination: {iata_code: 'EVN'}, departing_at: '2027-03-10T06:58:00', arriving_at: '2027-03-10T15:08:00',
          operating_carrier: {iata_code: 'ZZ', name: 'Duffel Airways'}, marketing_carrier: {iata_code: 'ZZ', name: 'Duffel Airways'}, operating_carrier_flight_number: '5179'}]}]},
        ...OFFERS['PAR-EVN']]}})}
    : duffelFetcher()(url, init);
  const byData = await verifyRoute(q, {token: 'duffel_live_x', fetcher: sandbox, now});
  assert.equal(byData.status, 'not_configured');
  assert.equal(byData.code, 'test_data');
  assert.equal(byData.airlines.length, 0);
});
