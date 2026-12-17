// Gravity Thief · Celedonia Academy, as a kit of parts: textures, materials, building blocks, and buildAcademy(),
// which builds the Academy into any group. Shared by the Academy page (school3d.js) and the town (town3d.js).
// Moved here from school3d.js unchanged, apart from building into ROOT instead of the page's scene.
// buildAcademy(root, { town: true }) leaves out the mesa, the lake, the far spire city and the front plaza, so the
// building can stand on the town's top street.
import * as THREE from 'three';
import { LOOKS, canvasTex, nameTag } from './cast3d.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const M = 5;               // the gallery and walkway level
const CEIL = 11;           // underside of the hall ceiling
const HX = 21, HZ = 18;    // the hall: x -HX..HX, z 0..HZ
const AX = 4, AZ = -56;    // the atrium: x -AX..AX, z AZ..0
const VS = 10.4, VR = 3.2; // the atrium's glass vault springs from y VS and rises VR
const EX = 13;             // the classrooms run from the atrium (x 4) to x EX
let ROOT = null;           // the group being built into
const SPIN = [], clouds = [];

// ---------------------------------------------------------------- textures, drawn on canvases
const GOLD = '#e3bf76';
const T = {
  // white marble with soft grey veins and a few threads of gold, as on the floors in both paintings
  marble: canvasTex(512, 512, (g, w, h) => {
    const r = rng(4);
    g.fillStyle = '#f2f0eb'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { const gr = g.createRadialGradient(r() * w, r() * h, 0, r() * w, r() * h, 60 + r() * 120); gr.addColorStop(0, 'rgba(214,214,220,.22)'); gr.addColorStop(1, 'rgba(214,214,220,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    const vein = (col, a, lw, n) => { for (let i = 0; i < n; i++) { g.strokeStyle = col.replace('A', (a * (.5 + r() * .5)).toFixed(2)); g.lineWidth = lw * (.5 + r()); g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { const nx = x + (r() - .3) * 160, ny = y + (r() - .5) * 120; g.quadraticCurveTo(x + (r() - .5) * 90, y + (r() - .5) * 90, nx, ny); x = nx; y = ny; } g.stroke(); } };
    vein('rgba(150,152,160,A)', .35, 1.6, 22); vein('rgba(190,190,198,A)', .4, 3.5, 10); vein('rgba(206,168,92,A)', .7, 1.4, 6);
    g.strokeStyle = 'rgba(180,178,170,.35)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);   // tile seams
  }, true),
  paving: canvasTex(256, 256, (g, w, h) => {
    const r = rng(9); g.fillStyle = '#ece7dd'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) { const c = 205 + r() * 40 | 0; g.fillStyle = `rgba(${c},${c - 4},${c - 12},.35)`; g.fillRect(r() * w, r() * h, 2, 2); }
    g.strokeStyle = 'rgba(170,160,145,.55)'; g.lineWidth = 3; for (let i = 0; i <= w; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
  }, true),
  cloud: canvasTex(128, 64, (g) => { for (let i = 0; i < 7; i++) { const x = 24 + i * 13, y = 36 - Math.sin(i * .9) * 8, rr = 14 + (i % 3) * 6; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 64); } }),
};
// one locker door; the texture repeats across a bank of them
function lockerTex(fill, edge) {
  return canvasTex(64, 256, (g, w, h) => {
    g.fillStyle = edge; g.fillRect(0, 0, w, h); g.fillStyle = fill; g.fillRect(3, 3, w - 6, h - 6);
    g.fillStyle = edge; for (let i = 0; i < 4; i++) g.fillRect(14, 16 + i * 7, 36, 3);
    g.fillStyle = GOLD; g.fillRect(44, 112, 6, 36); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(3, 3, w - 6, 4);
  }, true);
}
T.lockerBlue = lockerTex('#3f6089', '#2a4567');
T.lockerWhite = lockerTex('#efede7', '#cfcbc1');
// the star-map screens: rings, orbits and a bright star (or the gold moon)
function starTex(seed) {
  return canvasTex(512, 288, (g, w, h) => {
    const r = rng(seed), cx = w / 2, cy = h / 2;
    const bg = g.createRadialGradient(cx, cy, 10, cx, cy, w * .6); bg.addColorStop(0, '#1f477a'); bg.addColorStop(1, '#0a1730'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(120,180,255,.12)'; g.lineWidth = 1; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(150,205,255,.45)'; for (let i = 1; i < 8; i++) { g.lineWidth = i % 3 ? 1 : 2; g.beginPath(); g.arc(cx, cy, i * 19, 0, TAU); g.stroke(); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20); g.lineTo(cx + Math.cos(a) * 150, cy + Math.sin(a) * 150); g.stroke(); }
    g.strokeStyle = 'rgba(230,200,130,.7)'; g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(cx, cy, 70 + i * 50, 30 + i * 18, (r() - .5) * 1.2, 0, TAU); g.stroke(); }
    for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(220,240,255,${.3 + r() * .7})`; g.fillRect(r() * w, r() * h, r() < .1 ? 3 : 1.5, r() < .1 ? 3 : 1.5); }
    const glow = g.createRadialGradient(cx, cy, 0, cx, cy, 46);
    if (seed % 2) { glow.addColorStop(0, '#fff6d8'); glow.addColorStop(.35, 'rgba(240,200,110,.9)'); glow.addColorStop(1, 'rgba(240,200,110,0)'); }
    else { glow.addColorStop(0, '#ffffff'); glow.addColorStop(.3, 'rgba(140,210,255,.9)'); glow.addColorStop(1, 'rgba(140,210,255,0)'); }
    g.fillStyle = glow; g.fillRect(cx - 50, cy - 50, 100, 100);
    g.strokeStyle = 'rgba(160,210,255,.6)'; g.lineWidth = 2; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = 'rgba(170,215,255,.8)'; g.font = '600 13px Fredoka, sans-serif'; g.fillText(['CELEDONIA · ORBITAL CHART', 'GRAVITY WELLS · SECTOR 7', 'THE SPIRE CITY · SKY LANES'][seed % 3], 22, 30);
  });
}
const STARS = [starTex(1), starTex(2), starTex(3)];
// the navy banner with the gold compass (drawn tall; the bottom point is cut by the banner's shape)
T.banner = canvasTex(128, 496, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#26426a'); gr.addColorStop(.5, '#34557f'); gr.addColorStop(1, '#26426a');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const body = h * 3.3 / 3.75;
  g.strokeStyle = GOLD; g.lineWidth = 3; g.beginPath(); g.moveTo(9, 0); g.lineTo(9, body - 4); g.lineTo(64, h - 10); g.lineTo(119, body - 4); g.lineTo(119, 0); g.stroke();
  const cy = body * .5;
  g.lineWidth = 3; g.beginPath(); g.arc(64, cy, 36, 0, TAU); g.stroke();
  g.lineWidth = 2; g.beginPath(); g.arc(64, cy, 22, 0, TAU); g.stroke(); g.beginPath(); g.arc(64, cy, 8, 0, TAU); g.stroke();
  g.beginPath(); g.moveTo(64, 46); g.lineTo(64, body - 30); g.moveTo(18, cy); g.lineTo(110, cy); g.stroke();
  g.fillStyle = GOLD; g.beginPath(); g.moveTo(64, 30); g.lineTo(71, 50); g.lineTo(57, 50); g.closePath(); g.fill();          // spear tip on top
  g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, rr = i % 2 ? 5 : 14; g.lineTo(64 + Math.sin(a) * rr, cy - Math.cos(a) * rr); } g.closePath(); g.fill();
});
// the gold-framed doors with the round medallion
T.door = canvasTex(256, 400, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#6f7d8d'); gr.addColorStop(.5, '#a3afbb'); gr.addColorStop(1, '#6f7d8d');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = GOLD; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
  g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, 6); g.lineTo(w / 2, h - 6); g.stroke();
  g.strokeRect(26, 30, w / 2 - 44, h - 60); g.strokeRect(w / 2 + 18, 30, w / 2 - 44, h - 60);
  g.fillStyle = GOLD; g.beginPath(); g.arc(w / 2, h * .55, 20, 0, TAU); g.fill(); g.fillStyle = '#7e6430'; g.beginPath(); g.arc(w / 2, h * .55, 9, 0, TAU); g.fill();
});
// a glimpse of a sunny lounge, for the upstairs windows you can't walk into
T.lounge = canvasTex(256, 192, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#fff8ea'); gr.addColorStop(1, '#ecdcbc'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const sky = g.createLinearGradient(0, 16, 0, 110); sky.addColorStop(0, '#7fb8ec'); sky.addColorStop(1, '#d6ebf8'); g.fillStyle = sky; g.beginPath(); g.roundRect(22, 16, 212, 96, 22); g.fill();
  g.fillStyle = '#ffffff'; [[60, 40], [100, 58], [150, 30], [190, 52]].forEach(([x, hh]) => { g.beginPath(); g.moveTo(x - 6, 112); g.lineTo(x, 112 - hh - 30); g.lineTo(x + 6, 112); g.fill(); });
  g.fillStyle = GOLD; g.fillRect(22, 110, 212, 4);
  g.fillStyle = '#3e5f8a'; g.beginPath(); g.roundRect(40, 130, 80, 30, 8); g.fill(); g.beginPath(); g.roundRect(140, 130, 80, 30, 8); g.fill();
  g.fillStyle = '#5b9a4f'; [[30, 120], [128, 116], [230, 120]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 14, 0, TAU); g.fill(); });
  g.fillStyle = '#d8d1c4'; g.fillRect(0, 170, w, 22);
});
// the round compass set into the hall floor
T.compass = canvasTex(512, 512, (g, w) => {
  const c = w / 2; g.strokeStyle = GOLD; g.fillStyle = GOLD;
  [240, 226, 150, 60].forEach((rr, i) => { g.lineWidth = i === 1 ? 2 : 5; g.beginPath(); g.arc(c, c, rr, 0, TAU); g.stroke(); });
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, long = i % 4 === 0, rr = long ? 236 : i % 2 ? 160 : 200; g.beginPath(); g.moveTo(c + Math.sin(a - .1) * 40, c - Math.cos(a - .1) * 40); g.lineTo(c + Math.sin(a) * rr, c - Math.cos(a) * rr); g.lineTo(c + Math.sin(a + .1) * 40, c - Math.cos(a + .1) * 40); g.globalAlpha = long ? .9 : .55; g.fill(); }
  g.globalAlpha = 1; g.font = '700 30px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  [['N', 0], ['E', 1], ['S', 2], ['W', 3]].forEach(([s, i]) => { const a = i / 4 * TAU; g.fillText(s, c + Math.sin(a) * 190, c - Math.cos(a) * 190); });
});
T.wanted = canvasTex(192, 256, (g, w, h) => {
  g.fillStyle = '#f3e6c8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a5824a'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = '#5a3d1c'; g.textAlign = 'center'; g.font = '700 34px Fredoka, sans-serif'; g.fillText('WANTED', w / 2, 46);
  g.fillStyle = '#3a1d6e'; g.beginPath(); g.arc(w / 2, 112, 30, Math.PI, 0); g.lineTo(w / 2 + 44, 170); g.lineTo(w / 2 - 44, 170); g.closePath(); g.fill();
  g.fillStyle = '#c9a7ff'; g.beginPath(); g.arc(w / 2 - 10, 112, 4, 0, TAU); g.arc(w / 2 + 10, 112, 4, 0, TAU); g.fill();
  g.fillStyle = '#5a3d1c'; g.font = '700 17px Fredoka, sans-serif'; g.fillText('THE GRAVITY THIEF', w / 2, 200); g.font = '600 12px Fredoka, sans-serif'; g.fillText('for stealing the gravity', w / 2, 222); g.fillText('out of the Gravity Lab', w / 2, 238);
});
function plate(text, sub) {
  return canvasTex(160, 192, (g, w, h) => {
    g.fillStyle = '#1e242c'; g.beginPath(); g.roundRect(0, 0, w, h, 18); g.fill();
    g.fillStyle = '#f4efe6'; g.textAlign = 'center'; g.font = '600 70px Fredoka, sans-serif'; g.fillText(text, w / 2, 100);
    g.fillStyle = GOLD; g.fillRect(30, 128, w - 60, 4); if (sub) { g.font = '600 18px Fredoka, sans-serif'; g.fillText(sub, w / 2, 164); }
  });
}

// ---------------------------------------------------------------- materials
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .7, metalness: 0, ...o });
const MT = {
  white: mat(0xf6f4ef, { roughness: .32 }), soft: mat(0xefebe3, { roughness: .55 }),
  marble: new THREE.MeshStandardMaterial({ map: T.marble, roughness: .12, metalness: 0 }),
  gold: mat(0xd9b46c, { metalness: .9, roughness: .26 }),
  glow: mat(0xffe8b8, { emissive: 0xffc461, emissiveIntensity: 1.7, roughness: .4 }),
  navy: mat(0x2d4a70, { roughness: .5 }), cushion: mat(0x46678f, { roughness: .85 }),
  glass: new THREE.MeshPhysicalMaterial({ color: 0xd8eef6, transparent: true, opacity: .14, roughness: .03, metalness: .1, depthWrite: false, side: THREE.DoubleSide }),
  vault: new THREE.MeshPhysicalMaterial({ color: 0xcfe9fb, transparent: true, opacity: .1, roughness: .02, metalness: .2, depthWrite: false, side: THREE.DoubleSide }),
  lockerBlue: new THREE.MeshStandardMaterial({ map: T.lockerBlue, roughness: .45, metalness: .15 }),
  lockerWhite: new THREE.MeshStandardMaterial({ map: T.lockerWhite, roughness: .4 }),
  door: new THREE.MeshStandardMaterial({ map: T.door, roughness: .35, metalness: .5 }),
  banner: new THREE.MeshStandardMaterial({ map: T.banner, roughness: .85, side: THREE.DoubleSide }),
  lounge: new THREE.MeshStandardMaterial({ map: T.lounge, emissive: 0xffffff, emissiveMap: T.lounge, emissiveIntensity: .55, roughness: .3 }),
  leaf: mat(0x4f8a45, { roughness: .9 }), leaf2: mat(0x6aa55a, { roughness: .9 }), ivy: mat(0x3d7536, { roughness: .9, side: THREE.DoubleSide }), trunk: mat(0x7a5b40),
  stone: mat(0xe6dece, { roughness: .9 }), paving: new THREE.MeshStandardMaterial({ map: T.paving, roughness: .6 }), rock: mat(0xd4cab6, { roughness: 1 }), grass: mat(0x7fae5e, { roughness: 1 }),
  spire: mat(0xf6f4f8, { roughness: .3, metalness: .1 }), spireGlass: mat(0xa8d0ee, { emissive: 0x7fbfea, emissiveIntensity: .35, roughness: .15 }),
  water: mat(0x5ea9d8, { roughness: .06, metalness: .25 }), dark: mat(0x1e242c, { roughness: .4 }), desk: mat(0xfbfaf7, { roughness: .25 }),
  mountain: mat(0x9fb3c6, { roughness: 1 }),
};
const screenMat = tex => new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .9, roughness: .2 });
const basic = tex => new THREE.MeshBasicMaterial({ map: tex, transparent: true });

// ---------------------------------------------------------------- building blocks
// Every solid box is also a collider (an axis-aligned box), which keeps walking cheap and sure-footed.
// CAM holds the big pieces the camera shouldn't pass through.
const COL = [], CAM = [];
function uvScale(geo, w, h, d, s) {
  const uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / s, uv.getY(k) * dims[f][1] / s); }
}
function box(x0, y0, z0, x1, y1, z1, m, o = {}) {
  const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
  const geo = new THREE.BoxGeometry(w, h, d);
  if (o.uv) uvScale(geo, w, h, d, o.uv);
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const clear = m === MT.glass || m === MT.vault;
  mesh.castShadow = o.shadow !== false && !clear; mesh.receiveShadow = true;
  if (o.hidden) mesh.visible = false;
  ROOT.add(mesh);
  if (o.solid !== false) {
    COL.push({ x0: Math.min(x0, x1), y0: Math.min(y0, y1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z1: Math.max(z0, z1) });
    if (!clear && o.cam !== false && !o.hidden) CAM.push(mesh);
  }
  return mesh;
}
const deco = (x0, y0, z0, x1, y1, z1, m, o = {}) => box(x0, y0, z0, x1, y1, z1, m, { ...o, solid: false });
const trim = (x0, y0, z0, x1, y1, z1) => deco(x0, y0, z0, x1, y1, z1, MT.gold, { shadow: false });
const glowLine = (x0, y0, z0, x1, y1, z1) => deco(x0, y0, z0, x1, y1, z1, MT.glow, { shadow: false });
function cyl(x, y, z, r, h, m, o = {}) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.seg || 20), m);
  mesh.position.set(x, y + h / 2, z); mesh.castShadow = o.shadow !== false; mesh.receiveShadow = true; ROOT.add(mesh);
  if (o.solid) COL.push({ x0: x - r, y0: y, z0: z - r, x1: x + r, y1: y + h, z1: z + r });
  return mesh;
}
function ball(x, y, z, r, m, sx = 1, sy = 1, sz = 1, parent = ROOT) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), m); mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function tube(points, r, m, seg = 24, closed = false, radial = 6) {
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), seg, r, radial, closed), m);
  mesh.castShadow = m !== MT.glow; ROOT.add(mesh); return mesh;
}
// A wall from a0 to a1 along one axis, with openings cut out: [from, to, bottom, top, glass?] (bottom/top above y0).
function wall(axis, at, a0, a1, y0, h, t, m, openings = []) {
  const seg = (s0, s1, b0, b1) => axis === 'x' ? box(s0, y0 + b0, at - t / 2, s1, y0 + b1, at + t / 2, m) : box(at - t / 2, y0 + b0, s0, at + t / 2, y0 + b1, s1, m);
  let cur = a0;
  [...openings].sort((p, q) => p[0] - q[0]).forEach(([s0, s1, lo, hi, glass]) => {
    if (s0 > cur) seg(cur, s0, 0, h);
    if (lo > 0) seg(s0, s1, 0, lo);
    if (hi < h) seg(s0, s1, hi, h);
    if (glass) {
      box(...(axis === 'x' ? [s0, y0 + lo, at - .02, s1, y0 + hi, at + .02] : [at - .02, y0 + lo, s0, at + .02, y0 + hi, s1]), MT.glass);
      const panes = Math.max(2, Math.round((s1 - s0) / 1.6)), mull = [];
      for (let k = 1; k < panes; k++) mull.push(s0 + (s1 - s0) * k / panes);
      if (axis === 'x') { trim(s0, y0 + lo - .04, at - t / 2 - .04, s1, y0 + lo + .02, at + t / 2 + .04); trim(s0, y0 + hi - .02, at - t / 2 - .02, s1, y0 + hi + .03, at + t / 2 + .02); mull.forEach(q => trim(q - .025, y0 + lo, at - .04, q + .025, y0 + hi, at + .04)); }
      else { trim(at - t / 2 - .04, y0 + lo - .04, s0, at + t / 2 + .04, y0 + lo + .02, s1); trim(at - t / 2 - .02, y0 + hi - .02, s0, at + t / 2 + .02, y0 + hi + .03, s1); mull.forEach(q => trim(at - .04, y0 + lo, q - .025, at + .04, y0 + hi, q + .025)); }
    }
    cur = Math.max(cur, s1);
  });
  if (a1 > cur) seg(cur, a1, 0, h);
}
// a floor or roof slab over a rectangle, with rectangular holes cut out
function slab(x0, z0, x1, z1, y0, y1, m, holes = [], o = {}) {
  let rects = [[x0, z0, x1, z1]];
  holes.forEach(([hx0, hz0, hx1, hz1]) => {
    const next = [];
    rects.forEach(([a0, b0, a1, b1]) => {
      if (hx1 <= a0 || hx0 >= a1 || hz1 <= b0 || hz0 >= b1) { next.push([a0, b0, a1, b1]); return; }
      if (hz0 > b0) next.push([a0, b0, a1, hz0]);
      if (hz1 < b1) next.push([a0, hz1, a1, b1]);
      const m0 = Math.max(b0, hz0), m1 = Math.min(b1, hz1);
      if (hx0 > a0) next.push([a0, m0, hx0, m1]);
      if (hx1 < a1) next.push([hx1, m0, a1, m1]);
    });
    rects = next;
  });
  rects.forEach(([a0, b0, a1, b1]) => box(a0, y0, b0, a1, y1, b1, m, o));
}
// a railing: gold posts, a top rail and glass, as one solid barrier 1 m high (straight, along x or z)
function railing(x0, z0, x1, z1, y) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 1.6));
  for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n); deco(x - .025, y, z - .025, x + .025, y + 1.0, z + .025, MT.gold); }
  if (x0 === x1) { box(x0 - .03, y, Math.min(z0, z1), x0 + .03, y + .97, Math.max(z0, z1), MT.glass); deco(x0 - .04, y + .97, Math.min(z0, z1), x0 + .04, y + 1.03, Math.max(z0, z1), MT.gold); }
  else { box(Math.min(x0, x1), y, z0 - .03, Math.max(x0, x1), y + .97, z0 + .03, MT.glass); deco(Math.min(x0, x1), y + .97, z0 - .04, Math.max(x0, x1), y + 1.03, z0 + .04, MT.gold); }
}
// plan shapes in (x, -z), stood up with a -90° turn about x so they extrude upwards (as in the family house)
function roundRect(x0, z0, x1, z1, r) {
  const sh = new THREE.Shape();
  sh.moveTo(x0 + r, -z0); sh.lineTo(x1 - r, -z0); if (r) sh.quadraticCurveTo(x1, -z0, x1, -z0 - r);
  sh.lineTo(x1, -z1 + r); if (r) sh.quadraticCurveTo(x1, -z1, x1 - r, -z1);
  sh.lineTo(x0 + r, -z1); if (r) sh.quadraticCurveTo(x0, -z1, x0, -z1 + r);
  sh.lineTo(x0, -z0 - r); if (r) sh.quadraticCurveTo(x0, -z0, x0 + r, -z0);
  return sh;
}
const circleShape = (x, z, r) => new THREE.Shape().absarc(x, -z, r, 0, TAU, false);
function slabShape(shape, y0, h, m, shadow = true) {
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 24 }), m);
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = y0; mesh.castShadow = shadow; mesh.receiveShadow = true; ROOT.add(mesh); return mesh;
}
function flatShape(shape, y, m) { const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), m); mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; ROOT.add(mesh); return mesh; }
function glowEdge(shape, y) {
  const pts = shape.getPoints(16).map(v => new THREE.Vector3(v.x, y, -v.y));
  return tube(pts, .035, MT.glow, pts.length * 2, true);
}

// ---- things fixed to a wall, built in the wall's own frame: u along the wall, v up, out of the wall towards the room.
// face: which way the wall's surface looks (s +z, n -z, e +x, w -x). Solid parts become colliders in world space.
function onWall(face, x, z, y = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[face];
  ROOT.add(g); g.updateMatrixWorld(true); return g;
}
const _b3 = new THREE.Box3();
function lb(g, u0, v0, d0, u1, v1, d1, m, o = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(u1 - u0), Math.abs(v1 - v0), Math.abs(d1 - d0)), m);
  mesh.position.set((u0 + u1) / 2, (v0 + v1) / 2, (d0 + d1) / 2);
  mesh.castShadow = o.shadow !== false && m !== MT.glass && m !== MT.glow; mesh.receiveShadow = true; g.add(mesh);
  if (o.solid) { mesh.updateMatrixWorld(true); _b3.setFromObject(mesh); COL.push({ x0: _b3.min.x, y0: _b3.min.y, z0: _b3.min.z, x1: _b3.max.x, y1: _b3.max.y, z1: _b3.max.z }); }
  return mesh;
}
function rr2(x0, y0, x1, y1, r) {   // a rounded rectangle in the wall's (u, v) plane
  const s = new THREE.Shape(); r = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2);
  s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s;
}
// a rounded frame standing out of the wall: the white surrounds and gold light lines round every bay in the paintings
function rim(g, cu, cv, w, h, r, band, depth, m, d = 0) {
  const outer = rr2(cu - w / 2, cv - h / 2, cu + w / 2, cv + h / 2, r);
  outer.holes.push(rr2(cu - w / 2 + band, cv - h / 2 + band, cu + w / 2 - band, cv + h / 2 - band, Math.max(.02, r - band)));
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: false, curveSegments: 10 }), m);
  mesh.position.z = d; mesh.castShadow = m !== MT.glow; mesh.receiveShadow = true; g.add(mesh); return mesh;
}
function panel(g, cu, cv, w, h, r, m, d = .01) {
  const geo = new THREE.ShapeGeometry(rr2(-w / 2, -h / 2, w / 2, h / 2, r), 10), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
  const mesh = new THREE.Mesh(geo, m); mesh.position.set(cu, cv, d); g.add(mesh); return mesh;
}
// ---- the pieces of furniture the paintings are full of
const lockerMats = new Map();
function lockers(g, u0, u1, white = false, h = 2.4) {
  const n = Math.max(1, Math.round((u1 - u0) / .5)), key = (white ? 'w' : 'b') + n;
  if (!lockerMats.has(key)) { const tex = (white ? T.lockerWhite : T.lockerBlue).clone(); tex.repeat.set(n, 1); tex.needsUpdate = true; lockerMats.set(key, new THREE.MeshStandardMaterial({ map: tex, roughness: .42, metalness: white ? 0 : .15 })); }
  lb(g, u0, 0, 0, u1, h, .5, white ? MT.soft : MT.navy, { solid: true });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(u1 - u0, h - .12), lockerMats.get(key)); front.position.set((u0 + u1) / 2, h / 2, .505); front.receiveShadow = true; g.add(front);
  lb(g, u0 - .04, h, -.02, u1 + .04, h + .06, .55, MT.gold); lb(g, u0 - .04, 0, .48, u1 + .04, .05, .53, MT.glow);
}
function bench(g, u, d0, len, back = false) {
  lb(g, u - len / 2, 0, d0, u + len / 2, .3, d0 + .62, MT.white, { solid: true });
  lb(g, u - len / 2 + .05, .02, d0 + .6, u + len / 2 - .05, .06, d0 + .63, MT.glow);
  const n = Math.max(1, Math.round(len / 1.1));
  for (let i = 0; i < n; i++) { const a = u - len / 2 + len * i / n + .03, b = u - len / 2 + len * (i + 1) / n - .03; lb(g, a, .3, d0 + .03, b, .46, d0 + .6, MT.cushion, { solid: i === 0 }); }
  if (n > 1) lb(g, u - len / 2, .3, d0 + .03, u + len / 2, .46, d0 + .6, MT.cushion, { solid: true }).visible = false;
  if (back) lb(g, u - len / 2, .46, d0, u + len / 2, .95, d0 + .16, MT.cushion, { solid: true });
}
function screenOn(g, u, v, w, h, tex, d = 0) {
  lb(g, u - w / 2 - .09, v - h / 2 - .09, d, u + w / 2 + .09, v + h / 2 + .09, d + .07, MT.gold);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat(tex)); s.position.set(u, v, d + .075); g.add(s); return s;
}
function doorOn(g, u, w = 1.8, h = 3.0) {
  const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), MT.door); s.position.set(u, h / 2, .03); g.add(s);
  lb(g, u - w / 2, 0, 0, u + w / 2, h, .03, MT.navy, { solid: true });
  rim(g, u, h / 2 + .05, w + .3, h + .25, .35, .1, .07, MT.gold);
}
function bannerOn(g, u, top, w = 1.0, h = 3.3, tip = .45) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, -h); s.lineTo(0, -h - tip); s.lineTo(-w / 2, -h); s.closePath();
  const geo = new THREE.ShapeGeometry(s), p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, 1 + p.getY(i) / (h + tip));
  const mesh = new THREE.Mesh(geo, MT.banner); mesh.position.set(u, top, .03); mesh.castShadow = true; g.add(mesh);
  lb(g, u - w / 2 - .1, top - .02, 0, u + w / 2 + .1, top + .06, .09, MT.gold);
  return mesh;
}
function plant(x, y, z, k = 1, m = MT.leaf) {   // a round potted shrub
  cyl(x, y, z, .22 * k, .45 * k, MT.white, { r2: .28 * k });
  ball(x, y + .62 * k, z, .36 * k, m, 1, .8, 1); ball(x + .14 * k, y + .82 * k, z + .06 * k, .22 * k, MT.leaf2); ball(x - .12 * k, y + .85 * k, z - .08 * k, .2 * k, MT.leaf2);
}
function tree(x, y, z, k = 1) {   // a little tree, like the ones in the atrium's planters
  cyl(x, y, z, .06 * k, 1.5 * k, MT.trunk, { r2: .04 * k });
  const r = rng(Math.round(x * 31 + z * 17) >>> 0);
  for (let i = 0; i < 7; i++) ball(x + (r() - .5) * .9 * k, y + (1.5 + r() * .9) * k, z + (r() - .5) * .9 * k, (.28 + r() * .18) * k, r() < .5 ? MT.leaf : MT.leaf2, 1, .8, 1);
}
// a trough of greenery with ivy trailing down, along x (dir 'x') or z
function trough(a0, a1, at, y, dir, side = 1) {
  const r = rng(Math.round(a0 * 13 + at * 7) >>> 0);
  if (dir === 'x') deco(a0, y - .5, at - .17, a1, y + .1, at + .17, MT.white); else deco(at - .17, y - .5, a0, at + .17, y + .1, a1, MT.white);
  const n = Math.round((a1 - a0) * 3);
  for (let i = 0; i < n; i++) {
    const a = lerp(a0 + .15, a1 - .15, (i + r()) / n), k = .14 + r() * .1;
    const [x, z] = dir === 'x' ? [a, at] : [at, a];
    ball(x, y + .12, z, k, r() < .5 ? MT.leaf : MT.leaf2, 1, .8, 1);
    if (r() < .55) { const L = .4 + r() * 1.1, o = side * (.18 + r() * .02); const [ix, iz] = dir === 'x' ? [x, at + o] : [at + o, z]; deco(ix - .05, y - L, iz - .02, ix + .05, y - .02, iz + .02, MT.ivy, { shadow: false }); }
  }
}
function chandelier(x, y, z, radii, top) {
  const g = new THREE.Group(); g.position.set(x, y, z); ROOT.add(g);
  radii.forEach((r, i) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, i ? .045 : .07, 8, 72), MT.glow); t.rotation.x = Math.PI / 2; t.position.y = i * .22; g.add(t); });
  const spin = new THREE.Group(); g.add(spin);
  const v = new THREE.Mesh(new THREE.TorusGeometry(radii[radii.length - 1] * .7, .04, 8, 56), MT.gold); spin.add(v);
  const v2 = v.clone(); v2.rotation.y = Math.PI / 2; spin.add(v2);
  const drop = new THREE.Mesh(new THREE.ConeGeometry(.12, 1.2, 12), MT.glow); drop.rotation.x = Math.PI; drop.position.y = -.5; g.add(drop);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, top - y, 6), MT.gold); rod.position.y = (top - y) / 2; g.add(rod);
  [0, 1, 2].forEach(i => { const a = i / 3 * TAU, r = radii[0]; const c = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, top - y, 4), MT.gold); c.position.set(Math.cos(a) * r * .7, (top - y) / 2, Math.sin(a) * r * .7); g.add(c); });
  const l = new THREE.PointLight(0xffe0b0, 14, 16, 1.5); l.position.y = -.8; g.add(l);
  SPIN.push(spin); return g;
}

function buildAcademy(root, { town = false } = {}) {
  ROOT = root;
  if (!town) {
    // ================================================================ THE MESA, THE LAKE AND THE CITY
    // the Academy stands on a white stone mesa above the lake, with the spire city all round
    box(-30, -40, -64, 30, -.1, 46, [MT.stone, MT.stone, MT.stone, MT.stone, MT.stone, MT.stone], { uv: 6, cam: false });
    slab(-30, -64, 30, 46, -.1, 0, MT.paving, [[-HX - .4, -.4, HX + .4, HZ + .4], [-AX - .4, AZ - .4, EX + .4, -.4]], { uv: 4, cam: false });
    // round the mesa's edge, a glass railing (jump it if you dare: the safety field brings you back)
    railing(-29.8, 45.8, 29.8, 45.8, 0); railing(-29.8, -63.8, 29.8, -63.8, 0); railing(-29.8, -63.8, -29.8, 45.8, 0); railing(29.8, -63.8, 29.8, 45.8, 0);
    glowLine(-30, -.12, 45.98, 30, -.06, 46.02); glowLine(-30.02, -.12, -64, -29.98, -.06, 46); glowLine(29.98, -.12, -64, 30.02, -.06, 46);
    { const water = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), MT.water); water.rotation.x = -Math.PI / 2; water.position.y = -40; water.receiveShadow = true; ROOT.add(water); }
    {
      const r = rng(21);
      // islands of white rock and green tops, crowned with spires, and slim arched bridges between some of them
      const isles = [];
      for (let i = 0; i < 30; i++) {
        const a = r() * TAU, d = 130 + r() * 420, x = Math.sin(a) * d, z = -10 + Math.cos(a) * d;
        if (Math.abs(x) < 40 && z > 20 && z < 120) continue;   // keep the view off the plaza open
        const R = 8 + r() * 22, top = -12 + r() * 20;
        const rock = new THREE.Mesh(new THREE.CylinderGeometry(R, R * .45, top + 40, 9), MT.rock); rock.position.set(x, (top - 40) / 2, z); ROOT.add(rock);
        const lawn = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.02, R, .8, 18), MT.grass); lawn.position.set(x, top + .4, z); ROOT.add(lawn);
        const n = 1 + Math.floor(r() * 4);
        for (let k = 0; k < n; k++) {
          const sx = x + (r() - .5) * R, sz = z + (r() - .5) * R, h = 40 + r() * (d < 220 ? 80 : 150), w = 1.6 + r() * 3.2;
          const tower = new THREE.Mesh(new THREE.CylinderGeometry(w * .5, w, h, 12), MT.spire); tower.position.set(sx, top + h / 2, sz); ROOT.add(tower);
          [.35, .62].forEach(f => { const band = new THREE.Mesh(new THREE.CylinderGeometry(w * .72, w * .78, h * .06, 12), MT.spireGlass); band.position.set(sx, top + h * f, sz); ROOT.add(band); });
          const tip = new THREE.Mesh(new THREE.ConeGeometry(w * .5, h * .5, 12), MT.spire); tip.position.set(sx, top + h * 1.25, sz); ROOT.add(tip);
          const ring = new THREE.Mesh(new THREE.TorusGeometry(w * .9, .12, 6, 24), MT.gold); ring.rotation.x = Math.PI / 2; ring.position.set(sx, top + h * .62, sz); ROOT.add(ring);
        }
        for (let k = 0; k < 5; k++) ball(x + (r() - .5) * R * 1.4, top + 1.2, z + (r() - .5) * R * 1.4, 1.2 + r() * 2, r() < .5 ? MT.leaf : MT.leaf2, 1, .8, 1);
        isles.push({ x, z, top, R });
      }
      isles.forEach((A, i) => {
        const B = isles[(i + 3) % isles.length]; if (Math.hypot(A.x - B.x, A.z - B.z) > 160 || i % 2) return;
        const y = Math.min(A.top, B.top) + 3, pts = [];
        for (let k = 0; k <= 16; k++) { const u = k / 16; pts.push(new THREE.Vector3(lerp(A.x, B.x, u), y + Math.sin(u * Math.PI) * 9, lerp(A.z, B.z, u))); }
        tube(pts, .7, MT.spire, 32).castShadow = false;
      });
      // the mountains beyond, blue with distance
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + r() * .2, d = 1000 + r() * 300, h = 120 + r() * 150; const m = new THREE.Mesh(new THREE.ConeGeometry(180 + r() * 120, h, 7), MT.mountain); m.position.set(Math.sin(a) * d, -40 + h / 2, Math.cos(a) * d); ROOT.add(m); }
    }
    
    {
      const r = rng(5);
      for (let i = 0; i < 36; i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.cloud, transparent: true, depthWrite: false, opacity: .9 }));
        const low = i < 8; s.position.set(-500 + r() * 1000, low ? -22 + r() * 8 : 70 + r() * 90, -500 + r() * 1000);
        if (Math.abs(s.position.x) < 40 && Math.abs(s.position.z + 10) < 70) s.position.x += 120;
        const k = 50 + r() * 70; s.scale.set(k, k * .5, 1); ROOT.add(s); clouds.push(s);
      }
    }

  }
  // ================================================================ THE ACADEMY HALL
  // floors: polished marble everywhere inside
  box(-HX - .4, -.1, -.4, HX + .4, 0, HZ + .4, MT.marble, { uv: 3 });
  box(-AX - .4, -.1, AZ - .4, AX + .4, 0, -.4, MT.marble, { uv: 3 });
  box(AX + .4, -.1, AZ - .4, EX + .4, 0, -.4, MT.marble, { uv: 3 });
  // gold lines set into the hall floor, and the compass under the middle skylight
  [[-19, 4.4, 19, 4.48], [-19, 13.52, 19, 13.6]].forEach(([a, b, c, d]) => glowLine(a, 0, b, c, .006, d));
  [-19, 19, -4, 4].forEach(x => glowLine(x - .04, 0, 4.4, x + .04, .006, 13.6));
  { const c = new THREE.Mesh(new THREE.CircleGeometry(4, 64), new THREE.MeshStandardMaterial({ map: T.compass, transparent: true, emissive: 0xffc461, emissiveMap: T.compass, emissiveIntensity: .7, roughness: .3, depthWrite: false })); c.rotation.x = -Math.PI / 2; c.position.set(0, .008, 9); ROOT.add(c); }

  // the walls. North (z 0): the atrium opens through the middle; upstairs, tall windows where there's sky behind.
  const BAYS = [[-21, -16], [-16, -10], [-10, -4], [4, 10], [10, 16], [16, 21]];
  const upWin = ([a, b]) => [a + .8, b - .8, M + .9, M + 4.8, true];
  wall('x', -.2, -HX - .4, HX + .4, 0, CEIL + .5, .4, MT.white, [[-AX, AX, 0, VS], ...[BAYS[0], BAYS[1], BAYS[2], BAYS[5]].map(upWin)]);
  // south (z 18): the front doors, and windows all along upstairs onto the plaza
  wall('x', HZ + .2, -HX - .4, HX + .4, 0, CEIL + .5, .4, MT.white, [[-3.2, 3.2, 0, M + 4.8], ...BAYS.map(upWin)]);
  box(-3.2, 4.3, HZ, 3.2, M + .9, HZ + .4, MT.white);   // over the doors, and the window above them
  box(-3.2, M + .9, HZ + .18, 3.2, M + 4.8, HZ + .22, MT.glass); trim(-3.2, M + .86, HZ - .04, 3.2, M + .92, HZ + .44); trim(-.025, M + .9, HZ + .16, .025, M + 4.8, HZ + .24);
  // the two ends: a big window high up in each
  wall('z', -HX - .2, -.4, HZ + .4, 0, CEIL + .5, .4, MT.white, [[4, 14, M + .9, M + 4.8, true]]);
  wall('z', HX + .2, -.4, HZ + .4, 0, CEIL + .5, .4, MT.white, [[4, 14, M + .9, M + 4.8, true]]);

  // the galleries upstairs: one all the way round, with a bridge across the mouth of the atrium
  box(-HX, M - .4, 0, HX, M, 3, MT.white); box(-HX, M - .4, 15, HX, M, HZ, MT.white);
  box(-HX, M - .4, 3, -18, M, 15, MT.white); box(18, M - .4, 3, HX, M, 15, MT.white);
  railing(-18, 3, -14, 3, M); railing(-12, 3, 12, 3, M); railing(14, 3, 18, 3, M);
  railing(-18, 15, 18, 15, M); railing(-18, 3, -18, 15, M); railing(18, 3, 18, 15, M);
  railing(-AX, 0, 2, 0, M);   // the bridge's far side, over the atrium (the walkway carries on east of it)
  glowLine(-18, M - .42, 2.98, 18, M - .36, 3.03); glowLine(-18, M - .42, 14.97, 18, M - .36, 15.02);
  glowLine(-18.03, M - .42, 3, -17.98, M - .36, 15); glowLine(17.98, M - .42, 3, 18.03, M - .36, 15);
  // planters with trailing ivy along the gallery fronts, as in the painting
  [[-18, -16.45], [-15.55, -10.45], [-9.55, -4.45], [-3.55, 3.55], [4.45, 9.55], [10.45, 15.55], [16.45, 18]].forEach(([a, b]) => { trough(a, b, 3.22, M + .1, 'x', 1); trough(a, b, 14.78, M + .1, 'x', -1); });
  trough(3.5, 14.5, -17.78, M + .1, 'z', 1); trough(3.5, 14.5, 17.78, M + .1, 'z', -1);

  // stairs up to the north gallery, one at each side
  [[12, 14], [-14, -12]].forEach(([x0, x1]) => {
    for (let i = 0; i < 20; i++) { const za = 11 - i * .4, y = (i + 1) * .25; box(x0, 0, za - .4, x1, y, za, MT.white, { cam: false }); glowLine(x0, y - .025, za - .02, x1, y + .002, za + .002); }
    [x0 + .04, x1 - .04].forEach(x => { tube([new THREE.Vector3(x, 1.0, 11.2), new THREE.Vector3(x, M + 1.0, 3.2)], .03, MT.gold, 2); for (let k = 0; k <= 4; k++) { const z = lerp(11, 3.4, k / 4), y = lerp(.25, M, k / 4); deco(x - .015, y, z - .015, x + .015, y + .95, z + .015, MT.gold); } });
  });

  // pilasters between the bays, with gold light strips and the navy banners
  [-16, -10, -4, 4, 10, 16].forEach(px => {
    [[2.6, 3.3, 's'], [14.7, 15.4, 'n']].forEach(([z0, z1, f]) => {
      box(px - .4, 0, z0, px + .4, CEIL, z1, MT.white);
      const zf = f === 's' ? z1 : z0, o = f === 's' ? .012 : -.012;
      [-.32, .32].forEach(dx => glowLine(px + dx - .025, .1, zf - .01 + o, px + dx + .025, CEIL - .1, zf + .01 + o));
      bannerOn(onWall(f, px, zf + o * 2), 0, 9.9);
    });
  });
  // The bays. Downstairs: rounded white surrounds edged in gold light round lockers, doors and star-map screens,
  // with benches in front. Upstairs: lounges with sofas and plants, under the tall windows.
  function hallBay(face, cx, wz, bw, kind, upKind, seed) {
    const g = onWall(face, cx, wz);
    rim(g, 0, 1.95, bw - .55, 3.9, .55, .16, .1, MT.white);
    rim(g, 0, 1.95, bw - .9, 3.55, .42, .035, .12, MT.glow);
    if (kind === 'lockers') { const n = Math.floor((bw - 1.4) / .5); lockers(g, -n * .25, n * .25); bench(g, 0, 1.35, Math.min(2.6, bw - 2)); }
    if (kind === 'screen') { screenOn(g, 0, 2.15, Math.min(3.4, bw - 1.8), 1.85, STARS[seed % 3]); bench(g, 0, 1.3, Math.min(3, bw - 1.6)); }
    if (kind === 'door') { doorOn(g, -bw * .2); bench(g, bw * .2, 1.25, 1.8); }
    if (kind === 'cabinet') {
      lb(g, -1.7, 0, 0, 1.7, .9, .55, MT.white, { solid: true }); lb(g, -1.7, .9, 0, 1.7, 2.8, .55, MT.glass, { solid: true }); lb(g, -1.72, 2.8, -.02, 1.72, 2.9, .57, MT.gold);
      lb(g, -1.6, 1.75, .05, 1.6, 1.79, .5, MT.glass);
      [-1.1, -.4, .4, 1.1].forEach((u, i) => { const cup = new THREE.Mesh(new THREE.CylinderGeometry(.13, .06, .26, 14), MT.gold); cup.position.set(u, 1.13 + (i % 2) * .85, .28); g.add(cup); const st = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, .1, 10), MT.gold); st.position.set(u, .95 + (i % 2) * .85, .28); g.add(st); });
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(.18), MT.glow); star.position.set(0, 2.3, .28); g.add(star); SPIN.push(star);
    }
    if (kind === 'wanted') { panel(g, -1.2, 2.0, 1.1, 1.45, .05, new THREE.MeshStandardMaterial({ map: T.wanted, roughness: .9 }), .02); screenOn(g, 1.0, 2.1, 1.9, 1.2, STARS[(seed + 1) % 3]); bench(g, 0, 1.3, 2.6); }
    // upstairs
    const u = onWall(face, cx, wz, M);
    if (upKind === 'window') { rim(u, 0, 2.85, bw - 1.25, 4.35, 1.1, .16, .1, MT.white); rim(u, 0, 2.85, bw - 1.55, 4.05, .95, .035, .12, MT.glow); }
    else { panel(u, 0, 2.85, bw - 1.6, 3.9, .9, MT.lounge, .02); rim(u, 0, 2.85, bw - 1.25, 4.35, 1.1, .16, .1, MT.white); rim(u, 0, 2.85, bw - 1.55, 4.05, .95, .035, .12, MT.glow); }
    lb(u, -1.3, 0, .25, 1.3, .42, 1.05, MT.cushion, { solid: true }); lb(u, -1.3, .42, .25, 1.3, .95, .45, MT.cushion, { solid: true });
    [-1.38, 1.38].forEach(a => lb(u, a - .1, 0, .25, a + .1, .62, 1.05, MT.navy, { solid: true }));
    const table = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .06, 28), MT.white); table.position.set(0, .45, 1.75); u.add(table);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.08, .2, .42, 12), MT.gold); leg.position.set(0, .21, 1.75); u.add(leg);
    [[-bw / 2 + 1.1, .55], [bw / 2 - 1.1, .55]].forEach(([pu, pd]) => { const p = new THREE.Vector3(pu, 0, pd).applyMatrix4(u.matrixWorld); plant(p.x, M, p.z, 1.1); });
  }
  const NORTH = ['lockers', 'screen', 'door', 'door', 'lockers', 'screen'], SOUTH = ['screen', 'lockers', 'cabinet', 'screen', 'lockers', 'door'];
  BAYS.forEach(([a, b], i) => {
    hallBay('s', (a + b) / 2, 0, b - a, NORTH[i], i === 3 || i === 4 ? 'lounge' : 'window', i);
    hallBay('n', (a + b) / 2, HZ, b - a, SOUTH[i], 'window', i + 2);
  });
  // the ends of the hall, under the side galleries: the Gravity Thief's wanted poster in the west, a great chart in the east
  {
    const w = onWall('e', -HX, 9); rim(w, 0, 1.95, 9.4, 3.9, .55, .16, .1, MT.white); rim(w, 0, 1.95, 9.05, 3.55, .42, .035, .12, MT.glow);
    hallBayEnd(w, 'wanted');
    const e = onWall('w', HX, 9); rim(e, 0, 1.95, 9.4, 3.9, .55, .16, .1, MT.white); rim(e, 0, 1.95, 9.05, 3.55, .42, .035, .12, MT.glow);
    hallBayEnd(e, 'chart');
    [onWall('e', -HX, 9, M), onWall('w', HX, 9, M)].forEach(u => { rim(u, 0, 2.85, 10.3, 4.35, 1.1, .16, .1, MT.white); rim(u, 0, 2.85, 10, 4.05, .95, .035, .12, MT.glow); });
  }
  function hallBayEnd(g, kind) {
    if (kind === 'wanted') { panel(g, -2.6, 2.0, 1.1, 1.45, .05, new THREE.MeshStandardMaterial({ map: T.wanted, roughness: .9 }), .02); lockers(g, -1.5, 1.5); bench(g, 0, 1.35, 3); panel(g, 2.6, 2.0, 1.1, 1.45, .05, new THREE.MeshStandardMaterial({ map: T.wanted, roughness: .9 }), .02); }
    else { screenOn(g, 0, 2.2, 5.4, 2.6, STARS[1]); bench(g, -2.2, 1.4, 2.4); bench(g, 2.2, 1.4, 2.4); }
  }
  // the ceiling: three rounded skylights, the middle one round, each with a gold ring chandelier under it
  {
    const sh = roundRect(-HX - .4, -.4, HX + .4, HZ + .4, 0);
    const holes = [roundRect(-17.5, 4.2, -8.5, 13.8, 3), circleShape(0, 9, 4.3), roundRect(8.5, 4.2, 17.5, 13.8, 3)];
    holes.forEach(h => sh.holes.push(h));
    slabShape(sh, CEIL, .5, MT.white, false);
    box(-HX - .4, CEIL, -.4, HX + .4, CEIL + .5, HZ + .4, MT.white, { hidden: true, cam: false });
    holes.forEach(h => { flatShape(h, CEIL + .48, MT.vault); glowEdge(h, CEIL - .02); });
    // a raised lip round each skylight, and gold ribs across the glass
    [[-13, 4.5], [13, 4.5]].forEach(([x, hw]) => { [-1.5, 1.5].forEach(dx => deco(x + dx - .04, CEIL + .48, 4.2, x + dx + .04, CEIL + .56, 13.8, MT.gold, { shadow: false })); deco(x - hw, CEIL + .48, 8.96, x + hw, CEIL + .56, 9.04, MT.gold, { shadow: false }); });
    chandelier(-13, 9.4, 9, [2.6, 2.0, 1.4], CEIL); chandelier(0, 9.2, 9, [3.3, 2.6, 1.9, 1.2], CEIL); chandelier(13, 9.4, 9, [2.6, 2.0, 1.4], CEIL);
    glowEdge(roundRect(-HX - .4, -.4, HX + .4, HZ + .4, 0), CEIL + .52);
  }
  // the front: a rounded canopy over the doors and the Academy's name in gold
  {
    slabShape(roundRect(-6, HZ + .4, 6, HZ + 3.6, 1.6), 4.4, .3, MT.white); glowEdge(roundRect(-6, HZ + .4, 6, HZ + 3.6, 1.6), 4.38);
    const name = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = GOLD; g.font = '700 82px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CELEDONIA  ACADEMY', w / 2, h / 2 + 4); });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.5), new THREE.MeshStandardMaterial({ map: name, transparent: true, emissive: 0xffc461, emissiveMap: name, emissiveIntensity: .8 })); s.position.set(0, 10.6, HZ + .42); ROOT.add(s);
    // the doors stand open, gold-framed glass
    trim(-3.3, 0, HZ - .05, -3.15, 4.35, HZ + .45); trim(3.15, 0, HZ - .05, 3.3, 4.35, HZ + .45); trim(-3.3, 4.25, HZ - .05, 3.3, 4.38, HZ + .45);
    deco(-3.15, 0, HZ + .4, -1.9, 4.2, HZ + .45, MT.glass); deco(1.9, 0, HZ + .4, 3.15, 4.2, HZ + .45, MT.glass);
  }

  // ================================================================ THE ATRIUM
  // the west side: big windows onto the lake and the spires, lockers between, all under a glass vault
  const WEST = [{ z0: -1, z1: -14, k: 'window' }, { z0: -15, z1: -23, k: 'lockers' }, { z0: -24, z1: -37, k: 'window' }, { z0: -38, z1: -44, k: 'lockers' }, { z0: -45, z1: -55.6, k: 'window' }];
  const CLASSES = [
    { id: 'A1', name: 'Classroom A1 · Star Charts', z0: -10, z1: -20, seed: 0 },
    { id: 'A2', name: 'Classroom A2 · Flight Theory', z0: -26, z1: -36, seed: 1 },
    { id: 'A3', name: 'A3 · The Gravity Lab', z0: -41, z1: -51, seed: 2, lab: true },
  ];
  const EAST = [{ z0: -1, z1: -9, k: 'lockers' }, CLASSES[0], { z0: -21, z1: -25, k: 'lockers' }, CLASSES[1], { z0: -37, z1: -40, k: 'screen' }, CLASSES[2], { z0: -52, z1: -55.6, k: 'lockers' }];
  wall('z', -AX - .2, AZ - .4, -.4, 0, VS, .4, MT.white, WEST.filter(s => s.k === 'window').map(s => [s.z1 + .2, s.z0 - .2, .5, 9.6, true]));
  // the far end: a tall window, and the vault's end in glass above
  wall('x', AZ - .2, -AX - .4, EX + .4, 0, VS, .4, MT.white, [[-2.6, 2.6, .8, 9.4, true]]);
  // the east side, downstairs: the glass fronts of the classrooms; upstairs, the walkway along the block of rooms above
  wall('z', AX + .2, AZ - .4, -.4, 0, M, .4, MT.white, CLASSES.flatMap(R => { const c = (R.z0 + R.z1) / 2; return [[R.z1 + .4, c - 1.3, 0, 3.8, true], [c - 1.3, c + 1.3, 0, 3.0], [c + 1.3, R.z0 - .4, 0, 3.8, true]]; }));
  box(AX, M, AZ - .4, EX + .4, VS, -.4, MT.white);   // the floor of rooms upstairs (closed), and the atrium's east wall above the walkway
  box(2, M - .4, AZ, AX, M, 0, MT.white);             // the walkway
  railing(2, -.02, 2, AZ, M); glowLine(1.97, M - .42, AZ, 2.0, M - .36, 0);
  // pilasters, banners and the gold strips
  const WP = [-14.5, -23.5, -37.5, -44.5], EP = [-9.5, -20.5, -25.5, -36.5, -40.5, -51.5];
  WP.forEach(z => { box(-AX, 0, z - .45, -AX + .4, VS, z + .45, MT.white); [-.35, .35].forEach(dz => glowLine(-AX + .4, .1, z + dz - .025, -AX + .42, VS - .1, z + dz + .025)); bannerOn(onWall('e', -AX + .43, z), 0, 9.7); });
  EP.forEach(z => {
    box(AX - .4, 0, z - .45, AX, M - .4, z + .45, MT.white); box(AX - .35, M, z - .45, AX, VS, z + .45, MT.white);
    [-.35, .35].forEach(dz => { glowLine(AX - .42, .1, z + dz - .025, AX - .4, M - .5, z + dz + .025); glowLine(AX - .37, M + .1, z + dz - .025, AX - .35, VS - .1, z + dz + .025); });
    bannerOn(onWall('w', AX - .38, z), 0, 9.6);
  });
  [0, AZ].forEach(z => { box(-AX, 0, z === 0 ? -.4 : z, -AX + .4, VS, z === 0 ? .2 : z + .6, MT.white); });
  // west: frames round the windows with long benches below; white lockers between
  WEST.forEach(s => {
    const zc = (s.z0 + s.z1) / 2, len = s.z0 - s.z1, g = onWall('e', -AX, zc);
    if (s.k === 'window') {
      rim(g, 0, 5.05, len - .2, 9.4, 1.4, .18, .12, MT.white); rim(g, 0, 5.05, len - .6, 9.0, 1.2, .035, .14, MT.glow);
      bench(g, 0, .02, len - 1.4, true);
    } else {
      rim(g, 0, 1.75, len - .6, 3.5, .5, .16, .1, MT.white); rim(g, 0, 1.75, len - .95, 3.15, .38, .035, .12, MT.glow);
      const n = Math.floor((len - 1.6) / .5); lockers(g, -n * .25, n * .25, true);
      const up = onWall('e', -AX, zc, M); trough(s.z1 + .6, s.z0 - .6, -AX + .2, M + .6, 'z', 1); void up;
    }
  });
  // east: blue lockers and a star chart between the classrooms; lounge windows upstairs behind the walkway
  EAST.forEach((s, i) => {
    const zc = (s.z0 + s.z1) / 2, len = s.z0 - s.z1, g = onWall('w', AX, zc);
    if (s.k === 'lockers') { const n = Math.floor((len - .8) / .5); lockers(g, -n * .25, n * .25); }
    if (s.k === 'screen') { screenOn(g, 0, 2.1, len - 1.2, 1.6, STARS[2]); }
    if (s.id) {
      rim(g, 0, 2.05, len - .3, 4.1, .55, .12, .08, MT.gold);
      const sg = onWall('w', AX - .01, s.z0 - .2); panel(sg, -.6, 2.6, .5, .6, .06, new THREE.MeshStandardMaterial({ map: plate(s.id), emissive: 0xffffff, emissiveMap: plate(s.id), emissiveIntensity: .25, roughness: .4 }), 0);
      // the glass doors stand open, swung back against the glass
      const c = (s.z0 + s.z1) / 2; trim(AX - .05, 0, c - 1.32, AX + .45, 3.05, c - 1.2); trim(AX - .05, 0, c + 1.2, AX + .45, 3.05, c + 1.32); trim(AX - .05, 2.98, c - 1.3, AX + .45, 3.08, c + 1.3);
    }
    const up = onWall('w', AX - .35, zc, M), w = Math.min(len - 1.4, 6);
    if (len > 3) { panel(up, 0, 2.5, w, 3.2, .8, MT.lounge, .02); rim(up, 0, 2.5, w + .35, 3.55, 1, .16, .1, MT.white); rim(up, 0, 2.5, w + .05, 3.25, .85, .035, .12, MT.glow); }
    trough(s.z1 + .5, s.z0 - .5, 1.78, M + .05, 'z', -1);
    if (i % 2 === 0 && len > 5) { const p = new THREE.Vector3(.0, 0, .55).applyMatrix4(up.matrixWorld); plant(p.x, M, p.z, 1.05); }
  });
  // down the middle: planter benches with little trees, and gold lines in the floor
  [-12, -24, -36].forEach(z => {
    box(-1.9, 0, z - 1.1, 1.9, .3, z + 1.1, MT.white); glowLine(-1.92, .02, z - 1.12, 1.92, .06, z + 1.12).scale.set(1, 1, 1);
    [[-1.85, z - 1.05, 1.85, z - .62], [-1.85, z + .62, 1.85, z + 1.05], [-1.85, z - .62, -1.42, z + .62], [1.42, z - .62, 1.85, z + .62]].forEach(([a, b, c, d]) => box(a, .3, b, c, .46, d, MT.cushion, { cam: false }));
    box(-1.4, .3, z - .6, 1.4, 1.0, z + .6, MT.white, { cam: false }); deco(-1.3, 1.0, z - .5, 1.3, 1.04, z + .5, mat(0x5b4a3a, { roughness: 1 }));
    tree(-.7, 1.0, z, 1.05); tree(.7, 1.0, z, .9);
  });
  [-2.3, 2.3].forEach(x => glowLine(x - .03, 0, AZ + 1, x + .03, .006, -.4));
  [-6, -18, -30, -42].forEach(z => glowLine(-2.3, 0, z - .03, 2.3, .006, z + .03));
  // the glass vault: white ribs every few metres, thick bands with gold light lines, and gold rings hanging down it
  {
    const len = -AZ;
    const v = new THREE.Mesh(new THREE.CylinderGeometry(AX, AX, len, 40, 1, true, Math.PI / 2, Math.PI), MT.vault);
    v.rotation.x = Math.PI / 2; v.scale.z = VR / AX; v.position.set(0, VS, AZ / 2); ROOT.add(v);
    const arc = (z, sh = 0) => { const p = []; for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI; p.push(new THREE.Vector3(Math.cos(a) * (AX - sh), VS + Math.sin(a) * (VR - sh), z)); } return p; };
    for (let z = 0; z >= AZ; z -= 4) tube(arc(z), .07, MT.white, 32);
    [-12, -24, -36, -48].forEach(z => { tube(arc(z), .28, MT.white, 40, false, 10); tube(arc(z, .3), .05, MT.glow, 40); });
    [Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4].forEach(a => { const r = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, len, 6), MT.white); r.rotation.x = Math.PI / 2; r.position.set(Math.cos(a) * AX, VS + Math.sin(a) * VR, AZ / 2); ROOT.add(r); });
    // the vault's two ends, in glass
    const cap = new THREE.Shape(); cap.moveTo(-AX, 0); for (let k = 0; k <= 24; k++) { const a = Math.PI - k / 24 * Math.PI; cap.lineTo(Math.cos(a) * AX, Math.sin(a) * VR); }
    [-.05, AZ - .05].forEach(z => { const m = new THREE.Mesh(new THREE.ShapeGeometry(cap), MT.vault); m.position.set(0, VS, z); ROOT.add(m); });
    box(-AX - .4, VS, AZ - .4, AX + .4, VS + VR + .2, AZ - .05, MT.white, { hidden: true, cam: false });
    // the vault holds you in if you fly up into it
    box(-AX, VS + VR, AZ, AX, VS + VR + .3, 0, MT.vault, { hidden: true, cam: false });
    [-6, -18, -30, -42].forEach(z => chandelier(0, 11.4, z, [1.5, 1.05, .6], VS + VR));
  }
  // the armillary at the far end: gold rings turning round a glowing star, on a white plinth
  const armillary = new THREE.Group();
  {
    const z = -52.4;
    cyl(0, 0, z, 1.35, .25, MT.white, { solid: true }); cyl(0, .25, z, 1.1, .7, MT.white, { solid: true, r2: .95 }); glowEdge(circleShape(0, z, 1.36), .27);
    cyl(0, .95, z, .09, 1.6, MT.gold);
    armillary.position.set(0, 3.4, z); ROOT.add(armillary);
    [[1.35, 0, 0], [1.15, Math.PI / 2, 0], [.95, Math.PI / 3, Math.PI / 4]].forEach(([r, a, b]) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, .05, 10, 80), MT.gold); t.rotation.set(a, b, 0); armillary.add(t); });
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.5, .08, 10, 80), MT.glow); band.rotation.x = Math.PI / 2 - .4; armillary.add(band);
    ball(0, 0, 0, .28, MT.glow, 1, 1, 1, armillary);
    const L = new THREE.PointLight(0xffe0a0, 10, 12, 1.6); L.position.set(0, 3.4, z + 1); ROOT.add(L);
  }

  // ================================================================ THE CLASSROOMS
  const labFloat = [];
  CLASSES.forEach(R => {
    const c = (R.z0 + R.z1) / 2, r = rng(40 + R.seed);
    wall('x', R.z0 + .15, AX + .4, EX, 0, M, .3, MT.white); wall('x', R.z1 - .15, AX + .4, EX, 0, M, .3, MT.white);
    // desks in rows facing the big chart on the far wall
    [6.2, 8.2, 10.2].forEach(x => [c - 2.8, c, c + 2.8].forEach(z => {
      if (R.lab && x === 8.2 && z === c) return;   // the gravity well stands in the middle of the lab
      box(x - .35, 0, z - .8, x + .35, .78, z + .8, MT.desk, { hidden: true, cam: false });
      const top = deco(x - .35, .72, z - .8, x + .35, .78, z + .8, MT.desk); glowLine(x + .34, .72, z - .8, x + .36, .74, z + .8);
      [[-.3, -.72], [-.3, .72], [.3, -.72], [.3, .72]].forEach(([dx, dz]) => deco(x + dx - .02, 0, z + dz - .02, x + dx + .02, .72, z + dz + .02, MT.gold));
      [-.4, .4].forEach(dz => { const ch = new THREE.Group(); ch.position.set(x - .7, 0, z + dz); ROOT.add(ch); const seat = new THREE.Mesh(new THREE.BoxGeometry(.44, .07, .44), MT.cushion); seat.position.y = .46; ch.add(seat); const back = new THREE.Mesh(new THREE.BoxGeometry(.06, .46, .42), MT.cushion); back.position.set(-.2, .75, 0); ch.add(back); const stem = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .44, 6), MT.gold); stem.position.y = .22; ch.add(stem); ch.traverse(o => { o.castShadow = true; });
        if (R.lab) labFloat.push({ o: ch, y: ch.position.y, ph: r() * TAU, k: .6 + r() * .8 }); });
      void top;
    }));
    // the teacher's desk and the chart
    box(11.6, 0, c - 1.4, 12.2, .9, c + 1.4, MT.white); deco(11.55, .9, c - 1.5, 12.25, .95, c + 1.5, MT.gold);
    const g = onWall('w', EX, c);
    screenOn(g, 0, 2.4, 4.2, 2.2, STARS[R.seed]);
    rim(g, 0, 2.4, 5.2, 3.2, .5, .1, .06, MT.glow);
    const sign = canvasTex(512, 64, (q, w, h) => { q.fillStyle = '#2d4a70'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '700 40px Fredoka, sans-serif'; q.fillText(R.name.toUpperCase(), w / 2, h / 2); });
    panel(g, 0, 4.1, 4.4, .55, .05, new THREE.MeshStandardMaterial({ map: sign, transparent: true, roughness: .5 }), .02);
    // windows out onto the lake, either side of the chart
    wall('z', EX + .2, R.z1 - .3, R.z0 + .3, 0, M, .4, MT.white, [[R.z1 + .8, R.z1 + 2.4, 1, 3.8, true], [R.z0 - 2.4, R.z0 - .8, 1, 3.8, true]]);
    // a ring of light on the ceiling
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.8, .05, 8, 64), MT.glow); ring.rotation.x = Math.PI / 2; ring.position.set(8.6, M - .08, c); ROOT.add(ring);
    const L = new THREE.PointLight(0xfff0d6, 9, 12, 1.5); L.position.set(8.6, 4, c); ROOT.add(L);
    [[4.8, R.z0 - .6], [4.8, R.z1 + .6], [12.5, R.z0 - .6]].forEach(([x, z]) => plant(x, 0, z, 1.05));
    if (R.lab) {
      // the gravity well: a pedestal and a glowing orb wrapped in turning rings. Books, a globe and the chairs float.
      cyl(8.2, 0, c, .7, .5, MT.white, { solid: true }); glowEdge(circleShape(8.2, c, .71), .5);
      const well = new THREE.Group(); well.position.set(8.2, 1.8, c); ROOT.add(well);
      ball(0, 0, 0, .35, new THREE.MeshStandardMaterial({ color: 0xd9c4ff, emissive: 0xa77bff, emissiveIntensity: 2 }), 1, 1, 1, well);
      [.7, .9, 1.1].forEach((rr, i) => { const t = new THREE.Mesh(new THREE.TorusGeometry(rr, .03, 8, 60), i === 1 ? MT.glow : MT.gold); t.rotation.set(i * .9, i * .5, 0); well.add(t); });
      SPIN.push(well);
      const vl = new THREE.PointLight(0xc6a6ff, 8, 9, 1.6); vl.position.set(8.2, 1.8, c); ROOT.add(vl);
      const books = [0xc8201c, 0x2d4a70, 0x6aa55a, 0xe3bf76, 0x9b6bff, 0xf2a9c6];
      for (let i = 0; i < 14; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(.22, .05 + r() * .04, .3), mat(books[i % books.length], { roughness: .7 }));
        b.position.set(5.4 + r() * 6.8, 1.6 + r() * 2.4, R.z1 + 1 + r() * 8); b.rotation.set(r() * TAU, r() * TAU, 0); b.castShadow = true; ROOT.add(b);
        labFloat.push({ o: b, y: b.position.y, ph: r() * TAU, k: .4 + r() * .6, spin: .3 + r() });
      }
      const globe = ball(10.8, 2.6, c + 2, .3, mat(0x4f8fd6, { roughness: .4 })); labFloat.push({ o: globe, y: 2.6, ph: 1, k: .5, spin: .6 });
    }
  });

  if (!town) {
    // ================================================================ THE FRONT PLAZA
    {
      // a long reflecting pool with a low white rim, lamps and trees in round planters
      box(-3.6, 0, 26, 3.6, .45, 26.3, MT.white); box(-3.6, 0, 35.7, 3.6, .45, 36, MT.white); box(-3.6, 0, 26.3, -3.3, .45, 35.7, MT.white); box(3.3, 0, 26.3, 3.6, .45, 35.7, MT.white);
      glowEdge(roundRect(-3.6, 26, 3.6, 36, 0), .46);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 9.4), mat(0x7cc3e8, { roughness: .05, metalness: .3, transparent: true, opacity: .9 })); pool.rotation.x = -Math.PI / 2; pool.position.set(0, .3, 31); ROOT.add(pool);
      box(-3.3, 0, 26.3, 3.3, .2, 35.7, MT.soft, { cam: false });
      [[-10, 24], [10, 24], [-10, 36], [10, 36], [-22, 30], [22, 30]].forEach(([x, z]) => { cyl(x, 0, z, 1.3, .55, MT.white, { solid: true, r2: 1.4 }); glowEdge(circleShape(x, z, 1.42), .56); tree(x, .55, z, 1.6); });
      [-16, -6, 6, 16].forEach(x => [21, 40].forEach(z => { cyl(x, 0, z, .07, 4.4, MT.white, { solid: true }); ball(x, 4.5, z, .2, MT.glow); }));
      [[-14, 30], [14, 30]].forEach(([x, z]) => { const g = onWall('e', x, z); bench(g, 0, 0, 3); });
      [[-26, 10], [26, 10], [-26, -20], [24, -30], [-24, -45], [22, -50], [-12, -58], [20, -10]].forEach(([x, z]) => tree(x, 0, z, 1.8));
    }
  }
  return { BAYS, upWin, hallBay, NORTH, hallBayEnd, WEST, CLASSES, EAST, WP, armillary, labFloat };
}

export { CAM, GOLD, T, lockerTex, starTex, STARS, plate, mat, MT, screenMat, basic, COL, uvScale, box, deco, trim, glowLine, cyl, ball, tube, wall, slab, railing, roundRect, circleShape, slabShape, flatShape, glowEdge, onWall, _b3, lb, rr2, rim, panel, lockerMats, lockers, bench, screenOn, doorOn, bannerOn, plant, tree, trough, chandelier, SPIN, clouds, buildAcademy, M, CEIL, HX, HZ, AX, AZ, VS, VR, EX };
