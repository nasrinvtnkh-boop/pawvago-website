// Server-rendered airline pet policy pages: /airlines and /airlines/:slug.
// Text comes from data/pet-policy-snapshot.json (reviewed against official airline sources),
// so search engines see the full policy without running JavaScript.

const SITE = 'https://www.pawvago.com';
let cache = null;

// English pages live at /airlines, French at /fr/compagnies-aeriennes (same slugs).
export const BASE = { en: '/airlines', fr: '/fr/compagnies-aeriennes' };
const REGION_FR = { Europe: 'Europe', Asia: 'Asie', 'North America': 'Amérique du Nord', 'Middle East': 'Moyen-Orient', Africa: 'Afrique',
  'South America': 'Amérique du Sud', Oceania: 'Océanie', Caribbean: 'Caraïbes', 'Central America': 'Amérique centrale' };
const deFr = n => /^[aeiouyhâéèêîôû]/i.test(n) ? `d’${n}` : `de ${n}`;
const T = {
  en: {
    yes: 'Yes', no: 'No', np: 'Not published', required: 'Required', notRequired: 'Not required', restricted: 'Restricted', accepted: 'Accepted',
    cabin: 'Pets in the cabin', cabinKg: 'Cabin weight limit', cabinKgV: kg => `${kg} kg (pet + carrier)`, cabinSize: 'Cabin carrier size',
    soft: 'Soft carrier accepted', booking: 'Booking in advance', hold: 'Pets in the hold (checked)', holdKg: 'Hold weight limit',
    holdKgV: kg => `${kg} kg (pet + crate)`, holdSize: 'Hold crate size', crate: 'Hard crate required', snub: 'Short-nosed breeds in the hold',
    h1: n => `${n} pet policy`, title: n => `${n} pet policy: cabin, hold & weight limits`,
    lead: (n, d) => `Can you fly with your dog or cat on ${n}? Cabin and hold rules${d ? `, reviewed on ${d}` : ''}.`,
    details: 'Details', qCabin: n => `Can I bring my pet in the cabin on ${n}?`, qHold: n => `Can my pet travel in the hold on ${n}?`,
    aCabinYes: (n, kg, dims) => `Yes. ${n} accepts small pets in the cabin${kg ? `, up to ${kg} kg including the carrier` : ''}${dims ? `; carrier size ${dims}` : ''}.`,
    aCabinNo: n => `No. ${n} does not accept pets in the cabin (service animals may follow separate rules).`,
    aCabinNp: n => `${n} does not publish a clear cabin pet rule. Contact the airline.`,
    aHoldYes: kg => `Yes. Pets can travel as checked baggage in the hold${kg ? `, up to ${kg} kg with the crate` : ''}.`,
    aHoldNo: n => `No. ${n} does not carry pets as checked baggage in the hold.`,
    aHoldNp: n => `${n} does not publish a clear hold rule. Contact the airline.`,
    sources: 'Official sources', cta: 'Check my whole trip: route, documents and entry rules',
    confirm: n => `Rules change and can depend on aircraft, route and season. Always confirm with ${n} before booking.`,
    others: r => `Other airlines in ${r}`, ceased: (n, d) => `${n} has stopped flying${d ? ` (${d})` : ''}.`, seeOthers: 'See other airlines below.',
    unverified: '<strong>Not yet verified.</strong> We have not been able to confirm this policy on an official page. Contact the airline.',
    desc: (n, cabin, hold) => `${n} pet policy: ${cabin}, hold ${hold}. Carrier sizes, breed rules and official sources.`,
    dCabin: kg => `pets in cabin${kg ? ` up to ${kg} kg` : ''}`, dNoCabin: 'no pets in cabin', dCabinNp: 'cabin rule not published',
    dHoldYes: 'available', dHoldNo: 'not available', dHoldNp: 'not published',
    idxTitle: 'Airline pet policies: cabin & hold rules for dogs and cats', idxH1: 'Airline pet policies',
    idxLead: (n, d) => `Cabin and hold rules for dogs and cats on ${n} airlines: weight limits, carrier sizes and short-nosed breed restrictions, each linked to the airline's official page. Last review: ${d}.`,
    idxDesc: n => `Pet policies of ${n} airlines: can your dog or cat fly in the cabin or hold, weight limits, carrier sizes and short-nosed breed rules.`,
    listCabin: kg => `cabin${kg ? ` up to ${kg} kg` : ''}`, listNoCabin: 'no pets in cabin', listNp: 'cabin not published',
    checkTrip: 'Check my trip', home: 'PawVago', airlines: 'Airlines', places: 'Places', notFound: 'Airline not found', seeAll: 'See all airline pet policies',
    foot: 'Rules summarised from official airline pages. Always confirm with the airline before you book.', region: r => r, date: 'en-GB'
  },
  fr: {
    yes: 'Oui', no: 'Non', np: 'Non publié', required: 'Obligatoire', notRequired: 'Non obligatoire', restricted: 'Restreint', accepted: 'Accepté',
    cabin: 'Animaux en cabine', cabinKg: 'Poids maximum en cabine', cabinKgV: kg => `${kg} kg (animal + sac)`, cabinSize: 'Dimensions du sac en cabine',
    soft: 'Sac souple accepté', booking: 'Réservation à l’avance', hold: 'Animaux en soute', holdKg: 'Poids maximum en soute',
    holdKgV: kg => `${kg} kg (animal + caisse)`, holdSize: 'Dimensions de la caisse en soute', crate: 'Caisse rigide obligatoire', snub: 'Races à nez court en soute',
    h1: n => `${n} : voyager avec son animal`, title: n => `${n} animaux : cabine, soute et poids maximum`,
    lead: (n, d) => `Peut-on voyager avec son chien ou son chat sur ${n} ? Règles en cabine et en soute${d ? `, vérifiées le ${d}` : ''}.`,
    details: 'Détails', qCabin: n => `Peut-on emmener son animal en cabine sur ${n} ?`, qHold: n => `Mon animal peut-il voyager en soute sur ${n} ?`,
    aCabinYes: (n, kg, dims) => `Oui. ${n} accepte les petits animaux en cabine${kg ? `, jusqu’à ${kg} kg sac compris` : ''}${dims ? ` ; dimensions du sac ${dims}` : ''}.`,
    aCabinNo: n => `Non. ${n} n’accepte pas les animaux en cabine (les animaux d’assistance peuvent suivre d’autres règles).`,
    aCabinNp: n => `${n} ne publie pas de règle claire pour la cabine. Contactez la compagnie.`,
    aHoldYes: kg => `Oui. Les animaux peuvent voyager en soute comme bagage enregistré${kg ? `, jusqu’à ${kg} kg caisse comprise` : ''}.`,
    aHoldNo: n => `Non. ${n} ne transporte pas d’animaux en soute comme bagage enregistré.`,
    aHoldNp: n => `${n} ne publie pas de règle claire pour la soute. Contactez la compagnie.`,
    sources: 'Sources officielles', cta: 'Vérifier tout mon voyage : itinéraire, documents et règles d’entrée',
    confirm: n => `Les règles changent et peuvent dépendre de l’avion, de la ligne et de la saison. Confirmez toujours auprès ${deFr(n)} avant de réserver.`,
    others: r => `Autres compagnies : ${r}`, ceased: (n, d) => `${n} a cessé ses vols${d ? ` (${d})` : ''}.`, seeOthers: 'Voir les autres compagnies ci-dessous.',
    unverified: '<strong>Pas encore vérifié.</strong> Nous n’avons pas pu confirmer cette règle sur une page officielle. Contactez la compagnie.',
    desc: (n, cabin, hold) => `${n} et les animaux : ${cabin}, soute ${hold}. Dimensions du sac, races à nez court et sources officielles.`,
    dCabin: kg => `cabine${kg ? ` jusqu’à ${kg} kg` : ''}`, dNoCabin: 'pas d’animaux en cabine', dCabinNp: 'règle cabine non publiée',
    dHoldYes: 'possible', dHoldNo: 'impossible', dHoldNp: 'non publiée',
    idxTitle: 'Compagnies aériennes et animaux : règles cabine et soute', idxH1: 'Compagnies aériennes : voyager avec son chien ou son chat',
    idxLead: (n, d) => `Règles en cabine et en soute pour les chiens et les chats sur ${n} compagnies : poids maximum, dimensions du sac et races à nez court, avec le lien vers la page officielle. Dernière vérification : ${d}.`,
    idxDesc: n => `Règles animaux de ${n} compagnies aériennes : chien ou chat en cabine ou en soute, poids maximum, dimensions du sac et races à nez court.`,
    listCabin: kg => `cabine${kg ? ` jusqu’à ${kg} kg` : ''}`, listNoCabin: 'pas en cabine', listNp: 'cabine non publiée',
    checkTrip: 'Vérifier mon voyage', home: 'PawVago', airlines: 'Compagnies', places: 'Lieux', notFound: 'Compagnie introuvable', seeAll: 'Voir toutes les compagnies',
    foot: 'Règles résumées à partir des pages officielles des compagnies. Confirmez toujours auprès de la compagnie avant de réserver.', region: r => REGION_FR[r] || r, date: 'fr-FR'
  }
};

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
const dims = d => Array.isArray(d) && d.length ? `${d.join(' × ')} cm` : null;
const fmtDate = (d, L) => d ? new Date(`${d}T00:00:00Z`).toLocaleDateString(L.date, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';

function layout({ lang, title, desc, path, body, jsonld, robots = 'index,follow', css = '' }) {
  const L = T[lang];
  const alt = path ? Object.keys(BASE).map(l => `<link rel="alternate" hreflang="${l}" href="${SITE}${esc(path(l))}">`).join('') +
    `<link rel="alternate" hreflang="x-default" href="${SITE}${esc(path('en'))}">` : '';
  const self = path ? path(lang) : BASE[lang];
  const switcher = path ? Object.keys(BASE).map(l => `<a href="${esc(path(l))}" lang="${l}"${l === lang ? ' aria-current="true"' : ''}>${l.toUpperCase()}</a>`).join('') : '';
  return `<!doctype html><html lang="${lang}" dir="ltr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} | PawVago</title>
<meta name="description" content="${esc(desc)}"><meta name="robots" content="${robots}"><meta name="theme-color" content="#1E3A5F">
<link rel="canonical" href="${SITE}${esc(self)}">${alt}
<meta property="og:type" content="article"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${esc(self)}"><meta property="og:image" content="${SITE}/pawvago-preview.png"><meta property="og:locale" content="${lang === 'fr' ? 'fr_FR' : 'en_GB'}">
<link rel="icon" href="/assets/logo.svg" type="image/svg+xml"><link rel="stylesheet" href="/places.css?v=3">
<style>.pva-facts{display:grid;grid-template-columns:max-content 1fr;gap:.45rem 1.2rem;margin:1rem 0 1.5rem}.pva-facts dt{font-weight:700}.pva-facts dd{margin:0}
.pva-box{border:1px solid #d9e2ec;border-radius:14px;padding:1rem 1.2rem;margin:1rem 0;background:#fff}.pva-list{columns:2 16rem;padding-left:1.1rem}.pva-list li{margin:.25rem 0}
.pva-cta{display:inline-block;background:#1E3A5F;color:#fff;padding:.7rem 1.1rem;border-radius:999px;text-decoration:none;font-weight:700}.pva-note{color:#52606d;font-size:.92rem}${css}</style>
${jsonld ? `<script type="application/ld+json">${json(jsonld)}</script>` : ''}
<script defer src="/_vercel/insights/script.js"></script>
<script defer src="https://www.rampify.dev/tracker.js" data-site-id="14ccee4c-1dc2-4378-87b3-dcdf1cdccd94"></script>
</head><body class="pvp">
<header class="pvp-top"><a class="pvp-brand" href="${lang === 'fr' ? '/' : '/'}"><img src="/assets/logo.svg" alt="" width="28" height="28">PawVago</a><nav class="pvp-lang" aria-label="Language">${switcher || `<a href="${BASE[lang]}">${esc(L.airlines)}</a><a href="/places">${esc(L.places)}</a>`}</nav></header>
<main class="pvp-main">${body}</main>
<footer class="pvp-foot"><p>${esc(L.foot)}</p><p><a href="/about">PawVago</a> · <a href="/mentions-legales">Mentions légales</a> · <a href="/confidentialite">Confidentialité / Privacy</a> · SIREN 133 507 962 · <a href="mailto:contact@pawvago.com">contact@pawvago.com</a></p></footer>
</body></html>`;
}

export function indexPage(snap, lang = 'en') {
  const L = T[lang];
  const list = snap.airlines.filter(a => a.policy_status !== 'ceased_operations');
  const regions = [...new Set(list.map(a => a.region))].sort((a, b) => L.region(a).localeCompare(L.region(b)));
  const body = `<nav class="pvp-crumbs"><a href="/">PawVago</a> › ${esc(L.airlines)}</nav>
<h1>${esc(L.idxH1)}</h1>
<p class="pvp-lead">${esc(L.idxLead(list.length, fmtDate(snap.reviewed_on, L)))}</p>
<p><a class="pva-cta" href="/#journey-lab">${esc(L.checkTrip)}</a></p>
<p><a href="${CARRIER_BASE[lang]}">${esc(C[lang].linkFromIndex)}</a></p>
${regions.map(r => `<section><h2>${esc(L.region(r))}</h2><ul class="pva-list">${list.filter(a => a.region === r).sort((x, y) => x.name.localeCompare(y.name))
    .map(a => `<li><a href="${BASE[lang]}/${airlineSlug(a.name)}">${esc(a.name)}</a> · ${esc(a.cabin_allowed === true ? L.listCabin(a.cabin_max_kg) : a.cabin_allowed === false ? L.listNoCabin : L.listNp)}</li>`).join('')}</ul></section>`).join('')}
${lang === 'en' ? `<p class="pva-note">${esc(snap.quality || '')}</p>` : ''}`;
  return layout({ lang, title: L.idxTitle, desc: L.idxDesc(list.length), path: l => BASE[l], body,
    jsonld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: L.idxH1, url: `${SITE}${BASE[lang]}`, inLanguage: lang } });
}

