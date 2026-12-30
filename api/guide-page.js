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
// "Yes, with…" becomes "yes, with…" after a colon. Names (countries, authorities) keep their capital.
const lower = s => /^(Yes|Possible|Dogs|Pets|Cats|Oui|Les|Chiens)\b/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
// Meta descriptions stay under ~158 characters: cut after a full sentence when one fits, else between two words.
export function clip(text, max = 158) {
  if (text.length <= max) return text;
  const part = text.slice(0, max - 1), stop = part.lastIndexOf('. ');
  return stop > 90 ? part.slice(0, stop + 1) : part.slice(0, part.lastIndexOf(' ')).replace(/[\s,;:]+$/, '') + '…';
}
// A guide may carry its own title, description, short answer and checklist (title_en, desc_en, lead_en, checklist_en…).
// "{year}" in a title is the year of the last review, as in the shared titles.
const own = (c, field, lang) => c[`${field}_${lang}`]?.replace('{year}', YEAR);
const extraTitles = (c, lang) => (c.extra || []).length ? ` ${c.extra.map(r => r[`title_${lang}`]).join('. ')}.` : '';
// reviewed: the day the official sources were last checked. modified: the last real change of the page (sitemap lastmod).
export function guideDates(c, data) {
  const reviewed = c.reviewed_on || data.reviewed_on;
  return { reviewed, modified: [reviewed, c.updated_on, routeNote(c, 'en') && routeCheckDate].filter(Boolean).sort().at(-1) };
}
const day = (d, lang) => new Date(`${d}T00:00:00Z`).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const timeTag = (d, lang) => `<time datetime="${esc(d)}">${esc(day(d, lang))}</time>`;
// The planner reads the arrival city after the "?" of the fragment: no extra URL for search engines to crawl.
const plannerHref = (lang, c) => {
  const city = (c?.cities || []).find(id => Object.hasOwn(CITIES, id));
  return `${lang === 'fr' ? '/fr/' : '/'}#journey-lab${city ? `?place=${city}` : ''}`;
};
const table = (cols, rows, label) => `<div class="pvg-wrap"><table class="pvg-table" aria-label="${esc(label)}"><thead><tr>${cols.map(x => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r =>
  `<tr>${r.map((x, i) => i ? `<td data-label="${esc(cols[i])}">${x}</td>` : `<th scope="row">${x}</th>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const CITY_NAMES = { paris: 'Paris', lyon: 'Lyon', marseille: 'Marseille', nice: 'Nice', madrid: 'Madrid', barcelona: 'Barcelona', rome: 'Rome',
  milan: 'Milan', lisbon: 'Lisbon', berlin: 'Berlin', munich: 'Munich', hamburg: 'Hamburg', amsterdam: 'Amsterdam', brussels: 'Brussels',
  dublin: 'Dublin', zurich: 'Zurich', geneva: 'Geneva', london: 'London', 'new-york': 'New York', 'los-angeles': 'Los Angeles', chicago: 'Chicago', miami: 'Miami', 'san-francisco': 'San Francisco',
  washington: 'Washington', sydney: 'Sydney', melbourne: 'Melbourne', brisbane: 'Brisbane', perth: 'Perth', auckland: 'Auckland', wellington: 'Wellington',
  tokyo: 'Tokyo', osaka: 'Osaka', dubai: 'Dubai', 'abu-dhabi': 'Abu Dhabi', 'mexico-city': 'Mexico City', cancun: 'Cancún', istanbul: 'Istanbul', 'hong-kong': 'Hong Kong', 'buenos-aires': 'Buenos Aires', doha: 'Doha', 'sao-paulo': 'São Paulo', 'rio-de-janeiro': 'Rio de Janeiro', 'kuwait-city': 'Kuwait City', vienna: 'Vienna', athens: 'Athens', stockholm: 'Stockholm',
  copenhagen: 'Copenhagen', prague: 'Prague' };

const T = {
  en: {
    h1: c => `Travelling to ${c.name_en} with a dog or cat (${YEAR} rules)`,
    title: c => own(c, 'title', 'en') || `Bring a dog or cat to ${c.name_en}: ${YEAR} entry rules`,
    desc: c => own(c, 'desc', 'en') || (c.system === 'EU'
      ? clip(`Taking a dog or cat to ${c.name_en}: microchip, rabies vaccine 21 days before, EU pet passport or health certificate${c.tapeworm ? ', tapeworm treatment for dogs' : ''}.${extraTitles(c, 'en')}`)
      : clip(`Taking a dog or cat to ${c.name_en}: ${lower(T.en.answer(c))}`)),
    answer: c => c.answer_en || (c.system === 'EU'
      ? `Yes, dogs, cats and ferrets can travel to ${c.name_en} if they are microchipped, vaccinated against rabies at least 21 days before travel, and carry an EU pet passport (from the EU) or an EU animal health certificate (from outside the EU).`
      : c.system === 'GB'
        ? `Yes, if your pet is microchipped, vaccinated against rabies at least 21 days before travel and has the right document; dogs also need a tapeworm treatment 1 to 5 days before arrival.`
        : `Yes, from the EU with a microchip, a valid rabies vaccination and a recognised pet passport. From outside the EU, rules depend on the rabies risk of the departure country.`),
    rules: 'Entry requirements', extras: c => `Specific rules in ${bare(c.name_en)}`, source: 'Official source', colon: ':', checklist: 'Checklist before you go',
    arrive: c => `On arrival in ${bare(c.name_en)}`, arriveP: 'Vets, pet shops, pet-friendly hotels and dog parks:', airlines: 'Which airlines accept pets?',
    airlinesP: 'Cabin and hold rules, weight limits and carrier sizes for 160 airlines:', airlinesLink: 'Airline pet policies', airlinesHref: '/airlines',
    cta: 'Check my whole trip', reviewed: d => `Rules reviewed on ${d} against the official sources linked on this page.`,
    confirm: 'Rules can change and can depend on where you travel from. Always confirm with the official authority or your vet before travelling.',
    plan: 'Check and save my trip', planNote: 'Enter your pet and route to compare airlines and list your documents. A free account saves the trip.',
    compareH: 'What changes with your departure country', compareCols: ['Requirement', 'From another EU country', 'From outside the EU'],
    idxTitle: 'International pet travel requirements by country', idxH1: 'International pet travel requirements by country',
    idxDesc: n => `Entry requirements for dogs and cats in ${n} countries: microchip, rabies vaccine, antibody test, permits and quarantine, with official sources and review dates.`,
    idxLead: 'To take a dog or cat abroad, you usually need a microchip, a valid rabies vaccination and an official document: an EU pet passport within the EU, or a veterinary health certificate elsewhere. Some countries also ask for an import permit, a rabies antibody test or quarantine.',
    idxDates: (n, a, b) => `${n} destinations, checked against official sources between ${a} and ${b}. Each row shows its own review date.`,
    idxWhenH: 'When should I start preparing?',
    idxWhen: h => [`For a trip within the EU: at least 21 days before departure, because a first rabies vaccination needs 21 days to become valid.`,
      `When the destination asks for a rabies antibody test: 3 to 4 months or more. <a href="${h('TR')}">Türkiye</a> has a 90-day wait after a first test, and <a href="${h('OM')}">Oman</a> wants a result that is at least 3 months old.`,
      `For <a href="${h('JP')}">Japan</a>: at least 7 months from most countries, because of a 180-day wait after the blood sample.`],
    idxEuH: 'European Union countries', idxEuP: 'The same basic rules apply in every EU country. This table shows what differs from one country to another. A dash means we have not recorded an extra national rule: check the country’s official page.',
    idxEuCols: ['Country', 'Tapeworm treatment for dogs', 'Puppies and kittens not yet protected against rabies', 'National rules', 'Reviewed'],
    idxOtherH: 'Other destinations', idxOtherCols: ['Destination', 'In short', 'Official source', 'Reviewed'],
    twYes: '1 to 5 days before arrival', twNo: 'Not required', youngYes: 'Accepted under conditions', youngNo: 'Not accepted', none: '–', home: 'Guides',
    checkOther: ['Check the official rules for your departure country (links above)', 'Microchip and rabies vaccination at the right time', 'Import permit, notification or forms if required', 'Official veterinary certificate', 'Airline booking for your pet'],
    check: ['Microchip (before the rabies vaccine)', 'Rabies vaccine at least 21 days before travel', 'Pet passport or animal health certificate', 'Tapeworm treatment if required', 'Airline booking for your pet'],
    date: 'en-GB'
  },
  fr: {
    h1: c => `Voyager ${c.fr_prep}${c.name_fr} avec son chien ou son chat (règles ${YEAR})`,
    title: c => own(c, 'title', 'fr') || `Chien ou chat ${c.fr_prep}${c.name_fr} : règles d'entrée ${YEAR}`,
    desc: c => own(c, 'desc', 'fr') || (c.system === 'EU'
      ? clip(`Chien ou chat ${c.fr_prep}${c.name_fr} : puce, vaccin antirabique 21 jours avant, passeport européen ou certificat sanitaire${c.tapeworm ? ', traitement contre le ténia' : ''}.${extraTitles(c, 'fr')}`)
      : clip(`Chien ou chat ${c.fr_prep}${c.name_fr} : ${lower(T.fr.answer(c))}`)),
    answer: c => c.answer_fr || (c.system === 'EU'
      ? `Oui, chiens, chats et furets peuvent voyager ${c.fr_prep}${c.name_fr} s'ils sont pucés, vaccinés contre la rage au moins 21 jours avant le départ, avec un passeport européen pour animaux (depuis l'UE) ou un certificat sanitaire de l'UE (hors UE).`
      : c.system === 'GB'
        ? `Oui, si votre animal est pucé, vacciné contre la rage au moins 21 jours avant le départ et muni du bon document ; les chiens doivent aussi être traités contre le ténia 1 à 5 jours avant l'arrivée.`
        : `Oui, depuis l'UE avec une puce, un vaccin antirabique valide et un passeport pour animaux reconnu. Hors UE, les règles dépendent du risque de rage du pays de départ.`),
    rules: 'Conditions d\u2019entrée', extras: c => `Règles spécifiques : ${c.name_fr}`, source: 'Source officielle', colon: ' :',
    checklist: 'Avant de partir', arrive: c => `À l'arrivée`, arriveP: 'Vétérinaires, animaleries, hôtels qui acceptent les animaux et parcs à chiens :',
    airlines: 'Quelles compagnies acceptent les animaux ?', airlinesP: 'Règles cabine et soute, poids maximum et dimensions du sac pour 160 compagnies :',
    airlinesLink: 'Compagnies aériennes et animaux', airlinesHref: '/fr/compagnies-aeriennes', cta: 'Vérifier tout mon voyage',
    reviewed: d => `Règles vérifiées le ${d} à partir des sources officielles citées sur cette page.`,
    confirm: 'Les règles peuvent changer et dépendre du pays de départ. Confirmez toujours auprès de l\u2019autorité officielle ou de votre vétérinaire avant de partir.',
    plan: 'Vérifier et enregistrer mon voyage', planNote: 'Indiquez votre animal et votre trajet pour comparer les compagnies et lister vos documents. Un compte gratuit enregistre le voyage.',
    compareH: 'Ce qui change selon le pays de départ', compareCols: ['Exigence', 'Depuis un pays de l’UE', 'Hors UE'],
    idxTitle: 'Voyager à l’étranger avec un chien ou un chat : règles par pays', idxH1: 'Voyager à l’étranger avec son chien ou son chat : formalités par pays',
    idxDesc: n => `Formalités pour voyager avec un chien ou un chat dans ${n} pays : puce, vaccin antirabique, titrage, permis et quarantaine, avec sources officielles et dates.`,
    idxLead: 'Pour voyager à l’étranger avec un chien ou un chat, il faut en général une puce, un vaccin antirabique valide et un document officiel : un passeport européen dans l’UE, ou un certificat sanitaire vétérinaire ailleurs. Certains pays demandent aussi un permis d’importation, un titrage antirabique ou une quarantaine.',
    idxDates: (n, a, b) => `${n} destinations, vérifiées auprès des sources officielles entre le ${a} et le ${b}. Chaque ligne indique sa propre date de vérification.`,
    idxWhenH: 'Quand commencer les démarches ?',
    idxWhen: h => [`Pour un voyage dans l’UE : au moins 21 jours avant le départ, car un premier vaccin antirabique n’est valable qu’après 21 jours.`,
      `Si la destination exige un titrage antirabique : 3 à 4 mois ou plus. La <a href="${h('TR')}">Turquie</a> impose 90 jours d’attente après un premier titrage, et <a href="${h('OM')}">Oman</a> demande un résultat d’au moins 3 mois.`,
      `Pour le <a href="${h('JP')}">Japon</a> : au moins 7 mois depuis la plupart des pays, à cause de 180 jours d’attente après la prise de sang.`],
    idxEuH: 'Pays de l’Union européenne', idxEuP: 'Les mêmes règles de base s’appliquent dans tous les pays de l’UE. Ce tableau montre ce qui change d’un pays à l’autre. Un tiret signifie que nous n’avons pas relevé de règle nationale supplémentaire : consultez la page officielle du pays.',
    idxEuCols: ['Pays', 'Traitement du chien contre le ténia', 'Chiots et chatons pas encore protégés contre la rage', 'Règles nationales', 'Vérifié'],
    idxOtherH: 'Autres destinations', idxOtherCols: ['Destination', 'En bref', 'Source officielle', 'Vérifié'],
    twYes: '1 à 5 jours avant l’arrivée', twNo: 'Non exigé', youngYes: 'Acceptés sous conditions', youngNo: 'Non acceptés', none: '–', home: 'Guides',
    checkOther: ['Vérifiez les règles officielles pour votre pays de départ (liens ci-dessus)', 'Puce et vaccin antirabique au bon moment', 'Permis d\u2019importation, notification ou formulaires si demandés', 'Certificat vétérinaire officiel', 'Réservation de l\u2019animal auprès de la compagnie'],
    check: ['Puce électronique (avant le vaccin antirabique)', 'Vaccin antirabique au moins 21 jours avant le départ', 'Passeport pour animaux ou certificat sanitaire', 'Traitement contre le ténia si demandé', 'Réservation de l\u2019animal auprès de la compagnie'],
    date: 'fr-FR'
  }
};
let YEAR = '2026';

