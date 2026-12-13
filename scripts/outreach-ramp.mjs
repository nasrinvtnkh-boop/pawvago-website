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

/* Partner emails go out only on Paris weekdays between 09:00 and 17:00, so a late GitHub run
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
