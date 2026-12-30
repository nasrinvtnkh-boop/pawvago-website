import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { indexPage, airlinePage, airlineSlug, faAirlinePage } from '../api/airline-page.js';
import { guidesIndex, guideDates, GUIDE_SEARCH_LINK_UPDATED } from '../api/guide-page.js';
import { buildSitemap, HOME_UPDATED } from '../api/sitemap.js';
const read = f=>JSON.parse(readFileSync(new URL('../'+f,import.meta.url),'utf8'));
const snap=read('data/pet-policy-snapshot.json'),guides=read('data/destination-guides.json');
const get=id=>snap.airlines.find(a=>a.id===id);
// The guides index changes with its own links (26 December 2026) and with every reviewed or edited guide.
const guidesUpdated=[GUIDE_SEARCH_LINK_UPDATED,...guides.countries.map(c=>guideDates(c,guides).modified)].sort().at(-1);
const langs=[['en','/airlines','/guides'],['fr','/fr/compagnies-aeriennes','/fr/guides']];
const prioritySection=(html,id)=>html.match(new RegExp(`<section aria-labelledby="${id}">[\\s\\S]*?</section>`))?.[0];
test('priority airline hub links are normal crawlable links to reviewed pages',()=>{
 for(const [lang,prefix] of langs){const html=indexPage(snap,lang),section=prioritySection(html,'pva-priority-links');assert.ok(section);const ids=lang==='fr'?['BF','SS','TX','UU','XK','TS','UX']:['GQ','QP','ME','XQ','AF','KL'];for(const id of ids){const a=get(id);assert.equal(a.policy_status,'reviewed');assert.ok(section.includes(`href="${prefix}/${airlineSlug(a.name)}"`));}const copy=structuredClone(snap);copy.airlines.find(a=>a.id===ids[0]).policy_status='unverified';assert.ok(!prioritySection(indexPage(copy,lang),'pva-priority-links').includes(`${prefix}/${airlineSlug(get(ids[0]).name)}`));}
});
test('the existing high-intent airline pages use localized titles, early route CTA and unchanged canonical',()=>{
 for(const id of ['TX','UU','XK']) for(const [lang,prefix] of langs){const a=get(id),html=airlinePage(a,snap,lang);assert.ok(html.includes(`href="https://www.pawvago.com${prefix}/${airlineSlug(a.name)}"`));assert.ok(html.indexOf(`#journey-lab?airline=${id}`)<html.indexOf('class="pva-facts"'));assert.match(html,lang==='fr'?/<title>[^<]+voyager avec un chien ou un chat en cabine ou en soute/:/<title>[^<]+pet travel: dogs and cats in cabin or hold/);assert.ok(html.includes(a.source));assert.ok(html.includes(a.reviewed_on));}
});
test('selected destination guide links are localized and existing guides remain canonical',()=>{
 for(const [lang,,prefix] of langs){const html=guidesIndex(guides,lang),section=prioritySection(html,'pvg-priority-links');assert.ok(section);for(const code of lang==='fr'?['SA','SN','CI','MD','GE','NO']:['ME','BA','MD','AM','MK','PH']){const c=guides.countries.find(x=>x.code===code);assert.ok(c,code);assert.ok(section.includes(`href="${prefix}/${lang==='fr'?c.slug_fr:c.slug}"`),code);}assert.ok(html.includes(`dateModified":"${guidesUpdated}"`));}
});
test('lastmod records actual navigation and title changes without advancing unaffected airline dates',()=>{
 const xml=buildSitemap([],snap,guides);
 for(const [url,date] of [['/',HOME_UPDATED],['/fr/',HOME_UPDATED],['/guides',guidesUpdated],['/fr/guides',guidesUpdated]]) assert.ok(xml.includes(`<loc>https://www.pawvago.com${url}</loc><lastmod>${date}</lastmod>`),url);
 // The directory pages changed on 30 December (check dates); the airline pages did not.
 for(const url of ['/airlines','/fr/compagnies-aeriennes']) assert.ok(xml.includes(`<loc>https://www.pawvago.com${url}</loc><lastmod>2026-12-30</lastmod>`),url);
 for(const url of [...['TX','UU','XK'].flatMap(id=>langs.map(([,base])=>`${base}/${airlineSlug(get(id).name)}`))]) assert.ok(xml.includes(`<loc>https://www.pawvago.com${url}</loc><lastmod>2026-12-27</lastmod>`),url);
 const af=get('AF');assert.ok(xml.includes(`<loc>https://www.pawvago.com/airlines/${airlineSlug(af.name)}</loc><lastmod>2026-12-24</lastmod>`));
});
