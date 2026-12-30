/* PawVago Smart Timeline: dated reminders for one trip.

   steps({travelDate, compliance, today}) -> [{key, remind_on, deadline, title:{en,fr,fa}, detail:{en,fr,fa}}]
   - Route rules come from the compliance engine (compliance-engine.js): each dated requirement gets a reminder
     a few days before its deadline (rabies vaccine: 21-day wait, so the reminder lands 25 days before travel),
     or at the opening of its window (health certificate, tapeworm treatment).
   - Every trip also gets: vaccines check 25 days before (when the route has no rabies rule), a vet health
     letter 3 days before (when the route has no official certificate), and the packing box 1 day before.
   Pure function: used by the dashboard (to show and save the reminders) and by tests. */
(function (root) {
  'use strict';

  const t = (en, fr, fa) => ({en, fr, fa});
  const DAY = 864e5;
  const iso = d => d.toISOString().slice(0, 10);
  const shift = (date, days) => iso(new Date(Date.parse(date + 'T00:00:00Z') + days * DAY));
  const max = (a, b) => (a > b ? a : b);

  // French and Persian titles for the engine's requirement ids (the engine has English and Persian only).
  const DOC = {
    rabies: {lead: 4, title: t('Rabies vaccine', 'Vaccin contre la rage', 'واکسن هاری'),
      detail: d => t(`Check that the rabies vaccine is valid. A first vaccination must be done by ${d} (21-day wait before entry).`,
        `Vérifiez que le vaccin antirabique est valide. Une première vaccination doit être faite au plus tard le ${d} (21 jours d’attente avant l’entrée).`,
        `مطمئن شوید واکسن هاری معتبر است. واکسن اولیه باید حداکثر تا ${d} زده شود (۲۱ روز انتظار پیش از ورود).`)},
    microchip: {lead: 4, title: t('Microchip', 'Puce électronique', 'میکروچیپ'),
      detail: d => t(`The ISO microchip must be in place before the rabies vaccine, by ${d} at the latest.`,
        `La puce ISO doit être posée avant le vaccin antirabique, au plus tard le ${d}.`,
        `میکروچیپ ISO باید پیش از واکسن هاری، حداکثر تا ${d}، کاشته شده باشد.`)},
    'rabies-titre': {lead: 14, title: t('Rabies blood test', 'Titrage des anticorps antirabiques', 'آزمایش خون هاری'),
      detail: d => t(`Book the blood sample at your vet: it must be taken by ${d}.`,
        `Prenez rendez-vous chez le vétérinaire pour la prise de sang : elle doit être faite au plus tard le ${d}.`,
        `برای نمونه خون نزد دامپزشک وقت بگیرید: باید حداکثر تا ${d} گرفته شود.`)},
    tapeworm: {window: true, title: t('Tapeworm treatment', 'Traitement contre l’échinococcose', 'درمان انگل نواری'),
      detail: (d, from) => t(`A vet must give and record the tapeworm treatment between ${from} and ${d}.`,
        `Un vétérinaire doit administrer et noter le traitement entre le ${from} et le ${d}.`,
        `دامپزشک باید درمان انگل را بین ${from} و ${d} انجام دهد و ثبت کند.`)},
    'eu-health-certificate': {window: true, title: t('Official health certificate', 'Certificat sanitaire officiel', 'گواهی رسمی سلامت'),
      detail: (d, from) => t(`If required, get the official health certificate between ${from} and ${d}. Book the vet appointment now.`,
        `Si nécessaire, obtenez le certificat sanitaire officiel entre le ${from} et le ${d}. Prenez rendez-vous chez le vétérinaire dès maintenant.`,
        `در صورت نیاز، گواهی رسمی سلامت را بین ${from} و ${d} بگیرید. همین حالا از دامپزشک وقت بگیرید.`)},
    'gb-document': {lead: 7, title: t('Pet travel document for Great Britain', 'Document de voyage pour la Grande-Bretagne', 'مدرک سفر بریتانیا'),
      detail: d => t(`Have the approved pet travel document ready by ${d}.`,
        `Ayez le document de voyage agréé au plus tard le ${d}.`,
        `مدرک سفر مورد تأیید را تا ${d} آماده داشته باشید.`)},
    'eu-declaration': {lead: 3, title: t('Non-commercial movement declaration', 'Déclaration de mouvement non commercial', 'اظهارنامهٔ جابه‌جایی غیرتجاری'),
      detail: d => t(`Sign the declaration and keep it with the pet’s documents for ${d}.`,
        `Signez la déclaration et gardez-la avec les documents de l’animal pour le ${d}.`,
        `اظهارنامه را امضا کنید و برای ${d} کنار مدارک حیوان نگه دارید.`)}
  };
  DOC['gb-declaration'] = DOC['eu-declaration']; // same step, on the GOV.UK form

  const VACCINES = {title: t('Vaccines check', 'Vérification des vaccins', 'بررسی واکسن‌ها'),
    detail: t('Check your pet’s vaccines with your vet (rabies and the usual boosters) so there is time to vaccinate before the trip.',
      'Vérifiez les vaccins de votre animal avec votre vétérinaire (rage et rappels habituels) pour avoir le temps de vacciner avant le voyage.',
      'واکسن‌های حیوانتان (هاری و یادآورهای معمول) را با دامپزشک بررسی کنید تا پیش از سفر برای واکسن زدن وقت باشد.')};
  const VET_LETTER = {title: t('Health letter from your vet', 'Certificat de bonne santé du vétérinaire', 'نامهٔ سلامت از دامپزشک'),
    detail: t('Get a recent health letter (certificate of good health) from your vet. Airlines and hotels may ask for it.',
      'Demandez à votre vétérinaire un certificat de bonne santé récent. Les compagnies et les hôtels peuvent le demander.',
      'یک نامهٔ سلامت تازه از دامپزشک بگیرید. ایرلاین‌ها و هتل‌ها ممکن است آن را بخواهند.')};
  const PACKING = {title: t('Pack your pet’s travel box', 'Préparez le sac de voyage de votre animal', 'باکس سفر حیوانتان را آماده کنید'),
    detail: t('Carrier, water and bowl, food, a familiar toy and blanket, leash, waste bags and the pet’s documents.',
      'Caisse de transport, eau et gamelle, nourriture, un jouet et une couverture familiers, laisse, sacs à déjections et documents de l’animal.',
      'باکس حمل، آب و ظرف، غذا، اسباب‌بازی و پتوی آشنا، قلاده، کیسهٔ فضولات و مدارک حیوان.')};

  const fmt = (date, lang) => {
    try { return new Date(date + 'T00:00:00Z').toLocaleDateString(lang === 'fa' ? 'fa-IR' : lang === 'fr' ? 'fr-FR' : 'en-GB', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}); }
    catch (_) { return date; }
  };
  const each = fn => ({en: fn('en'), fr: fn('fr'), fa: fn('fa')});

  function steps({travelDate, compliance = null, today = iso(new Date())} = {}) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(travelDate || '')) return [];
    const out = [];
    const add = (key, remind, deadline, title, detail) => out.push({key, remind_on: max(remind, today), deadline, title, detail});
    const items = (compliance?.items || []).filter(i => DOC[i.id] && (i.due?.latest || i.due?.earliest));
    for (const item of items) {
      const rule = DOC[item.id];
      const latest = item.due.latest || travelDate, earliest = item.due.earliest;
      if (latest < today) continue; // deadline already passed: shown in the timeline, no email
      if (rule.window && earliest) {
        add('doc:' + item.id, shift(earliest, -2), latest, rule.title,
          each(l => rule.detail(fmt(latest, l), fmt(earliest, l))[l]));
      } else if (item.planningOnly) {
        const detail = d => t(
          `If a new EU rabies titre is needed, use ${d} as a planning target for this step. Ask your vet to check the certificate date and any valid titre already recorded in the pet passport.`,
          `Si un nouveau titrage est nécessaire pour l’UE, utilisez le ${d} comme repère pour cette étape. Faites vérifier par votre vétérinaire la date du certificat et tout titrage valide déjà inscrit au passeport.`,
          `اگر تیتر جدید برای اتحادیهٔ اروپا لازم است، ${d} تاریخ پیشنهادی این مرحله است. از دامپزشک بخواهید تاریخ گواهی و نتیجهٔ معتبر ثبت‌شده در پاسپورت را بررسی کند.`);
        add('doc:' + item.id, shift(latest, -(rule.lead || 4)), latest, rule.title, each(l => detail(fmt(latest, l))[l]));
      } else {
        add('doc:' + item.id, shift(latest, -(rule.lead || 4)), latest, rule.title, each(l => rule.detail(fmt(latest, l))[l]));
      }
    }
    const has = id => items.some(i => i.id === id);
    if (!has('rabies')) add('vaccines', shift(travelDate, -25), shift(travelDate, -21), VACCINES.title, VACCINES.detail);
    if (!has('eu-health-certificate') && !has('gb-document')) add('vet-letter', shift(travelDate, -3), travelDate, VET_LETTER.title, VET_LETTER.detail);
    add('packing', shift(travelDate, -1), travelDate, PACKING.title, PACKING.detail);
    return out.filter(s => s.remind_on <= s.deadline)
      .sort((a, b) => a.remind_on.localeCompare(b.remind_on) || a.key.localeCompare(b.key));
  }


  /* ---------- Dashboard: turn reminders on or off and list them (Supabase: trips + trip_reminders) ---------- */
  const UI = {
    en: {offTitle: 'Get reminders before your trip', offText: 'PawVago emails you on the right days: vaccines, the vet’s health letter and the packing box the day before.',
      on: 'Activate Smart Timeline', onTitle: 'Smart Timeline is on', onText: email => `Reminders are sent to ${email}.`, off: 'Turn off reminders',
      sent: 'sent', next: 'Reminder', none: 'No more reminders for this trip.', busy: 'Saving…', error: 'Could not save. Please try again.',
      needDate: 'Add a travel date to your trip to get reminders.',
      confirm: email => `A confirmation email is on its way to ${email}. Check your spam folder if you do not see it.`, confirmFail: 'Reminders are on, but the confirmation email could not be sent.',},
    fr: {offTitle: 'Recevez des rappels avant votre voyage', offText: 'PawVago vous écrit au bon moment : vaccins, certificat de bonne santé du vétérinaire et sac de voyage la veille.',
      on: 'Activer la Smart Timeline', onTitle: 'La Smart Timeline est activée', onText: email => `Les rappels sont envoyés à ${email}.`, off: 'Désactiver les rappels',
      sent: 'envoyé', next: 'Rappel', none: 'Plus de rappel pour ce voyage.', busy: 'Enregistrement…', error: 'Enregistrement impossible. Réessayez.',
      needDate: 'Ajoutez une date de voyage pour recevoir des rappels.',
      confirm: email => `Un e-mail de confirmation part vers ${email}. Vérifiez vos spams si vous ne le voyez pas.`, confirmFail: 'Les rappels sont activés, mais l’e-mail de confirmation n’a pas pu partir.',},
    fa: {offTitle: 'پیش از سفر یادآوری بگیرید', offText: 'پاواگو در روزهای درست به شما ایمیل می‌زند: واکسن‌ها، نامهٔ سلامت دامپزشک و باکس وسایل یک روز قبل از سفر.',
      on: 'فعال کردن تایم‌لاین هوشمند', onTitle: 'تایم‌لاین هوشمند فعال است', onText: email => `یادآوری‌ها به ${email} فرستاده می‌شوند.`, off: 'خاموش کردن یادآوری‌ها',
      sent: 'فرستاده شد', next: 'یادآوری', none: 'یادآوری دیگری برای این سفر نمانده.', busy: 'در حال ذخیره…', error: 'ذخیره نشد. دوباره امتحان کنید.',
      needDate: 'برای گرفتن یادآوری، تاریخ سفر را وارد کنید.',
      confirm: email => `یک ایمیل تأیید به ${email} فرستاده شد. اگر آن را نمی‌بینید، پوشه‌ی اسپم را هم نگاه کنید.`, confirmFail: 'یادآوری‌ها فعال شد، اما ایمیل تأیید فرستاده نشد.',}
  };
  const langOf = () => { const l = (root.document?.documentElement.lang || 'en').slice(0, 2); return UI[l] ? l : 'en'; };
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

  // Replace the trip's unsent reminders with freshly computed ones (after turning on, or when the trip changes).
  async function sync(client, {userId, trip, compliance}) {
    const rows = steps({travelDate: trip.travel_date || trip.date, compliance}).map(s => ({
      user_id: userId, trip_id: trip.id, step_key: s.key, remind_on: s.remind_on, deadline: s.deadline, title: s.title, detail: s.detail}));
    let r = await client.from('trip_reminders').delete().eq('trip_id', trip.id).eq('user_id', userId).is('sent_at', null);
    if (r.error) throw r.error;
    const sent = await client.from('trip_reminders').select('step_key').eq('trip_id', trip.id);
    if (sent.error) throw sent.error;
    const done = new Set((sent.data || []).map(x => x.step_key));
    const fresh = rows.filter(x => !done.has(x.step_key));
    if (fresh.length) { r = await client.from('trip_reminders').insert(fresh); if (r.error) throw r.error; }
    return fresh.length;
  }
  async function setEnabled(client, {userId, trip, compliance}, on) {
    const r = await client.from('trips').update({smart_reminders: on, reminder_lang: langOf()}).eq('id', trip.id).eq('user_id', userId);
    if (r.error) throw r.error;
    trip.smart_reminders = on; trip.reminder_lang = langOf();
    if (on) await sync(client, {userId, trip, compliance});
    else {
      const d = await client.from('trip_reminders').delete().eq('trip_id', trip.id).eq('user_id', userId).is('sent_at', null);
      if (d.error) throw d.error;
    }
  }

  // One confirmation email when reminders are turned on (api/unsubscribe.js, action reminder-confirm).
  async function confirmEmail(client, tripId) {
    try {
      const token = (await client.auth.getSession())?.data?.session?.access_token;
      if (!token || typeof fetch !== 'function') return false;
      const r = await fetch('/api/reminder-confirm', {method: 'POST', headers: {Authorization: 'Bearer ' + token, 'Content-Type': 'application/json'},
        body: JSON.stringify({tripId})});
      return r.ok;
    } catch (_) { return false; }
  }
  async function mount(box, ctx) {
    const {client, userId, email, trip} = ctx;
    if (!box || !client || !userId || !trip?.id) return;
    const T = UI[langOf()];
    const state = {rows: [], busy: false, error: '', notice: ''};
    const render = () => {
      const date = trip.travel_date || trip.date;
      if (!date) { box.innerHTML = `<p class="pv-muted">${esc(T.needDate)}</p>`; return; }
      if (!trip.smart_reminders) {
        box.innerHTML = `<div class="pv-smart-off"><strong>${esc(T.offTitle)}</strong><p class="pv-muted">${esc(T.offText)}</p>
          <button type="button" class="btn dark pv-smart-toggle" data-smart="on"${state.busy ? ' disabled' : ''}>${esc(state.busy ? T.busy : T.on)}</button>
          ${state.error ? `<p class="pv-smart-error" role="alert">${esc(T.error)}</p>` : ''}</div>`;
        return;
      }
      const l = langOf();
      const list = state.rows.map(r => `<li${r.sent_at ? ' class="pv-smart-sent"' : ''}><span>${esc(T.next)} · ${esc(fmt(r.remind_on, l))}${r.sent_at ? ' · ' + esc(T.sent) : ''}</span>
        <strong>${esc(r.title?.[l] || r.title?.en)}</strong></li>`).join('');
      box.innerHTML = `<div class="pv-smart-on"><strong>✓ ${esc(T.onTitle)}</strong><p class="pv-muted">${esc(T.onText(email || ''))}</p>
        ${list ? `<ol class="pv-smart-list">${list}</ol>` : `<p class="pv-muted">${esc(T.none)}</p>`}
        ${state.notice ? `<p class="pv-smart-notice" role="status">${esc(state.notice)}</p>` : ''}
        <button type="button" class="btn ghost pv-smart-toggle" data-smart="off"${state.busy ? ' disabled' : ''}>${esc(state.busy ? T.busy : T.off)}</button>
        ${state.error ? `<p class="pv-smart-error" role="alert">${esc(T.error)}</p>` : ''}</div>`;
    };
    const load = async () => {
      const r = await client.from('trip_reminders').select('step_key,remind_on,deadline,title,sent_at').eq('trip_id', trip.id).order('remind_on');
      state.rows = r.error ? [] : (r.data || []);
    };
    render();
    if (trip.smart_reminders) { await load(); render(); }
    box.addEventListener('click', async event => {
      const button = event.target.closest('[data-smart]');
      if (!button || state.busy) return;
      state.busy = true; state.error = ''; render();
      const turningOn = button.dataset.smart === 'on';
      state.notice = '';
      try { await setEnabled(client, ctx, turningOn); await load(); }
      catch (e) { console.error('Smart Timeline:', e?.message || e); state.error = 'save'; }
      state.busy = false; render();
      if (turningOn && !state.error) { state.notice = await confirmEmail(client, trip.id) ? T.confirm(email || '') : T.confirmFail; render(); }
    });
  }

  const api = Object.freeze({steps, sync, mount});
  root.PawVagoSmartTimeline = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
