import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildEmail, replyAddress, tokenFromAddress, LEGAL } from '../scripts/outreach-templates.mjs';
const load = async file => import(`data:text/javascript;base64,${Buffer.from(await readFile(new URL(file, import.meta.url), 'utf8')).toString('base64')}`);

const args = { name: 'Clinique <Bastille>', pageUrl: 'https://www.pawvago.com/places/paris/vet/x-75011', unsubscribeUrl: 'https://www.pawvago.com/unsubscribe?t=abc' };

test('every template is short and carries the page, unsubscribe link and legal footer', () => {
  for (const category of ['vet', 'pet_shop', 'grooming', 'hotel', 'boarding']) for (const kind of ['first', 'followup']) {
    const m = buildEmail({ ...args, category, kind });
    const body = m.text.split('\n—\n')[0];
    assert.ok(body.split(/\s+/).length <= 150, `${category}/${kind} too long`);
    assert.match(m.text, /répond(ez|re) (simplement )?à cet e-mail/, `${category}/${kind} must invite a reply`);
    assert.match(m.text, /Nasrin/);
    for (const part of [args.pageUrl, args.unsubscribeUrl, 'SIREN 133 507 962', '44240 La Chapelle-sur-Erdre']) {
      assert.ok(m.text.includes(part) && m.html.includes(part.replace(/'/g, "'")), `${category}/${kind} misses ${part}`);
    }
    assert.ok(!m.html.includes('<Bastille>'), 'name must be escaped in HTML');
    if (kind === 'followup') assert.match(m.subject, /^Re : /);
  }
  assert.match(LEGAL, /contact@pawvago\.com/);
});

test('reply address round-trips the token', () => {
  const t = '33333333-3333-3333-3333-333333333333';
  assert.equal(tokenFromAddress(replyAddress(t)), t);
  assert.equal(tokenFromAddress('r-nothex@reply.pawvago.com'), null);
  assert.equal(tokenFromAddress(`r-${t}@evil.com`), null);
});

test('inbound webhook rejects a wrong key and finds the token in recipients', async () => {
  const mod = await load('../api/outreach-inbound.js');
  const t = '33333333-3333-3333-3333-333333333333';
  assert.equal(mod.tokenFrom({ Recipients: [`r-${t}@reply.pawvago.com`] }), t);
  assert.equal(mod.tokenFrom({ To: [{ Address: `R-${t.toUpperCase()}@reply.pawvago.com` }] }), t);
  const old = process.env.OUTREACH_INBOUND_SECRET; process.env.OUTREACH_INBOUND_SECRET = 'x'.repeat(40);
  const res = { code: 0, setHeader() {}, status(n) { this.code = n; return this; }, json() { return this; }, end() { return this; } };
  await mod.default({ method: 'POST', query: { key: 'wrong' }, body: { items: [] } }, res);
  assert.equal(res.code, 403);
  await mod.default({ method: 'POST', query: { key: 'x'.repeat(40) }, body: { items: [] } }, res);
  assert.equal(res.code, 200);
  if (old === undefined) delete process.env.OUTREACH_INBOUND_SECRET; else process.env.OUTREACH_INBOUND_SECRET = old;
});

test('English emails for London carry the same essentials', () => {
  for (const category of ['vet', 'pet_shop', 'grooming', 'hotel', 'boarding']) for (const kind of ['first', 'followup']) {
    const m = buildEmail({ ...args, category, kind, lang: 'en', city: 'London' });
    const body = m.text.split('\n—\n')[0];
    assert.ok(body.split(/\s+/).length <= 150, `${category}/${kind} too long`);
    assert.match(body, /^Hello,/);
    assert.match(m.text, /reply to this email/);
    assert.match(m.text, /Unsubscribe: https/);
    assert.ok(m.text.includes('SIREN 133 507 962') && m.text.includes(args.pageUrl));
    if (kind === 'first') assert.match(m.text, /free and will stay free/);
  }
  assert.match(buildEmail({ ...args, category: 'pet_shop', lang: 'en', city: 'London' }).subject, /map of London/);
});

test('daily email budget warms up week by week', async () => {
  const { dailyBudget } = await import('../scripts/outreach-ramp.mjs');
  const d = s => new Date(`${s}T10:00:00Z`);
  assert.equal(dailyBudget('2026-12-08', 150, d('2026-12-08')), 20);
  assert.equal(dailyBudget('2026-12-08', 150, d('2026-12-16')), 40);
  assert.equal(dailyBudget('2026-12-08', 150, d('2026-12-23')), 80);
  assert.equal(dailyBudget('2026-12-08', 150, d('2027-01-05')), 150);
  assert.equal(dailyBudget('2026-12-08', 10, d('2027-01-05')), 10);
});

test('one quota per Paris day: a second run the same day sends only what is left', async () => {
  const { parisDayStart, remainingToday } = await import('../scripts/outreach-ramp.mjs');
  assert.equal(parisDayStart(new Date('2026-12-09T14:00:00Z')).toISOString(), '2026-12-08T23:00:00.000Z'); // winter, UTC+1
  assert.equal(parisDayStart(new Date('2027-07-01T10:00:00Z')).toISOString(), '2027-06-30T22:00:00.000Z'); // summer, UTC+2
  assert.equal(parisDayStart(new Date('2026-12-08T23:30:00Z')).toISOString(), '2026-12-08T23:00:00.000Z'); // just after midnight Paris
  assert.equal(remainingToday(20, 0), 20);
  assert.equal(remainingToday(20, 20), 0);
  assert.equal(remainingToday(40, 25), 15);
  assert.equal(remainingToday(20, 30), 0);
});

test('French emails name the business city, never a hard-coded Paris', async () => {
  const { buildEmail } = await import('../scripts/outreach-templates.mjs');
  for (const category of ['vet', 'pet_shop', 'grooming', 'hotel', 'boarding']) {
    for (const kind of ['first', 'followup']) {
      const m = buildEmail({ category, name: 'Clinique Test', pageUrl: 'https://www.pawvago.com/places/nantes/vet/x', unsubscribeUrl: 'https://www.pawvago.com/unsubscribe?t=1', kind, lang: 'fr', city: 'Nantes' });
      assert.doesNotMatch(m.subject + m.text, /Paris/, `${category}/${kind}`);
    }
  }
  const shop = buildEmail({ category: 'pet_shop', name: 'A', pageUrl: 'p', unsubscribeUrl: 'u', lang: 'fr', city: 'Nantes' });
  assert.match(shop.subject, /carte PawVago de Nantes/);
});

test('emails go out only on Paris weekdays between 09:00 and 17:00, winter and summer', async () => {
  const { parisSendWindow } = await import('../scripts/outreach-ramp.mjs');
  const at = iso => parisSendWindow(new Date(iso)).ok;
  assert.equal(at('2026-12-14T08:00:00Z'), true);   // Mon 09:00 Paris (winter)
  assert.equal(at('2026-12-14T07:59:00Z'), false);  // Mon 08:59
  assert.equal(at('2026-12-14T15:59:00Z'), true);   // Mon 16:59
  assert.equal(at('2026-12-14T16:00:00Z'), false);  // Mon 17:00
  assert.equal(at('2026-12-12T01:22:00Z'), false);  // the late run that went out at 02:22
  assert.equal(at('2026-12-13T10:00:00Z'), false);  // Sunday
  assert.equal(at('2026-06-15T07:00:00Z'), true);   // Mon 09:00 Paris (summer)
  assert.equal(at('2026-06-15T15:00:00Z'), false);  // Mon 17:00 Paris (summer)
});

test('a run at any hour plans the next Paris working day, within Brevo\'s 72-hour limit', async () => {
  const { nextSendDay, spreadTimes } = await import('../scripts/outreach-ramp.mjs');
  const plan = iso => { const now = new Date(iso), d = nextSendDay(now); const t = spreadTimes(150, d.from, d.until); return { now, d, t }; };
  // Night run on a Wednesday: same day from 09:00 Paris.
  let { d, t, now } = plan('2026-12-16T02:48:00Z');
  assert.equal(d.from.toISOString(), '2026-12-16T08:00:00.000Z');
  assert.ok(t.at(-1) <= new Date('2026-12-16T15:30:00Z'));
  // Mid-morning run: starts 10 minutes from now.
  ({ d } = plan('2026-12-16T10:05:00Z'));
  assert.equal(d.from.toISOString(), '2026-12-16T10:15:00.000Z');
  // Too late in the day: next working day.
  ({ d } = plan('2026-12-16T15:45:00Z'));
  assert.equal(d.from.toISOString(), '2026-12-17T08:00:00.000Z');
  // Friday evening and Saturday: Monday, and every email inside 72 hours.
  for (const iso of ['2026-12-18T15:45:00Z', '2026-12-19T03:00:00Z']) {
    ({ d, t, now } = plan(iso));
    assert.equal(d.from.toISOString(), '2026-12-21T08:00:00.000Z');
    assert.ok(t.at(-1) - now < 72 * 36e5);
  }
  // Summer time starts on Sunday 28 March 2027: Monday 09:00 Paris is 07:00 UTC.
  ({ d } = plan('2027-03-28T05:00:00Z'));
  assert.equal(d.from.toISOString(), '2027-03-29T07:00:00.000Z');
  // Delivery times stay inside 09:00-16:30 and never go backwards.
  ({ t } = plan('2026-12-16T02:48:00Z'));
  assert.equal(t.length, 150);
  assert.ok(t.every((x, i) => i === 0 || x >= t[i - 1]));
});
