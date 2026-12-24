/* Tell Bing (and the other IndexNow engines: Yandex, Seznam, Naver…) which pages of www.pawvago.com are new or changed.
   ChatGPT search relies heavily on Bing's index, so a page Bing does not know is invisible there too.
   Usage: node scripts/indexnow-submit.mjs [--all | --since=YYYY-MM-DD | --days=N] [--dry-run]
     --all     submit every URL in the sitemap (first run, or after a big change)
     --since=  submit URLs whose <lastmod> is that day or later (after merging a change that waited for review)
     --days=N  submit URLs whose <lastmod> is in the last N days (default 2)
   The key is public by design: https://www.pawvago.com/<key>.txt holds it, proving we own the site. */
import { readdirSync, readFileSync } from 'node:fs';

export const HOST = 'www.pawvago.com';
export const ENDPOINT = 'https://api.indexnow.org/indexnow';
const MAX_PER_REQUEST = 10000; // IndexNow limit

/** The key file at the repo root: a 32-hex-character name whose content is the same key. */
export function findKey(dir = new URL('..', import.meta.url)) {
  for (const f of readdirSync(dir)) {
    const m = /^([0-9a-f]{32})\.txt$/.exec(f);
    if (m && readFileSync(new URL(f, dir), 'utf8').trim() === m[1]) return m[1];
  }
  throw new Error('IndexNow key file (<32 hex>.txt) not found at the repo root');
}

/** URLs of the sitemap, optionally only those modified on or after `since`. Only https://www.pawvago.com/ URLs. */
export function urlsFromSitemap(xml, since = null) {
  const out = [];
  for (const m of String(xml).matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const loc = /<loc>\s*([^<\s]+)\s*<\/loc>/.exec(m[1])?.[1];
    if (!loc || !loc.startsWith(`https://${HOST}/`)) continue;
    const lastmod = /<lastmod>\s*([^<\s]+)\s*<\/lastmod>/.exec(m[1])?.[1];
    if (since && !(lastmod && new Date(lastmod) >= since)) continue;
    out.push(loc.replace(/&amp;/g, '&'));
  }
  return [...new Set(out)];
}

/** Oldest <lastmod> to submit: null means the whole sitemap. An invalid --since stops the run instead of submitting too much. */
export function sinceFrom(args, now = Date.now()) {
  if (args.includes('--all')) return null;
  const value = name => args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const day = value('since');
  if (day) {
    const date = new Date(`${day}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day || date > now) throw new Error('--since must be a past date: YYYY-MM-DD');
    return date;
  }
  return new Date(now - Number(value('days') || 2) * 864e5);
}

export function payloads(urls, key) {
  const batches = [];
  for (let i = 0; i < urls.length; i += MAX_PER_REQUEST) {
    batches.push({ host: HOST, key, keyLocation: `https://${HOST}/${key}.txt`, urlList: urls.slice(i, i + MAX_PER_REQUEST) });
  }
  return batches;
}

async function main() {
  const args = process.argv.slice(2);
  const dry = args.includes('--dry-run');
  const since = sinceFrom(args);
  const key = findKey();

  const r = await fetch(`https://${HOST}/sitemap.xml`, { headers: { 'User-Agent': 'PawVago-IndexNow/1.0 (+https://www.pawvago.com)' } });
  if (!r.ok) throw new Error(`sitemap → ${r.status}`);
  const urls = urlsFromSitemap(await r.text(), since);
  console.log(`${urls.length} URL(s) to submit${since ? ` (changed since ${since.toISOString().slice(0, 10)})` : ' (whole sitemap)'}.`);
  if (!urls.length) return;

  // The key file must be live before engines accept the submission.
  const k = await fetch(`https://${HOST}/${key}.txt`);
  if (!k.ok || (await k.text()).trim() !== key) throw new Error(`key file https://${HOST}/${key}.txt is not live yet (${k.status})`);

  for (const body of payloads(urls, key)) {
    if (dry) { console.log(`[dry-run] would submit ${body.urlList.length} URLs, e.g. ${body.urlList.slice(0, 3).join(', ')}`); continue; }
    const res = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(body) });
    // 200 = accepted, 202 = accepted, key check pending. 4xx = our problem.
    console.log(`IndexNow → ${res.status} for ${body.urlList.length} URLs ${(await res.text()).slice(0, 200)}`);
    if (res.status >= 400) process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  main().catch(e => { console.error(e.message); process.exit(1); });
}
