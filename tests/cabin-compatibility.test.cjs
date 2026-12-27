const vm = require('node:vm');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const policy = JSON.parse(fs.readFileSync(__dirname+'/../data/pet-policy-snapshot.json','utf8'));
const client = {from(){return {select(){return this},eq(){return this},limit(){return this},then(resolve){return Promise.resolve({data:[]}).then(resolve)}};}};
const context = vm.createContext({console, Date, URL, URLSearchParams, Intl, setTimeout, localStorage:{getItem(){return null;}},
 window:{PAWVAGO_CONFIG:{SUPABASE_URL:'test',SUPABASE_ANON_KEY:'test'},supabase:{createClient:()=>client}},
 document:{documentElement:{lang:'en'},getElementById(){return null;}},
 fetch:async url=>({ok:true,json:async()=>String(url).includes('/api/flight-routes')
   // Synthetic route answer for this cabin-rule test: every reviewed airline counts as flying the route.
   ? {status:'verified',checked_at:'2026-12-09T00:00:00Z',airlines:policy.airlines.map(a=>({iata:a.id,name:a.name,direct:true,connecting:false,itineraries:[]}))}
   : policy})});
// The page loads breed-profile.js before app.js; the test does the same.
context.window.PawVagoBreeds=require('../breed-profile.js');
context.window.fetch=context.fetch;
vm.runInContext(fs.readFileSync(__dirname+'/../route-scope.js','utf8'),context);
vm.runInContext(fs.readFileSync(__dirname+'/../travel-engine.js','utf8'),context);
const source=fs.readFileSync(__dirname+'/../app.js','utf8');
vm.runInContext(source.slice(0,source.lastIndexOf('\nensureStyles();')),context);
const run=code=>vm.runInContext(code,context);
async function main(){
 run("user={id:'u'};pet={id:'p',name:'Titi',species:'Dog',breed:'Shih Tzu',weight_kg:8};trip={from:'Paris',to:'Toronto',origin_country:'France',destination_country:'Canada',date:'2027-03-10',transport_mode:'air'}");
 await context.loadTravelData();
 const airline=id=>run(`airlineData.find(a=>a.id==='${id}')`);
 for (const entry of policy.airlines.filter(a=>a.policy_status!=='reviewed')) {
   assert.equal(airline(entry.id),undefined,`${entry.name} must stay out of dashboard travel results`);
 }
 const verdict=id=>context.airlineResult(airline(id),context.getActiveRule(airline(id)));
 assert.equal(verdict('A3').status,'Not compatible','8 kg pet cannot meet 8 kg combined limit');
 assert.equal(verdict('VY').status,'Check','Missing bag cannot pass');
 run("cabinCarrier={kg:1,length:45,width:39,height:21,type:'soft',comfortable:true}");
 assert.equal(verdict('VY').status,'Compatible');
 assert.equal(verdict('AF').status,'Not compatible');
 run('cabinCarrier.height=22');assert.equal(verdict('VY').status,'Not compatible');
 run("cabinCarrier={kg:1,length:43,width:40,height:20,type:'soft',comfortable:true}");
 assert.equal(airline('AC').name,'Air Canada');
 assert.equal(verdict('AC').status,'Check','Aircraft required');
 run("cabinAircraft.set('AC','0')");assert.equal(verdict('AC').status,'Compatible');
 assert.match(context.renderCabinAirline(airline('AC'),context.getActiveRule(airline('AC')),verdict('AC')),/43 × 40 × 20/);
 run("cabinCarrier={kg:1,length:40,width:30,height:30,type:'soft',comfortable:true}");
 assert.equal(verdict('UX').status,'Not compatible','Air Europa short-nosed cap applied');
 run("pet.breed='Beagle'");assert.equal(verdict('UX').status,'Compatible');
 run("cabinCarrier.kg=2.01");assert.equal(verdict('UX').status,'Not compatible');
 run("cabinCarrier.kg=2; cabinCarrier.type='hard'");assert.equal(verdict('UX').status,'Not compatible');
 run("cabinCarrier.type='soft';cabinCarrier.comfortable=false");assert.equal(verdict('UX').status,'Check');
 run("trip.destination_country='United Kingdom'");assert.equal(verdict('VY').status,'Not compatible');
 run("trip.destination_country='Canada';pet.species='Other'");assert.equal(verdict('VY').status,'Check');
 run("pet.species='Dog';document.documentElement.lang='fa'");
 assert.match(context.renderCabinAirline(airline('A3'),context.getActiveRule(airline('A3')),verdict('A3')),/۵۵ × ۴۰ × ۲۳/);
 run("pet={id:'p',name:'Dog',species:'Dog',breed:'Beagle',weight_kg:4.5};cabinCarrier={kg:1,length:40,width:28,height:24,type:'soft',comfortable:true};trip.origin_country='United Kingdom';trip.destination_country='Netherlands';document.documentElement.lang='en'");
 for(const id of ['HV','TO']){
   assert.equal(verdict(id).status,'Not compatible',id+' GB departure');
   assert.match(verdict(id).reason,/excludes cabin pets on this route/);
   assert.ok(airline(id).hold_policy.blocked_countries.includes('GB'));
 }
 run("trip.origin_country='Netherlands';trip.destination_country='United Kingdom'");
 for(const id of ['HV','TO'])assert.equal(verdict(id).status,'Not compatible',id+' GB arrival');
 run("trip.origin_country='Netherlands';trip.destination_country='France'");
 for(const id of ['HV','TO'])assert.equal(verdict(id).status,'Compatible',id+' unaffected mainland itinerary');
 run("pet={id:'p',species:'Dog',breed:'Maltese',weight_kg:9};cabinCarrier={kg:1,length:55,width:40,height:23,type:'soft',comfortable:true};trip.origin_country='Italy';trip.destination_country='Italy';document.documentElement.lang='en'");
 assert.equal(run("dashboardListedHoldBreed(airlineData.find(a=>a.id==='AZ').hold_policy)"),true);
 assert.equal(run('petIsShortNosed()'),false);
 assert.equal(verdict('AZ').status,'Compatible');
 assert.match(context.renderCabinAirline(airline('AZ'),context.getActiveRule(airline('AZ')),verdict('AZ')),/12 kg/);
 run("trip.destination_country='France'");assert.equal(verdict('AZ').status,'Not compatible');
 run("pet.breed='Labrador'");assert.equal(run("dashboardListedHoldBreed(airlineData.find(a=>a.id==='AZ').hold_policy)"),false);
 run("pet={id:'p',species:'Dog',breed:'Beagle',weight_kg:7};cabinCarrier={kg:1,length:43,width:35,height:20,type:'soft',comfortable:true};trip.origin_country='France';trip.destination_country='Guadeloupe';document.documentElement.lang='en'");
 assert.equal(verdict('TX').status,'Check','regional classification not inferred from countries');
 assert.match(context.renderCabinAirline(airline('TX'),context.getActiveRule(airline('TX')),verdict('TX')),/5 kg regional \/ 8 kg transatlantic/);
 assert.equal(verdict('UU').status,'Not compatible','strict 8 kg boundary');
 assert.match(context.renderCabinAirline(airline('UU'),context.getActiveRule(airline('UU')),verdict('UU')),/Less than 8 kg/);
 run("cabinCarrier={kg:1,length:46,width:40,height:30,type:'soft',comfortable:true}");
 assert.equal(verdict('XK').status,'Not compatible','116 cm sum');
 run("cabinCarrier.height=29");
 assert.equal(verdict('XK').status,'Compatible','115 cm sum only; personal comfort checked separately');
 run("pet.breed='Bull Terrier'");
 assert.equal(run("dashboardListedHoldBreed(airlineData.find(a=>a.id==='XK').hold_policy)"),true);
 assert.equal(context.airlineResult({name:'Unknown'},null).status,'Check');
 console.log('PASS 16 cabin checks: exact combined limit, missing data, overweight, oversize, aircraft variants, breed cap, hard carrier, fit confirmation, GB arrival, species and Persian dimensions.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});

