const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),data=JSON.parse(fs.readFileSync(path.join(root,'data/pet-policy-snapshot.json'),'utf8'));
const context={window:{},Intl};vm.runInNewContext(fs.readFileSync(path.join(root,'airline-matcher.js'),'utf8'),context);
const byCode=Object.fromEntries(data.countries.map(c=>[c.code,c]));
const regional=data.countries.filter(c=>['Caribbean','South America','Central America'].includes(c.region));

// Every Central American country can be selected.
for(const code of ['BZ','CR','GT','HN','NI','PA','SV'])assert.equal(byCode[code]?.region,'Central America',code);
assert.equal(new Set(data.countries.map(c=>c.code)).size,data.countries.length,'duplicate country code');

// Entry data: HTTPS sources only, dated reviews, checklists never without a source.
for(const c of regional){
  const e=c.pet_entry;if(!e)continue;
  for(const url of [e.source,e.us_source,e.eu_source,...(e.extra_sources||[]),...(e.restrictions||[]).map(r=>r.source)].filter(Boolean))
    assert.match(url,/^https:\/\//,c.code+' source');
  if(e.checklist?.length)assert.ok(e.source,c.code+' checklist needs an official source');
  if(e.us_checklist?.length)assert.ok(e.us_source||e.source,c.code+' U.S. checklist needs a source');
  if(e.reviewed_on)assert.match(e.reviewed_on,/^\d{4}-\d{2}-\d{2}$/);
  for(const rule of e.restrictions||[]){assert.ok(rule.origins.length&&rule.note&&rule.source,c.code+' restriction');
    for(const o of rule.origins)assert.ok(byCode[o],c.code+' restriction origin '+o);}
}

// Legal status flags.
for(const code of ['PR','VI'])assert.equal(byCode[code].us_territory,true,code+' is U.S. territory');
for(const code of ['GP','MQ','GF','MF'])assert.equal(byCode[code].eu_territory,true,code+' is EU territory');
for(const code of ['BL','SX','CW','AW','BQ'])assert.ok(!byCode[code].eu_territory,code+' is not EU territory for pets');

// Origin bans that must be shown to travellers.
const banned=(to,from)=>(byCode[to].pet_entry?.restrictions||[]).some(r=>r.origins.includes(from));
assert.ok(banned('AW','BR')&&banned('AW','CO')&&banned('AW','DO')&&banned('AW','PA'));
assert.ok(!banned('AW','US'));
assert.ok(banned('BQ','BR')&&banned('BQ','CR'));
assert.ok(!banned('BQ','SR'),'Suriname is exempt from the Caribbean Netherlands ban');

// Uruguay dog-specific requirements.
const uy=byCode.UY.pet_entry.checklist.join(' ');
assert.match(uy,/microchip/i);assert.match(uy,/leishmaniasis/i);assert.match(uy,/praziquantel/i);

// Airline limits for the region.
const air=Object.fromEntries(data.airlines.map(a=>[a.id,a]));
const options={petKg:4,cabinKg:1,crateKg:4,cabinDims:[30,20,18],crateDims:[70,45,50],breed:'',snub:false,species:'dog',from:'BR',to:'AR',placement:'cabin'};
const get=(id,changes={})=>context.window.PawVagoAirMatcher.evaluate([air[id]],{...options,...changes}).entries[0];
assert.equal(air.AD.cabin_max_kg,10);assert.equal(air.AD.hold.allowed,false);
assert.equal(get('AD',{from:'BR',to:'US'}).cabin.kind,'blocked','Azul: dogs Brazil → U.S. suspended');
assert.notEqual(get('AD',{from:'BR',to:'US',species:'cat'}).cabin.kind,'blocked','Azul: cats Brazil → U.S. allowed');
assert.equal(get('AD',{petKg:9.5,cabinKg:1}).cabin.kind,'blocked');
assert.equal(get('G3',{from:'BR',to:'US'}).cabin.kind,'blocked','GOL cabin not offered to the U.S.');
assert.equal(get('G3',{from:'BR',to:'VE',petKg:5.5,cabinKg:1}).cabin.kind,'blocked','GOL Caracas 6 kg');
assert.notEqual(get('G3',{petKg:10,cabinKg:1.5}).cabin.kind,'blocked');
assert.equal(get('JA',{petKg:9.5,cabinKg:1}).cabin.kind,'blocked');
assert.equal(get('AV',{placement:'hold',crateKg:60,petKg:15}).hold.kind==='blocked',true,'Avianca hold 70 kg combined');
assert.equal(get('BW').cabin.kind,'blocked','Caribbean Airlines: no cabin pets');
assert.equal(get('LA',{placement:'hold',crateDims:[200,60,60]}).hold.kind,'blocked','LATAM 300 linear cm');
console.log('PASS: Latin America & Caribbean entry sources, Central America coverage, U.S./EU territory status, Aruba and BES origin bans, Uruguay dog rules, regional airline limits.');
