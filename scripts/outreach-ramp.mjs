/* Warm-up schedule for cold partner emails from a young domain. */
export const RAMP = [20, 40, 80]; // emails per day in weeks 1, 2, 3; afterwards the cap

export function dailyBudget(rampStart, cap = 150, today = new Date()) {
  const start = rampStart ? new Date(`${rampStart}T00:00:00Z`) : today;
  const week = Math.max(0, Math.floor((today - start) / (7 * 864e5)));
  return Math.min(cap, week < RAMP.length ? RAMP[week] : cap);
}
