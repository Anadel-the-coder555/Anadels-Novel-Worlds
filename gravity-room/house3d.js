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
import { Arcade } from './arcade3d.js';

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
{
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x4f8fd6) }, mid: { value: new THREE.Color(0xa9d1f0) }, low: { value: new THREE.Color(0xf6e2c8) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top, mid, low; varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = h > .12 ? mix(mid, top, smoothstep(.12,.7,h)) : mix(low, mid, smoothstep(-.05,.12,h)); gl_FragColor = vec4(c,1.); }',
  }));
  sky.renderOrder = -1; scene.add(sky);
}
scene.add(new THREE.HemisphereLight(0xdcebff, 0x8d7b62, 1.45));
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
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .75, metalness: 0, ...o });
const tmat = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: .8, ...o });
const MT = {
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
};
const colorMats = new Map();
const C = hex => { if (!colorMats.has(hex)) colorMats.set(hex, mat(hex)); return colorMats.get(hex); };

// ---------------------------------------------------------------- building blocks
// Every solid box is also a collider. Colliders are axis-aligned boxes, which keeps walking cheap and sure-footed.
const COL = [], CAM_HIT = [];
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
  (o.parent || scene).add(mesh);
  if (o.solid !== false) {
    COL.push({ x0: Math.min(x0, x1), y0: Math.min(y0, y1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z1: Math.max(z0, z1) });
    if (m !== MT.glass && o.cam !== false) CAM_HIT.push(mesh);
  }
  return mesh;
}
const deco = (x0, y0, z0, x1, y1, z1, m, o = {}) => box(x0, y0, z0, x1, y1, z1, m, { ...o, solid: false });
const trim = (x0, y0, z0, x1, y1, z1) => { const t = deco(x0, y0, z0, x1, y1, z1, MT.trim, { shadow: false }); t.receiveShadow = false; return t; };
function cyl(x, y, z, r, h, m, o = {}) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.seg || 16), m);
  mesh.position.set(x, y + h / 2, z); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
  if (o.solid) COL.push({ x0: x - r, y0: y, z0: z - r, x1: x + r, y1: y + h, z1: z + r });
  return mesh;
}
function ball(x, y, z, r, m, sx = 1, sy = 1, sz = 1) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), m); mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
function picture(x, y, z, w, h, tex, face) { // a framed picture hung flat on a wall; face: which way it looks
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[face];
  const frame = new THREE.Mesh(new THREE.BoxGeometry(w + .08, h + .08, .04), MT.dark); g.add(frame);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: .6 })); pic.position.z = .021; g.add(pic);
  scene.add(g); return g;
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
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = y0; mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
// a glowing gold line round the edge of a plan shape, at height y (the LED strips under the villa's slabs)
function glowEdge(shape, y, inset = 0) {
  const pts = shape.getPoints(10).map(v => new THREE.Vector3(v.x, y, -v.y));
  if (inset) { const c = pts.reduce((a, q) => a.add(q), new THREE.Vector3()).multiplyScalar(1 / pts.length); pts.forEach(q => { const d = c.clone().sub(q).setY(0); q.addScaledVector(d.normalize(), inset); }); }
  const path = new THREE.CurvePath(); for (let i = 0; i < pts.length; i++) path.add(new THREE.LineCurve3(pts[i], pts[(i + 1) % pts.length]));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(path, pts.length * 2, .035, 6, true), MT.gold); scene.add(tube); return tube;
}
// a quarter-round railing at a slab's rounded corner: curved glass, a gold rail, and a few hidden boxes to bump into.
// theta follows three.js cylinders: 0 points +z (south), π/2 points +x (east)
class ArcCurve extends THREE.Curve {
  constructor(cx, cz, r, a0, len, y) { super(); Object.assign(this, { cx, cz, r, a0, len, y }); }
  getPoint(t, out = new THREE.Vector3()) { const a = this.a0 + this.len * t; return out.set(this.cx + this.r * Math.sin(a), this.y, this.cz + this.r * Math.cos(a)); }
}
function railArc(cx, cz, r, a0, len, y) {
  const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .96, 16, 1, true, a0, len), MT.glass); g.position.set(cx, y + .48, cz); scene.add(g);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(new ArcCurve(cx, cz, r, a0, len, y + .99), 12, .03, 6, false), MT.trim));
  for (let i = 0; i < 5; i++) { const a = a0 + len * (i + .5) / 5, x = cx + r * Math.sin(a), z = cz + r * Math.cos(a); box(x - .12, y, z - .12, x + .12, y + .96, z + .12, MT.glass, { hidden: true }); }
}

// ---------------------------------------------------------------- the ground and the garden
box(-200, -1, -200, 200, 0, 200, MT.grass, { uv: 4, cam: false });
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
function cypress(x, z, h = 6) { cyl(x, 0, z, .1, .6, MT.trunk); const c = new THREE.Mesh(new THREE.ConeGeometry(.55, h, 12), MT.cypress); c.position.set(x, .4 + h / 2, z); c.castShadow = true; scene.add(c); box(x - .3, 0, z - .3, x + .3, 2, z + .3, MT.cypress, { hidden: true, cam: false }); }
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

