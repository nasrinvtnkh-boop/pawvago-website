// Route verification for PawVago air results (stage 1 of 2; stage 2 is the pet policy check).
//
// An airline is returned only when a live airline offer exists for the exact departure,
// destination and travel date (Duffel offer search: real flights sold for that date, with the
// operating and marketing airline of every segment). A generic airline list, the airline's
// home region or an old route table is never used as proof that a route exists.

import { allow } from './rate-limit.js';
import { loadData, resolveCity, airlineNameIndex, toOffers, searchIgnav } from './ignav.js';

export const DUFFEL_API = 'https://api.duffel.com';
export const DUFFEL_VERSION = 'v2';
export const MAX_DAYS_AHEAD = 330; // airlines publish schedules roughly 11 months ahead
export const TEST_AIRLINE = 'ZZ'; // Duffel Airways, the sandbox airline
export const NO_ROUTE_MESSAGE = 'No verified airline connection found for this route and travel date.';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const clean = value => String(value ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();
// Letters that do not decompose (ø, æ, ß, ł, ı…) are spelled out, so "Tromso" finds "Tromsø".
const LETTERS = {'ø': 'o', 'æ': 'ae', 'œ': 'oe', 'ß': 'ss', 'ł': 'l', 'đ': 'd', 'ı': 'i', 'þ': 'th', 'å': 'a'};
const fold = value => clean(value).toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[øæœßłđıþå]/g, c => LETTERS[c]);

