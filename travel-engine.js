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

  /* operators(mode, ctx, {policy, rail}) -> {mode, kind, supported, items}
     Items carry their own verification status and official source. */
  function operators(mode, ctx = {}, data = {}) {
    const m = MODES[modeOf(mode)];
    if (!m) return {mode: '', kind: null, supported: false, items: []};
    const result = {mode: m.id, kind: m.operatorKind, supported: m.supported, items: []};
    if (m.id === 'air') {
      const list = airlines(data.policy, {includeCeased: Boolean(ctx.includeCeased)});
      const scope = root.PawVagoRouteScope?.scope(list, ctx.from, ctx.to);
      result.items = (scope?.filtered ? scope.airlines : list).map(a => ({...a,
        verification: verification({status: a.policy_status, reviewedOn: a.reviewed_on, source: a.source, today: ctx.today})}));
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

  const api = Object.freeze({MODES, modeOf, policy, rail, context, operators, airlines, railOperators,
    verification, VERIFICATION, MAX_POLICY_AGE_DAYS, _reset: () => { delete cache.policy; delete cache.rail; }});
  root.PawVagoEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
