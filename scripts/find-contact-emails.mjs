/* For places without a business email, read the business's own website (homepage + contact page)
   and save a public, generic business address (contact@, accueil@, or a non-personal address on their domain).
   Never stores personal addresses (prenom.nom@). Usage: node scripts/find-contact-emails.mjs [city] [--dry-run] */
import { mkdirSync, writeFileSync } from 'node:fs';
import { extractEmails, pickEmail, contactLinks } from './contact-email-core.mjs';

const city = (process.argv[2] || 'Paris');
const dryRun = process.argv.includes('--dry-run');
const SB = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SB || !KEY) { console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required'); process.exit(1); }
const UA = 'PawVago/1.0 (+https://www.pawvago.com; contact@pawvago.com)';

async function rest(path, { method = 'GET', body, prefer } = {}) {
  const r = await fetch(`${SB}/rest/v1/${path}`, { method, body: body && JSON.stringify(body),
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(prefer ? { Prefer: prefer } : {}) } });
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]} → ${r.status} ${(await r.text()).slice(0, 300)}`);
  const text = await r.text();
  return text ? JSON.parse(text) : null;
}

async function page(url) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(12000) });
    if (!r.ok || !/html/i.test(r.headers.get('content-type') || '')) return null;
    const text = await r.text();
    return { url: r.url, html: text.slice(0, 400000) };
  } catch { return null; }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

const places = await rest(`service_providers?select=id,name,website_url,place_private(outreach_email,email_kind,email_checked_at)` +
  `&city_name=eq.${encodeURIComponent(city)}&is_active=eq.true&is_claimed=eq.false&website_url=not.is.null` +
  `&category=in.(vet,pet_shop,grooming,boarding,hotel)&limit=2000`);
// Skip places already found, and sites checked in the last 30 days (so a long run can be continued later).
const recent = Date.now() - 30 * 864e5;
const todo = places.filter(p => p.place_private?.email_kind !== 'generic' &&
  !(p.place_private?.email_checked_at && Date.parse(p.place_private.email_checked_at) > recent));
console.log(`${todo.length} of ${places.length} places with a website need a business email.`);

const found = [], none = [];
for (const p of todo) {
  const home = await page(p.website_url);
  let email = null, source = null, contactPage = null;
  if (home) {
    const host = new URL(home.url).hostname;
    email = pickEmail(extractEmails(home.html), host); source = email && home.url;
    const links = contactLinks(home.html, home.url);
    contactPage = links.find(l => /contact|joindre|coordonn|rendez-vous|rdv/i.test(l)) || null;
    for (const link of email ? [] : links) {
      await sleep(800);
      const c = await page(link);
      if (!c) continue;
      email = pickEmail(extractEmails(c.html), host);
      if (email) { source = c.url; break; }
    }
  }
  const now = new Date().toISOString();
  if (email) found.push({ name: p.name, email, source }); else none.push({ name: p.name, website: p.website_url, contact_page: contactPage, reachable: !!home });
  if (!dryRun) {
    const row = email ? { place_id: p.id, outreach_email: email, email_kind: 'generic', email_source: source, contact_page: contactPage, email_checked_at: now }
      : { place_id: p.id, contact_page: contactPage, email_checked_at: now };
    await rest('place_private?on_conflict=place_id', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body: [row] });
  }
  await sleep(1200); // polite: one site at a time
}
const summary = { city, checked: todo.length, found: found.length, not_found: none.length, unreachable: none.filter(n => !n.reachable).length,
  found_list: found, not_found_list: none };
mkdirSync('.places-import', { recursive: true });
writeFileSync(`.places-import/contact-emails-${city.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`, JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ ...summary, found_list: undefined, not_found_list: undefined }, null, 2));
