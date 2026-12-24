// USA -> UAE: MOCCAE and USDA disagree (90 or 30 days for the permit, cargo rule), so nothing on that route
// may be shown as accepted. Etihad still refuses pets on flights TO the USA. Other routes stay as they were.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';

const require = createRequire(import.meta.url);
const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const P = JSON.parse(read('data/pet-policy-snapshot.json'));
const C = require('../compliance-engine.js');
const K = require('../trip-checklist.js');
const sandbox = vm.createContext({window: {}, Intl});
vm.runInContext(read('airline-matcher.js'), sandbox);
const M = sandbox.window.PawVagoAirMatcher;

const MOCCAE = 'https://www.moccae.gov.ae/en/services/import-permit-pets';
const USDA = 'https://www.aphis.usda.gov/pet-travel/us-to-another-country-export/pet-travel-us-united-arab-emirates';
const LANGS = ['en', 'fr', 'es', 'de', 'tr', 'ar', 'zh', 'hi', 'fa'];
const codes = P.countries.map(c => c.code);
const etihad = P.airlines.find(a => a.id === 'EY');
const pet = {petKg: 5, species: 'cat', breed: 'Siamese', snub: false, placement: 'auto', autoCarrier: true};
const screen = (from, to, more = {}, airlines = P.airlines) =>
  M.evaluate(airlines, {...pet, from, to, advisories: C.advisories(P, from, to), ...more});
const one = (from, to, more) => screen(from, to, more, [etihad]).entries[0];
const documents = (from, to, species = 'cat') => C.requirements({from, to, species, date: '2027-05-10'}, P, {today: '2026-12-24'});

test('the advisory exists for the USA to the UAE only, in every site language, with both official sources', () => {
  const found = [];
  for (const from of codes) for (const to of codes) if (C.advisories(P, from, to).length) found.push(from + '-' + to);
  assert.deepEqual(found, ['US-AE']);
  const [a] = C.advisories(P, 'US', 'AE');
  assert.equal(a.status, 'needs_confirmation');
  assert.deepEqual(a.sources.map(s => s.url), [MOCCAE, USDA]);
  for (const lang of LANGS) {
    for (const key of ['title', 'text', 'airline_reason']) assert.ok(a[key][lang]?.length > 10, key + ' ' + lang);
    assert.match(a.text[lang], /90|۹۰/, lang);
    assert.match(a.text[lang], /30|۳۰/, lang);
    assert.match(a.text[lang], /manifested cargo/, lang);
  }
});

test('outbound: Etihad from the USA to the UAE needs confirmation, never a match', () => {
  for (const breed of ['', 'Siamese']) for (const placement of ['cabin', 'auto', 'hold']) {
    const r = one('US', 'AE', {breed, placement});
    assert.equal(r.cabin.kind, 'review');
    assert.notEqual(r.best.kind, 'potential');
    assert.match(r.best.reasons[0], /^Not a confirmed acceptance/);
  }
  // Even without the advisory data the exception alone never becomes an acceptance.
  assert.equal(one('US', 'AE', {advisories: []}).cabin.kind, 'review');
  // Etihad's own limits still reject.
  assert.equal(one('US', 'AE', {petKg: 9}).cabin.kind, 'blocked');
});

test('return: Etihad keeps refusing cabin pets to the USA', () => {
  assert.equal(one('AE', 'US').cabin.kind, 'blocked');
  assert.match(one('AE', 'US').cabin.reasons[0], /excludes this country pair/);
  assert.equal(C.advisories(P, 'AE', 'US').length, 0);
});

test('Etihad stays blocked on every other U.S. route', () => {
  for (const code of codes.filter(c => c !== 'US')) {
    assert.equal(one(code, 'US').cabin.kind, 'blocked', code + '-US');
    if (code !== 'AE') assert.equal(one('US', code).cabin.kind, 'blocked', 'US-' + code);
  }
});

test('no airline is shown as accepted from the USA to the UAE; rejections stay rejections', () => {
  const before = screen('US', 'AE', {advisories: []}), after = screen('US', 'AE');
  assert.ok(before.groups.potential.length > 0);
  assert.equal(after.groups.potential.length, 0);
  assert.equal(after.entries.length, before.entries.length);
  const kinds = r => new Map(r.entries.map(e => [e.airline.id, e]));
  const b = kinds(before), a = kinds(after);
  for (const [id, entry] of b) for (const mode of ['cabin', 'hold']) {
    const now = a.get(id)[mode].kind, was = entry[mode].kind;
    assert.equal(now, was === 'potential' ? 'review' : was, id + ' ' + mode);
  }
});

test('other routes to and from the UAE and the USA are not touched', () => {
  for (const [from, to] of [['FR', 'AE'], ['AE', 'FR'], ['CA', 'AE'], ['AE', 'US'], ['US', 'SA'], ['US', 'FR'], ['FR', 'US']]) {
    const r = screen(from, to);
    assert.ok(r.groups.potential.length > 0, from + '-' + to);
    assert.ok(r.entries.every(e => !e.best.advisory), from + '-' + to);
    assert.deepEqual(documents(from, to).advisories, [], from + '-' + to);
  }
});

