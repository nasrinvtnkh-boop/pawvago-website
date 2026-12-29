const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const snapshot = require('../data/pet-policy-snapshot.json');

const MOCCAE = 'https://www.moccae.gov.ae/en/services/import-permit-pets';
const USDA = 'https://www.aphis.usda.gov/pet-travel/us-to-another-country-export/pet-travel-us-united-arab-emirates';
const NY = { city: 'New York, United States', country: 'United States', code: 'US' };
const AUH = { city: 'Abu Dhabi, United Arab Emirates', country: 'United Arab Emirates', code: 'AE' };
const STATUS = { en: 'Needs confirmation', fr: 'À confirmer', fa: 'نیازمند تأیید' };

// Synthetic route answer: Etihad and Lufthansa count as flying the route. No live flight search in tests.
const airlines = ['EY', 'LH'].map(iata => ({ iata, name: iata, direct: true, connecting: false, itineraries: [] }));
async function open(browser, lang, width = 390, routeAirlines = airlines) {
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  await page.addInitScript(l => localStorage.setItem('pawvago-language', l), lang);
  // Nothing leaves the test server: no database, tracker or live flight request.
  await page.route(url => url.hostname !== '127.0.0.1', route => /supabase/.test(route.request().url())
    ? route.fulfill({ json: [] }) : route.abort());
  await page.route('**/api/**', route => route.request().url().includes('/api/flight-routes')
    ? route.fulfill({ json: { status: 'verified', source: 'Test', checked_at: '2026-12-24T00:00:00Z', airlines: routeAirlines } })
    : route.fulfill({ json: { results: [] } }));
  await page.goto('/');
  await page.waitForFunction(() => window.PawVagoMembers && document.querySelector('#pvj-from')?.options.length > 10);
  return page;
}
async function plan(page, from, to, placement = 'auto', animal = {species:'cat',breed:'Siamese',weight:'4'}) {
  await page.evaluate(([a, b, where, pet]) => {
    const set = (id, value) => { document.getElementById(id).value = value; };
    set('pvj-origin-city', a.city); set('pvj-from', a.code);
    set('pvj-dest-city', b.city); set('pvj-to', b.code);
    set('pvj-date', '2027-05-10'); set('pvj-species', pet.species); set('pvj-breed', pet.breed); set('pvj-weight', pet.weight);
    document.querySelector('input[name="pvj-mode"][value="air"]').checked = true;
    document.querySelector(`input[name="pvj-placement"][value="${where}"]`).checked = true;
    const form = document.getElementById('pvj-from').form;
    form.dispatchEvent(new Event('pawvago:restore'));
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }, [from, to, placement, animal]);
  await expect(page.locator('#pvj-air-box .pvj-match-card').first()).toBeAttached();
}
const overflow = page => page.locator('html').evaluate(el => el.scrollWidth - el.clientWidth);

