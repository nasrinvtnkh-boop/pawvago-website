/* French partner-outreach emails. Short, one link, legal footer and unsubscribe on every message. */
export const SENDER = { name: 'PawVago', email: 'contact@pawvago.com' };
export const REPLY_DOMAIN = 'reply.pawvago.com';
export const LEGAL = "PawVago — 24 rue du Château d'Eau, appt 006, 44240 La Chapelle-sur-Erdre — SIREN 133 507 962 — contact@pawvago.com";

const BODY = {
  vet: n => ({
    subject: `${n} est sur PawVago — votre fiche est prête`,
    lines: [
      'PawVago aide les propriétaires de chiens, chats, oiseaux et NAC à trouver les bons professionnels à Paris. Votre clinique y apparaît déjà, à partir des données publiques d’OpenStreetMap :',
      '{{page}}',
      'Vous pouvez revendiquer votre fiche gratuitement pour corriger les horaires, préciser les animaux que vous soignez (NAC, oiseaux…) et indiquer si vous préparez les documents de voyage (passeport européen, certificats).'
    ]
  }),
  pet_shop: n => ({
    subject: `${n} apparaît sur la carte PawVago de Paris`,
    lines: [
      'Sur PawVago, les propriétaires d’animaux qui vivent à Paris ou y voyagent trouvent les commerces près d’eux. Votre boutique est déjà sur la carte :',
      '{{page}}',
      'Revendiquez votre fiche, c’est gratuit : photos, horaires, animaux concernés. Les 50 premiers partenaires parisiens peuvent ensuite être mis en avant au tarif fondateur de 7 €/mois, garanti à vie.'
    ]
  }),
  hotel: n => ({
    subject: `${n} listé comme hôtel acceptant les animaux à Paris`,
    lines: [
      'PawVago aide les voyageurs avec chien ou chat à préparer leur séjour. D’après OpenStreetMap, votre établissement accepte les animaux ; il figure donc sur notre carte de Paris :',
      '{{page}}',
      'Pouvez-vous confirmer ou corriger vos conditions (taille, supplément, nombre d’animaux) ? La fiche est gratuite et vous amène des voyageurs qui cherchent exactement cela.'
    ]
  }),
  boarding: n => ({
    subject: 'Votre pension sur PawVago',
    lines: [
      `Les propriétaires qui partent en voyage sans leur animal cherchent une pension de confiance. ${n} est déjà visible sur PawVago :`,
      '{{page}}',
      'Indiquez gratuitement les animaux que vous accueillez (chiens, chats, oiseaux, rongeurs…), vos disponibilités et vos tarifs.'
    ]
  })
};
BODY.grooming = BODY.pet_shop;

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Build one email. kind: 'first' | 'followup'. */
export function buildEmail({ category, name, pageUrl, unsubscribeUrl, kind = 'first' }) {
  const t = (BODY[category] || BODY.pet_shop)(name);
  const lines = kind === 'followup'
    ? ['Un petit rappel : votre fiche gratuite vous attend ici', '{{page}}', 'Si cela ne vous intéresse pas, aucun souci : nous ne vous écrirons plus.']
    : t.lines;
  const subject = kind === 'followup' ? `Re : ${t.subject}` : t.subject;
  const greeting = 'Bonjour,', sign = 'L’équipe PawVago';
  const foot = `Vous recevez ce message car l’adresse professionnelle de votre établissement est publique. Ne plus recevoir nos e-mails : ${unsubscribeUrl}\n${LEGAL}`;
  const text = [greeting, '', ...lines.map(l => l === '{{page}}' ? pageUrl : l), '', 'Bonne journée,', sign, '', '—', foot].join('\n');
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#152B47;max-width:560px">
<p>${greeting}</p>${lines.map(l => l === '{{page}}'
    ? `<p><a href="${esc(pageUrl)}" style="color:#1E3A5F;font-weight:bold">${esc(pageUrl.replace(/^https:\/\/www\./, ''))}</a></p>`
    : `<p>${esc(l)}</p>`).join('')}
<p>Bonne journée,<br>${sign}</p>
<hr style="border:0;border-top:1px solid #E8E2D8"><p style="font-size:12px;color:#4A5E73">Vous recevez ce message car l’adresse professionnelle de votre établissement est publique.
<a href="${esc(unsubscribeUrl)}" style="color:#4A5E73">Ne plus recevoir nos e-mails</a>.<br>${esc(LEGAL)}</p></div>`;
  return { subject, text, html };
}

export const replyAddress = token => `r-${token}@${REPLY_DOMAIN}`;
export function tokenFromAddress(addr) {
  const m = /^r-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})@reply\.pawvago\.com$/i.exec(String(addr || '').trim());
  return m ? m[1].toLowerCase() : null;
}
