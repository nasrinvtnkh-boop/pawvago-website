const C = window.PAWVAGO_CONFIG || {};

const sb =
  C.SUPABASE_URL &&
  C.SUPABASE_ANON_KEY &&
  window.supabase
    ? window.supabase.createClient(
        C.SUPABASE_URL,
        C.SUPABASE_ANON_KEY
      )
    : null;

const $ = id => document.getElementById(id);

let user = null;
let pet = null;
let trip = null;
let mode = 'signup';
let tripEditingId = null;
let pendingTrip = false;

let airlineData = [];
let reviewedAirlines = [];
let routeResult = null;
let routeOnlyAirlines = [];
let flightDistanceResult = null;
let countryRuleData = [];
let policySnapshot = null;
let serviceData = [];

const COUNTRY_ALIASES = {
  france: 'France',
  france: 'France',
  paris: 'France',
  nantes: 'France',
  'la chapelle-sur-erdre': 'France',
  'saint-herblain': 'France',

  hungary: 'Hungary',
  budapest: 'Hungary',

  spain: 'Spain',
  madrid: 'Spain',
  barcelona: 'Spain',

  germany: 'Germany',
  berlin: 'Germany',
  munich: 'Germany',
  frankfurt: 'Germany',

  italy: 'Italy',
  rome: 'Italy',
  milan: 'Italy',

  portugal: 'Portugal',
  lisbon: 'Portugal',

  austria: 'Austria',
  vienna: 'Austria',

  poland: 'Poland',
  warsaw: 'Poland',
  krakow: 'Poland',

  belgium: 'Belgium',
  brussels: 'Belgium',

  netherlands: 'Netherlands',
  amsterdam: 'Netherlands',

  finland: 'Finland',
  ireland: 'Ireland',
  malta: 'Malta',
  norway: 'Norway',

  'northern ireland': 'Northern Ireland',

  switzerland: 'Switzerland',

  uk: 'United Kingdom',
  'united kingdom': 'United Kingdom',

  czechia: 'Czechia',
  'czech republic': 'Czechia',

  croatia: 'Croatia',
  greece: 'Greece'
};

const COUNTRY_CODES = {
  France: 'FR',
  Hungary: 'HU',
  Spain: 'ES',
  Germany: 'DE',
  Italy: 'IT',
  Portugal: 'PT',
  Austria: 'AT',
  Poland: 'PL',
  Belgium: 'BE',
  Netherlands: 'NL',
  Finland: 'FI',
  Ireland: 'IE',
  Malta: 'MT',
  Norway: 'NO',
  'Northern Ireland': 'GB-NIR',
  Switzerland: 'CH',
  'United Kingdom': 'GB',
  Czechia: 'CZ',
  Croatia: 'HR',
  Greece: 'GR'
};


/* =========================================================
   HELPERS
========================================================= */

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}


function fmtDate(value) {
  if (!value) return '';

  const d = new Date(value + 'T00:00:00');

  if (Number.isNaN(d.getTime())) {
    return value;
  }

  return d.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}


function todayISO() {
  return new Date().toISOString().slice(0, 10);
}


