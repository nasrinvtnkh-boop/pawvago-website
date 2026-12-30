/* PawVago compliance engine: the ONE place that turns a trip into its document
   requirements and deadlines, for every transport mode.

   Rules come only from the reviewed policy snapshot (data/pet-policy-snapshot.json) and
   its official sources:
   - EU entry and intra-EU travel: eu_requirements (legal basis, 21-day wait, titre-exempt list).
   - Great Britain: gb_requirements (listed origins, blood-test source).
   - Dog tapeworm windows: countries[].dog_tapeworm_hours.
   - Other destinations: countries[].pet_entry (official checklist text and source).
   Where PawVago has no reviewed rule, the item says so and links nowhere it cannot back up.
   Deadlines are only computed where the rule itself is structured; text-only rules keep
   their official wording and point to the source for timing. */
(function (root) {
  'use strict';

  const DAY = 86400000;
  const iso = d => d.toISOString().slice(0, 10);
  const parse = s => { const d = new Date(String(s || '') + 'T12:00:00Z'); return Number.isNaN(d.getTime()) ? null : d; };
  const addDays = (d, n) => new Date(d.getTime() + n * DAY);
  const addMonths = (d, n) => {
    const r = new Date(d.getTime());
    const day = r.getUTCDate();
    r.setUTCDate(1); r.setUTCMonth(r.getUTCMonth() + n);
    const last = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
    r.setUTCDate(Math.min(day, last));
    return r;
  };

  // Territories that issue or accept the EU pet passport for non-commercial movements
  // (kept from the reviewed dashboard rules; EU-associated countries come from the snapshot).
  const PASSPORT_PARTNERS = new Set('AD CH FO GI GL IS LI MC NO SM VA'.split(' '));
  // The EU wait is measured from sampling to certificate issuance; GB still uses calendar months.
  const TITRE_AFTER_VACCINE_DAYS = 30, TITRE_WAIT_MONTHS = 3, EU_TITRE_WAIT_DAYS = 90;
  // An EU animal health certificate must be presented at the first EU entry point within 10 days of issue.
  const EU_CERT_VALID_DAYS = 10;
  // Great Britain: its own certificate is valid for 10 days; dogs coming directly from these countries need no tapeworm treatment.
  const GB_CERT_VALID_DAYS = 10, GB_TAPEWORM_EXEMPT = new Set(['FI', 'IE', 'MT', 'NO']);
  const GB_DECLARATION = 'https://www.gov.uk/government/publications/pet-travel-declaration-for-the-non-commercial-movement-of-animals';

  const EU_ENTRY_RULES = 'https://food.ec.europa.eu/animals/live-animal-movements/dogs-cats-and-ferrets/bringing-pet-eu-non-eu-country_en';
  const EU_ENTRY_POINTS = 'https://food.ec.europa.eu/animals/live-animal-movements/dogs-cats-and-ferrets/travellers-points-entry_en';
  const FR_ENTRY_RULES = 'https://www.douane.gouv.fr/demarche/vous-voyagez-avec-un-chien-chat-ou-furet';

  const txt = (en, fa) => ({en, fa});

  /* Route advisories (countries[].pet_entry.origin_advisories): two official sources disagree for pets
     leaving one of `origins`. Nothing on that route may be shown as accepted, and the planner, the
     documents and the checklist show the same warning with links to both sources. */
  function advisories(policy, from, to) {
    const entry = (policy?.countries || []).find(c => c.code === to)?.pet_entry;
    return (entry?.origin_advisories || []).filter(a => (a.origins || []).includes(from));
  }
  // Official checklist lines for one departure country: [{en, fa, confirm}]. Item numbers never change,
  // so saved ticks stay with their item.
  function entryLines(entry, from) {
    const list = (from === 'US' && entry?.us_checklist) || entry?.checklist || [];
    const overrides = Object.assign({}, ...(entry?.origin_advisories || [])
      .filter(a => (a.origins || []).includes(from)).map(a => a.checklist_overrides || {}));
    return list.map((line, i) => {
      const o = overrides[i + 1];
      return o ? {en: o.en, fa: o.fa || o.en, confirm: true} : {en: line, fa: line, confirm: false};
    });
  }

  const ADVISORY_LABELS = {
    en: ['Needs confirmation', 'Official sources', 'Read on'],
    fr: ['À confirmer', 'Sources officielles', 'Consultées le'],
    es: ['Pendiente de confirmación', 'Fuentes oficiales', 'Consultadas el'],
    de: ['Bestätigung nötig', 'Offizielle Quellen', 'Gelesen am'],
    tr: ['Onay gerekli', 'Resmî kaynaklar', 'Okunma tarihi:'],
    ar: ['يحتاج إلى تأكيد', 'المصادر الرسمية', 'تاريخ الاطلاع:'],
    zh: ['需要确认', '官方来源', '查阅日期：'],
    hi: ['पुष्टि आवश्यक', 'आधिकारिक स्रोत', 'देखने की तारीख:'],
    fa: ['نیازمند تأیید', 'منابع رسمی', 'تاریخ بررسی:']
  };
  const escapeText = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
  const pageLang = () => {
    const lang = typeof document !== 'undefined' ? document.documentElement?.lang : '';
    return ADVISORY_LABELS[lang] ? lang : 'en';
  };
  const say = (value, lang) => value?.[lang] || value?.en || '';
  function advisoryContent(a, variant, lang) {
    const [status, sources, checked] = ADVISORY_LABELS[lang];
    if (variant === 'label') return escapeText(status);
    if (variant === 'reason') return escapeText(say(a.airline_reason, lang));
    let day = a.reviewed_on;
    try { day = new Intl.DateTimeFormat(lang, {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}).format(new Date(a.reviewed_on + 'T12:00:00Z')); } catch (_) { /* keep the ISO date */ }
    const links = (a.sources || []).map(s => ({name: s.name, url: s['url_' + lang] || s.url})).filter(s => /^https:\/\//.test(s.url || ''))
      .map(s => '<a href="' + escapeText(s.url) + '" target="_blank" rel="noopener noreferrer">' + escapeText(s.name) + ' ↗</a>').join(' ');
    return '<span class="pv-advisory-status">' + escapeText(status) + '</span>' +
      '<strong class="pv-advisory-title">' + escapeText(say(a.title, lang)) + '</strong>' +
      (variant === 'full' ? '<p>' + escapeText(say(a.text, lang)) + '</p>' : '') +
      '<p class="pv-advisory-sources"><span>' + escapeText(sources) + '</span> ' + links + '</p>' +
      '<small>' + escapeText(checked + ' ' + day) + '</small>';
  }
  // Shown warnings follow a language change by themselves (their text is not in the language packs).
  const shownAdvisories = new Map();
  let advisoryObserver = null;
  /* variant: 'full' (warning with text), 'short' (title and links), 'reason' (airline cards), 'label'. */
  function advisoryHtml(a, variant = 'full') {
    if (!a?.id) return '';
    shownAdvisories.set(a.id, a);
    if (!advisoryObserver && typeof document !== 'undefined' && typeof MutationObserver !== 'undefined') {
      advisoryObserver = new MutationObserver(() => document.querySelectorAll('[data-pv-advisory]').forEach(el => {
        const shown = shownAdvisories.get(el.dataset.pvAdvisory);
        if (shown) el.innerHTML = advisoryContent(shown, el.dataset.variant, pageLang());
      }));
      advisoryObserver.observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
    }
    const block = variant === 'full' || variant === 'short';
    const attrs = ' data-pv-advisory="' + escapeText(a.id) + '" data-variant="' + variant + '"';
    return block
      ? '<div class="pv-route-advisory" role="note"' + attrs + '>' + advisoryContent(a, variant, pageLang()) + '</div>'
      : '<span' + attrs + '>' + advisoryContent(a, variant, pageLang()) + '</span>';
  }

  function verificationOf(source, reviewedOn, today) {
    const engine = root.PawVagoEngine;
    return engine ? engine.verification({source, reviewedOn, today}) : (source && reviewedOn ? 'verified' : 'unavailable');
  }

  /* requirements(ctx, policy, opts) ->
     {regime, items:[{id, kind, title, detail, mandatory, country, authority, validity,
                      due:{earliest, latest}|null, source, verification}], notes:[], sources:[],
      advisories:[]} (advisories: see above; empty unless official sources disagree on this route) */
  function requirements(ctx = {}, policy = {}, opts = {}) {
    const countries = policy.countries || [];
    const NIR = {code: 'GB-NIR', name: 'Northern Ireland', region: 'EU-associated'};
    const from = ctx.from === 'GB-NIR' ? NIR : countries.find(c => c.code === ctx.from);
    const to = ctx.to === 'GB-NIR' ? null : countries.find(c => c.code === ctx.to);
    const travel = parse(ctx.date);
    const today = opts.today || ctx.today || '';
    const species = String(ctx.species || '').toLowerCase();
    const out = {regime: 'unknown', items: [], notes: [], sources: [], advisories: []};
    const add = item => { out.items.push({mandatory: true, kind: 'document', due: null, authority: null, validity: null, ...item}); };
    const span = (earliest, latest) => travel ? {earliest: earliest ? iso(earliest) : null, latest: latest ? iso(latest) : null} : null;

    if (!from || !to) {
      out.regime = 'unknown';
      add({id: 'route-unverified', title: txt('Not verified - contact the destination authority', 'تأیید نشده - با مرجع کشور مقصد تماس بگیرید'),
        detail: txt('PawVago has no reviewed entry rules for this route yet.', 'پاواگو هنوز قوانین ورود بررسی‌شده‌ای برای این مسیر ندارد.'),
        verification: 'unavailable', source: null});
      return out;
    }
    if (!['dog', 'cat'].includes(species)) {
      out.regime = 'species-unverified';
      add({id: 'species-unverified', country: to.code,
        title: txt('Not verified - contact the destination authority', 'تأیید نشده - با مرجع کشور مقصد تماس بگیرید'),
        detail: txt('PawVago reviews entry rules for dogs and cats only.', 'پاواگو فقط قوانین ورود سگ و گربه را بررسی می‌کند.'),
        verification: 'unavailable', source: null});
      return out;
    }
    if (from.code === to.code) {
      out.regime = 'domestic';
      out.notes.push(txt('Domestic journey: national rules and the operator’s own rules apply; no border documents are calculated.',
        'سفر داخلی: قوانین ملی و قوانین شرکت حمل‌کننده اعمال می‌شود؛ مدارک مرزی محاسبه نمی‌شود.'));
      return out;
    }

    const eu = policy.eu_requirements || {}, gb = policy.gb_requirements || {}, src = policy.official_sources || {};
    const euZone = c => c.region === 'EU' || Boolean(c.eu_territory);
    const euArrive = euZone(to) || to.region === 'EU-associated';
    const passportOrigin = euZone(from) || from.region === 'EU-associated' || PASSPORT_PARTNERS.has(from.code);
    const gbEntry = to.region === 'GB' && from.region !== 'GB';
    const waitDays = Number(eu.primary_rabies_wait_days) || 21;
    const rabiesLatest = travel ? addDays(travel, -waitDays) : null;

    const microchip = (source, reviewed, latest = rabiesLatest, planningOnly = false) => add({id: 'microchip', country: to.code,
      title: txt('Microchip identification', 'شناسایی با میکروچیپ'),
      detail: txt('ISO microchip implanted before (or on the day of) the rabies vaccination; the number must match every document.',
        'میکروچیپ استاندارد ISO باید پیش از واکسن هاری (یا همان روز) کاشته شود و شماره‌اش با همهٔ مدارک یکی باشد.'),
      authority: txt('Veterinarian', 'دامپزشک'), due: span(null, latest), planningOnly,
      source, verification: verificationOf(source, reviewed, today)});
    const rabies = (source, reviewed, latest = rabiesLatest, planningOnly = false) => add({id: 'rabies', country: to.code,
      title: txt('Valid rabies vaccination', 'واکسن معتبر هاری'),
      detail: txt('After a first (primary) vaccination, wait at least ' + waitDays + ' days before entry. Boosters given before the previous one expires need no new wait.',
        'پس از واکسن اولیه دست‌کم ' + waitDays + ' روز تا ورود صبر کنید. یادآوری که پیش از انقضای واکسن قبلی زده شود انتظار تازه ندارد.'),
      authority: txt('Authorised veterinarian', 'دامپزشک مجاز'), validity: txt('As stated by the vaccine manufacturer', 'طبق اعلام سازندهٔ واکسن'),
      due: span(null, latest), planningOnly, source, verification: verificationOf(source, reviewed, today)});
    const tapeworm = (source, directExempt = false) => {
      const hours = to.dog_tapeworm_hours;
      if (species !== 'dog' || !Array.isArray(hours)) return;
      const [min, max] = hours;
      if (directExempt) return add({id: 'tapeworm', country: to.code, mandatory: false,
        title: txt('Tapeworm (Echinococcus) treatment', 'درمان انگل نواری (اکینوکوک)'),
        detail: txt('Not needed if your dog comes directly from ' + from.name + '. If you pass through another country, a vet must give and record the treatment ' + min + '–' + max + ' hours before arrival.',
          'اگر سگ شما مستقیم از ' + from.name + ' بیاید لازم نیست. اگر از کشور دیگری عبور می‌کنید، دامپزشک باید درمان را ' + min + ' تا ' + max + ' ساعت پیش از ورود انجام دهد و ثبت کند.'),
        authority: txt('Veterinarian', 'دامپزشک'), source, verification: verificationOf(source, gb.reviewed_on, today)});
      // Safe calendar days for any arrival time on the travel day: inside [max h, min h] before arrival.
      add({id: 'tapeworm', country: to.code,
        title: txt('Tapeworm (Echinococcus) treatment', 'درمان انگل نواری (اکینوکوک)'),
        detail: txt('A vet must give and record the treatment ' + min + '–' + max + ' hours before arrival. Any time on the dates shown is inside that window whatever your arrival time. Some routes are exempt; check the official source.',
          'دامپزشک باید درمان را ' + min + ' تا ' + max + ' ساعت پیش از ورود انجام دهد و ثبت کند. هر ساعتی در تاریخ‌های نشان‌داده‌شده، صرف‌نظر از ساعت ورود، در این بازه است. برخی مسیرها معاف‌اند؛ منبع رسمی را بررسی کنید.'),
        authority: txt('Veterinarian', 'دامپزشک'),
        due: travel ? {earliest: iso(addDays(travel, -Math.floor(max / 24) + 1)), latest: iso(addDays(travel, -Math.ceil(min / 24) - 1))} : null,
        source, verification: verificationOf(source, eu.reviewed_on || gb.reviewed_on, today)});
    };

    if (euArrive) {
      const source = src.eu, reviewed = eu.reviewed_on;
      out.sources.push(source);
      if (passportOrigin) {
        out.regime = 'eu-passport';
        microchip(source, reviewed);
        rabies(source, reviewed);
        add({id: 'eu-passport', country: to.code, title: txt('EU pet passport', 'پاسپورت اروپایی حیوان'),
          detail: txt('Valid passport (or the equivalent issued in ' + from.name + ') showing the microchip and rabies vaccination.',
            'پاسپورت معتبر (یا معادل صادرشده در ' + from.name + ') که میکروچیپ و واکسن هاری در آن ثبت شده باشد.'),
          authority: txt('Authorised veterinarian', 'دامپزشک مجاز'), source, verification: verificationOf(source, reviewed, today)});
      } else {
        out.regime = 'eu-third-country';
        const exempt = (eu.titre_exempt_origins || []).includes(from.code);
        // We only know the date of entry. Use the earliest date in the standard certificate
        // window as a conservative planning target, not a legal deadline or an eligibility test.
        const earliestCertificate = travel && addDays(travel, -EU_CERT_VALID_DAYS);
        const sampleLatest = earliestCertificate && addDays(earliestCertificate, -EU_TITRE_WAIT_DAYS);
        const vaccineLatest = exempt ? rabiesLatest : (sampleLatest && addDays(sampleLatest, -TITRE_AFTER_VACCINE_DAYS));
        microchip(source, reviewed, vaccineLatest, !exempt);
        rabies(source, reviewed, vaccineLatest, !exempt);
        if (!exempt) add({id: 'rabies-titre', country: to.code, mandatory: false, planningOnly: true,
          title: txt('Rabies antibody titre test (if required)', 'آزمایش تیتر آنتی‌بادی هاری (در صورت نیاز)'),
          detail: txt('If a new test is required, use a designated laboratory (at least 0.5 IU/ml). Take the sample at least 30 days after primary vaccination and at least 90 days before the health certificate is issued. The planning date assumes the certificate is issued 10 days before entry; use the actual issue date to check eligibility. No new test is needed after a satisfactory result if rabies boosters stay valid without a gap. The 90-day wait does not apply to a pet habitually resident in the EU returning with a favourable result recorded in its passport before leaving the EU.',
            'اگر آزمایش جدید لازم است، نمونه را در آزمایشگاه تعیین‌شده بررسی کنید (حداقل ۰٫۵ واحد در میلی‌لیتر). نمونه‌گیری باید دست‌کم ۳۰ روز پس از واکسن اولیه و دست‌کم ۹۰ روز پیش از صدور گواهی سلامت باشد. تاریخ پیشنهادی بر پایهٔ صدور گواهی ۱۰ روز پیش از ورود است؛ برای بررسی شرایط، تاریخ واقعی صدور را ملاک قرار دهید. اگر نتیجهٔ قبلی قابل قبول بوده و واکسن‌های یادآور بدون وقفه تمدید شده‌اند، آزمایش تازه لازم نیست. انتظار ۹۰روزه برای بازگشت حیوانی که معمولاً در اتحادیهٔ اروپا زندگی می‌کند و نتیجهٔ قابل قبولش پیش از خروج در پاسپورت ثبت شده، اعمال نمی‌شود.'),
          authority: txt('Designated laboratory', 'آزمایشگاه تعیین‌شده'),
          due: span(null, sampleLatest), source: EU_ENTRY_RULES, verification: verificationOf(EU_ENTRY_RULES, reviewed, today)});
        else out.notes.push(txt(from.name + ' is on the EU list of countries exempt from the antibody test (if the pet has only been in listed countries or the EU).',
          from.name + ' در فهرست کشورهای معاف از آزمایش تیتر اتحادیه است (اگر حیوان فقط در کشورهای فهرست‌شده یا اتحادیه بوده باشد).'));
        add({id: 'eu-health-certificate', country: to.code, mandatory: false, title: txt('EU animal health certificate (unless a qualifying passport applies)', 'گواهی رسمی سلامت حیوان اتحادیه اروپا (مگر با پاسپورت واجد شرایط)'),
          detail: txt('Issued or endorsed by the official veterinary authority of ' + from.name + '; present it at the first EU entry point within ' + EU_CERT_VALID_DAYS + ' days of issue. A pet returning to the EU can use its qualifying passport instead if it shows the vaccination and, where required, the favourable titre met the conditions before departure.',
            'صادرشده یا تأییدشده توسط مرجع رسمی دامپزشکی ' + from.name + '؛ ظرف ' + EU_CERT_VALID_DAYS + ' روز از صدور در اولین نقطهٔ ورود به اتحادیه ارائه شود. برای بازگشت به اتحادیه، اگر پاسپورت واجد شرایط نشان دهد واکسن و در صورت نیاز تیتر قابل قبول پیش از خروج ثبت شده‌اند، می‌توان از همان پاسپورت استفاده کرد.'),
          authority: txt('Official veterinary authority of ' + from.name, 'مرجع رسمی دامپزشکی ' + from.name),
          validity: txt(EU_CERT_VALID_DAYS + ' days from issue to entry', EU_CERT_VALID_DAYS + ' روز از صدور تا ورود'),
          due: span(earliestCertificate, travel), source, verification: verificationOf(source, reviewed, today)});
        add({id: 'eu-declaration', country: to.code, title: txt('Non-commercial movement declaration', 'اظهارنامهٔ جابه‌جایی غیرتجاری'),
          detail: txt('Signed declaration; present the pet and documents at a designated EU entry point.', 'اظهارنامهٔ امضاشده؛ حیوان و مدارک را در نقطهٔ مجاز ورود به اتحادیه ارائه کنید.'),
          due: span(null, travel), source, verification: verificationOf(source, reviewed, today)});
      }
      if (out.regime === 'eu-third-country') {
        // Official pages for third-country entry, kept from the reviewed dashboard rules.
        out.sources.push(EU_ENTRY_RULES, EU_ENTRY_POINTS);
        if (to.code === 'FR') out.sources.unshift(FR_ENTRY_RULES);
      }
      tapeworm(source);
      if (eu.legal_basis) out.notes.push(txt('Legal basis: ' + eu.legal_basis + '.', 'مبنای قانونی: ' + eu.legal_basis + '.'));
      return out;
    }

    if (gbEntry) {
      out.regime = 'gb';
      const source = gb.source || src.gb, reviewed = gb.reviewed_on;
      const listed = euZone(from) || (gb.listed_origins || []).includes(from.code);
      out.sources.push(source);
      if (from.code === 'GB-NIR') {
        // GOV.UK asks for no travel document on this route, so none of the steps below apply.
        add({id: 'gb-from-ni', country: 'GB', mandatory: false,
          title: txt('No pet passport or health certificate needed', 'پاسپورت حیوان یا گواهی سلامت لازم نیست'),
          detail: txt('A pet dog or cat coming from Northern Ireland needs neither to enter Great Britain. A dog coming directly needs no tapeworm treatment either.',
            'سگ یا گربه‌ای که از ایرلند شمالی می‌آید برای ورود به بریتانیای کبیر به هیچ‌کدام نیاز ندارد. سگی که مستقیم می‌آید درمان انگل نواری هم لازم ندارد.'),
          source, verification: verificationOf(source, reviewed, today)});
        return out;
      }
      const sampleLatest = travel ? addMonths(travel, -TITRE_WAIT_MONTHS) : null;
      const vaccineLatest = listed ? rabiesLatest : (sampleLatest && addDays(sampleLatest, -TITRE_AFTER_VACCINE_DAYS));
      microchip(source, reviewed, vaccineLatest);
      rabies(source, reviewed, vaccineLatest);
      add({id: 'gb-document', country: 'GB', title: txt('Approved pet travel document for Great Britain', 'مدرک سفر مورد تأیید بریتانیا'),
        detail: passportOrigin
          ? txt('One of these: a valid pet passport from the EU or another accepted country, an animal health certificate issued in Great Britain, or a Great Britain pet health certificate issued no more than ' + GB_CERT_VALID_DAYS + ' days before entry.',
            'یکی از این‌ها: پاسپورت معتبر حیوان از اتحادیهٔ اروپا یا کشور پذیرفته‌شدهٔ دیگر، گواهی سلامت حیوان صادرشده در بریتانیا، یا گواهی سلامت حیوان بریتانیای کبیر که حداکثر ' + GB_CERT_VALID_DAYS + ' روز پیش از ورود صادر شده باشد.')
          : txt('A Great Britain pet health certificate signed by an official vet of ' + from.name + '. Enter Great Britain within ' + GB_CERT_VALID_DAYS + ' days of the day it is issued. A pet passport issued in Great Britain before 1 January 2021 is also accepted.',
            'گواهی سلامت حیوان بریتانیای کبیر با امضای دامپزشک رسمی ' + from.name + '. باید ظرف ' + GB_CERT_VALID_DAYS + ' روز از صدور وارد بریتانیا شوید. پاسپورت حیوان صادرشده در بریتانیا پیش از ۱ ژانویهٔ ۲۰۲۱ هم پذیرفته می‌شود.'),
        source, verification: verificationOf(source, reviewed, today)});
      add({id: 'gb-declaration', country: 'GB', title: txt('Non-commercial movement declaration', 'اظهارنامهٔ جابه‌جایی غیرتجاری'),
        detail: txt('Sign the form that confirms you will not sell the pet or pass it to a new owner. The person who travels with the pet must carry it.',
          'فرمی را امضا کنید که تأیید می‌کند حیوان را نمی‌فروشید و به صاحب تازه نمی‌دهید. کسی که همراه حیوان سفر می‌کند باید آن را همراه داشته باشد.'),
        due: span(null, travel), source: GB_DECLARATION, verification: verificationOf(GB_DECLARATION, reviewed, today)});
      if (from.code === 'AU' && species === 'cat') add({id: 'gb-hendra', country: 'GB',
        title: txt('Hendra virus certificate for cats from Australia', 'گواهی ویروس هندرا برای گربه‌های استرالیا'),
        detail: txt('The Australian Department of Agriculture must confirm that your cat was not exposed to the Hendra virus in the 60 days before departure.',
          'وزارت کشاورزی استرالیا باید تأیید کند که گربهٔ شما در ۶۰ روز پیش از حرکت در معرض ویروس هندرا نبوده است.'),
        authority: txt('Australian Department of Agriculture', 'وزارت کشاورزی استرالیا'), source, verification: verificationOf(source, reviewed, today)});
      if (from.code === 'MY') add({id: 'gb-nipah', country: 'GB', mandatory: false,
        title: txt('Nipah virus certificate (required from Peninsular Malaysia)', 'گواهی ویروس نیپا (الزامی از مالزی شبه‌جزیره‌ای)'),
        detail: txt('The Malaysian government veterinary service must confirm that, in the 60 days before departure, your pet had no contact with pigs and was not on a holding with Nipah disease. It must also show a negative Nipah antibody test on blood taken no more than 10 days before departure.',
          'خدمات دامپزشکی دولت مالزی باید تأیید کند که حیوان در ۶۰ روز پیش از حرکت با خوک تماس نداشته و در محل دارای بیماری نیپا نبوده است. نتیجهٔ منفی آزمایش آنتی‌بادی نیپا هم لازم است؛ نمونهٔ خون حداکثر ۱۰ روز پیش از حرکت گرفته شود.'),
        authority: txt('Malaysian government veterinary service', 'خدمات دامپزشکی دولت مالزی'), source, verification: verificationOf(source, reviewed, today)});
      if (!listed) add({id: 'rabies-titre', country: 'GB', title: txt('Rabies blood test', 'آزمایش خون هاری'),
        detail: txt('Blood sample at least ' + TITRE_AFTER_VACCINE_DAYS + ' days after vaccination; enter no sooner than ' + TITRE_WAIT_MONTHS + ' months after the sample.',
          'نمونهٔ خون دست‌کم ' + TITRE_AFTER_VACCINE_DAYS + ' روز پس از واکسن؛ ورود زودتر از ' + TITRE_WAIT_MONTHS + ' ماه پس از نمونه‌گیری ممکن نیست.'),
        due: span(null, sampleLatest), source: gb.blood_test_source || source, verification: verificationOf(gb.blood_test_source || source, reviewed, today)});
      tapeworm(source, GB_TAPEWORM_EXEMPT.has(from.code));
      if (from.code !== 'IE') out.notes.push(txt('Pets entering Great Britain must use an approved route.', 'ورود حیوان به بریتانیا فقط از مسیرهای تأییدشده ممکن است.'));
      if (src.gb_routes) out.sources.push(src.gb_routes);
      return out;
    }

    const entry = to.pet_entry?.source_origins && !to.pet_entry.source_origins.includes(from.code) ? null : to.pet_entry;
    const list = entryLines(entry, from.code);
    const source = (from.code === 'US' && entry?.us_source) || entry?.source || null;
    if (list.length && source) {
      out.regime = 'official-checklist';
      out.advisories = advisories(policy, from.code, to.code);
      out.sources.push(source, ...(entry.extra_sources || []));
      // Official wording kept as published; timing stays with the source.
      list.forEach((line, i) => add({id: 'entry-' + (i + 1), country: to.code, title: txt(line.en, line.fa), detail: null,
        authority: txt('Veterinary authority of ' + to.name, 'مرجع دامپزشکی ' + to.name), source,
        verification: line.confirm ? 'needs_confirmation' : verificationOf(source, entry.reviewed_on, today)}));
      out.notes.push(txt('Deadlines for ' + to.name + ' are in the official source; PawVago does not calculate them yet.',
        'مهلت‌های ' + to.name + ' در منبع رسمی آمده است؛ پاواگو هنوز آن‌ها را محاسبه نمی‌کند.'));
      return out;
    }

    out.regime = 'unverified';
    const official = src[to.code.toLowerCase()] || null;
    add({id: 'entry-unverified', country: to.code,
      title: txt('Not verified - contact the destination authority', 'تأیید نشده - با مرجع کشور مقصد تماس بگیرید'),
      detail: txt('PawVago has no reviewed entry checklist for ' + to.name + ' yet.' + (official ? ' Use the official tool linked here.' : ''),
        'پاواگو هنوز چک‌لیست بررسی‌شدهٔ ورود به ' + to.name + ' را ندارد.' + (official ? ' از ابزار رسمی پیوندشده استفاده کنید.' : '')),
      source: official, verification: 'unavailable'});
    if (official) out.sources.push(official);
    return out;
  }

  // Dated items in chronological order, for timelines and reminders.
  function timeline(result) {
    return (result?.items || []).filter(i => i.due?.latest || i.due?.earliest)
      .slice().sort((a, b) => String(a.due.latest || a.due.earliest).localeCompare(String(b.due.latest || b.due.earliest)));
  }

  const api = Object.freeze({requirements, timeline, advisories, entryLines, advisoryHtml, addMonths, addDays,
    TITRE_AFTER_VACCINE_DAYS, TITRE_WAIT_MONTHS, EU_CERT_VALID_DAYS});
  root.PawVagoCompliance = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