export function airlinePage(a, snap, lang = 'en') {
  const L = T[lang];
  const yn = v => v === true ? L.yes : v === false ? L.no : L.np;
  const h = a.hold || {};
  const cabinDims = (a.cabin_dimension_variants || []).map(v => `${v.label}: ${dims(v.dimensions_cm)}`).join('; ') || dims(a.dimensions_cm);
  const holdDims = (h.dimension_variants || []).map(v => `${v.label}: ${dims(v.dimensions_cm)}`).join('; ') || dims(h.dimensions_cm);
  const rows = [
    [L.cabin, yn(a.cabin_allowed)],
    a.cabin_allowed && a.cabin_max_kg ? [L.cabinKg, L.cabinKgV(a.cabin_max_kg)] : null,
    a.cabin_allowed && cabinDims ? [L.cabinSize, cabinDims] : null,
    a.cabin_allowed && a.soft_carrier != null ? [L.soft, yn(a.soft_carrier)] : null,
    a.reservation_required != null ? [L.booking, a.reservation_required ? L.required : L.notRequired] : null,
    [L.hold, yn(h.allowed)],
    h.allowed && h.max_combined_kg ? [L.holdKg, L.holdKgV(h.max_combined_kg)] : null,
    h.allowed && holdDims ? [L.holdSize, holdDims] : null,
    h.allowed && h.requires_hard_crate != null ? [L.crate, yn(h.requires_hard_crate)] : null,
    h.snub_nosed_restricted != null ? [L.snub, h.snub_nosed_restricted ? L.restricted : L.accepted] : null
  ].filter(Boolean);
  const sources = [...new Set([...(a.sources || []), a.source, h.source].filter(Boolean))];
  const ceased = a.policy_status === 'ceased_operations';
  const verified = a.policy_status === 'reviewed';
  const others = snap.airlines.filter(x => x.region === a.region && x.name !== a.name && indexable(x)).slice(0, 12);
  const slug = airlineSlug(a.name);
  const cabinAnswer = a.cabin_allowed === true ? L.aCabinYes(a.name, a.cabin_max_kg, cabinDims) : a.cabin_allowed === false ? L.aCabinNo(a.name) : L.aCabinNp(a.name);
  const holdAnswer = h.allowed === true ? L.aHoldYes(h.max_combined_kg) : h.allowed === false ? L.aHoldNo(a.name) : L.aHoldNp(a.name);
  // Free-text notes exist in English only: shown on the English page.
  const notes = lang === 'en' && a.notes ? `<section class="pva-box"><h2>${esc(L.details)}</h2><p>${esc(a.notes)}</p></section>` : '';
  const body = `<nav class="pvp-crumbs"><a href="/">PawVago</a> › <a href="${BASE[lang]}">${esc(L.airlines)}</a> › ${esc(a.name)}</nav>
<h1>${esc(L.h1(a.name))}</h1>
${ceased ? `<p class="pva-box"><strong>${esc(L.ceased(a.name, fmtDate(a.ceased_on, L)))}</strong> ${esc(L.seeOthers)}</p>` : ''}
${!verified && !ceased ? `<p class="pva-box">${L.unverified}</p>` : ''}
<p class="pvp-lead">${esc(L.lead(a.name, fmtDate(a.reviewed_on, L)))}</p>
<dl class="pva-facts">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
${notes}
<section><h2>${esc(L.qCabin(a.name))}</h2><p>${esc(cabinAnswer)}</p>
<h2>${esc(L.qHold(a.name))}</h2><p>${esc(holdAnswer)}</p></section>
${sources.length ? `<section><h2>${esc(L.sources)}</h2><ul>${sources.map(s => `<li><a href="${esc(s)}" rel="noopener" target="_blank">${esc(new URL(s).hostname.replace(/^www\./, ''))}</a></li>`).join('')}</ul></section>` : ''}
<p><a class="pva-cta" href="/#journey-lab">${esc(L.cta)}</a></p>
<p class="pva-note">${esc(L.confirm(a.name))}</p>
${others.length ? `<section><h2>${esc(L.others(L.region(a.region)))}</h2><ul class="pva-list">${others.map(x => `<li><a href="${BASE[lang]}/${airlineSlug(x.name)}">${esc(x.name)}</a></li>`).join('')}</ul></section>` : ''}`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'PawVago', item: SITE + '/' },
    { '@type': 'ListItem', position: 2, name: L.airlines, item: SITE + BASE[lang] },
    { '@type': 'ListItem', position: 3, name: a.name, item: `${SITE}${BASE[lang]}/${slug}` }] }];
  if (verified) ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: lang, mainEntity: [
    { '@type': 'Question', name: L.qCabin(a.name), acceptedAnswer: { '@type': 'Answer', text: cabinAnswer } },
    { '@type': 'Question', name: L.qHold(a.name), acceptedAnswer: { '@type': 'Answer', text: holdAnswer } }] });
  const cabinD = a.cabin_allowed === true ? L.dCabin(a.cabin_max_kg) : a.cabin_allowed === false ? L.dNoCabin : L.dCabinNp;
  const holdD = h.allowed === true ? L.dHoldYes : h.allowed === false ? L.dHoldNo : L.dHoldNp;
  return layout({ lang, title: L.title(a.name), desc: L.desc(a.name, cabinD, holdD), path: l => `${BASE[l]}/${slug}`, body, jsonld: ld,
    robots: verified ? 'index,follow' : 'noindex,follow' });
}

