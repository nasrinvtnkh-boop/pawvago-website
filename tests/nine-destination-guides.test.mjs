import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { guidePage, guidesIndex, guideDates } from '../api/guide-page.js';
import { buildSitemap } from '../api/sitemap.js';

const load = async name => JSON.parse(await readFile(new URL('../data/' + name + '.json', import.meta.url), 'utf8'));
const snap = await load('pet-policy-snapshot'), guides = await load('destination-guides');
const added = ['EG','JO','CL','PE','EC','BS','JM','DO','PR'];
const by = Object.fromEntries(guides.countries.map(c=>[c.code,c]));
const records = Object.fromEntries(snap.countries.map(c=>[c.code,c]));
const SITE = 'https://www.pawvago.com';

test('nine reviewed, bilingual destinations reuse the existing country records and links',()=>{
  assert.ok(guides.countries.length>=120);
  const codes=guides.countries.map(c=>c.code);
  assert.equal(new Set(codes).size,codes.length);
  const xml=buildSitemap([],snap,guides);
  for (const code of added) {
    const c=by[code], entry=records[code].pet_entry;
    assert.ok(c && entry, code);
    assert.deepEqual(c.rules.map(r=>r.en),entry.checklist, code);
    assert.equal(c.reviewed_on,entry.reviewed_on);
    const monitored=new Set([entry.source,entry.us_source,...(entry.extra_sources||[])]);
    for (const r of c.rules) {
      assert.ok(r.en && r.fr && r.title_en && r.title_fr);
      for(const src of [r.source,r.source2].filter(Boolean)) assert.ok(monitored.has(src),code+' '+src);
    }
    for (const lang of ['en','fr']) {
      const path=lang==='fr'?'/fr/guides/'+c.slug_fr:'/guides/'+c.slug;
      const alt=lang==='fr'?'/guides/'+c.slug:'/fr/guides/'+c.slug_fr;
      const page=guidePage(c,guides,lang);
      assert.ok(page.includes('rel="canonical" href="'+SITE+path+'"'));
      assert.ok(page.includes('href="'+SITE+alt+'"'));
      assert.ok(page.includes('<time datetime="'+guideDates(c,guides).reviewed+'"'));
      assert.ok(guidesIndex(guides,lang).includes('href="'+path+'"'));
      assert.ok(xml.includes('<loc>'+SITE+path+'</loc>'));
    }
  }
});
test('critical origin, dates and transport distinctions are visible in both languages',()=>{
  const texts = (code,lang)=>by[code].rules.map(r=>r[lang]).join(' ');
  for (const [code,en,fr] of [
    ['EG',/microchip is not required.*11 months.*14 days/,/puce n’est pas obligatoire.*11 mois.*14 jours/],
    ['CL',/27 July 2026.*permanent ID/m,/27 juillet 2026.*identification permanente/m],
    ['EC',/manifested cargo.*72 hours/,/fret déclaré.*72 heures/],
    ['BS',/1 January 2027.*electronically signed/,/1er janvier 2027.*signé électroniquement/],
    ['JM',/180 days.*3 months/,/180 jours.*3 mois/],
    ['DO',/72 hours.*30 days to 12 months/,/72 heures.*30 jours et 12 mois/],
    ['PR',/interstate.*30 days.*72 hours.*federal US/s,/interétatique.*30 jours.*72 heures.*fédérales américaines/s]
  ]) {
    assert.match(texts(code,'en'),en,code);
    assert.match(texts(code,'fr'),fr,code);
  }
  assert.equal(records.PR.us_territory,true);
  assert.match(records.PR.pet_entry.us_checklist.join(' '),/does not require an import permit.*interstate|interstate movement.*does not require an import permit/);
  assert.match(records.BS.pet_entry.us_checklist.join(' '),/1 January 2027.*without APHIS endorsement/);
  assert.match(records.EG.pet_entry.us_checklist.join(' '),/11 months/);
});
