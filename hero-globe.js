/* PawVago hero: a dotted 3D globe with live pet-travel routes between destinations. No libraries. */
(() => {
  const host = document.querySelector('.pv-hero-globe');
  if (!host) return;
  const canvas = host.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Land bitmask: rows of dots from north to south, columns spaced evenly by latitude.
  const ROWS = 150, MASK = 'AAAAAAAAAAAAAAAAAAAA2AMAAABgPwAAAADg/gAAAAAAsH8AAAAAAADyHwAACAAAAAD/AQAABgAAAAD4DwAA+AAAAAAA8A8AAPAHAAAAIBz8BwAA8n8AAAjA+8N/AACA/v8fAPyA/w//AcAA+P//HwD/n/8f/gHAB/z///9/8P//v4c/APDv///////w////ePwAAP///////3/w////+PjgAd7///////8P/P//Pzx44ADe////////P+D///8BAAcAwPv///////8f4P///wMAGAAAn/////////8H8P///4EHEAAAvv///////38PAB/+/x/4AQAAgI////////8fAwAI8P9/wB8AAEDo/P//////P2AAAAHw/3/gHwAAwND4////////gAMAAAD//z/8AwAAMAT/////////AAMAAAD8///3HwAAQEH4////////H2AAAAAA/P///z8AAMDG//////////8AAQAAAMD/////BwAA2P3//////////wABAAAAAP////8fAAAA8///////////DwAAAAAAwP////8HAAAA/P//////////PwAAAAAAAP7///8/AAAA4P///////////wcAAAAAAAD/////HwAAAOD///////////8fAAAAAAAA8P////8AAAAA+P+//fj//////w8AAAAAAADg////fwAAAADg33/04///////fwAAAAAAAAD8////BwAAAADwzT/w+f//////PwwAAAAAAAD4////HwAAAAD8wf0Bn////////8AAAAAAAAAA/v///wcAAAAA/sD5GJ////////8AAAAAAAAAAPj///8HAAAAAPAD2Pz/+f////+/BwgAAAAAAAAA/v///wAAAAAA/AHI/P/4/////x8GCAAAAAAAAAD4////AwAAAADgBwDk/4///////8OAAAAAAAAAAAD+////AAAAAABA8APA+////////4/BAQAAAAAAAAD4////AwAAAAAA5h8AwP///////38QHwAAAAAAAAAA/v//fwAAAAAAgP8HAPD///////9/wAMAAAAAAAAAAPj//38AAAAAAAD/PwCA/////////wcCAAAAAAAAAAAA/v//BwAAAAAA4P9/HPD/////////AwEAAAAAAAAAAAD6//8DAAAAAADg////5/////////8HAAAAAAAAAAAAAND/BxgAAAAAAAD///9//vf///////8AAAAAAAAAAAAAAPT/AAYAAAAAAOD///8///P//////38AAAAAAAAAAAAAAMj/AAgAAAAAAMD//////J////////8BAAAAAAAAAAAAAID8B4AAAAAAAAD+////P/+D//////8/AAAAAAAAAAAAAAAA/AMAAAAAAAAA/////z//J4D/////nwAAAAAAAAAAAAAAAPAHAAAAAAAAAP7/////+f8D/P///38CAAAAAAAAAAAAAAAAfgA+AAAAAADg/////z///wD///7/AQAAAAAAAAAAAAAAAIA/GDwAAAAAAPD/////P/9/AP8f/h8AAAAAAAAAAAAAAAAAAH84AAAAAAAA4P////9//P8A+B/4HwEAAAAAAAAAAAAAAAAA8PsAPAAAAAAA///////H/wOAf4D/CQAAAAAAAAAAAAAAAAAA/A8AAAAAAADg///////5PwDwD+B/AAYAAAAAAAAAAAAAAAAA+AcAAAAAAADw///////5DwDwA6B/AAYAAAAAAAAAAAAAAAAAgD8AAAAAAADw///////jBwDABwD+AxgAAAAAAAAAAAAAAAAAAPABAAAAAACA//////+/BwAAHgDwH4AAAAAAAAAAAAAAAAAAAAAOAAAAAAAA+P//////BwAA4AMA+gEAAAAAAAAAAAAAAAAAAACAAxwAAAAAAP7//////8MAAHAAQHgAAAAAAAAAAAAAAAAAAAAAwMH/AwAAAAD+//////8/AAA4ACAIAAAAAAAAAAAAAAAAAAAAAIDn/wMAAAAA/v//////PwAACAAgBAAAAAAAAAAAAAAAAAAAAAAA7v8PAAAAAPz//////z8AAMAAQAAAHAAAAAAAAAAAAAAAAAAAAMD/fwAAAADg//////9/AAAAAAABACAAAAAAAAAAAAAAAAAAAAAA//8PAAAAAP7g/////wEAAAAAGQAGAAAAAAAAAAAAAAAAAAAAAPj//wEAAAAAAPj///8HAAAAAJABPAAAAAAAAAAAAAAAAAAAAADA//8fAAAAAACA////PwAAAAAAG+ADAAAAAAAAAAAAAAAAAAAAAP7//wEAAAAAAPj///8BAAAAAGDCPwAAAAAAAAAAAAAAAAAAAADw//8/AAAAAACA////BwAAAAAADPw5AAAAAAAAAAAAAAAAAAAAAP///wMAAAAAAPj//z8AAAAAAMDBnwAAAAAAAAAAAAAAAAAAAADw////AQAAAAAA////AQAAAAAAOPgM8AMAAAAAAAAAAAAAAAAAAP////8AAAAAAOD//w8AAAAAAACHxwD+AQAAAAAAAAAAAAAAAAD4////fwAAAAAA//9/AAAAAAAAOAAOwD8AAAAAAAAAAAAAAAAAwP////8PAAAAAPj//wMAAAAAAAABIADwBwAAAAAAAAAAAAAAAAD8////fwAAAADA//8PAAAAAAAA8AAAgD8AAAAAAAAAAAAAAAAA8P////8BAAAAAP//PwAAAAAAAIAPAAB/AAAAAAAAAAAAAAAAAOD/////AQAAAAD+/38AAAAAAAAAAAAAjAAAAAAAAAAAAAAAAADA/////wAAAAAA/v9/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA4P///z8AAAAAgP//HwAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAPj///8HAAAAAPD//wMCAAAAAAAAAPAhAAAAAAAAAAAAAAAAAAD///9/AAAAAAD//z8wAAAAAAAAAIAHAQAAAAAAAAAAAAAAAAD4////AQAAAAD8///AAQAAAAAAAOAfHAAAAAAAAAAAAAAAAADA////AwAAAAD4///hAQAAAAAAAPA/PAAAAAAAAAAAAAAAAACA////AQAAAAD+/394AAAAAAAAAP5/DwAAAAAAAAAAAAAAAADA//8/AAAAAID//wMPAAAAAAAA4P//AAAAAAAAAAAAAAAAAAD+//8BAAAAAPz/BzgAAAAAAADA//8HAAAAAAAAAAAAAAAAAPz//wMAAAAA8P8PeAAAAAAAAPj//x8AAAAAAAAAAAAAAAAA/P//AAAAAAD4/wccAAAAAAAA////DwAAAAAAAAAAAAAAAID//wMAAAAAAP//wAEAAAAAAPj///8AAAAAAAAAAAAAAAAA/v8HAAAAAAD8/wEHAAAAAADg////AwAAAAAAAAAAAAAAAP7/AwAAAAAA/n8AAAAAAAAA+P///wEAAAAAAAAAAAAAAMD/PwAAAAAAwP8HAAAAAAAAgP///w8AAAAAAAAAAAAAAAD//wAAAAAAAP8PAAAAAAAAAP///w8AAAAAAAAAAAAAAID/fwAAAAAAgP8DAAAAAAAA4P///wMAAAAAAAAAAAAAAPj/AwAAAAAA+A8AAAAAAAAA////DwAAAAAAAAAAAAAA8P8DAAAAAAD4BwAAAAAAAAD/8/8DAAAAAAAAAAAAAAD8fwAAAAAAAP4AAAAAAAAA8Af8PwAAAAAAAAAAAAAA8P8BAAAAAAAYAAAAAAAAAMAD8D8AAAAAAAAAAAAAAPgfAAAAAAAAAAAAAAAAAAAAAPgHAAQAAAAAAAAAAMD/AQAAAAAAAAAAAAAAAAAAAOAPAAAAAAAAAAAAAMD/AQAAAAAAAAAAAAAAAAAAAPgBAA4AAAAAAAAAAPwBAAAAAAAAAAAAAAAAAAAAAAAADAAAAAAAAAAA/AAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAOAHAAAAAAAAAAAAAAAAAAAAwACAAAAAAAAAAADgBwAAAAAAAAAAAAAAAAAAABAAGAAAAAAAAAAAfgAAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAHwAAAAAAAAAAAAAAAAAAAADAAQAAAAAAAAB4AAAAAAAAAAAAAAAAAAAAAIAAAAAAAAAAAD4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAAAAAAAAAAAAAAAAAAAAAAAAAABgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgP////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8D';
  const bytes = Uint8Array.from(atob(MASK), c => c.charCodeAt(0));
  const dots = [];
  let bit = 0;
  for (let r = 0; r < ROWS; r++) {
    const lat = (90 - (r + 0.5) * 180 / ROWS) * Math.PI / 180;
    const n = Math.max(1, Math.round(2 * ROWS * Math.cos(lat)));
    for (let c = 0; c < n; c++, bit++) {
      if (!((bytes[bit >> 3] >> (bit & 7)) & 1)) continue;
      const lon = (-180 + (c + 0.5) * 360 / n) * Math.PI / 180;
      dots.push([Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)]);
    }
  }

  const rad = d => d * Math.PI / 180;
  const vec = (lat, lon) => [Math.cos(rad(lat)) * Math.sin(rad(lon)), Math.sin(rad(lat)), Math.cos(rad(lat)) * Math.cos(rad(lon))];
  // Destinations: name per language (fallback English).
  const CITIES = {
    paris: [48.86, 2.35, { zh: '巴黎', hi: 'पेरिस', en: 'Paris', fa: 'پاریس', ar: 'باريس' }],
    london: [51.5, -0.12, { zh: '伦敦', hi: 'लंदन', en: 'London', fa: 'لندن', ar: 'لندن', fr: 'Londres', es: 'Londres' }],
    istanbul: [41.01, 28.98, { zh: '伊斯坦布尔', hi: 'इस्तांबुल', en: 'Istanbul', fa: 'استانبول', ar: 'إسطنبول', es: 'Estambul' }],
    tehran: [35.69, 51.39, { zh: '德黑兰', hi: 'तेहरान', en: 'Tehran', fa: 'تهران', ar: 'طهران', fr: 'Téhéran', es: 'Teherán', de: 'Teheran', tr: 'Tahran' }],
    dubai: [25.2, 55.27, { zh: '迪拜', hi: 'दुबई', en: 'Dubai', fa: 'دبی', ar: 'دبي', fr: 'Dubaï', es: 'Dubái' }],
    singapore: [1.35, 103.82, { zh: '新加坡', hi: 'सिंगापुर', en: 'Singapore', fa: 'سنگاپور', ar: 'سنغافورة', fr: 'Singapour', es: 'Singapur', de: 'Singapur', tr: 'Singapur' }],
    tokyo: [35.68, 139.69, { zh: '东京', hi: 'टोक्यो', en: 'Tokyo', fa: 'توکیو', ar: 'طوكيو', es: 'Tokio' }],
    sydney: [-33.87, 151.21, { zh: '悉尼', hi: 'सिडनी', en: 'Sydney', fa: 'سیدنی', ar: 'سيدني', es: 'Sídney' }],
    newyork: [40.71, -74, { zh: '纽约', hi: 'न्यूयॉर्क', en: 'New York', fa: 'نیویورک', ar: 'نيويورك', es: 'Nueva York' }],
    la: [34.05, -118.24, { zh: '洛杉矶', hi: 'लॉस एंजेलिस', en: 'Los Angeles', fa: 'لس‌آنجلس', ar: 'لوس أنجلوس' }],
    saopaulo: [-23.55, -46.63, { zh: '圣保罗', hi: 'साओ पाउलो', en: 'São Paulo', fa: 'سائوپائولو', ar: 'ساو باولو' }],
    capetown: [-33.92, 18.42, { zh: '开普敦', hi: 'केप टाउन', en: 'Cape Town', fa: 'کیپ‌تاون', ar: 'كيب تاون', fr: 'Le Cap', es: 'Ciudad del Cabo', de: 'Kapstadt' }],
    berlin: [52.52, 13.4, { zh: '柏林', hi: 'बर्लिन', en: 'Berlin', fa: 'برلین', ar: 'برلين' }],
    toronto: [43.65, -79.38, { zh: '多伦多', hi: 'टोरंटो', en: 'Toronto', fa: 'تورنتو', ar: 'تورنتو' }]
  };
  const C = {};
  for (const k in CITIES) C[k] = vec(CITIES[k][0], CITIES[k][1]);
  const ROUTES = [['paris', 'newyork'], ['istanbul', 'tehran'], ['london', 'dubai'], ['dubai', 'singapore'], ['singapore', 'sydney'],
    ['tokyo', 'la'], ['newyork', 'saopaulo'], ['berlin', 'tehran'], ['toronto', 'london'], ['paris', 'capetown'], ['istanbul', 'paris'], ['tehran', 'tokyo']];
  const arcs = ROUTES.map(([a, b], i) => {
    const p = C[a], q = C[b];
    const omega = Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])), s = Math.sin(omega);
    const pts = [];
    for (let k = 0; k <= 64; k++) {
      const t = k / 64, f1 = Math.sin((1 - t) * omega) / s, f2 = Math.sin(t * omega) / s;
      const h = 1 + 0.1 * omega * Math.sin(Math.PI * t);
      pts.push([(p[0] * f1 + q[0] * f2) * h, (p[1] * f1 + q[1] * f2) * h, (p[2] * f1 + q[2] * f2) * h]);
    }
    return { pts, offset: i * 0.29, speed: 0.85 + (i % 4) * 0.08 };
  });
  // Faint graticule: parallels and meridians every 30 degrees.
  const grid = [];
  for (let lat = -60; lat <= 60; lat += 30) { const g = []; for (let lon = -180; lon <= 180; lon += 4) g.push(vec(lat, lon)); grid.push(g); }
  for (let lon = -180; lon < 180; lon += 30) { const g = []; for (let lat = -88; lat <= 88; lat += 4) g.push(vec(lat, lon)); grid.push(g); }

  const TILT = 0.38, STILL = 4200;
  let W = 0, H = 0, R = 0, cx = 0, cy = 0, running = false;
  let spin = rad(-25), tiltX = TILT, tiltTarget = TILT, drag = null, velocity = 0;
  const project = (v, out = [0, 0, 0]) => {
    const cs = Math.cos(spin), sn = Math.sin(spin), ct = Math.cos(tiltX), st = Math.sin(tiltX);
    const x1 = v[0] * cs + v[2] * sn, z1 = -v[0] * sn + v[2] * cs;
    out[0] = x1; out[1] = v[1] * ct - z1 * st; out[2] = v[1] * st + z1 * ct;
    return out;
  };
  const hidden = p => p[2] < 0 && p[0] * p[0] + p[1] * p[1] < 1;
  const X = p => cx + p[0] * R, Y = p => cy - p[1] * R;
  const tmp = [0, 0, 0];
  const GOLD = '242,193,78';

  const draw = t => {
    ctx.clearRect(0, 0, W, H);
    if (!R) return;
    // Atmosphere glow.
    const halo = ctx.createRadialGradient(cx, cy, R * 0.96, cx, cy, R * 1.24);
    halo.addColorStop(0, 'rgba(120,175,235,.26)'); halo.addColorStop(0.45, 'rgba(91,155,227,.08)'); halo.addColorStop(1, 'rgba(91,155,227,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 1.24, 0, 7); ctx.fill();

    // Sphere body with a soft light from the upper left.
    const body = ctx.createRadialGradient(cx - R * 0.42, cy - R * 0.48, R * 0.05, cx, cy, R * 1.02);
    body.addColorStop(0, '#2f5b8c'); body.addColorStop(0.55, '#173252'); body.addColorStop(1, '#0b1a2d');
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();

    // Graticule on the near side.
    ctx.lineWidth = 0.6; ctx.strokeStyle = 'rgba(160,200,240,.08)';
    for (const g of grid) {
      ctx.beginPath(); let pen = false;
      for (const v of g) {
        project(v, tmp);
        if (tmp[2] < 0.02) { pen = false; continue; }
        pen ? ctx.lineTo(X(tmp), Y(tmp)) : ctx.moveTo(X(tmp), Y(tmp)); pen = true;
      }
      ctx.stroke();
    }

    // Land dots, fading towards the limb.
    const size = Math.max(1, R / 170);
    for (const v of dots) {
      project(v, tmp);
      if (tmp[2] <= 0.02) continue;
      const a = Math.pow(tmp[2], 0.7);
      ctx.fillStyle = `rgba(214,228,244,${0.12 + 0.68 * a})`;
      ctx.beginPath(); ctx.arc(X(tmp), Y(tmp), size * (0.55 + 0.45 * a), 0, 7); ctx.fill();
    }

    // Rim light.
    const rim = ctx.createRadialGradient(cx, cy, R * 0.86, cx, cy, R);
    rim.addColorStop(0, 'rgba(140,190,240,0)'); rim.addColorStop(1, 'rgba(140,190,240,.22)');
    ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();

    // Routes: hairline path plus a travelling light with a fading tail.
    ctx.lineCap = 'round';
    for (const arc of arcs) {
      const pp = arc.pts.map(v => project(v));
      ctx.beginPath(); let pen = false;
      for (const p of pp) {
        if (hidden(p)) { pen = false; continue; }
        pen ? ctx.lineTo(X(p), Y(p)) : ctx.moveTo(X(p), Y(p)); pen = true;
      }
      ctx.strokeStyle = `rgba(${GOLD},.28)`; ctx.lineWidth = 1; ctx.stroke();
      const head = (t / 4200 * arc.speed + arc.offset) % 1.4;
      if (head > 1.2) continue;
      const tail = 0.22;
      for (let k = 1; k < pp.length; k++) {
        const u = k / (pp.length - 1), d = head - u;
        if (d < 0 || d > tail) continue;
        const a = pp[k - 1], b = pp[k];
        if (hidden(a) || hidden(b)) continue;
        ctx.strokeStyle = `rgba(${GOLD},${0.95 * (1 - d / tail)})`; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(X(a), Y(a)); ctx.lineTo(X(b), Y(b)); ctx.stroke();
      }
      const hk = Math.min(pp.length - 1, Math.round(head * (pp.length - 1)));
      if (head <= 1 && !hidden(pp[hk])) {
        const p = pp[hk], g = ctx.createRadialGradient(X(p), Y(p), 0, X(p), Y(p), 7);
        g.addColorStop(0, 'rgba(255,240,205,1)'); g.addColorStop(1, `rgba(${GOLD},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X(p), Y(p), 7, 0, 7); ctx.fill();
      }
    }

    // Destinations: marker, pulse and label.
    const lang = (document.documentElement.lang || 'en').slice(0, 2);
    const rtl = lang === 'fa' || lang === 'ar';
    const fh = Math.max(10, Math.round(R / 24));
    ctx.font = `600 ${fh}px ${rtl ? 'Vazirmatn, Tahoma, sans-serif' : '"DM Sans", system-ui, sans-serif'}`;
    ctx.textBaseline = 'middle';
    const placed = [];
    for (const key in C) {
      const p = project(C[key]);
      if (p[2] <= 0.12) continue;
      const x = X(p), y = Y(p), vis = Math.min(1, (p[2] - 0.12) * 3);
      const pulse = (t / 2200 + key.length * 0.17) % 1;
      ctx.strokeStyle = `rgba(${GOLD},${(1 - pulse) * 0.6 * vis})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x, y, 2.5 + pulse * 10, 0, 7); ctx.stroke();
      ctx.fillStyle = `rgba(255,244,220,${vis})`; ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 7); ctx.fill();
      const names = CITIES[key][2], label = names[lang] || names.en;
      const right = x >= cx;
      ctx.textAlign = right ? 'left' : 'right';
      const lx = x + (right ? 9 : -9), w = ctx.measureText(label).width;
      const box = [right ? lx - 5 : lx - w - 5, y - fh * 0.78, w + 10, fh * 1.56];
      if (placed.some(b => box[0] < b[0] + b[2] && b[0] < box[0] + box[2] && box[1] < b[1] + b[3] && b[1] < box[1] + box[3])) continue;
      placed.push(box);
      ctx.fillStyle = `rgba(8,20,36,${0.6 * vis})`;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(right ? lx - 5 : lx - w - 5, y - fh * 0.78, w + 10, fh * 1.56, fh * 0.78);
      else ctx.rect(right ? lx - 5 : lx - w - 5, y - fh * 0.78, w + 10, fh * 1.56);
      ctx.fill();
      ctx.fillStyle = `rgba(236,243,250,${0.94 * vis})`;
      ctx.fillText(label, lx, y + 0.5);
    }
  };

  const resize = () => {
    const box = host.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    W = box.width; H = box.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = Math.min(W, H) * 0.4; cx = W / 2; cy = H / 2;
    if (!running) draw(STILL);
  };

  let last = 0, visible = true;
  const loop = t => {
    if (!running) return;
    const dt = Math.min(64, t - (last || t)); last = t;
    if (!drag) { spin += dt * (0.00011 + velocity); velocity *= 0.95; }
    tiltX += (tiltTarget - tiltX) * 0.05;
    draw(t);
    requestAnimationFrame(loop);
  };
  const start = () => {
    if (running || reduce.matches || !visible || document.hidden) return;
    running = true; last = 0; requestAnimationFrame(loop);
  };
  const stop = () => { running = false; };

  // Mouse: drag to spin, hover to tip the globe slightly. Touch keeps scrolling the page.
  host.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; drag = { x: e.clientX, s: spin }; host.setPointerCapture(e.pointerId); });
  host.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const box = host.getBoundingClientRect();
    tiltTarget = TILT + ((e.clientY - box.top) / box.height - 0.5) * 0.25;
    if (drag) { const ns = drag.s + (e.clientX - drag.x) * 0.006; velocity = (ns - spin) * 0.02; spin = ns; if (!running) draw(STILL); }
  });
  const end = () => { drag = null; tiltTarget = TILT; };
  host.addEventListener('pointerup', end); host.addEventListener('pointerleave', end);
  // Redraw labels when the language changes while the animation is paused.
  new MutationObserver(() => { if (!running) draw(STILL); }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  new ResizeObserver(resize).observe(host);
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(host);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  reduce.addEventListener?.('change', () => (reduce.matches ? (stop(), draw(STILL)) : start()));
  resize();
  if (reduce.matches) draw(STILL); else start();
})();
