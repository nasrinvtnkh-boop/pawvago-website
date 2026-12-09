/* PawVago: the journey builder is a members' tool. Visitors see an invitation; signed-in members use it in the dashboard. */
(() => {
  const $ = id => document.getElementById(id);
  const lab = $('journey-lab');
  if (!lab) return;
  const directory = $('airline-directory');
  const fa = () => document.documentElement.lang === 'fa';
  const signedIn = () => { try { return typeof user !== 'undefined' && Boolean(user); } catch (_) { return false; } };

  // Invitation card that takes the journey builder's place on the home page.
  const invite = document.createElement('section');
  invite.id = 'journey-invite';
  invite.className = 'pv-journey-invite';
  invite.setAttribute('aria-labelledby', 'pv-invite-title');
  invite.innerHTML =
    '<div class="pv-invite-copy"><div class="eyebrow">PAWVAGO MEMBERS</div>' +
    '<h2 id="pv-invite-title">Build your pet’s journey</h2>' +
    '<p>Enter your pet’s breed, weight and route once. PawVago compares airlines for cabin and hold, checks train and road options and prepares your document checklist.</p>' +
    '<ul><li>Airline pet rules search</li><li>Airline matches for your pet</li><li>Train and road options</li><li>Documents for your destination</li></ul></div>' +
    '<div class="pv-invite-actions" data-guest><button type="button" class="pv-invite-primary" data-pv-auth="signup">Create account</button>' +
    '<button type="button" class="pv-invite-secondary" data-pv-auth="login">Log in</button></div>' +
    '<div class="pv-invite-actions" data-member hidden><button type="button" class="pv-invite-primary" data-pv-open>Open my journey builder</button></div>';
  lab.before(invite);
  invite.addEventListener('click', event => {
    const authBtn = event.target.closest('[data-pv-auth]');
    if (authBtn && typeof auth === 'function') auth(authBtn.dataset.pvAuth);
    if (event.target.closest('[data-pv-open]')) goToTrips();
  });

  const home = document.createElement('div');
  home.hidden = true;
  lab.before(home);

  // Members: the full journey builder opens under the dashboard trip card ("Plan a new trip" / "Change trip").
  let open = false, editing = null, saving = false;
  const field = id => $(id);
  const note = document.createElement('p');
  note.className = 'pv-builder-save-note';
  note.setAttribute('role', 'status');
  note.hidden = true;
  lab.querySelector('.pvj-submit')?.after(note);

  function setPlace(cityId, selectId, city, code) {
    const select = field(selectId), input = field(cityId);
    if (!select || !input) return;
    if (code && Array.from(select.options).some(o => o.value === code)) {
      select.value = code;
      select.dispatchEvent(new Event('change', {bubbles: true}));
    }
    input.value = city || '';
    input.dispatchEvent(new Event('change', {bubbles: true}));
  }
  const codeOf = (city, country) => {
    try { return typeof tripCountryForDocuments === 'function' ? (tripCountryForDocuments(city, country) || '').slice(0, 2) : ''; } catch (_) { return ''; }
  };
  function fill(savedTrip) {
    const form = $('pvj-form');
    if (!savedTrip) form?.reset();
    let p = null; try { p = typeof pet !== 'undefined' ? pet : null; } catch (_) {}
    if (p) {
      const species = String(p.species || '').toLowerCase();
      if (field('pvj-species') && ['dog', 'cat'].includes(species)) field('pvj-species').value = species;
      const kg = p.weight_kg ?? p.weight;
      if (field('pvj-weight') && kg != null && !field('pvj-weight').value) field('pvj-weight').value = kg;
      if (field('pvj-breed') && p.breed && !field('pvj-breed').value) field('pvj-breed').value = p.breed;
    }
    if (savedTrip) {
      setPlace('pvj-origin-city', 'pvj-from', savedTrip.from, codeOf(savedTrip.from, savedTrip.origin_country));
      setPlace('pvj-dest-city', 'pvj-to', savedTrip.to, codeOf(savedTrip.to, savedTrip.destination_country));
      if (field('pvj-date')) field('pvj-date').value = savedTrip.date || savedTrip.travel_date || '';
      const mode = form?.querySelector('input[name="pvj-mode"][value="' + (savedTrip.transport_mode || '') + '"]');
      if (mode) mode.checked = true;
    } else {
      setPlace('pvj-origin-city', 'pvj-from', '', '');
      setPlace('pvj-dest-city', 'pvj-to', '', '');
    }
    form?.querySelectorAll('input,select').forEach(el => el.dispatchEvent(new Event('change', {bubbles: true})));
    note.hidden = true;
  }

  function openBuilder(savedTrip = null) {
    open = true;
    editing = savedTrip;
    sync();
    fill(savedTrip);
    setTimeout(() => lab.scrollIntoView({behavior: 'smooth', block: 'start'}), 60);
  }
  function closeBuilder() { open = false; editing = null; sync(); }
  // Invitation / menu links: go to the dashboard trip card (it opens the builder when no trip is saved yet).
  function goToTrips() {
    if (typeof dashboardAction === 'function') dashboardAction('trip');
    sync();
  }

  // The builder's own submit shows its results; for members it also saves the route as their trip.
  $('pvj-form')?.addEventListener('submit', async () => {
    if (!signedIn() || !open || saving || typeof window.saveTripFromBuilder !== 'function') return;
    const form = $('pvj-form');
    if (!form.checkValidity()) return;
    const mode = form.querySelector('input[name="pvj-mode"]:checked')?.value;
    saving = true;
    const error = await window.saveTripFromBuilder({
      from: field('pvj-origin-city').value, to: field('pvj-dest-city').value, date: field('pvj-date').value,
      fromCode: field('pvj-from').value, toCode: field('pvj-to').value, mode
    });
    saving = false;
    note.hidden = false;
    note.className = 'pv-builder-save-note' + (error ? ' error' : '');
    note.textContent = error || (fa() ? 'سفر در حساب شما ذخیره شد.' : 'Trip saved to your account.');
  });

  function slot() {
    let el = $('pvTripBuilderSlot');
    const card = document.querySelector('#dashboardContent .pv-trip-overview');
    if (!card) return null;
    if (!el) { el = document.createElement('div'); el.id = 'pvTripBuilderSlot'; }
    if (card.nextElementSibling !== el) card.after(el);
    return el;
  }

  function sync() {
    const member = signedIn();
    invite.querySelector('[data-guest]').hidden = member;
    invite.querySelector('[data-member]').hidden = !member;
    if (directory) {
      directory.hidden = !member;
      directory.style.display = member ? '' : 'none';
    }
    const place = member && open ? slot() : null;
    if (place) {
      if (lab.parentElement !== place) place.append(lab);
      lab.hidden = false;
    } else {
      if (lab.parentElement !== home.parentElement) home.after(lab);
      lab.hidden = true;
    }
  }

  // Links to the journey builder: visitors go to the invitation, members to the dashboard.
  document.addEventListener('click', event => {
    const rules = event.target.closest('a[href="#policy-library"], a[href="#airline-directory"]');
    if (rules && !signedIn()) {
      event.preventDefault();
      invite.scrollIntoView({behavior: 'smooth', block: 'start'});
      return;
    }
    const link = event.target.closest('a[href="#journey-lab"]');
    if (!link) return;
    event.preventDefault();
    if (signedIn()) goToTrips();
    else invite.scrollIntoView({behavior: 'smooth', block: 'start'});
  }, true);

  let timer;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(sync, 50); };
  new MutationObserver(muts => {
    if (muts.every(m => lab.contains(m.target))) return;
    schedule();
  }).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['class']});
  window.PawVagoMembers = {sync, openBuilder, closeBuilder};
  sync();
  window.addEventListener('load', () => {
    sync();
    if (!signedIn() && /^#(policy-library|airline-directory)$/.test(location.hash)) invite.scrollIntoView({block: 'start'});
    if (location.hash === '#journey-lab') (signedIn() ? goToTrips() : invite.scrollIntoView({block: 'start'}));
  });
  // Persian labels for the invitation.
  const T = {
    'PAWVAGO MEMBERS': 'اعضای پاواگو', 'Build your pet’s journey': 'سفر حیوانتان را بسازید',
    'Enter your pet’s breed, weight and route once. PawVago compares airlines for cabin and hold, checks train and road options and prepares your document checklist.':
      'نژاد، وزن و مسیر حیوانتان را یک بار وارد کنید. پاواگو ایرلاین‌ها را برای کابین و قسمت بار مقایسه می‌کند، گزینه‌های قطار و ماشین را بررسی می‌کند و فهرست مدارک را آماده می‌کند.',
    'Airline pet rules search': 'جستجوی قوانین حیوان ایرلاین‌ها', 'Airline matches for your pet': 'ایرلاین‌های متناسب با حیوان شما', 'Train and road options': 'گزینه‌های قطار و ماشین',
    'Documents for your destination': 'مدارک مقصد شما', 'Create account': 'ساخت حساب', 'Log in': 'ورود', 'Open my journey builder': 'باز کردن سفرساز من'
  };
  const original = new Map();
  const translate = () => invite.querySelectorAll('.eyebrow,h2,p,li,button').forEach(el => {
    if (!original.has(el)) original.set(el, el.textContent);
    const en = original.get(el);
    el.textContent = fa() && T[en] ? T[en] : en;
  });
  new MutationObserver(translate).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
  translate();
})();
