// Gravity Thief · 3D races. Two games you walk to from the city:
//   Skyline Sprint  – a parkour race between the two cities: wall-runs, light bridges, a gravity ring that
//                     drops you onto the underside of the course, and flips you have to land clean.
//   The Gravity Tube – chase the Gravity Thief through a neon tube where every wall is the floor and a
//                     double jump flips you right across to the other side.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const wrap = d => ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
const damp = (dt, k) => 1 - Math.exp(-dt * k);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const ord = n => n + (n === 1 ? 'ST' : n === 2 ? 'ND' : n === 3 ? 'RD' : 'TH');
const fmt = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;

// ---------------------------------------------------------------- the cast, in 3D
const LOOKS = {
  arduan:  { name: 'Arduan',  tag: '#7fd3ff', skin: 0xe2b38c, hair: 0x9a6a3a, top: 0x3d4a35, pants: 0x222428, shoes: 0x141518, shades: true },
  lucio:   { name: 'Lucio',   tag: '#9cf29c', skin: 0xd6a27a, hair: 0x26180f, top: 0x23272d, pants: 0x1b1c20, shoes: 0x111111, sole: 0xf2f2f2, cap: 0x17191d },
  day:     { name: 'Day',     tag: '#ffd36b', skin: 0xe4b48c, hair: 0x6b4128, top: 0xece6dc, inner: 0x2a2a2a, pants: 0xe8e1d5, shoes: 0xf4f4f4, sole: 0x2a2a2a, big: true },
  lilith:  { name: 'Lilith',  tag: '#ff8fd0', skin: 0xeac2a0, hair: 0x5a3420, top: 0x9fd9c6, pants: 0x9fd9c6, shoes: 0xf0f0f0, longHair: true },
  brayden: { name: 'Brayden', tag: '#b48cff', skin: 0xe2b292, hair: 0x6b4128, top: 0xc8201c, inner: 0x9ab4d0, pants: 0x2d2e33, shoes: 0x151515, sole: 0xf0f0f0 },
  brennan: { name: 'Brennan', tag: '#ffa36b', skin: 0xdcae88, hair: 0x3a2418, top: 0x9c958d, inner: 0xe8e2d8, pants: 0xd6cbbd, shoes: 0x7a7a7a },
  cat:     { name: 'Cat',     tag: '#ffffff', cat: true },
  thief:   { name: 'Gravity Thief', tag: '#c9a7ff', skin: 0xcdbfff, hair: 0xf0eaff, top: 0x2a1257, inner: 0xb48cff, pants: 0x150a2e, shoes: 0x0a0612, glow: 0x7a3cff },
};
const CAST = ['arduan', 'lucio', 'day', 'lilith', 'brayden', 'brennan', 'cat'];

function M(color, o = {}) { return new THREE.MeshStandardMaterial({ color, roughness: .6, metalness: .05, ...o }); }
const capsule = (r, len, m) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 12), m);
function joint(parent, x, y, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

function makeHuman(L) {
  const root = new THREE.Group(), pivot = joint(root, 0, 1.0);
  const glow = L.glow ? { emissive: L.glow, emissiveIntensity: .45 } : {};
  const skin = M(L.skin, glow), top = M(L.top, { roughness: .45, ...glow }), pants = M(L.pants, glow), shoe = M(L.shoes, { roughness: .35 }), hair = M(L.hair, { roughness: .85, ...glow });
  const hips = joint(pivot, 0, 0), torso = joint(hips, 0, 0);
  const chest = capsule(.19, .34, top); chest.position.y = .37; chest.scale.set(1.2, 1, .78); torso.add(chest);
  if (L.inner) { const v = new THREE.Mesh(new THREE.BoxGeometry(.13, .3, .04), M(L.inner, glow)); v.position.set(0, .41, -.145); torso.add(v); }
  const pelvis = capsule(.16, .06, pants); pelvis.position.y = .04; pelvis.scale.set(1.25, 1, .85); hips.add(pelvis);
  const neck = joint(torso, 0, .7);
  const n = capsule(.06, .06, skin); n.position.y = .02; neck.add(n);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.145, 24, 18), skin); head.position.y = .17; head.scale.set(.92, 1.08, 1); neck.add(head);
  const hc = new THREE.Mesh(new THREE.SphereGeometry(.158, 24, 12, 0, TAU, 0, Math.PI * .56), L.cap ? M(L.cap) : hair);
  hc.position.set(0, .19, .015); hc.rotation.x = .28; hc.scale.set(L.big ? 1.12 : .97, L.big ? 1.15 : 1.05, 1.08); neck.add(hc);
  if (L.cap) { const brim = new THREE.Mesh(new THREE.BoxGeometry(.2, .025, .14), M(L.cap)); brim.position.set(0, .25, -.17); brim.rotation.x = -.12; neck.add(brim); }
  if (L.longHair) { const lh = capsule(.12, .36, hair); lh.position.set(0, -.04, .09); lh.scale.set(1.35, 1, .7); neck.add(lh); }
  if (L.shades) { const s = new THREE.Mesh(new THREE.BoxGeometry(.25, .05, .05), M(0x08080a, { metalness: .9, roughness: .15 })); s.position.set(0, .19, -.125); neck.add(s); }
  else { const eyeM = L.glow ? new THREE.MeshBasicMaterial({ color: 0xd9b8ff }) : M(0x1a1410); [-1, 1].forEach(sd => { const e = new THREE.Mesh(new THREE.SphereGeometry(.02, 8, 6), eyeM); e.position.set(sd * .052, .19, -.137); neck.add(e); }); }
  const arm = sd => {
    const sh = joint(torso, sd * .27, .58); const u = capsule(.062, .22, top); u.position.y = -.15; sh.add(u);
    const el = joint(sh, 0, -.31); const f = capsule(.054, .19, top); f.position.y = -.13; el.add(f);
    const h = new THREE.Mesh(new THREE.SphereGeometry(.058, 12, 10), skin); h.position.y = -.29; el.add(h); return [sh, el];
  };
  const leg = sd => {
    const hp = joint(hips, sd * .11, -.02); const th = capsule(.083, .3, pants); th.position.y = -.22; hp.add(th);
    const kn = joint(hp, 0, -.45); const sh = capsule(.07, .3, pants); sh.position.y = -.2; kn.add(sh);
    const ft = new THREE.Mesh(new THREE.BoxGeometry(.12, .09, .27), shoe); ft.position.set(0, -.46, -.05); kn.add(ft);
    if (L.sole) { const so = new THREE.Mesh(new THREE.BoxGeometry(.125, .03, .28), M(L.sole)); so.position.set(0, -.505, -.05); kn.add(so); }
    return [hp, kn];
  };
  const [armL, elL] = arm(-1), [armR, elR] = arm(1), [legL, knL] = leg(-1), [legR, knR] = leg(1);
  return { kind: 'human', root, pivot, hips, torso, armL, armR, elL, elR, legL, legR, knL, knR };
}
function makeCat() {
  const root = new THREE.Group(), pivot = joint(root, 0, .42), body = joint(pivot, 0, 0);
  const fur = M(0x1b1b20, { roughness: .9 }), white = M(0xf0f0f0, { roughness: .9 });
  const torso = capsule(.17, .42, fur); torso.rotation.x = Math.PI / 2; body.add(torso);
  const belly = capsule(.12, .28, white); belly.rotation.x = Math.PI / 2; belly.position.set(0, -.06, -.1); body.add(belly);
  const neck = joint(body, 0, .14, -.33);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.15, 20, 16), fur); head.position.set(0, .07, -.06); neck.add(head);
  const muz = new THREE.Mesh(new THREE.SphereGeometry(.075, 14, 10), white); muz.position.set(0, .02, -.18); neck.add(muz);
  [-1, 1].forEach(sd => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(.06, .13, 4), fur); ear.position.set(sd * .08, .22, -.05); neck.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 6), new THREE.MeshBasicMaterial({ color: 0xb8ff6a })); eye.position.set(sd * .058, .1, -.185); neck.add(eye);
  });
  const legs = [[-1, -.2], [1, -.2], [-1, .22], [1, .22]].map(([sd, z]) => {
    const j = joint(body, sd * .09, -.08, z); const l = capsule(.045, .24, fur); l.position.y = -.16; j.add(l);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), white); paw.position.y = -.32; j.add(paw); return j;
  });
  const tail = joint(body, 0, .08, .36); let tp = tail; const segs = [];
  for (let i = 0; i < 4; i++) { const s = capsule(.035, .12, fur); s.position.y = .08; tp.add(s); const nx = joint(tp, 0, .16); segs.push(tp); tp = nx; }
  tail.rotation.x = .9;
  return { kind: 'cat', root, pivot, body, neck, legs, tail: segs };
}
const makeRig = k => LOOKS[k].cat ? makeCat() : makeHuman(LOOKS[k]);

// pose blending: run, air, tuck (flips), stumble, idle, win
function pose(R, mode, phase, speed, dt, t) {
  const k = damp(dt, 18), set = (o, ax, v) => { o.rotation[ax] += (v - o.rotation[ax]) * k; };
  const a = clamp(speed / 22, .3, 1.15), s = Math.sin(phase), c = Math.cos(phase);
  if (R.kind === 'cat') {
    let f = [0, 0, 0, 0], pitch = 0, bob = 0, tail = .5;
    if (mode === 'run') { f = [s * .9 * a, Math.sin(phase + .5) * .9 * a, -s * .9 * a, -Math.sin(phase + .5) * .9 * a]; pitch = c * .12 * a; bob = Math.abs(s) * .05; tail = .3 + s * .2; }
    else if (mode === 'air' || mode === 'win') { f = [1, 1, -1, -1]; tail = .2; }
    else if (mode === 'tuck') { f = [1.6, 1.6, -1.6, -1.6]; pitch = .3; tail = 1.4; }
    else if (mode === 'stumble') { const w = Math.sin(t * 22); f = [w, -w, w, -w]; pitch = w * .2; }
    else { tail = .6 + Math.sin(t * 2) * .2; }
    R.legs.forEach((l, i) => set(l, 'x', f[i])); set(R.body, 'x', pitch); R.body.position.y += (bob - R.body.position.y) * k;
    R.tail.forEach((sg, i) => set(sg, 'x', i ? tail * .35 : tail + .5)); set(R.tail[0], 'z', Math.sin(t * 3) * .3);
    return;
  }
  let legL = 0, legR = 0, knL = -.05, knR = -.05, armL = 0, armR = 0, elL = .3, elR = .3, armLz = -.12, armRz = .12, lean = 0, bob = 0, twist = 0;
  if (mode === 'run') {
    legL = s * 1.05 * a; legR = -s * 1.05 * a;
    knL = -(.25 + 1.5 * Math.max(0, c)) * a; knR = -(.25 + 1.5 * Math.max(0, -c)) * a;
    armL = -s * .95 * a; armR = s * .95 * a; elL = elR = 1.35;
    lean = -.2 - .14 * a; bob = Math.abs(c) * .07 * a; twist = s * .18 * a;
  } else if (mode === 'air') { legL = .75; knL = -.5; legR = -.45; knR = -1.15; armL = -.4; armR = .3; armLz = -1.15; armRz = 1.15; elL = elR = .5; lean = -.1; }
  else if (mode === 'tuck') { legL = legR = 1.8; knL = knR = -2.3; armL = armR = 1.1; elL = elR = 1.6; lean = .4; }
  else if (mode === 'stumble') { const w = Math.sin(t * 22); legL = .4 + w * .3; legR = -.3; knL = -.8; knR = -.6; armL = -2.2 + w * .6; armR = -2 - w * .6; armLz = -.6; armRz = .6; lean = .35 + w * .1; }
  else if (mode === 'win') { armL = armR = -2.9; armLz = -.35; armRz = .35; elL = elR = .2; bob = Math.abs(Math.sin(t * 7)) * .12; }
  else { armLz = -.14; armRz = .14; elL = elR = .25; bob = Math.sin(t * 2) * .01; }
  set(R.legL, 'x', legL); set(R.legR, 'x', legR); set(R.knL, 'x', knL); set(R.knR, 'x', knR);
  set(R.armL, 'x', armL); set(R.armR, 'x', armR); set(R.armL, 'z', armLz); set(R.armR, 'z', armRz);
  set(R.elL, 'x', elL); set(R.elR, 'x', elR); set(R.torso, 'x', lean); set(R.torso, 'y', twist);
  R.hips.position.y += (bob - R.hips.position.y) * k;
}

// ---------------------------------------------------------------- textures drawn on canvases
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  if (repeat) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; }
  return tex;
}
const TEX = {};
function textures() {
  if (TEX.dot) return TEX;
  TEX.dot = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  TEX.cloud = canvasTex(128, 128, (g) => { for (let i = 0; i < 9; i++) { const x = 30 + Math.random() * 68, y = 40 + Math.random() * 48, r = 22 + Math.random() * 26, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } });
  TEX.windows = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#1a1830'; g.fillRect(0, 0, w, h); for (let y = 4; y < h; y += 8) for (let x = 4; x < w; x += 8) { const on = Math.random(); g.fillStyle = on > .55 ? (on > .85 ? '#ffd9a0' : '#9fe8ff') : '#232040'; g.fillRect(x, y, 5, 5); } });
  TEX.panel = canvasTex(64, 128, (g, w, h) => {
    g.fillStyle = '#080a18'; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,.07)'); gr.addColorStop(.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,.07)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 2, h); g.fillRect(w - 2, 0, 2, h);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(w / 2 - 1, 20, 2, h - 40);
  });
  TEX.arrow = canvasTex(64, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#ffffff'; for (let i = 0; i < 3; i++) { const y = 20 + i * 36; g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w - 6, y + 26); g.lineTo(w - 20, y + 26); g.lineTo(w / 2, y + 12); g.lineTo(20, y + 26); g.lineTo(6, y + 26); g.closePath(); g.fill(); } });
  TEX.checker = canvasTex(128, 16, (g) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 8, y * 8, 8, 8); } });
  return TEX;
}
function nameTag(text, color) {
  const tex = canvasTex(256, 64, (g) => {
    g.font = '700 30px Fredoka, sans-serif'; const w = Math.min(250, g.measureText(text).width + 34);
    g.fillStyle = 'rgba(12,8,30,.72)'; g.beginPath(); g.roundRect(128 - w / 2, 10, w, 44, 22); g.fill();
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 33);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false }));
  s.scale.set(2.2, .55, 1); s.renderOrder = 10; return s;
}

