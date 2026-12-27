import { allow } from '../lib/rate-limit.js';
import { flightRoutesHandler } from '../lib/flight-routes.js';
import { summarizeTransit, rankStations } from '../lib/rail-route.js';
import { reminderConfirmHandler } from '../lib/reminder-confirm.js';
import { journeyStepHandler } from '../lib/journey-step.js';
import { checklistHandler } from '../lib/checklist-mail.js';
export default async function handler(req, res) {
  if (req.query?.action === 'checklist-mail') return checklistHandler(req, res);
  if (req.query?.action === 'journey-step') return journeyStepHandler(req, res);
  // /api/flight-routes is rewritten here (Hobby plan: max 12 functions). Air route verification.
  if (req.query?.action === 'flights') return flightRoutesHandler(req, res);
  // /api/reminder-confirm: Smart Timeline confirmation email (lib/reminder-confirm.js).
  if (req.query?.action === 'reminder-confirm') return reminderConfirmHandler(req, res);
  // GET ?start=lon,lat&end=lon,lat is accepted for simple checks; the site uses POST.
  if (req.method === 'GET' && req.query?.start && req.query?.end) {
    req.body = { start: String(req.query.start).split(',').map(Number), end: String(req.query.end).split(',').map(Number),
      ...(req.query.profile ? { profile: String(req.query.profile) } : {}) };
  } else if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { start, end, profile = 'driving-car' } = req.body || {};
  const validPoint = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) &&
    Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;
  const allowedProfiles = new Set(['driving-car', 'driving-hgv', 'cycling-regular', 'foot-walking', 'transit']);

  if (!validPoint(start) || !validPoint(end)) {
    return res.status(400).json({ error: 'start and end must be [longitude, latitude]' });
  }
  if (!allowedProfiles.has(profile)) {
    return res.status(400).json({ error: 'Unsupported routing profile' });
  }
  if (!(await allow(req, res, 'route', { perIp: 40, globalPerDay: 3000 }))) return;

  const geoKey = process.env.GEOAPIFY_API_KEY;
  if (profile === 'transit') {
    // Rail: from the railway stations nearest each city centre, along OpenStreetMap public-transport
    // lines (Geoapify approximated_transit). Distance follows the tracks; time is an estimate, not a
    // timetable. Only legs recognisably run by trains count as rail (lib/rail-route.js).
    if (!geoKey) return res.status(503).json({ error: 'Rail routing is not available right now' });
    const geo = async (path, params, ms) => {
      const url = new URL('https://api.geoapify.com' + path);
      for (const [k, v] of Object.entries({ ...params, apiKey: geoKey })) url.searchParams.set(k, v);
      const r = await fetch(url, { signal: AbortSignal.timeout(ms) });
      return { ok: r.ok, data: await r.json().catch(() => null) };
    };
    const stations = async ([lon, lat]) => {
      try {
        const { ok, data } = await geo('/v2/places', { categories: 'public_transport.train', filter: `circle:${lon},${lat},8000`,
          bias: `proximity:${lon},${lat}`, limit: '20' }, 5000);
        return ok ? rankStations((data?.features || []).map(f => f.properties)) : [];
      } catch { return []; }
    };
    try {
      const [fromStations, toStations] = await Promise.all([stations(start), stations(end)]);
      if (!fromStations.length || !toStations.length) {
        res.setHeader('Cache-Control', 'public, s-maxage=86400');
        return res.status(200).json({ rail: null, reason: 'no_station' });
      }
      const pairs = [[0, 0], [1, 1], [0, 1], [1, 0]].filter(([i, j]) => fromStations[i] && toStations[j]).slice(0, 2);
      for (const [i, j] of pairs) {
        const a = fromStations[i], b = toStations[j];
        let answer;
        try {
          answer = await geo('/v1/routing', { waypoints: `${a.coordinates[1]},${a.coordinates[0]}|${b.coordinates[1]},${b.coordinates[0]}`, mode: 'approximated_transit' }, 11000);
        } catch { continue; }
        const p = answer.data?.features?.[0]?.properties;
        if (!answer.ok || !p || !Number.isFinite(p.distance)) continue;
        const rail = summarizeTransit(p);
        if (rail.kind === 'none' || rail.kind === 'other') continue;
        res.setHeader('Cache-Control', 'public, s-maxage=86400');
        return res.status(200).json({ rail: { ...rail, from_station: a.name, to_station: b.name },
          source: 'Geoapify approximated public transport (OpenStreetMap routes)' });
      }
      res.setHeader('Cache-Control', 'public, s-maxage=3600');
      return res.status(200).json({ rail: null, reason: 'no_route' });
    } catch (error) {
      return res.status(504).json({ error: 'Route request failed', reason: error?.name === 'TimeoutError' ? 'timeout' : 'network' });
    }
  }
  if (geoKey && profile === 'driving-car') {
    try {
      // Geoapify expects lat,lon pairs.
      const url = new URL('https://api.geoapify.com/v1/routing');
      url.searchParams.set('waypoints', `${start[1]},${start[0]}|${end[1]},${end[0]}`);
      url.searchParams.set('mode', 'drive');
      url.searchParams.set('apiKey', geoKey);
      const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) return res.status(502).json({ error: 'Routing provider error', providerStatus: response.status });
      const data = await response.json();
      const p = data?.features?.[0]?.properties;
      if (!p || !Number.isFinite(p.distance)) return res.status(502).json({ error: 'Routing provider error', providerStatus: 404 });
      res.setHeader('Cache-Control', 'public, s-maxage=86400');
      return res.status(200).json({ summary: { distance: p.distance, duration: p.time } });
    } catch (error) {
      return res.status(504).json({ error: 'Route request failed', reason: error?.name === 'TimeoutError' ? 'timeout' : 'network' });
    }
  }
  const apiKey = process.env.ORS_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'Routing is not available right now' });

  try {
    const response = await fetch(`https://api.openrouteservice.org/v2/directions/${profile}/geojson`, {
      method: 'POST',
      headers: {
        Authorization: apiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ coordinates: [start, end] }),
      signal: AbortSignal.timeout(8000)
    });

    if (!response.ok) {
      // The provider status (e.g. 401/403 invalid key, 404 no road route, 429 quota) is safe to expose and helps diagnose.
      return res.status(502).json({ error: 'Routing provider error', providerStatus: response.status });
    }
    const data = await response.json();

    const summary = data?.features?.[0]?.properties?.summary || null;
    res.setHeader('Cache-Control', 'public, s-maxage=86400');
    return res.status(200).json({ summary });
  } catch (error) {
    return res.status(504).json({ error: 'Route request failed', reason: error?.name === 'TimeoutError' ? 'timeout' : 'network' });
  }
}
