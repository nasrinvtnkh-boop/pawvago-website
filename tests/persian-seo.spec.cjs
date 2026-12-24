const {test,expect}=require('@playwright/test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const snapshot=require('../data/pet-policy-snapshot.json');
const source=readFileSync(join(__dirname,'../api/airline-page.js'),'utf8');
const load=()=>import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
test('Persian airline page renders on a phone without JavaScript',async({browser,baseURL})=>{
  const mod=await load(), page=await browser.newPage({javaScriptEnabled:false,viewport:{width:320,height:740}});
  try {
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());if(u.origin!==baseURL)return route.abort();
      if(u.pathname==='/fa/airlines/air-france')return route.fulfill({contentType:'text/html',body:mod.faAirlinePage(snapshot.airlines.find(a=>a.id==='AF'),snapshot)});
      return route.continue();
    });
    await page.goto(baseURL+'/fa/airlines/air-france');
    await expect(page.locator('html')).toHaveAttribute('dir','rtl');
    await expect(page.locator('h1')).toContainText('ایرفرانس');
    await expect(page.locator('h1')).toContainText('46 × 28 × 24');
    await expect(page.locator('a[href*="#journey-lab"]')).toHaveAttribute('href','/?hl=fa#journey-lab?airline=AF');
    expect(await page.locator('html').evaluate(x=>x.scrollWidth-x.clientWidth)).toBeLessThanOrEqual(1);
  } finally {await page.close();}
});
test('Persian comparison accepts Persian digits, matches actual dimensions, resets, and stays within viewport',async({page,baseURL})=>{
  const mod=await load();await page.setViewportSize({width:320,height:740});
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());if(u.origin!==baseURL)return route.abort();
    if(u.pathname==='/fa/airline-pet-carrier-size')return route.fulfill({contentType:'text/html',body:mod.faCarrierPage(snapshot)});
    return route.continue();
  });
  await page.goto(baseURL+'/fa/airline-pet-carrier-size');
  const rows=mod.carrierData({...snapshot,airlines:snapshot.airlines.filter(mod.faIndexable)}).sized;
  const inputs=page.locator('#pvc-check input');
  for(const [i,n] of ['۴۶','۲۸','۲۴'].entries())await inputs.nth(i).fill(n);
  await page.locator('#pvc-check button[type=submit]').click();
  const expected=rows.filter(r=>mod.fitsListedSize(r,[46,28,24])).length;
  await expect(page.locator('#carrier-table tbody tr:not([hidden])')).toHaveCount(expected);
  await expect(page.locator('#pvc-status')).toContainText('فقط از نظر اندازه');
  await page.locator('#pvc-check button[type=reset]').click();
  await expect(page.locator('#carrier-table tbody tr:not([hidden])')).toHaveCount(rows.length);
  expect(await page.locator('html').evaluate(x=>x.scrollWidth-x.clientWidth)).toBeLessThanOrEqual(1);
});
test('direct Persian planner link retains chosen airline and opens RTL interface',async({page})=>{
  await page.route('**/api/**',route=>route.fulfill({json:{results:[]}}));
  await page.route('**/*.supabase.co/**',route=>route.abort());
  await page.goto('/?hl=fa#journey-lab?airline=AF');
  await expect(page.locator('html')).toHaveAttribute('dir','rtl');
  await expect(page.locator('#pvj-airline-name')).toHaveValue('Air France');
});
