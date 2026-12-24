import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { airlinePage, airlineSlug, indexPage, BASE } from '../api/airline-page.js';
import { guidePage } from '../api/guide-page.js';
import { CITIES, destinationLink } from '../api/places-page.js';
const load = async file => JSON.parse(await readFile(new URL('../data/' + file + '.json', import.meta.url), 'utf8'));
const snap = await load('pet-policy-snapshot');
const guides = await load('destination-guides');

test('each directory destination links only to an existing, correctly localized country guide', () => {
  for (const [id, city] of Object.entries(CITIES)) {
    const guide = guides.countries.find(g => g.code === city.country_code);
    for (const lang of ['fr','en','es','fa']) {
      const link = destinationLink(lang, id);
      if (!guide) { assert.equal(link, '', id); continue; }
      const path = lang === 'fr' ? '/fr/guides/' + guide.slug_fr : '/guides/' + guide.slug;
      assert.ok(link.includes(`href="${path}"`), id);
      if (lang === 'fr') assert.ok(link.includes(guide.fr_prep + guide.name_fr));
      if (lang === 'en') assert.ok(link.includes(guide.name_en));
      if (lang === 'es' || lang === 'fa') assert.match(link, /hreflang="en".*(en inglés|به انگلیسی)/);
    }
  }
  assert.equal(destinationLink('en', 'absent'), '');
});

for (const [id, code] of [['GQ','GR'], ['QP','IN']]) {
  const carrier = snap.airlines.find(a => a.id === id);
  const c = guides.countries.find(g => g.code === code);
  for (const lang of ['en','fr']) test(`${id} ${lang} has a direct official action and visible, consistent travel rules`, () => {
    const fr = lang === 'fr';
    const html = airlinePage(carrier, snap, lang);
    const path = BASE[lang] + '/' + airlineSlug(carrier.name);
    const form = id === 'GQ'
      ? `https://www.skyexpress.gr/${lang}/sky-experience/sky-pets/live-animal-acceptance`
      : 'https://www.akasaair.com/customer-support/pet-travel-request';
    const guidePath = fr ? '/fr/guides/' + c.slug_fr : '/guides/' + c.slug;
    assert.ok(html.includes(`href="${guidePath}"`));
    assert.ok(guidePage(c, guides, lang).includes(`href="${path}"`));
    assert.ok(indexPage(snap, lang).includes(`href="${path}"`));
    assert.ok(html.includes(`href="${form}" rel="noopener" target="_blank"`));
    assert.ok(html.includes(`href="${fr ? '/fr/' : '/'}#journey-lab?airline=${id}"`));
    assert.ok(html.includes(`<time datetime="${carrier.reviewed_on}"`));
    assert.match(html, /24 (hours|h)/);
    assert.equal(html.match(/<h1>/g).length, 1);
    const faq = JSON.parse(html.match(/ld\+json">(.*?)<\/script>/s)[1]).find(x => x['@type'] === 'FAQPage');
    assert.ok(html.includes(`<h1>${faq.name}</h1>`));
    assert.ok(faq.citation.includes(form));
    const visible = html.split('<main')[1];
    for (const q of faq.mainEntity) assert.ok(visible.includes(q.acceptedAnswer.text));
    if (id === 'GQ') {
      assert.match(visible, /55 × 40 × 20 cm/);
      assert.match(visible, /70 × 50 × 51[.,]5 cm/);
      assert.match(visible, fr ? /Royaume-Uni/ : /from the UK/);
      assert.match(faq.mainEntity[1].acceptedAnswer.text, /ATR.*8 kg.*25 kg/);
    } else {
      assert.match(visible, fr ? /sans escale en Inde/ : /non-stop flights within India/);
      assert.match(visible, /Indemnity Form/);
      assert.match(visible, /72 (heures|hours)/);
    }
    const other = 'https://example.org/form';
    const fake = {...carrier, sources:[...carrier.sources, other], pet_request_urls:{en:other}};
    assert.doesNotMatch(airlinePage(fake, snap, lang), /id="pet-request"/);
    assert.doesNotMatch(airlinePage({...carrier,policy_status:'unverified'}, snap, lang), /id="pet-request"/);
  });
}
