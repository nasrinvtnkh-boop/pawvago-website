export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.ORS_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'Routing is not available right now' });

  const { start, end, profile = 'driving-car' } = req.body || {};
  const validPoint = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) &&
    Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;
  const allowedProfiles = new Set(['driving-car', 'driving-hgv', 'cycling-regular', 'foot-walking']);

  if (!validPoint(start) || !validPoint(end)) {
    return res.status(400).json({ error: 'start and end must be [longitude, latitude]' });
  }
  if (!allowedProfiles.has(profile)) {
    return res.status(400).json({ error: 'Unsupported routing profile' });
  }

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
