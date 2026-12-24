/* PawVago trip checklist: ONE checklist for every transport mode.

   Sections
   - Mandatory documents: from the compliance engine (same rules as the documents page).
   - Universal equipment: one shared list, identical for air, rail, road, bus and ferry.
   - Transport-specific: only the item(s) for the trip's own mode.
   - My items: custom items the user adds.

   State lives in Supabase (public.trip_tasks, one row per trip + item_key), so the website
   and the mobile app read and write the same ticks. A local copy is kept only as an
   offline fallback. */
(function (root) {
  'use strict';

  const t = (en, fa) => ({en, fa});
  const UNIVERSAL = [
    ['carrier', t('Approved pet crate or carrier', 'باکس یا کیف حمل استاندارد')],
    ['food', t('Enough pet food for the trip and delays', 'غذای کافی برای سفر و تأخیرها')],
    ['blanket', t('Familiar blanket', 'پتوی آشنا')],
    ['medication', t('Necessary medications', 'داروهای لازم')],
    ['leash', t('Leash', 'قلاده (بند)')],
    ['collar', t('Collar', 'گردن‌بند')],
    ['id-tag', t('ID tag with your contact details', 'پلاک شناسایی با اطلاعات تماس')],
    ['water-bowl', t('Portable water bowl', 'ظرف آب تاشو')],
    ['food-bowl', t('Food bowl', 'ظرف غذا')],
    ['water', t('Drinking water', 'آب آشامیدنی')],
    ['pads', t('Hygiene pads', 'پد بهداشتی')],
    ['waste-bags', t('Waste bags', 'کیسهٔ فضولات')],
    ['toys', t('Familiar toys', 'اسباب‌بازی آشنا')],
    ['health-records', t('Pet health records', 'پروندهٔ سلامت حیوان')],
    ['first-aid', t('Basic pet first-aid kit', 'کیف کمک‌های اولیهٔ حیوان')],
    ['cleaning', t('Cleaning supplies', 'وسایل نظافت')]
  ].map(([id, title]) => ({key: 'eq:' + id, title, section: 'equipment', mandatory: false}));

  const BY_MODE = {
    air: [['carrier', t('Airline-approved carrier within the airline’s dimensions', 'کیف مورد تأیید ایرلاین در ابعاد مجاز همان ایرلاین')]],
    rail: [['carrier', t('Carrier or restraint required by the railway operator', 'کیف یا وسیلهٔ مهار مطابق قوانین شرکت قطار')]],
    road: [['restraint', t('Secure crate or approved pet car restraint', 'باکس محکم یا کمربند ایمنی استاندارد حیوان در خودرو')]],
    bus: [['carrier', t('Carrier required by the bus operator', 'کیف حمل مطابق قوانین شرکت اتوبوس')]],
    ferry: [['accommodation', t('Kennel, carrier or pet accommodation required by the ferry operator', 'قفس، کیف یا محل نگهداری حیوان مطابق قوانین شرکت کشتی')]]
  };
  const modeItems = mode => (BY_MODE[mode] || []).map(([id, title]) =>
    ({key: 'mode:' + mode + ':' + id, title, section: 'transport', mandatory: false}));

  const docItems = compliance => (compliance?.items || []).map(item => ({
    key: 'doc:' + item.id, title: item.title, section: 'documents', mandatory: Boolean(item.mandatory),
    due: item.due?.latest || null, verification: item.verification
  }));

  // build() is pure: the same trip always yields the same item keys.
  function build({mode = '', compliance = null, custom = []} = {}) {
    const items = [...docItems(compliance), ...UNIVERSAL, ...modeItems(mode),
      ...custom.map(c => ({key: c.item_key, title: t(c.title, c.title), section: 'custom', mandatory: false, id: c.id}))];
    return items;
  }

  function progress(items, done) {
    const count = list => ({total: list.length, done: list.filter(i => done.has(i.key)).length});
    const all = count(items), mandatory = count(items.filter(i => i.mandatory));
    return {...all, percent: all.total ? Math.round(all.done * 100 / all.total) : 0,
      mandatoryTotal: mandatory.total, mandatoryDone: mandatory.done};
  }

  /* ---------------- Storage ---------------- */
  const localKey = tripId => 'pawvago-checklist:' + tripId;
  const readLocal = tripId => { try { return JSON.parse(localStorage.getItem(localKey(tripId)) || '{}'); } catch (_) { return {}; } };
  const writeLocal = (tripId, state) => { try { localStorage.setItem(localKey(tripId), JSON.stringify(state)); } catch (_) {} };

  function store(client, userId, tripId) {
    const online = Boolean(client && userId && tripId);
    return {
      online,
      async load() {
        if (!online) { const s = readLocal(tripId); return {done: new Set(s.done || []), custom: s.custom || []}; }
        const {data, error} = await client.from('trip_tasks')
          .select('id,item_key,title,status,task_type').eq('trip_id', tripId);
        if (error) throw error;
        const rows = data || [];
        return {done: new Set(rows.filter(r => r.status === 'done' && r.item_key).map(r => r.item_key)),
          custom: rows.filter(r => r.task_type === 'custom' && r.item_key)};
      },
      async set(item, done) {
        if (!online) {
          const s = readLocal(tripId), set = new Set(s.done || []);
          done ? set.add(item.key) : set.delete(item.key);
          writeLocal(tripId, {...s, done: [...set]});
          return;
        }
        const row = {user_id: userId, trip_id: tripId, item_key: item.key, title: item.title.en,
          task_type: item.section === 'documents' ? 'document' : item.section, mandatory: item.mandatory,
          due_date: item.due || null, status: done ? 'done' : 'todo', completed_at: done ? new Date().toISOString() : null};
        const {error} = await client.from('trip_tasks').upsert(row, {onConflict: 'trip_id,item_key'});
        if (error) throw error;
      },
      async add(title) {
        const key = 'custom:' + (root.crypto?.randomUUID ? root.crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
        if (!online) {
          const s = readLocal(tripId);
          writeLocal(tripId, {...s, custom: [...(s.custom || []), {item_key: key, title}]});
          return {item_key: key, title};
        }
        const {data, error} = await client.from('trip_tasks').insert({user_id: userId, trip_id: tripId, item_key: key,
          title, task_type: 'custom', mandatory: false, status: 'todo'}).select('id,item_key,title').single();
        if (error) throw error;
        return data;
      },
      async remove(key) {
        if (!online) {
          const s = readLocal(tripId);
          writeLocal(tripId, {...s, custom: (s.custom || []).filter(c => c.item_key !== key), done: (s.done || []).filter(k => k !== key)});
          return;
        }
        const {error} = await client.from('trip_tasks').delete().eq('trip_id', tripId).eq('item_key', key);
        if (error) throw error;
      }
    };
  }

  /* ---------------- UI ---------------- */
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
  const fa = () => document.documentElement.lang === 'fa';
  const L = value => value ? (fa() ? value.fa : value.en) : '';
  const SECTIONS = [
    ['documents', t('Mandatory documents', 'مدارک اجباری'), t('From the entry rules for your route.', 'بر اساس قوانین ورود مسیر شما.')],
    ['equipment', t('Recommended equipment', 'وسایل پیشنهادی'), t('The same list for every way of travelling.', 'برای همهٔ روش‌های سفر یکسان است.')],
    ['transport', t('For your transport', 'مخصوص وسیلهٔ سفر شما'), t('Changes only with the transport you choose.', 'فقط با تغییر وسیلهٔ سفر عوض می‌شود.')],
    ['custom', t('My items', 'آیتم‌های من'), null]
  ];

  function render(box, state) {
    const {items, done, error, busy} = state;
    // Same warning as the planner when official sources disagree on this route (compliance-engine.js).
    const advisories = state.advisories || [];
    const advisoryHtml = (a, variant) => root.PawVagoCompliance?.advisoryHtml(a, variant) || '';
    const p = progress(items, done);
    const locale = fa() ? 'fa-IR' : (document.documentElement.lang || 'en-GB');
    const date = d => { try { return new Intl.DateTimeFormat(locale, {day: 'numeric', month: 'short', year: 'numeric'}).format(new Date(d + 'T12:00:00')); } catch (_) { return d; } };
    // Each word group is its own text node so the language packs can translate it.
    const span = value => '<span>' + esc(value) + '</span>';
    const row = item => '<li class="pv-check-item' + (done.has(item.key) ? ' is-done' : '') + '"><label>' +
      '<input type="checkbox" data-key="' + esc(item.key) + '"' + (done.has(item.key) ? ' checked' : '') + (busy ? ' disabled' : '') + '>' +
      '<span>' + span(L(item.title)) + (item.mandatory ? ' <small class="pv-check-tag">' + esc(L(t('Mandatory', 'اجباری'))) + '</small>' : '') +
      (advisories.length && item.section === 'documents' && item.verification === 'needs_confirmation' ? ' <small class="pv-check-tag pv-check-confirm">' + advisoryHtml(advisories[0], 'label') + '</small>' : '') +
      (item.due ? ' <small class="pv-check-due">' + span(L(t('by', 'تا'))) + ' ' + span(date(item.due)) + '</small>' : '') + '</span></label>' +
      (item.section === 'custom' ? '<button type="button" class="pv-check-remove" data-remove="' + esc(item.key) + '" aria-label="' + esc(L(t('Remove item', 'حذف آیتم'))) + '">×</button>' : '') + '</li>';
    box.innerHTML =
      '<div class="pv-check-head"><h3>' + esc(L(t('Travel checklist', 'چک‌لیست سفر'))) + '</h3>' +
      '<div class="pv-check-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p.percent + '" aria-label="' + esc(L(t('Checklist completion', 'میزان تکمیل چک‌لیست'))) + '">' +
      '<span style="width:' + p.percent + '%"></span></div>' +
      '<p class="pv-check-summary"><strong>' + p.percent + '%</strong> · ' + span(p.done + '/' + p.total) + ' ' + span(L(t('done', 'انجام‌شده'))) +
      (p.mandatoryTotal ? ' · ' + span(L(t('mandatory documents', 'مدارک اجباری'))) + ' ' + span(p.mandatoryDone + '/' + p.mandatoryTotal) : '') + '</p></div>' +
      (error ? '<p class="pv-check-error" role="alert">' + esc(L(error)) + '</p>' : '') +
      advisories.map(a => advisoryHtml(a, 'full')).join('') +
      SECTIONS.map(([id, title, hint]) => {
        const list = items.filter(i => i.section === id);
        if (!list.length && id !== 'custom' && id !== 'transport') return '';
        const empty = id === 'transport' ? L(t('Choose how you are travelling above to add the items for that transport.', 'روش سفر را در بالا انتخاب کنید تا آیتم‌های آن اضافه شود.')) : '';
        return '<section class="pv-check-section" data-section="' + id + '"><h4>' + esc(L(title)) + '</h4>' + (hint ? '<p class="pv-muted">' + esc(L(hint)) + '</p>' : '') +
          (list.length ? '<ul>' + list.map(row).join('') + '</ul>' : empty ? '<p class="pv-muted">' + esc(empty) + '</p>' : '') +
          (id === 'custom' ? '<form class="pv-check-add"><label class="sr-only" for="pvCheckNew">' + esc(L(t('New item', 'آیتم جدید'))) + '</label>' +
            '<input id="pvCheckNew" maxlength="120" required placeholder="' + esc(L(t('Add your own item', 'آیتم دلخواه اضافه کنید'))) + '">' +
            '<button type="submit" class="btn dark"' + (busy ? ' disabled' : '') + '>' + esc(L(t('Add', 'افزودن'))) + '</button></form>' : '') + '</section>';
      }).join('');
  }

  const SAVE_ERROR = t('Could not save. Check your connection and try again.', 'ذخیره نشد. اتصال را بررسی کنید و دوباره امتحان کنید.');
  const LOAD_ERROR = t('Saved progress could not be loaded. Ticks are kept on this device until the connection returns.', 'پیشرفت ذخیره‌شده بارگیری نشد. تیک‌ها تا برقراری اتصال روی همین دستگاه نگه داشته می‌شوند.');

  async function mount(box, {client, userId, trip, mode, compliance}) {
    box.dataset.mounted = '1';
    let st = store(client, userId, trip?.id);
    const state = {items: build({mode, compliance}), done: new Set(), custom: [], error: null, busy: true,
      advisories: compliance?.advisories || []};
    render(box, state);
    try {
      const saved = await st.load();
      state.done = saved.done; state.custom = saved.custom;
    } catch (_) {
      st = store(null, null, trip?.id);
      const saved = await st.load();
      state.done = saved.done; state.custom = saved.custom; state.error = LOAD_ERROR;
    }
    state.busy = false;
    const refresh = () => { state.items = build({mode, compliance, custom: state.custom}); render(box, state); };
    refresh();

    box.addEventListener('change', async event => {
      const input = event.target.closest('input[type=checkbox][data-key]');
      if (!input) return;
      const item = state.items.find(i => i.key === input.dataset.key);
      if (!item) return;
      const on = input.checked;
      on ? state.done.add(item.key) : state.done.delete(item.key);
      state.error = null; refresh();
      try { await st.set(item, on); }
      catch (_) { on ? state.done.delete(item.key) : state.done.add(item.key); state.error = SAVE_ERROR; refresh(); }
    });
    box.addEventListener('submit', async event => {
      const form = event.target.closest('.pv-check-add');
      if (!form) return;
      event.preventDefault();
      const title = form.querySelector('input').value.trim().slice(0, 120);
      if (!title) return;
      try { state.custom.push(await st.add(title)); state.error = null; }
      catch (_) { state.error = SAVE_ERROR; }
      refresh();
      box.querySelector('#pvCheckNew')?.focus();
    });
    box.addEventListener('click', async event => {
      const button = event.target.closest('[data-remove]');
      if (!button) return;
      const key = button.dataset.remove;
      try {
        await st.remove(key);
        state.custom = state.custom.filter(c => c.item_key !== key); state.done.delete(key); state.error = null;
      } catch (_) { state.error = SAVE_ERROR; }
      refresh();
    });
  }

  const api = Object.freeze({UNIVERSAL, BY_MODE, build, progress, store, mount, render});
  root.PawVagoChecklist = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
