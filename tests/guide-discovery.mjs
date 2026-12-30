import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { guidePage, guidesIndex, guideDates } from '../api/guide-page.js';

const data = JSON.parse(readFileSync(new URL('../data/destination-guides.json', import.meta.url)));
const schema = html => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])[0];
for (const lang of ['en','fr']) {
  const index = guidesIndex(data,lang);
  const links = schema(index).mainEntity.itemListElement;
  assert.equal(links.length,data.countries.length);
  for (const c of data.countries) {
    const html = guidePage(c,data,lang);
    const article = schema(html);
    assert.ok(links.some(link => link.url === article.url));
    assert.equal(article.dateModified,guideDates(c,data).modified);
    assert.ok(article.citation?.length, c.code);
    for (const url of article.citation) {
      assert.equal(new URL(url).protocol,'https:');
      assert.ok(html.includes('href="' + url.replaceAll('&','&amp;') + '"'),url);
    }
    assert.ok(html.includes('data-trip-form'));
    assert.ok(html.indexOf('data-trip-form') > html.indexOf('data-pv-brief="country"'));
    assert.equal(html.includes('id="route-check"'),index.includes(new URL(article.url).pathname+'#route-check"'));
  }
  console.log(lang,links.length,'guide pages passed');
}
