// Gravity Thief · Celedonia Academy in 3D.
// Built from the two Academy paintings (academy-hall.jpg and academy-atrium.jpg):
//   The Academy Hall: a long two-storey hall of white stone and gold light lines. Downstairs, bays of blue lockers,
//   gold-framed doors and star-map screens with blue cushioned benches in front; navy banners with the gold compass
//   hang between the bays; upstairs, glass-railed lounges with planters and tall rounded windows onto the spire city;
//   overhead, rounded skylights with big gold ring chandeliers, over a polished marble floor veined with gold.
//   The Atrium: a long corridor under a glass barrel vault with gold rings hanging down its length. Big windows onto
//   the city and its lake on one side, with a long window bench; blue lockers and glass-fronted classrooms (A1–A3) on
//   the other, a walkway with trailing ivy above them, little trees in planter benches down the middle, and the gold
//   armillary at the far end. The Gravity Tube portal glows in front of it.
//
// Coordinates, in metres: x runs west to east, z runs north (negative) to south (positive), y is up.
// The hall fills x -21..21, z 0..18. The atrium runs north from the middle of the hall: x -4..4, z 0..-56.
// The classrooms sit east of the atrium (x 4..13). The front plaza is south of the hall, on the mesa's edge.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LOOKS, makeRig, pose, canvasTex, nameTag } from './cast3d.js';
import { SpriteBody, PHOTO_SHEETS } from './sprite3d.js';
import './race3d.js';   // the 3D races: walk into a portal to start one (window.GravityRace)

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const damp = (dt, k) => 1 - Math.exp(-dt * k);
const wrap = d => ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touchMode = matchMedia('(pointer: coarse)').matches;
function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const M = 5;               // the gallery and walkway level
const CEIL = 11;           // underside of the hall ceiling
const HX = 21, HZ = 18;    // the hall: x -HX..HX, z 0..HZ
const AX = 4, AZ = -56;    // the atrium: x -AX..AX, z AZ..0
const VS = 10.4, VR = 3.2; // the atrium's glass vault springs from y VS and rises VR
const EX = 13;             // the classrooms run from the atrium (x 4) to x EX

// ---------------------------------------------------------------- scene
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xdfeaf5, 180, 1300);
// a soft room light for reflections, so the gold and the polished marble shine
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
scene.environmentIntensity = .5;
const camera = new THREE.PerspectiveCamera(62, 1, .05, 2600);

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x3f86d8) }, mid: { value: new THREE.Color(0x9ccbf2) }, low: { value: new THREE.Color(0xeaf2f8) } },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top, mid, low; varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = h > .05 ? mix(mid, top, smoothstep(.05,.6,h)) : mix(low, mid, smoothstep(-.2,.05,h)); gl_FragColor = vec4(c,1.); }',
});
{ const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 32, 16), skyMat); sky.renderOrder = -1; scene.add(sky); }
const hemi = new THREE.HemisphereLight(0xe4efff, 0xd8c8a8, 1.25); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3df, 3.0);
sun.position.set(-52, 96, 50); sun.target.position.set(0, 0, -9);
sun.castShadow = true; sun.shadow.mapSize.set(touchMode ? 2048 : 4096, touchMode ? 2048 : 4096);
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 320 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
scene.add(sun, sun.target);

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
  scene.add(mesh);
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
  mesh.position.set(x, y + h / 2, z); mesh.castShadow = o.shadow !== false; mesh.receiveShadow = true; scene.add(mesh);
  if (o.solid) COL.push({ x0: x - r, y0: y, z0: z - r, x1: x + r, y1: y + h, z1: z + r });
  return mesh;
}
function ball(x, y, z, r, m, sx = 1, sy = 1, sz = 1, parent = scene) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), m); mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function tube(points, r, m, seg = 24, closed = false, radial = 6) {
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), seg, r, radial, closed), m);
  mesh.castShadow = m !== MT.glow; scene.add(mesh); return mesh;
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
  mesh.rotation.x = -Math.PI / 2; mesh.position.y = y0; mesh.castShadow = shadow; mesh.receiveShadow = true; scene.add(mesh); return mesh;
}
function flatShape(shape, y, m) { const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), m); mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; scene.add(mesh); return mesh; }
function glowEdge(shape, y) {
  const pts = shape.getPoints(16).map(v => new THREE.Vector3(v.x, y, -v.y));
  return tube(pts, .035, MT.glow, pts.length * 2, true);
}

