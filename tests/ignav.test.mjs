// Ignav as the route source. Fixtures are SYNTHETIC, in Ignav's documented response shape
// (https://ignav.com/docs/one-way); they test PawVago's logic, not real schedules.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveCity, airlineNameIndex, toOffers, loadData} from '../lib/ignav.js';
import {verifyRouteIgnav, flightRoutesHandler, NO_ROUTE_MESSAGE} from '../lib/flight-routes.js';

const data = loadData();
const now = new Date('2026-12-09T12:00:00Z');
const seg = (from, to, dep, arr, mkt, no, op) => ({departure_airport: from, arrival_airport: to, departure_time_local: dep, arrival_time_local: arr,
  marketing_carrier_code: mkt, flight_number: no, ...(op ? {operating_carrier_name: op} : {}), duration_minutes: 60});
const it = (min, ...segments) => ({price: {amount: 100, currency: 'EUR'}, outbound: {duration_minutes: min, segments}});
const ANSWERS = {
  'PAR-EVN': {itineraries: [it(310, seg('CDG', 'EVN', '2027-03-10T10:05:00', '2027-03-10T16:15:00', 'AF', '1060')),
    it(465, seg('ORY', 'SAW', '2027-03-10T15:45:00', '2027-03-10T21:15:00', 'PC', '1136'), seg('SAW', 'EVN', '2027-03-10T23:30:00', '2027-03-11T02:30:00', 'PC', '550'))]},
  'PAR-NYC': {itineraries: [it(505, seg('CDG', 'JFK', '2027-03-10T13:30:00', '2027-03-10T15:55:00', 'AF', '3636', 'Delta Air Lines')),
    it(500, seg('CDG', 'JFK', '2027-03-10T10:30:00', '2027-03-10T12:55:00', 'AF', '6', 'Air France')),
    it(620, seg('CDG', 'AMS', '2027-03-10T07:10:00', '2027-03-10T08:35:00', 'KL', '1224', 'KLM Royal Dutch Airlines'), seg('AMS', 'JFK', '2027-03-10T10:20:00', '2027-03-10T12:30:00', 'KL', '641'))]},
  'NTE-LON': {itineraries: [it(140, seg('NTE', 'LGW', '2027-03-10T09:00:00', '2027-03-10T09:20:00', 'U2', '8270', 'Chalair Aviation'))]},
  'LYS-IST': {itineraries: []}
};
function ignav(calls = []) {
  return async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body);
    return {ok: true, json: async () => ANSWERS[body.origin + '-' + body.destination] || {itineraries: []}};
  };
}
const run = (fromCity, fromCountry, toCity, toCountry, calls) =>
  verifyRouteIgnav({fromCity, fromCountry, toCity, toCountry, date: '2027-03-10'}, {key: 'k', fetcher: ignav(calls), now, data});
const ids = r => r.airlines.map(a => a.iata).sort().join();

test('cities with several airports use the official metro code; others their airport', () => {
  assert.deepEqual(resolveCity(data.airports, 'Paris', 'FR').codes, ['PAR']);
  assert.deepEqual(resolveCity(data.airports, 'London', 'GB').codes, ['LON']);
  assert.deepEqual(resolveCity(data.airports, 'New York', 'US').codes, ['NYC']);
  assert.deepEqual(resolveCity(data.airports, 'Yerevan', 'AM').codes, ['EVN']);
  assert.equal(resolveCity(data.airports, 'Paris', 'US'), null);
});

test('operating airline names map to reviewed airlines only', () => {
  const code = airlineNameIndex(data.policy);
  assert.equal(code('Air France', 'KL'), 'AF');
  assert.equal(code('KLM Royal Dutch Airlines', 'KL'), 'KL');
  assert.equal(code('KLM Royal Dutch Airlines', 'AF'), null, 'a longer name only counts for the selling airline');
  assert.equal(code('Unknown Regional', 'AF'), null);
});

test('Paris → Yerevan: request is exact, airlines come only from the answer', async () => {
  const calls = [];
  const r = await run('Paris', 'FR', 'Yerevan', 'AM', calls);
  assert.equal(r.status, 'verified');
  assert.equal(ids(r), 'AF,PC');
  assert.deepEqual(calls[0], {origin: 'PAR', destination: 'EVN', departure_date: '2027-03-10', max_stops: 1, adults: 1, cabin_class: 'economy', market: 'FR'});
  const pc = r.airlines.find(a => a.iata === 'PC').itineraries[0];
  assert.deepEqual(pc.connections, ['SAW']);
  assert.equal(pc.duration_min, 465);
});

test('Paris → New York: codeshare shows the airline that flies; KLM legal name is matched', async () => {
  const r = await run('Paris', 'FR', 'New York', 'US');
  assert.equal(ids(r), 'AF,DL,KL');
  const dl = r.airlines.find(a => a.iata === 'DL').itineraries[0].segments[0];
  assert.equal(dl.codeshare, true);
  assert.equal(dl.marketing.iata, 'AF');
  assert.equal(dl.operating_flight, '', 'the operator’s own flight number is not invented');
});

