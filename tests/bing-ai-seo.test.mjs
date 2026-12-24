import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { carrierPage, CARRIER_BASE } from '../api/airline-page.js';
import { buildSitemap } from '../api/sitemap.js';
import { urlsFromSitemap } from '../scripts/indexnow-submit.mjs';
const read = f => readFile(new URL('../' + f, import.meta.url), 'utf8');
const snap = JSON.parse(await read('data/pet-policy-snapshot.json'));
const site = 'https://www.pawvago.com';

for (const lang of ['en', 'fr']) test(`${lang}: homepage metadata and crawlable tool links match the public site`, async () => {
  const fr = lang === 'fr', path = fr ? '/fr/' : '/';
  const html = await read(fr ? 'fr/index.html' : 'index.html');
  const title = html.match(/<title>(.*?)<\/title>/)[1];
  const description = (html.match(/<meta name="description" content="([^"]+)"/) || html.match(/<meta content="([^"]+)" name="description"/))[1];
  assert.match(title, fr ? /PawVago.*Voyage avec chien ou chat/ : /PawVago.*Pet Travel Planner/);
  assert.match(description, fr ? /services pour animaux à destination/ : /pet services at your destination/);
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'];
  const page = graph.find(n => n['@type'] === 'WebPage');
  const website = graph.find(n => n['@type'] === 'WebSite');
  assert.equal(page.url, site + path);
  assert.equal(page['@id'], site + path + '#webpage');
  assert.equal(page.inLanguage, lang);
  assert.equal(page.name, title.replaceAll('&amp;', '&'));
  assert.equal(page.description, description);
  assert.equal(page.isPartOf['@id'], website['@id']);
  const shortcuts = html.match(/<nav[^>]*class="pvj-explorer-jumps"[^>]*>(.*?)<\/nav>/s)[1];
  for (const href of [CARRIER_BASE[lang], fr ? '/fr/guides' : '/guides', '/places', '#journey-lab']) assert.ok(shortcuts.includes(`href="${href}"`), href);
});

for (const lang of ['en','fr']) test(`${lang}: carrier comparison links directly to the journey planner before the table`, () => {
  const html = carrierPage(snap, lang);
  const intro = html.split('<section id="carrier-table">')[0];
  const href = (lang === 'fr' ? '/fr/' : '/') + '#journey-lab';
  assert.ok(intro.includes(`class="pva-cta" href="${href}"`));
  assert.ok(intro.includes('href="/places"'));
});

test('meaningfully changed home and carrier URLs are eligible for incremental IndexNow, without using render time', () => {
  const xml = buildSitemap([], snap, null);
  const changed = urlsFromSitemap(xml, new Date('2026-12-24T00:00:00Z'));
  for (const path of ['/', '/fr/', ...Object.values(CARRIER_BASE)]) assert.ok(changed.includes(site + path), path);
  const future = urlsFromSitemap(xml, new Date('2099-01-01T00:00:00Z'));
  assert.equal(future.length, 0);
});
