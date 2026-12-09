// Turns a Geoapify approximated_transit route into a rail summary. Rides are the "Take the …"
// steps. A ride counts as rail only when its line name is a known train service or says train/rail;
// anything else (bus, tram, metro, ferry, unknown) is reported separately and never added to rail km.
const RAIL = /\b(TGV|INOUI|OUIGO|TER|TET|Intercit[eé]s?|ICE|IC|EC|EN|RJX?|Railjet|Eurostar|Thalys|Lyria|AVE|AVLO|Alvia|Iryo|Frecciarossa|Frecciargento|Frecciabianca|Italo|Regionale|RE|RB|IRE|S-?Bahn|Nightjet|Euronight|Intercity|Sprinter|SNCF|DB|SBB|[ÖO]BB|Renfe|Trenitalia|train|rail(way)?|Zug|Bahn|treno|tren|trein)\b/i;
const NOT_RAIL = /\b(bus|coach|car|tram|metro|subway|U-?Bahn|ferry|boat|funicular|cable)\b/i;

export function summarizeTransit(p) {
  const steps = (p.legs || []).flatMap(l => l.steps || []);
  const rides = steps.filter(s => /^Take the /i.test(s.instruction?.text || '')).map(s => {
    const text = s.instruction.text;
    const line = text.replace(/^Take the /i, '').replace(/\s*\(\d+ stops?\)\.?$/i, '').replace(/\s+toward\s+.*$/i, '').trim();
    const stops = Number((/\((\d+) stops?\)/i.exec(text) || [])[1]) || null;
    const rail = RAIL.test(text) && !NOT_RAIL.test(line);
    return { line, stops, distance_m: Math.round(s.distance || 0), time_s: Math.round(s.time || 0), rail };
  });
  const railRides = rides.filter(r => r.rail);
  const sum = (list, k) => list.reduce((t, r) => t + r[k], 0);
  return {
    kind: !rides.length ? 'none' : railRides.length === rides.length ? 'rail' : railRides.length ? 'mixed' : 'other',
    rail_distance_m: sum(railRides, 'distance_m'),
    total_distance_m: Math.round(p.distance),
    total_time_s: Math.round(p.time),
    transfers: Math.max(0, rides.length - 1),
    // Stop counts are shown exactly as the route data gives them ("4 stops"), not reinterpreted.
    rides
  };
}
