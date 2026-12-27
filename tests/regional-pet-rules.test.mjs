import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {airlinePage,faAirlinePage,carrierPage,faCarrierPage,petAirlinesPage} from '../api/airline-page.js';
const req=createRequire(import.meta.url);
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const snap=JSON.parse(read('data/pet-policy-snapshot.json'));
const window={PawVagoBreeds:req('../breed-profile.js')};
vm.runInNewContext(read('airline-matcher.js'),{window,Intl});
const M=window.PawVagoAirMatcher;
const airline=id=>snap.airlines.find(a=>a.id===id);
const base={petKg:4,breed:'Labrador',species:'dog',snub:false,from:'FR',to:'GP',placement:'auto',cabinKg:1,cabinDims:[43,35,20],crateKg:5,crateDims:[75,50,45]};
const result=(id,opts)=>M.evaluate([airline(id)],{...base,...opts}).entries[0];
test('Air Caraïbes: no generic 8kg or 75kg approval without operating segment verification',()=>{
  for(const [from,to] of [['FR','GP'],['GP','MQ'],['MQ','FR'],[null,null]]) {
    for(const petKg of [4,5,7]) assert.equal(result('TX',{from,to,petKg}).cabin.kind,'review');
    assert.equal(result('TX',{from,to,petKg:8,cabinKg:1}).cabin.kind,'blocked');
    assert.equal(result('TX',{from,to,petKg:50,crateKg:10}).hold.kind,'review');
    assert.equal(result('TX',{from,to,petKg:70,crateKg:6}).hold.kind,'blocked');
    assert.equal(result('TX',{from,to,breed:'Shih Tzu',snub:true}).hold.kind,'review');
  }
  assert.equal(airline('TX').cabin_regional_max_kg,5);
  assert.equal(airline('TX').hold.regional_max_combined_kg,50);
  assert.match(airline('TX').notes,/St Barth Commuter/);
});
test('Air Austral: 8kg boundary is exclusive for cabin, never a hold approval',()=>{
  assert.equal(result('UU',{petKg:7,cabinKg:0.99}).cabin.kind,'review');
  assert.equal(result('UU',{petKg:7,cabinKg:1}).cabin.kind,'blocked');
  assert.equal(result('UU',{petKg:8,autoCarrier:true}).cabin.kind,'blocked');
  assert.equal(result('UU',{petKg:7,crateKg:1}).hold.kind,'review');
  assert.equal(result('UU',{petKg:70,crateKg:5}).hold.kind,'review');
  assert.equal(result('UU',{petKg:70,crateKg:6}).hold.kind,'blocked');
});
test('Air Corsica: combined size 115cm, no assumed individual limits or listed checked-hold breed acceptance',()=>{
  assert.equal(result('XK',{cabinDims:[46,40,29]}).cabin.kind,'review');
  assert.equal(result('XK',{cabinDims:[46,40,30]}).cabin.kind,'blocked');
  assert.equal(result('XK',{petKg:7,cabinKg:1}).cabin.kind,'review');
  assert.equal(result('XK',{petKg:7,cabinKg:1.1}).cabin.kind,'blocked');
  assert.equal(airline('XK').dimensions_cm,null);
  for(const [species,breed] of [['dog','Shih Tzu'],['dog','Bull Terrier'],['dog','شیتزو'],['cat','Persian'],['cat','پرشین']]) assert.equal(result('XK',{species,breed,snub:false}).hold.kind,'blocked',breed);
  assert.equal(result('XK',{breed:'Labrador'}).hold.kind,'review');
  assert.equal(result('XK',{from:'GB',to:'FR'}).cabin.kind,'blocked');
  assert.equal(result('XK',{from:'FR',to:'GB'}).hold.kind,'blocked');
});
test('Public airline pages show scoped weights, exact linear size and official citations in English, French and Persian',()=>{
 const expect={
  en:{tx:/5 kg regional \/ 8 kg transatlantic/,hold:/50 kg regional \/ 75 kg transatlantic/,uu:/Less than 8 kg/,xk:/115 cm combined/},
  fr:{tx:/5 kg régional \/ 8 kg transatlantique/,hold:/50 kg régional \/ 75 kg transatlantique/,uu:/Moins de 8 kg/,xk:/115 cm au total/},
  fa:{tx:/5 کیلوگرم منطقه‌ای \/ 8 کیلوگرم فراآتلانتیک/,hold:/50 کیلوگرم منطقه‌ای \/ 75 کیلوگرم فراآتلانتیک/,uu:/کمتر از 8 کیلوگرم/,xk:/مجموع سه بُعد تا ۱۱۵ سانتی‌متر/}
 };
 for(const lang of ['en','fr','fa']){
   const pages=Object.fromEntries(['TX','UU','XK'].map(id=>[id,lang==='fa'?faAirlinePage(airline(id),snap):airlinePage(airline(id),snap,lang)]));
   const e=expect[lang];
   assert.match(pages.TX,e.tx);assert.match(pages.TX,e.hold);assert.match(pages.UU,e.uu);assert.match(pages.XK,e.xk);
   for(const id of ['TX','UU','XK'])assert.ok(pages[id].includes('href="'+airline(id).hold.source+'"'));
   assert.doesNotMatch(pages.UU,/up to 8 kg|jusqu’à 8 kg|حداکثر وزن مجموع حیوان و کیف: 8 کیلوگرم/);
   const carrier=lang==='fa'?faCarrierPage(snap):carrierPage(snap,lang);
   assert.match(carrier,e.tx);assert.match(carrier,e.uu);
   if(lang!=='fa'){const table=petAirlinesPage(snap,lang);assert.match(table,e.tx);assert.match(table,e.hold);assert.match(table,e.uu);}
 }
});
