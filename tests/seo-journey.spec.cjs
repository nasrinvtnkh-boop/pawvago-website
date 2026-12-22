const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const snapshot = require('../data/pet-policy-snapshot.json');
const source = readFileSync(join(__dirname, '../api/airline-page.js'), 'utf8');

for (const id of ['GQ', 'QP']) for (const lang of ['en', 'fr']) {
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
      const action = page.locator('#pet-request .pva-cta');
      await expect(action).toBeVisible();
      await expect(action).toHaveAttribute('href', carrier.pet_request_urls[lang] || carrier.pet_request_urls.en);
      await expect(action).toHaveCSS('color', 'rgb(255, 255, 255)');
      await expect(action).toHaveCSS('background-color', 'rgb(31, 111, 120)');
      await expect(page.locator('a[href$="#journey-lab"]')).toHaveAttribute('href', lang === 'fr' ? '/fr/#journey-lab' : '/#journey-lab');
      expect(await page.locator('html').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    } finally { await page.close(); }
  });
}
