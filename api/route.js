import { allow } from '../lib/rate-limit.js';
import { flightRoutesHandler } from '../lib/flight-routes.js';
import { summarizeTransit } from '../lib/rail-route.js';
export default async function handler(req, res) {
  // /api/flight-routes is rewritten here (Hobby plan: max 12 functions). Air route verification.
  if (req.query?.action === 'flights') return flightRoutesHandler(req, res);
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
    // Rail: route along OpenStreetMap public-transport lines (Geoapify approximated_transit). Distance follows
    // the real tracks; time is an estimate (not a timetable). Only legs recognisably run by trains count as rail.
    if (!geoKey) return res.status(503).json({ error: 'Rail routing is not available right now' });
    try {
      const url = new URL('https://api.geoapify.com/v1/routing');
      url.searchParams.set('waypoints', `${start[1]},${start[0]}|${end[1]},${end[0]}`);
      url.searchParams.set('mode', 'approximated_transit');
      url.searchParams.set('apiKey', geoKey);
      const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
      const data = await response.json().catch(() => null);
      const p = data?.features?.[0]?.properties;
      if (!response.ok || !p || !Number.isFinite(p.distance)) {
        res.setHeader('Cache-Control', 'public, s-maxage=3600');
        return res.status(200).json({ rail: null, reason: 'no_route' });
      }
      res.setHeader('Cache-Control', 'public, s-maxage=86400');
      return res.status(200).json({ rail: summarizeTransit(p), source: 'Geoapify approximated public transport (OpenStreetMap routes)' });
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
