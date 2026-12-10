/* Smart Timeline reminder email: one email per trip and day, listing every reminder due that day.
   Languages: en, fr, fa (Persian is right-to-left). Every email has the one-click stop link and the legal footer. */
import { LEGAL } from './outreach-templates.mjs';

export const SENDER = { name: 'PawVago', email: 'contact@pawvago.com' };
const SITE = 'https://www.pawvago.com';

const W = {
  en: {
    subject: (n, to) => n === 1 ? `PawVago reminder for your trip to ${to}` : `PawVago: ${n} reminders for your trip to ${to}`,
    hello: 'Hello,', intro: (to, date) => `Your trip to ${to} is on ${date}. Here is what to do now:`,
    by: d => `Deadline: ${d}`, open: 'Open my trip on PawVago', bye: 'Have a good trip,', sign: 'PawVago',
    why: 'You get these emails because you turned on the Smart Timeline for this trip.', stop: 'Stop reminders for this trip'
  },
  fr: {
    subject: (n, to) => n === 1 ? `Rappel PawVago pour votre voyage à ${to}` : `PawVago : ${n} rappels pour votre voyage à ${to}`,
    hello: 'Bonjour,', intro: (to, date) => `Votre voyage à ${to} est prévu le ${date}. Voici ce qu’il faut faire maintenant :`,
    by: d => `Date limite : ${d}`, open: 'Ouvrir mon voyage sur PawVago', bye: 'Bon voyage,', sign: 'PawVago',
    why: 'Vous recevez ces e-mails car vous avez activé la Smart Timeline pour ce voyage.', stop: 'Arrêter les rappels pour ce voyage'
  },
  fa: {
    subject: (n, to) => n === 1 ? `یادآوری پاواگو برای سفر شما به ${to}` : `پاواگو: ${n} یادآوری برای سفر شما به ${to}`,
    hello: 'سلام،', intro: (to, date) => `سفر شما به ${to} در تاریخ ${date} است. کارهایی که الان باید انجام دهید:`,
    by: d => `آخرین مهلت: ${d}`, open: 'باز کردن سفر من در پاواگو', bye: 'سفر خوبی داشته باشید،', sign: 'پاواگو',
    why: 'این ایمیل‌ها را می‌گیرید چون تایم‌لاین هوشمند را برای این سفر فعال کرده‌اید.', stop: 'توقف یادآوری‌های این سفر'
  }
};

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function fmtDate(date, lang) {
  return new Date(date + 'T00:00:00Z').toLocaleDateString(lang === 'fa' ? 'fa-IR' : lang === 'fr' ? 'fr-FR' : 'en-GB',
    { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}
export const stopUrl = token => `${SITE}/unsubscribe?r=${token}`;

/** reminders: [{title:{en,fr,fa}, detail:{en,fr,fa}, deadline}], trip: {destination, travel_date, reminder_lang, reminder_token} */
export function buildReminderEmail({ trip, reminders }) {
  const lang = W[trip.reminder_lang] ? trip.reminder_lang : 'en';
  const t = W[lang], rtl = lang === 'fa';
  const to = trip.destination || '…';
  const pick = v => (v && (v[lang] || v.en)) || '';
  const stop = stopUrl(trip.reminder_token);
  const subject = t.subject(reminders.length, to);
  const items = reminders.map(r => ({ title: pick(r.title), detail: pick(r.detail), by: t.by(fmtDate(r.deadline, lang)) }));
  const text = [t.hello, '', t.intro(to, fmtDate(trip.travel_date, lang)), '',
    ...items.flatMap(i => [`• ${i.title}`, `  ${i.detail}`, `  ${i.by}`, '']),
    `${t.open}: ${SITE}/`, '', t.bye, t.sign, '', '—', `${t.why} ${t.stop}: ${stop}`, LEGAL].join('\n');
  const html = `<div dir="${rtl ? 'rtl' : 'ltr'}" style="font-family:Arial,Tahoma,sans-serif;font-size:15px;line-height:1.55;color:#152B47;max-width:560px">
<p>${esc(t.hello)}</p><p>${esc(t.intro(to, fmtDate(trip.travel_date, lang)))}</p>
${items.map(i => `<div style="border:1px solid #E8E2D8;border-radius:12px;padding:12px 14px;margin:10px 0">
<p style="margin:0 0 4px;font-weight:bold">${esc(i.title)}</p><p style="margin:0 0 6px">${esc(i.detail)}</p>
<p style="margin:0;font-size:13px;color:#8A5A12">${esc(i.by)}</p></div>`).join('')}
<p><a href="${SITE}/" style="display:inline-block;background:#1E3A5F;color:#fff;padding:10px 16px;border-radius:999px;text-decoration:none;font-weight:bold">${esc(t.open)}</a></p>
<p>${esc(t.bye)}<br>${esc(t.sign)}</p>
<hr style="border:0;border-top:1px solid #E8E2D8"><p style="font-size:12px;color:#4A5E73">${esc(t.why)}
<a href="${esc(stop)}" style="color:#4A5E73">${esc(t.stop)}</a>.<br>${esc(LEGAL)}</p></div>`;
  return { subject, text, html, lang };
}