for (const lang of ['en', 'fr', 'fa']) {
  test(`${lang}: planner warns from the USA to the UAE and keeps Etihad refused on the return`, async ({ browser }) => {
    const page = await open(browser, lang);
    try {
      await plan(page, NY, AUH);
      const warning = page.locator('#pvj-results > .pv-route-advisory');
      await expect(warning).toHaveCount(1);
      await expect(warning).toBeVisible();
      await expect(warning).toContainText(STATUS[lang]);
      await expect(warning).toContainText('manifested cargo');
      await expect(warning.locator(`a[href="${MOCCAE}"]`)).toBeVisible();
      await expect(warning.locator(`a[href="${USDA}"]`)).toBeVisible();
      for (const link of await warning.locator('a').all()) expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
      const label = await warning.locator('.pv-advisory-status').evaluate(el => { const s = getComputedStyle(el); return [s.color, s.backgroundColor]; });
      expect(label).toEqual(['rgb(20, 38, 61)', 'rgb(242, 196, 107)']);
      expect(await page.evaluate(() => document.getElementById('pvj-results').firstElementChild.className)).toBe('pv-route-advisory');
      // The planner's own document checklist repeats it with both links.
      await expect(page.locator('.pvj-docs .pv-route-advisory a')).toHaveCount(2);
      const etihad = page.locator('.pvj-match-card[data-airline="EY"]');
      await expect(etihad).toHaveClass(/pvj-match-review/);
      await expect(etihad.locator('.pvj-match-card-tag')).toContainText(STATUS[lang]);
      await expect(etihad.locator('.pvj-match-advisory')).toBeVisible();
      await expect(page.locator('.pvj-match-potential')).toHaveCount(0);
      expect(await overflow(page)).toBeLessThanOrEqual(1);
      await warning.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `qa-dash-us-ae-planner-${lang}.png`, animations: 'disabled' });
      await etihad.screenshot({ path: `qa-dash-us-ae-etihad-${lang}.png`, animations: 'disabled' });
      await page.locator('.pvj-docs').screenshot({ path: `qa-dash-us-ae-docs-${lang}.png`, animations: 'disabled' });

      await plan(page, AUH, NY, 'cabin');
      await expect(page.locator('.pv-route-advisory')).toHaveCount(0);
      await expect(page.locator('.pvj-match-advisory')).toHaveCount(0);
      await expect(page.locator('.pvj-match-blocked-list .pvj-match-card[data-airline="EY"]')).toHaveCount(1);
    } finally { await page.close(); }
  });

  test(`${lang}: trip checklist shows the same warning outbound only`, async ({ browser }) => {
    const page = await open(browser, lang);
    try {
      const save = (from, to) => page.evaluate(async ([a, b]) => {
        user = { id: 'test-member' }; pet = { id: 'p1', name: 'Titi', species: 'cat', breed: 'Siamese', weight_kg: 4 };
        trip = { id: 't-' + a.code, from: a.city, to: b.city, origin_country: a.country, destination_country: b.country, date: '2027-05-10', transport_mode: 'air' };
        await loadTravelData();
        dashboardAction('dashboard');
      }, [from, to]);
      await save(NY, AUH);
      const warning = page.locator('#pvChecklist .pv-route-advisory');
      await expect(warning).toBeVisible();
      await expect(warning).toContainText(STATUS[lang]);
      await expect(warning.locator(`a[href="${MOCCAE}"]`)).toBeVisible();
      await expect(warning.locator(`a[href="${USDA}"]`)).toBeVisible();
      await expect(page.locator('#pvChecklist .pv-check-confirm')).toHaveCount(2);
      await expect(page.locator('#pvDocsCard .pv-route-advisory')).toHaveCount(1);
      expect(await overflow(page)).toBeLessThanOrEqual(1);
      await warning.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `qa-dash-us-ae-checklist-${lang}.png`, animations: 'disabled' });

      await save(AUH, NY);
      await expect(page.locator('#pvChecklist .pv-check-item').first()).toBeVisible();
      await expect(page.locator('#pvChecklist .pv-route-advisory, #pvDocsCard .pv-route-advisory')).toHaveCount(0);
    } finally { await page.close(); }
  });
}

