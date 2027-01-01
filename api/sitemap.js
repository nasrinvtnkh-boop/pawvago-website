// /sitemap.xml: every page that should be in Google, and only those: canonical, indexable URLs.
// Home, the airline guides (reviewed only), destination guides, the places index, each city, its category pages and each
// place that passes placeIndexable (the same rule the page uses for its robots tag). No ?hl= variants, no .html paths.

import { CITIES, placeIndexable, twinOf, DIRECTORY_SEARCH_UPDATED, searchableList } from './places-page.js';
import { loadSnapshot, airlineSlug, indexable, carrierData, BASE, CARRIER_BASE, PET_BASE, TOOL_BASE, PAGE_UPDATED, AIRLINE_PAGE_UPDATED, FA_BASE, FA_CARRIER, FA_DOCS, FA_PAGE_UPDATED, faIndexable, AIRLINE_SEARCH_LINK_UPDATED, AIRLINE_INDEX_UPDATED, hasSearchPriorityRefresh, bookingPageUpdated } from './airline-page.js';
import { loadGuides, guideDates, GUIDE_BASE, GUIDE_SEARCH_LINK_UPDATED } from './guide-page.js';

const SB = 'https://zlwxnycvdihxnfsoobjl.supabase.co';
const ANON = 'sb_publishable_xMRGDw5Z8nLRBDLOMFTCFw_Yu3yB7BV';
const SITE = 'https://www.pawvago.com';
const xml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
function lastModified(value) {
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? '<lastmod>' + new Date(ms).toISOString().slice(0, 10) + '</lastmod>' : '';
}

// <lastmod> is what IndexNow submits, so it must be the day the page really changed: never a build date or "today".
// The home pages are static files: update this date in the same change as their text.
export const HOME_UPDATED = '2026-12-30';
const latest = dates => dates.filter(Boolean).sort().at(-1);

function alternates(paths) {
  if (!paths) return '';
  return ['en', 'fr', ...(paths.fa ? ['fa'] : []), 'x-default'].map(lang =>
    `<xhtml:link rel="alternate" hreflang="${lang}" href="${xml(SITE + paths[lang === 'x-default' ? 'en' : lang])}"/>`
  ).join('');
}

