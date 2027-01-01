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
    idxLead: (n, a, b) => `Cabin and hold rules for dogs and cats on ${n} airlines: weight limits, carrier sizes and short-nosed breed restrictions. Each one was checked against the airline's official pages between ${a} and ${b}, and shows its own check date.`,
    idxUnverified: names => `Listed but not yet verified: ${names}. Contact the airline for its pet rules.`, checked: 'checked', notVerified: 'not yet verified',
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
    idxLead: (n, a, b) => `Règles en cabine et en soute pour les chiens et les chats sur ${n} compagnies : poids maximum, dimensions du sac et races à nez court. Chacune a été vérifiée sur les pages officielles de la compagnie entre le ${a} et le ${b}, et indique sa propre date de vérification.`,
    idxUnverified: names => `Dans la liste mais pas encore vérifié : ${names}. Contactez la compagnie pour connaître ses règles.`, checked: 'vérifié le', notVerified: 'pas encore vérifié',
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

function layout({ lang, title, desc, path, body, jsonld, robots = 'index,follow', css = '', scripts = '', faPath = null }) {
  const L = T[lang];
  const alt = path ? Object.keys(BASE).map(l => `<link rel="alternate" hreflang="${l}" href="${SITE}${esc(path(l))}">`).join('') + (faPath ? `<link rel="alternate" hreflang="fa" href="${SITE}${esc(faPath)}">` : '') +
    `<link rel="alternate" hreflang="x-default" href="${SITE}${esc(path('en'))}">` : '';
  const self = path ? path(lang) : BASE[lang];
  const switcher = path ? Object.keys(BASE).map(l => `<a href="${esc(path(l))}" lang="${l}"${l === lang ? ' aria-current="true"' : ''}>${l.toUpperCase()}</a>`).join('') : '';
  return `<!doctype html><html lang="${lang}" dir="ltr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} | PawVago</title>
<meta name="description" content="${esc(desc)}"><meta name="robots" content="${robots}"><meta name="theme-color" content="#1E3A5F">
${robots.startsWith('noindex') && !path ? '' : `<link rel="canonical" href="${SITE}${esc(self)}">`}${alt}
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
<header class="pvp-top"><a class="pvp-brand" href="${lang === 'fr' ? '/fr/' : '/'}"><img src="/assets/logo.svg" alt="" width="28" height="28">PawVago</a><nav class="pvp-lang" aria-label="Language">${switcher ? switcher + (faPath ? `<a href="${esc(faPath)}" lang="fa">فارسی</a>` : '') : `<a href="${BASE[lang]}">${esc(L.airlines)}</a><a href="/places">${esc(L.places)}</a>`}</nav></header>
<main class="pvp-main">${body}</main>
<footer class="pvp-foot"><p>${esc(L.foot)}</p><p><a href="/about">PawVago</a> · <a href="/mentions-legales">Mentions légales</a> · <a href="/confidentialite">Confidentialité / Privacy</a> · SIREN 133 507 962 · <a href="mailto:contact@pawvago.com">contact@pawvago.com</a></p></footer>${scripts}
</body></html>`;
}

// Focused navigation based on observed search intent; only existing, reviewed pages are linked.
// This date reflects a real index-page navigation change, not a new policy review.
export const AIRLINE_SEARCH_LINK_UPDATED = '2026-12-26';
// The last change to the airline directory pages themselves (check dates, counts and labels).
export const AIRLINE_INDEX_UPDATED = '2026-12-30';
const AIRLINE_SEARCH_LINKS = { en: ['GQ','QP','ME','XQ','AF','KL'], fr: ['BF','SS','TX','UU','XK','TS','UX'] };
function priorityAirlineLinks(snap, lang) {
  const rows = AIRLINE_SEARCH_LINKS[lang].map(id => snap.airlines.find(a => a.id === id && indexable(a))).filter(Boolean);
  return rows.length ? `<section aria-labelledby="pva-priority-links"><h2 id="pva-priority-links">${lang === 'fr' ? 'Règles pour voyager avec un animal par compagnie' : 'Find pet travel rules for your airline'}</h2><ul class="pva-list">${rows.map(a => `<li><a href="${BASE[lang]}/${airlineSlug(a.name)}">${esc(lang === 'fr' ? `${a.name} : voyager avec son animal` : `${a.name} pet travel rules`)}</a></li>`).join('')}</ul></section>` : '';
}

export function indexPage(snap, lang = 'en') {
  const L = T[lang];
  const list = snap.airlines.filter(a => a.policy_status !== 'ceased_operations');
  // Counts only name airlines whose rules were checked on an official page; the others are listed and labelled.
  const reviewed = list.filter(indexable), unverified = list.filter(a => !indexable(a));
  const dates = reviewed.map(a => a.reviewed_on).filter(Boolean).sort();
  const checkedOn = a => indexable(a) && a.reviewed_on
    ? `<small class="pva-checked">${esc(L.checked)} <time datetime="${esc(a.reviewed_on)}">${esc(fmtDate(a.reviewed_on, L))}</time></small>`
    : `<small class="pva-checked pva-unverified">${esc(L.notVerified)}</small>`;
  const regions = [...new Set(list.map(a => a.region))].sort((a, b) => L.region(a).localeCompare(L.region(b)));
  const body = `<nav class="pvp-crumbs"><a href="${lang === 'fr' ? '/fr/' : '/'}">PawVago</a> › ${esc(L.airlines)}</nav>
<h1>${esc(L.idxH1)}</h1>
<p class="pvp-lead">${esc(L.idxLead(reviewed.length, fmtDate(dates[0], L), fmtDate(dates.at(-1), L)))}</p>
${unverified.length ? `<p class="pva-note">${esc(L.idxUnverified(unverified.map(a => a.name).join(', ')))}</p>` : ''}
<p><a class="pva-cta" href="${lang === 'fr' ? '/fr/' : '/'}#journey-lab">${esc(L.checkTrip)}</a></p>
<p><a href="${TOOL_BASE[lang]}">${esc(P[lang].toolLink)}</a> · <a href="${PET_BASE[lang]}">${esc(P[lang].h1)}</a> · <a href="${CARRIER_BASE[lang]}">${esc(C[lang].linkFromIndex)}</a></p>
${priorityAirlineLinks(snap, lang)}
${regions.map(r => `<section><h2>${esc(L.region(r))}</h2><ul class="pva-list">${list.filter(a => a.region === r).sort((x, y) => x.name.localeCompare(y.name))
    .map(a => `<li><a href="${BASE[lang]}/${airlineSlug(a.name)}">${esc(a.name)}${indexable(a) && a.pet_request_urls ? (lang === 'fr' ? ' – formulaire et conditions' : ' – pet form and policy') : ''}</a> · ${esc(a.cabin_allowed === true ? (scopedWeight(a,lang)||L.listCabin(a.cabin_max_kg)) : a.cabin_allowed === false ? L.listNoCabin : L.listNp)} ${checkedOn(a)}</li>`).join('')}</ul></section>`).join('')}
${lang === 'en' ? `<p class="pva-note">${esc(snap.quality || '')}</p>` : ''}`;
  return layout({ lang, title: L.idxTitle, desc: L.idxDesc(reviewed.length), path: l => BASE[l], faPath: FA_BASE, body,
    css: '.pva-list li{break-inside:avoid}.pva-checked{display:block;color:#52606d;font-size:.82rem}.pva-unverified{color:#9b2b20;font-weight:700}',
    jsonld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: L.idxH1, url: `${SITE}${BASE[lang]}`, inLanguage: lang } });
}

const HUBS = {
  en: [['Flying with a dog or cat: airlines that accept pets', '/pet-friendly-airlines'], ['Pet carrier size by airline', '/airline-pet-carrier-size'],
    ['Which airlines take my pet?', '/which-airlines-take-my-pet'], ['Entry rules by destination', '/guides']],
  fr: [['Voyager avec son chien ou son chat en avion', '/fr/compagnies-aeriennes-animaux'], ['Taille du sac de transport par compagnie', '/fr/taille-sac-animal-avion'],
    ['Quelle compagnie accepte mon animal ?', '/fr/quelle-compagnie-accepte-mon-animal'], ['Règles d\u2019entrée par pays', '/fr/guides']]
};
const hubLinks = lang => `<section><h2>${lang === 'fr' ? 'Comparer et préparer' : 'Compare and prepare'}</h2><ul class="pva-list">${HUBS[lang].map(([t, h]) => `<li><a href="${h}">${esc(t)}</a></li>`).join('')}</ul></section>`;

// Booking actions are visible without client JS. Use only a reviewed airline's
// own published form, never a URL from a search parameter or an external host.
function bookingGuide(a, lang) {
  if (!indexable(a) || !a.reservation_required || !a.cabin_allowed) return null;
  const url = a.pet_request_urls?.[lang] || a.pet_request_urls?.en;
  if (!url || !a.sources?.includes(url) || !URL.canParse(url) || !URL.canParse(a.source) ||
      !url.startsWith('https://') || new URL(url).origin !== new URL(a.source).origin) return null;
  const fr = lang === 'fr';
  const kg = a.cabin_max_kg, size = dims(a.dimensions_cm), h = a.hold, hours = a.reservation_hours;
  if (a.id === 'GQ') {
    const policy = url.replace(/\/live-animal-acceptance$/, '');
    return {
      url, policy: a.sources.includes(policy) ? policy : a.source,
      destination: fr ? ['/fr/guides/grece', 'Formalités pour entrer en Grèce avec un animal'] : ['/guides/greece', 'Pet entry rules for Greece'],
      title: fr ? 'SKY express – Formulaire et sac pour animal en cabine' : 'SKY express pet in cabin form and carrier size',
      lead: fr
        ? `Pour un chien ou un chat en cabine, remplissez le formulaire en ligne obligatoire. Le sac ne doit pas dépasser ${size} et l’ensemble animal et sac est limité à ${kg} kg. Les vols depuis ou vers le Royaume-Uni sont exclus.`
        : `Complete the mandatory online form to fly with a dog or cat in the cabin. The carrier must fit within ${size} and weigh no more than ${kg} kg with your pet inside. Pets cannot fly to or from the UK.`,
      desc: fr
        ? `Accédez au formulaire officiel SKY express pour un animal en cabine. Sac de ${size} maximum, ${kg} kg avec l’animal. Réservez au moins ${hours} h avant le vol.`
        : `Open the official SKY express pet in cabin form. Book at least ${hours} hours ahead. The carrier limit is ${size} and ${kg} kg including your pet.`,
      action: fr ? 'Remplir le formulaire sur SKY express' : 'Open the SKY express cabin form',
      steps: fr ? [
        `Réservez la place de votre animal au moins ${hours} h avant le départ. Un seul animal est admis par passager.`,
        'Préparez le numéro du vol, le code de réservation, la date et les aéroports de départ et d’arrivée. Remplissez le formulaire et gardez une copie imprimée.',
        'Présentez-vous à l’enregistrement au moins une heure avant le départ avec le carnet de santé.'
      ] : [
        `Reserve pet space at least ${hours} hours before departure. Each passenger may bring one pet.`,
        'Have your flight number, confirmation code, date and departure and arrival airports ready for the online form. SKY express recommends bringing a printed copy.',
        'Bring the health booklet to check-in at least one hour before departure.'
      ],
      cabin: fr
        ? `Oui, à partir de 12 semaines, si le sac ne dépasse pas ${size} et si le poids total reste dans la limite de ${kg} kg. Un sac souple est préférable. L’animal doit pouvoir se tenir debout, bouger et se coucher.`
        : `Yes, from 12 weeks of age. Use a carrier no larger than ${size} and keep the total within ${kg} kg. A soft bag is preferred. Your pet must have room to stand, move and lie down.`,
      holdLabel: fr ? `Uniquement sur ${h.aircraft_only}` : `${h.aircraft_only} aircraft only`,
      hold: fr
        ? `Uniquement sur un appareil ${h.aircraft_only}. L’animal et sa caisse doivent peser ensemble plus de ${h.min_combined_kg_exclusive} kg et au maximum ${h.max_combined_kg} kg. Faites confirmer le type d’avion avant de réserver.`
        : `Only on ${h.aircraft_only} aircraft. Your pet and crate together must weigh more than ${h.min_combined_kg_exclusive} kg and no more than ${h.max_combined_kg} kg. Confirm the aircraft before booking.`,
      question: fr ? 'Quels justificatifs présenter avec le formulaire SKY express ?' : 'What do I need besides the SKY express pet form?',
      answer: fr
        ? 'Prévoyez le carnet de santé. La compagnie exige une puce électronique et une vaccination complète effectuée au moins 21 jours avant le vol et encore valide le jour du départ. Pour les races à museau court, vérifiez les recommandations de la compagnie avant de réserver.'
        : 'Bring the health booklet. The airline requires a microchip and a full vaccination record. Vaccinations must be completed at least 21 days before the flight and still be valid on departure. For short-nosed breeds, check the airline’s advice before booking.'
    };
  }
  if (a.id === 'QP') return {
    url, policy: a.source,
    destination: fr ? ['/fr/guides/inde', 'Formalités pour entrer en Inde avec un animal'] : ['/guides/india', 'Pet entry rules for India'],
    title: fr ? 'Akasa Air – Taille du sac et réservation en Inde' : 'Akasa Air pet policy, carrier size and booking',
    lead: fr
      ? `Akasa Air accepte les chiens et les chats dès 3 mois, uniquement sur les vols intérieurs sans escale en Inde. En cabine, le poids de l’animal et du sac est limité à ${kg} kg.`
      : `Akasa Air accepts cats and dogs aged 3 months or older on non-stop flights within India only. The cabin limit is ${kg} kg including the carrier.`,
    desc: fr
      ? `Vols sans escale en Inde uniquement. Sac de 19 × 12,6 × 10 pouces maximum (environ ${size}), ${kg} kg avec l’animal. Réservez au moins ${hours} h avant le vol.`
      : `On non-stop flights within India, Akasa allows ${kg} kg including the carrier. Check the 19 × 12.6 × 10 inch limit and request a spot at least ${hours} hours ahead.`,
    action: fr ? 'Faire la demande sur Akasa Air (en anglais)' : 'Request pet travel on Akasa Air',
    steps: fr ? [
      'Vérifiez que le vol est sans escale. La compagnie limite les places à deux animaux en cabine et un en soute.',
      `Réservez au moins ${hours} h avant le départ. Attendez la confirmation de la compagnie après votre demande.`,
      'Téléchargez le document « Indemnity Form » sur la page officielle Pets on Akasa et préparez vos justificatifs vétérinaires.'
    ] : [
      'Check that your flight is non-stop. Space is limited to two pets in the cabin and one in the hold.',
      `Book at least ${hours} hours before departure. Ask Akasa to confirm your pet’s place after you submit the request.`,
      'Download the Indemnity Form from the official Pets on Akasa page and prepare your veterinary documents.'
    ],
    cabin: fr
      ? `Oui, sur un vol intérieur sans escale en Inde. Le sac mesure au maximum 19 × 12,6 × 10 pouces (environ ${size}). Le poids total avec l’animal ne doit pas dépasser ${kg} kg.`
      : `Yes, on a non-stop flight within India. The bag may measure up to 19 × 12.6 × 10 inches (about ${size}). Weigh the bag with your pet inside to check the ${kg} kg limit.`,
    holdLabel: fr ? 'Vols intérieurs sans escale en Inde' : 'Non-stop flights within India',
    hold: fr
      ? `À l’aéroport, l’enregistrement est possible jusqu’à ${h.max_combined_kg} kg, caisse comprise. Au-delà, contactez le terminal de fret. Vérifiez les restrictions de race avant de réserver.`
      : `Airport check-in covers up to ${h.max_combined_kg} kg including the crate. For a heavier animal and crate, contact the cargo terminal separately. Check breed restrictions before booking.`,
    question: fr ? 'Quels documents vétérinaires demande Akasa Air ?' : 'Which veterinary documents does Akasa Air require?',
    answer: fr
      ? 'Demandez à un vétérinaire agréé une attestation de vaccination et un certificat de santé dans les 72 heures précédant le voyage. Akasa indique que le certificat de santé reste valable 15 jours à compter de sa délivrance.'
      : 'Obtain validated vaccination and health certificates from a registered vet within 72 hours of travel. Akasa says the health certificate stays valid for 15 days from issue.'
  };
  return null;
}

