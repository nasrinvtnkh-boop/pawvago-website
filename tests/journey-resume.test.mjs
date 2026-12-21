import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {journeyStepHandler} from '../lib/journey-step.js';

const source = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const ev = {preventDefault() {}};
const values = {'origin-city':'Paris, France', 'dest-city':'Yerevan, Armenia', from:'FR', to:'AM',
  date:'2027-03-16', species:'dog', breed:'Shih Tzu', weight:'6'};
const account = {id:'member-1',email_confirmed_at:'confirmed'};
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

async function browser(storage = new Map(), initial = null) {
  const elements = new Map(), writes = [], goals = [], steps = [], resends = [];
  let session = initial, notify, pet = null, trip = null, i = 0;
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      id,value:'',dataset:{},style:{},listeners:{},classList:{add(){},remove(){},contains(){return false;},toggle(){}},
      addEventListener(name,fn){this.listeners[name]=fn;},setAttribute(){},removeAttribute(){},after(){},before(){},append(){},
      querySelector(){return null;},querySelectorAll(){return [];},focus(){},scrollIntoView(){},dispatchEvent(){}
    });
    return elements.get(id);
  }
  const route = id => element('pvj-' + id);
  route('form').reset = () => Object.keys(values).forEach(id => route(id).value = '');
  route('form').checkValidity = () => true;
  route('from').options = [{value:'FR'},{value:'AM'}];
  route('form').querySelector = q => q.includes('pvj-mode') ? {value:'air'} : null;
  element('authNotice').after = child => elements.set(child.id, child);
  const client = {
    auth:{
      getSession:async () => ({data:{session}}),
      onAuthStateChange(fn){ notify = fn; },
      signUp:async () => ({data:{user:{id:account.id,email_confirmed_at:null},session:null}}),
      resend:async args => {resends.push(args);return {error:null};},
      signInWithPassword:async () => {
        session = {user:account};
        notify('SIGNED_IN',session);
        return {data:{session,user:account}};
      }
    },
    from(table) {
      let row;
      return {
        select(){return this;}, eq(){return this;}, order(){return this;}, limit(){return this;},
        maybeSingle:async () => ({data:table==='pets'?pet:trip}),
        insert(data){
          writes.push({table,data});
          row = {...data,id:table+'-1'};
          if(table==='pets') pet = row;
          if(table==='trips') trip = row;
          return this;
        },
        single:async () => ({data:row})
      };
    }
  };
  const dom = {
    documentElement:{lang:'en'},getElementById:element,querySelectorAll:()=>[],addEventListener(){},
    createElement(){
      const el=element('created'+(++i));
      el.querySelector = selector => element(el.id + selector);
      return el;
    },
    head:{appendChild(){}},body:{appendChild(){}}
  };
  const window = {
    PAWVAGO_CONFIG:{SUPABASE_URL:'test', SUPABASE_ANON_KEY:'test'},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
    supabase:{createClient:()=>client},scrollTo(){},addEventListener(){},
    rampify:{trackConversion:({label})=>goals.push(label)},
    fetch:async (url,opts) => {if (url.includes('journey-step')) steps.push(JSON.parse(opts.body)); return {ok:false};}
  };
  const ctx=vm.createContext({window,location:{hash:''},Event,Intl,URL,console,Date,document:dom,
    setTimeout:(fn,delay)=>setTimeout(fn,delay).unref(),clearTimeout, MutationObserver:class {observe(){}}
  });
  const run = text => vm.runInContext(text,ctx);
  for (const f of ['route-scope.js','breed-profile.js','travel-engine.js','compliance-engine.js','app.js']) run(source(f));
  run('loadTravelData = async () => {}');
  run(source('members-gate.js'));
  await tick();
  return {ctx, element, run, writes, goals, steps, resends, storage, route, client,
    signOut(){session=null;notify('SIGNED_OUT',null);}};
}