// ---- things fixed to a wall, built in the wall's own frame: u along the wall, v up, out of the wall towards the room.
// face: which way the wall's surface looks (s +z, n -z, e +x, w -x). Solid parts become colliders in world space.
function onWall(face, x, z, y = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[face];
  scene.add(g); g.updateMatrixWorld(true); return g;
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
  const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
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
const SPIN = [];

// ================================================================ THE MESA, THE LAKE AND THE CITY
// the Academy stands on a white stone mesa above the lake, with the spire city all round
box(-30, -40, -64, 30, -.1, 46, [MT.stone, MT.stone, MT.stone, MT.stone, MT.stone, MT.stone], { uv: 6, cam: false });
slab(-30, -64, 30, 46, -.1, 0, MT.paving, [[-HX - .4, -.4, HX + .4, HZ + .4], [-AX - .4, AZ - .4, EX + .4, -.4]], { uv: 4, cam: false });
// round the mesa's edge, a glass railing (jump it if you dare: the safety field brings you back)
railing(-29.8, 45.8, 29.8, 45.8, 0); railing(-29.8, -63.8, 29.8, -63.8, 0); railing(-29.8, -63.8, -29.8, 45.8, 0); railing(29.8, -63.8, 29.8, 45.8, 0);
glowLine(-30, -.12, 45.98, 30, -.06, 46.02); glowLine(-30.02, -.12, -64, -29.98, -.06, 46); glowLine(29.98, -.12, -64, 30.02, -.06, 46);
{ const water = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), MT.water); water.rotation.x = -Math.PI / 2; water.position.y = -40; water.receiveShadow = true; scene.add(water); }
{
  const r = rng(21);
  // islands of white rock and green tops, crowned with spires, and slim arched bridges between some of them
  const isles = [];
  for (let i = 0; i < 30; i++) {
    const a = r() * TAU, d = 130 + r() * 420, x = Math.sin(a) * d, z = -10 + Math.cos(a) * d;
    if (Math.abs(x) < 40 && z > 20 && z < 120) continue;   // keep the view off the plaza open
    const R = 8 + r() * 22, top = -12 + r() * 20;
    const rock = new THREE.Mesh(new THREE.CylinderGeometry(R, R * .45, top + 40, 9), MT.rock); rock.position.set(x, (top - 40) / 2, z); scene.add(rock);
    const lawn = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.02, R, .8, 18), MT.grass); lawn.position.set(x, top + .4, z); scene.add(lawn);
    const n = 1 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const sx = x + (r() - .5) * R, sz = z + (r() - .5) * R, h = 40 + r() * (d < 220 ? 80 : 150), w = 1.6 + r() * 3.2;
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(w * .5, w, h, 12), MT.spire); tower.position.set(sx, top + h / 2, sz); scene.add(tower);
      [.35, .62].forEach(f => { const band = new THREE.Mesh(new THREE.CylinderGeometry(w * .72, w * .78, h * .06, 12), MT.spireGlass); band.position.set(sx, top + h * f, sz); scene.add(band); });
      const tip = new THREE.Mesh(new THREE.ConeGeometry(w * .5, h * .5, 12), MT.spire); tip.position.set(sx, top + h * 1.25, sz); scene.add(tip);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(w * .9, .12, 6, 24), MT.gold); ring.rotation.x = Math.PI / 2; ring.position.set(sx, top + h * .62, sz); scene.add(ring);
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
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + r() * .2, d = 1000 + r() * 300, h = 120 + r() * 150; const m = new THREE.Mesh(new THREE.ConeGeometry(180 + r() * 120, h, 7), MT.mountain); m.position.set(Math.sin(a) * d, -40 + h / 2, Math.cos(a) * d); scene.add(m); }
}
const clouds = [];
{
  const r = rng(5);
  for (let i = 0; i < 36; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.cloud, transparent: true, depthWrite: false, opacity: .9 }));
    const low = i < 8; s.position.set(-500 + r() * 1000, low ? -22 + r() * 8 : 70 + r() * 90, -500 + r() * 1000);
    if (Math.abs(s.position.x) < 40 && Math.abs(s.position.z + 10) < 70) s.position.x += 120;
    const k = 50 + r() * 70; s.scale.set(k, k * .5, 1); scene.add(s); clouds.push(s);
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
{ const c = new THREE.Mesh(new THREE.CircleGeometry(4, 64), new THREE.MeshStandardMaterial({ map: T.compass, transparent: true, emissive: 0xffc461, emissiveMap: T.compass, emissiveIntensity: .7, roughness: .3, depthWrite: false })); c.rotation.x = -Math.PI / 2; c.position.set(0, .008, 9); scene.add(c); }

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
  const s = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.5), new THREE.MeshStandardMaterial({ map: name, transparent: true, emissive: 0xffc461, emissiveMap: name, emissiveIntensity: .8 })); s.position.set(0, 10.6, HZ + .42); scene.add(s);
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
  v.rotation.x = Math.PI / 2; v.scale.z = VR / AX; v.position.set(0, VS, AZ / 2); scene.add(v);
  const arc = (z, sh = 0) => { const p = []; for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI; p.push(new THREE.Vector3(Math.cos(a) * (AX - sh), VS + Math.sin(a) * (VR - sh), z)); } return p; };
  for (let z = 0; z >= AZ; z -= 4) tube(arc(z), .07, MT.white, 32);
  [-12, -24, -36, -48].forEach(z => { tube(arc(z), .28, MT.white, 40, false, 10); tube(arc(z, .3), .05, MT.glow, 40); });
  [Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4].forEach(a => { const r = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, len, 6), MT.white); r.rotation.x = Math.PI / 2; r.position.set(Math.cos(a) * AX, VS + Math.sin(a) * VR, AZ / 2); scene.add(r); });
  // the vault's two ends, in glass
  const cap = new THREE.Shape(); cap.moveTo(-AX, 0); for (let k = 0; k <= 24; k++) { const a = Math.PI - k / 24 * Math.PI; cap.lineTo(Math.cos(a) * AX, Math.sin(a) * VR); }
  [-.05, AZ - .05].forEach(z => { const m = new THREE.Mesh(new THREE.ShapeGeometry(cap), MT.vault); m.position.set(0, VS, z); scene.add(m); });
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
  armillary.position.set(0, 3.4, z); scene.add(armillary);
  [[1.35, 0, 0], [1.15, Math.PI / 2, 0], [.95, Math.PI / 3, Math.PI / 4]].forEach(([r, a, b]) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, .05, 10, 80), MT.gold); t.rotation.set(a, b, 0); armillary.add(t); });
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.5, .08, 10, 80), MT.glow); band.rotation.x = Math.PI / 2 - .4; armillary.add(band);
  ball(0, 0, 0, .28, MT.glow, 1, 1, 1, armillary);
  const L = new THREE.PointLight(0xffe0a0, 10, 12, 1.6); L.position.set(0, 3.4, z + 1); scene.add(L);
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
    [-.4, .4].forEach(dz => { const ch = new THREE.Group(); ch.position.set(x - .7, 0, z + dz); scene.add(ch); const seat = new THREE.Mesh(new THREE.BoxGeometry(.44, .07, .44), MT.cushion); seat.position.y = .46; ch.add(seat); const back = new THREE.Mesh(new THREE.BoxGeometry(.06, .46, .42), MT.cushion); back.position.set(-.2, .75, 0); ch.add(back); const stem = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .44, 6), MT.gold); stem.position.y = .22; ch.add(stem); ch.traverse(o => { o.castShadow = true; });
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
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.8, .05, 8, 64), MT.glow); ring.rotation.x = Math.PI / 2; ring.position.set(8.6, M - .08, c); scene.add(ring);
  const L = new THREE.PointLight(0xfff0d6, 9, 12, 1.5); L.position.set(8.6, 4, c); scene.add(L);
  [[4.8, R.z0 - .6], [4.8, R.z1 + .6], [12.5, R.z0 - .6]].forEach(([x, z]) => plant(x, 0, z, 1.05));
  if (R.lab) {
    // the gravity well: a pedestal and a glowing orb wrapped in turning rings. Books, a globe and the chairs float.
    cyl(8.2, 0, c, .7, .5, MT.white, { solid: true }); glowEdge(circleShape(8.2, c, .71), .5);
    const well = new THREE.Group(); well.position.set(8.2, 1.8, c); scene.add(well);
    ball(0, 0, 0, .35, new THREE.MeshStandardMaterial({ color: 0xd9c4ff, emissive: 0xa77bff, emissiveIntensity: 2 }), 1, 1, 1, well);
    [.7, .9, 1.1].forEach((rr, i) => { const t = new THREE.Mesh(new THREE.TorusGeometry(rr, .03, 8, 60), i === 1 ? MT.glow : MT.gold); t.rotation.set(i * .9, i * .5, 0); well.add(t); });
    SPIN.push(well);
    const vl = new THREE.PointLight(0xc6a6ff, 8, 9, 1.6); vl.position.set(8.2, 1.8, c); scene.add(vl);
    const books = [0xc8201c, 0x2d4a70, 0x6aa55a, 0xe3bf76, 0x9b6bff, 0xf2a9c6];
    for (let i = 0; i < 14; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(.22, .05 + r() * .04, .3), mat(books[i % books.length], { roughness: .7 }));
      b.position.set(5.4 + r() * 6.8, 1.6 + r() * 2.4, R.z1 + 1 + r() * 8); b.rotation.set(r() * TAU, r() * TAU, 0); b.castShadow = true; scene.add(b);
      labFloat.push({ o: b, y: b.position.y, ph: r() * TAU, k: .4 + r() * .6, spin: .3 + r() });
    }
    const globe = ball(10.8, 2.6, c + 2, .3, mat(0x4f8fd6, { roughness: .4 })); labFloat.push({ o: globe, y: 2.6, ph: 1, k: .5, spin: .6 });
  }
});