// ---------------------------------------------------------------- particles + speed lines
class Particles {
  constructor(scene, n = 1500) {
    this.n = n; this.i = 0;
    this.pos = new Float32Array(n * 3).fill(-1e5); this.col = new Float32Array(n * 3); this.base = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: .45, map: textures().dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.points.frustumCulled = false; scene.add(this.points); this.tmp = new THREE.Color();
  }
  emit(x, y, z, vx, vy, vz, color, life = .6) {
    const i = this.i, j = i * 3; this.i = (i + 1) % this.n; this.tmp.set(color);
    this.pos[j] = x; this.pos[j + 1] = y; this.pos[j + 2] = z; this.vel[j] = vx; this.vel[j + 1] = vy; this.vel[j + 2] = vz;
    this.base[j] = this.tmp.r * 1.6; this.base[j + 1] = this.tmp.g * 1.6; this.base[j + 2] = this.tmp.b * 1.6; this.life[i] = this.max[i] = life;
  }
  burst(p, color, n = 24, sp = 8, life = .7) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, b = Math.acos(Math.random() * 2 - 1), v = sp * (.4 + Math.random() * .6); this.emit(p.x, p.y, p.z, Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v, Math.sin(b) * Math.sin(a) * v, color, life * (.6 + Math.random() * .6)); } }
  update(dt) {
    const f = Math.pow(.2, dt);
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue; const j = i * 3;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[j + 1] = -1e5; continue; }
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
      this.vel[j] *= f; this.vel[j + 1] *= f; this.vel[j + 2] *= f;
      const u = this.life[i] / this.max[i]; this.col[j] = this.base[j] * u; this.col[j + 1] = this.base[j + 1] * u; this.col[j + 2] = this.base[j + 2] * u;
    }
    this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.color.needsUpdate = true;
  }
  clear() { this.life.fill(0); for (let i = 0; i < this.n; i++) this.pos[i * 3 + 1] = -1e5; }
}
class SpeedLines {
  constructor(camera, n = 140) {
    this.n = n; this.pos = new Float32Array(n * 6); this.seed = [];
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = 2.2 + Math.random() * 5; this.seed.push([Math.cos(a) * r, Math.sin(a) * r * .65, -2 - Math.random() * 70]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.lines = new THREE.LineSegments(g, this.mat); this.lines.frustumCulled = false; camera.add(this.lines);
  }
  update(dt, speed, amount, color) {
    this.mat.opacity = amount; this.mat.color.set(color);
    const len = 1 + speed * .12;
    this.seed.forEach((s, i) => { s[2] += speed * 1.4 * dt; if (s[2] > -1) s[2] -= 72; const j = i * 6; this.pos[j] = this.pos[j + 3] = s[0]; this.pos[j + 1] = this.pos[j + 4] = s[1]; this.pos[j + 2] = s[2]; this.pos[j + 5] = s[2] - len; });
    this.lines.geometry.attributes.position.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- tricks, shared by both games
const TRICK = {
  front: { name: 'FRONT FLIP', axis: 'x', dir: -1, dur: .48 },
  back:  { name: 'BACKFLIP',   axis: 'x', dir: 1,  dur: .5 },
  spin:  { name: 'CORKSCREW',  axis: 'y', dir: 1,  dur: .42 },
};
class Tricks {
  constructor() { this.reset(); }
  reset() { this.cur = null; this.q = null; this.done = []; this.rx = 0; this.ry = 0; this.rz = 0; }
  push(k) { if (!this.cur) this.cur = { k, t: 0 }; else if (!this.q && this.cur.t > .35) this.q = k; }
  update(dt) {
    if (this.cur) { const d = TRICK[this.cur.k]; this.cur.t += dt / d.dur; if (this.cur.t >= 1) { this.done.push(d.name); this.cur = this.q ? { k: this.q, t: 0 } : null; this.q = null; } }
    const c = this.cur, d = c && TRICK[c.k], e = c ? (1 - Math.cos(Math.PI * clamp(c.t, 0, 1))) / 2 : 0;
    this.rx = d && d.axis === 'x' ? d.dir * TAU * e : 0; this.ry = d && d.axis === 'y' ? TAU * e : 0; this.rz = d && d.axis === 'y' ? Math.sin(e * Math.PI) * .5 : 0;
  }
  get flipping() { return !!this.cur && TRICK[this.cur.k].axis === 'x'; }
  land() {
    const clean = !this.cur || this.cur.t > .8, list = this.done.slice();
    if (this.cur && clean) list.push(TRICK[this.cur.k].name);
    this.cur = this.q = null; this.done = []; this.rx = this.ry = this.rz = 0; return { clean, list };
  }
}
function trickText(list) {
  const n = {}; list.forEach(x => n[x] = (n[x] || 0) + 1);
  return Object.entries(n).map(([k, v]) => v > 1 ? `${k} ×${v}` : k).join(' + ');
}

// ---------------------------------------------------------------- sound: a driving synth track + effects
class Sound {
  constructor() { this.ac = null; this.muted = false; this.timer = 0; this.intensity = 0; }
  init() {
    if (!this.ac) {
      try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      const ac = this.ac; this.out = ac.createGain(); this.out.gain.value = this.muted ? 0 : .55;
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; this.out.connect(comp).connect(ac.destination);
      this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.musicBus = ac.createGain(); this.musicBus.gain.value = .8; this.filter = ac.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 1400; this.musicBus.connect(this.filter).connect(this.out);
    }
    if (this.ac.state === 'suspended') this.ac.resume();
  }
  setMuted(m) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : .55; }
  osc(type, f0, f1, dur, vol, when = 0, dest) {
    if (!this.ac) return; const ac = this.ac, t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(dest || this.out); o.start(t); o.stop(t + dur + .05);
  }
  hiss(dur, vol, f0, f1, type = 'bandpass', when = 0, dest) {
    if (!this.ac) return; const ac = this.ac, t = ac.currentTime + when, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = 1.2;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f).connect(g).connect(dest || this.out); s.start(t); s.stop(t + dur + .05);
  }
  fx(name) {
    if (!this.ac || this.muted) return;
    switch (name) {
      case 'jump': this.osc('sine', 300, 700, .16, .12); break;
      case 'djump': this.osc('triangle', 400, 1100, .2, .12); this.hiss(.2, .08, 800, 3000); break;
      case 'land': this.osc('sine', 140, 60, .14, .2); break;
      case 'trick': this.hiss(.28, .12, 600, 2600); break;
      case 'clean': [0, 4, 7, 12].forEach((n, i) => this.osc('triangle', 660 * 2 ** (n / 12), 660 * 2 ** (n / 12), .18, .08, i * .05)); break;
      case 'wipe': this.hiss(.5, .3, 1800, 120, 'lowpass'); this.osc('sawtooth', 220, 50, .45, .12); break;
      case 'crash': this.hiss(.35, .35, 2400, 200, 'lowpass'); this.osc('square', 120, 40, .3, .12); break;
      case 'boost': this.osc('sawtooth', 120, 600, .45, .06); this.hiss(.45, .1, 300, 4000); break;
      case 'orb': this.osc('triangle', 1320, 1320, .12, .07); this.osc('triangle', 1760, 1760, .14, .06, .05); break;
      case 'ring': [0, 5, 9, 12, 17].forEach((n, i) => this.osc('square', 523 * 2 ** (n / 12), 523 * 2 ** (n / 12), .14, .05, i * .035)); break;
      case 'grav': this.osc('sawtooth', 90, 900, .6, .09); this.hiss(.6, .14, 200, 5000); break;
      case 'wall': this.hiss(.18, .08, 3000, 1500); break;
      case 'beep': this.osc('square', 440, 440, .18, .08); break;
      case 'go': this.osc('square', 880, 880, .4, .09); this.osc('square', 1320, 1320, .4, .05); break;
      case 'win': [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.osc('square', 392 * 2 ** (n / 12), 392 * 2 ** (n / 12), .3, .06, i * .09)); break;
      case 'lose': [7, 3, 0, -5].forEach((n, i) => this.osc('triangle', 392 * 2 ** (n / 12), 392 * 2 ** (n / 12), .4, .08, i * .16)); break;
      case 'fall': this.osc('sine', 600, 80, .8, .12); break;
    }
  }
  startMusic(kind) {
    if (!this.ac) return; this.stopMusic();
    this.kind = kind; this.bpm = kind === 'tube' ? 150 : 140; this.step = 0; this.next = this.ac.currentTime + .06;
    this.timer = setInterval(() => this.schedule(), 25);
  }
  stopMusic() { clearInterval(this.timer); this.timer = 0; }
  schedule() {
    const ac = this.ac; if (!ac) return;
    this.filter.frequency.setTargetAtTime(700 + this.intensity * 5200, ac.currentTime, .2);
    while (this.next < ac.currentTime + .12) { this.play(this.step, this.next - ac.currentTime); this.next += 60 / this.bpm / 4; this.step++; }
  }
  play(i, w) {
    if (this.muted) return;
    const st = i % 16, bar = Math.floor(i / 16) % 4, B = this.musicBus;
    const prog = this.kind === 'tube' ? [[45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59], [40, 47, 52, 56]] : [[50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 64], [45, 52, 57, 61]];
    const ch = prog[bar], f = n => 440 * 2 ** ((n - 69) / 12);
    if (st % 4 === 0) this.osc('sine', 160, 42, .32, .5, w, B);
    if (st === 4 || st === 12) this.hiss(.16, .22, 1800, 900, 'bandpass', w, B);
    if (st % 2 === 1) this.hiss(.05, st % 4 === 3 ? .09 : .05, 9000, 7000, 'highpass', w, B);
    if (st % 2 === 0) this.osc('sawtooth', f(ch[0] - 12 + ([0, 0, 12, 0, 0, 12, 7, 12][st / 2])), f(ch[0] - 12 + ([0, 0, 12, 0, 0, 12, 7, 12][st / 2])), .2, .07, w, B);
    const arp = [0, 1, 2, 3, 2, 1, 2, 3][st % 8], n = ch[arp] + 12;
    this.osc('square', f(n), f(n), .1, .018 + this.intensity * .02, w, B);
  }
}

// ================================================================ SKYLINE SPRINT
const SK = { base: 24, boostAdd: 13, lat: 11, jump: 13.5, djump: 12.5, g: 38, wallG: 4, launch: 24 };
function buildSkyline() {
  const W = { boxes: [], segs: [], pads: [], launch: [], orbs: [], rings: [], movers: [], cps: [] };
  let s = 0, y = 0;
  const box = (x0, x1, y0, y1, s0, s1, kind, extra = {}) => { const b = { x0, x1, y0, y1, z0: -s1, z1: -s0, kind, ...extra }; W.boxes.push(b); return b; };
  const P = (len, o = {}) => {
    const w = o.w ?? 12, x = o.x ?? 0, pre = o.pre ?? 0;
    box(x - w / 2, x + w / 2, y - 2.4, y, s - pre, s + len, 'plat');
    W.segs.push({ type: 'plat', s0: s, s1: s + len, x, y, w });
    W.cps.push({ s: s + 2, x, y, g: 1 });
    (o.hurdles || []).forEach(h => box(x - w / 2, x + w / 2, y, y + 1.1, s + h, s + h + 1.2, 'hurdle'));
    (o.blocks || []).forEach(([h, bx, bw]) => box(x + bx - bw / 2, x + bx + bw / 2, y, y + 2.8, s + h, s + h + 2.6, 'block'));
    (o.movers || []).forEach((h, i) => W.movers.push(box(x - 1.6, x + 1.6, y, y + 1.6, s + h, s + h + 2.2, 'mover', { cx: x, amp: w / 2 - 1.8, ph: i * 2.1 })));
    (o.boost || []).forEach(h => W.pads.push({ s: s + h, x: x + (o.boostX || 0), y, w: 4, len: 6, g: 1 }));
    (o.orbs || []).forEach(([h, ox, oy]) => W.orbs.push({ x: x + ox, y: y + (oy ?? 1.3), z: -(s + h) }));
    if (o.launch) W.launch.push({ s: s + len - 7, x, y, w: 6, len: 4 });
    s += len;
  };
  const J = (len, dy = 0, o = {}) => { W.segs.push({ type: 'jump', s0: s, s1: s + len, y0: y, y1: y + dy, h: o.h ?? 3, inv: o.inv }); s += len; y += dy; };
  const WALLS = parts => {
    const s0 = s, pts = [[s0, null, y]]; let ss = s0 + 2;
    parts.forEach(([side, len], i) => {
      const sd = side === 'L' ? -1 : 1, xf = sd * 7.2;
      box(sd < 0 ? xf - 1.2 : xf, sd < 0 ? xf : xf + 1.2, y - 7, y + 8, ss, ss + len, 'wall', { side: sd });
      pts.push([ss + 6, sd * 6.8, y + 1.8], [ss + len - 12, sd * 6.8, y + .9]);
      if (i % 2 === 0) for (let k = 0; k < 3; k++) W.orbs.push({ x: sd * 6, y: y + 2.2, z: -(ss + 12 + k * 6) });
      ss += len - 18;
    });
    const end = ss + 18 + 4; pts.push([end, null, y]);
    W.segs.push({ type: 'path', s0, s1: end, pts }); s = end;
  };
  const RIB = (len, A, B, dy, color) => {
    const n = Math.floor(len / 3), y0 = y;
    for (let i = 0; i < n; i++) {
      const u = i / n, yy = y0 + A * Math.sin(u * TAU) + dy * u, xx = B * Math.sin(u * Math.PI * 3);
      box(xx - 2.6, xx + 2.6, yy - .45, yy, s + i * 3, s + i * 3 + 3.05, 'ribbon', { color });
      W.segs.push({ type: 'plat', s0: s + i * 3, s1: s + i * 3 + 3, x: xx, y: yy, w: 5.2, rib: true });
      if (i % 10 === 0) W.cps.push({ s: s + i * 3 + 1, x: xx, y: yy, g: 1 });
      if (i % 9 === 4) W.orbs.push({ x: xx, y: yy + 1.4, z: -(s + i * 3 + 1.5) });
    }
    s += n * 3; y = y0 + dy;
  };
  const GRAV = () => {
    const cy = y + 13;
    W.rings.push({ s: s + 4, x: 0, y: y + 3, r: 4.9, to: -1 });
    W.segs.push({ type: 'jump', s0: s, s1: s + 16, y0: y, y1: cy, h: 0, flipTo: -1 });
    s += 16;
    const C = (len, o = {}) => {
      const w = o.w ?? 12, pre = o.pre ?? 0;
      box(-w / 2, w / 2, cy, cy + 2.4, s - pre, s + len, 'plat', { under: true });
      W.segs.push({ type: 'ceil', s0: s, s1: s + len, x: 0, y: cy, w });
      W.cps.push({ s: s + 2, x: 0, y: cy, g: -1 });
      (o.hurdles || []).forEach(h => box(-w / 2, w / 2, cy - 1.1, cy, s + h, s + h + 1.2, 'hurdle'));
      (o.orbs || []).forEach(([h, ox]) => W.orbs.push({ x: ox, y: cy - 1.3, z: -(s + h) }));
      (o.boost || []).forEach(h => W.pads.push({ s: s + h, x: 0, y: cy, w: 4, len: 6, g: -1 }));
      s += len;
    };
    const CJ = len => { W.segs.push({ type: 'jump', s0: s, s1: s + len, y0: cy, y1: cy, h: 3, inv: true }); s += len; };
    C(52, { pre: 10, hurdles: [16, 30], orbs: [[8, 0], [12, 0], [16, 0]] }); CJ(10); C(28, { w: 9, boost: [8] }); CJ(11); C(56, { hurdles: [16, 30], orbs: [[44, -3], [44, 3]] });
    W.rings.push({ s: s - 3, x: 0, y: cy - 3, r: 4.9, to: 1 });
    W.segs.push({ type: 'jump', s0: s, s1: s + 22, y0: cy, y1: y - 2, h: 0, flipTo: 1 });
    s += 22; y -= 2;
  };
  // ---- the course ----
  P(70);
  W.start = 14;
  J(9); P(36, { orbs: [[12, 0], [18, 0], [24, 0]] });
  J(11, -3); P(46, { hurdles: [12, 25] });
  J(9, 1.5); P(26, { w: 9 }); J(9, 1.5); P(26, { w: 9 }); J(10, 1.5); P(36, { boost: [16] });
  WALLS([['L', 44], ['R', 44], ['L', 44]]);
  P(46, { pre: 6, blocks: [[12, -3, 4.5], [26, 3.2, 4.5]] });
  P(44, { launch: true, orbs: [[10, -3], [10, 3]] });
  J(40, -8, { h: 9 });
  for (let i = 0; i < 6; i++) W.orbs.push({ x: 0, y: y + 8 + 9 * Math.sin(Math.PI * (i + 1) / 7) + 3, z: -(s - 40 + (i + 1) * 40 / 7) });
  P(64, { pre: 4, movers: [16, 38] });
  J(8); RIB(150, 3, 4.5, 6, 0x7ff6ff);
  J(10, -2); P(36, { boost: [10] });
  GRAV();
  P(44, { pre: 14, orbs: [[30, 0]] });
  WALLS([['R', 46], ['L', 46]]);
  P(30, { pre: 6 }); J(9, -2); P(20, { w: 7 }); J(10, 1); P(20, { w: 6, x: 3 }); J(11, -1); P(20, { w: 6, x: -2 }); J(10);
  P(44, { launch: true, boost: [8] });
  J(40, -10, { h: 10 });
  for (let i = 0; i < 6; i++) W.orbs.push({ x: 0, y: y + 10 + 10 * Math.sin(Math.PI * (i + 1) / 7) + 3, z: -(s - 40 + (i + 1) * 40 / 7) });
  P(30, { pre: 4 });
  RIB(120, 2, 3.2, -12, 0xff8fd0);
  J(8); P(130, { orbs: [[20, -2], [26, 2], [32, -2]] });
  W.finish = s - 70; W.length = s;
  // x for jumps and wall paths comes from their neighbours; ribbons glide from piece to piece
  W.segs.forEach((g, i) => {
    const prev = W.segs[i - 1], next = W.segs[i + 1];
    g.x0 = prev ? (prev.pts ? 0 : prev.x ?? 0) : 0; g.x1 = next ? (next.pts ? 0 : next.x ?? 0) : 0;
    if (g.rib) { g.xe = next && next.rib ? next.x : g.x; g.ye = next && next.rib ? next.y : g.y; }
    if (g.pts) { g.pts[0][1] = g.x0; g.pts[g.pts.length - 1][1] = g.x1; }
  });
  // spatial buckets so collision only looks at nearby boxes
  W.bucket = new Map(); const B = 8;
  W.boxes.forEach(b => { for (let k = Math.floor(-b.z1 / B) - 1; k <= Math.floor(-b.z0 / B) + 1; k++) { if (!W.bucket.has(k)) W.bucket.set(k, []); W.bucket.get(k).push(b); } });
  W.near = z => W.bucket.get(Math.floor(-z / B)) || [];
  return W;
}

class Skyline {
  constructor(app) {
    this.app = app; this.key = 'skyline'; this.title = 'SKYLINE SPRINT';
    this.W = buildSkyline(); this.scene = new THREE.Scene(); this.t = 0;
    this.buildScene();
    this.fx = new Particles(this.scene);
  }
  buildScene() {
    const S = this.scene, W = this.W, T = textures();
    S.fog = new THREE.FogExp2(0xc98aa6, .0026);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(0x1c1050) }, mid: { value: new THREE.Color(0xffa58c) }, bot: { value: new THREE.Color(0x2b5f98) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 top, mid, bot; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(mid, top, pow(smoothstep(0.0, 0.7, h), 0.7)) : mix(mid, bot, smoothstep(0.0, -0.4, h)); gl_FragColor = vec4(c, 1.0); }',
    }));
    S.add(this.sky);
    this.sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.dot, color: 0xfff0c8, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    this.sun.scale.set(380, 380, 1); S.add(this.sun);
    S.add(new THREE.HemisphereLight(0xcfe0ff, 0x5a3a6a, .9));
    const sun = new THREE.DirectionalLight(0xffd8b8, 1.8); sun.position.set(-40, 80, 60); S.add(sun);
    // the course
    const unit = new THREE.BoxGeometry(1, 1, 1);
    const kinds = {
      plat: M(0x8f97c8, { roughness: .35, metalness: .35, emissive: 0x141838, emissiveIntensity: .4 }),
      ribbon: M(0x7ff6ff, { emissive: 0x2fd8ff, emissiveIntensity: 1.4, transparent: true, opacity: .82 }),
      hurdle: M(0xff4f7a, { emissive: 0xff2f6a, emissiveIntensity: 2.2 }),
      block: M(0x2a2350, { emissive: 0x6a2cff, emissiveIntensity: .7, roughness: .2, metalness: .6 }),
      wall: M(0x9fb8ff, { emissive: 0x3050ff, emissiveIntensity: .9, transparent: true, opacity: .55, roughness: .1 }),
    };
    const byKind = {}; W.boxes.forEach(b => { if (b.kind !== 'mover') (byKind[b.kind] = byKind[b.kind] || []).push(b); });
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    Object.entries(byKind).forEach(([k, list]) => {
      const im = new THREE.InstancedMesh(unit, kinds[k], list.length);
      list.forEach((b, i) => { m4.makeScale(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0).setPosition((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2); im.setMatrixAt(i, m4); if (k === 'ribbon') im.setColorAt(i, col.set(b.color)); });
      S.add(im);
    });
    // glowing edge strips on every platform
    const plats = W.boxes.filter(b => b.kind === 'plat'), edge = new THREE.InstancedMesh(unit, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8ff8ff).multiplyScalar(2.2) }), plats.length * 3);
    plats.forEach((b, i) => {
      const yy = b.under ? b.y0 : b.y1, len = b.z1 - b.z0, zc = (b.z0 + b.z1) / 2;
      m4.makeScale(.16, .12, len).setPosition(b.x0, yy, zc); edge.setMatrixAt(i * 3, m4);
      m4.makeScale(.16, .12, len).setPosition(b.x1, yy, zc); edge.setMatrixAt(i * 3 + 1, m4);
      m4.makeScale(b.x1 - b.x0, .12, .16).setPosition((b.x0 + b.x1) / 2, yy, b.z1); edge.setMatrixAt(i * 3 + 2, m4);
    });
    S.add(edge);
    // movers
    this.moverMesh = new THREE.InstancedMesh(unit, M(0xffa23c, { emissive: 0xff8a1c, emissiveIntensity: 2 }), Math.max(1, W.movers.length)); S.add(this.moverMesh);
    // boost pads and launch pads
    const padMat = new THREE.MeshBasicMaterial({ map: T.arrow, color: new THREE.Color(0xffd36b).multiplyScalar(2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    W.pads.forEach(p => { const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.len), padMat); m.rotation.x = -Math.PI / 2; m.position.set(p.x, p.y + p.g * .03, -(p.s + p.len / 2)); S.add(m); });
    const lMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7ff6ff).multiplyScalar(2.5), transparent: true, opacity: .9, side: THREE.DoubleSide });
    this.launchRings = W.launch.map(p => { const g = new THREE.Group(); for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.4 + i * .7, .09, 6, 40), lMat); r.rotation.x = Math.PI / 2; r.position.y = .1 + i * .5; g.add(r); } g.position.set(p.x, p.y, -(p.s + p.len / 2)); S.add(g); return g; });
    // gravity rings
    this.ringMeshes = W.rings.map(r => { const m = new THREE.Mesh(new THREE.TorusGeometry(r.r, .28, 10, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(r.to < 0 ? 0xff5fd2 : 0x9b6bff).multiplyScalar(2.6) })); m.position.set(r.x, r.y, -r.s); S.add(m); const inner = new THREE.Mesh(new THREE.CircleGeometry(r.r - .2, 48), new THREE.MeshBasicMaterial({ color: 0xff9ae6, transparent: true, opacity: .14, side: THREE.DoubleSide, depthWrite: false })); m.add(inner); return m; });
    // orbs
    this.orbMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.42, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd36b).multiplyScalar(2.4) }), W.orbs.length); S.add(this.orbMesh);
    // start and finish gates
    const gate = (s, y, color, label) => {
      const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.3) });
      [-7, 7].forEach(x => { const p = new THREE.Mesh(new THREE.BoxGeometry(.5, 7, .5), m); p.position.set(x, 3.5, 0); g.add(p); });
      const top = new THREE.Mesh(new THREE.BoxGeometry(14.5, .5, .5), m); top.position.y = 7; g.add(top);
      const chk = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.5), new THREE.MeshBasicMaterial({ map: T.checker, color: 0x8a8a8a })); chk.rotation.x = -Math.PI / 2; chk.position.y = .03; g.add(chk);
      const tag = nameTag(label, '#ffffff'); tag.position.y = 8.3; tag.scale.set(6, 1.5, 1); g.add(tag);
      g.position.set(0, y, -s); S.add(g);
    };
    gate(W.start, 0, 0x7ff6ff, 'START'); gate(W.finish, this.groundAt(W.finish), 0xffd36b, 'FINISH');
    // the upside-down city above, the spire city below, and clouds between
    const r = rng(11), tower = new THREE.BoxGeometry(1, 1, 1), towerMat = M(0xb8c0e8, { emissive: 0xffffff, emissiveMap: T.windows, emissiveIntensity: .9, map: T.windows, roughness: .4 });
    const city = (n, yBase, dir) => {
      const im = new THREE.InstancedMesh(tower, towerMat, n);
      for (let i = 0; i < n; i++) {
        const side = r() < .5 ? -1 : 1, x = side * (45 + r() * 420), z = 300 - r() * (W.length + 900), h = 20 + r() * 90, w = 10 + r() * 22;
        m4.makeScale(w, h, w).setPosition(x, yBase + dir * h / 2, z); im.setMatrixAt(i, m4);
      }
      S.add(im);
    };
    city(420, 170, -1); city(420, -210, 1);
    const cloudMat = new THREE.SpriteMaterial({ map: T.cloud, color: 0xf0c8d8, transparent: true, opacity: .55, depthWrite: false });
    for (let i = 0; i < 260; i++) {
      const c = new THREE.Sprite(cloudMat), up = r() < .3;
      c.position.set((r() - .5) * 700, up ? 95 + r() * 40 : -35 - r() * 45, 200 - r() * (W.length + 700));
      const sc = 40 + r() * 90; c.scale.set(sc, sc * .55, 1); S.add(c);
    }
    // a soft blob shadow under the runner
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(.6, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .35, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2; S.add(this.shadow);
  }
  groundAt(s) { const g = this.W.segs.find(q => q.s0 <= s && s < q.s1); return g ? (g.type === 'plat' ? g.y : g.y0 ?? g.y) : 0; }
  // where a rival runs at distance s: position on the ideal line, upside down or not, in the air or not
  sample(s) {
    const W = this.W; let g = W.segs.find(q => q.s0 <= s && s < q.s1) || W.segs[W.segs.length - 1];
    const u = (s - g.s0) / (g.s1 - g.s0);
    if (g.type === 'plat') return g.rib ? { x: lerp(g.x, g.xe, u), y: lerp(g.y, g.ye, u), roll: 0, air: 0, w: g.w } : { x: g.x, y: g.y, roll: 0, air: 0, w: g.w };
    if (g.type === 'ceil') return { x: g.x, y: g.y, roll: Math.PI, air: 0, w: g.w };
    if (g.type === 'path') {
      const P = g.pts; let i = 0; while (i < P.length - 2 && s > P[i + 1][0]) i++;
      const a = P[i], b = P[i + 1], v = smooth((s - a[0]) / (b[0] - a[0])), x = lerp(a[1], b[1], v);
      return { x, y: lerp(a[2], b[2], v) + Math.sin(Math.PI * v) * (Math.abs(a[1] - b[1]) > 8 ? 2.2 : 0), roll: Math.abs(x) > 5 ? -Math.sign(x) * .85 : 0, air: Math.abs(x) < 5.5 && Math.abs(a[1] - b[1]) > 1 ? u : 0, w: 0 };
    }
    // jumps
    if (g.flipTo) { const v = smooth(u * 1.3); return { x: lerp(g.x0, g.x1, u), y: lerp(g.y0, g.y1, g.flipTo < 0 ? smooth(u * 1.6) : u * u), roll: g.flipTo < 0 ? Math.PI * v : Math.PI * (1 - v), air: u, w: 0, gflip: true }; }
    const arc = 4 * g.h * u * (1 - u) * (g.inv ? -1 : 1);
    return { x: lerp(g.x0, g.x1, smooth(u)), y: lerp(g.y0, g.y1, u) + arc, roll: g.inv ? Math.PI : 0, air: u, w: 0, big: g.h >= 8, segLen: g.s1 - g.s0, seg: g };
  }
  reset(runner) {
    const W = this.W; this.t = 0; this.time = 0; this.runner = runner;
    if (this.rig) this.scene.remove(this.rig.root);
    this.rig = makeRig(runner); this.scene.add(this.rig.root);
    this.p = { x: -1.5, y: 0, z: -W.start + 4, vx: 0, vy: 0, fwd: 0, g: 1, grounded: true, coyote: 0, jumps: 0, wall: 0, wallT: 0, stumble: 0, boost: 30, bonus: 0, phase: 0, roll: 0,
      cp: W.cps[0], combo: 0, maxCombo: 0, tricks: 0, style: 0, falls: 0, finished: false, airT: 0, inv: 0 };
    this.trick = new Tricks();
    // rivals: the next three of the cast
    (this.rivals || []).forEach(r => this.scene.remove(r.rig.root));
    const others = ['lucio', 'lilith', 'brayden', 'arduan', 'day', 'brennan', 'cat'].filter(k => k !== runner).slice(0, 3);
    this.rivals = others.map((k, i) => {
      const rig = makeRig(k), tag = nameTag(LOOKS[k].name, LOOKS[k].tag); tag.position.y = 2.5; rig.root.add(tag); this.scene.add(rig.root);
      return { k, rig, s: W.start - 4, v: 0, skill: [.975, 1.0, 1.025][i], lane: [-4.5, 1.5, 4.5][i], time: 0, roll: 0, phase: i, boostT: 0 };
    });
    W.orbs.forEach(o => o.got = false); W.pads.forEach(p => p.t = -9); W.launch.forEach(p => p.t = -9);
    this.fx.clear(); this.syncOrbs(); this.camRoll = 0; this.cam = null;
  }
  syncOrbs() { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0), v = new THREE.Vector3(); this.W.orbs.forEach((o, i) => { e.set(this.t * 2 + i, this.t * 3, 0); q.setFromEuler(e); m.compose(v.set(o.x, o.y + Math.sin(this.t * 3 + i) * .15, o.z), q, o.got ? zero : one); this.orbMesh.setMatrixAt(i, m); }); this.orbMesh.instanceMatrix.needsUpdate = true; }
  get progress() { return clamp((-this.p.z - this.W.start) / (this.W.finish - this.W.start), 0, 1); }
  place() { const ps = -this.p.z; return 1 + this.rivals.filter(r => (r.time && (!this.p.finished || r.time < this.p.finishTime)) || (!r.time && !this.p.finished && r.s > ps)).length; }

  hitBox(b) {
    const p = this.p, y0 = p.g > 0 ? p.y : p.y - 1.8, y1 = y0 + 1.8, e = .001;
    return p.x + .4 > b.x0 + e && p.x - .4 < b.x1 - e && p.z + .4 > b.z0 + e && p.z - .4 < b.z1 - e && y1 > b.y0 + e && y0 < b.y1 - e;
  }
  update(dt, inp, live) {
    const W = this.W, p = this.p, app = this.app;
    this.t += dt; if (live && !p.finished) this.time += dt;
    W.movers.forEach(b => { const off = Math.sin(this.t * 1.7 + b.ph) * b.amp; b.x0 = b.cx + off - 1.6; b.x1 = b.cx + off + 1.6; });
    if (!live || p.finished) inp = { x: p.finished ? -p.x * .2 : 0, jump: false, dive: false, boost: false, tricks: [] };
    // speed
    p.bonus = Math.max(0, p.bonus - dt * 3.5); p.stumble = Math.max(0, p.stumble - dt); p.inv = Math.max(0, p.inv - dt);
    const boosting = inp.boost && p.boost > 0 && !p.stumble;
    if (boosting) { p.boost = Math.max(0, p.boost - dt * 26); if (!p.boosting) app.sound.fx('boost'); }
    p.boosting = boosting;
    let target = live ? (p.stumble ? 7 : SK.base) + (boosting ? SK.boostAdd : 0) + p.bonus : 0;
    if (p.finished) target = 9;
    p.fwd += (target - p.fwd) * damp(dt, target > p.fwd ? 1.7 : 2.4);
    // steering
    p.kick = Math.max(0, (p.kick || 0) - dt);
    if (!p.wall && !p.kick) { if (p.grounded) p.vx += (inp.x * SK.lat - p.vx) * damp(dt, 12); else if (inp.x) p.vx += (inp.x * SK.lat - p.vx) * damp(dt, Math.sign(inp.x) === Math.sign(p.vx) && Math.abs(p.vx) > SK.lat ? 0 : 4); else p.vx *= Math.pow(.6, dt); }
    // jumping
    if (inp.jump && !p.stumble) {
      if (p.wall) { p.vx = -p.wall * 18; p.vy = 14 * p.g; p.wall = 0; p.kick = .4; p.jumps = 1; app.sound.fx('djump'); this.fx.burst(this.feet(), 0x9fb8ff, 14, 6); }
      else if (p.grounded || p.coyote > 0) { p.vy = SK.jump * p.g; p.grounded = false; p.coyote = 0; p.jumps = 1; p.airT = 0; app.sound.fx('jump'); }
      else if (p.jumps < 2) { p.vy = SK.djump * p.g; p.jumps = 2; app.sound.fx('djump'); this.fx.burst(this.feet(), 0x7ff6ff, 18, 7); }
    }
    if (inp.dive && !p.grounded && !p.wall) p.vy -= 46 * p.g * dt;
    if (!p.grounded && !p.wall) inp.tricks.forEach(k => { this.trick.push(k); app.sound.fx('trick'); });
    this.trick.update(dt);
    // gravity and the wall
    if (!p.grounded) { p.vy -= (p.wall ? SK.wallG : SK.g) * p.g * dt; p.airT += dt; }
    if (p.wall) { p.wallT += dt; if (!this.wallStill() || inp.x === -p.wall) { p.vy = 10 * p.g; p.vx = -p.wall * 9; p.kick = .3; p.wall = 0; p.jumps = 1; } else if (p.wallT > 2.2) p.wall = 0; else if (Math.random() < .6) this.fx.emit(p.x + p.wall * .3, p.y + .1, p.z + .3, 0, -1, 3, 0x9fdcff, .35); }
    p.vy = clamp(p.vy, -46, 46); p.coyote = Math.max(0, p.coyote - dt);
    const sPrev = -p.z;
    const n = Math.max(1, Math.ceil(Math.max(p.fwd, Math.abs(p.vy), Math.abs(p.vx)) * dt / .22)), h = dt / n;
    for (let i = 0; i < n; i++) this.step(h);
    this.probe();
    const sNow = -p.z;
    // rings, pads, launch pads, orbs
    W.rings.forEach(r => {
      if (sPrev < r.s && sNow >= r.s && p.g !== r.to) {
        const cy = p.y + p.g * .9; if (Math.hypot(p.x - r.x, cy - r.y) > r.r + .6) return;
        p.g = r.to; p.y += r.to < 0 ? 1.8 : -1.8; p.vy = 0; p.grounded = false; p.wall = 0; p.jumps = 1;
        app.popup('GRAVITY FLIP', 'grav'); app.sound.fx('grav'); app.shake(.5); app.flash('#ff5fd2');
        this.fx.burst(new THREE.Vector3(r.x, r.y, -r.s), 0xff5fd2, 60, 14, 1);
      }
    });
    if (p.grounded) {
      W.pads.forEach(pd => { if (pd.g === p.g && this.t - pd.t > 1 && Math.abs(p.x - pd.x) < pd.w / 2 + .3 && sNow > pd.s && sNow < pd.s + pd.len) { pd.t = this.t; p.bonus = Math.min(p.bonus + 11, 18); app.sound.fx('boost'); app.popup('BOOST', 'boost'); app.flash('#ffd36b', .25); } });
      W.launch.forEach(pd => { if (p.g > 0 && this.t - pd.t > 1 && Math.abs(p.x - pd.x) < pd.w / 2 && sNow > pd.s && sNow < pd.s + pd.len) { pd.t = this.t; p.vy = SK.launch; p.grounded = false; p.jumps = 1; p.airT = 0; p.bonus = Math.min(p.bonus + 8, 18); app.sound.fx('grav'); app.popup('LAUNCH! · TRICK IT', 'grav'); app.shake(.35); this.fx.burst(this.feet(), 0x7ff6ff, 50, 12, .9); } });
    }
    const c = this.center();
    W.orbs.forEach(o => { if (!o.got && Math.abs(o.z - p.z) < 2 && Math.hypot(o.x - c.x, o.y - c.y, o.z - c.z) < 1.9) { o.got = true; p.boost = Math.min(100, p.boost + 9); app.sound.fx('orb'); this.fx.burst(new THREE.Vector3(o.x, o.y, o.z), 0xffd36b, 16, 6, .5); } });
    this.syncOrbs();
    // fell off the course
    if ((p.g > 0 && p.y < p.cp.y - 30) || (p.g < 0 && p.y > p.cp.y + 30)) this.respawn();
    // finish
    if (!p.finished && sNow >= W.finish && live) { p.finished = true; p.finishTime = this.time; app.finish(); }
    if (boosting || p.bonus > 6) this.fx.emit(p.x + (Math.random() - .5) * .5, p.y + p.g * (.6 + Math.random()), p.z + .6, (Math.random() - .5) * 2, (Math.random() - .5) * 2, 8, boosting ? 0x7ff6ff : 0xffd36b, .4);
    // the runner's look
    p.phase += (p.grounded || p.wall ? p.fwd : 0) * dt * .42;
    const rollT = (p.g < 0 ? Math.PI : 0) + (p.wall ? p.wall * -.85 : 0);
    p.roll = reduceMotion ? rollT : p.roll + wrap(rollT - p.roll) * damp(dt, p.wall ? 12 : 9);
    const R = this.rig, mode = p.stumble ? 'stumble' : (p.grounded || p.wall) ? (live ? 'run' : 'idle') : this.trick.flipping ? 'tuck' : 'air';
    pose(R, p.finished && p.fwd < 12 ? 'win' : mode, p.phase, p.fwd, dt, this.t);
    R.root.position.set(p.x, p.y, p.z); R.root.rotation.set(0, 0, p.roll);
    R.pivot.rotation.set(this.trick.rx, this.trick.ry, this.trick.rz);
    this.updateRivals(dt, live);
    this.fx.update(dt);
    this.updateShadow();
    W.movers.forEach((b, i) => { const m = new THREE.Matrix4().makeScale(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0).setPosition((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2); this.moverMesh.setMatrixAt(i, m); });
    this.moverMesh.instanceMatrix.needsUpdate = true;
    this.launchRings.forEach((g, i) => g.children.forEach((r, j) => { r.position.y = .1 + ((this.t * 1.5 + j / 3) % 1) * 2.4; r.material.opacity = .9; }));
    this.ringMeshes.forEach(m => m.rotation.z += dt * .8);
  }
  feet() { return new THREE.Vector3(this.p.x, this.p.y, this.p.z); }
  center() { return new THREE.Vector3(this.p.x, this.p.y + this.p.g * .9, this.p.z); }
  wallStill() { const p = this.p; return this.W.near(p.z).some(b => b.kind === 'wall' && b.side === p.wall && p.z < b.z1 && p.z > b.z0); }
  step(h) {
    const p = this.p, W = this.W;
    const py = p.y; p.y += p.vy * h;
    for (const b of W.near(p.z)) {
      if (!this.hitBox(b)) continue;
      if (p.g > 0) { if (p.vy <= 0 && py >= b.y1 - .05) { p.y = b.y1; this.land(b); } else if (p.vy > 0) { p.y = b.y0 - 1.801; p.vy = 0; } }
      else { if (p.vy >= 0 && py <= b.y0 + .05) { p.y = b.y0; this.land(b); } else if (p.vy < 0) { p.y = b.y1 + 1.801; p.vy = 0; } }
    }
    p.z -= p.fwd * h;
    for (const b of W.near(p.z)) {
      if (!this.hitBox(b)) continue;
      const up = p.g > 0 ? b.y1 - p.y : p.y - b.y0;
      if (up > 0 && up < .8 && (p.grounded || p.coyote > 0)) { p.y = p.g > 0 ? b.y1 : b.y0; continue; }
      p.z = b.z1 + .401; this.crash(b.kind === 'hurdle' ? 'CLIPPED IT' : 'SMACK');
    }
    p.x += p.vx * h;
    for (const b of W.near(p.z)) {
      if (!this.hitBox(b)) continue;
      if (b.kind === 'wall' && !p.grounded) {
        p.x = b.side < 0 ? b.x1 + .401 : b.x0 - .401;
        if (!p.wall) { p.wall = b.side; p.wallT = 0; p.vx = 0; p.vy = Math.max(p.vy * p.g, 4) * p.g; p.jumps = 1; this.app.sound.fx('wall'); if (this.trick.cur) this.landTricks(); else this.app.popup('WALL RUN', 'boost'); }
      } else { p.x = p.vx > 0 ? b.x0 - .401 : b.x1 + .401; p.vx = 0; }
    }
  }
  probe() {
    const p = this.p; if (!p.grounded) return;
    let best = null;
    for (const b of this.W.near(p.z)) {
      if (!(p.x + .4 > b.x0 && p.x - .4 < b.x1 && p.z + .4 > b.z0 && p.z - .4 < b.z1)) continue;
      const surf = p.g > 0 ? b.y1 : b.y0, d = p.g > 0 ? p.y - surf : surf - p.y;
      if (d > -.05 && d < .6 && (!best || Math.abs(d) < best.d)) best = { surf, d: Math.abs(d) };
    }
    if (best) p.y = best.surf; else { p.grounded = false; p.coyote = .12; p.airT = 0; }
  }
  land(b) {
    const p = this.p; p.vy = 0;
    if (p.grounded) return;
    p.grounded = true; p.jumps = 0; p.wall = 0;
    const hard = p.airT > .7;
    const s = -p.z, cp = [...this.W.cps].reverse().find(c => c.s <= s && c.g === p.g); if (cp && cp.s > p.cp.s - 1) p.cp = cp;
    this.app.sound.fx('land'); if (hard) this.app.shake(.25);
    this.fx.burst(this.feet(), 0xffffff, hard ? 20 : 8, hard ? 7 : 4, .4);
    this.landTricks();
  }
  landTricks() {
    const p = this.p, res = this.trick.land(), app = this.app;
    if (!res.clean) { p.fwd *= .35; p.stumble = .9; p.combo = 0; app.popup('WIPEOUT', 'bad'); app.sound.fx('wipe'); app.shake(.6); return; }
    if (!res.list.length) return;
    p.combo++; p.maxCombo = Math.max(p.maxCombo, p.combo); const n = res.list.length;
    p.boost = Math.min(100, p.boost + 10 * n + 2 * Math.min(p.combo, 5)); p.bonus = Math.min(12, p.bonus + 3 * n + Math.min(p.combo, 4) * .5);
    p.tricks += n; p.style += 100 * n * p.combo;
    app.popup(trickText(res.list) + (p.combo > 1 ? `  ·  COMBO ×${p.combo}` : ''), 'good'); app.sound.fx('clean');
    this.fx.burst(this.center(), 0xffd36b, 30, 9, .7);
  }
  crash(msg) {
    const p = this.p; if (p.inv) { p.fwd = Math.max(p.fwd * .9, 6); return; }
    p.fwd = Math.max(p.fwd * .3, 6); p.stumble = .7; p.inv = .8; p.combo = 0; this.trick.reset();
    if (p.grounded) { p.vy = 10.5 * p.g; p.grounded = false; p.airT = 0; }   // bounce off it and keep going
    this.app.popup(msg, 'bad'); this.app.sound.fx('crash'); this.app.shake(.7);
    this.fx.burst(this.center(), 0xff4f7a, 26, 8, .6);
  }
  respawn() {
    const p = this.p, cp = p.cp;
    Object.assign(p, { x: cp.x, y: cp.y, z: -cp.s, vx: 0, vy: 0, fwd: SK.base, bonus: 0, g: cp.g, grounded: true, wall: 0, stumble: 0, combo: 0, roll: cp.g < 0 ? Math.PI : 0, falls: p.falls + 1 });
    this.trick.reset(); this.app.popup('BACK ON TRACK', 'bad'); this.app.sound.fx('fall'); this.app.flash('#ffffff', .6);
  }
  updateRivals(dt, live) {
    const ps = -this.p.z, W = this.W;
    this.rivals.forEach((r, i) => {
      let target = 0;
      if (live || r.time) {
        const d = r.s - ps; target = SK.base * r.skill + Math.sin(this.t * .37 + i * 2) * 1.2;
        if (!this.p.finished) { if (d > 35) target *= .92; else if (d < -45) target *= 1.12; }
        r.boostT -= dt; if (r.boostT < -6 - i) { r.boostT = 1.6; }
        if (r.boostT > 0) target += 8;
      }
      if (r.s >= W.finish + 40) target = 0;
      r.v += (target - r.v) * damp(dt, 1.6); r.s += r.v * dt;
      if (!r.time && r.s >= W.finish) { r.time = this.time; }
      const q = this.sample(r.s), lane = q.w >= 8 ? r.lane * Math.min(1, q.w / 12) : 0;
      r.roll += wrap(q.roll - r.roll) * damp(dt, 10);
      const airy = q.air > 0 && !q.gflip;
      // flips on the longer jumps; a double on the launches
      let fx = 0, fy = 0;
      if (q.seg && airy && q.segLen >= 9) {
        const pick = (W.segs.indexOf(q.seg) + i) % 3, e = smooth((q.air - .12) / .7);
        if (q.big) fx = -TAU * 2 * e; else if (pick === 0) fx = -TAU * e; else if (pick === 1) fy = TAU * e;
      }
      r.phase += (airy ? 0 : r.v) * dt * .42;
      pose(r.rig, !live && !r.time ? 'idle' : r.time && r.v < 5 ? 'win' : airy ? (fx ? 'tuck' : 'air') : 'run', r.phase, r.v, dt, this.t + i);
      r.rig.root.position.set(q.x + lane, q.y, -r.s); r.rig.root.rotation.set(0, 0, r.roll);
      r.rig.pivot.rotation.set(fx, fy, 0);
      if (r.boostT > 0 && Math.random() < .5) this.fx.emit(q.x + lane, q.y + (Math.abs(r.roll) > 1.5 ? -1 : 1), -r.s + .6, 0, 0, 6, 0x7ff6ff, .35);
    });
  }
  updateShadow() {
    const p = this.p; let best = null;
    for (const b of this.W.near(p.z)) {
      if (!(p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1)) continue;
      const surf = p.g > 0 ? b.y1 : b.y0, d = p.g > 0 ? p.y - surf : surf - p.y;
      if (d >= -.1 && d < 30 && (!best || d < best.d)) best = { surf, d };
    }
    this.shadow.visible = !!best;
    if (best) { this.shadow.position.set(p.x, best.surf + p.g * .04, p.z); this.shadow.rotation.x = p.g > 0 ? -Math.PI / 2 : Math.PI / 2; const k = 1 - best.d / 30; this.shadow.scale.setScalar(.6 + k * .6); this.shadow.material.opacity = .4 * k; }
  }
  camera(cam, dt, intro) {
    const p = this.p;
    const rollT = (p.g < 0 ? Math.PI : 0) + (p.wall ? p.wall * .22 : 0);
    this.camRoll = reduceMotion ? rollT : this.camRoll + wrap(rollT - this.camRoll) * damp(dt, 5);
    const up = new THREE.Vector3(-Math.sin(this.camRoll), Math.cos(this.camRoll), 0);
    const P = new THREE.Vector3(p.x, p.y, p.z), dist = 8.2 + Math.max(0, p.fwd - 24) * .06;
    let want = P.clone().addScaledVector(up, 3.3).add(new THREE.Vector3(-p.vx * .05, 0, dist));
    if (intro !== undefined) { const a = (1 - intro) * Math.PI * .95; want = P.clone().add(new THREE.Vector3(Math.sin(a) * 9, 3 + (1 - intro) * 1.5, Math.cos(a) * 9)); }
    if (!this.cam) this.cam = want.clone();
    this.cam.lerp(want, damp(dt, intro !== undefined ? 6 : 9));
    cam.position.copy(this.cam); cam.up.copy(up);
    cam.lookAt(P.clone().addScaledVector(up, 1.3).add(new THREE.Vector3(0, 0, intro !== undefined ? 0 : -14)));
    this.sky.position.copy(cam.position); this.sun.position.copy(cam.position).add(new THREE.Vector3(0, 70, -1500));
    return { speed: p.fwd, boosting: p.boosting };
  }
  hud() {
    const p = this.p;
    return { place: this.place(), of: 4, time: this.time, speed: p.fwd, boost: p.boost,
      dots: [{ u: this.progress, me: true }, ...this.rivals.map(r => ({ u: clamp((r.s - this.W.start) / (this.W.finish - this.W.start), 0, 1), color: LOOKS[r.k].tag, name: LOOKS[r.k].name }))] };
  }
  results() {
    const p = this.p, rows = [{ name: LOOKS[this.runner].name + ' (you)', time: p.finishTime, me: true },
      ...this.rivals.map(r => ({ name: LOOKS[r.k].name, time: r.time || this.time + Math.max(0, this.W.finish - r.s) / Math.max(18, r.v) }))].sort((a, b) => a.time - b.time);
    const place = rows.findIndex(r => r.me) + 1, key = 'gravity-race-best-skyline';
    let best = 0; try { best = +localStorage.getItem(key) || 0; } catch (_) {}
    const pb = !best || p.finishTime < best; if (pb) try { localStorage.setItem(key, p.finishTime.toFixed(2)); } catch (_) {}
    return {
      win: place === 1, head: place === 1 ? 'YOU WON' : `${ord(place)} PLACE`,
      sub: place === 1 ? 'First across the sky. Nobody touched you.' : place === 2 ? 'So close. Land a couple more clean flips and that’s yours.' : 'Chain flips into boosts and hit the wall-runs clean. Run it back.',
      stats: [['Time', fmt(p.finishTime) + (pb ? '  · NEW BEST' : '')], ['Best', fmt(pb ? p.finishTime : best)], ['Tricks landed', p.tricks], ['Best combo', '×' + p.maxCombo], ['Style', p.style], ['Falls', p.falls]],
      rows: rows.map((r, i) => [ord(i + 1), r.name, fmt(r.time)]),
    };
  }
}