function requestPanel(guide, lang) {
  if (!guide) return '';
  return `<section class="pva-box pva-request" id="pet-request">
<h2>${lang === 'fr' ? 'Préparer la réservation' : 'How to book your pet’s place'}</h2>
<ol>${guide.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
<a class="pva-cta" href="${esc(guide.url)}" rel="noopener" target="_blank">${esc(guide.action)} ↗</a>
<a class="pva-policy" href="${esc(guide.policy)}" rel="noopener" target="_blank">${lang === 'fr' ? 'Conditions de la compagnie' : 'Official pet policy'} ↗</a></section>`;
}

// A route-specific exclusion must qualify the general size/acceptance answer.
function transaviaUkNotice(a, lang) {
  if (!['HV', 'TO'].includes(a.id) || !a.cabin_blocked_countries?.includes('GB') || !a.hold?.blocked_countries?.includes('GB')) return '';
  return lang === 'fa' ? 'حمل حیوان خانگی معمولی در کابین و قسمت بار همراه در پروازهای به مقصد یا از مبدأ بریتانیا ممنوع است.'
    : lang === 'fr' ? 'Les animaux de compagnie ordinaires ne sont acceptés ni en cabine ni en soute sur les vols au départ ou à destination du Royaume-Uni.'
    : 'Ordinary pets are not accepted in the cabin or checked hold on flights to or from the United Kingdom.';
}

// Searchable, answer-first FAQs on reviewed airline pages. These are summaries of the existing
// structured policy, not new airline rules. Documents depend on origin, transit and destination.
// The ITA standard cabin weight is route-dependent, and food counts in the total.
function itaWeight(a, lang) {
  if (a.id !== 'AZ' || !a.cabin_domestic_weight_limit) return '';
  const international=a.cabin_max_kg, domestic=a.cabin_domestic_weight_limit.max_combined_kg;
  return lang === 'fa' ? `${international} کیلوگرم بین‌المللی / ${domestic} کیلوگرم داخل ایتالیا (حیوان + کیف + غذا)`
    : lang === 'fr' ? `${international} kg international / ${domestic} kg en Italie (animal + sac + nourriture)`
    : `${international} kg international / ${domestic} kg within Italy (pet + carrier + food)`;
}
// Only route-scoped and strict-boundary limits need a special label.
function scopedWeight(a, lang) {
  if (a.cabin_regional_max_kg) return lang === 'fa'
    ? `${a.cabin_regional_max_kg} کیلوگرم منطقه‌ای / ${a.cabin_max_kg} کیلوگرم فراآتلانتیک (حیوان + کیف)`
    : lang === 'fr' ? `${a.cabin_regional_max_kg} kg régional / ${a.cabin_max_kg} kg transatlantique (animal + sac)`
    : `${a.cabin_regional_max_kg} kg regional / ${a.cabin_max_kg} kg transatlantic (pet + carrier)`;
  if (a.cabin_max_kg_exclusive) return lang === 'fa' ? `کمتر از ${a.cabin_max_kg} کیلوگرم (حیوان + کیف)`
    : lang === 'fr' ? `Moins de ${a.cabin_max_kg} kg (animal + sac)` : `Less than ${a.cabin_max_kg} kg (pet + carrier)`;
  return '';
}
function holdRegionalWeight(a,lang) {
  if (!a.hold?.regional_max_combined_kg) return '';
  const h=a.hold;
  return lang==='fa' ? `${h.regional_max_combined_kg} کیلوگرم منطقه‌ای / ${h.max_combined_kg} کیلوگرم فراآتلانتیک (حیوان + باکس)`
    : lang==='fr' ? `${h.regional_max_combined_kg} kg régional / ${h.max_combined_kg} kg transatlantique (animal + caisse)`
    : `${h.regional_max_combined_kg} kg regional / ${h.max_combined_kg} kg transatlantic (pet + crate)`;
}
function itaHoldNotice(a, lang) {
  if (a.id !== 'AZ' || !a.hold?.excluded_breeds) return '';
  return lang === 'fa' ? 'رزرو جدید بار همراه برای نژادهای پوزه‌کوتاه و نژادهای فهرست رسمی ITA مانند شیتزو، پرشین و مالتیز از ۲۶ اکتبر ۲۰۲۵ ممنوع است.'
    : lang === 'fr' ? 'Depuis le 26 octobre 2025, aucune nouvelle réservation en soute (AVIH) pour les races brachycéphales ou listées par ITA, notamment Shih Tzu, Persan et Bichon maltais.'
    : 'Since 26 October 2025, new checked-hold (AVIH) bookings are prohibited for brachycephalic and ITA-listed breeds, including Shih Tzu, Persian and Maltese.';
}
export const AIRLINE_PAGE_UPDATED = '2026-12-24';
// These EN/FR travel guides changed independently of the policy review dates.
export const bookingPageUpdated = a => indexable(a) && ['SS','BF','GQ','QP'].includes(a.id) ? '2027-01-01' : null;
export const hasSearchPriorityRefresh = a => ['TX','UU','XK'].includes(a.id) && a.policy_status==='reviewed';
const priorityTravelPage = a => hasSearchPriorityRefresh(a) || !!bookingPageUpdated(a);

// Links published on the airlines' own pet travel pages. Keep forms separate from reservations.
function printForms(a, lang) {
  if (!indexable(a) || !a.cabin_allowed || !a.reservation_required || !a.reservation_hours || !a.cabin_max_kg) return null;
  const fr = lang === 'fr', hours = a.reservation_hours, kg = a.cabin_max_kg;
  const links = [];
  let title, desc, lead, instruction, holdFAQ;
  if (a.id === 'SS' && a.cabin_max_linear_cm && a.hold?.allowed && a.hold.max_combined_kg) {
    const total = a.cabin_max_linear_cm, hold = a.hold.max_combined_kg;
    title = fr ? 'Corsair – Animaux en cabine et en soute, formulaire' : 'Corsair pet policy, cabin form and hold limits';
    desc = fr
      ? `Chien ou chat sur Corsair. En cabine, ${kg} kg avec le sac et ${total} cm cumulés. En soute, ${hold} kg avec la caisse. Réservez au moins ${hours} h avant le vol.`
      : `Flying Corsair with a dog or cat? Check the ${kg} kg cabin limit, ${total} cm combined bag size and ${hold} kg hold limit. Get the cabin form and book ${hours} hours ahead.`;
    lead = fr
      ? `En cabine, votre chien ou chat et son sac souple peuvent peser jusqu’à ${kg} kg. Le sac doit tenir sous le siège et la somme de ses trois dimensions ne doit pas dépasser ${total} cm. La cabine est exclue au départ et à destination de Maurice. En soute, la limite est de ${hold} kg, caisse rigide comprise.`
      : `In the cabin, your dog or cat and soft carrier can weigh up to ${kg} kg. The bag must fit under the seat and its length, width and height must add up to ${total} cm or less. Cabin pets cannot fly to or from Mauritius. The hold limit is ${hold} kg including the rigid crate.`;
    instruction = fr ? 'Pour la cabine, remplissez et imprimez le formulaire PETC à remettre à l’enregistrement.'
      : 'For cabin travel, complete and print the PETC form and hand it in at check-in.';
    holdFAQ = fr
      ? [`Mon chien peut-il voyager en soute sur Corsair ?`, `Oui, si le poids total du chien et de sa caisse rigide dépasse ${kg} kg sans dépasser ${hold} kg. Au-delà de ${hold} kg, contactez le service de fret. Confirmez la place de votre chien au moins ${hours} h avant le vol.`]
      : ['Can my dog fly in the hold on Corsair?', `Yes, if your dog and rigid crate together weigh more than ${kg} kg and no more than ${hold} kg. Above ${hold} kg, contact the cargo service. Confirm your dog’s place at least ${hours} hours before the flight.`];
    links.push(['https://www.flycorsair.com/sites/default/files/2026-11/PETC_2.pdf', fr ? 'Formulaire cabine Corsair (PDF)' : 'Corsair cabin form (PDF)']);
  } else if (a.id === 'BF' && a.dimensions_cm?.length === 3 && a.hold?.allowed) {
    const size = dims(a.dimensions_cm);
    title = fr ? 'French bee – Animaux, sac cabine et formulaires' : 'French bee pet carrier size and travel forms';
    desc = fr
      ? `Sur French bee, le sac souple en cabine est limité à ${size} et ${kg} kg avec l’animal. Réservez au moins ${hours} h avant le vol. Formulaires cabine et soute.`
      : `French bee allows a soft carrier up to ${size} and ${kg} kg including your pet in the cabin. Check breed exclusions and get the cabin or hold form.`;
    lead = (fr ? `Pour la cabine, prévoyez un sac souple de ${size} maximum, avec une limite de ${kg} kg pour l’animal et le sac réunis. `
      : `For the cabin, use a soft carrier no larger than ${size}. Your pet and bag together must weigh no more than ${kg} kg. `) + priorityCarrierNotice(a, lang);
    instruction = fr ? 'Choisissez la déclaration de conformité correspondant au mode de transport confirmé par French bee.'
      : 'Choose the declaration for the travel option confirmed by French bee.';
    const base = 'https://www.frenchbee.com/sites/default/files/';
    links.push([base + (fr ? '2023-05/FBU-FORM-COM-2023FR_0.pdf' : '2023-09/FBU-FORM-COM-09-Rev01-(PETC-ENG).pdf'), fr ? 'Déclaration cabine (PDF)' : 'Cabin declaration (PDF)']);
    links.push([base + (fr ? 'flatten_pdf_642d1d6b40255_279657f63f68a7b0519505d5a75ba092_642d1d6672c9d.pdf' : 'flatten_pdf_642d1e4a24644_34d84a01760786e758f5f1c08510532b_642d1e45d313e.pdf'), fr ? 'Déclaration soute (PDF)' : 'Hold declaration (PDF)']);
  } else return null;
  if (!URL.canParse(a.source) || links.some(([href]) => new URL(href).origin !== new URL(a.source).origin)) return null;
  const when = fr ? `Contactez ${a.name} au moins ${hours} h avant le départ pour réserver la place de votre animal.`
    : `Contact ${a.name} at least ${hours} hours before departure to reserve your pet’s place.`;
  const panel = `<section class="pva-box pva-request" id="pet-forms">
<h2>${fr ? 'Réservation et documents à imprimer' : 'Booking and forms to print'}</h2>
<p>${esc(when)} ${esc(instruction)}</p>
${links.map(([href, label]) => `<a class="pva-policy" href="${esc(href)}" rel="noopener" target="_blank">${esc(label)} ↗</a>`).join(' ')}</section>`;
  return { title, desc, lead, panel, holdFAQ, urls: links.map(([href]) => href) };
}
function priorityCarrierTitle(a, lang) {
  if (hasSearchPriorityRefresh(a)) return lang==='fr'
    ? `${a.name} : voyager avec un chien ou un chat en cabine ou en soute`
    : `${a.name} pet travel: dogs and cats in cabin or hold`;
  return '';
}
function priorityCarrierNotice(a, lang) {
  if (a.id==='BF') return lang==='fa'?'فرنچ بی نژادهای پوزه‌کوتاه را در کابین و بار نمی‌پذیرد؛ متن قدیمی درباره بولداگ متفاوت است، تأیید کتبی بگیرید. رفت‌وبرگشت پاپیته ممنوع است.':lang==='fr'?'French bee exclut les races brachycéphales en cabine et en soute dans ses rubriques actuelles ; une ancienne mention sur les bouledogues diffère, demandez une confirmation écrite. Pas de transport animal vers ou depuis Papeete.':'French bee’s current cabin and hold sections exclude short-nosed breeds; older bulldog wording differs, so seek written confirmation. No pet transport to or from Papeete.';
  if (a.id==='TX' && a.cabin_regional_max_kg) return lang==='fa'?'سقف وزن به نوع پرواز بستگی دارد. نژادهای پوزه‌کوتاه در بار و حمل تجاری فراآتلانتیک ممنوع‌اند؛ بار منطقه‌ای فقط بدون اتصال به پرواز دوربرد. بار در St Barth Commuter پذیرفته نمی‌شود. از ایرلاین تأیید بگیرید.':lang==='fr'?'Les limites dépendent du réseau. Les races brachycéphales sont exclues de la soute et du fret transatlantiques ; en régional, soute uniquement sans correspondance long-courrier. Pas de soute sur St Barth Commuter. Confirmez chaque vol.':'Limits depend on the network. Short-nosed breeds are excluded from transatlantic hold and freight; regional hold only without a long-haul connection. No hold on St Barth Commuter. Confirm each flight.';
  if (a.id==='UU' && a.cabin_max_kg_exclusive) return lang==='fa'?'در وزن دقیقاً ۸ کیلوگرم درباره حمل در بار از ایرلاین تأیید بگیرید. سگ‌های دسته ۱ و ۲ در کابین و بار پذیرفته نمی‌شوند؛ توقف بانکوک حداقل ۴ ساعت است.':lang==='fr'?'Pour un poids total de 8 kg exactement, demandez à la compagnie de confirmer la soute. Chiens de catégories 1 et 2 exclus de la cabine et de la soute ; correspondance à Bangkok d’au moins 4 heures.':'At exactly 8 kg combined, confirm hold arrangements with the airline. Category 1 and 2 dogs are excluded from cabin and hold; Bangkok connections require at least 4 hours.';
  if (a.id==='XK' && a.cabin_max_linear_cm) return lang==='fa'?'کیف نرم: مجموع سه بُعد تا ۱۱۵ سانتی‌متر و باید زیر صندلی جا شود. نژادهای پوزه‌کوتاه و نژادهای فهرست ایرلاین در بار همراه ممنوع‌اند.':lang==='fr'?'Sac souple : somme des trois dimensions de 115 cm maximum, sous le siège. Races brachycéphales et races listées interdites en soute.':'Soft carrier: maximum combined dimensions 115 cm, fitting under the seat. Short-nosed and listed breeds are excluded from checked hold.';
  if (a.id==='SS') return lang==='fa'?'کیف نرم کابین: مجموع سه بُعد تا ۱۱۵ سانتی‌متر، باید زیر صندلی جا شود. پروازهای به یا از موریس در کابین مجاز نیستند.':'fr'===lang?'Sac souple : somme des trois dimensions 115 cm maximum, sous le siège. Cabine interdite vers ou depuis Maurice.':'Soft carrier: maximum combined dimensions 115 cm, fitting under the seat. Cabin pets excluded to or from Mauritius.';
  return '';
}
function searchAnswers(a, lang, cabinDims) {
  const fr = lang === 'fr', n = a.name, h = a.hold || {};
  const ordinaryRefused = a.cabin_allowed === false && h.allowed === false;
  const countryNames = codes => {
    const names = new Intl.DisplayNames([fr ? 'fr' : 'en'], { type:'region' });
    return [...new Set(codes || [])].map(c => names.of(c) || c).join(', ');
  };
  const singleSize = a.cabin_allowed === true && !a.cabin_dimension_variants?.length && Array.isArray(a.dimensions_cm) && a.dimensions_cm.length === 3 ? dims(a.dimensions_cm) : null;
  const sizeTitle = priorityCarrierTitle(a,lang) || (a.cabin_allowed === true && cabinDims ? (fr
    ? `${n} : dimensions du sac en cabine${singleSize ? ` (${singleSize})` : ' selon le vol'}`
    : `${n} pet carrier size${singleSize ? ` (${singleSize})` : ' by aircraft'} and cabin rules`) : null);
  const size = a.cabin_allowed === false ? (fr ? `${n} ne publie pas de taille autorisée pour un animal de compagnie en cabine, car ce transport n’est pas accepté.` : `${n} does not accept ordinary pets in the cabin, so there is no approved cabin bag size for them.`)
    : a.cabin_allowed !== true ? (fr ? 'La possibilité de voyager avec un animal en cabine doit être confirmée auprès de la compagnie.' : 'Confirm whether ordinary pets are accepted in the cabin directly with the airline.')
    : ['SS','XK'].includes(a.id) && a.cabin_max_linear_cm ? (fr ? 'La compagnie publie une limite cumulée de 115 cm, et non trois longueurs individuelles.' : 'The airline publishes a 115 cm combined limit, not three separate dimensions.')
    : cabinDims ? (fr ? `Les dimensions publiées par ${n} sont : ${cabinDims}.` : `The published cabin carrier limits for ${n} are: ${cabinDims}.`)
    : (fr ? `${n} ne publie pas de dimensions complètes dans notre référence. Demandez les limites du vol avant tout achat.` : `Our reviewed reference has no complete cabin carrier dimensions for ${n}. Ask the airline about your flight before buying a bag.`);
  const sizeExtra = a.cabin_allowed === true ? [
    scopedWeight(a,lang) || itaWeight(a,lang) || (a.cabin_max_kg ? (fr ? `Poids total maximal animal + sac : ${a.cabin_max_kg} kg.` : `Maximum combined pet and carrier weight: ${a.cabin_max_kg} kg.`) : ''),
    a.cabin_pet_max_kg ? (fr ? `Poids maximal de l’animal seul : ${a.cabin_pet_max_kg} kg.` : `Maximum pet-only weight: ${a.cabin_pet_max_kg} kg.`) : '',
    (a.cabin_max_linear_cm || a.max_linear_cm) ? (fr ? `Somme maximale des trois dimensions : ${a.cabin_max_linear_cm || a.max_linear_cm} cm.` : `Maximum sum of the three dimensions: ${a.cabin_max_linear_cm || a.max_linear_cm} cm.`) : '',
    a.soft_carrier === true ? (fr ? 'Sac souple accepté.' : 'Soft-sided carrier accepted.') : '',
    fr ? 'Les dimensions seules ne garantissent pas l’acceptation : vérifiez la ligne, l’avion, la race et le confort de votre animal.' : 'Dimensions alone do not ensure acceptance: confirm the route, aircraft, breed and pet comfort with the airline.'
  ].filter(Boolean).join(' ') : '';
  const docs = ordinaryRefused ? (fr ? 'Les animaux de compagnie ordinaires ne sont pas acceptés en cabine ni en soute comme bagage enregistré. Les chiens d’assistance relèvent de règles distinctes à vérifier auprès de la compagnie.' : 'Ordinary pets are not accepted in the cabin or as checked baggage. Assistance dogs have separate rules; confirm these with the airline.')
    : (fr ? `Les documents nécessaires avec ${n} dépendent du départ, des escales et du pays de destination. Selon le trajet, préparez un passeport ou certificat sanitaire, la preuve de puce et de vaccination antirabique, et tout permis ou test exigé. Confirmez auprès de la compagnie et des autorités avant de réserver.`
      : `Documents for travel with ${n} depend on the departure, transit and destination countries. Depending on the route, you may need a pet passport or health certificate, microchip and rabies vaccination records, and any required permit or test. Confirm with the airline and destination authorities before booking.`);
  const routeNotice = transaviaUkNotice(a, lang);
  const restrictions = [routeNotice,itaHoldNotice(a,lang),priorityCarrierNotice(a,lang)].filter(Boolean);
  // Old Etihad data listed the USA in both directions. Keep the question transparent until the route-specific update lands.
  const both = (a.cabin_blocked_countries || []).filter(c => !(a.id === 'EY' && c === 'US'));
  if (a.cabin_allowed === true) {
    if (both.length) restrictions.push(fr ? `Cabine exclue pour les vols à destination ou au départ de : ${countryNames(both)}.` : `Cabin pets excluded on flights to or from: ${countryNames(both)}.`);
    if (a.cabin_blocked_origins?.length) restrictions.push(fr ? `Départs exclus en cabine : ${countryNames(a.cabin_blocked_origins)}.` : `Cabin pets excluded on departures from: ${countryNames(a.cabin_blocked_origins)}.`);
    if (a.cabin_blocked_destinations?.length) restrictions.push(fr ? `Destinations exclues en cabine : ${countryNames(a.cabin_blocked_destinations)}.` : `Cabin pets excluded on flights to: ${countryNames(a.cabin_blocked_destinations)}.`);
    if (a.cabin_country_allowlist?.length) restrictions.push(fr ? `Périmètre géographique publié pour la cabine : ${countryNames(a.cabin_country_allowlist)}. Vérifiez le trajet exact.` : `Published geographical scope for cabin travel: ${countryNames(a.cabin_country_allowlist)}. Check the exact route.`);
    if (a.id === 'EY' && (a.cabin_blocked_countries || []).includes('US')) restrictions.push(fr ? 'Pour les trajets liés aux États-Unis, vérifiez directement les règles de la compagnie et du pays de destination.' : 'For US-related routes, confirm the directional restrictions directly with the airline and destination authorities.');
  }
  if (a.short_nosed?.hold?.status === 'blocked') restrictions.push(fr ? 'Les chiens et chats à museau court ne sont pas acceptés en soute.' : 'Short-nosed dogs and cats are not accepted in the hold.');
  else if (a.short_nosed?.hold?.status === 'restricted' || h.snub_nosed_restricted === true) restrictions.push(fr ? 'Des restrictions de race à museau court s’appliquent en soute ; demandez à la compagnie si votre race est acceptée.' : 'Short-nosed breed restrictions apply in the hold; confirm whether your breed is accepted.');
  if (a.short_nosed?.cabin?.status === 'blocked') restrictions.push(fr ? 'Les animaux à museau court ne sont pas acceptés en cabine.' : 'Short-nosed pets are not accepted in the cabin.');
  if (a.cabin_snub_max_kg) restrictions.push(fr ? `Limite de poids publiée en cabine pour les animaux à museau court : ${a.cabin_snub_max_kg} kg.` : `Published cabin weight limit for short-nosed pets: ${a.cabin_snub_max_kg} kg.`);
  if (h.allowed === true && h.aircraft_only) restrictions.push(fr ? `Transport en soute limité aux appareils suivants : ${h.aircraft_only}.` : `Hold travel is limited to the following aircraft: ${h.aircraft_only}.`);
  if (a.nonstop_only) restrictions.push(fr ? 'Le transport est limité aux vols directs sans escale.' : 'Pet transport is limited to non-stop flights.');
  if (ordinaryRefused) restrictions.push(fr ? 'Les animaux de compagnie ordinaires ne sont acceptés ni en cabine ni comme bagage enregistré en soute.' : 'Ordinary pets are not accepted in the cabin or as checked baggage in the hold.');
  restrictions.push(fr ? 'Les conditions peuvent également dépendre de l’espèce, de la race, de la ligne, de l’avion et des correspondances. Vérifiez auprès de la compagnie avant de réserver.' : 'Other conditions can depend on species, breed, route, aircraft and connections. Confirm with the operating airline before booking.');
  return { sizeTitle, questions: [
    [fr ? `Quelles sont les dimensions du sac de transport en cabine chez ${n} ?` : `What size pet carrier is allowed in the cabin on ${n}?`, [routeNotice,priorityCarrierNotice(a,lang), size, sizeExtra].filter(Boolean).join(' ')],
    [fr ? `Quels documents pour voyager avec un animal chez ${n} ?` : `What documents are needed to travel with a pet on ${n}?`, docs],
    [fr ? `Quelles sont les restrictions pour les animaux chez ${n} ?` : `What are the pet restrictions on ${n}?`, restrictions.join(' ')]
  ] };
}

