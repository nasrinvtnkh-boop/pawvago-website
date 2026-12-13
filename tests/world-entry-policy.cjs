const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),data=JSON.parse(fs.readFileSync(path.join(root,'data/pet-policy-snapshot.json'),'utf8'));
const byCode=Object.fromEntries(data.countries.map(c=>[c.code,c]));
assert.equal(new Set(data.countries.map(c=>c.code)).size,data.countries.length,'duplicate country code');

// All 27 EU member states can be selected.
const eu='AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK'.split(' ');
for(const code of eu)assert.equal(byCode[code]?.region,'EU',code+' is an EU member state');

// New EU third-country rules (Regulation (EU) 2026/131): listed countries skip the titre test.
const exempt=data.eu_requirements.titre_exempt_origins;
for(const code of ['US','CA','GB','JP','AE','AU','NZ','MX','SG','CH','NO'])assert.ok(exempt.includes(code),code+' listed for EU');
for(const code of ['IR','TR','RU','BY','IN','CN','EG','MA','IL','ZA','BR','UA'])assert.ok(!exempt.includes(code),code+' not listed for EU');
for(const code of ['RS','ME'])assert.ok(exempt.includes(code),code+' added to EU list in June 2026');
assert.equal(byCode.TN?.region,'Africa','Tunisia selectable');
assert.match(data.eu_requirements.titre_exempt_source,/^https:\/\/eur-lex\.europa\.eu\//);

// Great Britain listed countries (gov.uk): Russia and Belarus are listed for GB but not for the EU.
const gb=data.gb_requirements.listed_origins;
for(const code of ['RU','BY','US','AE','JP'])assert.ok(gb.includes(code),code+' listed for GB');
for(const code of ['IR','TR','IN','CN','IL','EG'])assert.ok(!gb.includes(code),code+' not listed for GB');
assert.match(data.gb_requirements.source,/^https:\/\/www\.gov\.uk\//);

// Middle East, Asia, Oceania and Africa destinations carry sourced, dated checklists.
const regions={'Middle East':'IL AE QA SA IR JO OM KW BH',Asia:'JP KR CN HK SG TH IN MY ID PH VN TW AM GE AZ',Oceania:'AU NZ',Africa:'ZA MA KE EG','Europe (non-EU)':'UA RS'};
for(const [region,codes] of Object.entries(regions))for(const code of codes.split(' ')){
  const c=byCode[code];assert.equal(c?.region,region,code+' region');
  const e=c.pet_entry;assert.ok(e?.checklist?.length,code+' checklist');
  for(const url of [e.source,...(e.extra_sources||[])])assert.match(url,/^https:\/\//,code+' source');
  assert.match(e.reviewed_on,/^2026-1[12]-\d{2}$/,code+' review date');
}
assert.ok(byCode.TR.pet_entry.checklist.some(x=>/at most 2/.test(x)),'Turkey two-animal limit');
assert.ok(byCode.JP.pet_entry.checklist.some(x=>/180 days/.test(x)&&/0\.5 IU\/ml/.test(x)),'Japan 180-day rule');
assert.ok(byCode.AE.pet_entry.checklist.some(x=>/Etihad .*cabin into Abu Dhabi/.test(x)&&/Dubai as cargo only/.test(x)),'UAE arrival depends on airline: Etihad cabin to Abu Dhabi, Dubai cargo only');
assert.ok(byCode.AU.pet_entry.checklist.some(x=>/Bengal cats/.test(x)),'Australia Bengal ban');
assert.ok(byCode.HK.pet_entry.checklist.some(x=>/Group IIIA/.test(x)),'Hong Kong quarantine groups');

// The journey planner uses these fields.
const js=fs.readFileSync(path.join(root,'journey.js'),'utf8');
for(const needle of ['titre_exempt_origins','listed_origins','Middle East','Oceania','Africa','to.code === "TR"'])assert.ok(js.includes(needle),'journey.js uses '+needle);
console.log('world entry policy: ok');