test('Nantes → London: an operator not in the reviewed list keeps its name and gets no pet policy', async () => {
  const r = await run('Nantes', 'FR', 'London', 'GB');
  assert.equal(r.airlines.length, 1);
  assert.match(r.airlines[0].iata, /^OP:/);
  assert.equal(r.airlines[0].name, 'Chalair Aviation');
});

test('Lyon → Istanbul with no flight in the answer: the fixed message, no airlines', async () => {
  const r = await run('Lyon', 'FR', 'Istanbul', 'TR');
  assert.equal(r.status, 'no_connection');
  assert.equal(r.message, NO_ROUTE_MESSAGE);
  assert.equal(r.airlines.length, 0);
});

test('handler uses Ignav when its key is set and never lists airlines without one', async () => {
  const res = () => ({headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }});
  const q = {fromCity: 'Paris', fromCountry: 'FR', toCity: 'Yerevan', toCountry: 'AM', date: '2099-01-01'};
  const none = res(); await flightRoutesHandler({method: 'GET', headers: {}, query: q}, none, {});
  assert.equal(none.body.airlines.length, 0);
  const withKey = res(); await flightRoutesHandler({method: 'GET', headers: {}, query: q}, withKey, {IGNAV_API_KEY: 'k'});
  assert.equal(withKey.body.source, 'Ignav live flight fares');
  assert.equal(withKey.body.status, 'invalid', '2099 is beyond published schedules');
});

test('the route function ships the data files it reads', () => {
  const v = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.match(v.functions['api/route.js'].includeFiles, /data\/airports\.json/);
  assert.match(v.functions['api/route.js'].includeFiles, /pet-policy-snapshot\.json/);
});

test('seller shown by airline name, not bare code', () => {
  const code = airlineNameIndex(data.policy);
  const offers = toOffers({itineraries: [{outbound: {carrier: 'AF', duration_minutes: 280, segments: [
    {marketing_carrier_code: 'AF', flight_number: '1060', departure_airport: 'CDG', arrival_airport: 'EVN',
     departure_time_local: '2027-01-15T12:35:00', arrival_time_local: '2027-01-15T20:15:00'}]}}]}, code);
  const seg = offers[0].slices[0].segments[0];
  assert.equal(seg.marketing_carrier.name, data.policy.airlines.find(a => a.id === 'AF').name);
  assert.equal(seg.operating_carrier.iata_code, 'AF');
  const unknown = toOffers({itineraries: [{outbound: {carrier: 'Some Air', segments: [
    {marketing_carrier_code: 'Q9', flight_number: '1', departure_airport: 'AAA', arrival_airport: 'BBB'}]}}]}, code);
  assert.equal(unknown[0].slices[0].segments[0].marketing_carrier.name, 'Some Air');
});

test('airport change (CDG → ORY) is flagged, operator names replace pseudo codes', async () => {
  const {summarizeOffers} = await import('../lib/flight-routes.js');
  const seg = (o, d, mk, op, n) => ({origin: {iata_code: o}, destination: {iata_code: d}, departing_at: '2027-01-15T06:00:00', arriving_at: '2027-01-15T07:00:00',
    marketing_carrier: {iata_code: mk, name: mk}, marketing_carrier_flight_number: n, operating_carrier: op, operating_carrier_flight_number: '', stops: []});
  const out = summarizeOffers([{slices: [{duration: 'PT9H', segments: [
    seg('BES', 'CDG', 'AF', {iata_code: 'OP:hop', name: 'HOP!'}, '7523'), seg('ORY', 'BIA', 'AF', {iata_code: 'XK', name: 'Air Corsica'}, '4466')]}]}]);
  const xk = out.find(a => a.iata === 'XK').itineraries[0];
  assert.deepEqual(xk.airport_changes, [{arrive: 'CDG', depart: 'ORY'}]);
  assert.deepEqual(xk.other_operator_names, ['HOP!']);
});

test('short operator name MEA maps to Middle East Airlines', () => {
  const code = airlineNameIndex(data.policy);
  assert.equal(code('MEA', 'ME'), 'ME');
});

test('HOP! maps to Air France; Discover Airlines is a reviewed airline', () => {
  const code = airlineNameIndex(data.policy);
  assert.equal(code('HOP!', 'AF'), 'AF');
  assert.equal(code('Discover Airlines', 'LH'), '4Y');
  const d4y = data.policy.airlines.find(a => a.id === '4Y');
  assert.equal(d4y.cabin_max_kg, 8);
  assert.ok(d4y.sources.every(s => s.startsWith('https://www.discover-airlines.com/')));
});
