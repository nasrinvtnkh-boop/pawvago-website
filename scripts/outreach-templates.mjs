/* French partner-outreach emails. Short, one link, legal footer and unsubscribe on every message. */
export const SENDER = { name: 'Nasrin – PawVago', email: 'contact@pawvago.com' };
export const REPLY_DOMAIN = 'reply.pawvago.com';
export const LEGAL = "PawVago — 24 rue du Château d'Eau, appt 006, 44240 La Chapelle-sur-Erdre — SIREN 133 507 962 — contact@pawvago.com";

const INTRO = 'Je m’appelle Nasrin et je lance PawVago en France : une plateforme qui aide les propriétaires de chiens, chats, oiseaux et NAC à voyager sereinement (règles des compagnies, entrée par pays, documents) et à trouver les bonnes adresses sur place, en plusieurs langues.';
const PRICE = 'Votre fiche est gratuite et le restera, sans engagement.';
const PERKS = 'Elle inclut un lien direct vers votre site et votre téléphone, visible par des voyageurs du monde entier.';
const REPLY = 'Pour compléter ou corriger votre fiche, répondez simplement à cet e-mail';

const BODY = {
  vet: n => ({
    subject: `${n} est sur PawVago — votre fiche est prête`,
    lines: [INTRO,
      'Ces voyageurs ont souvent besoin d’un vétérinaire avant le départ, pour un certificat ou un passeport européen. Votre clinique apparaît déjà sur notre carte :',
      '{{page}}', PRICE, PERKS,
      `${REPLY} : horaires, animaux que vous soignez (NAC, oiseaux…), documents de voyage.`]
  }),
  pet_shop: (n, city) => ({
    subject: `${n} apparaît sur la carte PawVago de ${city}`,
    lines: [INTRO,
      'Les voyageurs et les nouveaux arrivants cherchent des commerces de confiance près de chez eux. Votre boutique apparaît déjà sur notre carte :',
      '{{page}}', PRICE, PERKS,
      `${REPLY} : horaires, animaux concernés, photos.`]
  }),
  hotel: (n, city) => ({
    subject: `${n} listé comme hôtel acceptant les animaux à ${city}`,
    lines: [INTRO,
      'Les voyageurs avec un animal cherchent des hôtels qui annoncent clairement leurs conditions. D’après OpenStreetMap, votre établissement accepte les animaux ; il apparaît donc sur notre carte :',
      '{{page}}', PRICE, PERKS,
      `${REPLY} : vos conditions (taille, supplément, nombre d’animaux), services, photos.`]
  }),
  boarding: n => ({
    subject: 'Votre pension sur PawVago',
    lines: [INTRO,
      `Ceux qui partent sans leur animal cherchent une pension de confiance. ${n} apparaît déjà sur notre carte :`,
      '{{page}}', PRICE, PERKS,
      `${REPLY} : animaux accueillis (chiens, chats, oiseaux, rongeurs…), disponibilités, tarifs.`]
  })
};
BODY.grooming = BODY.pet_shop;


