// Gravity Thief · the family house in 3D.
// Built from Anadel's sketch of the second floor: Lucio's and Arduan's rooms at the top by the stairs,
// Mom's and Day's rooms in the middle, the kitchen and the living room at the bottom, and balconies off
// Arduan's room, Mom's room and right round the kitchen and living room. Downstairs: the entrance hall,
// Mom's art studio, the garage and a laundry. Walk, jump off the balconies, and fly.
//
// Plan coordinates, in metres, looking down on the sketch: x runs left to right, z runs top to bottom,
// y is up. The house fills x 0–16, z 0–15.5. The first floor is at y 0, the second floor at y 3.2.
import * as THREE from 'three';
import { LOOKS, makeRig, pose, canvasTex, nameTag } from './cast3d.js';
import { SpriteBody, ARDUAN_SHEETS } from './sprite3d.js';
import './race3d.js';   // the two 3D races: walk into a portal in the garden to start one (window.GravityRace)
import { Arcade } from './arcade3d.js';   // the Gravity Arcade: three more games through portals in the garden

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const damp = (dt, k) => 1 - Math.exp(-dt * k);
const wrap = d => ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const F2 = 3.2;          // second-floor level
const ROOF = 6.0;        // underside of the roof
const EXT = .2, INT = .12; // wall thickness: outside, inside
const DOOR_H = 2.2;

// ---------------------------------------------------------------- scene
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd6e6f2, 140, 950);
const camera = new THREE.PerspectiveCamera(62, 1, .05, 1400);

// sky: a soft gradient dome
// (up in the upside-down house it turns over with you and goes violet: see SKY_DAY and SKY_DUSK)
const SKY_DAY = [0x4f8fd6, 0xa9d1f0, 0xf6e2c8].map(c => new THREE.Color(c)), SKY_DUSK = [0x3b2f86, 0xb7a2ee, 0xffc7b0].map(c => new THREE.Color(c));
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: SKY_DAY[0].clone() }, mid: { value: SKY_DAY[1].clone() }, low: { value: SKY_DAY[2].clone() }, flip: { value: 1 } },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top, mid, low; uniform float flip; varying vec3 vP; void main(){ float h = normalize(vP).y * flip; vec3 c = h > .12 ? mix(mid, top, smoothstep(.12,.7,h)) : mix(low, mid, smoothstep(-.05,.12,h)); gl_FragColor = vec4(c,1.); }',
});
{ const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), skyMat); sky.renderOrder = -1; scene.add(sky); }
const hemi = new THREE.HemisphereLight(0xdcebff, 0x8d7b62, 1.45); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
sun.position.set(-30, 48, 38); sun.target.position.set(8, 0, 8);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 140 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
scene.add(sun, sun.target);
// warm room lights, so the rooms glow from inside
[[3.5, 1.9, 2.2], [3.5, 1.9, 10], [8.6, 2.3, 8], [13, 2.3, 4], [13, 2.3, 11.5],
 [3.5, F2 + 2.3, 2.2], [13, F2 + 2.3, 2.2], [3.5, F2 + 2.3, 7], [13, F2 + 2.3, 7], [3.5, F2 + 2.3, 12.5], [12, F2 + 2.3, 12.5], [8.6, F2 + 2.4, 5]]
  .forEach(([x, y, z]) => { const l = new THREE.PointLight(0xffe2bd, 9, 9, 1.6); l.position.set(x, y, z); scene.add(l); });

// ---------------------------------------------------------------- textures
const T = {
  wood: canvasTex(256, 256, (g, w, h) => {
    const r = rng(7);
    for (let y = 0; y < h; y += 32) for (let x = -((y / 32) % 2) * 96; x < w; x += 192) {
      const c = 150 + r() * 40 | 0; g.fillStyle = `rgb(${c},${c * .72 | 0},${c * .48 | 0})`; g.fillRect(x, y, 192, 32);
      g.strokeStyle = 'rgba(60,35,15,.35)'; g.lineWidth = 2; g.strokeRect(x, y, 192, 32);
      for (let i = 0; i < 5; i++) { g.strokeStyle = `rgba(90,55,25,${.08 + r() * .1})`; g.beginPath(); const yy = y + 4 + r() * 24; g.moveTo(x, yy); g.bezierCurveTo(x + 60, yy + r() * 6 - 3, x + 120, yy + r() * 6 - 3, x + 192, yy); g.stroke(); }
    }
  }, true),
  tile: canvasTex(128, 128, (g) => { for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#e9e5dd' : '#f6f3ee'; g.fillRect(x * 32, y * 32, 32, 32); } g.strokeStyle = '#cfc8bb'; g.lineWidth = 2; for (let i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } }, true),
  concrete: canvasTex(128, 128, (g, w, h) => { const r = rng(3); g.fillStyle = '#a9aaa6'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const c = 140 + r() * 60 | 0; g.fillStyle = `rgba(${c},${c},${c},.35)`; g.fillRect(r() * w, r() * h, 2, 2); } }, true),
  grass: canvasTex(256, 256, (g, w, h) => { const r = rng(11); g.fillStyle = '#6f9e4f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const c = r(); g.fillStyle = c > .6 ? 'rgba(140,190,90,.5)' : c > .3 ? 'rgba(80,125,55,.5)' : 'rgba(165,200,110,.35)'; g.fillRect(r() * w, r() * h, 1.5, 4); } }, true),
  paving: canvasTex(128, 128, (g) => { g.fillStyle = '#cdc6b8'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#aaa294'; g.lineWidth = 3; for (let i = 0; i <= 128; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } }, true),
  road: canvasTex(128, 128, (g) => { g.fillStyle = '#3d4045'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#e8d27a'; g.fillRect(0, 60, 56, 8); }, true),
  windows: canvasTex(64, 128, (g, w, h) => { const r = rng(5); g.fillStyle = '#25304a'; g.fillRect(0, 0, w, h); for (let y = 4; y < h; y += 8) for (let x = 4; x < w; x += 8) { const on = r(); g.fillStyle = on > .5 ? (on > .82 ? '#ffe3b0' : '#aeeaff') : '#323d5c'; g.fillRect(x, y, 5, 5); } }, true),
};
function art(seed, w = 256, h = 256, palette) {
  return canvasTex(w, h, (g) => {
    const r = rng(seed), P = palette || ['#f2b880', '#e86f68', '#6cc3c9', '#3f5d8a', '#f7e5b7', '#9d7ed6', '#7fbf7f'];
    const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, P[seed % P.length]); bg.addColorStop(1, P[(seed + 3) % P.length]);
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      g.globalAlpha = .45 + r() * .5; g.fillStyle = P[(r() * P.length) | 0];
      if (r() > .5) { g.beginPath(); g.arc(r() * w, r() * h, 10 + r() * w * .25, 0, TAU); g.fill(); }
      else { g.save(); g.translate(r() * w, r() * h); g.rotate(r() * TAU); g.fillRect(-w * .2, -8, w * .4 + r() * w * .2, 10 + r() * 30); g.restore(); }
    }
    g.globalAlpha = 1; g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 3; g.beginPath();
    for (let x = 0; x <= w; x += 8) g.lineTo(x, h * .55 + Math.sin(x * .05 + seed) * h * .12); g.stroke();
  });
}
function poster(title, sub, a, b) {
  return canvasTex(192, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(w / 2, h * .42, 20 + i * 14, 34 + i * 18, 0, 0, TAU); g.stroke(); }
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 24px Fredoka, sans-serif'; g.fillText(title, w / 2, h - 52);
    g.font = '600 14px Fredoka, sans-serif'; g.fillText(sub, w / 2, h - 28);
  });
}

// ---------------------------------------------------------------- materials
// THEME is null while the ground world is built. While the upside-down house is built it holds that world's
// colours: every material made then is washed towards lilac and given a faint glow of its own.
let THEME = null;
function themed(color, o) {
  if (!THEME) return { color, ...o };
  const c = new THREE.Color(color ?? 0xffffff).lerp(THEME.wash, THEME.k);
  return { emissive: c.clone().multiplyScalar(THEME.glow), ...o, color: c };
}
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ roughness: .75, metalness: 0, ...themed(color, o) });
const tmat = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: .8, ...themed(o.color ?? 0xffffff, o) });
const makeMT = () => ({
  plaster: mat(0xf7f4ee, { roughness: .35 }), inner: mat(0xf8f5ef), trim: mat(0xc9a66b, { metalness: .65, roughness: .3 }), dark: mat(0x2a2d33, { roughness: .5 }),
  wood: tmat(T.wood), woodDark: mat(0x6b4a33), woodLight: mat(0xc99d6c), tile: tmat(T.tile, { roughness: .35 }),
  concrete: tmat(T.concrete), grass: tmat(T.grass, { roughness: 1 }), paving: tmat(T.paving), road: tmat(T.road),
  ceiling: mat(0xfbf8f3), glass: new THREE.MeshPhysicalMaterial({ color: 0xd4eef2, transparent: true, opacity: .16, roughness: .04, metalness: .15, depthWrite: false, side: THREE.DoubleSide }),
  metal: mat(0xb9bec4, { metalness: .8, roughness: .3 }), white: mat(0xf4f4f2, { roughness: .45 }), black: mat(0x18191c, { roughness: .4 }),
  counter: mat(0xe7e2d8, { roughness: .3 }), screen: mat(0x0b1630, { emissive: 0x2a6bd6, emissiveIntensity: .55, roughness: .2 }),
  lampGlow: mat(0xfff2d2, { emissive: 0xffd9a0, emissiveIntensity: 1.6 }), leaf: mat(0x4f8a45), leaf2: mat(0x6aa55a), trunk: mat(0x6e5038),
  hedge: mat(0x35602f, { roughness: .9 }), roof: mat(0xf5f2ec, { roughness: .4 }),
  gold: mat(0xf3d29a, { emissive: 0xffc067, emissiveIntensity: 1.5, roughness: .3 }), sage: mat(0x8f9e8b, { roughness: .45, metalness: .15 }),
  marble: mat(0xefece6, { roughness: .25 }), cypress: mat(0x2f5a2c, { roughness: .9 }), blossom: mat(0xf2a9c6, { roughness: .9 }), bloom: mat(0xfbfbf6, { roughness: .8 }),
  spire: mat(0xf4f2f6, { roughness: .3, metalness: .1 }), spireGlass: mat(0x9fc8e8, { emissive: 0x6fb6e8, emissiveIntensity: .35, roughness: .2 }), solar: mat(0x1c2c4a, { metalness: .5, roughness: .25 }),
  windowsCity: new THREE.MeshStandardMaterial({ map: T.windows, emissive: 0xffffff, emissiveMap: T.windows, emissiveIntensity: .7, roughness: .4 }),
});
let MT = makeMT();
const colorMats = new Map();
const C = hex => { const k = (THEME ? 'up' : '') + hex; if (!colorMats.has(k)) colorMats.set(k, mat(hex)); return colorMats.get(k); };

// ---------------------------------------------------------------- building blocks
// Every solid box is also a collider. Colliders are axis-aligned boxes, which keeps walking cheap and sure-footed.
// There are two worlds: the ground, and the upside-down house hanging UP metres overhead. The upside-down one is
// built in its own coordinates exactly like the ground one (floor at y 0, y up), inside a group turned over about
// the x axis, so a point (x, y, z) in it sits at (x, UP - y, ZF - z) in the sky. Each world keeps its own colliders,
// and anyone standing in it walks with its colliders in its coordinates, so up there gravity simply pulls the other way.
const UP = 96, ZF = 15.5, MID = UP / 2;
const mirrorRoot = new THREE.Group(); mirrorRoot.rotation.x = Math.PI; mirrorRoot.position.set(0, UP, ZF); scene.add(mirrorRoot);
mirrorRoot.updateMatrixWorld(true);
const WORLDS = [{ root: scene, col: [], cam: [], furn: [], furnCol: [] }, { root: mirrorRoot, col: [], cam: [], furn: [], furnCol: [] }];
let W = WORLDS[0];
const COL = WORLDS[0].col;
const toWorld = (w, v) => (w ? v.set(v.x, UP - v.y, ZF - v.z) : v);     // in place; it is its own inverse
const dirToWorld = (w, v) => (w ? v.set(v.x, -v.y, -v.z) : v);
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
  mesh.castShadow = o.shadow !== false && m !== MT.glass; mesh.receiveShadow = true;
  if (o.hidden) mesh.visible = false;
  (o.parent || W.root).add(mesh);
  if (o.solid !== false) {
    W.col.push({ x0: Math.min(x0, x1), y0: Math.min(y0, y1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z1: Math.max(z0, z1) });
    if (m !== MT.glass && o.cam !== false) W.cam.push(mesh);
  }
  return mesh;
}
const deco = (x0, y0, z0, x1, y1, z1, m, o = {}) => box(x0, y0, z0, x1, y1, z1, m, { ...o, solid: false });
const trim = (x0, y0, z0, x1, y1, z1) => { const t = deco(x0, y0, z0, x1, y1, z1, MT.trim, { shadow: false }); t.receiveShadow = false; return t; };
function cyl(x, y, z, r, h, m, o = {}) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.seg || 16), m);
  mesh.position.set(x, y + h / 2, z); mesh.castShadow = true; mesh.receiveShadow = true; W.root.add(mesh);
  if (o.solid) W.col.push({ x0: x - r, y0: y, z0: z - r, x1: x + r, y1: y + h, z1: z + r });
  return mesh;
}
function ball(x, y, z, r, m, sx = 1, sy = 1, sz = 1) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), m); mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true; mesh.receiveShadow = true; W.root.add(mesh); return mesh;
}
function picture(x, y, z, w, h, tex, face) { // a framed picture hung flat on a wall; face: which way it looks
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[face];
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + .08, h + .08, .04), MT.dark); g.add(frame);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: .6 })); pic.position.z = .021; g.add(pic);
  W.root.add(g); return g;
}

// A wall from a to b along one axis, with openings cut out. Openings: [from, to, bottom, top] (bottom/top above the wall's base);
// glass: true fills it with a window pane.
function wall(axis, at, a0, a1, y0, h, t, m, openings = []) {
  const seg = (s0, s1, b0, b1, mm = m, o = {}) => axis === 'x' ? box(s0, y0 + b0, at - t / 2, s1, y0 + b1, at + t / 2, mm, o) : box(at - t / 2, y0 + b0, s0, at + t / 2, y0 + b1, s1, mm, o);
  let cur = a0;
  [...openings].sort((p, q) => p[0] - q[0]).forEach(([s0, s1, lo, hi, glass]) => {
    if (s0 > cur) seg(cur, s0, 0, h);
    if (lo > 0) seg(s0, s1, 0, lo);
    if (hi < h) seg(s0, s1, hi, h);
    if (glass) {
      const pane = axis === 'x' ? [s0, y0 + lo, at - .02, s1, y0 + hi, at + .02] : [at - .02, y0 + lo, s0, at + .02, y0 + hi, s1];
      box(...pane, MT.glass, { shadow: false });
      // a slim frame and sill
      // mullions about every 1.4 m, so big glass walls read as panes
      const panes = Math.max(2, Math.round((s1 - s0) / 1.4)), mull = [];
      for (let k = 1; k < panes; k++) mull.push(s0 + (s1 - s0) * k / panes);
      if (axis === 'x') { trim(s0, y0 + lo - .05, at - t / 2 - .05, s1, y0 + lo, at + t / 2 + .05); trim(s0, y0 + hi - .01, at - t / 2 - .015, s1, y0 + hi + .04, at + t / 2 + .015); mull.forEach(m => trim(m - .025, y0 + lo, at - .04, m + .025, y0 + hi, at + .04)); }
      else { trim(at - t / 2 - .05, y0 + lo - .05, s0, at + t / 2 + .05, y0 + lo, s1); trim(at - t / 2 - .015, y0 + hi - .01, s0, at + t / 2 + .015, y0 + hi + .04, s1); mull.forEach(m => trim(at - .04, y0 + lo, m - .025, at + .04, y0 + hi, m + .025)); }
    } else if (lo === 0) {
      // a door frame
      if (axis === 'x') { trim(s0 - .06, y0, at - t / 2 - .02, s0 + .012, y0 + hi, at + t / 2 + .02); trim(s1 - .012, y0, at - t / 2 - .02, s1 + .06, y0 + hi, at + t / 2 + .02); }
      else { trim(at - t / 2 - .02, y0, s0 - .06, at + t / 2 + .02, y0 + hi, s0 + .012); trim(at - t / 2 - .02, y0, s1 - .012, at + t / 2 + .02, y0 + hi, s1 + .06); }
    }
    cur = Math.max(cur, s1);
  });
  if (a1 > cur) seg(cur, a1, 0, h);
}
// a slab (floor or roof) over a rectangle, with rectangular holes cut out
function slab(x0, z0, x1, z1, y0, y1, mats, holes = [], o = {}) {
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
  rects.forEach(([a0, b0, a1, b1]) => box(a0, y0, b0, a1, y1, b1, mats, o));
}
// a balcony railing: posts, a top rail and glass, as one solid barrier 1 m high
function railing(x0, z0, x1, z1, y) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 1.2));
  for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n); deco(x - .03, y, z - .03, x + .03, y + 1.0, z + .03, MT.trim); }
  if (x0 === x1) { box(x0 - .03, y, Math.min(z0, z1), x0 + .03, y + .96, Math.max(z0, z1), MT.glass); deco(x0 - .04, y + .96, Math.min(z0, z1), x0 + .04, y + 1.02, Math.max(z0, z1), MT.trim); }
  else { box(Math.min(x0, x1), y, z0 - .03, Math.max(x0, x1), y + .96, z0 + .03, MT.glass); deco(Math.min(x0, x1), y + .96, z0 - .04, Math.max(x0, x1), y + 1.02, z0 + .04, MT.trim); }
}

