/* French partner-outreach emails. Short, one link, legal footer and unsubscribe on every message. */
export const SENDER = { name: 'Nasrin – PawVago', email: 'contact@pawvago.com' };
export const REPLY_DOMAIN = 'reply.pawvago.com';
export const LEGAL = "PawVago — 24 rue du Château d'Eau, appt 006, 44240 La Chapelle-sur-Erdre — SIREN 133 507 962 — contact@pawvago.com";

const INTRO = 'Je m’appelle Nasrin et je lance PawVago à Paris : une plateforme qui aide les propriétaires de chiens, chats, oiseaux et NAC à voyager sereinement (règles des compagnies aériennes, conditions d’entrée par pays, documents) et à trouver les bonnes adresses sur place, en plusieurs langues.';
const PERKS = 'C’est gratuit et sans engagement, avec un lien direct vers votre site et votre téléphone, visible par des voyageurs du monde entier.';
const REPLY = 'Pour compléter ou corriger votre fiche, répondez simplement à cet e-mail';

const BODY = {
  vet: n => ({
    subject: `${n} est sur PawVago — votre fiche est prête`,
    lines: [INTRO,
      'Ces voyageurs ont souvent besoin d’un vétérinaire avant le départ, pour un certificat ou un passeport européen. Votre clinique apparaît déjà sur notre carte :',
      '{{page}}', PERKS,
      `${REPLY} : horaires, animaux que vous soignez (NAC, oiseaux…), documents de voyage.`]
  }),
  pet_shop: n => ({
    subject: `${n} apparaît sur la carte PawVago de Paris`,
    lines: [INTRO,
      'Les voyageurs et les nouveaux arrivants cherchent des commerces de confiance près de chez eux. Votre boutique apparaît déjà sur notre carte :',
      '{{page}}', PERKS,
      `${REPLY} : horaires, animaux concernés, photos. Les 50 premiers partenaires parisiens pourront ensuite être mis en avant au tarif fondateur de 7 €/mois.`]
  }),
  hotel: n => ({
    subject: `${n} listé comme hôtel acceptant les animaux à Paris`,
    lines: [INTRO,
      'Les voyageurs avec un animal cherchent des hôtels qui annoncent clairement leurs conditions. D’après OpenStreetMap, votre établissement accepte les animaux ; il apparaît donc sur notre carte :',
      '{{page}}', PERKS,
      `${REPLY} : vos conditions (taille, supplément, nombre d’animaux), services, photos.`]
  }),
  boarding: n => ({
    subject: 'Votre pension sur PawVago',
    lines: [INTRO,
      `Ceux qui partent sans leur animal cherchent une pension de confiance. ${n} apparaît déjà sur notre carte :`,
      '{{page}}', PERKS,
      `${REPLY} : animaux accueillis (chiens, chats, oiseaux, rongeurs…), disponibilités, tarifs.`]
  })
};
BODY.grooming = BODY.pet_shop;

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Build one email. kind: 'first' | 'followup'. */
export function buildEmail({ category, name, pageUrl, unsubscribeUrl, kind = 'first' }) {
  const t = (BODY[category] || BODY.pet_shop)(name);
  const lines = kind === 'followup'
    ? ['Je me permets de vous relancer : votre fiche gratuite sur PawVago est ici', '{{page}}', 'Il suffit de répondre à cet e-mail pour la compléter. Si cela ne vous intéresse pas, aucun souci : je ne vous écrirai plus.']
    : t.lines;
  const subject = kind === 'followup' ? `Re : ${t.subject}` : t.subject;
  const greeting = 'Bonjour,', sign = 'Nasrin\nFondatrice de PawVago';
  const foot = `Vous recevez ce message car l’adresse professionnelle de votre établissement est publique. Ne plus recevoir nos e-mails : ${unsubscribeUrl}\n${LEGAL}`;
  const text = [greeting, '', ...lines.map(l => l === '{{page}}' ? pageUrl : l), '', 'Bonne journée,', sign, '', '—', foot].join('\n');
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#152B47;max-width:560px">
<p>${greeting}</p>${lines.map(l => l === '{{page}}'
    ? `<p><a href="${esc(pageUrl)}" style="color:#1E3A5F;font-weight:bold">${esc(pageUrl.replace(/^https:\/\/www\./, ''))}</a></p>`
    : `<p>${esc(l)}</p>`).join('')}
<p>Bonne journée,<br>${sign.replace('\n', '<br>')}</p>
<hr style="border:0;border-top:1px solid #E8E2D8"><p style="font-size:12px;color:#4A5E73">Vous recevez ce message car l’adresse professionnelle de votre établissement est publique.
<a href="${esc(unsubscribeUrl)}" style="color:#4A5E73">Ne plus recevoir nos e-mails</a>.<br>${esc(LEGAL)}</p></div>`;
  return { subject, text, html };
}

export const replyAddress = token => `r-${token}@${REPLY_DOMAIN}`;
export function tokenFromAddress(addr) {
  const m = /^r-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})@reply\.pawvago\.com$/i.exec(String(addr || '').trim());
  return m ? m[1].toLowerCase() : null;
}
