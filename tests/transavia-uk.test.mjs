import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {airlinePage, faAirlinePage, airlineSlug} from '../api/airline-page.js';
import {buildSitemap} from '../api/sitemap.js';
const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const snap=JSON.parse(read('data/pet-policy-snapshot.json'));
const sandbox=vm.createContext({window:{},Intl});
vm.runInContext(read('airline-matcher.js'),sandbox);
const M=sandbox.window.PawVagoAirMatcher;
const get=id=>snap.airlines.find(a=>a.id===id);
const sources=[
 'https://www.transavia.com/help/en-nl/children-pets-groups/pets-on-board/pet-travel-destinations',
 'https://www.transavia.com/aide/fr-fr/enfants-animaux-groupes/animaux-de-compagnie-en-avion/regles-animaux-compagnie'
];
const pet={petKg:4.5, species:'dog', breed:'Pomeranian', snub:false, placement:'auto', cabinKg:1, cabinDims:[40,28,24], crateKg:5, crateDims:[75,50,45], comfortable:true};
const screen=(airline,from,to,placement='auto')=>M.evaluate([airline],{...pet,from,to,placement}).entries[0];
test('HV and TO refuse ordinary pets in cabin and hold both directions involving GB',()=>{
 for(const id of ['HV','TO']) for(const [from,to] of [['GB','NL'],['NL','GB'],['GB','FR'],['FR','GB']]) for(const placement of ['auto','cabin','hold']){
  const r=screen(get(id),from,to,placement);
  for(const mode of ['cabin','hold','best'])assert.equal(r[mode].kind,'blocked',id+' '+from+'-'+to+' '+placement+' '+mode);
 }
});
test('all other country pairs are unchanged; KLM UK departure is not a Transavia restriction',()=>{
 const codes=snap.countries.map(c=>c.code);const unaffected=['HV','TO'].map(id=>get(id));
 for(const a of unaffected){
  const before=structuredClone(a);delete before.cabin_blocked_countries;delete before.hold.blocked_countries;
  for(const from of codes)for(const to of codes){
   const now=screen(a,from,to),old=screen(before,from,to);
   if(from==='GB'||to==='GB')assert.equal(now.best.kind,'blocked',a.id+' '+from+'-'+to);
   else for(const mode of ['cabin','hold','best'])assert.equal(now[mode].kind,old[mode].kind,a.id+' '+from+'-'+to+' '+mode);
  }
  assert.equal(screen(a,'NL','FR').cabin.kind,'potential');assert.equal(screen(a,'NL','FR').hold.kind,'potential');
 }
 assert.notEqual(screen(get('KL'),'GB','NL').cabin.kind,'blocked');
});
test('EN FR FA pages show the UK restriction before sizes, in visible FAQ, with official sources and sitemap dates',()=>{
 const xml=buildSitemap([],snap);
 for(const id of ['HV','TO']){
  const a=get(id);assert.equal(a.reviewed_on,'2026-12-25');
  for(const url of sources)assert.ok(a.sources.includes(url));
  for(const [lang,prefix,pattern] of [
   ['en','/airlines',/Ordinary pets are not accepted in the cabin or checked hold on flights to or from the United Kingdom/],
   ['fr','/fr/compagnies-aeriennes',/ni en cabine ni en soute sur les vols au départ ou à destination du Royaume-Uni/],
   ['fa','/fa/airlines',/کابین و قسمت بار همراه در پروازهای به مقصد یا از مبدأ بریتانیا ممنوع است/]
  ]){
   const html=lang==='fa'?faAirlinePage(a,snap):airlinePage(a,snap,lang);
   assert.match(html.match(/class="pvp-lead">([^<]+)/)[1],pattern);
   for(const url of sources)assert.ok(html.includes('href="'+url+'"'),id+' '+lang);
   const json=JSON.parse(html.match(/application\/ld\+json">(.*?)<\/script>/s)[1]);
   const faq=Array.isArray(json)?json.find(x=>x['@type']==='FAQPage'):json;
   assert.ok(faq.mainEntity.some(x=>pattern.test(x.acceptedAnswer.text)));
   assert.ok(xml.includes('<loc>https://www.pawvago.com'+prefix+'/'+airlineSlug(a.name)+'</loc><lastmod>2026-12-25</lastmod>'),id+' '+lang);
  }
 }
});
