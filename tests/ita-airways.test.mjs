import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {airlinePage,faAirlinePage,carrierPage,faCarrierPage,petAirlinesPage} from '../api/airline-page.js';
import {buildSitemap} from '../api/sitemap.js';
const req=createRequire(import.meta.url);
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const snap=JSON.parse(read('data/pet-policy-snapshot.json'));
const a=snap.airlines.find(a=>a.id==='AZ');
const window={PawVagoBreeds:req('../breed-profile.js')};
vm.runInNewContext(read('airline-matcher.js'),{window,Intl});
const M=window.PawVagoAirMatcher;
const base={petKg:4,breed:'Labrador',species:'dog',snub:false,from:'US',to:'IT',placement:'auto',cabinKg:1,cabinDims:[55,40,23],crateKg:5,crateDims:[75,50,45]};
const result=opts=>M.evaluate([a],{...base,...opts}).entries[0];
test('ITA named breed exclusions apply even without short-nosed flag, with Labrador control',()=>{
 for(const species of ['dog','cat'])for(const breed of a.hold.excluded_breeds[species])for(const snub of [false,true]) assert.equal(result({species,breed,snub,placement:'hold'}).hold.kind,'blocked',species+' '+breed);
 for(const [species,breed] of [['dog','شیتزو'],['cat','پرشین'],['cat','Persan'],['dog','Shihtzu']]) assert.equal(result({species,breed,snub:false}).hold.kind,'blocked',breed);
 assert.equal(result({breed:'Labrador',snub:false}).hold.kind,'review');
 assert.equal(result({breed:'Shih Tzu',snub:true}).cabin.kind,'review');
 assert.equal(result({breed:'Maltese',snub:false}).cabin.kind,'potential');
 assert.equal(result({species:'rabbit'}).hold.kind,'blocked');
});
test('ITA standards: 55x40x23, combined weight 8 internationally and 12 within Italy',()=>{
 assert.equal(result({petKg:7,cabinKg:1}).cabin.kind,'potential');
 for(const cabinDims of [[56,39,23],[55,41,22],[55,40,24]])assert.equal(result({cabinDims}).cabin.kind,'blocked');
 assert.equal(result({petKg:9,cabinKg:1}).cabin.kind,'blocked');
 const domestic=result({from:'IT',to:'IT',petKg:11,cabinKg:1});
 assert.equal(domestic.cabin.max,12);assert.equal(domestic.cabin.kind,'potential');
 assert.equal(result({from:'IT',to:'IT',petKg:11.1,cabinKg:1}).cabin.kind,'blocked');
 assert.equal(result({from:'FR',to:'IT',petKg:9,cabinKg:1}).cabin.kind,'blocked');
 assert.equal(result({from:'IT',to:'FR',petKg:9,cabinKg:1}).cabin.kind,'blocked');
 assert.equal(result({from:null,to:'IT',petKg:9,cabinKg:1}).cabin.max,8);
});
test('ITA public pages and carrier comparison publish exact size, weight distinction and hold exclusion',()=>{
 const sm=buildSitemap([],snap);
 for(const lang of ['en','fr','fa']){
  const html=lang==='fa'?faAirlinePage(a,snap):airlinePage(a,snap,lang);
  assert.match(html.match(/<title>(.*?)<\/title>/)[1],/55 × 40 × 23/);
  const weight=lang==='fr'?/8 kg international \/ 12 kg en Italie/:lang==='fa'?/8 کیلوگرم بین‌المللی \/ 12 کیلوگرم داخل ایتالیا/:/8 kg international \/ 12 kg within Italy/;
  const breed=lang==='fr'?/Shih Tzu, Persan/:lang==='fa'?/شیتزو، پرشین/:/Shih Tzu, Persian/;
  assert.match(html,weight);assert.match(html,breed);assert.ok(html.includes('href="'+a.hold.source+'"'));
  const comparison=lang==='fa'?faCarrierPage(snap):carrierPage(snap,lang);
  assert.match(comparison,weight);
  const prefix=lang==='fr'?'/fr/compagnies-aeriennes':lang==='fa'?'/fa/airlines':'/airlines';
  assert.ok(sm.includes('<loc>https://www.pawvago.com'+prefix+'/ita-airways</loc><lastmod>2026-12-26</lastmod>'));
  if(lang!=='fa')assert.match(petAirlinesPage(snap,lang),weight);
 }
});