// ---------------------------------------------------------------- curves: the villa's rounded slabs, railings and light lines
// Plan shapes are drawn as THREE.Shapes in (x, -z) and stood up with a -90° turn about x, so they extrude upwards.
function roundRect(x0, z0, x1, z1, r) {   // r: one radius, or { nw, ne, se, sw }
  const R = typeof r === 'number' ? { nw: r, ne: r, se: r, sw: r } : { nw: 0, ne: 0, se: 0, sw: 0, ...r };
  const sh = new THREE.Shape();
  sh.moveTo(x0 + R.nw, -z0); sh.lineTo(x1 - R.ne, -z0); if (R.ne) sh.quadraticCurveTo(x1, -z0, x1, -z0 - R.ne);
  sh.lineTo(x1, -z1 + R.se); if (R.se) sh.quadraticCurveTo(x1, -z1, x1 - R.se, -z1);
  sh.lineTo(x0 + R.sw, -z1); if (R.sw) sh.quadraticCurveTo(x0, -z1, x0, -z1 + R.sw);
  sh.lineTo(x0, -z0 - R.nw); if (R.nw) sh.quadraticCurveTo(x0, -z0, x0 + R.nw, -z0);
  return sh;
}
function slabShape(shape, y0, h, mats) {
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 18 }), mats);
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = y0; mesh.castShadow = mesh.receiveShadow = true; W.root.add(mesh); return mesh;
}
// a glowing gold line round the edge of a plan shape, at height y (the LED strips under the villa's slabs)
function glowEdge(shape, y, inset = 0) {
  const pts = shape.getPoints(10).map(v => new THREE.Vector3(v.x, y, -v.y));
  if (inset) { const c = pts.reduce((a, q) => a.add(q), new THREE.Vector3()).multiplyScalar(1 / pts.length); pts.forEach(q => { const d = c.clone().sub(q).setY(0); q.addScaledVector(d.normalize(), inset); }); }
  const path = new THREE.CurvePath(); for (let i = 0; i < pts.length; i++) path.add(new THREE.LineCurve3(pts[i], pts[(i + 1) % pts.length]));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(path, pts.length * 2, .035, 6, true), MT.gold); W.root.add(tube); return tube;
}
// a quarter-round railing at a slab's rounded corner: curved glass, a gold rail, and a few hidden boxes to bump into.
// theta follows three.js cylinders: 0 points +z (south), π/2 points +x (east)
class ArcCurve extends THREE.Curve {
  constructor(cx, cz, r, a0, len, y) { super(); Object.assign(this, { cx, cz, r, a0, len, y }); }
  getPoint(t, out = new THREE.Vector3()) { const a = this.a0 + this.len * t; return out.set(this.cx + this.r * Math.sin(a), this.y, this.cz + this.r * Math.cos(a)); }
}
function railArc(cx, cz, r, a0, len, y) {
  const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .96, 16, 1, true, a0, len), MT.glass); g.position.set(cx, y + .48, cz); W.root.add(g);
  W.root.add(new THREE.Mesh(new THREE.TubeGeometry(new ArcCurve(cx, cz, r, a0, len, y + .99), 12, .03, 6, false), MT.trim));
  for (let i = 0; i < 5; i++) { const a = a0 + len * (i + .5) / 5, x = cx + r * Math.sin(a), z = cz + r * Math.cos(a); box(x - .12, y, z - .12, x + .12, y + .96, z + .12, MT.glass, { hidden: true }); }
}

// ---------------------------------------------------------------- furniture that can float up to the ceiling
// Everything built between furnStart() and furnEnd() is a room's furniture, apart from what keep() wraps (things
// fixed to the walls and ceilings: pictures, panels, ceiling rings, lights). Press I and every piece drifts up,
// turning over as it goes, and settles on the ceiling upside down: a mirror image of the room, hanging from it.
// Each piece turns about a level line it is mirror-symmetric about (a box about its own x axis, a flat disc on a
// wall about the axis through it, an arc of sofa about the line through its middle), so turning it over by half a
// turn lands it exactly where its reflection in the room's middle height would be.
function keep(fn) {
  const a = W.root.children.length, b = W.col.length; fn();
  W.root.children.slice(a).forEach(o => { o.userData.fixed = true; }); W.col.slice(b).forEach(c => { c.fixed = true; });
}
function furnStart() { return { kids: W.root.children.length, cols: W.col.length }; }
function furnEnd(st, Y, C) {   // Y: the floor of these rooms, C: their ceiling
  W.root.updateMatrixWorld(true);
  const inv = W.root.matrixWorld.clone().invert(), bb = new THREE.Box3(), r = rng(st.kids);
  W.root.children.slice(st.kids).forEach(o => {
    if (o.userData.fixed || o.isLight) return;
    bb.setFromObject(o).applyMatrix4(inv); if (bb.isEmpty()) return;
    const K = bb.getCenter(new THREE.Vector3()), f = o.userData.flip;
    let u;
    if (f) { u = f.u.clone(); K.x = f.x; K.z = f.z; }
    else {
      const flat = o.isMesh && /^(Plane|Circle)Geometry$/.test(o.geometry.type) && Math.abs(o.rotation.x) < .01;   // facing out from a wall
      u = new THREE.Vector3(flat || o.isGroup ? 0 : 1, 0, flat || o.isGroup ? 1 : 0).applyEuler(o.rotation).setY(0);
      if (u.lengthSq() < .01) u.set(1, 0, 0); u.normalize();
    }
    W.furn.push({ o, P0: o.position.clone(), Q0: o.quaternion.clone(), K, u, dy: Y + C - 2 * K.y, delay: r() * .8 });
  });
  W.col.slice(st.cols).forEach(b => { if (!b.fixed) W.furnCol.push({ b, y0: b.y0, y1: b.y1, Y, C }); });
}

// Everything from the garden to the furniture is built by buildWorld, twice: once on the ground, and once more
// for the upside-down house hanging in the sky (see "the upside-down house" below), in its own colours.
const STAIR = { x0: 7.95, x1: 9.25, zTop: 1.2, zBot: 5.5, n: 16 };

