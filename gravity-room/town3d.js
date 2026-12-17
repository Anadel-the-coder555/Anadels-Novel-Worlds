// Gravity Thief · Celedonia, the town in 3D.
// Built from Anadel's notebook map. The top street: the High School, two tall buildings, the Middle School, the
// café (black and white outside, two chairs and a table by the front window inside) and the ice skating rink. Below it, street
// after street of houses: Arduan's and Taytum's (the starred ones), the tennis courts, and Lilith and Brayden's
// three-story mansion at the bottom right. Off the west end, a long boardwalk over the sea to Mr. Walker's
// blue-and-white apartment building.
//
// The gravity cities (her second page): besides the town (up), whole cities hang upside down, left, right, and on
// both diagonals with their opposites, all facing the middle of one big ring. The upside-down city has its own light
// (sea-green and peach, not purple); every other city keeps normal colours. Floating plots of land hang over the town,
// some the right way up, some upside down.
//
// Arduan's house floats: there's only one, the real family house (built by villa.js, the same as house.html), and
// you move it yourself onto any free plot, anywhere. Walk in the front door and up the stairs to his room, where the
// furniture floats too: put the bed on the wall or the ceiling, turn that surface into your floor, and sleep on it.
// The High School on the map is Celedonia Academy, the real one (built by academy.js, the same as school.html).
//
// Every walkable place is a "body": a group with its own position and turn, and its own ground, walls and plots in
// its own coordinates, where down is always -y. You walk in your body's coordinates, so walking on a wall city is
// the same as walking in town. Coordinates in town: metres, x runs east (right on the map), z runs south (down the
// page), y is up.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LOOKS, makeRig, pose, canvasTex, nameTag } from './cast3d.js';
import { SpriteBody, PHOTO_SHEETS } from './sprite3d.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildWorld as buildVilla, setWorld as setVillaWorld } from './villa.js';
import { buildAcademy, COL as ACADEMY_COL, CAM as ACADEMY_CAM, SPIN as ACADEMY_SPIN } from './academy.js';

const TAU = Math.PI * 2, V3 = THREE.Vector3, V2 = THREE.Vector2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (dt, k) => 1 - Math.exp(-dt * k);
const ease = k => k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);

// ---------------------------------------------------------------- scene, sky and light
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd6e6f2, 220, 1300);
const camera = new THREE.PerspectiveCamera(62, 1, .05, 2600);
{ const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .4; }

// Two light palettes. Normal everywhere, and the upside-down city's own: sea-green sky, peach horizon, amber sun.
const LIGHT = {
  normal: { sky: [0x4f8fd6, 0xa9d1f0, 0xf6e2c8], sun: 0xfff1dc, hemiTop: 0xdcebff, hemiLow: 0x8d7b62, fog: 0xd6e6f2 },
  upside: { sky: [0x16736f, 0x8fd9c4, 0xffcf9e], sun: 0xffc785, hemiTop: 0xc9fff0, hemiLow: 0x9b6a48, fog: 0xbfe6d8 },
};
for (const L of Object.values(LIGHT)) { L.sky = L.sky.map(c => new THREE.Color(c)); ['sun', 'hemiTop', 'hemiLow', 'fog'].forEach(k => { L[k] = new THREE.Color(L[k]); }); }
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: LIGHT.normal.sky[0].clone() }, mid: { value: LIGHT.normal.sky[1].clone() }, low: { value: LIGHT.normal.sky[2].clone() }, up: { value: new V3(0, 1, 0) } },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: 'uniform vec3 top, mid, low, up; varying vec3 vP; void main(){ float h = dot(normalize(vP), up); vec3 c = h > .12 ? mix(mid, top, smoothstep(.12,.7,h)) : mix(low, mid, smoothstep(-.05,.12,h)); gl_FragColor = vec4(c,1.); }',
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 16), skyMat); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
const hemi = new THREE.HemisphereLight(0xdcebff, 0x8d7b62, 1.45); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
const SUN_DIR = new V3(-30, 48, 38).normalize();
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
scene.add(sun, sun.target);

// ---------------------------------------------------------------- textures and materials
const T = {
  grass: canvasTex(256, 256, (g, w, h) => { const r = rng(11); g.fillStyle = '#76a453'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const c = r(); g.fillStyle = c > .6 ? 'rgba(140,190,90,.5)' : c > .3 ? 'rgba(80,125,55,.5)' : 'rgba(165,200,110,.35)'; g.fillRect(r() * w, r() * h, 1.5, 4); } }, true),
  rock: canvasTex(128, 128, (g, w, h) => { const r = rng(4); g.fillStyle = '#8b7d6b'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { const c = 100 + r() * 70 | 0; g.fillStyle = `rgba(${c},${c * .92 | 0},${c * .8 | 0},.5)`; g.fillRect(r() * w, r() * h, 3 + r() * 6, 2 + r() * 4); } }, true),
  paving: canvasTex(128, 128, (g) => { g.fillStyle = '#d9d3c6'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#b9b1a2'; g.lineWidth = 3; for (let i = 0; i <= 128; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } }, true),
  planks: canvasTex(128, 128, (g) => { for (let i = 0; i < 8; i++) { const c = 150 + (i * 37 % 40); g.fillStyle = `rgb(${c},${c * .74 | 0},${c * .5 | 0})`; g.fillRect(0, i * 16, 128, 15); g.fillStyle = 'rgba(50,30,15,.5)'; g.fillRect(0, i * 16 + 15, 128, 1); } }, true),
  checker: canvasTex(128, 128, (g) => { for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#141414' : '#f4f4f2'; g.fillRect(x * 32, y * 32, 32, 32); } }, true),
  wood: canvasTex(128, 128, (g) => { for (let i = 0; i < 8; i++) { const c = 170 + (i * 53 % 30); g.fillStyle = `rgb(${c},${c * .72 | 0},${c * .5 | 0})`; g.fillRect(0, i * 16, 128, 16); g.fillStyle = 'rgba(70,40,20,.3)'; g.fillRect(0, i * 16, 128, 1); } }, true),
};
function roadTex(vertical) {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#41444a'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#c9c4b8';
    if (vertical) { g.fillRect(0, 0, 8, 128); g.fillRect(120, 0, 8, 128); g.fillStyle = '#ecd57c'; g.fillRect(61, 0, 6, 64); }
    else { g.fillRect(0, 0, 128, 8); g.fillRect(0, 120, 128, 8); g.fillStyle = '#ecd57c'; g.fillRect(0, 61, 64, 6); }
  }, true);
}
// house walls: two floors of two windows; the windows glow a little at every hour
const FACADE = canvasTex(256, 256, (g) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
  [[30, 38], [160, 38], [30, 150], [160, 150]].forEach(([x, y]) => { g.fillStyle = '#e9e4da'; g.fillRect(x - 6, y - 6, 78, 76); g.fillStyle = '#5d7590'; g.fillRect(x, y, 66, 64); g.fillStyle = '#fff'; g.fillRect(x + 31, y, 4, 64); g.fillRect(x, y + 30, 66, 4); });
});
const FACADE_GLOW = canvasTex(256, 256, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#fff'; [[30, 38], [160, 38], [30, 150], [160, 150]].forEach(([x, y]) => g.fillRect(x, y, 66, 64)); });
const TOWER = canvasTex(128, 256, (g) => {
  const r = rng(9); g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 256);
  for (let y = 6; y < 256; y += 21) for (let x = 6; x < 128; x += 20) { g.fillStyle = r() > .75 ? '#9bb5cc' : '#6c88a6'; g.fillRect(x, y, 15, 15); }
});
const TOWER_GLOW = canvasTex(128, 256, (g) => { const r = rng(9); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 256); for (let y = 6; y < 256; y += 21) for (let x = 6; x < 128; x += 20) { g.fillStyle = r() > .75 ? '#fff' : '#222'; g.fillRect(x, y, 15, 15); } });

const mats = new Map();
function mat(color, o = {}) {
  const key = color + '|' + Object.entries(o).map(([k, v]) => k + ':' + (v && v.isTexture ? v.uuid : v)).join(',');
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: .7, metalness: .05, ...o }));
  return mats.get(key);
}
const houseMat = c => mat(c, { map: FACADE, emissive: 0xffd9a0, emissiveMap: FACADE_GLOW, emissiveIntensity: .28 });
const towerMat = c => mat(c, { map: TOWER, emissive: 0xffe8c0, emissiveMap: TOWER_GLOW, emissiveIntensity: .35, roughness: .4, metalness: .2 });
const GOLD = mat(0xd9ad52, { metalness: .85, roughness: .28, emissive: 0x6a4a10, emissiveIntensity: .25 });
const WHITE = mat(0xf6f4ef, { roughness: .45 });
const GLASS = mat(0x9fd3ec, { roughness: .08, metalness: .55, emissive: 0x23455a, emissiveIntensity: .35 });
const DARK = mat(0x1a1b1e, { roughness: .35, metalness: .3 });

// ---------------------------------------------------------------- bodies: every walkable place
const bodies = [], byId = {};
function makeBody(id, name, pos, quat, o = {}) {
  const group = new THREE.Group(); group.position.copy(pos); group.quaternion.copy(quat); (o.parent || scene).add(group); group.updateMatrixWorld(true);
  const b = { id, name, group, walk: [], boxes: [], plots: [], zones: [], palette: 'normal', kill: -60, spawn: { x: 0, z: 0, yaw: 0 }, ...o };
  bodies.push(b); byId[id] = b; return b;
}
const walk = (b, x0, x1, z0, z1, y = 0) => b.walk.push({ x0, x1, z0, z1, y });
const solid = (b, x0, x1, z0, z1, y0, y1, tag) => { const s = { x0, x1, z0, z1, y0, y1, tag }; b.boxes.push(s); return s; };
// a body's group may sit inside others (the room's faces are inside the house), so go by its world matrix
const _m4 = new THREE.Matrix4();
function toWorld(b, p, out = new V3()) { return out.copy(p).applyMatrix4(b.group.matrixWorld); }
function toLocal(b, w, out = new V3()) { return out.copy(w).applyMatrix4(_m4.copy(b.group.matrixWorld).invert()); }
const bodyQ = (b, out = new THREE.Quaternion()) => b.group.getWorldQuaternion(out);
const bodyP = (b, out = new V3()) => b.group.getWorldPosition(out);

// meshes: y is the bottom of the thing, not its middle
function box(parent, w, h, d, m, x, y, z, shadow = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = shadow; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function cyl(parent, rt, rb, h, m, x, y, z, seg = 24) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function sign(parent, text, color, x, y, z, scale = 1) {
  const s = nameTag(text, color); s.material.depthTest = true; s.material.fog = true; s.scale.set(4.4 * scale, 1.1 * scale, 1); s.position.set(x, y, z); parent.add(s); return s;
}

// ---------------------------------------------------------------- building kits
// A house: front door on +z. Gable roof or flat. Returns the group and how tall it is.
function makeHouse({ wall = '#f4efe6', roof = '#5b6470', door = '#4b3a2c', w = 8, d = 8, h = 5.4, flat = false }) {
  const g = new THREE.Group();
  box(g, w, h, d, houseMat(wall), 0, 0, 0);
  if (flat) { box(g, w + .6, .35, d + .6, mat(roof), 0, h, 0); box(g, w * .45, 1.6, d * .5, houseMat(wall), -w * .18, h + .35, -d * .1); }
  else {
    const s = new THREE.Shape([new V2(-(d + .8) / 2, 0), new V2((d + .8) / 2, 0), new V2(0, 2.4)]);
    const geo = new THREE.ExtrudeGeometry(s, { depth: w + .6, bevelEnabled: false }); geo.translate(0, 0, -(w + .6) / 2); geo.rotateY(Math.PI / 2);
    const r = new THREE.Mesh(geo, mat(roof, { roughness: .8 })); r.position.y = h; r.castShadow = true; g.add(r);
  }
  box(g, 1.3, 2.3, .14, mat(door), 0, 0, d / 2 + .02);
  box(g, 1.6, .06, 2.6, mat(0xd9d3c6, { map: T.paving }), 0, 0, d / 2 + 1.3, false);
  return { g, top: flat ? h + .35 : h + 1.4 };
}
// a lot on a body: put a house there and make it solid
function placeHouse(b, house, x, z, rot, w, d, top, tag) {
  house.position.set(x, 0, z); house.rotation.y = rot; b.group.add(house);
  const sw = Math.abs(Math.sin(rot)) > .5;
  const hw = (sw ? d : w) / 2, hd = (sw ? w : d) / 2;
  return solid(b, x - hw, x + hw, z - hd, z + hd, 0, top, tag);
}
function tower(b, x, z, w, d, h, color, crown) {
  box(b.group, w, h, d, towerMat(color), x, 0, z);
  box(b.group, w + .4, .5, d + .4, WHITE, x, h, z);
  if (crown) { cyl(b.group, w * .3, w * .38, 2.2, GLASS, x, h + .5, z); cyl(b.group, .12, .12, 5, GOLD, x, h + 2.7, z, 8); }
  solid(b, x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0, h + .5);
}

// ---------------------------------------------------------------- merging: thousands of little meshes into a few
// The house and the Academy are built from thousands of boxes. Drawn one by one that's slow on a phone, so the ones
// that never move are merged, one mesh per material. The originals stay where they were, on layer 1 (not drawn,
// but the camera's ray still bumps into them, and they keep their place for anything that looks them up).
const HIDDEN = 1;
function mergeStatic(root, skip = []) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), skipSet = new Set(skip), buckets = new Map();
  (function walk(o, shown) {
    if (skipSet.has(o)) return;
    shown = shown && o.visible;
    if (o.isMesh && shown && !Array.isArray(o.material) && !o.isInstancedMesh && !o.isSkinnedMesh) {
      const g = o.geometry, key = o.material.uuid + (g.index ? 'i' : 'n') + Object.keys(g.attributes).sort().join() + (o.castShadow ? 's' : '') + (o.receiveShadow ? 'r' : '');
      if (!buckets.has(key)) buckets.set(key, { m: o.material, cast: o.castShadow, recv: o.receiveShadow, list: [] });
      buckets.get(key).list.push(o);
    }
    o.children.forEach(c => walk(c, shown));
  })(root, true);
  const m = new THREE.Matrix4();
  buckets.forEach(b => {
    if (b.list.length < 2) return;
    const geos = b.list.map(o => { const g = o.geometry.clone(); g.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld)); for (const k of Object.keys(g.morphAttributes)) delete g.morphAttributes[k]; g.clearGroups(); return g; });
    const merged = mergeGeometries(geos, false); geos.forEach(g => g.dispose());
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, b.m); mesh.castShadow = b.cast; mesh.receiveShadow = b.recv; mesh.matrixAutoUpdate = false; root.add(mesh);
    b.list.forEach(o => o.layers.set(HIDDEN));
  });
}