// Tapeworm-free destinations (dogs travelling directly between them need no treatment).
const TW = [['FI', 'Finland', 'la Finlande'], ['IE', 'Ireland', 'l\u2019Irlande'], ['MT', 'Malta', 'Malte'], ['NO', 'Norway', 'la Norvège'], ['XI', 'Northern Ireland', 'l\u2019Irlande du Nord']];
// Departure countries exempt from the EU antibody test: examples from the official list
// (tests check them against eu_requirements.titre_exempt_origins in the policy snapshot).
export const TITRE_EXEMPT = { source: 'https://eur-lex.europa.eu/eli/reg_impl/2026/636/oj/eng', codes: ['GB', 'US', 'CA', 'AU', 'JP'],
  en: 'Great Britain, the United States, Canada, Australia and Japan', fr: 'la Grande-Bretagne, les États-Unis, le Canada, l’Australie et le Japon' };
function euCompare(c, lang) {
  const en = lang === 'en', L = T[lang];
  const rows = en ? [
    ['Microchip', 'Yes, before the rabies vaccine', 'Yes, before the rabies vaccine'],
    ['Rabies vaccine', 'Yes, at least 21 days before travel', 'Yes, at least 21 days before travel'],
    ['Travel document', 'EU pet passport', 'EU animal health certificate, issued no more than 10 days before arrival'],
    ['Rabies antibody test', 'No', `Yes, except from countries on the EU list, such as ${TITRE_EXEMPT.en}`],
    ['Tapeworm treatment (dogs)', c.tapeworm ? 'Yes, 1 to 5 days before arrival' : 'No', c.tapeworm ? 'Yes, 1 to 5 days before arrival' : 'No']
  ] : [
    ['Puce électronique', 'Oui, avant le vaccin antirabique', 'Oui, avant le vaccin antirabique'],
    ['Vaccin antirabique', 'Oui, au moins 21 jours avant le voyage', 'Oui, au moins 21 jours avant le voyage'],
    ['Document de voyage', 'Passeport européen pour animaux', 'Certificat sanitaire de l’UE, délivré au plus 10 jours avant l’arrivée'],
    ['Titrage antirabique', 'Non', `Oui, sauf depuis les pays de la liste de l’UE, comme ${TITRE_EXEMPT.fr}`],
    ['Traitement contre le ténia (chiens)', c.tapeworm ? 'Oui, 1 à 5 jours avant l’arrivée' : 'Non', c.tapeworm ? 'Oui, 1 à 5 jours avant l’arrivée' : 'Non']
  ];
  return `<h2>${esc(L.compareH)}</h2>${table(L.compareCols, rows.map(r => r.map(esc)), L.compareH)}`;
}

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
      en ? `From most non-EU countries, a blood test is needed. Countries on the EU list, such as ${TITRE_EXEMPT.en}, are exempt. ` + 'The sample must be taken at least 30 days after primary vaccination and at least 90 days before the health certificate is issued. The 90-day wait does not apply to an EU-resident pet returning with a favourable test recorded in its passport before it left the EU.'
        : `Depuis la plupart des pays hors UE, une prise de sang est nécessaire. Les pays de la liste de l’UE, comme ${TITRE_EXEMPT.fr}, en sont exemptés. ` + 'Le prélèvement se fait au moins 30 jours après la primovaccination et au moins 90 jours avant la délivrance du certificat sanitaire. Ce délai de 90 jours ne s’applique pas au retour d’un animal résidant habituellement dans l’UE si un résultat favorable a été inscrit dans son passeport avant son départ de l’UE.', TITRE_EXEMPT.source],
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
  return r.map(([t, x, source2]) => ({ title: t, text: x, source: src, source2 }));
}