function buildWorld(mirror) {
  // ---------------------------------------------------------------- the ground and the garden
  if (!mirror) box(-200, -1, -200, 200, 0, 200, MT.grass, { uv: 4, cam: false });
  // white stone everywhere you walk: the drive, a wide path to the door, the patio and the pavements
  deco(.6, 0, 15.5, 6.4, .02, 35.5, MT.marble);                       // driveway
  deco(7.3, 0, 18.8, 9.9, .025, 35.5, MT.marble);                     // front path
  deco(16, 0, 5.6, 21, .025, 10.4, MT.marble);                        // studio patio
  deco(-60, 0, 37, 80, .02, 45, mat(0x3a3d42, { roughness: .22, metalness: .1 }));   // the street, polished dark
  [40.6, 41.4].forEach(z => deco(-60, .021, z - .04, 80, .025, z + .04, MT.marble, { shadow: false }));
  deco(-60, 0, 35.5, 80, .12, 37, MT.marble);                         // pavement
  deco(-60, 0, 45, 80, .12, 46.5, MT.marble);
  // the porch: a low white platform and a step up to the front door, with topiaries in pots either side
  box(7.0, 0, 15.6, 10.2, .12, 18.4, MT.marble); box(7.2, 0, 18.4, 10.0, .06, 18.8, MT.marble);
  [[7.35, 16.1], [9.85, 16.1]].forEach(([x, z]) => { cyl(x, .12, z, .22, .5, MT.white, { r2: .26, solid: true }); ball(x, 1.0, z, .34, MT.hedge); ball(x, 1.55, z, .24, MT.hedge); });
  // hedge round the garden, with gaps for the drive and the path
  [[-12, -10, 28, -9.2], [-12.8, -10, -12, 35], [28, -10, 28.8, 35], [-12.8, 34.2, .4, 35], [9.9, 34.2, 28.8, 35], [6.6, 34.2, 7.3, 35]]
    .forEach(([a, b, c, d]) => box(a, 0, b, c, .9, d, MT.hedge, { cam: false }));
  function tree(x, z, s = 1, leaf = MT.leaf) {   // a neat round-crowned garden tree
    cyl(x, 0, z, .12 * s, 2.4 * s, mat(0x8a7560), { r2: .08 * s, solid: true });
    ball(x, 2.7 * s, z, 1.0 * s, leaf, 1, .9, 1); ball(x + .5 * s, 3.0 * s, z + .2 * s, .7 * s, leaf); ball(x - .45 * s, 3.1 * s, z - .3 * s, .65 * s, leaf === MT.leaf ? MT.leaf2 : leaf);
  }
  function cypress(x, z, h = 6) { cyl(x, 0, z, .1, .6, MT.trunk); const c = new THREE.Mesh(new THREE.ConeGeometry(.55, h, 12), MT.cypress); c.position.set(x, .4 + h / 2, z); c.castShadow = true; W.root.add(c); box(x - .3, 0, z - .3, x + .3, 2, z + .3, MT.cypress, { hidden: true, cam: false }); }
  function blooms(x0, z0, x1, z1, y, n, seed, pink = false) {   // a bed of white (or pink) flowering shrubs
    const r = rng(seed);
    for (let i = 0; i < n; i++) { const x = lerp(x0, x1, r()), z = lerp(z0, z1, r()), k = .22 + r() * .16; ball(x, y + k * .6, z, k, MT.leaf2, 1, .75, 1); for (let j = 0; j < 4; j++) ball(x + (r() - .5) * k * 1.3, y + k * (.9 + r() * .4), z + (r() - .5) * k * 1.3, .07 + r() * .04, r() < .25 && pink ? MT.blossom : MT.bloom); }
  }
  // clipped box-hedge planters full of white flowers, each round a little tree, like the front garden in the picture
  function planter(x0, z0, x1, z1, seed, withTree = true) {
    const t = .35, h = .5;
    box(x0, 0, z0, x1, h, z0 + t, MT.hedge, { cam: false }); box(x0, 0, z1 - t, x1, h, z1, MT.hedge, { cam: false });
    box(x0, 0, z0 + t, x0 + t, h, z1 - t, MT.hedge, { cam: false }); box(x1 - t, 0, z0 + t, x1, h, z1 - t, MT.hedge, { cam: false });
    deco(x0 + t, 0, z0 + t, x1 - t, .2, z1 - t, mat(0x5b4a3a, { roughness: 1 }));
    blooms(x0 + t + .2, z0 + t + .2, x1 - t - .2, z1 - t - .2, .2, Math.round((x1 - x0) * (z1 - z0) * 1.4), seed, seed % 2 === 0);
    if (withTree) tree((x0 + x1) / 2, (z0 + z1) / 2, .9);
  }
  planter(10.8, 19.6, 16.4, 23.6, 3); planter(10.8, 25.4, 16.4, 29.4, 4); planter(-6, 19.6, -.4, 23.6, 5); planter(-6, 25.4, -.4, 29.4, 6, false);
  blooms(10.7, 15.75, 15.6, 16.6, 0, 14, 7);                                   // white shrubs along the front of the studio
  blooms(-.3, 16.0, .5, 17.9, 0, 4, 8);
  [[-1.9, 18.6, 6.5], [18.6, 18.6, 7], [-7, 8, 7.5], [23, 6, 8], [-9, 30, 6], [26, 30, 6.5], [-6, -4, 7], [20, -5, 6.5]].forEach(([x, z, h]) => cypress(x, z, h));
  [[-8, 14, 1.2, MT.blossom], [22, 24, 1.3, MT.blossom], [-5, 2, 1.1, MT.blossom], [24, 14, 1.2], [5, -6, 1.2], [14, -6, 1.1, MT.blossom]].forEach(([x, z, k, m]) => tree(x, z, k, m || MT.leaf));
  // a garden bench
  deco(19.6, .45, 12, 20.2, .52, 14, MT.white); box(19.6, 0, 12, 20.2, .5, 14, MT.white, { hidden: true });
  deco(20.1, .52, 12, 20.2, 1.0, 14, MT.white); deco(19.7, 0, 12.1, 20.1, .45, 12.2, MT.trim); deco(19.7, 0, 13.8, 20.1, .45, 13.9, MT.trim);
  // street lamps: slim white posts with a gold glow
  [-20, 0, 20, 40].forEach(x => { cyl(x, 0, 36.2, .07, 4.2, MT.white, { solid: true }); cyl(x, 4.2, 36.2, .22, .12, MT.gold); });

  // the neighbours: villas in the same style (white, rounded, glass upstairs, gold light lines)
  function villa(x, z, w, d, facing) {   // facing: 1 = front to the south (+z), -1 = front to the north
    box(x, 0, z, x + w, 3.0, z + d, MT.plaster);
    const fz = facing > 0 ? z + d : z;
    deco(x + 1, .1, fz - .06, x + w * .45, 2.6, fz + .06, MT.sage);                     // garage door
    deco(x + w * .55, .3, fz - .06, x + w - 1, 2.6, fz + .06, mat(0xffe9c4, { emissive: 0xffd9a0, emissiveIntensity: .5 }));   // lit glass room
    box(x + .8, 3.0, z + .8, x + w - .8, 5.8, z + d - .8, mat(0xd9e9ec, { roughness: .1, metalness: .3, emissive: 0xffe2b8, emissiveIntensity: .18 }));
    const sh = roundRect(x - .4, z - .4, x + w + .4, z + d + .4, 2.2);
    slabShape(roundRect(x - .2, z - .2, x + w + .2, z + d + .2, 1.6), 2.85, .3, MT.plaster); glowEdge(roundRect(x - .2, z - .2, x + w + .2, z + d + .2, 1.6), 2.84);
    slabShape(sh, 5.8, .45, MT.roof); glowEdge(sh, 5.78);
    box(x - .4, 5.8, z - .4, x + w + .4, 6.25, z + d + .4, MT.roof, { hidden: true });
  }
  villa(-40, 50, 16, 11, -1); villa(-14, 52, 15, 11, -1); villa(10, 50, 17, 11, -1); villa(36, 52, 15, 12, -1); villa(36, -2, 14, 15, 1); villa(-34, 0, 14, 14, 1);


  // ---------------------------------------------------------------- the house: floors, walls, roof
  // Floor 1 (y 0). Laundry (top left), garage (left), entrance hall (middle) with the stairs, Mom's art studio (right).
  deco(.1, 0, .1, 6.95, .02, 15.4, MT.concrete, { uv: 3 });          // garage + laundry floor
  deco(7, 0, .1, 15.9, .025, 15.4, MT.wood, { uv: 2.2 });            // hall + studio floor
  wall('x', 0, -.1, 16.1, 0, 3.0, EXT, MT.plaster, [[2, 4.5, 1.2, 2.2, true], [8.1, 9.1, 1.2, 2.4, true], [11.5, 14.5, .8, 2.5, true]]);
  wall('x', 15.5, -.1, 16.1, 0, 3.0, EXT, MT.plaster, [[1, 6, 0, 2.6], [7.3, 7.85, .12, 2.3, true], [7.9, 9.3, 0, 2.3], [9.35, 9.95, .12, 2.3, true], [10.6, 15.5, .1, 2.75, true]]);
  // rounded white arches standing out round the garage, the front door and the studio glass
  function arch(s0, s1, top, r, z, depth = .22, rim = .32) {
    const sh = new THREE.Shape();
    sh.moveTo(s0 - rim, 0); sh.lineTo(s0 - rim, top + rim); sh.lineTo(s1 + rim, top + rim); sh.lineTo(s1 + rim, 0); sh.lineTo(s1, 0);
    sh.lineTo(s1, top - r); sh.quadraticCurveTo(s1, top, s1 - r, top); sh.lineTo(s0 + r, top); sh.quadraticCurveTo(s0, top, s0, top - r); sh.lineTo(s0, 0);
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 14 }), MT.plaster); m.position.z = z; m.castShadow = m.receiveShadow = true; W.root.add(m);
    // a thin gold light line just inside the arch
    const g = new THREE.Shape();
    g.moveTo(s0 - .06, 0); g.lineTo(s0 - .06, top - r); g.quadraticCurveTo(s0 - .06, top + .06, s0 + r, top + .06); g.lineTo(s1 - r, top + .06); g.quadraticCurveTo(s1 + .06, top + .06, s1 + .06, top - r); g.lineTo(s1 + .06, 0);
    g.lineTo(s1, 0); g.lineTo(s1, top - r); g.quadraticCurveTo(s1, top, s1 - r, top); g.lineTo(s0 + r, top); g.quadraticCurveTo(s0, top, s0, top - r); g.lineTo(s0, 0);
    const glow = new THREE.Mesh(new THREE.ExtrudeGeometry(g, { depth: .03, bevelEnabled: false, curveSegments: 14 }), MT.gold); glow.position.z = z + depth; W.root.add(glow);
  }
  arch(1, 6, 2.6, .9, 15.6); arch(7.3, 9.95, 2.3, .6, 15.6); arch(10.6, 15.5, 2.75, .9, 15.6);
  wall('z', 0, .1, 15.4, 0, 3.0, EXT, MT.plaster, [[1.5, 3, 1.2, 2.2, true], [8, 11, 1.3, 2.3, true]]);
  wall('z', 16, .1, 15.4, 0, 3.0, EXT, MT.plaster, [[1.5, 6, .6, 2.6, true], [7, 9, 0, 2.4], [10, 14, .6, 2.6, true]]);
  wall('z', 7, .1, 15.4, 0, 3.0, INT, MT.inner, [[2.4, 3.4, 0, DOOR_H], [11, 12.2, 0, DOOR_H]]);
  wall('z', 10.2, .1, 15.4, 0, 3.0, INT, MT.inner, [[6.5, 8.5, 0, 2.4], [12, 13, 0, DOOR_H]]);
  wall('x', 4.5, .1, 6.94, 0, 3.0, INT, MT.inner);

  // The stairs, in the entrance hall: 16 steps climbing north, from z 5.5 on the first floor to z 1.2 on the second.
  for (let i = 0; i < STAIR.n; i++) {
    const d = (STAIR.zBot - STAIR.zTop) / STAIR.n, z1 = STAIR.zBot - i * d, z0 = z1 - d, top = (i + 1) * F2 / STAIR.n;
    box(STAIR.x0, 0, z0, STAIR.x1, top - .04, z1, MT.inner, { cam: false });
    deco(STAIR.x0, top - .04, z0 - .02, STAIR.x1, top, z1, MT.woodLight);
  }
  // banisters along both sides of the flight
  [STAIR.x0 - .02, STAIR.x1 + .02].forEach(x => {
    const len = Math.hypot(STAIR.zBot - STAIR.zTop, F2), rail = new THREE.Mesh(new THREE.BoxGeometry(.05, .06, len), MT.trim);
    rail.position.set(x, F2 / 2 + .95, (STAIR.zBot + STAIR.zTop) / 2); rail.rotation.x = -Math.atan2(F2, STAIR.zBot - STAIR.zTop); W.root.add(rail);
    for (let i = 0; i <= 8; i++) { const u = i / 8, z = lerp(STAIR.zBot, STAIR.zTop, u), y = u * F2; deco(x - .02, y, z - .02, x + .02, y + .95, z + .02, MT.trim); }
  });

  // Floor 2 (y 3.2), as drawn, with a hole for the stairs.
  const slabMats = [MT.plaster, MT.plaster, MT.wood, MT.ceiling, MT.plaster, MT.plaster];   // the top becomes marble below, with the rooms
  slab(-.1, -.1, 16.1, 15.6, F2 - .2, F2, slabMats, [[STAIR.x0, STAIR.zTop, STAIR.x1, STAIR.zBot]], { uv: 2.2 });
  // outside walls, second floor
  wall('x', 0, -.1, 16.1, F2, ROOF - F2, EXT, MT.plaster, [[2, 5, 1, 2.3, true], [8.1, 9.1, 1, 2.4, true], [11.5, 14.5, 1, 2.3, true]]);
  wall('x', 15.5, -.1, 16.1, F2, ROOF - F2, EXT, MT.plaster, [[.15, 2.45, .05, 2.7, true], [2.5, 4.5, 0, 2.4], [4.55, 6.7, .05, 2.7, true], [7.3, 7.95, .05, 2.7, true], [8, 11, 0, 2.4], [11.05, 15.85, .05, 2.7, true]]);
  for (let i = 0; i < 6; i++) deco(6.68 + i * .13, F2, 15.6, 6.73 + i * .13, ROOF, 15.82, MT.plaster);   // the white fins between kitchen and living room
  wall('z', 0, .1, 15.4, F2, ROOF - F2, EXT, MT.plaster, [[1, 3.5, 1, 2.3, true], [6, 7.6, 0, 2.3], [9.9, 15.25, .05, 2.7, true]]);
  wall('z', 16, .1, 15.4, F2, ROOF - F2, EXT, MT.plaster, [[1.5, 3, 0, 2.3], [6, 8.5, 1, 2.3, true], [12.5, 14.5, 0, 2.4]]);
  // inside walls, second floor
  wall('z', 7, .1, 9.5, F2, ROOF - F2, INT, MT.inner, [[2.5, 3.5, 0, DOOR_H], [7.5, 8.5, 0, DOOR_H]]);
  wall('z', 7, 9.5, 15.4, F2, ROOF - F2, INT, MT.inner, [[10.5, 13, 0, 2.4]]);
  wall('z', 10.2, .1, 9.5, F2, ROOF - F2, INT, MT.inner, [[2.5, 3.5, 0, DOOR_H], [7.5, 8.5, 0, DOOR_H]]);
  wall('x', 4.5, .1, 6.94, F2, ROOF - F2, INT, MT.inner);
  wall('x', 4.5, 10.26, 15.9, F2, ROOF - F2, INT, MT.inner);
  wall('x', 9.5, .1, 6.94, F2, ROOF - F2, INT, MT.inner);
  wall('x', 9.5, 10.26, 15.9, F2, ROOF - F2, INT, MT.inner);
  // stair-well railings upstairs (the north end stays open: that's where you step off the stairs)
  railing(STAIR.x0 - .03, STAIR.zTop + .3, STAIR.x0 - .03, STAIR.zBot, F2);
  railing(STAIR.x1 + .03, STAIR.zTop + .3, STAIR.x1 + .03, STAIR.zBot, F2);
  railing(STAIR.x0, STAIR.zBot + .03, STAIR.x1, STAIR.zBot + .03, F2);

  // the roof: flat, with a skylight over the stairs and a few solar panels. Fly up and stand on it.
  const ROOF_SH = roundRect(-.8, -.6, 16.8, 16.9, 2.6); ROOF_SH.holes.push(roundRect(7.7, .6, 9.5, 4.4, 0));
  slabShape(ROOF_SH, ROOF, .5, [MT.roof, MT.roof]); glowEdge(roundRect(-.8, -.6, 16.8, 16.9, 2.6), ROOF - .02, .12);
  slab(-.8, -.6, 16.8, 16.9, ROOF, ROOF + .5, MT.roof, [[7.7, .6, 9.5, 4.4]], { hidden: true });
  [[3, 16.1], [8.6, 16.1], [14, 16.1]].forEach(([x, z]) => [[.55, .64], [.95, 1.0]].forEach(([a, b]) => { const ring = new THREE.Mesh(new THREE.RingGeometry(a, b, 40), MT.gold); ring.rotation.x = Math.PI / 2; ring.position.set(x, ROOF - .01, z); W.root.add(ring); }));
  box(7.7, ROOF + .3, .6, 9.5, ROOF + .34, 4.4, MT.glass);

  // ---------------------------------------------------------------- the balconies (hatched on the sketch)
  // Arduan's, off his room on the right
  box(16, F2 - .2, .5, 17.6, F2, 4, MT.marble, { hidden: true });
  { const sh = roundRect(16, .5, 17.6, 4, { ne: .6, se: .6 }); slabShape(sh, F2 - .25, .25, [MT.marble, MT.plaster]); glowEdge(sh, F2 - .27, .05); }
  railing(17.6, 1.1, 17.6, 3.4, F2); railing(16.1, .5, 17.0, .5, F2); railing(16.1, 4, 17.0, 4, F2);
  railArc(17.0, 1.1, .6, Math.PI / 2, Math.PI / 2, F2); railArc(17.0, 3.4, .6, 0, Math.PI / 2, F2);
  // Mom's, off her room on the left
  box(-1.6, F2 - .2, 5, 0, F2, 9, MT.marble, { hidden: true });
  { const sh = roundRect(-1.6, 5, 0, 9, { nw: .6, sw: .6 }); slabShape(sh, F2 - .25, .25, [MT.marble, MT.plaster]); glowEdge(sh, F2 - .27, .05); }
  railing(-1.6, 5.6, -1.6, 8.4, F2); railing(-1.0, 5, -.1, 5, F2); railing(-1.0, 9, -.1, 9, F2);
  railArc(-1.0, 5.6, .6, Math.PI, Math.PI / 2, F2); railArc(-1.0, 8.4, .6, -Math.PI / 2, Math.PI / 2, F2);
  // the long one, right round the kitchen and the living room
  box(-.1, F2 - .2, 15.6, 17.8, F2, 17.3, MT.marble, { hidden: true });
  box(16.1, F2 - .2, 9.5, 17.8, F2, 15.6, MT.marble, { hidden: true });
  { // the L of the big balcony, its outside corners rounded
    const sh = new THREE.Shape(), q = (x, z) => [x, -z];
    sh.moveTo(...q(-.1, 15.5)); sh.lineTo(...q(16.1, 15.5)); sh.lineTo(...q(16.1, 9.5)); sh.lineTo(...q(17.2, 9.5)); sh.quadraticCurveTo(...q(17.8, 9.5), ...q(17.8, 10.1));
    sh.lineTo(...q(17.8, 16.1)); sh.quadraticCurveTo(...q(17.8, 17.3), ...q(16.6, 17.3)); sh.lineTo(...q(1.1, 17.3)); sh.quadraticCurveTo(...q(-.1, 17.3), ...q(-.1, 16.1)); sh.lineTo(...q(-.1, 15.5));
    slabShape(sh, F2 - .25, .25, [MT.marble, MT.plaster]); glowEdge(sh, F2 - .27, .05);
  }
  railing(1.1, 17.3, 16.6, 17.3, F2); railing(17.8, 10.1, 17.8, 16.1, F2); railing(-.1, 15.6, -.1, 16.1, F2); railing(16.1, 9.5, 17.2, 9.5, F2);
  railArc(1.1, 16.1, 1.2, -Math.PI / 2, Math.PI / 2, F2); railArc(16.6, 16.1, 1.2, 0, Math.PI / 2, F2); railArc(17.2, 10.1, .6, Math.PI / 2, Math.PI / 2, F2);
  // warm downlights in the underside of the balcony, over the porch
  for (let x = 1; x < 17; x += 1.6) { const d = new THREE.Mesh(new THREE.CircleGeometry(.11, 16), MT.gold); d.rotation.x = Math.PI / 2; d.position.set(x, F2 - .26, 16.5); W.root.add(d); }
  // columns holding it up, which turn the bit by the front door into a porch
  [[.5, 16.9], [6.7, 16.9], [10.4, 16.9], [16.9, 16.6], [17.3, 10.4]].forEach(([x, z]) => { box(x - .17, 0, z - .17, x + .17, F2 - .25, z + .17, MT.plaster, { hidden: true }); cyl(x, 0, z, .17, F2 - .25, MT.plaster, { seg: 24 }); cyl(x, 0, z, .2, .06, MT.trim); });
  // outdoor furniture on the balconies
  deco(16.4, F2, 11, 17.4, F2 + .45, 12.6, MT.woodLight); box(16.4, F2, 11, 17.4, F2 + .45, 12.6, MT.woodLight).visible = false;
  cyl(16.9, F2, 13.6, .3, .7, MT.trim); cyl(16.9, F2 + .7, 13.6, .38, .04, MT.glass);
  [[2, 16.5], [5, 16.5]].forEach(([x, z]) => { cyl(x, F2, z, .3, .5, C(0xc9b68f)); ball(x, F2 + .9, z, .45, MT.leaf); });
  cyl(-.8, F2, 7, .35, .45, C(0xf2d3c8), { solid: true }); cyl(17, F2, 2.2, .25, .42, C(0x3d4a35), { solid: true });

  // ---------------------------------------------------------------- furniture helpers
  function bed(x0, z0, x1, z1, head, y, cover, pillow = 0xf4f1ea) {
    box(x0, y, z0, x1, y + .32, z1, MT.woodDark);
    box(x0 + .04, y + .32, z0 + .04, x1 - .04, y + .52, z1 - .04, MT.white, { solid: false });
    const H = { n: [x0, z0, x1, z0 + .1], s: [x0, z1 - .1, x1, z1], w: [x0, z0, x0 + .1, z1], e: [x1 - .1, z0, x1, z1] }[head];
    box(H[0], y, H[1], H[2], y + 1.05, H[3], MT.woodDark);
    // the cover runs from the foot to just short of the pillows
    const cv = { n: [x0 + .02, z0 + .6, x1 - .02, z1 + .02], s: [x0 + .02, z0 - .02, x1 - .02, z1 - .6], w: [x0 + .6, z0 + .02, x1 + .02, z1 - .02], e: [x0 - .02, z0 + .02, x1 - .6, z1 - .02] }[head];
    deco(cv[0], y + .5, cv[1], cv[2], y + .58, cv[3], C(cover));
    const across = head === 'n' || head === 's', mid = across ? (x0 + x1) / 2 : (z0 + z1) / 2, span = across ? x1 - x0 : z1 - z0;
    const pc = { n: z0 + .35, s: z1 - .35, w: x0 + .35, e: x1 - .35 }[head], np = span > 1.5 ? 2 : 1;
    for (let i = 0; i < np; i++) { const m = np === 1 ? mid : mid + (i ? .4 : -.4) * span / 2; ball(across ? m : pc, y + .62, across ? pc : m, .3, C(pillow), 1.1 * (across ? 1 : .55), .3, (across ? .55 : 1.1)); }
  }
  function desk(x0, z0, x1, z1, y, m = MT.woodLight) {
    deco(x0, y + .72, z0, x1, y + .76, z1, m);
    box(x0, y, z0, x0 + .05, y + .72, z1, MT.trim); box(x1 - .05, y, z0, x1, y + .72, z1, MT.trim);
    box(x0, y + .7, z0, x1, y + .76, z1, m, { solid: true }).visible = false;
  }
  function chair(x, z, y, m = MT.dark, back = 'n') {
    box(x - .22, y, z - .22, x + .22, y + .46, z + .22, m);
    const b = { n: [x - .22, z - .22, x + .22, z - .17], s: [x - .22, z + .17, x + .22, z + .22], w: [x - .22, z - .22, x - .17, z + .22], e: [x + .17, z - .22, x + .22, z + .22] }[back];
    deco(b[0], y + .46, b[1], b[2], y + .95, b[3], m);
  }
  function shelf(x0, z0, x1, z1, y, h, rows = 4, seed = 1) {
    box(x0, y, z0, x1, y + h, z1, MT.woodLight);
    const r = rng(seed), along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
    for (let i = 0; i < rows; i++) {
      const yy = y + .15 + i * (h - .2) / rows;
      let p = along ? x0 + .05 : z0 + .05; const end = along ? x1 - .05 : z1 - .05;
      while (p < end - .08) {
        const w = .04 + r() * .05, bh = .18 + r() * .14, col = [0xc0392b, 0x2e86ab, 0xf6c85f, 0x6f4e7c, 0x9fd9c6, 0xe8e1d5, 0x3d4a35][(r() * 7) | 0];
        if (r() > .15) { if (along) deco(p, yy, z0 - .02, p + w, yy + bh, z0 + .01, C(col)); else deco(x1 - .01, yy, p, x1 + .02, yy + bh, p + w, C(col)); }
        p += w + .01;
      }
    }
  }
  function wardrobe(x0, z0, x1, z1, y, m = MT.white) { box(x0, y, z0, x1, y + 2.1, z1, m); }
  function rug(x0, z0, x1, z1, y, color) { deco(x0, y + .005, z0, x1, y + .02, z1, C(color), { shadow: false }); }
  function lamp(x, z, y, h = .55) { cyl(x, y, z, .06, h, MT.trim); cyl(x, y + h, z, .16, .22, MT.lampGlow, { r2: .1 }); }
  function plant(x, z, y, s = 1) { cyl(x, y, z, .18 * s, .38 * s, C(0xd9cfc0), { r2: .22 * s, solid: true }); ball(x, y + .62 * s, z, .34 * s, MT.leaf); ball(x + .14 * s, y + .82 * s, z, .22 * s, MT.leaf2); }
  function screen(x0, y0, z0, x1, y1, z1) { deco(x0, y0, z0, x1, y1, z1, MT.screen); }

  // ---------------------------------------------------------------- the rooms, in the look of the 2D game's room pictures
  // White marble floors, ceilings with glowing gold rings, a coloured panel behind each bed framed in a gold light
  // line, platform beds lit from underneath, lit shelf niches, round rugs ringed in gold and round white lounge chairs.
  // Arduan's room is sage and gold, Lucio's navy with a star map, Day's black marble and gold, and the kitchen and
  // living room are sage and gold round a curved white sofa.
  function marbleTex(base, vein, seed) {
    return canvasTex(512, 512, (g, w, h) => {
      const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {
        g.strokeStyle = vein + (.05 + r() * .16) + ')'; g.lineWidth = .6 + r() * 2.2; g.beginPath();
        let x = r() * w, y = r() * h; g.moveTo(x, y);
        for (let k = 0; k < 6; k++) { const nx = x + (r() - .3) * 140, ny = y + (r() - .5) * 120; g.quadraticCurveTo((x + nx) / 2 + (r() - .5) * 40, (y + ny) / 2 + (r() - .5) * 40, nx, ny); x = nx; y = ny; }
        g.stroke();
      }
    }, true);
  }
  function starTex(bg, line, seed) {   // a round star map, like the ceilings and Lucio's headboard in the pictures
    return canvasTex(512, 512, (g, w, h) => {
      const r = rng(seed), gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
      gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = line; g.globalAlpha = .35; g.lineWidth = 1.5;
      for (let i = 1; i < 5; i++) { g.beginPath(); g.arc(w / 2, h / 2, i * w / 10, 0, TAU); g.stroke(); }
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.cos(a) * w / 2, h / 2 + Math.sin(a) * h / 2); g.stroke(); }
      g.globalAlpha = .8; g.lineWidth = 1.2;
      for (let c = 0; c < 7; c++) { let x = 60 + r() * 390, y = 60 + r() * 390; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (r() - .5) * 110; y += (r() - .5) * 110; g.lineTo(x, y); g.fillStyle = '#fff'; g.fillRect(x - 2, y - 2, 4, 4); } g.stroke(); }
      g.globalAlpha = 1; for (let i = 0; i < 260; i++) { const s = r() < .08 ? 2.5 : 1.2; g.fillStyle = `rgba(255,255,255,${.4 + r() * .6})`; g.fillRect(r() * w, r() * h, s, s); }
      g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, h / 2, 4, 0, TAU); g.fill();
    });
  }
  Object.assign(MT, {
    floorMarble: tmat(marbleTex('#f3f0ea', 'rgba(150,138,122,', 4), { roughness: .16, metalness: .05 }),
    blackMarble: tmat(marbleTex('#1c1c21', 'rgba(222,196,150,', 9), { roughness: .2, metalness: .1 }),
    navy: mat(0x24436f, { roughness: .45 }), navyDark: mat(0x1b3054, { roughness: .6 }),
    sageDeep: mat(0x7a8f72, { roughness: .5 }), sageSoft: mat(0xbac6ae, { roughness: .9 }), cream: mat(0xefe9dc, { roughness: .9 }),
    nicheGlow: mat(0xfff3da, { emissive: 0xffd9a0, emissiveIntensity: .75, roughness: .6 }),
    whiteGloss: mat(0xfbfaf6, { roughness: .2 }), dropBand: mat(0xfbf8f3, { side: THREE.DoubleSide }),
  });
  slabMats[2] = MT.floorMarble;   // white marble upstairs, as in the pictures (the floor meshes share this list)
  const STARS_NAVY = new THREE.MeshStandardMaterial({ map: starTex(['#2b4f88', '#132544'], '#cfe0ff', 3), emissive: 0xffffff, emissiveMap: null, roughness: .5 });
  const STARS_DARK = new THREE.MeshStandardMaterial({ map: starTex(['#33302c', '#121216'], '#f3d29a', 8), roughness: .5 });
  STARS_NAVY.emissiveMap = STARS_NAVY.map; STARS_NAVY.emissiveIntensity = .35;
  STARS_DARK.emissive = new THREE.Color(0xffffff); STARS_DARK.emissiveMap = STARS_DARK.map; STARS_DARK.emissiveIntensity = .35;

  // a glowing gold line round a rounded rectangle on a wall. plane 'x': the wall runs along x at z = at;
  // plane 'z': it runs along z at x = at. u0..u1 is along the wall, y0..y1 up it.
  function wallFrame(plane, at, u0, y0, u1, y1, r = .3, m = MT.gold, rad = .022) {
    const pts = [];
    [[u1 - r, y1 - r, 0], [u0 + r, y1 - r, Math.PI / 2], [u0 + r, y0 + r, Math.PI], [u1 - r, y0 + r, Math.PI * 1.5]].forEach(([cu, cy, a0]) => {
      for (let i = 0; i <= 10; i++) { const a = a0 + i / 10 * Math.PI / 2; pts.push([cu + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    });
    const v = pts.map(([u, y]) => plane === 'x' ? new THREE.Vector3(u, y, at) : new THREE.Vector3(at, y, u));
    const path = new THREE.CurvePath(); v.forEach((p, i) => path.add(new THREE.LineCurve3(p, v[(i + 1) % v.length])));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(path, v.length * 2, rad, 6, true), m); W.root.add(tube); return tube;
  }
  // a coloured panel on a wall, framed in a gold light line. s: which way the room is (+1 or -1 along the wall's normal)
  function wallPanel(plane, at, s, u0, y0, u1, y1, m, r = .35) {
    if (plane === 'x') deco(u0, y0, at, u1, y1, at + s * .04, m, { shadow: false }); else deco(at, y0, u0, at + s * .04, y1, u1, m, { shadow: false });
    wallFrame(plane, at + s * .06, u0 + .14, y0 + .14, u1 - .14, y1 - .14, r);
  }
  // part of a ring, extruded upwards: sofas, chair backs, ceiling bands. Angles as for railArc (0 = +z, π/2 = +x).
  function ringSector(cx, cz, y, rIn, rOut, a0, len, h, m, solid = false) {
    const sh = new THREE.Shape(), N = Math.max(10, Math.ceil(len * 12)), P = (r, a) => [cx + r * Math.sin(a), -(cz + r * Math.cos(a))];
    for (let i = 0; i <= N; i++) { const [px, py] = P(rOut, a0 + len * i / N); i ? sh.lineTo(px, py) : sh.moveTo(px, py); }
    for (let i = N; i >= 0; i--) { const [px, py] = P(rIn, a0 + len * i / N); sh.lineTo(px, py); }
    const mesh = slabShape(sh, y, h, m), am = a0 + len / 2;
    mesh.userData.flip = { u: new THREE.Vector3(Math.sin(am), 0, Math.cos(am)), x: cx, z: cz };   // it is mirror-symmetric about this line
    if (solid) for (let i = 0; i < N; i += 2) {
      const a = a0 + len * (i + 1) / N, rr = (rIn + rOut) / 2, x = cx + rr * Math.sin(a), z = cz + rr * Math.cos(a), k = (rOut - rIn) / 2;
      W.col.push({ x0: x - k, y0: y, z0: z - k, x1: x + k, y1: y + h, z1: z + k });
    }
    return mesh;
  }
  const flatRing = (x, y, z, r, m = MT.gold, tube = .025) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 6, Math.max(32, r * 40 | 0)), m); t.rotation.x = Math.PI / 2; t.position.set(x, y, z); W.root.add(t); return t; };
  // the ceiling feature over each room: a lowered ring, glowing gold lines and a round recess (white, gold or a star map)
  function ceilingRings(x, z, r, disc = MT.ceiling) {
    ringSector(x, z, ROOF - .12, r * .64, r * 1.06, 0, TAU, .12, MT.ceiling);
    flatRing(x, ROOF - .125, z, r * 1.06); flatRing(x, ROOF - .125, z, r * .64);
    flatRing(x, ROOF - .03, z, r * 1.32, MT.gold, .02);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(r * .62, r * .62, .1, 48, 1, true), MT.dropBand); band.position.set(x, ROOF - .07, z); W.root.add(band);
    const d = new THREE.Mesh(new THREE.CircleGeometry(r * .62, 48), disc); d.rotation.x = Math.PI / 2; d.position.set(x, ROOF - .012, z); W.root.add(d);
  }
  // warm light strips right round a room where the walls meet the ceiling
  function cove(x0, z0, x1, z1) {
    const y = ROOF - .1, g = o => deco(...o, MT.gold, { shadow: false });
    g([x0, y, z0, x1, y + .025, z0 + .03]); g([x0, y, z1 - .03, x1, y + .025, z1]); g([x0, y, z0, x0 + .03, y + .025, z1]); g([x1 - .03, y, z0, x1, y + .025, z1]);
  }
  // a platform bed with a light strip glowing underneath and a padded headboard
  function luxBed(x0, z0, x1, z1, head, y, { cover, pillow = 0xf7f4ee, base = MT.white, board = MT.white, throwC }) {
    deco(x0 + .1, y, z0 + .1, x1 - .1, y + .1, z1 - .1, MT.dark, { shadow: false });
    deco(x0 + .07, y + .03, z0 + .07, x1 - .07, y + .06, z1 - .07, MT.gold, { shadow: false });
    box(x0, y + .1, z0, x1, y + .32, z1, base);
    deco(x0 + .06, y + .32, z0 + .06, x1 - .06, y + .54, z1 - .06, MT.white);
    const H = { n: [x0 - .05, z0, x1 + .05, z0 + .14], s: [x0 - .05, z1 - .14, x1 + .05, z1], w: [x0, z0 - .05, x0 + .14, z1 + .05], e: [x1 - .14, z0 - .05, x1, z1 + .05] }[head];
    box(H[0], y, H[1], H[2], y + 1.15, H[3], board);
    const cv = { n: [x0 + .02, z0 + .6, x1 - .02, z1 + .02], s: [x0 + .02, z0 - .02, x1 - .02, z1 - .6], w: [x0 + .6, z0 + .02, x1 + .02, z1 - .02], e: [x0 - .02, z0 + .02, x1 - .6, z1 - .02] }[head];
    deco(cv[0], y + .52, cv[1], cv[2], y + .6, cv[3], C(cover));
    if (throwC) { const L = .5, t = { n: [cv[0] - .01, z1 - L, cv[2] + .01, z1 + .03], s: [cv[0] - .01, z0 - .03, cv[2] + .01, z0 + L], w: [x1 - L, cv[1] - .01, x1 + .03, cv[3] + .01], e: [x0 - .03, cv[1] - .01, x0 + L, cv[3] + .01] }[head]; deco(t[0], y + .55, t[1], t[2], y + .62, t[3], C(throwC)); }
    const across = head === 'n' || head === 's', mid = across ? (x0 + x1) / 2 : (z0 + z1) / 2, span = across ? x1 - x0 : z1 - z0;
    const pc = { n: z0 + .38, s: z1 - .38, w: x0 + .38, e: x1 - .38 }[head];
    for (let i = 0; i < 2; i++) { const m = mid + (i ? .4 : -.4) * span / 2; ball(across ? m : pc, y + .66, across ? pc : m, .3, C(pillow), 1.1 * (across ? 1 : .55), .32, (across ? .55 : 1.1)); }
    ball(across ? mid : pc + ({ w: .25, e: -.25 }[head] || 0), y + .7, across ? pc + ({ n: .25, s: -.25 }[head] || 0) : mid, .2, C(throwC || cover), across ? 1.1 : .5, .55, across ? .5 : 1.1);
  }
  function globeLamp(x, z, y) { cyl(x, y, z, .07, .05, MT.trim); ball(x, y + .2, z, .15, MT.lampGlow); }
  function nightstand(x0, z0, x1, z1, y, m = MT.white, lamp = true) {
    box(x0, y, z0, x1, y + .5, z1, m); trim(x0, y + .5, z0, x1, y + .512, z1); trim(x0 + .03, y + .25, Math.max(z0, z1) + .002, x1 - .03, y + .262, Math.max(z0, z1) + .006);
    if (lamp) globeLamp((x0 + x1) / 2, (z0 + z1) / 2, y + .512);
  }
  function pendant(x, z, yb) { cyl(x, yb + .15, z, .006, ROOF - yb - .15, MT.trim); ball(x, yb + .15, z, .14, MT.lampGlow); flatRing(x, yb + .15, z, .17, MT.trim, .012); }
  function roundRug(x, z, y, r, m, ring = true) {
    const rug = cyl(x, y + .004, z, r, .014, m, { seg: 56 }); rug.castShadow = false;
    if (ring) flatRing(x, y + .012, z, r + .28, MT.trim, .014);
  }
  // a round white lounge chair, facing the way given (angle as for ringSector)
  function lounge(x, z, y, face, m = MT.white, cushion = 0xefe9dc) {
    cyl(x, y, z, .58, .36, m, { seg: 32 }); cyl(x, y + .36, z, .5, .08, C(cushion), { seg: 32 });
    ringSector(x, z, y + .36, .46, .62, face + Math.PI - 1.75, 3.5, .42, m);
    box(x - .45, y, z - .45, x + .45, y + .44, z + .45, m, { hidden: true });
  }
  function roundChair(x, z, y, face, m) {   // a dining or desk chair with a curved back
    cyl(x, y + .38, z, .25, .08, m, { seg: 24 }); cyl(x, y, z, .03, .38, MT.trim); cyl(x, y, z, .18, .02, MT.trim);
    ringSector(x, z, y + .46, .19, .26, face + Math.PI - .95, 1.9, .45, m);
    box(x - .22, y, z - .22, x + .22, y + .46, z + .22, m, { hidden: true });
  }
  function stool(x, z, y) { cyl(x, y, z, .17, .02, MT.trim); cyl(x, y, z, .03, .64, MT.trim); cyl(x, y + .64, z, .2, .1, MT.whiteGloss, { seg: 24 }); flatRing(x, y + .38, z, .14, MT.trim, .01); box(x - .18, y, z - .18, x + .18, y + .74, z + .18, MT.white, { hidden: true }); }
  // a lit shelf niche set against a wall: a coloured frame, a glowing back, white shelves with books, globes and vases.
  // plane/at/s as for wallPanel; u0..u1 along the wall.
  function niche(plane, at, s, u0, u1, y, h, frame, seed) {
    const r = rng(seed), D = .36;
    const B = (a0, d0, y0, a1, d1, y1, m, o) => plane === 'z' ? deco(at + s * d0, y0, a0, at + s * d1, y1, a1, m, o) : deco(a0, y0, at + s * d0, a1, y1, at + s * d1, m, o);
    B(u0, 0, y, u1, .02, y + h, MT.nicheGlow, { shadow: false });
    B(u0, 0, y, u0 + .07, D, y + h, frame); B(u1 - .07, 0, y, u1, D, y + h, frame);
    B(u0, 0, y + h - .08, u1, D, y + h, frame); B(u0, 0, y, u1, D, y + .5, frame);
    for (let i = 0; i < 3; i++) {
      const yy = y + .5 + (i + 1) * (h - .58) / 4;
      B(u0 + .07, .02, yy - .03, u1 - .07, D, yy, MT.white, { shadow: false });
      let p = u0 + .12;
      while (p < u1 - .25) {
        const k = r();
        if (k < .5) { const n = 3 + (r() * 4 | 0); for (let j = 0; j < n && p < u1 - .12; j++) { const w = .035 + r() * .03, bh = .16 + r() * .1; B(p, .06, yy, p + w, .26, yy + bh, C([0xf4efe4, 0xc9a66b, 0x9fb092, 0x2d4f86, 0x3a3a40][(r() * 5) | 0]), { shadow: false }); p += w + .008; } }
        else if (k < .75) { const c = p + .1, d = .17; const [gx, gz] = plane === 'z' ? [at + s * d, c] : [c, at + s * d]; cyl(gx, yy, gz, .04, .04, MT.trim); ball(gx, yy + .14, gz, .1, r() < .5 ? MT.trim : C(0x6f9fd8)); p += .22; }
        else { const c = p + .07, d = .17; const [gx, gz] = plane === 'z' ? [at + s * d, c] : [c, at + s * d]; cyl(gx, yy, gz, .05, .2 + r() * .12, MT.whiteGloss, { r2: .035 }); p += .17; }
        p += .06;
      }
    }
    if (plane === 'z') box(Math.min(at, at + s * D), y, u0, Math.max(at, at + s * D), y + h, u1, frame, { hidden: true });
    else box(u0, y, Math.min(at, at + s * D), u1, y + h, Math.max(at, at + s * D), frame, { hidden: true });
  }
  // a white desk with a coloured drawer unit at one end
  function luxDesk(x0, z0, x1, z1, y, drawers, drawerEnd = 'e') {
    deco(x0, y + .72, z0, x1, y + .77, z1, MT.whiteGloss); box(x0, y + .7, z0, x1, y + .77, z1, MT.white, { hidden: true });
    trim(x0, y + .705, Math.max(z0, z1) - .005, x1, y + .715, Math.max(z0, z1) + .005);
    if (drawerEnd === 'e') { box(x1 - .55, y, z0 + .03, x1 - .02, y + .7, z1 - .03, drawers); box(x0 + .02, y, z0 + .05, x0 + .08, y + .7, z1 - .05, MT.white); }
    else { box(x0 + .02, y, z0 + .03, x0 + .55, y + .7, z1 - .03, drawers); box(x1 - .08, y, z0 + .05, x1 - .02, y + .7, z1 - .05, MT.white); }
  }
  const starDisc = (x, y, z, r, m, rotY) => keep(() => { const d = new THREE.Mesh(new THREE.CircleGeometry(r, 48), m); d.position.set(x, y, z); d.rotation.y = rotY; W.root.add(d); const t = new THREE.Mesh(new THREE.TorusGeometry(r + .03, .022, 6, 48), MT.gold); t.position.set(x, y, z); t.rotation.y = rotY; W.root.add(t); });

  const y2 = F2, IN = INT / 2;
  const upstairs = furnStart();   // everything from here to the hall plants is upstairs furniture, unless kept
  // Lucio's room (top left): navy, white and gold, with a star map over the bed and a gaming desk under the window.
  keep(() => { wallPanel('x', 4.5 - IN, -1, 1.0, y2, 4.6, y2 + 2.55, MT.navy); });
  starDisc(2.8, y2 + 1.82, 4.5 - IN - .045, .55, STARS_NAVY, Math.PI);
  luxBed(1.7, 2.2, 3.9, 4.36, 's', y2, { cover: 0x2d4f86, board: MT.navy, throwC: 0x1b3054, pillow: 0xf4f4f4 });
  nightstand(1.12, 3.9, 1.62, 4.36, y2, MT.navy); nightstand(3.98, 3.9, 4.48, 4.36, y2, MT.navy);
  luxDesk(2.3, .14, 5.0, .78, y2, MT.navy);
  screen(2.75, y2 + .82, .22, 3.55, y2 + 1.27, .28); screen(3.7, y2 + .82, .22, 4.5, y2 + 1.27, .28);
  deco(3.3, y2 + .77, .45, 3.95, y2 + .79, .65, MT.black);
  roundChair(3.6, 1.35, y2, Math.PI, MT.navy);
  wardrobe(5.6, .12, 6.9, .8, y2, MT.navy); wallFrame('x', .815, 5.72, y2 + .12, 6.78, y2 + 2.0, .3); trim(6.23, y2 + .9, .8, 6.27, y2 + 1.3, .83);
  niche('z', 7 - IN, -1, 1.0, 2.35, y2, 2.4, MT.navy, 12);
  lounge(.95, .95, y2, Math.atan2(2.8 - .95, 2.5 - .95), MT.white, 0xdfe6f2);
  roundRug(2.8, 2.55, y2, 1.45, MT.navyDark);
  keep(() => { ceilingRings(3.4, 2.25, 1.55, STARS_NAVY); cove(.1, .1, 7 - IN, 4.5 - IN); });
  // Arduan's room (top right): sage, white and gold, a desk under the window and the door out to his balcony.
  keep(() => { wallPanel('x', 4.5 - IN, -1, 11.3, y2, 14.9, y2 + 2.55, MT.sage); });
  luxBed(12.05, 2.2, 14.15, 4.36, 's', y2, { cover: 0xa7b79a, throwC: 0x6f8466 });
  nightstand(11.45, 3.9, 11.95, 4.36, y2); nightstand(14.25, 3.9, 14.75, 4.36, y2);
  luxDesk(11.8, .14, 14.3, .78, y2, MT.sage);
  deco(12.7, y2 + .77, .3, 13.3, y2 + .8, .7, MT.metal); deco(12.7, y2 + .8, .25, 13.3, y2 + 1.16, .3, MT.screen);
  roundChair(13, 1.3, y2, Math.PI, MT.white);
  globeLamp(11.95, .45, y2 + .77);
  niche('z', 10.2 + IN, 1, .25, 2.3, y2, 2.4, MT.sage, 3);
  deco(10.5, y2 + 1.69, 1.2, 10.6, y2 + 1.72, 1.4, MT.black);   // his spare sunglasses
  lounge(15.2, .85, y2, Math.atan2(13.1 - 15.2, 2.3 - .85));
  roundRug(13.1, 2.15, y2, 1.5, MT.sageSoft);
  { // a telescope by the balcony door, pointed at the Sky City
    const tg = new THREE.Group(); tg.position.set(15.2, y2, 3.7);
    [[-.25, -.15], [.25, -.15], [0, .25]].forEach(([dx, dz]) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1.1), MT.trim); l.position.set(dx * .6, .52, dz * .6); l.rotation.set(dz * .45, 0, -dx * .45); tg.add(l); });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, .9, 16), MT.white); tube.position.y = 1.15; tube.rotation.set(0, 0, -1.0); tg.add(tube); W.root.add(tg);
  }
  keep(() => { ceilingRings(13.1, 2.25, 1.55); cove(10.2 + IN, .1, 15.9, 4.5 - IN); });
  // Mom's room (middle left): blush and gold, a big bed under one of her own paintings, a vanity, an armchair by her balcony.
  luxBed(2.2, 4.62, 4.8, 6.9, 'n', y2, { cover: 0xe8c5c8, pillow: 0xfaf3ee, board: C(0xf1d9d2), throwC: 0xd9a6a8 });
  nightstand(1.62, 4.62, 2.12, 5.08, y2); nightstand(4.88, 4.62, 5.38, 5.08, y2);
  keep(() => { picture(3.5, y2 + 1.95, 4.58, 2.2, .9, art(21, 512, 200), 's'); wallFrame('x', 4.6, 2.2, y2 + 1.3, 4.8, y2 + 2.6, .25); });
  deco(1, y2, 8.95, 2.4, y2 + .75, 9.44, MT.whiteGloss); box(1, y2, 8.95, 2.4, y2 + .75, 9.44, MT.white, { hidden: true }); trim(1, y2 + .75, 8.95, 2.4, y2 + .762, 9.44);
  keep(() => { deco(1.2, y2 + .9, 9.38, 2.2, y2 + 1.9, 9.42, MT.metal); wallFrame('x', 9.37, 1.15, y2 + .85, 2.25, y2 + 1.95, .2); });
  roundChair(1.7, 8.45, y2, 0, C(0xe8c5c8));
  box(4.4, y2, 8.9, 6.2, y2 + .9, 9.44, MT.white); trim(4.4, y2 + .9, 8.9, 6.2, y2 + .912, 9.44);
  lounge(.85, 5.25, y2, Math.atan2(3.5 - .85, 7.5 - 5.25), MT.white, 0xf1d9d2);
  roundRug(3.5, 7.75, y2, 1.25, C(0xf1d9d2));
  plant(6.5, 5.1, y2, 1.1);
  keep(() => { ceilingRings(3.5, 7, 1.4); cove(.1, 4.5 + IN, 7 - IN, 9.5 - IN); });
  // Day's room (middle right): black marble and gold, pendant globes either side of the bed, a desk and a lounge chair.
  keep(() => { wallPanel('x', 4.5 + IN, 1, 11.4, y2, 15.0, y2 + 2.55, MT.blackMarble); });
  luxBed(12.1, 4.64, 14.3, 6.8, 'n', y2, { cover: 0xf4f1ea, board: MT.white, throwC: 0x1c1c21 });
  nightstand(11.52, 4.64, 12.02, 5.1, y2, MT.black, false); nightstand(14.38, 4.64, 14.88, 5.1, y2, MT.black, false);
  keep(() => { pendant(11.77, 4.87, y2 + 1.05); pendant(14.63, 4.87, y2 + 1.05); });
  box(12.4, y2 + .3, 6.95, 14.0, y2 + .45, 7.32, MT.white); [12.5, 13.9].forEach(x => deco(x - .03, y2, 6.98, x + .03, y2 + .3, 7.29, MT.trim));
  luxDesk(11, 8.8, 13, 9.44, y2, MT.black, 'w');
  deco(11.7, y2 + .77, 9.05, 12.4, y2 + .8, 9.35, MT.metal); deco(11.7, y2 + .8, 9.3, 12.4, y2 + 1.2, 9.35, MT.screen);
  roundChair(12.1, 8.3, y2, Math.PI, MT.white);
  globeLamp(12.75, 9.15, y2 + .77);
  niche('z', 10.2 + IN, 1, 4.75, 7.2, y2, 2.4, MT.black, 8);
  lounge(15.15, 9.0, y2, Math.atan2(13.2 - 15.15, 7 - 9), MT.white, 0x2a2a30);
  roundRug(13.2, 7.25, y2, 1.45, MT.cream); flatRing(13.2, y2 + .02, 7.25, 1.2, MT.black, .03);
  keep(() => { picture(14.7, y2 + 1.7, 9.43, 1, .7, art(5), 'n'); });
  plant(15.45, 5.0, y2);
  keep(() => { ceilingRings(13.1, 7.0, 1.5, STARS_DARK); cove(10.2 + IN, 4.5 + IN, 15.9, 9.5 - IN); });
  // The kitchen (bottom left): sage cabinets with gold lines, white marble tops, an island with stools.
  {
    const zb = 9.5 + IN;
    box(.1, y2, zb, 5.0, y2 + .86, 10.22, MT.sage);
    deco(.1, y2 + .02, 10.2, 5.0, y2 + .06, 10.24, MT.gold, { shadow: false });
    deco(.1, y2 + .86, zb, 5.05, y2 + .92, 10.3, MT.whiteGloss);
    for (let x = .7; x < 5; x += .6) trim(x, y2 + .12, 10.222, x + .012, y2 + .8, 10.232);
    deco(1.0, y2 + .921, 9.75, 1.6, y2 + .93, 10.15, MT.metal);                        // sink
    deco(2.6, y2 + .921, 9.7, 3.4, y2 + .93, 10.2, MT.black);                          // hob
    keep(() => { deco(.1, y2 + .92, zb, 5.0, y2 + 1.52, zb + .02, MT.floorMarble, { shadow: false }); });   // marble splashback
    keep(() => [[.1, 2.3], [3.7, 5.0]].forEach(([a, b]) => { deco(a, y2 + 1.52, zb, b, y2 + 2.6, 9.92, MT.sage); deco(a, y2 + 1.49, zb, b, y2 + 1.52, 9.88, MT.gold, { shadow: false }); for (let x = a + .55; x < b - .1; x += .55) trim(x, y2 + 1.6, 9.922, x + .012, y2 + 2.52, 9.93); }));   // wall cupboards
    keep(() => { deco(2.45, y2 + 1.75, zb, 3.55, y2 + 2.6, 10.05, MT.white); trim(2.45, y2 + 1.75, 10.05, 3.55, y2 + 1.8, 10.06); });   // hood
    box(5.15, y2, zb, 6.9, y2 + 2.5, 10.25, MT.sage);                                    // tall cupboards, fridge and oven
    wallFrame('x', 10.262, 5.25, y2 + .1, 6.0, y2 + 2.4, .2); wallFrame('x', 10.262, 6.05, y2 + .1, 6.8, y2 + 2.4, .2);
    deco(5.35, y2 + 1.05, 10.25, 5.9, y2 + 1.55, 10.27, MT.black); deco(5.4, y2 + 1.1, 10.27, 5.85, y2 + 1.5, 10.275, MT.screen, { shadow: false });
    box(1.5, y2, 11.45, 4.7, y2 + .86, 12.3, MT.sage);                                  // the island
    deco(1.4, y2 + .86, 11.35, 4.8, y2 + .93, 12.6, MT.whiteGloss); box(1.4, y2 + .86, 11.35, 4.8, y2 + .93, 12.6, MT.white, { hidden: true });
    deco(1.5, y2 + .02, 12.3, 4.7, y2 + .05, 12.33, MT.gold, { shadow: false }); trim(1.5, y2 + .82, 12.302, 4.7, y2 + .832, 12.31);
    ball(2.2, y2 + 1.0, 11.8, .14, C(0xf2a65a)); cyl(4.1, y2 + .93, 11.8, .12, .06, MT.trim);
    [1.95, 2.75, 3.55, 4.35].forEach(x => stool(x, 12.95, y2));
    keep(() => { deco(1.6, y2 + 2.25, 11.85, 4.6, y2 + 2.3, 11.95, MT.gold, { shadow: false }); [1.8, 4.4].forEach(x => cyl(x, y2 + 2.3, 11.9, .006, ROOF - y2 - 2.3, MT.trim)); });
    plant(.5, 15.0, y2, 1.1); plant(6.5, 15.0, y2, .9);
    keep(() => { ceilingRings(3.1, 12.4, 1.45); cove(.1, 9.5 + IN, 7 - IN, 15.4); });
  }
  // The living room (bottom middle and right): a curved white sofa faces the TV on the right-hand wall; the dining
  // table sits between it and the kitchen under a chandelier of gold rings.
  {
    const cx = 13.5, cz = 11.45;
    keep(() => { wallPanel('z', 16 - EXT / 2, -1, 9.65, y2, 12.4, y2 + 2.6, MT.sage); });
    keep(() => { // the TV, showing the Sky City from the 2D game
      const tv = new THREE.TextureLoader().load('sky-city.jpg'); tv.colorSpace = THREE.SRGBColorSpace; tv.repeat.set(.6, .285); tv.offset.set(.2, .03);
      deco(15.8, y2 + .97, 10.17, 15.85, y2 + 1.88, 11.88, MT.black);
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.62, .82), new THREE.MeshStandardMaterial({ map: tv, emissive: 0xffffff, emissiveMap: tv, emissiveIntensity: .8, roughness: .3 }));
      pic.position.set(15.795, y2 + 1.425, 11.025); pic.rotation.y = -Math.PI / 2; W.root.add(pic);
    });
    box(15.42, y2, 10.0, 15.85, y2 + .42, 12.05, MT.whiteGloss); trim(15.42, y2 + .42, 10.0, 15.85, y2 + .432, 12.05); deco(15.4, y2 + .02, 10.02, 15.43, y2 + .05, 12.03, MT.gold, { shadow: false });
    ringSector(cx, cz, y2, .98, 1.78, Math.PI + .3, Math.PI - .6, .42, MT.white, true);           // the curved sofa
    ringSector(cx, cz, y2 + .42, 1.56, 1.8, Math.PI + .3, Math.PI - .6, .4, MT.white);
    ringSector(cx, cz, y2 + .42, 1.0, 1.56, Math.PI + .32, Math.PI - .64, .07, C(0xf6f2ea));
    for (let i = 0; i < 6; i++) { const a = Math.PI + .5 + i * (Math.PI - 1) / 5, x = cx + 1.42 * Math.sin(a), z = cz + 1.42 * Math.cos(a); const p = ball(x, y2 + .7, z, .2, i % 2 ? MT.sage : C(0xf3efe6), 1, .9, .45); p.rotation.y = a; }
    cyl(cx, y2, cz, .2, .3, MT.trim); cyl(cx, y2 + .3, cz, .55, .07, MT.whiteGloss, { seg: 40 }); flatRing(cx, y2 + .335, cz, .55, MT.trim, .018);
    box(cx - .45, y2, cz - .45, cx + .45, y2 + .37, cz + .45, MT.white, { hidden: true });
    ball(cx + .1, y2 + .44, cz - .1, .08, MT.trim); deco(cx - .3, y2 + .37, cz, cx - .05, y2 + .4, cz + .2, C(0xc9a66b));
    [[11.95, 14.55], [13.6, 14.8]].forEach(([x, z]) => lounge(x, z, y2, Math.atan2(cx - x, cz - z), MT.sage, 0xdbe3d2));
    roundRug(cx, cz + .1, y2, 2.0, MT.cream);
    keep(() => { ceilingRings(cx, cz + .1, 1.75, mat(0xe9cf98, { emissive: 0xd8b070, emissiveIntensity: .45, metalness: .3, roughness: .35 })); });
    // the dining table, oval, white on a gold stem, with sage chairs
    const dx = 8.6, dz = 13.15;
    cyl(dx, y2, dz, .32, .03, MT.trim); cyl(dx, y2, dz, .09, .72, MT.trim);
    const top = cyl(dx, y2 + .72, dz, 1, .05, MT.whiteGloss, { seg: 48 }); top.scale.set(.58, 1, 1);
    box(dx - .55, y2 + .7, dz - .95, dx + .55, y2 + .77, dz + .95, MT.white, { hidden: true });
    [[dx - .95, dz - .45], [dx - .95, dz + .45], [dx + .95, dz - .45], [dx + .95, dz + .45], [dx, dz - 1.35], [dx, dz + 1.35]].forEach(([x, z]) => roundChair(x, z, y2, Math.atan2(dx - x, dz - z), MT.sage));
    ball(dx, y2 + .86, dz, .12, MT.whiteGloss, 1, 1.2, 1); [[-.08, .05], [.07, -.04], [0, .09]].forEach(([a, b]) => ball(dx + a, y2 + 1.02, dz + b, .07, MT.bloom));
    keep(() => [.42, .66, .9].forEach((r, i) => { flatRing(dx, y2 + 1.95 + i * .18, dz, r, MT.gold, .02); for (let k = 0; k < 6 + i * 3; k++) { const a = k / (6 + i * 3) * TAU; cyl(dx + r * Math.sin(a), y2 + 1.75 + i * .18, dz + r * Math.cos(a), .006, .2, MT.trim); ball(dx + r * Math.sin(a), y2 + 1.74 + i * .18, dz + r * Math.cos(a), .035, MT.lampGlow); } }));   // the chandelier
    keep(() => { cyl(dx, y2 + 2.31, dz, .008, ROOF - y2 - 2.31, MT.trim); });
    keep(() => { picture(12.3, y2 + 1.95, 9.57, 1.4, .7, art(42), 's'); wallFrame('x', 9.6, 11.45, y2 + 1.45, 13.15, y2 + 2.45, .2); });
    plant(7.5, 15.0, y2, 1.1); plant(15.5, 15, y2); plant(10.6, 9.95, y2, 1.1);
    keep(() => { cove(10.2 + IN, 9.5 + IN, 15.9, 15.4); });
  }
  // a cat bed
  cyl(10.95, F2, 15.0, .38, .12, C(0xb48cff));
  // the upstairs hall
  plant(9.8, .5, F2, 1); plant(7.35, .5, F2, .9);
  furnEnd(upstairs, F2, ROOF);

  // Downstairs. The laundry (top left).
  const downstairs = furnStart();
  [[.4, 1.1], [1.2, 1.9]].forEach(([a, b]) => { box(a, 0, .15, b, .9, .85, MT.white); const d = new THREE.Mesh(new THREE.CircleGeometry(.24, 24), MT.dark); d.position.set((a + b) / 2, .48, .86); W.root.add(d); });
  shelf(2.4, .12, 4.2, .5, 0, 1.8, 3, 9);
  cyl(5, 0, 1.5, .28, .5, C(0xd9c6a5), { solid: true });
  // The garage (left): the family car, a workbench and some shelves. The door's rolled up.
  {
    const car = C(0x8fb4c9), x0 = 1.8, x1 = 4.8, z0 = 9, z1 = 13.6;
    box(x0, .3, z0, x1, 1.05, z1, car);
    box(x0 + .15, 1.05, z0 + 1.1, x1 - .15, 1.6, z1 - 1.2, MT.glass);
    deco(x0 + .2, 1.05, z0 + 1.15, x1 - .2, 1.55, z1 - 1.25, C(0x1d2733));
    deco(x0 + .15, 1.6, z0 + 1.1, x1 - .15, 1.66, z1 - 1.2, car);
    [[x0, z0 + .8], [x1, z0 + .8], [x0, z1 - .8], [x1, z1 - .8]].forEach(([x, z]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .24, 20), MT.black); w.rotation.z = Math.PI / 2; w.position.set(x, .34, z); w.castShadow = true; W.root.add(w); });
    [x0 + .5, x1 - .5].forEach(x => { deco(x - .25, .65, z1 - .01, x + .25, .8, z1 + .02, C(0xff4d4d)); deco(x - .25, .65, z0 - .02, x + .25, .8, z0 + .01, MT.lampGlow); });
  }
  desk(.15, 5, .9, 8, 0, MT.woodDark); shelf(.12, 8.5, .5, 11, 0, 2.0, 4, 14);
  keep(() => { deco(1, 2.55, 15.1, 6, 3.0, 15.45, MT.sage); });                                // the rolled-up garage door
  // The entrance hall: a coat rack, a bench for shoes, a runner rug, and the front door standing open.
  keep(() => { deco(7.92, 0, 14.72, 7.98, 2.3, 15.42, MT.sage); deco(9.22, 0, 14.72, 9.28, 2.3, 15.42, MT.sage); });   // the double front doors, both open
  keep(() => { deco(7.98, .95, 14.8, 8.0, 1.45, 14.83, MT.trim); deco(9.2, .95, 14.8, 9.22, 1.45, 14.83, MT.trim); });                               // the open front door
  rug(8.1, 6, 9.1, 15, 0, 0x5e7d8e);
  box(9.6, 0, 13.3, 10.1, .45, 14.8, MT.woodLight);
  cyl(7.4, 0, 14.6, .03, 1.8, MT.trim); ball(7.4, 1.8, 14.6, .07, MT.trim);
  box(7.06, 0, 8.5, 7.45, .8, 10.2, MT.woodDark); keep(() => { deco(7.07, 1.1, 8.8, 7.1, 2.0, 9.9, MT.metal); });
  plant(9.8, 6.0, 0, 1);
  // Mom's art studio (right): easels and canvases, a long table of paints, her finished work all over the walls.
  rug(10.6, 4, 15.6, 11.5, 0, 0xeee6d8);
  { const r = rng(77); for (let i = 0; i < 40; i++) { const x = lerp(10.8, 15.4, r()), z = lerp(4.2, 11.3, r()), s = .05 + r() * .18; deco(x - s, .022, z - s, x + s, .03, z + s, C([0xe86f68, 0x6cc3c9, 0xf2c14e, 0x9d7ed6, 0x3f5d8a][i % 5]), { shadow: false }); } }
  function easel(x, z, rot, seed) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
    [[-.35, .2], [.35, .2], [0, -.35]].forEach(([dx, dz]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.9, .05), MT.woodLight); l.position.set(dx, .92, dz); l.rotation.set(-dz * .25, 0, dx * .15); g.add(l); });
    const cv = new THREE.Mesh(new THREE.BoxGeometry(1.0, .8, .04), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8 })); cv.position.set(0, 1.35, .24); g.add(cv);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(.96, .76), new THREE.MeshStandardMaterial({ map: art(seed), roughness: .7 })); face.position.set(0, 1.35, .262); g.add(face);
    g.traverse(o => { o.castShadow = true; }); W.root.add(g);
    W.col.push({ x0: x - .4, y0: 0, z0: z - .4, x1: x + .4, y1: 1.8, z1: z + .4 });
  }
  easel(12, 5.5, Math.PI * .85, 3); easel(14.4, 6.6, -Math.PI * .75, 9); easel(12.6, 10, Math.PI, 17);
  box(14.9, 0, 9.2, 15.85, .85, 13.6, MT.woodLight);
  { const r = rng(5); for (let i = 0; i < 12; i++) cyl(lerp(15.05, 15.7, r()), .85, lerp(9.4, 13.4, r()), .06, .12, C([0xe86f68, 0x6cc3c9, 0xf2c14e, 0x9d7ed6, 0x3f5d8a, 0x7fbf7f][i % 6])); }
  cyl(13.2, 0, 7.6, .22, .65, MT.dark, { solid: true });
  keep(() => { [[11, 1.6, .12, 1.4, 1.1], [13, 1.7, .12, 1.0, 1.4], [14.9, 1.5, .12, 1.4, 1.0]].forEach(([x, y, z, w, h], i) => picture(x, y, z, w, h, art(30 + i), 's')); });
  keep(() => { [[10.75, 1.6, 2.5, 1.2, .9], [10.75, 1.6, 10.4, 1.2, .9]].forEach(([x, y, z, w, h], i) => picture(x - .45, y, z, w, h, art(50 + i), 'e')); });
  [[10.9, 13.5], [10.9, 14.3], [11.1, 14.9]].forEach(([x, z], i) => { const g = new THREE.Group(); g.position.set(x, .5, z); g.rotation.set(0, Math.PI / 2, .2); const p = new THREE.Mesh(new THREE.PlaneGeometry(.9, 1), new THREE.MeshStandardMaterial({ map: art(60 + i), side: THREE.DoubleSide })); g.add(p); W.root.add(g); });
  plant(15.5, .5, 0, 1.2); plant(15.5, 15, 0, 1.2);
  furnEnd(downstairs, 0, F2 - .2);

  // ---------------------------------------------------------------- signs over the doors
  function sign(text, color, x, y, z) { const s = nameTag(text, color); s.material.depthTest = true; s.scale.set(1.2, .3, 1); s.position.set(x, y, z); W.root.add(s); }
  sign("Lucio's Room", LOOKS.lucio.tag, 7.12, F2 + 2.42, 3); sign("Arduan's Room", LOOKS.arduan.tag, 10.08, F2 + 2.42, 3);
  sign("Mom's Room", '#ff9fc4', 7.12, F2 + 2.42, 8); sign("Day's Room", LOOKS.day.tag, 10.08, F2 + 2.42, 8);
  sign('Kitchen', '#ffffff', 7.12, F2 + 2.62, 11.75);
  sign('Laundry', '#ffffff', 7.12, 2.42, 2.9); sign('Garage', '#ffffff', 7.12, 2.42, 11.6); sign('Art Studio', '#ff9fc4', 10.08, 2.62, 7.5);

}
buildWorld(false);