function sourceCaption(url, airline, lang) {
  const host = new URL(url).hostname.replace(/^www\./, '');
  if (airline.id === 'AF' && /Travel-Pets-Checklist-(FR|EN)\.pdf$/i.test(new URL(url).pathname))
    return lang === 'fr' ? 'Air France — liste de contrôle officielle pour un animal en cabine (PDF)' : 'Air France official cabin pet travel checklist (PDF)';
  return url === airline.source ? (lang === 'fr' ? `Règles officielles de ${airline.name} (${host})` : `${airline.name} official pet travel rules (${host})`) : host;
}

export function airlinePage(a, snap, lang = 'en') {
  const guide = bookingGuide(a, lang);
  const forms = printForms(a, lang);
  const L = T[lang];
  const yn = v => v === true ? L.yes : v === false ? L.no : L.np;
  const h = a.hold || {};
  const cabinDims = (a.cabin_dimension_variants || []).map(v => `${v.label}: ${dims(v.dimensions_cm)}`).join('; ') || dims(a.dimensions_cm);
  const holdDims = (h.dimension_variants || []).map(v => `${v.label}: ${dims(v.dimensions_cm)}`).join('; ') || dims(h.dimensions_cm);
  const rows = [
    [L.cabin, yn(a.cabin_allowed)],
    a.cabin_allowed && a.cabin_max_kg ? [L.cabinKg, scopedWeight(a,lang) || itaWeight(a,lang) || L.cabinKgV(a.cabin_max_kg)] : null,
    a.cabin_allowed && cabinDims ? [L.cabinSize, cabinDims] : ['SS','XK'].includes(a.id) && a.cabin_max_linear_cm ? [L.cabinSize,lang==='fr'?'115 cm au total (L + l + H)':'115 cm combined (L + W + H)'] : null,
    a.cabin_allowed && a.soft_carrier != null ? [L.soft, yn(a.soft_carrier)] : null,
    a.reservation_required != null ? [L.booking, a.reservation_required ? L.required : L.notRequired] : null,
    [L.hold, guide?.holdLabel || yn(h.allowed)],
    h.allowed && h.max_combined_kg ? [L.holdKg, holdRegionalWeight(a,lang) || L.holdKgV(h.max_combined_kg)] : null,
    h.allowed && holdDims ? [L.holdSize, lang === 'fr' ? holdDims.replaceAll('.', ',') : holdDims] : null,
    h.allowed && h.requires_hard_crate != null ? [L.crate, yn(h.requires_hard_crate)] : null,
    h.snub_nosed_restricted != null ? [L.snub, itaHoldNotice(a,lang) || (a.short_nosed?.hold?.status==='blocked' ? L.no : h.snub_nosed_restricted ? L.restricted : L.accepted)] : null
  ].filter(Boolean);
  const sources = [...new Set([...(a.sources || []), a.source, h.source].filter(Boolean))];
  const ceased = a.policy_status === 'ceased_operations';
  const verified = a.policy_status === 'reviewed';
  const others = snap.airlines.filter(x => x.region === a.region && x.name !== a.name && indexable(x)).slice(0, 12);
  const slug = airlineSlug(a.name);
  const cabinAnswer = scopedWeight(a,lang) ? (lang==='fr' ? `Limite cabine : ${scopedWeight(a,lang)}. Confirmez le vol exact.` : `Cabin limit: ${scopedWeight(a,lang)}. Confirm the exact flight.`) : itaWeight(a,lang) ? (lang==='fr' ? `Cabine standard : ${cabinDims} ; ${itaWeight(a,lang)}. Confirmez le vol exact.` : `Standard cabin: ${cabinDims}; ${itaWeight(a,lang)}. Confirm the exact flight.`) : a.cabin_allowed === true ? L.aCabinYes(a.name, a.cabin_max_kg, cabinDims) : a.cabin_allowed === false ? L.aCabinNo(a.name) : L.aCabinNp(a.name);
  const holdAnswer = holdRegionalWeight(a,lang) ? (lang==='fr' ? `Limites soute : ${holdRegionalWeight(a,lang)}. Confirmez le vol exact.` : `Checked-hold limits: ${holdRegionalWeight(a,lang)}. Confirm the exact flight.`) : a.id==='XK'&&a.short_nosed?.hold?.status==='blocked' ? (lang==='fr' ? 'Soute pour les chiens et chats admissibles, au maximum 75 kg caisse comprise. Les races brachycéphales et listées sont interdites en soute.' : 'Checked hold for eligible dogs and cats up to 75 kg including crate; short-nosed and listed breeds are prohibited.') : itaHoldNotice(a,lang) ? (lang==='fr' ? `${itaHoldNotice(a,lang)} Pour les autres races admissibles, maximum ${h.max_combined_kg} kg, caisse et nourriture comprises ; vérifiez l’avion.` : `${itaHoldNotice(a,lang)} For other eligible breeds, up to ${h.max_combined_kg} kg including crate and food; confirm aircraft.`) : h.allowed === true ? L.aHoldYes(h.max_combined_kg) : h.allowed === false ? L.aHoldNo(a.name) : L.aHoldNp(a.name);
  const routeNotice = transaviaUkNotice(a, lang);
  const qualify = text => [routeNotice,priorityCarrierNotice(a,lang), text].filter(Boolean).join(' ');
  const questions = [[L.qCabin(a.name), qualify(guide?.cabin || cabinAnswer)], forms?.holdFAQ || [L.qHold(a.name), qualify(guide?.hold || holdAnswer)]];
  if (itaWeight(a,lang)) questions.push(lang==='fr' ? ['Quand réserver et quel formulaire faut-il ?','Contactez ITA pour réserver au moins 48 heures avant le vol, avec les dimensions exactes. Remplissez le formulaire de transport en cabine en deux exemplaires.'] : ['When should I book and what form is required?','Contact ITA at least 48 hours before departure with the exact carrier measurements. Complete the cabin transport form in duplicate.']);
  else if (['BF','SS'].includes(a.id) && a.reservation_hours) questions.push(lang==='fr' ? [`Comment réserver un chien ou un chat avec ${a.name} ?`,`Demandez à la compagnie de réserver la place de l’animal au moins ${a.reservation_hours} h avant le vol, avec son poids, sa race et son contenant. Consultez le formulaire de transport et les conditions du pays.`] : [`How do I book a dog or cat on ${a.name}?`,`Reserve pet space with the airline at least ${a.reservation_hours} hours before departure; give the pet’s breed, weight and carrier measurements. Check the carrier form and country requirements.`]);
  else if (guide) questions.push([guide.question, guide.answer]);
  else if (verified && a.reservation_required === true && (a.cabin_allowed === true || h.allowed === true)) {
    questions.push(lang === 'fr'
      ? [`Dois-je réserver à l’avance pour mon animal avec ${a.name} ?`,
         `Oui. ${a.name} exige une réservation pour votre animal. Avant d’acheter votre billet, vérifiez auprès de la compagnie qu’il reste une place pour votre animal sur ce vol.`]
      : [`Do I need to book ahead for my pet on ${a.name}?`,
         `Yes. ${a.name} requires an advance reservation for your pet. Before buying your ticket, ask the airline to confirm space for your pet on your flight.`]);
  }
  const search = verified ? searchAnswers(a, lang, cabinDims) : null;
  if (search) questions.push(...search.questions);
  const home = lang === 'fr' ? '/fr/' : '/';
  const tripLink = `<p><a class="pva-cta" href="${home}#journey-lab${verified ? `?airline=${esc(a.id)}` : ''}">${esc(L.cta)}</a></p>`;
  // Free-text notes exist in English only: shown on the English page.
  const heading = guide?.title || forms?.title || L.h1(a.name);
  const review = fmtDate(a.reviewed_on, L);
  const notes = !guide && lang === 'en' && a.notes ? `<section class="pva-box"><h2>${esc(L.details)}</h2><p>${esc(a.notes)}</p></section>` : '';
  const body = `<nav class="pvp-crumbs"><a href="${home}">PawVago</a> › <a href="${BASE[lang]}">${esc(L.airlines)}</a> › ${esc(a.name)}</nav>
<h1>${esc(heading)}</h1>
${ceased ? `<p class="pva-box"><strong>${esc(L.ceased(a.name, fmtDate(a.ceased_on, L)))}</strong> ${esc(L.seeOthers)}</p>` : ''}
${!verified && !ceased ? `<p class="pva-box">${L.unverified}</p>` : ''}
<div data-pv-evidence>
<p class="pvp-lead">${esc(forms?.lead || qualify(guide?.lead || (search ? `${cabinAnswer} ${L.lead(a.name, review)}` : L.lead(a.name, review))))}</p>
${priorityTravelPage(a)?tripLink:""}
${forms?.panel || requestPanel(guide, lang)}
${verified && a.reviewed_on ? `<p class="pva-note">${lang === 'fr' ? 'Vérifié le' : 'Reviewed'} <time datetime="${esc(a.reviewed_on)}">${esc(review)}</time></p>` : ''}
<dl class="pva-facts">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
${notes}
<section>${questions.map(([question, answer]) => `<h2>${esc(question)}</h2><p>${esc(answer)}</p>`).join('')}</section>
</div>
${!guide && sources.length ? `<section><h2>${esc(L.sources)}</h2><ul>${sources.map(s => `<li><a href="${esc(s)}" rel="noopener" target="_blank">${esc(sourceCaption(s, a, lang))}</a></li>`).join('')}</ul></section>` : ''}
${guide ? `<p><a href="${esc(guide.destination[0])}">${esc(guide.destination[1])}</a></p>` : ''}
${priorityTravelPage(a)?"":tripLink}
<p class="pva-note">${esc(L.confirm(a.name))}</p>
${verified ? `<div data-pv-brief="airline" data-review="${esc(a.reviewed_on)}"></div>` : ''}
${hubLinks(lang)}
${others.length ? `<section><h2>${esc(L.others(L.region(a.region)))}</h2><ul class="pva-list">${others.map(x => `<li><a href="${BASE[lang]}/${airlineSlug(x.name)}">${esc(x.name)}</a></li>`).join('')}</ul></section>` : ''}`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'PawVago', item: SITE + home },
    { '@type': 'ListItem', position: 2, name: L.airlines, item: SITE + BASE[lang] },
    { '@type': 'ListItem', position: 3, name: a.name, item: `${SITE}${BASE[lang]}/${slug}` }] }];
  if (verified) ld.push({
    '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: lang,
    url: SITE + BASE[lang] + '/' + slug, name: heading,
    ...(a.reviewed_on ? { lastReviewed: a.reviewed_on } : {}),
    ...(sources.length ? { citation: [...new Set([...sources, ...(forms?.urls || [])])] } : {}),
    mainEntity: questions.map(([name, text]) => ({
      '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text }
    }))
  });
  const cabinD = a.cabin_allowed === true ? (scopedWeight(a,lang)||L.dCabin(a.cabin_max_kg)) : a.cabin_allowed === false ? L.dNoCabin : L.dCabinNp;
  const holdD = h.allowed === true ? L.dHoldYes : h.allowed === false ? L.dHoldNo : L.dHoldNp;
  return layout({ lang, title: guide?.title || forms?.title || search?.sizeTitle || L.title(a.name), desc: guide?.desc || forms?.desc || L.desc(a.name, cabinD, holdD), path: l => `${BASE[l]}/${slug}`, faPath: faIndexable(a) ? FA_BASE+'/'+slug : null, body, jsonld: ld,
    scripts: verified ? '<script src="/source-brief.js?v=1" defer></script>' : '',
    robots: verified ? 'index,follow' : 'noindex,follow' });
}

