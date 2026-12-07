// One-click unsubscribe for partner outreach emails (RFC 8058 POST + confirm page on GET).
const SB = 'https://zlwxnycvdihxnfsoobjl.supabase.co';
const ANON = 'sb_publishable_xMRGDw5Z8nLRBDLOMFTCFw_Yu3yB7BV';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const page = (title, body) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${title} | PawVago</title><link rel="stylesheet" href="/places.css?v=1"></head>
<body class="pvp"><main class="pvp-main"><section class="pvp-cta"><h1>${title}</h1>${body}</section></main></body></html>`;

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  const token = String(req.query?.t || '');
  if (!UUID.test(token)) return res.status(400).send(page('Lien invalide / Invalid link', '<p>Ce lien de désinscription n’est pas valide.</p>'));
  if (req.method === 'GET') {
    return res.status(200).send(page('Se désinscrire / Unsubscribe',
      `<p>Vous ne recevrez plus d’e-mails de PawVago à cette adresse.<br>You will not receive PawVago emails at this address any more.</p>
<form method="post" action="/unsubscribe?t=${token}"><button class="pvp-btn" type="submit">Confirmer / Confirm</button></form>`));
  }
  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).end(); }
  try {
    const r = await fetch(`${SB}/rest/v1/rpc/outreach_unsubscribe`, { method: 'POST', signal: AbortSignal.timeout(8000),
      headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_token: token }) });
    if (!r.ok) throw new Error('rpc ' + r.status);
    return res.status(200).send(page('C’est fait / Done', '<p>Vous êtes désinscrit(e). You are unsubscribed.</p>'));
  } catch (e) {
    console.error('unsubscribe', e?.message);
    return res.status(502).send(page('Erreur / Error', '<p>Réessayez plus tard ou écrivez « STOP » à <a href="mailto:contact@pawvago.com">contact@pawvago.com</a>. Please retry later or email "STOP" to contact@pawvago.com.</p>'));
  }
}
