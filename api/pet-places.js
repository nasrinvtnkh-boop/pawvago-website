import { allow } from '../lib/rate-limit.js';
import { placeEvent } from '../lib/place-event.js';
// Pet services near a point from OpenStreetMap (Overpass API). Data © OpenStreetMap contributors (ODbL).
const OVERPASS = ['https://overpass.kumi.systems/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];

const km = (lat1, lon1, lat2, lon2) => {
  const r = Math.PI / 180, a = Math.sin((lat2 - lat1) * r / 2) ** 2 +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin((lon2 - lon1) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
};

async function nominatim(lat, lon) {
  const box = [lon - 0.14, lat + 0.09, lon + 0.14, lat - 0.09].map(n => n.toFixed(5)).join(',');
  const search = async amenity => {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    for (const [k, v] of Object.entries({ amenity, format: 'jsonv2', viewbox: box, bounded: '1', limit: '40', extratags: '1', addressdetails: '1' })) url.searchParams.set(k, v);
    const r = await fetch(url, { headers: { 'User-Agent': 'PawVago/1.0 (https://www.pawvago.com)', 'Accept-Language': 'en' }, signal: AbortSignal.timeout(7000) });
    if (!r.ok) throw new Error('nominatim ' + r.status);
    return r.json();
  };
  const [vets, parks] = await Promise.all([search('veterinary'), search('dog park')]);
  const map = (list, keep) => list.filter(keep).map(p => {
    const t = p.extratags || {}, a = p.address || {};
    const y = Number(p.lat), x = Number(p.lon);
    return {
      name: p.name || null, distance_km: Math.round(km(lat, lon, y, x) * 10) / 10,
      address: [[a.house_number, a.road].filter(Boolean).join(' '), a.city || a.town || a.village].filter(Boolean).join(', ') || null,
      phone: t.phone || t['contact:phone'] || null,
      website: /^https:\/\//.test(t.website || '') ? t.website : null,
      opening_hours: t.opening_hours || null,
      emergency: t.emergency === 'yes' || /24\/7/.test(t.opening_hours || ''),
      osm: `https://www.openstreetmap.org/${p.osm_type}/${p.osm_id}`
    };
  }).sort((m, n) => m.distance_km - n.distance_km);
  const v = map(vets, p => p.type === 'veterinary' || p.category === 'amenity');
  const d = map(parks, p => p.type === 'dog_park');
  return { vets: v.filter(i => i.name).slice(0, 5), vets_total: v.length, dog_parks: d.slice(0, 5), dog_parks_total: d.length };
}

// Hotel chains whose official websites state a pet policy. Reviewed 2026-12-06.
const CHAINS = [
  { id: 'bb', name: 'B&B HOTELS', match: /\bB\s?&\s?B\s+HOTEL/i, all_hotels: true,
    source: 'https://www.hotel-bb.com/en/inspiration/guide/hotel-pet-allowed',
    note: 'All B&B HOTELS accept pets in the room for a small nightly fee per pet (guide dogs free).',
    note_fa: 'همهٔ هتل‌های B&B HOTELS حیوان را با هزینهٔ کم شبانه در اتاق می‌پذیرند (سگ راهنما رایگان).' },
  { id: 'ibis', name: 'ibis (Accor)', match: /\bibis\b/i, all_hotels: false,
    source: 'https://all.accor.com/a/en/destination/country/hotels-brazil-pbr/pet-friendly.html',
    note: 'Many ibis, ibis Styles and ibis budget hotels accept pets for a fee, but not all (some state "Pets not allowed"). Check the hotel page on all.accor.com.',
    note_fa: 'بسیاری از هتل‌های ibis با هزینه حیوان می‌پذیرند، اما نه همه؛ صفحهٔ همان هتل را در all.accor.com چک کنید.' }
];

// Preferred provider when GEOAPIFY_API_KEY is set (Geoapify Places, OpenStreetMap-based, free tier).
async function geoapify(lat, lon, key) {
  const get = async (categories, extra = {}) => {
    const url = new URL('https://api.geoapify.com/v2/places');
    for (const [k, v] of Object.entries({ categories, filter: `circle:${lon},${lat},10000`, bias: `proximity:${lon},${lat}`, limit: '20', apiKey: key, ...extra })) url.searchParams.set(k, v);
    const r = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!r.ok) throw new Error('geoapify ' + r.status);
    return (await r.json()).features || [];
  };
  const map = list => list.map(f => {
    const p = f.properties || {}, raw = p.datasource?.raw || {};
    const [x, y] = f.geometry?.coordinates || [p.lon, p.lat];
    return {
      name: p.name || null, distance_km: Math.round(km(lat, lon, y, x) * 10) / 10,
      address: p.address_line2 || p.formatted || null,
      phone: p.contact?.phone || raw.phone || null,
      website: /^https:\/\//.test(p.website || '') ? p.website : null,
      opening_hours: p.opening_hours || raw.opening_hours || null,
      emergency: raw.emergency === 'yes' || /24\/7/.test(p.opening_hours || raw.opening_hours || ''),
      osm: raw.osm_id ? `https://www.openstreetmap.org/${raw.osm_type === 'w' ? 'way' : raw.osm_type === 'r' ? 'relation' : 'node'}/${Math.abs(raw.osm_id)}` : `https://www.openstreetmap.org/?mlat=${y}&mlon=${x}#map=18/${y}/${x}`
    };
  }).sort((m, n) => m.distance_km - n.distance_km);
  // Chain hotels are searched by name (a city centre has far more hotels than one places page returns).
  const byName = async text => {
    const url = new URL('https://api.geoapify.com/v1/geocode/search');
    for (const [k, v] of Object.entries({ text, filter: `circle:${lon},${lat},15000`, bias: `proximity:${lon},${lat}`, limit: '20', format: 'json', apiKey: key })) url.searchParams.set(k, v);
    const r = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!r.ok) return [];
    return ((await r.json()).results || []).map(x => ({ geometry: { coordinates: [x.lon, x.lat] }, properties: { name: x.name, address_line2: x.address_line2 || x.formatted, datasource: x.datasource } }));
  };
  const [vets, parks, stays, ...chainLists] = await Promise.all([get('pet.veterinary'), get('pet.dog_park'),
    get('accommodation', { conditions: 'dogs' }), byName('B&B HOTEL'), byName('hotel ibis'), byName('ibis budget'), byName('ibis Styles')]);
  const seen = new Set();
  const hotels = chainLists.flat().filter(f => { const k = f.properties.name + '|' + f.geometry.coordinates.join(','); if (seen.has(k)) return false; seen.add(k); return true; });
  const v = map(vets), d = map(parks), st = map(stays);
  // Hotel chains with an official pet policy (see CHAINS); matched by name.
  const chainHotels = map(hotels).flatMap(h => {
    const chain = CHAINS.find(c => c.match.test(h.name || ''));
    return chain ? [{ ...h, chain: chain.id }] : [];
  });
  return { vets: v.filter(i => i.name).slice(0, 5), vets_total: v.length, dog_parks: d.slice(0, 5), dog_parks_total: d.length,
    stays: st.filter(i => i.name).slice(0, 5), stays_total: st.length,
    chain_hotels: CHAINS.flatMap(c => chainHotels.filter(h => h.chain === c.id).slice(0, 3)), chain_hotels_total: chainHotels.length, chains: CHAINS.map(({ match, ...c }) => c),
    attribution: 'Powered by Geoapify · © OpenStreetMap contributors' };
}