// ---------------------------------------------------------------- Arduan's house: the real family house
// Built by villa.js exactly as on house.html, then trimmed to the house and its front garden (the street, the
// neighbours, the hedges and the far-off hills stay on house.html). Villa coordinates: the house fills x 0–16,
// z 0–15.5, front door on +z. VC is the middle of the trimmed lot: the house is placed on a plot by that point.
const VCLIP = { x0: -3, x1: 19.6, z0: -1.4, z1: 21.6 }, VC = { x: 8.3, z: 10.1 };
const ROOMA = { x0: 10.2, x1: 16, z0: 0, z1: 4.5, y0: 3.2, y1: 6.0 };   // Arduan's Room, upstairs by the stairs
const villa = new THREE.Group(), villaInner = new THREE.Group(); villaInner.position.set(-VC.x, 0, -VC.z); villa.add(villaInner);
const villaCol = [], villaCam = [];
(function buildArduanHouse() {
  setVillaWorld({ root: villaInner, col: villaCol, cam: villaCam }); buildVilla(false);
  // his own furniture goes (the town's floating furniture is his now); the walls, windows and doors stay
  const inRoomBox = c => c.x > 10.32 && c.x < 15.84 && c.z > .16 && c.z < 4.36 && c.y > ROOMA.y0 + .05 && c.y < ROOMA.y1 - .1;
  const keep = (c, size) => c.x > VCLIP.x0 && c.x < VCLIP.x1 && c.z > VCLIP.z0 && c.z < VCLIP.z1 && size.x < 40 && size.z < 40 && !inRoomBox(c);
  const bb = new THREE.Box3(), c = new V3(), sz = new V3();
  [...villaInner.children].forEach(o => {
    bb.setFromObject(o); if (bb.isEmpty()) { c.copy(o.position); sz.set(0, 0, 0); } else { bb.getCenter(c); bb.getSize(sz); }
    if (!keep(c, sz)) villaInner.remove(o);
  });
  const kept = villaCol.filter(b => keep(c.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (b.z0 + b.z1) / 2), sz.set(b.x1 - b.x0, 0, b.z1 - b.z0)));
  villaCol.length = 0; villaCol.push(...kept);
  for (let i = villaCam.length - 1; i >= 0; i--) if (!villaCam[i].parent) villaCam.splice(i, 1);
  box(villaInner, 2.6, .03, 2.8, mat(0xf2efe8, { roughness: .3 }), 8.6, 0, 20.2, false);
  const lamp = new THREE.PointLight(0xfff0d6, 7, 9, 1.5); lamp.position.set(13.1, 5.4, 2.3); villaInner.add(lamp);   // his room
  const hall = new THREE.PointLight(0xfff0d6, 6, 10, 1.5); hall.position.set(8.6, 2.6, 10); villaInner.add(hall);     // the hall
  mergeStatic(villaInner);
  const tag = nameTag("Arduan's house", '#7fd3ff'); tag.material.depthTest = true; tag.scale.set(6, 1.5, 1); tag.position.set(0, 10, 0); villa.add(tag);
})();

// ---------------------------------------------------------------- plots: free land for Arduan's house
const plots = [];
const plotMarkGeo = new THREE.RingGeometry(12.4, 13.2, 64); plotMarkGeo.rotateX(-Math.PI / 2);
const plotMarkMat = new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: .85, side: THREE.DoubleSide, fog: false });
function addPlot(b, x, z, rot, label) {
  const mark = new THREE.Group(); mark.position.set(x, .08, z); mark.visible = false; b.group.add(mark);
  mark.add(new THREE.Mesh(plotMarkGeo, plotMarkMat));
  const pad = new THREE.Mesh(new THREE.CircleGeometry(12.4, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: .16, fog: false })); mark.add(pad);
  const t = nameTag('Free plot', '#ffd36b'); t.material.depthTest = true; t.scale.set(6, 1.5, 1); t.position.y = 5; mark.add(t);
  const p = { id: b.id + ':' + b.plots.length, body: b, x, z, rot, label, mark, taken: false, solid: null };
  b.plots.push(p); plots.push(p); return p;
}

// ---------------------------------------------------------------- the town (up)
const RING_C = new V3(75, 280, 50), RING_R = 280;   // the gravity ring: every city faces this point
const town = makeBody('town', 'Celedonia', new V3(), new THREE.Quaternion(), { kill: -30 });
const ROADS = [];   // for the map
let ACADEMY = null;   // what buildAcademy hands back: its armillary and the floating things in the lab spin
const CAM_MESHES = [];   // walls the camera shouldn't go through (inside the house and the Academy)
let taytumAt = 150;
const TREES = [], LAMPS = [];
(function buildTown() {
  const G = town.group;
  // the land: a plateau over the sea
  const landGeo = new THREE.BoxGeometry(208, 14, 246);
  const gm = mat(0xffffff, { map: T.grass }); T.grass.repeat.set(26, 31);
  const rm = mat(0xffffff, { map: T.rock }); T.rock.repeat.set(20, 2);
  const land = new THREE.Mesh(landGeo, [rm, rm, gm, rm, rm, rm]); land.position.set(74, -7, 27); land.receiveShadow = true; G.add(land);
  walk(town, -30, 178, -96, 150);
  // the sea, far below, all round
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), mat(0x2d7fa8, { roughness: .15, metalness: .4, emissive: 0x0b3550, emissiveIntensity: .3 }));
  sea.position.y = -11; G.add(sea);

  // roads: four across (A to D, top to bottom on the map) and the west avenue
  const H = roadTex(false), Vt = roadTex(true);
  const road = (x0, x1, z0, z1, vertical) => {
    const t = (vertical ? Vt : H).clone(); t.needsUpdate = true; t.repeat.set(vertical ? 1 : (x1 - x0) / 10, vertical ? (z1 - z0) / 10 : 1);
    box(G, x1 - x0, .05, z1 - z0, new THREE.MeshStandardMaterial({ map: t, roughness: .9 }), (x0 + x1) / 2, 0, (z0 + z1) / 2, false);
    ROADS.push([x0, x1, z0, z1]);
  };
  road(-30, 178, -6, 4); road(-30, 178, 30, 40); road(-10, 178, 66, 76); road(-10, 178, 102, 112); road(-10, 0, 4, 102, true);

  // ---- the top street, north of road A
  // the High School is Celedonia Academy: the real one, built by academy.js. Its front doors face road A.
  { const A = new THREE.Group(), AT = { x: 20, y: .02, z: -26.6 }; A.position.set(AT.x, AT.y, AT.z); G.add(A);
    ACADEMY = buildAcademy(A, { town: true });
    ACADEMY_COL.forEach(b => solid(town, b.x0 + AT.x, b.x1 + AT.x, b.z0 + AT.z, b.z1 + AT.z, b.y0 + AT.y, b.y1 + AT.y));
    ACADEMY_CAM.forEach(m => CAM_MESHES.push(m));
    mergeStatic(A, [...ACADEMY_SPIN, ACADEMY.armillary, ...ACADEMY.labFloat.map(f => f.o)]);
    box(G, 8, .04, 6, mat(0xd9d3c6, { map: T.paving }), 20, 0, -5, false); }
  // the two buildings
  tower(town, 50, -24, 12, 30, 26, '#e7ecef', true); sign(G, 'Building', '#d8e6f2', 50, 29, -9, 1.1);
  tower(town, 65, -24, 12, 30, 32, '#dde6e4', false); sign(G, 'Building', '#d8e6f2', 65, 35, -9, 1.1);
  // Middle School
  box(G, 32, 9, 26, towerMat('#f4ece0'), 92, 0, -27); box(G, 33, .6, 27, WHITE, 92, 9, -27);
  box(G, 10, 3, 3, GLASS, 92, 0, -12.6);
  sign(G, 'Middle School', '#ffd36b', 92, 12, -14, 1.6); solid(town, 76, 108, -40, -14, 0, 9.6);
  buildCafe();
  // a narrow shop next to the café, windows stacked up its front, as on the map
  box(G, 5, 12, 20, towerMat('#ece7df'), 127.5, 0, -19); solid(town, 125, 130, -29, -9, 0, 12);
  // the ice skating rink: an oval of ice inside white boards, under a glass canopy on slim gold posts.
  // The ice is slippery: see ICE in the loop.
  { const o = new THREE.Group(); o.position.set(152, 0, -24); o.scale.set(1.35, 1, 1); G.add(o);
    const ice = new THREE.Mesh(new THREE.CircleGeometry(10.4, 64).rotateX(-Math.PI / 2), mat(0xe6f6ff, { roughness: .04, metalness: .25, emissive: 0x9fd8f0, emissiveIntensity: .25 }));
    ice.position.y = .08; ice.receiveShadow = true; o.add(ice);
    const marks = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.35, 48).rotateX(-Math.PI / 2), mat(0xd04a5a)); marks.position.y = .09; o.add(marks);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(.18, 20.6).rotateX(-Math.PI / 2), mat(0xd04a5a)); line.position.y = .09; o.add(line);
    const boards = new THREE.Mesh(new THREE.CylinderGeometry(10.6, 10.6, 1.1, 64, 1, true), mat(0xffffff, { side: THREE.DoubleSide, roughness: .4 })); boards.position.y = .55; o.add(boards);
    const cap = new THREE.Mesh(new THREE.TorusGeometry(10.6, .1, 6, 64), mat(0x3f7fb5)); cap.rotation.x = Math.PI / 2; cap.position.y = 1.1; o.add(cap);
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; cyl(o, .12, .12, 7, GOLD, Math.cos(a) * 11.6, 0, Math.sin(a) * 11.6, 8); }
    const roof = new THREE.Mesh(new THREE.SphereGeometry(12, 48, 12, 0, TAU, 0, Math.PI / 2), mat(0xcfe8f2, { transparent: true, opacity: .35, roughness: .05, metalness: .3, side: THREE.DoubleSide, depthWrite: false }));
    roof.position.y = 7; roof.scale.y = .3; o.add(roof);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(12, .18, 8, 64), GOLD); rim.rotation.x = Math.PI / 2; rim.position.y = 7; o.add(rim);
    sign(G, 'Ice Skating Rink', '#bfe9ff', 152, 12, -11, 1.4); }
  // the gap in the boards is the gate, on the street side


  // ---- the houses, row by row. Lots are 11 m wide; rows face their road.
  const WALLS = ['#f4efe6', '#e9dcc9', '#dfe8ee', '#f3e1d6', '#e5efe2', '#f6f1dc', '#d9e2e8', '#efe6da'];
  const ROOFS = ['#5b6470', '#8a5a44', '#3d4652', '#a8693f', '#6e7d6a', '#4a5560'];
  const named = {
    'b2n:150': { who: 'Taytum', color: '#4fe0d8', make: () => taytumHouse() },
    'b1s:72': { who: 'Daire', color: '#ffb48a', house: { wall: '#cfdcc6', roof: '#3f4a3c', door: '#2f3b2d' } },
    'b1n:140': { who: 'Ihro', color: '#ffd36b', house: { wall: '#ecd9b6', roof: '#7a4a32', door: '#5a3a26', flat: true } },
    'b2n:34': { who: 'Gunner', color: '#ff8f8f', house: { wall: '#b9c2cb', roof: '#2f3640', door: '#b0302a' } },
  };
  const free = new Set();
  const rows = [
    { key: 'b1n', z: 11, rot: Math.PI, x0: 28, x1: 172 }, { key: 'b1s', z: 23, rot: 0, x0: 28, x1: 172 },
    { key: 'b2n', z: 47, rot: Math.PI, x0: 28, x1: 172, skip: [[44, 79]] }, { key: 'b2s', z: 59, rot: 0, x0: 28, x1: 172, skip: [[44, 79]] },
    { key: 'b3n', z: 83, rot: Math.PI, x0: 6, x1: 172, skip: [[136, 173]] }, { key: 'b3s', z: 95, rot: 0, x0: 6, x1: 172, skip: [[96, 128], [136, 173]] },
    { key: 'b4n', z: 119, rot: Math.PI, x0: 6, x1: 130 },
  ];
  const r = rng(21);
  rows.forEach(row => {
    const xs = []; for (let x = row.x0 + 5.5; x <= row.x1 - 5.5; x += 11) xs.push(x);
    const pick = want => xs.reduce((a, x) => Math.abs(x - want) < Math.abs(a - want) ? x : a, xs[0]);
    const special = {}; Object.keys(named).forEach(k => { const [rk, xv] = k.split(':'); if (rk === row.key) special[pick(+xv)] = named[k]; });
    const frees = new Set(); free.forEach(k => { const [rk, xv] = k.split(':'); if (rk === row.key) frees.add(pick(+xv)); });
    xs.forEach(x => {
      if (row.skip && row.skip.some(([a, b]) => x > a && x < b)) return;
      const front = row.z + (row.rot ? -1 : 1) * 6;
      const n = special[x];
      if (frees.has(x)) { addPlot(town, x, row.z, row.rot, 'Celedonia, ' + streetName(row.z)); return; }
      let made;
      if (n && n.make) { made = n.make(); taytumAt = x; }
      else made = makeHouse(n && n.house ? n.house : { wall: WALLS[r() * WALLS.length | 0], roof: ROOFS[r() * ROOFS.length | 0], flat: r() < .3, h: 5 + r() * 1.2 });
      placeHouse(town, made.g, x, row.z, row.rot, made.w || 8, made.d || 8, made.top);
      if (n) { sign(G, n.who + "'s house", n.color, x, made.top + 2.2, row.z); town.zones.push({ x0: x - 6, x1: x + 6, z0: row.z - 7, z1: row.z + 7, name: n.who + "'s house" }); }
      // a tree between this lot and the next, at the kerb
      if (r() < .7) TREES.push([x + 5.5, front, r()]);
    });
  });
  // the big lots: Arduan's, facing third road, and a free one at the east end of third street
  { const p = addPlot(town, 61.5, 53, 0, "Arduan's lot, Celedonia"); p.home = true; }
  addPlot(town, 155, 89, Math.PI, 'Celedonia, third street');
  // the park at the west end of the first two blocks, with a pond
  for (let i = 0; i < 26; i++) TREES.push([4 + r() * 20, 6 + r() * 58, r()]);
  { const pond = new THREE.Mesh(new THREE.CircleGeometry(5, 40).rotateX(-Math.PI / 2), mat(0x5fa8c8, { roughness: .1, metalness: .3 })); pond.position.set(14, .06, 35); pond.scale.set(1.4, 1, 1); G.add(pond); }
  // lawn trees along the bottom and in the gaps
  for (let i = 0; i < 18; i++) TREES.push([8 + r() * 120, 128 + r() * 18, r()]);
  // the tennis courts: two courts, nets and a low fence
  { const cx = 112, cz = 95;
    box(G, 30, .06, 13, mat(0x6f9a7c, { roughness: .9 }), cx, 0, cz, false);
    [-7, 7].forEach(dx => {
      box(G, 11, .07, 10, mat(0x3f7fb5, { roughness: .85 }), cx + dx, 0, cz, false);
      const lines = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(10, .01, 9)), new THREE.LineBasicMaterial({ color: 0xffffff })); lines.position.set(cx + dx, .1, cz); G.add(lines);
      box(G, .05, 1, 9.6, mat(0xf0f0f0, { transparent: true, opacity: .7 }), cx + dx, 0, cz, false);
    });
    const fence = mat(0x2c3a32, { transparent: true, opacity: .45 });
    box(G, 30, 2.2, .06, fence, cx, 0, cz - 6.5, false); box(G, 30, 2.2, .06, fence, cx, 0, cz + 6.5, false);
    box(G, .06, 2.2, 13, fence, cx - 15, 0, cz, false); box(G, .06, 2.2, 13, fence, cx + 15, 0, cz, false);
    sign(G, 'Tennis Courts', '#bff0c8', cx, 4.2, cz);
    town.zones.push({ x0: cx - 15, x1: cx + 15, z0: cz - 7, z1: cz + 7, name: 'The tennis courts' }); }
  buildMansion();
  buildBoardwalk();
  // streetlamps along every road
  [[-1, 178, -6], [-1, 178, 4], [-1, 178, 30], [-1, 178, 40], [-1, 178, 66], [-1, 178, 76], [-1, 178, 102], [-1, 178, 112]].forEach(([x0, x1, z]) => { for (let x = x0 + 8; x < x1; x += 22) LAMPS.push([x, z]); });
  plantTrees(town, TREES); plantLamps(town, LAMPS);

  town.zones.push(
    { x0: -2, x1: 34, z0: -84, z1: -6, name: 'Celedonia Academy' }, { x0: 42, x1: 72, z0: -42, z1: -6, name: 'The top street' },
    { x0: 76, x1: 108, z0: -42, z1: -6, name: 'The Middle School' }, { x0: 111, x1: 125, z0: -31, z1: -6, name: 'The café' },
    { x0: 136, x1: 170, z0: -40, z1: -6, name: 'The ice skating rink' }, { x0: 2, x1: 26, z0: 4, z1: 66, name: 'The park' },
    { x0: 134, x1: 178, z0: 112, z1: 150, name: "Lilith and Brayden's mansion" },
    { x0: -30, x1: -10, z0: 4, z1: 30, name: "Mr. Walker's apartments" }, { x0: -36, x1: -30, z0: -90, z1: 146, name: 'The boardwalk along the cliff' },
  );
  town.spawn = { x: 60, z: 69, yaw: 0 };
})();
function streetName(z) { return z < 30 ? 'first street' : z < 66 ? 'second street' : z < 102 ? 'third street' : 'fourth street'; }

