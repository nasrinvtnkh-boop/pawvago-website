/* Daily partner outreach through Brevo: new emails (max DAILY_LIMIT) + one follow-up after 7 days.
   Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, BREVO_API_KEY, DAILY_LIMIT per city (default 20), DRY_RUN=1.
   Which cities send is outreach_settings.cities (each needs the switch on too).
   Replies go to r-<token>@reply.pawvago.com and are handled by api/outreach-inbound.js. */
import { buildEmail, replyAddress, SENDER } from './outreach-templates.mjs';

const { SUPABASE_URL: SB, SUPABASE_SERVICE_ROLE_KEY: KEY, BREVO_API_KEY: BREVO } = process.env;
const LANG = { Paris: 'fr', London: 'en' };
const LIMIT = Math.min(Number(process.env.DAILY_LIMIT || 20), 50);
const DRY = process.env.DRY_RUN === '1';
if (!SB || !KEY) { console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required'); process.exit(1); }
if (!BREVO && !DRY) { console.log('BREVO_API_KEY is not set yet: nothing sent.'); process.exit(0); }

async function rest(path, { method = 'GET', body, prefer } = {}) {
  const r = await fetch(`${SB}/rest/v1/${path}`, { method, body: body && JSON.stringify(body),
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) } });
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]} → ${r.status} ${(await r.text()).slice(0, 300)}`);
  const text = await r.text();
  return text ? JSON.parse(text) : null;
}

const [settings] = await rest('outreach_settings?select=sending_enabled,note,cities&id=eq.1');
if (!settings?.sending_enabled && !DRY) { console.log(`Sending is switched off in outreach_settings: ${settings?.note || ''}`); process.exit(0); }

const totals = [];
for (const CITY of settings?.cities || ['Paris']) {
  const lang = LANG[CITY] || 'en';
  const queued = await rest('rpc/queue_outreach', { method: 'POST', body: { p_city: CITY, p_language: lang } });
  console.log(`${CITY}: newly queued ${queued}`);

  const sel = 'id,email,template,language,status,unsubscribe_token,sent_at,service_providers!inner(name,category,slug,city_name,is_active,is_claimed)';
  const cityF = `&service_providers.city_name=eq.${encodeURIComponent(CITY)}&service_providers.is_active=eq.true&service_providers.is_claimed=eq.false`;
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  const followups = await rest(`outreach?select=${sel}&status=eq.sent&sent_at=lt.${weekAgo}&followed_up_at=is.null${cityF}&order=sent_at.asc&limit=${LIMIT}`);
  const room = Math.max(0, LIMIT - followups.length); // follow-ups count towards the daily limit
  const fresh = room ? await rest(`outreach?select=${sel}&status=eq.queued${cityF}&order=created_at.asc&limit=${room}`) : [];
  const suppressed = new Set((await rest('outreach_suppressions?select=email')).map(s => s.email));

  const cityId = CITY.toLowerCase();
  let sent = 0, failed = 0;
  for (const [kind, rows] of [['followup', followups], ['first', fresh]]) {
    for (const o of rows) {
      const p = o.service_providers;
      if (suppressed.has(o.email.toLowerCase())) { await rest(`outreach?id=eq.${o.id}`, { method: 'PATCH', body: { status: 'unsubscribed' } }); continue; }
      const pageUrl = `https://www.pawvago.com/places/${cityId}/${p.category}/${encodeURIComponent(p.slug)}`;
      const unsubscribeUrl = `https://www.pawvago.com/unsubscribe?t=${o.unsubscribe_token}`;
      const mail = buildEmail({ category: p.category, name: p.name, pageUrl, unsubscribeUrl, kind, lang: o.language || lang, city: CITY });
      if (DRY) { console.log(`[dry-run] ${kind} → ${o.email}: ${mail.subject}`); continue; }
      const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', signal: AbortSignal.timeout(20000),
        headers: { 'api-key': BREVO, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          sender: SENDER, to: [{ email: o.email, name: p.name }], replyTo: { email: replyAddress(o.unsubscribe_token), name: 'PawVago' },
          subject: mail.subject, htmlContent: mail.html, textContent: mail.text, tags: ['partner-outreach', p.category, kind],
          headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>, <mailto:${replyAddress(o.unsubscribe_token)}?subject=STOP>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
        }) });
      const res = await r.json().catch(() => ({}));
      const now = new Date().toISOString();
      if (r.ok) {
        sent++;
        await rest(`outreach?id=eq.${o.id}`, { method: 'PATCH', body: kind === 'first'
          ? { status: 'sent', sent_at: now, brevo_message_id: res.messageId || null, last_error: null }
          : { status: 'followed_up', followed_up_at: now, last_error: null } });
      } else {
        failed++;
        const bad = r.status === 400 && /email/i.test(JSON.stringify(res));
        await rest(`outreach?id=eq.${o.id}`, { method: 'PATCH', body: { last_error: `${r.status} ${JSON.stringify(res).slice(0, 300)}`, ...(bad ? { status: 'bounced' } : {}) } });
        if (r.status === 401 || r.status === 403) { console.error('Brevo refused the API key or sender. Stopping.', res); process.exit(1); }
      }
      await new Promise(res => setTimeout(res, 3000)); // spread sends
    }
  }
  totals.push({ city: CITY, followups: followups.length, new: fresh.length, sent, failed, dryRun: DRY });

}
console.log(JSON.stringify(totals));
