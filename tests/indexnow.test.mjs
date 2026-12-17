import test from 'node:test';
import assert from 'node:assert/strict';
import { findKey, urlsFromSitemap, payloads, HOST } from '../scripts/indexnow-submit.mjs';
import { readFile } from 'node:fs/promises';

test('IndexNow key file exists at the root, is served, and is not blocked', async () => {
  const key = findKey();
  assert.match(key, /^[0-9a-f]{32}$/);
  const ignore = await readFile(new URL('../.vercelignore', import.meta.url), 'utf8');
  assert.ok(!/^\*\.txt$/m.test(ignore), '.vercelignore must not hide the key file');
  const robots = await readFile(new URL('../robots.txt', import.meta.url), 'utf8');
  assert.ok(!robots.includes(`Disallow: /${key}`));
});

test('sitemap parsing keeps only our URLs, de-duplicates and filters by lastmod', () => {
  const xml = `<urlset>
<url><loc>https://www.pawvago.com/</loc><lastmod>2026-12-16</lastmod></url>
<url><loc>https://www.pawvago.com/places/paris?hl=fr&amp;x=1</loc><lastmod>2026-12-01</lastmod></url>
<url><loc>https://www.pawvago.com/</loc></url>
<url><loc>https://evil.example/</loc><lastmod>2026-12-16</lastmod></url>
<url><loc>https://www.pawvago.com/airlines</loc></url></urlset>`;
  assert.deepEqual(urlsFromSitemap(xml), ['https://www.pawvago.com/', 'https://www.pawvago.com/places/paris?hl=fr&x=1', 'https://www.pawvago.com/airlines']);
  assert.deepEqual(urlsFromSitemap(xml, new Date('2026-12-10')), ['https://www.pawvago.com/']);
});

test('payloads respect the 10,000-URL limit and point to the key file', () => {
  const urls = Array.from({ length: 12001 }, (_, i) => `https://www.pawvago.com/p/${i}`);
  const p = payloads(urls, 'a'.repeat(32));
  assert.equal(p.length, 2);
  assert.equal(p[0].urlList.length, 10000);
  assert.equal(p[0].host, HOST);
  assert.equal(p[0].keyLocation, `https://${HOST}/${'a'.repeat(32)}.txt`);
});
