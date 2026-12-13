/* PawVago rail and road journey details.
   Rail: official operator pet rules (data/rail-pet-policies.json), screened against the pet and carrier.
   Road: driving distance/time (OpenRouteService via /api/route) and pet services near the destination
   (OpenStreetMap via /api/pet-places). Nothing here is a booking, timetable or availability claim. */
(function (root) {
  "use strict";
  const fa = () => document.documentElement.lang === "fa";
  const t = (en, faText) => fa() ? faText : en;
  const safe = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const safeUrl = value => { try { const u = new URL(String(value)); return u.protocol === "https:" ? u.href : "#"; } catch (_) { return "#"; } };
  const link = (url, label) => '<a class="pvj-source-link" target="_blank" rel="noopener noreferrer" href="' + safe(safeUrl(url)) + '">' + safe(label) + '</a>';
  const num = (n, digits = 0) => new Intl.NumberFormat(fa() ? "fa-IR" : "en-GB", {maximumFractionDigits: digits}).format(n);

  let railData = null;
  // Loaded once through the shared travel engine.
  const railReady = (root.PawVagoEngine ? root.PawVagoEngine.rail() : Promise.reject(new Error("engine")))
    .then(d => { railData = d; return railData; }).catch(() => null);

  // Compare carrier dimensions regardless of orientation.
  const fits = (dims, max) => {
    if (!Array.isArray(dims) || !Array.isArray(max)) return true;
    const a = [...dims].sort((x, y) => y - x), b = [...max].map(Number).sort((x, y) => y - x);
    return a.every((v, i) => v <= b[i] + 0.0001);
  };

  // Screens one operator for this pet. Returns {kind, text}.
  function screenOperator(op, p) {
    if (op.no_pets) return {kind: "blocked", text: t("This operator does not carry pets on its passenger trains.", "این شرکت در قطار مسافری حیوان خانگی حمل نمی‌کند.")};
    const small = op.small || {}, large = op.large || {};
    const total = p.petKg + p.carrierKg;
    const speciesOk = list => !Array.isArray(list) || list.includes(p.species);
    if (!speciesOk(small.species) && !(large.allowed && speciesOk(large.species || ["dog"]) && p.species === "dog"))
      return {kind: "blocked", text: t("This operator does not accept this type of pet.", "این شرکت این نوع حیوان را نمی‌پذیرد.")};
    const weightOk = small.max_kg == null || total <= small.max_kg + 0.0001;
    const sizeOk = fits(p.dims, small.dims_cm) &&
      !(Array.isArray(p.dims) && small.max_linear_cm && p.dims.reduce((a, b) => a + b, 0) > small.max_linear_cm);
    if (speciesOk(small.species) && weightOk && sizeOk) {
      const exact = small.max_kg != null || small.dims_cm || small.max_linear_cm;
      const rule = small.size_rule ? t(" Condition: " + small.size_rule + ".", " شرط: " + small.size_rule + ".") : "";
      const sizeText = small.dims_cm ? small.dims_cm.join(" × ") + " cm" : small.max_linear_cm ? "L + W + H ≤ " + small.max_linear_cm + " cm" : "";
      const limitNote = !p.dims ? (small.max_kg != null && !p.carrierKg ? t(" Limit " + num(small.max_kg, 1) + " kg includes the carrier.", " سقف " + num(small.max_kg, 1) + " کیلوگرم شامل کیف است.") : "") +
        (sizeText ? t(" Carrier up to " + sizeText + ".", " کیف تا " + sizeText + ".") : "") : "";
      const dimsNote = "";
      return {kind: exact && !small.size_rule && !dimsNote && !op.verification_note ? "potential" : "review",
        text: t("In a carrier: ", "داخل کیف: ") + (small.fare || "") + "." + rule + limitNote};
    }
    if (large.allowed && p.species === "dog" && speciesOk(large.species || ["dog"]) && (large.max_kg == null || p.petKg <= large.max_kg + 0.0001)) {
      const extras = [large.leash && t("leash", "قلاده"), large.muzzle && t("muzzle", "پوزه‌بند")].filter(Boolean).join(t(" and ", " و "));
      return {kind: "review", text: t("Outside a carrier: ", "بیرون از کیف: ") + (large.fare || "") +
        (extras ? t(". Required: ", ". لازم: ") + extras : "") + "."};
    }
    const why = !weightOk ? t("Pet and carrier exceed the published " + (small.max_label || num(small.max_kg, 1) + " kg") + " carrier limit", "وزن حیوان و کیف از سقف " + num(small.max_kg, 1) + " کیلوگرم بیشتر است")
      : !sizeOk ? t("Your carrier exceeds the published carrier size", "کیف شما از ابعاد مجاز بزرگ‌تر است")
      : t("Not accepted under the published rules", "طبق قوانین منتشرشده پذیرفته نمی‌شود");
    return {kind: "blocked", text: why + (large.allowed === false ? t("; pets outside a carrier are not accepted.", "؛ حیوان بیرون از کیف پذیرفته نمی‌شود.") : ".")};
  }

  const kindLabel = kind => ({potential: t("Likely accepted", "احتمالاً پذیرفته"), review: t("Check conditions", "شرایط را بررسی کنید"),
    blocked: t("Not accepted", "پذیرفته نمی‌شود")})[kind];

  async function railHtml(p) {
    await railReady;
    if (!railData) return '<div class="pvj-diagnostic pvj-caution"><strong>' + t("Rail operator rules", "قوانین شرکت‌های راه‌آهن") +
      '</strong><p>' + t("Rail operator data could not be loaded.", "اطلاعات شرکت‌های راه‌آهن بارگیری نشد.") + '</p></div>';
    const out = [];
    const cross = p.from !== p.to;
    const gbCross = cross && (p.from === "GB" || p.to === "GB");
    out.push(railDistanceSlot(p));
    if (gbCross) {
      const es = railData.cross_border?.find(o => o.id === "eurostar");
      out.push('<div class="pvj-diagnostic pvj-danger"><strong>' + t("No pet rail route to or from Great Britain", "مسیر ریلی برای حیوان به/از بریتانیا وجود ندارد") + '</strong><p>' +
        safe(fa() ? es?.notes_fa : es?.notes) + '</p>' + (es ? link(es.source, t("Eurostar pet rules ↗", "قوانین یوروستار ↗")) : "") + '</div>');
    }
    // Rail operators only: the engine never returns another mode's operators here.
    const ops = root.PawVagoEngine.operators("rail", p, {rail: railData}).items;
    const status = railData.country_status || {};
    const missing = [...new Set([p.from, p.to])].filter(code => !railData.operators.some(op => op.countries.includes(code)));
    missing.forEach(code => {
      const st = status[code] || {};
      const name = code === p.from ? p.fromName : p.toName;
      out.push('<div class="pvj-diagnostic pvj-caution"><strong>' + safe(name) + '</strong><p>' +
        (st.status === "no_intercity_rail"
          ? t("PawVago found no intercity passenger rail service in " + name + ". Road or air travel is needed for this part of the trip.",
              "پاواگو در " + name + " قطار مسافری بین‌شهری پیدا نکرد. برای این بخش سفر جاده یا هوایی لازم است.")
          : safe(st.note || t("No reviewed rail operator policy yet. Ask the rail company before travelling.", "قوانین شرکت قطار هنوز بررسی نشده است. قبل از سفر از شرکت قطار بپرسید."))) + '</p></div>');
    });
    out.push('<div class="pvj-ground-section"><h4>' + t("Rail operators on this route", "شرکت‌های قطار در این مسیر") + '</h4>');
    if (!ops.length && !missing.length) out.push('<p>' + t("PawVago has not reviewed a national rail operator pet policy for these countries yet. Check the operating rail company before booking.",
      "پاواگو هنوز قوانین حمل حیوان شرکت ملی راه‌آهن این کشورها را بررسی نکرده است. قبل از رزرو از شرکت قطار بپرسید.") + '</p>');
    ops.forEach(op => {
      const blockedCross = cross && (op.blocked_countries || []).some(c => c === p.from || c === p.to);
      const r = blockedCross ? {kind: "blocked", text: t("This operator does not carry pets on international services to or from this country.", "این شرکت در سفر بین‌المللی به/از این کشور حیوان نمی‌برد.")} : screenOperator(op, p);
      out.push('<article class="pvj-ground-card pvj-ground-' + r.kind + '"><div class="pvj-ground-card-head"><h5>' + safe(op.name) +
        '</h5><span class="pvj-ground-tag">' + safe(kindLabel(r.kind)) + '</span></div><p class="pvj-ground-verdict">' + safe(r.text) + '</p><p>' +
        safe(fa() ? op.notes_fa : op.notes) + '</p>' + (op.verification_note && !fa() ? '<p class="pvj-match-warning">' + safe(op.verification_note) + '</p>' : '') + link(op.source, t("Official " + op.name + " pet rules ↗", "قوانین رسمی " + op.name + " ↗")) + '</article>');
    });
    if (cross && !gbCross) out.push('<p class="pvj-match-warning">' + t("Cross-border trains can be run by another company with its own rules (for example night trains or Eurostar). Check the operator shown on your ticket.",
      "قطارهای بین‌المللی ممکن است توسط شرکت دیگری با قوانین خودش اجرا شوند (مثلاً قطار شبانه یا یوروستار). شرکت روی بلیت را بررسی کنید.") + '</p>');
    out.push('<p class="pvj-docs-footnote">' + t("Rail rules reviewed ", "قوانین قطار بررسی‌شده در ") + safe(railData.reviewed_on) + t(". Timetables, prices and seat availability are not checked.", ". جدول زمانی، قیمت و ظرفیت بررسی نمی‌شود.") + '</p></div>');
    return out.join("");
  }

  async function geocode(text) {
    const r = await fetch("/api/geocode?" + new URLSearchParams({text}));
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error("geocode"), {status: body.providerStatus || r.status});
    const hit = (body.results || []).find(x => Array.isArray(x.coordinates));
    if (!hit) throw Object.assign(new Error("notfound"), {status: 404});
    return hit;
  }

  /* Rail distance: measured along the railway lines between the two cities (/api/route, profile
     "transit"). Only legs run by trains count; the time is an estimate, not a timetable. A road
     distance is never shown here. */
  let railSlotId = 0;
  function railDistanceSlot(p) {
    if (!p.originCity || !p.destCity) return '<div class="pvj-distance" data-kind="rail"><p>' +
      t("Enter the departure and arrival cities to calculate the rail distance.", "شهر مبدأ و مقصد را وارد کنید تا مسافت ریلی محاسبه شود.") + '</p></div>';
    const id = "pvj-rail-distance-" + (++railSlotId);
    railDistanceHtml(p).then(html => fill(id, html));
    return '<div class="pvj-distance" data-kind="rail" id="' + id + '" aria-live="polite"><p class="pvj-ground-loading">' +
      t("Calculating the rail distance…", "در حال محاسبهٔ مسافت ریلی…") + '</p></div>';
  }
  // The slot is inserted by the caller after railHtml() resolves; wait briefly for it to exist.
  function fill(id, html, tries = 0) {
    const el = root.document?.getElementById(id);
    if (el) { el.innerHTML = html; return; }
    if (tries < 40) setTimeout(() => fill(id, html, tries + 1), 100);
  }
  const railCache = new Map();
  async function railDistanceHtml(p) {
    const head = '<h5>' + t("Rail distance", "مسافت ریلی") + '</h5>';
    const unavailable = why => head + '<p class="pvj-distance-missing">' + t("Rail distance not available", "مسافت ریلی در دسترس نیست") + ' — ' + why + '</p>';
    let rail;
    try {
      const key = [p.originCity, p.fromName, p.destCity, p.toName].join("|");
      if (!railCache.has(key)) railCache.set(key, (async () => {
        const [a, b] = await Promise.all([geocode(p.originCity + ", " + p.fromName), geocode(p.destCity + ", " + p.toName)]);
        const r = await fetch("/api/route", {method: "POST", headers: {"Content-Type": "application/json"},
          body: JSON.stringify({start: a.coordinates, end: b.coordinates, profile: "transit"})});
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw Object.assign(new Error("route"), {status: r.status});
        return body.rail || null;
      })().catch(e => { railCache.delete(key); throw e; }));
      rail = await railCache.get(key);
    } catch (e) {
      return unavailable(e.message === "notfound" ? t("one of the cities could not be found.", "یکی از شهرها پیدا نشد.")
        : t("the routing service is not responding. Try again later.", "سرویس مسیریابی پاسخ نمی‌دهد. بعداً دوباره امتحان کنید."));
    }
    if (!rail || rail.kind === "none" || rail.kind === "other" || !rail.rail_distance_m)
      return unavailable(t("no railway connection was found in the open rail data for these cities.", "در دادهٔ باز راه‌آهن اتصال ریلی برای این شهرها پیدا نشد."));
    const rides = rail.rides.filter(r => r.rail);
    return head + '<div class="pvj-ground-stats"><div><span>' + t("Distance along the railway", "مسافت روی خط آهن") + '</span><strong>' +
      num(rail.rail_distance_m / 1000) + t(" km", " کیلومتر") + '</strong></div><div><span>' + t("Estimated journey time", "زمان تقریبی سفر") +
      '</span><strong>' + duration(rail.total_time_s) + '</strong></div><div><span>' + t("Changes", "تعویض قطار") + '</span><strong>' +
      num(rail.transfers) + '</strong></div></div>' +
      '<ul class="pvj-distance-legs">' + rides.map(r => '<li>' + safe(r.line) + ' · ' + num(r.distance_m / 1000) + t(" km", " کیلومتر") +
        (r.stops ? ' · ' + num(r.stops) + t(" stops", " توقف") : '') + '</li>').join("") + '</ul>' +
      (rail.kind === "mixed" ? '<p class="pvj-match-warning">' + t("Local connections such as a bus or metro to or from the station are not counted as rail distance; the journey time includes them.",
        "اتصال‌های محلی مثل اتوبوس یا مترو تا ایستگاه جزو مسافت ریلی حساب نشده‌اند؛ زمان سفر آن‌ها را هم شامل می‌شود.") + '</p>' : '') +
      (rail.from_station && rail.to_station ? '<p>' + t("From ", "از ") + safe(rail.from_station) + t(" to ", " تا ") + safe(rail.to_station) + '</p>' : '') +
      '<p class="pvj-docs-footnote">' + t("Distance type: rail, measured along the railway lines in OpenStreetMap (via Geoapify). The time is an estimate, not a timetable; check the operator for exact times.",
        "نوع مسافت: ریلی، روی خطوط راه‌آهن در OpenStreetMap (از طریق Geoapify). زمان تقریبی است، نه جدول زمانی؛ ساعت دقیق را از شرکت قطار بپرسید.") + '</p>';
  }

  const kmText = n => num(n) + t(" km", " کیلومتر");
  const durText = min => { const h = Math.floor(min / 60), m = min % 60; return t((h ? h + " h " : "") + m + " min", (h ? h + " ساعت " : "") + m + " دقیقه"); };
  function flightDistanceHtml(d) {
    const head = '<h5>' + safe(t("Flight distance", "مسافت پرواز")) + '</h5>';
    if (!d) return '<div class="pvj-distance" data-kind="flight">' + head + '<p class="pvj-distance-missing">' + safe(t("Flight distance not available — airport data could not be loaded.", "مسافت پرواز در دسترس نیست — دادهٔ فرودگاه‌ها بارگیری نشد.")) + '</p></div>';
    if (d.status !== "ok") return '<div class="pvj-distance" data-kind="flight">' + head + '<p class="pvj-distance-missing">' + safe(t("Flight distance not available — no airport with scheduled flights was found for one of these cities.", "مسافت پرواز در دسترس نیست — برای یکی از این شهرها فرودگاه با پرواز منظم پیدا نشد.")) + '</p></div>';
    const codes = list => list.map(a => a.iata).join(", ");
    const direct = d.direct.min_km === d.direct.max_km ? kmText(d.direct.min_km) : kmText(d.direct.min_km).replace(/\s.*$/, "") + "–" + kmText(d.direct.max_km);
    const flown = d.itineraries.filter(it => it.total_km != null).slice(0, 4).map(it => '<li>' + safe(it.segments.map(sg => (/^[A-Z0-9]{2}$/.test(sg.airline) ? sg.airline + " " : "") + sg.from + "→" + sg.to + " " + kmText(sg.km)).join(" + ")) +
      (it.segments.length > 1 ? ' = <strong>' + safe(kmText(it.total_km)) + '</strong>' : '') + (it.duration_min ? ' · ' + safe(t("flight time ", "زمان پرواز ") + durText(it.duration_min)) : '') + '</li>').join("");
    return '<div class="pvj-distance" data-kind="flight">' + head + '<div class="pvj-ground-stats"><div><span>' + safe(t("Direct distance (great circle)", "مسافت مستقیم (کمان بزرگ)")) + '</span><strong>' + safe(direct) + '</strong></div>' +
      '<div><span>' + safe(t("Airports", "فرودگاه‌ها")) + '</span><strong>' + safe(codes(d.from) + " → " + codes(d.to)) + '</strong></div>' +
      '<div><span>' + safe(t("Flight duration", "مدت پرواز")) + '</span><strong>' + safe(flown ? t("See flights below", "پروازهای زیر را ببینید") : t("Based on available flight information", "بر اساس اطلاعات پروازهای موجود")) + '</strong></div></div>' +
      (flown ? '<p><strong>' + safe(t("Distance actually flown, per verified itinerary:", "مسافت واقعی پرواز در هر برنامهٔ پرواز تأییدشده:")) + '</strong></p><ul class="pvj-distance-legs">' + flown + '</ul>' : '') +
      '<p class="pvj-docs-footnote">' + safe(t("Distance type: flight. The direct distance is the shortest path over the Earth between the airports" + (d.direct.min_km !== d.direct.max_km ? " (range depends on the airport used)" : "") + "; flights with a connection fly further. Airport coordinates: OurAirports.",
        "نوع مسافت: پرواز. مسافت مستقیم کوتاه‌ترین مسیر روی کرهٔ زمین بین فرودگاه‌هاست" + (d.direct.min_km !== d.direct.max_km ? " (بازه به فرودگاه انتخابی بستگی دارد)" : "") + "؛ پرواز با توقف مسافت بیشتری می‌پیماید. مختصات فرودگاه‌ها: OurAirports.")) + '</p></div>';
  }
  const duration = sec => {
    const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
    return fa() ? (h ? num(h) + " ساعت " : "") + num(m) + " دقیقه" : (h ? h + " h " : "") + m + " min";
  };

  const placeList = (items, empty) => items.length ? '<ul class="pvj-ground-places">' + items.map(i =>
    '<li><strong>' + safe(i.name || t("Unnamed", "بدون نام")) + '</strong> · ' + num(i.distance_km, 1) + t(" km", " کیلومتر") +
    (i.emergency ? ' · <em>' + t("24/7 or emergency", "شبانه‌روزی یا اورژانس") + '</em>' : '') +
    (i.address ? '<br><small>' + safe(i.address) + '</small>' : '') +
    (i.phone ? '<br><small>' + safe(i.phone) + '</small>' : '') +
    (i.opening_hours ? '<br><small>' + safe(i.opening_hours) + '</small>' : '') +
    '<br>' + link(i.website || i.osm, i.website ? t("Website ↗", "وب‌سایت ↗") : t("View on OpenStreetMap ↗", "مشاهده در OpenStreetMap ↗")) + '</li>').join("") + '</ul>'
    : '<p>' + empty + '</p>';

  // Fills the road container asynchronously. Always leaves a clear message on failure.
  async function loadRoad(box, p) {
    if (!box) return;
    if (!p.originCity || !p.destCity) {
      box.innerHTML = '<p>' + t("Enter the departure and arrival cities to calculate driving distance, time and pet services at your destination.",
        "شهر مبدأ و مقصد را وارد کنید تا مسافت، زمان رانندگی و خدمات حیوانات در مقصد محاسبه شود.") + '</p>';
      return;
    }
    const token = Symbol(); box._pvjToken = token;
    box.innerHTML = '<p class="pvj-ground-loading">' + t("Calculating the road route…", "در حال محاسبهٔ مسیر جاده‌ای…") + '</p>';
    let a, b;
    try {
      [a, b] = await Promise.all([geocode(p.originCity + ", " + p.fromName), geocode(p.destCity + ", " + p.toName)]);
    } catch (e) {
      if (box._pvjToken !== token) return;
      box.innerHTML = '<div class="pvj-diagnostic pvj-caution"><strong>' + t("Road distance unavailable", "مسافت جاده‌ای در دسترس نیست") + '</strong><p>' +
        (e.message === "notfound" ? t("One of the cities could not be found. Check the spelling.", "یکی از شهرها پیدا نشد. املای آن را بررسی کنید.")
          : t("The mapping service is not responding right now. Try again later.", "سرویس نقشه الان پاسخ نمی‌دهد. بعداً دوباره امتحان کنید.")) + '</p></div>';
      return;
    }
    const routeP = fetch("/api/route", {method: "POST", headers: {"Content-Type": "application/json"},
      body: JSON.stringify({start: a.coordinates, end: b.coordinates})}).then(async r => ({ok: r.ok, body: await r.json().catch(() => ({}))}));
    const placesP = fetch("/api/pet-places?" + new URLSearchParams({lon: b.coordinates[0], lat: b.coordinates[1]}))
      .then(async r => r.ok ? r.json() : null).catch(() => null);
    const [route, places] = await Promise.all([routeP.catch(() => ({ok: false, body: {}})), placesP]);
    if (box._pvjToken !== token) return;
    const parts = [];
    const s = route.ok ? route.body.summary : null;
    if (s && s.distance > 0) {
      const hours = s.duration / 3600;
      const stops = Math.max(0, Math.ceil(hours / 2) - 1);
      parts.push('<h5>' + t("Road distance", "مسافت جاده‌ای") + '</h5><div class="pvj-ground-stats"><div><span>' + t("Driving distance", "مسافت رانندگی") + '</span><strong>' + num(s.distance / 1000) + t(" km", " کیلومتر") +
        '</strong></div><div><span>' + t("Driving time (no stops)", "زمان رانندگی (بدون توقف)") + '</span><strong>' + safe(duration(s.duration)) +
        '</strong></div><div><span>' + t("Pet breaks", "توقف برای حیوان") + '</span><strong>' + (stops ? t("about " + stops, "حدود " + num(stops)) : t("none needed", "لازم نیست")) + '</strong></div></div>' +
        '<p class="pvj-docs-footnote">' + t("Route from ", "مسیر از ") + safe(a.label) + t(" to ", " تا ") + safe(b.label) +
        t(". Breaks are planned roughly every 2 hours for water, a short walk and a toilet stop; add their time to the total. Traffic, ferries and tolls are not included.",
          ". توقف‌ها حدوداً هر ۲ ساعت برای آب، کمی پیاده‌روی و دستشویی حیوان در نظر گرفته شده؛ زمانشان را به کل سفر اضافه کنید. ترافیک، کشتی و عوارض حساب نشده است.") + '</p>');
      if (hours > 9) parts.push('<p class="pvj-match-warning">' + t("This drive is long for one day with a pet. Consider an overnight stop at a pet-friendly place.",
        "این رانندگی برای یک روز با حیوان طولانی است. یک شب توقف در اقامتگاه پذیرای حیوان را در نظر بگیرید.") + '</p>');
    } else {
      const st = route.body?.providerStatus;
      parts.push('<div class="pvj-diagnostic pvj-caution"><strong>' + t("Road distance unavailable", "مسافت جاده‌ای در دسترس نیست") + '</strong><p>' +
        (st === 404 ? t("No road route was found between these cities (a sea crossing may be needed).", "مسیر جاده‌ای بین این دو شهر پیدا نشد (شاید عبور از دریا لازم باشد).")
          : t("The routing service is not responding right now. Try again later.", "سرویس مسیریابی الان پاسخ نمی‌دهد. بعداً دوباره امتحان کنید.")) + '</p></div>');
    }
    parts.push('<div class="pvj-ground-section"><h4>' + t("Pet services near ", "خدمات حیوانات نزدیک ") + safe(b.label) + '</h4>');
    if (places) {
      parts.push('<h5>' + t("Veterinary clinics", "دامپزشکی‌ها") + ' <small>(' + (places.vets_total >= 20 ? num(20) + "+" : num(places.vets_total)) + t(" within 10 km", " در شعاع ۱۰ کیلومتر") + ')</small></h5>' +
        placeList(places.vets, t("No veterinary clinic is mapped within 10 km.", "هیچ دامپزشکی در شعاع ۱۰ کیلومتر روی نقشه ثبت نشده است.")));
      if (!places.stays_unavailable) parts.push('<h5>' + t("Pet-friendly places to stay", "اقامتگاه‌های پذیرای حیوان") + ' <small>(' + num(places.stays_total) + ')</small></h5>' +
        placeList(places.stays, t("No accommodation is tagged as dog-friendly nearby on OpenStreetMap; ask the hotel directly.", "هیچ اقامتگاهی در نزدیکی در OpenStreetMap به‌عنوان پذیرای سگ ثبت نشده؛ مستقیم از هتل بپرسید.")));
      if (Array.isArray(places.chain_hotels)) {
        const chainInfo = id => (places.chains || []).find(c => c.id === id) || {};
        parts.push('<h5>' + t("Hotel chains with a pet policy", "زنجیره‌های هتل با قانون پذیرش حیوان") + ' <small>(B&amp;B HOTELS, ibis)</small></h5>' +
          (places.chain_hotels.length ? '<ul class="pvj-ground-places">' + places.chain_hotels.map(h => {
            const c = chainInfo(h.chain);
            return '<li><strong>' + safe(h.name) + '</strong> · ' + num(h.distance_km, 1) + t(" km", " کیلومتر") +
              ' <em>' + safe(c.all_hotels ? t("Chain accepts pets", "زنجیره حیوان می‌پذیرد") : t("Check this hotel", "این هتل را چک کنید")) + '</em>' +
              (h.address ? '<br><small>' + safe(h.address) + '</small>' : '') + '</li>';
          }).join("") + '</ul>' : '<p>' + t("No B&B HOTELS or ibis hotel is mapped within 10 km.", "هیچ هتل B&B یا ibis در شعاع ۱۰ کیلومتر ثبت نشده است.") + '</p>') +
          (places.chains || []).map(c => '<p class="pvj-docs-footnote">' + safe(fa() ? c.note_fa : c.note) + ' ' + link(c.source, t(c.name + " pet policy ↗", "قانون حیوان " + c.name + " ↗")) + '</p>').join(""));
      }
      parts.push('<h5>' + t("Dog parks", "پارک‌های سگ") + ' <small>(' + (places.dog_parks_total >= 20 ? num(20) + "+" : num(places.dog_parks_total)) + ')</small></h5>' +
        placeList(places.dog_parks, t("No dog park is mapped nearby.", "پارک سگی در نزدیکی ثبت نشده است.")));
      parts.push('<p class="pvj-docs-footnote">' + safe(places.attribution || "© OpenStreetMap contributors") + '. ' + t("Listings can be incomplete or out of date; call ahead.",
        "فهرست ممکن است ناقص یا قدیمی باشد؛ قبل از رفتن تماس بگیرید.") + '</p>');
    } else parts.push('<p>' + t("Pet services could not be loaded right now.", "خدمات حیوانات الان بارگیری نشد.") + '</p>');
    parts.push('</div>');
    box.innerHTML = parts.join("");
  }

  function roadTips(p) {
    const tips = fa() ? [
      "حیوان را در باکس محکم‌شده یا با کمربند ایمنی مخصوص حیوان نگه دارید، نه آزاد در ماشین.",
      "هرگز حیوان را در ماشین پارک‌شده تنها نگذارید؛ حتی در هوای معتدل داخل ماشین خیلی سریع داغ می‌شود.",
      "آب، ظرف، قلاده، کیسهٔ فضولات و غذای کافی برای تأخیر همراه داشته باشید.",
      "پاسپورت یا گواهی سلامت، کارت واکسن و شمارهٔ میکروچیپ را در دسترس نگه دارید؛ ممکن است در مرز بررسی شوند."
    ] : [
      "Secure your pet in a fixed crate or with a pet car harness, never loose in the car.",
      "Never leave your pet alone in a parked car; it heats up dangerously fast even in mild weather.",
      "Pack water, a bowl, a lead, waste bags and enough food for delays.",
      "Keep the pet passport or health certificate, vaccination record and microchip number at hand for border checks."
    ];
    if (p.snub) tips.push(t("Flat-faced breeds overheat easily: plan cooler travel hours and more frequent breaks.", "نژادهای پوزه‌کوتاه زود گرمازده می‌شوند: ساعات خنک‌تر و توقف بیشتر را برنامه‌ریزی کنید."));
    return '<div class="pvj-ground-section"><h4>' + t("Driving with your pet", "رانندگی با حیوان") + '</h4><ul>' + tips.map(x => '<li>' + safe(x) + '</li>').join("") + '</ul></div>';
  }

  root.PawVagoGround = Object.freeze({railHtml, loadRoad, roadTips, screenOperator, flightDistanceHtml, ready: railReady});
})(window);
