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
import { SpriteBody, PHOTO_SHEETS } from './sprite3d.js';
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

import { T, art, poster, THEME, themed, mat, tmat, makeMT, MT, colorMats, C, uvScale, box, deco, trim, cyl, ball, picture, wall, slab, railing, roundRect, slabShape, glowEdge, railArc, STAIR, buildWorld, W, setWorld } from './villa.js';

// ---------------------------------------------------------------- building blocks
// Every solid box is also a collider. Colliders are axis-aligned boxes, which keeps walking cheap and sure-footed.
// There are two worlds: the ground, and the upside-down house hanging UP metres overhead. The upside-down one is
// built in its own coordinates exactly like the ground one (floor at y 0, y up), inside a group turned over about
// the x axis, so a point (x, y, z) in it sits at (x, UP - y, ZF - z) in the sky. Each world keeps its own colliders,
// and anyone standing in it walks with its colliders in its coordinates, so up there gravity simply pulls the other way.
const UP = 96, ZF = 15.5, MID = UP / 2;
const mirrorRoot = new THREE.Group(); mirrorRoot.rotation.x = Math.PI; mirrorRoot.position.set(0, UP, ZF); scene.add(mirrorRoot);
mirrorRoot.updateMatrixWorld(true);
const WORLDS = [{ root: scene, col: [], cam: [] }, { root: mirrorRoot, col: [], cam: [] }];
const COL = WORLDS[0].col;
const toWorld = (w, v) => (w ? v.set(v.x, UP - v.y, ZF - v.z) : v);     // in place; it is its own inverse
const dirToWorld = (w, v) => (w ? v.set(v.x, -v.y, -v.z) : v);
setWorld(WORLDS[0]);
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