async function allPlaces() {
  const out = [];
  for (let from = 0; from < 100000; from += 1000) {
    const r = await fetch(`${SB}/rest/v1/service_providers?select=id,latitude,longitude,category,slug,city_name,updated_at,name,address,website_url,phone,opening_hours,is_claimed,verified_at&is_active=eq.true&order=id.asc`,
      { headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, Range: `${from}-${from + 999}` }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error('supabase ' + r.status);
    const rows = await r.json();
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

export function buildSitemap(places, snap, guides = null) {
  const home = { en: '/', fr: '/fr/' };
  const urls = [{ loc: '/', paths: home, lastmod: HOME_UPDATED, priority: '1.0', changefreq: 'weekly' }, { loc: '/fr/', paths: home, lastmod: HOME_UPDATED, priority: '1.0', changefreq: 'weekly' }, { loc: '/about', priority: '0.5' }, { loc: '/verified-trip-file', priority: '0.6' }, { loc: '/mentions-legales', priority: '0.2' }, { loc: '/privacy', priority: '0.2' }, { loc: '/confidentialite', priority: '0.2' }];
  if (snap) {
    for (const base of Object.values(BASE)) {
      urls.push({ loc: base, paths: {...BASE, fa:FA_BASE}, lastmod: latest([snap.reviewed_on,FA_PAGE_UPDATED,AIRLINE_INDEX_UPDATED,...snap.airlines.filter(indexable).map(a=>a.policy_updated_on)]), priority: '0.9', changefreq: 'weekly' });
      for (const a of snap.airlines.filter(indexable)) urls.push({ loc: `${base}/${airlineSlug(a.name)}`, paths: { en: `${BASE.en}/${airlineSlug(a.name)}`, fr: `${BASE.fr}/${airlineSlug(a.name)}`, ...(faIndexable(a) ? {fa:`${FA_BASE}/${airlineSlug(a.name)}`} : {}) }, lastmod: latest([a.reviewed_on || snap.reviewed_on, a.policy_updated_on, AIRLINE_PAGE_UPDATED, bookingPageUpdated(a), hasSearchPriorityRefresh(a) ? AIRLINE_SEARCH_LINK_UPDATED : null]), priority: '0.8' });
    }
  }
  if (snap) {
    const faPaths = {...BASE,fa:FA_BASE};
    urls.push({loc:FA_BASE,paths:faPaths,lastmod:latest([snap.reviewed_on,FA_PAGE_UPDATED,AIRLINE_INDEX_UPDATED]),priority:'0.9'});
    for (const a of snap.airlines.filter(faIndexable)) {
      const slug=airlineSlug(a.name);
      urls.push({loc:FA_BASE+'/'+slug,paths:{en:BASE.en+'/'+slug,fr:BASE.fr+'/'+slug,fa:FA_BASE+'/'+slug},lastmod:latest([a.reviewed_on,a.policy_updated_on,FA_PAGE_UPDATED]),priority:'0.8'});
    }
    urls.push({loc:FA_DOCS,lastmod:FA_PAGE_UPDATED,priority:'0.9'});
    const carrierPaths={...CARRIER_BASE,fa:FA_CARRIER};
    // The table and the checker use every reviewed airline; the size comparison only those that publish a size.
    const all = latest(snap.airlines.filter(indexable).flatMap(a => [a.reviewed_on,a.policy_updated_on])) || snap.reviewed_on;
    const sized = latest(carrierData(snap).sized.map(r => r.a.reviewed_on)) || snap.reviewed_on;
    for (const [paths, lastmod] of [[PET_BASE, latest([all, PAGE_UPDATED.pet])], [TOOL_BASE, all], [carrierPaths, latest([sized, PAGE_UPDATED.carrier,FA_PAGE_UPDATED,...snap.airlines.filter(indexable).map(a=>a.policy_updated_on)])]])
      for (const loc of Object.values(paths)) urls.push({ loc, paths, lastmod, priority: '0.9', changefreq: 'weekly' });
  }
  if (guides) for (const lang of ['en', 'fr']) {
    urls.push({ loc: GUIDE_BASE[lang], paths: GUIDE_BASE, lastmod: latest([...guides.countries.map(c => guideDates(c, guides).modified), GUIDE_SEARCH_LINK_UPDATED]), priority: '0.9', changefreq: 'weekly' });
    for (const c of guides.countries) urls.push({ loc: `${GUIDE_BASE[lang]}/${lang === 'fr' ? c.slug_fr : c.slug}`, paths: { en: `${GUIDE_BASE.en}/${c.slug}`, fr: `${GUIDE_BASE.fr}/${c.slug_fr}` }, lastmod: guideDates(c, guides).modified, priority: '0.9' });
  }
  urls.push({ loc: '/places', lastmod: latest(places.map(p => p.updated_at)), priority: '0.8', changefreq: 'weekly' });
  const idByName = Object.fromEntries(Object.entries(CITIES).map(([id, c]) => [c.name, id]));
  const cityLast = {}, cats = new Map(), seen = {}, listCounts = new Map();
  const listDate = (key, date) => searchableList(listCounts.get(key)) ? latest([date, DIRECTORY_SEARCH_UPDATED]) : date;
  for (const p of places) {
    const id = idByName[p.city_name];
    if (!id || !p.slug) continue;
    cityLast[id] = cityLast[id] > p.updated_at ? cityLast[id] : p.updated_at;
    const category = `${id}/${p.category}`;
    for (const key of [id, category]) listCounts.set(key, (listCounts.get(key) || 0) + 1);
    if (!cats.has(category) || Date.parse(p.updated_at) > (Date.parse(cats.get(category)) || 0)) cats.set(category, p.updated_at);
    // A duplicate import of the same place points to the first copy; only that one is listed.
    const key = `${p.city_name}|${p.category}|${String(p.name || '').trim().toLowerCase()}`;
    const twin = twinOf(p, seen[key] || []);
    (seen[key] ||= []).push(p);
    if (!twin && placeIndexable(p)) urls.push({ loc: `/places/${id}/${p.category}/${encodeURIComponent(p.slug)}`, lastmod: p.updated_at, priority: '0.5' });
  }
  for (const id of Object.keys(cityLast)) urls.push({ loc: `/places/${id}`, lastmod: listDate(id, cityLast[id]), priority: '0.7', changefreq: 'weekly' });
  for (const [c, date] of cats) urls.push({ loc: `/places/${c}`, lastmod: listDate(c, date), priority: '0.6', changefreq: 'weekly' });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
    urls.map(u => `<url><loc>${xml(SITE + u.loc)}</loc>${lastModified(u.lastmod)}${alternates(u.paths)}${u.changefreq ? `<changefreq>${u.changefreq}</changefreq>` : ''}<priority>${u.priority}</priority></url>`).join('\n') +
    '\n</urlset>\n';
}

export default async function handler(req, res) {
  const host = req.headers?.host;
  const origin = host && /^[a-z0-9.-]+(:\d+)?$/i.test(host) ? `https://${host}` : SITE;
  try {
    const [places, snap, guides] = await Promise.all([allPlaces(), loadSnapshot(origin).catch(() => null), loadGuides(origin).catch(() => null)]);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    // Retry missing guide data on the next request instead of caching an incomplete sitemap.
    res.setHeader('Cache-Control', snap && guides ? 'public, s-maxage=21600, stale-while-revalidate=86400' : 'no-store');
    return res.status(200).send(buildSitemap(places, snap, guides));
  } catch (error) {
    console.error('sitemap', error?.message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).send('unavailable');
  }
}
