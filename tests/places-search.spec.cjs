const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const read = file => readFileSync(join(__dirname, '..', file));
const sample = [
  { id: 1, name: 'Café Hund', district: 'Neubau', address: 'Burggasse 42', species: ['dog'] },
  { id: 2, name: 'Katz', district: 'Landstraße', address: 'Hauptstraße 16', species: ['cat'] }
].map(p => ({ ...p, category: 'pet_shop', plan: 'free', slug: 'shop-' + p.id, latitude: 48.21, longitude: 16.37 + p.id / 100 }));

async function directory(page, hl) {
  const { default: handler } = await import('data:text/javascript;base64,' + read('api/places-page.js').toString('base64'));
  let html;
  const original = global.fetch;
  try {
    global.fetch = async () => ({ ok: true, json: async () => structuredClone(sample) });
    await handler({ method: 'GET', query: { city: 'vienna', category: 'pet_shop', ...(hl ? { hl } : {}) } },
      { setHeader() {}, status(n) { expect(n).toBe(200); return this; }, send(s) { html = s; } });
  } finally { global.fetch = original; }
  await page.route('**/*', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/check') return route.fulfill({ contentType: 'text/html', body: html });
    if (path === '/places.js' || path === '/places.css') return route.fulfill({ path: join(__dirname, '..', path.slice(1)) });
    return route.abort();
  });
  await page.goto('/check');
}

test('directory search combines text and species, synchronizes map markers and preserves the URL', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  // Keep the test independent of map tiles, third-party scripts and real businesses.
  await page.addInitScript(() => {
    const layers = window.visiblePins = new Set();
    window.L = {
      map: () => ({ setView() { return this; }, fitBounds() {}, invalidateSize() {}, hasLayer: m => layers.has(m) }),
      latLngBounds: p => p, tileLayer: () => ({ addTo() {} }),
      circleMarker: p => ({ bindPopup() {}, openPopup() {}, addTo() { layers.add(this); }, remove() { layers.delete(this); }, getLatLng: () => p })
    };
  });
  await directory(page);
  const input = page.locator('#pvp-search');
  const check = async n => {
    await expect(page.locator('#pvp-count')).toHaveText(String(n));
    await expect(page.locator('.pvp-card:not([hidden])')).toHaveCount(n);
    expect(await page.evaluate(() => window.visiblePins.size)).toBe(n);
  };
  await check(2);
  await input.fill('16 HAUPTSTRASSE');
  await check(1);
  await page.locator('.pvp-chip[data-species="dog"]').click();
  await check(0);
  await expect(page.locator('.pvp-empty-filter')).toBeVisible();
  await input.fill('cafe neubau');
  await check(1);
  await page.locator('button[data-view="list"]').click();
  await expect(page.locator('.pvp-card:visible strong')).toHaveText('Café Hund');
  await input.clear();
  await page.locator('.pvp-chip[data-species=""]').click();
  await check(2);
  await page.locator('button[data-view="map"]').click();
  await expect(page.locator('#pvp-map')).toBeVisible();
  expect(new URL(page.url()).search).toBe('');
});

for (const javaScriptEnabled of [true, false]) {
  test('narrow RTL list works without map scripts, JavaScript ' + javaScriptEnabled, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, javaScriptEnabled, viewport: { width: 320, height: 720 } });
    try {
      await directory(page, 'fa');
      await expect(page.locator('.pvp-view')).toBeHidden();
      await expect(page.locator('.pvp-card:visible')).toHaveCount(2);
      if (javaScriptEnabled) {
        await page.locator('#pvp-search').fill('۴۲');
        await expect(page.locator('.pvp-card:visible strong')).toHaveText('Café Hund');
      } else await expect(page.locator('#pvp-search')).toBeHidden();
      expect(await page.locator('html').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    } finally { await page.close(); }
  });
}
