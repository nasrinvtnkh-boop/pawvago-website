/* Daily partner outreach through Brevo: new emails + one follow-up after 7 days.
   Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, BREVO_API_KEY, DRY_RUN=1.
   outreach_settings: sending_enabled, cities (French cities first, in this order, then the rest), daily_limit (cap for all cities together), ramp_start.
   The daily total warms up from ramp_start (20, 40, 80, then daily_limit) so pawvago.com does not land in spam.
   Replies go straight to contact@pawvago.com (Nasrin's inbox). The one-click unsubscribe mailto still uses
   r-<token>@reply.pawvago.com, handled by api/outreach-inbound.js. */
import { readFileSync } from 'node:fs';
import { buildEmail, replyAddress, SENDER } from './outreach-templates.mjs';
import { dailyBudget, nextSendDay, remainingToday, spreadTimes } from './outreach-ramp.mjs';

const { SUPABASE_URL: SB, SUPABASE_SERVICE_ROLE_KEY: KEY, BREVO_API_KEY: BREVO } = process.env;
const CITY_DATA = JSON.parse(readFileSync(new URL('../data/places-cities.json', import.meta.url), 'utf8'));
const CITY_ID = Object.fromEntries(Object.entries(CITY_DATA).map(([id, c]) => [c.name.toLowerCase(), id]));
const LANG_OK = new Set(['fr', 'en']); // languages with email templates
const DRY = process.env.DRY_RUN === '1';
if (!SB || !KEY) { console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required'); process.exit(1); }
if (!BREVO && !DRY) { console.log('BREVO_API_KEY is not set yet: nothing sent.'); process.exit(0); }

// GitHub starts scheduled runs hours late (or not at all), so whenever this runs it prepares the next sending day
// (Mon-Fri 09:00-17:00 Paris) and Brevo delivers each email at its scheduled time.
const NOW = new Date();
const day = nextSendDay(NOW);
const LATEST = NOW.getTime() + 71 * 36e5; // Brevo accepts scheduledAt up to 72 hours ahead
const paris = d => d.toLocaleString('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

async function rest(path, { method = 'GET', body, prefer } = {}) {
  const r = await fetch(`${SB}/rest/v1/${path}`, { method, body: body && JSON.stringify(body),
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) } });
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]} → ${r.status}`);
  const text = await r.text();
  return text ? JSON.parse(text) : null;
}

const [settings] = await rest('outreach_settings?select=sending_enabled,note,cities,daily_limit,ramp_start&id=eq.1');
if (!settings?.sending_enabled && !DRY) { console.log(`Sending is switched off in outreach_settings: ${settings?.note || ''}`); process.exit(0); }

const CITIES = settings?.cities || ['Paris'];
// A late or repeated run (GitHub schedule delays, manual runs) must not send a second quota for the same day.
// sent_at / followed_up_at hold the delivery time, so they count for the day the email is delivered.
const [a, b] = [day.dayStart.toISOString(), day.dayEnd.toISOString()];
const counts = await Promise.all(['sent_at','followed_up_at','reserved_at'].map(async col =>
  (await rest(`outreach?select=id&${col}=gte.${a}&${col}=lt.${b}`)).length));
const sentToday = counts.reduce((x,y) => x+y,0);
const quota = dailyBudget(settings?.ramp_start, Math.min(20, settings?.daily_limit ?? 20), day.from);
let budget = remainingToday(quota, sentToday);
console.log(`Sending day: ${paris(day.from)} → ${paris(day.until)} (Paris). Budget: ${quota} emails for ${CITIES.length} cities; already planned for that day: ${sentToday}; left: ${budget}.`);
if (budget <= 0) { console.log('The emails for that day are already planned or sent: nothing more to do.'); process.exit(0); }
const SLOTS = spreadTimes(budget, day.from, day.until); // one delivery time per email, spread through the day
let slot = 0;
const accepted = [];
const totals = [];
// French cities come first, in the order listed in outreach_settings.cities, and each one may use all of the budget
// that is left. The other cities then share what remains fairly.
const priority = c => CITY_DATA[CITY_ID[c.toLowerCase()]]?.country_code === 'FR';
const ORDERED = [...CITIES.filter(priority), ...CITIES.filter(c => !priority(c))];
for (const [i, CITY] of ORDERED.entries()) {
  if (budget <= 0) break;
  const cityId = CITY_ID[CITY.toLowerCase()];
  if (!cityId) { console.warn(`${CITY}: not in data/places-cities.json, skipped`); continue; }
  const cityLang = CITY_DATA[cityId].language;
  const lang = LANG_OK.has(cityLang) ? cityLang : 'en';
  // Unused room rolls over to the next cities.
  const LIMIT = priority(CITY) ? budget : Math.max(1, Math.ceil(budget / (ORDERED.length - i)));
  const queued = DRY ? 0 : await rest('rpc/queue_outreach', { method: 'POST', body: { p_city: CITY, p_language: lang } });
  console.log(`${CITY}: newly queued ${queued}`);

  const sel = 'id,email,template,language,status,unsubscribe_token,sent_at,service_providers!inner(name,category,slug,city_name,is_active,is_claimed)';
  const cityF = `&service_providers.city_name=eq.${encodeURIComponent(CITY)}&service_providers.is_active=eq.true&service_providers.is_claimed=eq.false`;
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
  const followups = await rest(`outreach?select=${sel}&reserved_at=is.null&status=eq.sent&sent_at=lt.${weekAgo}&followed_up_at=is.null${cityF}&order=sent_at.asc&limit=${LIMIT}`);
  const room = Math.max(0, LIMIT - followups.length); // follow-ups count towards the daily limit
  const fresh = room ? await rest(`outreach?select=${sel}&reserved_at=is.null&status=eq.queued${cityF}&order=created_at.asc&limit=${room}`) : [];
  const suppressed = new Set((await rest('outreach_suppressions?select=email')).map(s => s.email.trim().toLowerCase()));

  let sent = 0, failed = 0;
  for (const [kind, rows] of [['followup', followups], ['first', fresh]]) {
    for (const o of rows) {
      const p = o.service_providers;
      if (!DRY && suppressed.has(o.email.trim().toLowerCase())) { await rest(`outreach?id=eq.${o.id}`, { method: 'PATCH', body: { status: 'unsubscribed' } }); continue; }
      const pageUrl = `https://www.pawvago.com/places/${cityId}/${p.category}/${encodeURIComponent(p.slug)}`;
      const unsubscribeUrl = `https://www.pawvago.com/unsubscribe?t=${o.unsubscribe_token}`;
      const mail = buildEmail({ category: p.category, name: p.name, pageUrl, unsubscribeUrl, kind, lang: o.language || lang, city: CITY });
      const at = SLOTS[slot++];
      if (!at || at.getTime() > LATEST) continue; // left for the next run
      if (DRY) { console.log(`[dry-run] ${paris(at)} ${kind}`); continue; }
      // Persist before calling Brevo. Keep ambiguous outcomes reserved for manual reconciliation.
      const granted = await rest('rpc/reserve_partner_email', { method: 'POST',
        body: { p_id: o.id, p_kind: kind, p_at: at.toISOString() } });
      if (granted !== true) continue;
      const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', signal: AbortSignal.timeout(20000),
        headers: { 'api-key': BREVO, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          sender: SENDER, to: [{ email: o.email.trim(), name: p.name }], replyTo: { email: SENDER.email, name: SENDER.name }, // replies go straight to the contact@pawvago.com inbox
          subject: mail.subject, htmlContent: mail.html, textContent: mail.text, tags: ['partner-outreach', p.category, kind],
          scheduledAt: at.toISOString(),
          headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>, <mailto:${replyAddress(o.unsubscribe_token)}?subject=STOP>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
        }) });
      const res = await r.json().catch(() => ({}));
      const now = at.toISOString(); // delivery time
      if (r.ok) {
        sent++;
        accepted.push(at);
        await rest(`outreach?id=eq.${o.id}&status=eq.${o.status}`, { method: 'PATCH', body: kind === 'first'
          ? { status: 'sent', reserved_at: null, sent_at: now, brevo_message_id: res.messageId || null, last_error: null }
          : { status: 'followed_up', reserved_at: null, followup_message_id: res.messageId || null, followed_up_at: now, last_error: null } });
      } else {
        failed++;
        const bad = r.status === 400 && /email/i.test(JSON.stringify(res));
        await rest(`outreach?id=eq.${o.id}`, { method: 'PATCH', body: { ...(r.status >= 400 && r.status < 500 && r.status !== 408 ? { reserved_at: null } : {}), last_error: `${r.status} ${JSON.stringify(res).slice(0, 300)}`, ...(bad ? { status: 'bounced' } : {}) } });
        if (r.status === 401 || r.status === 403) { console.error('Brevo refused the API key or sender. Stopping.', res); process.exit(1); }
      }
      await new Promise(res => setTimeout(res, 300)); // gentle on the API; delivery is spread by scheduledAt
    }
  }
  budget -= followups.length + fresh.length;
  totals.push({ city: CITY, followups: followups.length, new: fresh.length, sent, failed, dryRun: DRY });

}
console.log(JSON.stringify(totals));
if (!DRY) console.log(`Accepted for scheduling by Brevo: ${accepted.length}.`);
