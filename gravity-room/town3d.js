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
// Arduan's house floats: there's only one, and you move it yourself onto any free plot, anywhere. Inside, his room's
// furniture floats too: put the bed on the wall or the ceiling, turn that surface into your floor, and sleep on it.
//
// Every walkable place is a "body": a group with its own position and turn, and its own ground, walls and plots in
// its own coordinates, where down is always -y. You walk in your body's coordinates, so walking on a wall city is
// the same as walking in town. Coordinates in town: metres, x runs east (right on the map), z runs south (down the
// page), y is up.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LOOKS, makeRig, pose, canvasTex, nameTag } from './cast3d.js';
import { SpriteBody, PHOTO_SHEETS } from './sprite3d.js';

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
  const group = new THREE.Group(); group.position.copy(pos); group.quaternion.copy(quat); scene.add(group);
  const b = { id, name, group, walk: [], boxes: [], plots: [], zones: [], palette: 'normal', kill: -60, spawn: { x: 0, z: 0, yaw: 0 }, ...o };
  bodies.push(b); byId[id] = b; return b;
}
const walk = (b, x0, x1, z0, z1, y = 0) => b.walk.push({ x0, x1, z0, z1, y });
const solid = (b, x0, x1, z0, z1, y0, y1, tag) => { const s = { x0, x1, z0, z1, y0, y1, tag }; b.boxes.push(s); return s; };
function toWorld(b, p, out = new V3()) { return out.copy(p).applyQuaternion(b.group.quaternion).add(b.group.position); }
function toLocal(b, w, out = new V3()) { return out.copy(w).sub(b.group.position).applyQuaternion(b.group.quaternion.clone().invert()); }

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

// ---------------------------------------------------------------- Arduan's house (the family house, in miniature)
// White rounded slabs, a glass upper floor, gold lights and an arched gold door. There is only one: it moves.
const ARDUAN = { w: 10.4, d: 9, top: 7.4, door: new V3(0, 0, 5.3) };
const arduanHouse = (() => {
  const g = new THREE.Group();
  const slab = (w, h, d, y, m = WHITE) => { const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(h, w, d) * .45), m); mesh.position.y = y + h / 2; mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); return mesh; };
  slab(10.4, 3.2, 9, 0);
  slab(11.2, .5, 9.8, 3.2);
  const up = slab(9.2, 2.8, 7.6, 3.7, GLASS); up.position.z = -.4;
  slab(10.6, .55, 9, 6.5);
  // gold light strips round each slab
  [3.45, 6.75].forEach(y => { const ring = new THREE.Mesh(new THREE.BoxGeometry(11.3, .08, 9.9), mat(0xffd98a, { emissive: 0xffc860, emissiveIntensity: 1.2 })); ring.position.y = y + .26; g.add(ring); });
  // the arched door, on +z, with gold lamps either side
  const arch = new THREE.Mesh(new THREE.TorusGeometry(.95, .14, 10, 24, Math.PI), GOLD); arch.position.set(0, 2.2, 4.55); g.add(arch);
  box(g, 1.9, 2.2, .1, mat(0xffe7b0, { emissive: 0xffc35a, emissiveIntensity: .9 }), 0, 0, 4.52, false);
  [-1, 1].forEach(sd => { box(g, .14, 2.2, .14, GOLD, sd * .95, 0, 4.55); const l = new THREE.Mesh(new THREE.SphereGeometry(.18, 12, 8), mat(0xfff0c0, { emissive: 0xffd070, emissiveIntensity: 2 })); l.position.set(sd * 1.7, 2.2, 4.7); g.add(l); });
  // lit windows downstairs
  [-3.3, 3.3].forEach(x => box(g, 2.2, 1.5, .08, mat(0xffe2a8, { emissive: 0xffcf80, emissiveIntensity: .8 }), x, 1, 4.52, false));
  box(g, 2.4, .06, 2.6, mat(0xe8e2d4, { map: T.paving }), 0, 0, 5.8, false);
  const tag = sign(g, "Arduan's house", '#7fd3ff', 0, 9.2, 0, 1.1);
  g.userData.tag = tag;
  return g;
})();