// ---------------------------------------------------------------- the game portals
// Glowing portals on the lawn. Two are the races from the 2D city (race3d.js); three are the Gravity Arcade
// (arcade3d.js). Walk into one to start that game.
const PORTALS = [
  { game: 'skyline', name: 'Skyline Sprint', tag: 'SKYLINE SPRINT', a: 0x7ff6ff, b: 0xffd36b, x: 20.8, z: 21 },
  { game: 'tube', name: 'Gravity Tube', tag: 'GRAVITY TUBE', a: 0xff5fd2, b: 0x9b6bff, x: -8.6, z: 22.5 },
  { game: 'orbit', name: 'Orbit Hop', tag: '🌀 ORBIT HOP', a: 0x7fd6a0, b: 0x8fa8ff, x: 3.5, z: 24.5, arcade: true },
  { game: 'skyfall', name: 'Skyfall', tag: '🌀 SKYFALL', a: 0xffb36b, b: 0xff8fb8, x: 20.6, z: 29, arcade: true },
  { game: 'cube', name: 'Gravity Cube', tag: '🌀 GRAVITY CUBE', a: 0xff8fe6, b: 0xb48cff, x: -9.4, z: 17.2, arcade: true },
];
function swirlTex(a, b) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  const rg = g.createRadialGradient(128, 128, 4, 128, 128, 128);
  rg.addColorStop(0, 'rgba(255,255,255,.95)'); rg.addColorStop(.35, hex(a) + 'cc'); rg.addColorStop(.8, hex(b) + '88'); rg.addColorStop(1, hex(b) + '00');
  g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  for (let i = 0; i < 7; i++) { g.strokeStyle = i % 2 ? 'rgba(255,255,255,.5)' : hex(a) + 'aa'; g.lineWidth = 7 - i * .6; g.beginPath(); for (let k = 0; k < 60; k++) { const u = k / 59, r = 10 + u * 110, th = i * .9 + u * 4.2; k ? g.lineTo(128 + Math.cos(th) * r, 128 + Math.sin(th) * r) : g.moveTo(128 + Math.cos(th) * r, 128 + Math.sin(th) * r); } g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
PORTALS.forEach(P => {
  const g = new THREE.Group(); g.position.set(P.x, 0, P.z); g.rotation.y = Math.atan2(8.6 - P.x, 26 - P.z);   // turned to face the front path
  const glow = (c, k = 2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: .3 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, .1, 40), MT.marble); base.position.y = .05; base.receiveShadow = true; g.add(base);
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, .035, 8, 60), glow(P.a)); baseRing.rotation.x = Math.PI / 2; baseRing.position.y = .11; g.add(baseRing);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, .1, 14, 64), glow(P.a, 2.4)); ring.position.y = 1.6; g.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.08, .045, 10, 64, Math.PI * 1.4), glow(P.b, 2.2)); ring2.position.y = 1.6; g.add(ring2);
  const ring3 = new THREE.Mesh(new THREE.TorusGeometry(1.42, .03, 8, 64, Math.PI * .9), glow(P.b, 2)); ring3.position.y = 1.6; g.add(ring3);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.18, 48), new THREE.MeshBasicMaterial({ map: swirlTex(P.a, P.b), transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false }));
  disc.position.y = 1.6; g.add(disc);
  const n = 70, pos = new Float32Array(n * 3), seeds = [];
  for (let i = 0; i < n; i++) seeds.push([Math.random() * TAU, 1.3 + Math.random() * .5, Math.random()]);
  const pts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: P.b, size: .07, transparent: true, opacity: .9, depthWrite: false }));
  pts.position.y = 1.6; g.add(pts);
  const light = new THREE.PointLight(P.a, 6, 7, 1.6); light.position.set(0, 1.6, .6); g.add(light);
  const tag = nameTag(P.tag, '#' + P.a.toString(16)); tag.material.depthTest = true; tag.scale.set(2.4, .6, 1); tag.position.y = 3.35; g.add(tag);
  W.root.add(g);
  Object.assign(P, { g, ring2, ring3, disc, pts, seeds, cool: 0 });
});
function animatePortals(t) {
  PORTALS.forEach(P => {
    P.ring2.rotation.z = t * 1.7; P.ring3.rotation.z = -t * 1.1; P.disc.rotation.z = -t * 1.3;
    const a = P.pts.geometry.attributes.position;
    P.seeds.forEach(([th, r, u], i) => { const k = (u + t * .35) % 1, rr = r * (1 - k * .85), q = th + t * (1.5 + u); a.setXYZ(i, Math.cos(q) * rr, Math.sin(q) * rr, (k - .5) * .4); });
    a.needsUpdate = true;
  });
}