// far off: the white spires of the city, forested hills and mountains, as behind the house in the picture
{
  const r = rng(31);
  for (let i = 0; i < 30; i++) {
    const x = -520 + r() * 1040, z = -430 - r() * 220, h = 45 + r() * 110, w = 2.2 + r() * 3.6;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(w * .55, w, h, 10), MT.spire); tower.position.set(x, h / 2, z); scene.add(tower);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(w * .62, w * .7, h * .12, 10), MT.spireGlass); band.position.set(x, h * .55, z); scene.add(band);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(w * .55, h * .45, 10), MT.spire); tip.position.set(x, h + h * .225, z); scene.add(tip);
  }
  for (let i = 0; i < 26; i++) { const x = -400 + i * 32 + r() * 20, z = -130 - r() * 60, k = 18 + r() * 26; ball(x, -k * .35, z, k, mat([0x4f7d45, 0x5d8c4f, 0x466f3e][i % 3], { roughness: 1 }), 1.4, .7, 1); }
  for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.ConeGeometry(120 + r() * 80, 140 + r() * 120, 7), mat(0x7f97a8, { roughness: 1 })); m.position.set(-520 + i * 95 + r() * 40, 60, -560 - r() * 120); scene.add(m); }
}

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
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 14 }), MT.plaster); m.position.z = z; m.castShadow = m.receiveShadow = true; scene.add(m);
  // a thin gold light line just inside the arch
  const g = new THREE.Shape();
  g.moveTo(s0 - .06, 0); g.lineTo(s0 - .06, top - r); g.quadraticCurveTo(s0 - .06, top + .06, s0 + r, top + .06); g.lineTo(s1 - r, top + .06); g.quadraticCurveTo(s1 + .06, top + .06, s1 + .06, top - r); g.lineTo(s1 + .06, 0);
  g.lineTo(s1, 0); g.lineTo(s1, top - r); g.quadraticCurveTo(s1, top, s1 - r, top); g.lineTo(s0 + r, top); g.quadraticCurveTo(s0, top, s0, top - r); g.lineTo(s0, 0);
  const glow = new THREE.Mesh(new THREE.ExtrudeGeometry(g, { depth: .03, bevelEnabled: false, curveSegments: 14 }), MT.gold); glow.position.z = z + depth; scene.add(glow);
}
arch(1, 6, 2.6, .9, 15.6); arch(7.3, 9.95, 2.3, .6, 15.6); arch(10.6, 15.5, 2.75, .9, 15.6);
wall('z', 0, .1, 15.4, 0, 3.0, EXT, MT.plaster, [[1.5, 3, 1.2, 2.2, true], [8, 11, 1.3, 2.3, true]]);
wall('z', 16, .1, 15.4, 0, 3.0, EXT, MT.plaster, [[1.5, 6, .6, 2.6, true], [7, 9, 0, 2.4], [10, 14, .6, 2.6, true]]);
wall('z', 7, .1, 15.4, 0, 3.0, INT, MT.inner, [[2.4, 3.4, 0, DOOR_H], [11, 12.2, 0, DOOR_H]]);
wall('z', 10.2, .1, 15.4, 0, 3.0, INT, MT.inner, [[6.5, 8.5, 0, 2.4], [12, 13, 0, DOOR_H]]);
wall('x', 4.5, .1, 6.94, 0, 3.0, INT, MT.inner);

// The stairs, in the entrance hall: 16 steps climbing north, from z 5.5 on the first floor to z 1.2 on the second.
const STAIR = { x0: 7.95, x1: 9.25, zTop: 1.2, zBot: 5.5, n: 16 };
for (let i = 0; i < STAIR.n; i++) {
  const d = (STAIR.zBot - STAIR.zTop) / STAIR.n, z1 = STAIR.zBot - i * d, z0 = z1 - d, top = (i + 1) * F2 / STAIR.n;
  box(STAIR.x0, 0, z0, STAIR.x1, top - .04, z1, MT.inner, { cam: false });
  deco(STAIR.x0, top - .04, z0 - .02, STAIR.x1, top, z1, MT.woodLight);
}
// banisters along both sides of the flight
[STAIR.x0 - .02, STAIR.x1 + .02].forEach(x => {
  const len = Math.hypot(STAIR.zBot - STAIR.zTop, F2), rail = new THREE.Mesh(new THREE.BoxGeometry(.05, .06, len), MT.trim);
  rail.position.set(x, F2 / 2 + .95, (STAIR.zBot + STAIR.zTop) / 2); rail.rotation.x = -Math.atan2(F2, STAIR.zBot - STAIR.zTop); scene.add(rail);
  for (let i = 0; i <= 8; i++) { const u = i / 8, z = lerp(STAIR.zBot, STAIR.zTop, u), y = u * F2; deco(x - .02, y, z - .02, x + .02, y + .95, z + .02, MT.trim); }
});

// Floor 2 (y 3.2), as drawn: a hole for the stairs, wood everywhere, tiles in the kitchen.
const slabMats = [MT.plaster, MT.plaster, MT.wood, MT.ceiling, MT.plaster, MT.plaster];
slab(-.1, -.1, 16.1, 15.6, F2 - .2, F2, slabMats, [[STAIR.x0, STAIR.zTop, STAIR.x1, STAIR.zBot]], { uv: 2.2 });
deco(.1, F2, 9.56, 6.94, F2 + .012, 15.4, MT.tile, { uv: 1.2 });
// outside walls, second floor
wall('x', 0, -.1, 16.1, F2, ROOF - F2, EXT, MT.plaster, [[2, 5, 1, 2.3, true], [8.1, 9.1, 1, 2.4, true], [11.5, 14.5, 1, 2.3, true]]);
wall('x', 15.5, -.1, 16.1, F2, ROOF - F2, EXT, MT.plaster, [[.15, 2.45, .05, 2.7, true], [2.5, 4.5, 0, 2.4], [4.55, 6.7, .05, 2.7, true], [7.3, 7.95, .05, 2.7, true], [8, 11, 0, 2.4], [11.05, 15.85, .05, 2.7, true]]);
for (let i = 0; i < 6; i++) deco(6.68 + i * .13, F2, 15.6, 6.73 + i * .13, ROOF, 15.82, MT.plaster);   // the white fins between kitchen and living room
wall('z', 0, .1, 15.4, F2, ROOF - F2, EXT, MT.plaster, [[1, 3.5, 1, 2.3, true], [6, 7.6, 0, 2.3], [9.9, 15.25, .05, 2.7, true]]);
wall('z', 16, .1, 15.4, F2, ROOF - F2, EXT, MT.plaster, [[1.5, 3, 0, 2.3], [6, 8.5, 1, 2.3, true], [9.9, 12.4, .05, 2.7, true], [12.5, 14.5, 0, 2.4]]);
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
[[3, 16.1], [8.6, 16.1], [14, 16.1]].forEach(([x, z]) => [[.55, .64], [.95, 1.0]].forEach(([a, b]) => { const ring = new THREE.Mesh(new THREE.RingGeometry(a, b, 40), MT.gold); ring.rotation.x = Math.PI / 2; ring.position.set(x, ROOF - .01, z); scene.add(ring); }));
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
for (let x = 1; x < 17; x += 1.6) { const d = new THREE.Mesh(new THREE.CircleGeometry(.11, 16), MT.gold); d.rotation.x = Math.PI / 2; d.position.set(x, F2 - .26, 16.5); scene.add(d); }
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