// ---------- Carrier size page: /airline-pet-carrier-size and /fr/taille-sac-animal-avion ----------
// Every number on this page is computed from the reviewed snapshot; nothing is typed by hand.
export const CARRIER_BASE = { en: '/airline-pet-carrier-size', fr: '/fr/taille-sac-animal-avion' };

const C = {
  en: {
    title: 'Airline pet carrier size: cabin limits by airline', h1: 'Airline pet carrier size guide',
    desc: (n, d) => `Maximum in-cabin pet carrier size and weight for ${n} airlines, in cm and inches, each linked to the airline's official page. Reviewed ${d}.`,
    lead: (n, l, w, h, k) => `Among the ${n} airlines in PawVago's directory that publish a cabin carrier size, the typical maximum is ${l} cm long, ${w} cm wide and ${h} cm high${k ? `, and most cap the pet and carrier together at ${k} kg` : ''}. Check your airline below: limits can change with the aircraft.`,
    reviewed: d => `Data reviewed against official airline pages. Last review: ${d}.`,
    tableH: 'Cabin carrier limits by airline', colAirline: 'Airline', colCm: 'Max carrier size (cm)', colIn: 'Inches', colKg: 'Max weight (pet + carrier)',
    colSoft: 'Soft carrier', colRev: 'Reviewed', yes: 'Yes', no: 'No', np: 'Not published',
    noSize: 'These airlines accept pets in the cabin but do not publish a carrier size. Ask the airline before you buy a carrier:',
    noCabinH: 'Airlines that do not accept pets in the cabin', noCabin: n => `${n} airlines in our directory do not carry pets in the cabin:`,
    softH: 'Soft or hard carrier?',
    soft: (s, n) => `${s} of the ${n} airlines that accept pets in the cabin say a soft-sided carrier is accepted. A soft carrier can compress slightly to fit under the seat, and it must stay closed for the whole flight. Whatever the carrier, your pet should be able to stand, turn around and lie down inside it.`,
    holdH: 'Crates for the hold',
    hold: (n, c) => `${n} airlines in our directory accept pets as checked baggage in the hold, and ${c} of them state that a rigid crate is required. Hold crates follow the IATA Live Animals Regulations: ventilated on several sides, a secure door, and enough room for the pet to stand, turn and lie down.`,
    iata: 'IATA guidance for travelling with pets',
    faqH: 'Frequently asked questions',
    q1: 'What size pet carrier is allowed in the cabin?',
    q2: 'Which airline allows the biggest pet carrier?',
    a2: list => `Among airlines that publish a size, the largest cabin carriers are allowed by ${list}. Check the aircraft: some airlines set a smaller limit on regional planes.`,
    q3: 'Which airlines allow the heaviest pets in the cabin?',
    a3: list => `The highest published pet + carrier limits in our directory are ${list}. Route and breed conditions apply, so open the airline's page before you book.`,
    q4: 'Do I need a hard crate for the hold?',
    a4: (n, c) => `Usually yes: ${c} of the ${n} airlines that carry pets in the hold require a rigid crate. Check your airline's page for its size and weight limits.`,
    cta: 'Check which airlines accept your pet on your route', seeAll: 'All airline pet policies',
    confirm: 'Carrier limits can change with the aircraft, cabin class and route. Always confirm with the airline before you book.',
    crumbs: 'Carrier size', linkFromIndex: 'Pet carrier size by airline (cm and inches)', kg: k => `${k} kg`
  },
  fr: {
    title: 'Taille du sac de transport pour animal en cabine, par compagnie', h1: 'Taille du sac pour animal en avion : guide par compagnie',
    desc: (n, d) => `Dimensions et poids maximum du sac de transport en cabine pour ${n} compagnies aériennes, en cm et en pouces, avec le lien vers la page officielle. Vérifié le ${d}.`,
    lead: (n, l, w, h, k) => `Parmi les ${n} compagnies de l’annuaire PawVago qui publient une taille de sac en cabine, le maximum habituel est de ${l} cm de long, ${w} cm de large et ${h} cm de haut${k ? `, et la plupart limitent l’animal et le sac à ${k} kg au total` : ''}. Vérifiez votre compagnie ci-dessous : la limite peut changer selon l’avion.`,
    reviewed: d => `Données vérifiées sur les pages officielles des compagnies. Dernière vérification : ${d}.`,
    tableH: 'Limites du sac en cabine par compagnie', colAirline: 'Compagnie', colCm: 'Taille max. du sac (cm)', colIn: 'Pouces', colKg: 'Poids max. (animal + sac)',
    colSoft: 'Sac souple', colRev: 'Vérifié', yes: 'Oui', no: 'Non', np: 'Non publié',
    noSize: 'Ces compagnies acceptent les animaux en cabine mais ne publient pas de taille de sac. Demandez à la compagnie avant d’acheter un sac :',
    noCabinH: 'Compagnies qui n’acceptent pas les animaux en cabine', noCabin: n => `${n} compagnies de notre annuaire ne transportent pas d’animaux en cabine :`,
    softH: 'Sac souple ou caisse rigide ?',
    soft: (s, n) => `${s} des ${n} compagnies qui acceptent les animaux en cabine indiquent qu’un sac souple est accepté. Un sac souple peut se tasser un peu pour passer sous le siège, et il doit rester fermé pendant tout le vol. Quel que soit le sac, votre animal doit pouvoir s’y tenir debout, se retourner et se coucher.`,
    holdH: 'Caisses pour la soute',
    hold: (n, c) => `${n} compagnies de notre annuaire acceptent les animaux en soute comme bagage enregistré, et ${c} d’entre elles exigent une caisse rigide. Les caisses de soute suivent la réglementation IATA sur les animaux vivants : aérées sur plusieurs côtés, avec une porte sécurisée et assez de place pour que l’animal se tienne debout, se retourne et se couche.`,
    iata: 'Conseils de l’IATA pour voyager avec un animal',
    faqH: 'Questions fréquentes',
    q1: 'Quelle taille de sac pour un animal en cabine ?',
    q2: 'Quelle compagnie accepte le plus grand sac pour animal ?',
    a2: list => `Parmi les compagnies qui publient une taille, les plus grands sacs en cabine sont acceptés par ${list}. Vérifiez l’avion : certaines compagnies fixent une limite plus petite sur les avions régionaux.`,
    q3: 'Quelles compagnies acceptent les animaux les plus lourds en cabine ?',
    a3: list => `Les limites animal + sac les plus élevées de notre annuaire sont : ${list}. Des conditions de ligne et de race s’appliquent : ouvrez la page de la compagnie avant de réserver.`,
    q4: 'Faut-il une caisse rigide pour la soute ?',
    a4: (n, c) => `En général, oui : ${c} des ${n} compagnies qui transportent les animaux en soute exigent une caisse rigide. Consultez la page de votre compagnie pour ses limites de taille et de poids.`,
    cta: 'Vérifier quelles compagnies acceptent mon animal sur mon trajet', seeAll: 'Toutes les règles des compagnies',
    confirm: 'Les limites peuvent changer selon l’avion, la classe et la ligne. Confirmez toujours auprès de la compagnie avant de réserver.',
    crumbs: 'Taille du sac', linkFromIndex: 'Taille du sac pour animal par compagnie (cm et pouces)', kg: k => `${k} kg`
  }
};