// far off: the white spires of the city, forested hills and mountains, as behind the house in the picture
{
  const r = rng(31);
  for (let i = 0; i < 30; i++) {
    const x = -520 + r() * 1040, z = -430 - r() * 220, h = 45 + r() * 110, w = 2.2 + r() * 3.6;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(w * .55, w, h, 10), MT.spire); tower.position.set(x, h / 2, z); W.root.add(tower);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(w * .62, w * .7, h * .12, 10), MT.spireGlass); band.position.set(x, h * .55, z); W.root.add(band);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(w * .55, h * .45, 10), MT.spire); tip.position.set(x, h + h * .225, z); W.root.add(tip);
  }
  for (let i = 0; i < 26; i++) { const x = -400 + i * 32 + r() * 20, z = -130 - r() * 60, k = 18 + r() * 26; ball(x, -k * .35, z, k, mat([0x4f7d45, 0x5d8c4f, 0x466f3e][i % 3], { roughness: 1 }), 1.4, .7, 1); }
  for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(120 + r() * 80, 140 + r() * 120, 7), mat(0x7f97a8, { roughness: 1 })); m.position.set(-520 + i * 95 + r() * 40, 60, -560 - r() * 120); W.root.add(m); }
}

// ---------------------------------------------------------------- the upside-down house
// Float up out of the garden, through the clouds, and you turn over and land on it: the same house, the same garden,
// the same street and neighbours, hanging upside down over the real ones. It feels like a different place: walls of
// pearl that shimmer, aqua light lines instead of gold, lavender moss for grass, glowing teal trees, flowers that shine,
// sparkles drifting up past you, and a cool violet light coming from the sky "below". It grows on an island with a
// crystal rail round the rim; step over the rail and the breeze carries you back.
const ISLE = { x: 6, z: 20, r: 68 };
const MT_GROUND = MT;
const moteTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(220,250,255,.6)'); gr.addColorStop(1, 'rgba(200,240,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
let motes;
{
  THEME = { wash: new THREE.Color(0xb7a4ff), k: .4, glow: .08 };
  W = WORLDS[1];
  const moss = canvasTex(256, 256, (g, w, h) => {
    const r = rng(23); g.fillStyle = '#6a5bb0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4200; i++) { const c = r(); g.fillStyle = c > .6 ? 'rgba(150,130,230,.55)' : c > .3 ? 'rgba(80,66,150,.5)' : 'rgba(120,220,210,.35)'; g.fillRect(r() * w, r() * h, 1.5, 4); }
    for (let i = 0; i < 60; i++) { g.fillStyle = r() > .5 ? 'rgba(170,255,250,.95)' : 'rgba(255,220,255,.9)'; g.beginPath(); g.arc(r() * w, r() * h, .8 + r() * 1.4, 0, TAU); g.fill(); }
  }, true);
  const pearl = (o = {}) => new THREE.MeshPhysicalMaterial({ color: 0xece4ff, roughness: .28, metalness: .05, iridescence: 1, iridescenceIOR: 1.5, iridescenceThicknessRange: [180, 620], emissive: 0x3a2e7a, emissiveIntensity: .3, ...o });
  MT = makeMT();
  Object.assign(MT, {
    plaster: pearl(), roof: pearl({ color: 0xf2ecff }), marble: pearl({ color: 0xdcd3fb, roughness: .18 }), inner: pearl({ color: 0xe2dcf8, iridescence: .5 }),
    trim: mat(0xaef6ff, { metalness: .7, roughness: .25, emissive: 0x4fd8ff, emissiveIntensity: .35 }),
    gold: mat(0xc4f9ff, { emissive: 0x5ff0ff, emissiveIntensity: 1.9, roughness: .3 }),
    lampGlow: mat(0xe8fbff, { emissive: 0x9ff3ff, emissiveIntensity: 1.7 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xb9a8ff, emissive: 0x6a4cff, emissiveIntensity: .3, transparent: true, opacity: .26, roughness: .05, metalness: .2, depthWrite: false, side: THREE.DoubleSide }),
    grass: new THREE.MeshStandardMaterial({ map: moss, emissive: 0xffffff, emissiveMap: moss, emissiveIntensity: .22, roughness: 1 }),
    leaf: mat(0x52e0c4, { emissive: 0x2fbfa6, emissiveIntensity: .5 }), leaf2: mat(0x9b8cff, { emissive: 0x6f5cff, emissiveIntensity: .5 }),
    hedge: mat(0x40378a, { roughness: .9 }), cypress: mat(0x2f8290, { emissive: 0x1f7280, emissiveIntensity: .4 }),
    blossom: mat(0x9ff3ff, { emissive: 0x6fe8ff, emissiveIntensity: 1.2 }), bloom: mat(0xfff0ff, { emissive: 0xffc8ff, emissiveIntensity: 1 }),
    trunk: mat(0x3f3266), sage: mat(0x7d6fc4, { roughness: .4, metalness: .2 }),
  });
  buildWorld(true);

  // the island: a disc of moss, its rim rail, and a crag of violet rock with crystals under it (above, from the house)
  moss.repeat.set(36, 36);
  const isle = new THREE.Mesh(new THREE.CylinderGeometry(ISLE.r, ISLE.r - 1.5, 2.5, 96), [mat(0x5a4a9c, { roughness: .9 }), MT.grass, MT.grass]);
  isle.position.set(ISLE.x, -1.25, ISLE.z); isle.receiveShadow = true; W.root.add(isle);
  for (let x = ISLE.x - ISLE.r; x < ISLE.x + ISLE.r; x += 2.5) {   // walkable strips, in the shape of the disc
    const dx = Math.max(Math.abs(x - ISLE.x), Math.abs(x + 2.5 - ISLE.x)); if (dx >= ISLE.r) continue;
    const hz = Math.sqrt(ISLE.r * ISLE.r - dx * dx); box(x, -2.5, ISLE.z - hz, x + 2.5, 0, ISLE.z + hz, MT.grass, { hidden: true, cam: false });
  }
  const crag = new THREE.Mesh(new THREE.ConeGeometry(ISLE.r - 1.5, 46, 40, 4), mat(0x4b3d82, { roughness: .95, flatShading: true }));
  { const pos = crag.geometry.attributes.position, r = rng(41); for (let i = 0; i < pos.count; i++) { const k = .85 + r() * .3; pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k); } crag.geometry.computeVertexNormals(); }
  crag.rotation.x = Math.PI; crag.position.set(ISLE.x, -2.5 - 23, ISLE.z); W.root.add(crag);
  { const r = rng(42), cm = mat(0xa8f4ff, { emissive: 0x52d6ff, emissiveIntensity: 1.1, roughness: .2, flatShading: true });
    for (let i = 0; i < 34; i++) { const a = r() * TAU, d = r() * (ISLE.r - 8), k = 1 - d / ISLE.r, len = 3 + r() * 7; const c = new THREE.Mesh(new THREE.ConeGeometry(.6 + r(), len, 5), cm); c.rotation.set(Math.PI + (r() - .5) * .5, 0, (r() - .5) * .5); c.position.set(ISLE.x + Math.cos(a) * d, -2.5 - (1 - k) * 4 - len / 2 - 8 * k * r(), ISLE.z + Math.sin(a) * d); W.root.add(c); } }
  // the crystal rail round the rim (the physics keeps you inside it unless you jump it)
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(ISLE.r - .4, ISLE.r - .4, 1.3, 128, 1, true), MT.glass); rail.position.set(ISLE.x, .65, ISLE.z); W.root.add(rail);
  const railTop = new THREE.Mesh(new THREE.TorusGeometry(ISLE.r - .4, .05, 6, 160), MT.gold); railTop.rotation.x = Math.PI / 2; railTop.position.set(ISLE.x, 1.32, ISLE.z); W.root.add(railTop);
  for (let i = 0; i < 90; i++) { const a = i / 90 * TAU; cyl(ISLE.x + Math.sin(a) * (ISLE.r - .4), 0, ISLE.z + Math.cos(a) * (ISLE.r - .4), .05, 1.32, MT.trim); }
  // glowing crystals growing in the planters and round the garden
  { const r = rng(43), cm = mat(0xd9c8ff, { emissive: 0xa98cff, emissiveIntensity: .9, roughness: .2, flatShading: true });
    [[13.6, 21.6], [13.6, 27.4], [-3.2, 21.6], [-3.2, 27.4], [19.6, 8], [-4, 12], [22, 20], [-9, 22], [4, -4], [12, -4]].forEach(([x, z]) => {
      for (let j = 0; j < 4; j++) { const h = .6 + r() * 1.3, c = new THREE.Mesh(new THREE.ConeGeometry(.12 + r() * .14, h, 5), cm); c.position.set(x + (r() - .5) * .9, h / 2, z + (r() - .5) * .9); c.rotation.set((r() - .5) * .5, r() * TAU, (r() - .5) * .5); W.root.add(c); }
    }); }
  // a cool light in a few of the rooms, instead of the warm ones below
  [[8.6, 2.3, 8], [13, 2.3, 7], [8.6, F2 + 2.4, 5], [8.6, F2 + 2.3, 12.5], [8.6, 3.5, 24]].forEach(([x, y, z]) => { const l = new THREE.PointLight(0xbfe9ff, 8, 10, 1.6); l.position.set(x, y, z); W.root.add(l); });
  // sparkles drifting slowly upwards (towards the real house) all over the garden
  const N = 520, pos = new Float32Array(N * 3), r = rng(44);
  for (let i = 0; i < N; i++) { const a = r() * TAU, d = Math.sqrt(r()) * (ISLE.r - 4); pos.set([ISLE.x + Math.cos(a) * d, r() * 16, ISLE.z + Math.sin(a) * d], i * 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  motes = new THREE.Points(geo, new THREE.PointsMaterial({ map: moteTex, size: .32, color: 0xd6f6ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  W.root.add(motes);

  W = WORLDS[0]; MT = MT_GROUND; THEME = null;
}
// The light from below that the upside-down house lives in. The sun and this light trade places as you cross over,
// and only the world you are in redraws its shadows.
const hemiUp = new THREE.HemisphereLight(0xcbb8ff, 0x000000, .15); hemiUp.position.set(0, -1, 0); scene.add(hemiUp);
const underLight = new THREE.DirectionalLight(0xe9dcff, .2);
underLight.position.set(-22, UP - 50, ZF - 36); underLight.target.position.set(8, UP, 8);
underLight.castShadow = true; underLight.shadow.mapSize.set(2048, 2048);
Object.assign(underLight.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 140 });
underLight.shadow.bias = -.0004; underLight.shadow.normalBias = .03; underLight.shadow.autoUpdate = false; underLight.shadow.needsUpdate = true;
scene.add(underLight, underLight.target);

// ---------------------------------------------------------------- the upside-down Sky City, far off and higher still
{
  const CY = 240, cx = 150, cz = -170;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(70, 50, 6, 40), mat(0xdfe8f0, { roughness: .4 })); base.position.set(cx, CY + 3, cz); W.root.add(base);
  const r = rng(99);
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU, d = r() * 52, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, w = 5 + r() * 9, h = 14 + r() * 46;
    box(x - w / 2, CY - h, z - w / 2, x + w / 2, CY, z + w / 2, MT.windowsCity, { uv: 10, cam: false });
    if (r() > .6) { const sp = new THREE.Mesh(new THREE.ConeGeometry(w * .35, 10, 8), mat(0xf4f0ff, { emissive: 0x9fe8ff, emissiveIntensity: .4 })); sp.rotation.x = Math.PI; sp.position.set(x, CY - h - 5, z); W.root.add(sp); }
  }
}
// clouds drifting between the house and the city
const clouds = [];
{
  const tex = canvasTex(128, 128, (g) => { const r = rng(4); for (let i = 0; i < 9; i++) { const x = 30 + r() * 68, y = 40 + r() * 48, rad = 22 + r() * 26, gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } });
  const r = rng(8);
  for (let i = 0; i < 24; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: .85 })); s.position.set(-160 + r() * 320, MID - 14 + r() * 28, -160 + r() * 320); const k = 30 + r() * 40; s.scale.set(k, k * .5, 1); W.root.add(s); clouds.push(s); }
}