// ---------------------------------------------------------------- the rooms
// Lucio's room (top left): dark tones and a green glow, a gaming desk under the window.
bed(.15, 2.2, 2.15, 4.4, 'w', F2, 0x2f6b4a, 0xe8e8e8);
desk(3, .12, 5.4, .85, F2);
screen(3.35, F2 + .82, .2, 4.1, F2 + 1.25, .26); screen(4.25, F2 + .82, .2, 5.0, F2 + 1.25, .26);
deco(3.9, F2 + .76, .45, 4.5, F2 + .78, .65, MT.black);
chair(4.2, 1.35, F2, MT.dark, 's');
wardrobe(5.6, .12, 6.9, .8, F2, C(0x3a3f45));
rug(2.6, 2, 5.6, 4, F2, 0x24332c);
shelf(5.9, 3.7, 6.9, 4.42, F2, 1.6, 4, 12);
picture(3.6, F2 + 1.7, 4.43, .9, 1.2, poster('SKYLINE', 'SPRINT', '#0e1b3a', '#1f9e7a'), 'n');
picture(1.15, F2 + 1.65, 4.43, .7, .9, poster('LUCIO', '#23', '#1b1c20', '#3c8c52'), 'n');
lamp(.5, 1.9, F2, .5);
// Arduan's room (top right): olive and sky blue, a desk under the window, the door out to his balcony.
bed(11.8, 2.3, 13.8, 4.4, 's', F2, 0x3d4a35, 0xdfe9ef);
desk(11.6, .12, 14.4, .8, F2);
deco(12.6, F2 + .76, .3, 13.2, F2 + .79, .7, MT.metal); deco(12.6, F2 + .79, .25, 13.2, F2 + 1.15, .3, MT.screen);
chair(13, 1.3, F2, C(0x3d4a35), 's');
lamp(14.1, .45, F2 + .76, .4);
shelf(10.3, .12, 11.3, .5, F2, 1.9, 5, 3);
deco(10.55, F2 + 1.12, .2, 10.75, F2 + 1.15, .3, MT.black); // his spare sunglasses
rug(11.4, 1.1, 15.4, 2.2, F2, 0x7fa0b8);
{ // a telescope by the balcony door, pointed at the Sky City
  const tg = new THREE.Group(); tg.position.set(15.2, F2, 3.7);
  [[-.25, -.15], [.25, -.15], [0, .25]].forEach(([dx, dz]) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1.1), MT.trim); l.position.set(dx * .6, .52, dz * .6); l.rotation.set(dz * .45, 0, -dx * .45); tg.add(l); });
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, .9, 16), MT.white); tube.position.y = 1.15; tube.rotation.set(0, 0, -1.0); tg.add(tube); scene.add(tg);
}
picture(12.8, F2 + 1.8, 4.43, 1.4, .9, poster('GRAVITY', 'THIEF', '#2a1257', '#7a3cff'), 'n');
// Mom's room (middle left): a big bed under one of her own paintings, a vanity, an armchair by her balcony.
bed(2.2, 4.62, 4.8, 6.9, 'n', F2, 0xe8c5c8, 0xfaf3ee);
[[1.65, 4.62], [4.85, 4.62]].forEach(([x, z]) => { box(x, F2, z, x + .5, F2 + .5, z + .45, MT.woodLight); lamp(x + .25, z + .22, F2 + .5, .35); });
picture(3.5, F2 + 1.95, 4.58, 2.2, .9, art(21, 512, 200), 's');
deco(1, F2, 8.95, 2.4, F2 + .75, 9.44, MT.woodLight); box(1, F2, 8.95, 2.4, F2 + .75, 9.44, MT.woodLight).visible = false;
deco(1.2, F2 + .9, 9.38, 2.2, F2 + 1.9, 9.42, MT.metal);
chair(1.7, 8.5, F2, C(0xd9b8b0), 's');
box(4.4, F2, 8.9, 6.2, F2 + .9, 9.44, MT.white);
box(.4, F2, 8.1, 1.2, F2 + .45, 8.9, C(0xc98d8d)); deco(.4, F2 + .45, 8.75, 1.2, F2 + 1.0, 8.9, C(0xc98d8d));
rug(1.8, 7, 5.6, 8.6, F2, 0xf1d9d2);
plant(6.5, 5.1, F2, 1.1);
// Day's room (middle right): cream and sunshine yellow, books and a beanbag.
bed(13.7, 4.65, 15.88, 6.15, 'e', F2, 0xf6d47a, 0xffffff);
desk(11, 8.8, 13, 9.44, F2); chair(12, 8.4, F2, MT.white, 's');
lamp(12.7, 9.15, F2 + .76, .35);
shelf(10.3, 4.7, 10.7, 6.6, F2, 2.0, 5, 8);
ball(12.1, F2 + .3, 6.4, .5, C(0xf2c14e), 1, .6, 1);
rug(11.2, 5.4, 13.4, 7.6, F2, 0xf3ead6);
plant(15.4, 9, F2); plant(10.8, 7.1, F2, .8);
picture(14.7, F2 + 1.7, 9.43, 1, .7, art(5), 'n');
// The kitchen (bottom left): counters along the wall, an island, the dining table by the balcony doors.
box(.1, F2, 9.6, .75, F2 + .88, 15.0, MT.white); deco(.1, F2 + .88, 9.6, .8, F2 + .93, 15.0, MT.counter);
box(.1, F2, 9.6, 5.0, F2 + .88, 10.25, MT.white); deco(.1, F2 + .88, 9.6, 5.0, F2 + .93, 10.3, MT.counter);
deco(.2, F2 + .931, 11.5, .6, F2 + .94, 12.5, MT.metal);                       // sink under the window
deco(2.6, F2 + .931, 9.7, 3.4, F2 + .94, 10.2, MT.black);                       // hob
deco(2.5, F2 + 1.8, 9.6, 3.5, F2 + 2.4, 10.15, MT.metal);                       // hood
deco(.75, F2 + 1.5, 9.62, 2.3, F2 + 2.3, 9.95, MT.white); deco(3.7, F2 + 1.5, 9.62, 5, F2 + 2.3, 9.95, MT.white);
box(5.2, F2, 9.6, 6.25, F2 + 2.05, 10.4, MT.metal);                             // fridge
box(2.4, F2, 11.6, 4.8, F2 + .88, 12.6, MT.woodLight); deco(2.35, F2 + .88, 11.55, 4.85, F2 + .94, 12.65, MT.counter);
[11.85, 12.35].forEach(z => cyl(5.25, F2, z, .18, .72, MT.trim, { solid: true }));
[2.9, 4.3].forEach(x => { cyl(x, F2 + 1.9, 12.1, .015, .8, MT.trim); cyl(x, F2 + 1.7, 12.1, .18, .2, MT.lampGlow, { r2: .05 }); });
desk(1.5, 13.4, 4, 14.4, F2, MT.woodDark);
[[1.9, 13.1, 'n'], [3.5, 13.1, 'n'], [1.9, 14.75, 's'], [3.5, 14.75, 's']].forEach(([x, z, b]) => chair(x, z, F2, MT.woodLight, b));
ball(2.75, F2 + .86, 13.9, .14, C(0xf2a65a));
// The living room (bottom middle and right): the sofa faces the TV on the right-hand wall.
box(11.6, F2, 10.2, 12.5, F2 + .45, 12.8, C(0x8a9bb0)); deco(11.6, F2 + .45, 10.2, 11.85, F2 + .95, 12.8, C(0x8a9bb0));
deco(11.6, F2 + .45, 10.2, 12.5, F2 + .7, 10.4, C(0x8a9bb0)); deco(11.6, F2 + .45, 12.6, 12.5, F2 + .7, 12.8, C(0x8a9bb0));
box(13, F2, 10.8, 14.2, F2 + .42, 11.8, MT.woodLight);
box(15.4, F2, 10.2, 15.9, F2 + .5, 12.4, MT.dark);
screen(15.84, F2 + 1.0, 10.4, 15.9, F2 + 1.95, 12.2);
rug(11.3, 9.9, 14.8, 13.1, F2, 0xd8cdb8);
box(9.6, F2, 13.6, 10.4, F2 + .45, 14.4, C(0xc98d6b)); deco(9.6, F2 + .45, 14.2, 10.4, F2 + .9, 14.4, C(0xc98d6b));
shelf(11.2, 9.6, 13.4, 9.95, F2, 1.2, 3, 4);
plant(15.5, 9.95, F2, 1.2); plant(7.5, 15.0, F2, 1.1); plant(15.5, 15, F2);
picture(12.3, F2 + 1.95, 9.57, 1.4, .7, art(42), 's');
// a cat bed
cyl(14.6, F2, 14.4, .38, .12, C(0xb48cff));
// the upstairs hall
plant(9.8, .5, F2, 1); plant(7.35, .5, F2, .9);

