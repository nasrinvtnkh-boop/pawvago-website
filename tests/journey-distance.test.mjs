// Distances per transport mode: road (driving route), rail (along railway lines), flight (great circle
// between verified airports). Each mode uses its own method; nothing is invented when data is missing.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {summarizeTransit, rankStations} from '../lib/rail-route.js';
import {OFFERS} from './fixtures/duffel-shaped.mjs';
import {summarizeOffers} from '../lib/flight-routes.js';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const airports = JSON.parse(read('data/airports.json'));
const window = {};
vm.runInContext(read('travel-engine.js'), vm.createContext({window, URL, URLSearchParams, Intl, Math, Date, Promise, Number, Object, Array, String, Boolean, JSON, Error, Map, Set, WeakMap}));
const E = window.PawVagoEngine;
const at = code => { const r = airports.airports.find(a => a[0] === code); return {lat: r[4], lon: r[5]}; };

test('airport data is the verified OurAirports set, with provenance', () => {
  assert.match(airports.source, /OurAirports/);
  assert.match(airports.source_url, /^https:\/\//);
  assert.ok(airports.airports.length > 3000);
  assert.equal(new Set(airports.airports.map(a => a[0])).size, airports.airports.length, 'IATA codes are unique');
});

test('great-circle distance matches known airport pairs', () => {
  const near = (km, ref, pct) => assert.ok(Math.abs(km - ref) / ref < pct, km + ' vs ' + ref);
  near(E.greatCircleKm(at('CDG'), at('JFK')), 5837, 0.005);  // published CDG-JFK great-circle distance
  near(E.greatCircleKm(at('LHR'), at('JFK')), 5555, 0.005);
  assert.equal(Math.round(E.greatCircleKm(at('CDG'), at('CDG'))), 0);
});

test('cities resolve to their own airports only', () => {
  const codes = (city, cc) => [...E.airportsForCity(airports, city, cc).map(a => a.iata)].sort().join();
  assert.equal(codes('Paris', 'FR'), 'CDG,ORY');
  assert.equal(codes('Yerevan', 'AM'), 'EVN');
  assert.equal(codes('New York', 'US'), 'JFK,LGA');
  assert.equal(codes('Lyon', 'FR'), 'LYS');
  assert.equal(codes('Marseille', 'FR'), 'MRS');
  assert.equal(codes('Paris', 'US'), '', 'Paris, Texas has no scheduled airport in the data');
  assert.equal(codes('', 'FR'), '');
});

test('Paris → Yerevan and Paris → New York: direct distance range over the city airports', () => {
  const evn = E.flightDistance(airports, {fromCity: 'Paris', from: 'FR', toCity: 'Yerevan', to: 'AM'});
  assert.equal(evn.status, 'ok');
  assert.ok(evn.direct.min_km > 3350 && evn.direct.max_km < 3480, JSON.stringify(evn.direct));
  const nyc = E.flightDistance(airports, {fromCity: 'Paris', from: 'FR', toCity: 'New York', to: 'US'});
  assert.ok(nyc.direct.min_km > 5780 && nyc.direct.max_km < 5900, JSON.stringify(nyc.direct));
  assert.equal(nyc.itineraries.length, 0, 'no flown distance without verified flights');
});

test('connecting flights: each segment and the total, only from verified itineraries', () => {
  const route = {status: 'verified', airlines: summarizeOffers(OFFERS['PAR-EVN'])};
  const d = E.flightDistance(airports, {fromCity: 'Paris', from: 'FR', toCity: 'Yerevan', to: 'AM'}, route);
  const via = d.itineraries.find(it => it.type === 'connecting');
  assert.deepEqual(via.segments.map(s => s.from + '-' + s.to), ['CDG-TBS', 'TBS-EVN']);
  assert.equal(via.total_km, via.segments[0].km + via.segments[1].km);
  assert.ok(via.total_km > d.direct.max_km, 'a connection flies further than the direct distance');
  const direct = d.itineraries.find(it => it.type === 'direct');
  assert.equal(direct.total_km, Math.round(E.greatCircleKm(at('CDG'), at('EVN'))));

  const unknown = {status: 'verified', airlines: [{iata: 'ZZ', itineraries: [{type: 'connecting', duration_min: 300, segments: [
    {from: 'CDG', to: 'QQQ', operating: {iata: 'ZZ'}, operating_flight: '1', departing_at: 'x'},
    {from: 'QQQ', to: 'EVN', operating: {iata: 'ZZ'}, operating_flight: '2', departing_at: 'y'}]}]}]};
  const u = E.flightDistance(airports, {fromCity: 'Paris', from: 'FR', toCity: 'Yerevan', to: 'AM'}, unknown);
  assert.equal(u.itineraries[0].total_km, null, 'unknown airport: no total is made up');
  assert.equal(E.flightDistance(airports, {fromCity: 'Paris', from: 'US', toCity: 'Yerevan', to: 'AM'}).direct, null);
});

// Real Geoapify approximated_transit answer for Nantes station → Paris-Montparnasse (2026-12-09), trimmed.
const NANTES_PARIS = {distance: 351153, time: 11250, legs: [{steps: [
  {distance: 12, time: 10, instruction: {text: 'Walk east on the walkway.'}},
  {distance: 9, time: 8, instruction: {text: 'Enter the Nantes Station.'}},
  {distance: 350732, time: 10879, instruction: {text: 'Take the TGV 310 toward TGV 310 : Paris -- Le Croisic. (4 stops)'}},
  {distance: 38, time: 34, instruction: {text: 'Exit the Gare Montparnasse Station.'}}]}]};

test('rail: only train legs count, measured along the line', () => {
  const r = summarizeTransit(NANTES_PARIS);
  assert.equal(r.kind, 'rail');
  assert.equal(r.rail_distance_m, 350732);
  assert.equal(r.transfers, 0);
  assert.deepEqual(r.rides.map(x => [x.line, x.stops, x.rail]), [['TGV 310', 4, true]]);
  const mixed = summarizeTransit({distance: 5e5, time: 2e4, legs: [{steps: [
    {distance: 4e5, time: 1e4, instruction: {text: 'Take the TER 858000 toward Marseille. (6 stops)'}},
    {distance: 9e4, time: 9e3, instruction: {text: 'Take the Bus 22 toward Aix. (12 stops)'}}]}]});
  assert.equal(mixed.kind, 'mixed');
  assert.equal(mixed.rail_distance_m, 4e5, 'the bus leg is not counted as rail');
  assert.equal(mixed.transfers, 0, 'a bus after the train is not a train change');
  assert.equal(summarizeTransit({distance: 1e4, time: 900, legs: [{steps: [{distance: 1e4, time: 900, instruction: {text: 'Take the Line 4 toward Center.'}}]}]}).kind, 'other');
  // Real Lyon answer: city bus C3 heading for a railway station is still a bus.
  assert.equal(summarizeTransit({distance: 2200, time: 634, legs: [{steps: [{distance: 2200, time: 634, instruction: {text: 'Take the C3 toward Gare Part-Dieu Villette SNCF train station. (5 stops)'}}]}]}).kind, 'other');
  assert.equal(summarizeTransit({distance: 10, time: 5, legs: [{steps: [{distance: 10, time: 5, instruction: {text: 'Walk north.'}}]}]}).kind, 'none');
});

test('API: profile "transit" asks Geoapify for public transport and never returns a road distance', async () => {
  const {default: route} = await import('../api/route.js');
  const res = () => ({headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; }});
  const saved = {key: process.env.GEOAPIFY_API_KEY, fetch: globalThis.fetch};
  const asked = [];
  process.env.GEOAPIFY_API_KEY = 'test';
  const station = (name, lon, lat) => ({properties: {name, lon, lat}});
  globalThis.fetch = async url => { asked.push(String(url));
    if (String(url).includes('/v2/places')) return {ok: true, status: 200, json: async () => ({features: String(url).includes('-1.54')
      ? [station('Nantes', -1.542, 47.2176)] : [station('Gare Montparnasse', 2.3203, 48.8412)]})};
    return {ok: true, status: 200, json: async () => ({features: [{properties: NANTES_PARIS}]})}; };
  try {
    const r = res();
    await route({method: 'GET', headers: {}, query: {start: '-1.542,47.2176', end: '2.3203,48.8412', profile: 'transit'}}, r);
    assert.equal(r.code, 200);
    assert.equal(r.body.rail.rail_distance_m, 350732);
    assert.equal(r.body.summary, undefined, 'no driving summary in a rail answer');
    assert.ok(asked.filter(u => u.includes('/v2/places')).every(u => /categories=public_transport\.train/.test(u)), 'stations are railway stations');
    assert.match(asked.find(u => u.includes('/v1/routing')), /mode=approximated_transit/);
    assert.deepEqual([r.body.rail.from_station, r.body.rail.to_station], ['Nantes', 'Gare Montparnasse']);
    globalThis.fetch = async url => String(url).includes('/v2/places')
      ? {ok: true, status: 200, json: async () => ({features: [station('X', 1, 1)]})}
      : {ok: false, status: 400, json: async () => ({message: 'No path could be found for input'})};
    const none = res();
    await route({method: 'GET', headers: {}, query: {start: '-1.542,47.2176', end: '2.3203,48.8412', profile: 'transit'}}, none);
    assert.equal(none.body.rail, null);
    delete process.env.GEOAPIFY_API_KEY;
    const off = res();
    await route({method: 'GET', headers: {}, query: {start: '-1.542,47.2176', end: '2.3203,48.8412', profile: 'transit'}}, off);
    assert.equal(off.code, 503);
  } finally {
    if (saved.key) process.env.GEOAPIFY_API_KEY = saved.key; else delete process.env.GEOAPIFY_API_KEY;
    globalThis.fetch = saved.fetch;
  }
});

test('each mode shows its own distance type', () => {
  const ground = read('journey-ground.js');
  assert.match(ground, /profile: "transit"/, 'rail asks for the rail profile');
  assert.match(ground, /"Rail distance"/);
  assert.match(ground, /"Road distance"/);
  assert.match(ground, /Direct distance \(great circle\)/);
  assert.doesNotMatch(read('journey.js'), /function flightDistanceHtml/, 'one flight renderer, shared');
  assert.match(read('app.js'), /PawVagoGround\?\.flightDistanceHtml\(flightDistanceResult\)/);
});

test('station choice: main railway stations, never metro or funicular', () => {
  const raw = (name, tags, lon = 1, lat = 1) => ({name, lon, lat, datasource: {raw: tags}});
  const ranked = rankStations([
    raw('Minimes - Théâtres romains', {railway: 'station', station: 'funicular'}),
    raw('Colbert', {railway: 'station', station: 'subway'}),
    raw('Jean Macé', {railway: 'halt', train: 'yes'}),
    raw('Lyon Part-Dieu', {railway: 'station', train: 'yes', uic_ref: '8772319'})
  ]).map(s => s.name);
  assert.deepEqual(ranked, ['Lyon Part-Dieu', 'Jean Macé']);
});