function addDays(dateString, days) {
  const d = new Date(dateString + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}


function countryFromDestination(value) {
  const s = String(value || '')
    .trim()
    .toLowerCase();

  for (const [alias, country] of Object.entries(COUNTRY_ALIASES)) {
    if (
      s === alias ||
      s.includes(alias)
    ) {
      return country;
    }
  }

  return null;
}


function countryCode(country) {
  return COUNTRY_CODES[country] || null;
}


function petWeight() {
  return Number(
    pet?.weight_kg ??
    pet?.weight ??
    0
  );
}


/* =========================================================
   STYLES FOR PAWVAGO ENGINE
========================================================= */

function ensureStyles() {

  if ($('pawvagoEngineStyles')) return;

  const style = document.createElement('style');

  style.id = 'pawvagoEngineStyles';

  style.textContent = `

    /* Shared trip checklist (trip-checklist.js). */
    .pv-check-head h3 { margin:0 0 10px; }
    .pv-check-progress { height:10px; background:#eef1f6; border-radius:999px; overflow:hidden; }
    .pv-check-progress span { display:block; height:100%; background:#D9AE5F; transition:width .25s ease; }
    .pv-check-summary { margin:8px 0 4px; font-size:13px; color:#36405a; }
    .pv-check-section { margin-top:16px; }
    .pv-check-section h4 { margin:0 0 4px; font-size:15px; }
    .pv-check-section ul { list-style:none; margin:8px 0 0; padding:0; display:grid; gap:6px; }
    .pv-check-item { display:flex; align-items:center; justify-content:space-between; gap:8px; border:1px solid #e4e7ee; border-radius:12px; padding:8px 12px; min-height:44px; }
    .pv-check-item label { display:flex; gap:10px; align-items:flex-start; cursor:pointer; flex:1; }
    .pv-check-item input { width:20px; height:20px; margin-top:2px; accent-color:#14263D; flex:none; }
    .pv-check-item.is-done span { color:#6b7487; text-decoration:line-through; }
    .pv-check-tag { background:#fbe9e7; color:#8a2a1c; border-radius:999px; padding:1px 8px; font-weight:700; }
    .pv-check-due { color:#14263D; font-weight:700; }
    .pv-check-remove { border:0; background:none; font-size:20px; cursor:pointer; min-width:44px; min-height:44px; color:#5a6477; }
    .pv-check-add { display:flex; gap:8px; margin-top:10px; }
    .pv-check-add input { flex:1; min-height:44px; border:1px solid #cfd5e1; border-radius:10px; padding:0 12px; font:inherit; }
    .pv-check-error { color:#8a2a1c; font-weight:700; }
    .pv-checklist-card .sr-only { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
    /* Airline-only cards stay hidden until the saved trip is an air trip (no flash before ui-fixes.js). */
    .pv-engine:not(.pv-mode-air) [data-pv-transport="air"] { display:none !important; }
    .pv-engine {
      display:grid;
      gap:18px;
      margin-top:18px;
    }

    .pv-card {
      padding:20px;
      border:1px solid rgba(15,23,42,.10);
      border-radius:18px;
      background:#fff;
    }

    .pv-card h3 {
      margin:0 0 12px;
    }

    .pv-grid {
      display:grid;
      grid-template-columns:repeat(
        auto-fit,
        minmax(230px,1fr)
      );
      gap:12px;
    }

    .pv-airline {
      padding:16px;
      border:1px solid rgba(15,23,42,.10);
      border-radius:14px;
    }

    .pv-grid:has(> .pv-cabin-card) { grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr)); }
    .pv-cabin-card { min-width:0; }
    .pv-cabin-card dl { margin:14px 0; }
    .pv-cabin-fact { border-bottom:1px solid #e5e7eb; padding:10px 0; }
    .pv-cabin-fact dt { font-size:.8rem; color:#475569; }
    .pv-cabin-fact dd { margin:5px 0 0; font-weight:650; line-height:1.6; }
    .pv-cabin-card details { margin:12px 0; }
    #pvCarrierPanel { scroll-margin-top:100px; }
    #pvCarrierForm input:not([type=checkbox]), #pvCarrierForm select, .pv-cabin-card select { display:block; width:100%; padding:10px; border:1px solid #cbd5e1; border-radius:10px; margin-top:6px; }
    #pvCarrierForm label { font-size:.85rem; }
    .pv-airline strong {
      font-size:1.05rem;
    }

    .pv-pill {
      display:inline-block;
      padding:5px 9px;
      border-radius:999px;
      font-size:.78rem;
      font-weight:700;
      background:#eef2f7;
      margin-top:8px;
    }

    .pv-ok {
      background:#dcfce7;
      color:#166534;
    }

    .pv-warn {
      background:#fef3c7;
      color:#92400e;
    }

    .pv-bad {
      background:#fee2e2;
      color:#991b1b;
    }

    .pv-row {
      display:flex;
      gap:10px;
      align-items:flex-start;
      padding:10px 0;
      border-bottom:1px solid rgba(15,23,42,.07);
    }

    .pv-row:last-child {
      border-bottom:0;
    }

    .pv-icon {
      width:25px;
      height:25px;
      border-radius:50%;
      display:flex;
      align-items:center;
      justify-content:center;
      font-weight:800;
      flex:0 0 25px;
    }

    .pv-muted {
      opacity:.68;
      font-size:.9rem;
    }

    .pv-timeline {
      display:grid;
      gap:10px;
    }

    .pv-timeline-item {
      padding:12px 14px;
      border-left:3px solid rgba(15,23,42,.18);
      background:#f8fafc;
      border-radius:0 10px 10px 0;
    }

    .pv-timeline-item strong {
      display:block;
    }

    .pv-service {
      padding:14px;
      border:1px solid rgba(15,23,42,.10);
      border-radius:14px;
    }

    .pv-service h4 {
      margin:0 0 6px;
    }

    .pv-disclaimer {
      font-size:.82rem;
      line-height:1.5;
      opacity:.7;
    }

    .pv-empty {
      padding:16px;
      border-radius:14px;
      background:#f8fafc;
    }

    .pv-summary {
      display:grid;
      grid-template-columns:repeat(auto-fit,minmax(150px,1fr));
      gap:10px;
      margin:14px 0 18px;
    }

    .pv-summary-item {
      padding:13px 14px;
      border:1px solid rgba(15,23,42,.08);
      border-radius:12px;
      background:#f8fafc;
    }

    .pv-summary-item strong {
      display:block;
      font-size:1.05rem;
      margin-bottom:3px;
    }

    .pv-summary-item span {
      font-size:.78rem;
      opacity:.68;
    }

  `;

  document.head.appendChild(style);
}


/* =========================================================
   AUTH
========================================================= */

// Temporary hand-off from the visitor's form to a verified session in this browser.
// Keep only planner fields and the expected account id. Never cache email or credentials.
const resumeKey = 'pawvago:pending-journey:v1';
let memoryResume = null, resumedFor = null, authBusy = false;
function storeResume(record) {
  memoryResume = record;
  try {
    if (record) window.localStorage.setItem(resumeKey, JSON.stringify(record));
    else window.localStorage.removeItem(resumeKey);
  } catch (_) { /* A same-tab hand-off still works when storage is disabled. */ }
}
function readResume() {
  let record = memoryResume;
  try { record = JSON.parse(window.localStorage.getItem(resumeKey) || 'null'); } catch (_) {}
  if (!record) return null;
  if (!record.owner || !Number.isFinite(record.expires) || record.expires <= Date.now()) {
    storeResume(null);
    return null;
  }
  return record;
}
function journeyDraft() {
  const record = readResume();
  return user?.id && record?.owner === user.id ? record.draft : null;
}
function rememberJourney(owner, draft, signup) {
  if (!owner) return;
  const previous = readResume();
  const same = previous?.owner === owner ? previous : null;
  if (!draft && !signup) return;
  storeResume({owner, expires: Date.now() + 2 * 60 * 60 * 1000,
    draft: draft || same?.draft || null, signup: signup || !!same?.signup});
}
function resumeSession() {
  const record = readResume();
  if (!record || !user?.id) return false;
  if (record.owner !== user.id) { storeResume(null); return false; }
  if (record.signup && user.email_confirmed_at) {
    storeResume(record.draft ? {...record, signup:false} : null);
    pvConversion('signup_account');
  }
  if (!record.draft || resumedFor === user.id) return false;
  resumedFor = user.id;
  return true;
}
function clearJourney() {
  storeResume(null);
  resumedFor = null;
  window.PawVagoMembers?.reset?.();
}
readResume(); // prune expired data when the browser next opens PawVago

// One anonymous step per open page, even when the planner renders multiple times.
const journeySteps = new Set();
function journeyStep(step) {
  if (journeySteps.has(step) || typeof window.fetch !== 'function') return;
  journeySteps.add(step);
  try {
    window.fetch('/api/route?action=journey-step', {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({step}),
      credentials:'omit', referrerPolicy:'no-referrer', keepalive:true
    }).catch(() => {});
  } catch (_) { /* Statistics never interrupt the planner. */ }
}

const confirmationCopy = {
  en: ['Check your inbox and spam folder. Confirm your email, then log in to continue.', 'Resend confirmation email', 'If confirmation is pending, check your inbox and spam folder.', 'Please wait a minute and try again.', 'Your trip is kept in this browser for 2 hours.'],
  fr: ['Vérifiez votre boîte de réception et vos spams. Confirmez votre adresse, puis connectez-vous.', 'Renvoyer le lien de confirmation', 'Si la confirmation est en attente, vérifiez vos e-mails et vos spams.', 'Patientez une minute et réessayez.', 'Votre voyage est conservé dans ce navigateur pendant 2 heures.'],
  fa: ['صندوق ورودی و پوشهٔ هرزنامه را بررسی کنید. ایمیل را تأیید کنید و سپس وارد شوید.', 'ارسال دوبارهٔ ایمیل تأیید', 'اگر ایمیل هنوز تأیید نشده، صندوق ورودی و پوشهٔ هرزنامه را بررسی کنید.', 'یک دقیقه صبر کنید و دوباره تلاش کنید.', 'اطلاعات سفر تا ۲ ساعت در همین مرورگر می‌ماند.'],
  es: ['Revisa tu correo y la carpeta de spam. Confirma tu correo e inicia sesión.', 'Reenviar correo de confirmación', 'Si la confirmación está pendiente, revisa tu correo y la carpeta de spam.', 'Espera un minuto y vuelve a intentarlo.', 'Tu viaje se conserva en este navegador durante 2 horas.']
};
const confirmText = index => (confirmationCopy[document.documentElement.lang] || confirmationCopy.en)[index];
let resendTimer, resendAfter = 0, resendButton;
function hideResend() {
  if (resendTimer) clearTimeout(resendTimer);
  if (resendButton) { resendButton.hidden = true; resendButton.onclick = null; }
}
function offerResend(email, sent) {
  hideResend();
  if (!resendButton) {
    resendButton = document.createElement('button');
    resendButton.id = 'resendConfirmation';
    resendButton.type = 'button';
    resendButton.className = 'switch-btn';
    $('authNotice').after?.(resendButton);
  }
  const button = resendButton;
  const notice = $('authNotice');
  const message = i => { notice.textContent = confirmText(i) + (readResume()?.draft ? ' ' + confirmText(4) : ''); };
  message(0);
  if (sent) resendAfter = Date.now() + 60000;
  button.hidden = false;
  function tick() {
    const seconds = Math.max(0, Math.ceil((resendAfter - Date.now()) / 1000));
    button.disabled = seconds > 0;
    button.textContent = confirmText(1) + (seconds ? ' (' + seconds + ')' : '');
    if (seconds) resendTimer = setTimeout(tick, 1000);
  }
  button.onclick = async function resend() {
    if (button.disabled || authBusy || $('email').value.trim() !== email) return;
    button.disabled = true;
    resendAfter = Date.now() + 60000;
    let ok = false;
    try {
      const result = await sb.auth.resend({type:'signup', email});
      ok = !result.error;
    } catch (_) {}
    if (button.onclick !== resend) return;
    message(ok ? 2 : 3);
    tick();
  };
  tick();
}
$('email')?.addEventListener('input', () => {
  if (resendButton && !resendButton.hidden) { hideResend(); $('authNotice').textContent = ''; }
});

function auth(newMode) {

  if (authBusy) return;
  hideResend();
  mode = newMode;
  if (mode === 'signup') journeyStep('signup_open');
  $('authNotice').setAttribute('role','status');

  $('authTitle').textContent =
    mode === 'signup'
      ? 'Create your account'
      : 'Welcome back';

  $('authSubtitle').textContent =
    mode === 'signup'
      ? 'Start building your pet travel plan.'
      : 'Log in to continue your PawVago journey.';

  $('authSubmit').textContent =
    mode === 'signup'
      ? 'Create account'
      : 'Log in';

  if ($('switchAuth')) {
    $('switchAuth').textContent = mode === 'signup'
      ? 'Already have an account? Log in'
      : "Don't have an account? Create account";
  }

  // Reasons to sign up are shown for a new account only.
  if ($('authBenefits')) $('authBenefits').hidden = mode !== 'signup';
  if ($('password')) {
    $('password').type = 'password';
    $('password').autocomplete = mode === 'signup' ? 'new-password' : 'current-password';
  }
  $('togglePassword')?.setAttribute('aria-pressed', 'false');

  $('authNotice').textContent = '';
  $('authNotice').className = 'notice';

  $('authModal').classList.remove('hidden');
}


function closeAuth() {
  hideResend();
  if ($('password')) $('password').value = '';
  $('authModal')?.classList.add('hidden');
}


/* =========================================================
   PET
========================================================= */

function openPet() {

  if (!user) {
    auth('login');
    return;
  }

  if (pet) {

    $('petName').value =
      pet.name || '';

    $('species').value =
      pet.species || 'Dog';

    $('weight').value =
      pet.weight_kg ??
      pet.weight ??
      '';

    $('breed').value =
      pet.breed || '';

  } else {

    $('petName').value = '';
    const draft = journeyDraft();
    $('species').value = draft?.species === 'cat' ? 'Cat' : 'Dog';
    $('weight').value = draft?.weight || '';
    $('breed').value = draft?.breed || '';

  }

  $('petModal').classList.remove('hidden');
}


function closePet() {
  pendingTrip = false;
  $('petModal')?.classList.add('hidden');
}


async function savePet(event) {

  event.preventDefault();

  if (!sb || !user?.id) {

    showPetError(
      'Please log in before saving your pet.'
    );

    return;
  }

  const petData = {

    user_id: user.id,

    name:
      $('petName').value.trim(),

    species:
      $('species').value,

    weight_kg:
      Number($('weight').value),

    breed:
      $('breed').value.trim()

  };

  let result;

  if (pet?.id) {

    result = await sb
      .from('pets')
      .update(petData)
      .eq('id', pet.id)
      .eq('user_id', user.id)
      .select()
      .single();

  } else {

    result = await sb
      .from('pets')
      .insert(petData)
      .select()
      .single();

  }

  if (result.error) {

    console.error(
      'Pet save error:',
      result.error
    );

    showPetError(
      result.error.message
    );

    return;
  }

  pet = result.data;

  const resumeTrip = pendingTrip;
  closePet();
  pendingTrip = resumeTrip;

  await loadUserData();

  render();
  if (pendingTrip) openTrip();
}


function showPetError(message) {

  const box =
    $('petModal')?.querySelector('.modal-box');

  if (!box) return;

  let notice =
    box.querySelector('.pv-error');

  if (!notice) {

    notice =
      document.createElement('div');

    notice.className =
      'notice error pv-error';

    box.appendChild(notice);

  }

  notice.textContent = message;
}


/* =========================================================
   TRIP MODAL
========================================================= */

/* Trip planning uses the full journey builder (members-gate.js) in the dashboard "Plan a trip" section,
   filled with the saved trip. */
function openTrip() {
  pendingTrip = true;
  if (!user) { auth('login'); return; }
  if (!pet) { openPet(); return; }
  pendingTrip = false;
  // One saved trip per member here: submitting the builder updates it, or adds it when there is none.
  tripEditingId = journeyDraft() ? null : trip?.id || null;
  if (dashboardSection !== 'trip') { dashboardAction('trip'); return; }
  window.PawVagoMembers?.openBuilder(tripEditingId ? trip : null);
}

function closeTrip() {
  window.PawVagoMembers?.closeBuilder?.();
}

/* Save the builder's route as the member's trip: update the trip being edited, otherwise add one.
   Returns an error message, or '' when saved. */
async function saveTripFromBuilder({from, to, date, fromCode, toCode, mode}) {
  if (!sb || !user?.id) return 'Please log in first.';
  if (!pet?.id) return 'Please save your pet profile first.';
  from = String(from || '').trim(); to = String(to || '').trim();
  if (!from || !to || !date) return 'Please complete all trip fields.';
  const names = new Intl.DisplayNames(['en'], {type:'region'});
  const countryName = code => /^[A-Z]{2}$/.test(code || '') ? (code === 'GB' ? 'United Kingdom' : names.of(code)) : '';
  const data = {
    user_id: user.id,
    pet_id: pet.id,
    origin_country: countryName(fromCode) || countryFromDestination(from) || from,
    origin_city: from,
    destination_country: countryName(toCode) || countryFromDestination(to) || to,
    destination_city: to,
    travel_date: date,
    status: 'planned',
    ...(TRIP_MODES.includes(mode) ? {transport_mode: mode} : {})
  };
  const editing = tripEditingId && trip?.id === tripEditingId;
  const result = editing
    ? await sb.from('trips').update(data).eq('id', tripEditingId).eq('user_id', user.id).select().single()
    : await sb.from('trips').insert(data).select().single();
  if (result.error) { console.error('Trip save error:', result.error); return result.error.message || 'Trip could not be saved.'; }
  if (!editing) pvConversion('other_trip_created');
  if (journeyDraft()) storeResume(null);
  trip = {...result.data, from, to, date};
  tripEditingId = trip.id;
  await loadTravelData();
  if (trip.smart_reminders && window.PawVagoSmartTimeline) {
    try { await window.PawVagoSmartTimeline.sync(sb, {userId: user.id, trip, compliance: tripCompliance()}); }
    catch (e) { console.error('Smart Timeline sync error:', e?.message || e); }
  }
  render();
  return '';
}
window.saveTripFromBuilder = saveTripFromBuilder;



/* =========================================================
   DATABASE
========================================================= */

async function loadUserData() {

  pet = null;
  trip = null;

  if (!sb || !user?.id) {
    return;
  }

  const petResult =
    await sb
      .from('pets')
      .select('*')
      .eq('user_id', user.id)
      .order(
        'created_at',
        { ascending: true }
      )
      .limit(1)
      .maybeSingle();

  if (petResult.error) {

    console.error(
      'Pet loading error:',
      petResult.error
    );

  } else {

    pet =
      petResult.data || null;

  }


  const tripResult =
    await sb
      .from('trips')
      .select('*')
      .eq('user_id', user.id)
      .order(
        'created_at',
        { ascending: false }
      )
      .limit(1)
      .maybeSingle();

  if (tripResult.error) {

    console.error(
      'Trip loading error:',
      tripResult.error
    );

  } else if (tripResult.data) {

    const t =
      tripResult.data;

    trip = {

      ...t,

      from:
        t.origin_city
          ? t.origin_city
          : t.origin_country,

      to:
        t.destination_city
          ? t.destination_city
          : t.destination_country,

      date:
        t.travel_date

    };

  }
}


async function loadTravelData() {

  airlineData = [];
  countryRuleData = [];
  serviceData = [];

  if (!sb || !trip) {
    return;
  }

  const destinationCountry =
    countryFromDestination(trip.to) ||
    trip.destination_country ||
    null;

  if (!destinationCountry) {
    return;
  }

  const destinationCode =
    countryCode(destinationCountry);

  /* Destination document rules come from the compliance engine (compliance-engine.js),
     not from the legacy country_rules table. */

  /* DESTINATION SERVICES */
  const servicesResult =
    await sb
      .from('service_providers')
      .select('*')
      .eq('country_name', destinationCountry)
      .eq('is_active', true)
      .limit(20);

  if (servicesResult.error) {
    console.error('Service loading error:', servicesResult.error);
  } else {
    serviceData = servicesResult.data || [];
  }

  /* Use the reviewed airline snapshot and the supported EU/GB document rules. */
  try {
    // Shared travel engine: one validated policy load and one review filter for every planner.
    if (!window.PawVagoEngine) throw new Error('Travel engine not loaded');
    const policy = await window.PawVagoEngine.policy();
    policySnapshot = policy;
    airlineData = window.PawVagoEngine.airlines(policy).map(a => ({
      id: a.id,
      region: a.region,
      name: a.name,
      notes: a.notes,
      notes_fa: a.notes_fa,
      reviewed_on: a.reviewed_on,
      policy_status: a.policy_status,
      route_rule: a.route_rule,
      nonstop_only: a.nonstop_only,
      cabin_blocked_countries: a.cabin_blocked_countries,
      cabin_blocked_origins: a.cabin_blocked_origins,
      cabin_blocked_destinations: a.cabin_blocked_destinations,
      cabin_country_allowlist: a.cabin_country_allowlist,
      cabin_confirm_routes: a.cabin_confirm_routes,
      cabin_domestic_weight_limit: a.cabin_domestic_weight_limit,
      cabin_regional_max_kg: a.cabin_regional_max_kg,
      cabin_max_kg_exclusive: a.cabin_max_kg_exclusive,
      hold_policy: a.hold || null,
      restricted_breeds: policy.brachycephalic_breeds || {},
      is_active: true,
      airline_rules: [{
        is_active: true,
        cabin_allowed: a.cabin_allowed === true,
        max_combined_weight_kg: a.cabin_max_kg,
        max_pet_weight_kg: a.cabin_pet_max_kg,
        cabin_snub_max_kg: a.cabin_snub_max_kg,
        cabin_snub_nosed_allowed: a.cabin_snub_nosed_allowed,
        carrier_variants: a.cabin_dimension_variants || [],
        carrier_max_linear_cm: a.cabin_max_linear_cm,
        soft_carrier_required: a.soft_carrier === true,
        no_numeric_weight_limit: a.cabin_weight_policy === 'carrier_fit_only',
        carrier_length_cm: a.dimensions_cm?.[0] ?? null,
        carrier_width_cm: a.dimensions_cm?.[1] ?? null,
        carrier_height_cm: a.dimensions_cm?.[2] ?? null,
        carrier_type: a.soft_carrier ? 'Soft-sided carrier' : '',
        requires_reservation: a.reservation_required,
        route_restrictions: 'Exact flight, operating carrier and pet-space acceptance must be confirmed',
        rule_description: 'Official-source policy snapshot reviewed ' + a.reviewed_on +
          '. This does not confirm flight availability, route acceptance or booking.',
        source_url: a.source
      }]
    }));

    // Air stage 1 runs separately (loadAirRoute): airlines are listed only with a verified flight.
    reviewedAirlines = airlineData;
    airlineData = []; routeResult = null; routeOnlyAirlines = [];
    if (tripMode() === 'air') await loadAirRoute();

    // Entry documents and deadlines: compliance-engine.js (see tripCompliance()).
  } catch (error) {
    console.error('Source-reviewed pet rules unavailable:', error);
    airlineData = [];
    countryRuleData = [];
  }
}

/* Air stage 1: which airlines really fly this trip's route on its date (live airline offers via
   /api/flight-routes). Stage 2 (pet policy) uses only the airlines that pass. */
async function loadAirRoute() {
  routeResult = null; routeOnlyAirlines = []; airlineData = []; flightDistanceResult = null;
  if (!trip || !window.PawVagoEngine) return;
  const city = value => String(value || '').split(',')[0].trim();
  const q = {
    fromCity: city(trip.origin_city || trip.from), fromCountry: tripCountryForDocuments(trip.from, trip.origin_country),
    toCity: city(trip.destination_city || trip.to), toCountry: tripCountryForDocuments(trip.to, trip.destination_country),
    date: trip.date
  };
  const [routeAnswer, airportsList] = await Promise.all([window.PawVagoEngine.flightRoutes(q), window.PawVagoEngine.airportData().catch(() => null)]);
  routeResult = routeAnswer;
  // Flight distance between the trip's airports (great circle), plus flown distance of verified itineraries.
  flightDistanceResult = airportsList ? window.PawVagoEngine.flightDistance(airportsList,
    {fromCity: q.fromCity, from: q.fromCountry, toCity: q.toCity, to: q.toCountry}, routeResult) : null;
  const items = window.PawVagoEngine.operators('air', {}, {policy: policySnapshot, route: routeResult}).items;
  const route = new Map(items.map(i => [i.id, i.route]));
  airlineData = reviewedAirlines.filter(a => route.has(a.id)).map(a => ({...a, route: route.get(a.id)}));
  routeOnlyAirlines = items.filter(i => !reviewedAirlines.some(a => a.id === i.id));
}

function renderRouteLine(route) {
  if (!route) return '';
  const kind = route.direct && route.connecting ? cabinText('Direct and connecting flights', 'پرواز مستقیم و با توقف')
    : route.direct ? cabinText('Direct flight', 'پرواز مستقیم') : cabinText('Connecting flight', 'پرواز با توقف');
  const it = route.itineraries?.[0];
  const legs = it ? it.segments.map(sg => (/^[A-Z0-9]{2}$/.test(sg.operating.iata) && sg.operating_flight ? sg.operating.iata + ' ' + sg.operating_flight : sg.operating.name) + ' ' + sg.from + '→' + sg.to +
    (sg.codeshare ? ' (' + cabinText('codeshare, sold as ', 'کدشر، فروش با ') + sg.marketing.iata + ' ' + sg.marketing_flight + ')' : '')).join(' · ') : '';
  const change = (it?.airport_changes || []).map(c => cabinText('Airport change: ' + c.arrive + ' → ' + c.depart, 'تغییر فرودگاه: ' + c.arrive + ' ← ' + c.depart)).join(' · ');
  return `<p class="pv-muted" data-route-verified="1"><strong>${cabinText('Route verified', 'مسیر تأییدشده')}:</strong> ${escapeHtml(kind)}${legs ? ' · ' + escapeHtml(legs) : ''}${change ? ' · <span class="pvj-match-warning">' + escapeHtml(change) + '</span>' : ''}</p>`;
}

/* =========================================================
   AIRLINE ENGINE
========================================================= */

function getActiveRule(airline) {

  const rules =
    Array.isArray(
      airline.airline_rules
    )
      ? airline.airline_rules
      : [];

  const species =
    pet?.species ||
    'Dog';

  return (
    rules.find(
      r =>
        r.is_active !== false &&
        (
          !r.species ||
          r.species.toLowerCase() ===
          species.toLowerCase()
        )
    ) ||
    rules.find(
      r =>
        r.is_active !== false
    ) ||
    null
  );
}


function parseRestrictionList(value) {
  if (!value) return [];

  if (Array.isArray(value)) {
    return value
      .map(item => String(item || '').trim().toLowerCase())
      .filter(Boolean);
  }

  if (typeof value === 'object') {
    return Object.values(value)
      .flatMap(item => Array.isArray(item) ? item : [item])
      .map(item => String(item || '').trim().toLowerCase())
      .filter(Boolean);
  }

  return String(value)
    .split(/[,;|]/)
    .map(item => item.trim().toLowerCase())
    .filter(Boolean);
}

function breedRestrictionText(restrictions) {
  const items = parseRestrictionList(restrictions);
  return items.length ? items.join(', ') : '';
}

function breedIsRestricted(breed, restrictions) {
  const normalizedBreed = String(breed || '').trim().toLowerCase();
  if (!normalizedBreed) return false;

  const items = parseRestrictionList(restrictions);

  return items.some(item => {
    if (!item || item === '*' || item === 'all') return false;

    return (
      normalizedBreed === item ||
      normalizedBreed.includes(item) ||
      item.includes(normalizedBreed)
    );
  });
}

// Weight/size screening is separate from flight availability and border approval.
let cabinCarrier = { kg: '', length: '', width: '', height: '', type: 'soft', comfortable: false };
let cabinCarrierOwner = '';
const cabinAircraft = new Map();
const cabinText = (en, fa) => document.documentElement.lang === 'fa' ? fa : en;
const cabinNum = value => Number(value).toLocaleString(document.documentElement.lang === 'fa' ? 'fa-IR' : 'en', { maximumFractionDigits: 2 });
const cabinDims = dimensions => dimensions.map(cabinNum).join(' × ') + ' ' + cabinText('cm', 'سانتی‌متر');

function readCabinCarrier() {
  const owner = `${user?.id || ''}:${pet?.id || ''}`;
  if (owner === cabinCarrierOwner) return;
  cabinCarrierOwner = owner;
  cabinCarrier = { kg: '', length: '', width: '', height: '', type: 'soft', comfortable: false };
  cabinAircraft.clear();
  try {
    const stored = JSON.parse(localStorage.getItem('pv-cabin-carrier:' + owner) || 'null');
    if (stored && typeof stored === 'object') Object.assign(cabinCarrier, stored);
  } catch (_) {}
}

function renderCabinCarrier() {
  readCabinCarrier();
  const field = (key, en, fa, unit) => `<label>${cabinText(en, fa)} (${unit})<input name="${key}" type="number" min="0.01" max="${key === 'kg' ? 100 : 300}" step="0.01" value="${escapeHtml(cabinCarrier[key])}" required></label>`;
  return `<section class="pv-card" id="pvCarrierPanel"><h3>${cabinText('Check your cabin carrier', 'بررسی کیف کابین شما')}</h3>
    <p>${cabinText('Enter the empty carrier weight and its external dimensions. Results below compare your pet + carrier with each published limit.', 'وزن کیف خالی و ابعاد بیرونی آن را وارد کنید. کارت‌های زیر مجموع وزن حیوان و کیف و سایز آن را با حد مجاز هر ایرلاین مقایسه می‌کنند.')}</p>
    <form id="pvCarrierForm"><div class="pv-grid">
      ${field('kg', 'Empty carrier weight', 'وزن کیف خالی', cabinText('kg', 'کیلوگرم'))}
      ${field('length', 'Length', 'طول', cabinText('cm', 'سانتی‌متر'))}
      ${field('width', 'Width', 'عرض', cabinText('cm', 'سانتی‌متر'))}
      ${field('height', 'Height', 'ارتفاع', cabinText('cm', 'سانتی‌متر'))}
      <label>${cabinText('Carrier type', 'نوع کیف')}<select name="type"><option value="soft" ${cabinCarrier.type === 'soft' ? 'selected' : ''}>${cabinText('Soft-sided', 'نرم و انعطاف‌پذیر')}</option><option value="hard" ${cabinCarrier.type === 'hard' ? 'selected' : ''}>${cabinText('Rigid', 'سخت')}</option></select></label>
    </div><label style="display:flex;align-items:center;gap:8px;margin:14px 0"><input name="comfortable" type="checkbox" style="width:auto" ${cabinCarrier.comfortable ? 'checked' : ''}>${cabinText('My pet can stand, turn and lie down naturally inside the closed carrier.', 'حیوانم داخل کیف بسته می‌تواند طبیعی بایستد، بچرخد و دراز بکشد.')}</label>
    <button class="btn dark" type="submit">${cabinText('Check weight and size', 'بررسی وزن و سایز')}</button>
    <p class="pv-muted">${cabinText('Carrier details are saved on this device for this pet. A green result confirms only the listed weight/size checks, not a reserved pet space.', 'مشخصات کیف برای این حیوان روی همین دستگاه ذخیره می‌شود. نتیجهٔ سبز فقط تطابق وزن و سایز درج‌شده را نشان می‌دهد؛ به معنی رزرو جای حیوان نیست.')}</p></form></section>`;
}

function bindCabinControls() {
  $('pvCarrierForm')?.addEventListener('submit', event => {
    event.preventDefault();
    const form = event.currentTarget;
    for (const key of ['kg','length','width','height']) cabinCarrier[key] = form.elements.namedItem(key).value;
    cabinCarrier.type = form.elements.namedItem('type').value;
    cabinCarrier.comfortable = form.elements.namedItem('comfortable').checked;
    try { localStorage.setItem('pv-cabin-carrier:' + cabinCarrierOwner, JSON.stringify(cabinCarrier)); } catch (_) {}
    render();
    $('pvCarrierPanel')?.scrollIntoView({ block: 'start' });
  });
  document.querySelectorAll('[data-cabin-aircraft]').forEach(select => select.addEventListener('change', () => {
    cabinAircraft.set(select.dataset.cabinAircraft, select.value);
    const id = select.closest('[data-cabin-card]')?.id;
    render();
    if (id) $(id)?.scrollIntoView({block:'center'});
  }));
}

function cabinVariants(rule) {
  return (rule?.carrier_variants || []).filter(v => Array.isArray(v.dimensions_cm) && v.dimensions_cm.length === 3 && v.dimensions_cm.every(n => Number(n) > 0));
}

function tripPolicyCountries() {
  return {
    from: tripCountryForDocuments(trip?.from, trip?.origin_country),
    to: tripCountryForDocuments(trip?.to, trip?.destination_country)
  };
}

/* Breed classification comes from breed-profile.js (shared by every planner). */
function petIsShortNosed() {
  return Boolean(window.PawVagoBreeds?.isBrachycephalic(pet?.species, pet?.breed));
}

/* Official sources disagree on this route: see origin_advisories in compliance-engine.js. */
function tripAdvisories() {
  const {from, to} = tripPolicyCountries();
  return window.PawVagoCompliance?.advisories(policySnapshot, from, to) || [];
}

// Where official sources disagree, a cabin result is never shown as compatible.
// A domestic-only allowance must not be used for international itineraries.
function dashboardCabinMax(airline, rule) {
  const {from,to}=tripPolicyCountries(), limit=airline.cabin_domestic_weight_limit;
  return limit && from===limit.country && to===limit.country ? Number(limit.max_combined_kg) : Number(rule?.max_combined_weight_kg);
}
function dashboardListedHoldBreed(hold) {
  const breeds=window.PawVagoBreeds;
  const species=breeds?.speciesOf(pet?.species) || String(pet?.species||'').toLowerCase();
  const list=hold?.excluded_breeds?.[species] || [];
  const canonical=breeds?.classify(species,pet?.breed)?.canonical;
  return Boolean(breeds?.inList(pet?.breed,list) || breeds?.inList(canonical,list));
}
function airlineResult(airline, rule) {
  const checked = cabinRuleResult(airline, rule);
  const advisory = checked.status === 'Not compatible' ? null : tripAdvisories()[0];
  if (!advisory) return checked;
  return {status: 'Check', cls: 'pv-warn', reason: checked.status === 'Check' ? checked.reason : '', advisory};
}

function cabinRuleResult(airline, rule) {
  const result = (status, cls, reason) => ({ status, cls, reason });
  const fail = (en, fa) => result('Not compatible', 'pv-bad', cabinText(en, fa));
  const wait = (en, fa) => result('Check', 'pv-warn', cabinText(en, fa));
  if (!rule) return wait('Policy not verified.', 'قوانین این ایرلاین تأیید نشده است.');
  if (!rule.cabin_allowed) return fail('Ordinary pets are not accepted in the cabin.', 'حیوان خانگی معمولی در کابین پذیرفته نمی‌شود.');
  if (!['dog','cat'].includes(String(pet?.species || '').toLowerCase())) return wait('This policy covers dogs and cats only.', 'این قوانین فقط برای سگ و گربه بررسی شده است.');
  const dest = String(trip?.destination_country || trip?.to || '').trim().toLowerCase();
  if (['united kingdom','great britain','uk','england','scotland','wales','london'].includes(dest)) return fail('Ordinary cabin pets are not accepted on standard commercial arrivals in Great Britain.', 'در پرواز تجاری معمول ورودی بریتانیای کبیر، حیوان خانگی معمولی در کابین پذیرفته نمی‌شود.');
  const {from, to} = tripPolicyCountries();
  const allowed = airline.cabin_country_allowlist;
  const blocked = airline.cabin_blocked_countries || [];
  // An exclusion published for one direction only: not blocked here, never an acceptance either (below).
  const confirmRoute = (airline.cabin_confirm_routes || []).some(r => (r.from || []).includes(from) && (r.to || []).includes(to));
  if (!confirmRoute && (blocked.includes(from) || blocked.includes(to) ||
      (airline.cabin_blocked_origins || []).includes(from) ||
      (airline.cabin_blocked_destinations || []).includes(to) ||
      (Array.isArray(allowed) && from && to && (!allowed.includes(from) || !allowed.includes(to))))) {
    return fail('The airline excludes cabin pets on this route.', 'این ایرلاین در این مسیر حیوان خانگی را در کابین نمی‌پذیرد.');
  }
  const weight = petWeight();
  if (!(weight > 0)) return wait('Pet weight is missing.', 'وزن حیوان وارد نشده است.');
  const breed = String(pet?.breed || '').toLowerCase().replace(/[-_]/g, ' ');
  const snub = petIsShortNosed();
  if (breedIsRestricted(breed, rule.breed_restrictions) || (rule.cabin_snub_nosed_allowed === false && (snub || dashboardListedHoldBreed(airline.hold_policy)))) return fail('This breed is excluded from the published cabin policy.', 'این نژاد طبق قوانین منتشرشده در کابین پذیرفته نمی‌شود.');
  const max = snub && Number(rule.cabin_snub_max_kg) > 0 ? Number(rule.cabin_snub_max_kg) : dashboardCabinMax(airline,rule);
  const petMax = Number(rule.max_pet_weight_kg);
  if (petMax > 0 && weight > petMax) return fail('Pet weight exceeds the pet-only limit.', 'وزن خود حیوان از سقف مجاز بیشتر است.');
  if (max > 0 && weight >= max) return fail(`The pet alone is ${cabinNum(weight)} kg; the ${cabinNum(max)} kg limit also includes the carrier.`, `وزن خود حیوان ${cabinNum(weight)} کیلوگرم است؛ سقف ${cabinNum(max)} کیلوگرمی شامل وزن کیف هم می‌شود.`);
  const bag = Number(cabinCarrier.kg);
  if (airline.cabin_max_kg_exclusive && max > 0 && bag > 0 && weight + bag >= max - 1e-8) return fail('Pet + carrier must weigh strictly less than the published limit.', 'مجموع وزن حیوان و کیف باید کمتر از سقف اعلام‌شده باشد.');
  if (max > 0 && bag > 0 && weight + bag > max + 1e-8) return fail('Pet + carrier exceeds the combined weight limit.', 'مجموع وزن حیوان و کیف بیشتر از حد مجاز است.');
  const variants = cabinVariants(rule);
  const selection = cabinAircraft.get(airline.id || airline.name);
  const variant = selection !== undefined && selection !== '' ? variants[Number(selection)] : null;
  const limits = variant?.dimensions_cm || [rule.carrier_length_cm,rule.carrier_width_cm,rule.carrier_height_cm];
  const own = [cabinCarrier.length,cabinCarrier.width,cabinCarrier.height].map(Number);
  const ownKnown = own.every(n => n > 0);
  const linear = Number(rule.carrier_max_linear_cm);
  if (ownKnown && linear > 0 && own.reduce((a,b)=>a+b,0) > linear) return fail('The sum of carrier dimensions exceeds the published limit.', 'مجموع طول، عرض و ارتفاع کیف از حد مجاز بیشتر است.');
  const fits = dims => own[2] <= dims[2] && ((own[0] <= dims[0] && own[1] <= dims[1]) || (own[0] <= dims[1] && own[1] <= dims[0]));
  if (ownKnown && (variant || !variants.length) && limits.every(n=>Number(n)>0) && !fits(limits)) return fail('Your carrier exceeds the published dimensions.', 'ابعاد کیف شما بیشتر از سایز مجاز است.');
  if (ownKnown && variants.length && !variant && !variants.some(v=>fits(v.dimensions_cm))) return fail('Your carrier exceeds every published aircraft/cabin variant.', 'ابعاد کیف شما با هیچ‌یک از گزینه‌های منتشرشدهٔ هواپیما یا کلاس تطابق ندارد.');
  const requiredType = variant?.label === 'Hard carrier' ? 'hard' : (rule.soft_carrier_required ? 'soft' : null);
  if (requiredType && cabinCarrier.type !== requiredType) return fail('Your carrier type does not match the selected policy.', 'نوع کیف شما با قانون انتخاب‌شده مطابقت ندارد.');
  if (!(bag > 0) || !ownKnown) return wait('Published carrier limits are shown below. Personal carrier fit has not been checked.', 'حد مجاز وزن و ابعاد کیف در همین کارت درج شده است. تطابق کیف شخصی بررسی نشده است.');
  if (variants.length && !variant) return wait('Select the aircraft or cabin below to finish the size check.', 'برای تکمیل بررسی سایز، نوع هواپیما یا کلاس را در همین کارت انتخاب کنید.');
  if (!limits.every(n=>Number(n)>0) && !(linear > 0)) return wait('The official carrier dimensions have not been verified.', 'سایز مجاز کیف در منبع رسمی هنوز تأیید نشده است.');
  if (!(max > 0) && !rule.no_numeric_weight_limit) return wait('A current numeric weight limit has not been verified.', 'سقف وزن معتبر برای این ایرلاین هنوز تأیید نشده است.');
  if (!cabinCarrier.comfortable) return wait('Confirm that your pet can move naturally inside the closed carrier.', 'توانایی ایستادن، چرخیدن و درازکشیدن طبیعی حیوان داخل کیف بسته را بررسی و تأیید کنید.');
  if (airline.nonstop_only) return wait('Only non-stop flights qualify. Confirm your flight with the airline.', 'فقط پروازهای بدون توقف مجازند. شرایط پرواز را از ایرلاین بپرسید.');
  if (airline.cabin_regional_max_kg > 0) return wait('Regional and transatlantic weight limits differ. Confirm the operating flight and connections.', 'سقف وزن پروازهای منطقه‌ای و فراآتلانتیک متفاوت است؛ پرواز و توقف‌ها را تأیید کنید.');
  if (confirmRoute) return wait('The published cabin exclusion does not cover this direction, but that is not an acceptance. Get written confirmation from the airline.', 'محدودیت منتشرشدهٔ کابین این جهت سفر را شامل نمی‌شود، اما این به معنی پذیرش نیست. از ایرلاین تأیید کتبی بگیرید.');
  return result('Compatible', 'pv-ok', cabinText('Weight and carrier size meet the listed limits. Flight/route approval and pet-space reservation are separate.', 'وزن و سایز کیف با حد مجاز درج‌شده تطابق دارد. پذیرش مسیر و رزرو جای حیوان جداگانه است.'));
}

function renderCabinAirline(airline, rule, result) {
  const key = airline.id || airline.name;
  const variants = cabinVariants(rule);
  const limits = [rule?.carrier_length_cm,rule?.carrier_width_cm,rule?.carrier_height_cm];
  const row = (en, fa, value) => `<div class="pv-cabin-fact"><dt>${cabinText(en,fa)}</dt><dd>${value}</dd></div>`;
  const kg = n => cabinNum(n) + ' ' + cabinText('kg','کیلوگرم');
  const dims = variants.length ? variants.map(v=>`<div>${escapeHtml(v.label)}: <bdi dir="ltr">${cabinDims(v.dimensions_cm)}</bdi></div>`).join('') : limits.every(v=>Number(v)>0) ? `<bdi dir="ltr">${cabinDims(limits)}</bdi>` : Number(rule?.carrier_max_linear_cm)>0 ? cabinText('L + W + H ≤ ', 'مجموع طول + عرض + ارتفاع ≤ ') + cabinNum(rule.carrier_max_linear_cm) + ' ' + cabinText('cm','سانتی‌متر') : cabinText('Not verified', 'تأیید نشده');
  const label = result.advisory ? '○ ' + window.PawVagoCompliance.advisoryHtml(result.advisory, 'label') : result.cls === 'pv-ok' ? cabinText('✓ Weight & size OK','✓ وزن و سایز مناسب') : result.cls === 'pv-bad' ? cabinText('✕ Not suitable for cabin','✕ نامناسب برای کابین') : cabinText('○ More information needed','○ نیاز به تکمیل اطلاعات');
  return `<article class="pv-airline pv-cabin-card" id="pv-airline-${escapeHtml(key.replace(/[^a-z0-9]/gi,'-'))}" data-cabin-card>
    <strong>${escapeHtml(airline.name)}</strong><div><span class="pv-pill ${result.cls}">${label}</span></div>
    ${renderRouteLine(airline.route)}
    <dl>${row('Pet + carrier maximum','حداکثر وزن حیوان + کیف', airline.cabin_regional_max_kg > 0 ? kg(airline.cabin_regional_max_kg) + cabinText(' regional / ',' منطقه‌ای / ') + kg(dashboardCabinMax(airline,rule)) + cabinText(' transatlantic',' فراآتلانتیک') : dashboardCabinMax(airline,rule)>0 ? (airline.cabin_max_kg_exclusive ? cabinText('Less than ','کمتر از ') : '') + kg(dashboardCabinMax(airline,rule)) : rule?.no_numeric_weight_limit ? cabinText('No numeric cap published; carrier fit required','سقف عددی منتشر نشده؛ جاگیری طبیعی در کیف الزامی است') : cabinText('Not verified','تأیید نشده'))}
    ${Number(rule?.max_pet_weight_kg)>0 ? row('Pet-only maximum','حداکثر وزن خود حیوان',kg(rule.max_pet_weight_kg)) : ''}
    ${Number(rule?.cabin_snub_max_kg)>0 ? row('Short-nosed pet + carrier maximum','سقف مجموع وزن برای نژاد پوزه‌کوتاه',kg(rule.cabin_snub_max_kg)) : ''}
    ${row('Carrier limit · L × W × H','سایز مجاز کیف · طول × عرض × ارتفاع',dims)}
    ${row('Your pet + carrier','وزن حیوان شما + کیف',kg(petWeight()) + ' + ' + (Number(cabinCarrier.kg)>0 ? kg(cabinCarrier.kg) + ' = <b>' + kg(petWeight()+Number(cabinCarrier.kg)) + '</b>' : cabinText('carrier weight missing','وزن کیف وارد نشده')))}
    ${row('Your carrier dimensions','ابعاد کیف شما',[cabinCarrier.length,cabinCarrier.width,cabinCarrier.height].every(v=>Number(v)>0) ? `<bdi dir="ltr">${cabinDims([cabinCarrier.length,cabinCarrier.width,cabinCarrier.height])}</bdi>` : cabinText('Not entered','وارد نشده'))}
    ${row('Carrier type','نوع کیف',rule?.soft_carrier_required ? cabinText('Soft-sided','نرم و انعطاف‌پذیر') : cabinText('See policy details','طبق جزئیات قانون'))}</dl>
    ${variants.length ? `<label>${cabinText('Your aircraft / cabin','هواپیما / کلاس شما')}<select data-cabin-aircraft="${escapeHtml(key)}"><option value="">${cabinText('Select an option','انتخاب کنید')}</option>${variants.map((v,i)=>`<option value="${i}" ${String(cabinAircraft.get(key))===String(i)?'selected':''}>${escapeHtml(v.label)}</option>`).join('')}</select></label>` : ''}
    ${result.advisory ? `<p><strong>${window.PawVagoCompliance.advisoryHtml(result.advisory, 'reason')}</strong></p>` : ''}
    ${result.reason ? `<p>${escapeHtml(result.reason)}</p>` : ''}
    <details><summary>${cabinText('Route, breed and booking details','جزئیات مسیر، نژاد و رزرو')}</summary><p>${escapeHtml(cabinText(airline.notes || '',airline.notes_fa || airline.notes || ''))}</p></details>
    ${airline.cabin_domestic_weight_limit ? '<p class="pv-muted">'+cabinText('The cabin limit includes food: add its weight to the carrier. Confirm the exact aircraft and pet space.','وزن غذا نیز در سقف کابین محاسبه می‌شود؛ آن را به وزن کیف اضافه کنید. هواپیما و ظرفیت را تأیید کنید.')+'</p>' : ''}
    <p class="pv-muted">${cabinText('Flight route / pet space: not booked or verified','مسیر پرواز / ظرفیت حیوان: رزرو یا تأیید نشده')}</p>
    ${rule?.source_url ? `<a href="${escapeHtml(rule.source_url)}" target="_blank" rel="noopener noreferrer">${cabinText('Official policy','قوانین رسمی ایرلاین')} ↗</a>` : ''}
    <small style="display:block">${cabinText('Source reviewed: ','تاریخ بررسی منبع: ')}${escapeHtml(airline.reviewed_on || '—')}</small>
  </article>`;
}


/* =========================================================
   COUNTRY DOCUMENT ENGINE
========================================================= */

function humanizeRuleKey(key) {
  const labels = {
    rabies_waiting_days: 'Rabies waiting period',
    echinococcus_required: 'Echinococcus treatment',
    microchip_before_rabies: 'Microchip before rabies vaccination',
    eu_pet_passport_required: 'EU pet passport required',
    maximum_non_commercial_pets: 'Maximum non-commercial pets',
    primary_rabies_minimum_age_weeks: 'Minimum age for primary rabies vaccination'
  };
  if (labels[key]) return labels[key];
  return String(key || '').replaceAll('_', ' ').replace(/\b\w/g, char => char.toUpperCase());
}

function humanizeRuleValue(key, value) {
  if (typeof value === 'boolean') return value ? 'Required' : 'Not required';
  if (value === null || value === undefined || value === '') return 'Not specified';
  if (key === 'maximum_non_commercial_pets') return `Up to ${value} pets`;
  if (key === 'primary_rabies_minimum_age_weeks') return `${value} weeks`;
  return String(value);
}

function cleanRuleDescription(value) {
  return String(value || '')
    .replace(/\bnull\b\s*[×x]\s*\bnull\b\s*[×x]\s*\bnull\b/gi, 'airline-approved carrier dimensions')
    .replace(/\bnull\b/gi, 'not specified');
}

/* Documents and deadlines come from ONE compliance engine for every transport mode. */
function tripCompliance() {
  if (!trip || !window.PawVagoCompliance || !window.PawVagoEngine) return null;
  const ctx = window.PawVagoEngine.context({
    mode: tripMode(), species: pet?.species, breed: pet?.breed, date: trip.date,
    from: tripCountryForDocuments(trip.from, trip.origin_country),
    to: tripCountryForDocuments(trip.to, trip.destination_country)
  });
  return window.PawVagoCompliance.requirements(ctx, policySnapshot || {});
}

const complianceText = value => value ? cabinText(value.en, value.fa) : '';

function buildDocuments() {
  const result = tripCompliance();
  if (!result) return [{title: cabinText('Destination rules not loaded', 'قوانین مقصد بارگیری نشد'), detail: '', verification: 'unavailable'}];
  const rows = result.items.map(item => ({
    title: complianceText(item.title), detail: complianceText(item.detail), due: item.due, planningOnly: item.planningOnly,
    mandatory: item.mandatory, source: item.source, verification: item.verification
  }));
  result.notes.forEach(note => rows.push({title: cabinText('Note', 'نکته'), detail: complianceText(note), note: true}));
  return rows;
}

/* =========================================================
   TIMELINE
========================================================= */

function buildTimeline() {
  if (!trip?.date) return [];
  const result = [{date: trip.date, title: cabinText('Travel day', 'روز سفر'), detail: cabinText('Your planned travel date.', 'تاریخ سفر شما.')}];
  const compliance = tripCompliance();
  (window.PawVagoCompliance?.timeline(compliance) || []).forEach(item => {
    const range = item.due.earliest && item.due.latest && item.due.earliest !== item.due.latest;
    result.push({
      date: item.due.earliest && range ? item.due.earliest : item.due.latest,
      title: complianceText(item.title),
      detail: range
        ? cabinText('Between ' + fmtDate(item.due.earliest) + ' and ' + fmtDate(item.due.latest) + '.', 'بین ' + fmtDate(item.due.earliest) + ' و ' + fmtDate(item.due.latest) + '.')
        : item.planningOnly ? cabinText('Planning target if a new titre is needed: ' + fmtDate(item.due.latest) + '.', 'تاریخ پیشنهادی در صورت نیاز به آزمایش جدید: ' + fmtDate(item.due.latest) + '.')
        : cabinText('Latest date: ' + fmtDate(item.due.latest) + '.', 'آخرین مهلت: ' + fmtDate(item.due.latest) + '.')
    });
  });
  // Operator step for the trip's own transport mode only.
  const step = {
    air: ['Airline booking check', 'بررسی رزرو ایرلاین', 'Confirm pet space, operating carrier and route acceptance before travel.', 'جای حیوان، شرکت مجری پرواز و پذیرش مسیر را پیش از سفر تأیید کنید.'],
    rail: ['Train operator check', 'بررسی شرکت قطار', 'Book your pet’s ticket where the operator requires one and check its carrier rules.', 'در صورت لزوم بلیت حیوان را بخرید و قوانین کیف حمل شرکت قطار را بررسی کنید.'],
    road: ['Road trip check', 'بررسی سفر جاده‌ای', 'Check ferry or tunnel pet rules on your route and plan breaks.', 'قوانین حیوان در کشتی یا تونل مسیر را بررسی و توقف‌ها را برنامه‌ریزی کنید.'],
    bus: ['Bus operator check', 'بررسی شرکت اتوبوس', 'Confirm the bus operator accepts your pet before booking.', 'پیش از رزرو، پذیرش حیوان را از شرکت اتوبوس تأیید کنید.'],
    ferry: ['Ferry operator check', 'بررسی شرکت کشتی', 'Book the pet place (kennel, cabin or car) with the ferry operator.', 'جای حیوان (قفس، کابین یا خودرو) را نزد شرکت کشتی رزرو کنید.']
  }[tripMode()];
  if (step) result.push({date: addDays(trip.date, -7), title: cabinText(step[0], step[1]), detail: cabinText(step[2], step[3])});
  return result.sort((a, b) => a.date.localeCompare(b.date));
}


/* =========================================================
   SERVICES
========================================================= */

function renderServices() {

  if (!serviceData.length) {

    return `

      <div class="pv-empty">

        No destination services are stored yet.

        <div class="pv-muted">
          PawVago will show verified vets,
          pet sitters, pet taxis, hotels and shops
          here when they are available in the database.
        </div>

      </div>

    `;

  }

  return `

    <div class="pv-grid">

      ${serviceData.some(s => s.slug && String(s.city_name).toLowerCase() === 'paris')
        ? '<p class="pv-muted"><a href="/places/paris">See all pet places in Paris on the map →</a></p>'
        : ''}

      ${serviceData
        .slice(0, 12)
        .map(service => `

          <div class="pv-service">

            <h4>
              ${escapeHtml(
                service.name
              )}
            </h4>

            <div class="pv-pill">
              ${escapeHtml(
                ({ vet: 'Vet', pet_shop: 'Pet shop', grooming: 'Groomer', boarding: 'Pet boarding', hotel: 'Pet-friendly hotel', dog_park: 'Dog park', pet_sitter: 'Pet sitter', pet_taxi: 'Pet taxi' })[service.category] ||
                service.category ||
                'Pet service'
              )}
            </div>

            ${
              service.city_name
                ? `
                  <p class="pv-muted">
                    ${escapeHtml(
                      service.city_name
                    )}
                  </p>
                `
                : ''
            }

            ${
              service.address
                ? `
                  <p class="pv-muted">
                    ${escapeHtml(
                      service.address
                    )}
                  </p>
                `
                : ''
            }

            ${
              service.phone
                ? `
                  <p>
                    ${escapeHtml(
                      service.phone
                    )}
                  </p>
                `
                : ''
            }

            ${
              service.website_url
                ? `
                  <a
                    href="${escapeHtml(
                      service.website_url
                    )}"
                    target="_blank"
                    rel="noopener"
                  >
                    Website →
                  </a>
                `
                : ''
            }

            ${
              service.is_verified
                ? `
                  <span class="pv-pill pv-ok">
                    Verified
                  </span>
                `
                : ''
            }

          </div>

        `)
        .join('')}

    </div>

  `;
}


/* =========================================================
   TRIP ENGINE RENDER
========================================================= */

/* One transport mode per saved trip (trips.transport_mode). Airline-only cards are
   marked in the markup, so hiding them never depends on translated heading text. */
const TRIP_MODES = ['air', 'rail', 'road', 'bus', 'ferry'];
function tripMode() {
  return TRIP_MODES.includes(trip?.transport_mode) ? trip.transport_mode : '';
}
function tripModeClass() {
  const m = tripMode();
  return m ? ' pv-mode-' + m : '';
}

function renderEngine() {
  readCabinCarrier();

  if (!trip) {
    return '';
  }

  const destination =
    countryFromDestination(
      trip.to
    ) ||
    trip.destination_country ||
    trip.to;


  /* AIRLINE CARDS */

  let airlineCards = '';

  const routeReasons = {
    not_configured: ['Live flight checking is not connected yet, so PawVago cannot confirm any airline for this route.', 'بررسی زندهٔ پروازها هنوز وصل نشده است، پس پاواگو نمی‌تواند هیچ ایرلاینی را برای این مسیر تأیید کند.'],
    no_connection: ['The airlines’ own offers show no direct or one-stop flight on this date.', 'پیشنهادهای خود ایرلاین‌ها هیچ پرواز مستقیم یا با یک توقف در این تاریخ نشان نمی‌دهد.'],
    no_airport: ['No airport was found for one of these cities.', 'برای یکی از این شهرها فرودگاهی پیدا نشد.'],
    invalid: ['Check the cities and the travel date (today or later, within about 11 months).', 'شهرها و تاریخ سفر را بررسی کنید (از امروز تا حدود ۱۱ ماه بعد).'],
    unavailable: ['The flight data service did not answer. Try again in a moment.', 'سرویس دادهٔ پرواز پاسخ نداد. کمی بعد دوباره امتحان کنید.']
  };
  // Only after the air check ran (air trips); otherwise nothing, rather than a misleading "not available".
  const flightDistanceBlock = flightDistanceResult ? (window.PawVagoGround?.flightDistanceHtml(flightDistanceResult) || '') : '';
  const unverifiedPolicyCards = routeOnlyAirlines.map(i => `<article class="pv-airline" data-airline="${escapeHtml(i.id)}">
    <strong>${escapeHtml(i.name)}</strong><div><span class="pv-pill">${cabinText('Pet policy not verified', 'قوانین حیوان تأیید نشده')}</span></div>
    ${renderRouteLine(i.route)}<p>${cabinText('Not verified - contact the operator.', 'تأیید نشده - با شرکت هواپیمایی تماس بگیرید.')}</p></article>`).join('');
  if (!airlineData.length && !routeOnlyAirlines.length) {
    const reason = routeReasons[routeResult?.status] || routeReasons.unavailable;
    airlineCards = `
      <div class="pv-empty pv-no-route">
        ${cabinText('No verified airline connection found for this route and travel date.', 'هیچ اتصال پروازی تأییدشده‌ای برای این مسیر و تاریخ سفر پیدا نشد.')}
        <div class="pv-muted">${cabinText(...reason)}</div>
      </div>
    `;
  } else if (!airlineData.length) {
    airlineCards = unverifiedPolicyCards;
  } else {
    const evaluatedAirlines = airlineData.map(airline => {
      const rule = getActiveRule(airline);
      return {
        airline,
        rule,
        result: airlineResult(airline, rule)
      };
    });

    const rank = {'Compatible':0, 'Check':1, 'Not compatible':2};
    evaluatedAirlines.sort((a,b)=>(rank[a.result.status] ?? 1)-(rank[b.result.status] ?? 1));
    airlineCards = evaluatedAirlines.map(({airline,rule,result})=>renderCabinAirline(airline,rule,result)).join('') + unverifiedPolicyCards;
  }




  /* Source-reviewed checked-hold comparison for signed-in dashboard.
     We cannot determine eligibility without crate weight, dimensions and
     approval by the operating airline, so never mark this as compatible. */
  const {from: holdFrom, to: holdTo} = tripPolicyCountries();
  const holdAdvisory = tripAdvisories()[0];
  const holdCards = airlineData.filter(a => a.policy_status === "reviewed").map(a => {
    const h = a.hold_policy;
    const snub = petIsShortNosed();
    const gbArrival = ['great britain','united kingdom','uk','england','scotland','wales','london']
      .includes(String(destination || '').trim().toLowerCase());
    const blockedCountries = h?.blocked_countries || [];
    const routeBlocked = blockedCountries.includes(holdFrom) || blockedCountries.includes(holdTo) ||
      (h?.blocked_destinations || []).includes(holdTo) ||
      (h?.blocked_origins || []).includes(holdFrom) ||
      (Array.isArray(h?.country_allowlist) && (!h.country_allowlist.includes(holdFrom) || !h.country_allowlist.includes(holdTo))) ||
      (a.route_rule === 'hold_domestic_tr_only' && holdFrom && holdTo && (holdFrom !== 'TR' || holdTo !== 'TR'));
    const listedBreedBlocked = dashboardListedHoldBreed(h);
    const breedBlocked = listedBreedBlocked || (snub && (h?.snub_nosed_restricted === true ||
      (h?.snub_nosed_dogs_restricted === true && String(pet?.species || '').toLowerCase() === 'dog')));
    const rejected = gbArrival || h?.allowed === false || routeBlocked || breedBlocked;
    const label = gbArrival
      ? 'GB arrival: air cargo normally required, not checked baggage'
      : h?.allowed === false ? 'Not offered by this airline'
      : h?.allowed !== true ? 'Hold eligibility requires individual confirmation'
      : routeBlocked ? cabinText('Checked hold is excluded or unverified for this route', 'بار تحویلی برای این مسیر مستثنا یا تأییدنشده است')
      : listedBreedBlocked ? cabinText('This breed is excluded from new checked-hold bookings','رزرو جدید بار همراه برای این نژاد ممنوع است')
      : breedBlocked ? 'This short-nosed breed is not accepted in the hold'
      : h?.aircraft_only ? `${h.aircraft_only} aircraft only — confirm the aircraft and crate with the airline`
      : a.nonstop_only ? 'Non-stop flights only — confirm with the airline'
      : 'Hold option listed — airline and crate verification required';
    const source = /^https:\/\/[^\s]+$/i.test(h?.source || '') ? h.source : '';
    return `<div class="pv-airline" style="min-width:0">
      <strong>${escapeHtml(a.name)}</strong>
      <p><span class="pv-pill ${rejected ? 'pv-bad' : 'pv-warn'}">${escapeHtml(label)}</span></p>
      ${holdAdvisory && !rejected ? `<p>${window.PawVagoCompliance.advisoryHtml(holdAdvisory, 'reason')}</p>` : ''}
      <div class="pv-muted">Pet: ${escapeHtml(String(pet?.name || 'your pet'))}, ${escapeHtml(String(petWeight() || '?'))} kg;
      combined weight with rigid crate is not known.</div>
      ${h?.min_combined_kg_exclusive ? `<div class="pv-muted">Pet and crate must weigh more than ${escapeHtml(h.min_combined_kg_exclusive)} kg for the hold.</div>` : ''}
      <div class="pv-muted">Hold published maximum: ${h?.regional_max_combined_kg ? escapeHtml(h.regional_max_combined_kg) + ' kg regional / ' + escapeHtml(h.max_combined_kg) + ' kg transatlantic including crate; confirm operating route' : h?.max_combined_kg ? escapeHtml(h.max_combined_kg) + ' kg including crate' : h?.allowed ? 'confirm with airline' : 'n/a'}</div>
      ${h?.max_linear_cm ? `<div class="pv-muted">${cabinText('Combined crate dimensions', 'مجموع طول، عرض و ارتفاع باکس')}: ${escapeHtml(h.max_linear_cm)} cm</div>` : ''}
      <div class="pv-muted">IATA-style rigid transport crate and breed / route acceptance must be confirmed.</div>
      ${source ? `<a href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">Official checked-hold policy →</a>` : ''}
    </div>`;
  }).join('');

  /* TIMELINE */

  const timeline =
    buildTimeline();

  const timelineRows =
    timeline
      .map(item => `

        <div
          class="pv-timeline-item"
        >

          <strong>
            ${fmtDate(
              item.date
            )}
            —
            ${escapeHtml(
              item.title
            )}
          </strong>

          <span class="pv-muted">
            ${escapeHtml(
              item.detail
            )}
          </span>

        </div>

      `)
      .join('');


  const weight =
    petWeight();


  return `

    <div class="pv-engine${tripModeClass()}">


      <div class="pv-card">

        <h3>
          Route intelligence
        </h3>

        <p>

          <strong>
            ${escapeHtml(
              trip.from
            )}
          </strong>

          →

          <strong>
            ${escapeHtml(
              trip.to
            )}
          </strong>

        </p>

        <p class="pv-muted">

          Travel date:
          ${escapeHtml(
            fmtDate(
              trip.date
            )
          )}

        </p>

        <p class="pv-muted">

          Destination detected:
          ${escapeHtml(
            destination
          )}

        </p>

      </div>


      <span id="pv-airline-results" class="pv-anchor" aria-hidden="true"></span>
      <div class="pv-card pv-air-only" data-pv-transport="air">

        <h3>
          Airlines matching your pet
        </h3>
        ${flightDistanceBlock}

        <div class="pv-summary">
          <div class="pv-summary-item">
            <strong>${airlineData.filter(a=>a.policy_status === 'reviewed').length}</strong>
            <span>${cabinText('Reviewed airline policies','قوانین ایرلاین‌های بررسی‌شده')}</span>
          </div>
          <div class="pv-summary-item">
            <strong>${airlineData.filter(a => {
              const r = getActiveRule(a);
              return airlineResult(a, r).status === 'Compatible';
            }).length}</strong>
            <span>${cabinText('Weight & size OK','وزن و سایز مناسب')}</span>
          </div>
          <div class="pv-summary-item">
            <strong>${airlineData.filter(a => {
              const r = getActiveRule(a);
              return a.policy_status === 'reviewed' && airlineResult(a, r).status === 'Check';
            }).length}</strong>
            <span>${cabinText('Missing carrier / policy details','نیاز به اطلاعات کیف یا قانون')}</span>
          </div>
        </div>

        <p class="pv-muted">${cabinText('Cabin weight and carrier-size checks only. No flight search or pet-space reservation is performed. L × W × H means length × width × height.', 'بررسی وزن و سایز کیف کابین؛ جست‌وجوی پرواز یا رزرو جای حیوان انجام نشده است. ترتیب ابعاد: طول × عرض × ارتفاع.')}</p>

        <div class="pv-grid">

          ${airlineCards}

        </div>

      </div>


      <div class="pv-card pv-air-only" data-pv-transport="air">
        <h3>Travel in the aircraft hold (checked pet baggage)</h3>
        <p class="pv-muted">Hold (AVIH) is separate from air cargo/freight. The options below are policy references only, not confirmed travel bookings. Short-nosed breeds and connections can be restricted.</p>
        <div class="pv-grid">${holdCards}</div>
        <p class="pv-muted">Only reviewed carriers have checked-hold policy details. Other airlines are also listed above with an explicit unknown-policy warning. Cabin/hold acceptance must be confirmed by the operating airline.</p><p><a href="/#policy-library" target="_self">Browse the full airline directory →</a></p>
      </div>

      <div class="pv-card" id="pvDocsCard">

        <h3>
          Documents PawVago expects
        </h3>

        <p class="pv-muted">

          Requirements come from the
          PawVago destination-rules database.

        </p>

        ${renderRouteAdvisory('short')}
        ${renderDocumentRows()}

      </div>
      <div class="pv-card pv-checklist-card"><div id="pvChecklist" aria-live="polite"></div></div>


      <div class="pv-card" id="pvTimelineCard">

        <h3>
          Smart timeline
        </h3>

        <div id="pvSmartReminders" class="pv-smart" aria-live="polite"></div>

        ${
          timelineRows
            ? `
              <div class="pv-timeline">
                ${timelineRows}
              </div>
            `
            : `
              <div class="pv-empty">
                No timeline rules are stored yet.
              </div>
            `
        }

      </div>


      <div class="pv-card">

        <h3>
          Destination services
        </h3>

        <p class="pv-muted">

          Vets, pet sitters, pet taxis,
          hotels and shops stored for this
          destination.

        </p>

        ${renderServices()}

      </div>


      <div class="pv-card">

        <h3>
          PawVago data status
        </h3>

        <p class="pv-disclaimer">

          Airline rules, destination rules and
          service providers are database-driven.
          PawVago should verify the applicable
          official rules and operating carrier
          before a booking or international journey.

        </p>

      </div>

    </div>

  `;

}


/* =========================================================
   DASHBOARD
========================================================= */

function tripCountryForDocuments(city, country) {
  const geography = window.PawVagoRouteScope;
  if (!geography) return countryCode(country) || '';
  const parts = String(city || '').split(',');
  const candidates = [...(parts.length > 1 ? [parts.at(-1)] : []), country, city];
  if (candidates.some(value => /northern ireland|irlande du nord|ایرلند شمالی/i.test(String(value || '')))) return 'GB-NIR';
  return candidates.map(value => geography.country(value))
    .find(code => code?.length === 2 && geography.continents(code).length) || '';
}

const VERIFICATION_LABELS = {
  verified: ['Verified source', 'منبع تأییدشده'], needs_confirmation: ['Needs confirmation', 'نیازمند تأیید'],
  unavailable: ['Not verified - contact the authority', 'تأیید نشده - با مرجع تماس بگیرید'], outdated: ['Outdated - check the source', 'قدیمی - منبع را بررسی کنید']
};
function renderDocumentRows(rows = buildDocuments()) {
  return rows.map(({title, detail, due, mandatory, source, verification, note, planningOnly}) => {
    const dueText = due?.earliest && due?.latest && due.earliest !== due.latest
      ? cabinText('Between ' + fmtDate(due.earliest) + ' and ' + fmtDate(due.latest), 'بین ' + fmtDate(due.earliest) + ' و ' + fmtDate(due.latest))
      : due?.latest && planningOnly ? cabinText('Planning target if a new titre is needed: ' + fmtDate(due.latest), 'تاریخ پیشنهادی در صورت نیاز به آزمایش جدید: ' + fmtDate(due.latest))
      : due?.latest ? cabinText('By ' + fmtDate(due.latest), 'تا ' + fmtDate(due.latest)) : '';
    const label = VERIFICATION_LABELS[verification];
    return `
    <div class="pv-row${note ? ' pv-row-note' : ''}">
      <span class="pv-icon pv-warn" aria-hidden="true">${note ? 'i' : '○'}</span>
      <div><strong>${escapeHtml(title)}</strong>${mandatory ? ` <small class="pv-pill">${cabinText('Mandatory', 'اجباری')}</small>` : ''}
        ${detail ? `<div class="pv-muted">${escapeHtml(detail)}</div>` : ''}
        ${dueText ? `<div><strong>${escapeHtml(dueText)}</strong></div>` : ''}
        ${label ? `<small class="pv-muted" data-verification="${escapeHtml(verification)}">${cabinText(...label)}</small>` : ''}
        ${/^https:\/\//.test(source || '') ? ` · <a href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">${cabinText('Official source', 'منبع رسمی')} ↗</a>` : ''}
      </div>
    </div>`;
  }).join('');
}

const renderRouteAdvisory = variant => (tripCompliance()?.advisories || [])
  .map(a => window.PawVagoCompliance.advisoryHtml(a, variant)).join('');

function renderDocumentsView(content) {
  const heading = cabinText('Travel documents', 'مدارک سفر');
  const route = trip ? [trip.from, trip.to].filter(Boolean).map(place =>
    '<bdi>' + escapeHtml(place) + '</bdi>').join(' → ') : '';
  const compliance = trip ? tripCompliance() : null;
  // Deadlines are only claimed where the engine computed them from a structured rule.
  const structured = ['eu-passport', 'eu-third-country', 'gb'].includes(compliance?.regime);
  const status = structured
    ? cabinText('Checklist for non-commercial travel with a dog or cat, with deadlines worked back from your travel date. Check transit and carrier requirements for your itinerary.', 'چک‌لیست سفر غیرتجاری با سگ یا گربه، با مهلت‌هایی که از تاریخ سفر شما حساب شده‌اند. شرایط ترانزیت و شرکت حمل‌کننده را برای برنامهٔ سفر خود بررسی کنید.')
    : compliance?.regime === 'official-checklist'
      ? cabinText('Preparation checklist from the destination’s official source. Deadlines are in that source; confirm them with its veterinary authority.', 'چک‌لیست آماده‌سازی از منبع رسمی کشور مقصد. مهلت‌ها در همان منبع آمده است؛ آن‌ها را با مرجع دامپزشکی مقصد تأیید کنید.')
      : cabinText('Preparation checklist. Destination-specific requirements still need confirmation from its veterinary authority.', 'چک‌لیست آماده‌سازی. الزامات ویژهٔ مقصد را از مرجع دامپزشکی کشور مقصد تأیید کنید.');
  const sourceLinks = [...new Set(compliance?.sources || [])].filter(source => /^https:\/\//i.test(source)).map(source =>
    `<p><a href="${escapeHtml(source)}" target="_blank" rel="noopener noreferrer">${cabinText('Official source', 'منبع رسمی')}: ${escapeHtml(new URL(source).hostname)} ↗</a></p>`).join('');
  content.innerHTML = `
    <section class="pv-card" aria-labelledby="dashboardDocumentsHeading">
      <h2 id="dashboardDocumentsHeading" tabindex="-1">${heading}</h2>
      ${trip
        ? `<p>${route} · ${escapeHtml(fmtDate(trip.date))}</p>
           <p>${status}</p>${renderRouteAdvisory('full')}${renderDocumentRows(buildDocuments())}${sourceLinks}`
        : `<p>${cabinText('Plan a trip to see the required documents for your route.', 'سفرت را ثبت کن تا مدارک لازم برای مسیرت نمایش داده شود.')}</p>
           <button type="button" class="btn dark" id="documentsPlanTrip">${cabinText('Plan a trip', 'برنامه‌ریزی سفر')}</button>`}
    </section>`;
  $('documentsPlanTrip')?.addEventListener('click', () => openTrip());
}

let dashboardSection = 'dashboard';

// "Plan a trip": the full journey builder (members-gate.js mounts it in this slot), then the analysis of the saved trip.
function renderTripCard() {
  return `<div id="pvTripBuilderSlot" aria-labelledby="pvj-heading"></div>${trip ? renderEngine() : ''}`;
}

function bindTripCard() {
  bindCabinControls();
  $('newTrip')?.addEventListener('click', () => openTrip());
  $('trip')?.addEventListener('click', () => openTrip());
  $('editTrip')?.addEventListener('click', () => openTrip(true));
}

function render() {

  const content =
    $('dashboardContent');

  if (!content) return;


  if (!user) {

    content.innerHTML = `

      <div class="empty">

        <h2>
          Your PawVago dashboard
        </h2>

        <p>
          Create an account to continue.
        </p>

        <button
          class="btn dark"
          id="dlogin"
        >
          Log in
        </button>

      </div>

    `;

    $('dlogin').onclick =
      () => auth('login');

    return;
  }


  if (dashboardSection === 'trip') {
    content.innerHTML = renderTripCard();
    bindTripCard();
    return;
  }

  if (dashboardSection === 'documents') {
    renderDocumentsView(content);
    return;
  }

  content.innerHTML = `


    <div class="dash-card">

      <h2>
        Pet profile
      </h2>

      ${
        pet

          ? `

            <p>

              <b>
                ${escapeHtml(
                  pet.name
                )}
              </b>

              ·

              ${escapeHtml(
                pet.species
              )}

              ·

              ${escapeHtml(
                pet.weight_kg ??
                pet.weight ??
                ''
              )}

              kg

              ${
                pet.breed
                  ? `
                    ·
                    ${escapeHtml(
                      pet.breed
                    )}
                  `
                  : ''
              }

            </p>

            <button
              class="btn"
              id="edit"
            >
              Edit profile
            </button>

          `

          : `

            <div class="empty">

              <p>
                Add your pet before planning a trip.
              </p>

              <button
                class="btn dark"
                id="add"
              >
                Add pet profile
              </button>

            </div>

          `
      }

    </div>


    ${renderTripCard()}

  `;


  bindTripCard();
  mountChecklist();
  mountSmartReminders();
  // The trip builder ("Plan a trip", with the route preview) also sits on the dashboard home, under the pet
  // profile, once a pet is saved. Opened once, without scrolling; later redraws keep what the member typed.
  if (pet && window.PawVagoMembers && !window.PawVagoMembers.isOpen?.()) {
    tripEditingId = journeyDraft() ? null : trip?.id || null;
    window.PawVagoMembers.openBuilder(tripEditingId ? trip : null, {scroll: false});
  }
  $('add')?.addEventListener('click', openPet);
  $('edit')?.addEventListener('click', openPet);
}

/* One checklist for every transport mode, saved per trip in trip_tasks (trip-checklist.js). */
function mountChecklist() {
  const old = $('pvChecklist');
  if (typeof old?.cloneNode !== 'function' || !trip || !window.PawVagoChecklist) return;
  const box = old.cloneNode(false); // fresh element: no listeners from an earlier mount
  old.replaceWith(box);
  window.PawVagoChecklist.mount(box, {client: sb, userId: user?.id, trip, mode: tripMode(), compliance: tripCompliance()});
}
/* Smart Timeline email reminders for the trip (smart-timeline.js, saved in trip_reminders). */
function mountSmartReminders() {
  const old = $('pvSmartReminders');
  if (typeof old?.cloneNode !== 'function' || !trip?.id || !window.PawVagoSmartTimeline) return;
  const box = old.cloneNode(false);
  old.replaceWith(box);
  window.PawVagoSmartTimeline.mount(box, {client: sb, userId: user?.id, email: user?.email, trip, compliance: tripCompliance()});
}
// A mode change redraws the dashboard: timeline steps and checklist transport items follow the mode.
document.addEventListener?.('pawvago:trip-mode', async () => {
  if (tripMode() === 'air' && !routeResult) { await loadAirRoute(); }
  render();
});


/* =========================================================
   AUTH SUBMIT
========================================================= */

async function submitAuth(event) {
  event.preventDefault();
  if (authBusy) return;
  const notice = $('authNotice');
  const error = message => { notice.textContent = message; notice.className = 'notice error'; };
  if (!sb) return error('Supabase is not configured.');
  const email = $('email').value.trim();
  const password = $('password').value;
  const signup = mode === 'signup';
  const draft = window.PawVagoMembers?.capture?.();
  authBusy = true;
  $('authSubmit').disabled = true;
  if ($('switchAuth')) $('switchAuth').disabled = true;
  notice.className = 'notice';
  notice.textContent = '';
  hideResend();
  try {
    const result = signup
      ? await sb.auth.signUp({email, password})
      : await sb.auth.signInWithPassword({email, password});
    if (result.error) {
      if (result.error.code === 'email_not_confirmed') return offerResend(email, false);
      return error(result.error.message || confirmText(3));
    }
    const sessionUser = result.data.session?.user;
    // A signup response without a session is not an authenticated user.
    if (signup) journeyStep('signup_requested');
    rememberJourney(sessionUser?.id || result.data.user?.id, draft, signup);
    if (!sessionUser) {
      $('password').value = '';
      if (signup) {
        mode = 'login';
        $('authTitle').textContent = 'Welcome back';
        $('authSubmit').textContent = 'Log in';
        $('password').autocomplete = 'current-password';
        if ($('authBenefits')) $('authBenefits').hidden = true;
        if ($('switchAuth')) $('switchAuth').textContent = "Don't have an account? Create account";
        $('authSubtitle').textContent = 'Log in to continue your PawVago journey.';
        return offerResend(email, true);
      }
      return error(confirmText(3));
    }
    closeAuth();
    await refresh();
    if (user && resumedFor !== user.id) show('dashboard');
  } catch (_) {
    error(confirmText(3));
  } finally {
    authBusy = false;
    $('authSubmit').disabled = false;
    if ($('switchAuth')) $('switchAuth').disabled = false;
  }
}


/* =========================================================
   REFRESH AUTH UI
========================================================= */

async function refresh() {

  if (sb) {

    const sessionResult =
      await sb.auth.getSession();

    user =
      sessionResult.data.session?.user ||
      null;

  }


  if (user) {
    const owner = user.id;
    await loadUserData();
    await loadTravelData();
    if (user?.id !== owner) return;
    if (resumeSession()) {
      closeAuth();
      dashboardSection = 'dashboard';
      show('dashboard');
      if (!pet) { pendingTrip = true; openPet(); }
    }
  }

  const actions =
    $('authActions');

  if (!actions) return;


  actions.innerHTML =

    user

      ? `

        <button
          class="btn dark"
          id="dashBtn"
        >
          Dashboard
        </button>

      `

      : `

        <button
          class="btn ghost"
          id="loginBtn"
        >
          Log in
        </button>

        <button
          class="btn dark"
          id="signupBtn"
        >
          Create account
        </button>

      `;


  $('loginBtn')?.addEventListener(
    'click',
    () => auth('login')
  );

  $('signupBtn')?.addEventListener(
    'click',
    () => auth('signup')
  );

  $('dashBtn')?.addEventListener(
    'click',
    () => dashboardAction('dashboard')
  );

  if (user && typeof location !== 'undefined' && location.hash === '#dashboard' && !$('dashboardView')?.classList.contains('active')) show('dashboard');


  if (
    $('dashboardView')?.classList.contains(
      'active'
    )
  ) {

    render();

  }

}


/* =========================================================
   VIEW NAVIGATION
========================================================= */

function show(view) {

  document
    .querySelectorAll('.view')
    .forEach(element => {

      element.classList.remove(
        'active'
      );

    });


  const target =
    $(view + 'View');

  if (target) {

    target.classList.add(
      'active'
    );

  }


  // The dashboard has its own history entry (#dashboard), so the browser Back button returns to the page before it.
  if (typeof history !== 'undefined' && typeof location !== 'undefined' && history.pushState) {
    if (view === 'dashboard' && location.hash !== '#dashboard') history.pushState(null, '', '#dashboard');
    if (view !== 'dashboard' && location.hash === '#dashboard') history.replaceState(null, '', '#top');
  }

  if (view === 'dashboard') {

    render();

  }


  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
}

/* Back/forward and in-page links (logo, menu anchors) while the dashboard is open: return to the home page
   and go to the requested section. Opening #dashboard directly shows the dashboard once signed in. */
function syncViewWithHash() {
  const onDashboard = $('dashboardView')?.classList.contains('active');
  if (location.hash === '#dashboard') {
    if (!onDashboard && user) show('dashboard');
    return;
  }
  if (!onDashboard) return;
  show('home');
  const id = decodeURIComponent(location.hash.slice(1));
  requestAnimationFrame(() => {
    const target = id && id !== 'top' ? document.getElementById(id) : null;
    if (target) target.scrollIntoView({block: 'start'});
    else window.scrollTo(0, 0);
  });
}
if (typeof window.addEventListener === 'function') {
  window.addEventListener('hashchange', syncViewWithHash);
  window.addEventListener('popstate', syncViewWithHash);
}


/* =========================================================
   STATIC EVENTS
========================================================= */


function dashboardAction(action) {
  dashboardSection = action;
  show('dashboard');
  document.querySelectorAll('.side-nav button').forEach(button => {
    const active = button.dataset.dashboardAction === action;
    button.classList.toggle('side-active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
  if (action === 'pets') { openPet(); return; }
  if (action === 'trip') {
    openTrip();
    return;
  }
  if (action === 'documents') {
    $('dashboardDocumentsHeading')?.focus({preventScroll:true});
    return;
  }
  if (action === 'places') {
    const content = $('dashboardContent');
    content.innerHTML = '<div class="dash-card"><h2>Destination places</h2><p>Services available for your current trip.</p>' +
      (trip ? renderServices() : '<p>Plan a trip to explore destination services.</p>') +
      '<button class="btn dark" id="placesTrip">Plan a new trip</button></div>';
    $('placesTrip').onclick = () => openTrip();
    return;
  }
  if (action === 'community') {
    $('dashboardContent').innerHTML = '<div class="dash-card"><h2>PawVago community</h2><p>Connect with PawVago and share your pet travel experience.</p><p><a href="https://www.facebook.com/profile.php?id=61596122516525" target="_blank" rel="noopener noreferrer">Facebook →</a></p><p><a href="https://www.instagram.com/pawvago.ai/" target="_blank" rel="noopener noreferrer">Instagram →</a></p><p><a href="https://www.youtube.com/@pawvagotravel" target="_blank" rel="noopener noreferrer">YouTube →</a></p></div>';
  }
}

function bindStaticEvents() {

  document.querySelectorAll('.side-nav button').forEach(button => {
    button.addEventListener('click', () => dashboardAction(button.dataset.dashboardAction));
  });
  document.querySelectorAll('[data-home-link]').forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();
      show('home');
      location.hash = '#top';
    });
  });


  ensureStyles();

  $('pvLanguage')?.addEventListener('change', () => setTimeout(() => { if ($('dashboardView')?.classList.contains('active')) render(); }, 0));


  $('loginBtn')?.addEventListener(
    'click',
    () => auth('login')
  );


  $('signupBtn')?.addEventListener(
    'click',
    () => auth('signup')
  );


  $('heroSignup')?.addEventListener(
    'click',
    () => auth('signup')
  );


  $('ctaSignup')?.addEventListener(
    'click',
    () => auth('signup')
  );


  // Watch Demo is managed by demo.js; no competing scroll action.


  $('closeModal')?.addEventListener(
    'click',
    closeAuth
  );


  $('closePet')?.addEventListener(
    'click',
    closePet
  );


  $('authForm')?.addEventListener(
    'submit',
    submitAuth
  );


  $('petForm')?.addEventListener(
    'submit',
    savePet
  );


  // Show or hide the password while typing it.
  $('togglePassword')?.addEventListener('click', () => {
    const field = $('password');
    if (!field) return;
    const show = field.type === 'password';
    field.type = show ? 'text' : 'password';
    $('togglePassword').setAttribute('aria-pressed', String(show));
    field.focus();
  });


  $('switchAuth')?.addEventListener(
    'click',
    () => {

      auth(
        mode === 'signup'
          ? 'login'
          : 'signup'
      );

    }
  );


  $('logoutBtn')?.addEventListener(
    'click',
    async () => {

      if (sb) {

        await sb.auth.signOut();

      }

      user = null;
      clearJourney();
      pet = null;
      trip = null;

      airlineData = [];
      countryRuleData = [];
      serviceData = [];

      await refresh();

      show('home');

    }
  );


  document
    .querySelectorAll(
      '[data-view]'
    )
    .forEach(link => {

      link.addEventListener(
        'click',
        event => {

          event.preventDefault();

          show(
            link.dataset.view
          );

        }
      );

    });


  if (sb) {

    // Return immediately: Supabase calls inside the auth callback can
    // wait on the same auth lock and freeze login/data loading.
    sb.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user || null;
      const changed = user?.id !== nextUser?.id;
      if (_event === 'SIGNED_OUT' || (changed && user?.id)) clearJourney();
      user = nextUser;
      if (!user) {
        pet = null;
        trip = null;
        pendingTrip = false;
      }
      if ((changed && !authBusy) || _event === 'INITIAL_SESSION' || _event === 'SIGNED_OUT') {
        setTimeout(() => refresh().catch(console.error), 0);
      }
    });

  }

}


/* =========================================================
   START
========================================================= */

ensureStyles();

bindStaticEvents();

refresh();

// Records a conversion in Rampify (signup and first save of a trip) so search traffic can be tied to real sign-ups.
// Labels start with Rampify's goal name. No personal data is sent.
function pvConversion(label) {
  try { if (window.rampify && typeof window.rampify.trackConversion === 'function') window.rampify.trackConversion({label}); }
  catch (e) { /* analytics must never break the app */ }
}


/* /#login (used after a password reset) opens the login dialog for signed-out visitors. */
if (typeof location !== 'undefined' && location.hash === '#login') {
  setTimeout(() => {
    history.replaceState(null, '', location.pathname + location.search);
    if (!user) auth('login');
  }, 700);
}
