const { test, expect } = require('@playwright/test');
const snapshot = require('../data/pet-policy-snapshot.json');

for (const lang of ['en', 'fr']) test(`${lang}: mobile public links work without JavaScript`, async ({ browser, baseURL }) => {
  const fr = lang === 'fr', home = fr ? '/fr/' : '/';
  const carrier = fr ? '/fr/taille-sac-animal-avion' : '/airline-pet-carrier-size';
  const { carrierPage } = await import('../api/airline-page.js');
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
  try {
    await page.route('**/*', route => {
      const u = new URL(route.request().url());
      if (u.origin !== baseURL) return route.abort();
      if (u.pathname === carrier) return route.fulfill({ contentType: 'text/html', body: carrierPage(snapshot, lang) });
      return route.continue();
    });
    await page.goto(baseURL + home);
    const link = page.locator(`.pvj-explorer-jumps a[href="${carrier}"]`);
    await expect(link).toBeVisible();
    await link.click();
    await expect(page).toHaveURL(baseURL + carrier);
    const primary = page.locator(`a.pva-cta[href="${home}#journey-lab"]`).first();
    await expect(primary).toBeVisible();
    expect(await page.locator('html').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await primary.click();
    await expect(page).toHaveURL(baseURL + home + '#journey-lab');
    await expect(page.locator('#journey-lab')).toBeVisible();
  } finally { await page.close(); }
});
