/* Import pet places for one city from OpenStreetMap into Supabase.
   Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/import-osm-places.mjs paris [--dry-run]
   Data © OpenStreetMap contributors, ODbL. Runs in GitHub Actions; never in the browser. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { overpassQuery, normalize } from './places-core.mjs';

const cityId = (process.argv[2] || 'paris').toLowerCase();
const dryRun = process.argv.includes('--dry-run');
const cities = JSON.parse(readFileSync(new URL('../data/places-cities.json', import.meta.url), 'utf8'));
const city = cities[cityId];
if (!city) { console.error(`Unknown city "${cityId}". Add it to data/places-cities.json.`); process.exit(1); }

const UA = 'PawVago/1.0 (+https://www.pawvago.com; contact@pawvago.com)';
const MIRRORS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.private.coffee/api/interpreter',
  'https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

async function overpass(query) {
  for (const url of [...MIRRORS, ...MIRRORS, ...MIRRORS]) { // three rounds: public servers are often busy for a moment
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
        body: 'data=' + encodeURIComponent(query), signal: AbortSignal.timeout(200000) });
      if (r.ok) return (await r.json()).elements || [];
      console.warn(url, r.status);
    } catch (e) { console.warn(url, e.message); }
    await new Promise(res => setTimeout(res, 20000)); // be polite before the next mirror
  }
  throw new Error('All Overpass mirrors failed');
}

const SB = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
async function rest(path, { method = 'GET', body, prefer } = {}) {
  const r = await fetch(`${SB}/rest/v1/${path}`, { method, body: body && JSON.stringify(body),
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) } });
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]} → ${r.status} ${(await r.text()).slice(0, 300)}`);
  const text = await r.text(); // return=minimal answers 201 with an empty body
  return text ? JSON.parse(text) : null;
}

const elements = await overpass(overpassQuery(city.overpass_area, city.overpass_bbox));
console.log(`Overpass returned ${elements.length} elements for ${city.name}.`);
const rows = normalize(elements, city);
const count = (f) => rows.filter(f).length;
const summary = {
  city: city.name, fetched: elements.length, places: rows.length,
  public: count(r => r.is_active), needs_review: count(r => r.needs_review),
  hidden_hotels_unknown_policy: count(r => r.category === 'hotel' && !r.is_active),
  with_generic_email: count(r => r._private.email_kind === 'generic'),
  by_category: Object.fromEntries(['vet', 'pet_shop', 'grooming', 'boarding', 'hotel', 'dog_park'].map(c => [c, count(r => r.category === c && r.is_active)])),
  by_species: Object.fromEntries(['dog', 'cat', 'bird', 'small_mammal', 'reptile', 'fish', 'horse'].map(s => [s, count(r => r.is_active && r.species.includes(s))]))
};
mkdirSync('.places-import', { recursive: true });
writeFileSync('.places-import/summary.json', JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
if (dryRun) process.exit(0);
if (!SB || !KEY) { console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required'); process.exit(1); }

// Never overwrite places that a business has claimed or that an admin has hidden.
const locked = new Set((await rest(`service_providers?select=osm_key&osm_key=not.is.null&or=(is_claimed.eq.true,review_reason.ilike.*admin*)`)).map(r => r.osm_key));
const now = new Date().toISOString();
let written = 0;
for (let i = 0; i < rows.length; i += 200) {
  const batch = rows.slice(i, i + 200).filter(r => !locked.has(r.osm_key));
  if (!batch.length) continue;
  const saved = await rest('service_providers?on_conflict=osm_key&select=id,osm_key', { method: 'POST', prefer: 'resolution=merge-duplicates,return=representation',
    body: batch.map(({ _private, ...r }) => ({ ...r, osm_synced_at: now, updated_at: now })) });
  const ids = new Map(saved.map(s => [s.osm_key, s.id]));
  // Rows without an OSM email must not erase an address found later on the business's own website.
  const priv = batch.map(r => ({ place_id: ids.get(r.osm_key), ...r._private, updated_at: now })).filter(r => r.place_id);
  const withEmail = priv.filter(r => r.email_kind === 'generic'), withoutEmail = priv.filter(r => r.email_kind !== 'generic').map(({ place_id, osm_tags, updated_at }) => ({ place_id, osm_tags, updated_at }));
  for (const body of [withEmail, withoutEmail]) if (body.length)
    await rest('place_private?on_conflict=place_id', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body });
  written += saved.length;
}
console.log(`Saved ${written} places for ${city.name} (${locked.size} locked rows left untouched).`);