// ================================================================ THE FRONT PLAZA
{
  // a long reflecting pool with a low white rim, lamps and trees in round planters
  box(-3.6, 0, 26, 3.6, .45, 26.3, MT.white); box(-3.6, 0, 35.7, 3.6, .45, 36, MT.white); box(-3.6, 0, 26.3, -3.3, .45, 35.7, MT.white); box(3.3, 0, 26.3, 3.6, .45, 35.7, MT.white);
  glowEdge(roundRect(-3.6, 26, 3.6, 36, 0), .46);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 9.4), mat(0x7cc3e8, { roughness: .05, metalness: .3, transparent: true, opacity: .9 })); pool.rotation.x = -Math.PI / 2; pool.position.set(0, .3, 31); scene.add(pool);
  box(-3.3, 0, 26.3, 3.3, .2, 35.7, MT.soft, { cam: false });
  [[-10, 24], [10, 24], [-10, 36], [10, 36], [-22, 30], [22, 30]].forEach(([x, z]) => { cyl(x, 0, z, 1.3, .55, MT.white, { solid: true, r2: 1.4 }); glowEdge(circleShape(x, z, 1.42), .56); tree(x, .55, z, 1.6); });
  [-16, -6, 6, 16].forEach(x => [21, 40].forEach(z => { cyl(x, 0, z, .07, 4.4, MT.white, { solid: true }); ball(x, 4.5, z, .2, MT.glow); }));
  [[-14, 30], [14, 30]].forEach(([x, z]) => { const g = onWall('e', x, z); bench(g, 0, 0, 3); });
  [[-26, 10], [26, 10], [-26, -20], [24, -30], [-24, -45], [22, -50], [-12, -58], [20, -10]].forEach(([x, z]) => tree(x, 0, z, 1.8));
}
// the way home: a white arch on the plaza's far side with a glowing door to the family house
const homeArch = { x: 0, z: 43.4 };
{
  const g = onWall('s', homeArch.x, homeArch.z);
  rim(g, 0, 2.5, 4.6, 5.0, 2.2, .45, .5, MT.white, -.25); rim(g, 0, 2.5, 3.75, 4.15, 1.8, .05, .52, MT.glow, -.26);
  lb(g, -2.3, 0, -.25, -1.85, 4.2, .25, MT.white, { solid: true, shadow: false }).visible = false; lb(g, 1.85, 0, -.25, 2.3, 4.2, .25, MT.white, { solid: true, shadow: false }).visible = false;
  const door = canvasTex(256, 256, (q, w, h) => { const gr = q.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * .6); gr.addColorStop(0, 'rgba(255,250,235,.95)'); gr.addColorStop(.6, 'rgba(255,211,107,.6)'); gr.addColorStop(1, 'rgba(255,170,90,.2)'); q.fillStyle = gr; q.fillRect(0, 0, w, h); });
  panel(g, 0, 2.5, 3.6, 4.0, 1.75, new THREE.MeshBasicMaterial({ map: door, transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false }), 0);
  const tag = nameTag('HOME · THE FAMILY HOUSE', '#ffd36b'); tag.material.depthTest = true; tag.scale.set(3.2, .8, 1); tag.position.set(0, 5.6, 0); g.add(tag);
  const L = new THREE.PointLight(0xffd8a0, 6, 8, 1.6); L.position.set(0, 2.2, .8); g.add(L);
}

