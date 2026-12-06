/* PawVago: the journey builder is a members' tool. Visitors see an invitation; signed-in members use it in the dashboard. */
(() => {
  const $ = id => document.getElementById(id);
  const lab = $('journey-lab');
  if (!lab) return;
  const directory = $('airline-directory');
  const fa = () => document.documentElement.lang === 'fa';
  const signedIn = () => { try { return typeof user !== 'undefined' && Boolean(user); } catch (_) { return false; } };
  const section = () => { try { return typeof dashboardSection !== 'undefined' ? dashboardSection : ''; } catch (_) { return ''; } };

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
    if (event.target.closest('[data-pv-open]')) openBuilder();
  });

  const home = document.createElement('div');
  home.hidden = true;
  lab.before(home);
  let holder = null;

  function openBuilder() {
    if (typeof dashboardAction === 'function') dashboardAction('trip');
    sync();
    setTimeout(() => lab.scrollIntoView({behavior: 'smooth', block: 'start'}), 60);
  }

  function sync() {
    const member = signedIn();
    invite.querySelector('[data-guest]').hidden = member;
    invite.querySelector('[data-member]').hidden = !member;
    if (directory) {
      directory.hidden = !member;
      directory.style.display = member ? '' : 'none';
    }
    if (member) {
      const main = document.querySelector('#dashboardView .dashboard-main');
      if (main && !holder) {
        holder = document.createElement('div');
        holder.id = 'pvMemberJourney';
        main.append(holder);
      }
      if (holder && lab.parentElement !== holder) holder.append(lab);
      if (holder) holder.hidden = section() !== 'trip';
      lab.hidden = false;
    } else {
      if (lab.parentElement !== home.parentElement) home.after(lab);
      lab.hidden = true;
      if (holder) holder.hidden = true;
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
    if (signedIn()) openBuilder();
    else invite.scrollIntoView({behavior: 'smooth', block: 'start'});
  }, true);

  let timer;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(sync, 50); };
  new MutationObserver(muts => {
    if (muts.every(m => lab.contains(m.target))) return;
    schedule();
  }).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['class']});
  window.PawVagoMembers = {sync, openBuilder};
  sync();
  window.addEventListener('load', () => {
    sync();
    if (!signedIn() && /^#(policy-library|airline-directory)$/.test(location.hash)) invite.scrollIntoView({block: 'start'});
    if (location.hash === '#journey-lab') (signedIn() ? openBuilder() : invite.scrollIntoView({block: 'start'}));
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
