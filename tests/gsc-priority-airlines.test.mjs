import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {airlinePage,faAirlinePage,airlineSlug} from '../api/airline-page.js';
import {buildSitemap} from '../api/sitemap.js';
const req=createRequire(import.meta.url),read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const snap=JSON.parse(read('data/pet-policy-snapshot.json'));
const window={PawVagoBreeds:req('../breed-profile.js')};
vm.runInNewContext(read('airline-matcher.js'),{window,Intl});const M=window.PawVagoAirMatcher;
const get=id=>snap.airlines.find(a=>a.id===id);
const pet={petKg:4,species:'dog',breed:'Labrador',snub:false,cabinKg:1,cabinDims:[43,35,20],crateKg:5,crateDims:[75,50,45],from:'FR',to:'US',placement:'auto'};
const result=(id,opts={})=>M.evaluate([get(id)],{...pet,...opts}).entries[0];
test('French bee carrier size and both mode breed exclusions, Labrador control',()=>{
 assert.equal(result('BF').cabin.kind,'potential');
 assert.equal(result('BF',{cabinDims:[44,35,20]}).cabin.kind,'blocked');
 for(const [species,breed] of [['dog','Shih Tzu'],['dog','شیتزو'],['cat','Persian'],['dog','Cane Corso'],['dog','American Bully']])for(const snub of [true,false]){
  const r=result('BF',{species,breed,snub});assert.equal(r.cabin.kind,'blocked',breed);assert.equal(r.hold.kind,'blocked',breed);
 }
 assert.equal(result('BF').hold.kind,'review');
});
test('Corsair excludes cabin to/from Mauritius, combined size must not exceed 115 cm',()=>{
 assert.equal(result('SS',{from:'FR',to:'MU'}).cabin.kind,'blocked');
 assert.equal(result('SS',{from:'MU',to:'FR'}).cabin.kind,'blocked');
 assert.equal(result('SS',{cabinDims:[55,40,21]}).cabin.kind,'blocked');
 assert.notEqual(result('SS',{cabinDims:[55,40,20]}).cabin.kind,'blocked');
 assert.notEqual(result('SS',{from:'MU',to:'FR'}).hold.kind,'blocked');
});
test('priority pages show visible early planner CTA and correct search facts in three languages',()=>{
 const xml=buildSitemap([],snap);
 for(const id of ['BF','SS','GQ'])for(const [lang,prefix] of [['en','/airlines'],['fr','/fr/compagnies-aeriennes'],['fa','/fa/airlines']]){
  const a=get(id),html=lang==='fa'?faAirlinePage(a,snap):airlinePage(a,snap,lang);
  const marker='#journey-lab?airline='+id;
  assert.ok(html.includes(marker));
  if(lang!=='fa')assert.ok(html.indexOf(marker)<html.indexOf('class="pva-facts"'));
  if(id==='BF') {assert.match(html,/43 × 35 × 20/);assert.match(html,lang==='fa'?/پاپیته/:lang==='fr'?/Papeete/:/Papeete/);}
  if(id==='SS') {assert.match(html,/115|۱۱۵/);assert.match(html,lang==='fa'?/موریس/:lang==='fr'?/Maurice/:/Mauritius/);}
  const updated = lang === 'fa' ? '2026-12-26' : '2027-01-01';
  assert.ok(xml.includes('<loc>https://www.pawvago.com'+prefix+'/'+airlineSlug(a.name)+'</loc><lastmod>'+updated+'</lastmod>'));
 }
});

test('reviewed guides put the official form or request and carrier size ahead of the facts', () => {
  const xml = buildSitemap([], snap);
  for (const [id, size] of [['SS', '115 cm'], ['BF', '43 × 35 × 20'], ['GQ', '55 × 40 × 20'], ['QP', '19 × 12']]) {
    const a = get(id);
    for (const lang of ['en', 'fr']) {
      const html = airlinePage(a, snap, lang);
      const desc = html.match(/<meta name="description" content="([^"]+)"/)[1];
      assert.ok(desc.includes(size), id + ' ' + desc);
      assert.ok(html.includes('datetime="' + a.reviewed_on + '"'));
      const forms = ['SS', 'BF'].includes(id);
      const panel = html.match(/<section [^>]+id="pet-(?:forms|request)">[\s\S]*?<\/section>/)?.[0];
      assert.ok(panel && html.indexOf(panel) < html.indexOf('class="pva-facts"'));
      assert.ok(html.indexOf('#journey-lab?airline=' + id) < html.indexOf(panel));
      if (forms) {
        const links = Array.from(panel.matchAll(/href="([^"]+\.pdf)"/g), m => m[1]);
        assert.equal(links.length, id === 'SS' ? 1 : 2);
        for (const link of links) {
          assert.equal(new URL(link).origin, new URL(a.source).origin);
          assert.ok(html.includes('"' + link + '"', html.indexOf('"citation"')));
        }
        if (id === 'SS') assert.ok(html.includes(lang === 'fr' ? 'Mon chien peut-il voyager en soute' : 'Can my dog fly in the hold'));
      } else assert.ok(panel.includes(a.pet_request_urls[lang] || a.pet_request_urls.en));
      const prefix = lang === 'fr' ? '/fr/compagnies-aeriennes/' : '/airlines/';
      assert.ok(xml.includes('<loc>https://www.pawvago.com' + prefix + airlineSlug(a.name) + '</loc><lastmod>2027-01-01</lastmod>'));
    }
    for (const override of [{policy_status:'pending'}, {source:'https://example.org/other'}]) {
      const html = airlinePage({ ...a, ...override }, snap, 'en');
      assert.ok(!html.includes('id="pet-forms"') && !html.includes('id="pet-request"'));
    }
  }
});
