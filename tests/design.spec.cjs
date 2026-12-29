const { test, expect } = require('@playwright/test');

// Members use the journey builder in the dashboard; tests stand in for a signed-in session.
async function memberAtHome(page) {
  await page.waitForFunction(() => window.PawVagoMembers);
  await page.evaluate(() => { user = { id: 'test-member' }; window.PawVagoMembers.sync(); });
}

async function signInForTest(page) {
  await page.waitForFunction(() => window.PawVagoMembers && document.querySelector('#pvj-origin-city'));
  await page.evaluate(() => {
    user = { id: 'test-member' };
    dashboardSection = 'trip';
    show('dashboard');
    window.PawVagoMembers.sync();
  });
}

test('hero states the brand promise and the account CTA opens sign-up', async ({ page }) => {
  await page.goto('/');
  const h1 = page.getByRole('heading', { level: 1 });
  await expect(h1).toHaveText('Your personal pet travel assistant');
  await expect(page.locator('.hero-copy .eyebrow')).toContainText('AI-powered personal assistant for pet travel');
  await expect(page.locator('.pv-hero-cta')).toHaveAttribute('href', '#journey-lab');
  await expect(page.locator('.pv-coral-globe')).toHaveAttribute('alt', /globe/);
  expect(await page.locator('[id="beta"], #betaForm').count()).toBe(0);
  await page.locator('#signupBtn').click();
  await expect(page.locator('#authModal')).toBeVisible();
  await expect(page.locator('#authTitle')).toContainText('Create your account');
  await expect(page.locator('#authForm #email')).toBeVisible();
  await expect(page.locator('#authForm #password')).toBeVisible();
});

test('navigation and on-page anchors work', async ({ page }) => {
  await page.goto('/');
  const links = page.locator('nav[aria-label="Main navigation"] a');
  const expected = ['#journey-lab','/guides','/verified-trip-file','/airlines','/pet-friendly-airlines','/which-airlines-take-my-pet','/airline-pet-carrier-size','#policy-library','/fa/airlines','/places','#businesses','#contact','#how','/about','/mentions-legales','/privacy'];
  await expect(links).toHaveCount(expected.length);
  expect(await links.evaluateAll(items => items.map(item => item.getAttribute('href')).sort())).toEqual([...expected].sort());
  for (const href of expected.filter(href => href.startsWith('#'))) {
    await expect(page.locator(href)).toHaveCount(1);
  }
  await page.locator('.pv-top-nav details').first().locator('summary').click();
  await page.locator('.pv-top-nav a[href="#journey-lab"]').click();
  await expect(page.locator('#journey-lab')).toBeVisible();
  await expect(page.locator('#pvj-heading')).toBeInViewport();
  await expect(page.locator('#journey-invite')).toBeHidden();
});

