/* Pure helpers for the PawVago partner map import. Data © OpenStreetMap contributors (ODbL). */

export const SPECIES = ['dog', 'cat', 'bird', 'small_mammal', 'reptile', 'fish', 'horse'];
const STAY = 'hotel|guest_house|hostel|motel|apartment';

/** area: an Overpass area filter, or bbox: [south, west, north, east] (faster for big cities). */
export function overpassQuery(area, bbox) {
  const where = bbox ? `(${bbox.join(',')})` : '(area.a)';
  const head = bbox ? '[out:json][timeout:180];' : `[out:json][timeout:180];\n${area}->.a;`;
  return `${head}
(
  nwr["amenity"="veterinary"]${where};
  nwr["shop"~"^(pet|pet_grooming)$"]${where};
  nwr["amenity"="animal_boarding"]${where};
  nwr["leisure"="dog_park"]${where};
  nwr["tourism"~"^(${STAY})$"]["dog"]${where};
  nwr["tourism"~"^(${STAY})$"]["dogs"]${where};
  nwr["tourism"~"^(${STAY})$"]["cat"]${where};
  nwr["tourism"~"^(${STAY})$"]["pets"]${where};
  nwr["tourism"="hotel"]["brand"~"${CHAIN_RE}",i]${where};
  nwr["tourism"="hotel"]["name"~"${CHAIN_NAME_RE}",i]${where};
);
out center tags;`;
}

const yes = v => /^(yes|leashed|outside|designated)$/i.test(v || '');

export function category(t) {
  if (t.amenity === 'veterinary') return 'vet';
  if (t.shop === 'pet_grooming') return 'grooming';
  if (t.shop === 'pet') return 'pet_shop';
  if (t.amenity === 'animal_boarding') return 'boarding';
  if (t.leisure === 'dog_park') return 'dog_park';
  if (new RegExp(`^(${STAY})$`).test(t.tourism || '')) return 'hotel';
  return null;
}

// Hotels: OSM key is `dog` (documented); `dogs` and `pets` also appear in the wild.
// Hotel chains whose published policy welcomes pets (for a fee) in Europe:
// B&B HOTELS (hotel-bb.com "hotel accepte chien") and ibis / ibis Styles / ibis budget (Accor pet-friendly pages).
// Shown as "generally accepted, confirm with the hotel", never as confirmed.
const CHAIN_RE = '^(ibis|ibis styles|ibis budget|b&b hotels?|b&b hotel)$';
const CHAIN_NAME_RE = '^(ibis|b&b hotel)';
const CHAIN_COUNTRIES = new Set(['FR','GB','ES','PT','DE','IT','BE','NL','LU','CH','AT','IE','PL','CZ','HU','GR','DK','SE','NO','FI']);
export function isPetChain(t) {
  return new RegExp(CHAIN_RE, 'i').test(t.brand || '') || new RegExp(CHAIN_NAME_RE, 'i').test(t.name || '');
}

export function hotelPolicy(t, countryCode) {
  const d = t.dog || t.dogs, p = t.pets;
  if (/^no$/i.test(d) && !yes(t.cat) && !/^yes$/i.test(p || '')) return 'no';
  if (/^leashed$/i.test(d)) return 'leashed';
  if (yes(d) || yes(t.cat) || /^yes$/i.test(p || '')) return 'yes';
  if (CHAIN_COUNTRIES.has(countryCode) && isPetChain(t)) return 'chain';
  return 'unknown';
}

const SPECIES_WORDS = [
  [/\b(nac\b|exoti|exotic|reptil|serpent|l[ée]zard|tortue)/i, ['reptile', 'small_mammal', 'bird']],
  [/\b(oiseau|aviaire|avian|bird|perroquet)/i, ['bird']],
  [/\b(lapin|rongeur|rabbit|rodent|furet)/i, ['small_mammal']],
  [/\b(aquari|poisson|fish)/i, ['fish']],
  [/\b(chat|f[ée]lin|cat)\b/i, ['cat']],
  [/\b(chien|canin|dog)\b/i, ['dog']],
  [/\b([ée]quin|cheval|horse)/i, ['horse']]
];
const BOARDING = { dog: 'dog', cat: 'cat', bird: 'bird', horse: 'horse', rabbit: 'small_mammal', rodent: 'small_mammal', small_animal: 'small_mammal', reptile: 'reptile', fish: 'fish' };

