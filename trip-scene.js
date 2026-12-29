/* PawVago trip builder: the 3D stage. Lazy-loaded by trip-builder.js; the form works without it.
   Titi and his cabin bag are photographs given real depth; everything else is modelled here. */
import * as T from '/vendor/three/three.module.min.js';

const COL = {cream: 0xfff1e2, peach: 0xf6c9b2, coral: 0xc8503f, deep: 0x9b2b20, ink: 0x33222f, gold: 0xefb27c, steel: 0xcfd5dc, white: 0xffffff};
const ASSET = '/assets/trip3d/';
const EYE = 27, PITCH = 0.2;

export async function createScene(canvas, {reduced = false} = {}) {
  const gl = new T.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'low-power'});
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.toneMapping = T.NeutralToneMapping;
  gl.toneMappingExposure = 1.02;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(24, 1, 1, 90);

  // Soft studio reflections, generated here so that no image has to be downloaded.
  {
    const room = new T.Scene(), box = (c, i, x, y, z, w, h) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide}));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    };
    room.background = new T.Color(0xf3d9c8).multiplyScalar(0.75);
    box(0xffffff, 6, -6, 7, 6, 7, 5); box(0xffe2cf, 3, 8, 4, 3, 4, 8); box(0xffffff, 2, 0, 9, -3, 12, 4); box(0xc98a70, 0.7, 0, -6, 0, 20, 20);
    const p = new T.PMREMGenerator(gl);
    scene.environment = p.fromScene(room, 0.035).texture; scene.environmentIntensity = 0.62; p.dispose();
  }
  const sun = new T.DirectionalLight(0xfff0e0, 2.3);
  sun.position.set(-7, 15, 11); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 7; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, {left: -9, right: 9, top: 10, bottom: -8, near: 2, far: 40});
  scene.add(sun, new T.HemisphereLight(0xfff6ee, 0xf0b79c, 0.75));

  const std = (color, o = {}) => new T.MeshStandardMaterial({color, roughness: 0.55, ...o});
  const cloth = (color, sheen = 0xffffff) => new T.MeshPhysicalMaterial({color, roughness: 0.95, sheen: 1, sheenRoughness: 0.45, sheenColor: new T.Color(sheen)});
  const mesh = (g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; };
  const group = (...kids) => { const g = new T.Group(); if (kids.length) g.add(...kids); return g; };
  const rr = (w, h, r, S = T.Shape) => {
    const s = new S(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    return s;
  };
  const slab = (w, h, d, r, bevel = 0.04) => {
    const g = new T.ExtrudeGeometry(rr(w - bevel * 2, h - bevel * 2, Math.max(r - bevel, 0.01)), {depth: d - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 10});
    g.translate(0, 0, -d / 2 + bevel); return g;
  };
  const drawn = (w, h, paint) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    t.paint = (...a) => { const x = c.getContext('2d'); x.clearRect(0, 0, w, h); paint(x, ...a); t.needsUpdate = true; };
    return t;
  };
  const FONT = 'Vazirmatn, "Atkinson Hyperlegible Next", Arial, sans-serif';
  const fit = (x, text, size, max, weight = 800) => { do x.font = `${weight} ${size}px ${FONT}`; while (x.measureText(text).width > max && (size -= 2) > 14); };
  const paw = (x, cx, cy, s, color) => {
    x.fillStyle = color; x.beginPath(); x.ellipse(cx, cy + 10 * s, 15 * s, 12 * s, 0, 0, 7); x.fill();
    for (const [a, b] of [[-17, -6], [-6, -15], [7, -15], [18, -6]]) { x.beginPath(); x.arc(cx + a * s, cy + b * s, 6.8 * s, 0, 7); x.fill(); }
  };

  // ---------- springs ----------
  const springs = [];
  const spring = (get, set, k = 70, c = 13) => {
    const s = {v: get(), t: get(), d: 0, k, c, step(dt) {
      s.d += ((s.t - s.v) * s.k - s.d * s.c) * dt; s.v += s.d * dt;
      if (Math.abs(s.t - s.v) < 1e-4 && Math.abs(s.d) < 1e-4) { s.v = s.t; s.d = 0; }
      set(s.v);
    }, to(v, now) { s.t = v; if (now || reduced) { s.v = v; s.d = 0; set(v); } }};
    springs.push(s); return s;
  };
  // An object that pops in and out: scale, plus a drop from `from`.
  const pop = (o, from = [0, 3, 0], k = 75) => {
    const home = o.position.clone(), base = o.scale.x;
    let shown = 0;
    const s = spring(() => 0, v => {
      shown = v; o.visible = v > 0.012;
      o.scale.setScalar(base * Math.max(0.001, 0.25 + 0.75 * v) * (v < 0.05 ? v * 20 : 1));
      o.position.set(home.x + from[0] * (1 - v), home.y + from[1] * (1 - v), home.z + from[2] * (1 - v));
    }, k, 11);
    o.visible = false;
    return {show: (on, now) => s.to(on ? 1 : 0, now), home, get v() { return shown; }};
  };

  // ---------- stage ----------
  const world = group(); scene.add(world);
  const podium = new T.LatheGeometry([[0, 0], [5.9, 0], [6.02, -0.03], [6.1, -0.12], [6.1, -0.34], [6.16, -0.4], [6.42, -0.42], [6.52, -0.46], [6.57, -0.54], [6.57, -0.84], [0, -0.84]].map(p => new T.Vector2(...p)).reverse(), 96);
  world.add(mesh(podium, std(0xffeadb, {roughness: 0.8}), 0, 0, 0, false));
  const ring = mesh(new T.TorusGeometry(6.12, 0.055, 10, 120), std(COL.gold, {metalness: 0.65, roughness: 0.3}), 0, -0.1, 0, false); ring.rotation.x = Math.PI / 2; world.add(ring);

  const clouds = [];
  const puff = new T.SphereGeometry(1, 24, 16), cloudMat = new T.MeshStandardMaterial({color: 0xffffff, roughness: 1, emissive: 0xffe9dd, emissiveIntensity: 0.35});
  for (const [x, y, z, s, v] of [[-6.6, 6.7, -5, 0.8, 0.05], [6.9, 7.6, -6, 0.95, -0.04], [7.4, 3.4, -5, 0.55, 0.06], [-7.6, 3.1, -4.5, 0.5, -0.05]]) {
    const c = group(...[[0, 0, 0, 1], [1.05, -0.18, 0.1, 0.72], [-1.05, -0.2, 0, 0.7], [0.45, 0.42, -0.1, 0.72], [-1.75, -0.4, 0, 0.42], [1.75, -0.4, 0, 0.44]].map(([a, b, d, r]) => { const m = mesh(puff, cloudMat, a, b, d, false); m.scale.set(r, r * 0.86, r * 0.8); m.receiveShadow = false; return m; }));
    c.position.set(x, y, z); c.scale.setScalar(s); c.userData = {x, y, v}; clouds.push(c); world.add(c);
  }

  // ---------- photographs with depth ----------
  const loader = new T.TextureLoader(), tex = async (f, color) => { const t = await loader.loadAsync(ASSET + f); if (color) { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; } return t; };
  const [titiMap, bagMap, titiD, bagD] = await Promise.all([tex('titi.webp', 1), tex('bag.webp', 1), tex('titi-depth.png'), tex('bag-depth.png')]);
  const depthOf = t => { const i = t.image, c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, i.width, i.height).data; t.dispose();
    return (u, v) => { const a = Math.min(i.width - 1.001, Math.max(0, u * (i.width - 1))), b = Math.min(i.height - 1.001, Math.max(0, v * (i.height - 1))), x0 = a | 0, y0 = b | 0, fx = a - x0, fy = b - y0, q = (X, Y) => d[(Y * i.width + X) * 4] / 255; return (q(x0, y0) * (1 - fx) + q(x0 + 1, y0) * fx) * (1 - fy) + (q(x0, y0 + 1) * (1 - fx) + q(x0 + 1, y0 + 1) * fx) * fy; }; };
  // Photo pixels to stage units; points move along the line to the eye, so the front view stays the photograph.
  const U = 100, PX = 535, PY = 985, photo = group(); photo.rotation.x = -PITCH; photo.position.set(0, 0.12, 1.1); world.add(photo);
  const relief = (map, depth, [x0, y0, x1, y1], amp, base, seg) => {
    const g = new T.PlaneGeometry(1, 1, seg, Math.round(seg * (y1 - y0) / (x1 - x0))), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i), v = 1 - uv.getY(i), X = (x0 + u * (x1 - x0) - PX) / U, Y = (PY - (y0 + v * (y1 - y0))) / U, z = base + depth(u, v) * amp, k = 1 - z / EYE;
      p.setXYZ(i, X * k, 3.6 + (Y - 3.6) * k, z);
    }
    const m = new T.Mesh(g, new T.MeshBasicMaterial({map, transparent: true, alphaTest: 0.04, toneMapped: false}));
    m.customDepthMaterial = new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking, map, alphaTest: 0.5}); m.castShadow = true;
    return m;
  };
  const bag = relief(bagMap, depthOf(bagD), [80, 280, 1000, 1030], 3.1, -1.7, 110); bag.material.depthWrite = false; bag.renderOrder = 1;
  const titi = relief(titiMap, depthOf(titiD), [330, 420, 690, 880], 1.75, -0.1, 90); titi.renderOrder = 2;
  const bagG = group(bag), titiG = group(titi); photo.add(bagG, titiG);
  const blob = mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({transparent: true, depthWrite: false, toneMapped: false, map: drawn(256, 256, x => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(110,48,30,.55)'); g.addColorStop(0.55, 'rgba(110,48,30,.26)'); g.addColorStop(1, 'rgba(110,48,30,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); })}), 0, 0.02, 1.2, false);
  blob.material.map.paint(); blob.receiveShadow = false; blob.rotation.x = -Math.PI / 2; blob.scale.set(10.6, 5.6, 1); world.add(blob);

  // ---------- cat (modelled, with fur shells) ----------
  const cat = makeCat(); world.add(cat.root);
  function makeCat() {
    const parts = [], add = (r, sx, sy, sz, x, y, z, rx = 0, rz = 0) => { const g = new T.SphereGeometry(r, 32, 22); g.scale(sx, sy, sz); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); parts.push(g); };
    add(1.34, 1, 1.05, 1.1, 0, 1.3, -0.5); add(1.05, 1, 1.12, 0.95, 0, 1.6, 0.35);            // body, chest
    add(1.36, 1.1, 0.92, 0.94, 0, 3.6, 0.62); add(0.36, 1.05, 0.74, 0.7, -0.24, 3.2, 1.66); add(0.36, 1.05, 0.74, 0.7, 0.24, 3.2, 1.66); add(0.26, 1.1, 0.6, 0.7, 0, 3.0, 1.6); // head, muzzle, chin
    add(0.42, 1, 0.8, 1.35, -0.52, 0.34, 1.35); add(0.42, 1, 0.8, 1.35, 0.52, 0.34, 1.35); add(0.42, 0.95, 2.1, 0.95, -0.5, 1.0, 0.98); add(0.42, 0.95, 2.1, 0.95, 0.5, 1.0, 0.98); // paws, legs
    add(0.75, 0.8, 1, 1.2, -1.12, 0.72, 0.05); add(0.75, 0.8, 1, 1.2, 1.12, 0.72, 0.05);
    for (const s of [-1, 1]) { const g = new T.ConeGeometry(0.46, 0.98, 28, 6); g.scale(1, 1, 0.42); g.rotateX(-0.08); g.rotateZ(-s * 0.42); g.translate(s * 0.9, 4.66, 0.55); parts.push(g); }
    const tail = new T.TubeGeometry(new T.CatmullRomCurve3([[1.0, 0.5, -1.1], [2.0, 0.4, -0.5], [2.35, 0.42, 0.7], [1.6, 0.4, 1.7], [1.2, 0.42, 1.95]].map(p => new T.Vector3(...p))), 40, 0.3, 16); parts.push(tail);
    const n = parts.reduce((a, g) => a + g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), I = [];
    let o = 0; for (const g of parts) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); for (const i of g.index.array) I.push(i + o); o += g.attributes.position.count; g.dispose(); }
    const SH = matchMedia('(pointer: coarse)').matches ? 14 : 20, fur = new T.InstancedBufferGeometry(); fur.setIndex(I); fur.setAttribute('position', new T.BufferAttribute(P, 3)); fur.setAttribute('normal', new T.BufferAttribute(N, 3));
    fur.setAttribute('shell', new T.InstancedBufferAttribute(Float32Array.from({length: SH}, (_, i) => i / (SH - 1)), 1)); fur.instanceCount = SH;
    const mat = new T.ShaderMaterial({uniforms: {time: {value: 0}},
      vertexShader: `attribute float shell;varying float h;varying vec3 b,nn;uniform float time;
      void main(){h=shell;b=position;float L=.17;if(position.y>4.5)L=.07;if(position.z>1.3&&position.y>2.75&&position.y<4.2)L=.075;if(position.y<.75&&position.z>.9)L=.09;
      vec3 bend=vec3(sin(time*1.3+position.y*2.)*.02,-.10,.0)*shell*shell;vec3 p=position+normal*shell*L+bend*L*6.;nn=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying float h;varying vec3 b,nn;
      float H(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      void main(){vec3 q=b*25.,c=floor(q),f=fract(q)-.5;float r=H(c);vec3 j=(vec3(H(c+1.),H(c+2.),H(c+3.))-.5)*.5;
      if(h>.02&&(length(f-j)>.62*(1.-h*.86)||h>.35+.65*r))discard;
      vec3 ging=vec3(.86,.52,.27),dark=vec3(.62,.31,.14),wht=vec3(.99,.94,.88);
      float st=sin(b.y*6.4+sin(b.x*3.+b.z*2.)*.9);if(b.y>3.)st=sin(atan(b.x,b.y-3.5)*11.);
      vec3 col=mix(ging,dark,smoothstep(.45,.85,st)*.8);
      float w=smoothstep(.45,.15,length(vec2(b.x*.85,(b.y-1.8)*.5))-.32)*step(.3,b.z);
      w=max(w,smoothstep(.62,.42,length(vec2(b.x*.72,(b.y-3.12)*1.05)))*step(1.1,b.z));w=max(w,smoothstep(.72,.5,b.y)*step(.6,b.z));
      w=max(w,smoothstep(.2+(4.5-b.y)*.08,.08,abs(b.x))*step(1.,b.z)*step(3.2,b.y)*smoothstep(4.5,4.2,b.y));col=mix(col,wht,w);
      if(b.y>4.5&&b.z>.66&&abs(abs(b.x)-.88-(b.y-4.66)*.42)<.24-(b.y-4.6)*.28)col=vec3(.97,.7,.64);
      float d=dot(normalize(nn),normalize(vec3(-.45,.8,.65)))*.5+.5;
      col*=(.66+.38*h)*(.66+.46*d)*mix(.95,1.06,r);col+=vec3(.08,.05,.03)*h*d;gl_FragColor=vec4(pow(min(col,1.),vec3(1.9)),1.);
      #include <colorspace_fragment>
      }`});
    const m = new T.Mesh(fur, mat); m.frustumCulled = false;
    const caster = new T.Mesh(new T.BufferGeometry().setAttribute('position', fur.attributes.position).setIndex(I), new T.MeshBasicMaterial({colorWrite: false, depthWrite: false})); caster.castShadow = true;
    const eyes = group(), gloss = o => new T.MeshPhysicalMaterial({roughness: 0.08, clearcoat: 1, ...o});
    for (const s of [-1, 1]) {
      const e = group(mesh(new T.SphereGeometry(0.33, 32, 24), gloss({color: 0x9cc255}), 0, 0, 0, false)), pu = mesh(new T.SphereGeometry(0.25, 28, 20), gloss({color: 0x120c10}), 0, 0, 0.135, false), hl = mesh(new T.SphereGeometry(0.068, 12, 10), new T.MeshBasicMaterial({color: 0xffffff}), -0.09, 0.12, 0.36, false), h2 = mesh(new T.SphereGeometry(0.03, 10, 8), hl.material, 0.09, -0.08, 0.37, false);
      pu.scale.set(0.94, 1, 0.84); e.add(pu, hl, h2); e.position.set(s * 0.6, 3.62, 1.6); e.rotation.y = s * 0.2; eyes.add(e);
    }
    const nose = mesh(new T.SphereGeometry(0.115, 16, 12), std(0xd9776c, {roughness: 0.35}), 0, 3.38, 1.98, false); nose.scale.set(1.2, 0.78, 0.7);
    const wm = std(0xffffff, {roughness: 0.6}), wh = [];
    for (const s of [-1, 1]) for (const a of [-0.16, 0.03, 0.22]) { const w = mesh(new T.CylinderGeometry(0.004, 0.012, 1.15, 5), wm, s * 0.98, 3.18 + a * 0.75, 1.7, false); w.rotation.z = s * (Math.PI / 2 + a * 0.9); w.rotation.y = -s * 0.25; wh.push(w); }
    const collar = mesh(new T.TorusGeometry(0.9, 0.1, 12, 48), std(COL.coral, {roughness: 0.5}), 0, 2.5, 0.5, false); collar.rotation.x = Math.PI / 2 - 0.2;
    const tag = mesh(new T.CylinderGeometry(0.2, 0.2, 0.05, 24), std(0xf2c14e, {metalness: 0.8, roughness: 0.25}), 0, 2.16, 1.46, false); tag.rotation.x = Math.PI / 2 - 0.2;
    const root = group(group(m, caster, eyes, nose, ...wh, collar, tag)); root.position.set(-0.3, 1.1, 0.7);
    return {root, mat, eyes};
  }

  // ---------- bed on a scale ----------
  const lcd = drawn(320, 96, (x, t) => { x.fillStyle = '#26332c'; x.beginPath(); x.roundRect(0, 0, 320, 96, 22); x.fill(); x.fillStyle = '#c9f7d2'; x.direction = /[\u0590-\u08ff]/.test(t) ? 'rtl' : 'ltr'; x.textAlign = 'center'; x.textBaseline = 'middle'; fit(x, t, 60, 290, 700); x.fillText(t, 160, 52); });
  const bed = group(); bed.position.set(-0.3, 0, 0.75); world.add(bed);
  {
    const base = mesh(slab(6.6, 5.2, 0.34, 1.1, 0.12), std(0xffffff, {roughness: 0.32}), 0, 0.2, 0); base.rotation.x = -Math.PI / 2;
    const face = mesh(slab(2.0, 0.62, 0.06, 0.16, 0.02), std(0x26332c), 0, 0.5, 2.34); face.rotation.x = -1.02;
    const show = mesh(new T.PlaneGeometry(1.86, 0.55), new T.MeshBasicMaterial({map: lcd, transparent: true, toneMapped: false}), 0, 0.533, 2.362, false); show.rotation.x = -1.02; show.receiveShadow = false;
    const donut = new T.TorusGeometry(2.05, 0.62, 28, 96); { const p = donut.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.y, v.x), w = 1 + Math.pow(Math.abs(Math.sin(a * 6)), 8) * -0.05; p.setXYZ(i, v.x * w, v.y * w * 0.86, v.z * 1.02); } donut.computeVertexNormals(); }
    const rim = mesh(donut, cloth(0xeaa98f, 0xffe4d8), 0, 0.92, -0.1); rim.rotation.x = -Math.PI / 2;
    const pad = mesh(new T.SphereGeometry(1.9, 40, 20), cloth(0xfff0e0), 0, 0.72, -0.1); pad.scale.set(1, 0.24, 0.86);
    bed.add(base, face, show, rim, pad);
  }

  // ---------- hard travel crate ----------
  const crate = group(); crate.position.set(-0.3, 0, -0.9); world.add(crate);
  {
    const W = 5.6, H = 5.3, D = 4.4, th = 0.17, cream = std(0xfbe9d8, {roughness: 0.48}), coral = std(COL.coral, {roughness: 0.42}), dark = std(0x2a2029, {roughness: 0.9, side: T.DoubleSide});
    const half = (top, tx = th, ty = th, depth = D, ri = 0.53) => { // half of a rounded tube, open at the seam
      const s = new T.Shape(), a = W / 2, r = 0.7, h = H / 2, k = top ? 1 : -1, i = a - tx;
      s.moveTo(-a, 0); s.lineTo(-a, k * (h - r)); s.quadraticCurveTo(-a, k * h, -a + r, k * h); s.lineTo(a - r, k * h); s.quadraticCurveTo(a, k * h, a, k * (h - r)); s.lineTo(a, 0);
      s.lineTo(i, 0); s.lineTo(i, k * (h - ty - ri)); s.quadraticCurveTo(i, k * (h - ty), i - ri, k * (h - ty)); s.lineTo(-i + ri, k * (h - ty)); s.quadraticCurveTo(-i, k * (h - ty), -i, k * (h - ty - ri)); s.lineTo(-i, 0); s.closePath();
      return new T.ExtrudeGeometry(s, {depth, curveSegments: 12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2});
    };
    const cy = H / 2 + 0.16;
    crate.add(mesh(half(true), cream, 0, cy, -D / 2), mesh(half(false), coral, 0, cy, -D / 2));
    const back = mesh(new T.ShapeGeometry(rr(W - 0.2, H - 0.2, 0.6)), dark, 0, cy, -D / 2 + 0.12, false); crate.add(back);
    crate.add(mesh(half(true, 0.52, 0.72, 0.24, 0.45), cream, 0, cy, D / 2), mesh(half(false, 0.52, 0.6, 0.24, 0.45), coral, 0, cy, D / 2));
    for (const sx of [-1, 1]) crate.add(mesh(slab(0.66, 0.26, 0.16, 0.1), std(COL.deep, {roughness: 0.4}), sx * (W / 2 - 0.24), cy, D / 2 + 0.24), mesh(new T.CylinderGeometry(0.075, 0.075, 0.1, 18).rotateX(Math.PI / 2), std(COL.gold, {metalness: 0.7, roughness: 0.25}), sx * (W / 2 - 0.24), cy, D / 2 + 0.34));
    { const z = 0, b = mesh(slab(D + 0.1, 0.24, 0.12, 0.08), std(COL.deep), W / 2 + 0.05, cy, z); b.rotation.y = Math.PI / 2; const c = b.clone(); c.position.x *= -1; crate.add(b, c); }
    for (const s of [-1, 1]) for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const v = mesh(slab(0.62, 0.2, 0.06, 0.1, 0.02), std(0x3a2c33, {roughness: 0.9}), s * (W / 2 + 0.03), cy + 0.6 + r * 0.44, -1.35 + c * 0.9, false); v.rotation.y = Math.PI / 2; crate.add(v); }
    const steel = std(COL.steel, {metalness: 0.95, roughness: 0.22}), bar = new T.CylinderGeometry(0.036, 0.036, 1, 10), door = group();
    const inW = W - 0.98, inH = H - 1.26, vb = new T.InstancedMesh(bar, steel, 10), hb = new T.InstancedMesh(bar, steel, 6), M = new T.Matrix4(), Q = new T.Quaternion();
    for (let i = 0; i < 10; i++) vb.setMatrixAt(i, M.compose(new T.Vector3(-inW / 2 + 0.2 + i * (inW - 0.4) / 9, 0, 0), Q, new T.Vector3(1, inH, 1)));
    Q.setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI / 2); for (let i = 0; i < 6; i++) hb.setMatrixAt(i, M.compose(new T.Vector3(0, -inH / 2 + 0.25 + i * (inH - 0.5) / 5, 0.05), Q, new T.Vector3(1, inW, 1)));
    vb.castShadow = hb.castShadow = true; door.add(vb, hb, mesh(slab(0.34, 0.8, 0.22, 0.12), std(0xf2c78d, {roughness: 0.35, metalness: 0.2}), inW / 2 - 0.3, 0, 0.14)); door.position.set(0, cy, D / 2 + 0.2); crate.add(door);
    const h = mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[-1, 0, 0], [-0.92, 0.42, 0], [-0.55, 0.56, 0], [0.55, 0.56, 0], [0.92, 0.42, 0], [1, 0, 0]].map(p => new T.Vector3(...p))), 50, 0.14, 14), std(COL.deep, {roughness: 0.4}), 0, H + 0.12, 0); crate.add(h);
    const pad = mesh(new T.SphereGeometry(2.3, 36, 18), cloth(0xfff0e0), 0, 0.62, 0.3); pad.scale.set(1, 0.2, 0.82); crate.add(pad);
  }
  const cargo = mesh(new T.PlaneGeometry(2.9, 0.62), new T.MeshStandardMaterial({map: drawn(464, 100, x => { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(0, 0, 464, 100, 16); x.fill(); x.strokeStyle = '#3f6b4a'; x.lineWidth = 8; x.stroke(); x.fillStyle = '#3f6b4a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `800 50px ${FONT}`; x.fillText('LIVE ANIMAL  ⇧⇧', 232, 54); }), roughness: 0.6}), 0, 5.02, 2.5, false); cargo.scale.setScalar(0.92);
  cargo.material.map.paint(); crate.add(cargo);

  // ---------- luggage tag ----------
  const tagTex = drawn(256, 384, (x, a, b) => { x.fillStyle = '#fffaf2'; x.fillRect(0, 0, 256, 384); x.fillStyle = '#c8503f'; x.fillRect(0, 0, 256, 74); paw(x, 128, 40, 1.1, '#fff'); x.textAlign = 'center'; x.fillStyle = '#33222f'; fit(x, a, 50, 226); x.fillText(a, 128, 160); x.fillStyle = '#c8503f'; x.font = `800 60px ${FONT}`; x.fillText('↓', 128, 236); fit(x, b, 54, 226); x.fillText(b, 128, 316); });
  const tag = group(); {
    const body = mesh(slab(1.0, 1.5, 0.07, 0.16, 0.02), std(0xf4d9b0, {roughness: 0.6}), 0, -1.35, 0), f = mesh(new T.PlaneGeometry(0.9, 1.35), new T.MeshStandardMaterial({map: tagTex, roughness: 0.7}), 0, -1.38, 0.04, false);
    const cord = mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[0, 0.05, -0.15], [-0.14, -0.25, 0.06], [0, -0.66, 0.06], [0.14, -0.25, 0.06], [0, 0.05, -0.15]].map(p => new T.Vector3(...p))), 30, 0.03, 8), std(COL.ink), 0, 0, 0);
    tag.add(body, f, cord); tag.scale.setScalar(1.22);
  }
  const tagHold = group(tag); world.add(tagHold); tagHold.position.set(-3.05, 4.95, 3.4);

  // ---------- travel documents ----------
  const page = (c, w, h, head) => { c.fillStyle = '#fffdf9'; c.fillRect(0, 0, w, h); c.fillStyle = head; c.fillRect(0, 0, w, 56); };
  const lines = (c, y, ws) => ws.forEach((w, i) => { c.fillStyle = '#dbc6b8'; c.beginPath(); c.roundRect(30, y + i * 30, w, 13, 6); c.fill(); });
  const FACE = {
    passport: [0x33222f, c => { c.fillStyle = '#33222f'; c.fillRect(0, 0, 300, 400); paw(c, 150, 170, 4, '#efb27c'); c.fillStyle = '#efb27c'; for (const [y, w] of [[290, 150], [320, 90]]) { c.beginPath(); c.roundRect(150 - w / 2, y, w, 13, 6); c.fill(); } }],
    certificate: [0xfff6ea, c => { page(c, 300, 400, '#e8a65a'); lines(c, 90, [220, 180, 230, 150]); c.strokeStyle = '#b93629'; c.lineWidth = 9; c.beginPath(); c.arc(205, 305, 54, 0, 7); c.stroke(); paw(c, 205, 306, 1.6, '#b93629'); }],
    vaccine: [0xfff6ea, c => { page(c, 300, 400, '#d9604d'); lines(c, 90, [150, 200]); c.save(); c.translate(150, 270); c.rotate(-0.6); c.fillStyle = '#dff0ee'; c.strokeStyle = '#4f7a74'; c.lineWidth = 8; c.beginPath(); c.roundRect(-80, -24, 130, 48, 10); c.fill(); c.stroke(); c.fillStyle = '#ef8f73'; c.fillRect(-72, -18, 60, 36); c.beginPath(); c.moveTo(50, 0); c.lineTo(112, 0); c.moveTo(-80, 0); c.lineTo(-112, 0); c.moveTo(-112, -26); c.lineTo(-112, 26); c.stroke(); c.restore(); }],
    chip: [0xfff6ea, c => { page(c, 300, 400, '#5f8f87'); c.fillStyle = '#33222f'; [7, 4, 11, 4, 6, 10, 4, 7, 5, 11, 4, 7, 9, 4].forEach((w, i) => c.fillRect(38 + i * 16.5, 105, w, 110)); lines(c, 250, [220, 140]); c.fillStyle = '#c8503f'; c.beginPath(); c.roundRect(30, 330, 110, 32, 16); c.fill(); }],
    test: [0xfff6ea, c => { page(c, 300, 400, '#8fb7b0'); lines(c, 90, [200]); c.lineWidth = 9; c.strokeStyle = '#4f7a74'; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(118, 150, 64, 200, [6, 6, 32, 32]); c.fill(); c.save(); c.clip(); c.fillStyle = '#c23b3b'; c.fillRect(110, 235, 90, 130); c.restore(); c.stroke(); c.fillStyle = '#4f7a74'; c.beginPath(); c.roundRect(104, 132, 92, 24, 8); c.fill(); }],
    form: [0xfff6ea, c => { page(c, 300, 400, '#7f9fc0'); for (let i = 0; i < 4; i++) { c.strokeStyle = '#7f9fc0'; c.lineWidth = 6; c.strokeRect(34, 100 + i * 66, 34, 34); c.fillStyle = '#dbc6b8'; c.beginPath(); c.roundRect(88, 110 + i * 66, 170 - (i % 2) * 50, 14, 7); c.fill(); if (i < 3) { c.strokeStyle = '#3f6b4a'; c.lineWidth = 9; c.beginPath(); c.moveTo(40, 118 + i * 66); c.lineTo(51, 129 + i * 66); c.lineTo(72, 98 + i * 66); c.stroke(); } } }]
  };
  const faces = {}, SLOTS = [[4.75, 5.7, -1.2, -0.12], [-4.7, 5.5, -1.3, 0.14], [5.75, 3.2, 0.3, -0.2], [-5.6, 2.9, 0.2, 0.2], [2.6, 7.6, -2, -0.06], [-2.4, 7.7, -2, 0.08]];
  const docs = SLOTS.map(([x, y, z, r]) => {
    const back = std(0xfff6ea, {roughness: 0.6}), face = new T.MeshStandardMaterial({roughness: 0.62}), tick = group(mesh(new T.CylinderGeometry(0.3, 0.3, 0.09, 32), std(0x3f8a58, {roughness: 0.35}), 0, 0, 0)), o = group(mesh(slab(1.5, 2.0, 0.13, 0.13, 0.03), back), mesh(new T.PlaneGeometry(1.42, 1.9), face, 0, 0, 0.067, false), tick);
    tick.children[0].rotation.x = Math.PI / 2; { const s = new T.Shape(); [[-0.15, 0.0], [-0.04, -0.12], [0.16, 0.1], [0.1, 0.16], [-0.04, 0.0], [-0.1, 0.06]].forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p)); tick.add(mesh(new T.ShapeGeometry(s), new T.MeshBasicMaterial({color: 0xffffff}), 0, 0, 0.06, false)); }
    tick.position.set(0.68, -0.9, 0.12); const h = group(o); h.position.set(x, y, z); h.rotation.z = r; world.add(h);
    return {h, o, back, face, pop: pop(h, [-x * 0.9, -y * 0.55, -1.5], 60), tick: spring(() => 0, v => { tick.visible = v > 0.02; tick.scale.setScalar(Math.max(0.001, v)); }, 160, 13)};
  });

  // ---------- route: pins, dotted path, vehicle ----------
  const label = () => { const t = drawn(512, 128, (x, s, c) => { if (!s) return; x.direction = /[\u0590-\u08ff]/.test(s) ? 'rtl' : 'ltr'; fit(x, s, 58, 440); const w = x.measureText(s).width + 64; x.fillStyle = 'rgba(255,250,244,.95)'; x.beginPath(); x.roundRect(256 - w / 2, 18, w, 92, 46); x.fill(); x.fillStyle = c; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 256, 67); }), s = new T.Sprite(new T.SpriteMaterial({map: t, depthTest: false, transparent: true, toneMapped: false})); s.scale.set(3.5, 0.875, 1); s.renderOrder = 9; return {s, t}; };
  const pin = (color, x) => { const g = group(mesh(new T.LatheGeometry([[0, 0], [0.09, 0.22], [0.42, 0.95], [0.5, 1.25], [0.46, 1.5], [0.3, 1.72], [0, 1.8]].map(p => new T.Vector2(...p)), 36), std(color, {roughness: 0.28})), mesh(new T.SphereGeometry(0.2, 20, 14), std(0xffffff), 0, 1.27, 0.4)), l = label(); l.s.position.set(0, 2.45, 0); g.add(l.s); g.position.set(x, 0, 2.1); world.add(g); return {g, l, pop: pop(g, [0, 4, 0], 110)}; };
  let sideX = 5.0;
  const pinA = pin(COL.ink, -sideX), pinB = pin(COL.coral, sideX);
  const paths = {air: new T.CatmullRomCurve3([[-5, 2.4, 2.1], [-4.2, 6.2, 0.6], [-1.2, 7.9, -0.6], [1.2, 7.9, -0.6], [4.2, 6.2, 0.6], [5, 2.4, 2.1]].map(p => new T.Vector3(...p))), ground: new T.CatmullRomCurve3([[-5, 0.05, 2.3], [-3.4, 0.05, 4.1], [0, 0.05, 5.1], [3.4, 0.05, 4.1], [5, 0.05, 2.3]].map(p => new T.Vector3(...p)))};
  const DOTS = 44, dots = new T.InstancedMesh(new T.SphereGeometry(0.055, 10, 8), std(0xe07f62, {roughness: 0.5}), DOTS); dots.frustumCulled = false; world.add(dots);
  const vehicles = {air: plane(), rail: train(), road: car()}; const ride = group(...Object.values(vehicles)); world.add(ride);
  function plane() {
    const w = std(0xffffff, {roughness: 0.3}), c = std(COL.coral, {roughness: 0.35}), g = group(), wing = (pts, m, d = 0.07) => { const s = new T.Shape(); pts.forEach((p, i) => s[i ? 'lineTo' : 'moveTo'](...p)); const e = new T.ExtrudeGeometry(s, {depth: d, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3}); return mesh(e, m); };
    const b = mesh(new T.CapsuleGeometry(0.27, 1.25, 10, 28), w); b.rotation.z = Math.PI / 2; g.add(b);
    const W = wing([[0.28, 0.1], [-0.35, 1.45], [-0.62, 1.45], [-0.3, 0.1], [-0.3, -0.1], [-0.62, -1.45], [-0.35, -1.45], [0.28, -0.1]], w); W.rotation.x = Math.PI / 2; W.position.y = -0.04; g.add(W);
    const t = wing([[-0.55, 0.06], [-0.88, 0.55], [-1.05, 0.55], [-0.9, 0.06], [-0.9, -0.06], [-1.05, -0.55], [-0.88, -0.55], [-0.55, -0.06]], c); t.rotation.x = Math.PI / 2; t.position.y = 0.12; g.add(t);
    g.add(wing([[-0.45, 0.2], [-0.88, 0.78], [-1.08, 0.78], [-0.92, 0.12]], c, 0.05)); g.children.at(-1).position.z = -0.025;
    const nose = mesh(new T.SphereGeometry(0.273, 24, 16, 0, Math.PI * 2, 0, 1.0), c, 0.63, 0, 0); nose.rotation.z = -Math.PI / 2; g.add(nose);
    for (const s of [-1, 1]) { const e = mesh(new T.CapsuleGeometry(0.1, 0.24, 6, 14), c, 0.02, -0.18, s * 0.62); e.rotation.z = Math.PI / 2; g.add(e); for (let i = 0; i < 5; i++) g.add(mesh(new T.SphereGeometry(0.045, 10, 8), std(0x3b5a73, {roughness: 0.15}), 0.42 - i * 0.2, 0.08, s * 0.25, false)); }
    g.scale.setScalar(1.12); return g;
  }
  function wheels(g, xs, z, r) { for (const x of xs) for (const s of [-1, 1]) { const w = mesh(new T.CylinderGeometry(r, r, 0.13, 22), std(COL.ink, {roughness: 0.7}), x, r, s * z), h = mesh(new T.CylinderGeometry(r * 0.45, r * 0.45, 0.15, 16), std(COL.gold, {metalness: 0.5, roughness: 0.3}), x, r, s * z); w.rotation.x = h.rotation.x = Math.PI / 2; g.add(w, h); } }
  function train() {
    const g = group(), glass = std(0x3b5a73, {roughness: 0.12});
    for (const [x, c] of [[0.85, COL.coral], [-0.85, 0xfbe9d8]]) { const b = mesh(slab(1.6, 0.95, 0.82, 0.24, 0.08), std(c, {roughness: 0.35}), x, 0.72, 0); g.add(b); for (const s of [-1, 1]) for (const q of [-0.42, 0, 0.42]) g.add(mesh(slab(0.3, 0.3, 0.03, 0.07, 0.01), glass, x + q, 0.86, s * 0.42, false)); }
    const f = mesh(slab(0.6, 0.36, 0.04, 0.08, 0.01), glass, 1.655, 0.88, 0, false); f.rotation.y = Math.PI / 2; g.add(f, mesh(new T.SphereGeometry(0.075, 12, 10), new T.MeshBasicMaterial({color: 0xfff2b8}), 1.66, 0.5, 0, false)); wheels(g, [1.3, 0.45, -0.45, -1.3], 0.38, 0.19); return g;
  }
  function car() {
    const g = group(), glass = std(0x3b5a73, {roughness: 0.12}); g.add(mesh(slab(2.1, 0.56, 1.0, 0.24, 0.09), std(COL.coral, {roughness: 0.28}), 0, 0.5, 0), mesh(slab(1.2, 0.56, 0.86, 0.22, 0.08), std(0xfff1e2, {roughness: 0.35}), -0.1, 0.96, 0));
    for (const s of [-1, 1]) for (const x of [-0.36, 0.16]) g.add(mesh(slab(0.42, 0.32, 0.03, 0.08, 0.01), glass, x, 0.98, s * 0.435, false));
    const f = mesh(slab(0.66, 0.34, 0.03, 0.08, 0.01), glass, 0.51, 0.98, 0, false); f.rotation.y = Math.PI / 2; g.add(f); for (const s of [-1, 1]) g.add(mesh(new T.SphereGeometry(0.09, 12, 10), new T.MeshBasicMaterial({color: 0xfff2b8}), 1.02, 0.54, s * 0.32, false)); wheels(g, [0.62, -0.62], 0.47, 0.25);
    const suit = mesh(slab(0.6, 0.3, 0.5, 0.08, 0.04), std(0xe8a65a), -0.15, 1.4, 0); g.add(suit); return g;
  }

  // ---------- celebration ----------
  const N = 34, pawShape = new T.Shape(); pawShape.absellipse(0, -0.06, 0.15, 0.12, 0, Math.PI * 2); const bits = [new T.ExtrudeGeometry(pawShape, {depth: 0.04, bevelEnabled: false})];
  for (const [a, b] of [[-0.17, 0.08], [-0.06, 0.17], [0.07, 0.17], [0.18, 0.08]]) { const s = new T.Shape(); s.absarc(a, b, 0.06, 0, Math.PI * 2); bits.push(new T.ExtrudeGeometry(s, {depth: 0.04, bevelEnabled: false, curveSegments: 8})); }
  const pg = bits.map(g => g.index ? g.toNonIndexed() : g), pos = [], nor = []; pg.forEach(g => { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); });
  const pawG = new T.BufferGeometry(); pawG.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); pawG.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  const party = new T.InstancedMesh(pawG, std(0xffffff, {roughness: 0.4}), N); party.frustumCulled = false; party.visible = false; world.add(party);
  const seeds = Array.from({length: N}, (_, i) => { party.setColorAt(i, new T.Color([COL.coral, COL.gold, 0xf6c9b2, 0x8fb7b0][i % 4])); return {x: (Math.random() - 0.5) * 14, z: (Math.random() - 0.5) * 3 - 5.5, vy: 9 + Math.random() * 5, vx: (Math.random() - 0.5) * 3, r: Math.random() * 6, w: (Math.random() - 0.5) * 6, s: 1 + Math.random() * 0.8}; });
  let partyT = -1;

  // ---------- state ----------
  const pops = {bed: pop(bed, [0, -2.4, 0], 80), crate: pop(crate, [0, 8, 0], 70), tag: pop(tagHold, [0, 2.5, 0.5], 90), cat: pop(cat.root, [0, 2, 0], 90)};
  const bagS = spring(() => 0, v => { bagG.visible = v > 0.01; bag.material.opacity = T.MathUtils.smoothstep(v, 0.15, 0.8); bagG.position.set((1 - v) * 0.7, (1 - v) * 0.9, (1 - v) * -1); bagG.rotation.z = (1 - v) * -0.05; }, 62, 12.5);
  const titiS = spring(() => 0, v => { titiG.visible = v > 0.01; titi.material.opacity = Math.min(1, Math.max(0, v)); titi.scale.setScalar(0.85 + 0.15 * v); titi.position.y = (1 - v) * -1; }, 80, 13);
  const dogY = spring(() => 0, v => { titiG.position.y = v; }), dogZ = spring(() => 0, v => { titiG.position.z = v; }), dogScale = spring(() => 1, v => { titiG.scale.setScalar(v); });
  const catY = spring(() => 0, v => { cat.root.children[0].position.y = v; }), catZ = spring(() => 0, v => { cat.root.children[0].position.z = v; }), catK = spring(() => 1, v => cat.root.children[0].scale.setScalar(v));
  const zoom = spring(() => 1, () => {}, 30, 11), lift = spring(() => 0, () => {}, 30, 11), route = spring(() => 0, () => {}, 40, 12), turn = spring(() => 0, () => {}, 40, 11), tilt = spring(() => 0, () => {}, 40, 11), blobS = spring(() => 1, () => {}, 60, 12);
  bagS.to(0, true); titiS.to(1, true); [pinA, pinB].forEach(p => p.pop.show(false, true)); docs.forEach(d => { d.pop.show(false, true); d.tick.to(0, true); });
  let S = {}, box = '', lastTag = '', lastLcd = null, curve = paths.air, dir = 1;
  function layoutDots() { const g = new T.Matrix4(); for (let i = 0; i < DOTS; i++) { const p = curve.getPointAt(i / (DOTS - 1)), on = i / DOTS < route.v ? 1 : 0.001; dots.setMatrixAt(i, g.makeScale(on, on, on).setPosition(p)); } dots.instanceMatrix.needsUpdate = true; dots.visible = route.v > 0.02; }
  function set(next, now = false) {
    const p = S; S = {...S, ...next};
    const isCat = S.species === 'cat', kind = S.step < 3 ? 'bed' : S.mode === 'air' && (S.place === 'hold' || S.place === 'cargo') ? 'crate' : 'bag';
    titiS.to(isCat ? 0 : 1, now); pops.cat.show(isCat, now);
    pops.bed.show(kind === 'bed', now); pops.crate.show(kind === 'crate', now); bagS.to(kind === 'bag' ? 1 : 0, now);
    cargo.visible = S.place === 'cargo';
    dogY.to(kind === 'crate' ? -0.62 : kind === 'bed' ? -0.5 : 0, now); dogZ.to(kind === 'crate' ? -1.5 : kind === 'bed' ? -1.15 : 0, now); dogScale.to(kind === 'crate' ? 0.98 : 1, now);
    catY.to(kind === 'crate' ? -0.35 : kind === 'bed' ? -0.12 : 0.55, now); catZ.to(kind === 'crate' ? -1.4 : kind === 'bed' ? -0.35 : 1.0, now); catK.to(kind === 'bag' ? 0.86 : kind === 'crate' ? 0.9 : 1, now);
    pops.tag.show(kind !== 'bed' && !!S.to, now); const h = pops.tag.home; if (kind === 'crate') h.set(2.55, 5.0, 2.9); else h.set(-2.75, 5.1, 3.3); if (now || reduced) tagHold.position.copy(h);
    const key = (S.from || '—') + '|' + (S.to || '—'); if (key !== lastTag) { lastTag = key; tagTex.paint(S.from || '—', S.to || '—'); pinA.l.t.paint(S.from, '#33222f'); pinB.l.t.paint(S.to, '#b93629'); }
    const lc = S.kgText || '0'; if (lc !== lastLcd) { lastLcd = lc; lcd.paint(lc); }
    const flat = S.mode === 'rail' || S.mode === 'road', showRoute = S.step === 1 || (S.step === 3 && !!S.to);
    dir = S.rtl ? -1 : 1; pinA.pop.home.x = -5 * dir; pinB.pop.home.x = 5 * dir; pinA.pop.show(!!S.from && showRoute, now); pinB.pop.show(!!S.to && showRoute, now);
    curve = flat ? paths.ground : paths.air; for (const [k, v] of Object.entries(vehicles)) v.visible = k === (S.mode || 'air'); route.to(showRoute && (S.from || S.to) ? 1 : 0, now);
    const list = S.step >= 4 ? (S.docs || []).slice(0, 6) : [];
    docs.forEach((d, i) => { const k = list[i]; if (k && d.kind !== k.kind) { d.kind = k.kind; const [c, paint] = FACE[k.kind] || FACE.form; if (!faces[k.kind]) { faces[k.kind] = drawn(300, 400, paint); faces[k.kind].paint(); } d.back.color.set(c); d.face.map = faces[k.kind]; d.face.needsUpdate = true; } d.pop.show(!!k, now); d.tick.to(k && k.done ? 1 : 0, now); });
    zoom.to(S.step === 2 ? 1.09 : 1, now); lift.to(S.step === 2 ? -0.35 : 0, now); blobS.to(kind === 'bag' ? 1 : 0.62, now);
    if (S.ready && !p.ready && !reduced) partyT = 0;
    if (reduced) frame(0); wake();
  }

  // ---------- loop ----------
  let W = 1, H = 1, visible = true, raf = 0, last = 0, clock = 0, drag = null, dead = false;
  const eye = new T.Vector3(), tang = new T.Vector3();
  function resize() { const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return; W = r.width; H = r.height; gl.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); if (reduced) frame(0); }
  function frame(dt) {
    clock += dt; for (let i = 0; i < 2; i++) for (const s of springs) s.step(dt / 2);
    const idle = reduced ? 0 : 1, yaw = turn.v + Math.sin(clock * 0.45) * 0.07 * idle;
    world.rotation.y = yaw; world.rotation.x = tilt.v;
    const needW = 14.6, needH = 12.5, half = Math.tan(T.MathUtils.degToRad(camera.fov / 2)), dist = Math.max(needH / 2 / half, needW / 2 / half / camera.aspect) / zoom.v;
    eye.set(0, 3.0 + lift.v + Math.sin(PITCH) * dist, Math.cos(PITCH) * dist); camera.position.copy(eye); camera.lookAt(0, 3.0 + lift.v, 0); 
    if (idle) { const b = Math.sin(clock * 1.9) * 0.006; titi.scale.set(titi.scale.x * (1 + b), titi.scale.y * (1 + b * 1.6), 1); titiG.rotation.z = Math.sin(clock * 0.8) * 0.012; titiG.rotation.y = -yaw * 0.25;
      cat.root.children[0].rotation.z = Math.sin(clock * 0.9) * 0.015; const bl = clock % 4.3 < 0.13 ? 0.1 : 1; cat.eyes.children.forEach(e => { e.scale.y = bl; });
      tag.rotation.z = Math.sin(clock * 1.5) * 0.09; tag.rotation.x = Math.sin(clock * 1.1) * 0.05;
      for (const c of clouds) c.position.x = c.userData.x + Math.sin(clock * c.userData.v * 3) * 1.1;
      docs.forEach((d, i) => { d.o.position.y = Math.sin(clock * 1.2 + i * 1.7) * 0.12; d.o.rotation.y = Math.sin(clock * 0.7 + i) * 0.28; }); }
    cat.mat.uniforms.time.value = clock; blob.scale.set(10.6 * blobS.v, 5.6 * (0.4 + 0.6 * blobS.v), 1);
    layoutDots(); ride.visible = route.v > 0.15 && !!(S.from && S.to || S.from || S.to);
    if (ride.visible) { let t = (clock * 0.13) % 1.12; if (reduced) t = 0.5; const u = Math.min(1, t), q = dir > 0 ? u : 1 - u; curve.getPointAt(q, ride.position); curve.getTangentAt(q, tang); if (dir < 0) tang.negate(); ride.quaternion.setFromUnitVectors(X, tang); if (curve === paths.ground) ride.rotation.set(0, Math.atan2(-tang.z, tang.x), 0); else { M4.lookAt(ORG, tang, UP); ride.quaternion.setFromRotationMatrix(M4).multiply(FIX); } const e = Math.min(1, u * 9, (1 - u) * 9); ride.scale.setScalar(Math.max(0.001, e * Math.min(1, route.v))); }
    if (partyT >= 0) { partyT += dt; party.visible = partyT < 3.6; if (!party.visible) partyT = -1; else { seeds.forEach((s, i) => { const t = partyT, y = 1 + s.vy * t - 5.2 * t * t; M4.compose(V3.set(s.x * (0.35 + Math.min(1, t) * 0.65) + s.vx * t * 0.4, y, s.z + 2), QT.setFromEuler(EU.set(s.r + s.w * t, s.r + t * 2, s.w * t)), V32.setScalar(s.s * Math.min(1, t * 6) * Math.max(0.001, 1 - Math.max(0, t - 2.9) / 0.7))); party.setMatrixAt(i, M4); }); party.instanceMatrix.needsUpdate = true; } }
    gl.render(scene, camera);
  }
  const X = new T.Vector3(1, 0, 0), UP = new T.Vector3(0, 1, 0), ORG = new T.Vector3(), M4 = new T.Matrix4(), FIX = new T.Quaternion().setFromAxisAngle(UP, Math.PI / 2), V3 = new T.Vector3(), V32 = new T.Vector3(), QT = new T.Quaternion(), EU = new T.Euler();
  function loop(t) { raf = 0; if (dead || !visible || reduced) return; const dt = Math.min(0.045, (t - last) / 1000 || 0.016); pace(t - last); last = t; frame(dt); if (!reduced) raf = requestAnimationFrame(loop); }
  // Slow phones: first fewer pixels, then a still picture that changes with each choice.
  let ticks = 0, spent = 0, level = 0;
  function pace(ms) {
    if (ms > 400) return; ticks++; spent += ms; if (ticks < 50) return;
    const slow = spent / ticks > 40; ticks = spent = 0; if (!slow) return;
    if (++level === 1) { gl.setPixelRatio(1); resize(); } else { reduced = true; springs.forEach(s => s.to(s.t, true)); }
  }
  function wake() { if (!raf && !dead && visible && !reduced) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  canvas.addEventListener('pointerdown', e => { drag = {x: e.clientX, y: e.clientY, a: turn.t, b: tilt.t}; });
  const move = e => { if (!drag) return; turn.to(T.MathUtils.clamp(drag.a + (e.clientX - drag.x) * 0.006, -0.42, 0.42)); if (e.pointerType === 'mouse') tilt.to(T.MathUtils.clamp(drag.b + (e.clientY - drag.y) * 0.003, -0.06, 0.16)); if (reduced) frame(0); };
  const drop = () => { if (!drag) return; drag = null; turn.to(0); tilt.to(0); if (reduced) frame(0); };
  addEventListener('pointermove', move, {passive: true}); addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  const hover = e => { if (drag || e.pointerType !== 'mouse') return; const r = canvas.getBoundingClientRect(); turn.to(((e.clientX - r.left) / r.width - 0.5) * 0.34); tilt.to(((e.clientY - r.top) / r.height - 0.5) * 0.08); };
  const leave = () => { if (!drag) { turn.to(0); tilt.to(0); } };
  if (!reduced) { canvas.addEventListener('pointermove', hover, {passive: true}); canvas.addEventListener('pointerleave', leave); }
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting && !document.hidden; wake(); }); io.observe(canvas);
  const vis = () => { visible = !document.hidden; wake(); }; document.addEventListener('visibilitychange', vis);
  return {set, resize, _debug: {turn, frame, gl},
    dispose() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', vis); removeEventListener('pointermove', move); removeEventListener('pointerup', drop); removeEventListener('pointercancel', drop); gl.dispose(); }};
}