// ---------------------------------------------------------------- the race portals
const PORTALS = [
  { game: 'tube', name: 'Gravity Tube', tag: 'GRAVITY TUBE', a: 0xff5fd2, b: 0x9b6bff, x: 0, z: -45.5, face: 0 },
  { game: 'skyline', name: 'Skyline Sprint', tag: 'SKYLINE SPRINT', a: 0x7ff6ff, b: 0xffd36b, x: 17, z: 33, face: -2.2 },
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
  const g = new THREE.Group(); g.position.set(P.x, 0, P.z); g.rotation.y = P.face;
  const glow = (c, k = 2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: .3 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, .1, 40), MT.white); base.position.y = .05; base.receiveShadow = true; g.add(base);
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
  scene.add(g);
  Object.assign(P, { g, ring2, ring3, disc, pts, seeds, cool: 0 });
});
function animate(t, dt) {
  PORTALS.forEach(P => {
    P.ring2.rotation.z = t * 1.7; P.ring3.rotation.z = -t * 1.1; P.disc.rotation.z = -t * 1.3;
    const a = P.pts.geometry.attributes.position;
    P.seeds.forEach(([th, r, u], i) => { const k = (u + t * .35) % 1, rr = r * (1 - k * .85), q = th + t * (1.5 + u); a.setXYZ(i, Math.cos(q) * rr, Math.sin(q) * rr, (k - .5) * .4); });
    a.needsUpdate = true;
  });
  if (reduceMotion) return;
  SPIN.forEach((s, i) => { s.rotation.y += dt * (.25 + (i % 3) * .1); });
  armillary.rotation.y += dt * .3; armillary.children[0].rotation.z += dt * .4;
  labFloat.forEach(f => { f.o.position.y = f.y + .25 + Math.sin(t * f.k + f.ph) * .3; if (f.spin) { f.o.rotation.x += dt * f.spin * .4; f.o.rotation.y += dt * f.spin; } else f.o.rotation.z = Math.sin(t * f.k * .7 + f.ph) * .25; });
  clouds.forEach((s, i) => { s.position.x += dt * (1 + i % 3) * .8; if (s.position.x > 520) s.position.x = -520; });
}

