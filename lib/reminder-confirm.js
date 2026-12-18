// Smart Timeline confirmation email: sent once, right after a member turns reminders on for a trip.
// Served by api/route.js (?action=reminder-confirm, rewritten from /api/reminder-confirm; the Hobby plan
// allows 12 functions and all are in use). Plain .js on purpose: API code cannot import .mjs files.
// Who the member is comes from their own Supabase session; that the trip is theirs, from their row access.
import { allow } from './rate-limit.js';

const SB = 'https://zlwxnycvdihxnfsoobjl.supabase.co';
const ANON = 'sb_publishable_xMRGDw5Z8nLRBDLOMFTCFw_Yu3yB7BV';
const SITE = 'https://www.pawvago.com';
const SENDER = { name: 'PawVago', email: 'contact@pawvago.com' };
// Same legal footer as scripts/outreach-templates.mjs (LEGAL); keep the two in step.
const LEGAL = "PawVago — 24 rue du Château d'Eau, appt 006, 44240 La Chapelle-sur-Erdre — SIREN 133 507 962 — contact@pawvago.com";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const T = {
  en: { subject: to => `Your PawVago reminders are on for your trip to ${to}`, hello: 'Hello,',
    intro: (to, date) => `Smart Timeline is on for your trip to ${to} on ${date}. We will email you on these dates:`,
    on: d => `Email on ${d}`, by: d => `Deadline: ${d}`, none: 'There is nothing left to remind you of for this trip.',
    spam: 'Tip: add contact@pawvago.com to your contacts so these emails do not land in spam.',
    open: 'Open my trip on PawVago', bye: 'Have a good trip,', sign: 'PawVago',
    why: 'You get this email because you turned on the Smart Timeline for this trip.', stop: 'Stop reminders for this trip' },
  fr: { subject: to => `Vos rappels PawVago sont activés pour votre voyage à ${to}`, hello: 'Bonjour,',
    intro: (to, date) => `La Smart Timeline est activée pour votre voyage à ${to} le ${date}. Nous vous écrirons à ces dates :`,
    on: d => `E-mail le ${d}`, by: d => `Date limite : ${d}`, none: 'Il n’y a plus de rappel à prévoir pour ce voyage.',
    spam: 'Astuce : ajoutez contact@pawvago.com à vos contacts pour que ces e-mails n’arrivent pas dans les spams.',
    open: 'Ouvrir mon voyage sur PawVago', bye: 'Bon voyage,', sign: 'PawVago',
    why: 'Vous recevez cet e-mail car vous avez activé la Smart Timeline pour ce voyage.', stop: 'Arrêter les rappels pour ce voyage' },
  fa: { subject: to => `یادآوری‌های پاواگو برای سفر شما به ${to} فعال شد`, hello: 'سلام،',
    intro: (to, date) => `تایم‌لاین هوشمند برای سفر شما به ${to} در تاریخ ${date} فعال است. در این تاریخ‌ها برایتان ایمیل می‌فرستیم:`,
    on: d => `ایمیل در ${d}`, by: d => `آخرین مهلت: ${d}`, none: 'برای این سفر یادآوری دیگری نمانده است.',
    spam: 'نکته: contact@pawvago.com را به مخاطبانتان اضافه کنید تا این ایمیل‌ها به پوشه‌ی اسپم نروند.',
    open: 'باز کردن سفر من در پاواگو', bye: 'سفر خوبی داشته باشید،', sign: 'پاواگو',
    why: 'این ایمیل را می‌گیرید چون تایم‌لاین هوشمند را برای این سفر فعال کرده‌اید.', stop: 'توقف یادآوری‌های این سفر' }
};

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = (date, lang) => new Date(date + 'T00:00:00Z').toLocaleDateString(lang === 'fa' ? 'fa-IR' : lang === 'fr' ? 'fr-FR' : 'en-GB',
  { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const stopUrl = token => `${SITE}/unsubscribe?r=${token}`;

/** trip: {destination, travel_date, reminder_lang, reminder_token}; reminders: [{title:{en,fr,fa}, remind_on, deadline}] */
export function buildConfirmationEmail({ trip, reminders }) {
  const lang = T[trip.reminder_lang] ? trip.reminder_lang : 'en';
  const t = T[lang], rtl = lang === 'fa';
  const to = trip.destination || '…';
  const pick = v => (v && (v[lang] || v.en)) || '';
  const stop = stopUrl(trip.reminder_token);
  const items = (reminders || []).map(r => ({ title: pick(r.title), on: t.on(fmtDate(r.remind_on, lang)), by: t.by(fmtDate(r.deadline, lang)) }));
  const intro = t.intro(to, fmtDate(trip.travel_date, lang));
  const text = [t.hello, '', intro, '',
    ...(items.length ? items.flatMap(i => [`• ${i.on}: ${i.title}`, `  ${i.by}`, '']) : [t.none, '']),
    t.spam, '', `${t.open}: ${SITE}/#dashboard`, '', t.bye, t.sign, '', '—', `${t.why} ${t.stop}: ${stop}`, LEGAL].join('\n');
  const html = `<div dir="${rtl ? 'rtl' : 'ltr'}" style="font-family:Arial,Tahoma,sans-serif;font-size:15px;line-height:1.55;color:#152B47;max-width:560px">
<p>${esc(t.hello)}</p><p>${esc(intro)}</p>
${items.length ? items.map(i => `<div style="border:1px solid #E8E2D8;border-radius:12px;padding:12px 14px;margin:10px 0">
<p style="margin:0 0 4px;font-size:13px;color:#17565E;font-weight:bold">${esc(i.on)}</p><p style="margin:0 0 4px;font-weight:bold">${esc(i.title)}</p>
<p style="margin:0;font-size:13px;color:#8A5A12">${esc(i.by)}</p></div>`).join('') : `<p>${esc(t.none)}</p>`}
<p style="font-size:13px;color:#4A5E73">${esc(t.spam)}</p>
<p><a href="${SITE}/#dashboard" style="display:inline-block;background:#1F6F78;color:#fff;padding:10px 16px;border-radius:999px;text-decoration:none;font-weight:bold">${esc(t.open)}</a></p>
<p>${esc(t.bye)}<br>${esc(t.sign)}</p>
<hr style="border:0;border-top:1px solid #E8E2D8"><p style="font-size:12px;color:#4A5E73">${esc(t.why)}
<a href="${esc(stop)}" style="color:#4A5E73">${esc(t.stop)}</a>.<br>${esc(LEGAL)}</p></div>`;
  return { subject: t.subject(to), text, html, lang };
}

export async function reminderConfirmHandler(req, res, env = process.env, fetcher = fetch) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return res.status(405).json({ error: 'POST only' }); }
  const auth = String(req.headers?.authorization || '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const tripId = String(body?.tripId || '');
  if (!token || token.length > 4096 || !UUID.test(tripId)) return res.status(400).json({ error: 'Bad request' });
  if (!env.BREVO_API_KEY) return res.status(503).json({ error: 'Email is not configured' });
  if (!(await allow(req, res, 'reminder-confirm', { perIp: 5, windowSec: 3600, globalPerDay: 500 }, env, fetcher))) return;
  const as = { apikey: ANON, Authorization: `Bearer ${token}` };
  try {
    const u = await fetcher(`${SB}/auth/v1/user`, { headers: as, signal: AbortSignal.timeout(8000) });
    const user = u.ok ? await u.json() : null;
    if (!user?.id || !user?.email) return res.status(401).json({ error: 'Please log in again' });
    const tr = await fetcher(`${SB}/rest/v1/trips?id=eq.${tripId}&user_id=eq.${user.id}&select=id,smart_reminders,reminder_lang,reminder_token,travel_date,destination_city,destination_country`,
      { headers: as, signal: AbortSignal.timeout(8000) });
    const trip = tr.ok ? (await tr.json())[0] : null;
    if (!trip) return res.status(404).json({ error: 'Trip not found' });
    if (!trip.smart_reminders || !UUID.test(String(trip.reminder_token || ''))) return res.status(409).json({ error: 'Reminders are off for this trip' });
    const rr = await fetcher(`${SB}/rest/v1/trip_reminders?trip_id=eq.${tripId}&sent_at=is.null&select=title,remind_on,deadline&order=remind_on.asc&limit=30`,
      { headers: as, signal: AbortSignal.timeout(8000) });
    const reminders = rr.ok ? await rr.json() : [];
    const mail = buildConfirmationEmail({ trip: { ...trip, destination: trip.destination_city || trip.destination_country }, reminders });
    const sent = await fetcher('https://api.brevo.com/v3/smtp/email', { method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ sender: SENDER, to: [{ email: user.email }], replyTo: { email: SENDER.email, name: 'PawVago' },
        subject: mail.subject, htmlContent: mail.html, textContent: mail.text, tags: ['trip-reminder', 'confirmation'],
        headers: { 'List-Unsubscribe': `<${stopUrl(trip.reminder_token)}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }) });
    if (!sent.ok) { console.error('reminder confirm: brevo', sent.status, (await sent.text()).slice(0, 200)); return res.status(502).json({ error: 'Email not sent' }); }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('reminder confirm', e?.message);
    return res.status(502).json({ error: 'Email not sent' });
  }
}
