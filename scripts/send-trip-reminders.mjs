/* Smart Timeline: email the trip reminders that are due today (Paris date), one email per trip.
   Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, BREVO_API_KEY, DRY_RUN=1.
   Safe to run several times a day: a reminder is sent once (sent_at), then never again. */
import { buildReminderEmail, SENDER, stopUrl } from './trip-reminder-email.mjs';

const { SUPABASE_URL: SB, SUPABASE_SERVICE_ROLE_KEY: KEY, BREVO_API_KEY: BREVO } = process.env;
const DRY = process.env.DRY_RUN === '1';
if (!SB || !KEY) { console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required'); process.exit(1); }
if (!BREVO && !DRY) { console.log('BREVO_API_KEY is not set: nothing sent.'); process.exit(0); }

const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };
async function rest(path, { method = 'GET', body } = {}) {
  const r = await fetch(`${SB}${path}`, { method, headers, body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]} → ${r.status} ${(await r.text()).slice(0, 300)}`);
  const text = await r.text();
  return text ? JSON.parse(text) : null;
}

const parisToday = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

const today = parisToday();
const sel = 'id,step_key,remind_on,deadline,title,detail,trip_id,user_id,' +
  'trips!inner(id,smart_reminders,reminder_lang,reminder_token,travel_date,destination_city,destination_country)';
const due = await rest(`/rest/v1/trip_reminders?select=${sel}&sent_at=is.null&remind_on=lte.${today}&trips.smart_reminders=eq.true&order=remind_on.asc&limit=500`);
console.log(`${today}: ${due.length} reminder(s) due.`);

const byTrip = new Map();
for (const r of due) {
  if (r.deadline < today || r.trips.travel_date < today) { // too late to help: close it without an email
    if (!DRY) await rest(`/rest/v1/trip_reminders?id=eq.${r.id}`, { method: 'PATCH', body: { sent_at: new Date().toISOString(), last_error: 'skipped: deadline passed' } });
    continue;
  }
  if (!byTrip.has(r.trip_id)) byTrip.set(r.trip_id, []);
  byTrip.get(r.trip_id).push(r);
}

let sent = 0, failed = 0;
for (const rows of byTrip.values()) {
  const t = rows[0].trips;
  const user = await rest(`/auth/v1/admin/users/${rows[0].user_id}`).catch(() => null);
  const email = user?.email;
  if (!email) { console.warn(`trip ${t.id}: no email for this account, skipped`); continue; }
  const trip = { ...t, destination: t.destination_city || t.destination_country };
  const mail = buildReminderEmail({ trip, reminders: rows });
  if (DRY) { console.log(`[dry-run] ${email} (${mail.lang}): ${mail.subject} — ${rows.map(r => r.step_key).join(', ')}`); continue; }
  const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', signal: AbortSignal.timeout(20000),
    headers: { 'api-key': BREVO, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ sender: SENDER, to: [{ email }], replyTo: { email: SENDER.email, name: 'PawVago' },
      subject: mail.subject, htmlContent: mail.html, textContent: mail.text, tags: ['trip-reminder', ...rows.map(x => x.step_key.split(':').pop())].slice(0, 10),
      headers: { 'List-Unsubscribe': `<${stopUrl(t.reminder_token)}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } }) });
  const ids = rows.map(x => x.id).join(',');
  if (r.ok) {
    sent++;
    await rest(`/rest/v1/trip_reminders?id=in.(${ids})`, { method: 'PATCH', body: { sent_at: new Date().toISOString(), last_error: null } });
  } else {
    failed++;
    const err = (await r.text()).slice(0, 300);
    console.error(`trip ${t.id}: Brevo ${r.status} ${err}`);
    await rest(`/rest/v1/trip_reminders?id=in.(${ids})`, { method: 'PATCH', body: { last_error: `brevo ${r.status}: ${err}` } });
  }
}
console.log(JSON.stringify({ day: today, trips: byTrip.size, sent, failed, dry_run: DRY }));
if (failed) process.exitCode = 1;