test('the warning follows a language change', async ({ browser }) => {
  const page = await open(browser, 'en');
  try {
    await plan(page, NY, AUH);
    const warning = page.locator('#pvj-results > .pv-route-advisory');
    await expect(warning).toContainText(STATUS.en);
    await page.evaluate(() => {
      const picker = document.getElementById('pvLanguage');
      picker.value = 'es'; // French has its own page (/fr/)
      picker.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(warning).toContainText('Pendiente de confirmación');
    await expect(warning).toContainText('permiso de importación');
    await expect(page.locator('.pvj-match-card[data-airline="EY"] .pvj-match-advisory')).toContainText('Aceptación no confirmada');
  } finally { await page.close(); }
});

for (const lang of ['en', 'fr']) {
  test(`${lang}: the airline checker page warns outbound and lists no accepted airline`, async ({ browser, baseURL }) => {
    const source = readFileSync(join(__dirname, '../api/airline-page.js'), 'utf8');
    const { toolPage } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    try {
      await page.route('**/*', route => {
        const u = new URL(route.request().url());
        if (u.origin !== baseURL) return route.abort();
        return u.pathname === '/check-tool' ? route.fulfill({ contentType: 'text/html', body: toolPage(snapshot, lang) }) : route.continue();
      });
      await page.goto(baseURL + '/check-tool');
      const form = page.locator('#pvt-form');
      await expect(form).toBeVisible();
      const check = async (from, to) => {
        await page.evaluate(([a, b]) => {
          const f = document.getElementById('pvt-form');
          f.elements.from.value = a; f.elements.to.value = b; f.elements.species.value = 'cat';
          f.elements.breed.value = 'Siamese'; f.elements.petKg.value = '4'; f.elements.cabinKg.value = '1';
          f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        }, [from, to]);
        await expect(page.locator('#pvt-results .pvt-card').first()).toBeAttached();
      };
      await check('US', 'AE');
      await expect(page.locator(`#pvt-results [role="note"] a[href="${MOCCAE}"]`)).toBeVisible();
      await expect(page.locator(`#pvt-results [role="note"] a[href="${USDA}"]`)).toBeVisible();
      await expect(page.locator('#pvt-results')).not.toContainText(lang === 'fr' ? 'Passe le premier tri' : 'Passes the first screen');
      expect(await overflow(page)).toBeLessThanOrEqual(1);
      await check('AE', 'US');
      await expect(page.locator('#pvt-results [role="note"]')).toHaveCount(0);
    } finally { await page.close(); }
  });
}


const LHR = { city:'London, United Kingdom', country:'United Kingdom', code:'GB' };
const AMS = { city:'Amsterdam, Netherlands', country:'Netherlands', code:'NL' };
const PAR = { city:'Paris, France', country:'France', code:'FR' };
const transavia = ['HV','TO','KL'].map(iata=>({iata,name:iata,direct:true,connecting:false,itineraries:[]}));
for (const lang of ['en','fr','fa']) {
  test(`${lang}: Transavia is excluded from both UK directions, not mainland Europe`, async ({browser})=>{
    const page=await open(browser,lang,390,transavia);
    try {
      for(const [from,to] of [[LHR,AMS],[AMS,LHR]]) {
        await plan(page,from,to);
        for(const id of ['HV','TO']) await expect(page.locator(`.pvj-match-card[data-airline="${id}"]`)).toHaveClass(/pvj-match-blocked/);
      }
      await plan(page,AMS,PAR);
      for(const id of ['HV','TO']) {
        await expect(page.locator(`.pvj-match-card[data-airline="${id}"]`)).toBeAttached();
        await expect(page.locator(`.pvj-match-card[data-airline="${id}"]`)).not.toHaveClass(/pvj-match-blocked/);
      }
      expect(await overflow(page)).toBeLessThanOrEqual(1);
    } finally {await page.close();}
  });
}


const ROM = {city:'Rome, Italy',country:'Italy',code:'IT'};
const MIL = {city:'Milan, Italy',country:'Italy',code:'IT'};
const itaRoutes = [{iata:'AZ',name:'ITA Airways',direct:true,connecting:false,itineraries:[]}];
for(const lang of ['en','fr','fa']){
  test(`${lang}: ITA hold breed exclusion and domestic-only cabin weight on mobile`,async({browser})=>{
    const page=await open(browser,lang,390,itaRoutes);
    const card=page.locator('.pvj-match-card[data-airline="AZ"]');
    try{
      await plan(page,NY,ROM,'hold',{species:'dog',breed:'Maltese',weight:'4'});
      await expect(card).toHaveClass(/pvj-match-blocked/);
      await plan(page,NY,ROM,'hold',{species:'dog',breed:'Labrador',weight:'4'});
      await expect(card).not.toHaveClass(/pvj-match-blocked/);
      await plan(page,NY,ROM,'cabin',{species:'dog',breed:'Maltese',weight:'9'});
      await expect(card).toHaveClass(/pvj-match-blocked/);
      await plan(page,MIL,ROM,'cabin',{species:'dog',breed:'Maltese',weight:'9'});
      await expect(card).not.toHaveClass(/pvj-match-blocked/);
      expect(await overflow(page)).toBeLessThanOrEqual(1);
    }finally{await page.close();}
  });
}

for (const [lang,width] of [['fr',390],['en',1440]]) {
  test(`${lang}: empty result card collapses and real route results reopen it`, async ({ browser }) => {
    const page = await open(browser, lang, width);
    try {
      await page.locator('.tb-swap').click(); // full form: every field on one screen
      await expect(page.locator('#journey-lab .pvj-journey-side')).toBeHidden();
      await expect(page.locator('#pvj-form')).toBeVisible();
      await expect(page.locator('#pvj-results .pvj-idle-placeholder')).toHaveCount(1);
      await plan(page, NY, AUH);
      await expect(page.locator('#journey-lab .pvj-journey-side')).toBeVisible();
      await expect(page.locator('#pvj-results > .pv-route-advisory')).toBeVisible();
      await expect(page.locator('#pvj-results .pv-save-trip')).toBeVisible();
      await page.locator('#pvj-weight').fill('');
      await expect(page.locator('#journey-lab .pvj-journey-side')).toBeHidden();
    } finally { await page.close(); }
  });
}