// Each collider gets an upside-down twin (y negated), used by anyone walking on the ceiling: see physics()
const flipCol = b => { b.f.y0 = -b.y1; b.f.y1 = -b.y0; };
WORLDS.forEach(w => { w.colF = w.col.map(b => { b.f = { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 }; flipCol(b); return b.f; }); });
const colsOf = c => c.ceil ? WORLDS[c.world].colF : WORLDS[c.world].col;

// ---------------------------------------------------------------- where am I?
const ROOMS = [
  { f: 2, n: "Lucio's Room", r: [0, 0, 7, 4.5] }, { f: 2, n: "Arduan's Room", r: [10.2, 0, 16, 4.5] },
  { f: 2, n: "Mom's Room", r: [0, 4.5, 7, 9.5] }, { f: 2, n: "Day's Room", r: [10.2, 4.5, 16, 9.5] },
  { f: 2, n: 'Kitchen', r: [0, 9.5, 7, 15.5] }, { f: 2, n: 'Living Room', r: [7, 9.5, 16, 15.5] }, { f: 2, n: 'Upstairs Hall', r: [7, 0, 10.2, 9.5] },
  { f: 2, n: "Arduan's Balcony", r: [16, .5, 17.6, 4], out: true }, { f: 2, n: "Mom's Balcony", r: [-1.6, 5, 0, 9], out: true },
  { f: 2, n: 'The Big Balcony', r: [-.1, 15.5, 17.8, 17.3], out: true }, { f: 2, n: 'The Big Balcony', r: [16, 9.5, 17.8, 15.5], out: true },
  { f: 1, n: 'Laundry', r: [0, 0, 7, 4.5] }, { f: 1, n: 'Garage', r: [0, 4.5, 7, 15.5] }, { f: 1, n: 'Entrance Hall', r: [7, 0, 10.2, 15.5] },
  { f: 1, n: "Mom's Art Studio", r: [10.2, 0, 16, 15.5] },
];
const inR = (p, r) => p.x >= r[0] && p.x <= r[2] && p.z >= r[1] && p.z <= r[3];
// w: which world p is in (its own coordinates): 0 the ground, 1 the upside-down house
// ceil: they are walking on the ceiling, so p is their feet and their head hangs h below
function whereAmI(p, w = 0, ceil = false, h = 1.75) {
  if (p.y > 14) return 'In the clouds, between the two houses';
  if (w) return 'Upside down · ' + whereAmI(p, 0, ceil, h).replace('Upstairs · ', '').replace('Downstairs · ', '');
  if (ceil) {
    const floor = p.y - h >= F2 - .4 ? 2 : 1, room = ROOMS.find(R => R.f === floor && inR(p, R.r));
    return 'On the ceiling · ' + (room ? room.n : 'over the stairs');
  }
  if (p.y > ROOF + 2.5) return 'Flying over the house';
  const portal = PORTALS.find(P => Math.hypot(p.x - P.x, p.z - P.z) < 4);
  if (portal && p.y < 3) return 'The ' + portal.name + ' portal';
  const inside = p.x > 0 && p.x < 16 && p.z > 0 && p.z < 15.5;
  if (p.y >= ROOF - .3 && inside) return 'On the roof';
  if (p.x >= STAIR.x0 && p.x <= STAIR.x1 && p.z >= STAIR.zTop && p.z <= STAIR.zBot && p.y > .1 && p.y < F2 - .05) return 'On the stairs';
  const floor = p.y >= F2 - .4 ? 2 : 1;
  const room = ROOMS.find(R => R.f === floor && inR(p, R.r));
  if (room) return (room.out ? '' : floor === 2 ? 'Upstairs · ' : 'Downstairs · ') + room.n;
  if (p.z > 15.5 && p.z < 19.5 && p.x > 7 && p.x < 10.5 && p.y < 1) return 'The front porch';
  return p.y > 1.5 ? 'In the air' : 'The garden';
}

// ---------------------------------------------------------------- the family
const CAST = ['arduan', 'lucio', 'day', 'cat'];
const PR = .3, STEP = .36;
const chars = {};
const startAt = {
  arduan: { x: 8.6, y: 0, z: 26, yaw: 0 }, lucio: { x: 4.2, y: F2, z: 2.6, yaw: 1.2 },
  day: { x: 12.4, y: F2, z: 7.2, yaw: -2.2 }, cat: { x: 13.6, y: F2, z: 13.6, yaw: 2.4 },
};
CAST.forEach(k => {
  const rig = makeRig(k), tag = nameTag(LOOKS[k].name, LOOKS[k].tag);
  tag.position.y = k === 'cat' ? 1.05 : 2.25; tag.scale.set(1.5, .38, 1); tag.material.depthTest = true; rig.root.add(tag);
  rig.root.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  scene.add(rig.root);
  const s = startAt[k];
  chars[k] = { k, rig, tag, p: new THREE.Vector3(s.x, s.y, s.z), v: new THREE.Vector3(), yaw: s.yaw, face: s.yaw, grounded: true, airJumps: 1, phase: 0, h: k === 'cat' ? .5 : 1.75, r: k === 'cat' ? .22 : PR, wander: 0, goal: null,
    world: 0, floating: false, drift: false, ghost: false, ghostUntil: null, ceil: false, ceilT: 0 };
});
let who = 'arduan';
const me = () => chars[who];

// ---------------------------------------------------------------- Arduan's walk sheets
// Arduan walks as a cut-out from his photo walk sheets (front, back and side; see sprite3d.js), turned to face
// the camera. Flying and flipping he switches to his 3D model, since the sheets only walk.
chars.arduan.sprite = new SpriteBody(scene, ARDUAN_SHEETS);

