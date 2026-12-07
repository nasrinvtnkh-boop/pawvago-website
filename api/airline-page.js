// Server-rendered airline pet policy pages: /airlines and /airlines/:slug.
// Text comes from data/pet-policy-snapshot.json (reviewed against official airline sources),
// so search engines see the full policy without running JavaScript.

const SITE = 'https://www.pawvago.com';
let cache = null;

export const airlineSlug = name => String(name).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export async function loadSnapshot(origin = SITE) {
  if (cache && Date.now() - cache.at < 3600e3) return cache.data;
  const r = await fetch(`${origin}/data/pet-policy-snapshot.json`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('snapshot ' + r.status);
  const data = await r.json();
  cache = { at: Date.now(), data };
  return data;
}

export const indexable = a => a.policy_status === 'reviewed';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = v => JSON.stringify(v).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, '');
const yn = v => v === true ? 'Yes' : v === false ? 'No' : 'Not published';
const dims = d => Array.isArray(d) && d.length ? `${d.join(' × ')} cm` : null;
const fmtDate = d => d ? new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';

function layout({ title, desc, canonicalPath, body, jsonld, robots = 'index,follow' }) {
  return `<!doctype html><html lang="en" dir="ltr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} | PawVago</title>
<meta name="description" content="${esc(desc)}"><meta name="robots" content="${robots}"><meta name="theme-color" content="#1E3A5F">
<link rel="canonical" href="${SITE}${esc(canonicalPath)}">
<meta property="og:type" content="article"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${esc(canonicalPath)}"><meta property="og:image" content="${SITE}/pawvago-preview.png">
<link rel="icon" href="/assets/logo.svg" type="image/svg+xml"><link rel="stylesheet" href="/places.css?v=1">
<style>.pva-facts{display:grid;grid-template-columns:max-content 1fr;gap:.45rem 1.2rem;margin:1rem 0 1.5rem}.pva-facts dt{font-weight:700}.pva-facts dd{margin:0}
.pva-box{border:1px solid #d9e2ec;border-radius:14px;padding:1rem 1.2rem;margin:1rem 0;background:#fff}.pva-list{columns:2 16rem;padding-left:1.1rem}.pva-list li{margin:.25rem 0}
.pva-cta{display:inline-block;background:#1E3A5F;color:#fff;padding:.7rem 1.1rem;border-radius:999px;text-decoration:none;font-weight:700}.pva-note{color:#52606d;font-size:.92rem}</style>
${jsonld ? `<script type="application/ld+json">${json(jsonld)}</script>` : ''}
</head><body class="pvp">
<header class="pvp-top"><a class="pvp-brand" href="/"><img src="/assets/logo.svg" alt="" width="28" height="28">PawVago</a><nav class="pvp-lang" aria-label="Sections"><a href="/airlines">Airlines</a><a href="/places">Places</a></nav></header>
<main class="pvp-main">${body}</main>
<footer class="pvp-foot"><p>Rules summarised from official airline pages. Always confirm with the airline before you book.</p><p><a href="/about">PawVago</a> · <a href="/mentions-legales">Mentions légales</a> · SIREN 133 507 962 · <a href="mailto:contact@pawvago.com">contact@pawvago.com</a></p></footer>
</body></html>`;
}