// Downstairs. The laundry (top left).
[[.4, 1.1], [1.2, 1.9]].forEach(([a, b]) => { box(a, 0, .15, b, .9, .85, MT.white); const d = new THREE.Mesh(new THREE.CircleGeometry(.24, 24), MT.dark); d.position.set((a + b) / 2, .48, .86); scene.add(d); });
shelf(2.4, .12, 4.2, .5, 0, 1.8, 3, 9);
cyl(5, 0, 1.5, .28, .5, C(0xd9c6a5), { solid: true });
// The garage (left): the family car, a workbench and some shelves. The door's rolled up.
{
  const car = C(0x8fb4c9), x0 = 1.8, x1 = 4.8, z0 = 9, z1 = 13.6;
  box(x0, .3, z0, x1, 1.05, z1, car);
  box(x0 + .15, 1.05, z0 + 1.1, x1 - .15, 1.6, z1 - 1.2, MT.glass);
  deco(x0 + .2, 1.05, z0 + 1.15, x1 - .2, 1.55, z1 - 1.25, C(0x1d2733));
  deco(x0 + .15, 1.6, z0 + 1.1, x1 - .15, 1.66, z1 - 1.2, car);
  [[x0, z0 + .8], [x1, z0 + .8], [x0, z1 - .8], [x1, z1 - .8]].forEach(([x, z]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .24, 20), MT.black); w.rotation.z = Math.PI / 2; w.position.set(x, .34, z); w.castShadow = true; scene.add(w); });
  [x0 + .5, x1 - .5].forEach(x => { deco(x - .25, .65, z1 - .01, x + .25, .8, z1 + .02, C(0xff4d4d)); deco(x - .25, .65, z0 - .02, x + .25, .8, z0 + .01, MT.lampGlow); });
}
desk(.15, 5, .9, 8, 0, MT.woodDark); shelf(.12, 8.5, .5, 11, 0, 2.0, 4, 14);
deco(1, 2.55, 15.1, 6, 3.0, 15.45, MT.sage);                                // the rolled-up garage door
// The entrance hall: a coat rack, a bench for shoes, a runner rug, and the front door standing open.
deco(7.92, 0, 14.72, 7.98, 2.3, 15.42, MT.sage); deco(9.22, 0, 14.72, 9.28, 2.3, 15.42, MT.sage);   // the double front doors, both open
deco(7.98, .95, 14.8, 8.0, 1.45, 14.83, MT.trim); deco(9.2, .95, 14.8, 9.22, 1.45, 14.83, MT.trim);                               // the open front door
rug(8.1, 6, 9.1, 15, 0, 0x5e7d8e);
box(9.6, 0, 13.3, 10.1, .45, 14.8, MT.woodLight);
cyl(7.4, 0, 14.6, .03, 1.8, MT.trim); ball(7.4, 1.8, 14.6, .07, MT.trim);
box(7.06, 0, 8.5, 7.45, .8, 10.2, MT.woodDark); deco(7.07, 1.1, 8.8, 7.1, 2.0, 9.9, MT.metal);
plant(9.8, 6.0, 0, 1);
// Mom's art studio (right): easels and canvases, a long table of paints, her finished work all over the walls.
rug(10.6, 4, 15.6, 11.5, 0, 0xeee6d8);
{ const r = rng(77); for (let i = 0; i < 40; i++) { const x = lerp(10.8, 15.4, r()), z = lerp(4.2, 11.3, r()), s = .05 + r() * .18; deco(x - s, .022, z - s, x + s, .03, z + s, C([0xe86f68, 0x6cc3c9, 0xf2c14e, 0x9d7ed6, 0x3f5d8a][i % 5]), { shadow: false }); } }
function easel(x, z, rot, seed) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot;
  [[-.35, .2], [.35, .2], [0, -.35]].forEach(([dx, dz]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(.05, 1.9, .05), MT.woodLight); l.position.set(dx, .92, dz); l.rotation.set(-dz * .25, 0, dx * .15); g.add(l); });
  const cv = new THREE.Mesh(new THREE.BoxGeometry(1.0, .8, .04), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .8 })); cv.position.set(0, 1.35, .24); g.add(cv);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.96, .76), new THREE.MeshStandardMaterial({ map: art(seed), roughness: .7 })); face.position.set(0, 1.35, .262); g.add(face);
  g.traverse(o => { o.castShadow = true; }); scene.add(g);
  COL.push({ x0: x - .4, y0: 0, z0: z - .4, x1: x + .4, y1: 1.8, z1: z + .4 });
}
easel(12, 5.5, Math.PI * .85, 3); easel(14.4, 6.6, -Math.PI * .75, 9); easel(12.6, 10, Math.PI, 17);
box(14.9, 0, 9.2, 15.85, .85, 13.6, MT.woodLight);
{ const r = rng(5); for (let i = 0; i < 12; i++) cyl(lerp(15.05, 15.7, r()), .85, lerp(9.4, 13.4, r()), .06, .12, C([0xe86f68, 0x6cc3c9, 0xf2c14e, 0x9d7ed6, 0x3f5d8a, 0x7fbf7f][i % 6])); }
cyl(13.2, 0, 7.6, .22, .65, MT.dark, { solid: true });
[[11, 1.6, .12, 1.4, 1.1], [13, 1.7, .12, 1.0, 1.4], [14.9, 1.5, .12, 1.4, 1.0]].forEach(([x, y, z, w, h], i) => picture(x, y, z, w, h, art(30 + i), 's'));
[[10.75, 1.6, 2.5, 1.2, .9], [10.75, 1.6, 10.4, 1.2, .9]].forEach(([x, y, z, w, h], i) => picture(x - .45, y, z, w, h, art(50 + i), 'e'));
[[10.9, 13.5], [10.9, 14.3], [11.1, 14.9]].forEach(([x, z], i) => { const g = new THREE.Group(); g.position.set(x, .5, z); g.rotation.set(0, Math.PI / 2, .2); const p = new THREE.Mesh(new THREE.PlaneGeometry(.9, 1), new THREE.MeshStandardMaterial({ map: art(60 + i), side: THREE.DoubleSide })); g.add(p); scene.add(g); });
plant(15.5, .5, 0, 1.2); plant(15.5, 15, 0, 1.2);