export function validateQuery(q, today = new Date().toISOString().slice(0, 10)) {
  const fromCity = clean(q.fromCity).split(',')[0].trim(), toCity = clean(q.toCity).split(',')[0].trim();
  const fromCountry = clean(q.fromCountry).toUpperCase(), toCountry = clean(q.toCountry).toUpperCase();
  const date = clean(q.date);
  if (!fromCity || !toCity || fromCity.length > 80 || toCity.length > 80) return {error: 'Departure and destination cities are required.'};
  if (!/^[A-Z]{2}$/.test(fromCountry) || !/^[A-Z]{2}$/.test(toCountry)) return {error: 'Country codes must be two letters.'};
  if (!ISO_DATE.test(date) || Number.isNaN(Date.parse(date + 'T00:00:00Z'))) return {error: 'Travel date must be YYYY-MM-DD.'};
  const days = (Date.parse(date + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000;
  if (days < 0) return {error: 'Travel date is in the past.', code: 'past_date'};
  if (days > MAX_DAYS_AHEAD) return {error: 'Airlines have not published flights this far ahead yet.', code: 'too_far'};
  return {value: {fromCity, fromCountry, toCity, toCountry, date}};
}

async function duffel(path, {token, fetcher, method = 'GET', body, timeout = 25000}) {
  const response = await fetcher(DUFFEL_API + path, {
    method,
    headers: {Authorization: 'Bearer ' + token, 'Duffel-Version': DUFFEL_VERSION, Accept: 'application/json',
      ...(body ? {'Content-Type': 'application/json'} : {})},
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeout)
  });
  if (!response.ok) throw Object.assign(new Error('Duffel ' + response.status), {status: response.status});
  return response.json();
}

/* Step 1: the exact airports. A metropolitan city code (PAR, LON, NYC) covers all its airports;
   otherwise the airport itself (NTE, EVN, LYS). Only places in the selected country count. */
export function pickPlace(places, city, country) {
  const want = fold(city);
  const inCountry = (places || []).filter(p => p?.iata_country_code === country && /^[A-Z]{3}$/.test(p.iata_code || ''));
  const named = p => [p.name, p.city_name, p.city?.name].filter(Boolean).some(n => fold(n).split('/').map(s => s.trim()).includes(want));
  const cityHit = inCountry.find(p => p.type === 'city' && named(p));
  if (cityHit) return {code: cityHit.iata_code, kind: 'city', name: cityHit.name,
    airports: (cityHit.airports || []).map(a => a.iata_code).filter(Boolean)};
  const airportHit = inCountry.find(p => p.type === 'airport' && named(p));
  if (airportHit?.iata_city_code) return {code: airportHit.iata_city_code, kind: 'city', name: airportHit.city_name || airportHit.name, airports: [airportHit.iata_code]};
  if (airportHit) return {code: airportHit.iata_code, kind: 'airport', name: airportHit.name, airports: [airportHit.iata_code]};
  return null;
}

export const isoMinutes = value => {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?$/.exec(String(value || ''));
  return m && (m[1] || m[2] || m[3]) ? (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) : null;
};

const carrier = c => c?.iata_code ? {iata: c.iata_code, name: clean(c.name)} : null;

/* Steps 3-4: real itineraries for the date, grouped by OPERATING airline (the airline that
   physically carries the pet). Codeshares are flagged; marketing-only airlines are not listed
   as operators of a flight they do not fly. */
export function summarizeOffers(offers, {limitPerAirline = 3} = {}) {
  const itineraries = new Map();
  for (const offer of offers || []) {
    const segments = offer?.slices?.[0]?.segments;
    if (!Array.isArray(segments) || !segments.length) continue;
    const segs = segments.map(s => {
      const operating = carrier(s.operating_carrier) || carrier(s.marketing_carrier);
      const marketing = carrier(s.marketing_carrier) || operating;
      return {
        from: s.origin?.iata_code, to: s.destination?.iata_code,
        departing_at: s.departing_at, arriving_at: s.arriving_at,
        // The seller's flight number is only reused when the seller also flies the plane.
        operating, operating_flight: s.operating_carrier_flight_number || (operating && marketing && operating.iata === marketing.iata ? s.marketing_carrier_flight_number : '') || '',
        marketing, marketing_flight: s.marketing_carrier_flight_number || '',
        codeshare: Boolean(operating && marketing && operating.iata !== marketing.iata),
        technical_stops: Array.isArray(s.stops) ? s.stops.map(x => x?.airport?.iata_code).filter(Boolean) : []
      };
    });
    if (segs.some(s => !s.operating || !s.from || !s.to)) continue;
    const key = segs.map(s => s.operating.iata + s.operating_flight + '@' + s.departing_at).join('|');
    if (itineraries.has(key)) continue;
    // Times are local to each airport, so total time comes from the offer's own ISO 8601 duration.
    itineraries.set(key, {
      type: segs.length === 1 ? 'direct' : 'connecting',
      connections: segs.slice(0, -1).map(s => s.to),
      // Landing at one airport and leaving from another (CDG -> ORY): the traveller must cross the city with the pet.
      airport_changes: segs.slice(0, -1).map((s, i) => s.to !== segs[i + 1].from ? {arrive: s.to, depart: segs[i + 1].from} : null).filter(Boolean),
      duration_min: isoMinutes(offer.slices[0].duration),
      segments: segs
    });
  }
  const byAirline = new Map();
  for (const it of itineraries.values()) {
    const operators = [...new Set(it.segments.map(s => s.operating.iata))];
    for (const code of operators) {
      const seg = it.segments.find(s => s.operating.iata === code);
      const entry = byAirline.get(code) || {iata: code, name: seg.operating.name, direct: false, connecting: false, itineraries: []};
      if (it.type === 'direct') entry.direct = true; else entry.connecting = true;
      const others = operators.filter(c => c !== code);
      entry.itineraries.push({...it, other_operators: others,
        other_operator_names: others.map(c => it.segments.find(s => s.operating.iata === c).operating.name || c)});
      byAirline.set(code, entry);
    }
  }
  return [...byAirline.values()].map(entry => ({...entry,
    itineraries: entry.itineraries.sort((a, b) => (a.type === b.type ? 0 : a.type === 'direct' ? -1 : 1) || (a.duration_min ?? 1e9) - (b.duration_min ?? 1e9)).slice(0, limitPerAirline)
  })).sort((a, b) => Number(b.direct) - Number(a.direct) || a.name.localeCompare(b.name));
}

/* Full sequence (steps 1-4). Stage 2 (pet rules) runs in the browser on the returned airlines. */
/* Ignav (preferred when IGNAV_API_KEY is set): live fares for the date, up to one connection. */
export async function verifyRouteIgnav(query, {key, fetcher = fetch, now = new Date(), data = loadData()} = {}) {
  const checked_at = now.toISOString();
  const base = {checked_at, source: 'Ignav live flight fares', source_url: 'https://ignav.com/docs/one-way'};
  const v = validateQuery(query, checked_at.slice(0, 10));
  if (v.error) return {...base, status: 'invalid', code: v.code || 'invalid', message: v.error, airlines: []};
  const q = v.value;
  if (!key) return {...base, status: 'not_configured', message: NO_ROUTE_MESSAGE, airlines: [], query: q};
  const from = resolveCity(data.airports, q.fromCity, q.fromCountry), to = resolveCity(data.airports, q.toCity, q.toCountry);
  if (!from || !to) return {...base, status: 'no_airport', message: NO_ROUTE_MESSAGE, airlines: [], query: q,
    detail: !from ? 'No airport found for the departure city.' : 'No airport found for the destination city.'};
  const origin = {code: from.codes.join('/'), airports: from.airports}, destination = {code: to.codes.join('/'), airports: to.airports};
  if (from.airports.some(a => to.airports.includes(a))) return {...base, status: 'no_connection', message: NO_ROUTE_MESSAGE, airlines: [], query: q, origin, destination};
  // At most two searches: metro to metro, or the first two airport pairs.
  const pairs = from.codes.flatMap(a => to.codes.map(b => [a, b])).slice(0, 2);
  const codeForName = airlineNameIndex(data.policy);
  const offers = [];
  for (const [a, b] of pairs) offers.push(...toOffers(await searchIgnav({origin: a, destination: b, date: q.date, market: q.fromCountry}, {key, fetcher}), codeForName));
  const airlines = summarizeOffers(offers);
  return {...base, status: airlines.length ? 'verified' : 'no_connection', message: airlines.length ? '' : NO_ROUTE_MESSAGE,
    query: q, origin, destination, airlines};
}

export async function verifyRoute(query, {token, fetcher = fetch, now = new Date()} = {}) {
  const checked_at = now.toISOString();
  const base = {checked_at, source: 'Duffel live airline offers', source_url: 'https://duffel.com/docs/api/offer-requests'};
  const v = validateQuery(query, checked_at.slice(0, 10));
  if (v.error) return {...base, status: 'invalid', code: v.code || 'invalid', message: v.error, airlines: []};
  const q = v.value;
  if (!token) return {...base, status: 'not_configured', message: NO_ROUTE_MESSAGE, airlines: [], query: q};
  // A Duffel TEST token returns simulated flights (including the fictional "Duffel Airways", ZZ).
  // Simulated flights are never shown as a verified route.
  if (/^duffel_test_/.test(token)) return {...base, status: 'not_configured', code: 'test_token', message: NO_ROUTE_MESSAGE, airlines: [], query: q};

  const places = async (city, country) => (await duffel('/places/suggestions?' + new URLSearchParams({query: city}), {token, fetcher, timeout: 8000}))?.data;
  const [fromPlaces, toPlaces] = await Promise.all([places(q.fromCity, q.fromCountry), places(q.toCity, q.toCountry)]);
  const origin = pickPlace(fromPlaces, q.fromCity, q.fromCountry), destination = pickPlace(toPlaces, q.toCity, q.toCountry);
  if (!origin || !destination) return {...base, status: 'no_airport', message: NO_ROUTE_MESSAGE, airlines: [], query: q,
    origin, destination, detail: !origin ? 'No airport found for the departure city.' : 'No airport found for the destination city.'};
  if (origin.code === destination.code) return {...base, status: 'no_connection', message: NO_ROUTE_MESSAGE, airlines: [], query: q, origin, destination};

  const search = await duffel('/air/offer_requests?return_offers=true&supplier_timeout=15000', {token, fetcher, method: 'POST', timeout: 28000,
    body: {data: {slices: [{origin: origin.code, destination: destination.code, departure_date: q.date}],
      passengers: [{type: 'adult'}], max_connections: 1, cabin_class: 'economy'}}});
  const offers = search?.data?.offers || [];
  // Second guard: Duffel marks sandbox responses with live_mode=false, and its test airline is ZZ.
  const simulated = offers.some(o => o?.live_mode === false || (o?.slices || []).some(sl => (sl?.segments || []).some(sg =>
    [sg?.operating_carrier?.iata_code, sg?.marketing_carrier?.iata_code].includes(TEST_AIRLINE))));
  if (simulated) return {...base, status: 'not_configured', code: 'test_data', message: NO_ROUTE_MESSAGE, airlines: [], query: q};
  const airlines = summarizeOffers(offers);
  return {...base, status: airlines.length ? 'verified' : 'no_connection', message: airlines.length ? '' : NO_ROUTE_MESSAGE,
    query: q, origin, destination, airlines};
}

/* HTTP handler. Served as /api/flight-routes, rewritten to /api/route?action=flights so the
   site stays within the Vercel Hobby limit of 12 functions.
   GET ?fromCity=Paris&fromCountry=FR&toCity=Yerevan&toCountry=AM&date=2027-03-10
   Needs DUFFEL_ACCESS_TOKEN; without it the answer is status "not_configured" and no airline. */
export async function flightRoutesHandler(req, res, env = process.env) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const q = req.query || {};
  const query = { fromCity: q.fromCity, fromCountry: q.fromCountry, toCity: q.toCity, toCountry: q.toCountry, date: q.date };
  // Provider: Ignav when its key is set, otherwise Duffel.
  const ignavKey = env.IGNAV_API_KEY, token = env.DUFFEL_ACCESS_TOKEN;
  if ((ignavKey || token) && !(await allow(req, res, 'flight-routes', { perIp: 20, globalPerDay: 1500 }))) return;
  try {
    const result = ignavKey ? await verifyRouteIgnav(query, { key: ignavKey }) : await verifyRoute(query, { token });
    // Same route and date: cache for an hour, so repeated checks do not repeat the airline search.
    res.setHeader('Cache-Control', result.status === 'verified' || result.status === 'no_connection'
      ? 'public, s-maxage=3600, stale-while-revalidate=600' : 'no-store');
    return res.status(result.status === 'invalid' ? 400 : 200).json(result);
  } catch (error) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ status: 'unavailable', message: NO_ROUTE_MESSAGE, detail: 'The flight data service did not answer.',
      providerStatus: error?.status || null, airlines: [], checked_at: new Date().toISOString() });
  }
}