// ================================================================ THE GRAVITY TUBE
const TB = { R: 8, N: 28, seg: 4, base: 28, boostAdd: 14, lat: 11, g: 34, jump: 12, flip: 25 };
const COLORS = [0x7ff6ff, 0xff5fd2, 0xffd36b, 0x9b6bff, 0x5bff9b];
const angIn = (a, c, half) => Math.abs(wrap(a - c)) <= half;
class Tube {
  constructor(app) {
    this.app = app; this.key = 'tube'; this.title = 'THE GRAVITY TUBE';
    this.scene = new THREE.Scene(); this.t = 0;
    this.build(); this.fx = new Particles(this.scene, 1800);
  }
  build() {
    const S = this.scene, T = textures(), r = rng(7), R = TB.R, N = TB.N;
    S.background = new THREE.Color(0x05040c); S.fog = new THREE.FogExp2(0x0b0620, .0085);
    S.add(new THREE.HemisphereLight(0xb8a8ff, 0x301848, 1.6));
    this.lamp = new THREE.PointLight(0xffffff, 40, 30); S.add(this.lamp);
    const holes = new Set(), obs = [], orbs = [], pads = [];
    const hole = (s0, s1, a, width) => { for (let i = Math.floor(s0 / TB.seg); i < Math.ceil(s1 / TB.seg); i++) for (let k = 0; k < width; k++) holes.add(i * N + ((a + k) % N + N) % N); };
    const panelAng = k => (k + .5) * TAU / N;
    const sections = ['warm', 'blocks', 'spiral', 'rings', 'gates', 'blocks', 'blades', 'spiral', 'gates', 'rings', 'blades', 'final'];
    let s = 150; this.sections = [];
    sections.forEach((type, si) => {
      const s0 = s, len = 200; this.sections.push({ s0, s1: s0 + len, color: COLORS[si % COLORS.length], type });
      const hard = si / sections.length;
      if (type === 'warm' || type === 'blocks' || type === 'final') {
        for (let z = s0 + 20; z < s0 + len - 10; z += 26 - hard * 6) { const n = 2 + (r() < hard ? 1 : 0); for (let j = 0; j < n; j++) { const c = r() * TAU, half = (2 + Math.floor(r() * 2)) * Math.PI / N; obs.push({ type: 'block', s0: z, s1: z + 2, c, half, h: 1.3 }); } }
      }
      if (type === 'spiral') {
        for (let i = 0; i < 42; i++) { const z = s0 + 20 + i * TB.seg; hole(z, z + TB.seg, Math.floor(i * 1.1 + si * 3), 13); }
        for (let i = 0; i < 6; i++) { const z = s0 + 30 + i * 24, k = Math.floor((z - s0 - 20) / TB.seg * 1.1 + si * 3) + 19; pads.push({ s0: z, s1: z + 6, c: panelAng(k), half: 1.5 * Math.PI / N }); }
      }
      if (type === 'rings' || type === 'final') {
        for (let i = 0; i < 4; i++) obs.push({ type: 'ring', s0: s0 + 30 + i * 42, s1: s0 + 31 + i * 42 });
        for (let i = 0; i < 3; i++) obs.push({ type: 'block', s0: s0 + 50 + i * 42, s1: s0 + 52 + i * 42, c: r() * TAU, half: 4 * Math.PI / N, h: 1.3 });
      }
      if (type === 'gates' || type === 'final') {
        for (let i = 0; i < 3; i++) obs.push({ type: 'gate', s0: s0 + 40 + i * 60, s1: s0 + 41 + i * 60, c0: r() * TAU, w: (i % 2 ? -1 : 1) * (.7 + hard * .6), open: 1.9 - hard * .4 });
      }
      if (type === 'blades') {
        for (let i = 0; i < 3; i++) obs.push({ type: 'blade', s0: s0 + 40 + i * 60, s1: s0 + 40.8 + i * 60, b0: r() * TAU, w: (i % 2 ? -1 : 1) * (1.1 + hard * .7) });
      }
      // boost strips and orb spirals everywhere
      for (let i = 0; i < 3; i++) { const z = s0 + 15 + r() * (len - 30), c = r() * TAU; if (![...Array(3)].some((_, k) => holes.has(Math.floor(z / TB.seg + k) * N + Math.floor(c / TAU * N)))) pads.push({ s0: z, s1: z + 6, c, half: 1.5 * Math.PI / N }); }
      const oc = r() * TAU; for (let i = 0; i < 8; i++) { const z = s0 + 60 + i * 5, a = oc + i * .35; orbs.push({ s: z, a, h: .9 }); }
      s += len + 10;
    });
    this.L = s + 140;
    this.holes = holes; this.obs = obs.sort((a, b) => a.s0 - b.s0); this.orbs = orbs; this.pads = pads;
    // the tube: flat panels, missing ones are the holes
    const rings = Math.ceil(this.L / TB.seg) + 20, count = rings * N;
    const pg = new THREE.PlaneGeometry(TAU * R / N * 1.01, TB.seg * 1.002);
    const im = new THREE.InstancedMesh(pg, new THREE.MeshBasicMaterial({ map: T.panel, side: THREE.DoubleSide }), count);
    const m4 = new THREE.Matrix4(), xA = new THREE.Vector3(), yA = new THREE.Vector3(0, 0, -1), zA = new THREE.Vector3(), col = new THREE.Color();
    let n = 0;
    for (let i = -10; i < rings - 10; i++) for (let k = 0; k < N; k++) {
      if (holes.has(i * N + k)) continue;
      const a = panelAng(k), z = -(i * TB.seg + TB.seg / 2);
      xA.set(Math.cos(a), Math.sin(a), 0); zA.set(-Math.sin(a), Math.cos(a), 0);
      m4.makeBasis(xA, yA, zA).setPosition(R * Math.sin(a), -R * Math.cos(a), z); im.setMatrixAt(n, m4);
      const edge = holes.has((i + 1) * N + k) || holes.has((i - 1) * N + k);
      im.setColorAt(n, edge ? col.setRGB(2.4, .25, .4) : col.set(this.colorAt(i * TB.seg)).multiplyScalar(k % 2 ? 1.25 : 1)); n++;
    }
    im.count = n; S.add(im);
    // glowing ribs for the sense of speed
    const ribs = new THREE.InstancedMesh(new THREE.TorusGeometry(R - .03, .07, 6, 72), new THREE.MeshBasicMaterial(), Math.ceil(this.L / 20) + 4);
    for (let i = 0; i < ribs.count; i++) { m4.makeTranslation(0, 0, -i * 20 + 40); ribs.setMatrixAt(i, m4); ribs.setColorAt(i, col.set(this.colorAt(i * 20)).multiplyScalar(2.4)); }
    S.add(ribs);
    // obstacles
    const blockMat = M(0x2a1040, { emissive: 0xff3fa0, emissiveIntensity: 1.6, roughness: .3 });
    this.obs.forEach(o => {
      if (o.type === 'block') { const w = o.half * 2 * R * .97, m = new THREE.Mesh(new THREE.BoxGeometry(w, o.h, o.s1 - o.s0), blockMat); m.position.set((R - o.h / 2) * Math.sin(o.c), -(R - o.h / 2) * Math.cos(o.c), -(o.s0 + o.s1) / 2); m.rotation.z = o.c; S.add(m); }
      if (o.type === 'gate') {
        const g = new THREE.Group(); g.position.z = -o.s0;
        g.add(new THREE.Mesh(new THREE.CircleGeometry(R, 64, o.open / 2, TAU - o.open), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3f6a).multiplyScalar(1.4), transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false })));
        const rim = new THREE.Mesh(new THREE.RingGeometry(R - .35, R, 64, 1, o.open / 2, TAU - o.open), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff6a8a).multiplyScalar(2.6), side: THREE.DoubleSide })); g.add(rim);
        [o.open / 2, -o.open / 2].forEach(a => { const e = new THREE.Mesh(new THREE.BoxGeometry(R, .18, .18), rim.material); e.position.set(Math.cos(a) * R / 2, Math.sin(a) * R / 2, 0); e.rotation.z = a; g.add(e); });
        S.add(g); o.mesh = g;
      }
      if (o.type === 'blade') { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(R * 2, .5, .8), M(0x220a20, { emissive: 0xffa23c, emissiveIntensity: 2.2 })); g.add(m); const hub = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 1, 16), m.material); hub.rotation.x = Math.PI / 2; g.add(hub); g.position.z = -o.s0; S.add(g); o.mesh = g; }
      if (o.type === 'ring') { const m = new THREE.Mesh(new THREE.TorusGeometry(2.4, .16, 10, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd36b).multiplyScalar(2.8) })); m.position.z = -o.s0; S.add(m); o.mesh = m; }
    });
    const padMat = new THREE.MeshBasicMaterial({ map: T.arrow, color: new THREE.Color(0xffd36b).multiplyScalar(2.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    this.pads.forEach(p => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(p.half * 2 * R, p.s1 - p.s0), padMat); m.rotation.x = -Math.PI / 2; g.add(m); g.rotation.z = p.c; g.position.set((R - .05) * Math.sin(p.c), -(R - .05) * Math.cos(p.c), -(p.s0 + p.s1) / 2); S.add(g); });
    this.orbMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.42, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7ff6ff).multiplyScalar(2.4) }), this.orbs.length); S.add(this.orbMesh);
    // space outside, seen through the holes
    const starN = 5000, sp = new Float32Array(starN * 3);
    for (let i = 0; i < starN; i++) { const a = r() * TAU, d = 25 + r() * 300; sp[i * 3] = Math.cos(a) * d; sp[i * 3 + 1] = Math.sin(a) * d; sp[i * 3 + 2] = 60 - r() * (this.L + 200); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    S.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: .7, map: T.dot, transparent: true, depthWrite: false, fog: false })));
    // the finish: a white-hot exit portal
    const exit = new THREE.Mesh(new THREE.CircleGeometry(R, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(3), fog: false })); exit.position.z = -this.L; S.add(exit);
  }
  colorAt(s) { const q = this.sections.find(x => s < x.s1 + 10); return q ? q.color : COLORS[0]; }
  isHole(s, th) { const k = Math.floor(((th % TAU) + TAU) % TAU / TAU * TB.N) % TB.N; return this.holes.has(Math.floor(s / TB.seg) * TB.N + k); }
  reset(runner) {
    this.t = 0; this.time = 0; this.runner = runner;
    if (this.rig) this.scene.remove(this.rig.root);
    this.rig = makeRig(runner); this.scene.add(this.rig.root);
    this.p = { s: 8, th: 0, qx: 0, qy: -TB.R, wx: 0, wy: 0, fwd: 0, grounded: true, jumps: 0, falling: false, stumble: 0, inv: 0, boost: 30, bonus: 0, phase: 0, roll: 0,
      combo: 0, maxCombo: 0, tricks: 0, style: 0, falls: 0, crashes: 0, rings: 0, airT: 0, done: false };
    this.trick = new Tricks();
    if (!this.thief) { this.thief = { rig: makeRig('thief') }; const tag = nameTag('GRAVITY THIEF', '#c9a7ff'); tag.position.y = 2.6; this.thief.rig.root.add(tag); this.scene.add(this.thief.rig.root); }
    Object.assign(this.thief, { s: 68, v: 0, th: 0, flipT: -1, phase: 0, nextFlip: 260, roll: 0, off: 0 });
    this.orbs.forEach(o => o.got = false); this.obs.forEach(o => o.got = false); this.pads.forEach(p => p.t = -9);
    this.fx.clear(); this.camTh = 0; this.cam = null; this.closest = 999; this.msg = {};
    this.syncOrbs();
  }
  syncOrbs() { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(), v = new THREE.Vector3(); this.orbs.forEach((o, i) => { const r = TB.R - o.h; e.set(this.t * 2 + i, this.t * 3, 0); q.setFromEuler(e); m.compose(v.set(r * Math.sin(o.a), -r * Math.cos(o.a), -o.s), q, o.got ? zero : one); this.orbMesh.setMatrixAt(i, m); }); this.orbMesh.instanceMatrix.needsUpdate = true; }
  get gap() { return this.thief.s - this.p.s; }
  update(dt, inp, live) {
    const p = this.p, app = this.app, R = TB.R;
    this.t += dt; if (live && !p.done) this.time += dt;
    if (!live || p.done) inp = { x: 0, jump: false, dive: false, boost: false, tricks: [] };
    p.bonus = Math.max(0, p.bonus - dt * 3.5); p.stumble = Math.max(0, p.stumble - dt); p.inv = Math.max(0, p.inv - dt);
    const boosting = inp.boost && p.boost > 0 && !p.stumble;
    if (boosting) { p.boost = Math.max(0, p.boost - dt * 26); if (!p.boosting) app.sound.fx('boost'); }
    p.boosting = boosting;
    let target = live ? (p.stumble ? 9 : TB.base) + (boosting ? TB.boostAdd : 0) + p.bonus : 0;
    if (p.done) target = p.caught ? 0 : 12;
    p.fwd += (target - p.fwd) * damp(dt, target > p.fwd ? 1.6 : 2.6);
    const sPrev = p.s; p.s += p.fwd * dt;
    if (!p.grounded && !p.falling) inp.tricks.forEach(k => { this.trick.push(k); app.sound.fx('trick'); });
    this.trick.update(dt);
    if (p.grounded) {
      p.th += inp.x * TB.lat / R * dt;
      p.qx = R * Math.sin(p.th); p.qy = -R * Math.cos(p.th);
      if (this.isHole(p.s, p.th)) { p.grounded = false; p.falling = true; p.wx = Math.sin(p.th) * 3; p.wy = -Math.cos(p.th) * 3; app.popup('INTO THE VOID', 'bad'); app.sound.fx('fall'); }
      else if (inp.jump && !p.stumble) { p.wx = -Math.sin(p.th) * TB.jump + Math.cos(p.th) * inp.x * TB.lat; p.wy = Math.cos(p.th) * TB.jump + Math.sin(p.th) * inp.x * TB.lat; p.grounded = false; p.jumps = 1; p.airT = 0; app.sound.fx('jump'); }
    } else {
      const r = Math.hypot(p.qx, p.qy) || 1e-6, ox = p.qx / r, oy = p.qy / r;
      if (inp.jump && p.jumps < 2 && !p.falling && !p.stumble) {
        const radial = p.wx * ox + p.wy * oy; p.wx -= ox * (radial + TB.flip); p.wy -= oy * (radial + TB.flip);
        p.jumps = 2; p.crossing = true; app.popup('GRAVITY FLIP', 'grav'); app.sound.fx('grav'); app.flash('#9b6bff', .3);
        this.fx.burst(new THREE.Vector3(p.qx, p.qy, -p.s), 0x9b6bff, 30, 9, .7);
      }
      if (inp.dive) { p.wx += ox * 40 * dt; p.wy += oy * 40 * dt; }
      p.wx += ox * TB.g * dt; p.wy += oy * TB.g * dt;
      p.wx += -oy * inp.x * 16 * dt; p.wy += ox * inp.x * 16 * dt;
      p.qx += p.wx * dt; p.qy += p.wy * dt; p.airT += dt;
      const r2 = Math.hypot(p.qx, p.qy); if (r2 > 1.2) p.th = Math.atan2(p.qx, -p.qy);
      if (r2 >= R && !p.falling) {
        if (this.isHole(p.s, p.th)) { p.falling = true; app.popup('INTO THE VOID', 'bad'); app.sound.fx('fall'); }
        else this.land();
      }
      if (p.falling && r2 > R + 9) this.respawn();
    }
    // obstacles we passed through this frame
    const r = Math.hypot(p.qx, p.qy), ht = R - r;
    for (const o of this.obs) {
      if (o.s0 > p.s + 1) break; if (o.s1 < sPrev - 1 || o.got) continue;
      if (!(p.s >= o.s0 - .4 && sPrev <= o.s1 + .4)) continue;
      if (o.type === 'ring') { if (r < 2.7) { o.got = true; p.rings++; p.boost = Math.min(100, p.boost + 22); p.bonus = Math.min(20, p.bonus + 9); app.popup('THREADED THE RING', 'good'); app.sound.fx('ring'); app.flash('#ffd36b', .35); this.fx.burst(new THREE.Vector3(0, 0, -o.s0), 0xffd36b, 50, 12, .9); } continue; }
      if (p.inv || p.falling) continue;
      if (o.type === 'block' && ht < o.h && angIn(p.th, o.c, o.half)) this.crash('SMACK');
      if (o.type === 'gate') { const c = o.c0 + o.w * this.t; if (!angIn(p.th, c, o.open / 2 - .05)) this.crash('GATE SLAM'); }
      if (o.type === 'blade') { const b = o.b0 + o.w * this.t; if (Math.abs(p.qx * Math.sin(b) - p.qy * Math.cos(b)) < .85) this.crash('BLADED'); }
    }
    if (p.grounded) this.pads.forEach(pd => { if (this.t - pd.t > 1 && p.s > pd.s0 && p.s < pd.s1 && angIn(p.th, pd.c, pd.half + .05)) { pd.t = this.t; p.bonus = Math.min(p.bonus + 12, 20); app.sound.fx('boost'); app.popup('BOOST', 'boost'); app.flash('#ffd36b', .25); } });
    this.orbs.forEach(o => { if (!o.got && Math.abs(o.s - p.s) < 1.6) { const rr = R - o.h; if (Math.hypot(rr * Math.sin(o.a) - p.qx, -rr * Math.cos(o.a) - p.qy) < 2) { o.got = true; p.boost = Math.min(100, p.boost + 9); app.sound.fx('orb'); this.fx.burst(new THREE.Vector3(p.qx, p.qy, -o.s), 0x7ff6ff, 14, 5, .4); } } });
    this.syncOrbs();
    this.updateThief(dt, live);
    // the chase
    if (live && !p.done) {
      const gap = this.gap; this.closest = Math.min(this.closest, Math.max(0, gap));
      if (gap < 2.5) { p.done = true; p.caught = true; app.popup('GOTCHA!', 'good'); app.sound.fx('win'); app.shake(.6); app.flash('#ffffff', .9); this.fx.burst(new THREE.Vector3(p.qx, p.qy, -p.s), 0xc9a7ff, 120, 18, 1.4); app.finish(1.6); }
      else if (this.thief.s >= this.L - 4) { p.done = true; p.caught = false; app.popup('HE GOT AWAY', 'bad'); app.sound.fx('lose'); app.finish(1.4); }
      if (gap < 25 && !this.msg.close) { this.msg.close = 1; app.popup('CLOSING IN!', 'boost'); }
      if (gap > 130 && !this.msg.far) { this.msg.far = 1; app.popup('HE’S GETTING AWAY', 'bad'); }
      if (gap < 110) this.msg.far = 0;
    }
    if (boosting || p.bonus > 6) this.fx.emit(p.qx, p.qy, -p.s + .6, (Math.random() - .5) * 2, (Math.random() - .5) * 2, 8, boosting ? 0x7ff6ff : 0xffd36b, .4);
    // look
    p.phase += (p.grounded ? p.fwd : 0) * dt * .42;
    p.roll = (p.grounded || reduceMotion) ? p.th : p.roll + wrap(p.th - p.roll) * damp(dt, p.crossing ? 7 : 14);
    const Rg = this.rig, mode = p.stumble ? 'stumble' : p.grounded ? (live ? 'run' : 'idle') : this.trick.flipping ? 'tuck' : 'air';
    pose(Rg, p.caught ? 'win' : mode, p.phase, p.fwd, dt, this.t);
    Rg.root.position.set(p.qx, p.qy, -p.s); Rg.root.rotation.set(0, 0, p.roll);
    Rg.pivot.rotation.set(this.trick.rx, this.trick.ry, this.trick.rz);
    this.obs.forEach(o => { if (o.type === 'gate') o.mesh.rotation.z = o.c0 + o.w * this.t - Math.PI / 2; if (o.type === 'blade') o.mesh.rotation.z = o.b0 + o.w * this.t; if (o.type === 'ring') o.mesh.rotation.z += dt; });
    this.lamp.position.set(p.qx * .5, p.qy * .5, -p.s + 3);
    this.fx.update(dt);
  }
  land() {
    const p = this.p, app = this.app, R = TB.R;
    p.grounded = true; p.jumps = 0; p.crossing = false;
    p.th = Math.atan2(p.qx, -p.qy); p.qx = R * Math.sin(p.th); p.qy = -R * Math.cos(p.th); p.wx = p.wy = 0;
    app.sound.fx('land'); if (p.airT > .6) app.shake(.2);
    this.fx.burst(new THREE.Vector3(p.qx, p.qy, -p.s), 0xffffff, 10, 4, .4);
    const res = this.trick.land();
    if (!res.clean) { p.fwd *= .35; p.stumble = .9; p.combo = 0; app.popup('WIPEOUT', 'bad'); app.sound.fx('wipe'); app.shake(.6); return; }
    if (!res.list.length) return;
    p.combo++; p.maxCombo = Math.max(p.maxCombo, p.combo); const n = res.list.length;
    p.boost = Math.min(100, p.boost + 10 * n + 2 * Math.min(p.combo, 5)); p.bonus = Math.min(12, p.bonus + 3 * n + Math.min(p.combo, 4) * .5);
    p.tricks += n; p.style += 100 * n * p.combo;
    app.popup(trickText(res.list) + (p.combo > 1 ? `  ·  COMBO ×${p.combo}` : ''), 'good'); app.sound.fx('clean');
    this.fx.burst(new THREE.Vector3(p.qx, p.qy, -p.s), 0xffd36b, 30, 9, .7);
  }
  crash(msg) {
    const p = this.p; p.fwd *= .3; p.stumble = .7; p.inv = 1; p.combo = 0; p.crashes++; this.trick.reset();
    if (!p.grounded) { p.wx *= .3; p.wy *= .3; }
    this.app.popup(msg, 'bad'); this.app.sound.fx('crash'); this.app.shake(.7);
    this.fx.burst(new THREE.Vector3(p.qx, p.qy, -p.s), 0xff3f6a, 26, 8, .6);
  }
  respawn() {
    const p = this.p, R = TB.R; let th = p.th;
    for (let i = 0; i < TB.N && [0, 4, 8, 12].some(d => this.isHole(p.s + d, th)); i++) th += TAU / TB.N;
    Object.assign(p, { th, qx: R * Math.sin(th), qy: -R * Math.cos(th), wx: 0, wy: 0, grounded: true, falling: false, jumps: 0, fwd: p.fwd * .5, stumble: .3, inv: 1, roll: th, falls: p.falls + 1, combo: 0 });
    this.trick.reset(); this.app.popup('BACK IN THE TUBE', 'bad'); this.app.flash('#ffffff', .6);
  }
  updateThief(dt, live) {
    const T = this.thief, p = this.p, R = TB.R;
    if (live && !p.caught) {
      // he runs harder the closer you get: catching him takes rings and boost, not just flips
      const gap = this.gap, late = T.s > this.L * .75 ? .96 : 1;
      let v = (30 + clamp((60 - gap) * .07, -4, 4) + 1.2 * Math.sin(T.s / 140)) * late;
      T.v += (v - T.v) * damp(dt, 1.5);
    } else T.v += ((p.caught ? 0 : live ? T.v : 0) - T.v) * damp(dt, 3);
    T.s += T.v * dt;
    let th = 1.4 * Math.sin(T.s / 70) + .7 * Math.sin(T.s / 31 + 1), r = R, extra = 0;
    if (T.flipT < 0 && T.s > T.nextFlip && !p.caught) { T.flipT = 0; T.nextFlip += 300; }
    if (T.flipT >= 0) { T.flipT += dt / .9; const u = Math.min(1, T.flipT); r = R * Math.abs(Math.cos(Math.PI * u)); extra = u > .5 ? Math.PI : 0; if (u >= 1) { T.flipT = -1; T.off = (T.off || 0) + Math.PI; } }
    th += (T.off || 0) + extra;
    T.phase += T.v * dt * .42;
    const Rg = T.rig;
    pose(Rg, T.flipT >= 0 ? 'tuck' : live || T.v > 1 ? 'run' : 'idle', T.phase, T.v, dt, this.t);
    Rg.root.position.set(r * Math.sin(th), -r * Math.cos(th), -T.s); Rg.root.rotation.set(0, 0, th);
    Rg.pivot.rotation.x = T.flipT >= 0 ? -TAU * smooth(T.flipT) : 0;
    if (Math.random() < .8) this.fx.emit(Rg.root.position.x * .95, Rg.root.position.y * .95, -T.s + .5, (Math.random() - .5) * 3, (Math.random() - .5) * 3, 4, Math.random() < .5 ? 0xc9a7ff : 0x7a3cff, .7);
  }
  camera(cam, dt, intro) {
    const p = this.p, R = TB.R;
    this.camTh = reduceMotion ? p.roll : this.camTh + wrap(p.roll - this.camTh) * damp(dt, p.crossing ? 4.5 : 9);
    const up = new THREE.Vector3(-Math.sin(this.camTh), Math.cos(this.camTh), 0);
    const P = new THREE.Vector3(p.qx, p.qy, -p.s);
    if (p.falling) P.setLength(Math.min(P.length(), R));
    let want = P.clone().addScaledVector(up, 2.6).add(new THREE.Vector3(0, 0, 7.2 + Math.max(0, p.fwd - 28) * .05));
    if (intro !== undefined) { const a = (1 - intro) * Math.PI * .9; want = P.clone().addScaledVector(up, 2.2 + (1 - intro) * 1.5).add(new THREE.Vector3(Math.sin(a) * 4, 0, Math.cos(a) * 8)); }
    if (!this.cam) this.cam = want.clone();
    this.cam.lerp(want, damp(dt, intro !== undefined ? 6 : 12));
    cam.position.copy(this.cam); cam.up.copy(up);
    cam.lookAt(P.clone().addScaledVector(up, 1.1).add(new THREE.Vector3(0, 0, intro !== undefined ? 0 : -14)));
    return { speed: p.fwd, boosting: p.boosting };
  }
  hud() {
    const p = this.p;
    return { gap: Math.max(0, this.gap), time: this.time, speed: p.fwd, boost: p.boost,
      dots: [{ u: p.s / this.L, me: true }, { u: this.thief.s / this.L, color: '#c9a7ff', name: 'Thief', thief: true }] };
  }
  results() {
    const p = this.p, key = 'gravity-race-best-tube';
    let best = 0; try { best = +localStorage.getItem(key) || 0; } catch (_) {}
    const pb = p.caught && (!best || this.time < best); if (pb) try { localStorage.setItem(key, this.time.toFixed(2)); } catch (_) {}
    return {
      win: p.caught, head: p.caught ? 'CAUGHT HIM' : 'HE GOT AWAY',
      sub: p.caught ? 'The Gravity Thief is pinned to the wall. Celedonia keeps its gravity… for now.' : `You got within ${Math.round(this.closest)} m. Thread the gold rings and flip across the tube to close the gap.`,
      stats: [[p.caught ? 'Catch time' : 'Run time', fmt(this.time) + (pb ? '  · NEW BEST' : '')], ['Best catch', best || pb ? fmt(pb ? this.time : best) : '—'], ['Rings threaded', p.rings], ['Tricks landed', p.tricks], ['Best combo', '×' + p.maxCombo], ['Crashes', p.crashes + p.falls]],
      rows: [],
    };
  }
}