// ---------------------------------------------------------------- the upside-down Sky City, hanging high above
{
  const CY = 165, cx = 40, cz = -30;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(70, 50, 6, 40), mat(0xdfe8f0, { roughness: .4 })); base.position.set(cx, CY + 3, cz); scene.add(base);
  const r = rng(99);
  for (let i = 0; i < 46; i++) {
    const a = r() * TAU, d = r() * 52, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, w = 5 + r() * 9, h = 14 + r() * 46;
    box(x - w / 2, CY - h, z - w / 2, x + w / 2, CY, z + w / 2, MT.windowsCity, { uv: 10, cam: false });
    if (r() > .6) { const sp = new THREE.Mesh(new THREE.ConeGeometry(w * .35, 10, 8), mat(0xf4f0ff, { emissive: 0x9fe8ff, emissiveIntensity: .4 })); sp.rotation.x = Math.PI; sp.position.set(x, CY - h - 5, z); scene.add(sp); }
  }
}
// clouds drifting between the house and the city
const clouds = [];
{
  const tex = canvasTex(128, 128, (g) => { const r = rng(4); for (let i = 0; i < 9; i++) { const x = 30 + r() * 68, y = 40 + r() * 48, rad = 22 + r() * 26, gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } });
  const r = rng(8);
  for (let i = 0; i < 24; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: .85 })); s.position.set(-160 + r() * 320, 55 + r() * 70, -160 + r() * 320); const k = 30 + r() * 40; s.scale.set(k, k * .5, 1); scene.add(s); clouds.push(s); }
}

// ---------------------------------------------------------------- signs over the doors
function sign(text, color, x, y, z) { const s = nameTag(text, color); s.material.depthTest = true; s.scale.set(1.2, .3, 1); s.position.set(x, y, z); scene.add(s); }
sign("Lucio's Room", LOOKS.lucio.tag, 7.12, F2 + 2.42, 3); sign("Arduan's Room", LOOKS.arduan.tag, 10.08, F2 + 2.42, 3);
sign("Mom's Room", '#ff9fc4', 7.12, F2 + 2.42, 8); sign("Day's Room", LOOKS.day.tag, 10.08, F2 + 2.42, 8);
sign('Kitchen', '#ffffff', 7.12, F2 + 2.62, 11.75);
sign('Laundry', '#ffffff', 7.12, 2.42, 2.9); sign('Garage', '#ffffff', 7.12, 2.42, 11.6); sign('Art Studio', '#ff9fc4', 10.08, 2.62, 7.5);

