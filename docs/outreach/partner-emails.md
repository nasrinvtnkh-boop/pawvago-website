# PawVago partner outreach — email templates (Paris first)

Rules (GDPR / French CNIL B2B practice):
- Send only to rows in `outreach` (queued by `select public.queue_outreach('Paris','fr');` as service role).
  That function only picks generic business addresses (contact@, accueil@…), never personal ones, never pet sitters, and skips `outreach_suppressions`.
- Every email: who we are, why we write (their public listing), link to their live page, one-click unsubscribe, our postal address.
- Headers: `List-Unsubscribe: <https://www.pawvago.com/unsubscribe?t={{token}}>` and `List-Unsubscribe-Post: List-Unsubscribe=One-Click`.
- Max ~30 emails/day at the start, from a domain with SPF/DKIM/DMARC. One follow-up after 7 days, then stop.
- After sending, set `status='sent', sent_at=now()`; after the follow-up `status='followed_up'`.
- Do not mention view counts until `place_stats` has real numbers for that place. Never invent numbers.

Sender: `PawVago <contact@pawvago.com>` (From and Reply-To). Replies, "STOP" and questions arrive there.

Placeholders: `{{name}}`, `{{page_url}}`, `{{unsubscribe_url}}`, PawVago's legal address and SIREN are written in each footer, `{{views}}` (only in the stats version).

---

## FR — Vétérinaire (`vet`)
**Objet :** {{name}} est sur PawVago — votre fiche est prête

Bonjour,

PawVago aide les propriétaires de chiens, chats, oiseaux et NAC à trouver les bons professionnels à Paris. Votre clinique y apparaît déjà, à partir des données publiques d’OpenStreetMap :
{{page_url}}

Vous pouvez revendiquer votre fiche gratuitement pour corriger les horaires, préciser les animaux que vous soignez (NAC, oiseaux…) et indiquer si vous préparez les documents de voyage (passeport européen, certificats).

Bonne journée,
L’équipe PawVago

*Vous recevez ce message car votre adresse professionnelle est publique. Ne plus recevoir nos e-mails : {{unsubscribe_url}} — PawVago, contact@pawvago.com, 24 rue du Château d'Eau, appt 006, 44240 La Chapelle-sur-Erdre — SIREN 133 507 962*

## FR — Animalerie / Toiletteur (`pet_shop`, `grooming`)
**Objet :** {{name}} apparaît sur la carte PawVago de Paris

Bonjour,

Sur PawVago, les propriétaires d’animaux qui vivent à Paris ou y voyagent trouvent les commerces près d’eux. Votre boutique est déjà sur la carte :
{{page_url}}

Revendiquez votre fiche, c’est gratuit : photos, horaires, animaux concernés. Les 50 premiers partenaires parisiens bénéficient ensuite du tarif fondateur à 7 €/mois, garanti à vie, pour être mis en avant.

Bien à vous,
L’équipe PawVago

*Message envoyé à votre adresse professionnelle publique. Désinscription : {{unsubscribe_url}} — PawVago, contact@pawvago.com, 24 rue du Château d'Eau, appt 006, 44240 La Chapelle-sur-Erdre — SIREN 133 507 962*

## FR — Hôtel (`hotel`)
**Objet :** {{name}} listé comme hôtel acceptant les animaux à Paris

Bonjour,

PawVago aide les voyageurs avec chien ou chat à préparer leur séjour. D’après OpenStreetMap, votre établissement accepte les animaux ; il figure donc sur notre carte de Paris :
{{page_url}}

Pouvez-vous confirmer ou corriger vos conditions (taille, supplément, nombre d’animaux) ? La fiche est gratuite et vous rapporte des voyageurs qui cherchent exactement cela.

Cordialement,
L’équipe PawVago

*Adresse professionnelle publique. Désinscription : {{unsubscribe_url}} — PawVago, contact@pawvago.com, 24 rue du Château d'Eau, appt 006, 44240 La Chapelle-sur-Erdre — SIREN 133 507 962*

## FR — Pension (`boarding`)
**Objet :** Votre pension sur PawVago

Bonjour,

Les propriétaires qui partent en voyage sans leur animal cherchent une pension de confiance. {{name}} est déjà visible sur PawVago :
{{page_url}}

Indiquez gratuitement les animaux que vous accueillez (chiens, chats, oiseaux, rongeurs…), vos disponibilités et vos tarifs.

Bonne journée,
L’équipe PawVago

*Adresse professionnelle publique. Désinscription : {{unsubscribe_url}} — PawVago, contact@pawvago.com, 24 rue du Château d'Eau, appt 006, 44240 La Chapelle-sur-Erdre — SIREN 133 507 962*

## FR — Relance J+7 (toutes catégories)
**Objet :** Re : {{name}} sur PawVago

Bonjour, un petit rappel : votre fiche gratuite vous attend ici {{page_url}}. Si cela ne vous intéresse pas, aucun souci, nous ne vous écrirons plus.
L’équipe PawVago — Désinscription : {{unsubscribe_url}} — contact@pawvago.com, 24 rue du Château d'Eau, appt 006, 44240 La Chapelle-sur-Erdre — SIREN 133 507 962

## FR — Version avec statistiques (seulement quand `place_stats` a des vues réelles)
**Objet :** {{views}} propriétaires d’animaux ont vu {{name}} ce mois-ci

Bonjour, ce mois-ci, {{views}} personnes ont consulté votre fiche PawVago : {{page_url}}. Complétez-la gratuitement pour qu’elles vous contactent plus facilement.
L’équipe PawVago — Désinscription : {{unsubscribe_url}} — contact@pawvago.com, 24 rue du Château d'Eau, appt 006, 44240 La Chapelle-sur-Erdre — SIREN 133 507 962

---

## EN — generic (non-French cities or English-speaking businesses)
**Subject:** {{name}} is on PawVago — your listing is ready

Hello,

PawVago helps people with dogs, cats, birds and other pets find the right places when they live or travel. {{name}} is already on our map, based on public OpenStreetMap data:
{{page_url}}

Claim your listing for free to update your hours, the pets you welcome and your photos. The first 50 partners in each city get a founding price of €7/month, locked for life, if they want to be featured.

Best regards,
The PawVago team

*Sent to your public business address. Unsubscribe: {{unsubscribe_url}} — PawVago, contact@pawvago.com, 24 rue du Château d'Eau, appt 006, 44240 La Chapelle-sur-Erdre — SIREN 133 507 962*
