const vm = require('node:vm');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const nodes = new Map();
function node(id) {
  if (!nodes.has(id)) nodes.set(id, {
    id, value: '', textContent: '', innerHTML: '', dataset: {}, listeners: {},
    classList: { add(){}, remove(){}, contains(){return false;}, toggle(){} },
    addEventListener(name, fn){ this.listeners[name] = fn; },
    querySelector(){return null;}, setAttribute(){}, removeAttribute(){}, scrollIntoView(){}, focus(){}
  });
  return nodes.get(id);
}
const buttons = ['dashboard','pets','trip','documents','places','community'].map(action => {
  const b = node(action+'Nav'); b.dataset.dashboardAction = action; return b;
});
let callback;
const writes = [];
const client = {
  auth: { getSession: async()=>({data:{session:null}}), onAuthStateChange(fn){callback=fn;} },
  from(table){return {
    insert(data){writes.push({table,operation:'insert',data});return this;},
    update(data){writes.push({table,operation:'update',data});return this;},
    eq(){return this;}, select(){return this;}, single:async()=>({data:{id:'saved-trip'}})
  };}
};
const context = vm.createContext({
  console, setTimeout, Date, URL, Intl, fetch: async()=>({ok:false}),
  window:{PAWVAGO_CONFIG:{SUPABASE_URL:'test',SUPABASE_ANON_KEY:'test'},supabase:{createClient:()=>client},scrollTo(){}},
  location:{hash:''}, document:{documentElement:{lang:'en'},getElementById:node,
    querySelectorAll(selector){return selector==='.side-nav button'?buttons:[];},
    createElement:()=>node('created'),head:{appendChild(){}},body:{appendChild(){}}
  }
});
context.window.fetch=context.fetch;
// The page loads the shared engines before app.js; the test does the same.
for (const file of ['route-scope.js','breed-profile.js','travel-engine.js','compliance-engine.js','trip-checklist.js'])
  vm.runInContext(fs.readFileSync(__dirname+'/../'+file,'utf8'),context);
