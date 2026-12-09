/* PawVago travel engine: the ONE shared core behind every planner (homepage journey
   checker, dashboard, rail/road views).

   - One loader per policy dataset (fetched once per page, validated, shared).
   - One trip context: pet + route + date + transport mode, entered once and reused.
   - One operator lookup per mode. Each mode only ever returns its own operator type,
     so a rail trip can never receive airline results.
   - One verification framework for every policy shown to users.

   Transport rules live in the reviewed data files (data/*.json) with their official
   sources; this module never invents or edits a rule. */
(function (root) {
  'use strict';

  const MODES = Object.freeze({
    air:   Object.freeze({id: 'air',   operatorKind: 'airline',        supported: true}),
    rail:  Object.freeze({id: 'rail',  operatorKind: 'rail_operator',  supported: true}),
    road:  Object.freeze({id: 'road',  operatorKind: null,             supported: true}),
    bus:   Object.freeze({id: 'bus',   operatorKind: 'bus_operator',   supported: false}),
    ferry: Object.freeze({id: 'ferry', operatorKind: 'ferry_operator', supported: false})
  });
  const modeOf = value => Object.prototype.hasOwnProperty.call(MODES, value) ? value : '';

  const isHttps = value => { try { return new URL(String(value)).protocol === 'https:'; } catch (_) { return false; } };

  /* ---------- Data loading: one validated request per dataset per page ---------- */
  const SNAPSHOT_URLS = ['/data/pet-policy-snapshot.json',
    'https://raw.githubusercontent.com/nasrinvtnkh-boop/pawvago-website/main/data/pet-policy-snapshot.json'];
  const RAIL_URLS = ['/data/rail-pet-policies.json'];

  const validSnapshot = d => Array.isArray(d?.airlines) && Array.isArray(d?.countries) &&
    d.airlines.length > 0 && d.countries.length > 0 && Boolean(d.reviewed_on) && Boolean(d.official_sources?.eu);
  const validRail = d => Array.isArray(d?.operators) && Boolean(d.reviewed_on);

  async function loadFirst(urls, valid, label) {
    let lastError = null;
    for (const url of urls) {
      try {
        const response = await root.fetch(url, {cache: 'no-store'});
        if (!response.ok) throw new Error(label + ' HTTP ' + response.status);
        const data = await response.json();
        if (!valid(data)) throw new Error(label + ' invalid');
        return data;
      } catch (error) { lastError = error; }
    }
    throw lastError || new Error(label + ' unavailable');
  }

  const cache = {};
  // A failed load is not cached, so the next caller retries instead of reusing the failure.
  const once = (key, urls, valid, label) => cache[key] || (cache[key] =
    loadFirst(urls, valid, label).catch(error => { delete cache[key]; throw error; }));
  const policy = () => once('policy', SNAPSHOT_URLS, validSnapshot, 'Policy snapshot');
  const rail = () => once('rail', RAIL_URLS, validRail, 'Rail policies');

  /* ---------- Verification framework (Phase 12) ---------- */
  // A reviewed rule older than this is shown as outdated until it is reviewed again.
  const MAX_POLICY_AGE_DAYS = 365;
  const VERIFICATION = Object.freeze(['verified', 'needs_confirmation', 'unavailable', 'outdated']);

  function verification({status, reviewedOn, source, note, today} = {}) {
    if (!isHttps(source) || status === 'unverified' || !reviewedOn) return 'unavailable';
    const reviewed = Date.parse(reviewedOn);
    const now = today ? Date.parse(today) : Date.now();
    if (!Number.isFinite(reviewed)) return 'unavailable';
    if ((now - reviewed) / 86400000 > MAX_POLICY_AGE_DAYS) return 'outdated';
    if (note) return 'needs_confirmation';
    return status === 'reviewed' || status === 'ceased_operations' || status == null ? 'verified' : 'needs_confirmation';
  }

  /* ---------- Operators: each mode returns only its own operator type ---------- */
  function airlines(data, {includeCeased = false} = {}) {
    const allowed = includeCeased ? ['reviewed', 'ceased_operations'] : ['reviewed'];
    return (data?.airlines || []).filter(a => allowed.includes(a.policy_status) && Boolean(a.reviewed_on) && isHttps(a.source));
  }

  function railOperators(data, from, to) {
    return (data?.operators || [])
      .filter(op => Array.isArray(op.countries) && (op.countries.includes(from) || op.countries.includes(to)))
      .sort((a, b) => (a.countries.includes(from) ? 0 : 1) - (b.countries.includes(from) ? 0 : 1));
  }

  /* ---------- Distances ----------
     Flight: great-circle (haversine, mean Earth radius 6371.0088 km) between airport coordinates
     from OurAirports (data/airports.json). Never a road or rail distance, never invented. */
  const validAirports = d => Array.isArray(d?.airports) && d.airports.length > 1000 && Array.isArray(d.fields);
  const airportData = () => once('airports', ['/data/airports.json'], validAirports, 'Airports');
  const EARTH_KM = 6371.0088;
  function greatCircleKm(a, b) {
    const rad = x => x * Math.PI / 180;
    const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
  }
  const LETTERS = {'ø': 'o', 'æ': 'ae', 'œ': 'oe', 'ß': 'ss', 'ł': 'l', 'đ': 'd', 'ı': 'i', 'å': 'a'};
  const words = v => ' ' + String(v || '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[øæœßłđıå]/g, c => LETTERS[c]).replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  const airportIndexes = new WeakMap();
  function airportIndex(data) {
    if (!airportIndexes.has(data)) airportIndexes.set(data, new Map(data.airports.map(r =>
      [r[0], {iata: r[0], name: r[1], city: r[2], country: r[3], lat: r[4], lon: r[5], size: r[6]}])));
    return airportIndexes.get(data);
  }
  // Airports serving a city: same country, city name in the airport's town or name; large airports first.
  function airportsForCity(data, city, country) {
    const want = words(String(city || '').split(',')[0]);
    if (want.trim().length < 2 || !/^[A-Z]{2}$/.test(String(country || ''))) return [];
    const hits = [...airportIndex(data).values()].filter(a => a.country === country &&
      (words(a.city).includes(want) || words(a.name).includes(want)));
    const large = hits.filter(a => a.size === 'L');
    return large.length ? large : hits;
  }
  /* flightDistance(airports, {fromCity, from, toCity, to}, route) ->
       {status, from:[airports], to:[airports], direct:{min_km, max_km}|null,
        itineraries:[{airline, type, segments:[{from, to, km|null}], total_km|null, duration_min}]} */
  function flightDistance(data, q = {}, route = null) {
    const from = airportsForCity(data, q.fromCity, q.from), to = airportsForCity(data, q.toCity, q.to);
    const out = {status: from.length && to.length ? 'ok' : 'no_airport', from, to, direct: null, itineraries: [],
      source: data.source, source_url: data.source_url};
    if (out.status === 'ok') {
      const all = from.flatMap(a => to.map(b => greatCircleKm(a, b)));
      out.direct = {min_km: Math.round(Math.min(...all)), max_km: Math.round(Math.max(...all))};
    }
    if (route?.status === 'verified') {
      const index = airportIndex(data), seen = new Set();
      for (const airline of route.airlines || []) for (const it of airline.itineraries || []) {
        const key = it.segments.map(sg => sg.operating.iata + sg.operating_flight + sg.departing_at).join('|');
        if (seen.has(key)) continue;
        seen.add(key);
        const segments = it.segments.map(sg => {
          const a = index.get(sg.from), b = index.get(sg.to);
          return {from: sg.from, to: sg.to, airline: sg.operating.iata, km: a && b ? Math.round(greatCircleKm(a, b)) : null};
        });
        out.itineraries.push({airline: airline.iata, type: it.type, segments, duration_min: it.duration_min ?? null,
          // A total is only given when every segment's airports are known.
          total_km: segments.every(sg => sg.km != null) ? segments.reduce((t, sg) => t + sg.km, 0) : null});
      }
    }
    return out;
  }

  /* ---------- Air stage 1: which airlines really fly this route on this date ----------
     Live airline offers via /api/flight-routes (Duffel). Nothing else (home region, a generic
     airline list, old route tables) counts as proof that an airline serves a route. */
  const NO_ROUTE_MESSAGE = 'No verified airline connection found for this route and travel date.';
  const routeCache = new Map();
  function flightRoutes(q = {}) {
    const params = new URLSearchParams({fromCity: q.fromCity || '', fromCountry: q.fromCountry || '',
      toCity: q.toCity || '', toCountry: q.toCountry || '', date: q.date || ''});
    const key = params.toString();
    if (!routeCache.has(key)) routeCache.set(key, root.fetch('/api/flight-routes?' + key, {headers: {Accept: 'application/json'}})
      .then(r => r.json().catch(() => ({})))
      .then(body => (body && Array.isArray(body.airlines) ? body : {status: 'unavailable', airlines: [], message: NO_ROUTE_MESSAGE}))
      .catch(() => ({status: 'unavailable', airlines: [], message: NO_ROUTE_MESSAGE}))
      .then(body => { if (body.status === 'unavailable') routeCache.delete(key); return body; }));
    return routeCache.get(key);
  }

  /* operators(mode, ctx, {policy, rail, route}) -> {mode, kind, supported, items}
     Items carry their own verification status and official source. */
  function operators(mode, ctx = {}, data = {}) {
    const m = MODES[modeOf(mode)];
    if (!m) return {mode: '', kind: null, supported: false, items: []};
    const result = {mode: m.id, kind: m.operatorKind, supported: m.supported, items: []};
    if (m.id === 'air') {
      // Stage 1 decides WHICH airlines appear: only operating airlines with a verified flight.
      // Stage 2 attaches each one's reviewed pet policy, or marks it "not verified".
      const route = data.route;
      const reviewed = new Map(airlines(data.policy, {includeCeased: Boolean(ctx.includeCeased)}).map(a => [a.id, a]));
      result.route = route ? {status: route.status, checked_at: route.checked_at, source: route.source, message: route.message || ''} : null;
      result.items = route?.status === 'verified' ? route.airlines.map(r => {
        const policy = reviewed.get(r.iata) || null;
        return {id: r.iata, name: policy?.name || r.name, route: r, policy,
          routeVerification: 'verified',
          verification: policy ? verification({status: policy.policy_status, reviewedOn: policy.reviewed_on, source: policy.source, today: ctx.today}) : 'unavailable'};
      }) : [];
    } else if (m.id === 'rail') {
      result.items = railOperators(data.rail, ctx.from, ctx.to).map(op => ({...op,
        verification: verification({reviewedOn: op.reviewed_on || data.rail?.reviewed_on, source: op.source, note: op.verification_note, today: ctx.today})}));
    }
    // road: no operator. bus / ferry: no reviewed operator data yet -> empty, never another mode's data.
    return result;
  }

  /* ---------- One trip context, built once and reused by every mode ---------- */
  function context(input = {}) {
    const breeds = root.PawVagoBreeds;
    const species = breeds ? breeds.speciesOf(input.species) : String(input.species || '').toLowerCase();
    const profile = breeds ? breeds.classify(species, input.breed) :
      {species, breedKnown: Boolean(String(input.breed || '').trim()), brachycephalic: false, canonical: null, risks: []};
    const num = value => { const n = Number(value); return Number.isFinite(n) && n > 0 ? n : 0; };
    return Object.freeze({
      mode: modeOf(input.mode),
      species,
      breed: String(input.breed || '').trim(),
      breedProfile: profile,
      // The user can always mark a pet short-nosed; the classifier can only add, never remove it.
      snub: Boolean(input.snub) || profile.brachycephalic,
      petKg: num(input.petKg),
      carrierKg: num(input.carrierKg),
      dims: Array.isArray(input.dims) && input.dims.length === 3 && input.dims.every(n => Number(n) > 0) ? input.dims.map(Number) : null,
      from: String(input.from || '').toUpperCase(),
      to: String(input.to || '').toUpperCase(),
      fromName: input.fromName || input.from || '',
      toName: input.toName || input.to || '',
      originCity: String(input.originCity || '').trim(),
      destCity: String(input.destCity || '').trim(),
      date: input.date || '',
      today: input.today || ''
    });
  }

  const api = Object.freeze({MODES, modeOf, policy, rail, context, operators, airlines, railOperators, flightRoutes, NO_ROUTE_MESSAGE, airportData, greatCircleKm, airportsForCity, flightDistance,
    verification, VERIFICATION, MAX_POLICY_AGE_DAYS, _reset: () => { delete cache.policy; delete cache.rail; delete cache.airports; routeCache.clear(); }});
  root.PawVagoEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