// ---- English (UK cities) ----
// No city here: PawVago is not "launching" in each city we write to.
const EN_INTRO = () => `My name is Nasrin and I’m the founder of PawVago, a platform that helps people with dogs, cats, birds and exotic pets travel with less stress (airline rules, entry requirements, documents) and find the right places when they arrive, in several languages.`;
const EN_PRICE = 'Your listing is free and will stay free, with no commitment.';
const EN_PERKS = 'It includes a direct link to your website and phone number, seen by travellers from around the world.';
const EN_REPLY = 'To complete or correct your listing, simply reply to this email';
const BODY_EN = {
  vet: (n, c) => ({ subject: `${n} is on PawVago — your listing is ready`, lines: [EN_INTRO(c),
    'Travellers often need a vet before they leave, for a health certificate or travel paperwork. Your practice is already on our map:',
    '{{page}}', EN_PRICE, EN_PERKS, `${EN_REPLY}: opening hours, the animals you treat (exotics, birds…), travel paperwork.`] }),
  pet_shop: (n, c) => ({ subject: `${n} is on the PawVago map of ${c}`, lines: [EN_INTRO(c),
    'Travellers and newcomers look for pet shops they can trust near them. Your shop is already on our map:',
    '{{page}}', EN_PRICE, EN_PERKS, `${EN_REPLY}: opening hours, the animals you cater for, photos.`] }),
  hotel: (n, c) => ({ subject: `${n} listed as a pet-friendly hotel in ${c}`, lines: [EN_INTRO(c),
    'People travelling with a pet look for hotels that state their pet policy clearly. According to OpenStreetMap you welcome pets, so you’re on our map:',
    '{{page}}', EN_PRICE, EN_PERKS, `${EN_REPLY}: your pet conditions (size, fee, number of pets), services, photos.`] }),
  boarding: (n, c) => ({ subject: 'Your boarding on PawVago', lines: [EN_INTRO(c),
    `People who travel without their pet look for boarding they can trust. ${n} is already on our map:`,
    '{{page}}', EN_PRICE, EN_PERKS, `${EN_REPLY}: the animals you take, availability, prices.`] })
};
BODY_EN.grooming = BODY_EN.pet_shop;
const WORDS = {
  fr: { greeting: 'Bonjour,', bye: 'Bonne journée,', sign: 'Nasrin\nFondatrice de PawVago', re: 'Re : ',
    follow: ['Je me permets de vous relancer : votre fiche gratuite sur PawVago est ici', '{{page}}', 'Il suffit de répondre à cet e-mail pour la compléter. Si cela ne vous intéresse pas, aucun souci : je ne vous écrirai plus.'],
    why: 'Vous recevez ce message car l’adresse professionnelle de votre établissement est publique.', stop: 'Ne plus recevoir nos e-mails' },
  en: { greeting: 'Hello,', bye: 'Have a nice day,', sign: 'Nasrin\nFounder, PawVago', re: 'Re: ',
    follow: ['Just a quick reminder: your free listing on PawVago is here', '{{page}}', 'Simply reply to this email to complete it. If you’re not interested, no problem: I won’t write again.'],
    why: 'You’re receiving this because your business’s email address is public.', stop: 'Unsubscribe' }
};

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Build one email. kind: 'first' | 'followup'. lang: 'fr' (default) | 'en'. city: the business's city, shown in the copy. */
export function buildEmail({ category, name, pageUrl, unsubscribeUrl, kind = 'first', lang = 'fr', city = 'London' }) {
  const W = WORDS[lang] || WORDS.fr;
  const t = lang === 'en' ? (BODY_EN[category] || BODY_EN.pet_shop)(name, city) : (BODY[category] || BODY.pet_shop)(name, city);
  const lines = kind === 'followup' ? W.follow : t.lines;
  const subject = kind === 'followup' ? `${W.re}${t.subject}` : t.subject;
  const foot = `${W.why} ${W.stop}: ${unsubscribeUrl}\n${LEGAL}`;
  const text = [W.greeting, '', ...lines.map(l => l === '{{page}}' ? pageUrl : l), '', W.bye, W.sign, '', '—', foot].join('\n');
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#152B47;max-width:560px">
<p>${W.greeting}</p>${lines.map(l => l === '{{page}}'
    ? `<p><a href="${esc(pageUrl)}" style="color:#1E3A5F;font-weight:bold">${esc(pageUrl.replace(/^https:\/\/www\./, ''))}</a></p>`
    : `<p>${esc(l)}</p>`).join('')}
<p>${W.bye}<br>${W.sign.replace('\n', '<br>')}</p>
<hr style="border:0;border-top:1px solid #E8E2D8"><p style="font-size:12px;color:#4A5E73">${esc(W.why)}
<a href="${esc(unsubscribeUrl)}" style="color:#4A5E73">${esc(W.stop)}</a>.<br>${esc(LEGAL)}</p></div>`;
  return { subject, text, html };
}

export const replyAddress = token => `r-${token}@${REPLY_DOMAIN}`;
export function tokenFromAddress(addr) {
  const m = /^r-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})@reply\.pawvago\.com$/i.exec(String(addr || '').trim());
  return m ? m[1].toLowerCase() : null;
}
