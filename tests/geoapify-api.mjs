// Mocks Geoapify responses to check that the API routes parse them correctly.
import assert from 'node:assert/strict';
process.env.GEOAPIFY_API_KEY = 'test-key';
const calls = [];
globalThis.fetch = async url => {
  const u = new URL(String(url)); calls.push(u);
  const body = u.pathname.endsWith('/routing') ? { features: [{ properties: { distance: 1054000, time: 37800 } }] }
    : u.pathname.endsWith('/autocomplete') ? { results: [{ city: 'Lyon', country_code: 'fr', state: 'Auvergne-Rhône-Alpes' }] }
    : u.pathname.endsWith('/search') && u.searchParams.get('text') === 'B&B HOTEL' ? { results: [{ name: 'B&B HOTEL Paris Porte de Bagnolet', lon: 2.40, lat: 48.86 }] }
    : u.pathname.endsWith('/search') && u.searchParams.get('text') === 'hotel ibis' ? { results: [{ name: 'ibis budget Paris', lon: 2.37, lat: 48.86 }, { name: 'Hotel Random', lon: 2.37, lat: 48.86 }] }
    : u.pathname.endsWith('/search') ? { results: [{ formatted: 'Paris, France', lon: 2.35, lat: 48.85, country: 'France', city: 'Paris' }] }
    : u.searchParams.get('categories') === 'accommodation.hotel' ? { features: [
        { geometry: { coordinates: [2.36, 48.86] }, properties: { name: 'B&B HOTEL Paris Porte de Bagnolet', datasource: { raw: {} } } },
        { geometry: { coordinates: [2.37, 48.86] }, properties: { name: 'ibis budget Paris', datasource: { raw: {} } } },
        { geometry: { coordinates: [2.38, 48.86] }, properties: { name: 'Hotel Random', datasource: { raw: {} } } }] }
    : { features: [{ geometry: { coordinates: [2.36, 48.86] }, properties: { name: 'Clinique Vétérinaire', address_line2: '1 Rue X, Paris', datasource: { raw: { osm_type: 'n', osm_id: 1 } } } }] };
  return { ok: true, status: 200, json: async () => body };
};
const run = async (mod, req) => {
  const out = {}; const res = { setHeader() {}, status(c) { out.status = c; return this; }, json(b) { out.body = b; return this; } };
  await (await import(mod)).default(req, res); return out;
};
const g = await run('../api/geocode.js', { method: 'GET', query: { text: 'Paris' } });
assert.deepEqual(g.body.results[0].coordinates, [2.35, 48.85]);
const c = await run('../api/geocode.js', { method: 'GET', query: { mode: 'city', text: 'Ly', country: 'FR' } });
assert.deepEqual(c.body.results[0], { name: 'Lyon', code: 'FR', region: 'Auvergne-Rhône-Alpes' });
assert.equal(calls.at(-1).searchParams.get('filter'), 'countrycode:fr');
const r = await run('../api/route.js', { method: 'POST', body: { start: [2.35, 48.85], end: [13.4, 52.52] } });
assert.equal(r.body.summary.distance, 1054000);
assert.equal(calls.at(-1).searchParams.get('waypoints'), '48.85,2.35|52.52,13.4');
const p = await run('../api/pet-places.js', { method: 'GET', query: { lat: '48.85', lon: '2.35' } });
assert.equal(p.body.vets[0].name, 'Clinique Vétérinaire');
assert.deepEqual(p.body.chain_hotels.map(h => h.chain).sort(), ['bb', 'ibis']);
console.log('geoapify api: ok');