// ---------------------------------------------------------------- no upside-down twin
// There is only one of Arduan's house (Anadel's notes): the upside-down copy that used to hang over the garden is gone.
// You move his house yourself in the town (town.html). WORLDS[1] stays, empty, so the physics code is unchanged.
const ISLE = { x: 6, z: 20, r: 68 };
const motes = null;
const moteTex = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(220,250,255,.6)'); gr.addColorStop(1, 'rgba(200,240,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });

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
function whereAmI(p, w = 0) {
  if (p.y > 14) return 'In the clouds, between the two houses';
  if (w) return 'Upside down · ' + whereAmI(p).replace('Upstairs · ', '').replace('Downstairs · ', '');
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
const CAST = ['arduan', 'lucio', 'day', 'mom', 'lilith', 'cat'];   // Lilith is over visiting; she hangs out in the living room
const PR = .3, STEP = .36;
const chars = {};
const startAt = {
  arduan: { x: 8.6, y: 0, z: 26, yaw: 0 }, lucio: { x: 4.2, y: F2, z: 2.6, yaw: 1.2 },
  day: { x: 12.4, y: F2, z: 7.2, yaw: -2.2 }, mom: { x: 3.4, y: F2, z: 7.4, yaw: 1.6 }, lilith: { x: 12.2, y: F2, z: 12.6, yaw: -.6 }, cat: { x: 13.6, y: F2, z: 13.6, yaw: 2.4 },
};
CAST.forEach(k => {
  const rig = makeRig(k), tag = nameTag(LOOKS[k].name, LOOKS[k].tag);
  tag.position.y = k === 'cat' ? 1.05 : 2.25; tag.scale.set(1.5, .38, 1); tag.material.depthTest = true; rig.root.add(tag);
  rig.root.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  scene.add(rig.root);
  const s = startAt[k];
  chars[k] = { k, rig, tag, p: new THREE.Vector3(s.x, s.y, s.z), v: new THREE.Vector3(), yaw: s.yaw, face: s.yaw, grounded: true, airJumps: 1, phase: 0, h: k === 'cat' ? .5 : 1.75, r: k === 'cat' ? .22 : PR, wander: 0, goal: null,
    world: 0, floating: false, drift: false, ghost: false, ghostUntil: null };
});
let who = 'arduan';
const me = () => chars[who];

// ---------------------------------------------------------------- photo walk sheets
// Arduan, Lilith, Lucio and Mom walk as cut-outs from their photo walk sheets (front, back and side; see sprite3d.js), turned to
// face the camera. Flying and flipping they switch to their 3D models, since the sheets only walk.
CAST.forEach(k => { if (PHOTO_SHEETS[k]) chars[k].sprite = new SpriteBody(scene, PHOTO_SHEETS[k]); });

// ---------------------------------------------------------------- movement and collisions
function pushOut(c) {
  const p = c.p, r = c.r;
  for (const b of WORLDS[c.world].col) {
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
  for (const b of WORLDS[c.world].col) {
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
  for (const b of WORLDS[c.world].col) {
    if (b.y1 <= p.y + STEP || b.y0 >= p.y + c.h) continue;
    const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
    if ((p.x - cx) ** 2 + (p.z - cz) ** 2 < r * r) return true;
  }
  return false;
}
function ceilingOver(c, from) {
  const p = c.p, r = c.r * .8; let ceil = Infinity;
  for (const b of WORLDS[c.world].col) {
    if (b.y0 < from + c.h - .02 || b.y0 >= ceil) continue;
    const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1);
    if ((p.x - cx) ** 2 + (p.z - cz) ** 2 > r * r) continue;
    ceil = b.y0;
  }
  return ceil;
}
const S = { fly: false, lowG: false, cam: 'third', map: true };

// ---------------------------------------------------------------- floating between the two houses
// Press R (or ⇅) and you float straight up, through ceilings and roofs, like a balloon. Halfway, in the clouds, the
// world turns over: the house you left is now overhead, and you drift gently down onto the other one and land.
// Press R again on the way up to stop and drift back down.
const FLOAT_V = 9;
function startFloat(c) {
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
  const flying = S.fly && c === me(), J = c.k === 'cat' ? 7.2 : 8.1;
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
const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight', 'KeyC', 'KeyF', 'KeyG', 'KeyV', 'KeyM', 'Tab', 'KeyH', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'KeyR']);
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
const hud = { where: $('where'), fly: $('btnFly'), float: $('btnFloat'), low: $('btnLow'), cam: $('btnCam'), who: $('btnWho'), map: $('btnMap'), toast: $('toast'), mapCv: $('map') };
let toastT = 0;
function toast(msg) { hud.toast.textContent = msg; hud.toast.classList.add('show'); toastT = 2.2; }
function setFly(on, quiet = false) {
  S.fly = on; hud.fly.setAttribute('aria-pressed', on); document.body.classList.toggle('flying', on);
  if (on && me().floating) { me().floating = false; floatUI(); }
  if (!quiet) toast(on ? (touchMode ? 'Flying! ▲ to rise, ▼ to sink. Keep going to build up speed' : 'Flying! Space to rise, Shift to sink. Hold a direction to build up speed') : 'Flying off: back down to earth');
}
function floatUI() {
  const c = me(); if (!hud.float) return; hud.float.setAttribute('aria-pressed', c.floating);
  hud.float.firstChild.textContent = c.floating ? 'Floating… ' : c.world ? 'Float home ' : 'Float up ';
}
function setLow(on) { S.lowG = on; hud.low.setAttribute('aria-pressed', on); toast(on ? 'Low gravity: the Gravity Thief took most of it' : 'Gravity is back to normal'); }
function setCam() { S.cam = S.cam === 'third' ? 'first' : 'third'; hud.cam.textContent = S.cam === 'third' ? 'Camera: behind' : 'Camera: eyes'; toast(S.cam === 'first' ? 'Seeing through their eyes' : 'Camera behind'); }
function setWho(k) {
  const prev = me(); prev.v.set(0, prev.v.y, 0); who = k; const c = me(); c.goal = null;
  yaw = c.face; roll = 0; hud.who.textContent = 'Playing: ' + LOOKS[k].name; floatUI();
  toast('Now playing as ' + LOOKS[k].name + (c.world ? ', up in the upside-down house' : ''));
}
function setMap() { S.map = !S.map; hud.map.setAttribute('aria-pressed', S.map); hud.mapCv.hidden = !S.map; }
hud.fly.addEventListener('click', () => setFly(!S.fly));
hud.float?.addEventListener('click', () => startFloat(me()));
hud.low.addEventListener('click', () => setLow(!S.lowG));
hud.cam.addEventListener('click', setCam);
hud.who.addEventListener('click', () => setWho(CAST[(CAST.indexOf(who) + 1) % CAST.length]));
hud.map.addEventListener('click', setMap);
$('btnHome').addEventListener('click', () => { const c = me(); c.p.set(8.6, F2, .6); c.v.set(0, 0, 0); c.floating = c.drift = c.ghost = false; floatUI(); yaw = Math.PI; toast('Back to the top of the stairs'); });

// the floor plan in the corner, drawn from the room list, with you on it
const mctx = hud.mapCv.getContext('2d');
function drawMap(c) {
  const W = hud.mapCv.width, H = hud.mapCv.height, s = W / 21, ox = 2.3, oz = 1.6, floor = c.p.y >= F2 - .4 && c.p.y < ROOF + 1 ? 2 : 1;
  const X = x => (x + ox) * s, Z = z => (z + oz) * s;
  mctx.clearRect(0, 0, W, H);
  mctx.fillStyle = 'rgba(14,20,24,.72)'; mctx.beginPath(); mctx.roundRect(0, 0, W, H, 14); mctx.fill();
  mctx.font = '600 10px Fredoka, sans-serif'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle';
  ROOMS.filter(R => R.f === floor).forEach(R => {
    const [a, b, cc, d] = R.r, here = inR(c.p, R.r) && whereAmI(c.p, c.world).endsWith(R.n);
    mctx.fillStyle = R.out ? 'rgba(160,190,210,.18)' : here ? 'rgba(255,211,107,.35)' : 'rgba(255,255,255,.08)';
    mctx.fillRect(X(a), Z(b), (cc - a) * s, (d - b) * s);
    mctx.strokeStyle = 'rgba(255,255,255,.55)'; mctx.lineWidth = 1; mctx.strokeRect(X(a), Z(b), (cc - a) * s, (d - b) * s);
    if (!R.out) { mctx.fillStyle = '#f4efe6'; mctx.fillText(R.n.replace("'s Room", '').replace('Upstairs ', '').replace('Entrance Hall', 'Hall').replace("Mom's Art Studio", 'Studio'), X((a + cc) / 2), Z((b + d) / 2)); }
  });
  mctx.fillStyle = 'rgba(255,255,255,.25)'; mctx.fillRect(X(STAIR.x0), Z(STAIR.zTop), (STAIR.x1 - STAIR.x0) * s, (STAIR.zBot - STAIR.zTop) * s);
  mctx.fillStyle = '#cfd8dc'; mctx.font = '700 10px Fredoka, sans-serif'; mctx.textAlign = 'left'; mctx.fillText((c.world ? 'UPSIDE DOWN · ' : '') + (floor === 2 ? 'SECOND FLOOR' : 'FIRST FLOOR'), 8, H - 9);
  CAST.forEach(k => {
    const o = chars[k], of = o.p.y >= F2 - .4 && o.p.y < ROOF + 1 ? 2 : 1; if ((of !== floor || o.world !== c.world) && o !== c) return;
    const x = X(o.p.x), y = Z(o.p.z); if (x < 0 || y < 0 || x > W || y > H) return;
    mctx.fillStyle = LOOKS[k].tag; mctx.beginPath();
    if (o === c) { const a = o.face; mctx.moveTo(x - Math.sin(a) * 7, y - Math.cos(a) * 7); mctx.lineTo(x + Math.cos(a) * 4.5 + Math.sin(a) * 3, y - Math.sin(a) * 4.5 + Math.cos(a) * 3); mctx.lineTo(x - Math.cos(a) * 4.5 + Math.sin(a) * 3, y + Math.sin(a) * 4.5 + Math.cos(a) * 3); mctx.closePath(); mctx.fill(); mctx.strokeStyle = '#fff'; mctx.stroke(); }
    else { mctx.arc(x, y, 3.2, 0, TAU); mctx.fill(); }
  });
}

// ---------------------------------------------------------------- the others: they potter about their own rooms
const HOME = { arduan: [10.8, .6, 15.4, 4], lucio: [2.6, .6, 6.4, 4], day: [10.9, 4.9, 15, 8.4], mom: [.6, 4.9, 6.6, 9.1], lilith: [8.6, 10.6, 15, 14.8], cat: [8, 10, 15, 15] };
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
  if (!reduceMotion && motes) { const a = motes.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) + dt * (.25 + (i % 7) * .06); if (y > 16) y = 0; a.setY(i, y); } a.needsUpdate = true; }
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
  ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].forEach((d, i) => { if (tapped.has(d) && CAST[i] !== who) setWho(CAST[i]); });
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
  enterPortals(c, dt);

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
    const asSprite = !!o.sprite?.update({ pos: o.p, face: o.face, camera: { position: camLocal[o.world] }, speed: hs, dt, grounded: o.grounded, hide: flying || o.flip > 0 || mode === 'tuck' || (S.cam === 'first' && k === who) });
    o.rig.pivot.visible = !asSprite;
  });

  // camera: worked out in the coordinates of the world you're in (lc), then carried into the sky if that's the
  // upside-down house. Up there "up" is the world's down, so the upside-down house looks the right way up to you.
  const eye = c.k === 'cat' ? .45 : 1.6, w = c.world;
  target.set(c.p.x, c.p.y + eye, c.p.z);
  const first = S.cam === 'first';
  c.rig.root.visible = !first;
  if (first) {
    lc.position.copy(target);
    lc.rotation.set(pitch, yaw, 0, 'YXZ');
    if (Math.hypot(c.v.x, c.v.z) > .3 && !S.fly) c.face = yaw;
  } else {
    const dir = tmpV.set(Math.sin(yaw) * Math.cos(-pitch), Math.sin(-pitch), Math.cos(yaw) * Math.cos(-pitch)).normalize();
    camRay.set(toWorld(w, target.clone()), dirToWorld(w, dir.clone())); camRay.far = camDist;
    const hit = camRay.intersectObjects(WORLDS[w].cam, false)[0];
    const want = hit ? Math.max(.35, hit.distance - .25) : camDist;
    camNow = want < camNow ? want : lerp(camNow, want, damp(dt, 4));
    lc.position.copy(target).addScaledVector(dir, camNow);
    lc.lookAt(target.x, target.y + (camNow < 1 ? 0 : .1), target.z);
  }
  camera.position.copy(toWorld(w, lc.position.clone()));
  camera.quaternion.copy(lc.quaternion); if (w) camera.quaternion.premultiply(MQ);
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
  hud.where.textContent = whereAmI(c.p, c.world);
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
  toast(who === 'arduan' ? 'Welcome home. Five portals glow in the garden: two races and the Gravity Arcade. Walk into one to play' : who === 'lilith' ? 'Lilith’s come over. The game portals are in the front garden' : 'Welcome home, ' + LOOKS[who].name + '. The game portals are in the front garden');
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
window.House3D = { chars, COL, WORLDS, UP, MID, ROOMS, PORTALS, playPortal, whereAmI, physics, startFloat, crossOver, S, get racing() { return racing; }, get who() { return who; }, setWho, setFly, setLow, step, view(y, p = pitch) { yaw = y; pitch = p; } };
