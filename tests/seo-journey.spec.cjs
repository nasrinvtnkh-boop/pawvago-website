const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const snapshot = require('../data/pet-policy-snapshot.json');
const source = readFileSync(join(__dirname, '../api/airline-page.js'), 'utf8');

for (const id of ['GQ', 'QP', 'BF', 'SS']) for (const lang of ['en', 'fr']) {
  test(`${id} ${lang} booking links work on a narrow phone without JavaScript`, async ({ browser, baseURL }) => {
    const { airlinePage } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
    const carrier = snapshot.airlines.find(a => a.id === id);
    const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 720 } });
    try {
      await page.route('**/*', route => {
        const u = new URL(route.request().url());
        if (u.origin !== baseURL) return route.abort();
        if (u.pathname === '/check-render') {
          return route.fulfill({ contentType: 'text/html', body: airlinePage(carrier, snapshot, lang) });
        }
        return route.continue();
      });
      await page.goto(baseURL + '/check-render');
      if (id === 'SS' || id === 'BF') {
        const links = page.locator('#pet-forms a');
        await expect(links).toHaveCount(id === 'SS' ? 1 : 2);
        for (const link of await links.all()) {
          await expect(link).toBeVisible();
          const url = new URL(await link.getAttribute('href'));
          expect(url.origin).toBe(new URL(carrier.source).origin);
          expect(url.pathname).toMatch(/\.pdf$/);
        }
      } else {
        const action = page.locator('#pet-request .pva-cta');
        await expect(action).toBeVisible();
        await expect(action).toHaveAttribute('href', carrier.pet_request_urls[lang] || carrier.pet_request_urls.en);
        await expect(action).toHaveCSS('color', 'rgb(255, 255, 255)');
        await expect(action).toHaveCSS('background-color', 'rgb(31, 111, 120)');
      }
      await expect(page.locator('a[href*="#journey-lab"]')).toHaveAttribute('href', `${lang === 'fr' ? '/fr/' : '/'}#journey-lab?airline=${id}`);
      expect(await page.locator('html').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    } finally { await page.close(); }
  });
}

test('guide and airline links open the planner with the arrival city or the airline already filled in', async ({ page }) => {
  await page.route('**/api/**', route => route.fulfill({ json: { results: [] } }));
  await page.route('**/*.supabase.co/**', route => route.abort());
  await page.goto('/fr/#journey-lab?place=dubai');
  await expect(page.locator('#pvj-dest-city')).toHaveValue('Dubai, United Arab Emirates');
  await expect(page.locator('#pvj-to')).toHaveValue('AE');
  await expect(page.locator('#journey-lab')).toBeInViewport();
  await page.goto('about:blank');
  await page.goto('/#journey-lab?airline=AF');
  await expect(page.locator('#pvj-airline-name')).toHaveValue('Air France');
  await expect(page.locator('#pvj-dest-city')).toHaveValue('');
});

test('home page leads to the size checker and the country guides', async ({ page }) => {
  await page.goto('/');
  const links = page.locator('.pv-top-nav a');
  await expect(links.filter({ hasText: 'Compare pet carrier sizes' })).toHaveAttribute('href', '/airline-pet-carrier-size');
  await expect(links.filter({ hasText: 'Pet travel guides by country' })).toHaveAttribute('href', '/guides');
});

for(const [id,lang] of [['BF','fr'],['SS','fr'],['GQ','en']]){
  test(`${id} priority search landing leads directly to preselected planner on mobile`,async({browser,baseURL})=>{
    const {airlinePage}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
    const carrier=snapshot.airlines.find(a=>a.id===id);
    const page=await browser.newPage({viewport:{width:390,height:844}});
    try{
      await page.route('**/*',route=>{
        const u=new URL(route.request().url());
        if(u.origin!==baseURL)return route.abort();
        if(u.pathname==='/priority-search')return route.fulfill({contentType:'text/html',body:airlinePage(carrier,snapshot,lang)});
        if(u.pathname.startsWith('/api/'))return route.fulfill({json:{results:[]}});
        return route.continue();
      });
      await page.goto(baseURL+'/priority-search');
      const cta=page.locator('a[href*="#journey-lab"]');
      await expect(cta).toBeVisible();
      expect(await cta.evaluate(a=>Boolean(a.compareDocumentPosition(document.querySelector('.pva-facts')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
      await cta.click();
      await expect(page.locator('#pvj-airline-name')).toHaveValue(carrier.name);
      await expect(page.locator('#journey-lab')).toBeInViewport();
    }finally{await page.close();}
  });
}