export default async function handler(req, res) {
  if (req.query?.action === 'event') return placeEvent(req, res);
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const lat = Number(req.query?.lat), lon = Number(req.query?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    return res.status(400).json({ error: 'lat and lon are required' });
  }
  if (!(await allow(req, res, 'pet-places', { perIp: 60, globalPerDay: 5000 }))) return;
  const geoKey = process.env.GEOAPIFY_API_KEY;
  if (geoKey) {
    try {
      const data = await geoapify(lat, lon, geoKey);
      res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=3600');
      return res.status(200).json(data);
    } catch (error) { console.error('pet-places geoapify', error?.message); }
  }
  const p = `${lat.toFixed(5)},${lon.toFixed(5)}`;
  const query = `[out:json][timeout:12];(
    nwr["amenity"="veterinary"](around:10000,${p});
    nwr["leisure"="dog_park"](around:8000,${p});
    nwr["tourism"~"^(hotel|guest_house|motel|hostel|apartment|camp_site)$"]["dog"~"^(yes|leashed)$"](around:10000,${p});
  );out tags center 120;`;
  try {
    let data = null, lastStatus = null;
    // Public Overpass servers are sometimes busy; try the next mirror.
    for (const endpoint of OVERPASS) {
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Accept': 'application/json', 'User-Agent': 'PawVago/1.0 (https://www.pawvago.com)' },
          body: 'data=' + encodeURIComponent(query),
          signal: AbortSignal.timeout(6000)
        });
        lastStatus = response.status;
        if (!response.ok) { console.error('pet-places', endpoint, response.status); continue; }
        const text = await response.text();
        if (!text.trimStart().startsWith('{')) { console.error('pet-places', endpoint, 'non-JSON', (text.match(/<p>[\s\S]*?<\/p>/g) || [text.slice(0, 300)]).join(' ').slice(0, 600)); continue; }
        data = JSON.parse(text);
        break;
      } catch (error) {
        console.error('pet-places', endpoint, error?.name, error?.message, error?.cause?.code || error?.cause?.message || '');
      }
    }
    if (!data) {
      // Fallback: OpenStreetMap Nominatim search for vets and dog parks in a ~10 km box (no stay data).
      const fallback = await nominatim(lat, lon).catch(error => { console.error('pet-places nominatim', error?.message); return null; });
      if (!fallback) return res.status(502).json({ error: 'Places provider error', providerStatus: lastStatus });
      res.setHeader('Cache-Control', fallback.vets_total ? 'public, s-maxage=3600' : 'no-store');
      return res.status(200).json({ ...fallback, stays: [], stays_total: 0, stays_unavailable: true, attribution: '© OpenStreetMap contributors' });
    }
    const groups = { vets: [], dogParks: [], stays: [] };
    for (const el of data.elements || []) {
      const t = el.tags || {};
      const y = el.lat ?? el.center?.lat, x = el.lon ?? el.center?.lon;
      if (!Number.isFinite(y) || !Number.isFinite(x)) continue;
      const item = {
        name: t.name || null,
        distance_km: Math.round(km(lat, lon, y, x) * 10) / 10,
        address: [t['addr:street'] && [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '), t['addr:city']].filter(Boolean).join(', ') || null,
        phone: t.phone || t['contact:phone'] || null,
        website: /^https:\/\//.test(t.website || t['contact:website'] || '') ? (t.website || t['contact:website']) : null,
        opening_hours: t.opening_hours || null,
        emergency: t.emergency === 'yes' || /24\/7/.test(t.opening_hours || ''),
        osm: `https://www.openstreetmap.org/${el.type}/${el.id}`
      };
      if (t.amenity === 'veterinary') groups.vets.push(item);
      else if (t.leisure === 'dog_park') groups.dogParks.push(item);
      else groups.stays.push({ ...item, kind: t.tourism });
    }
    const pick = list => list.filter(i => i.name || list === groups.dogParks).sort((a, b) => a.distance_km - b.distance_km).slice(0, 5);
    res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=3600');
    return res.status(200).json({
      vets: pick(groups.vets), vets_total: groups.vets.length,
      dog_parks: pick(groups.dogParks), dog_parks_total: groups.dogParks.length,
      stays: pick(groups.stays), stays_total: groups.stays.length,
      attribution: '© OpenStreetMap contributors'
    });
  } catch (error) {
    console.error('pet-places', error?.name, error?.message);
    return res.status(502).json({ error: 'Places request failed' });
  }
}
