// Every airline in the catalog must show a definite official status; new matcher fields must be enforced.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),d=JSON.parse(fs.readFileSync(path.join(root,'data/pet-policy-snapshot.json'),'utf8'));
const c={window:{},Intl};vm.runInNewContext(fs.readFileSync(path.join(root,'airline-matcher.js'),'utf8'),c);
const find=id=>d.airlines.find(a=>a.id===id);
const base={species:'dog',petKg:4,cabinKg:1,crateKg:5,cabinDims:[40,25,20],crateDims:[70,50,50],breed:'Labrador',snub:false,from:'FR',to:'PT',placement:'any'};
const ev=(id,extra={})=>c.window.PawVagoAirMatcher.evaluate([find(id)],{...base,...extra}).entries[0];

assert.equal(d.airlines.length,165);
for(const a of d.airlines){
  assert.ok(['reviewed','unverified','ceased_operations'].includes(a.policy_status),a.id);
  if(a.policy_status==='reviewed'){
    assert.match(a.source||'',/^https?:\/\//,a.id+' source');
    assert.ok(a.reviewed_on,a.id+' reviewed_on');
    assert.ok(a.notes&&a.notes_fa,a.id+' notes');
  }
  if(a.policy_status==='unverified') assert.ok(a.verification_note,a.id+' must explain why it is unverified');
}
const ci=d.catalog_info;
assert.equal(ci.reviewed,d.airlines.filter(a=>a.policy_status==='reviewed').length);
assert.equal(ci.unverified,d.airlines.filter(a=>a.policy_status==='unverified').length);

// cabin_species / hold.species
assert.equal(ev('ET',{species:'cat'}).cabin.kind!=='blocked',true);
assert.equal(ev('HX',{species:'rabbit',from:'HK',to:'JP'}).cabin.kind,'blocked');
assert.equal(ev('JX',{species:'rabbit'}).hold.kind,'blocked');
// Confirm the actual flight before showing a match for a route or aircraft restriction.
for(const method of ['cabin','hold']) {
  const local=ev('QP',{from:'IN',to:'IN'})[method];
  assert.equal(local.kind,'review');
  assert.match(local.reasons.join(' '),/non-stop/);
  assert.equal(ev('GQ',{from:'GB',to:'GR'})[method].kind,'blocked');
  assert.equal(ev('GQ',{from:'GR',to:'GB'})[method].kind,'blocked');
}
assert.equal(ev('GQ',{petKg:3,crateKg:5}).hold.kind,'blocked');
assert.equal(ev('GQ',{petKg:20,crateKg:5}).hold.kind,'review');
assert.match(ev('GQ',{petKg:20,crateKg:5}).hold.reasons.join(' '),/ATR/);
assert.equal(ev('GQ',{petKg:20.1,crateKg:5}).hold.kind,'blocked');
assert.equal(ev('GQ',{petKg:7,cabinKg:1,cabinDims:[55,40,20]}).cabin.kind,'potential');
assert.equal(ev('GQ',{cabinDims:[55,40,21]}).cabin.kind,'blocked');
// hold.country_allowlist (Akasa: India domestic only)
assert.notEqual(ev('QP',{from:'IN',to:'IN'}).hold.kind,'blocked');
assert.equal(ev('QP',{from:'IN',to:'AE'}).hold.kind,'blocked');
assert.equal(ev('QP',{from:'IN',to:'AE'}).cabin.kind,'blocked');
// Hong Kong Airlines: no pets imported into HK
assert.equal(ev('HX',{from:'JP',to:'HK'}).hold.kind,'blocked');
assert.equal(ev('HX',{from:'JP',to:'HK'}).cabin.kind,'blocked');
// No-pet airlines
for(const id of ['IX','UO','MM','ID']){const e=ev(id,{from:'IN',to:'IN'});assert.equal(e.cabin.kind,'blocked',id);assert.equal(e.hold.kind,'blocked',id);}
// Pobeda: cabin only, not to the UAE
assert.equal(ev('DP',{from:'RU',to:'RU'}).hold.kind,'blocked');
assert.equal(ev('DP',{from:'RU',to:'AE'}).cabin.kind,'blocked');
// EL AL: 9 kg cabin, London/Dubai cargo only
assert.equal(ev('LY',{from:'IL',to:'FR',petKg:8.5,cabinKg:1}).cabin.kind,'blocked');
assert.equal(ev('LY',{from:'IL',to:'AE'}).hold.kind,'blocked');
// Partial policies show their caveat; unverified airlines show the reason
assert.ok(ev('GQ',{from:'GR',to:'GR'}).hold.reasons.some(r=>r.includes('SKY express')));
assert.ok(ev('IA',{from:'IQ',to:'IQ'}).cabin.reasons[0].includes('Iraqi'));
console.log('airline verification: ok');
// Auto-carrier mode: no carrier entered; airline limits decide, sizes are shown, not asked.
{
  const auto=(id,extra={})=>c.window.PawVagoAirMatcher.evaluate([find(id)],{...base,cabinKg:undefined,crateKg:null,cabinDims:null,crateDims:null,breed:'Labrador',autoCarrier:true,...extra}).entries[0];
  assert.ok(!auto('TK',{petKg:4}).cabin.reasons.some(r=>/Enter all three/.test(r)),'auto mode never asks for carrier dimensions');
  assert.equal(auto('TK',{petKg:9}).cabin.kind,'blocked','pet alone above the cabin limit');
  assert.ok(auto('TK',{petKg:7.5}).cabin.reasons.some(r=>/less than 1 kg for the carrier/.test(r)),'too little room for a carrier');
  assert.ok(!auto('TK',{petKg:10,placement:'hold'}).hold.reasons.some(r=>/hard crate weight|rigid crate dimensions/.test(r)),'auto mode never asks for crate weight or size');
}
console.log('airline auto-carrier: ok');