const inch = cm => (Math.round(cm / 2.54 * 10) / 10).toLocaleString('en-US');
const q = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.round((s.length - 1) * p)))]; };
const range = (arr) => { const lo = q(arr, 0.25), hi = q(arr, 0.75); return lo === hi ? `${lo}` : `${lo}–${hi}`; };
const vol = d => d[0] * d[1] * d[2];
const fmtList = (items, lang) => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${lang === 'fr' ? 'et' : 'and'} ${items.at(-1)}`;

// One row per airline: every published cabin carrier size (with its label when the airline gives several).
export function carrierData(snap) {
  const reviewed = snap.airlines.filter(indexable);
  const cabin = reviewed.filter(a => a.cabin_allowed === true);
  const sized = cabin.map(a => {
    const variants = (a.cabin_dimension_variants || []).filter(v => Array.isArray(v.dimensions_cm) && v.dimensions_cm.length === 3)
      .map(v => ({ label: v.label, d: v.dimensions_cm }));
    if (!variants.length && Array.isArray(a.dimensions_cm) && a.dimensions_cm.length === 3) variants.push({ label: null, d: a.dimensions_cm });
    return { a, variants };
  }).filter(r => r.variants.length);
  const unsized = cabin.filter(a => !sized.some(r => r.a === a));
  const noCabin = reviewed.filter(a => a.cabin_allowed === false);
  const holdYes = reviewed.filter(a => a.hold?.allowed === true);
  const hardCrate = holdYes.filter(a => a.hold?.requires_hard_crate === true);
  const primary = sized.map(r => r.variants[0].d);
  const kgs = cabin.map(a => a.cabin_max_kg).filter(k => typeof k === 'number' && k > 0);
  const biggest = [...sized].map(r => { const v = r.variants.reduce((m, x) => vol(x.d) > vol(m.d) ? x : m, r.variants[0]); return { a: r.a, d: v.d, label: r.variants.length > 1 ? v.label : null }; })
    .sort((x, y) => vol(y.d) - vol(x.d)).slice(0, 3);
  const heaviest = cabin.filter(a => a.cabin_max_kg).sort((x, y) => y.cabin_max_kg - x.cabin_max_kg).slice(0, 3);
  return { reviewed, cabin, sized, unsized, noCabin, holdYes, hardCrate, softYes: cabin.filter(a => a.soft_carrier === true),
    typical: primary.length ? { l: range(primary.map(d => d[0])), w: range(primary.map(d => d[1])), h: range(primary.map(d => d[2])) } : null,
    kgRange: kgs.length ? range(kgs) : null, biggest, heaviest };
}

export function carrierPage(snap, lang = 'en') {
  const L = T[lang], K = C[lang], D = carrierData(snap);
  const date = fmtDate(snap.reviewed_on, L);
  const link = a => `<a href="${BASE[lang]}/${airlineSlug(a.name)}">${esc(a.name)}</a>`;
  const cm = d => `${d.join(' × ')}`;
  const answer1 = D.typical ? K.lead(D.sized.length, D.typical.l, D.typical.w, D.typical.h, D.kgRange) : '';
  const big = D.biggest.map(x => `${x.a.name} (${cm(x.d)} cm${x.label ? `, ${x.label}` : ''})`);
  const heavy = D.heaviest.map(a => `${a.name} (${a.cabin_max_kg} kg)`);
  const rows = [...D.sized].sort((x, y) => x.a.name.localeCompare(y.a.name)).map(({ a, variants }) => {
    const many = variants.length > 1;
    const cmCell = variants.map(v => `${many && v.label ? `${esc(v.label)}: ` : ''}${cm(v.d)}`).join('<br>');
    const inCell = variants.map(v => `${many && v.label ? `${esc(v.label)}: ` : ''}${v.d.map(inch).join(' × ')}`).join('<br>');
    const src = a.source || (a.sources || [])[0];
    return `<tr><th scope="row">${link(a)}</th><td>${cmCell}</td><td>${inCell}</td><td>${a.cabin_max_kg ? esc(K.kg(a.cabin_max_kg)) : esc(K.np)}</td>` +
      `<td>${a.soft_carrier === true ? K.yes : a.soft_carrier === false ? K.no : esc(K.np)}</td>` +
      `<td>${src ? `<a href="${esc(src)}" rel="noopener" target="_blank">${esc(fmtDate(a.reviewed_on, L) || date)}</a>` : esc(fmtDate(a.reviewed_on, L))}</td></tr>`;
  }).join('');
  const sortByName = arr => [...arr].sort((x, y) => x.name.localeCompare(y.name));
  const faq = [
    D.typical ? [K.q1, answer1] : null,
    big.length ? [K.q2, K.a2(fmtList(big, lang))] : null,
    heavy.length ? [K.q3, K.a3(fmtList(heavy, lang))] : null,
    D.holdYes.length ? [K.q4, K.a4(D.holdYes.length, D.hardCrate.length)] : null
  ].filter(Boolean);
  const body = `<nav class="pvp-crumbs"><a href="/">PawVago</a> › <a href="${BASE[lang]}">${esc(L.airlines)}</a> › ${esc(K.crumbs)}</nav>