// ---------------------------------------------------------------- plots: free land for Arduan's house
const plots = [];
const plotMarkGeo = new THREE.RingGeometry(5.6, 6.2, 48); plotMarkGeo.rotateX(-Math.PI / 2);
const plotMarkMat = new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: .85, side: THREE.DoubleSide, fog: false });
function addPlot(b, x, z, rot, label) {
  const mark = new THREE.Group(); mark.position.set(x, .08, z); mark.visible = false; b.group.add(mark);
  mark.add(new THREE.Mesh(plotMarkGeo, plotMarkMat));
  const pad = new THREE.Mesh(new THREE.CircleGeometry(5.6, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: .16, fog: false })); mark.add(pad);
  const t = nameTag('Free plot', '#ffd36b'); t.material.depthTest = true; t.scale.set(4, 1, 1); t.position.y = 3; mark.add(t);
  const p = { id: b.id + ':' + b.plots.length, body: b, x, z, rot, label, mark, taken: false, solid: null };
  b.plots.push(p); plots.push(p); return p;
}

// ---------------------------------------------------------------- the town (up)
const RING_C = new V3(75, 280, 50), RING_R = 280;   // the gravity ring: every city faces this point
const town = makeBody('town', 'Celedonia', new V3(), new THREE.Quaternion(), { kill: -30 });
const ROADS = [];   // for the map
let taytumAt = 150;
const TREES = [], LAMPS = [];
(function buildTown() {
  const G = town.group;
  // the land: a plateau over the sea
  const landGeo = new THREE.BoxGeometry(208, 14, 198);
  const gm = mat(0xffffff, { map: T.grass }); T.grass.repeat.set(26, 25);
  const rm = mat(0xffffff, { map: T.rock }); T.rock.repeat.set(20, 2);
  const land = new THREE.Mesh(landGeo, [rm, rm, gm, rm, rm, rm]); land.position.set(74, -7, 51); land.receiveShadow = true; G.add(land);
  walk(town, -30, 178, -48, 150);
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
  // High School: a long white building, blue glass, a raised entry and its name over the door
  box(G, 32, 10, 26, towerMat('#f1efe9'), 20, 0, -27); box(G, 33, .6, 27, WHITE, 20, 10, -27);
  box(G, 12, 3, 3, GLASS, 20, 0, -12.6); box(G, 16, .5, 6, WHITE, 20, 3.4, -12.5);
  sign(G, 'High School', '#ffd36b', 20, 13, -14, 1.6); solid(town, 4, 36, -40, -14, 0, 10.6); solid(town, 12, 28, -15.5, -9.5, 3.4, 3.9);
  // the two buildings
  tower(town, 48, -24, 12, 30, 26, '#e7ecef', true); sign(G, 'Building', '#d8e6f2', 48, 29, -9, 1.1);
  tower(town, 64, -24, 12, 30, 32, '#dde6e4', false); sign(G, 'Building', '#d8e6f2', 64, 35, -9, 1.1);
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
    'b2s:60': { who: 'arduan' },
    'b2n:150': { who: 'Taytum', color: '#4fe0d8', make: () => taytumHouse() },
    'b1s:72': { who: 'Daire', color: '#ffb48a', house: { wall: '#cfdcc6', roof: '#3f4a3c', door: '#2f3b2d' } },
    'b1n:140': { who: 'Ihro', color: '#ffd36b', house: { wall: '#ecd9b6', roof: '#7a4a32', door: '#5a3a26', flat: true } },
    'b2n:50': { who: 'Gunner', color: '#ff8f8f', house: { wall: '#b9c2cb', roof: '#2f3640', door: '#b0302a' } },
  };
  const free = new Set(['b1n:116', 'b2n:94', 'b3n:150', 'b1n:50', 'b3n:40']);
  const rows = [
    { key: 'b1n', z: 11, rot: Math.PI, x0: 28, x1: 172 }, { key: 'b1s', z: 23, rot: 0, x0: 28, x1: 172 },
    { key: 'b2n', z: 47, rot: Math.PI, x0: 28, x1: 172 }, { key: 'b2s', z: 59, rot: 0, x0: 28, x1: 172 },
    { key: 'b3n', z: 83, rot: Math.PI, x0: 6, x1: 172 }, { key: 'b3s', z: 95, rot: 0, x0: 6, x1: 172, skip: [96, 128] },
    { key: 'b4n', z: 119, rot: Math.PI, x0: 6, x1: 130 },
  ];
  const r = rng(21);
  rows.forEach(row => {
    const xs = []; for (let x = row.x0 + 5.5; x <= row.x1 - 5.5; x += 11) xs.push(x);
    const pick = want => xs.reduce((a, x) => Math.abs(x - want) < Math.abs(a - want) ? x : a, xs[0]);
    const special = {}; Object.keys(named).forEach(k => { const [rk, xv] = k.split(':'); if (rk === row.key) special[pick(+xv)] = named[k]; });
    const frees = new Set(); free.forEach(k => { const [rk, xv] = k.split(':'); if (rk === row.key) frees.add(pick(+xv)); });
    xs.forEach(x => {
      if (row.skip && x > row.skip[0] && x < row.skip[1]) return;
      const front = row.z + (row.rot ? -1 : 1) * 6;
      const n = special[x];
      if (n && n.who === 'arduan') { const p = addPlot(town, x, row.z, row.rot, "Arduan's lot, Celedonia"); p.home = true; return; }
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
    { x0: 4, x1: 36, z0: -42, z1: -6, name: 'The High School' }, { x0: 40, x1: 72, z0: -42, z1: -6, name: 'The top street' },
    { x0: 76, x1: 108, z0: -42, z1: -6, name: 'The Middle School' }, { x0: 111, x1: 125, z0: -31, z1: -6, name: 'The café' },
    { x0: 136, x1: 170, z0: -40, z1: -6, name: 'The ice skating rink' }, { x0: 2, x1: 26, z0: 4, z1: 66, name: 'The park' },
    { x0: 134, x1: 178, z0: 112, z1: 150, name: "Lilith and Brayden's mansion" },
    { x0: -160, x1: -30, z0: 14, z1: 56, name: "The boardwalk to Mr. Walker's" },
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

// ---- the boardwalk over the sea to Mr. Walker's apartment building (blue and white)
function buildBoardwalk() {
  const G = town.group; T.planks.repeat.set(4, 4);
  const along = T.planks.clone(); along.needsUpdate = true; along.repeat.set(1, 30); along.rotation = Math.PI / 2;
  box(G, 88, .3, 4.4, mat(0xffffff, { map: along }), -74, -.3, 35);
  walk(town, -118, -30, 32.8, 37.2);
  const rail = mat(0xf2f0ea);
  [32.9, 37.1].forEach(z => {
    box(G, 88, .1, .1, rail, -74, 1, z); solid(town, -118, -30, z - .1, z + .1, 0, 1.05);
    for (let x = -116; x <= -32; x += 4) box(G, .1, 1, .1, rail, x, 0, z);
  });
  for (let x = -114; x <= -34; x += 10) [33.2, 36.8].forEach(z => cyl(G, .25, .25, 11, mat(0x6e5640), x, -11.3, z, 8));
  for (let x = -112; x <= -36; x += 16) LAMPS.push([x, 37.4]);
  // the pier and the apartment building at the end of it
  box(G, 32, .3, 34, mat(0xffffff, { map: T.planks }), -134, -.3, 35); walk(town, -150, -118, 18, 52);
  for (let x = -148; x <= -120; x += 7) for (let z = 20; z <= 50; z += 7.5) cyl(G, .3, .3, 11, mat(0x6e5640), x, -11.3, z, 8);
  const A = new THREE.Group(); A.position.set(-136, 0, 35); G.add(A);
  const blueGlass = mat(0x3c7fc4, { roughness: .1, metalness: .5, emissive: 0x15385e, emissiveIntensity: .4 });
  let y = 0;
  for (let f = 0; f < 5; f++) {
    box(A, 20, .7, 22, WHITE, 0, y, 0); y += .7;
    box(A, 19, 2.8, 21, blueGlass, 0, y, 0);
    box(A, 2.2, .14, 21, WHITE, 10.6, y, 0); box(A, .1, 1, 21, mat(0xffffff, { transparent: true, opacity: .5 }), 11.6, y + .14, 0, false);
    y += 2.8;
  }
  box(A, 21, .8, 23, WHITE, 0, y, 0);
  box(A, 2.6, 2.6, .2, mat(0xffffff, { emissive: 0xffeed0, emissiveIntensity: .6 }), 10.2, .7, 0, false);
  sign(G, "Mr. Walker's apartments", '#9fd0ff', -136, y + 3, 35, 1.5);
  solid(town, -146, -126, 24, 46, 0, y + .8);
  // the cliff edge: a rail so nobody drops straight off the top street into the sea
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
  { id: 'isl1', name: 'Floating plot over the park', pos: new V3(16, 34, 50), flip: false },
  { id: 'isl2', name: 'Floating plot over the café', pos: new V3(124, 40, 18), flip: false },
  { id: 'isl3', name: 'Upside-down plot over first street', pos: new V3(70, 62, 22), flip: true },
  { id: 'isl4', name: 'Upside-down plot over the tennis courts', pos: new V3(118, 56, 96), flip: true },
];
ISLANDS.forEach((d, i) => {
  const q = new THREE.Quaternion(); if (d.flip) q.setFromAxisAngle(new V3(0, 0, 1), Math.PI);
  const b = makeBody(d.id, d.name, d.pos, q, { kill: -35, palette: 'normal', island: true });
  const G = b.group;
  cyl(G, 12, 11, 2, mat(0xffffff, { map: T.grass }), 0, -2, 0, 40);
  const rock = new THREE.Mesh(new THREE.ConeGeometry(11, 16, 9), mat(0x8b7d6b, { map: T.rock, flatShading: true })); rock.rotation.x = Math.PI; rock.position.y = -10; G.add(rock);
  walk(b, -8.6, 8.6, -8.6, 8.6);
  const r = rng(300 + i); for (let k = 0; k < 10; k++) { const a = r() * TAU, rr = 9 + r() * 2; const f = new THREE.Mesh(new THREE.SphereGeometry(.25, 6, 5), mat(['#ffd36b', '#ff9fb0', '#ffffff', '#b8e6ff'][k % 4])); f.position.set(Math.cos(a) * rr, .2, Math.sin(a) * rr); G.add(f); }
  addPlot(b, 0, -1, 0, d.name);
  b.spawn = { x: 0, z: 7, yaw: 0 };
});

// ---------------------------------------------------------------- moving Arduan's house
const SAVE_KEY = 'gravity-town';
const save = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; } })();
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode: no saving */ } };
let homePlot = null;
function moveHouseTo(p) {
  if (homePlot) { homePlot.taken = false; const bx = homePlot.body.boxes; bx.splice(bx.indexOf(homePlot.solid), 1); homePlot.solid = null; }
  homePlot = p; p.taken = true;
  p.solid = placeHouse(p.body, arduanHouse, p.x, p.z, p.rot, ARDUAN.w, ARDUAN.d, ARDUAN.top, 'arduan');
  save.plot = p.id; persist(); refreshPlots();
}
function doorOf() { // where to stand to go in: in the house's body's coordinates
  const d = ARDUAN.door.clone().applyAxisAngle(new V3(0, 1, 0), homePlot.rot);
  return { body: homePlot.body, x: homePlot.x + d.x, z: homePlot.z + d.z, yaw: homePlot.rot };
}
let moving = false;
function refreshPlots() { plots.forEach(p => { p.mark.visible = moving && !p.taken; }); }
moveHouseTo(plots.find(p => p.id === save.plot) || plots.find(p => p.home));