// ---------------------------------------------------------------- where am I?
const inHall = p => p.x > -HX && p.x < HX && p.z > 0 && p.z < HZ;
const inAtrium = p => p.x > -AX && p.x < AX && p.z < 0 && p.z > AZ;
function classAt(p) { return CLASSES.find(R => p.x > AX + .3 && p.x < EX && p.z < R.z0 && p.z > R.z1 && p.y < M - .3); }
function whereAmI(p) {
  if (p.y < -4) return 'Falling towards the lake!';
  if (p.y > 16) return 'Flying over the Academy';
  const portal = PORTALS.find(P => Math.hypot(p.x - P.x, p.z - P.z) < 3.4 && p.y < 3);
  if (portal) return 'The ' + portal.name + ' portal';
  const R = classAt(p); if (R) return R.name;
  const over = inHall(p) || inAtrium(p) || (p.x > AX && p.x < EX + .4 && p.z < 0 && p.z > AZ);
  if (over && p.y > CEIL + .3) return 'On the roof';
  if (inHall(p)) { if (Math.abs(Math.abs(p.x) - 13) < 1 && p.z > 3 && p.z < 11 && p.y > .1 && p.y < M - .2) return 'On the stairs'; return p.y >= M - .4 ? 'The Hall Gallery' : 'The Academy Hall'; }
  if (inAtrium(p)) { if (p.y >= M - .4) return p.x > 1.9 ? 'The Atrium Walkway' : 'High in the atrium'; return p.z < -48 ? 'The Atrium · by the armillary' : 'The Atrium'; }
  if (p.z > HZ && Math.abs(p.x) < 30 && p.z < 46) return Math.hypot(p.x - homeArch.x, p.z - homeArch.z) < 4 ? 'The way home' : 'The Front Plaza';
  return 'The terrace outside';
}

// ---------------------------------------------------------------- the cast
const CAST = ['arduan', 'lucio', 'day', 'lilith', 'brayden', 'brennan', 'cat'];
const PR = .3, STEP = .36;
const chars = {};
const startAt = {
  arduan: { x: 0, y: 0, z: 39.5, yaw: 0 }, lucio: { x: -8, y: 0, z: 9, yaw: 2 }, day: { x: 0, y: 0, z: -17, yaw: Math.PI },
  lilith: { x: -12, y: M, z: 1.7, yaw: -1.2 }, brayden: { x: 9, y: 0, z: -15, yaw: -1.57 }, brennan: { x: 12, y: 0, z: 8, yaw: .6 }, cat: { x: 3, y: M, z: -10, yaw: Math.PI },
};
// where each of them likes to potter: a rectangle [x0, z0, x1, z1] at a floor height
const HOME = {
  arduan: { r: [-6, 20, 6, 40], y: 0 }, lucio: { r: [-18, 5, -6, 13], y: 0 }, day: { r: [-2.6, -32, 2.6, -4], y: 0 },
  lilith: { r: [-17, .5, -5, 2.4], y: M }, brayden: { r: [5, -19, 12, -11], y: 0 }, brennan: { r: [6, 5, 17, 13], y: 0 }, cat: { r: [2.3, -50, 3.7, -4], y: M },
};
CAST.forEach(k => {
  const rig = makeRig(k), tag = nameTag(LOOKS[k].name, LOOKS[k].tag);
  tag.position.y = k === 'cat' ? 1.05 : 2.25; tag.scale.set(1.5, .38, 1); tag.material.depthTest = true; rig.root.add(tag);
  rig.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  scene.add(rig.root);
  const s = startAt[k];
  chars[k] = { k, rig, tag, p: new THREE.Vector3(s.x, s.y, s.z), v: new THREE.Vector3(), face: s.yaw, grounded: true, airJumps: 1, phase: 0, flip: 0,
    h: k === 'cat' ? .5 : 1.75, r: k === 'cat' ? .22 : PR, wander: Math.random() * 3, goal: null, inLab: false };
});
CAST.forEach(k => { if (PHOTO_SHEETS[k]) chars[k].sprite = new SpriteBody(scene, PHOTO_SHEETS[k]); });   // Arduan, Lilith and Lucio walk as their photo cut-outs (see sprite3d.js)
let who = 'arduan';
const me = () => chars[who];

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
  const flying = S.fly && c === me(), J = c.k === 'cat' ? 7.2 : 8.1;
  const low = S.lowG || c.inLab, G = low ? 6.5 : 22;
  const run = c === me() && (keys.has('ShiftLeft') || keys.has('ShiftRight'));
  let speed = c.k === 'cat' ? 5 : 4.4;
  if (!flying && run) speed *= 1.6;
  if (flying) { c.flyBoost = clamp((c.flyBoost || 0) + (wish.lengthSq() > .01 ? dt * .45 : -dt * 2), 0, 1); speed = lerp(9, 26, c.flyBoost * c.flyBoost); }
  const k = damp(dt, c.grounded || flying ? 12 : 3.5);
  c.v.x += (wish.x * speed - c.v.x) * k; c.v.z += (wish.z * speed - c.v.z) * k;
  if (flying) { const vy = ((up ? 1 : 0) - (down ? 1 : 0)) * speed * .8; c.v.y += (vy - c.v.y) * damp(dt, 8); }
  else {
    if (jumpPressed) {
      if (c.grounded) { c.v.y = J * (low ? .8 : 1); c.grounded = false; }
      else if (c.airJumps > 0) { c.v.y = J * .85 * (low ? .8 : 1); c.airJumps--; c.flip = 1; }
    }
    c.v.y = Math.max(low ? -12 : -34, c.v.y - G * dt);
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
  // over the railing and down towards the lake? The Academy's safety field sets you back on the plaza.
  if (c.p.y < -34) {
    c.p.set(lerp(-4, 4, Math.random()), 0, 38); c.v.set(0, 0, 0); c.grounded = true;
    if (c === me()) { yaw = 0; toast('Whoosh! The Academy’s safety field caught you and set you down on the plaza'); }
  }
  c.p.x = clamp(c.p.x, -600, 600); c.p.z = clamp(c.p.z, -600, 600); c.p.y = Math.min(c.p.y, 200);
  // the Gravity Lab: someone took most of the gravity out of A3
  const lab = !!classAt(c.p)?.lab;
  if (lab !== c.inLab) { c.inLab = lab; if (c === me()) toast(lab ? 'The Gravity Lab: most of the gravity in here has gone missing. Jump!' : 'Gravity is back to normal'); }
}