<h1>${esc(K.h1)}</h1>
<p class="pvp-lead">${esc(answer1)}</p>
<p class="pva-note">${esc(K.reviewed(date))}</p>
<p><a class="pva-cta" href="/#journey-lab">${esc(K.cta)}</a></p>
<section><h2>${esc(K.tableH)}</h2><div class="pvc-wrap"><table class="pvc-table"><thead><tr><th scope="col">${esc(K.colAirline)}</th><th scope="col">${esc(K.colCm)}</th><th scope="col">${esc(K.colIn)}</th><th scope="col">${esc(K.colKg)}</th><th scope="col">${esc(K.colSoft)}</th><th scope="col">${esc(K.colRev)}</th></tr></thead><tbody>${rows}</tbody></table></div>
${D.unsized.length ? `<p>${esc(K.noSize)}</p><ul class="pva-list">${sortByName(D.unsized).map(a => `<li>${link(a)}${a.cabin_max_kg ? ` · ${esc(K.kg(a.cabin_max_kg))}` : ''}</li>`).join('')}</ul>` : ''}</section>
<section><h2>${esc(K.softH)}</h2><p>${esc(K.soft(D.softYes.length, D.cabin.length))}</p></section>
<section><h2>${esc(K.holdH)}</h2><p>${esc(K.hold(D.holdYes.length, D.hardCrate.length))}</p><p><a href="https://www.iata.org/en/programs/cargo/live-animals/pets/" rel="noopener" target="_blank">${esc(K.iata)}</a></p></section>
${D.noCabin.length ? `<section><h2>${esc(K.noCabinH)}</h2><p>${esc(K.noCabin(D.noCabin.length))}</p><ul class="pva-list">${sortByName(D.noCabin).map(a => `<li>${link(a)}</li>`).join('')}</ul></section>` : ''}
<section><h2>${esc(K.faqH)}</h2>${faq.map(([qq, aa]) => `<h3>${esc(qq)}</h3><p>${esc(aa)}</p>`).join('')}</section>
<p><a class="pva-cta" href="/#journey-lab">${esc(K.cta)}</a> <a href="${BASE[lang]}">${esc(K.seeAll)}</a></p>
<p class="pva-note">${esc(K.confirm)}</p>`;
  const url = `${SITE}${CARRIER_BASE[lang]}`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'PawVago', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: L.airlines, item: SITE + BASE[lang] },
      { '@type': 'ListItem', position: 3, name: K.crumbs, item: url }] },
    { '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: lang, mainEntity: faq.map(([qq, aa]) => ({ '@type': 'Question', name: qq, acceptedAnswer: { '@type': 'Answer', text: aa } })) }];
  const css = '.pvc-wrap{overflow-x:auto;margin:1rem 0}.pvc-table{border-collapse:collapse;width:100%;font-size:.93rem;background:#fff}.pvc-table th,.pvc-table td{border-bottom:1px solid #d9e2ec;padding:.5rem .6rem;text-align:left;vertical-align:top}.pvc-table thead th{background:#f0f4f8;position:sticky;top:0}.pvc-table tbody th{font-weight:600}';
  return layout({ lang, title: K.title, desc: K.desc(D.sized.length, date), path: l => CARRIER_BASE[l], body, jsonld: ld, css });
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow', 'GET, HEAD'); return res.status(405).end(); }
  const lang = req.query?.lang === 'fr' ? 'fr' : 'en';
  const L = T[lang];
  const host = req.headers?.host;
  const origin = host && /^[a-z0-9.-]+(:\d+)?$/i.test(host) ? `https://${host}` : SITE;
  try {
    const snap = await loadSnapshot(origin);
    const slug = String(req.query?.slug || '').toLowerCase().slice(0, 100);
    let html;
    if (req.query?.view === 'carrier') html = carrierPage(snap, lang);
    else if (!slug) html = indexPage(snap, lang);
    else {
      const a = snap.airlines.find(x => airlineSlug(x.name) === slug);
      if (!a) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        return res.status(404).send(layout({ lang, title: L.notFound, desc: '', robots: 'noindex',
          body: `<h1>${esc(L.notFound)}</h1><p><a href="${BASE[lang]}">${esc(L.seeAll)}</a></p>` }));
      }
      html = airlinePage(a, snap, lang);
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