test('mobile categories are always visible and submenus close accessibly', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const nav = page.locator('.pv-top-nav');
  await expect(nav).toBeVisible();
  await expect(page.locator('.pv-menu-toggle')).toHaveCount(0);
  const group = nav.locator('details').first();
  const summary = group.locator('summary');
  await expect(summary).toBeVisible();
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(group).toHaveAttribute('open', '');
  await expect(group.locator('a[href="/guides"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(group).not.toHaveAttribute('open', '');
  await expect(summary).toBeFocused();
  await nav.locator('details').nth(1).locator('summary').click();
  await expect(nav.locator('a[href="/airline-pet-carrier-size"]')).toBeVisible();
});

test('hero content and main CTA stay inside the viewport at every width', async ({ browser }) => {
  for (const width of [360, 375, 390, 768, 1024, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('.hero h1')).toBeVisible();
    await expect(page.locator('.pv-hero-cta')).toBeVisible();
    const d = await page.evaluate(() => {
      const cta = document.querySelector('.pv-hero-cta').getBoundingClientRect();
      const title = document.querySelector('.hero h1').getBoundingClientRect();
      return { ctaLeft: cta.left, ctaRight: cta.right, titleLeft: title.left, titleRight: title.right,
        docWidth: document.documentElement.scrollWidth };
    });
    expect(d.ctaLeft, String(width)).toBeGreaterThanOrEqual(-1);
    expect(d.ctaRight, String(width)).toBeLessThanOrEqual(width + 1);
    expect(d.titleLeft, String(width)).toBeGreaterThanOrEqual(-1);
    expect(d.titleRight, String(width)).toBeLessThanOrEqual(width + 1);
    expect(d.docWidth, 'horizontal overflow at ' + width).toBeLessThanOrEqual(width + 2);
    await page.close();
  }
});

test('brand colours, typography and SEO metadata are present', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /^Pet travel planner for dogs and cats/);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /PawVago/);
  await expect(page.locator('link[href^="redesign.css"]')).toHaveCount(1);
  await expect(page.locator('link[href^="light-theme.css"]')).toHaveCount(1);
  await expect(page.locator('link[href^="teal-theme.css"]')).toHaveCount(1);
  await expect(page.locator('a.skip-link')).toHaveAttribute('href', '#top');
  const cta = await page.locator('.pv-hero-cta').evaluate(n => {
    const s = getComputedStyle(n); return { bg: s.backgroundColor, color: s.color };
  });
  // Teal theme: teal main button with white text on a white header and hero.
  expect(cta.bg).toBe('rgb(185, 54, 41)');
  expect(cta.color).toBe('rgb(255, 255, 255)');
  const nav = await page.locator('.site-nav').evaluate(n => getComputedStyle(n).backgroundColor);
  expect(nav).toBe('rgb(255, 249, 242)');
  const title = await page.locator('.pv-hero-band h1').evaluate(n => getComputedStyle(n).color);
  expect(title).toBe('rgb(37, 30, 41)');
  const headingSize=await page.locator('.hero h1').evaluate(n=>parseFloat(getComputedStyle(n).fontSize));
  expect(headingSize).toBeLessThanOrEqual(40);
});

test('save preview screenshots at desktop and mobile sizes', async ({ browser }) => {
  for (const [name, width, height] of [['desktop', 1440, 1000], ['mobile', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    await page.goto('/');
    await page.locator('.hero').screenshot({ path: 'qa-' + name + '.png', animations: 'disabled' });
    await page.close();
  }
});

test('scroll line advances and back-to-top is clickable above the AI button', async ({ page }) => {
  await page.goto('/');
  const progress = page.locator('.pv-scroll-guide');
  const top = page.getByRole('button', { name: 'Back to top of page' });
  await expect(progress).toHaveCount(1);
  await expect(top).toBeHidden();
  await page.evaluate(() => window.scrollTo(0, Math.max(1000, document.documentElement.scrollHeight * .5)));
  await expect(top).toBeVisible();
  const ratio = await progress.evaluate(el => Number(getComputedStyle(el).transform.match(/^matrix\(([^,]+)/)?.[1] || 0));
  expect(ratio).toBeGreaterThan(.12);
  const overlap = await page.evaluate(() => {
    const a = document.querySelector('.pv-back-to-top').getBoundingClientRect();
    const b = document.querySelector('.pv-ai-toggle')?.getBoundingClientRect();
    return b ? !(a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right) : false;
  });
  expect(overlap).toBe(false);
  await top.click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(30);
});

test('travel tools are visible and the airline directory opens on demand', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#travel-tools')).toBeVisible();
  // Visitors use the journey builder on the home page; members get the invitation card and the builder in the dashboard.
  await expect(page.locator('#journey-lab')).toBeVisible();
  await expect(page.locator('#journey-invite')).toBeHidden();
  const directory = page.locator('#airline-directory');
  await expect(directory).toBeHidden();
  await memberAtHome(page);
  await expect(directory).not.toHaveAttribute('open', '');
  await page.locator('.pvj-airline-summary').click();
  await expect(directory).toHaveAttribute('open', '');
  await expect(page.locator('#pvj-directory-search')).toBeVisible();
  await page.locator('.pvj-airline-summary').click();
  await expect(page.locator('#pvj-directory-search')).toBeHidden();
});

test('airline rules search is for members: visitors are sent to the public airline pages', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#airline-directory')).toBeHidden();
  await page.locator('.pv-coral-features a[href="/airlines"]').click();
  await expect(page).toHaveURL(/\/airlines$/);
});

test('visitors see their results; the full checklist and saving ask for a free account', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.PawVagoMembers && document.getElementById('pvj-results'));
  await page.locator('.tb-swap').click(); // full form: results show without going through the steps
  await page.evaluate(() => {
    document.getElementById('pvj-results').innerHTML = '<div class="pvj-docs"><h4>Document preparation checklist</h4>' +
      [1, 2, 3, 4, 5].map(i => '<label><input type="checkbox" data-pvj-doc="' + i + '"><span>Doc ' + i + '</span></label>').join('') +
      '<progress id="pvj-doc-meter" value="0" max="5"></progress><div id="pvj-doc-progress" class="pvj-doc-progress">0 of 5</div></div>';
  });
  await expect(page.locator('.pv-save-trip')).toBeVisible();
  await expect(page.locator('.pv-save-trip')).toContainText('all 5 documents');
  await expect(page.locator('.pvj-docs label:visible')).toHaveCount(2);
  await page.locator('.pv-save-trip [data-pv-auth="signup"]').click();
  await expect(page.locator('#authModal')).toBeVisible();
  await page.locator('#closeModal').click();
  await memberAtHome(page);
  await expect(page.locator('.pv-save-trip')).toHaveCount(0);
  await expect(page.locator('.pvj-docs [data-pv-locked]')).toHaveCount(0);
});