/** Which pet species the place is known to accept or treat. Empty = not stated. */
export function species(t, cat) {
  const out = new Set();
  const text = [t.name, t.description, t['description:fr'], t['veterinary:speciality']].filter(Boolean).join(' ');
  for (const [re, list] of SPECIES_WORDS) if (re.test(text)) list.forEach(s => out.add(s));
  if (cat === 'vet' || cat === 'grooming') { out.add('dog'); out.add('cat'); }
  if (cat === 'dog_park') out.add('dog');
  if (cat === 'boarding') String(t.animal_boarding || '').split(/[;,]\s*/).forEach(v => BOARDING[v.toLowerCase()] && out.add(BOARDING[v.toLowerCase()]));
  if (cat === 'hotel') {
    if (yes(t.dog || t.dogs)) out.add('dog');
    if (yes(t.cat)) out.add('cat');
    if (/^yes$/i.test(t.pets || '')) { out.add('dog'); out.add('cat'); }
  }
  return SPECIES.filter(s => out.has(s));
}

export function slugify(name, postcode) {
  const base = String(name || 'lieu').normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/&/g, ' et ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70) || 'lieu';
  const pc = String(postcode || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  return pc ? `${base}-${pc}` : base;
}

// Calling code and whether national numbers start with a trunk "0" that is dropped after the code.
const DIAL = { FR: ['33', 1], GB: ['44', 1], ES: ['34', 0], US: ['1', 0], DE: ['49', 1], NL: ['31', 1], BE: ['32', 1], IT: ['39', 0],
  PT: ['351', 0], AT: ['43', 1], CH: ['41', 1], CZ: ['420', 0], DK: ['45', 0], SE: ['46', 1], IE: ['353', 1], GR: ['30', 0], TR: ['90', 1],
  JP: ['81', 1], CN: ['86', 1], HK: ['852', 0], AE: ['971', 1], KW: ['965', 0], QA: ['974', 0], IR: ['98', 1], AU: ['61', 1], NZ: ['64', 1],
  MX: ['52', 0], BR: ['55', 1], AR: ['54', 1], CL: ['56', 0], CO: ['57', 0], PE: ['51', 1] };

export function phoneE164(raw, country = 'FR') {
  if (!raw) return null;
  const first = String(raw).split(/[;,/]/)[0].trim();
  let d = first.replace(/[^\d+]/g, '');
  if (d.startsWith('00')) d = '+' + d.slice(2);
  if (!d.startsWith('+')) {
    const [code, trunk] = DIAL[country] || [];
    if (!code) return null;
    if (country === 'US') { if (!/^1?\d{10}$/.test(d)) return null; d = d.slice(-10); }
    else if (d.startsWith(code) && d.length > code.length + 7) d = d.slice(code.length); // written without "+"
    if (trunk && d.startsWith('0')) d = d.slice(1);
    d = '+' + code + d;
  }
  return /^\+\d{8,15}$/.test(d) ? d : null;
}

const LATIN = /^[\p{Script=Latin}\p{N}\p{P}\p{Zs}&'’+]+$/u;
/** Display name: the local name, or its English/Persian form where the city asks for it (Tokyo, Dubai, Tehran…). */
export function displayName(t, city) {
  const local = (t.name || '').trim();
  const pref = city.name_lang ? (t[`name:${city.name_lang}`] || '').trim() : '';
  if (city.name_lang === 'fa') return pref || local;
  return pref || (t['name:en'] && local && !LATIN.test(local) ? t['name:en'].trim() : local);
}

const GENERIC = /^(contact|info|infos|information|accueil|reception|hello|bonjour|clinique|clinic|cabinet|secretariat|booking|bookings|reservation|reservations|resa|hotel|office|admin|mail|service|services|sav|commande|commandes|shop|boutique|magasin|veto|vet|veterinaire|direction|equipe|team|sales|ventes|rdv|urgences?)([.\-_]?[a-z0-9]*)?$/i;
export function emailKind(email) {
  if (!email || !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return null;
  const local = email.split('@')[0];
  if (GENERIC.test(local)) return 'generic';
  if (/^[a-z]+[.\-_][a-z]+$/i.test(local)) return 'personal';
  return 'unknown';
}

export function district(t, cityName) {
  const pc = t['addr:postcode'];
  if (/^750(\d\d)$/.test(pc || '')) return `Paris ${Number(pc.slice(3))}e`;
  // London: the outward code (SW1A, E8, NW3…) is how people name the area.
  const uk = /^([A-Z]{1,2}\d[A-Z\d]?)\s*\d[A-Z]{2}$/i.exec(String(pc || '').trim());
  if (uk) return uk[1].toUpperCase();
  const town = t['addr:city'] && t['addr:city'] !== cityName ? t['addr:city'] : null; // e.g. Brooklyn in New York
  return t['addr:suburb'] || t['addr:district'] || t['addr:neighbourhood'] || town || null;
}

const httpsUrl = u => { try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; } catch { return null; } };

/** Convert Overpass elements to rows for service_providers + place_private. */
export function normalize(elements, city) {
  const rows = [];
  for (const el of elements || []) {
    const t = el.tags || {};
    const cat = category(t);
    const lat = el.lat ?? el.center?.lat, lng = el.lon ?? el.center?.lon;
    if (!cat || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const disused = Object.keys(t).some(k => /^(disused|abandoned|was):/.test(k));
    const name = displayName(t, city).replace(/\s+/g, ' ');
    const latinForSlug = LATIN.test(name) ? name : (t['name:en'] || t['name:latin'] || '').trim();
    const pet_policy = cat === 'hotel' ? hotelPolicy(t, city.country_code) : (cat === 'dog_park' ? 'yes' : 'unknown');
    const email = (t.email || t['contact:email'] || '').split(/[;,]/)[0].trim().toLowerCase() || null;
    const reasons = [];
    if (!name && cat !== 'dog_park') reasons.push('missing_name');
    if (disused) reasons.push('maybe_closed');
    const address = [[t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' '), t['addr:postcode'], t['addr:city'] || city.name].filter(Boolean).join(', ') || null;
    rows.push({
      osm_key: `${el.type}/${el.id}`,
      name: name || (cat === 'dog_park' ? ({ fr: 'Espace canin', es: 'Parque para perros' }[city.language] || 'Dog park') : 'Unnamed'),
      category: cat,
      // Keep slugs stable across imports: links in sent emails and posts depend on them.
      slug: slugify(latinForSlug || (cat === 'dog_park' ? (city.language === 'fr' ? 'espace-canin' : 'dog-park') : (city.language === 'fr' ? 'lieu' : cat.replace('_', '-'))), (latinForSlug && t['addr:postcode']) || String(el.id).slice(-5)),
      city_name: city.name, country_code: city.country_code, country_name: city.country_name,
      district: district(t, city.name), address,
      latitude: Math.round(lat * 1e6) / 1e6, longitude: Math.round(lng * 1e6) / 1e6,
      phone: phoneE164(t.phone || t['contact:phone'], city.country_code),
      website_url: httpsUrl(t.website || t['contact:website']),
      opening_hours: t.opening_hours || null,
      species: species(t, cat), pet_policy, source: 'osm',
      // Hotels are public only when OSM says pets are accepted; never on a guess.
      is_active: !disused && !reasons.includes('missing_name') && !(cat === 'hotel' && !['yes', 'leashed', 'chain'].includes(pet_policy)),
      needs_review: reasons.length > 0, review_reason: reasons.join(',') || null,
      _private: { outreach_email: email, email_kind: emailKind(email), osm_tags: t }
    });
  }
  return markDuplicates(dedupeSlugs(rows));
}

function dedupeSlugs(rows) {
  const seen = new Map();
  for (const r of rows) {
    const k = `${r.category}|${r.slug}`;
    const n = (seen.get(k) || 0) + 1; seen.set(k, n);
    if (n > 1) r.slug = `${r.slug}-${n}`;
  }
  return rows;
}

const meters = (a, b) => {
  const r = Math.PI / 180, x = (b.longitude - a.longitude) * r * Math.cos((a.latitude + b.latitude) * r / 2), y = (b.latitude - a.latitude) * r;
  return Math.sqrt(x * x + y * y) * 6371000;
};
function markDuplicates(rows) {
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const a = rows[i], b = rows[j];
    if (a.name && a.name === b.name && meters(a, b) < 50) {
      b.needs_review = true; b.review_reason = [b.review_reason, 'possible_duplicate'].filter(Boolean).join(',');
    }
  }
  return rows;
}