// ---------------------------------------------------------------- Arduan's room: furniture on every surface
// The room is a cube. Each of its six faces is a body of its own, so any face can be your floor. Furniture sits on
// a face, in that face's coordinates: { t: type, f: face, x, z, yaw }.
const S = 9, ROOM_O = new V3(0, -900, 0);
const FACE_N = [new V3(0, 1, 0), new V3(0, -1, 0), new V3(1, 0, 0), new V3(-1, 0, 0), new V3(0, 0, 1), new V3(0, 0, -1)];
const FACE_NAME = ['the floor', 'the ceiling', 'the left wall', 'the right wall', 'the back wall', 'the window wall'];
const roomFaces = FACE_N.map((n, i) => {
  let q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), n);
  if (i === 1) q = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), Math.PI);
  const b = makeBody('room' + i, "Arduan's room", ROOM_O.clone().addScaledVector(n, -S / 2), q, { room: true, face: i, kill: -99 });
  walk(b, -S / 2, S / 2, -S / 2, S / 2);
  return b;
});
const roomSurfaces = [];
(function buildRoom() {
  const looks = [
    mat(0xffffff, { map: T.wood, roughness: .6 }), mat(0xf7f3ea), mat(0xe6eef2), mat(0xe6eef2), mat(0xdfe8e4), mat(0xe6eef2),
  ];
  roomFaces.forEach((b, i) => {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(S, S).rotateX(-Math.PI / 2), looks[i]); pl.receiveShadow = true; pl.userData.face = i;
    b.group.add(pl); roomSurfaces.push(pl);
  });
  const shell = new THREE.Group(); shell.position.copy(ROOM_O); scene.add(shell);
  // the door on the left wall (into the house), the window on the window wall, a light in the middle of the ceiling
  const door = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.4), mat(0xffe7b0, { emissive: 0xffc35a, emissiveIntensity: .8, side: THREE.DoubleSide }));
  door.rotation.y = Math.PI / 2; door.position.set(-S / 2 + .02, -S / 2 + 1.2, 0); shell.add(door);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(.7, .08, 8, 20, Math.PI), GOLD); frame.rotation.y = Math.PI / 2; frame.position.set(-S / 2 + .04, -S / 2 + 2.4, 0); shell.add(frame);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3), new THREE.MeshBasicMaterial({ map: canvasTex(256, 168, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5f9fe0'); gr.addColorStop(1, '#f6e2c8'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.85)'; [[60, 50], [170, 80]].forEach(([x, y]) => { g.beginPath(); g.ellipse(x, y, 34, 12, 0, 0, TAU); g.fill(); });
    g.save(); g.translate(0, h); g.scale(1, -1); g.fillStyle = '#c8d8e8'; for (let i = 0; i < 9; i++) g.fillRect(i * 30 + 6, 6, 18, 30 + (i * 37 % 40)); g.restore();
    g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
  }) }));
  win.rotation.y = Math.PI; win.position.set(0, 0, S / 2 - .02); shell.add(win);
  const lamp = new THREE.PointLight(0xffe8c8, 60, 20, 1.4); shell.add(lamp);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.3, 14, 10), mat(0xfff4d8, { emissive: 0xffdca0, emissiveIntensity: 2 })); bulb.position.y = S / 2 - .4; shell.add(bulb);
})();
const FURN = {
  bed: { name: 'Bed', make(g) { box(g, 2.2, .45, 1.5, mat(0x6b5a48), 0, 0, 0); box(g, 2.1, .25, 1.4, WHITE, 0, .45, 0); box(g, 1.3, .1, 1.42, mat(0x3d4a35), .35, .7, 0); box(g, .45, .2, .9, mat(0xffffff), -.75, .7, 0); box(g, .12, 1.1, 1.5, mat(0x6b5a48), -1.1, 0, 0); } },
  desk: { name: 'Desk', make(g) { box(g, 1.7, .08, .8, mat(0xf2efe8), 0, .74, 0); [[-.8, -.35], [.8, -.35], [-.8, .35], [.8, .35]].forEach(([x, z]) => box(g, .06, .74, .06, DARK, x, 0, z)); box(g, .7, .45, .05, DARK, 0, .82, -.3); box(g, .66, .4, .02, mat(0x7fd3ff, { emissive: 0x2a8fc0, emissiveIntensity: .8 }), 0, .845, -.27, false); } },
  chair: { name: 'Chair', make(g) { box(g, .55, .07, .55, mat(0x3d4a35), 0, .46, 0); box(g, .55, .6, .07, mat(0x3d4a35), 0, .5, .25); [[-.24, -.24], [.24, -.24], [-.24, .24], [.24, .24]].forEach(([x, z]) => box(g, .05, .46, .05, GOLD, x, 0, z)); } },
  lamp: { name: 'Lamp', make(g) { cyl(g, .22, .26, .06, DARK, 0, 0, 0, 16); cyl(g, .03, .03, 1.5, GOLD, 0, .06, 0, 8); cyl(g, .18, .32, .38, mat(0xfff4d8, { emissive: 0xffd890, emissiveIntensity: 1.4 }), 0, 1.5, 0, 16); } },
  plant: { name: 'Plant', make(g) { cyl(g, .26, .2, .45, mat(0xe9dcc9), 0, 0, 0, 14); const l = new THREE.Mesh(new THREE.IcosahedronGeometry(.48, 1), mat(0x5f9a4c, { flatShading: true })); l.position.y = .85; l.scale.y = 1.3; g.add(l); } },
  shelf: { name: 'Bookshelf', make(g) { box(g, 1.4, 1.9, .4, mat(0xf2efe8), 0, 0, 0); const r = rng(4); for (let s = 0; s < 4; s++) for (let k = 0; k < 6; k++) box(g, .16, .34, .3, mat(['#c8201c', '#3f5d8a', '#ffd36b', '#6cc3c9', '#3d4a35'][r() * 5 | 0]), -.5 + k * .2, .1 + s * .46, .02, false); } },
  rug: { name: 'Rug', make(g) { const m = new THREE.Mesh(new THREE.CircleGeometry(1.3, 40).rotateX(-Math.PI / 2), mat(0x7fd3ff, { roughness: 1 })); m.position.y = .02; g.add(m); const m2 = new THREE.Mesh(new THREE.RingGeometry(.9, 1.05, 40).rotateX(-Math.PI / 2), mat(0xffd36b)); m2.position.y = .03; g.add(m2); } },
  beanbag: { name: 'Beanbag', make(g) { const m = new THREE.Mesh(new THREE.SphereGeometry(.6, 18, 12), mat(0xffd36b, { roughness: .9 })); m.scale.y = .62; m.position.y = .36; g.add(m); } },
};
const furniture = [];   // { t, f, x, z, yaw, g }
function furnMesh(t) {
  const g = new THREE.Group(); FURN[t].make(g);
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return g;
}
function putFurniture(item) {
  if (!item.g) { item.g = furnMesh(item.t); item.g.userData.item = item; }
  const lim = S / 2 - 1; item.x = clamp(item.x, -lim, lim); item.z = clamp(item.z, -lim, lim);
  item.g.position.set(item.x, .01, item.z); item.g.rotation.y = item.yaw; roomFaces[item.f].group.add(item.g);
  if (!furniture.includes(item)) furniture.push(item);
}
const saveFurniture = () => { save.furn = furniture.map(({ t, f, x, z, yaw }) => ({ t, f, x: +x.toFixed(2), z: +z.toFixed(2), yaw: +yaw.toFixed(3) })); persist(); };
(save.furn || [
  { t: 'rug', f: 0, x: 0, z: 0, yaw: 0 }, { t: 'desk', f: 0, x: 2.6, z: -3.3, yaw: 0 }, { t: 'chair', f: 0, x: 2.6, z: -2.3, yaw: 0 },
  { t: 'bed', f: 3, x: 0, z: -1.5, yaw: 0 }, { t: 'shelf', f: 4, x: -2, z: 2.5, yaw: Math.PI }, { t: 'plant', f: 1, x: 2, z: 2, yaw: 0 },
  { t: 'beanbag', f: 1, x: -1.5, z: -1, yaw: 0 }, { t: 'lamp', f: 2, x: 2, z: 2.2, yaw: 0 },
]).forEach(o => { if (FURN[o.t]) putFurniture({ ...o }); });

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
const R_PLAYER = .38;