// ---------------------------------------------------------------- the Gravity Arcade portals in the front garden
// Walk into one and a 3D game opens over the house (arcade3d.js). Leave the game and you step back out of the portal.
const PORTALS = [
  { game: 'orbit', name: 'Orbit Hop', color: 0x7ff6ff, css: '#7ff6ff', x: 3.5, z: 24.5, face: Math.PI / 2 },
  { game: 'skyfall', name: 'Skyfall', color: 0xffb36b, css: '#ffc38a', x: 20, z: 27.6, face: -Math.PI / 2 },
  { game: 'cube', name: 'Gravity Cube', color: 0xff6bd6, css: '#ff9fe6', x: -8.8, z: 22.5, face: Math.PI / 2 },
];
{
  const swirl = canvasTex(256, 256, (g, w, h) => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(.55, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,.05)');
    g.fillStyle = r; g.beginPath(); g.arc(128, 128, 128, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 7;
    for (let k = 0; k < 5; k++) { g.beginPath(); for (let i = 0; i < 64; i++) { const a = k * TAU / 5 + i * .085, rr = i * 1.9; g.lineTo(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr); } g.stroke(); }
  });
  PORTALS.forEach(P => {
    const g = new THREE.Group(); g.position.set(P.x, 0, P.z); g.rotation.y = P.face; scene.add(g);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, .25, 32), MT.marble); base.position.y = .12; base.receiveShadow = true; g.add(base);
    const glowM = new THREE.MeshStandardMaterial({ color: P.color, emissive: P.color, emissiveIntensity: 1.6, roughness: .3 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, .12, 14, 64), glowM); ring.position.y = 1.75; g.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.55, .04, 8, 64), new THREE.MeshBasicMaterial({ color: P.color, transparent: true, opacity: .6 })); ring2.position.y = 1.75; g.add(ring2);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.25, 48), new THREE.MeshBasicMaterial({ map: swirl, color: P.color, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    disc.position.y = 1.75; g.add(disc);
    const light = new THREE.PointLight(P.color, 6, 7, 1.6); light.position.y = 1.8; g.add(light);
    const motes = [];
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.09), glowM); g.add(m); motes.push(m); }
    const tag = nameTag('🌀 ' + P.name, P.css); tag.material.depthTest = true; tag.scale.set(1.9, .48, 1); tag.position.y = 3.65; g.add(tag);
    Object.assign(P, { g, disc, ring2, motes, pos: new THREE.Vector3(P.x, 0, P.z), out: new THREE.Vector3(Math.sin(P.face), 0, Math.cos(P.face)) });
    box(P.x - .9, 0, P.z - .9, P.x + .9, .25, P.z + .9, MT.marble, { hidden: true, cam: false });
  });
}
function animatePortals(dt) {
  PORTALS.forEach((P, i) => {
    P.disc.rotation.z -= dt * 1.6; P.ring2.rotation.z += dt * .7;
    P.ring2.scale.setScalar(1 + Math.sin(t * 3 + i) * .04);
    P.motes.forEach((m, k) => { const a = t * 1.3 + k * TAU / P.motes.length; m.position.set(Math.cos(a) * 1.7, 1.75 + Math.sin(a * 1.7) * .35 + Math.sin(a) * 1.2, Math.sin(a * 2) * .25); m.rotation.y += dt * 3; });
  });
}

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
function whereAmI(p) {
  if (p.y > 100) return 'Under the upside-down Sky City';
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
  chars[k] = { k, rig, tag, p: new THREE.Vector3(s.x, s.y, s.z), v: new THREE.Vector3(), yaw: s.yaw, face: s.yaw, grounded: true, airJumps: 1, phase: 0, h: k === 'cat' ? .5 : 1.75, r: k === 'cat' ? .22 : PR, wander: 0, goal: null };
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
  for (const b of COL) {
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
  for (const b of COL) {
    if (b.y1 > p.y + STEP || b.y1 <= g) continue;
    if (p.x + r < b.x0 || p.x - r > b.x1 || p.z + r < b.z0 || p.z - r > b.z1) continue;
    const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
    if ((p.x - cx) ** 2 + (p.z - cz) ** 2 > r * r) continue;
    g = b.y1;
  }
  return g;
}
function ceilingOver(c, from) {
  const p = c.p, r = c.r * .8; let ceil = Infinity;
  for (const b of COL) {
    if (b.y0 < from + c.h - .02 || b.y0 >= ceil) continue;
    const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
    if ((p.x - cx) ** 2 + (p.z - cz) ** 2 > r * r) continue;
    ceil = b.y0;
  }
  return ceil;
}
const S = { fly: false, lowG: false, cam: 'third', map: true };
function physics(c, dt, wish, up, down, jumpPressed) {
  const flying = S.fly && c === me(), G = S.lowG ? 7 : 22, J = c.k === 'cat' ? 7.2 : 8.1;
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight');
  let speed = c.k === 'cat' ? 5 : 4.4;
  if (!flying && run) speed *= 1.6;
  if (flying) { c.flyBoost = clamp((c.flyBoost || 0) + (wish.lengthSq() > .01 ? dt * .45 : -dt * 2), 0, 1); speed = lerp(9, 26, c.flyBoost * c.flyBoost); }
  const k = damp(dt, c.grounded || flying ? 12 : 3.5);
  c.v.x += (wish.x * speed - c.v.x) * k; c.v.z += (wish.z * speed - c.v.z) * k;
  if (flying) { const vy = ((up ? 1 : 0) - (down ? 1 : 0)) * speed * .8; c.v.y += (vy - c.v.y) * damp(dt, 8); }
  else {
    if (jumpPressed) {
      if (c.grounded) { c.v.y = J * (S.lowG ? .82 : 1); c.grounded = false; }
      else if (c.airJumps > 0) { c.v.y = J * .85 * (S.lowG ? .82 : 1); c.airJumps--; c.flip = 1; }
    }
    c.v.y = Math.max(-34, c.v.y - G * dt);
  }
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(c.v.x), Math.abs(c.v.y), Math.abs(c.v.z)) * dt / .08));
  const h = dt / n, wasGrounded = c.grounded;
  for (let i = 0; i < n; i++) {
    c.p.x += c.v.x * h; c.p.z += c.v.z * h; pushOut(c);
    const y0 = c.p.y; c.p.y += c.v.y * h;
    if (c.v.y > 0) { const ceil = ceilingOver(c, y0); if (c.p.y + c.h > ceil) { c.p.y = ceil - c.h; c.v.y = 0; } }
    const g = groundUnder(c);
    if (c.v.y <= 0 && (c.p.y <= g || (wasGrounded && !flying && c.p.y - g < STEP))) { c.p.y = g; c.v.y = 0; c.grounded = true; c.airJumps = 1; }
    else if (c.p.y > g + .01) c.grounded = false;
  }
  // stay in the world: the hedge-line is far out, but don't let anyone fly off for ever
  c.p.x = clamp(c.p.x, -180, 180); c.p.z = clamp(c.p.z, -180, 180); c.p.y = clamp(c.p.y, 0, 240);
}

