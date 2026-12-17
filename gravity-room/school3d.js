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

import { CAM, GOLD, T, lockerTex, starTex, STARS, plate, mat, MT, screenMat, basic, COL, uvScale, box, deco, trim, glowLine, cyl, ball, tube, wall, slab, railing, roundRect, circleShape, slabShape, flatShape, glowEdge, onWall, _b3, lb, rr2, rim, panel, lockerMats, lockers, bench, screenOn, doorOn, bannerOn, plant, tree, trough, chandelier, SPIN, clouds, buildAcademy } from './academy.js';

// the Academy itself, its mesa, the lake and the spire city: built by academy.js into this page's scene
const { BAYS, upWin, hallBay, NORTH, hallBayEnd, WEST, CLASSES, EAST, WP, armillary, labFloat } = buildAcademy(scene);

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
