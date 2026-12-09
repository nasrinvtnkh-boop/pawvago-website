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
    // Judge the line name only ("TGV 310"), never the destination text after "toward".
    const rail = RAIL.test(line) && !NOT_RAIL.test(line);
    return { line, stops, distance_m: Math.round(s.distance || 0), time_s: Math.round(s.time || 0), rail };
  });
  const railRides = rides.filter(r => r.rail);
  const sum = (list, k) => list.reduce((t, r) => t + r[k], 0);
  return {
    kind: !rides.length ? 'none' : railRides.length === rides.length ? 'rail' : railRides.length ? 'mixed' : 'other',
    rail_distance_m: sum(railRides, 'distance_m'),
    total_distance_m: Math.round(p.distance),
    total_time_s: Math.round(p.time),
    // Train changes only; walking, metro or bus to reach the station is not a train change.
    transfers: Math.max(0, railRides.length - 1),
    // Stop counts are shown exactly as the route data gives them ("4 stops"), not reinterpreted.
    rides
  };
}

/* Main railway stations first. Uses the OpenStreetMap tags Geoapify returns (datasource.raw):
   railway=station that is not a metro, tram, light-rail or funicular station; a UIC code
   (uic_ref) marks stations of the national rail network. Places without tags keep their order. */
const NOT_MAINLINE = /^(subway|light_rail|tram|funicular|monorail|miniature)$/;
export function rankStations(places) {
  const score = p => {
    const raw = p?.datasource?.raw || {};
    if (raw.station && NOT_MAINLINE.test(raw.station)) return -1;
    if (raw.railway && raw.railway !== 'station' && raw.railway !== 'halt') return -1;
    if (raw.subway === 'yes' || raw.funicular === 'yes' || raw.tram === 'yes' && raw.train !== 'yes') return -1;
    return (raw.uic_ref || raw['uic_ref'] ? 4 : 0) + (raw.railway === 'station' ? 2 : 0) + (raw.train === 'yes' ? 1 : 0);
  };
  return (places || [])
    .filter(p => Number.isFinite(p?.lon) && Number.isFinite(p?.lat) && p.name)
    .map((p, i) => ({ p, i, s: score(p) }))
    .filter(x => x.s >= 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map(({ p }) => ({ name: p.name, coordinates: [p.lon, p.lat] }));
}
