// Server-rendered destination guides: /guides[/:slug] (English) and /fr/guides[/:slug] (French).
// Every rule comes from data/destination-guides.json, written from official sources (EU, national governments),
// and each rule shows its source link. EU countries share the EU pet-travel rules plus their own extras.

import { CITIES, cityLang } from './places-page.js';

const SITE = 'https://www.pawvago.com';
export const GUIDE_BASE = { en: '/guides', fr: '/fr/guides' };
let cache = null;

export async function loadGuides(origin = SITE) {
  if (cache && Date.now() - cache.at < 3600e3) return cache.data;
  const r = await fetch(`${origin}/data/destination-guides.json`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('guides ' + r.status);
  const data = await r.json();
  cache = { at: Date.now(), data };
  return data;
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = v => JSON.stringify(v).replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, '');
const bare = n => n.replace(/^the /, '');
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const CITY_NAMES = { paris: 'Paris', lyon: 'Lyon', marseille: 'Marseille', nice: 'Nice', madrid: 'Madrid', barcelona: 'Barcelona', rome: 'Rome',
  milan: 'Milan', lisbon: 'Lisbon', berlin: 'Berlin', munich: 'Munich', hamburg: 'Hamburg', amsterdam: 'Amsterdam', brussels: 'Brussels',
  dublin: 'Dublin', zurich: 'Zurich', geneva: 'Geneva', london: 'London', 'new-york': 'New York', 'los-angeles': 'Los Angeles', chicago: 'Chicago', miami: 'Miami', 'san-francisco': 'San Francisco',
  washington: 'Washington', sydney: 'Sydney', melbourne: 'Melbourne', brisbane: 'Brisbane', perth: 'Perth', auckland: 'Auckland', wellington: 'Wellington',
  tokyo: 'Tokyo', osaka: 'Osaka', dubai: 'Dubai', 'abu-dhabi': 'Abu Dhabi', 'mexico-city': 'Mexico City', cancun: 'Cancún', istanbul: 'Istanbul', 'hong-kong': 'Hong Kong', 'buenos-aires': 'Buenos Aires', doha: 'Doha', 'sao-paulo': 'São Paulo', 'rio-de-janeiro': 'Rio de Janeiro', 'kuwait-city': 'Kuwait City', vienna: 'Vienna', athens: 'Athens', stockholm: 'Stockholm',
  copenhagen: 'Copenhagen', prague: 'Prague' };

const T = {
  en: {
    h1: c => `Travelling to ${c.name_en} with a dog or cat (${YEAR} rules)`,
    title: c => `Bring a dog or cat to ${c.name_en}: ${YEAR} entry rules`,
    desc: c => `Entry rules for dogs and cats travelling to ${c.name_en}: microchip, rabies vaccine, documents, tapeworm and breed restrictions, with official sources.`,
    answer: c => c.answer_en || (c.system === 'EU'
      ? `Yes, dogs, cats and ferrets can travel to ${c.name_en} if they are microchipped, vaccinated against rabies at least 21 days before travel, and carry an EU pet passport (from the EU) or an EU animal health certificate (from outside the EU).`
      : c.system === 'GB'
        ? `Yes, if your pet is microchipped, vaccinated against rabies at least 21 days before travel and has the right document; dogs also need a tapeworm treatment 1 to 5 days before arrival.`
        : `Yes, from the EU with a microchip, a valid rabies vaccination and a recognised pet passport. From outside the EU, rules depend on the rabies risk of the departure country.`),
    rules: 'Entry requirements', extras: c => `Specific rules in ${bare(c.name_en)}`, source: 'Official source', colon: ':', checklist: 'Checklist before you go',
    arrive: c => `On arrival in ${bare(c.name_en)}`, arriveP: 'Vets, pet shops, pet-friendly hotels and dog parks:', airlines: 'Which airlines accept pets?',
    airlinesP: 'Cabin and hold rules, weight limits and carrier sizes, airline by airline:', airlinesLink: 'Airline pet policies', airlinesHref: '/airlines',
    cta: 'Check my whole trip', reviewed: d => `Rules reviewed on ${d} against the official sources linked on this page.`,
    confirm: 'Rules can change and can depend on where you travel from. Always confirm with the official authority or your vet before travelling.',
    idxH1: 'Pet travel guides by destination',
    idxLead: 'Entry rules for dogs, cats and ferrets, country by country, from official government sources.', home: 'Guides',
    checkOther: ['Check the official rules for your departure country (links above)', 'Microchip and rabies vaccination at the right time', 'Import permit, notification or forms if required', 'Official veterinary certificate', 'Airline booking for your pet'],
    check: ['Microchip (before the rabies vaccine)', 'Rabies vaccine at least 21 days before travel', 'Pet passport or animal health certificate', 'Tapeworm treatment if required', 'Airline booking for your pet'],
    date: 'en-GB'
  },
  fr: {
    h1: c => `Voyager ${c.fr_prep}${c.name_fr} avec son chien ou son chat (règles ${YEAR})`,
    title: c => `Chien ou chat ${c.fr_prep}${c.name_fr} : règles d'entrée ${YEAR}`,
    desc: c => `Règles d'entrée ${c.fr_prep}${c.name_fr} pour les chiens et les chats : puce, vaccin antirabique, documents, ténia et races interdites, avec les sources officielles.`,
    answer: c => c.answer_fr || (c.system === 'EU'
      ? `Oui, chiens, chats et furets peuvent voyager ${c.fr_prep}${c.name_fr} s'ils sont pucés, vaccinés contre la rage au moins 21 jours avant le départ, avec un passeport européen pour animaux (depuis l'UE) ou un certificat sanitaire de l'UE (hors UE).`
      : c.system === 'GB'
        ? `Oui, si votre animal est pucé, vacciné contre la rage au moins 21 jours avant le départ et muni du bon document ; les chiens doivent aussi être traités contre le ténia 1 à 5 jours avant l'arrivée.`
        : `Oui, depuis l'UE avec une puce, un vaccin antirabique valide et un passeport pour animaux reconnu. Hors UE, les règles dépendent du risque de rage du pays de départ.`),
    rules: 'Conditions d\u2019entrée', extras: c => `Règles spécifiques : ${c.name_fr}`, source: 'Source officielle', colon: ' :',
    checklist: 'Avant de partir', arrive: c => `À l'arrivée`, arriveP: 'Vétérinaires, animaleries, hôtels qui acceptent les animaux et parcs à chiens :',
    airlines: 'Quelles compagnies acceptent les animaux ?', airlinesP: 'Règles cabine et soute, poids maximum et dimensions du sac, compagnie par compagnie :',
    airlinesLink: 'Compagnies aériennes et animaux', airlinesHref: '/fr/compagnies-aeriennes', cta: 'Vérifier tout mon voyage',
    reviewed: d => `Règles vérifiées le ${d} à partir des sources officielles citées sur cette page.`,
    confirm: 'Les règles peuvent changer et dépendre du pays de départ. Confirmez toujours auprès de l\u2019autorité officielle ou de votre vétérinaire avant de partir.',
    idxH1: 'Guides de voyage avec son animal, par destination', idxLead: 'Conditions d\u2019entrée pour chiens, chats et furets, pays par pays, à partir des sources officielles.', home: 'Guides',
    checkOther: ['Vérifiez les règles officielles pour votre pays de départ (liens ci-dessus)', 'Puce et vaccin antirabique au bon moment', 'Permis d\u2019importation, notification ou formulaires si demandés', 'Certificat vétérinaire officiel', 'Réservation de l\u2019animal auprès de la compagnie'],
    check: ['Puce électronique (avant le vaccin antirabique)', 'Vaccin antirabique au moins 21 jours avant le départ', 'Passeport pour animaux ou certificat sanitaire', 'Traitement contre le ténia si demandé', 'Réservation de l\u2019animal auprès de la compagnie'],
    date: 'fr-FR'
  }
};
let YEAR = '2026';

// Tapeworm-free destinations (dogs travelling directly between them need no treatment).
const TW = [['FI', 'Finland', 'la Finlande'], ['IE', 'Ireland', 'l\u2019Irlande'], ['MT', 'Malta', 'Malte'], ['NO', 'Norway', 'la Norvège'], ['XI', 'Northern Ireland', 'l\u2019Irlande du Nord']];
// Shared EU rules (Regulation (EU) 576/2013), as published on Your Europe.
function euRules(c, lang, src) {
  const en = lang === 'en';
  const r = [
    [en ? 'Microchip' : 'Puce électronique',
      en ? 'Your dog, cat or ferret must be microchipped before its rabies vaccination, or the vaccination is not valid.' : 'Votre chien, chat ou furet doit être pucé avant son vaccin antirabique, sinon le vaccin n\u2019est pas valable.'],
    [en ? 'Rabies vaccination' : 'Vaccin antirabique',
      en ? 'The first rabies vaccination must be given at 12 weeks old or older by an authorised vet. Wait at least 21 days after it before travelling. Give boosters before the previous vaccination expires, or the 21-day wait starts again.'
        : 'Le premier vaccin antirabique se fait à partir de 12 semaines par un vétérinaire habilité. Attendez au moins 21 jours avant de voyager. Faites les rappels avant l\u2019expiration du précédent, sinon le délai de 21 jours recommence.'],
    [en ? 'From another EU country: EU pet passport' : 'Depuis un pays de l\u2019UE : passeport européen',
      en ? 'Pets travelling between EU countries need a European pet passport, issued to EU-resident owners. Passports issued in Great Britain are no longer valid for travel from Great Britain to the EU.'
        : 'Entre pays de l\u2019UE, il faut un passeport européen pour animaux, délivré aux propriétaires résidant dans l\u2019UE. Les passeports délivrés en Grande-Bretagne ne sont plus valables pour voyager de la Grande-Bretagne vers l\u2019UE.'],
    [en ? 'From outside the EU: animal health certificate' : 'Hors UE : certificat sanitaire',
      en ? 'An official vet in the departure country issues an EU animal health certificate no more than 10 days before arrival, with a written declaration that the move is non-commercial. Entry is generally through a designated travellers\u2019 point of entry.'
        : 'Un vétérinaire officiel du pays de départ délivre un certificat sanitaire de l\u2019UE au plus 10 jours avant l\u2019arrivée, avec une déclaration écrite de déplacement non commercial. L\u2019entrée se fait en général par un point d\u2019entrée désigné pour les voyageurs.'],
    [en ? 'Rabies antibody test (most non-EU countries)' : 'Titrage des anticorps antirabiques (la plupart des pays hors UE)',
      en ? 'From most non-EU countries, a blood test is needed: the sample must be taken at least 30 days after primary vaccination and at least 90 days before the health certificate is issued. The 90-day wait does not apply to an EU-resident pet returning with a favourable test recorded in its passport before it left the EU.'
        : 'Depuis la plupart des pays hors UE, une prise de sang est nécessaire : au moins 30 jours après la primovaccination et au moins 90 jours avant la délivrance du certificat sanitaire. Ce délai de 90 jours ne s’applique pas au retour d’un animal résidant habituellement dans l’UE si un résultat favorable a été inscrit dans son passeport avant son départ de l’UE.'],
  ];
  if (c.tapeworm) r.push([en ? 'Tapeworm treatment for dogs' : 'Traitement contre le ténia pour les chiens',
    en ? `Dogs travelling to ${c.name_en} must be treated against tapeworm 24 to 120 hours (1 to 5 days) before arrival. Not needed for direct travel from ${TW.filter(x => x[0] !== c.code).map(x => x[1]).join(', ')}.`
      : `Les chiens qui voyagent ${c.fr_prep}${c.name_fr} doivent être traités contre le ténia 24 à 120 heures (1 à 5 jours) avant l\u2019arrivée. Inutile en voyage direct depuis ${TW.filter(x => x[0] !== c.code).map(x => x[2]).join(', ')}.`]);
  if (!c.young_animals_allowed) r.push([en ? 'Young puppies and kittens' : 'Chiots et chatons',
    en ? `Animals under 12 weeks without rabies vaccination, or 12 to 16 weeks old and not yet protected, cannot enter ${c.name_en}.`
      : `Les animaux de moins de 12 semaines non vaccinés, ou de 12 à 16 semaines pas encore protégés, ne peuvent pas entrer ${c.fr_prep}${c.name_fr}.`]);
  else r.push([en ? 'Young puppies and kittens' : 'Chiots et chatons',
    en ? `${cap(bare(c.name_en))} accepts animals under 12 weeks without rabies vaccination, or 12 to 16 weeks old and not yet protected, if the passport has a declaration that they had no contact with wild animals likely to carry rabies, or if they travel with their vaccinated mother.`
      : `${cap(c.name_fr)} accepte les animaux de moins de 12 semaines non vaccinés, ou de 12 à 16 semaines pas encore protégés, si le passeport contient une déclaration d\u2019absence de contact avec des animaux sauvages susceptibles d\u2019avoir la rage, ou s\u2019ils voyagent avec leur mère vaccinée.`]);
  r.push([en ? 'Up to five pets' : 'Cinq animaux maximum',
    en ? 'You can travel with up to five pets. More than five is only allowed for a competition, exhibition or sporting event, with animals over 6 months old.'
      : 'Vous pouvez voyager avec cinq animaux au maximum. Au-delà, seulement pour un concours, une exposition ou un événement sportif, avec des animaux de plus de 6 mois.']);
  return r.map(([t, x]) => ({ title: t, text: x, source: src }));
}

function rulesOf(c, lang, data) {
  const pick = r => ({ title: r[`title_${lang}`], text: r[lang], source: r.source, source2: r.source2 });
  return c.system === 'EU' ? euRules(c, lang, data.sources.EU) : (c.rules || []).map(pick);
}

const host = u => new URL(u).hostname.replace(/^www\./, '');
const ruleHtml = (r, L) => `<section class="pva-box"><h3>${esc(r.title)}</h3><p>${esc(r.text)}</p><p class="pva-note" data-pv-skip>${esc(L.source)}${L.colon} <a href="${esc(r.source)}" rel="noopener" target="_blank">${esc(host(r.source))}</a>${r.source2 ? ` · <a href="${esc(r.source2)}" rel="noopener" target="_blank">${esc(host(r.source2))}</a>` : ''}</p></section>`;
const slugOf = (c, lang) => lang === 'fr' ? c.slug_fr : c.slug;

function layout({ lang, title, desc, path, body, jsonld, brief = false }) {
  const self = path(lang);
  const alt = ['en', 'fr'].map(l => `<link rel="alternate" hreflang="${l}" href="${SITE}${esc(path(l))}">`).join('') + `<link rel="alternate" hreflang="x-default" href="${SITE}${esc(path('en'))}">`;
  const sw = ['en', 'fr'].map(l => `<a href="${esc(path(l))}" lang="${l}"${l === lang ? ' aria-current="true"' : ''}>${l.toUpperCase()}</a>`).join('');
  return `<!doctype html><html lang="${lang}" dir="ltr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} | PawVago</title>
<meta name="description" content="${esc(desc)}"><meta name="robots" content="index,follow"><meta name="theme-color" content="#1E3A5F">
<link rel="canonical" href="${SITE}${esc(self)}">${alt}
<meta property="og:type" content="article"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${esc(self)}"><meta property="og:image" content="${SITE}/pawvago-preview.png"><meta property="og:locale" content="${lang === 'fr' ? 'fr_FR' : 'en_GB'}">
<link rel="icon" href="/assets/logo.svg" type="image/svg+xml"><link rel="stylesheet" href="/places.css?v=3">
<style>.pva-box{border:1px solid #d9e2ec;border-radius:14px;padding:1rem 1.2rem;margin:1rem 0;background:#fff}.pva-box h3{margin:.1rem 0 .4rem}
.pva-answer{background:#eef4fa;border-color:#c9dbeb;font-size:1.05rem}.pva-note{color:#52606d;font-size:.9rem}.pva-list{columns:2 16rem;padding-left:1.1rem}
.pva-cta{display:inline-block;background:#1E3A5F;color:#fff;padding:.7rem 1.1rem;border-radius:999px;text-decoration:none;font-weight:700}</style>
<script type="application/ld+json">${json(jsonld)}</script>
<script defer src="/_vercel/insights/script.js"></script>
<script defer src="https://www.rampify.dev/tracker.js" data-site-id="14ccee4c-1dc2-4378-87b3-dcdf1cdccd94"></script>
</head><body class="pvp">
<header class="pvp-top"><a class="pvp-brand" href="${lang === 'fr' ? '/fr/' : '/'}"><img src="/assets/logo.svg" alt="" width="28" height="28">PawVago</a><nav class="pvp-lang" aria-label="Language">${sw}</nav></header>
<main class="pvp-main">${body}</main>
<footer class="pvp-foot"><p><a href="/about">PawVago</a> · <a href="/mentions-legales">Mentions légales</a> · <a href="/confidentialite">Confidentialité / Privacy</a> · SIREN 133 507 962 · <a href="mailto:contact@pawvago.com">contact@pawvago.com</a></p></footer>
${brief ? '<script defer src="/source-brief.js?v=1"></script>' : ''}
</body></html>`;
}

// Hub pages every guide links to, so the airline and tool pages are reachable from each destination guide.
const RELATED = {
  en: [['Airlines that accept pets', '/pet-friendly-airlines'], ['Pet carrier size by airline', '/airline-pet-carrier-size'],
    ['Which airlines take my pet?', '/which-airlines-take-my-pet'], ['All airline pet policies', '/airlines']],
  fr: [['Compagnies qui acceptent les animaux', '/fr/compagnies-aeriennes-animaux'], ['Taille du sac de transport par compagnie', '/fr/taille-sac-animal-avion'],
    ['Quelle compagnie accepte mon animal ?', '/fr/quelle-compagnie-accepte-mon-animal'], ['Règles de toutes les compagnies', '/fr/compagnies-aeriennes']]
};
export const relatedLinks = lang => `<section><h2>${lang === 'fr' ? 'Préparer le vol' : 'Plan the flight'}</h2><ul class="pva-list">${RELATED[lang].map(([t, h]) => `<li><a href="${h}">${esc(t)}</a></li>`).join('')}</ul></section>`;

function relatedAirline(code, lang) {
  const entry = {
    GR: ['sky-express', 'SKY express cabin form and pet rules', 'Formulaire et conditions de transport en cabine avec SKY express'],
    IN: ['akasa-air', 'Taking a pet on a non-stop domestic flight with Akasa Air', 'Voyager avec un animal en Inde sur un vol intérieur sans escale avec Akasa Air']
  }[code];
  if (!entry) return '';
  const base = lang === 'fr' ? '/fr/compagnies-aeriennes' : '/airlines';
  return `<p><a href="${base}/${entry[0]}">${esc(lang === 'fr' ? entry[2] : entry[1])}</a></p>`;
}

export function guidePage(c, data, lang = 'en') {
  const L = T[lang];
  YEAR = String(data.reviewed_on).slice(0, 4);
  const rev = c.reviewed_on || data.reviewed_on;
  const reviewed = new Date(`${rev}T00:00:00Z`).toLocaleDateString(L.date, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const rules = rulesOf(c, lang, data);
  const extras = (c.extra || []).map(r => ({ title: r[`title_${lang}`], text: r[lang], source: r.source, source2: r.source2 }));
  const cities = (c.cities || []).map(id => `<li><a href="/places/${id}${lang === 'fr' && cityLang(CITIES[id]) !== 'fr' ? '?hl=fr' : ''}">${esc(CITY_NAMES[id] || cap(id))}</a></li>`).join('');
  const others = data.countries.filter(x => x.code !== c.code).map(x => `<li><a href="${GUIDE_BASE[lang]}/${slugOf(x, lang)}">${esc(cap(bare(lang === 'fr' ? x.name_fr : x.name_en)))}</a></li>`).join('');
  const name = lang === 'fr' ? c.name_fr : bare(c.name_en);
  const body = `<nav class="pvp-crumbs"><a href="${lang === 'fr' ? '/fr/' : '/'}">PawVago</a> › <a href="${GUIDE_BASE[lang]}">${esc(L.home)}</a> › ${esc(cap(name))}</nav>
<h1>${esc(L.h1(c))}</h1>
<div data-pv-evidence>
<p class="pva-box pva-answer">${esc(L.answer(c))}</p>
<h2>${esc(L.rules)}</h2>
${rules.map(r => ruleHtml(r, L)).join('')}
${extras.length ? `<h2>${esc(L.extras(c))}</h2>${extras.map(r => ruleHtml(r, L)).join('')}` : ''}
<h2>${esc(L.checklist)}</h2><ul>${(c.system === 'OTHER' ? L.checkOther : L.check).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
</div>
<h2>${esc(L.airlines)}</h2><p>${esc(L.airlinesP)} <a href="${L.airlinesHref}">${esc(L.airlinesLink)}</a></p>
${relatedAirline(c.code, lang)}
${cities ? `<h2>${esc(L.arrive(c))}</h2><p>${esc(L.arriveP)}</p><ul class="pva-list">${cities}</ul>` : ''}
<p><a class="pva-cta" href="${lang === 'fr' ? '/fr/' : '/'}#journey-lab">${esc(L.cta)}</a></p>
<p class="pva-note">${esc(L.reviewed(reviewed))} ${esc(L.confirm)}</p>
<div data-pv-brief="country" data-review="${esc(rev)}"></div>
${relatedLinks(lang)}
<h2>${lang === 'fr' ? 'Autres destinations' : 'Other destinations'}</h2><ul class="pva-list">${others}</ul>`;
  const path = l => `${GUIDE_BASE[l]}/${slugOf(c, l)}`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'Article', headline: L.h1(c), inLanguage: lang, dateModified: rev,
    author: { '@type': 'Organization', name: 'PawVago', url: SITE + '/' }, publisher: { '@type': 'Organization', name: 'PawVago', logo: { '@type': 'ImageObject', url: SITE + '/logo.svg' } },
    mainEntityOfPage: SITE + path(lang) },
  { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'PawVago', item: SITE + (lang === 'fr' ? '/fr/' : '/') },
    { '@type': 'ListItem', position: 2, name: L.home, item: SITE + GUIDE_BASE[lang] },
    { '@type': 'ListItem', position: 3, name: cap(name), item: SITE + path(lang) }] }];
  return layout({ lang, title: L.title(c), desc: L.desc(c), path, body, jsonld: ld, brief: true });
}