// ---------------------------------------------------------------- input
const keys = new Set(), tapped = new Set();
const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyC', 'KeyF', 'KeyG', 'KeyV', 'KeyM', 'Tab', 'KeyH', 'Digit1', 'Digit2', 'Digit3', 'Digit4']);
addEventListener('keydown', e => {
  if (!started || e.target.closest?.('input,textarea')) return;
  if (GAME_KEYS.has(e.code)) e.preventDefault();
  if (!e.repeat) tapped.add(e.code);
  keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

let yaw = 0, pitch = -.12, camDist = 5.2, camNow = 5.2;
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
    b.addEventListener('pointerdown', e => { e.preventDefault(); touchHeld.add(k); if (k === 'jump') tapped.add('Space'); b.classList.add('on'); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => b.addEventListener(ev, () => { touchHeld.delete(k); b.classList.remove('on'); }));
  });
}

// ---------------------------------------------------------------- HUD
const $ = id => document.getElementById(id);
const hud = { where: $('where'), fly: $('btnFly'), low: $('btnLow'), cam: $('btnCam'), who: $('btnWho'), map: $('btnMap'), toast: $('toast'), mapCv: $('map') };
let toastT = 0;
function toast(msg) { hud.toast.textContent = msg; hud.toast.classList.add('show'); toastT = 2.2; }
function setFly(on) { S.fly = on; hud.fly.setAttribute('aria-pressed', on); document.body.classList.toggle('flying', on); toast(on ? (touchMode ? 'Flying! ▲ to rise, ▼ to sink. Keep going to build up speed' : 'Flying! Space to rise, Shift to sink. Hold a direction to build up speed') : 'Flying off: back down to earth'); }
function setLow(on) { S.lowG = on; hud.low.setAttribute('aria-pressed', on); toast(on ? 'Low gravity: the Gravity Thief took most of it' : 'Gravity is back to normal'); }
function setCam() { S.cam = S.cam === 'third' ? 'first' : 'third'; hud.cam.textContent = S.cam === 'third' ? 'Camera: behind' : 'Camera: eyes'; toast(S.cam === 'first' ? 'Seeing through their eyes' : 'Camera behind'); }
function setWho(k) {
  const prev = me(); prev.v.set(0, prev.v.y, 0); who = k; const c = me(); c.goal = null;
  yaw = c.face; hud.who.textContent = 'Playing: ' + LOOKS[k].name; toast('Now playing as ' + LOOKS[k].name);
}
function setMap() { S.map = !S.map; hud.map.setAttribute('aria-pressed', S.map); hud.mapCv.hidden = !S.map; }
hud.fly.addEventListener('click', () => setFly(!S.fly));
hud.low.addEventListener('click', () => setLow(!S.lowG));
hud.cam.addEventListener('click', setCam);
hud.who.addEventListener('click', () => setWho(CAST[(CAST.indexOf(who) + 1) % CAST.length]));
hud.map.addEventListener('click', setMap);
$('btnHome').addEventListener('click', () => { const c = me(); c.p.set(8.6, F2, .6); c.v.set(0, 0, 0); yaw = Math.PI; toast('Back to the top of the stairs'); });