function plantTrees(b, list) {
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.16, .24, 2.4, 7).translate(0, 1.2, 0), mat(0x6a4a32), list.length);
  const leaves = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.7, 1).translate(0, 3.4, 0), mat(0xffffff, { roughness: .85 }), list.length);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  list.forEach(([x, z, k], i) => {
    const s = .8 + k * .6; m.makeScale(s, s, s).setPosition(x, 0, z); trunk.setMatrixAt(i, m); leaves.setMatrixAt(i, m);
    leaves.setColorAt(i, c.setHSL(.24 + k * .1, .45, .34 + k * .1));
  });
  trunk.castShadow = leaves.castShadow = true; leaves.receiveShadow = true; b.group.add(trunk, leaves);
}
function plantLamps(b, list) {
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .1, 4.2, 6).translate(0, 2.1, 0), DARK, list.length);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(.26, 10, 8).translate(0, 4.3, 0), mat(0xfff2cc, { emissive: 0xffd88a, emissiveIntensity: 1.6 }), list.length);
  const m = new THREE.Matrix4(); list.forEach(([x, z], i) => { m.makeTranslation(x, 0, z); pole.setMatrixAt(i, m); head.setMatrixAt(i, m); });
  b.group.add(pole, head);
}

// ---- the café: black and white outside, futuristic; sophisticated inside, two chairs and a table by the front window
function buildCafe() {
  const G = town.group, x0 = 111, x1 = 124, z0 = -30, z1 = -8, H = 4.2, t = .3, cx = (x0 + x1) / 2;
  const black = mat(0x111214, { roughness: .3, metalness: .4 }), white = mat(0xf7f6f2, { roughness: .35 });
  // floor and walls (hollow, so you can walk in)
  box(G, x1 - x0, .06, z1 - z0, mat(0xffffff, { map: T.checker }), cx, 0, (z0 + z1) / 2, false); T.checker.repeat.set(3, 5);
  box(G, x1 - x0, H, t, white, cx, 0, z0 + t / 2); solid(town, x0, x1, z0, z0 + t, 0, H);
  box(G, t, H, z1 - z0, black, x0 + t / 2, 0, (z0 + z1) / 2); solid(town, x0, x0 + t, z0, z1, 0, H);
  box(G, t, H, z1 - z0, black, x1 - t / 2, 0, (z0 + z1) / 2); solid(town, x1 - t, x1, z0, z1, 0, H);
  // the front: a big window on the left, the door, then a black panel
  box(G, 6.6, H - .6, .08, mat(0xcfe8f2, { transparent: true, opacity: .32, roughness: .05, metalness: .3 }), x0 + 3.6, .3, z1 - .1, false);
  box(G, 6.8, .3, .3, black, x0 + 3.6, 0, z1 - .15); box(G, 6.8, .3, .3, black, x0 + 3.6, H - .3, z1 - .15);
  solid(town, x0, x0 + 6.9, z1 - .3, z1, 0, H);
  box(G, x1 - (x0 + 9.2), H, t, black, (x0 + 9.2 + x1) / 2, 0, z1 - t / 2); solid(town, x0 + 9.2, x1, z1 - t, z1, 0, H);
  box(G, 2.3, .5, t, black, x0 + 8.05, H - .5, z1 - t / 2);
  // the upper floors: white with black fins, and a curved black awning over the front
  box(G, x1 - x0, 5.4, z1 - z0, white, cx, H, (z0 + z1) / 2); solid(town, x0, x1, z0, z1, H, H + 5.4);
  for (let x = x0 + .8; x < x1; x += 1.6) box(G, .22, 5.4, .3, black, x, H, z1 + .1);
  const awn = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, x1 - x0 + .4, 24, 1, true, 0, Math.PI), black);
  awn.rotation.z = Math.PI / 2; awn.position.set(cx, H, z1 + .2); awn.material.side = THREE.DoubleSide; G.add(awn);
  sign(G, 'Café', '#ffffff', cx, H + 6.6, z1 + .4, 1.2);
  // inside: the table and two chairs by the window, a counter and the pastry case at the back
  const tbl = new THREE.Group(); tbl.position.set(x0 + 3.4, 0, z1 - 1.7); G.add(tbl);
  cyl(tbl, .55, .55, .05, white, 0, .74, 0, 28); cyl(tbl, .05, .05, .74, black, 0, 0, 0, 8); cyl(tbl, .3, .3, .04, black, 0, 0, 0, 16);
  [-1, 1].forEach(sd => {
    const ch = new THREE.Group(); ch.position.set(sd * 1, 0, 0); ch.rotation.y = sd * Math.PI / 2; tbl.add(ch);
    box(ch, .5, .06, .5, black, 0, .46, 0); box(ch, .5, .55, .06, black, 0, .5, .23);
    [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]].forEach(([a, b]) => box(ch, .04, .46, .04, GOLD, a, 0, b));
  });
  // the inside is lined in cream with a gold rail, so it feels sophisticated rather than dark
  const cream = mat(0xf3ede2, { roughness: .5 });
  box(G, .06, H - .1, z1 - z0 - .8, cream, x0 + t + .04, 0, (z0 + z1) / 2 - .2, false); box(G, .06, H - .1, z1 - z0 - .8, cream, x1 - t - .04, 0, (z0 + z1) / 2 - .2, false);
  box(G, x1 - x0 - .7, H - .1, .06, cream, cx, 0, z0 + t + .04, false);
  [x0 + t + .08, x1 - t - .08].forEach(x => box(G, .05, .06, z1 - z0 - .8, GOLD, x, 1.1, (z0 + z1) / 2 - .2, false));
  box(G, x1 - x0 - .1, .05, z1 - z0 - .1, mat(0xf8f5ee), cx, H - .06, (z0 + z1) / 2, false);
  box(G, 9, 1.1, 1, black, cx, 0, z0 + 3); box(G, 9.2, .08, 1.2, mat(0xf2f0ea, { roughness: .15, metalness: .2 }), cx, 1.1, z0 + 3);
  box(G, 4, .7, .9, mat(0xe8f4f8, { transparent: true, opacity: .4 }), cx - 2, 1.18, z0 + 3);
  ['#f2c79b', '#e9a3a8', '#d8b27a', '#fff0d0'].forEach((c, i) => { const p = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), mat(c)); p.scale.y = .6; p.position.set(cx - 3.4 + i * .9, 1.32, z0 + 3); G.add(p); });
  solid(town, cx - 4.5, cx + 4.5, z0 + 2.5, z0 + 3.5, 0, 1.2);
  const lamp = new THREE.PointLight(0xffe2bd, 30, 14, 1.6); lamp.position.set(cx, 3.6, (z0 + z1) / 2); G.add(lamp);
  [-6, 0, 6].forEach(dz => { const pend = new THREE.Mesh(new THREE.SphereGeometry(.22, 12, 8), mat(0xfff4d8, { emissive: 0xffdc9a, emissiveIntensity: 2 })); pend.position.set(cx, 3.4, (z0 + z1) / 2 + dz); G.add(pend); });
}

