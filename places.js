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
  let leafletMap = null;
  if (window.L && document.getElementById('pvp-map')) {
    const map = L.map('pvp-map', { preferCanvas: true, scrollWheelZoom: false }).setView(D.center, D.zoom);
    leafletMap = map;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);
    for (const [id, lat, lng, cat, name, href, species] of D.points) {
      const m = L.circleMarker([lat, lng], { radius: D.mode === 'place' ? 9 : 6, weight: 1.5, color: '#fff', fillColor: COLORS[cat] || '#1E3A5F', fillOpacity: .92 });
      if (href) {
        const box = document.createElement('div');
        const a = document.createElement('a'); a.href = href; a.textContent = name;
        const small = document.createElement('small'); small.textContent = D.t.cat[cat] || '';
        box.append(a, document.createElement('br'), small);
        m.bindPopup(box);
      }
      m.addTo(map);
      markers.set(id, { m, species: species ? species.split(' ') : [] });
    }
    if (D.mode === 'city' && D.points.length) {
      map.fitBounds(L.latLngBounds(D.points.map(p => [p[1], p[2]])), { padding: [20, 20], maxZoom: 15 });
    }
    // Hovering a list item highlights its marker.
    document.querySelectorAll('.pvp-card').forEach(li => li.addEventListener('mouseenter', () => {
      const x = markers.get(li.dataset.id); if (x) { x.m.openPopup(); }
    }));
  }

  // ---- Map / list switch (phones) ----
  const split = document.querySelector('.pvp-split');
  document.querySelectorAll('.pvp-view button').forEach(btn => btn.addEventListener('click', () => {
    if (!split) return;
    split.dataset.view = btn.dataset.view;
    document.querySelectorAll('.pvp-view button').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    // Leaflet measures its box when shown again.
    if (btn.dataset.view === 'map' && leafletMap) setTimeout(() => leafletMap.invalidateSize(), 0);
  }));

  // ---- Pet species filter ----
  document.querySelectorAll('.pvp-chip').forEach(btn => btn.addEventListener('click', () => {
    const want = btn.dataset.species;
    document.querySelectorAll('.pvp-chip').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    let shown = 0;
    document.querySelectorAll('.pvp-card').forEach(li => {
      const ok = !want || li.dataset.species.split(' ').includes(want);
      li.hidden = !ok; if (ok) shown++;
    });
    for (const { m, species } of markers.values()) {
      const ok = !want || species.includes(want);
      m.setStyle({ opacity: ok ? 1 : 0, fillOpacity: ok ? .92 : 0 });
    }
    const empty = document.querySelector('.pvp-list .pvp-empty-filter');
    if (!shown && !empty) { const li = document.createElement('li'); li.className = 'pvp-empty pvp-empty-filter'; li.textContent = D.t.none; document.querySelector('.pvp-list')?.append(li); }
    if (shown && empty) empty.remove();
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