function groundAt(b, x, z, y) {
  let g = -Infinity;
  for (const w of b.walk) if (x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1 && w.y <= y + .55 && w.y > g) g = w.y;
  for (const s of b.boxes) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && s.y1 <= y + .55 && s.y1 > g) g = s.y1;
  return g;
}
function collide(b, p) {
  for (const s of b.boxes) {
    if (p.y >= s.y1 - .3 || p.y + 1.7 <= s.y0) continue;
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
canvas.addEventListener('wheel', e => { e.preventDefault(); P.dist = clamp(P.dist * (1 + Math.sign(e.deltaY) * .1), 2.5, inRoom ? 4 : 24); }, { passive: false });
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
  if (inRoom) return "Arduan's room · standing on " + FACE_NAME[P.body.face];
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
    { label: 'The High School', sub: 'the top street', body: town, x: 20, z: -3, yaw: 0 },
    { label: 'The Middle School', sub: 'the top street', body: town, x: 92, z: -3, yaw: 0 },
    { label: "Taytum's house", sub: 'second street', body: town, x: taytumAt, z: 37, yaw: Math.PI },
    { label: 'The tennis courts', sub: 'third street', body: town, x: 112, z: 107, yaw: 0 },
    { label: "Lilith and Brayden's mansion", sub: 'the bottom of the map', body: town, x: 156, z: 106, yaw: Math.PI },
    { label: "Mr. Walker's boardwalk", sub: 'over the sea, out west', body: town, x: -112, z: 35, yaw: Math.PI / 2 },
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
    const pos = P.p, bed = furniture.find(i => i.t === 'bed' && i.f === P.body.face && Math.hypot(i.x - pos.x, i.z - pos.z) < 2.6);
    if (bed) return sleep(bed);
    if (P.body.face === 0 && pos.x < -S / 2 + 1.6 && Math.abs(pos.z) < 1.4) return leaveRoom();
    const any = furniture.find(i => i.t === 'bed');
    toast(any ? `The bed is on ${FACE_NAME[any.f]}. Look at it and press G to make it your floor, then walk to the bed and sleep.` : 'No bed! Add one from the list, anywhere you like.', 4.5);
    return;
  }
  // at Arduan's door: go in
  const d = doorOf();
  if (P.body === d.body && Math.hypot(P.p.x - d.x, P.p.z - d.z) < 2.6) return enterRoom();
  // moving the house and standing on a free plot: move it here
  if (moving) {
    const p = P.body.plots.find(p => !p.taken && Math.hypot(P.p.x - p.x, P.p.z - p.z) < 6);
    if (p) { moveHouseTo(p); fillMove(); toast("Arduan's house floats down onto this plot!"); return; }
  }
  if (P.body === town && Math.hypot(P.p.x - 119, P.p.z + 9) < 3) return toast('Walk right in: the café door is open');
  toast(moving ? 'Stand on a glowing free plot and press E to move his house there' : "Find Arduan's gold door and press E to go in");
}