// ---- Taytum's house: aqua-themed, but more navy blue
function taytumHouse() {
  const g = new THREE.Group(), navy = houseMat('#2a4f8c'), aqua = mat(0x4fe0d8, { emissive: 0x1aa59e, emissiveIntensity: .55, roughness: .3 });
  box(g, 9, 5.6, 8.4, navy, 0, 0, 0);
  box(g, 9.6, .4, 9, mat(0x172f57), 0, 5.6, 0);
  box(g, 5, 2, 5, navy, -1.4, 6, -.8); box(g, 5.4, .3, 5.4, aqua, -1.4, 8, -.8);
  [1.2, 3.9].forEach(y => box(g, 9.12, .14, 8.52, aqua, 0, y, 0));
  box(g, 1.4, 2.4, .14, aqua, 0, 0, 4.24);
  box(g, 1.7, .06, 2.6, mat(0xd9d3c6, { map: T.paving }), 0, 0, 5.5, false);
  return { g, w: 9, d: 8.4, top: 8.3 };
}

// ---- Lilith and Brayden's mansion: three stories, elegant light blue, gold and white, organic futuristic shapes
function blob(rx, rz, seed, n = 9) {
  const r = rng(seed), pts = [];
  for (let i = 0; i < n; i++) { const a = i / n * TAU, k = .86 + r() * .2; pts.push(new V2(Math.cos(a) * rx * k, Math.sin(a) * rz * k)); }
  const s = new THREE.Shape(); s.moveTo(pts[0].x, pts[0].y);
  const curve = new THREE.SplineCurve([...pts, pts[0]]); s.setFromPoints(curve.getPoints(80));
  return s;
}
function slabOf(shape, h, m, y) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelThickness: Math.min(.3, h * .3), bevelSize: .3, bevelSegments: 3, curveSegments: 40 });
  geo.rotateX(-Math.PI / 2); const mesh = new THREE.Mesh(geo, m); mesh.position.y = y; mesh.castShadow = mesh.receiveShadow = true; return mesh;
}
function buildMansion() {
  const G = new THREE.Group(), cx = 156, cz = 131; G.position.set(cx, 0, cz); town.group.add(G);
  const blue = mat(0xa9d8f0, { roughness: .12, metalness: .4, emissive: 0x3a6f8c, emissiveIntensity: .3 });
  const floors = [[16, 13, 0, 0, 4.2, 3], [12.8, 10.4, 1.2, -.8, 3.8, 5], [9, 7.4, -.8, -1.8, 3.6, 8]];
  let y = 0;
  floors.forEach(([rx, rz, ox, oz, h, seed], i) => {
    const wall = slabOf(blob(rx * .9, rz * .9, seed), h, blue, y); wall.position.x = ox; wall.position.z = oz; G.add(wall);
    const plate = slabOf(blob(rx, rz, seed), .5, WHITE, y + h); plate.position.x = ox; plate.position.z = oz; G.add(plate);
    const rim = slabOf(blob(rx * 1.01, rz * 1.01, seed), .12, GOLD, y + h + .5); rim.position.x = ox; rim.position.z = oz; G.add(rim);
    solid(town, cx + ox - rx * .72, cx + ox + rx * .72, cz + oz - rz * .72, cz + oz + rz * .72, 0, y + h + .6);
    y += h + .6;
    if (i === 2) {
      const crown = new THREE.Mesh(new THREE.TorusGeometry(3.4, .22, 12, 48), GOLD); crown.rotation.x = Math.PI / 2; crown.position.set(ox, y + 1.6, oz); G.add(crown);
      [0, 1, 2, 3].forEach(k => { const a = k / 4 * TAU; const s = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, 1.6, 8), GOLD); s.position.set(ox + Math.cos(a) * 3.4, y + .8, oz + Math.sin(a) * 3.4); G.add(s); });
    }
  });
  // the gold arch at the front door (north, toward the road), a reflecting pool, and lamps
  const arch = new THREE.Mesh(new THREE.TorusGeometry(2.4, .3, 12, 40, Math.PI), GOLD); arch.position.set(0, 0, -12.4); G.add(arch);
  box(G, 3, 3.2, .2, mat(0xffffff, { emissive: 0xffe7b0, emissiveIntensity: .6 }), 0, 0, -11.8, false);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(4, 40).rotateX(-Math.PI / 2), mat(0x8fd6ef, { roughness: .05, metalness: .5, emissive: 0x2a7090, emissiveIntensity: .4 }));
  pool.scale.set(1.7, 1, .6); pool.position.set(0, .08, -15.5); G.add(pool);
  [-7, 7].forEach(x => { cyl(G, .12, .16, 3.4, GOLD, x, 0, -14, 10); const l = new THREE.Mesh(new THREE.SphereGeometry(.35, 14, 10), mat(0xfff4d6, { emissive: 0xffd890, emissiveIntensity: 2 })); l.position.set(x, 3.6, -14); G.add(l); });
  box(G, 40, .05, 36, mat(0xeef3f4, { map: T.paving }), 0, 0, 0, false);
  sign(town.group, "Lilith and Brayden's mansion", '#b8e6ff', cx, 19, cz - 6, 1.6);
}

// ---- Mr. Walker's apartment building (blue and white), on the land at the west end of road B, and the boardwalk
// that runs along the top of the cliff beside it, over the sea
function buildBoardwalk() {
  const G = town.group;
  const along = T.planks.clone(); along.needsUpdate = true; along.repeat.set(1, 60); along.rotation = Math.PI / 2;
  box(G, 5.5, .3, 236, mat(0xffffff, { map: along }), -32.75, -.3, 28);
  walk(town, -35.5, -30, -90, 146);
  const rail = mat(0xf2f0ea);
  box(G, .1, .1, 236, rail, -35.4, 1, 28); solid(town, -35.6, -35.3, -90, 146, 0, 1.05);
  [[-90, -89.8], [145.8, 146]].forEach(([z0, z1]) => solid(town, -35.6, -30, z0, z1, 0, 1.05));
  for (let z = -88; z <= 144; z += 4) box(G, .1, 1, .1, rail, -35.4, 0, z);
  for (let z = -86; z <= 142; z += 12) cyl(G, .25, .25, 11, mat(0x6e5640), -34.8, -11.3, z, 8);
  for (let z = -80; z <= 140; z += 22) LAMPS.push([-35, z]);
  const A = new THREE.Group(); A.position.set(-21, 0, 17); G.add(A);
  const blueGlass = mat(0x3c7fc4, { roughness: .1, metalness: .5, emissive: 0x15385e, emissiveIntensity: .4 });
  let y = 0;
  for (let f = 0; f < 5; f++) {
    box(A, 16, .7, 21, WHITE, 0, y, 0); y += .7;
    box(A, 15.2, 2.8, 20.2, blueGlass, 0, y, 0);
    box(A, 1.8, .14, 20, WHITE, 8.8, y, 0); box(A, .1, 1, 20, mat(0xffffff, { transparent: true, opacity: .5 }), 9.6, y + .14, 0, false);
    y += 2.8;
  }
  box(A, 17, .8, 22, WHITE, 0, y, 0);
  box(A, 3, 2.6, .2, mat(0xffffff, { emissive: 0xffeed0, emissiveIntensity: .6 }), 0, .7, 10.2, false);   // the front door, onto road B
  box(A, 5, .06, 3, mat(0xd9d3c6, { map: T.paving }), 0, 0, 11.6, false);
  sign(G, "Mr. Walker's apartments", '#9fd0ff', -21, y + 3, 17, 1.5);
  solid(town, -29, -13, 6.5, 27.5, 0, y + .8);
}

// ---------------------------------------------------------------- the gravity cities (her second page)
// Up is the town. The others hang round one big ring, each one's ground facing its middle.
const CITY_DEFS = [
  { id: 'upside', name: 'The Upside-Down City', phi: Math.PI, palette: 'upside', note: 'gravity pulls up' },
  { id: 'left', name: 'Left City', phi: -Math.PI / 2, note: 'gravity pulls left' },
  { id: 'right', name: 'Right City', phi: Math.PI / 2, note: 'gravity pulls right' },
  { id: 'diagL', name: 'Left Diagonal City', phi: -Math.PI / 4, note: 'gravity pulls down and left' },
  { id: 'diagLopp', name: "Left Diagonal's Opposite", phi: 3 * Math.PI / 4, note: 'gravity pulls up and right' },
  { id: 'diagR', name: 'Right Diagonal City', phi: Math.PI / 4, note: 'gravity pulls down and right' },
  { id: 'diagRopp', name: "Right Diagonal's Opposite", phi: -3 * Math.PI / 4, note: 'gravity pulls up and left' },
];
const UPSIDE_COLORS = { walls: ['#f08a76', '#8fdcc2', '#fff0d6', '#f6b98e', '#bfe9dc'], roofs: ['#c77d4f', '#2f8f8a', '#9e5a3c'], tower: ['#fde3c8', '#c8f0e2', '#f7c3b0'] };
const NORMAL_COLORS = { walls: ['#f4efe6', '#dfe8ee', '#e9dcc9', '#d7e4d5', '#f3e1d6'], roofs: ['#5b6470', '#8a5a44', '#3d4652'], tower: ['#e7ecef', '#f1efe9', '#dde6e4'] };
CITY_DEFS.forEach((d, i) => {
  const up = new V3(-Math.sin(d.phi), Math.cos(d.phi), 0);
  const pos = RING_C.clone().addScaledVector(up, -RING_R);
  const q = new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), d.phi);
  const b = makeBody(d.id, d.name, pos, q, { palette: d.palette || 'normal', kill: -45, note: d.note, city: true });
  const C = d.palette === 'upside' ? UPSIDE_COLORS : NORMAL_COLORS, r = rng(100 + i * 17), G = b.group;
  // the platform, a rim of light, and rock hanging off its underside
  const top = mat(d.palette === 'upside' ? 0x9ad8b8 : 0xffffff, d.palette === 'upside' ? { roughness: .8 } : { map: T.grass });
  const base = new THREE.Mesh(new RoundedBoxGeometry(80, 4, 80, 2, 1.5), top); base.position.y = -2; base.receiveShadow = true; G.add(base);
  const under = new THREE.Mesh(new THREE.ConeGeometry(42, 46, 7), mat(d.palette === 'upside' ? 0xb07a5a : 0x8b7d6b, { map: T.rock, flatShading: true })); under.rotation.x = Math.PI; under.position.y = -27; G.add(under);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(56, .4, 6, 4), mat(0xffffff, { emissive: d.palette === 'upside' ? 0xffb98a : 0xbfe0ff, emissiveIntensity: 1.4 }));
  edge.rotation.set(Math.PI / 2, 0, Math.PI / 4); edge.position.y = .05; G.add(edge);
  walk(b, -40, 40, -40, 40);
  // a cross of paved streets, a plaza with the city's name in the middle
  box(G, 16, .05, 16, mat(0xd9d3c6, { map: T.paving }), 0, 0, 0, false);
  cyl(G, 3, 3.4, .8, WHITE, 0, 0, 0); cyl(G, .5, .6, 4, d.palette === 'upside' ? mat(0xf08a76) : GOLD, 0, .8, 0, 16);
  sign(G, d.name, d.palette === 'upside' ? '#ffcf9e' : '#ffd36b', 0, 7.5, 0, 1.6);
  // a 3 by 3 grid of 24 m blocks round the plaza: buildings, and three free plots
  const cells = []; [-24, 0, 24].forEach(x => [-24, 0, 24].forEach(z => { if (x || z) cells.push([x, z]); }));
  const freeCells = new Set(); while (freeCells.size < 3) freeCells.add(r() * cells.length | 0);
  cells.forEach(([x, z], k) => {
    const rot = Math.abs(x) >= Math.abs(z) ? (x > 0 ? -Math.PI / 2 : Math.PI / 2) : (z > 0 ? Math.PI : 0);   // face the plaza
    if (freeCells.has(k)) { addPlot(b, x, z, rot, d.name); return; }
    if (r() < .45) tower(b, x, z, 10 + r() * 6, 10 + r() * 6, 14 + r() * 26, C.tower[r() * C.tower.length | 0], r() < .5);
    else { const h = makeHouse({ wall: C.walls[r() * C.walls.length | 0], roof: C.roofs[r() * C.roofs.length | 0], flat: r() < .4 }); placeHouse(b, h.g, x, z, rot, 8, 8, h.top); }
  });
  const trees = []; for (let k = 0; k < 16; k++) { const a = r() * TAU, rr = 33 + r() * 5; trees.push([Math.cos(a) * rr, Math.sin(a) * rr, r()]); }
  plantTrees(b, trees);
  b.spawn = { x: 0, z: 8, yaw: 0 };
});