test('Plan a trip shows the full builder (no trip card); one city field per end of the route', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pawvago-language', 'fa'));
  await page.route('**/api/geocode?*', route => route.fulfill({ json: { results: [] } }));
  await page.goto('/');
  await page.waitForFunction(() => window.PawVagoMembers && document.querySelector('#pvj-origin-city'));
  await page.evaluate(() => { user = { id: 'test-member' }; pet = { name: 'Titi', species: 'dog', weight_kg: 6 }; trip = null; dashboardAction('trip'); });

  await expect(page.locator('#journey-lab')).toBeVisible();
  await expect(page.locator('#tripModal')).toHaveCount(0);
  await expect(page.locator('#newTrip, #editTrip, .pv-trip-overview')).toHaveCount(0);
  expect(await page.evaluate(() => document.getElementById('pvTripBuilderSlot').contains(document.getElementById('journey-lab')))).toBe(true);
  await expect(page.locator('#pvj-weight')).toHaveValue('6');
  const city = page.locator('#pvj-origin-city');
  const destination = page.locator('#pvj-dest-city');
  await city.fill('Na');
  await page.getByRole('option', { name: /نانت/ }).click();
  await expect(city).toHaveValue('Nantes, France');
  await expect(page.locator('#pvj-from')).toHaveValue('FR');
  await destination.fill('Toro');
  await destination.press('ArrowDown');
  await destination.press('Enter');
  await expect(destination).toHaveValue('Toronto, Canada');
  await expect(page.locator('#pvj-to')).toHaveValue('CA');
  await city.fill('nowhere');
  await expect(page.locator('#pvj-from')).toHaveValue('');
  expect(await city.evaluate(input => input.checkValidity())).toBe(false);
});