function rulesOf(c, lang, data) {
  const pick = r => ({ title: r[`title_${lang}`], text: r[lang], source: r.source, source2: r.source2 });
  return c.system === 'EU' ? euRules(c, lang, data.sources.EU) : (c.rules || []).map(pick);
}

const host = u => new URL(u).hostname.replace(/^www\./, '');
const ruleHtml = (r, L) => `<section class="pva-box"><h3>${esc(r.title)}</h3><p>${esc(r.text)}</p><p class="pva-note" data-pv-skip>${esc(L.source)}${L.colon} <a href="${esc(r.source)}" rel="noopener" target="_blank">${esc(host(r.source))}</a>${r.source2 ? ` · <a href="${esc(r.source2)}" rel="noopener" target="_blank">${esc(host(r.source2))}</a>` : ''}</p></section>`;
// Two official sources that disagree for one departure country: both are shown side by side, with the cautious choice.
function officialCompare(c, lang, L) {
  const k = c.compare;
  if (!k) return '';
  const links = k.sources.map(u => `<a href="${esc(u)}" rel="noopener" target="_blank">${esc(host(u))}</a>`).join(' · ');
  return `<h2 id="official-sources-compared">${esc(k[`title_${lang}`])}</h2><p>${esc(k[lang])}</p>
${table(k[`cols_${lang}`], k[`rows_${lang}`].map(r => r.map(esc)), k[`title_${lang}`])}
<h3>${esc(k[`advice_title_${lang}`])}</h3><ul>${k[`advice_${lang}`].map(x => `<li>${esc(x)}</li>`).join('')}</ul>
<p class="pva-note" data-pv-skip>${esc(L.source)}${L.colon} ${links}</p>`;
}
// What changes with the departure country, for destinations outside the shared EU rules.
function originTable(c, lang, L) {
  const o = c.origins;
  if (!o) return '';
  const links = o.sources.map(u => `<a href="${esc(u)}" rel="noopener" target="_blank">${esc(new URL(u).pathname.split('/').pop().replace(/-/g, ' '))} (${esc(host(u))})</a>`).join(' · ');
  return `<h2 id="documents-by-origin">${esc(o[`title_${lang}`])}</h2>${table(o[`cols_${lang}`], o[`rows_${lang}`].map(r => r.map(esc)), o[`title_${lang}`])}
<p>${esc(o[`note_${lang}`])}</p><p class="pva-note" data-pv-skip>${esc(L.source)}${L.colon} ${links}</p>`;
}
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
.pva-answer{background:#eef4fa;border-color:#c9dbeb;font-size:1.05rem}.pva-note{color:#52606d;font-size:.9rem;overflow-wrap:anywhere}.pva-list{columns:2 16rem;padding-left:1.1rem}
.pva-cta{display:inline-block;background:#1E3A5F;color:#fff;padding:.7rem 1.1rem;border-radius:999px;text-decoration:none;font-weight:700}
.pvg-wrap{overflow-x:auto;margin:1rem 0 1.5rem}.pvg-table{border-collapse:collapse;width:100%;font-size:.94rem;background:#fff}.pvg-table th,.pvg-table td{border-bottom:1px solid #d9e2ec;padding:.55rem .65rem;text-align:left;vertical-align:top}
.pvg-table thead th{background:#f0f4f8}.pvg-table time{white-space:nowrap}.pvg-plan{margin:1.1rem 0}.pvg-plan small{display:block;margin-top:.45rem;color:#52606d}
@media(max-width:640px){.pvg-table,.pvg-table tbody,.pvg-table tr,.pvg-table th,.pvg-table td{display:block}.pvg-table thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.pvg-table tr{border:1px solid #d9e2ec;border-radius:12px;margin:.7rem 0;padding:.35rem .2rem}.pvg-table th,.pvg-table td{border:0;padding:.3rem .8rem}.pvg-table td::before{content:attr(data-label);display:block;font-size:.8rem;color:#52606d}}
.pv-stories summary{cursor:pointer;font-weight:700;color:#9e381e}
.pv-stories label{display:block;margin:1rem 0}
.pv-stories :is(input:not([type=checkbox]),textarea,select){display:block;font:inherit;width:100%;box-sizing:border-box;padding:.65rem;border:1px solid #947b72;border-radius:12px;background:white;color:#282122}
.pv-stories .pva-cta{cursor:pointer;border:none;margin:.8rem 0;white-space:normal}
.pv-stories{overflow-wrap:anywhere;scroll-margin-top:6rem}
</style>
<script type="application/ld+json">${json(jsonld)}</script>
<script defer src="/_vercel/insights/script.js"></script>
<script defer src="https://www.rampify.dev/tracker.js" data-site-id="14ccee4c-1dc2-4378-87b3-dcdf1cdccd94"></script>
</head><body class="pvp">
<header class="pvp-top"><a class="pvp-brand" href="${lang === 'fr' ? '/fr/' : '/'}"><img src="/assets/logo.svg" alt="" width="28" height="28">PawVago</a><nav class="pvp-lang" aria-label="Language">${sw}</nav></header>
<main class="pvp-main">${body}</main>
<footer class="pvp-foot"><p><a href="/about">PawVago</a> · <a href="/mentions-legales">Mentions légales</a> · <a href="/confidentialite">Confidentialité / Privacy</a> · SIREN 133 507 962 · <a href="mailto:contact@pawvago.com">contact@pawvago.com</a></p></footer>
${brief ? '<script defer src="/guide-stories.js?v=1"></script><script defer src="/source-brief.js?v=1"></script>' : ''}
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

// Route notes have their own review date. Never reset the country's audit date.
const routeCheckDate = '2026-12-31';
const euPets = 'https://europa.eu/youreurope/citizens/travel/carry/pets-and-other-animals/index_en.htm';
function routeNote(c, lang) {
  const local = (en, fr) => lang === 'fr' ? fr : en;
  const note = (title, text, source) => ({title, text, source});
  if (c.code === 'AE') return note(
    local('France → UAE · Does the import permit cover arrival?', 'France → Émirats arabes unis · Le permis suffit-il à l’arrivée ?'),
    local('For a pet dog or cat, check that arrival falls within the 90 days from issue of the MOCCAE import permit. Release is a separate step. Ask the arrival airport where to present the pet for inspection and how to obtain electronic release. Confirm transport with the operating airline separately.',
    'Pour un chien ou un chat, vérifiez que l’arrivée tombe dans les 90 jours suivant la délivrance du permis du MOCCAE. La mainlevée est une étape distincte. Demandez à l’aéroport où présenter l’animal pour inspection et comment obtenir la mainlevée électronique. Confirmez le transport auprès de la compagnie qui assure le vol.'),
    'https://www.moccae.gov.ae/Handlers/DownloadPDF.ashx?id=67445');
  if (c.code === 'ES') return note(
    local('France → Spain · Can a 14-week-old puppy travel?', 'France → Espagne · Un chiot de 14 semaines peut-il voyager ?'),
    local('No. Spain requires a valid rabies vaccination even for a short visit. The first dose can be given at 12 weeks at the earliest, followed by at least 21 days of waiting. If vaccinated at 13 weeks, the puppy must be at least 16 weeks old. Check the validity date in the EU pet passport before booking.',
    'Non. Même pour un court séjour, l’Espagne exige une vaccination antirabique valide. La première injection se fait au plus tôt à 12 semaines, puis il faut attendre au moins 21 jours. Pour une injection à 13 semaines, le chiot doit donc avoir au moins 16 semaines. Vérifiez la date de validité sur le passeport européen avant de réserver.'),
    'https://www.mapa.gob.es/en/ganaderia/temas/comercio-exterior-ganadero/desplazamiento-animales-compania/viajar-perros-gatos-hurones.');
  if (['IT','FR'].includes(c.code)) return note(
    (c.code === 'IT' ? local('France → Italy','France → Italie') : local('Spain → France','Espagne → France')) +
      local(' · Does a rabies booster restart the wait?', ' · Faut-il attendre après un rappel antirabique ?'),
    local('For a private trip with your dog or cat, compare the previous expiry date with the booster date in the EU pet passport. A booster given before expiry preserves continuity. If coverage lapsed, the next vaccination counts as a primary vaccination. Allow at least 21 days after completing it. Check the return date too.',
    'Pour un voyage privé avec votre chien ou chat, comparez la fin de validité du vaccin et la date du rappel sur le passeport européen. Un rappel avant expiration maintient la continuité. Après expiration, la vaccination suivante compte comme une primovaccination. Attendez au moins 21 jours après la fin de celle-ci. Vérifiez aussi la date du retour.'), euPets);
  if (['IE','FI','MT'].includes(c.code)) return note(
    'France → ' + cap(c['name_'+lang]) + local(' · When should I book the vet?', ' · Quand prévoir le rendez-vous vétérinaire ?'),
    local('For a dog travelling directly from France, count back from scheduled entry. A vet must administer the Echinococcus treatment 24 to 120 hours before entry and record it in the pet passport. For arrival on Friday at noon, the window runs from Sunday noon to Thursday noon in the destination time zone, assuming no clock change. Recheck if the crossing changes.',
    'Pour un chien venant directement de France, partez de l’heure prévue d’entrée. Le vétérinaire doit administrer le traitement contre Echinococcus 24 à 120 heures avant l’entrée et le noter dans le passeport. Pour une arrivée vendredi à midi, la fenêtre va du dimanche midi au jeudi midi, en heure de destination, hors changement d’heure. Recalculez si le trajet change.'),
    'https://food.ec.europa.eu/animals/live-animal-movements/dogs-cats-and-ferrets/travelling-pet-within-eu_en');
  return null;
}

// Only manually approved, consented accounts belong here. Keep contact details out of Git.
const publishedTrips = [];
function travellerSection(c, lang) {
  const t = (en, fr) => lang === 'fr' ? fr : en;
  const trips = publishedTrips.filter(row => row.country === c.code && row.lang === lang);
  const fields = [
    ['from', t('Departure city','Ville de départ'), 'text', 'maxlength="60"'],
    ['month', t('Travel month','Mois du voyage'), 'month', 'pattern="[0-9]{4}-(0[1-9]|1[0-2])" placeholder="2026-01"'],
    ['pet',t('Pet, breed and weight','Animal, race et poids'),'text','maxlength="60"'],
    ['travel',t('Carrier and travel mode','Compagnie et mode de transport'),'text','maxlength="80"']
  ];
  return `<section class="pva-box pv-stories" id="travellers" data-pv-skip>
<h2>${t('Traveller experiences','Expériences de voyage')}</h2>
<p>${t('Personal accounts are separate from official entry rules.','Les témoignages sont distincts des règles officielles d’entrée.')}</p>
${trips.map(row => `<article><h3>${esc(row.route)} · ${esc(row.month)}</h3><p>${esc(row.pet)} · ${esc(row.travel)} · ${esc(row.rating)}/5</p><p>${esc(row.text)}</p></article>`).join('') || `<p>${t('No published accounts yet. What did staff check on your trip?', 'Aucun récit publié pour le moment. Quels contrôles avez-vous rencontrés ?')}</p>`}
<details><summary>${t('Share a trip','Raconter un voyage')}</summary>
<p>${t('Leave out names, booking references and document numbers. Your email stays private. For removal, contact','Omettez les noms, références de réservation et numéros de documents. Votre adresse reste privée. Pour un retrait, écrivez à')} contact@pawvago.com.</p>
<form hidden data-trip-form data-destination="${esc(c['name_'+lang])}" method="post">
${fields.map(([key,label,type,attrs])=>`<label>${label}<input name="${key}" type="${type}" ${attrs} required></label>`).join('')}
<label>${t('Rating out of 5','Note sur 5')}<select name="rating" required><option value="">—</option>${[5,4,3,2,1].map(n=>`<option>${n}</option>`).join('')}</select></label>
<label>${t('What happened? What would you recommend?', 'Comment s’est passé le voyage ? Quel conseil donneriez-vous ?')}<textarea name="story" rows="5" required minlength="20" maxlength="650"></textarea></label>
<label><input type="checkbox" required name="consent"> ${t('I took this trip and agree to anonymous publication of my account after review.', 'J’ai fait ce voyage et j’accepte la publication anonyme de mon récit après relecture.')}</label>
<button class="pva-cta" type="submit">${t('Preview email','Prévisualiser le courriel')}</button>
<div hidden data-preview><p>${t('Nothing sent yet. Open your email app or copy this text to contact@pawvago.com. You can attach your own pet photo without people, documents or location data. Photo publication requires separate permission.', 'Rien n’est envoyé. Ouvrez votre messagerie ou copiez le texte pour contact@pawvago.com. Vous pouvez joindre votre photo de l’animal sans personnes, documents ni géolocalisation. La publication de la photo nécessite un accord distinct.')}</p>
<textarea readonly rows="8" aria-label="${t('Email','Courriel')}"></textarea><a class="pva-cta">${t('Open email app','Ouvrir la messagerie')}</a></div>
</form><noscript>contact@pawvago.com</noscript></details></section>`;
}

export function guidePage(c, data, lang = 'en') {
  const L = T[lang];
  const { reviewed: rev, modified } = guideDates(c, data);
  YEAR = rev.slice(0, 4);
  const reviewed = day(rev, lang);
  const plan = `<p class="pvg-plan" data-pv-skip><a class="pva-cta" href="${plannerHref(lang, c)}">${esc(L.plan)}</a> <small>${esc(L.planNote)}</small></p>`;
  const rules = rulesOf(c, lang, data);
  const note = routeNote(c, lang);
  const extras = (c.extra || []).map(r => ({ title: r[`title_${lang}`], text: r[lang], source: r.source, source2: r.source2 }));
  const cities = (c.cities || []).map(id => `<li><a href="/places/${id}${lang === 'fr' && cityLang(CITIES[id]) !== 'fr' ? '?hl=fr' : ''}">${esc(CITY_NAMES[id] || cap(id))}</a></li>`).join('');
  const others = data.countries.filter(x => x.code !== c.code).map(x => `<li><a href="${GUIDE_BASE[lang]}/${slugOf(x, lang)}">${esc(cap(bare(lang === 'fr' ? x.name_fr : x.name_en)))}</a></li>`).join('');
  const name = lang === 'fr' ? c.name_fr : bare(c.name_en);
  const body = `<nav class="pvp-crumbs"><a href="${lang === 'fr' ? '/fr/' : '/'}">PawVago</a> › <a href="${GUIDE_BASE[lang]}">${esc(L.home)}</a> › ${esc(cap(name))}</nav>
<h1>${esc(L.h1(c))}</h1>
<nav class="pva-note" data-pv-skip><a href="#entry-rules">${esc(L.rules)}</a> · <a href="#checklist">${esc(L.checklist)}</a> · <a href="#travellers">${lang === 'fr' ? 'Récits de voyage' : 'Traveller stories'}</a></nav>
<div data-pv-evidence>
<p class="pva-box pva-answer">${esc(own(c, 'lead', lang) || L.answer(c))}</p>
<p class="pva-note" data-pv-skip>${esc(L.reviewed('@')).replace('@', timeTag(rev, lang))}</p>
${plan}
${note ? `<section class="pva-box" id="route-check"><h2>${esc(note.title)}</h2><p>${esc(note.text)}</p><p data-pv-skip><a href="${esc(note.source)}">${esc(host(note.source))}</a> · ${timeTag(routeCheckDate, lang)}</p></section>` : ''}
${c.system === 'EU' ? euCompare(c, lang) : originTable(c, lang, L)}
<h2 id="entry-rules">${esc(L.rules)}</h2>
${rules.map(r => ruleHtml(r, L)).join('')}
${officialCompare(c, lang, L)}
${extras.length ? `<h2>${esc(L.extras(c))}</h2>${extras.map(r => ruleHtml(r, L)).join('')}` : ''}
<h2 id="checklist">${esc(L.checklist)}</h2><ul>${(c[`checklist_${lang}`] || (c.system === 'OTHER' ? L.checkOther : L.check)).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
</div>
<h2>${esc(L.airlines)}</h2><p>${esc(L.airlinesP)} <a href="${L.airlinesHref}">${esc(L.airlinesLink)}</a></p>
${relatedAirline(c.code, lang)}${(c.links || []).length ? `<ul class="pva-list">${c.links.map(l => `<li><a href="${esc(l[lang])}">${esc(l[`text_${lang}`])}</a></li>`).join('')}</ul>` : ''}
${cities ? `<h2>${esc(L.arrive(c))}</h2><p>${esc(L.arriveP)}</p><ul class="pva-list">${cities}</ul>` : ''}
<p><a class="pva-cta" href="${plannerHref(lang, c)}">${esc(L.cta)}</a></p>
<p class="pva-note">${esc(L.reviewed(reviewed))} ${esc(L.confirm)}</p>
<div data-pv-brief="country" data-review="${esc(rev)}"></div>
${travellerSection(c, lang)}
${relatedLinks(lang)}
<h2>${lang === 'fr' ? 'Autres destinations' : 'Other destinations'}</h2><ul class="pva-list">${others}</ul>`;
  const path = l => `${GUIDE_BASE[l]}/${slugOf(c, l)}`;
  const citations = [...new Set([...rules, ...extras].flatMap(r => [r.source, r.source2])
    .concat(c.compare?.sources || [], c.origins?.sources || [], note?.source)
    .filter(url => typeof url === 'string' && url.startsWith('https://')))];
  const ld = [{ '@context': 'https://schema.org', '@type': 'Article',
    url: SITE + path(lang), description: own(c, 'lead', lang) || L.answer(c),
    about: { '@type': 'Country', name: cap(name) },
    ...(citations.length ? { citation: citations } : {}), headline: L.h1(c), inLanguage: lang, dateModified: modified,
    author: { '@type': 'Organization', name: 'PawVago', url: SITE + '/' }, publisher: { '@type': 'Organization', name: 'PawVago', logo: { '@type': 'ImageObject', url: SITE + '/logo.svg' } },
    mainEntityOfPage: SITE + path(lang) },
  { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'PawVago', item: SITE + (lang === 'fr' ? '/fr/' : '/') },
    { '@type': 'ListItem', position: 2, name: L.home, item: SITE + GUIDE_BASE[lang] },
    { '@type': 'ListItem', position: 3, name: cap(name), item: SITE + path(lang) }] }];
  return layout({ lang, title: L.title(c), desc: L.desc(c), path, body, jsonld: ld, brief: true });
}

// Shortcuts to useful existing destination guides without generating duplicate landing pages.
export const GUIDE_SEARCH_LINK_UPDATED = '2026-12-26';
const GUIDE_SEARCH_LINKS = { en: ['ME','BA','MD','AM','MK','PH'], fr: ['SA','SN','CI','MD','GE','NO'] };
export function guidesIndex(data, lang = 'en') {
  const L = T[lang];
  const nameOf = c => cap(bare(lang === 'fr' ? c.name_fr : c.name_en));
  const hrefOf = c => `${GUIDE_BASE[lang]}/${slugOf(c, lang)}`;
  const byCode = code => { const c = data.countries.find(x => x.code === code); return c ? hrefOf(c) : GUIDE_BASE[lang]; };
  const link = c => `<a href="${hrefOf(c)}">${esc(nameOf(c))}</a>`;
  const list = [...data.countries].sort((a, b) => nameOf(a).localeCompare(nameOf(b), lang));
  const quick = GUIDE_SEARCH_LINKS[lang].map(code => list.find(c => c.code === code)).filter(Boolean);
  const eu = list.filter(c => c.system === 'EU'), others = list.filter(c => c.system !== 'EU');
  const dates = list.map(c => guideDates(c, data));
  const seen = dates.map(d => d.reviewed).sort(), modified = [...dates.map(d => d.modified), GUIDE_SEARCH_LINK_UPDATED].sort().at(-1);
  const official = c => { const u = rulesOf(c, lang, data)[0]?.source; return u ? `<a href="${esc(u)}" rel="noopener" target="_blank">${esc(host(u))}</a>` : L.none; };
  const body = `<nav class="pvp-crumbs"><a href="${lang === 'fr' ? '/fr/' : '/'}">PawVago</a> › ${esc(L.home)}</nav>
<h1>${esc(L.idxH1)}</h1><p class="pvp-lead">${esc(L.idxLead)}</p>
<section class="pva-box"><h2>${lang === 'fr' ? 'Questions par trajet' : 'Route questions'}</h2><ul>${list.filter(c => routeNote(c,lang)).map(c => `<li><a href="${hrefOf(c)}#route-check">${esc(routeNote(c,lang).title)}</a></li>`).join('')}</ul></section>
<p class="pva-note">${esc(L.idxDates(list.length, day(seen[0], lang), day(seen.at(-1), lang)))}</p>
<p class="pvg-plan"><a class="pva-cta" href="${plannerHref(lang)}">${esc(L.plan)}</a> <small>${esc(L.planNote)}</small></p>
<p><a href="#eu">${esc(L.idxEuH)}</a> · <a href="#other">${esc(L.idxOtherH)}</a></p>
${quick.length ? `<section aria-labelledby="pvg-priority-links"><h2 id="pvg-priority-links">${lang === 'fr' ? 'Guides de voyage : préparer les formalités par destination' : 'Quick links to destination entry requirements'}</h2><ul class="pva-list">${quick.map(c => `<li><a href="${hrefOf(c)}">${esc(lang === 'fr' ? `Voyager avec un animal : ${nameOf(c)}` : `Pet entry requirements: ${nameOf(c)}`)}</a></li>`).join('')}</ul></section>` : ''}
<h2>${esc(L.idxWhenH)}</h2><ul>${L.idxWhen(byCode).map(x => `<li>${x}</li>`).join('')}</ul>
${eu.length ? `<h2 id="eu">${esc(L.idxEuH)}</h2><p>${esc(L.idxEuP)} <a href="${esc(data.sources.EU)}" rel="noopener" target="_blank">${esc(host(data.sources.EU))}</a></p>
${table(L.idxEuCols, eu.map(c => [link(c), esc(c.tapeworm ? L.twYes : L.twNo), esc(c.young_animals_allowed ? L.youngYes : L.youngNo), esc((c.extra || []).map(r => r[`title_${lang}`]).join('. ') || L.none), timeTag(guideDates(c, data).reviewed, lang)]), L.idxEuH)}` : ''}
<h2 id="other">${esc(L.idxOtherH)}</h2>
${table(L.idxOtherCols, others.map(c => [link(c), esc(L.answer(c)), official(c), timeTag(guideDates(c, data).reviewed, lang)]), L.idxOtherH)}
<p class="pva-note">${esc(L.confirm)}</p>
${relatedLinks(lang)}`;
  const url = SITE + GUIDE_BASE[lang];
  return layout({ lang, title: L.idxTitle, desc: L.idxDesc(list.length), path: l => GUIDE_BASE[l], body,
    jsonld: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: L.idxH1, inLanguage: lang, url, dateModified: modified,
      mainEntity: { '@type': 'ItemList', numberOfItems: list.length,
        itemListElement: list.map((c, i) => ({ '@type': 'ListItem', position: i+1, name: nameOf(c), url: SITE + hrefOf(c) })) } },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'PawVago', item: SITE + (lang === 'fr' ? '/fr/' : '/') },
        { '@type': 'ListItem', position: 2, name: L.home, item: url }] }] });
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
