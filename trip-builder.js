/* PawVago trip builder: turns the home page journey form into four short steps beside a live 3D stage.
   It only shows, hides and orders the existing fields; journey.js still owns the data, checks and results.
   Without JavaScript, in the dashboard, or when the visitor asks for it, the full form stays as it was. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const lab = $('journey-lab'), form = $('pvj-form'), home = $('homeView');
  const shell = lab?.querySelector('.pvj-shell'), side = lab?.querySelector('.pvj-form-side'), results = $('pvj-results');
  if (!lab || !form || !home || !shell || !side || !results) return;

  const TEXT = {
    en: {steps: ['Route', 'Pet', 'How', 'Ready'], h: ['Where are you going?', 'Who is travelling?', 'How will you travel?', 'Your pet’s trip is ready'], next: 'Continue', back: 'Back', full: 'Show the full form', guide: 'Open the 3D guide', turn: 'Drag to turn', fit: n => (n === 1 ? 'airline' : 'airlines') + ' whose pet rules do not exclude yours', later: 'Flights on your date are checked at the last step.', none: 'No airline rule fits this choice. Try another weight or way of travelling.', cargo: 'Cargo is booked with an animal transport company.', snub: 'Flat-faced pets can struggle to breathe in the hold. Speak to your vet and the airline first.', route: 'Route', date: 'Date', pet: 'Pet', how: 'Travel', docs: n => n + (n === 1 ? ' document to prepare' : ' documents to prepare'), see: 'See the list and your airlines below', kg: 'kg', progress: (a, b) => `Step ${a} of ${b}`},
    fr: {steps: ['Trajet', 'Animal', 'Transport', 'Prêt'], h: ['Où allez-vous ?', 'Qui voyage ?', 'Comment voyagez-vous ?', 'Le voyage de votre animal est prêt'], next: 'Continuer', back: 'Retour', full: 'Afficher le formulaire complet', guide: 'Ouvrir le guide 3D', turn: 'Faites glisser pour tourner', fit: n => n < 2 ? 'compagnie dont les règles n’excluent pas votre animal' : 'compagnies dont les règles n’excluent pas votre animal', later: 'Les vols à votre date sont vérifiés à la dernière étape.', none: 'Aucune règle de compagnie ne convient à ce choix. Essayez un autre poids ou un autre mode.', cargo: 'Le fret se réserve auprès d’un transporteur d’animaux.', snub: 'Les animaux à museau court peuvent mal respirer en soute. Parlez-en d’abord à votre vétérinaire et à la compagnie.', route: 'Trajet', date: 'Date', pet: 'Animal', how: 'Transport', docs: n => n + (n < 2 ? ' document à préparer' : ' documents à préparer'), see: 'Voir la liste et vos compagnies ci-dessous', kg: 'kg', progress: (a, b) => `Étape ${a} sur ${b}`},
    es: {steps: ['Ruta', 'Mascota', 'Transporte', 'Listo'], h: ['¿Adónde vas?', '¿Quién viaja?', '¿Cómo vais a viajar?', 'El viaje de tu mascota está listo'], next: 'Continuar', back: 'Atrás', full: 'Ver el formulario completo', guide: 'Abrir la guía 3D', turn: 'Arrastra para girar', fit: n => n === 1 ? 'aerolínea cuyas normas no excluyen a tu mascota' : 'aerolíneas cuyas normas no excluyen a tu mascota', later: 'Los vuelos de tu fecha se comprueban en el último paso.', none: 'Ninguna norma de aerolínea encaja con esta opción. Prueba otro peso u otra forma de viajar.', cargo: 'La carga se reserva con una empresa de transporte de animales.', snub: 'Las mascotas de hocico corto pueden respirar mal en la bodega. Consulta antes con tu veterinario y la aerolínea.', route: 'Ruta', date: 'Fecha', pet: 'Mascota', how: 'Transporte', docs: n => n + (n === 1 ? ' documento por preparar' : ' documentos por preparar'), see: 'Consulta la lista y tus aerolíneas abajo', kg: 'kg', progress: (a, b) => `Paso ${a} de ${b}`},
    de: {steps: ['Strecke', 'Tier', 'Reiseart', 'Fertig'], h: ['Wohin geht die Reise?', 'Wer reist mit?', 'Wie reist ihr?', 'Die Reise deines Tieres ist bereit'], next: 'Weiter', back: 'Zurück', full: 'Ganzes Formular anzeigen', guide: '3D-Assistent öffnen', turn: 'Zum Drehen ziehen', fit: n => n === 1 ? 'Airline, deren Tierregeln dein Tier nicht ausschließen' : 'Airlines, deren Tierregeln dein Tier nicht ausschließen', later: 'Flüge an deinem Datum werden im letzten Schritt geprüft.', none: 'Keine Airline-Regel passt zu dieser Auswahl. Versuche ein anderes Gewicht oder eine andere Reiseart.', cargo: 'Fracht wird bei einem Tiertransportunternehmen gebucht.', snub: 'Kurznasige Tiere können im Frachtraum schlecht atmen. Sprich zuerst mit Tierarzt und Airline.', route: 'Strecke', date: 'Datum', pet: 'Tier', how: 'Reiseart', docs: n => n + (n === 1 ? ' Dokument vorzubereiten' : ' Dokumente vorzubereiten'), see: 'Liste und Airlines siehst du unten', kg: 'kg', progress: (a, b) => `Schritt ${a} von ${b}`},
    tr: {steps: ['Rota', 'Hayvan', 'Ulaşım', 'Hazır'], h: ['Nereye gidiyorsunuz?', 'Kim seyahat ediyor?', 'Nasıl seyahat edeceksiniz?', 'Dostunuzun yolculuğu hazır'], next: 'Devam', back: 'Geri', full: 'Tüm formu göster', guide: '3D rehberi aç', turn: 'Döndürmek için sürükleyin', fit: () => 'havayolunun kuralları hayvanınızı dışlamıyor', later: 'Seçtiğiniz tarihteki uçuşlar son adımda kontrol edilir.', none: 'Bu seçime uyan havayolu kuralı yok. Başka bir ağırlık veya ulaşım şekli deneyin.', cargo: 'Kargo, hayvan taşımacılığı şirketiyle ayrıca ayarlanır.', snub: 'Kısa burunlu hayvanlar bagaj bölümünde zor nefes alabilir. Önce veterinerinize ve havayoluna danışın.', route: 'Rota', date: 'Tarih', pet: 'Hayvan', how: 'Ulaşım', docs: n => `Hazırlanacak ${n} belge`, see: 'Liste ve havayolları aşağıda', kg: 'kg', progress: (a, b) => `Adım ${a} / ${b}`},
    ar: {steps: ['المسار', 'الحيوان', 'الوسيلة', 'جاهز'], h: ['إلى أين تسافر؟', 'من سيسافر؟', 'كيف ستسافر؟', 'رحلة حيوانك جاهزة'], next: 'متابعة', back: 'رجوع', full: 'عرض النموذج كاملًا', guide: 'فتح الدليل ثلاثي الأبعاد', turn: 'اسحب للتدوير', fit: () => 'شركة طيران لا تستبعد قواعدها حيوانك', later: 'يتم التحقق من رحلات تاريخك في الخطوة الأخيرة.', none: 'لا توجد قواعد طيران تناسب هذا الاختيار. جرّب وزنًا أو وسيلة أخرى.', cargo: 'يُحجز الشحن مع شركة متخصصة في نقل الحيوانات.', snub: 'قد تجد الحيوانات قصيرة الأنف صعوبة في التنفس في عنبر الأمتعة. استشر الطبيب البيطري وشركة الطيران أولًا.', route: 'المسار', date: 'التاريخ', pet: 'الحيوان', how: 'الوسيلة', docs: n => `مستندات للتحضير: ${n}`, see: 'القائمة وشركات الطيران في الأسفل', kg: 'كغ', progress: (a, b) => `الخطوة ${a} من ${b}`},
    zh: {steps: ['路线', '宠物', '方式', '完成'], h: ['您要去哪里？', '谁要旅行？', '您打算怎么出行？', '宠物行程已准备好'], next: '继续', back: '返回', full: '显示完整表单', guide: '打开 3D 向导', turn: '拖动即可旋转', fit: () => '家航空公司的规定不排除您的宠物', later: '最后一步会查询您所选日期的航班。', none: '没有符合此选择的航空公司规定。请尝试其他体重或出行方式。', cargo: '货运需通过动物运输公司预订。', snub: '短鼻宠物在货舱中可能呼吸困难。请先咨询兽医和航空公司。', route: '路线', date: '日期', pet: '宠物', how: '方式', docs: n => `需准备 ${n} 份文件`, see: '清单和航空公司见下方', kg: '公斤', progress: (a, b) => `第 ${a} 步，共 ${b} 步`},
    hi: {steps: ['रास्ता', 'पालतू', 'साधन', 'तैयार'], h: ['आप कहाँ जा रहे हैं?', 'कौन यात्रा कर रहा है?', 'आप कैसे यात्रा करेंगे?', 'आपके पालतू की यात्रा तैयार है'], next: 'आगे बढ़ें', back: 'वापस', full: 'पूरा फ़ॉर्म दिखाएँ', guide: '3D गाइड खोलें', turn: 'घुमाने के लिए खींचें', fit: () => 'एयरलाइनों के नियम आपके पालतू को नहीं रोकते', later: 'आपकी तारीख की उड़ानें आख़िरी चरण में जाँची जाती हैं।', none: 'इस विकल्प से कोई एयरलाइन नियम मेल नहीं खाता। दूसरा वज़न या साधन आज़माएँ।', cargo: 'कार्गो की बुकिंग पशु परिवहन कंपनी से होती है।', snub: 'छोटी नाक वाले पालतू को सामान कक्ष में साँस लेने में दिक्कत हो सकती है। पहले पशु चिकित्सक और एयरलाइन से बात करें।', route: 'रास्ता', date: 'तारीख', pet: 'पालतू', how: 'साधन', docs: n => `${n} दस्तावेज़ तैयार करने हैं`, see: 'सूची और एयरलाइनें नीचे देखें', kg: 'किग्रा', progress: (a, b) => `चरण ${a} / ${b}`},
    fa: {steps: ['مسیر', 'همسفر', 'شیوهٔ سفر', 'آماده'], h: ['کجا می‌روید؟', 'چه کسی همسفر شماست؟', 'چطور سفر می‌کنید؟', 'سفر همسفرتان آماده است'], next: 'ادامه', back: 'برگشت', full: 'نمایش فرم کامل', guide: 'باز کردن راهنمای سه‌بعدی', turn: 'برای چرخاندن بکشید', fit: () => 'ایرلاین که قانونشان حیوان شما را رد نمی‌کند', later: 'پروازهای تاریخ شما در مرحلهٔ آخر بررسی می‌شوند.', none: 'قانون هیچ ایرلاینی با این انتخاب جور نیست. وزن یا شیوهٔ سفر دیگری را امتحان کنید.', cargo: 'کارگو را باید با شرکت حمل حیوانات رزرو کنید.', snub: 'حیوان پوزه‌کوتاه ممکن است در بار هواپیما سخت نفس بکشد. اول با دامپزشک و ایرلاین صحبت کنید.', route: 'مسیر', date: 'تاریخ', pet: 'همسفر', how: 'شیوهٔ سفر', docs: n => `${n} مدرک برای آماده‌کردن`, see: 'فهرست مدارک و ایرلاین‌ها را پایین ببینید', kg: 'کیلو', progress: (a, b) => `مرحلهٔ ${a} از ${b}`}
  };
  const lang = () => (document.documentElement.lang || 'en').slice(0, 2);
  const L = () => TEXT[lang()] || TEXT.en;
  const num = n => new Intl.NumberFormat(({fa: 'fa-IR', ar: 'ar-EG', hi: 'hi-IN'})[lang()] || lang(), {maximumFractionDigits: 1}).format(n);
  const say = f => String(f).replace(/\d+/g, d => num(Number(d)));
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
  const store = {get() { try { return localStorage.getItem('pawvago-builder'); } catch (_) { return null; } }, set(v) { try { localStorage.setItem('pawvago-builder', v); } catch (_) { /* The choice then lasts for this page only. */ } }};
  const field = k => $('pvj-' + k), picked = k => form.querySelector(`input[name="pvj-${k}"]:checked`)?.value;

  // ---------- which field belongs to which step ----------
  const rowOf = k => field(k)?.closest('.pvj-fields-two'), labelOf = k => field(k)?.closest('label');
  const mark = (node, step) => { if (node) node.dataset.tbStep = step; };
  mark(rowOf('origin-city'), 1); mark(labelOf('date'), 1); mark(labelOf('species'), 2); mark($('pvj-us-states'), 2); mark(rowOf('weight'), 2);
  const breedRow = rowOf('breed'), breedHome = document.createComment('breed row'); breedRow?.before(breedHome); mark(breedRow, 2);
  mark(form.querySelector('.pvj-mode'), 3); mark(field('air-transport'), 3); mark(form.querySelector('.pvj-submit'), 4); mark(form.querySelector('.pvj-form-note'), 4);

  // ---------- new elements ----------
  const stage = el('div', 'tb-stage'); stage.setAttribute('aria-hidden', 'true');
  const poster = el('img', 'tb-poster'); Object.assign(poster, {src: '/assets/trip3d/stage-poster.webp', alt: '', width: 900, height: 720, loading: 'lazy', decoding: 'async'});
  const hint = el('span', 'tb-hint'); stage.append(poster, hint);
  const steps = el('ol', 'tb-steps'), title = el('h3', 'tb-title'); title.tabIndex = -1; title.id = 'tb-title';
  const top = el('div', 'tb-top'); top.append(steps, title);
  const stepButtons = [1, 2, 3, 4].map(i => { const li = el('li'), b = el('button'); b.type = 'button'; b.addEventListener('click', () => { if (i <= state.step) go(i); else if (check(i - 1)) go(i); }); li.append(b); steps.append(li); return b; });
  const fit = el('p', 'tb-fit'); fit.setAttribute('role', 'status'); const fitN = el('strong'), fitT = el('span'); fit.append(fitN, fitT);
  const alertBox = el('p', 'tb-alert'); alertBox.setAttribute('role', 'status');
  const sum = el('dl', 'tb-sum'), docLine = el('p', 'tb-docs');
  const nav = el('div', 'tb-nav'), back = el('button', 'tb-back'), next = el('button', 'tb-next'), swap = el('button', 'tb-swap');
  back.type = next.type = swap.type = 'button'; nav.append(back, next);
  mark(sum, 4); mark(docLine, 4); form.prepend(sum); sum.after(docLine); form.append(alertBox, fit, nav);
  side.prepend(top); side.append(swap); shell.prepend(stage);
  back.addEventListener('click', () => go(state.step - 1));
  next.addEventListener('click', () => { if (check(state.step)) go(state.step + 1); });
  swap.addEventListener('click', () => { const full = guided; store.set(full ? 'full' : 'guide'); arrange(); if (!full) go(firstOpen(), {quiet: true}); });

  let guided = false, scene = null, sceneAsked = false, policy = null, counter = 0;
  const state = {step: 1, docs: [], ready: false};

  // ---------- steps ----------
  const inStep = i => Array.from(form.querySelectorAll('input,select')).filter(n => !n.disabled && !n.hidden && Number(n.closest('[data-tb-step]')?.dataset.tbStep) === i);
  const bad = i => inStep(i).find(n => n.willValidate && !n.validity.valid);
  function check(upto) {
    for (let i = 1; i <= upto; i++) { const n = bad(i); if (n) { if (state.step !== i) go(i, {quiet: true}); n.reportValidity(); return false; } }
    return true;
  }
  const firstOpen = () => [1, 2, 3].find(bad) || 4;
  function go(i, {quiet = false} = {}) {
    state.step = Math.max(1, Math.min(4, i)); state.ready = state.step === 4 && form.checkValidity(); paint();
    if (quiet) return;
    title.focus({preventScroll: true});
    const r = stage.getBoundingClientRect(), off = (document.querySelector('.site-nav')?.getBoundingClientRect().bottom || 80) + 8;
    if (r.top < off - 30 || r.top > off + innerHeight * 0.16) scrollTo({top: scrollY + r.top - off, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  }

  // ---------- drawing ----------
  const city = k => String(field(k).value || '').split(',')[0].trim();
  const flat = () => { try { return field('snub').checked || Boolean(window.PawVagoBreeds?.isBrachycephalic(field('species').value, field('breed').value)); } catch (_) { return field('snub').checked; } };
  const label = n => n?.querySelector('span')?.firstChild?.textContent.replace(/^[^\p{L}]+/u, '').trim() || '';
  function counts() { // published pet policies that do not rule this pet out; the flight itself is checked with the results
    const kg = Number(field('weight').value), species = field('species').value, from = field('from').value, to = field('to').value, place = picked('placement');
    if (!policy || !window.PawVagoAirMatcher || !(kg > 0) || !species || !from || !to || picked('mode') !== 'air' || place === 'cargo') return null;
    const r = window.PawVagoAirMatcher.evaluate(policy.list, {petKg: kg, autoCarrier: true, species, breed: field('breed').value, snub: flat(), from, to, placement: place, advisories: window.PawVagoCompliance?.advisories(policy.data, from, to) || []});
    return r.groups.potential.length + r.groups.review.length;
  }
  function paint() {
    const T = L(), s = state.step;
    if (!guided) { swap.textContent = T.guide; return; }
    form.querySelectorAll('[data-tb-step]').forEach(n => n.toggleAttribute('data-tb-now', Number(n.dataset.tbStep) === s));
    shell.dataset.tbAt = s;
    stepButtons.forEach((b, i) => { b.textContent = T.steps[i]; b.className = i + 1 === s ? 'on' : i + 1 < s ? 'done' : ''; b.setAttribute('aria-label', say(T.progress(i + 1, 4)) + ': ' + T.steps[i]); if (i + 1 === s) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    title.textContent = T.h[s - 1]; next.textContent = T.next; back.textContent = T.back; swap.textContent = T.full; hint.textContent = T.turn;
    back.hidden = s === 1; next.hidden = s === 4;
    const air = picked('mode') === 'air', place = picked('placement'), n = s === 2 || s === 3 ? counts() : null;
    fit.hidden = n === null || !n; if (n) { const from = counter; counter = n; roll(from, n); fitT.textContent = T.fit(n) + (s === 3 ? '. ' + T.later : ''); }
    const warn = s === 3 && air && place === 'cargo' ? [T.cargo, flat() && T.snub] : s === 3 && air && place === 'hold' && flat() ? [T.snub] : [];
    if (n === 0) warn.unshift(T.none);
    alertBox.textContent = warn.filter(Boolean).join(' '); alertBox.hidden = !alertBox.textContent;
    if (s === 4) {
      const rtl = document.documentElement.dir === 'rtl', d = field('date').value, date = d ? new Intl.DateTimeFormat(({fa: 'fa-IR', ar: 'ar-EG', hi: 'hi-IN'})[lang()] || lang(), {dateStyle: 'medium'}).format(new Date(d + 'T12:00:00')) : '—';
      const kg = Number(field('weight').value), who = [field('species').selectedOptions[0]?.value ? field('species').selectedOptions[0].textContent : '', field('breed').value.trim(), kg ? num(kg) + ' ' + T.kg : ''].filter(Boolean);
      const how = [label(form.querySelector('input[name="pvj-mode"]:checked')?.parentElement), air ? label(form.querySelector('input[name="pvj-placement"]:checked')?.parentElement) : ''].filter(Boolean).join(' · ');
      sum.replaceChildren(...[[T.route, [city('origin-city'), city('dest-city')], rtl ? ' ← ' : ' → '], [T.date, [date]], [T.pet, who, rtl ? '، ' : ', '], [T.how, [how]]].map(([k, parts, sep]) => { const row = el('div'), dd = el('dd'); parts.forEach((p, i) => dd.append(...(i ? [sep] : []), el('bdi', '', p || '—'))); row.append(el('dt', '', k), dd); return row; }));
      docLine.replaceChildren(...(state.docs.length ? [el('strong', '', say(T.docs(state.docs.length))), el('span', '', T.see)] : [])); docLine.hidden = !state.docs.length;
    }
    show();
  }
  let rolling = 0;
  function roll(a, b) {
    cancelAnimationFrame(rolling);
    if (a === b || matchMedia('(prefers-reduced-motion: reduce)').matches) { fitN.textContent = num(b); return; }
    const t0 = performance.now(), tick = t => { const k = Math.min(1, (t - t0) / 450); fitN.textContent = num(Math.round(a + (b - a) * (1 - (1 - k) ** 3))); if (k < 1) rolling = requestAnimationFrame(tick); }; rolling = requestAnimationFrame(tick);
  }

  // ---------- 3D stage ----------
  function show() {
    if (!scene || !guided) return;
    const kg = Number(field('weight').value);
    scene.set({step: state.step, from: city('origin-city'), to: city('dest-city'), species: field('species').value, kgText: kg > 0 ? num(kg) + ' ' + L().kg : '0', mode: picked('mode') || 'air', place: picked('placement') || 'auto', docs: state.docs, ready: state.ready, rtl: document.documentElement.dir === 'rtl'});
  }
  async function loadScene() {
    if (sceneAsked || navigator.connection?.saveData) return;
    sceneAsked = true;
    try {
      const canvas = el('canvas'); const probe = document.createElement('canvas').getContext('webgl2'); if (!probe) return;
      const info = probe.getExtension('WEBGL_debug_renderer_info'), name = info ? String(probe.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      // Without a real graphics chip the stage is drawn once per choice instead of continuously.
      const still = /swiftshader|llvmpipe|software|basic render/i.test(name) || matchMedia('(prefers-reduced-motion: reduce)').matches;
      const {createScene} = await import('/trip-scene.js?v=2');
      try { await document.fonts?.load('800 40px Vazirmatn', 'سفر'); } catch (_) { /* Labels then use the system font. */ }
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stage.classList.remove('tb-live'); });
      stage.append(canvas); scene = await createScene(canvas, {reduced: still}); show(); stage.classList.add('tb-live');
    } catch (error) { console.warn('PawVago 3D stage unavailable:', error); stage.querySelector('canvas')?.remove(); scene = null; }
  }
  new IntersectionObserver((entries, io) => { if (guided && entries.some(e => e.isIntersecting)) { io.disconnect(); loadScene(); } }, {rootMargin: '500px 0px'}).observe(lab);

  // On phones the floating buttons would sit on top of the choices: they shrink while the builder is in use.
  new IntersectionObserver(([e]) => document.body.classList.toggle('tb-view', guided && e.isIntersecting), {rootMargin: '-45% 0px -45% 0px'}).observe(shell);

  // ---------- results ----------
  const KIND = [[/no rabies (antibody|blood)|نیازی به آزمایش/i, 'form'], [/antibod|titre|titer|blood test|پادتن/i, 'test'], [/tapeworm|انگل|کرم/i, 'form'], [/passport|پاسپورت/i, 'passport'], [/certificate|endorse|گواهی/i, 'certificate'], [/microchip|میکروچیپ/i, 'chip'], [/vaccin|rabies|واکسن/i, 'vaccine']];
  const kinds = new Map();
  function readDocs() { // runs before languages.js translates the freshly drawn list
    const boxes = Array.from(results.querySelectorAll('[data-pvj-doc]'));
    state.docs = boxes.map((b, i) => { const text = b.closest('label')?.textContent || ''; const key = i + text; if (!kinds.has(key)) kinds.set(key, (KIND.find(([r]) => r.test(text)) || [0, 'form'])[1]); return {kind: kinds.get(key), done: b.checked}; });
    if (guided && state.step === 4) paint();
  }
  new MutationObserver(readDocs).observe(results, {childList: true});
  results.addEventListener('change', e => { if (e.target.matches('[data-pvj-doc]')) { const d = state.docs[Number(e.target.dataset.pvjDoc)]; if (d) { d.done = e.target.checked; show(); } } });

  // ---------- guided steps on the home page, full form elsewhere ----------
  function arrange() {
    const atHome = home.contains(lab), on = atHome && store.get() !== 'full';
    swap.hidden = !atHome;
    if (on !== guided) {
      guided = on; shell.classList.toggle('tb-on', on); lab.classList.toggle('tb-guided', on);
      if (breedRow) { if (on) rowOf('weight').after(breedRow); else breedHome.after(breedRow); }
      if (!on) form.querySelectorAll('[data-tb-now]').forEach(n => n.removeAttribute('data-tb-now'));
      if (on && lab.getBoundingClientRect().top < innerHeight + 500) loadScene();
    }
    paint();
  }
  form.addEventListener('submit', event => {
    if (!guided) return;
    // Enter in a field means "continue"; the results open once every step is complete.
    if (state.step === 4 && !firstBad()) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (check(Math.min(3, state.step))) go(state.step + 1);
  }, true);
  const firstBad = () => [1, 2, 3].map(bad).find(Boolean);
  let timer = 0; const later = () => { clearTimeout(timer); timer = setTimeout(paint, 60); };
  form.addEventListener('input', later); form.addEventListener('change', later);
  form.addEventListener('pawvago:restore', () => { if (guided) go(firstBad() ? (state.step === 4 ? firstOpen() : state.step) : 4, {quiet: true}); });
  new MutationObserver(paint).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
  new MutationObserver(arrange).observe(lab.parentElement, {childList: true});
  window.PawVagoEngine?.policy().then(data => { policy = {data, list: window.PawVagoEngine.airlines(data)}; paint(); }).catch(() => { /* The count stays hidden; journey.js reports the problem. */ });
  arrange();
  window.PawVagoTripBuilder = {go, get step() { return state.step; }, get guided() { return guided; }, get live() { return Boolean(scene); }};
})();