// floating plots of land over the town: some the right way up, some upside down
const ISLANDS = [
  { id: 'isl1', name: 'Floating plot over the park', pos: new V3(14, 38, 50), flip: false },
  { id: 'isl2', name: 'Floating plot over the café', pos: new V3(124, 40, 18), flip: false },
  { id: 'isl3', name: 'Upside-down plot over first street', pos: new V3(80, 68, 18), flip: true },
  { id: 'isl4', name: 'Upside-down plot over the tennis courts', pos: new V3(118, 62, 100), flip: true },
];
ISLANDS.forEach((d, i) => {
  const q = new THREE.Quaternion(); if (d.flip) q.setFromAxisAngle(new V3(0, 0, 1), Math.PI);
  const b = makeBody(d.id, d.name, d.pos, q, { kill: -35, palette: 'normal', island: true });
  const G = b.group;
  cyl(G, 22, 21, 2, mat(0xffffff, { map: T.grass }), 0, -2, 0, 56);
  const rock = new THREE.Mesh(new THREE.ConeGeometry(21, 26, 9), mat(0x8b7d6b, { map: T.rock, flatShading: true })); rock.rotation.x = Math.PI; rock.position.y = -15; G.add(rock);
  walk(b, -15.5, 15.5, -15.5, 15.5);
  const r = rng(300 + i); for (let k = 0; k < 10; k++) { const a = r() * TAU, rr = 18 + r() * 3; const f = new THREE.Mesh(new THREE.SphereGeometry(.25, 6, 5), mat(['#ffd36b', '#ff9fb0', '#ffffff', '#b8e6ff'][k % 4])); f.position.set(Math.cos(a) * rr, .2, Math.sin(a) * rr); G.add(f); }
  addPlot(b, 0, -2.5, 0, d.name);
  b.spawn = { x: 0, z: 13, yaw: 0 };
});

// ---------------------------------------------------------------- moving Arduan's house
const SAVE_KEY = 'gravity-town';
const save = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; } })();
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode: no saving */ } };
let homePlot = null;
const UP = new V3(0, 1, 0);
// villa coordinates ⇄ the coordinates of the body the house stands on
function villaToBody(v, out = new V3()) { return out.set(v.x - VC.x, v.y, v.z - VC.z).applyAxisAngle(UP, homePlot.rot).add(new V3(homePlot.x, 0, homePlot.z)); }
function bodyToVilla(p, out = new V3()) { return out.set(p.x - homePlot.x, p.y, p.z - homePlot.z).applyAxisAngle(UP, -homePlot.rot).add(new V3(VC.x, 0, VC.z)); }
function moveHouseTo(p) {
  if (homePlot) { homePlot.taken = false; const bx = homePlot.body.boxes; homePlot.body.boxes = bx.filter(s => !homePlot.solids.includes(s)); homePlot.solids = null; }
  homePlot = p; p.taken = true;
  villa.position.set(p.x, 0, p.z); villa.rotation.y = p.rot; p.body.group.add(villa); villa.updateMatrixWorld(true);
  // the house's own walls, floors and stairs, turned to face the plot's road
  const a = new V3(), c = new V3();
  p.solids = villaCol.map(b => {
    villaToBody(a.set(b.x0, b.y0, b.z0), a); villaToBody(c.set(b.x1, b.y1, b.z1), c);
    return solid(p.body, Math.min(a.x, c.x), Math.max(a.x, c.x), Math.min(a.z, c.z), Math.max(a.z, c.z), b.y0, b.y1, 'arduan');
  });
  save.plot = p.id; persist(); refreshPlots();
}
function doorOf() { // where to stand to go in: in the house's body's coordinates
  const d = villaToBody(new V3(8.6, 0, 19.6));
  return { body: homePlot.body, x: d.x, z: d.z, yaw: homePlot.rot };
}
let moving = false;
function refreshPlots() { plots.forEach(p => { p.mark.visible = moving && !p.taken; }); }
moveHouseTo(plots.find(p => p.id === save.plot) || plots.find(p => p.home));

// ---------------------------------------------------------------- Arduan's room: furniture on every surface
// His real bedroom, upstairs in the house. Each of its six surfaces is a body of its own, so any of them can be
// your floor: the floor itself is just the house. Furniture sits on a surface, in that surface's coordinates:
// { t: type, f: face, x, z, yaw }.
const RIN = { x0: 10.26, x1: 15.9, z0: .1, z1: 4.44, y0: ROOMA.y0, y1: ROOMA.y1 };   // inside the walls
const RC = new V3((RIN.x0 + RIN.x1) / 2, (RIN.y0 + RIN.y1) / 2, (RIN.z0 + RIN.z1) / 2);
const RH = new V3((RIN.x1 - RIN.x0) / 2, (RIN.y1 - RIN.y0) / 2, (RIN.z1 - RIN.z0) / 2);
const FACE_N = [new V3(0, 1, 0), new V3(0, -1, 0), new V3(1, 0, 0), new V3(-1, 0, 0), new V3(0, 0, 1), new V3(0, 0, -1)];
const FACE_NAME = ['the floor', 'the ceiling', 'the door wall', 'the balcony wall', 'the window wall', 'the back wall'];
const absDot = (v, h) => Math.abs(v.x) * h.x + Math.abs(v.y) * h.y + Math.abs(v.z) * h.z;
const roomFaces = FACE_N.map((n, i) => {
  let q = new THREE.Quaternion().setFromUnitVectors(UP, n);
  if (i === 1) q = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), Math.PI);
  const pos = RC.clone().sub(new V3(n.x * RH.x, n.y * RH.y, n.z * RH.z));
  const b = makeBody('room' + i, "Arduan's room", pos, q, { room: true, face: i, kill: -99, parent: villaInner });
  b.ext = { x: absDot(new V3(1, 0, 0).applyQuaternion(q), RH), z: absDot(new V3(0, 0, 1).applyQuaternion(q), RH), h: 2 * absDot(n, RH) };
  walk(b, -b.ext.x + .3, b.ext.x - .3, -b.ext.z + .3, b.ext.z - .3);
  return b;
});
const roomSurfaces = [];
(function buildRoom() {
  // invisible sheets over his walls, floor and ceiling, for clicking on (furniture goes where you click)
  const sheet = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  roomFaces.forEach((b, i) => {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(b.ext.x * 2, b.ext.z * 2).rotateX(-Math.PI / 2), sheet); pl.position.y = .005; pl.userData.face = i;
    b.group.add(pl); roomSurfaces.push(pl);
  });
})();
const FURN = {
  bed: { name: 'Bed', make(g) { box(g, 2.2, .45, 1.5, mat(0xf2efe8), 0, 0, 0); box(g, 2.1, .25, 1.4, WHITE, 0, .45, 0); box(g, 1.3, .1, 1.42, mat(0xa7b79a), .35, .7, 0); box(g, .45, .2, .9, mat(0xffffff), -.75, .7, 0); box(g, .12, 1.1, 1.5, mat(0x6f8466), -1.1, 0, 0); } },
  desk: { name: 'Desk', make(g) { box(g, 1.7, .08, .8, mat(0xf2efe8), 0, .74, 0); [[-.8, -.35], [.8, -.35], [-.8, .35], [.8, .35]].forEach(([x, z]) => box(g, .06, .74, .06, GOLD, x, 0, z)); box(g, .7, .45, .05, DARK, 0, .82, -.3); box(g, .66, .4, .02, mat(0x7fd3ff, { emissive: 0x2a8fc0, emissiveIntensity: .8 }), 0, .845, -.27, false); } },
  chair: { name: 'Chair', make(g) { box(g, .55, .07, .55, mat(0xa7b79a), 0, .46, 0); box(g, .55, .6, .07, mat(0xa7b79a), 0, .5, .25); [[-.24, -.24], [.24, -.24], [-.24, .24], [.24, .24]].forEach(([x, z]) => box(g, .05, .46, .05, GOLD, x, 0, z)); } },
  lamp: { name: 'Lamp', make(g) { cyl(g, .22, .26, .06, DARK, 0, 0, 0, 16); cyl(g, .03, .03, 1.3, GOLD, 0, .06, 0, 8); cyl(g, .18, .32, .38, mat(0xfff4d8, { emissive: 0xffd890, emissiveIntensity: 1.4 }), 0, 1.3, 0, 16); } },
  plant: { name: 'Plant', make(g) { cyl(g, .26, .2, .45, mat(0xe9dcc9), 0, 0, 0, 14); const l = new THREE.Mesh(new THREE.IcosahedronGeometry(.48, 1), mat(0x5f9a4c, { flatShading: true })); l.position.y = .85; l.scale.y = 1.3; g.add(l); } },
  shelf: { name: 'Bookshelf', make(g) { box(g, 1.4, 1.9, .4, mat(0xf2efe8), 0, 0, 0); const r = rng(4); for (let s = 0; s < 4; s++) for (let k = 0; k < 6; k++) box(g, .16, .34, .3, mat(['#c8201c', '#3f5d8a', '#ffd36b', '#6cc3c9', '#3d4a35'][r() * 5 | 0]), -.5 + k * .2, .1 + s * .46, .02, false); } },
  rug: { name: 'Rug', make(g) { const m = new THREE.Mesh(new THREE.CircleGeometry(1.3, 40).rotateX(-Math.PI / 2), mat(0xc9d6bf, { roughness: 1 })); m.position.y = .02; g.add(m); const m2 = new THREE.Mesh(new THREE.RingGeometry(.9, 1.05, 40).rotateX(-Math.PI / 2), mat(0xd8b46a)); m2.position.y = .03; g.add(m2); } },
  beanbag: { name: 'Beanbag', make(g) { const m = new THREE.Mesh(new THREE.SphereGeometry(.6, 18, 12), mat(0xffd36b, { roughness: .9 })); m.scale.y = .62; m.position.y = .36; g.add(m); } },
  telescope: { name: 'Telescope', make(g) { [0, 2.1, 4.2].forEach(a => { const l = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1.1), GOLD); l.position.set(Math.sin(a) * .2, .52, Math.cos(a) * .2); l.rotation.set(Math.cos(a) * .4, 0, -Math.sin(a) * .4); g.add(l); }); const t = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, .9, 16), WHITE); t.position.y = 1.15; t.rotation.z = -1; g.add(t); } },
};
const furniture = [];   // { t, f, x, z, yaw, g }
function furnMesh(t) {
  const g = new THREE.Group(); FURN[t].make(g);
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return g;
}
function faceLim(f) { const e = roomFaces[f].ext; return { x: Math.max(0, e.x - .5), z: Math.max(0, e.z - .5) }; }
function putFurniture(item) {
  if (!item.g) { item.g = furnMesh(item.t); item.g.userData.item = item; }
  const lim = faceLim(item.f); item.x = clamp(item.x, -lim.x, lim.x); item.z = clamp(item.z, -lim.z, lim.z);
  item.g.position.set(item.x, .01, item.z); item.g.rotation.y = item.yaw; roomFaces[item.f].group.add(item.g);
  if (!furniture.includes(item)) furniture.push(item);
}
const saveFurniture = () => { save.room = furniture.map(({ t, f, x, z, yaw }) => ({ t, f, x: +x.toFixed(2), z: +z.toFixed(2), yaw: +yaw.toFixed(3) })); persist(); };
(save.room || [
  { t: 'rug', f: 0, x: 0, z: .2, yaw: 0 }, { t: 'desk', f: 0, x: .2, z: -1.55, yaw: 0 }, { t: 'chair', f: 0, x: .2, z: -.7, yaw: 0 },
  { t: 'telescope', f: 0, x: 2.2, z: 1.4, yaw: 0 }, { t: 'bed', f: 5, x: -1.2, z: 0, yaw: 0 }, { t: 'shelf', f: 2, x: 0, z: -1.2, yaw: 0 },
  { t: 'plant', f: 1, x: 2, z: 1.2, yaw: 0 }, { t: 'beanbag', f: 1, x: -1.5, z: -.8, yaw: 0 }, { t: 'lamp', f: 4, x: -2.3, z: 0, yaw: 0 },
]).forEach(o => { if (FURN[o.t]) putFurniture({ ...o }); });
// standing in his room? on its floor (in the house), or on any of its other surfaces
function roomFaceOf() {
  if (P.body.room) return P.body.face;
  if (P.body !== homePlot.body) return -1;
  const v = bodyToVilla(P.p, tmp3);
  return v.x > RIN.x0 && v.x < RIN.x1 && v.z > RIN.z0 && v.z < RIN.z1 && v.y > RIN.y0 - .3 && v.y < RIN.y1 ? 0 : -1;
}
const tmp3 = new V3();

