const { test, expect } = require('@playwright/test');
const flights = [{ iata: 'TK', name: 'Turkish Airlines', direct: true, connecting: false, itineraries: [] }];
async function open(browser, lang, width, options = {}) {
  const page = await browser.newPage({ viewport: { width, height: 844 }, reducedMotion: 'reduce', ...options });
  page.problems = [];
  page.on('pageerror', e => page.problems.push(String(e)));
  await page.addInitScript(l => { if (!localStorage.getItem('pawvago-language')) localStorage.setItem('pawvago-language', l); }, lang);
  await page.route(u => u.hostname !== '127.0.0.1', r => /supabase/.test(r.request().url()) ? r.fulfill({ json: [] }) : r.abort());
  await page.route('**/api/**', r => r.fulfill({ json: r.request().url().includes('/api/flight-routes') ? { status: 'verified', source: 'Test', checked_at: '2026-12-24T00:00:00Z', airlines: flights } : { results: [] } }));
  await page.goto(lang === 'fr' ? '/fr/#journey-lab' : '/#journey-lab');
  await page.waitForFunction(() => window.PawVagoTripBuilder && document.querySelector('#pvj-from')?.options.length > 10);
  return page;
}
const step = page => page.evaluate(() => window.PawVagoTripBuilder.step);
const overflow = page => page.locator('html').evaluate(e => e.scrollWidth - e.clientWidth);
async function route(page) {
  for (const [id, city, code] of [['origin-city', 'Paris', 'FR'], ['dest-city', 'Istanbul', 'TR']]) {
    await page.locator('#pvj-' + id).fill(city); await page.locator('#pvj-' + id).press('Tab');
    await expect(page.locator(id === 'origin-city' ? '#pvj-from' : '#pvj-to')).toHaveValue(code);
  }
  await page.locator('#pvj-date').fill('2027-03-16');
}

for (const [lang, width] of [['en', 1366], ['fr', 390], ['fa', 360]]) {
  test(`${lang} ${width}px: four steps lead to the real results`, async ({ browser }) => {
    const page = await open(browser, lang, width);
    try {
      await expect(page.locator('#pvj-origin-city')).toBeVisible();
      await expect(page.locator('#pvj-weight')).toBeHidden();
      await page.locator('.tb-next').click(); // nothing filled in: the step stays open
      expect(await step(page)).toBe(1);
      await route(page); await page.locator('.tb-next').click();
      expect(await step(page)).toBe(2);
      await page.locator('#pvj-species').selectOption('dog');
      await page.locator('#pvj-breed').fill('Shih Tzu');
      await page.locator('#pvj-weight').fill('6'); await expect(page.locator('.tb-fit')).toBeVisible();
      await expect(page.locator('#journey-lab .pvj-journey-side')).toBeHidden();
      await page.locator('#pvj-weight').press('Enter'); // Enter continues instead of submitting
      expect(await step(page)).toBe(3);
      await page.locator('.pvj-placement label').nth(2).click();
      await expect(page.locator('input[name="pvj-placement"][value="hold"]')).toBeChecked();
      await expect(page.locator('.tb-alert')).toBeVisible(); // flat-faced breed in the hold
      await page.locator('.pvj-placement label').nth(1).click();
      await expect(page.locator('.tb-alert')).toBeHidden();
      expect(await overflow(page)).toBeLessThanOrEqual(1);
      await page.locator('.tb-next').click();
      expect(await step(page)).toBe(4);
      await expect(page.locator('.tb-sum')).toContainText('Istanbul');
      await expect(page.locator('#pvj-results .pv-save-trip')).toBeVisible();
      await expect(page.locator('#pvj-air-box .pvj-match-card').first()).toBeAttached();
      await page.locator('.tb-steps button').first().click();
      await expect(page.locator('#pvj-origin-city')).toHaveValue('Paris, France');
      expect(await overflow(page)).toBeLessThanOrEqual(1);
      expect(page.problems).toEqual([]);
    } finally { await page.close(); }
  });
}
test('great Britain leaves no airline in cabin or hold and says so', async ({ browser }) => {
  const page = await open(browser, 'en', 390);
  try {
    await page.evaluate(() => { const set = (k, v) => { document.getElementById('pvj-' + k).value = v; }; set('origin-city', 'Paris, France'); set('from', 'FR'); set('dest-city', 'London, United Kingdom'); set('to', 'GB'); set('date', '2027-03-16'); set('species', 'cat'); set('weight', '4'); document.getElementById('pvj-form').dispatchEvent(new Event('pawvago:restore')); });
    expect(await step(page)).toBe(4); // a restored, complete trip opens at its summary
    await page.locator('.tb-steps button').nth(2).click();
    await expect(page.locator('.tb-alert')).toContainText('No airline rule fits');
    await page.locator('.pvj-placement label').nth(3).click();
    await expect(page.locator('.tb-alert')).toContainText('animal transport company');
  } finally { await page.close(); }
});
test('the full form stays one click away and the choice is remembered', async ({ browser }) => {
  const page = await open(browser, 'en', 1280);
  try {
    await page.locator('.tb-swap').click();
    for (const id of ['origin-city', 'date', 'species', 'weight', 'breed']) await expect(page.locator('#pvj-' + id)).toBeVisible();
    await expect(page.locator('.tb-stage')).toBeHidden();
    await expect(page.locator('#pvj-air-transport #pvj-breed')).toHaveCount(1);
    await page.reload();
    await expect(page.locator('#pvj-weight')).toBeVisible();
    await page.locator('.tb-swap').click();
    await expect(page.locator('#pvj-weight')).toBeHidden();
  } finally { await page.close(); }
});
test('without 3D graphics the still picture stays and the form still works', async ({ browser }) => {
  const page = await open(browser, 'en', 390);
  try {
    await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, ...a) { return /webgl/.test(type) ? null : get.call(this, type, ...a); }; });
    await page.reload();
    await expect(page.locator('.tb-poster')).toBeVisible();
    await expect(page.locator('.tb-stage canvas')).toHaveCount(0);
    await route(page); await page.locator('.tb-next').click();
    expect(await step(page)).toBe(2);
    expect(page.problems).toEqual([]);
  } finally { await page.close(); }
});
