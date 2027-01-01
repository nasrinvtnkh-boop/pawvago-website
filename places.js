/* PawVago places directory: map, pet filters, tracking and forms. Data © OpenStreetMap contributors. */
(function () {
  'use strict';
  const SB = 'https://zlwxnycvdihxnfsoobjl.supabase.co';
  const KEY = 'sb_publishable_xMRGDw5Z8nLRBDLOMFTCFw_Yu3yB7BV';
  const el = document.getElementById('pvp-data');
  if (!el) return;
  const D = JSON.parse(el.textContent);
  const COLORS = { vet: '#C0392B', pet_shop: '#1E3A5F', grooming: '#8E44AD', boarding: '#B9770E', hotel: '#117A65', dog_park: '#2E86C1', pet_sitter: '#7A5414', pet_taxi: '#566573' };

  // ---- Map ----
  const markers = new Map();
  const split = document.querySelector('.pvp-split');
  let leafletMap = null;
  if (window.L && document.getElementById('pvp-map')) {
    const map = L.map('pvp-map', { preferCanvas: true, scrollWheelZoom: false }).setView(D.center, D.zoom);
    split?.classList.add('pvp-map-ready');
    if (split) map.invalidateSize();
    leafletMap = map;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);
    for (const [id, lat, lng, cat, name, href] of D.points) {
      const m = L.circleMarker([lat, lng], { radius: D.mode === 'place' ? 9 : 6, weight: 1.5, color: '#fff', fillColor: COLORS[cat] || '#1E3A5F', fillOpacity: .92 });
      if (href) {
        const box = document.createElement('div');
        const a = document.createElement('a'); a.href = href; a.textContent = name;
        const small = document.createElement('small'); small.textContent = D.t.cat[cat] || '';
        box.append(a, document.createElement('br'), small);
        m.bindPopup(box);
      }
      m.addTo(map);
      markers.set(String(id), m);
    }
    if (D.mode === 'city' && D.points.length) {
      map.fitBounds(L.latLngBounds(D.points.map(p => [p[1], p[2]])), { padding: [20, 20], maxZoom: 15 });
    }
    // Hovering a list item highlights its marker.
    document.querySelectorAll('.pvp-card').forEach(li => li.addEventListener('mouseenter', () => {
      markers.get(li.dataset.id)?.openPopup();
    }));
  }

  // ---- Map / list switch (phones) ----
  let matches = [];
  function showMatches() {
    if (leafletMap && matches.length && split?.offsetWidth && document.getElementById('pvp-map').offsetWidth) {
      leafletMap.fitBounds(L.latLngBounds(matches), { padding: [20, 20], maxZoom: 15, animate: false });
    }
  }
  document.querySelectorAll('.pvp-view button').forEach(btn => btn.addEventListener('click', () => {
    if (!split) return;
    split.dataset.view = btn.dataset.view;
    document.querySelectorAll('.pvp-view button').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    // Leaflet measures its box when shown again.
    if (btn.dataset.view === 'map' && leafletMap) requestAnimationFrame(() => { leafletMap.invalidateSize(); showMatches(); });
  }));

  // Match only the visible public directory. Never send searches to a server or create filtered URLs.
  const search = document.getElementById('pvp-search');
  const count = document.getElementById('pvp-count');
  const list = document.querySelector('.pvp-list');
  const fold = s => s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss')
    .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 1776))
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const cards = Array.from(document.querySelectorAll('.pvp-list .pvp-card[data-id]'), li => ({
    li, marker: markers.get(li.dataset.id), species: (li.dataset.species || '').split(' '),
    text: search ? fold([li.querySelector('strong')?.textContent, li.querySelector('.pvp-location')?.textContent].join(' ')) : ''
  }));
  let want = '';
  function filterPlaces() {
    const words = fold(search?.value || '').split(' ').filter(Boolean);
    let shown = 0;
    matches = [];
    for (const { li, marker, species, text } of cards) {
      const ok = (!want || species.includes(want)) && words.every(w => text.includes(w));
      li.hidden = !ok; if (ok) shown++;
      if (!marker) continue;
      if (ok) {
        if (!leafletMap.hasLayer(marker)) marker.addTo(leafletMap);
        matches.push(marker.getLatLng());
      } else if (leafletMap.hasLayer(marker)) marker.remove();
    }
    if (count) count.textContent = shown.toLocaleString(D.hl);
    split?.classList.toggle('pvp-no-matches', !shown);
    if (list) list.scrollTop = 0;
    showMatches();
    const empty = document.querySelector('.pvp-list .pvp-empty-filter');
    if (!shown && cards.length && !empty) { const li = document.createElement('li'); li.className = 'pvp-empty pvp-empty-filter'; li.textContent = D.t.none; list.append(li); }
    if (shown && empty) empty.remove();
  }
  if (search) {
    search.parentElement.hidden = false;
    search.addEventListener('input', filterPlaces);
    if (search.value) filterPlaces();
  }
  document.querySelectorAll('.pvp-chip').forEach(btn => btn.addEventListener('click', () => {
    want = btn.dataset.species;
    document.querySelectorAll('.pvp-chip').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    filterPlaces();
  }));

  // ---- Aggregate counters (no personal data) ----
  const track = kind => fetch('/api/place-event', {
    method: 'POST', keepalive: true,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ place: D.id, kind })
  }).catch(() => {});
  if (D.mode === 'place' && D.id) {
    try {
      const k = 'pvp-seen-' + D.id; // one view per browser per day
      const today = new Date().toISOString().slice(0, 10);
      if (localStorage.getItem(k) !== today) { localStorage.setItem(k, today); track('view'); }
    } catch { track('view'); }
    document.querySelectorAll('[data-track]').forEach(a => a.addEventListener('click', () => track(a.dataset.track)));
  }

  // ---- Forms (claim, correction, suggestion) ----
  let client = null;
  const sb = () => client || (client = window.supabase?.createClient(SB, KEY));
  document.querySelectorAll('[data-open]').forEach(btn => btn.addEventListener('click', () => {
    const f = document.querySelector(`[data-form="${btn.dataset.open}"]`);
    if (f) { f.hidden = !f.hidden; if (!f.hidden) f.querySelector('input,textarea')?.focus(); }
  }));
  document.querySelectorAll('.pvp-form').forEach(f => f.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = f.querySelector('.pvp-msg'), btn = f.querySelector('button[type=submit]');
    const fd = new FormData(f), note = String(fd.get('note') || '').trim();
    const c = sb();
    const { data } = c ? await c.auth.getSession() : { data: {} };
    if (!data?.session) {
      msg.textContent = D.t.signIn + ' ';
      const a = document.createElement('a'); a.href = '/'; a.textContent = D.t.signInBtn; msg.append(a);
      return;
    }
    btn.disabled = true;
    let result;
    if (f.dataset.form === 'claim') {
      result = await c.from('place_claims').insert({ place_id: D.id, contact_name: String(fd.get('contact_name') || '').trim(),
        role: String(fd.get('role') || '').trim() || null, proof: [fd.get('proof'), note].filter(Boolean).join(' — ').slice(0, 600) || null });
    } else if (f.dataset.form === 'fix') {
      result = await c.from('place_suggestions').insert({ city_name: D.city,
        category: D.category, name: D.name, note: ('[correction] ' + note).slice(0, 600) });
    } else {
      result = await c.from('place_suggestions').insert({ city_name: D.city, category: fd.get('category'), name: String(fd.get('name') || '').trim(),
        address: String(fd.get('address') || '').trim() || null, species: fd.getAll('species'), note: note || null });
    }
    btn.disabled = false;
    if (result.error && result.error.code !== '23505') { msg.textContent = D.t.error; return; }
    msg.textContent = D.t.thanks; f.reset();
  }));
})();