// ---------------------------------------------------------------- the cast in town
const chars = {};
let who = 'arduan';
const NPC_SPOTS = { lilith: ['town', 150, 113.5, Math.PI], brayden: ['town', 160, 113.5, Math.PI], lucio: ['town', 121, -4, 0], day: ['town', 52, 68, .6], arduan: ['town', 118, 4.8, Math.PI], cat: ['town', 64, 66, .3] };
const playerFrame = new THREE.Group(); scene.add(playerFrame);
Object.keys(NPC_SPOTS).forEach(k => {
  const c = chars[k] = { k, rig: makeRig(k), tag: nameTag(LOOKS[k].name, LOOKS[k].tag), t: Math.random() * 10 };
  c.tag.position.y = k === 'cat' ? 1.2 : 2.25; c.rig.root.add(c.tag); c.tag.material.depthTest = true;
  c.rig.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const [bid, x, z, yaw] = NPC_SPOTS[k]; c.home = { body: byId[bid], x, z, yaw };
});
// Arduan, Lilith and Lucio walk as their photo cut-outs (see sprite3d.js); everyone else is their 3D model
const sprites = Object.fromEntries(Object.entries(PHOTO_SHEETS).map(([k, sh]) => { const s = new SpriteBody(scene, sh); playerFrame.add(s.g); return [k, s]; }));
function seatNPCs() {
  Object.values(chars).forEach(c => {
    const R = c.rig.root;
    if (c.k === who) { playerFrame.add(R); R.visible = !sprites[who]; c.tag.visible = false; return; }
    c.home.body.group.add(R); R.visible = true; c.tag.visible = true; R.position.set(c.home.x, 0, c.home.z); R.rotation.y = c.home.yaw;
  });
}

// ---------------------------------------------------------------- the player
const P = { body: town, p: new V3(town.spawn.x, 0, town.spawn.z), v: new V3(), face: Math.PI, yaw: 0, pitch: .32, dist: 8.5, grounded: true, fly: false, low: false, phase: 0, speed: 0 };
const dispQ = new THREE.Quaternion();   // the frame the camera sees from: follows your body's turn, softly
let travel = null, inRoom = null, sleeping = false, playing = false, holding = null;
const R_PLAYER = .3;

function groundAt(b, x, z, y) {
  let g = -Infinity;
  for (const w of b.walk) if (x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1 && w.y <= y + .55 && w.y > g) g = w.y;
  for (const s of b.boxes) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && s.y1 <= y + .55 && s.y1 > g) g = s.y1;
  return g;
}
function collide(b, p) {
  for (const s of b.boxes) {
    if (p.y >= s.y1 - .45 || p.y + 1.7 <= s.y0) continue;   // low enough to step up onto (stairs, kerbs)
    if (s.y0 > p.y + 1.1 && p.x > s.x0 && p.x < s.x1 && p.z > s.z0 && p.z < s.z1) {   // a ceiling: bump your head
      p.y = s.y0 - 1.7; if (P.v.y > 0) P.v.y = 0; continue;
    }
    const cx = clamp(p.x, s.x0, s.x1), cz = clamp(p.z, s.z0, s.z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= R_PLAYER * R_PLAYER) continue;
    if (d2 > 1e-6) { const d = Math.sqrt(d2), k = (R_PLAYER - d) / d; p.x += dx * k; p.z += dz * k; }
    else { // inside: out the nearest side
      const o = [[p.x - s.x0, -1, 0], [s.x1 - p.x, 1, 0], [p.z - s.z0, 0, -1], [s.z1 - p.z, 0, 1]].sort((a, c) => a[0] - c[0])[0];
      p.x += o[1] * (o[0] + R_PLAYER); p.z += o[2] * (o[0] + R_PLAYER);
    }
  }
}

// ---------------------------------------------------------------- input
const keys = new Set(), hold = new Set();
const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 };
const look = new Map();
const isTouch = matchMedia('(pointer: coarse)').matches;
if (isTouch) document.body.classList.add('touch');
addEventListener('keydown', e => {
  if (!playing || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'tab'].includes(k)) e.preventDefault();
  keys.add(k); if (!e.repeat) press(k);
});
addEventListener('keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
function press(k) {
  if (sleeping) return;
  if (k === ' ') jump();
  else if (k === 'e') act();
  else if (k === 'f') toggleFly();
  else if (k === 'g') inRoom ? flipToLook() : toggleLow();
  else if (k === 't' && !inRoom) togglePanel('travel');
  else if (k === 'b' && !inRoom) togglePanel('move');
  else if (k === 'm') { mapOn = !mapOn; $('btnMap').setAttribute('aria-pressed', mapOn); }
  else if (k === 'r' && inRoom) rotateHeld();
  else if (k === 'tab') switchWho();
  else if (k === 'escape') closePanels();
}
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  if (!playing) return;
  canvas.setPointerCapture(e.pointerId);
  if (e.pointerType === 'touch' && e.clientX < innerWidth * .45 && stick.id === null) {
    Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
    const el = $('stick'); el.style.left = e.clientX + 'px'; el.style.top = e.clientY + 'px'; el.classList.add('on'); return;
  }
  look.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() });
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId === stick.id) {
    stick.dx = clamp((e.clientX - stick.x) / 50, -1, 1); stick.dy = clamp((e.clientY - stick.y) / 50, -1, 1);
    $('stick').querySelector('i').style.transform = `translate(${stick.dx * 32}px,${stick.dy * 32}px)`; return;
  }
  const L = look.get(e.pointerId);
  if (L) { P.yaw -= (e.clientX - L.x) * .006; P.pitch = clamp(P.pitch + (e.clientY - L.y) * .004, -.45, 1.25); L.x = e.clientX; L.y = e.clientY; }
  else if (inRoom && e.pointerType === 'mouse') hover(e);
});
function endPointer(e) {
  if (e.pointerId === stick.id) { stick.id = null; stick.dx = stick.dy = 0; $('stick').classList.remove('on'); $('stick').querySelector('i').style.transform = ''; return; }
  const L = look.get(e.pointerId); look.delete(e.pointerId);
  if (L && e.type === 'pointerup' && Math.hypot(e.clientX - L.sx, e.clientY - L.sy) < 7 && performance.now() - L.t < 500) click(e);
}
canvas.addEventListener('pointerup', endPointer); canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('wheel', e => { e.preventDefault(); P.dist = clamp(P.dist * (1 + Math.sign(e.deltaY) * .1), 2, 24); }, { passive: false });
document.querySelectorAll('[data-hold]').forEach(b => {
  const k = b.dataset.hold;
  b.addEventListener('pointerdown', e => { e.preventDefault(); hold.add(k); b.classList.add('on'); if (k === 'jump') jump(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => b.addEventListener(ev, () => { hold.delete(k); b.classList.remove('on'); }));
});
document.querySelectorAll('[data-tap]').forEach(b => b.addEventListener('click', () => press(b.dataset.tap)));

// ---------------------------------------------------------------- UI: toast, panels, buttons
let toastT = 0;
function toast(msg, s = 3.2) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); toastT = s; }
function where() {
  if (inRoom) return "Arduan's room · standing on " + FACE_NAME[roomFaceOf()];
  if (P.body === homePlot.body && !travel) { const v = bodyToVilla(P.p, tmp3); if (v.x > 0 && v.x < 16 && v.z > 0 && v.z < 15.5) return "Arduan's house · " + (v.y > ROOMA.y0 - .3 ? 'upstairs' : v.y > .3 ? 'on the stairs' : 'downstairs'); }
  if (travel) return 'Floating to ' + travel.dest.label;
  const b = P.body;
  if (b === town) { const z = town.zones.find(z => P.p.x >= z.x0 && P.p.x <= z.x1 && P.p.z >= z.z0 && P.p.z <= z.z1); return 'Celedonia' + (z ? ' · ' + z.name : ''); }
  return b.name + (b.note ? ' · ' + b.note : '');
}
let lastWhere = '';
const panels = { travel: $('travel'), move: $('move') };
function closePanels() { Object.entries(panels).forEach(([k, el]) => { el.hidden = true; }); $('btnTravel').setAttribute('aria-pressed', false); $('btnMove').setAttribute('aria-pressed', false); moving = false; refreshPlots(); }
function togglePanel(k) {
  const open = panels[k].hidden; closePanels(); if (!open) return;
  panels[k].hidden = false; $(k === 'travel' ? 'btnTravel' : 'btnMove').setAttribute('aria-pressed', true);
  if (k === 'travel') fillTravel(); else { moving = true; refreshPlots(); fillMove(); }
  panels[k].querySelector('.panel-body button')?.focus({ preventScroll: true });
}
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closePanels));
$('btnTravel').addEventListener('click', () => togglePanel('travel'));
$('btnMove').addEventListener('click', () => togglePanel('move'));
$('btnFly').addEventListener('click', toggleFly); $('btnLow').addEventListener('click', toggleLow);
$('btnMap').addEventListener('click', () => press('m')); $('btnWho').addEventListener('click', switchWho);

const DESTS = () => [
  { group: 'Celedonia', items: [
    { label: "Arduan's house", sub: homePlot.label, get: () => { const d = doorOf(); return { body: d.body, x: d.x + Math.sin(d.yaw) * 3, z: d.z + Math.cos(d.yaw) * 3, yaw: d.yaw }; } },
    { label: 'The café', sub: 'the top street', body: town, x: 119, z: -3, yaw: 0 },
    { label: 'Celedonia Academy', sub: 'the High School, on the top street', body: town, x: 20, z: -3, yaw: 0 },
    { label: 'The Middle School', sub: 'the top street', body: town, x: 92, z: -3, yaw: 0 },
    { label: "Taytum's house", sub: 'second street', body: town, x: taytumAt, z: 37, yaw: Math.PI },
    { label: 'The tennis courts', sub: 'third street', body: town, x: 112, z: 107, yaw: 0 },
    { label: "Lilith and Brayden's mansion", sub: 'the bottom of the map', body: town, x: 156, z: 106, yaw: Math.PI },
    { label: "Mr. Walker's apartments", sub: 'the west end of second street', body: town, x: -21, z: 34, yaw: 0 },
    { label: 'The boardwalk', sub: 'along the cliff, over the sea', body: town, x: -32.5, z: 52, yaw: Math.PI },
  ] },
  { group: 'Floating plots', items: ISLANDS.map(d => ({ label: d.name, sub: d.flip ? 'upside down' : 'the right way up', body: byId[d.id], ...spawnOf(byId[d.id]) })) },
  { group: 'Gravity cities', items: CITY_DEFS.map(d => ({ label: d.name, sub: d.note + (d.palette === 'upside' ? ', in its own light' : ''), body: byId[d.id], ...spawnOf(byId[d.id]) })) },
];
const spawnOf = b => ({ x: b.spawn.x, z: b.spawn.z, yaw: b.spawn.yaw });
function fillTravel() {
  const list = $('travelList'); list.innerHTML = '';
  DESTS().forEach(g => {
    const h = document.createElement('h3'); h.textContent = g.group; list.appendChild(h);
    g.items.forEach(it => {
      const b = document.createElement('button'); b.type = 'button';
      b.innerHTML = `<span></span><small></small>`; b.firstChild.textContent = it.label; b.lastChild.textContent = it.sub;
      b.addEventListener('click', () => { closePanels(); const d = it.get ? it.get() : it; floatTo({ ...d, label: it.label }); });
      list.appendChild(b);
    });
  });
}
function fillMove() {
  const list = $('moveList'); list.innerHTML = '';
  const groups = [['Celedonia', p => p.body === town], ['Floating plots', p => p.body.island], ['Gravity cities', p => p.body.city]];
  groups.forEach(([name, f]) => {
    const h = document.createElement('h3'); h.textContent = name; list.appendChild(h);
    plots.filter(f).forEach(p => {
      const b = document.createElement('button'); b.type = 'button';
      b.innerHTML = '<span></span><small></small>'; b.firstChild.textContent = p.label; b.lastChild.textContent = p.taken ? 'his house is here' : 'free';
      if (p.taken) { b.disabled = true; b.setAttribute('aria-current', 'true'); }
      b.addEventListener('click', () => { moveHouseTo(p); fillMove(); toast("Arduan's house floated over to " + p.label + '. Float there to see it.'); });
      list.appendChild(b);
    });
  });
}

