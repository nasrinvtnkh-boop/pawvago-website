// Rail operator screening and road/rail UI wiring.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const rail=JSON.parse(fs.readFileSync(path.join(root,'data/rail-pet-policies.json'),'utf8'));
for(const op of rail.operators){
  assert.match(op.source,/^https?:\/\//,op.id);
  assert.ok(op.countries.length&&op.notes&&op.notes_fa,op.id);
}
const c={window:{},document:{documentElement:{lang:'en'}},Intl,URL,URLSearchParams,
  fetch:async()=>({ok:true,json:async()=>rail})};
c.window.fetch=c.fetch;
vm.createContext(c);
// The page loads the shared travel engine before journey-ground.js.
vm.runInContext(fs.readFileSync(path.join(root,'travel-engine.js'),'utf8'),c);
vm.runInContext(fs.readFileSync(path.join(root,'journey-ground.js'),'utf8'),c);
const G=c.window.PawVagoGround, op=id=>rail.operators.find(o=>o.id===id);
const pet=x=>({species:'dog',petKg:4,carrierKg:1,dims:[40,28,24],from:'FR',to:'FR',...x});
assert.equal(G.screenOperator(op('sncf'),pet()).kind,'potential');
assert.equal(G.screenOperator(op('sncf'),pet({petKg:12})).kind,'review');            // muzzled dog ticket
assert.equal(G.screenOperator(op('sncf'),pet({dims:[50,30,25]})).kind,'review');      // too big for bag -> dog ticket
assert.equal(G.screenOperator(op('amtrak'),pet({petKg:10})).kind,'blocked');          // 20 lb limit, no large dogs
assert.equal(G.screenOperator(op('amtrak'),pet({petKg:7,carrierKg:1.5})).kind,'potential');
assert.equal(G.screenOperator(op('renfe'),pet({petKg:35})).kind,'review');            // up to 40 kg
assert.equal(G.screenOperator(op('renfe'),pet({petKg:45})).kind,'blocked');
assert.equal(G.screenOperator(op('cp'),pet({species:'cat',petKg:12})).kind!=='blocked',true); // size rule only -> review
assert.equal(G.screenOperator(op('via'),pet({species:'cat',petKg:12})).kind,'blocked');
(async()=>{
  const gb=await G.railHtml(pet({from:'FR',to:'GB'}));
  assert.match(gb,/No pet rail route to or from Great Britain/);
  const de=await G.railHtml(pet({from:'DE',to:'IE'}));
  assert.match(de,/does not carry pets on international services/);
  const is=await G.railHtml(pet({from:'IS',to:'IS',fromName:'Iceland',toName:'Iceland'}));
  assert.match(is,/no intercity passenger rail/);
  const th=await G.railHtml(pet({from:'TH',to:'TH',fromName:'Thailand',toName:'Thailand'}));
  assert.match(th,/State Railway of Thailand/);
  const ir=await G.railHtml(pet({from:'IR',to:'IR'}));
  assert.match(ir,/does not carry pets/);
  // Every supported country has a rail status: an operator, or a stated country status.
  const snap=JSON.parse(fs.readFileSync(path.join(root,'data/pet-policy-snapshot.json'),'utf8'));
  for(const c of snap.countries)
    assert.ok(rail.operators.some(o=>o.countries.includes(c.code))||rail.country_status?.[c.code],'rail status missing for '+c.code);
  assert.equal(G.screenOperator(op('jr'),pet({petKg:9,carrierKg:2})).kind,'blocked');   // 10 kg combined
  assert.equal(G.screenOperator(op('jr'),pet({dims:[50,40,35]})).kind,'blocked');        // 125 cm > 120
  assert.equal(G.screenOperator(op('sar'),pet()).kind,'blocked');
  const js=fs.readFileSync(path.join(root,'journey.js'),'utf8');
  assert.match(js,/airlineBox\.hidden = !isAir/);
  assert.ok(fs.readFileSync(path.join(root,'index.html'),'utf8').includes('journey-ground.js'));
  console.log('ground modes: ok');
})().catch(e=>{console.error(e);process.exit(1);});