test('Plan a trip: the builder is filled with the saved trip, in French', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pawvago-language', 'fr'));
  await page.goto('/');
  await page.waitForFunction(() => window.PawVagoMembers && document.querySelector('#pvj-origin-city'));
  await page.evaluate(() => { user = { id: 'test-member' }; pet = { name: 'Titi', species: 'dog', weight_kg: 6 };
    trip = { id: 't1', from: 'Nantes, France', to: 'Lyon, France', origin_country: 'France', destination_country: 'France', date: '2027-03-10', transport_mode: 'rail' };
    dashboardAction('trip'); });
  await expect(page.locator('.dash-top')).toContainText('Tableau de bord');
  await expect(page.locator('#journey-lab')).toBeVisible();
  await expect(page.locator('#pvj-heading')).toContainText('Rendez chaque voyage');
  await expect(page.locator('.pv-trip-overview, #newTrip, #editTrip')).toHaveCount(0);
  await expect(page.locator('#pvj-origin-city')).toHaveValue('Nantes, France');
  await expect(page.locator('#pvj-dest-city')).toHaveValue('Lyon, France');
  await expect(page.locator('#pvj-from')).toHaveValue('FR');
  await expect(page.locator('#pvj-date')).toHaveValue('2027-03-10');
  await expect(page.locator('input[name="pvj-mode"][value="rail"]')).toBeChecked();
  expect(await page.evaluate(() => tripEditingId)).toBe('t1');
  // Results panel styles (white text on the dark panel, dark text on light cards) also apply in the dashboard.
  await page.locator('input[name="pvj-mode"][value="rail"]').check();
  const colours = await page.evaluate(() => {
    const card = document.createElement('article'); card.className = 'pvj-ground-card';
    card.innerHTML = '<div class="pvj-ground-card-head"><h5>SNCF</h5></div><p>Note</p>';
    document.getElementById('pvj-results').append(card);
    const c = getComputedStyle(card.querySelector('h5')).color, bg = getComputedStyle(card).backgroundColor;
    card.remove(); return {c, bg};
  });
  expect(colours.c).not.toBe(colours.bg);
  await page.evaluate(() => dashboardAction('documents'));
  await expect(page.locator('#journey-lab')).toBeHidden();
});

test('dashboard Plan a trip screenshots (fr desktop, fa mobile)', async ({ browser }) => {
  for (const [lang, width, height, file] of [['fr', 1280, 900, 'qa-dash-fr-desktop.png'], ['fa', 390, 844, 'qa-dash-fa-mobile.png']]) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.addInitScript(l => localStorage.setItem('pawvago-language', l), lang);
    await page.goto('/');
    await page.waitForFunction(() => window.PawVagoMembers && document.querySelector('#pvj-origin-city'));
    await page.evaluate(() => { user = { id: 'test-member' }; pet = { name: 'Titi', species: 'dog', weight_kg: 6 };
      trip = { id: 't1', from: 'Nantes, France', to: 'Lyon, France', origin_country: 'France', destination_country: 'France', date: '2027-03-10' }; dashboardAction('trip'); });
    await page.waitForTimeout(800);
    await page.screenshot({ path: file, animations: 'disabled' });
    await page.close();
  }
});

test('dashboard: the logo and the browser Back button return to the home page', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof dashboardAction === 'function');
  await page.evaluate(() => { user = { id: 'test-member' }; pet = { name: 'Titi', species: 'dog', weight_kg: 6 }; dashboardAction('dashboard'); });
  await expect(page.locator('#dashboardView')).toHaveClass(/active/);
  await expect(page).toHaveURL(/#dashboard$/);

  await page.goBack();
  await expect(page.locator('#homeView')).toHaveClass(/active/);
  await expect(page.locator('#dashboardView')).not.toHaveClass(/active/);

  await page.goForward();
  await expect(page.locator('#dashboardView')).toHaveClass(/active/);

  await page.locator('header .brand').first().click();
  await expect(page.locator('#homeView')).toHaveClass(/active/);
  await expect(page.locator('#dashboardView')).not.toHaveClass(/active/);

  // Switching dashboard sections does not add extra Back steps.
  await page.evaluate(() => { dashboardAction('dashboard'); dashboardAction('documents'); dashboardAction('places'); });
  await page.goBack();
  await expect(page.locator('#homeView')).toHaveClass(/active/);
});

test('top categories fit every screen and keep all tool links', async ({ page }) => {
  for (const width of [1440, 1100, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const nav = page.locator('.site-nav .pv-top-nav');
    await expect(nav).toBeVisible();
    await expect(nav.locator(':scope > details > summary, :scope > a')).toHaveCount(5);
    await expect(page.locator('.pv-menu-toggle')).toHaveCount(0);
    for (const href of ['#journey-lab','/airlines','/places','#businesses','/about','#contact','/guides','/airline-pet-carrier-size','/verified-trip-file']) {
      await expect(nav.locator(`a[href="${href}"]`)).toHaveCount(1);
    }
    const fits = await nav.evaluate(n => [...n.querySelectorAll(':scope > details > summary, :scope > a')].every(a => { const r = a.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth+1 && r.width > 0; }));
    expect(fits, String(width)).toBe(true);
  }
});

test('keyboard visitors can open and close the airline directory', async ({ page }) => {
  await page.goto('/');
  await memberAtHome(page);
  const directory = page.locator('#airline-directory');
  await page.locator('.pvj-airline-summary').focus();
  await page.keyboard.press('Enter');
  await expect(directory).toHaveAttribute('open', '');
  await page.keyboard.press('Enter');
  await expect(directory).not.toHaveAttribute('open', '');
});

test('reduced-motion visitors get the full content without animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.pv-scroll-guide')).toBeHidden();
  expect(await page.locator('.pv-reveal').count()).toBe(0);
  expect(await page.locator('.hero h1').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
  await expect(page.locator('#journey-lab')).toBeVisible();
});