// ---------------------------------------------------------------- actions
function jump() {
  if (travel || sleeping) return;
  if (P.fly) return;
  if (P.grounded) { P.v.y = P.low ? 6.5 : 8.4; P.grounded = false; }
}
function toggleFly() { if (inRoom) return; P.fly = !P.fly; $('btnFly').setAttribute('aria-pressed', P.fly); document.body.classList.toggle('flying', P.fly); toast(P.fly ? 'Flying: Space up, Shift down' : 'Walking again'); }
function toggleLow() { P.low = !P.low; $('btnLow').setAttribute('aria-pressed', P.low); toast(P.low ? 'Low gravity' : 'Normal gravity'); }
function switchWho() {
  const order = ['arduan', 'lilith', 'brayden', 'lucio', 'day', 'cat']; who = order[(order.indexOf(who) + 1) % order.length];
  setWho(who); toast('Now walking as ' + LOOKS[who].name);
}
function setWho(k) { who = k; seatNPCs(); $('btnWho').textContent = 'Playing: ' + LOOKS[k].name; }
function act() {
  if (travel) return;
  if (inRoom) {
    const f = roomFaceOf(), lp = toLocal(roomFaces[f], toWorld(P.body, P.p));
    const bed = furniture.find(i => i.t === 'bed' && i.f === f && Math.hypot(i.x - lp.x, i.z - lp.z) < 2.6);
    if (bed) return sleep(bed);
    const any = furniture.find(i => i.t === 'bed');
    toast(any ? `The bed is on ${FACE_NAME[any.f]}. Look at it and press G to make it your floor, then walk to the bed and sleep.` : 'No bed! Add one from the list, anywhere you like.', 4.5);
    return;
  }
  // moving the house and standing on a free plot: move it here
  if (moving) {
    const p = P.body.plots.find(p => !p.taken && Math.hypot(P.p.x - p.x, P.p.z - p.z) < 12.5);
    if (p) { moveHouseTo(p); fillMove(); toast("Arduan's house floats down onto this plot!"); return; }
  }
  const d = doorOf();
  if (P.body === d.body && Math.hypot(P.p.x - d.x, P.p.z - d.z) < 4) return toast("Walk right in: the front doors are open. His room is up the stairs, on the right", 4);
  if (P.body === town && Math.hypot(P.p.x - 119, P.p.z + 9) < 3) return toast('Walk right in: the café door is open');
  if (P.body === town && Math.abs(P.p.x - 20) < 8 && P.p.z > -12 && P.p.z < -2) return toast('Walk right in: the Academy doors are open');
  toast(moving ? 'Stand on a glowing free plot and press E to move his house there' : "Walk in Arduan's front door and up the stairs to his room");
}

// ---------------------------------------------------------------- floating from place to place
function floatTo(dest) {
  if (travel || inRoom) return;
  const S0 = toWorld(P.body, P.p), E = toWorld(dest.body, new V3(dest.x, .3, dest.z));
  const mid = S0.clone().add(E).multiplyScalar(.5);
  const ctrl = dest.body === P.body ? mid.clone().add(new V3(0, 1, 0).applyQuaternion(dispQ).multiplyScalar(20 + S0.distanceTo(E) * .25)) : mid.clone().lerp(RING_C, .5);
  const dur = reduceMotion ? 1.2 : clamp(S0.distanceTo(E) / 90, 1.8, 5);
  travel = { S: S0, E, ctrl, q0: dispQ.clone(), q1: bodyQ(dest.body), t: 0, dur, dest, yaw0: P.yaw };
  P.fly = false; $('btnFly').setAttribute('aria-pressed', false); document.body.classList.remove('flying');
  if (dest.body.palette === 'upside') toast('Floating up… the world is turning over');
  else if (dest.body.city) toast('Floating to ' + dest.body.name + ': ' + dest.body.note);
}
function landTravel() {
  const d = travel.dest; travel = null;
  P.body = d.body; P.p.set(d.x, .3, d.z); P.v.set(0, 0, 0); P.yaw = d.yaw; P.face = d.yaw; P.grounded = false;
  toast(d.body.palette === 'upside' ? 'You landed in the Upside-Down City. Look up: Celedonia hangs over your head!' : 'Landed: ' + d.label);
}

// ---------------------------------------------------------------- the room: in, out, flipping gravity, sleeping
function fade(text, then, hold = .45) {
  const f = $('fade'); f.textContent = text || ''; f.classList.add('on');
  setTimeout(() => { then(); setTimeout(() => f.classList.remove('on'), hold * 1000); }, reduceMotion ? 50 : 380);
}
function enterRoom() {   // straight to his room (?room, and for tests): stand on its floor by the door
  closePanels(); P.fly = false;
  P.body = homePlot.body; villaToBody(new V3(10.9, RIN.y0 + .05, 3), P.p); P.v.set(0, 0, 0);
  P.yaw = homePlot.rot - Math.PI / 2; P.face = P.yaw; P.pitch = .12; P.dist = 3.2;
  dispQ.copy(bodyQ(P.body));
}
function leaveRoom() {   // back down and out the front door
  setHolding(null);
  fade('', () => {
    const d = doorOf(); P.body = d.body; P.p.set(d.x + Math.sin(d.yaw) * 1.5, 0, d.z + Math.cos(d.yaw) * 1.5); P.v.set(0, 0, 0); P.yaw = d.yaw; P.face = d.yaw; P.dist = 8.5; P.pitch = .32;
    dispQ.copy(bodyQ(P.body));
  });
}
const ray = new THREE.Raycaster(), ndc = new V2();
function flipToLook() {
  if (!inRoom || sleeping) return;
  ray.setFromCamera(new V2(0, 0), camera);
  const hit = ray.intersectObjects(roomSurfaces, false)[0];
  const f = hit ? hit.object.userData.face : 1;
  if (f === roomFaceOf()) { toast("You're already standing on " + FACE_NAME[f]); return; }
  setFace(f); toast('Gravity flipped: ' + FACE_NAME[f] + ' is your floor now');
}
function setFace(f) {
  const nb = f === 0 ? homePlot.body : roomFaces[f], w = toWorld(P.body, P.p), vel = P.v.clone().applyQuaternion(bodyQ(P.body));
  const fwd = new V3(); camera.getWorldDirection(fwd);
  const inv = bodyQ(nb).invert();
  P.body = nb; toLocal(nb, w, P.p); P.v.copy(vel.applyQuaternion(inv)); P.grounded = false;
  if (nb.room) P.p.y = clamp(P.p.y, .2, nb.ext.h - 1.85);
  else P.p.y = clamp(P.p.y, RIN.y0, RIN.y1 - 1.85);   // back on the floor: your head under the ceiling, not through the roof
  const fl = fwd.applyQuaternion(inv); if (Math.hypot(fl.x, fl.z) > .05) P.yaw = Math.atan2(-fl.x, -fl.z);
  P.pitch = .1;
}
function sleep(bed) {
  sleeping = true; setHolding(null);
  const where = FACE_NAME[bed.f];
  fade('Zzz…', () => {
    toLocal(P.body, toWorld(roomFaces[bed.f], new V3(bed.x, .7, bed.z)), P.p); P.v.set(0, 0, 0);
    setTimeout(() => { sleeping = false; toast(bed.f === 0 ? 'Good morning! A normal night, in a bed on the floor.' : `Good morning! ${LOOKS[who].name} slept in a bed on ${where}.`, 4); }, 900);
  }, 1.2);
}
function hintRoom() { toast("Arduan's room. Everything floats: pick furniture up and stick it to any wall. Press G to walk on the wall you're looking at.", 5); }
function buildDecorButtons() {
  const row = $('decorAdd'); if (row.childElementCount) return;
  Object.entries(FURN).forEach(([t, F]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = '+ ' + F.name; b.dataset.t = t; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { setHolding({ t, f: 0, x: 0, z: 0, yaw: 0, fresh: true }); });
    row.appendChild(b);
  });
}
$('btnRotate').addEventListener('click', rotateHeld);
$('btnDrop').addEventListener('click', () => { if (holding) { const h = holding; setHolding(null, true); if (!h.fresh) toast(FURN[h.t].name + ' put away'); } else toast('Pick something up first'); });
$('btnFlip').addEventListener('click', flipToLook); $('btnSleep').addEventListener('click', () => act()); $('btnLeave').addEventListener('click', leaveRoom);
let ghost = null;
function setHolding(item, discard) {
  if (ghost) { ghost.parent?.remove(ghost); ghost = null; }
  if (holding && !discard && !item && !holding.fresh) putFurniture(holding);   // let go: it goes back where it was
  if (holding && discard && !holding.fresh) { furniture.splice(furniture.indexOf(holding), 1); holding.g.parent?.remove(holding.g); saveFurniture(); }
  holding = item;
  document.querySelectorAll('#decorAdd button').forEach(b => b.setAttribute('aria-pressed', !!item && item.fresh && b.dataset.t === item.t));
  if (item) {
    ghost = furnMesh(item.t); ghost.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .55; } }); ghost.visible = false; scene.add(ghost);
    $('decorHint').textContent = `Holding the ${FURN[item.t].name.toLowerCase()}. Click the floor, a wall or the ceiling to put it there (R turns it).`;
  } else $('decorHint').textContent = 'Click a piece of furniture to pick it up, then click the floor, a wall or the ceiling to put it there. Get crazy!';
}
function rotateHeld() { if (!holding) { toast('Pick something up first, then turn it'); return; } holding.yaw += Math.PI / 4; if (ghost) ghost.rotation.y = holding.yaw; }
function pick(e) {
  const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const fh = ray.intersectObjects(furniture.map(i => i.g), true)[0];
  const sh = ray.intersectObjects(roomSurfaces, false)[0];
  return { fh, sh };
}
function surfacePoint(sh) { const f = sh.object.userData.face, local = toLocal(roomFaces[f], sh.point); return { f, x: local.x, z: local.z }; }
function hover(e) {
  if (!holding || !ghost) return;
  const { sh } = pick(e); if (!sh) { ghost.visible = false; return; }
  const s = surfacePoint(sh), lim = faceLim(s.f);
  roomFaces[s.f].group.add(ghost); ghost.position.set(clamp(s.x, -lim.x, lim.x), .02, clamp(s.z, -lim.z, lim.z)); ghost.rotation.y = holding.yaw; ghost.visible = true;
}
function click(e) {
  if (!inRoom || sleeping) return;
  const { fh, sh } = pick(e);
  if (holding) {
    if (!sh) return;
    const s = surfacePoint(sh), item = holding; holding = null;
    Object.assign(item, { f: s.f, x: s.x, z: s.z }); delete item.fresh; putFurniture(item); saveFurniture();
    setHolding(null); toast(`${FURN[item.t].name} on ${FACE_NAME[s.f]}`, 2); return;
  }
  if (fh && (!sh || fh.distance <= sh.distance + .01)) {
    let o = fh.object; while (o && !o.userData.item) o = o.parent;
    if (o) { const item = o.userData.item; item.g.parent?.remove(item.g); setHolding(item); toast('Picked up the ' + FURN[item.t].name.toLowerCase() + '. Now click where it goes', 2.5); }
  }
}

// ---------------------------------------------------------------- the map (the town, as on the notebook page)
let mapOn = true;
const mapC = $('map'), mg = mapC.getContext('2d');
const MAP = { x0: -42, x1: 180, z0: -96, z1: 150 };
const mapBase = (() => {
  const c = document.createElement('canvas'); c.width = 440; c.height = 488; const g = c.getContext('2d');
  const sx = c.width / (MAP.x1 - MAP.x0), sz = c.height / (MAP.z1 - MAP.z0), R = (x0, x1, z0, z1) => [(x0 - MAP.x0) * sx, (z0 - MAP.z0) * sz, (x1 - x0) * sx, (z1 - z0) * sz];
  g.fillStyle = 'rgba(45,127,168,.85)'; g.beginPath(); g.roundRect(0, 0, c.width, c.height, 22); g.fill();
  g.fillStyle = '#8fbf6a'; g.fillRect(...R(-30, 178, -96, 150));
  g.fillStyle = '#c9a77a'; g.fillRect(...R(-35.5, -30, -90, 146));
  g.fillStyle = '#4a4d52'; ROADS.forEach(r => g.fillRect(...R(...r)));
  g.fillStyle = '#f4efe6'; town.boxes.forEach(s => { if (s.y0 < 1) g.fillRect(...R(s.x0, s.x1, s.z0, s.z1)); });
  return c;
})();
function drawMap() {
  const show = mapOn && playing && !inRoom && P.body === town && !travel;
  mapC.style.display = show ? '' : 'none'; if (!show) return;
  const W = mapC.width, H = mapC.height; mg.clearRect(0, 0, W, H); mg.drawImage(mapBase, 0, 0, W, H);
  const sx = W / (MAP.x1 - MAP.x0), sz = H / (MAP.z1 - MAP.z0), at = (x, z) => [(x - MAP.x0) * sx, (z - MAP.z0) * sz];
  if (homePlot.body === town) { const [hx, hz] = at(homePlot.x, homePlot.z); mg.fillStyle = '#7fd3ff'; mg.fillRect(hx - 3.5, hz - 3.5, 7, 7); mg.fillStyle = '#fff'; mg.font = '700 11px Fredoka, sans-serif'; mg.fillText('★', hx - 4, hz - 5); }
  const [px, pz] = at(P.p.x, P.p.z); mg.save(); mg.translate(px, pz); mg.rotate(-P.face);
  mg.fillStyle = '#ffd36b'; mg.strokeStyle = '#22201a'; mg.lineWidth = 1.5; mg.beginPath(); mg.moveTo(0, -7); mg.lineTo(5, 5); mg.lineTo(-5, 5); mg.closePath(); mg.fill(); mg.stroke(); mg.restore();
}