// ---------------------------------------------------------------- floating from place to place
function floatTo(dest) {
  if (travel || inRoom) return;
  const S0 = toWorld(P.body, P.p), E = toWorld(dest.body, new V3(dest.x, .3, dest.z));
  const mid = S0.clone().add(E).multiplyScalar(.5);
  const ctrl = dest.body === P.body ? mid.clone().add(new V3(0, 1, 0).applyQuaternion(dispQ).multiplyScalar(20 + S0.distanceTo(E) * .25)) : mid.clone().lerp(RING_C, .5);
  const dur = reduceMotion ? 1.2 : clamp(S0.distanceTo(E) / 90, 1.8, 5);
  travel = { S: S0, E, ctrl, q0: dispQ.clone(), q1: dest.body.group.quaternion.clone(), t: 0, dur, dest, yaw0: P.yaw };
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
let returnTo = null;
function fade(text, then, hold = .45) {
  const f = $('fade'); f.textContent = text || ''; f.classList.add('on');
  setTimeout(() => { then(); setTimeout(() => f.classList.remove('on'), hold * 1000); }, reduceMotion ? 50 : 380);
}
function enterRoom() {
  closePanels();
  fade('', () => {
    const d = doorOf(); returnTo = { body: d.body, x: d.x + Math.sin(d.yaw) * 1.4, z: d.z + Math.cos(d.yaw) * 1.4, yaw: d.yaw };
    inRoom = true; P.body = roomFaces[0]; P.p.set(-S / 2 + 1.3, 0, 0); P.v.set(0, 0, 0); P.yaw = -Math.PI / 2; P.face = -Math.PI / 2; P.pitch = .05; P.dist = 4; P.fly = false;
    dispQ.copy(P.body.group.quaternion);
    document.body.classList.add('in-room'); $('decor').hidden = false; buildDecorButtons(); hintRoom();
  });
}
function leaveRoom() {
  setHolding(null);
  fade('', () => {
    inRoom = false; const r = returnTo; P.body = r.body; P.p.set(r.x, 0, r.z); P.v.set(0, 0, 0); P.yaw = r.yaw; P.dist = 8.5; P.pitch = .32;
    dispQ.copy(P.body.group.quaternion); document.body.classList.remove('in-room'); $('decor').hidden = true;
  });
}
const ray = new THREE.Raycaster(), ndc = new V2();
function flipToLook() {
  if (!inRoom || sleeping) return;
  ray.setFromCamera(new V2(0, 0), camera);
  const hit = ray.intersectObjects(roomSurfaces, false)[0];
  const f = hit ? hit.object.userData.face : 1;
  if (f === P.body.face) { toast("You're already standing on " + FACE_NAME[f]); return; }
  setFace(f); toast('Gravity flipped: ' + FACE_NAME[f] + ' is your floor now');
}
function setFace(f) {
  const nb = roomFaces[f], w = toWorld(P.body, P.p), vel = P.v.clone().applyQuaternion(P.body.group.quaternion);
  const fwd = new V3(); camera.getWorldDirection(fwd);
  P.body = nb; toLocal(nb, w, P.p); P.v.copy(vel.applyQuaternion(nb.group.quaternion.clone().invert())); P.grounded = false;
  const fl = fwd.applyQuaternion(nb.group.quaternion.clone().invert()); if (Math.hypot(fl.x, fl.z) > .05) P.yaw = Math.atan2(-fl.x, -fl.z);
  P.pitch = .1;
}
function sleep(bed) {
  sleeping = true; setHolding(null);
  const where = FACE_NAME[bed.f];
  fade('Zzz…', () => {
    P.p.set(bed.x, .7, bed.z); P.v.set(0, 0, 0);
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
  const s = surfacePoint(sh), lim = S / 2 - 1;
  roomFaces[s.f].group.add(ghost); ghost.position.set(clamp(s.x, -lim, lim), .02, clamp(s.z, -lim, lim)); ghost.rotation.y = holding.yaw; ghost.visible = true;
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
const MAP = { x0: -155, x1: 180, z0: -48, z1: 150 };
const mapBase = (() => {
  const c = document.createElement('canvas'); c.width = 480; c.height = 400; const g = c.getContext('2d');
  const sx = c.width / (MAP.x1 - MAP.x0), sz = c.height / (MAP.z1 - MAP.z0), R = (x0, x1, z0, z1) => [(x0 - MAP.x0) * sx, (z0 - MAP.z0) * sz, (x1 - x0) * sx, (z1 - z0) * sz];
  g.fillStyle = 'rgba(45,127,168,.85)'; g.beginPath(); g.roundRect(0, 0, c.width, c.height, 22); g.fill();
  g.fillStyle = '#8fbf6a'; g.fillRect(...R(-30, 178, -48, 150));
  g.fillStyle = '#c9a77a'; g.fillRect(...R(-118, -30, 32.8, 37.2)); g.fillRect(...R(-150, -118, 18, 52));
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

function step(dt, t) {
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
    p.addScaledVector(P.v, sleeping ? 0 : dt);
    collide(b, p);
    if (b.room) { const L = S / 2 - .35; p.x = clamp(p.x, -L, L); p.z = clamp(p.z, -L, L); if (p.y > S - 1.9) { p.y = S - 1.9; P.v.y = Math.min(0, P.v.y); } }
    const gh = groundAt(b, p.x, p.z, p.y);
    if (p.y <= gh && P.v.y <= 0) { p.y = gh; P.v.y = 0; P.grounded = true; if (P.fly && !b.room) { /* landing keeps you flying until you turn it off */ } }
    else P.grounded = p.y - gh < .05;
    if (p.y < b.kill) {
      if (b === town) { p.set(-112, 0, 35); toast('Splash! You fell in the sea. A wave carries you up onto the boardwalk'); }
      else { p.set(b.spawn.x, 0, b.spawn.z); toast('The breeze carries you back onto ' + (b.island ? 'the floating plot' : b.name)); }
      P.v.set(0, 0, 0);
    }
    const hs = Math.hypot(P.v.x, P.v.z); P.speed = hs;
    if (hs > .4) { const want = Math.atan2(-P.v.x, -P.v.z); let d = want - P.face; d = Math.atan2(Math.sin(d), Math.cos(d)); P.face += d * damp(dt, 12); }
    dispQ.slerp(b.group.quaternion, damp(dt, b.room ? 5 : 3));
    playerFrame.position.copy(b.group.position); playerFrame.quaternion.copy(b.group.quaternion);
  }

  // ---- the camera: behind and above you, in your own frame (so on a wall city, the wall is the ground)
  const lp = travel ? tmp.set(0, 0, 0) : P.p;
  const playerW = tmp2.copy(lp).applyQuaternion(playerFrame.quaternion).add(playerFrame.position);
  const cp = Math.cos(P.pitch), dist = inRoom ? Math.min(P.dist, 4) : P.dist;
  const off = new V3(Math.sin(P.yaw) * cp * dist, Math.max(1.5 + Math.sin(P.pitch) * dist, .5 - lp.y), Math.cos(P.yaw) * cp * dist).applyQuaternion(dispQ);   // never under the ground
  camera.position.copy(playerW).add(off);
  if (inRoom) { const c = camera.position.clone().sub(ROOM_O), L = S / 2 - .25; c.set(clamp(c.x, -L, L), clamp(c.y, -L, L), clamp(c.z, -L, L)); camera.position.copy(c.add(ROOM_O)); }
  camera.up.set(0, 1, 0).applyQuaternion(dispQ);
  camera.lookAt(new V3(0, 1.3, 0).applyQuaternion(dispQ).add(playerW));

  // ---- the character
  camLocal.copy(camera.position).sub(playerFrame.position).applyQuaternion(playerFrame.quaternion.clone().invert());
  const mode = travel ? 'air' : sleeping ? 'idle' : !P.grounded && !P.fly ? 'air' : P.speed > .5 ? 'run' : 'idle';
  Object.entries(sprites).forEach(([k, s]) => k === who
    ? s.update({ pos: lp, face: P.face, camera: { position: camLocal }, speed: P.speed, dt, grounded: P.grounded || P.fly, hide: !playing })
    : s.update({ pos: lp, face: P.face, camera: { position: camLocal }, hide: true }));
  const me = chars[who].rig;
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
dispQ.copy(town.group.quaternion);
{ // start in front of Arduan's house (or where ?at= says, for testing)
  const d = doorOf(); P.body = d.body; P.p.set(d.x + Math.sin(d.yaw) * 4, 0, d.z + Math.cos(d.yaw) * 4); P.yaw = d.yaw; P.face = d.yaw; dispQ.copy(d.body.group.quaternion);
  const at = params.get('at');
  if (at && byId[at]) { const b = byId[at]; P.body = b; P.p.set(b.spawn.x, 0, b.spawn.z); P.yaw = b.spawn.yaw; dispQ.copy(b.group.quaternion); }
}
function begin() {
  playing = true; document.body.classList.add('playing'); $('intro').hidden = true; canvas.focus?.();
  if (params.has('room')) enterRoom();
  else toast("You're outside Arduan's house. Press T to float anywhere, B to move his house, E at the gold door to go in", 5);
}
$('go').addEventListener('click', begin);
frame();
$('loading').hidden = true; $('go').hidden = false;
if (params.has('play')) begin();
window.GravityTown = { P, bodies, plots, furniture, floatTo, moveHouseTo, enterRoom, setFace, get travel() { return travel; } };
