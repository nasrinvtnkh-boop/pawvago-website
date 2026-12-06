/* PawVago hero: a dotted 3D globe with pet-friendly routes and Titi flying around it. No libraries. */
(() => {
  const host = document.querySelector('.pv-hero-globe');
  if (!host) return;
  const canvas = host.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Land bitmask: rows of dots from north to south, columns spaced evenly by latitude.
  const ROWS = 90, MASK = 'AAAAABAAAD4AAMAfAAAA8AOAAAAAHwA4AAAAPgDgDwDBPz8AwP8H/PvHBzz8///4/3cOwP///z/+/3OOwf7////j/38AA2D/////B///YRAA7v////8Bwv/hAQA4////PwwA8P/wAICY////fxgAAP+/DwAY+f///x8EAAD//z8AUP//////AQAA4P//DwDQ//////8DAAAA//8/AAD+/////38AAACA//8fAAD+//////8BAAAA+P9/AADA/3X+//9/AAAAAPj/PwAA4NGD+f///xEAAACA//8HAAA4+P/9//9/AAAAAAD//wcAAPBA/ef//z9CAAAAAOD//wAAABgC/vv//38hAAAAAMD//wEAAOAPwP/////oAAAAAAD4/w8AAAD+A/j///9/CAAAAAAA+P8DAAAA/t/1/////wEAAAAAAEB/EAAAAPD/f7////8fAAAAAAAA0A8EAAAA/v+/n////w8AAAAAAACADwAAAAD8///8gv//vwAAAAAAAADwAAAAAOD//7//4P//FwAAAAAAAAB4xAEAAPD//9//4J8/AAAAAAAAAADwDBwAAOD//3//gB9+AQAAAAAAAAAAPwAAAAD////3A3jgBwIAAAAAAAAAAA8AAADg////PAAO8IMAAAAAAAAAAAAGAAAA+P///wIAA+gBAAAAAAAAAAAAggMAAPD///8ZAAaAAQAAAAAAAAAAALh/AADA////PwAIAAAAAAAAAAAAAAAA/gcAAPz///8AgAAAIAAAAAAAAAAAAPD/AADA4v//BwAAFDAAAAAAAAAAAACA/x8AAAD4/x8AAIDDAQAAAAAAAAAAAPz/AQAAgP//AAAAEJ4AAAAAAAAAAADA/z8AAAD4/wcAAADjDAAAAAAAAAAAAPz/HwAAAP8/AAAAYG7wAQAAAAAAAADg//8PAAD4/wEAAAACAj4AAAAAAAAAAP7/fwAAgP8PAAAA4ADgAwAAAAAAAADw//8DAAD8fwAAAAAAAAIAAAAAAAAAwP//BwAA+P8AAAAAAAAAAAAAAAAAAID//wMAAPj/EAAAAABwAgAAAAAAAACA//8BAAD+PwQAAACAnwEAAAAAAAAA4P8fAADA/+cAAAAA+DMAAAAAAAAAAPz/AAAA/g8DAAAA8P8AAAAAAAAAAPj/AQAA/A8HAAAA/P8BAAAAAAAAAPx/AAAA/IcBAACA//8BAAAAAAAAgP8DAADAfxAAAAD4/x8AAAAAAAAA/gcAAAD/AAAAAPD/HwAAAAAAAAD/AwAAgD8AAAAA/v8DAAAAAAAA8B8AAAD4AAAAAPD/DwAAAAAAAOAfAAAAeAAAAADw8AcAAAAAAAD4AQAAAAAAAAAAAD8AAAAAAADgBwAAAAAAAAAAADwAAAAAAAD4AAAAAAAAAAAAAAAQAAAAAMABAAAAAAAAAAAAAgAAAAAA4AEAAAAAAAAAACDAAAAAAIADAAAAAAAAAAAAIAAAAADgAAAAAAAAAAAAAAAAAADAAQAAAAAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD+//////////////////////////////////////////////////8=';
  const bytes = Uint8Array.from(atob(MASK), c => c.charCodeAt(0));
  const dots = [];
  let bit = 0;
  for (let r = 0; r < ROWS; r++) {
    const lat = (90 - (r + 0.5) * 180 / ROWS) * Math.PI / 180;
    const n = Math.max(1, Math.round(2 * ROWS * Math.cos(lat)));
    for (let c = 0; c < n; c++, bit++) {
      if (!((bytes[bit >> 3] >> (bit & 7)) & 1)) continue;
      const lon = (-180 + (c + 0.5) * 360 / n) * Math.PI / 180;
      dots.push([Math.cos(lat), Math.sin(lat), lon]);
    }
  }

  const rad = d => d * Math.PI / 180;
  const city = (lat, lon) => [rad(lat), rad(lon)];
  const C = {
    paris: city(48.86, 2.35), london: city(51.5, -0.12), berlin: city(52.52, 13.4), istanbul: city(41.01, 28.98),
    tehran: city(35.69, 51.39), dubai: city(25.2, 55.27), singapore: city(1.35, 103.82), tokyo: city(35.68, 139.69),
    sydney: city(-33.87, 151.21), newyork: city(40.71, -74), toronto: city(43.65, -79.38), la: city(34.05, -118.24),
    saopaulo: city(-23.55, -46.63), capetown: city(-33.92, 18.42)
  };
  const ROUTES = [['paris', 'newyork'], ['istanbul', 'tehran'], ['london', 'dubai'], ['dubai', 'singapore'], ['singapore', 'sydney'],
    ['tokyo', 'la'], ['newyork', 'saopaulo'], ['berlin', 'tehran'], ['toronto', 'london'], ['paris', 'capetown'], ['istanbul', 'paris'], ['tehran', 'tokyo']];
  const vec = ([lat, lon]) => [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
  const arcs = ROUTES.map(([a, b], i) => {
    const p = vec(C[a]), q = vec(C[b]);
    const omega = Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]));
    const pts = [];
    for (let k = 0; k <= 48; k++) {
      const t = k / 48, s = Math.sin(omega);
      const f1 = Math.sin((1 - t) * omega) / s, f2 = Math.sin(t * omega) / s;
      const h = 1 + 0.08 * omega * Math.sin(Math.PI * t);
      pts.push([(p[0] * f1 + q[0] * f2) * h, (p[1] * f1 + q[1] * f2) * h, (p[2] * f1 + q[2] * f2) * h]);
    }
    return { pts, offset: i * 0.37 };
  });

  const titi = new Image();
  titi.src = 'assets/titi-plane.svg?v=1';
  titi.decode?.().then(() => { if (!running) draw(performance.now()); }).catch(() => {});

  let W = 0, H = 0, dpr = 1, R = 0, cx = 0, cy = 0;
  const resize = () => {
    const box = host.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = box.width; H = box.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = Math.min(W, H) * 0.3; cx = W / 2; cy = H * 0.5;
    if (!running) draw(performance.now());
  };

  const TILT = 0.42;
  let spin = rad(-20), tiltX = TILT, tiltTarget = TILT, drag = null, velocity = 0;
  // Rotate by the globe spin, then tip the north pole towards the viewer.
  const project = (x, y, z, out) => {
    const cs = Math.cos(spin), sn = Math.sin(spin), ct = Math.cos(tiltX), st = Math.sin(tiltX);
    const x1 = x * cs + z * sn, z1 = -x * sn + z * cs;
    out[0] = x1; out[1] = y * ct - z1 * st; out[2] = y * st + z1 * ct;
    return out;
  };
  const tmp = [0, 0, 0];
  const hidden = (x, y, z) => z < 0 && x * x + y * y < 1;

  const trail = [];
  const titiPos = t => {
    const a = t / 2600 % (Math.PI * 2) + 1.2, ro = 1.4, inc = 0.32, roll = -0.22;
    let x = ro * Math.cos(a), y = ro * Math.sin(a) * Math.sin(inc), z = ro * Math.sin(a) * Math.cos(inc);
    const xr = x * Math.cos(roll) - y * Math.sin(roll), yr = x * Math.sin(roll) + y * Math.cos(roll);
    return { x: xr, y: yr, z, a };
  };

  const drawTiti = (p, t) => {
    if (!titi.complete || !titi.naturalWidth) return;
    const depth = 1 + p.z * 0.16;
    const w = R * 0.86 * depth, h = w * 180 / 260;
    const facing = Math.max(-1, Math.min(1, -Math.sin(p.a) * 2.2));
    const sx = cx + p.x * R, sy = cy - p.y * R + Math.sin(t / 420) * R * 0.02;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.sin(t / 900) * 0.05 + (facing > 0 ? -0.08 : 0.08));
    ctx.scale(facing < 0 ? -Math.max(0.35, -facing) : Math.max(0.35, facing), 1);
    ctx.globalAlpha = p.z < 0 ? 0.85 : 1;
    ctx.drawImage(titi, -w / 2, -h * 0.62, w, h);
    ctx.restore();
  };

  const drawTrail = front => {
    for (let i = 0; i < trail.length; i++) {
      const q = trail[i];
      if ((q.z >= 0) !== front) continue;
      const k = i / trail.length;
      ctx.fillStyle = `rgba(242,193,78,${(0.08 + 0.5 * k) * (q.z < 0 ? 0.5 : 1)})`;
      ctx.beginPath(); ctx.arc(cx + q.x * R, cy - q.y * R, 1 + 2.2 * k, 0, 7); ctx.fill();
    }
  };

  const draw = t => {
    ctx.clearRect(0, 0, W, H);
    if (!R) return;
    // Soft atmosphere.
    const halo = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.45);
    halo.addColorStop(0, 'rgba(91,155,227,.30)'); halo.addColorStop(1, 'rgba(91,155,227,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 1.45, 0, 7); ctx.fill();

    const tp = titiPos(t);
    drawTrail(false);
    if (tp.z < 0) drawTiti(tp, t);

    // Far side of the globe, seen through the translucent sphere.
    ctx.fillStyle = 'rgba(157,198,242,.16)';
    for (const [cl, sl, lon] of dots) {
      project(cl * Math.sin(lon), sl, cl * Math.cos(lon), tmp);
      if (tmp[2] < 0) ctx.fillRect(cx + tmp[0] * R - 0.7, cy - tmp[1] * R - 0.7, 1.4, 1.4);
    }
    const body = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
    body.addColorStop(0, 'rgba(46,90,140,.92)'); body.addColorStop(0.7, 'rgba(18,40,68,.94)'); body.addColorStop(1, 'rgba(10,24,42,.96)');
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(157,198,242,.35)'; ctx.lineWidth = 1.2; ctx.stroke();

    // Near side: land dots, brighter towards the viewer.
    const size = Math.max(1.8, R / 78);
    for (const [cl, sl, lon] of dots) {
      project(cl * Math.sin(lon), sl, cl * Math.cos(lon), tmp);
      if (tmp[2] <= 0) continue;
      ctx.fillStyle = `rgba(247,214,150,${0.25 + 0.75 * tmp[2]})`;
      const s = size * (0.6 + 0.4 * tmp[2]);
      ctx.beginPath(); ctx.arc(cx + tmp[0] * R, cy - tmp[1] * R, s / 2, 0, 7); ctx.fill();
    }

    // Routes: a faint path and a bright comet travelling along it.
    const prog = t / 5200;
    ctx.lineCap = 'round';
    for (const arc of arcs) {
      const pp = arc.pts.map(p => project(p[0], p[1], p[2], [0, 0, 0]));
      ctx.strokeStyle = 'rgba(157,198,242,.22)'; ctx.lineWidth = 1;
      ctx.beginPath();
      let pen = false;
      for (const p of pp) {
        if (hidden(...p)) { pen = false; continue; }
        const x = cx + p[0] * R, y = cy - p[1] * R;
        pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y); pen = true;
      }
      ctx.stroke();
      const head = ((prog + arc.offset) % 1.5);
      if (head > 1.25) continue;
      for (let k = 1; k < pp.length; k++) {
        const u = k / (pp.length - 1), d = head - u;
        if (d < 0 || d > 0.3) continue;
        const a = pp[k - 1], b = pp[k];
        if (hidden(...a) || hidden(...b)) continue;
        ctx.strokeStyle = `rgba(242,193,78,${1 - d / 0.3})`; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(cx + a[0] * R, cy - a[1] * R); ctx.lineTo(cx + b[0] * R, cy - b[1] * R); ctx.stroke();
      }
    }
    // Cities with a gentle pulse.
    for (const key in C) {
      const p = project(...vec(C[key]), [0, 0, 0]);
      if (p[2] <= 0.05) continue;
      const x = cx + p[0] * R, y = cy - p[1] * R, pulse = (t / 1600 + key.length * 0.13) % 1;
      ctx.strokeStyle = `rgba(242,193,78,${(1 - pulse) * 0.7 * p[2]})`; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(x, y, 3 + pulse * 9, 0, 7); ctx.stroke();
      ctx.fillStyle = '#FFF3D6'; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill();
    }

    drawTrail(true);
    if (tp.z >= 0) drawTiti(tp, t);
  };

  let running = false, last = 0, visible = true;
  const loop = t => {
    if (!running) return;
    const dt = Math.min(64, t - (last || t)); last = t;
    if (!drag) { spin += dt * (0.00016 + velocity); velocity *= 0.95; }
    tiltX += (tiltTarget - tiltX) * 0.05;
    const p = titiPos(t);
    trail.push({ x: p.x, y: p.y + Math.sin(t / 420) * 0.02, z: p.z });
    if (trail.length > 26) trail.shift();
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
    if (drag) { const ns = drag.s + (e.clientX - drag.x) * 0.006; velocity = (ns - spin) * 0.02; spin = ns; if (!running) draw(performance.now()); }
  });
  const end = () => { drag = null; tiltTarget = TILT; };
  host.addEventListener('pointerup', end); host.addEventListener('pointerleave', end);

  new ResizeObserver(resize).observe(host);
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }).observe(host);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  reduce.addEventListener?.('change', () => (reduce.matches ? (stop(), draw(2080)) : start()));
  resize();
  if (reduce.matches) draw(2080); else start();
})();
