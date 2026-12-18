/* PawVago dashboard: choose Air, Train or Car for the saved trip and see that option's rules and documents. */
(() => {
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'}[c]));
  const $ = id => document.getElementById(id);
  const STORE = 'pawvago-dashboard-mode';

  const MODES = {
    air: {icon: '✈', title: 'Air', desc: 'Airline cabin and hold rules for your pet.'},
    rail: {icon: '🚆', title: 'Train', desc: 'Train operator pet rules in your countries.'},
    road: {icon: '🚗', title: 'Car', desc: 'Distance, driving time and pet services.'}
  };
  // Mode-specific preparation. Entry documents are shared by all modes and listed in "Documents PawVago expects".
  const RULES = {
    air: [
      'Reserve your pet’s place with the airline when you book; pet spaces on each flight are limited.',
      'Check the airline’s cabin limits: combined weight of pet and carrier, and the carrier’s length × width × height.',
      'For the hold, use a rigid crate that meets the airline’s size and ventilation rules.',
      'Some airlines need a vet health certificate issued shortly before the flight; check the deadline in your airline’s guide.',
      'Short-nosed breeds are refused in the hold by many airlines; check the breed list before booking.',
      'Confirm the rules of every airline on the route, including connecting flights.'
    ],
    rail: [
      'Buy a ticket for your pet if the train operator requires one.',
      'Small pets usually travel in a closed carrier; larger dogs often need a lead and, with some operators, a muzzle.',
      'Check each operator’s carrier size and weight limits below.',
      'On international trains, carry the same entry documents as for any border crossing.',
      'Some services, such as Eurostar, do not carry pets other than assistance dogs.'
    ],
    road: [
      'Secure your pet with a fixed carrier, crate or car harness.',
      'Plan breaks for water and a walk about every 2 hours.',
      'Never leave your pet alone in a parked car.',
      'At land borders, carry the same entry documents as for flying.',
      'Ferries and car tunnels have their own pet check-in rules; check them before booking.'
    ]
  };

  let policyPromise = null;
  const policy = () => policyPromise || (policyPromise = (window.PawVagoEngine ? window.PawVagoEngine.policy() : Promise.reject()).catch(() => { policyPromise = null; return null; }));
  const codeOf = (value, countries) => {
    const s = String(value || '').trim();
    if (!s) return null;
    if (/^[A-Z]{2}$/.test(s)) return s;
    const low = s.toLowerCase();
    const hit = (countries || []).find(c => c.name?.toLowerCase() === low) ||
      (countries || []).find(c => low.endsWith(', ' + c.name?.toLowerCase()) || low.includes(c.name?.toLowerCase()));
    if (hit) return hit.code;
    try { return typeof countryCode === 'function' ? countryCode(s) : null; } catch (_) { return null; }
  };

  function state() {
    let t = null, p = null;
    try { if (typeof trip !== 'undefined' && trip) t = trip; } catch (_) {}
    try { if (typeof pet !== 'undefined' && pet) p = pet; } catch (_) {}
    const engine = document.querySelector('.pv-engine');
    if (!engine || !t) return {engine: null};
    const name = p?.name || 'your pet';
    const kg = Number(p?.weight_kg ?? p?.weight ?? 0) || null;
    const breed = p?.breed || '';
    const species = String(p?.species || 'dog').toLowerCase().startsWith('cat') ? 'cat' : 'dog';
    return {engine, t, p, name, kg, breed, species, snub: Boolean(window.PawVagoBreeds?.isBrachycephalic(species, breed))};
  }

  // The transport mode belongs to the saved trip (trips.transport_mode), not to the browser.
  // A per-trip local copy is kept only as an offline fallback.
  let mode = '';
  const localKey = t => STORE + ':' + (t?.id || 'draft');
  function modeFor(t) {
    if (MODES[t?.transport_mode]) return t.transport_mode;
    try { const m = localStorage.getItem(localKey(t)); if (MODES[m]) return m; } catch (_) {}
    return '';
  }
  async function saveMode(t, m) {
    t.transport_mode = m;
    try { localStorage.setItem(localKey(t), m); } catch (_) {}
    try {
      if (typeof sb === 'undefined' || !sb || !t.id) return;
      const {error} = await sb.from('trips').update({transport_mode: m}).eq('id', t.id);
      if (error) console.warn('PawVago: transport mode not saved', error.message);
    } catch (_) {}
  }

  function tagAirCards(engine) {
    // Airline cards are marked in app.js markup (data-pv-transport="air"); headings are
    // translated into 8 languages, so text matching must never decide visibility.
    engine.querySelectorAll(':scope > .pv-card').forEach(card => {
      const h = card.querySelector('h3')?.textContent || '';
      if (/Documents PawVago expects|مدارک مورد انتظار/i.test(h) || card.querySelector('[aria-labelledby="dashboardDocumentsHeading"]')) card.id = card.id || 'pvDocsCard';
    });
    Object.keys(MODES).forEach(k => engine.classList.toggle('pv-mode-' + k, mode === k));
  }

  const groundCache = new Map();
  async function fillPanel(d) {
    const panel = $('pvModePanel');
    if (!panel) return;
    const key = mode + '|' + d.t.from + '|' + d.t.to;
    if (panel.dataset.key === key) return;
    panel.dataset.key = key;
    if (!mode) {
      panel.innerHTML = '<p class="pv-mode-hint">Choose how you are travelling to see that option’s rules and documents.</p>';
      return;
    }
    const m = MODES[mode];
    const head = '<div class="pv-mode-panel-head"><span aria-hidden="true">' + m.icon + '</span><div><h3>' +
      esc(mode === 'air' ? 'Flying with ' : mode === 'rail' ? 'Taking the train with ' : 'Driving with ') + esc(d.name) + '</h3>' +
      '<p dir="ltr" style="text-align:start"><bdi>' + esc(d.t.from) + '</bdi> → <bdi>' + esc(d.t.to) + '</bdi></p></div></div>';
    const rules = '<div class="pv-mode-rules"><h4>Rules for this option</h4><ul>' +
      RULES[mode].map(r => '<li>' + esc(r) + '</li>').join('') + '</ul></div>';
    const docs = '<div class="pv-mode-docs"><h4>Documents</h4><p>Entry documents for your destination are the same for every transport option.</p>' +
      '<button type="button" class="pv-mode-link" data-pv-scroll="pvTimelineCard">See the document timeline ↓</button></div>';
    let live = '';
    // Air: no extra 'Airline matches' box; the journey preview has its own link to the airline cards.
    if (mode === 'air') live = '';
    else live = '<div class="pv-mode-live pvj-ground" id="pvModeGround" aria-live="polite"><p class="pvj-ground-loading">' +
      (mode === 'rail' ? 'Loading train operator rules…' : 'Calculating the road route…') + '</p></div>';
    // pvModeDocsSlot: the trip builder's document checklist and 'Before you book' notes move here (dashboard-docs.js).
    panel.innerHTML = head + '<div class="pv-mode-grid">' + rules + docs + '</div>' + '<div id="pvModeDocsSlot" class="pv-mode-docs-slot"></div>' + live;
    panel.querySelectorAll('[data-pv-scroll]').forEach(b => b.addEventListener('click', () => {
      const target = b.dataset.pvScroll === 'pvAirStart' ? document.querySelector('.pv-engine .pv-air-only') : $(b.dataset.pvScroll);
      target?.scrollIntoView({behavior: 'smooth', block: 'start'});
    }));
    if (mode === 'air') return;

    const ground = window.PawVagoGround;
    const box = $('pvModeGround');
    if (!ground || !window.PawVagoEngine) { box.textContent = 'Train and road information could not be loaded.'; return; }
    const pol = await policy();
    const from = codeOf(d.t.origin_country || d.t.from, pol?.countries), to = codeOf(d.t.destination_country || d.t.to, pol?.countries);
    const nameOf = c => pol?.countries?.find(x => x.code === c)?.name || c;
    // One shared trip context: the pet and route entered once, reused by every transport mode.
    const trip = window.PawVagoEngine.context({mode, from, to, fromName: nameOf(from), toName: nameOf(to),
      species: d.species, breed: d.breed, petKg: d.kg, originCity: d.t.origin_city, destCity: d.t.destination_city, date: d.t.travel_date});
    if (!from || !to) { box.innerHTML = '<p>PawVago could not recognise the countries of this trip. Edit the trip and choose the countries from the list.</p>'; return; }
    const ck = key + '|' + from + to;
    if (groundCache.has(ck)) { box.innerHTML = groundCache.get(ck); return; }
    if (mode === 'rail') {
      const html = await ground.railHtml(trip);
      if (box.isConnected) { box.innerHTML = html; groundCache.set(ck, html); }
    } else {
      const inner = document.createElement('div');
      box.replaceChildren(inner);
      box.insertAdjacentHTML('beforeend', ground.roadTips({snub: d.snub}));
      await ground.loadRoad(inner, trip);
      if (box.isConnected && box.querySelector('.pvj-ground-stats')) groundCache.set(ck, box.innerHTML);
    }
  }

  function render() {
    const d = state();
    if (!d.engine) return;
    mode = modeFor(d.t);
    tagAirCards(d.engine);
    $('pvRoadPremium')?.remove();
    let x = $('pvTripPremium');
    if (!x) {
      x = document.createElement('section');
      x.id = 'pvTripPremium';
      x.className = 'pv-premium';
      x.innerHTML = '<div class="pv-kicker">PAWVAGO TRIP INTELLIGENCE</div>' +
        '<h2>Travel options for ' + esc(d.name) + (d.kg ? ' · ' + esc(d.kg) + ' kg' : '') + (d.breed ? ' · ' + esc(d.breed) : '') + '</h2>' +
        '<p class="pv-sub">Choose how you are travelling. PawVago shows the rules and documents for that option.</p>' +
        '<div class="pv-modes" role="group" aria-label="Transport option">' +
        Object.entries(MODES).map(([k, m]) => '<button type="button" class="pv-mode2" data-pv-mode="' + k + '" aria-pressed="false">' +
          '<span class="pv-mode-icon" aria-hidden="true">' + m.icon + '</span><strong>' + m.title + '</strong><small>' + m.desc + '</small></button>').join('') +
        '</div><div id="pvModePanel" class="pv-mode-panel"></div>' +
        '<p class="pv-note2">Rules come from official airline, train operator and government sources. PawVago does not check timetables, fares or pet-space availability.</p>';
      d.engine.prepend(x);
      x.querySelectorAll('[data-pv-mode]').forEach(b => b.addEventListener('click', () => {
        mode = b.dataset.pvMode;
        const current = state().t;
        if (current) saveMode(current, mode);
        render();
        // The shared checklist swaps its transport-specific items for the new mode.
        document.dispatchEvent(new CustomEvent('pawvago:trip-mode', {detail: {mode}}));
      }));
    }
    x.querySelectorAll('[data-pv-mode]').forEach(b => {
      const on = b.dataset.pvMode === mode;
      b.classList.toggle('best', on);
      b.setAttribute('aria-pressed', String(on));
    });
    fillPanel(d);
  }

  function styles() {
    if ($('pvPremiumStyles')) return;
    const s = document.createElement('style');
    s.id = 'pvPremiumStyles';
    s.textContent = `
  .pv-premium{margin:18px 0 28px;background:linear-gradient(135deg,#111a31,#24375d);border-radius:22px;padding:22px;color:#fff;box-shadow:0 18px 45px rgba(16,23,42,.13)}
  .pv-kicker{font-size:10px;font-weight:900;letter-spacing:.16em;color:#b8c1d5;margin-bottom:8px}.pv-premium h2{margin:0;font-size:22px;color:#fff}
  .pv-sub{color:#c6cfdf;font-size:13px;margin:10px 0 16px}
  .pv-modes{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
  .pv-mode2{display:grid;gap:6px;text-align:start;background:#fff;color:#172033;border-radius:16px;padding:16px;border:2px solid transparent;cursor:pointer;font:inherit;min-height:44px}
  .pv-mode2:hover{border-color:#D9AE5F}.pv-mode2:focus-visible{outline:3px solid #D9AE5F;outline-offset:2px}
  .pv-mode2.best{border-color:#D9AE5F;box-shadow:0 0 0 3px rgba(217,174,95,.35)}
  .pv-mode-icon{font-size:24px;line-height:1}.pv-mode2 strong{font-size:18px}.pv-mode2 small{font-size:12px;color:#5a6477;line-height:1.4}
  .pv-mode-panel{margin-top:14px;background:#fff;color:#172033;border-radius:18px;padding:18px}
  .pv-mode-panel:empty{display:none}.pv-mode-hint{margin:0;color:#5a6477;font-size:14px}
  .pv-mode-panel-head{display:flex;gap:12px;align-items:center;margin-bottom:12px}.pv-mode-panel-head>span{font-size:28px}
  .pv-mode-panel-head h3{margin:0;font-size:18px}.pv-mode-panel-head p{margin:2px 0 0;color:#5a6477;font-size:13px}
  .pv-mode-grid{display:grid;grid-template-columns:1.6fr 1fr;gap:12px}
  .pv-mode-rules,.pv-mode-docs,.pv-mode-live{border:1px solid #e4e7ee;border-radius:14px;padding:14px}
  .pv-mode-live{margin-top:12px}
  .pv-mode-panel h4{margin:0 0 8px;font-size:14px}.pv-mode-panel ul{margin:0;padding-inline-start:18px;font-size:13px;line-height:1.6;color:#36405a}
  .pv-mode-docs p,.pv-mode-live>p{margin:0 0 10px;font-size:13px;color:#36405a;line-height:1.5}
  .pv-mode-link{border:0;background:#D9AE5F;color:#14263D;font:inherit;font-weight:800;font-size:13px;border-radius:999px;padding:10px 16px;cursor:pointer;min-height:44px}
  .pv-note2{font-size:11px;color:#aeb8ca;margin:12px 0 0}
  .pv-engine:not(.pv-mode-air) .pv-air-only,.pv-engine:not(.pv-mode-air) [data-pv-transport="air"]{display:none!important}
  #pvTripPremium .pv-mode2{background:#fff!important;color:#172033!important;border:2px solid transparent!important;border-radius:16px!important;box-shadow:none!important;padding:16px!important;text-align:start!important;justify-items:start;height:auto!important;width:auto!important}
  #pvTripPremium .pv-mode2:hover{border-color:#D9AE5F!important}
  #pvTripPremium .pv-mode2.best{border-color:#D9AE5F!important;box-shadow:0 0 0 3px rgba(217,174,95,.35)!important;background:#FFF8EA!important}
  #pvTripPremium .pv-mode2 strong{color:#172033!important}#pvTripPremium .pv-mode2 small{color:#5a6477!important}
  #pvTripPremium .pv-mode-link{background:#D9AE5F!important;color:#14263D!important;border:0!important;border-radius:999px!important;box-shadow:none!important;width:auto!important}
  #pvTripPremium .pv-sub{color:#c6cfdf!important}
  @media(max-width:800px){.pv-modes,.pv-mode-grid{grid-template-columns:1fr}}
  `;
    document.head.appendChild(s);
  }

  let timer;
  function schedule() { clearTimeout(timer); timer = setTimeout(() => { styles(); render(); }, 80); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule); else schedule();
  new MutationObserver(muts => {
    // Ignore changes made inside our own panel.
    if (muts.every(m => m.target.closest?.('#pvTripPremium'))) return;
    schedule();
  }).observe(document.documentElement, {childList: true, subtree: true});
  window.addEventListener('load', schedule);

  // Dashboard: choosing Air / Rail / Road in the trip builder ("How are you travelling?") also selects
  // Air / Train / Car in "Travel options" below. Same keys on both sides (air, rail, road).
  document.addEventListener('change', event => {
    const input = event.target;
    if (!input?.matches?.('#pvTripBuilderSlot input[name="pvj-mode"]') || !input.checked) return;
    const button = document.querySelector('#pvTripPremium [data-pv-mode="' + input.value + '"]');
    if (button && button.getAttribute('aria-pressed') !== 'true') button.click();
  });
})();