// ---------------------------------------------------------------- movement and collisions
function pushOut(c) {
  const p = c.p, r = c.r;
  for (const b of colsOf(c)) {
    if (b.y1 <= p.y + STEP || b.y0 >= p.y + c.h) continue;
    const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
    const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
    else {
      const l = p.x - b.x0, rr = b.x1 - p.x, n = p.z - b.z0, s = b.z1 - p.z, m = Math.min(l, rr, n, s);
      if (m === l) p.x = b.x0 - r; else if (m === rr) p.x = b.x1 + r; else if (m === n) p.z = b.z0 - r; else p.z = b.z1 + r;
    }
  }
}
function groundUnder(c) {
  const p = c.p, r = c.r * .8; let g = -Infinity;
  for (const b of colsOf(c)) {
    if (b.y1 > p.y + STEP || b.y1 <= g) continue;
    if (p.x + r < b.x0 || p.x - r > b.x1 || p.z + r < b.z0 || p.z - r > b.z1) continue;
    const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
    if ((p.x - cx) ** 2 + (p.z - cz) ** 2 > r * r) continue;
    g = b.y1;
  }
  return g;
}
function overlapsSomething(c) {   // still inside a wall or floor (after floating through it)?
  const p = c.p, r = c.r * .9;
  for (const b of colsOf(c)) {
    if (b.y1 <= p.y + STEP || b.y0 >= p.y + c.h) continue;
    const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
    if ((p.x - cx) ** 2 + (p.z - cz) ** 2 < r * r) return true;
  }
  return false;
}
function ceilingOver(c, from) {
  const p = c.p, r = c.r * .8; let ceil = Infinity;
  for (const b of colsOf(c)) {
    if (b.y0 < from + c.h - .02 || b.y0 >= ceil) continue;
    const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
    if ((p.x - cx) ** 2 + (p.z - cz) ** 2 > r * r) continue;
    ceil = b.y0;
  }
  return ceil;
}
const S = { fly: false, lowG: false, cam: 'third', map: true };

// ---------------------------------------------------------------- walking on the ceiling
// Inside the house (either house), press U and gravity turns over for you alone: you fall up onto the ceiling and
// walk about on it, head down, and the view rolls over so the ceiling is your floor. Walk off its edge into the
// stairwell and you fall up to the next ceiling. The physics runs with every height negated against the colliders'
// upside-down twins, so on the ceiling it's ordinary walking. The camera works in the same turned-over frame (a half
// turn about z, so x is negated too, which keeps it a true rotation and the picture the right way round).
const INSIDE = { x0: 0, x1: 16, z0: 0, z1: 15.5 };
function indoors(c) {
  const p = c.p;
  if (p.x <= INSIDE.x0 || p.x >= INSIDE.x1 || p.z <= INSIDE.z0 || p.z >= INSIDE.z1) return false;
  return c.ceil ? p.y > .2 && p.y < ROOF + .45 : p.y > -.05 && p.y < ROOF - .4;
}
function setCeil(c, on, quiet = false) {
  if (on === c.ceil) return true;
  const mine = c === me();
  if (on) {
    if (c.floating || c.drift) { if (mine && !quiet) toast('Land first, then you can walk on the ceiling'); return false; }
    if (!indoors(c)) { if (mine && !quiet) toast('Ceiling walking only works indoors: go inside the house first'); return false; }
    if (mine && S.fly) setFly(false, true);
    // turn over in place: your feet go where your head was (or up to the ceiling, if that's nearer)
    c.p.y = Math.min(c.p.y + c.h, ceilingOver(c, c.p.y));
  } else c.p.y -= c.h;
  c.ceil = on; c.v.y = 0; c.grounded = false; c.flip = 0; c.goal = null; c.airJumps = 1;
  if (reduceMotion) c.ceilT = on ? 1 : 0;
  if (mine) {
    // keep the view where it was, then roll it over smoothly (as when crossing to the other house)
    yaw = -yaw; pitch = clamp(-pitch, -1.35, 1.2); roll = Math.PI; camShiftPending = true;
    ceilUI();
    if (!quiet) toast(on ? (FURN.on ? 'Up you go! Walking on the ceiling, with the furniture' : 'Up you go! Walking on the ceiling. Press I to float the furniture up too') : 'Back on the floor');
  }
  return true;
}
function ceilUI() { const on = me().ceil; hud.ceil.setAttribute('aria-pressed', on); hud.ceil.firstChild.textContent = on ? 'On the ceiling ' : 'Ceiling walk '; }

// ---------------------------------------------------------------- the furniture floats up (see furnEnd)
const FURN = { on: false, k: 0, up: false };
const easeIO = s => s * s * (3 - 2 * s), fq = new THREE.Quaternion();
function setFurniture(on) {
  FURN.on = on; hud.furn.setAttribute('aria-pressed', on);
  toast(on ? 'The furniture is floating up… it lands on the ceilings upside down' : 'The furniture is drifting back down to the floors');
}
function furniture(dt) {
  const goal = FURN.on ? 1 : 0; if (FURN.k === goal) return;
  FURN.k = reduceMotion ? goal : clamp(FURN.k + (goal ? dt : -dt) / 3.4, 0, 1);
  WORLDS.forEach(w => w.furn.forEach(p => {
    const s = easeIO(clamp(FURN.k * 1.8 - p.delay, 0, 1));
    fq.setFromAxisAngle(p.u, Math.PI * s);
    p.o.quaternion.copy(p.Q0).premultiply(fq);
    p.o.position.copy(p.P0).sub(p.K).applyQuaternion(fq).add(p.K); p.o.position.y += p.dy * s;
  }));
  // what you bump into and stand on moves over once it's mostly there
  const up = FURN.k > .6;
  if (up !== FURN.up) {
    FURN.up = up;
    WORLDS.forEach(w => w.furnCol.forEach(e => { e.b.y0 = up ? e.Y + e.C - e.y1 : e.y0; e.b.y1 = up ? e.Y + e.C - e.y0 : e.y1; flipCol(e.b); }));
  }
}

// ---------------------------------------------------------------- floating between the two houses
// Press R (or ⇅) and you float straight up, through ceilings and roofs, like a balloon. Halfway, in the clouds, the
// world turns over: the house you left is now overhead, and you drift gently down onto the other one and land.
// Press R again on the way up to stop and drift back down.
const FLOAT_V = 9;
function startFloat(c) {
  if (c.ceil) setCeil(c, false, true);
  if (c.floating) { c.floating = false; c.drift = c.p.y > 4; if (c === me()) { floatUI(); toast('Stopped floating: drifting back down'); } return; }
  c.floating = true; c.grounded = false; c.v.y = Math.max(c.v.y, 2.5); c.goal = null;
  if (c === me()) {
    if (S.fly) setFly(false, true);
    floatUI(); toast(c.world ? 'Floating back up towards home…' : 'Floating up! Right through the roof, up through the clouds…');
  }
}
function crossOver(c) {
  const w = c.world ^ 1;
  c.world = w; c.p.y = UP - c.p.y; c.p.z = ZF - c.p.z; c.v.y = -c.v.y; c.v.z = -c.v.z;
  c.face = Math.PI - c.face; c.floating = false; c.drift = true; c.grounded = false; c.flip = 0;
  WORLDS[w].root.add(c.rig.root); if (c.sprite) WORLDS[w].root.add(c.sprite.g);
  if (c === me()) {
    // keep the view where it was, then roll the world over smoothly
    yaw = Math.PI - yaw; pitch = clamp(-pitch, -1.35, 1.2); roll = Math.PI; camShiftPending = true;
    if (S.fly) setFly(false, true);
    floatUI(); toast(w ? 'The world turned over! Drifting down onto the upside-down house' : 'The right way up again. Drifting down to home');
  } else {
    // the others drift down into their own rooms, passing through the roof on the way
    const hb = HOME[c.k]; c.p.x = lerp(hb[0], hb[2], Math.random()); c.p.z = lerp(hb[1], hb[3], Math.random()); c.ghostUntil = F2 + .3;
  }
}
function landed(c) {
  c.drift = false;
  if (c !== me()) return;
  toast(c.world ? 'You landed on the upside-down house. Look up: home is hanging in the sky!' : 'Home, the right way up');
}

function physics(c, dt, wish, up, down, jumpPressed) {
  const inv = c.ceil;   // on the ceiling: run everything below with heights negated (see colsOf)
  if (inv) { c.p.y = -c.p.y; c.v.y = -c.v.y; }
  const flying = S.fly && c === me() && !inv, J = c.k === 'cat' ? 7.2 : 8.1;
  // drifting between the houses, gravity is gentle and you come down slowly
  const G = c.drift ? 5 : S.lowG ? 7 : 22, fall = c.drift ? -7.5 : -34;
  const passing = c.floating || (c.ghostUntil != null && c.p.y > c.ghostUntil);
  if (c.ghostUntil != null && !passing) c.ghostUntil = null;
  const ghost = passing || c.ghost;
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight');
  let speed = c.k === 'cat' ? 5 : 4.4;
  if (!flying && run) speed *= 1.6;
  if (flying) { c.flyBoost = clamp((c.flyBoost || 0) + (wish.lengthSq() > .01 ? dt * .45 : -dt * 2), 0, 1); speed = lerp(9, 26, c.flyBoost * c.flyBoost); }
  const k = damp(dt, c.grounded || flying ? 12 : 3.5);
  c.v.x += (wish.x * speed - c.v.x) * k; c.v.z += (wish.z * speed - c.v.z) * k;
  if (flying) { const vy = ((up ? 1 : 0) - (down ? 1 : 0)) * speed * .8; c.v.y += (vy - c.v.y) * damp(dt, 8); }
  else if (c.floating) c.v.y += (FLOAT_V - c.v.y) * damp(dt, 1.4);
  else {
    if (jumpPressed) {
      if (c.grounded) { c.v.y = J * (S.lowG ? .82 : 1); c.grounded = false; }
      else if (c.airJumps > 0) { c.v.y = J * .85 * (S.lowG ? .82 : 1); c.airJumps--; c.flip = 1; }
    }
    c.v.y = Math.max(fall, c.v.y - G * dt);
  }
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(c.v.x), Math.abs(c.v.y), Math.abs(c.v.z)) * dt / .08));
  const h = dt / n, wasGrounded = c.grounded;
  for (let i = 0; i < n; i++) {
    c.p.x += c.v.x * h; c.p.z += c.v.z * h; if (!ghost) pushOut(c);
    const y0 = c.p.y; c.p.y += c.v.y * h;
    if (c.v.y > 0 && !ghost) { const ceil = ceilingOver(c, y0); if (c.p.y + c.h > ceil) { c.p.y = ceil - c.h; c.v.y = 0; } }
    if (passing) { c.grounded = false; continue; }
    const g = groundUnder(c);
    if (c.v.y <= 0 && (c.p.y <= g || (wasGrounded && !flying && c.p.y - g < STEP))) { c.p.y = g; c.v.y = 0; c.grounded = true; c.airJumps = 1; if (c.drift) landed(c); }
    else if (c.p.y > g + .01) c.grounded = false;
  }
  // after floating through a wall or a floor, walls only work again once you are clear of them
  c.ghost = passing || (c.ghost && overlapsSomething(c));
  if (inv) {
    c.p.y = -c.p.y; c.v.y = -c.v.y;
    // wandered outside (or fell up out of the house)? gravity is the right way up again out there
    if (!indoors(c)) { setCeil(c, false, true); if (c === me()) toast('Outside the house, gravity pulls the usual way again'); }
    return;
  }
  // halfway up, in the clouds, you turn over into the other world
  if (c.p.y > MID) crossOver(c);
  if (c.world) {
    // the crystal rail round the island holds you in, unless you jump it or fly
    const dx = c.p.x - ISLE.x, dz = c.p.z - ISLE.z, d = Math.hypot(dx, dz), lim = ISLE.r - .4 - c.r;
    if (d > lim && c.p.y < 1.3 && c.p.y > -1.5 && !flying && !passing) { c.p.x = ISLE.x + dx / d * lim; c.p.z = ISLE.z + dz / d * lim; }
    // fell off the island? the breeze carries you back to the upside-down front path
    if (c.p.y < -30) { c.p.set(8.6, 6, 26); c.v.set(0, 0, 0); c.drift = true; if (c === me()) toast('Whoops! The breeze carried you back onto the island'); }
  }
  // stay in the world: the hedge-line is far out, but don't let anyone fly off for ever
  c.p.x = clamp(c.p.x, -180, 180); c.p.z = clamp(c.p.z, -180, 180); c.p.y = clamp(c.p.y, c.world ? -40 : 0, UP);
}

// ---------------------------------------------------------------- input
const keys = new Set(), tapped = new Set();
const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyC', 'KeyF', 'KeyG', 'KeyV', 'KeyM', 'Tab', 'KeyH', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyR', 'KeyU', 'KeyI']);
addEventListener('keydown', e => {
  if (!started || e.target.closest?.('input,textarea')) return;
  if (GAME_KEYS.has(e.code)) e.preventDefault();
  if (!e.repeat) tapped.add(e.code);
  keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

let yaw = 0, pitch = -.12, camDist = 5.2, camNow = 5.2, roll = 0, camShiftPending = false;
const camShift = new THREE.Vector3(), prevCam = new THREE.Vector3();
const look = (dx, dy, k = .0028) => { yaw -= dx * k; pitch = clamp(pitch - dy * k, -1.35, 1.2); };
canvas.addEventListener('click', () => { if (started && !touchMode && document.pointerLockElement !== canvas) canvas.requestPointerLock?.(); });
addEventListener('mousemove', e => { if (document.pointerLockElement === canvas) look(e.movementX, e.movementY); });
let dragging = null;
canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && document.pointerLockElement !== canvas) dragging = { x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => { if (dragging && e.pointerType === 'mouse') { look(e.clientX - dragging.x, e.clientY - dragging.y); dragging = { x: e.clientX, y: e.clientY }; } });
addEventListener('pointerup', () => { dragging = null; });
canvas.addEventListener('wheel', e => { e.preventDefault(); camDist = clamp(camDist + e.deltaY * .005, 1.6, 14); }, { passive: false });

// touch: a stick on the left, drag anywhere else to look, buttons on the right
const touchMode = matchMedia('(pointer: coarse)').matches;
const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 }, lookTouch = { id: null, x: 0, y: 0 };
const touchHeld = new Set();
if (touchMode) {
  document.body.classList.add('touch');
  const pad = document.getElementById('stick'), knob = pad.querySelector('i');
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    if (e.clientX < innerWidth * .42 && stick.id === null) { stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; stick.x = stick.y = 0; pad.style.left = e.clientX + 'px'; pad.style.top = e.clientY + 'px'; pad.classList.add('on'); }
    else if (lookTouch.id === null) { lookTouch.id = e.pointerId; lookTouch.x = e.clientX; lookTouch.y = e.clientY; }
  });
  addEventListener('pointermove', e => {
    if (e.pointerId === stick.id) { const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, d = Math.hypot(dx, dy), m = Math.min(1, d / 55); stick.x = d ? dx / d * m : 0; stick.y = d ? dy / d * m : 0; knob.style.transform = `translate(${stick.x * 34}px,${stick.y * 34}px)`; }
    else if (e.pointerId === lookTouch.id) { look(e.clientX - lookTouch.x, e.clientY - lookTouch.y, .005); lookTouch.x = e.clientX; lookTouch.y = e.clientY; }
  });
  const end = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; knob.style.transform = ''; pad.classList.remove('on'); } if (e.pointerId === lookTouch.id) lookTouch.id = null; };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  document.querySelectorAll('[data-hold]').forEach(b => {
    const k = b.dataset.hold;
    b.addEventListener('pointerdown', e => { e.preventDefault(); touchHeld.add(k); if (k === 'jump') tapped.add('Space'); if (k === 'float') tapped.add('KeyR'); b.classList.add('on'); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => b.addEventListener(ev, () => { touchHeld.delete(k); b.classList.remove('on'); }));
  });
}

// ---------------------------------------------------------------- HUD
const $ = id => document.getElementById(id);
const hud = { where: $('where'), fly: $('btnFly'), float: $('btnFloat'), low: $('btnLow'), cam: $('btnCam'), who: $('btnWho'), map: $('btnMap'), toast: $('toast'), mapCv: $('map'), ceil: $('btnCeil'), furn: $('btnFurn') };
let toastT = 0;
function toast(msg) { hud.toast.textContent = msg; hud.toast.classList.add('show'); toastT = 2.2; }
function setFly(on, quiet = false) {
  if (on && me().ceil) setCeil(me(), false, true);
  S.fly = on; hud.fly.setAttribute('aria-pressed', on); document.body.classList.toggle('flying', on);
  if (on && me().floating) { me().floating = false; floatUI(); }
  if (!quiet) toast(on ? (touchMode ? 'Flying! ▲ to rise, ▼ to sink. Keep going to build up speed' : 'Flying! Space to rise, Shift to sink. Hold a direction to build up speed') : 'Flying off: back down to earth');
}
function floatUI() {
  const c = me(); hud.float.setAttribute('aria-pressed', c.floating);
  hud.float.firstChild.textContent = c.floating ? 'Floating… ' : c.world ? 'Float home ' : 'Float up ';
}
function setLow(on) { S.lowG = on; hud.low.setAttribute('aria-pressed', on); toast(on ? 'Low gravity: the Gravity Thief took most of it' : 'Gravity is back to normal'); }
function setCam() { S.cam = S.cam === 'third' ? 'first' : 'third'; hud.cam.textContent = S.cam === 'third' ? 'Camera: behind' : 'Camera: eyes'; toast(S.cam === 'first' ? 'Seeing through their eyes' : 'Camera behind'); }
function setWho(k) {
  const prev = me(); prev.v.set(0, prev.v.y, 0); who = k; const c = me(); c.goal = null;
  yaw = c.ceil ? -c.face : c.face; roll = 0; hud.who.textContent = 'Playing: ' + LOOKS[k].name; floatUI(); ceilUI();
  toast('Now playing as ' + LOOKS[k].name + (c.world ? ', up in the upside-down house' : '') + (c.ceil ? ', on the ceiling' : ''));
}
function setMap() { S.map = !S.map; hud.map.setAttribute('aria-pressed', S.map); hud.mapCv.hidden = !S.map; }
hud.fly.addEventListener('click', () => setFly(!S.fly));
hud.float.addEventListener('click', () => startFloat(me()));
hud.low.addEventListener('click', () => setLow(!S.lowG));
hud.cam.addEventListener('click', setCam);
hud.who.addEventListener('click', () => setWho(CAST[(CAST.indexOf(who) + 1) % CAST.length]));
hud.map.addEventListener('click', setMap);
hud.ceil.addEventListener('click', () => setCeil(me(), !me().ceil));
hud.furn.addEventListener('click', () => setFurniture(!FURN.on));
$('btnHome').addEventListener('click', () => { const c = me(); if (c.ceil) { setCeil(c, false, true); roll = 0; camShiftPending = false; } c.p.set(8.6, F2, .6); c.v.set(0, 0, 0); c.floating = c.drift = c.ghost = false; floatUI(); yaw = Math.PI; pitch = -.12; toast('Back to the top of the stairs'); });

