const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const snapshot = require('../data/pet-policy-snapshot.json');
const guides = require('../data/destination-guides.json');
const src = file => readFileSync(join(__dirname, '../api', file), 'utf8');
const uri = code => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
const airline = () => import(uri(src('airline-page.js')));
const guide = () => import(uri(src('guide-page.js').replace('./places-page.js',uri(src('places-page.js')))));

async function render(page, html, baseURL) {
  await page.setViewportSize({width:320,height:740});
  const sent = [];
  await page.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.origin !== baseURL) return route.abort();
    if (u.pathname === '/sample-render') return route.fulfill({ contentType:'text/html', body:html });
    return route.continue();
  });
  await page.goto(baseURL + '/sample-render?private=never-copy-this#never-copy-this');
  page.on('request', r => sent.push(r.url()));
  expect(await page.locator('html').evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  return sent;
}

for (const lang of ['fr','en']) {
  test(`${lang} comparison works on a phone, including exact limits, comma decimals, no matches and reset`, async ({page, baseURL}) => {
    const mod = await airline();
    const rows = mod.carrierData(snapshot).sized;
    const sent = await render(page,mod.carrierPage(snapshot,lang),baseURL);
    const visible = page.locator('#carrier-table tbody tr:not([hidden])');
    const fields = page.locator('#pvc-check input');
    const submit = page.locator('#pvc-check button[type=submit]');
    const set = async sizes => {
      for (let i=0;i<3;i++) await fields.nth(i).fill(String(sizes[i]));
      await submit.click();
    };
    await expect(visible).toHaveCount(rows.length);
    await set([46,28,'24,0']);
    const count = rows.filter(r=>mod.fitsListedSize(r,[46,28,24])).length;
    await expect(visible).toHaveCount(count);
    await expect(page.locator('#carrier-table tbody tr:visible').filter({hasText:'Air France'})).toHaveCount(1);
    await expect(page.locator('#carrier-table tbody tr:visible').filter({hasText:'Vueling'})).toHaveCount(0);
    await page.locator('.pvb summary').click();
    await expect(page.locator('.pvb textarea')).toHaveValue(new RegExp(count + ' (sur|of) ' + rows.length + ' (selon|by)'));
    await set([99,99,99]);
    await expect(visible).toHaveCount(0);
    await expect(page.locator('#pvc-status')).toContainText('99 × 99 × 99 cm');
    await page.locator('#pvc-check button[type=reset]').click();
    await expect(visible).toHaveCount(rows.length);
    await expect(page.locator('#pvc-status')).toBeEmpty();
    await page.locator('#pvc-check select').selectOption('in');
    await set([17,11,9]);
    await expect(visible).toHaveCount(rows.filter(r=>mod.fitsListedSize(r,[43.18,27.94,22.86])).length);
    await set([10,-2,8]);
    expect(await fields.nth(1).evaluate(el=>el.validity.valid)).toBe(false);
    expect(sent.filter(u=>!u.includes('/fonts/'))).toEqual([]);
  });
}

test('copy is opt-in and limited to the public airline guide, without query strings', async ({page, baseURL}) => {
  const mod = await airline();
  const a = snapshot.airlines.find(x=>x.id==='GQ');
  await page.addInitScript(() => {
    window.writes = [];
    Object.defineProperty(navigator,'clipboard',{value:{writeText: async t => window.writes.push(t)}});
  });
  await render(page,mod.airlinePage(a,snapshot,'en'),baseURL);
  await page.locator('.pvb summary').click();
  const box = page.locator('.pvb textarea');
  await expect(box).toHaveValue(/use only the PawVago excerpt/);
  const text = await box.inputValue();
  expect(text).toContain('https://www.pawvago.com/airlines/sky-express');
  expect(text).toContain('55 × 40 × 20');
  expect(text).toContain('ATR');
  expect(text).not.toMatch(/never-copy-this|Other airlines|Compare and prepare|https:\/\/www.skyexpress.gr/);
  expect(await page.evaluate(()=>window.writes)).toEqual([]);
  await page.locator('.pvb button').click();
  await expect(page.locator('.pvb [role=status]')).toContainText('Copied');
  expect(await page.evaluate(()=>window.writes)).toEqual([text]);
});

test('French country guide offers manual copy if the clipboard is unavailable', async ({page,baseURL}) => {
  const mod = await guide();
  const c = guides.countries.find(g=>g.code==='GR');
  await page.addInitScript(() => Object.defineProperty(navigator,'clipboard',{value:undefined}));
  await render(page,mod.guidePage(c,guides,'fr'),baseURL);
  await page.locator('.pvb summary').click();
  await expect(page.locator('.pvb textarea')).toHaveValue(/uniquement l’extrait de PawVago/);
  const text = await page.locator('.pvb textarea').inputValue();
  expect(text).toContain('https://www.pawvago.com/fr/guides/grece');
  expect(text).not.toMatch(/never-copy-this|Autres destinations/);
  await page.locator('.pvb button').click();
  await expect(page.locator('.pvb [role=status]')).toContainText('sélectionné');
  expect(await page.locator('.pvb textarea').evaluate(x=>x.selectionEnd-x.selectionStart)).toBe(text.length);
});