// ---------- Carrier size page: /airline-pet-carrier-size and /fr/taille-sac-animal-avion ----------
// Every number on this page is computed from the reviewed snapshot; nothing is typed by hand.
// Day of the last real edit of the wording or structure of these pages. The visible review dates stay those of the
// airline policies; the sitemap lastmod and dateModified use the later of the two.
export const PAGE_UPDATED = { carrier: '2026-12-27', pet: '2026-12-27' };
const latest = (...dates) => dates.filter(Boolean).sort().at(-1);
export const CARRIER_BASE = { en: '/airline-pet-carrier-size', fr: '/fr/taille-sac-animal-avion' };
const PVC_CSS = '.pvc-wrap{overflow-x:auto;margin:1rem 0}.pvc-table{border-collapse:collapse;width:100%;font-size:.93rem;background:#fff}.pvc-table th,.pvc-table td{border-bottom:1px solid #d9e2ec;padding:.5rem .6rem;text-align:left;vertical-align:top}.pvc-table thead th{background:#f0f4f8;position:sticky;top:0}.pvc-table tbody th{font-weight:600}';

const C = {
  en: {
    title: 'Airline pet carrier size checker: cabin limits by airline', h1: 'Airline pet carrier size checker',
    desc: n => `Enter your dog or cat carrier size in cm or inches and check it against the cabin limits of ${n} airlines, with weight limits and official sources.`,
    lead: (n, l, w, h) => `There is no universal pet carrier size: each airline sets its own cabin limit. Across the ${n} airlines that publish one, the middle half allow ${l} cm in length, ${w} cm in width and ${h} cm in height. These ranges do not describe a single approved bag.`,
    reviewed: (start, end) => `PawVago compared official airline policies reviewed from ${start} to ${end}. The table links to each source and shows its review date.`,
    examples: 'How many airlines meet these carrier dimensions?',
    example: (d, n, total) => `${d} cm — fits at least one size option at ${n} of ${total} airlines.`,
    method: 'How PawVago compares sizes',
    methodText: 'We compare the outside length, width and height in that order, without rotating or squeezing the bag. All three sides must fit the same listed option and any recorded total size cap. We count each airline once. For the ranges above, we use the first listed option per airline and the 25th and 75th percentiles for each side separately.',
    limits: 'Size alone does not confirm travel. A match may require a particular aircraft, cabin, carrier type or extra seat. Check the combined weight, your pet’s comfort, breed and route with the airline.',
    checker: 'Check your own bag', length: 'Length', width: 'Width', height: 'Height', units: 'Unit',
    compare: 'Compare sizes', reset: 'Show all', total: 'Total limit',
    skip: 'See the airline table', routeLink: 'Check your route, pet weight and breed',
    tableH: 'Cabin carrier limits by airline', colAirline: 'Airline', colCm: 'Max carrier size (cm)', colIn: 'Inches', colKg: 'Max weight (pet + carrier)',
    colSoft: 'Soft carrier', colRev: 'Reviewed', yes: 'Yes', no: 'No', np: 'Not published',
    noSize: 'We have no complete set of dimensions for these airlines. Ask the airline before buying a carrier.',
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
    title: 'Dimensions du sac en cabine par compagnie pour chien ou chat', h1: 'Comparateur de sacs de transport en cabine pour chien et chat',
    desc: n => `Comparez les dimensions de votre sac de transport avec les limites de ${n} compagnies aériennes. Taille en cm, poids avec l’animal et conditions selon l’avion.`,
    lead: (n, l, w, h) => `Il n’existe pas de taille universelle : chaque compagnie fixe ses propres limites en cabine. Parmi les ${n} compagnies qui publient des dimensions, la moitié centrale des limites est de ${l} cm en longueur, ${w} cm en largeur et ${h} cm en hauteur. Ces fourchettes ne correspondent pas à un seul sac homologué.`,
    reviewed: (start, end) => `PawVago a vérifié les règles officielles entre le ${start} et le ${end}. Chaque ligne du tableau indique la date de vérification et renvoie à la compagnie.`,
    examples: 'Quelles dimensions passent chez le plus de compagnies ?',
    example: (d, n, total) => `${d} cm — ${n} compagnies sur ${total} proposent au moins une option dont les limites couvrent ces dimensions.`,
    method: 'Comment PawVago compare les dimensions',
    methodText: 'Nous comparons la longueur, la largeur et la hauteur extérieures dans cet ordre, sans tourner ni comprimer le sac. Les trois côtés doivent respecter les limites d’une même option et le plafond cumulé éventuel. Chaque compagnie compte une fois. Les fourchettes correspondent aux 25ᵉ et 75ᵉ centiles de chaque côté, pour la première option de chaque compagnie.',
    limits: 'Les dimensions seules ne garantissent pas le transport. Le résultat peut dépendre de l’avion, de la cabine, du type de sac ou de l’achat d’un siège. Vérifiez le poids total, le confort de l’animal, sa race et le trajet auprès de la compagnie.',
    checker: 'Vérifier mon sac', length: 'Longueur', width: 'Largeur', height: 'Hauteur', units: 'Unité',
    compare: 'Comparer les dimensions', reset: 'Tout afficher', total: 'Somme maximale',
    skip: 'Voir le tableau des compagnies', routeLink: 'Vérifier le trajet, le poids et la race de mon animal',
    tableH: 'Limites du sac en cabine par compagnie', colAirline: 'Compagnie', colCm: 'Taille max. du sac (cm)', colIn: 'Pouces', colKg: 'Poids max. (animal + sac)',
    colSoft: 'Sac souple', colRev: 'Vérifié', yes: 'Oui', no: 'Non', np: 'Non publié',
    noSize: 'Les dimensions de ces compagnies sont incomplètes dans notre base. Vérifiez-les avant d’acheter un sac.',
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


// Illustrative outside measurements. The counts come from the same rows as the visible table.
const bagExamples = [[46, 28, 24], [45, 39, 21], [40, 30, 20]];
const linearLimit = a => a.cabin_max_linear_cm || a.max_linear_cm || null;
export function fitsListedSize({ a, variants }, bag) {
  const max = linearLimit(a);
  return (!max || bag.reduce((sum, n) => sum + n, 0) <= max + 1e-8) &&
    variants.some(v => bag.every((n, i) => n <= v.d[i] + 1e-8));
}

function comparisonIntro(D, K, lang, lead, start, end) {
  const samples = bagExamples.map(d => {
    const count = D.sized.filter(row => fitsListedSize(row, d)).length;
    return `<li>${esc(K.example(d.join(' × '), count, D.sized.length))}</li>`;
  }).join('');
  const fields = [K.length, K.width, K.height].map(label =>
    `<label>${esc(label)}<input type="text" inputmode="decimal" maxlength="7" required autocomplete="off"></label>`).join('');
  return `<div data-pv-evidence>
<p class="pvp-lead">${esc(lead)}</p>
<p class="pva-note">${esc(K.reviewed(start, end))}</p>
<form id="pvc-check" class="pvc-check" hidden data-pv-skip>
<h2>${esc(K.checker)}</h2>
<div class="pvc-fields">${fields}<label>${esc(K.units)}<select><option value="cm">cm</option><option value="in">${lang === 'fr' ? 'pouces' : 'inches'}</option></select></label></div>
<div class="pvc-controls"><button class="pvp-btn" type="submit">${esc(K.compare)}</button><button type="reset" class="pvp-btn pvp-ghost">${esc(K.reset)}</button></div>
<p role="status" id="pvc-status" aria-live="polite"></p>
</form>
<section class="pvc-samples" id="size-examples"><h2>${esc(K.examples)}</h2><ul>${samples}</ul>
<p>${esc(K.limits)}</p>
<details><summary>${esc(K.method)}</summary><p>${esc(K.methodText)}</p></details></section>
</div>
<p><a class="pva-cta" href="${lang === 'fr' ? '/fr/' : '/'}#journey-lab">${esc(FLY[lang].plan)}</a></p>
<p class="pvc-jumps"><a href="#carrier-table">${esc(K.skip)}</a> <a href="${TOOL_BASE[lang]}">${esc(K.routeLink)}</a></p>
<div data-pv-brief="carrier"></div>`;
}

export function carrierPage(snap, lang = 'en') {
  const L = T[lang], K = C[lang], D = carrierData(snap);
  const dates = D.sized.map(r => r.a.reviewed_on).filter(Boolean).sort();
  const date = fmtDate(dates.at(-1) || snap.reviewed_on, L);
  const start = fmtDate(dates[0] || snap.reviewed_on, L);
  const link = a => `<a href="${BASE[lang]}/${airlineSlug(a.name)}">${esc(a.name)}</a>`;
  const cm = d => `${d.join(' × ')}`;
  const answer1 = D.typical ? K.lead(D.sized.length, D.typical.l, D.typical.w, D.typical.h) : '';
  const big = D.biggest.map(x => `${x.a.name} (${cm(x.d)} cm${x.label ? `, ${x.label}` : ''})`);
  const heavy = D.heaviest.map(a => `${a.name} (${a.cabin_max_kg} kg)`);
  const rows = [...D.sized].sort((x, y) => x.a.name.localeCompare(y.a.name)).map(({ a, variants }) => {
    const many = variants.length > 1;
    const linear = linearLimit(a);
    const cmCell = variants.map(v => `<span data-pvc-size="${esc(v.d.join(','))}">${many && v.label ? `${esc(v.label)} · ` : ''}${esc(cm(v.d))}</span>`).join('<br>') +
      (linear ? `<br><small>${esc(K.total)} · ${esc(linear)} cm</small>` : '');
    const inCell = variants.map(v => `${many && v.label ? `${esc(v.label)} · ` : ''}${v.d.map(inch).join(' × ')}`).join('<br>');
    const src = a.source || (a.sources || [])[0];
    return `<tr><th scope="row">${link(a)}</th><td data-label="${esc(K.colCm)}" data-pvc-max="${esc(linear || '')}">${cmCell}</td><td data-label="${esc(K.colIn)}">${inCell}</td><td data-label="${esc(K.colKg)}">${(scopedWeight(a,lang)||itaWeight(a,lang)) ? esc(scopedWeight(a,lang)||itaWeight(a,lang)) : a.cabin_max_kg ? esc(scopedWeight(a,lang)||K.kg(a.cabin_max_kg)) : esc(K.np)}</td>` +
      `<td data-label="${esc(K.colSoft)}">${a.soft_carrier === true ? K.yes : a.soft_carrier === false ? K.no : esc(K.np)}</td>` +
      `<td data-label="${esc(K.colRev)}">${src ? `<a href="${esc(src)}" rel="noopener" target="_blank">${esc(fmtDate(a.reviewed_on, L) || date)}</a>` : esc(fmtDate(a.reviewed_on, L))}</td></tr>`;
  }).join('');
  const sortByName = arr => [...arr].sort((x, y) => x.name.localeCompare(y.name));
  const faq = [
    D.typical ? [K.q1, answer1] : null,
    big.length ? [K.q2, K.a2(fmtList(big, lang))] : null,
    heavy.length ? [K.q3, K.a3(fmtList(heavy, lang))] : null,
    D.holdYes.length ? [K.q4, K.a4(D.holdYes.length, D.hardCrate.length)] : null
  ].filter(Boolean);
  const body = `<nav class="pvp-crumbs"><a href="${lang === 'fr' ? '/fr/' : '/'}">PawVago</a> › <a href="${BASE[lang]}">${esc(L.airlines)}</a> › ${esc(K.crumbs)}</nav>
<h1>${esc(K.h1)}</h1>
${comparisonIntro(D, K, lang, answer1, start, date)}
<section id="carrier-table"><h2>${esc(K.tableH)}</h2><div class="pvc-wrap"><table class="pvc-table" aria-label="${esc(K.tableH)}"><thead><tr><th scope="col">${esc(K.colAirline)}</th><th scope="col">${esc(K.colCm)}</th><th scope="col">${esc(K.colIn)}</th><th scope="col">${esc(K.colKg)}</th><th scope="col">${esc(K.colSoft)}</th><th scope="col">${esc(K.colRev)}</th></tr></thead><tbody>${rows}</tbody></table></div>
${D.unsized.length ? `<p>${esc(K.noSize)}</p><ul class="pva-list">${sortByName(D.unsized).map(a => `<li>${link(a)}${a.id==='XK'&&linearLimit(a) ? ` · ${esc(K.total)} · ${linearLimit(a)} cm` : ''}${a.cabin_max_kg ? ` · ${esc(scopedWeight(a,lang)||K.kg(a.cabin_max_kg))}` : ''}</li>`).join('')}</ul>` : ''}</section>
<section><h2>${esc(K.softH)}</h2><p>${esc(K.soft(D.softYes.length, D.cabin.length))}</p></section>
<section><h2>${esc(K.holdH)}</h2><p>${esc(K.hold(D.holdYes.length, D.hardCrate.length))}</p><p><a href="https://www.iata.org/en/programs/cargo/live-animals/pets/" rel="noopener" target="_blank">${esc(K.iata)}</a></p></section>
${D.noCabin.length ? `<section><h2>${esc(K.noCabinH)}</h2><p>${esc(K.noCabin(D.noCabin.length))}</p><ul class="pva-list">${sortByName(D.noCabin).map(a => `<li>${link(a)}</li>`).join('')}</ul></section>` : ''}
<section><h2>${esc(K.faqH)}</h2>${faq.map(([qq, aa]) => `<h3>${esc(qq)}</h3><p>${esc(aa)}</p>`).join('')}</section>
<p><a class="pva-cta" href="${lang === 'fr' ? '/fr/' : '/'}#journey-lab">${esc(K.cta)}</a> <a href="${BASE[lang]}">${esc(K.seeAll)}</a></p>
<p class="pva-note">${esc(K.confirm)}</p>`;
  const url = `${SITE}${CARRIER_BASE[lang]}`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'PawVago', item: SITE + (lang === 'fr' ? '/fr/' : '/') },
      { '@type': 'ListItem', position: 2, name: L.airlines, item: SITE + BASE[lang] },
      { '@type': 'ListItem', position: 3, name: K.crumbs, item: url }] },
    { '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: lang, mainEntity: faq.map(([qq, aa]) => ({ '@type': 'Question', name: qq, acceptedAnswer: { '@type': 'Answer', text: aa } })) }];
  ld.push({ '@context': 'https://schema.org', '@type': 'Article', headline: K.h1, inLanguage: lang,
    author: { '@type': 'Organization', name: 'PawVago', url: SITE + '/' },
    mainEntityOfPage: url, dateModified: latest(dates.at(-1) || snap.reviewed_on, PAGE_UPDATED.carrier) });
  return layout({ lang, title: K.title, desc: K.desc(D.sized.length), path: l => CARRIER_BASE[l], faPath: FA_CARRIER, body, jsonld: ld, css: PVC_CSS,
    scripts: '<script src="/carrier-compare.js?v=1" defer></script><script src="/source-brief.js?v=1" defer></script>' });
}