test('documents: permit and arrival items ask for confirmation from the USA only, with stable item ids', () => {
  const us = documents('US', 'AE'), fr = documents('FR', 'AE');
  assert.deepEqual(us.items.map(i => i.id), fr.items.map(i => i.id));
  assert.deepEqual(us.items.filter(i => i.verification === 'needs_confirmation').map(i => i.id), ['entry-1', 'entry-5']);
  assert.match(us.items[0].title.en, /MOCCAE says 90 days from issue, USDA says 30 days/);
  assert.match(us.items[0].title.fa, /نیازمند تأیید/);
  assert.match(us.items[4].title.en, /USDA says manifested cargo/);
  assert.match(fr.items[0].title.en, /valid for 90 days from issue/);
  assert.doesNotMatch(fr.items.map(i => i.title.en).join(' '), /USDA/);
  assert.ok(us.sources.includes(MOCCAE) && us.sources.includes(USDA));
});

test('checklist: warning with both links from the USA to the UAE, nothing on the way back', () => {
  const draw = (from, to, lang) => {
    globalThis.document = {documentElement: {lang}};
    try {
      const compliance = documents(from, to), box = {};
      K.render(box, {items: K.build({mode: 'air', compliance}), done: new Set(), advisories: compliance.advisories});
      return box.innerHTML;
    } finally { delete globalThis.document; }
  };
  for (const lang of LANGS) {
    const html = draw('US', 'AE', lang);
    assert.equal(html.match(/class="pv-route-advisory"/g).length, 1, lang);
    assert.ok(html.includes('href="' + USDA + '"'), lang);
    assert.match(html, lang === 'ar' ? /href="https:\/\/www\.moccae\.gov\.ae\/ar\/services\/import-permit-pets"/ : /href="https:\/\/www\.moccae\.gov\.ae\/en\/services\/import-permit-pets"/);
    assert.match(html, /rel="noopener noreferrer"/);
    assert.equal(html.match(/pv-check-confirm/g).length, 2, lang);
  }
  assert.match(draw('US', 'AE', 'fa'), /نیازمند تأیید/);
  for (const [from, to] of [['AE', 'US'], ['FR', 'AE'], ['FR', 'DE']])
    assert.doesNotMatch(draw(from, to, 'en'), /pv-route-advisory|pv-check-confirm/, from + '-' + to);
});

test('dashboard cabin cards: outbound asks for confirmation, return stays refused', async () => {
  const client = {from() { return {select() { return this; }, eq() { return this; }, limit() { return this; }, then(done) { return Promise.resolve({data: []}).then(done); }}; }};
  const context = vm.createContext({console, Date, URL, URLSearchParams, Intl, setTimeout, localStorage: {getItem() { return null; }},
    window: {PAWVAGO_CONFIG: {SUPABASE_URL: 'test', SUPABASE_ANON_KEY: 'test'}, supabase: {createClient: () => client}},
    document: {documentElement: {lang: 'en'}, getElementById() { return null; }},
    // Synthetic route answer: every reviewed airline counts as flying the route.
    fetch: async url => ({ok: true, json: async () => String(url).includes('/api/flight-routes')
      ? {status: 'verified', checked_at: '2026-12-24T00:00:00Z', airlines: P.airlines.map(a => ({iata: a.id, name: a.name, direct: true, connecting: false, itineraries: []}))} : P})});
  context.window.PawVagoBreeds = require('../breed-profile.js');
  context.window.fetch = context.fetch;
  for (const file of ['route-scope.js', 'travel-engine.js', 'compliance-engine.js']) vm.runInContext(read(file), context);
  const app = read('app.js');
  vm.runInContext(app.slice(0, app.lastIndexOf('\nensureStyles();')), context);
  const run = code => vm.runInContext(code, context);
  const go = async (from, fromCountry, to, toCountry) => {
    run(`user={id:'u'};pet={id:'p',name:'Titi',species:'Cat',breed:'Siamese',weight_kg:4};
      cabinCarrier={kg:1,length:38,width:23,height:19,type:'soft',comfortable:true};cabinAircraft.set('EY','0');
      trip={from:'${from}',to:'${to}',origin_country:'${fromCountry}',destination_country:'${toCountry}',date:'2027-05-10',transport_mode:'air'}`);
    await context.loadTravelData();
    return run('airlineData.map(a=>({a,rule:getActiveRule(a)})).map(({a,rule})=>({id:a.id,r:airlineResult(a,rule),html:renderCabinAirline(a,rule,airlineResult(a,rule))}))');
  };
  const out = await go('New York', 'United States', 'Abu Dhabi', 'United Arab Emirates');
  const ey = out.find(x => x.id === 'EY');
  assert.equal(ey.r.status, 'Check');
  assert.match(ey.html, /Needs confirmation/);
  assert.match(ey.html, /Not a confirmed acceptance/);
  assert.ok(out.every(x => x.r.status !== 'Compatible'));
  assert.equal(run("renderRouteAdvisory('full')").includes(USDA), true);

  const back = await go('Abu Dhabi', 'United Arab Emirates', 'New York', 'United States');
  assert.equal(back.find(x => x.id === 'EY').r.status, 'Not compatible');
  assert.ok(back.some(x => x.r.status === 'Compatible'));
  assert.equal(run("renderRouteAdvisory('full')"), '');
});
