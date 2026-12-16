/* Warm-up schedule for cold partner emails from a young domain. */
export const RAMP = [20, 40, 80]; // emails per day in weeks 1, 2, 3; afterwards the cap

export function dailyBudget(rampStart, cap = 150, today = new Date()) {
  const start = rampStart ? new Date(`${rampStart}T00:00:00Z`) : today;
  const week = Math.max(0, Math.floor((today - start) / (7 * 864e5)));
  return Math.min(cap, week < RAMP.length ? RAMP[week] : cap);
}

/* Start of the current day in Paris, as a UTC instant (handles summer time). */
export function parisDayStart(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(p => [p.type, p.value]));
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  const offset = asUtc - Math.floor(now.getTime() / 1000) * 1000; // Paris offset from UTC, in ms
  return new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day) - offset);
}

/* One daily quota per Paris day, however many times the job runs: what was already sent today
   (first emails and follow-ups) is taken off the budget. */
export function remainingToday(budget, sentToday) {
  return Math.max(0, budget - Math.max(0, sentToday || 0));
}

/* Partner emails are delivered only on Paris weekdays between 09:00 and 17:00 (see nextSendDay); a late GitHub run
   (scheduled jobs are sometimes delayed by many hours) never sends at night or in the evening. */
export const SEND_START_HOUR = 9;
export const SEND_END_HOUR = 17;
export function parisSendWindow(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(p => [p.type, p.value]));
  const hour = +parts.hour, weekday = parts.weekday;
  const workday = !['Sat', 'Sun'].includes(weekday);
  return { ok: workday && hour >= SEND_START_HOUR && hour < SEND_END_HOUR, hour, minute: +parts.minute, weekday };
}

/* Paris wall-clock time on a given Paris calendar day, as a UTC instant (correct on summer-time change days too). */
function parisOffsetMs(at) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(at).map(x => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(at.getTime() / 1000) * 1000;
}
export function parisTimeOn(dayStart, hour, minute = 0) {
  const noon = new Date(dayStart.getTime() + 12 * 36e5);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(noon).map(x => [x.type, x.value]));
  return new Date(Date.UTC(+p.year, +p.month - 1, +p.day, hour, minute) - parisOffsetMs(noon));
}

/* GitHub starts scheduled runs many hours late or skips them, so a run at any hour prepares the next
   sending day and Brevo delivers at the right time (scheduledAt, at most 72 hours ahead).
   Returns that day's start, the end of the day, and the first and last moments an email may be delivered. */
export const MIN_LEAD_MS = 10 * 60e3; // Brevo wants scheduledAt a little in the future
export function nextSendDay(now = new Date()) {
  let dayStart = parisDayStart(now);
  for (let i = 0; i < 8; i++) {
    const noon = new Date(dayStart.getTime() + 12 * 36e5);
    const weekday = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short' }).format(noon);
    const from = parisTimeOn(dayStart, SEND_START_HOUR), until = parisTimeOn(dayStart, SEND_END_HOUR);
    const earliest = new Date(Math.max(from.getTime(), now.getTime() + MIN_LEAD_MS));
    // Keep at least 30 minutes of sending time, or move on to the next working day.
    if (!['Sat', 'Sun'].includes(weekday) && until - earliest >= 30 * 60e3) {
      const dayEnd = parisDayStart(new Date(dayStart.getTime() + 36 * 36e5));
      return { dayStart, dayEnd, from: earliest, until };
    }
    dayStart = parisDayStart(new Date(dayStart.getTime() + 36 * 36e5));
  }
  throw new Error('no sending day found');
}

/* Delivery times for n emails, spread evenly from `from` to 30 minutes before `until`, at most `gapMin` apart. */
export function spreadTimes(n, from, until, gapMin = 4) {
  if (n <= 0) return [];
  const span = Math.max(0, until - from - 30 * 60e3);
  const gap = Math.min(gapMin * 60e3, n > 1 ? span / (n - 1) : 0);
  return Array.from({ length: n }, (_, i) => new Date(from.getTime() + Math.round(i * gap)));
}