test('airline catalogue loads and KLM can be found', async ({ page }) => {
  await page.goto('/');
  await memberAtHome(page);
  await page.locator('.pvj-airline-summary').click();
  await expect(page.locator('#pvj-audit')).not.toContainText('Policy data unavailable', { timeout: 15000 });
  const search = page.locator('#pvj-directory-search');
  await search.fill('KLM');
  await expect(page.locator('#pvj-rule-cards')).toContainText('KLM', { timeout: 15000 });
  await expect(page.locator('#pvj-rule-cards')).not.toContainText('Official-source reference data could not be loaded');
  await search.fill('');
  const shown = await page.locator('.pvj-rule-card').count();
  expect(shown).toBeGreaterThan(20);
  await expect(page.locator('#pvj-directory-count')).toContainText('Showing ' + shown + ' of ' + shown);
});

test('switching to Persian turns the page right-to-left and back', async ({ page }) => {
  await page.goto('/');
  await page.locator('.pv-language-menu summary').click();
  await page.getByRole('button', { name: 'پارسی' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('.hero h1')).toContainText('دستیار شخصی سفر با حیوان خانگی');
  await page.locator('.pv-language-menu summary').click();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('.hero h1')).toContainText('Your personal pet travel assistant');
});

test('places link and exact city input work on mobile, and a pending signup keeps the French route', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.route('**/api/**', route => route.fulfill({json:{results:[]}}));
  await page.route('**/*.supabase.co/**', route => route.abort());
  await page.goto('/fr/?hl=fr&place=bordeaux#journey-lab');
  await page.locator('.tb-swap').click(); // full form: every field on one screen
  await expect(page.locator('#pvj-dest-city')).toHaveValue('Bordeaux, France');
  await expect(page.locator('#pvj-to')).toHaveValue('FR');
  const origin=page.locator('#pvj-origin-city'), destination=page.locator('#pvj-dest-city');
  await origin.fill('Par');
  await origin.press('Tab');
  await expect(page.locator('#pvj-from')).toHaveValue('');
  expect(await origin.evaluate(input => input.validationMessage)).toContain('Sélectionnez');
  await origin.fill('Paris');
  await origin.press('Tab');
  await expect(page.locator('#pvj-from')).toHaveValue('FR');
  await destination.fill('Erevan');
  await destination.press('Enter');
  await expect(page.locator('#pvj-to')).toHaveValue('AM');
  await page.locator('#pvj-species').selectOption('dog');
  await page.locator('#pvj-date').fill('2027-03-16');
  await page.locator('#pvj-weight').fill('6');
  await page.locator('#pvj-breed').fill('Shih Tzu');
  const card = page.locator('#pvj-results .pvj-results-head + .pv-save-trip');
  await expect(card).toHaveCount(1);
  await expect(page.locator('#pvj-results')).not.toContainText('USDA-endorsed');
  await page.evaluate(() => {
    sb.auth.signUp = async () => ({data:{user:{id:'fixture'},session:null}});
  });
  await card.locator('[data-pv-auth="signup"]').click();
  await expect(page.locator('#authModal')).toBeVisible();
  await page.locator('#email').fill('test@example.invalid');
  await page.locator('#password').fill('testing123');
  await page.locator('#authSubmit').click();
  await expect(page.locator('#authNotice')).toContainText('spams');
  await expect(page.locator('#resendConfirmation')).toBeDisabled();
  await page.locator('#closeModal').click();
  await expect(page.locator('#journey-lab')).toBeVisible();
  await expect(destination).toHaveValue('Yerevan, Armenia');
  await expect(page.locator('#pvj-date')).toHaveValue('2027-03-16');
  expect(await page.evaluate(() => Boolean(user))).toBe(false);

  // Simulate returning from the email link. No account, email, pet or trip reaches a live service.
  await page.evaluate(async () => {
    const rows = {};
    window.fixtureRows = rows;
    sb.auth.getSession = async () => ({data:{session:{user:{id:'fixture',email_confirmed_at:'confirmed'}}}});
    sb.from = table => ({
      select(){return this;}, eq(){return this;}, order(){return this;}, limit(){return this;},
      maybeSingle:async () => ({data:rows[table] || null}),
      insert(data){rows[table]={...data,id:'fixture-'+table};return this;},
      single:async () => ({data:rows[table]})
    });
    loadTravelData = async () => {};
    await refresh();
  });
  await expect(page.locator('#petModal')).toBeVisible();
  await expect(page.locator('#species')).toHaveValue('Dog');
  await expect(page.locator('#weight')).toHaveValue('6');
  await expect(page.locator('#breed')).toHaveValue('Shih Tzu');
  await page.locator('#petName').fill('Sample');
  await page.locator('#petForm button[type="submit"]').click();
  await expect(page.locator('#pvTripBuilderSlot #pvj-origin-city')).toHaveValue('Paris, France');
  await expect(destination).toHaveValue('Yerevan, Armenia');
  await expect(page.locator('#pvj-date')).toHaveValue('2027-03-16');
  await expect(page.locator('#pvj-from')).toHaveValue('FR');
  await expect(page.locator('#pvj-to')).toHaveValue('AM');
  await expect(card).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(window.fixtureRows))).toEqual(['pets']);
  await page.locator('#pvj-form .pvj-submit').click();
  await expect.poll(() => page.evaluate(() => window.fixtureRows.trips?.destination_country)).toBe('Armenia');
  expect(await page.evaluate(() => localStorage.getItem('pawvago:pending-journey:v1'))).toBeNull();
});