// ---------- Pet-friendly airlines (/pet-friendly-airlines) and the checker tool (/which-airlines-take-my-pet) ----------
// Every number is computed from the reviewed snapshot.
export const PET_BASE = { en: '/pet-friendly-airlines', fr: '/fr/compagnies-aeriennes-animaux' };
export const TOOL_BASE = { en: '/which-airlines-take-my-pet', fr: '/fr/quelle-compagnie-accepte-mon-animal' };

const P = {
  en: {
    title: 'Flying with a dog or cat: pet-friendly airlines compared', h1: 'Flying with a dog or cat: which airlines accept pets?',
    desc: (n, c, h) => `Flying with a dog or cat? ${c} of ${n} reviewed airlines accept pets in the cabin and ${h} in the hold. Compare weight limits, breed rules and booking steps.`,
    lead: (n, c, h, none, med) => `Small dogs and cats can fly in the cabin on ${c} of the ${n} airlines PawVago has reviewed, most often up to ${med} kg including the carrier. Larger pets can travel in the hold on ${h} airlines, and ${none} accept neither (some of them only through their cargo service). Book your pet’s place before you buy your ticket.`,
    reviewed: (a, b) => `Airline policies checked on their official pages between ${a} and ${b}; the table shows the date for each one. Rules change: confirm with the airline before you book.`,
    toolCta: 'Check which airlines take my pet', toolLink: 'Which airlines will take my pet? (checker)',
    tableH: 'Pet policies by airline', colAirline: 'Airline', colCabin: 'Cabin', colHold: 'Hold (checked)', colSnub: 'Short-nosed breeds (hold)', colRev: 'Reviewed',
    yes: 'Yes', no: 'No', np: 'Not published', upTo: k => `Yes, up to ${k} kg`, restricted: 'Restricted', accepted: 'Accepted',
    topCabinH: 'Highest cabin weight limits', topCabin: 'These airlines publish the highest pet + carrier limits for the cabin:',
    bigH: 'Large dogs: hold limits', big: (k, list) => `No airline in our directory accepts a pet heavier than ${k} kg (with its carrier) in the cabin. Larger dogs travel in the hold, where the highest published limits are: ${list}.`,
    snubH: 'Short-nosed (brachycephalic) breeds', snub: (r, h) => `${r} of the ${h} airlines that carry pets in the hold restrict short-nosed breeds such as pugs, bulldogs and Persian cats there. Check the airline page for the exact breed list.`,
    catsH: 'Cats', cats: (n, c) => `${n} of the ${c} airlines that accept cabin pets take cats as well as dogs, or do not limit the species in their published rules.`,
    faqH: 'Frequently asked questions',
    q1: 'Which airlines allow pets in the cabin?', a1: (c, n, med) => `${c} of the ${n} airlines PawVago has reviewed accept small dogs and cats in the cabin; the most common limit is ${med} kg including the carrier. The table above lists each one with its limit.`,
    q2: 'Can a large dog fly in the cabin?', a2: k => `Not on the airlines in our directory: the highest published cabin limit is ${k} kg for the pet and carrier together. Larger dogs travel in the hold or as cargo.`,
    q3: 'Which airlines do not accept pets at all?', a3: (n, list) => `${n} airlines accept pets neither in the cabin nor in the hold, for example ${list}. Some of them carry animals through a separate cargo service.`,
    q4: 'Which airline is the most pet-friendly?', a4: k => `It depends on your pet and route. For small pets, look at the cabin weight limit (up to ${k} kg in our directory); for large dogs, the hold limit; for short-nosed breeds, the breed rules. Use the checker to filter by your pet.`,
    crumbs: 'Pet-friendly airlines', region: r => r,
    // tool page
    tTitle: 'Which airlines will take my pet? Cabin and hold checker', tH1: 'Which airlines will take my pet?',
    tDesc: n => `Enter your dog or cat's weight, breed and route to see which of ${n} reviewed airlines accept it in the cabin or hold, based on their official pet policies.`,
    tLead: (n, c, h) => `Enter your pet's weight, breed and route. PawVago screens the published pet rules of ${n} airlines (${c} accept pets in the cabin, ${h} in the hold) and shows which could take your pet, which need checks, and why.`,
    fSpecies: 'Pet', dog: 'Dog', cat: 'Cat', fPetKg: 'Pet weight (kg)', fCarrierKg: 'Carrier or bag weight (kg)', fCrateKg: 'Hard crate weight for the hold (kg, optional)',
    fBreed: 'Breed (optional)', fSnub: 'Short-nosed / flat-faced breed', fFrom: 'From (country, optional)', fTo: 'To (country, optional)', any: 'Any',
    fPlace: 'Where should your pet travel?', auto: 'Cabin or hold', cabin: 'Cabin', hold: 'Hold', submit: 'Show airlines',
    noscript: 'This checker needs JavaScript. You can also browse every airline in the pet-friendly airlines table.',
    howH: 'How the checker works', how: 'It compares your pet with each airline\'s published rules: species, total weight in the cabin, short-nosed breed restrictions, and country exclusions the airline publishes. It does not check whether the airline flies your route, seat or pet-space availability, or prices.',
    tq1: 'Can my cat fly in the cabin?', ta1: (n, med) => `${n} airlines in our directory accept pets in the cabin without excluding cats in their published rules. The most common limit is ${med} kg for the cat and carrier together. Enter your cat's weight above to see which could take it.`,
    tq2: 'What if my pet is too heavy for the cabin?', ta2: (k, med) => `Above the cabin limit (at most ${k} kg in our directory, most often ${med} kg), your pet can usually travel in the hold in a rigid crate, or as cargo. Choose "Hold" in the checker.`,
    tq3: 'Does this guarantee my pet can fly?', ta3: 'No. It is a first screen of published rules. Pet spaces are limited per flight and some rules depend on the aircraft, so always book the pet with the airline.',
    full: 'See the full table of pet-friendly airlines', tCrumbs: 'Which airlines take my pet'
  },
  fr: {
    title: 'Voyager avec son chien en avion : compagnies, cabine et soute', h1: 'Voyager avec son chien ou son chat en avion : quelles compagnies ?',
    desc: (n, c, h) => `Voyager avec son chien ou son chat en avion : ${c} compagnies vérifiées sur ${n} l’acceptent en cabine, ${h} en soute. Poids maximum, races et réservation.`,
    lead: (n, c, h, none, med) => `Un petit chien ou un chat peut voyager en cabine sur ${c} des ${n} compagnies vérifiées par PawVago, le plus souvent jusqu’à ${med} kg sac compris. Les animaux plus grands peuvent voyager en soute sur ${h} compagnies, et ${none} n’acceptent ni l’un ni l’autre (certaines seulement via leur service fret). Réservez la place de votre animal avant d’acheter votre billet.`,
    reviewed: (a, b) => `Règles vérifiées sur les pages officielles des compagnies entre le ${a} et le ${b} ; le tableau indique la date pour chacune. Les règles changent : confirmez auprès de la compagnie avant de réserver.`,
    toolCta: 'Vérifier quelles compagnies acceptent mon animal', toolLink: 'Quelle compagnie accepte mon animal ? (outil)',
    tableH: 'Règles animaux par compagnie', colAirline: 'Compagnie', colCabin: 'Cabine', colHold: 'Soute', colSnub: 'Races à nez court (soute)', colRev: 'Vérifié',
    yes: 'Oui', no: 'Non', np: 'Non publié', upTo: k => `Oui, jusqu’à ${k} kg`, restricted: 'Restreint', accepted: 'Accepté',
    topCabinH: 'Poids maximum les plus élevés en cabine', topCabin: 'Ces compagnies publient les limites animal + sac les plus élevées en cabine :',
    bigH: 'Grands chiens : limites en soute', big: (k, list) => `Aucune compagnie de notre annuaire n’accepte en cabine un animal de plus de ${k} kg (sac compris). Les grands chiens voyagent en soute, où les limites publiées les plus élevées sont : ${list}.`,
    snubH: 'Races à nez court (brachycéphales)', snub: (r, h) => `${r} des ${h} compagnies qui transportent les animaux en soute y restreignent les races à nez court comme le carlin, le bouledogue ou le chat persan. Consultez la page de la compagnie pour la liste exacte.`,
    catsH: 'Chats', cats: (n, c) => `${n} des ${c} compagnies qui acceptent les animaux en cabine prennent les chats comme les chiens, ou ne limitent pas l’espèce dans leurs règles publiées.`,
    faqH: 'Questions fréquentes',
    q1: 'Quelles compagnies acceptent les animaux en cabine ?', a1: (c, n, med) => `${c} des ${n} compagnies vérifiées par PawVago acceptent les petits chiens et chats en cabine ; la limite la plus courante est de ${med} kg sac compris. Le tableau ci-dessus donne la limite de chacune.`,
    q2: 'Un grand chien peut-il voyager en cabine ?', a2: k => `Pas sur les compagnies de notre annuaire : la limite la plus élevée en cabine est de ${k} kg, animal et sac compris. Les grands chiens voyagent en soute ou en fret.`,
    q3: 'Quelles compagnies n’acceptent aucun animal ?', a3: (n, list) => `${n} compagnies n’acceptent les animaux ni en cabine ni en soute, par exemple ${list}. Certaines les transportent via un service fret séparé.`,
    q4: 'Quelle est la compagnie la plus accueillante pour les animaux ?', a4: k => `Cela dépend de votre animal et de votre trajet. Pour un petit animal, regardez le poids maximum en cabine (jusqu’à ${k} kg dans notre annuaire) ; pour un grand chien, la limite en soute ; pour une race à nez court, les règles de race. Utilisez l’outil pour filtrer selon votre animal.`,
    crumbs: 'Compagnies et animaux', region: r => REGION_FR[r] || r,
    tTitle: 'Quelle compagnie aérienne accepte mon animal ? Outil cabine et soute', tH1: 'Quelle compagnie aérienne accepte mon animal ?',
    tDesc: n => `Indiquez le poids, la race et le trajet de votre chien ou chat pour voir lesquelles des ${n} compagnies vérifiées l’acceptent en cabine ou en soute, selon leurs règles officielles.`,
    tLead: (n, c, h) => `Indiquez le poids, la race et le trajet de votre animal. PawVago compare les règles publiées de ${n} compagnies (${c} acceptent les animaux en cabine, ${h} en soute) et montre celles qui pourraient l’accepter, celles à vérifier, et pourquoi.`,
    fSpecies: 'Animal', dog: 'Chien', cat: 'Chat', fPetKg: 'Poids de l’animal (kg)', fCarrierKg: 'Poids du sac (kg)', fCrateKg: 'Poids de la caisse rigide pour la soute (kg, facultatif)',
    fBreed: 'Race (facultatif)', fSnub: 'Race à nez court', fFrom: 'Départ (pays, facultatif)', fTo: 'Arrivée (pays, facultatif)', any: 'Tous',
    fPlace: 'Où votre animal doit-il voyager ?', auto: 'Cabine ou soute', cabin: 'Cabine', hold: 'Soute', submit: 'Voir les compagnies',
    noscript: 'Cet outil a besoin de JavaScript. Vous pouvez aussi consulter toutes les compagnies dans le tableau des compagnies qui acceptent les animaux.',
    howH: 'Comment fonctionne l’outil', how: 'Il compare votre animal aux règles publiées de chaque compagnie : espèce, poids total en cabine, restrictions sur les races à nez court et exclusions de pays publiées par la compagnie. Il ne vérifie pas si la compagnie dessert votre trajet, la place disponible pour les animaux ni les prix.',
    tq1: 'Mon chat peut-il voyager en cabine ?', ta1: (n, med) => `${n} compagnies de notre annuaire acceptent les animaux en cabine sans exclure les chats dans leurs règles publiées. La limite la plus courante est de ${med} kg pour le chat et son sac. Indiquez le poids de votre chat ci-dessus pour voir lesquelles pourraient l’accepter.`,
    tq2: 'Et si mon animal est trop lourd pour la cabine ?', ta2: (k, med) => `Au-delà de la limite cabine (au plus ${k} kg dans notre annuaire, le plus souvent ${med} kg), votre animal peut en général voyager en soute dans une caisse rigide, ou en fret. Choisissez « Soute » dans l’outil.`,
    tq3: 'Cet outil garantit-il que mon animal pourra voyager ?', ta3: 'Non. C’est un premier tri des règles publiées. Les places pour animaux sont limitées sur chaque vol et certaines règles dépendent de l’avion : réservez toujours l’animal auprès de la compagnie.',
    full: 'Voir le tableau complet des compagnies', tCrumbs: 'Quelle compagnie accepte mon animal'
  }
};

