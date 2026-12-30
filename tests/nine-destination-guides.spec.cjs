const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const src = file => readFileSync(join(__dirname, '../api', file), 'utf8');
const uri = code => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
const guide = () => import(uri(src('guide-page.js').replace('./places-page.js', uri(src('places-page.js')))));
const guides = require('../data/destination-guides.json');
const codes = ['EG','JO','CL','PE','EC','BS','JM','DO','PR'];
for (const code of codes) test(`${code}: both guide languages fit a narrow phone and switch language`, async ({browser,baseURL})=>{
  const {guidePage}=await guide();
  const g=guides.countries.find(c=>c.code===code);
  const links={en:'/guides/'+g.slug,fr:'/fr/guides/'+g.slug_fr};
  const page=await browser.newPage({viewport:{width:320,height:780},javaScriptEnabled:false});
  try {
    await page.route('**/*',route=>{
      const u=new URL(route.request().url());
      if(u.origin!==baseURL)return route.abort();
      for(const lang of ['en','fr']) if(u.pathname===links[lang])
        return route.fulfill({contentType:'text/html',body:guidePage(g,guides,lang)});
      return route.continue();
    });
    await page.goto(baseURL+links.en);
    for(const lang of ['en','fr']){
      await expect(page.locator('html')).toHaveAttribute('lang',lang);
      await expect(page.getByRole('heading',{level:1})).toBeVisible();
      await expect(page.locator('.pva-answer')).toBeVisible();
      await expect(page.locator('a[href*="#journey-lab"]').first()).toBeVisible();
      const overflow=await page.locator('html').evaluate(el=>el.scrollWidth-el.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
      if(lang==='en') await page.locator(`a[href="${links.fr}"][lang="fr"]`).click();
    }
  }finally{await page.close();}
});