async function startSignup(b) {
  for (const [k,v] of Object.entries(values)) b.route(k).value = v;
  b.ctx.auth('signup');
  b.element('email').value = 'test@example.invalid';
  b.element('password').value = 'fixture-password';
  await Promise.all([b.ctx.submitAuth(ev),b.ctx.submitAuth(ev)]);
  b.ctx.window.PawVagoMembers.sync();
  assert.equal(b.run('user'),null);
  assert.equal(b.element('journey-lab').hidden,false);
  assert.equal(b.element('resendConfirmation').disabled,true);
  assert.match(b.element('authNotice').textContent,/spam/);
  assert.equal(b.writes.length,0);
  assert.deepEqual(b.goals,[]);
  assert.deepEqual(b.steps,[{step:'signup_open'},{step:'signup_requested'}]);
  assert.doesNotMatch(JSON.stringify([...b.storage]), /example.invalid|fixture-password/);
}

test('signup without a session stays public, supports resend, and resumes only on confirmed login', async () => {
  const b = await browser();
  await startSignup(b);
  b.run('resendAfter = 0; offerResend($("email").value, false)');
  const resend = b.element('resendConfirmation');
  await resend.onclick();
  await resend.onclick();
  assert.equal(b.resends.length,1);
  assert.equal(b.resends[0].type,'signup');
  assert.equal(b.resends[0].email,'test@example.invalid');
  b.ctx.closeAuth();
  b.ctx.auth('login');
  await b.ctx.submitAuth(ev);
  await b.ctx.refresh();
  assert.deepEqual(b.goals,['signup_account']);
  assert.equal(b.element('weight').value,'6');
  assert.equal(b.element('breed').value,'Shih Tzu');
  b.element('petName').value = 'Sample';
  await b.ctx.savePet(ev);
  assert.equal(b.writes.length,1);
  for (const [k,v] of Object.entries(values)) assert.equal(String(b.route(k).value),v,k);
  await b.route('form').listeners.submit(ev);
  assert.equal(b.writes.at(-1).table,'trips');
  assert.equal(b.writes.at(-1).data.destination_country,'Armenia');
  assert.equal(b.writes.at(-1).data.travel_date,values.date);
  assert.deepEqual(b.goals,['signup_account','other_trip_created']);
  assert.equal(b.storage.size,0);
  b.signOut();
  assert.equal(b.route('date').value,'');
});

test('confirmation in a new tab uses matching, unexpired data only and never saves automatically', async () => {
  const guest = await browser();
  await startSignup(guest);
  const other = await browser(new Map(guest.storage),{user:{...account,id:'another'}});
  assert.equal(other.run('journeyDraft()'),null);
  assert.deepEqual(other.goals,[]);
  const expired = new Map([...guest.storage].map(([key,v])=>[key,JSON.stringify({...JSON.parse(v),expires:1})]));
  const stale = await browser(expired,{user:account});
  assert.equal(stale.run('journeyDraft()'),null);
  assert.equal(expired.size,0);
  const confirmed = await browser(guest.storage,{user:account});
  assert.equal(confirmed.run('journeyDraft().date'),values.date);
  assert.deepEqual(confirmed.goals,['signup_account']);
  assert.equal(confirmed.writes.length,0);
  const again = await browser(guest.storage,{user:account});
  assert.deepEqual(again.goals,[]);
  again.signOut();
  assert.equal(guest.storage.size,0);
});

test('journey counters reject extra fields, unknown steps, foreign origins and automated traffic', async () => {
  const events=[];
  const fetcher=async (url,opts) => { if(url.endsWith('record_journey_step')) events.push(JSON.parse(opts.body)); return {ok:true,json:async()=>true}; };
  const env={PV_AI_SUPABASE_URL:'mock',PV_AI_SUPABASE_ANON_KEY:'fixture',PV_AI_QUOTA_SECRET:'server-only'};
  const run=async (body,origin='https://www.pawvago.com',agent='Safari') => {
    const res={setHeader(){},status(s){this.s=s;return this;},json(){return this.s;}};
    return journeyStepHandler({method:'POST',headers:{origin,'user-agent':agent},body},res,env,fetcher);
  };
  assert.equal(await run({step:'results_shown',email:'test'}),400);
  assert.equal(await run({step:'other'}),400);
  assert.equal(await run({step:'signup_open'},'https://example.invalid'),403);
  assert.equal(await run({step:'signup_open'},undefined,'Googlebot'),202);
  assert.equal(await run({step:'signup_open'}),200);
  assert.deepEqual(events,[{p_secret:'server-only',p_step:'signup_open'}]);
});