// ---------------------------------------------------------------- input
const keys = new Set(), tapped = new Set();
const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyC', 'KeyF', 'KeyG', 'KeyV', 'KeyM', 'Tab', 'KeyH', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7']);
addEventListener('keydown', e => {
  if (!started || racing || e.target.closest?.('input,textarea')) return;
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
function toast(msg) { hud.toast.textContent = msg; hud.toast.classList.add('show'); toastT = 2.6; }
function setFly(on, quiet = false) {
  S.fly = on; hud.fly.setAttribute('aria-pressed', on); document.body.classList.toggle('flying', on);
  if (!quiet) toast(on ? (touchMode ? 'Flying! ▲ to rise, ▼ to sink. Fly up into the glass vault' : 'Flying! Space to rise, Shift to sink. Fly up and look down the whole atrium') : 'Flying off: back down to the marble');
}
function setLow(on) { S.lowG = on; hud.low.setAttribute('aria-pressed', on); toast(on ? 'Low gravity: the Gravity Thief took most of it' : 'Gravity is back to normal'); }
function setCam() { S.cam = S.cam === 'third' ? 'first' : 'third'; hud.cam.textContent = S.cam === 'third' ? 'Camera: behind' : 'Camera: eyes'; toast(S.cam === 'first' ? 'Seeing through their eyes' : 'Camera behind'); }
function setWho(k) {
  const prev = me(); prev.v.set(0, prev.v.y, 0); who = k; const c = me(); c.goal = null;
  yaw = c.face; hud.who.textContent = 'Playing: ' + LOOKS[k].name;
  toast('Now playing as ' + LOOKS[k].name);
}
function setMap() { S.map = !S.map; hud.map.setAttribute('aria-pressed', S.map); hud.mapCv.hidden = !S.map; }
hud.fly.addEventListener('click', () => setFly(!S.fly));
hud.low.addEventListener('click', () => setLow(!S.lowG));
hud.cam.addEventListener('click', setCam);
hud.who.addEventListener('click', () => setWho(CAST[(CAST.indexOf(who) + 1) % CAST.length]));
hud.map.addEventListener('click', setMap);
$('btnHome').addEventListener('click', () => { const c = me(); c.p.set(0, 0, 12); c.v.set(0, 0, 0); yaw = 0; pitch = -.05; toast('The middle of the hall. The atrium is straight ahead'); });

// the plan in the corner, with everyone on it
const mctx = hud.mapCv.getContext('2d');
const PLAN = [
  { r: [-HX, 0, HX, HZ], n: 'Hall' }, { r: [-AX, AZ, AX, 0], n: 'Atrium' },
  ...CLASSES.map(R => ({ r: [AX, R.z1, EX, R.z0], n: R.id })),
];
function drawMap(c) {
  const W = hud.mapCv.width, H = hud.mapCv.height, s = Math.min((W - 12) / 62, (H - 22) / 112), ox = W / 2, oz = 6 - (-64) * s;
  const X = x => ox + x * s, Z = z => oz + z * s, up = c.p.y >= M - .4 && c.p.y < CEIL;
  mctx.clearRect(0, 0, W, H);
  mctx.fillStyle = 'rgba(14,20,24,.72)'; mctx.beginPath(); mctx.roundRect(0, 0, W, H, 14); mctx.fill();
  mctx.strokeStyle = 'rgba(255,255,255,.25)'; mctx.strokeRect(X(-30), Z(-64), 60 * s, 110 * s);
  mctx.font = '600 9px Fredoka, sans-serif'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle';
  PLAN.forEach(P => {
    const [a, b, cc, d] = P.r, here = c.p.x >= a && c.p.x <= cc && c.p.z >= b && c.p.z <= d && !up;
    mctx.fillStyle = here ? 'rgba(255,211,107,.35)' : 'rgba(255,255,255,.08)'; mctx.fillRect(X(a), Z(b), (cc - a) * s, (d - b) * s);
    mctx.strokeStyle = 'rgba(255,255,255,.55)'; mctx.lineWidth = 1; mctx.strokeRect(X(a), Z(b), (cc - a) * s, (d - b) * s);
    mctx.fillStyle = '#f4efe6'; mctx.fillText(P.n, X((a + cc) / 2), Z((b + d) / 2));
  });
  if (up) { mctx.fillStyle = 'rgba(255,211,107,.3)'; [[-HX, 0, HX, 3], [-HX, 15, HX, HZ], [-HX, 3, -18, 15], [18, 3, HX, 15], [2, AZ, AX, 0]].forEach(([a, b, cc, d]) => mctx.fillRect(X(a), Z(b), (cc - a) * s, (d - b) * s)); }
  PORTALS.forEach(P => { mctx.fillStyle = '#' + P.a.toString(16); mctx.beginPath(); mctx.arc(X(P.x), Z(P.z), 3, 0, TAU); mctx.fill(); });
  mctx.fillStyle = '#ffd36b'; mctx.fillRect(X(homeArch.x) - 4, Z(homeArch.z) - 1.5, 8, 3);
  mctx.fillStyle = '#cfd8dc'; mctx.font = '700 9px Fredoka, sans-serif'; mctx.textAlign = 'left'; mctx.fillText(up ? 'UPSTAIRS' : 'DOWNSTAIRS', 8, H - 9);
  CAST.forEach(k => {
    const o = chars[k], x = X(o.p.x), y = Z(o.p.z); if (x < 0 || y < 0 || x > W || y > H) return;
    mctx.fillStyle = LOOKS[k].tag; mctx.beginPath();
    if (o === c) { const a = o.face; mctx.moveTo(x - Math.sin(a) * 7, y - Math.cos(a) * 7); mctx.lineTo(x + Math.cos(a) * 4.5 + Math.sin(a) * 3, y - Math.sin(a) * 4.5 + Math.cos(a) * 3); mctx.lineTo(x - Math.cos(a) * 4.5 + Math.sin(a) * 3, y + Math.sin(a) * 4.5 + Math.cos(a) * 3); mctx.closePath(); mctx.fill(); mctx.strokeStyle = '#fff'; mctx.stroke(); }
    else { mctx.arc(x, y, 3, 0, TAU); mctx.fill(); }
  });
}

// ---------------------------------------------------------------- the others wander round their favourite spots
function npc(c, dt) {
  c.wander -= dt;
  const H = HOME[c.k], b = H.r;
  if (c.wander <= 0) {
    c.wander = 2.5 + Math.random() * 5;
    const atHome = Math.abs(c.p.y - H.y) < .6 && c.p.x > b[0] - .6 && c.p.x < b[2] + .6 && c.p.z > b[1] - .6 && c.p.z < b[3] + .6;
    c.goal = atHome && Math.random() < .7 ? new THREE.Vector3(lerp(b[0], b[2], Math.random()), 0, lerp(b[1], b[3], Math.random())) : null;
    if (c.inLab && c.grounded && Math.random() < .5) c.jumpSoon = true;
  }
  const wish = new THREE.Vector3();
  if (c.goal) { wish.set(c.goal.x - c.p.x, 0, c.goal.z - c.p.z); if (wish.length() < .3) { c.goal = null; wish.set(0, 0, 0); } else wish.normalize().multiplyScalar(.45); }
  const j = !!c.jumpSoon; c.jumpSoon = false;
  physics(c, dt, wish, false, false, j);
}

// ---------------------------------------------------------------- into a race, or home
let racing = false, leaving = false;
function enterPortals(c, dt) {
  PORTALS.forEach(P => {
    P.cool = Math.max(0, P.cool - dt);
    const d = Math.hypot(c.p.x - P.x, c.p.z - P.z);
    if (d < 4 && c.p.y < 3 && P.hint !== true && !P.cool) { P.hint = true; toast(`${P.name}: walk into the portal to play`); } else if (d > 5) P.hint = false;
    if (P.cool || c.p.y > 2.5 || d > .85) return;
    startRace(P);
  });
  if (!leaving && Math.abs(c.p.x - homeArch.x) < 1.4 && Math.abs(c.p.z - homeArch.z) < .5 && c.p.y < 3) {
    leaving = true; toast('Heading home to the family house…'); setTimeout(() => { location.href = 'house.html'; }, 700);
  }
}
function startRace(P) {
  const c = me();
  if (!window.GravityRace) { toast('The race is still warming up…'); return; }
  racing = true; keys.clear(); tapped.clear(); touchHeld.clear(); stick.x = stick.y = 0; if (S.fly) setFly(false, true);
  if (document.pointerLockElement) document.exitPointerLock?.();
  window.GravityRace.start({ game: P.game, runner: who, muted: false, back: 'Back to the Academy', onExit: () => {
    // step back out of the portal, facing away from it, so you don't walk straight back in
    const a = P.g.rotation.y; c.p.set(P.x + Math.sin(a) * 2.6, 0, P.z + Math.cos(a) * 2.6); c.v.set(0, 0, 0); c.grounded = true;
    c.face = yaw = a; pitch = -.12;
    P.cool = 1.5; P.hint = true; keys.clear(); racing = false; last = performance.now(); toast('Back at the Academy');
  } });
}

// ---------------------------------------------------------------- the loop
const camRay = new THREE.Raycaster(), tmpV = new THREE.Vector3(), target = new THREE.Vector3();
let started = false, t = 0, last = performance.now();
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

function frame(now) {
  if (racing) { last = now; requestAnimationFrame(frame); return; }   // the Academy holds still under a race
  const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
  animate(t, dt);
  if (started) step(dt);
  else { // a slow turn round the Academy before you step in
    const a = t * .06 + .4; camera.position.set(Math.sin(a) * 62, 26 + Math.sin(t * .1) * 3, -14 + Math.cos(a) * 74); camera.lookAt(0, 4, -14);
    CAST.forEach(k => { const c = chars[k]; c.rig.root.position.copy(c.p); c.rig.root.rotation.y = c.face; pose(c.rig, 'idle', 0, 0, dt, t); });
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function step(dt) {
  if (tapped.has('KeyF')) setFly(!S.fly);
  if (tapped.has('KeyG')) setLow(!S.lowG);
  if (tapped.has('KeyV')) setCam();
  if (tapped.has('KeyM')) setMap();
  if (tapped.has('KeyH')) $('btnHome').click();
  if (tapped.has('Tab')) setWho(CAST[(CAST.indexOf(who) + 1) % CAST.length]);
  CAST.forEach((k, i) => { if (tapped.has('Digit' + (i + 1)) && k !== who) setWho(k); });
  if (tapped.has('Space') && S.fly) tapped.delete('Space');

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
  enterPortals(c, dt);
  CAST.forEach(k => { if (k !== who) npc(chars[k], dt); });

  // animate everyone
  CAST.forEach(k => {
    const o = chars[k], hs = Math.hypot(o.v.x, o.v.z);
    if (hs > .3) o.face += wrap(Math.atan2(-o.v.x, -o.v.z) - o.face) * damp(dt, 10);
    o.phase += dt * (3 + hs * 1.7);
    const flying = S.fly && k === who && !o.grounded;
    const mode = flying ? 'air' : !o.grounded ? (o.flip > 0 ? 'tuck' : 'air') : hs > .4 ? 'run' : 'idle';
    pose(o.rig, mode, o.phase, hs * 2.6, dt, t);
    o.rig.root.position.copy(o.p); o.rig.root.rotation.set(0, o.face, 0);
    if (flying) o.rig.pivot.rotation.x += ((hs > 1 ? -.9 * Math.min(1, hs / 14) : 0) - o.rig.pivot.rotation.x) * damp(dt, 6);
    else if (o.flip > 0) { o.flip = Math.max(0, o.flip - dt * (o.inLab || S.lowG ? 1.1 : 1.9)); o.rig.pivot.rotation.x = (1 - o.flip) * -TAU; if (o.flip === 0 || o.grounded) { o.flip = 0; o.rig.pivot.rotation.x = 0; } }
    else o.rig.pivot.rotation.x *= 1 - damp(dt, 10);
    o.tag.visible = k !== who;
    const asSprite = !!o.sprite?.update({ pos: o.p, face: o.face, camera, speed: hs, dt, grounded: o.grounded, hide: flying || o.flip > 0 || mode === 'tuck' || (S.cam === 'first' && k === who) });
    o.rig.pivot.visible = !asSprite;
  });

  // the camera: behind you, pulled in so walls and floors never come between
  const eye = c.k === 'cat' ? .45 : 1.6;
  target.set(c.p.x, c.p.y + eye, c.p.z);
  const first = S.cam === 'first';
  c.rig.root.visible = !first;
  if (first) {
    camera.position.copy(target); camera.rotation.set(pitch, yaw, 0, 'YXZ');
    if (Math.hypot(c.v.x, c.v.z) > .3 && !S.fly) c.face = yaw;
  } else {
    const dir = tmpV.set(Math.sin(yaw) * Math.cos(-pitch), Math.sin(-pitch), Math.cos(yaw) * Math.cos(-pitch)).normalize();
    camRay.set(target, dir); camRay.far = camDist;
    const hit = camRay.intersectObjects(CAM, false)[0];
    const want = hit ? Math.max(.35, hit.distance - .25) : camDist;
    camNow = want < camNow ? want : lerp(camNow, want, damp(dt, 4));
    camera.position.copy(target).addScaledVector(dir, camNow);
    camera.lookAt(target.x, target.y + (camNow < 1 ? 0 : .1), target.z);
  }

  hud.where.textContent = whereAmI(c.p);
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) hud.toast.classList.remove('show'); }
  if (S.map) drawMap(c);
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
  toast(who === 'arduan' ? 'Welcome to Celedonia Academy. Walk up the plaza and in through the front doors' : 'Welcome to the Academy, ' + LOOKS[who].name + '. The Gravity Tube portal glows at the end of the atrium');
});
$('loading').hidden = true; $('go').hidden = false;
{ // school.html?play=tube or school.html#skyline opens that race straight away
  const open = play => { const P = PORTALS.find(o => o.game === play); if (P && !racing) startRace(P); };
  open(new URLSearchParams(location.search).get('play') || location.hash.slice(1));
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
}
if (reduceMotion) t = 1;
requestAnimationFrame(frame);

// a handle for checking the Academy from the console or a test page
window.School3D = { chars, COL, CLASSES, PORTALS, whereAmI, physics, S, step, setWho, setFly, setLow, get who() { return who; }, get racing() { return racing; }, get started() { return started; }, view(y, p = pitch) { yaw = y; pitch = p; }, go() { $('go').click(); }, camera, scene, renderer };