// ================================================================ the overlay that runs a race
const INTRO = {
  skyline: { title: 'SKYLINE SPRINT', line: 'Race three of the crew across the sky between the two cities. Run the walls, run on light, fall up onto the underside of the course and stick your flips for speed.',
    keys: [['A D', '← →', 'Steer'], ['SPACE', 'W ↑', 'Jump · again in the air to double jump · off a wall to wall-jump'], ['J K L', '', 'Front flip · corkscrew · backflip (in the air)'], ['SHIFT', '', 'Boost'], ['S', '↓', 'Dive'], ['ESC', '', 'Pause']],
    tip: 'Land a flip clean and you get boost. Land mid-flip and you wipe out.' },
  tube: { title: 'THE GRAVITY TUBE', line: 'The Gravity Thief is 60 m ahead in a tube where every wall is the floor. Run around it, leap the barriers, time the gates and blades, and catch him before he reaches the exit.',
    keys: [['A D', '← →', 'Run around the tube'], ['SPACE', 'W ↑', 'Jump · again in the air for a GRAVITY FLIP across the tube'], ['J K L', '', 'Front flip · corkscrew · backflip (in the air)'], ['SHIFT', '', 'Boost'], ['S', '↓', 'Dive back down'], ['ESC', '', 'Pause']],
    tip: 'Flip across the middle to thread the gold rings: they’re the fastest way to close the gap.' },
};
const app = {
  sound: new Sound(), built: false, games: {}, phase: 'off', raf: 0,
  keys: new Set(), pressed: new Set(),
  init() {
    if (this.built) return; this.built = true;
    const el = this.el = document.createElement('div'); el.className = 'race'; el.hidden = true;
    el.innerHTML = `<canvas class="race-canvas"></canvas><div class="race-flash"></div>
      <div class="race-hud">
        <div class="rh-top"><div class="rh-place"></div><div class="rh-time">0:00.00</div><div class="rh-speed"><b>0</b><small>KM/H</small></div></div>
        <div class="rh-track"><div class="rh-line"></div><span class="rh-flag">🏁</span></div>
        <div class="rh-trick"></div><div class="rh-big"></div>
        <div class="rh-boost"><span>BOOST</span><div class="rh-bar"><i></i></div><kbd>SHIFT</kbd></div>
        <button class="rh-pause" type="button" aria-label="Pause">❚❚</button>
      </div>
      <div class="race-card" hidden></div>
      <div class="race-touch"><div><button data-t="left" aria-label="Left">◀</button><button data-t="right" aria-label="Right">▶</button></div>
        <div><button data-t="trick" aria-label="Flip">FLIP</button><button data-t="boost" aria-label="Boost">BOOST</button><button data-t="jump" class="big" aria-label="Jump">JUMP</button></div></div>`;
    document.body.appendChild(el);
    this.q = s => el.querySelector(s);
    const canvas = this.q('.race-canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.camera = new THREE.PerspectiveCamera(70, 16 / 9, .1, 4000);
    this.lines = new SpeedLines(this.camera);
    this.composer = new EffectComposer(this.renderer);
    this.pass = new RenderPass(new THREE.Scene(), this.camera); this.composer.addPass(this.pass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), .6, .4, .86); this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    addEventListener('resize', () => this.resize());
    addEventListener('keydown', e => this.key(e, true), true);
    addEventListener('keyup', e => this.key(e, false), true);
    addEventListener('blur', () => { this.keys.clear(); if (this.phase === 'race' || this.phase === 'count') this.pause(); });
    this.q('.rh-pause').addEventListener('click', () => this.pause());
    el.querySelectorAll('[data-t]').forEach(b => {
      const t = b.dataset.t, map = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'Space', boost: 'ShiftLeft' };
      b.addEventListener('pointerdown', e => { e.preventDefault(); this.sound.init(); b.setPointerCapture?.(e.pointerId); b.classList.add('on'); if (t === 'trick') this.pressed.add(['KeyJ', 'KeyK', 'KeyL'][Math.floor(Math.random() * 3)]); else { this.keys.add(map[t]); this.pressed.add(map[t]); } if (this.phase === 'intro' && t === 'jump') this.go(); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, () => { b.classList.remove('on'); if (map[t]) this.keys.delete(map[t]); }));
    });
  },
  resize() {
    const w = innerWidth, h = innerHeight; this.renderer.setSize(w, h, false); this.composer.setSize(w, h);
    this.bloom.resolution.set(w / 2, h / 2); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  },
  key(e, down) {
    if (this.phase === 'off') return;
    e.stopPropagation();
    const c = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(c)) e.preventDefault();
    if (!down) { this.keys.delete(c); return; }
    if (e.repeat) return;
    this.sound.init();
    this.keys.add(c); this.pressed.add(c);
    if (c === 'Escape' || c === 'KeyP') { if (this.phase === 'race' || this.phase === 'count') this.pause(); else if (this.phase === 'paused') this.resume(); else if (this.phase === 'done' || this.phase === 'intro') this.exit(); return; }
    if (c === 'KeyM') { this.sound.setMuted(!this.sound.muted); this.popup(this.sound.muted ? 'SOUND OFF' : 'SOUND ON', 'boost'); return; }
    if (c === 'KeyR' && (this.phase === 'done' || this.phase === 'paused')) { this.restart(); return; }
    if ((c === 'Space' || c === 'Enter') && this.phase === 'intro') { this.go(); return; }
    if ((c === 'Space' || c === 'Enter') && this.phase === 'done' && this.doneT > 1) { this.restart(); return; }
  },
  input() {
    const k = this.keys, has = (...a) => a.some(x => k.has(x)), hit = (...a) => a.some(x => this.pressed.has(x));
    const inp = {
      x: (has('ArrowRight', 'KeyD') ? 1 : 0) - (has('ArrowLeft', 'KeyA') ? 1 : 0),
      jump: hit('Space', 'ArrowUp', 'KeyW'), dive: has('ArrowDown', 'KeyS'), boost: has('ShiftLeft', 'ShiftRight'),
      tricks: [hit('KeyJ') && 'front', hit('KeyK') && 'spin', hit('KeyL') && 'back'].filter(Boolean),
    };
    this.pressed.clear(); return inp;
  },
  start(opts) {
    this.init(); this.opts = opts; this.sound.init(); this.sound.setMuted(!!opts.muted);
    const G = opts.game === 'tube' ? Tube : Skyline;
    if (!this.games[opts.game]) this.games[opts.game] = new G(this);
    this.game = this.games[opts.game]; this.pass.scene = this.game.scene; this.game.scene.add(this.camera);
    this.el.hidden = false; this.el.dataset.game = opts.game; document.documentElement.classList.add('racing');
    this.resize(); this.restart(true);
    cancelAnimationFrame(this.raf); this.last = performance.now(); this.raf = requestAnimationFrame(t => this.frame(t));
  },
  restart(intro) {
    this.game.reset(CAST.includes(this.opts.runner) ? this.opts.runner : 'arduan');
    this.keys.clear(); this.pressed.clear(); this.shakeT = 0; this.slow = 1;
    this.q('.rh-big').textContent = ''; this.q('.rh-trick').className = 'rh-trick';
    if (intro) this.showIntro(); else this.count();
  },
  showIntro() {
    this.phase = 'intro'; this.introT = 0;
    const I = INTRO[this.game.key], card = this.q('.race-card');
    card.innerHTML = `<p class="rc-kicker">⚡ 3D RACE · playing as ${LOOKS[this.opts.runner]?.name || 'Arduan'}</p><h2>${I.title}</h2><p class="rc-line">${I.line}</p>
      <ul class="rc-keys">${I.keys.map(([a, b, d]) => `<li><span>${a.split(' ').map(x => `<kbd>${x}</kbd>`).join('')}${b ? b.split(' ').map(x => `<kbd>${x}</kbd>`).join('') : ''}</span>${d}</li>`).join('')}</ul>
      <p class="rc-tip">${I.tip}</p>
      <div class="rc-btns"><button class="rc-go" type="button">Start · <kbd>SPACE</kbd></button><button class="rc-out" type="button">Back to the city · <kbd>ESC</kbd></button></div>`;
    card.hidden = false;
    card.querySelector('.rc-go').addEventListener('click', () => { this.sound.init(); this.go(); });
    card.querySelector('.rc-out').addEventListener('click', () => this.exit());
    card.querySelector('.rc-go').focus({ preventScroll: true });
  },
  go() { if (this.phase !== 'intro') return; this.q('.race-card').hidden = true; this.count(); },
  count() { this.phase = 'count'; this.countT = 3.2; this.lastBeep = 4; this.q('.race-card').hidden = true; },
  pause() {
    if (this.phase !== 'race' && this.phase !== 'count') return;
    this.prevPhase = this.phase; this.phase = 'paused'; this.sound.stopMusic();
    const card = this.q('.race-card');
    card.innerHTML = `<h2>PAUSED</h2><div class="rc-btns"><button class="rc-go" type="button">Resume · <kbd>ESC</kbd></button><button class="rc-re" type="button">Restart · <kbd>R</kbd></button><button class="rc-out" type="button">Back to the city</button></div>`;
    card.hidden = false;
    card.querySelector('.rc-go').addEventListener('click', () => this.resume());
    card.querySelector('.rc-re').addEventListener('click', () => this.restart());
    card.querySelector('.rc-out').addEventListener('click', () => this.exit());
    card.querySelector('.rc-go').focus({ preventScroll: true });
  },
  resume() { if (this.phase !== 'paused') return; this.phase = this.prevPhase; this.q('.race-card').hidden = true; if (this.phase === 'race') this.sound.startMusic(this.game.key); this.last = performance.now(); },
  finish(delay = 2) { this.finishIn = delay; this.slow = .35; this.slowT = .9; },
  showResults() {
    this.phase = 'done'; this.doneT = 0; this.sound.stopMusic();
    const r = this.game.results(); this.sound.fx(r.win ? 'win' : 'lose');
    const card = this.q('.race-card');
    card.innerHTML = `<p class="rc-kicker">${this.game.title}</p><h2 class="${r.win ? 'rc-win' : ''}">${r.head}</h2><p class="rc-line">${r.sub}</p>
      <dl class="rc-stats">${r.stats.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      ${r.rows.length ? `<table class="rc-table">${r.rows.map(row => `<tr${row[1].includes('(you)') ? ' class="me"' : ''}>${row.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>` : ''}
      <div class="rc-btns"><button class="rc-go" type="button">Run it back · <kbd>R</kbd></button><button class="rc-out" type="button">Back to the city · <kbd>ESC</kbd></button></div>`;
    card.hidden = false;
    card.querySelector('.rc-go').addEventListener('click', () => this.restart());
    card.querySelector('.rc-out').addEventListener('click', () => this.exit());
    card.querySelector('.rc-go').focus({ preventScroll: true });
  },
  exit() {
    this.phase = 'off'; this.sound.stopMusic(); cancelAnimationFrame(this.raf);
    this.el.hidden = true; document.documentElement.classList.remove('racing'); this.keys.clear();
    const cb = this.opts && this.opts.onExit; if (cb) cb();
  },
  popup(text, kind) {
    const el = this.q('.rh-trick'); el.textContent = text; el.className = 'rh-trick'; void el.offsetWidth; el.className = `rh-trick on ${kind || ''}`;
  },
  flash(color, a = .5) { const f = this.q('.race-flash'); f.style.transition = 'none'; f.style.background = color; f.style.opacity = a; void f.offsetWidth; f.style.transition = 'opacity .5s'; f.style.opacity = 0; },
  shake(a) { this.shakeT = Math.max(this.shakeT, reduceMotion ? a * .2 : a); },
  frame(now) {
    this.raf = requestAnimationFrame(t => this.frame(t));
    let dt = Math.min(.05, (now - this.last) / 1000 || 0); this.last = now;
    if (this.phase === 'paused') { this.composer.render(); return; }
    if (this.slowT > 0) { this.slowT -= dt; dt *= this.slow; } else this.slow = 1;
    const g = this.game, inp = this.input();
    let intro;
    if (this.phase === 'intro') { this.introT += dt; intro = 0; }
    if (this.phase === 'count') {
      this.countT -= dt; intro = clamp(1 - (this.countT - .2) / 3, 0, 1);
      const n = Math.ceil(this.countT - .2);
      if (n !== this.lastBeep && n >= 1 && n <= 3) { this.lastBeep = n; this.sound.fx('beep'); this.big(String(n)); }
      if (this.countT <= .2) { this.phase = 'race'; this.sound.fx('go'); this.big('GO!'); this.sound.startMusic(g.key); }
    }
    const live = this.phase === 'race' || this.phase === 'done';
    g.update(dt, inp, live);
    if (this.finishIn > 0) { this.finishIn -= dt; if (this.finishIn <= 0) this.showResults(); }
    if (this.phase === 'done') this.doneT += dt;
    if (this.phase === 'intro') intro = (Math.sin(this.introT * .4) + 1) * .15;
    const cam = g.camera(this.camera, dt, intro);
    // feel: FOV kick with speed, speed lines, shake
    const fovT = 68 + Math.max(0, cam.speed - 22) * 1.1 + (cam.boosting ? 8 : 0);
    this.camera.fov += (clamp(fovT, 60, 102) - this.camera.fov) * damp(dt, 4); this.camera.updateProjectionMatrix();
    this.lines.update(dt, cam.speed, clamp((cam.speed - 24) / 22, 0, .55) + (cam.boosting ? .25 : 0), cam.boosting ? 0x9ff8ff : 0xffffff);
    if (this.shakeT > 0) { this.shakeT = Math.max(0, this.shakeT - dt); const a = this.shakeT * .35; this.camera.position.x += (Math.random() - .5) * a; this.camera.position.y += (Math.random() - .5) * a; }
    this.sound.intensity = clamp((cam.speed - 18) / 26, 0, 1);
    this.bloom.strength = .6 + (cam.boosting ? .3 : 0);
    this.composer.render();
    this.drawHud();
  },
  big(text) { const b = this.q('.rh-big'); b.textContent = text; b.className = 'rh-big'; void b.offsetWidth; b.className = 'rh-big on'; },
  drawHud() {
    const h = this.game.hud(), q = this.q;
    const place = h.place ? `<b>${h.place}</b><sup>${ord(h.place).slice(-2)}</sup><small>/ ${h.of}</small>` : `<small>THIEF</small><b>${Math.round(h.gap)}</b><sup>M</sup>`;
    if (this._place !== place) { q('.rh-place').innerHTML = place; this._place = place; q('.rh-place').classList.toggle('lead', h.place === 1 || (h.gap !== undefined && h.gap < 25)); }
    q('.rh-time').textContent = fmt(h.time);
    q('.rh-speed b').textContent = Math.round(h.speed * 3.6);
    q('.rh-bar i').style.width = h.boost + '%';
    q('.rh-boost').classList.toggle('full', h.boost > 30);
    const line = q('.rh-line');
    if (line.children.length !== h.dots.length) line.innerHTML = h.dots.map(d => `<i class="${d.me ? 'me' : ''}${d.thief ? ' thief' : ''}" style="${d.color ? `background:${d.color}` : ''}" title="${d.name || 'You'}"></i>`).join('');
    h.dots.forEach((d, i) => { line.children[i].style.left = (d.u * 100).toFixed(2) + '%'; });
  },
};

window.GravityRace = { start: opts => app.start(opts) };