vm.runInContext(fs.readFileSync(__dirname+'/../app.js','utf8'),context);
context.__snapshot=JSON.parse(fs.readFileSync(__dirname+'/../data/pet-policy-snapshot.json','utf8'));
vm.runInContext('policySnapshot=__snapshot',context);
async function run(){
  await new Promise(resolve=>setTimeout(resolve,0));
  vm.runInContext("user={id:'test-user'}; pet={id:'pet-1',species:'Dog'}; trip={id:'old-trip',from:'Paris',to:'Madrid',date:'2027-01-01'};",context);
  const content = node('dashboardContent');
  for (const lang of ['en', 'fa']) {
    context.document.documentElement.lang = lang;
    buttons[3].listeners.click();
    assert.match(content.innerHTML, /dashboardDocumentsHeading/);
    assert.match(content.innerHTML, lang === 'fa' ? /مدارک سفر/ : /Travel documents/);
    assert.match(content.innerHTML, lang === 'fa' ? /میکروچیپ/ : /Microchip/);
    assert.match(content.innerHTML, /youreurope/);
    assert.match(content.innerHTML, lang === 'fa' ? /چک‌لیست سفر غیرتجاری/ : /Checklist for non-commercial travel/);
    // Deadline worked back from 1 Jan 2027: primary vaccination at least 21 days before entry.
    assert.match(content.innerHTML, lang === 'fa' ? /تا / : /By Dec 11, 2026/);
  }
  context.document.documentElement.lang = 'en';
  vm.runInContext("const savedRoute=trip; pet.species='Dog'; trip={from:'Istanbul, Türkiye',to:'Paris, France',date:'2026-11-21'}; render()",context);
  assert.match(content.innerHTML,/Rabies antibody titre test/);
  assert.match(content.innerHTML,/3 months after the sample/);
  assert.match(content.innerHTML,/within 10 days/);
  assert.match(content.innerHTML,/douane\.gouv\.fr/);
  assert.match(content.innerHTML,/By Aug 21, 2026/, 'titre blood sample 3 months before entry');
  vm.runInContext("trip.from='Toronto, Canada'; render()",context);
  assert.doesNotMatch(content.innerHTML,/Rabies antibody titre test/);
  assert.match(content.innerHTML,/EU animal health certificate/);
  vm.runInContext("trip.to='Sydney, Australia'; render()",context);
  assert.match(content.innerHTML,/Preparation checklist/);
  assert.match(content.innerHTML,/Import permit/i);
  vm.runInContext('trip=savedRoute',context);
  vm.runInContext('const existingTrip = trip; trip=null; render()',context);
  assert.match(content.innerHTML, /documentsPlanTrip/);
  assert.equal(typeof node('documentsPlanTrip').listeners.click,'function');
  vm.runInContext('trip=existingTrip',context);
  buttons[0].listeners.click();
  assert.doesNotMatch(content.innerHTML, /dashboardDocumentsHeading/);
  assert.match(content.innerHTML, /Pet profile/);
  const builderCalls = [];
  context.window.PawVagoMembers = { openBuilder(saved){ builderCalls.push(saved); }, closeBuilder(){} };
  buttons[2].listeners.click();
  assert.equal(builderCalls.length, 0, 'a saved trip shows the trip card; the builder opens only on request');
  assert.match(content.innerHTML, /dashboardTripHeading/);
  assert.match(content.innerHTML, /pv-engine/);
  assert.match(content.innerHTML, /Paris.*Madrid/);
  assert.doesNotMatch(content.innerHTML, /Pet profile|Welcome to PawVago/);
  assert.equal(typeof node('newTrip').listeners.click, 'function');
  assert.equal(typeof node('editTrip').listeners.click, 'function');
  vm.runInContext('render()',context);
  assert.doesNotMatch(content.innerHTML, /Pet profile/);
  vm.runInContext('trip=null',context);
  buttons[2].listeners.click();
  assert.match(content.innerHTML, /You have no saved trip yet/);
  assert.match(content.innerHTML, /id="newTrip"/);
  assert.doesNotMatch(content.innerHTML, /id="editTrip"/);
  assert.equal(builderCalls.at(-1), null, 'no saved trip: the builder opens empty');
  vm.runInContext('trip=existingTrip',context);
  vm.runInContext('openTrip(true)',context);
  assert.equal(builderCalls.at(-1).id,'old-trip', 'Change trip opens the builder with the saved trip');
  assert.equal(vm.runInContext('tripEditingId',context),'old-trip');
  vm.runInContext('loadTravelData=async()=>{}; openTrip()',context);
  assert.equal(builderCalls.at(-1), null, 'Plan a new trip opens the builder empty');
  assert.equal(vm.runInContext('tripEditingId',context),null);
  assert.equal(await context.saveTripFromBuilder({from:'Nantes, France',to:'Barcelona, Spain',date:'2027-02-01',fromCode:'FR',toCode:'ES',mode:'rail'}), '');
  assert.equal(writes.at(-1).operation,'insert');
  assert.equal(writes.at(-1).data.origin_country,'France');
  assert.equal(writes.at(-1).data.destination_country,'Spain');
  assert.equal(writes.at(-1).data.transport_mode,'rail');
  assert.match(content.innerHTML, /Nantes.*Barcelona/);
  assert.doesNotMatch(content.innerHTML, /Pet profile/);
  assert.equal(writes.at(-1).data.user_id,'test-user');
  vm.runInContext('openTrip(true)',context);
  assert.equal(await context.saveTripFromBuilder({from:'Nantes, France',to:'Madrid, Spain',date:'2027-02-02',fromCode:'FR',toCode:'ES',mode:'auto'}), '');
  assert.equal(writes.at(-1).operation,'update');
  assert.equal('transport_mode' in writes.at(-1).data, false, 'auto mode is not a saved transport mode');
  vm.runInContext('pet=null; openTrip()',context);
  assert.equal(vm.runInContext('pendingTrip',context),true);
  context.closePet();
  assert.equal(vm.runInContext('pendingTrip',context),false);
  assert.equal(callback.constructor.name,'Function');
  assert.equal(callback('TOKEN_REFRESHED',{user:{id:'test-user'}}),undefined);
  for(const button of buttons) assert.equal(typeof button.listeners.click,'function');
  context.auth('signup');assert.match(node('switchAuth').textContent,/Log in/);
  node('switchAuth').listeners.click();assert.match(node('switchAuth').textContent,/Create account/);
  console.log('PASS: sidebar events, builder: new trip INSERT, edit UPDATE, pet prerequisite, auth callback and mode switch');
}
run().catch(error=>{console.error(error);process.exitCode=1;});
