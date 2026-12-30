import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { faAirlinePage, faIndexPage, faCarrierPage, faDocumentsPage, faIndexable, airlineSlug, airlinePage, carrierPage, indexPage, FA_BASE, FA_CARRIER, FA_DOCS, AIRLINE_INDEX_UPDATED,FA_PAGE_UPDATED, carrierData, fitsListedSize, default as handler } from '../api/airline-page.js';
import {buildSitemap} from '../api/sitemap.js';
const snap=JSON.parse(await readFile(new URL('../data/pet-policy-snapshot.json',import.meta.url),'utf8'));
const get=id=>snap.airlines.find(a=>a.id===id);
const SITE='https://www.pawvago.com';
const htmlTitle=h=>h.match(/<title>(.*?)<\/title>/)[1];
const ld=h=>JSON.parse(h.match(/application\/ld\+json">(.*?)<\/script>/s)[1]);
test('Persian reviewed airline policies are visible on clean self canonical RTL pages with reciprocal language links',()=>{
  const eligible=snap.airlines.filter(faIndexable);
  assert.ok(eligible.length>=150);
  const xml=buildSitemap([],snap);
  for(const a of eligible){
    const path=FA_BASE+'/'+airlineSlug(a.name), h=faAirlinePage(a,snap);
    assert.ok(h.includes(a.notes_fa.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")),a.id);
    assert.match(h,/<html lang="fa" dir="rtl">/);
    assert.ok(h.includes('href="'+SITE+path+'"'));
    assert.ok(h.includes('datetime="'+a.reviewed_on+'"'));
    assert.ok(xml.includes('<loc>'+SITE+path+'</loc>'));
    assert.ok(airlinePage(a,snap,'en').includes('hreflang="fa" href="'+SITE+path+'"'));
    assert.ok(airlinePage(a,snap,'fr').includes('hreflang="fa" href="'+SITE+path+'"'));
    assert.equal(ld(h).lastReviewed,a.reviewed_on);
    assert.ok(ld(h).citation.length>0);
    for(const q of ld(h).mainEntity){assert.ok(h.includes(q.name));assert.ok(h.includes(q.acceptedAnswer.text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")),a.id);}
  }
  for(const a of snap.airlines.filter(a=>!faIndexable(a))){
    assert.match(faAirlinePage(a,snap),/noindex,follow/);
    assert.ok(!xml.includes('<loc>'+SITE+FA_BASE+'/'+airlineSlug(a.name)+'</loc>'));
  }
});
test('Air France Persian query has exact carrier dimensions, source notes, documents, restriction and planner link',()=>{
  const h=faAirlinePage(get('AF'),snap);
  assert.match(htmlTitle(h),/ابعاد ساک پت.*ایرفرانس.*46 × 28 × 24/);
  assert.match(h,/8 کیلوگرم/);assert.match(h,/پوزه‌کوتاه در قسمت بار پذیرفته نمی‌شوند/);assert.match(h,/Travel-Pets-Checklist-FR\.pdf/);
  assert.match(h,/مبدأ، توقف‌ها، مقصد و بازگشت/);
  assert.match(h,/\/\?hl=fa#journey-lab\?airline=AF/);
});
test('Persian variant and no cabin titles avoid false universal limits; Etihad direction is explicit',()=>{
  assert.doesNotMatch(htmlTitle(faAirlinePage(get('AC'),snap)),/\d+ × \d+ × \d+/);
  const ey=faAirlinePage(get('EY'),snap);assert.match(ey,/پرواز به آمریکا مستثناست/);assert.match(ey,/آمریکا به امارات.*تأیید کتبی/);
  assert.doesNotMatch(htmlTitle(faAirlinePage(get('U2'),snap)),/\d+ × \d+ × \d+/);
});
test('French/English comparison and index reciprocate Persian; Persian size examples derived from actual table',()=>{
  const c=faCarrierPage(snap), data=carrierData({...snap,airlines:snap.airlines.filter(faIndexable)});
  assert.equal((c.match(/<tbody>[\s\S]*?<\/tbody>/)[0].match(/<tr>/g)||[]).length,data.sized.length);
  for(const size of [[46,28,24],[45,39,21],[40,30,20]])assert.ok(c.includes('در '+data.sized.filter(row=>fitsListedSize(row,size)).length+' از '+data.sized.length+' ایرلاین.'));
  assert.match(c,/data-pvc-size="46,28,24"/);assert.match(c,/carrier-compare.js\?v=fa-1/);
  for(const lang of ['en','fr']){
    assert.ok(carrierPage(snap,lang).includes('hreflang="fa" href="'+SITE+FA_CARRIER+'"'));
    assert.ok(indexPage(snap,lang).includes('hreflang="fa" href="'+SITE+FA_BASE+'"'));
  }
  assert.equal(ld(faDocumentsPage(snap)).inLanguage,'fa');
  assert.match(faDocumentsPage(snap),/همه مدارک زیر برای همه سفرها الزامی نیستند/);
  const sm=buildSitemap([],snap);
  const carrierLastmod=[FA_PAGE_UPDATED,...snap.airlines.map(a=>a.policy_updated_on),...carrierData(snap).sized.map(r=>r.a.reviewed_on)].filter(Boolean).sort().at(-1);
  const indexLastmod=[FA_PAGE_UPDATED,snap.reviewed_on,AIRLINE_INDEX_UPDATED].filter(Boolean).sort().at(-1);
  for(const [p,date] of [[FA_BASE,indexLastmod],[FA_CARRIER,carrierLastmod],[FA_DOCS,FA_PAGE_UPDATED]]) assert.ok(sm.includes('<loc>'+SITE+p+'</loc><lastmod>'+date+'</lastmod>'));
  assert.ok(faIndexPage(snap).includes(FA_DOCS));
});
test('Persian routes are handled by existing function; invalid slug is 404 with noindex; uppercase redirects',async()=>{
  globalThis.fetch=async()=>({ok:true,json:async()=>snap});
  async function call(query){
    const r={headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},send(v){this.body=v;return this},end(){return this}};
    return handler({method:'GET',query,headers:{host:'pawvago.com'}},r);
  }
  for(const [q,path] of [[{},FA_BASE],[{slug:'air-france'},FA_BASE+'/air-france'],[{view:'carrier'},FA_CARRIER],[{view:'documents'},FA_DOCS]]){
    const r=await call({lang:'fa',...q});assert.equal(r.code,200);assert.ok(r.body.includes('rel="canonical" href="'+SITE+path+'"'));
  }
  const redirect=await call({lang:'fa',slug:'AIR-FRANCE'});assert.equal(redirect.code,301);assert.equal(redirect.headers.Location,FA_BASE+'/air-france');
  const absent=await call({lang:'fa',slug:'unknown'});assert.equal(absent.code,404);assert.match(absent.body,/noindex/);
  const vc=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));
  for(const route of [FA_BASE,FA_BASE+'/:slug',FA_CARRIER,FA_DOCS])assert.ok(vc.rewrites.some(r=>r.source===route&&r.destination.includes('lang=fa')));
});
