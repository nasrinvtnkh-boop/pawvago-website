// Ignav flight search as the route source for PawVago air results (stage 1).
// Live one-way fares for the exact date: an airline is listed only when Ignav returns a flight
// it operates on this route. Ignav gives the operating airline by NAME only, so names are matched
// to the reviewed airline list; an unmatched operator keeps its name and gets no pet policy.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import engine from '../travel-engine.js';

export const IGNAV_API = 'https://ignav.com/api';

// Official IATA metropolitan-area codes for cities with several airports (Ignav accepts them).
const METRO = {
  'FR:paris': 'PAR', 'GB:london': 'LON', 'US:new york': 'NYC', 'US:washington': 'WAS', 'US:chicago': 'CHI',
  'US:houston': 'HOU', 'US:detroit': 'DTT', 'CA:toronto': 'YTO', 'CA:montreal': 'YMQ', 'IT:milan': 'MIL',
  'IT:rome': 'ROM', 'SE:stockholm': 'STO', 'RU:moscow': 'MOW', 'JP:tokyo': 'TYO', 'JP:osaka': 'OSA',
  'KR:seoul': 'SEL', 'CN:beijing': 'BJS', 'CN:shanghai': 'SHA', 'AR:buenos aires': 'BUE', 'BR:rio de janeiro': 'RIO',
  'BR:sao paulo': 'SAO', 'TR:istanbul': 'IST', 'TH:bangkok': 'BKK', 'ID:jakarta': 'JKT', 'RO:bucharest': 'BUH', 'IS:reykjavik': 'REK'
};

const fold = v => String(v || '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
const GENERIC = /\b(airlines?|airways|air lines|aviation|company|group|s ?a|ltd|inc|plc)\b/g;
const core = v => fold(v).replace(GENERIC, ' ').replace(/\s+/g, ' ').trim();

let dataCache = null;
export function loadData(root = process.cwd()) {
  if (!dataCache) {
    const read = f => JSON.parse(readFileSync(join(root, 'data', f), 'utf8'));
    dataCache = { airports: read('airports.json'), policy: read('pet-policy-snapshot.json') };
  }
  return dataCache;
}

/* City -> the code to search: a metro code when the city has several airports and one exists,
   otherwise its airports (largest first). Uses the same airport matching as the browser engine. */
export function resolveCity(airports, city, country) {
  const list = engine.airportsForCity(airports, city, country);
  if (!list.length) return null;
  const metro = METRO[country + ':' + fold(String(city).split(',')[0])];
  if (list.length > 1 && metro) return { codes: [metro], airports: list.map(a => a.iata), kind: 'city' };
  return { codes: list.map(a => a.iata).slice(0, 2), airports: list.map(a => a.iata), kind: list.length > 1 ? 'airports' : 'airport' };
}

// Operating airline name -> reviewed IATA code, by exact name or listed alias (generic words ignored).
// A longer legal name of the SELLING airline also counts ("KLM Royal Dutch Airlines" sold as KL = KLM).
export function airlineNameIndex(policy) {
  const index = new Map(), names = new Map();
  for (const a of policy?.airlines || []) {
    names.set(a.id, [a.name, ...(a.search_aliases || [])].map(fold).filter(Boolean));
    for (const n of [a.name, ...(a.search_aliases || [])]) for (const key of [fold(n), core(n)]) if (key && !index.has(key)) index.set(key, a.id);
  }
  const lookup = (name, marketingCode) => index.get(fold(name)) || index.get(core(name)) ||
    ((names.get(marketingCode) || []).some(n => n.length > 1 && (fold(name) + ' ').startsWith(n + ' ')) ? marketingCode : null);
  // Reverse: IATA code -> airline name, so the seller is shown by name (Ignav gives only its code).
  const byCode = new Map((policy?.airlines || []).filter(a => a.id && a.name).map(a => [a.id, a.name]));
  lookup.nameOf = code => byCode.get(code) || null;
  return lookup;
}

const iso = min => Number.isFinite(min) ? 'PT' + Math.floor(min / 60) + 'H' + (min % 60) + 'M' : null;

/* Ignav itineraries -> the offer shape summarizeOffers() reads (Duffel-like). */
export function toOffers(body, codeForName) {
  return (body?.itineraries || []).map(it => {
    const out = it?.outbound;
    const segs = out?.segments || [];
    // Ignav's itinerary-level carrier name is usable only when one airline sells every segment.
    const soleSeller = new Set(segs.map(s => s.marketing_carrier_code)).size === 1 && typeof out?.carrier === 'string' &&
      !/^[A-Z0-9]{2}$/.test(out.carrier.trim()) ? out.carrier.trim() : null;
    const nameOf = code => codeForName.nameOf?.(code) || soleSeller || code;
    const segments = segs.map(s => {
      const marketing = { iata_code: s.marketing_carrier_code, name: nameOf(s.marketing_carrier_code) };
      let operating = marketing, opNo = s.flight_number;
      if (s.operating_carrier_name) {
        const code = codeForName(s.operating_carrier_name, s.marketing_carrier_code);
        // Same airline as the seller: keep its flight number. Another airline: its own number is not given.
        if (code && code === s.marketing_carrier_code) operating = { iata_code: code, name: s.operating_carrier_name };
        else { operating = { iata_code: code || 'OP:' + core(s.operating_carrier_name), name: s.operating_carrier_name }; opNo = ''; }
      }
      return {
        origin: { iata_code: s.departure_airport }, destination: { iata_code: s.arrival_airport },
        departing_at: s.departure_time_local, arriving_at: s.arrival_time_local,
        marketing_carrier: marketing, marketing_carrier_flight_number: String(s.flight_number || ''),
        operating_carrier: operating, operating_carrier_flight_number: String(opNo || ''), stops: []
      };
    });
    return { slices: [{ duration: iso(out?.duration_minutes), segments }] };
  });
}

export async function searchIgnav({ origin, destination, date, market }, { key, fetcher = fetch, timeout = 20000 }) {
  const response = await fetcher(IGNAV_API + '/fares/one-way', {
    method: 'POST',
    headers: { 'X-Api-Key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ origin, destination, departure_date: date, max_stops: 1, adults: 1, cabin_class: 'economy',
      ...(/^[A-Z]{2}$/.test(market || '') ? { market } : {}) }),
    signal: AbortSignal.timeout(timeout)
  });
  if (!response.ok) throw Object.assign(new Error('Ignav ' + response.status), { status: response.status });
  return response.json();
}