// Cabin / hold / cargo comparison and booking steps. Counts and limits come from the reviewed snapshot.
const FLY = {
  en: {
    compareH: 'Cabin, hold or cargo: what is the difference?', cols: ['', 'Cabin', 'Hold (checked)', 'Cargo'],
    rows: x => [['Best for', 'Small dogs and cats', 'Dogs and cats above the cabin limit', 'Pets the airline does not take as baggage, or destinations that only allow cargo'],
      ['Weight limit', `Most often ${x.med} kg with the carrier; at most ${x.maxCabin} kg`, `Set by each airline; at most ${x.maxHold} kg with the crate`, 'Set by the cargo service'],
      ['Container', '<a href="/airline-pet-carrier-size">Closed carrier within the airline’s size limit</a>', `Rigid crate: required by ${x.hard} of ${x.hold} airlines`, 'Rigid crate'],
      ['Reviewed airlines', `${x.cabin} of ${x.n}`, `${x.hold} of ${x.n}`, 'Not counted here: ask the airline’s cargo service'],
      ['Short-nosed breeds', 'Check the airline’s breed rule', `Restricted or refused on ${x.snub} of ${x.hold} airlines`, 'Check the breed rule and the season']],
    stepsH: 'How to fly with a dog or cat, step by step',
    steps: x => ['Read the <a href="/guides">entry requirements of your destination</a>, and of your home country for the return. A permit or a rabies antibody test can take months.',
      'Weigh your pet inside its carrier and <a href="/airline-pet-carrier-size">check the carrier size</a> from the outside.',
      '<a href="/which-airlines-take-my-pet">Compare the airlines</a> for your pet’s weight, breed and route.',
      `Ask the airline to confirm your pet’s place before you pay for your ticket: ${x.booking} of the ${x.n} reviewed airlines require a reservation for pets, and places on each flight are limited.`,
      'See your vet for the microchip, the rabies vaccination and the travel document. Within the EU, a first rabies vaccination must be at least 21 days old.',
      '<a href="/#journey-lab">Save your trip in PawVago</a> to keep the airline options and the document checklist together.'],
    sourcesH: 'Official sources', eu: 'European Union: travelling with pets', iata: 'IATA: travelling with pets', each: 'Each airline’s official page is linked in the table above.', plan: 'Check and save my trip'
  },
  fr: {
    compareH: 'Cabine, soute ou fret : quelle différence ?', cols: ['', 'Cabine', 'Soute', 'Fret'],
    rows: x => [['Pour qui ?', 'Petits chiens et chats', 'Chiens et chats au-dessus de la limite cabine', 'Animaux que la compagnie ne prend pas comme bagage, ou destinations qui n’acceptent que le fret'],
      ['Poids maximum', `Le plus souvent ${x.med} kg sac compris ; au plus ${x.maxCabin} kg`, `Fixé par chaque compagnie ; au plus ${x.maxHold} kg caisse comprise`, 'Fixé par le service fret'],
      ['Contenant', '<a href="/fr/taille-sac-animal-avion">Sac fermé, dans les dimensions de la compagnie</a>', `Caisse rigide : exigée par ${x.hard} compagnies sur ${x.hold}`, 'Caisse rigide'],
      ['Compagnies vérifiées', `${x.cabin} sur ${x.n}`, `${x.hold} sur ${x.n}`, 'Non comptées ici : contactez le service fret'],
      ['Races à nez court', 'Vérifiez la règle de la compagnie', `Restreintes ou refusées sur ${x.snub} compagnies sur ${x.hold}`, 'Vérifiez la règle de race et la saison']],
    stepsH: 'Prendre l’avion avec son chien ou son chat, étape par étape',
    steps: x => ['Lisez les <a href="/fr/guides">formalités d’entrée de votre destination</a>, et celles de votre pays pour le retour. Un permis ou un titrage antirabique peut prendre des mois.',
      'Pesez votre animal dans son sac et <a href="/fr/taille-sac-animal-avion">vérifiez les dimensions du sac</a>, mesurées à l’extérieur.',
      '<a href="/fr/quelle-compagnie-accepte-mon-animal">Comparez les compagnies</a> selon le poids, la race et le trajet.',
      `Faites confirmer la place de votre animal avant de payer votre billet : ${x.booking} des ${x.n} compagnies vérifiées exigent une réservation pour l’animal, et les places sont limitées sur chaque vol.`,
      'Consultez votre vétérinaire pour la puce, le vaccin antirabique et le document de voyage. Dans l’UE, un premier vaccin antirabique doit dater d’au moins 21 jours.',
      '<a href="/fr/#journey-lab">Enregistrez votre voyage dans PawVago</a> pour garder les compagnies et la liste des documents au même endroit.'],
    sourcesH: 'Sources officielles', eu: 'Union européenne : voyager avec un animal', iata: 'IATA : voyager avec un animal (en anglais)', each: 'La page officielle de chaque compagnie est liée dans le tableau ci-dessus.', plan: 'Vérifier et enregistrer mon voyage'
  }
};
const PVF_CSS = '.pvf-steps{padding-left:1.4rem}.pvf-steps li{margin:.5rem 0}@media(max-width:640px){.pvf-table,.pvf-table tbody,.pvf-table tr,.pvf-table th,.pvf-table td{display:block}.pvf-table thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.pvf-table tr{border:1px solid #d9e2ec;border-radius:12px;margin:.7rem 0;padding:.35rem .2rem}.pvc-table.pvf-table th,.pvc-table.pvf-table td{border:0;padding:.3rem .8rem}.pvf-table td::before{content:attr(data-label);display:block;font-size:.8rem;color:#52606d}}';
const FLY_SOURCES = { eu: 'https://europa.eu/youreurope/citizens/travel/carry/pets-and-other-animals/index_en.htm', iata: 'https://www.iata.org/en/programs/cargo/live-animals/pets/' };

export function petAirlinesData(snap) {
  const R = snap.airlines.filter(indexable);
  const cabin = R.filter(a => a.cabin_allowed === true), hold = R.filter(a => a.hold?.allowed === true);
  const neither = R.filter(a => a.cabin_allowed === false && a.hold?.allowed === false);
  const cabinKg = cabin.filter(a => a.cabin_max_kg > 0).sort((x, y) => y.cabin_max_kg - x.cabin_max_kg || x.name.localeCompare(y.name));
  const holdKg = hold.filter(a => a.hold.max_combined_kg > 0).sort((x, y) => y.hold.max_combined_kg - x.hold.max_combined_kg || x.name.localeCompare(y.name));
  const snubHold = hold.filter(a => a.hold.snub_nosed_restricted === true || a.hold.snub_nosed_dogs_restricted === true || ['blocked', 'restricted'].includes(a.short_nosed?.hold?.status));
  const cats = cabin.filter(a => !Array.isArray(a.cabin_species) || a.cabin_species.includes('cat'));
  const counts = R.reduce((m, a) => (m[a.region] = (m[a.region] || 0) + 1, m), {});
  const regions = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
  const kgs = cabinKg.map(a => a.cabin_max_kg), mode = kgs.length ? [...new Set(kgs)].sort((a, b) => kgs.filter(k => k === b).length - kgs.filter(k => k === a).length)[0] : null;
  return { R, cabin, hold, neither, cabinKg, holdKg, snubHold, cats, regions, maxCabin: cabinKg[0]?.cabin_max_kg ?? null, commonKg: mode };
}

