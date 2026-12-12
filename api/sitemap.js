// /sitemap.xml: every page that should be in Google.
// Home, the airline guides (reviewed only), the places index, each city, its category pages and each public place.

import { CITIES, placeIndexable, twinOf } from './places-page.js';
import { loadSnapshot, airlineSlug, indexable, BASE, CARRIER_BASE, PET_BASE, TOOL_BASE } from './airline-page.js';
import { loadGuides, GUIDE_BASE } from './guide-page.js';

const SB = 'https://zlwxnycvdihxnfsoobjl.supabase.co';
const ANON = 'sb_publishable_xMRGDw5Z8nLRBDLOMFTCFw_Yu3yB7BV';
const SITE = 'https://www.pawvago.com';
const xml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const day = d => (d ? new Date(d) : new Date()).toISOString().slice(0, 10);

async function allPlaces() {
  const out = [];
  for (let from = 0; from < 100000; from += 1000) {
    const r = await fetch(`${SB}/rest/v1/service_providers?select=id,latitude,longitude,category,slug,city_name,updated_at,name,website_url,phone,opening_hours,is_claimed&is_active=eq.true&order=id.asc`,
      { headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, Range: `${from}-${from + 999}` }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error('supabase ' + r.status);
    const rows = await r.json();
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

export function buildSitemap(places, snap, guides = null) {
  const urls = [{ loc: '/', priority: '1.0', changefreq: 'weekly' }, { loc: '/fr/', priority: '1.0', changefreq: 'weekly' }, { loc: '/about', priority: '0.5' }, { loc: '/mentions-legales', priority: '0.2' }, { loc: '/privacy', priority: '0.2' }, { loc: '/confidentialite', priority: '0.2' }];
  if (snap) {
    for (const base of Object.values(BASE)) {
      urls.push({ loc: base, lastmod: snap.reviewed_on, priority: '0.9', changefreq: 'weekly' });
      for (const a of snap.airlines.filter(indexable)) urls.push({ loc: `${base}/${airlineSlug(a.name)}`, lastmod: a.reviewed_on || snap.reviewed_on, priority: '0.8' });
    }
  }
  if (snap) for (const loc of [...Object.values(PET_BASE), ...Object.values(TOOL_BASE), ...Object.values(CARRIER_BASE)]) urls.push({ loc, lastmod: snap.reviewed_on, priority: '0.9', changefreq: 'weekly' });
  if (guides) for (const lang of ['en', 'fr']) {
    urls.push({ loc: GUIDE_BASE[lang], lastmod: guides.reviewed_on, priority: '0.9', changefreq: 'weekly' });
    for (const c of guides.countries) urls.push({ loc: `${GUIDE_BASE[lang]}/${lang === 'fr' ? c.slug_fr : c.slug}`, lastmod: c.reviewed_on || guides.reviewed_on, priority: '0.9' });
  }
  urls.push({ loc: '/places', priority: '0.8', changefreq: 'weekly' });
  const idByName = Object.fromEntries(Object.entries(CITIES).map(([id, c]) => [c.name, id]));
  const cityLast = {}, cats = new Set(), seen = {};
  for (const p of places) {
    const id = idByName[p.city_name];
    if (!id || !p.slug) continue;
    cityLast[id] = cityLast[id] > p.updated_at ? cityLast[id] : p.updated_at;
    cats.add(`${id}/${p.category}`);
    const key = `${p.city_name}|${p.category}|${String(p.name || '').trim().toLowerCase()}`;
    const twin = twinOf(p, seen[key] || []);
    (seen[key] ||= []).push(p);
    if (!twin && placeIndexable(p)) urls.push({ loc: `/places/${id}/${p.category}/${encodeURIComponent(p.slug)}`, lastmod: p.updated_at, priority: '0.5' });
  }
  for (const id of Object.keys(cityLast)) urls.push({ loc: `/places/${id}`, lastmod: cityLast[id], priority: '0.7', changefreq: 'weekly' });
  for (const c of cats) urls.push({ loc: `/places/${c}`, lastmod: cityLast[c.split('/')[0]], priority: '0.6', changefreq: 'weekly' });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map(u => `<url><loc>${xml(SITE + u.loc)}</loc>${u.lastmod ? `<lastmod>${day(u.lastmod)}</lastmod>` : ''}${u.changefreq ? `<changefreq>${u.changefreq}</changefreq>` : ''}<priority>${u.priority}</priority></url>`).join('\n') +
    '\n</urlset>\n';
}

export default async function handler(req, res) {
  const host = req.headers?.host;
  const origin = host && /^[a-z0-9.-]+(:\d+)?$/i.test(host) ? `https://${host}` : SITE;
  try {
    const [places, snap, guides] = await Promise.all([allPlaces(), loadSnapshot(origin).catch(() => null), loadGuides(origin).catch(() => null)]);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400');
    return res.status(200).send(buildSitemap(places, snap, guides));
  } catch (error) {
    console.error('sitemap', error?.message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).send('unavailable');
  }
}