export function indexPage(snap) {
  const list = snap.airlines.filter(a => a.policy_status !== 'ceased_operations');
  const regions = [...new Set(list.map(a => a.region))].sort();
  const body = `<nav class="pvp-crumbs"><a href="/">PawVago</a> › Airlines</nav>
<h1>Airline pet policies</h1>
<p class="pvp-lead">Cabin and hold rules for dogs and cats on ${list.length} airlines: weight limits, carrier sizes and short-nosed breed restrictions, each linked to the airline's official page. Last review: ${esc(fmtDate(snap.reviewed_on))}.</p>
<p><a class="pva-cta" href="/#journey-lab">Check my trip</a></p>
${regions.map(r => `<section><h2>${esc(r)}</h2><ul class="pva-list">${list.filter(a => a.region === r).sort((x, y) => x.name.localeCompare(y.name))
    .map(a => `<li><a href="/airlines/${airlineSlug(a.name)}">${esc(a.name)}</a> · ${a.cabin_allowed === true ? `cabin${a.cabin_max_kg ? ` up to ${a.cabin_max_kg} kg` : ''}` : a.cabin_allowed === false ? 'no pets in cabin' : 'cabin not published'}</li>`).join('')}</ul></section>`).join('')}
<p class="pva-note">${esc(snap.quality || '')}</p>`;
  return layout({ title: 'Airline pet policies: cabin & hold rules for dogs and cats', canonicalPath: '/airlines', body,
    desc: `Pet policies of ${list.length} airlines: can your dog or cat fly in the cabin or hold, weight limits, carrier sizes and short-nosed breed rules.`,
    jsonld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Airline pet policies', url: `${SITE}/airlines` } });
}

export function airlinePage(a, snap) {
  const h = a.hold || {};
  const cabinDims = (a.cabin_dimension_variants || []).map(v => `${v.label}: ${dims(v.dimensions_cm)}`).join('; ') || dims(a.dimensions_cm);
  const holdDims = (h.dimension_variants || []).map(v => `${v.label}: ${dims(v.dimensions_cm)}`).join('; ') || dims(h.dimensions_cm);
  const rows = [
    ['Pets in the cabin', yn(a.cabin_allowed)],
    a.cabin_allowed && a.cabin_max_kg ? ['Cabin weight limit', `${a.cabin_max_kg} kg (pet + carrier)`] : null,
    a.cabin_allowed && cabinDims ? ['Cabin carrier size', cabinDims] : null,
    a.cabin_allowed && a.soft_carrier != null ? ['Soft carrier accepted', yn(a.soft_carrier)] : null,
    a.reservation_required != null ? ['Booking in advance', a.reservation_required ? 'Required' : 'Not required'] : null,
    ['Pets in the hold (checked)', yn(h.allowed)],
    h.allowed && h.max_combined_kg ? ['Hold weight limit', `${h.max_combined_kg} kg (pet + crate)`] : null,
    h.allowed && holdDims ? ['Hold crate size', holdDims] : null,
    h.allowed && h.requires_hard_crate != null ? ['Hard crate required', yn(h.requires_hard_crate)] : null,
    h.snub_nosed_restricted != null ? ['Short-nosed breeds in the hold', h.snub_nosed_restricted ? 'Restricted' : 'Accepted'] : null
  ].filter(Boolean);
  const sources = [...new Set([...(a.sources || []), a.source, h.source].filter(Boolean))];
  const ceased = a.policy_status === 'ceased_operations';
  const verified = a.policy_status === 'reviewed';
  const others = snap.airlines.filter(x => x.region === a.region && x.name !== a.name && indexable(x)).slice(0, 12);
  const slug = airlineSlug(a.name);
  const cabinAnswer = a.cabin_allowed === true
    ? `Yes. ${a.name} accepts small pets in the cabin${a.cabin_max_kg ? `, up to ${a.cabin_max_kg} kg including the carrier` : ''}${cabinDims ? `; carrier size ${cabinDims}` : ''}.`
    : a.cabin_allowed === false ? `No. ${a.name} does not accept pets in the cabin (service animals may follow separate rules).` : `${a.name} does not publish a clear cabin pet rule. Contact the airline.`;
  const holdAnswer = h.allowed === true ? `Yes. Pets can travel as checked baggage in the hold${h.max_combined_kg ? `, up to ${h.max_combined_kg} kg with the crate` : ''}.`
    : h.allowed === false ? `No. ${a.name} does not carry pets as checked baggage in the hold.` : `${a.name} does not publish a clear hold rule. Contact the airline.`;
  const body = `<nav class="pvp-crumbs"><a href="/">PawVago</a> › <a href="/airlines">Airlines</a> › ${esc(a.name)}</nav>
<h1>${esc(a.name)} pet policy</h1>
${ceased ? `<p class="pva-box"><strong>${esc(a.name)} has stopped flying${a.ceased_on ? ` (${esc(fmtDate(a.ceased_on))})` : ''}.</strong> See other airlines below.</p>` : ''}
${!verified && !ceased ? '<p class="pva-box"><strong>Not yet verified.</strong> We have not been able to confirm this policy on an official page. Contact the airline.</p>' : ''}
<p class="pvp-lead">Can you fly with your dog or cat on ${esc(a.name)}? Cabin and hold rules${a.reviewed_on ? `, reviewed on ${esc(fmtDate(a.reviewed_on))}` : ''}.</p>
<dl class="pva-facts">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
${a.notes ? `<section class="pva-box"><h2>Details</h2><p>${esc(a.notes)}</p></section>` : ''}
<section><h2>Can I bring my pet in the cabin on ${esc(a.name)}?</h2><p>${esc(cabinAnswer)}</p>
<h2>Can my pet travel in the hold on ${esc(a.name)}?</h2><p>${esc(holdAnswer)}</p></section>
${sources.length ? `<section><h2>Official sources</h2><ul>${sources.map(s => `<li><a href="${esc(s)}" rel="noopener" target="_blank">${esc(new URL(s).hostname.replace(/^www\./, ''))}</a></li>`).join('')}</ul></section>` : ''}
<p><a class="pva-cta" href="/#journey-lab">Check my whole trip: route, documents and entry rules</a></p>
<p class="pva-note">Rules change and can depend on aircraft, route and season. Always confirm with ${esc(a.name)} before booking.</p>
${others.length ? `<section><h2>Other airlines in ${esc(a.region)}</h2><ul class="pva-list">${others.map(x => `<li><a href="/airlines/${airlineSlug(x.name)}">${esc(x.name)}</a></li>`).join('')}</ul></section>` : ''}`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'PawVago', item: SITE + '/' },
    { '@type': 'ListItem', position: 2, name: 'Airlines', item: SITE + '/airlines' },
    { '@type': 'ListItem', position: 3, name: a.name, item: `${SITE}/airlines/${slug}` }] }];
  if (verified) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [
    { '@type': 'Question', name: `Can I bring my pet in the cabin on ${a.name}?`, acceptedAnswer: { '@type': 'Answer', text: cabinAnswer } },
    { '@type': 'Question', name: `Can my pet travel in the hold on ${a.name}?`, acceptedAnswer: { '@type': 'Answer', text: holdAnswer } }] });
  const desc = `${a.name} pet policy: ${a.cabin_allowed === true ? `pets in cabin${a.cabin_max_kg ? ` up to ${a.cabin_max_kg} kg` : ''}` : a.cabin_allowed === false ? 'no pets in cabin' : 'cabin rule not published'}, hold ${h.allowed === true ? 'available' : h.allowed === false ? 'not available' : 'not published'}. Carrier sizes, breed rules and official sources.`;
  return layout({ title: `${a.name} pet policy: cabin, hold & weight limits`, desc, canonicalPath: `/airlines/${slug}`, body, jsonld: ld,
    robots: verified ? 'index,follow' : 'noindex,follow' });
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow', 'GET, HEAD'); return res.status(405).end(); }
  const host = req.headers?.host;
  const origin = host && /^[a-z0-9.-]+(:\d+)?$/i.test(host) ? `https://${host}` : SITE;
  try {
    const snap = await loadSnapshot(origin);
    const slug = String(req.query?.slug || '').toLowerCase().slice(0, 100);
    let html;
    if (!slug) html = indexPage(snap);
    else {
      const a = snap.airlines.find(x => airlineSlug(x.name) === slug);
      if (!a) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.status(404).send(layout({ title: 'Airline not found', desc: '', canonicalPath: '/airlines', robots: 'noindex',
          body: '<h1>Airline not found</h1><p><a href="/airlines">See all airline pet policies</a></p>' }));
      }
      html = airlinePage(a, snap);
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).send(html);
  } catch (error) {
    console.error('airline-page', error?.message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).send('<!doctype html><meta charset="utf-8"><title>PawVago</title><p>Temporarily unavailable. Please retry.</p>');
  }
}