// the floor plan in the corner, drawn from the room list, with you on it
const mctx = hud.mapCv.getContext('2d');
function drawMap(c) {
  const W = hud.mapCv.width, H = hud.mapCv.height, s = W / 21, ox = 2.3, oz = 1.6, floor = c.p.y >= F2 - .4 && c.p.y < ROOF + 1 ? 2 : 1;
  const X = x => (x + ox) * s, Z = z => (z + oz) * s;
  mctx.clearRect(0, 0, W, H);
  mctx.fillStyle = 'rgba(14,20,24,.72)'; mctx.beginPath(); mctx.roundRect(0, 0, W, H, 14); mctx.fill();
  mctx.font = '600 10px Fredoka, sans-serif'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle';
  ROOMS.filter(R => R.f === floor).forEach(R => {
    const [a, b, cc, d] = R.r, here = inR(c.p, R.r) && whereAmI(c.p).endsWith(R.n);
    mctx.fillStyle = R.out ? 'rgba(160,190,210,.18)' : here ? 'rgba(255,211,107,.35)' : 'rgba(255,255,255,.08)';
    mctx.fillRect(X(a), Z(b), (cc - a) * s, (d - b) * s);
    mctx.strokeStyle = 'rgba(255,255,255,.55)'; mctx.lineWidth = 1; mctx.strokeRect(X(a), Z(b), (cc - a) * s, (d - b) * s);
    if (!R.out) { mctx.fillStyle = '#f4efe6'; mctx.fillText(R.n.replace("'s Room", '').replace('Upstairs ', '').replace('Entrance Hall', 'Hall').replace("Mom's Art Studio", 'Studio'), X((a + cc) / 2), Z((b + d) / 2)); }
  });
  mctx.fillStyle = 'rgba(255,255,255,.25)'; mctx.fillRect(X(STAIR.x0), Z(STAIR.zTop), (STAIR.x1 - STAIR.x0) * s, (STAIR.zBot - STAIR.zTop) * s);
  mctx.fillStyle = '#cfd8dc'; mctx.font = '700 10px Fredoka, sans-serif'; mctx.textAlign = 'left'; mctx.fillText(floor === 2 ? 'SECOND FLOOR' : 'FIRST FLOOR', 8, H - 9);
  CAST.forEach(k => {
    const o = chars[k], of = o.p.y >= F2 - .4 && o.p.y < ROOF + 1 ? 2 : 1; if (of !== floor && o !== c) return;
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
    const atHome = homeFloor && c.p.x > box4[0] - .5 && c.p.x < box4[2] + .5 && c.p.z > box4[1] - .5 && c.p.z < box4[3] + .5;
    c.goal = atHome && Math.random() < .65 ? new THREE.Vector3(lerp(box4[0], box4[2], Math.random()), 0, lerp(box4[1], box4[3], Math.random())) : null;
  }
  const wish = new THREE.Vector3();
  if (c.goal) { wish.set(c.goal.x - c.p.x, 0, c.goal.z - c.p.z); if (wish.length() < .3) { c.goal = null; wish.set(0, 0, 0); } else wish.normalize().multiplyScalar(.45); }
  physics(c, dt, wish, false, false, false);
}

// ---------------------------------------------------------------- the loop
const camRay = new THREE.Raycaster(), tmpV = new THREE.Vector3(), target = new THREE.Vector3();
let started = false, t = 0, last = performance.now();
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (Arcade.active) { requestAnimationFrame(frame); return; }   // a game is open over the house: hold still underneath it
  t += dt;
  animatePortals(dt);
  if (started) step(dt);
  else { // a slow turn round the house before you step in
    const a = t * .08; camera.position.set(8 + Math.sin(a) * 32, 14 + Math.sin(t * .1) * 2, 8 + Math.cos(a) * 32); camera.lookAt(8, 3, 8);
    CAST.forEach(k => { const c = chars[k]; c.rig.root.position.copy(c.p); c.rig.root.rotation.y = c.face; pose(c.rig, 'idle', 0, 0, dt, t); });
  }
  clouds.forEach((s, i) => { s.position.x += dt * (1 + i % 3) * .6; if (s.position.x > 180) s.position.x = -180; });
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
  const up = keys.has('Space') || touchHeld.has('jump'), down = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyC') || touchHeld.has('down');
  physics(c, dt, wish, up, down, tapped.has('Space'));
  tapped.clear();

  // everyone else
  CAST.forEach(k => { if (k !== who) npc(chars[k], dt); });

  // animate
  CAST.forEach(k => {
    const o = chars[k], hs = Math.hypot(o.v.x, o.v.z);
    if (hs > .3) o.face += wrap(Math.atan2(-o.v.x, -o.v.z) - o.face) * damp(dt, 10);
    o.phase += dt * (3 + hs * 1.7);
    const flying = S.fly && k === who && !o.grounded;
    const mode = flying ? 'air' : !o.grounded ? (o.flip > 0 ? 'tuck' : 'air') : hs > .4 ? 'run' : 'idle';
    pose(o.rig, mode, o.phase, hs * 2.6, dt, t);
    o.rig.root.position.copy(o.p);
    o.rig.root.rotation.set(0, o.face, 0);
    if (flying) o.rig.pivot.rotation.x += ((hs > 1 ? -.9 * Math.min(1, hs / 14) : 0) - o.rig.pivot.rotation.x) * damp(dt, 6);
    else if (o.flip > 0) { o.flip = Math.max(0, o.flip - dt * 1.9); o.rig.pivot.rotation.x = (1 - o.flip) * -TAU; if (o.flip === 0 || o.grounded) { o.flip = 0; o.rig.pivot.rotation.x = 0; } }
    else o.rig.pivot.rotation.x *= 1 - damp(dt, 10);
    o.tag.visible = k !== who;
    const asSprite = !!o.sprite?.update({ pos: o.p, face: o.face, camera, speed: hs, dt, grounded: o.grounded, hide: flying || o.flip > 0 || mode === 'tuck' || (S.cam === 'first' && k === who) });
    o.rig.pivot.visible = !asSprite;
  });

  // camera
  const eye = c.k === 'cat' ? .45 : 1.6;
  target.set(c.p.x, c.p.y + eye, c.p.z);
  const first = S.cam === 'first';
  c.rig.root.visible = !first;
  if (first) {
    camera.position.copy(target);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    if (Math.hypot(c.v.x, c.v.z) > .3 && !S.fly) c.face = yaw;
  } else {
    const dir = tmpV.set(Math.sin(yaw) * Math.cos(-pitch), Math.sin(-pitch), Math.cos(yaw) * Math.cos(-pitch)).normalize();
    camRay.set(target, dir); camRay.far = camDist;
    const hit = camRay.intersectObjects(CAM_HIT, false)[0];
    const want = hit ? Math.max(.35, hit.distance - .25) : camDist;
    camNow = want < camNow ? want : lerp(camNow, want, damp(dt, 4));
    camera.position.copy(target).addScaledVector(dir, camNow);
    camera.lookAt(target.x, target.y + (camNow < 1 ? 0 : .1), target.z);
  }

  // the arcade portals: walk into one to play
  portalCool = Math.max(0, portalCool - dt);
  const near = PORTALS.find(P => Math.hypot(c.p.x - P.x, c.p.z - P.z) < 4 && c.p.y < 3);
  if (near && near !== portalHint) { portalHint = near; toast(`🌀 ${near.name}: walk into the portal to play`); }
  if (!near) portalHint = null;
  const inside = PORTALS.find(P => Math.hypot(c.p.x - P.x, c.p.z - P.z) < .85 && c.p.y < 3.2);
  if (inside && portalCool <= 0) { playPortal(inside.game); return; }

  // HUD
  hud.where.textContent = whereAmI(c.p);
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) hud.toast.classList.remove('show'); }
  if (S.map) drawMap(c);
}

// ---------------------------------------------------------------- opening a game through a portal
let portalCool = 0, portalHint = null;
function playPortal(game) {
  const P = PORTALS.find(o => o.game === game); if (!P) return;
  keys.clear(); tapped.clear(); touchHeld.clear();
  if (document.pointerLockElement) document.exitPointerLock?.();
  Arcade.start({ game, who, onExit: () => {
    // step back out of the portal, facing the garden
    const c = me(); c.p.set(P.x + P.out.x * 3.4, 0, P.z + P.out.z * 3.4); c.v.set(0, 0, 0); c.grounded = true;
    c.face = Math.atan2(-P.out.x, -P.out.z); yaw = c.face + .9;   // camera off to one side, so it doesn't look through the swirl
    portalCool = 1.5; portalHint = P; keys.clear(); last = performance.now();
    if (started) toast('Back in the garden. Walk into a portal any time to play again');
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
  toast(who === 'arduan' ? 'Welcome home. Three gravity portals glow in the garden: walk into one to play' : 'Welcome home, ' + LOOKS[who].name + '. The gravity portals are in the front garden');
});
$('loading').hidden = true; $('go').hidden = false;
{ // house.html?play=orbit or house.html#orbit (or skyfall, cube) opens that game straight away
  const open = play => { if (PORTALS.some(P => P.game === play) && !Arcade.active) playPortal(play); };
  open(new URLSearchParams(location.search).get('play') || location.hash.slice(1));
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  addEventListener('hashchange', () => { open(location.hash.slice(1)); history.replaceState(null, '', location.pathname + location.search); });
}
if (reduceMotion) t = 1;
requestAnimationFrame(frame);

// a handle for checking the house from the console or a test page
window.House3D = { chars, COL, ROOMS, PORTALS, playPortal, whereAmI, physics, S, get who() { return who; }, setWho, setFly, setLow, step, view(y, p = pitch) { yaw = y; pitch = p; } };