export function petAirlinesPage(snap, lang = 'en') {
  const L = T[lang], K = P[lang], F = FLY[lang], D = petAirlinesData(snap);
  const date = fmtDate(snap.reviewed_on, L);
  const checked = D.R.map(a => a.reviewed_on).filter(Boolean).sort();
  const x = { n: D.R.length, cabin: D.cabin.length, hold: D.hold.length, med: D.commonKg, maxCabin: D.maxCabin, maxHold: D.holdKg[0]?.hold.max_combined_kg,
    hard: D.hold.filter(a => a.hold.requires_hard_crate === true).length, snub: D.snubHold.length, booking: D.R.filter(a => a.reservation_required === true).length };
  const link = a => `<a href="${BASE[lang]}/${airlineSlug(a.name)}">${esc(a.name)}</a>`;
  const list = (arr, f) => fmtList(arr.map(f), lang);
  const cell = (allowed, kg) => allowed === true ? (kg ? K.upTo(kg) : K.yes) : allowed === false ? K.no : K.np;
  const snubCell = a => (itaHoldNotice(a,lang)||a.id==='XK'&&a.short_nosed?.hold?.status==='blocked') ? (lang==='fr'?'Non accepté':'Not accepted') : a.hold?.allowed !== true ? '–' : D.snubHold.includes(a) ? K.restricted : a.hold.snub_nosed_restricted === false ? K.accepted : K.np;
  const table = D.regions.map(r => {
    const rows = D.R.filter(a => a.region === r).sort((x, y) => x.name.localeCompare(y.name)).map(a => {
      const src = a.source || (a.sources || [])[0];
      return `<tr><th scope="row">${link(a)}</th><td>${esc(scopedWeight(a,lang) || itaWeight(a,lang) || cell(a.cabin_allowed, a.cabin_max_kg))}</td><td>${esc(holdRegionalWeight(a,lang)||cell(a.hold?.allowed, a.hold?.max_combined_kg))}</td><td>${esc(snubCell(a))}</td>` +
        `<td>${src ? `<a href="${esc(src)}" rel="noopener" target="_blank">${esc(fmtDate(a.reviewed_on, L) || date)}</a>` : esc(fmtDate(a.reviewed_on, L))}</td></tr>`;
    }).join('');
    return `<h3>${esc(L.region(r))}</h3><div class="pvc-wrap"><table class="pvc-table"><thead><tr><th scope="col">${esc(K.colAirline)}</th><th scope="col">${esc(K.colCabin)}</th><th scope="col">${esc(K.colHold)}</th><th scope="col">${esc(K.colSnub)}</th><th scope="col">${esc(K.colRev)}</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }).join('');
  const topCabin = D.cabinKg.slice(0, 10);
  const bigList = list(D.holdKg.slice(0, 3), a => `${a.name} (${a.hold.max_combined_kg} kg)`);
  const neitherEx = list(D.neither.slice().sort((x, y) => x.name.localeCompare(y.name)).slice(0, 5), a => a.name);
  const faq = [[K.q1, K.a1(D.cabin.length, D.R.length, D.commonKg)],
    D.maxCabin ? [K.q2, K.a2(D.maxCabin)] : null,
    D.neither.length ? [K.q3, K.a3(D.neither.length, neitherEx)] : null,
    D.maxCabin ? [K.q4, K.a4(D.maxCabin)] : null].filter(Boolean);
  const body = `<nav class="pvp-crumbs"><a href="${lang === 'fr' ? '/fr/' : '/'}">PawVago</a> › <a href="${BASE[lang]}">${esc(L.airlines)}</a> › ${esc(K.crumbs)}</nav>
<h1>${esc(K.h1)}</h1>
<p class="pvp-lead">${esc(K.lead(D.R.length, D.cabin.length, D.hold.length, D.neither.length, D.commonKg))}</p>
<p class="pva-note">${esc(K.reviewed(fmtDate(checked[0], L), fmtDate(checked.at(-1), L)))}</p>
<p><a class="pva-cta" href="${TOOL_BASE[lang]}">${esc(K.toolCta)}</a></p>
<section><h2>${esc(F.compareH)}</h2><div class="pvc-wrap"><table class="pvc-table pvf-table" aria-label="${esc(F.compareH)}"><thead><tr>${F.cols.map(c => c ? `<th scope="col">${esc(c)}</th>` : '<td></td>').join('')}</tr></thead><tbody>${F.rows(x).map(([h, ...cells]) => `<tr class="pvf-row"><th scope="row">${h}</th>${cells.map((c, i) => `<td data-label="${esc(F.cols[i + 1])}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
<section><h2>${esc(F.stepsH)}</h2><ol class="pvf-steps">${F.steps(x).map(t => `<li>${t}</li>`).join('')}</ol></section>
${topCabin.length ? `<section><h2>${esc(K.topCabinH)}</h2><p>${esc(K.topCabin)}</p><ul class="pva-list">${topCabin.map(a => `<li>${link(a)} · ${esc(a.cabin_max_kg)} kg</li>`).join('')}</ul></section>` : ''}
${D.maxCabin && D.holdKg.length ? `<section><h2>${esc(K.bigH)}</h2><p>${esc(K.big(D.maxCabin, bigList))}</p></section>` : ''}
<section><h2>${esc(K.catsH)}</h2><p>${esc(K.cats(D.cats.length, D.cabin.length))}</p></section>
<section><h2>${esc(K.snubH)}</h2><p>${esc(K.snub(D.snubHold.length, D.hold.length))}</p></section>
<section><h2>${esc(K.tableH)}</h2>${table}</section>
<section><h2>${esc(K.faqH)}</h2>${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}</section>
<section><h2>${esc(F.sourcesH)}</h2><ul><li><a href="${FLY_SOURCES.eu}" rel="noopener" target="_blank">${esc(F.eu)}</a></li><li><a href="${FLY_SOURCES.iata}" rel="noopener" target="_blank">${esc(F.iata)}</a></li></ul><p>${esc(F.each)}</p></section>
<p><a class="pva-cta" href="${lang === 'fr' ? '/fr/' : '/'}#journey-lab">${esc(F.plan)}</a> <a href="${CARRIER_BASE[lang]}">${esc(C[lang].linkFromIndex)}</a></p>
<p class="pva-note">${esc(L.foot)}</p>`;
  const url = `${SITE}${PET_BASE[lang]}`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'PawVago', item: SITE + (lang === 'fr' ? '/fr/' : '/') },
      { '@type': 'ListItem', position: 2, name: L.airlines, item: SITE + BASE[lang] },
      { '@type': 'ListItem', position: 3, name: K.crumbs, item: url }] },
    { '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: lang, mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    { '@context': 'https://schema.org', '@type': 'Article', headline: K.h1, inLanguage: lang, author: { '@type': 'Organization', name: 'PawVago', url: SITE + '/' },
      mainEntityOfPage: url, dateModified: latest(checked.at(-1) || snap.reviewed_on, PAGE_UPDATED.pet) }];
  return layout({ lang, title: K.title, desc: K.desc(D.R.length, D.cabin.length, D.hold.length), path: l => PET_BASE[l], body, jsonld: ld, css: PVC_CSS + PVF_CSS });
}

export function toolPage(snap, lang = 'en') {
  const L = T[lang], K = P[lang], D = petAirlinesData(snap);
  const opt = (v, t, sel) => `<option value="${v}"${sel ? ' selected' : ''}>${esc(t)}</option>`;
  const faq = [[K.tq1, K.ta1(D.cats.length, D.commonKg)], D.maxCabin ? [K.tq2, K.ta2(D.maxCabin, D.commonKg)] : null, [K.tq3, K.ta3]].filter(Boolean);
  const body = `<nav class="pvp-crumbs"><a href="${lang === 'fr' ? '/fr/' : '/'}">PawVago</a> › <a href="${BASE[lang]}">${esc(L.airlines)}</a> › ${esc(K.tCrumbs)}</nav>
<h1>${esc(K.tH1)}</h1>
<p class="pvp-lead">${esc(K.tLead(D.R.length, D.cabin.length, D.hold.length))}</p>
<form id="pvt-form" class="pvt-form pva-box" data-lang="${lang}" data-airline-base="${BASE[lang]}" hidden>
<div class="pvt-grid">
<label>${esc(K.fSpecies)}<select name="species">${opt('dog', K.dog, true)}${opt('cat', K.cat)}</select></label>
<label>${esc(K.fPetKg)}<input name="petKg" type="number" min="0.1" max="150" step="0.1" required inputmode="decimal"></label>
<label>${esc(K.fCarrierKg)}<input name="cabinKg" type="number" min="0" max="30" step="0.1" value="1.5" inputmode="decimal"></label>
<label>${esc(K.fCrateKg)}<input name="crateKg" type="number" min="0" max="80" step="0.1" inputmode="decimal"></label>
<label>${esc(K.fBreed)}<input name="breed" type="text" maxlength="60" autocomplete="off"></label>
<label class="pvt-check"><input name="snub" type="checkbox"> ${esc(K.fSnub)}</label>
<label>${esc(K.fFrom)}<select name="from">${opt('', K.any, true)}</select></label>
<label>${esc(K.fTo)}<select name="to">${opt('', K.any, true)}</select></label>
<label>${esc(K.fPlace)}<select name="placement">${opt('auto', K.auto, true)}${opt('cabin', K.cabin)}${opt('hold', K.hold)}</select></label>
</div>
<p><button class="pva-cta" type="submit">${esc(K.submit)}</button></p>
</form>
<noscript><p class="pva-box">${esc(K.noscript)} <a href="${PET_BASE[lang]}">${esc(K.full)}</a></p></noscript>
<div id="pvt-results" aria-live="polite"></div>
<section><h2>${esc(K.howH)}</h2><p>${esc(K.how)}</p><p><a href="${PET_BASE[lang]}">${esc(K.full)}</a> · <a href="${CARRIER_BASE[lang]}">${esc(C[lang].linkFromIndex)}</a></p></section>
<section><h2>${esc(K.faqH)}</h2>${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}</section>
<p class="pva-note">${esc(L.foot)}</p>`;
  const url = `${SITE}${TOOL_BASE[lang]}`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'WebApplication', name: K.tH1, url, applicationCategory: 'TravelApplication', operatingSystem: 'Any', inLanguage: lang,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, publisher: { '@type': 'Organization', name: 'PawVago', url: SITE + '/' } },
    { '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: lang, mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }];
  const css = PVC_CSS + '.pvt-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(14rem,1fr));gap:.8rem 1rem}.pvt-grid label{display:flex;flex-direction:column;gap:.3rem;font-weight:600}.pvt-grid input,.pvt-grid select{font:inherit;padding:.5rem .6rem;border:1px solid #bcccdc;border-radius:10px}.pvt-check{flex-direction:row!important;align-items:center;gap:.5rem!important;font-weight:500!important}.pvt-group h3{margin-top:1.2rem}.pvt-card{border-bottom:1px solid #d9e2ec;padding:.55rem 0}.pvt-card small{display:block;color:#52606d}';
  return layout({ lang, title: K.tTitle, desc: K.tDesc(D.R.length), path: l => TOOL_BASE[l], body, jsonld: ld, css,
    scripts: '<script src="/airline-matcher.js?v=regional-weight-1" defer></script><script src="/airline-tool.js?v=regional-weight-1" defer></script>' });
}

// Persian pages use the same reviewed snapshot and its existing Persian policy notes.
// A canonical /fa/ route gives search engines visible Persian HTML without JavaScript.
export const FA_BASE = '/fa/airlines';
export const FA_CARRIER = '/fa/airline-pet-carrier-size';
export const FA_DOCS = '/fa/pet-travel-documents';
export const FA_PAGE_UPDATED = '2026-12-24';
export const faIndexable = a => indexable(a) && !!a.reviewed_on && /[\u0600-\u06ff]/.test(a.notes_fa || '');
const faAliases = { AF:'ایرفرانس (ایر فرانس)', KL:'کی‌ال‌ام', LH:'لوفتهانزا', TK:'ترکیش ایرلاینز', QR:'قطر ایرویز', EY:'اتحاد ایرویز', EK:'امارات', IR:'ایران ایر', BA:'بریتیش ایرویز', PC:'پگاسوس', VY:'ووئلینگ', TO:'ترانزاویا فرانسه', HV:'ترانزاویا', AC:'ایر کانادا', AA:'امریکن ایرلاینز', DL:'دلتا', UA:'یونایتد ایرلاینز', GQ:'اسکای اکسپرس' };
const faName = a => faAliases[a.id] ? faAliases[a.id] + ' – ' + a.name : a.name;
const faLink = a => `<a href="${FA_BASE}/${airlineSlug(a.name)}">${esc(faName(a))}</a>`;
const faPlanner = id => '/?hl=fa#journey-lab' + (id ? '?airline=' + encodeURIComponent(id) : '');
const faDate = d => d ? new Date(d + 'T00:00:00Z').toLocaleDateString('fa-IR-u-ca-gregory', { day:'numeric', month:'long', year:'numeric', timeZone:'UTC' }) : 'تاریخ نامشخص';
const faTime = d => d ? `<time datetime="${esc(d)}">${esc(faDate(d))}</time>` : 'تاریخ نامشخص';
const faYes = v => v === true ? 'مجاز طبق شرایط اعلام‌شده' : v === false ? 'پذیرفته نمی‌شود' : 'تأیید نشده؛ از ایرلاین بپرسید';
const faLabel = label => ({'Under the seat':'زیر صندلی','Purchased extra seat':'با خرید صندلی اضافه','Hard carrier':'باکس سخت','Soft carrier':'کیف نرم','Standard height':'ارتفاع استاندارد','Soft carrier only — must compress to 19 cm':'فقط کیف نرم؛ باید تا ارتفاع ۱۹ سانتی‌متر فشرده شود','Soft carrier (Finnair and Norra)':'کیف نرم (Finnair و Norra)'})[label] || label;
const faSize = d => Array.isArray(d) && d.length===3 ? d.join(' × ') + ' سانتی‌متر' : '';
const faVariants = a => (a.cabin_dimension_variants || []).filter(v => faSize(v.dimensions_cm)).map(v => `${faLabel(v.label)}: ${faSize(v.dimensions_cm)}`).join('؛ ') || faSize(a.dimensions_cm);
const faCountryNames = codes => (codes || []).map(code => { try { return new Intl.DisplayNames(['fa'], {type:'region'}).of(code) || code; } catch { return code; } }).join('، ');
const faSources = a => [...new Set([a.source, ...(a.sources || []), a.hold?.source, a.short_nosed?.hold?.source].filter(s => typeof s === 'string' && /^https?:\/\//.test(s) && URL.canParse(s)))];
const faSourceLinks = urls => urls.map(u => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(/Travel-Pets-Checklist-FR\.pdf$/i.test(u) ? 'چک‌لیست رسمی سفر حیوان در کابین ایرفرانس (PDF)' : new URL(u).hostname)}</a></li>`).join('');
const faFAQ = (qas, url, cite = []) => ({'@context':'https://schema.org','@type':'FAQPage',inLanguage:'fa',url:SITE+url,citation:cite,mainEntity:qas.map(([name,text]) => ({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))});
const faQuestions = qas => qas.map(([q,a]) => `<section><h2>${esc(q)}</h2><p>${esc(a)}</p></section>`).join('');
const faNav = () => `<nav aria-label="راهنماهای فارسی"><a href="${FA_BASE}">قوانین ایرلاین‌ها</a> · <a href="${FA_CARRIER}">مقایسه ابعاد ساک پت</a> · <a href="${FA_DOCS}">مدارک سفر حیوانات</a></nav>`;
const faCTA = id => `<p><a class="pvp-btn" href="${faPlanner(id)}">بررسی مسیر، مدارک و ایرلاین مناسب حیوان من</a></p>`;
function faLayout({title,desc,path,body,alternates={},ld,robots='index,follow',scripts=''}) {
  const versions = {...alternates,fa:path};
  const alt = path && versions.en && versions.fr ? [...Object.entries(versions),['x-default',versions.en]].map(([l,h]) => `<link rel="alternate" hreflang="${l}" href="${SITE}${esc(h)}">`).join('') : '';
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} | PawVago</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="${robots}">${path?`<link rel="canonical" href="${SITE}${esc(path)}">`:''}${alt}<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:locale" content="fa_IR"><link rel="icon" href="/assets/logo.svg" type="image/svg+xml"><link rel="stylesheet" href="/places.css?v=3"><style>.fa-wrap{max-width:100%;overflow-x:auto}.pva-facts{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:.5rem 1rem;margin:1rem 0}.pva-facts dt{font-weight:bold}.pva-facts dd{margin:0}.fa-list{columns:2 16rem;padding-inline-start:1.2rem}.fa-table th,.fa-table td{text-align:start;min-width:7rem}.fa-table td:first-child{min-width:10rem}.fa-table [dir=ltr]{display:inline-block}.pvp-main{max-width:900px;margin:auto}.pvc-fit{background:#dff5e8}.pvc-fields{display:flex;flex-wrap:wrap;gap:12px}.pvc-fields label{display:flex;flex-direction:column}.pvc-fields input{max-width:7rem;padding:.5rem;font:inherit}.pvc-controls{display:flex;gap:.5rem;margin:.5rem 0}.fa-list li{break-inside:avoid;margin:.35rem 0}.pva-checked{display:block;color:#52606d;font-size:.85rem}.pvp-main section{margin:1.2rem 0}.pvp-main nav{margin:.5rem 0}@media(max-width:500px){.pva-facts{grid-template-columns:1fr}.pva-facts dd{border-bottom:1px solid #eee;padding-bottom:.5rem}}</style>${ld?`<script type="application/ld+json">${json(ld)}</script>`:''}<script defer src="/_vercel/insights/script.js"></script></head><body class="pvp"><header class="pvp-top"><a class="pvp-brand" href="/?hl=fa">PawVago</a><nav class="pvp-lang" aria-label="زبان">${versions.en?`<a href="${esc(versions.en)}" lang="en">EN</a><a href="${esc(versions.fr)}" lang="fr">FR</a>`:''}<a href="${esc(path||FA_BASE)}" lang="fa" aria-current="true">فارسی</a></nav></header><main class="pvp-main">${faNav()}${body}</main><footer class="pvp-foot"><p>خلاصه قوانین بر اساس منابع رسمی؛ پذیرش حیوان را قبل از رزرو با ایرلاین و مقام رسمی مقصد تأیید کنید.</p><a href="/about">درباره پاواگو</a> · <a href="/privacy">حریم خصوصی</a> · <a href="mailto:contact@pawvago.com">تماس</a></footer>${scripts}</body></html>`;
}

export function faAirlinePage(a,snap) {
  const slug=airlineSlug(a.name), path=FA_BASE+'/'+slug, n=faName(a), h=a.hold||{}, verified=faIndexable(a);
  const related={en:BASE.en+'/'+slug,fr:BASE.fr+'/'+slug};
  if (!verified) return faLayout({title:n,desc:'قانون تأیید نشده',path,body:`<h1>${esc(n)}</h1><p>قوانین این ایرلاین هنوز به فارسی تأیید نشده‌اند؛ به منبع رسمی مراجعه کنید.</p><a href="${FA_BASE}">راهنماهای بازبینی‌شده</a>`,robots:'noindex,follow'});
  const variants=faVariants(a), single=a.cabin_allowed===true&&!a.cabin_dimension_variants?.length&&faSize(a.dimensions_cm);
  const title=a.cabin_allowed===true&&variants?`ابعاد ساک پت در کابین ${n}${single?' ('+single+')':' بر اساس نوع پرواز'}`:`قوانین حمل سگ و گربه با ${n}`;
  const sizeAnswer=a.cabin_allowed===false?'حیوان خانگی معمولی در کابین پذیرفته نمی‌شود؛ اندازه ساک مجاز اعلام نشده است.':a.cabin_allowed!==true?'پذیرش در کابین تأیید نشده است. از ایرلاین بپرسید.':`ابعاد اعلام‌شده: ${variants||(a.id==='XK'&&linearLimit(a)?'مجموع سه بُعد تا '+linearLimit(a)+' سانتی‌متر':'اندازه کامل منتشر نشده؛ قبل از خرید کیف از ایرلاین بپرسید')}.${(scopedWeight(a,'fa')||itaWeight(a,'fa'))?' '+(scopedWeight(a,'fa')||itaWeight(a,'fa'))+'.':a.cabin_max_kg?' حداکثر وزن مجموع حیوان و کیف: '+a.cabin_max_kg+' کیلوگرم.':''}${linearLimit(a)?' مجموع سه بُعد حداکثر '+linearLimit(a)+' سانتی‌متر.':''} اندازه به‌تنهایی مجوز سفر نیست؛ مسیر، نوع هواپیما و فضای کافی برای حیوان را بررسی کنید.`;
  const refused=a.cabin_allowed===false&&h.allowed===false;
  const docs=refused?'حیوان خانگی معمولی در کابین یا به‌عنوان بار همراه پذیرفته نمی‌شود؛ مقررات سگ کمکی و حمل بار تجاری جداست.':'مدارک به کشور مبدأ، توقف‌ها، مقصد و بازگشت بستگی دارد. بسته به مسیر ممکن است پاسپورت حیوان یا گواهی سلامت، مدرک میکروچیپ و واکسن هاری، آزمایش تیتر، مجوز ورود یا فرم ایرلاین لازم باشد. پیش از رزرو از مرجع رسمی مقصد و ایرلاین تأیید بگیرید.';
  const routeNotice=transaviaUkNotice(a,'fa');
  const exceptions=[routeNotice,itaHoldNotice(a,'fa'),priorityCarrierNotice(a,'fa')].filter(Boolean);
  if(a.cabin_allowed===true){
    const both=(a.cabin_blocked_countries||[]).filter(c=>!(a.id==='EY'&&c==='US'));
    if(both.length) exceptions.push('مبدأ یا مقصدهای مستثنا: '+faCountryNames(both)+'.');
    if(a.cabin_blocked_origins?.length) exceptions.push('مبدأهای مستثنا: '+faCountryNames(a.cabin_blocked_origins)+'.');
    if(a.cabin_blocked_destinations?.length) exceptions.push('مقصدهای مستثنا: '+faCountryNames(a.cabin_blocked_destinations)+'.');
    if(a.cabin_country_allowlist?.length) exceptions.push('محدوده جغرافیایی اعلام‌شده: '+faCountryNames(a.cabin_country_allowlist)+'؛ مسیر دقیق را بررسی کنید.');
    if(a.id==='EY'&&(a.cabin_blocked_countries||[]).includes('US')) exceptions.push('پرواز به آمریکا مستثناست؛ برای آمریکا به امارات به‌دلیل اختلاف منابع رسمی تأیید کتبی بگیرید.');
  }
  if(a.short_nosed?.hold?.status==='blocked') exceptions.push('سگ‌ها و گربه‌های پوزه‌کوتاه در قسمت بار پذیرفته نمی‌شوند.');
  else if(a.short_nosed?.hold?.status==='restricted'||h.snub_nosed_restricted===true) exceptions.push('برای نژادهای پوزه‌کوتاه در بار محدودیت وجود دارد؛ تأیید بگیرید.');
  if(a.short_nosed?.cabin?.status==='blocked') exceptions.push('حیوانات پوزه‌کوتاه در کابین پذیرفته نمی‌شوند.');
  if(a.cabin_snub_max_kg) exceptions.push('سقف وزن اعلام‌شده برای پوزه‌کوتاه در کابین: '+a.cabin_snub_max_kg+' کیلوگرم.');
  if(h.aircraft_only) exceptions.push('حمل در بار فقط با هواپیماهای '+h.aircraft_only+'؛ قبل از رزرو تأیید بگیرید.');
  if(a.nonstop_only) exceptions.push('فقط پرواز بدون توقف.');
  const restrictions=[...exceptions,'همیشه محدودیت گونه، نژاد، توقف و شرکت مجری پرواز را بررسی کنید.'].join(' ');
  const qualifiedSize=[routeNotice,sizeAnswer,itaHoldNotice(a,'fa'),priorityCarrierNotice(a,'fa')].filter(Boolean).join(' ');
  const qas=[[`ابعاد کیف یا ساک حمل پت با ${n} چقدر است؟`,qualifiedSize],[`مدارک سفر حیوان خانگی با ${n} چیست؟`,docs],[`ممنوعیت نژاد و مسیر در ${n} چیست؟`,restrictions]];
  const rows=[['سگ و گربه در کابین',faYes(a.cabin_allowed)],['ساک کابین',a.cabin_allowed===true?(variants||(['SS','XK'].includes(a.id)&&a.cabin_max_linear_cm?'مجموع سه بُعد تا ۱۱۵ سانتی‌متر':'اندازه کامل منتشر نشده')):'—'],['وزن مجموع حیوان و کیف',scopedWeight(a,'fa')||itaWeight(a,'fa')||(a.cabin_allowed===true&&a.cabin_max_kg?a.cabin_max_kg+' کیلوگرم':'—')],['قسمت بار همراه',itaHoldNotice(a,'fa')||faYes(h.allowed)],['وزن حیوان و باکس در بار',h.allowed===true&&h.max_combined_kg?(holdRegionalWeight(a,'fa')||h.max_combined_kg+' کیلوگرم'):'—'],['رزرو قبلی',a.reservation_required===true?'ضروری':a.reservation_required===false?'طبق منبع الزامی نیست':'تأیید کنید']];
  const sources=faSources(a);
  const ld=faFAQ(qas,path,sources);ld.lastReviewed=a.reviewed_on;
  const others=snap.airlines.filter(x=>x.id!==a.id&&x.region===a.region&&faIndexable(x)).slice(0,8);
  return faLayout({title,desc:`قوانین سفر سگ و گربه با ${n}؛ وزن، ابعاد کیف کابین، مدارک، محدودیت نژاد و منابع رسمی.`,path,alternates:related,ld,
    body:`<h1>${esc(title)}</h1><p class="pvp-lead">${esc(qualifiedSize)}</p><p>آخرین بررسی منبع: ${faTime(a.reviewed_on)}</p><dl class="pva-facts">${rows.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl><section><h2>جزئیات قوانین ایرلاین</h2><p>${esc(a.notes_fa)}</p></section>${faQuestions(qas)}<p><a href="${FA_DOCS}">راهنمای مدارک سفر پت</a> · <a href="/guides" lang="en">شرایط ورود کشورها (به انگلیسی)</a></p><section><h2>منابع رسمی</h2><ul>${faSourceLinks(sources)}</ul></section>${faCTA(a.id)}<section><h2>ایرلاین‌های دیگر</h2><ul class="fa-list">${others.map(x=>'<li>'+faLink(x)+'</li>').join('')}</ul></section>`});
}
export function faIndexPage(snap) {
  const list=snap.airlines.filter(faIndexable), title='قوانین ایرلاین‌ها برای سفر با سگ و گربه';
  return faLayout({title,desc:'مقایسه قوانین کابین و بار، ابعاد ساک و مدارک سفر حیوانات خانگی با منابع رسمی.',path:FA_BASE,alternates:BASE,ld:{'@context':'https://schema.org','@type':'CollectionPage',name:title,inLanguage:'fa',url:SITE+FA_BASE},body:`<h1>${title}</h1><p>راهنمای فارسی ${list.length} ایرلاین بازبینی‌شده بر اساس منابع رسمی؛ هر صفحه تاریخ بررسی، وزن، ابعاد ساک، مدارک و محدودیت‌ها را نشان می‌دهد.</p>${faCTA()}<ul class="fa-list">${list.sort((a,b)=>a.name.localeCompare(b.name)).map(a=>`<li>${faLink(a)} · ${esc(faYes(a.cabin_allowed))} <small class="pva-checked">بررسی: ${faTime(a.reviewed_on)}</small></li>`).join('')}</ul>`});
}
export function faCarrierPage(snap) {
  const d=carrierData({...snap,airlines:snap.airlines.filter(faIndexable)}), title='جدول ابعاد ساک حمل پت در کابین هواپیما بر اساس ایرلاین';
  const faq=[['ابعاد استاندارد ساک پت برای هواپیما چقدر است؟',`یک سایز واحد برای همه ایرلاین‌ها وجود ندارد. پاواگو ابعاد اعلام‌شده ${d.sized.length} ایرلاین را مقایسه کرده است؛ در جدول هر مدل هواپیما یا نوع کیف را جدا ببینید.`],['آیا کیف من برای پرواز مجاز است؟','مقایسه تنها از نظر اندازه است؛ وزن حیوان همراه کیف، نوع کیف، ظرفیت حیوان، مسیر، نژاد و راحتی حیوان را جداگانه بررسی کنید.']];
  const rows=[...d.sized].sort((a,b)=>a.a.name.localeCompare(b.a.name)).map(({a,variants})=>`<tr><th scope="row">${faLink(a)}</th><td data-pvc-max="${esc(linearLimit(a)||'')}">${variants.map(v=>`<span data-pvc-size="${v.d.join(',')}">${v.label?esc(faLabel(v.label))+' · ':''}<bdi dir="ltr">${v.d.join(' × ')}</bdi></span>`).join('<br>')}${linearLimit(a)?'<br>مجموع اضلاع ≤ '+linearLimit(a):''}</td><td>${esc(scopedWeight(a,'fa')||itaWeight(a,'fa')||(a.cabin_max_kg?a.cabin_max_kg+' کیلوگرم':'اعلام نشده'))}</td><td>${esc(a.soft_carrier===true?'بله':a.soft_carrier===false?'خیر':'اعلام نشده')}</td><td><a href="${esc(a.source)}" target="_blank" rel="noopener">${faTime(a.reviewed_on)}</a></td></tr>`).join('');
  return faLayout({title,desc:'ابعاد کیف سگ و گربه برای ایرلاین‌ها، وزن حیوان و ساک، کیف نرم و لینک منابع رسمی؛ مقایسه رایگان.',path:FA_CARRIER,alternates:CARRIER_BASE,ld:faFAQ(faq,FA_CARRIER),scripts:'<script src="/carrier-compare.js?v=fa-1" defer></script>',
  body:`<h1>${title}</h1><div data-pv-evidence><p class="pvp-lead">ابعاد ساک ${d.sized.length} ایرلاین با منبع بازبینی‌شده؛ طول × عرض × ارتفاع (سانتی‌متر).</p><form id="pvc-check" hidden><h2>ابعاد کیف خود را بررسی کنید</h2><div class="pvc-fields">${['طول','عرض','ارتفاع'].map(x=>`<label>${x}<input type="text" inputmode="decimal" maxlength="7" required></label>`).join('')}<label>واحد<select><option value="cm">سانتی‌متر</option><option value="in">اینچ</option></select></label></div><div class="pvc-controls"><button class="pvp-btn" type="submit">مقایسه</button><button class="pvp-btn pvp-ghost" type="reset">پاک کردن</button></div><p role="status" id="pvc-status" aria-live="polite"></p></form><h2>نمونه‌های مقایسه</h2><ul>${bagExamples.map(b=>`<li><bdi dir="ltr">${b.join(' × ')}</bdi> سانتی‌متر: مطابق حداقل یک گزینه اندازه در ${d.sized.filter(row=>fitsListedSize(row,b)).length} از ${d.sized.length} ایرلاین.</li>`).join('')}</ul><p>این اعداد فقط تطابق اندازه‌های بیرونی، بدون چرخاندن یا فشردن کیف و با رعایت سقف مجموع ابعاد را نشان می‌دهند؛ مجوز سفر نیستند.</p></div><section id="carrier-table"><h2>جدول ابعاد و وزن</h2><div class="fa-wrap"><table class="fa-table"><thead><tr>${['ایرلاین','ابعاد (سانتی‌متر)','وزن کل','کیف نرم','تاریخ بررسی و منبع'].map(x=>`<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div></section><h2>ایرلاین‌هایی که اندازه کامل منتشر نکرده‌اند</h2><ul class="fa-list">${d.unsized.map(a=>'<li>'+faLink(a)+(a.id==='XK'&&linearLimit(a)?' · مجموع سه بُعد تا '+linearLimit(a)+' سانتی‌متر':'')+(scopedWeight(a,'fa')?' · '+esc(scopedWeight(a,'fa')):'')+'</li>').join('')}</ul><h2>ایرلاین‌هایی که حیوان عادی در کابین نمی‌پذیرند</h2><ul class="fa-list">${d.noCabin.map(a=>'<li>'+faLink(a)+'</li>').join('')}</ul>${faQuestions(faq)}${faCTA()}`});
}
export function faDocumentsPage(snap) {
  const title='مدارک لازم برای سفر خارجی سگ و گربه با هواپیما';
  const qas=[['برای سفر خارجی با سگ و گربه چه مدارکی لازم است؟','بسته به مبدأ، مقصد و توقف‌ها، مدارک شناسایی مانند میکروچیپ، واکسن هاری معتبر، پاسپورت حیوان یا گواهی سلامت دامپزشکی، فرم ایرلاین و در بعضی مسیرها مجوز ورود، آزمون تیتر هاری یا قرنطینه لازم است. قوانین بازگشت را هم جدا بررسی کنید.'],['چند روز قبل باید مدارک را آماده کرد؟','زمان‌بندی از کشوری به کشور دیگر متفاوت است؛ آزمایش هاری، واکسن جدید یا مجوز ورود ممکن است به چند ماه زمان نیاز داشته باشد. مهلت دقیق را از مقررات رسمی مسیر و دامپزشک بگیرید.'],['آیا پاسپورت حیوان برای همه کشورها کافی است؟','خیر؛ نوع مدرک به کشور مبدأ، مقصد، مسیر و وضعیت واکسیناسیون بستگی دارد. ممکن است گواهی دامپزشکی رسمی یا مجوز اضافی لازم باشد.']];
  const o=snap.official_sources||{}, links=Object.entries({eu:'اتحادیه اروپا',eu_commission:'کمیسیون اروپا',gb:'بریتانیا',gb_documents:'مدارک ورود به بریتانیا',us:'آمریکا (ورود سگ)',ca:'کانادا',mx:'مکزیک'}).filter(([k])=>typeof o[k]==='string'&&o[k].startsWith('https://'));
  return faLayout({title,desc:'چک‌لیست مدارک سفر حیوان خانگی: میکروچیپ، واکسن هاری، پاسپورت، گواهی سلامت، تیتر و مجوز؛ بر اساس مسیر.',path:FA_DOCS,ld:faFAQ(qas,FA_DOCS,links.map(([k])=>o[k])),body:`<h1>${title}</h1><p class="pvp-lead">چک‌لیست مدارک به مسیر و تاریخ سفر شما بستگی دارد؛ همه مدارک زیر برای همه سفرها الزامی نیستند.</p><ol><li>کشور مبدأ، مقصد، توقف و بازگشت را مشخص کنید.</li><li>میکروچیپ و اعتبار واکسن هاری را بررسی کنید.</li><li>نوع پاسپورت یا گواهی سلامت رسمی و تاریخ صدور را با دامپزشک تأیید کنید.</li><li>تیتر هاری، مجوز واردات، درمان انگل، اطلاع‌رسانی پیش از ورود یا قرنطینه را در صورت الزام بررسی کنید.</li><li>ظرفیت حیوان و فرم ایرلاین، ابعاد ساک و نژاد مجاز را جداگانه تأیید کنید.</li></ol>${faQuestions(qas)}<h2>منابع رسمی و راهنمای کشورها</h2><ul>${links.map(([k,t])=>`<li><a href="${esc(o[k])}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul><p><a href="/guides" lang="en">راهنمای جداگانه کشورها (انگلیسی)</a> · <a href="/fr/guides" lang="fr">راهنمای کشورها (فرانسوی)</a></p>${faCTA()}`});
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow', 'GET, HEAD'); return res.status(405).end(); }
  const fa = req.query?.lang === 'fa';
  const lang = req.query?.lang === 'fr' ? 'fr' : 'en';
  const L = T[lang];
  const host = req.headers?.host;
  const origin = host && /^[a-z0-9.-]+(:\d+)?$/i.test(host) ? `https://${host}` : SITE;
  try {
    const snap = await loadSnapshot(origin);
    const raw = String(req.query?.slug || '').slice(0, 100);
    const slug = raw.toLowerCase();
    // One URL per airline: /airlines/AIR-FRANCE goes to /airlines/air-france.
    if (raw !== slug && snap.airlines.some(x => airlineSlug(x.name) === slug)) {
      res.setHeader('Location', `${fa ? FA_BASE : BASE[lang]}/${slug}`); res.setHeader('Cache-Control', 'public, s-maxage=86400'); return res.status(301).end();
    }
    let html;
    if (fa) {
      if (req.query?.view === 'carrier') html = faCarrierPage(snap);
      else if (req.query?.view === 'documents') html = faDocumentsPage(snap);
      else if (!slug) html = faIndexPage(snap);
      else {
        const a=snap.airlines.find(x=>airlineSlug(x.name)===slug);
        if (!a) { res.setHeader('Content-Type','text/html; charset=utf-8'); return res.status(404).send(faLayout({title:'ایرلاین پیدا نشد',desc:'',robots:'noindex',body:'<h1>ایرلاین پیدا نشد</h1>'})); }
        html=faAirlinePage(a,snap);
      }
    }
    else if (req.query?.view === 'carrier') html = carrierPage(snap, lang);
    else if (req.query?.view === 'pet-airlines') html = petAirlinesPage(snap, lang);
    else if (req.query?.view === 'tool') html = toolPage(snap, lang);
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