// ---------------------------------------------------------------- the loop
const clock = new THREE.Clock();
let light = 0;   // 0 normal light, 1 the upside-down city's light
const tmp = new V3(), tmp2 = new V3(), camLocal = new V3();
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const qB = new THREE.Quaternion(), camRay = new THREE.Raycaster(); camRay.layers.enable(HIDDEN);
let hinted = false;
function camWalls() {   // the walls near you that the camera shouldn't see through
  if (P.body === homePlot.body && bodyToVilla(P.p, tmp3).distanceTo(new V3(8, P.p.y, 8)) < 16) return villaCam;
  if (P.body === town && P.p.x > -6 && P.p.x < 46 && P.p.z < -4 && P.p.z > -90) return CAM_MESHES;
  return null;
}
function step(dt, t) {
  scene.updateMatrixWorld();
  // ---- input → a wish to move, camera-relative
  let ix = 0, iz = 0;
  if (playing && !sleeping && !travel) {
    if (keys.has('w') || keys.has('arrowup')) iz += 1; if (keys.has('s') || keys.has('arrowdown')) iz -= 1;
    if (keys.has('d') || keys.has('arrowright')) ix += 1; if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
    if (stick.id !== null) { ix += stick.dx; iz -= stick.dy; }
  }
  const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
  const run = keys.has('shift') && !P.fly, sp = P.fly ? (run ? 34 : 18) : (run ? 9 : 4.4) * (who === 'cat' ? 1.15 : 1);
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
  const wx = (fx * iz + rx * ix) * sp, wz = (fz * iz + rz * ix) * sp;

  if (travel) {
    travel.t += dt / travel.dur; const k = ease(Math.min(1, travel.t)), u = 1 - k;
    const pos = travel.S.clone().multiplyScalar(u * u).addScaledVector(travel.ctrl, 2 * u * k).addScaledVector(travel.E, k * k);
    playerFrame.position.copy(pos); dispQ.slerpQuaternions(travel.q0, travel.q1, k); playerFrame.quaternion.copy(dispQ);
    P.speed = 0;
    if (travel.t >= 1) landTravel();
  } else {
    const b = P.body, p = P.p;
    const onIce = b === town && P.grounded && ((p.x - 152) / 1.35) ** 2 + (p.z + 24) ** 2 < 10.3 ** 2;   // the rink: you glide
    const kxz = damp(dt, onIce ? 1.6 : P.grounded || P.fly ? 12 : 3);
    P.v.x += (wx - P.v.x) * kxz; P.v.z += (wz - P.v.z) * kxz;
    if (P.fly) { const up = keys.has(' ') || hold.has('jump'), dn = keys.has('shift') || hold.has('down'); P.v.y += ((up ? 12 : dn ? -12 : 0) - P.v.y) * damp(dt, 6); }
    else if (!sleeping) P.v.y -= (P.low ? 7 : 24) * dt;
    // small steps, so nobody walks through the house's thin inside walls
    const n = sleeping ? 0 : Math.ceil(dt * 120), h = dt / Math.max(1, n);
    for (let i = 0; i < n; i++) {
      const wasGrounded = P.grounded;
      p.addScaledVector(P.v, h);
      collide(b, p);
      if (b.room) { p.x = clamp(p.x, -b.ext.x + .3, b.ext.x - .3); p.z = clamp(p.z, -b.ext.z + .3, b.ext.z - .3); const top = b.ext.h - 1.85; if (p.y > top) { p.y = top; P.v.y = Math.min(0, P.v.y); } }
      const gh = groundAt(b, p.x, p.z, p.y);
      if (P.v.y <= 0 && (p.y <= gh || (wasGrounded && !P.fly && p.y - gh < .4))) { p.y = gh; P.v.y = 0; P.grounded = true; }   // and down the stairs without hopping
      else P.grounded = p.y - gh < .05;
    }
    if (p.y < b.kill) {
      if (b === town) { p.set(-32.5, 0, clamp(p.z, -88, 144)); toast('Splash! You fell in the sea. A wave carries you up onto the boardwalk'); }
      else { p.set(b.spawn.x, 0, b.spawn.z); toast('The breeze carries you back onto ' + (b.island ? 'the floating plot' : b.name)); }
      P.v.set(0, 0, 0);
    }
    const hs = Math.hypot(P.v.x, P.v.z); P.speed = hs;
    if (hs > .4) { const want = Math.atan2(-P.v.x, -P.v.z); let d = want - P.face; d = Math.atan2(Math.sin(d), Math.cos(d)); P.face += d * damp(dt, 12); }
    bodyQ(b, qB); dispQ.slerp(qB, damp(dt, b.room ? 5 : 3));
    bodyP(b, playerFrame.position); playerFrame.quaternion.copy(qB);
  }
  const nowIn = !travel && roomFaceOf() >= 0;
  if (nowIn !== inRoom) {
    inRoom = nowIn; document.body.classList.toggle('in-room', inRoom); $('decor').hidden = !inRoom;
    if (inRoom) { closePanels(); P.fly = false; $('btnFly').setAttribute('aria-pressed', false); document.body.classList.remove('flying'); buildDecorButtons(); if (!hinted) { hinted = true; hintRoom(); } }
    else setHolding(null);
  }

  // ---- the camera: behind and above you, in your own frame (so on a wall city, the wall is the ground)
  const lp = travel ? tmp.set(0, 0, 0) : P.p;
  const playerW = tmp2.copy(lp).applyQuaternion(playerFrame.quaternion).add(playerFrame.position);
  const cp = Math.cos(P.pitch), dist = inRoom ? Math.min(P.dist, 2.4) : P.dist;
  const off = new V3(Math.sin(P.yaw) * cp * dist, Math.max((inRoom ? 1.2 : 1.5) + Math.sin(P.pitch) * dist, .5 - lp.y), Math.cos(P.yaw) * cp * dist).applyQuaternion(dispQ);   // never under the ground
  const head = new V3(0, 1.4, 0).applyQuaternion(dispQ).add(playerW);
  camera.position.copy(playerW).add(off);
  // walls between you and the camera (inside the house and the Academy): bring the camera in, in front of them
  const near = travel ? null : camWalls();
  if (near) {
    const dir = camera.position.clone().sub(head), L = dir.length(); dir.multiplyScalar(1 / L);
    camRay.set(head, dir); camRay.far = L;
    const hit = camRay.intersectObjects(near, false)[0];
    if (hit) camera.position.copy(head).addScaledVector(dir, Math.max(.3, hit.distance - .25));
  }
  if (inRoom) { const c = villaInner.worldToLocal(camera.position.clone()); c.set(clamp(c.x, RIN.x0 + .15, RIN.x1 - .15), clamp(c.y, RIN.y0 + .15, RIN.y1 - .15), clamp(c.z, RIN.z0 + .15, RIN.z1 - .15)); camera.position.copy(villaInner.localToWorld(c)); }
  const fov = inRoom ? 74 : 62; if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * damp(dt, 4); camera.updateProjectionMatrix(); }   // a wider view in his little room
  // squeezed right up to you (a wall behind you in his little room)? then you see through your own eyes
  const close = !travel && camera.position.distanceTo(head) < .9;
  if (close) camera.position.copy(head).addScaledVector(new V3(-Math.sin(P.yaw), 0, -Math.cos(P.yaw)).applyQuaternion(dispQ), -.05).addScaledVector(new V3(0, 1, 0).applyQuaternion(dispQ), .25);
  camera.up.set(0, 1, 0).applyQuaternion(dispQ);
  if (close) camera.lookAt(camera.position.clone().add(new V3(-Math.sin(P.yaw) * cp, -Math.sin(P.pitch), -Math.cos(P.yaw) * cp).applyQuaternion(dispQ)));
  else camera.lookAt(head);

  // ---- the character
  camLocal.copy(camera.position).sub(playerFrame.position).applyQuaternion(playerFrame.quaternion.clone().invert());
  const mode = travel ? 'air' : sleeping ? 'idle' : !P.grounded && !P.fly ? 'air' : P.speed > .5 ? 'run' : 'idle';
  Object.entries(sprites).forEach(([k, s]) => k === who
    ? s.update({ pos: lp, face: P.face, camera: { position: camLocal }, speed: P.speed, dt, grounded: P.grounded || P.fly, hide: !playing || close })
    : s.update({ pos: lp, face: P.face, camera: { position: camLocal }, hide: true }));
  const me = chars[who].rig; me.root.visible = !sprites[who] && !close;
  me.root.position.copy(lp); me.root.rotation.y = P.face;
  P.phase += dt * P.speed * 2.2;
  pose(me, mode, P.phase, P.speed * 2.6, dt, t);
  Object.values(chars).forEach(c => { if (c.k === who) return; c.t += dt; c.rig.root.rotation.y = c.home.yaw + Math.sin(c.t * .4) * .5; pose(c.rig, 'idle', 0, 0, dt, t + c.t); });

  // ---- light: sun and sky turn with you; the upside-down city has its own colours
  const want = (travel ? (travel.t > .5 ? travel.dest.body : P.body) : P.body).palette === 'upside' ? 1 : 0;
  light += (want - light) * damp(dt, 1.6);
  const A = LIGHT.normal, B = LIGHT.upside;
  ['top', 'mid', 'low'].forEach((u, i) => skyMat.uniforms[u].value.lerpColors(A.sky[i], B.sky[i], light));
  skyMat.uniforms.up.value.set(0, 1, 0).applyQuaternion(dispQ);
  sun.color.lerpColors(A.sun, B.sun, light); hemi.color.lerpColors(A.hemiTop, B.hemiTop, light); hemi.groundColor.lerpColors(A.hemiLow, B.hemiLow, light);
  scene.fog.color.lerpColors(A.fog, B.fog, light); renderer.setClearColor(scene.fog.color);
  hemi.position.set(0, 1, 0).applyQuaternion(dispQ);
  sun.target.position.copy(playerW); sun.position.copy(playerW).addScaledVector(SUN_DIR.clone().applyQuaternion(dispQ), 100);
  sky.position.copy(camera.position);
  // free plots pulse while you're choosing one
  if (moving) plotMarkMat.opacity = .55 + Math.sin(t * 4) * .3;

  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show'); }
  // the Academy's armillary, stars and floating lab things turn, as on its own page
  if (ACADEMY && Math.hypot(camera.position.x - 20, camera.position.z + 50) < 120) {
    ACADEMY_SPIN.forEach((o, i) => { o.rotation.y += dt * (.25 + (i % 3) * .1); });
    ACADEMY.armillary.rotation.y += dt * .3; ACADEMY.armillary.children[0].rotation.z += dt * .4;
    ACADEMY.labFloat.forEach(f => { f.o.position.y = f.y + .25 + Math.sin(t * f.k + f.ph) * .3; if (f.spin) { f.o.rotation.x += dt * f.spin * .4; f.o.rotation.y += dt * f.spin; } else f.o.rotation.z = Math.sin(t * f.k * .7 + f.ph) * .25; });
  }
  const w = where(); if (w !== lastWhere) { lastWhere = w; $('where').textContent = w; }
  drawMap();
}
function frame() {
  const dt = Math.min(clock.getDelta(), 1 / 20), t = clock.elapsedTime;
  step(dt, t); renderer.render(scene, camera); requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- start
document.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('[data-pick]').forEach(o => o.setAttribute('aria-pressed', o === b)); setWho(b.dataset.pick);
}));
setWho('arduan');
dispQ.copy(bodyQ(town));
{ // start in front of Arduan's house (or where ?at= says, for testing)
  const d = doorOf(); P.body = d.body; P.p.set(d.x + Math.sin(d.yaw) * 4, 0, d.z + Math.cos(d.yaw) * 4); P.yaw = d.yaw; P.face = d.yaw; dispQ.copy(bodyQ(d.body));
  const at = params.get('at');
  if (at && byId[at]) { const b = byId[at]; P.body = b; P.p.set(b.spawn.x, 0, b.spawn.z); P.yaw = b.spawn.yaw; dispQ.copy(bodyQ(b)); }
}
function begin() {
  playing = true; document.body.classList.add('playing'); $('intro').hidden = true; canvas.focus?.();
  if (params.has('room')) enterRoom();
  else toast("You're outside Arduan's house. Walk in the front door (his room is upstairs), T floats you anywhere, B moves his house", 5.5);
}
$('go').addEventListener('click', begin);
frame();
$('loading').hidden = true; $('go').hidden = false;
if (params.has('play')) begin();
window.GravityTown = { renderer, P, bodies, plots, furniture, floatTo, moveHouseTo, enterRoom, leaveRoom, setFace, villaToBody, roomFaceOf, get homePlot() { return homePlot; }, get inRoom() { return inRoom; }, get travel() { return travel; } };