test('coral first-screen assistant shortcut leads to usable guest planner without opening login', async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await expect(page.locator('.pv-coral-prompt')).toBeVisible();
  await page.locator('.pv-coral-prompt').click();
  await expect(page.locator('#pvj-heading')).toBeInViewport();
  await expect(page.locator('#pvj-origin-city')).toBeVisible();
  await expect(page.locator('#authModal')).toBeHidden();
});

test('French and Persian landing are localized without horizontal overflow',async({browser})=>{
  for (const [path,lang,heading] of [['/fr/','fr','Votre assistant de voyage avec un animal'],['/?hl=fa','fa','دستیار شخصی سفر با حیوان خانگی']]) {
    const page=await browser.newPage({viewport:{width:360,height:800},reducedMotion:'reduce'});
    try {
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('lang',lang);
      await expect(page.locator('.hero h1')).toHaveText(heading);
      await expect(page.locator('.pv-coral-prompt')).toBeVisible();
      await expect(page.locator('.pv-coral-feature')).toHaveCount(3);
      expect(await page.locator('html').evaluate(e=>e.scrollWidth-e.clientWidth)).toBeLessThanOrEqual(2);
    } finally { await page.close(); }
  }
});

test('compact footer retains legal links and opens localized travel links on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/fr/');
  const footer = page.locator('.pv-compact-footer');
  await expect(footer.locator('.pv-footer-legal a[href="/confidentialite"]')).toBeVisible();
  const tools = footer.locator('details').first();
  await expect(tools).not.toHaveAttribute('open', '');
  await tools.locator('summary').click();
  await expect(tools).toHaveAttribute('open', '');
  await expect(tools.locator('a[href="/fa/airlines"]')).toHaveText('Règles des compagnies (en persan)');
  await expect(tools.locator('a[href="/fr/taille-sac-animal-avion"]')).toBeVisible();
  await expect(footer.locator('a[href="https://www.youtube.com/@pawvagotravel"]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1)).toBe(true);
});