// the floor plan in the corner, drawn from the room list, with you on it
const mctx = hud.mapCv.getContext('2d');
function drawMap(c) {
  const bodyY = o => o.ceil ? o.p.y - o.h : o.p.y;   // on the ceiling, go by where their head is
  const W = hud.mapCv.width, H = hud.mapCv.height, s = W / 21, ox = 2.3, oz = 1.6, floor = bodyY(c) >= F2 - .4 && bodyY(c) < ROOF + 1 ? 2 : 1;
  const X = x => (x + ox) * s, Z = z => (z + oz) * s;
  mctx.clearRect(0, 0, W, H);
  mctx.fillStyle = 'rgba(14,20,24,.72)'; mctx.beginPath(); mctx.roundRect(0, 0, W, H, 14); mctx.fill();
  mctx.font = '600 10px Fredoka, sans-serif'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle';
  ROOMS.filter(R => R.f === floor).forEach(R => {
    const [a, b, cc, d] = R.r, here = inR(c.p, R.r) && whereAmI(c.p, c.world, c.ceil, c.h).endsWith(R.n);
    mctx.fillStyle = R.out ? 'rgba(160,190,210,.18)' : here ? 'rgba(255,211,107,.35)' : 'rgba(255,255,255,.08)';
    mctx.fillRect(X(a), Z(b), (cc - a) * s, (d - b) * s);
    mctx.strokeStyle = 'rgba(255,255,255,.55)'; mctx.lineWidth = 1; mctx.strokeRect(X(a), Z(b), (cc - a) * s, (d - b) * s);
    if (!R.out) { mctx.fillStyle = '#f4efe6'; mctx.fillText(R.n.replace("'s Room", '').replace('Upstairs ', '').replace('Entrance Hall', 'Hall').replace("Mom's Art Studio", 'Studio'), X((a + cc) / 2), Z((b + d) / 2)); }
  });
  mctx.fillStyle = 'rgba(255,255,255,.25)'; mctx.fillRect(X(STAIR.x0), Z(STAIR.zTop), (STAIR.x1 - STAIR.x0) * s, (STAIR.zBot - STAIR.zTop) * s);
  mctx.fillStyle = '#cfd8dc'; mctx.font = '700 10px Fredoka, sans-serif'; mctx.textAlign = 'left'; mctx.fillText((c.world ? 'UPSIDE DOWN · ' : '') + (floor === 2 ? 'SECOND FLOOR' : 'FIRST FLOOR'), 8, H - 9);
  CAST.forEach(k => {
    const o = chars[k], of = bodyY(o) >= F2 - .4 && bodyY(o) < ROOF + 1 ? 2 : 1; if ((of !== floor || o.world !== c.world) && o !== c) return;
    const x = X(o.p.x), y = Z(o.p.z); if (x < 0 || y < 0 || x > W || y > H) return;
    mctx.fillStyle = LOOKS[k].tag; mctx.beginPath();
    if (o === c) { const a = o.face; mctx.moveTo(x - Math.sin(a) * 7, y - Math.cos(a) * 7); mctx.lineTo(x + Math.cos(a) * 4.5 + Math.sin(a) * 3, y - Math.sin(a) * 4.5 + Math.cos(a) * 3); mctx.lineTo(x - Math.cos(a) * 4.5 + Math.sin(a) * 3, y + Math.sin(a) * 4.5 + Math.cos(a) * 3); mctx.closePath(); mctx.fill(); mctx.strokeStyle = '#fff'; mctx.stroke(); }
    else { mctx.arc(x, y, 3.2, 0, TAU); mctx.fill(); }
  });
}

// ---------------------------------------------------------------- the others: they potter about their own rooms
const HOME = { arduan: [10.8, .6, 15.4, 4], lucio: [2.6, .6, 6.4, 4], day: [10.9, 4.9, 15, 8.4], cat: [8, 10, 15, 15] };
function npc(c, dt) {
  c.wander -= dt;
  const box4 = HOME[c.k], homeFloor = c.p.y >= F2 - .4;
  if (c.wander <= 0) {
    c.wander = 2.5 + Math.random() * 5;
    // if you're up in the other house, now and then they float over to join you
    if (c.world !== me().world && c.grounded && !c.floating && Math.random() < .3) { startFloat(c); return physics(c, dt, new THREE.Vector3(), false, false, false); }
    const atHome = homeFloor && c.p.x > box4[0] - .5 && c.p.x < box4[2] + .5 && c.p.z > box4[1] - .5 && c.p.z < box4[3] + .5;
    c.goal = atHome && Math.random() < .65 ? new THREE.Vector3(lerp(box4[0], box4[2], Math.random()), 0, lerp(box4[1], box4[3], Math.random())) : null;
  }
  const wish = new THREE.Vector3();
  if (c.goal) { wish.set(c.goal.x - c.p.x, 0, c.goal.z - c.p.z); if (wish.length() < .3) { c.goal = null; wish.set(0, 0, 0); } else wish.normalize().multiplyScalar(.45); }
  physics(c, dt, wish, false, false, false);
}

// ---------------------------------------------------------------- into a race
let racing = false;
function enterPortals(c, dt) {
  if (c.world) return;   // the portals are only in the real garden
  PORTALS.forEach(P => {
    P.cool = Math.max(0, P.cool - dt);
    const d = Math.hypot(c.p.x - P.x, c.p.z - P.z);
    if (d < 4 && c.p.y < 3 && P.hint !== true && !P.cool) { P.hint = true; toast(`${P.name}: walk into the portal to play`); } else if (d > 5) P.hint = false;
    if (P.cool || c.p.y > 2.5 || d > .85) return;
    if (P.arcade) { playPortal(P.game); return; }
    if (!window.GravityRace) { toast('The race is still warming up…'); return; }
    racing = true; keys.clear(); tapped.clear(); touchHeld.clear(); stick.x = stick.y = 0; if (S.fly) setFly(false);
    if (document.pointerLockElement) document.exitPointerLock?.();
    window.GravityRace.start({ game: P.game, runner: who, muted: false, back: 'Back to the house', onExit: () => {
      // step back out of the portal and turn to the house, so you don't walk straight back in
      const a = P.g.rotation.y; c.p.set(P.x + Math.sin(a) * 2.6, 0, P.z + Math.cos(a) * 2.6); c.v.set(0, 0, 0);
      c.face = yaw = Math.atan2(c.p.x - 8, c.p.z - 8); pitch = -.12;
      P.cool = 1.5; keys.clear(); racing = false; last = performance.now(); toast('Back home');
    } });
  });
}

// ---------------------------------------------------------------- a trail of sparkles behind anyone floating
const SPK = 160, spk = { pos: new Float32Array(SPK * 3), vel: new Float32Array(SPK * 3), life: new Float32Array(SPK), next: 0 };
const spkPts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(spk.pos, 3)),
  new THREE.PointsMaterial({ map: moteTex, size: .3, color: 0xbff6ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
spkPts.frustumCulled = false; scene.add(spkPts);
const spkTmp = new THREE.Vector3();
function sparkle(dt) {
  CAST.forEach(k => {
    const c = chars[k]; if (!(c.floating || c.drift) || Math.random() > dt * 40) return;
    const i = spk.next; spk.next = (i + 1) % SPK;
    toWorld(c.world, spkTmp.set(c.p.x + (Math.random() - .5) * .8, c.p.y + Math.random() * c.h, c.p.z + (Math.random() - .5) * .8));
    spk.pos.set([spkTmp.x, spkTmp.y, spkTmp.z], i * 3); spk.vel.set([(Math.random() - .5) * .6, (Math.random() - .5) * .6, (Math.random() - .5) * .6], i * 3); spk.life[i] = 1.6;
  });
  for (let i = 0; i < SPK; i++) {
    if (spk.life[i] <= 0) { spk.pos[i * 3 + 1] = -999; continue; }
    spk.life[i] -= dt; for (let j = 0; j < 3; j++) spk.pos[i * 3 + j] += spk.vel[i * 3 + j] * dt;
  }
  spkPts.geometry.attributes.position.needsUpdate = true;
}

// ---------------------------------------------------------------- the loop
const camRay = new THREE.Raycaster(), tmpV = new THREE.Vector3(), target = new THREE.Vector3();
const lc = new THREE.PerspectiveCamera(), MQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
const MZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);   // the ceiling walker's frame
const camLocal = [new THREE.Vector3(), new THREE.Vector3()];   // where the camera is, in each world's own coordinates
const FOG_DAY = new THREE.Color(0xd6e6f2), FOG_DUSK = new THREE.Color(0xc7b6ef);
let upMix = 0;   // 0: you're on the ground, 1: you're up in the upside-down house. Light and sky follow it.
let started = false, t = 0, last = performance.now();
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

function frame(now) {
  if (racing || Arcade.active) { last = now; requestAnimationFrame(frame); return; }   // the house holds still under a race or an arcade game
  const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
  animatePortals(t);
  if (started) step(dt);
  else { // a slow turn round the house before you step in
    const a = t * .08; camera.position.set(8 + Math.sin(a) * 32, 14 + Math.sin(t * .1) * 2, 8 + Math.cos(a) * 32); camera.lookAt(8, 3, 8);
    CAST.forEach(k => { const c = chars[k]; c.rig.root.position.copy(c.p); c.rig.root.rotation.y = c.face; pose(c.rig, 'idle', 0, 0, dt, t); });
  }
  clouds.forEach((s, i) => { s.position.x += dt * (1 + i % 3) * .6; if (s.position.x > 180) s.position.x = -180; });
  if (!reduceMotion) { const a = motes.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) + dt * (.25 + (i % 7) * .06); if (y > 16) y = 0; a.setY(i, y); } a.needsUpdate = true; }
  sparkle(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function step(dt) {
  // toggles
  if (tapped.has('KeyF')) setFly(!S.fly);
  if (tapped.has('KeyG')) setLow(!S.lowG);
  if (tapped.has('KeyV')) setCam();
  if (tapped.has('KeyM')) setMap();
  if (tapped.has('KeyH')) $('btnHome').click();
  if (tapped.has('Tab')) setWho(CAST[(CAST.indexOf(who) + 1) % CAST.length]);
  ['Digit1', 'Digit2', 'Digit3', 'Digit4'].forEach((d, i) => { if (tapped.has(d) && CAST[i] !== who) setWho(CAST[i]); });
  if (tapped.has('KeyR')) startFloat(me());
  if (tapped.has('KeyU')) setCeil(me(), !me().ceil);
  if (tapped.has('KeyI')) setFurniture(!FURN.on);
  if (tapped.has('Space') && S.fly) tapped.delete('Space');

  // movement relative to where the camera looks
  const c = me();
  let fx = 0, fz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) fz -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) fz += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) fx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) fx += 1;
  fx += stick.x; fz += stick.y;
  const wish = new THREE.Vector3(fx, 0, fz);
  if (wish.lengthSq() > 1) wish.normalize();
  wish.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  if (c.ceil) wish.x = -wish.x;   // yaw is measured in the turned-over frame up there
  const up = keys.has('Space') || touchHeld.has('jump'), down = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyC') || touchHeld.has('down');
  physics(c, dt, wish, up, down, tapped.has('Space'));
  tapped.clear();
  enterPortals(c, dt);

  // everyone else
  CAST.forEach(k => { if (k !== who) npc(chars[k], dt); });
  furniture(dt);

  // animate
  CAST.forEach(k => {
    const o = chars[k], hs = Math.hypot(o.v.x, o.v.z);
    if (hs > .3) o.face += wrap(Math.atan2(-o.v.x, -o.v.z) - o.face) * damp(dt, 10);
    o.phase += dt * (3 + hs * 1.7);
    const flying = S.fly && k === who && !o.grounded;
    const mode = flying ? 'air' : !o.grounded ? (o.flip > 0 ? 'tuck' : 'air') : hs > .4 ? 'run' : 'idle';
    pose(o.rig, mode, o.phase, hs * 2.6, dt, t);
    // on the ceiling the body hangs from the feet; turning over, it rolls about its middle
    o.ceilT = reduceMotion ? (o.ceil ? 1 : 0) : clamp(o.ceilT + (o.ceil ? dt : -dt) * 2.4, 0, 1);
    const phi = Math.PI * easeIO(o.ceilT), mid = o.p.y + (o.ceil ? -o.h : o.h) / 2;
    o.rig.root.rotation.set(0, o.face, phi);
    o.rig.root.position.set(o.p.x, mid, o.p.z).sub(tmpV.set(0, o.h / 2, 0).applyEuler(o.rig.root.rotation));
    if (flying) o.rig.pivot.rotation.x += ((hs > 1 ? -.9 * Math.min(1, hs / 14) : 0) - o.rig.pivot.rotation.x) * damp(dt, 6);
    else if (o.flip > 0) { o.flip = Math.max(0, o.flip - dt * 1.9); o.rig.pivot.rotation.x = (1 - o.flip) * -TAU; if (o.flip === 0 || o.grounded) { o.flip = 0; o.rig.pivot.rotation.x = 0; } }
    else o.rig.pivot.rotation.x *= 1 - damp(dt, 10);
    o.tag.visible = k !== who;
    const asSprite = !!o.sprite?.update({ pos: o.p, face: o.face, camera: { position: camLocal[o.world] }, speed: hs, dt, grounded: o.grounded, hide: flying || o.flip > 0 || mode === 'tuck' || (S.cam === 'first' && k === who) || (o.ceilT > 0 && o.ceilT < 1), roll: o.ceil ? Math.PI : 0, mirror: o.ceil });
    o.rig.pivot.visible = !asSprite;
  });

  // camera: worked out in the coordinates of the world you're in (lc), then carried into the sky if that's the
  // upside-down house. Up there "up" is the world's down, so the upside-down house looks the right way up to you.
  // On the ceiling it's worked out in a frame turned over about z (x and y negated: F below), then turned back.
  const eye = c.k === 'cat' ? .45 : 1.6, w = c.world, inv = c.ceil, F = v => (inv ? v.set(-v.x, -v.y, v.z) : v);
  target.set(inv ? -c.p.x : c.p.x, (inv ? -c.p.y : c.p.y) + eye, c.p.z);
  const first = S.cam === 'first';
  c.rig.root.visible = !first;
  if (first) {
    lc.position.copy(target);
    lc.rotation.set(pitch, yaw, 0, 'YXZ');
    if (Math.hypot(c.v.x, c.v.z) > .3 && !S.fly) c.face = inv ? -yaw : yaw;
  } else {
    const dir = tmpV.set(Math.sin(yaw) * Math.cos(-pitch), Math.sin(-pitch), Math.cos(yaw) * Math.cos(-pitch)).normalize();
    camRay.set(toWorld(w, F(target.clone())), dirToWorld(w, F(dir.clone()))); camRay.far = camDist;
    const hit = camRay.intersectObjects(WORLDS[w].cam, false)[0];
    const want = hit ? Math.max(.35, hit.distance - .25) : camDist;
    camNow = want < camNow ? want : lerp(camNow, want, damp(dt, 4));
    lc.position.copy(target).addScaledVector(dir, camNow);
    lc.lookAt(target.x, target.y + (camNow < 1 ? 0 : .1), target.z);
  }
  camera.position.copy(toWorld(w, F(lc.position.clone())));
  camera.quaternion.copy(lc.quaternion); if (inv) camera.quaternion.premultiply(MZ); if (w) camera.quaternion.premultiply(MQ);
  // crossing over: the view starts where it was and rolls the world over around you
  if (camShiftPending) { camShift.copy(prevCam).sub(camera.position); camShiftPending = false; }
  camera.position.add(camShift); camShift.multiplyScalar(1 - damp(dt, 2.2));
  if (roll) { roll *= 1 - damp(dt, reduceMotion ? 9 : 2.4); if (roll < .002) roll = 0; camera.rotateZ(roll); }
  prevCam.copy(camera.position);
  camLocal[0].copy(camera.position); camLocal[1].copy(camera.position); toWorld(1, camLocal[1]);

  // light and sky: daylight on the ground, a violet dusk lit from below up in the upside-down house
  upMix += ((w ? 1 : 0) - upMix) * damp(dt, 1.5);
  sun.intensity = lerp(2.6, .7, upMix); hemi.intensity = lerp(1.45, .45, upMix);
  underLight.intensity = lerp(.2, 2.3, upMix); hemiUp.intensity = lerp(.15, 1.5, upMix);
  sun.shadow.autoUpdate = !w; underLight.shadow.autoUpdate = !!w;
  ['top', 'mid', 'low'].forEach((u, i) => skyMat.uniforms[u].value.lerpColors(SKY_DAY[i], SKY_DUSK[i], upMix));
  skyMat.uniforms.flip.value = 1 - 2 * upMix; scene.fog.color.lerpColors(FOG_DAY, FOG_DUSK, upMix);

  // HUD
  hud.where.textContent = whereAmI(c.p, c.world, c.ceil, c.h);
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) hud.toast.classList.remove('show'); }
  if (S.map) drawMap(c);
}

// ---------------------------------------------------------------- opening an arcade game through a portal
function playPortal(game) {
  const P = PORTALS.find(o => o.game === game && o.arcade); if (!P) return;
  const c = me();
  keys.clear(); tapped.clear(); touchHeld.clear(); stick.x = stick.y = 0; if (S.fly) setFly(false);
  if (document.pointerLockElement) document.exitPointerLock?.();
  Arcade.start({ game, who, onExit: () => {
    // step back out of the portal and turn to the house, so you don't walk straight back in
    if (c.world) crossOver(c);
    const a = P.g.rotation.y; c.p.set(P.x + Math.sin(a) * 2.6, 0, P.z + Math.cos(a) * 2.6); c.v.set(0, 0, 0); c.grounded = true;
    c.face = yaw = Math.atan2(c.p.x - 8, c.p.z - 8); pitch = -.12;
    P.cool = 1.5; P.hint = true; keys.clear(); last = performance.now();
    if (started) toast('Back in the garden. Walk into any portal to play again');
  } });
}

// ---------------------------------------------------------------- start screen
document.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-pick]').forEach(o => o.setAttribute('aria-pressed', o === b));
  who = b.dataset.pick;
}));
$('go').addEventListener('click', () => {
  started = true; $('intro').hidden = true; document.body.classList.add('playing');
  const c = me(); yaw = c.face; hud.who.textContent = 'Playing: ' + LOOKS[who].name;
  if (!touchMode) canvas.requestPointerLock?.();
  toast(who === 'arduan' ? 'Welcome home. Five portals glow in the garden: two races and the Gravity Arcade. Walk into one to play' : 'Welcome home, ' + LOOKS[who].name + '. The game portals are in the front garden');
});
$('loading').hidden = true; $('go').hidden = false;
{ // house.html?play=orbit or house.html#orbit (or skyfall, cube) opens that game straight away
  const open = play => { if (PORTALS.some(P => P.game === play && P.arcade) && !Arcade.active) playPortal(play); };
  open(new URLSearchParams(location.search).get('play') || location.hash.slice(1));
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  addEventListener('hashchange', () => { open(location.hash.slice(1)); history.replaceState(null, '', location.pathname + location.search); });
}
if (reduceMotion) t = 1;
requestAnimationFrame(frame);

// a handle for checking the house from the console or a test page
window.House3D = { chars, COL, WORLDS, UP, MID, ROOMS, PORTALS, playPortal, whereAmI, physics, startFloat, crossOver, S, get racing() { return racing; }, get who() { return who; }, setWho, setFly, setLow, setCeil, setFurniture, FURN, indoors, step, view(y, p = pitch) { yaw = y; pitch = p; } };