export function guidesIndex(data, lang = 'en') {
  const L = T[lang];
  const list = [...data.countries].sort((a, b) => bare(lang === 'fr' ? a.name_fr : a.name_en).localeCompare(bare(lang === 'fr' ? b.name_fr : b.name_en), lang));
  const body = `<nav class="pvp-crumbs"><a href="${lang === 'fr' ? '/fr/' : '/'}">PawVago</a> › ${esc(L.home)}</nav>
<h1>${esc(L.idxH1)}</h1><p class="pvp-lead">${esc(L.idxLead)}</p>
<ul class="pva-list">${list.map(c => `<li><a href="${GUIDE_BASE[lang]}/${slugOf(c, lang)}">${esc(cap(bare(lang === 'fr' ? c.name_fr : c.name_en)))}</a></li>`).join('')}</ul>`;
  return layout({ lang, title: L.idxH1, desc: L.idxLead, path: l => GUIDE_BASE[l], body,
    jsonld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: L.idxH1, inLanguage: lang, url: SITE + GUIDE_BASE[lang] } });
}

export default async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.setHeader('Allow', 'GET, HEAD'); return res.status(405).end(); }
  const lang = req.query?.lang === 'fr' ? 'fr' : 'en';
  const h = req.headers?.host;
  const origin = h && /^[a-z0-9.-]+(:\d+)?$/i.test(h) ? `https://${h}` : SITE;
  try {
    const data = await loadGuides(origin);
    const raw = String(req.query?.slug || '').slice(0, 80);
    const slug = raw.toLowerCase();
    // One URL per guide: /guides/Italy and /guides/ITALY go to /guides/italy.
    if (raw !== slug && data.countries.some(x => slugOf(x, lang) === slug)) {
      res.setHeader('Location', `${GUIDE_BASE[lang]}/${slug}`); res.setHeader('Cache-Control', 'public, s-maxage=86400'); return res.status(301).end();
    }
    let html;
    if (!slug) html = guidesIndex(data, lang);
    else {
      const c = data.countries.find(x => slugOf(x, lang) === slug);
      if (!c) { res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.status(404).send(`<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>404 | PawVago</title><p><a href="${GUIDE_BASE[lang]}">PawVago guides</a></p>`); }
      html = guidePage(c, data, lang);
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).send(html);
  } catch (error) {
    console.error('guide-page', error?.message);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).send('<!doctype html><meta charset="utf-8"><title>PawVago</title><p>Temporarily unavailable. Please retry.</p>');
  }
}
