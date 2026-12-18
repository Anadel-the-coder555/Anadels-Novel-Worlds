// Gravity Thief, the town in 3D.
// Built from Anadel's notebook map. The top street: the High School, two tall buildings, the Middle School, the
// café (from the notebook sketch: two floors, a balcony right along the front, a terrace under a sloping glass awning,
// a room with a long window and a rounded roof, and a table by the front window inside) and the ice skating rink. Below it, street
// after street of houses: Arduan's and Taytum's (the starred ones), the tennis courts, and Lilith and Brayden's
// three-story mansion at the bottom right. Off the west end, a long boardwalk over the sea to Mr. Walker's
// blue-and-white apartment building. The mansion and the apartments are walk-in, built with the family house's kit
// (estates.js).
// The town isn't an island: it's the corner of the mainland (her map's second sketch). The sea is only north and
// west; east, and south across the cove, the city carries on, and past it the deserted land (buildMainland).
//
// The gravity cities (her second page): besides the town (up), whole cities hang upside down, left, right, and on
// both diagonals with their opposites, all facing the middle of one big ring. The upside-down city has its own light
// (sea-green and peach, not purple); every other city keeps normal colours. Floating plots of land hang over the town,
// some the right way up, some upside down.
//
// Arduan's house floats: there's only one, the real family house (built by villa.js), in sage green, and
// you move it yourself onto any free plot, anywhere. Walk in the front door and up the stairs to his room, where the
// furniture floats too: put the bed on the wall or the ceiling, turn that surface into your floor, and sleep on it.
// The High School on the map is the real one (built by academy.js).
// The Middle School is the High School's little sister: a glass rotunda lobby you can walk into, and classroom wings
// with coloured fins round a courtyard behind it.
// It's the one 3D world: every game is inside it, on the holographic cabinets of the Skyfall Arcade in the park and the
// Gravity Tube's portal at the end of the High School atrium. People walk the streets and chat, and so do Arduan's family
// and friends (chat3d.js); the Council watch Arduan from their building in the sky; every car flies; buses and vans run
// a loop. Creator mode (?mode=creator) is a separate game: Your World, an upside-down town of your own to build.
//
// Every walkable place is a "body": a group with its own position and turn, and its own ground, walls and plots in
// its own coordinates, where down is always -y. You walk in your body's coordinates, so walking on a wall city is
// the same as walking in town. Coordinates in town: metres, x runs east (right on the map), z runs south (down the
// page), y is up.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { LOOKS, makeRig, makeHuman, pose, canvasTex, nameTag } from './cast3d.js';
import { FOLK, ITEMS, folkChat, councilChat, castChat, CAST_CHAT } from './chat3d.js';
import { SpriteBody, PHOTO_SHEETS } from './sprite3d.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildWorld as buildVilla, setWorld as setVillaWorld, MT as VILLA_MT } from './villa.js';
import './race3d.js';   // the two races (window.GravityRace), through portals in the park and the Academy
import './arcade3d.js';   // the Gravity Arcade's three games (window.GravityArcade), through portals in the park
import { buildAcademy, COL as ACADEMY_COL, CAM as ACADEMY_CAM, SPIN as ACADEMY_SPIN, MT as ACAD_MT, T as ACAD_T, STARS as ACAD_STARS, lockerTex as ACAD_lockerTex } from './academy.js';
import { buildMansion as kitMansion, buildApartments as kitApartments, MAN, APT } from './estates.js';
import { buildCar, setLights, setFlight } from './cars3d.js';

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
// The sky: a deep blue overhead fading to a pale haze at the horizon, the sun with its glow, and soft clouds drifting
// across it. The clouds lie on a high layer, so they bunch up and thin out towards the horizon as real ones do; each
// is lit from the sun's side and shaded underneath.
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: LIGHT.normal.sky[0].clone() }, mid: { value: LIGHT.normal.sky[1].clone() }, low: { value: LIGHT.normal.sky[2].clone() }, up: { value: new V3(0, 1, 0) },
    uSun: { value: new V3(-30, 48, 38).normalize() }, uSunCol: { value: new THREE.Color(0xfff1dc) }, uTime: { value: 0 } },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `uniform vec3 top, mid, low, up, uSun, uSunCol; uniform float uTime; varying vec3 vP;
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
    float fbm(vec2 p){ float t = 0., a = .5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 6; i++) { t += a * noise(p); p = m * p; a *= .5; } return t; }
    void main(){
      vec3 d = normalize(vP); float h = dot(d, up);
      // the blue: deepest straight up, paler and hazier down to the horizon
      vec3 c = h > .0 ? mix(mid, top, pow(smoothstep(0., .85, h), .7)) : mix(low, mid, smoothstep(-.12, 0., h));
      c = mix(c, low * 1.04, exp(-max(h, 0.) * 9.) * .55);   // the haze band along the horizon
      float sd = max(dot(d, uSun), 0.);
      c += uSunCol * (pow(sd, 6.) * .16 + pow(sd, 64.) * .35);   // the bright air round the sun
      // the clouds, on a layer high overhead
      if (h > .015) {
        vec3 e1 = normalize(abs(up.y) < .99 ? cross(up, vec3(0., 1., 0.)) : vec3(1., 0., 0.)), e2 = cross(up, e1);
        vec2 uv = vec2(dot(d, e1), dot(d, e2)) / (h + .06) * 1.15 + vec2(uTime * .006, uTime * .0025);
        float n = fbm(uv * 1.3), base = fbm(uv * .35 + 7.3);
        float cover = .42 + (base - .5) * .5;   // some patches of sky are cloudier than others
        float cl = smoothstep(cover, cover + .28, n);
        vec2 toSun = vec2(dot(uSun, e1), dot(uSun, e2)); toSun = length(toSun) > .001 ? normalize(toSun) : vec2(1., 0.);
        float shade = clamp((n - fbm((uv + toSun * .09) * 1.3)) * 3.2 + .55, 0., 1.);   // lit on the side facing the sun
        vec3 cloud = mix(vec3(.62, .67, .76), vec3(1.02, 1., .97) * (.9 + .1 * uSunCol), shade);
        cloud += uSunCol * pow(sd, 10.) * .35;   // silver linings near the sun
        float fade = smoothstep(.015, .22, h);
        c = mix(c, cloud, cl * fade * .92);
      }
      c += uSunCol * smoothstep(.99965, .99985, sd) * 3.;   // the sun itself
      gl_FragColor = vec4(c, 1.);
    }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 16), skyMat); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
const hemi = new THREE.HemisphereLight(0xdcebff, 0x8d7b62, 1.45); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
const SUN_DIR = new V3(-30, 48, 38).normalize();
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 });
sun.shadow.bias = -.0004; sun.shadow.normalBias = .04;
scene.add(sun, sun.target);

// ---------------------------------------------------------------- the loading bar
// The world is built in stages, with a breath between each so the title screen's bar (index.html) can move on.
// (Without the breaths the page couldn't redraw until the whole world was built.)
const LOAD = window.GTLoad || { set() {} };
function stage(p, text) {
  LOAD.set(p, text);
  return new Promise(r => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(go, 0)); setTimeout(go, 80); });
}
await stage(.47, 'Painting the grass and the cliffs…');

// ---------------------------------------------------------------- textures and materials
// Noise that tiles: value noise on a lattice that wraps every P cells, summed over a few octaves.
function hash2(x, y, s) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
function tileNoise(x, y, Px, Py, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const h = (a, b) => hash2(((a % Px) + Px) % Px, ((b % Py) + Py) % Py, s);
  const A = h(xi, yi), B = h(xi + 1, yi), C = h(xi, yi + 1), D = h(xi + 1, yi + 1);
  return A + (B - A) * u + (C - A) * v + (A - B - C + D) * u * v;
}
function tileFbm(x, y, Px, Py, s, o = 4) { let t = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { t += a * tileNoise(x, y, Px, Py, s + i * 7); n += a; x *= 2; y *= 2; Px *= 2; Py *= 2; a *= .5; } return t / n; }
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
// paint a canvas pixel by pixel: f(u, v) gives [r, g, b] for u, v in 0..1
function paintPixels(g, w, h, f) {
  const img = g.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = f(x / w, y / h), i = (y * w + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; }
  g.putImageData(img, 0, 0);
}
// draw something near an edge on the far side too, so the texture tiles without seams
function wrapDraw(w, h, x, y, m, draw) { const xs = [x], ys = [y]; if (x < m) xs.push(x + w); else if (x > w - m) xs.push(x - w); if (y < m) ys.push(y + h); else if (y > h - m) ys.push(y - h); for (const a of xs) for (const b of ys) draw(a, b); }
const T = {
  // grass: patches of deeper and drier green, then thousands of blades, a little clover and the odd daisy
  grass: canvasTex(512, 512, (g, w, h) => {
    const dark = [46, 78, 34], mid = [88, 128, 54], light = [118, 156, 66], dry = [150, 152, 84];
    paintPixels(g, w, h, (u, v) => {
      const n = tileFbm(u * 5, v * 5, 5, 5, 3), m = tileFbm(u * 3 + 9, v * 3, 3, 3, 21), j = (hash2(u * 4096, v * 4096, 5) - .5) * 22;
      let c = mix3(dark, mid, smooth(.28, .62, n)); c = mix3(c, light, smooth(.6, .8, n) * .7); c = mix3(c, dry, smooth(.6, .82, m) * .6);
      return [c[0] + j, c[1] + j, c[2] + j * .6];
    });
    const r = rng(11);
    for (let i = 0; i < 520; i++) { const x = r() * w, y = r() * h, s = 3 + r() * 7, rot = r() * TAU; g.fillStyle = `rgba(${36 + r() * 20 | 0},${70 + r() * 30 | 0},${28 + r() * 14 | 0},.35)`; wrapDraw(w, h, x, y, s, (a, b) => { g.beginPath(); g.ellipse(a, b, s, s * .8, rot, 0, TAU); g.fill(); }); }
    g.lineCap = 'round';
    for (let i = 0; i < 16000; i++) {
      const x = r() * w, y = r() * h, len = 3 + r() * 6, a = -Math.PI / 2 + (r() - .5) * .9, c = r(), bend = (r() - .5) * 2;
      g.strokeStyle = c > .7 ? `rgba(${140 + r() * 40 | 0},${180 + r() * 30 | 0},${90 + r() * 30 | 0},.55)` : c > .35 ? `rgba(${60 + r() * 25 | 0},${100 + r() * 30 | 0},${40 + r() * 15 | 0},.6)` : `rgba(${30 + r() * 15 | 0},${58 + r() * 20 | 0},${24 + r() * 10 | 0},.55)`;
      g.lineWidth = .8 + r() * .9;
      wrapDraw(w, h, x, y, 8, (px, py) => { g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + Math.cos(a) * len * .5 + bend, py + Math.sin(a) * len * .5, px + Math.cos(a) * len, py + Math.sin(a) * len); g.stroke(); });
    }
    for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h; g.fillStyle = r() > .6 ? 'rgba(255,240,140,.9)' : 'rgba(250,250,245,.9)'; g.beginPath(); g.arc(x, y, .9 + r() * .8, 0, TAU); g.fill(); }
  }, true),
  // rock: layers of sandstone and grey stone, bent a little, with cracks
  rock: canvasTex(256, 256, (g, w, h) => {
    const bands = [[132, 118, 98], [156, 141, 116], [112, 104, 94], [168, 152, 124], [98, 90, 82], [142, 128, 106]];
    paintPixels(g, w, h, (u, v) => {
      const warp = tileFbm(u * 4, v * 2, 4, 2, 41) * 1.6, layer = v * 9 + warp, i = Math.floor(layer), k = layer - i;
      const a = bands[((i % 6) + 6) % 6], b = bands[(((i + 1) % 6) + 6) % 6];
      let c = mix3(a, b, smooth(.75, 1, k));
      const n = tileFbm(u * 16, v * 16, 16, 16, 51, 3), j = (hash2(u * 2048, v * 2048, 9) - .5) * 26;
      c = c.map(x => x * (.82 + n * .32) + j);
      if (k < .05) c = c.map(x => x * .72);
      return c;
    });
    const r = rng(4); g.lineWidth = 1.2;
    for (let i = 0; i < 40; i++) { let x = r() * w, y = r() * h; g.strokeStyle = 'rgba(40,32,26,.45)'; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (r() - .5) * 10; y += 3 + r() * 8; g.lineTo(x, y); } g.stroke(); }
  }, true),
  // sand: warm, fine-grained, with soft wind ripples
  sand: canvasTex(256, 256, (g, w, h) => {
    paintPixels(g, w, h, (u, v) => {
      const n = tileFbm(u * 6, v * 6, 6, 6, 61, 3), rip = Math.sin((v + tileFbm(u * 3, v * 3, 3, 3, 71) * .15) * TAU * 14) * .5 + .5, j = (hash2(u * 4096, v * 4096, 3) - .5) * 30;
      const k = .88 + n * .2 + rip * .05;
      return [228 * k + j, 205 * k + j, 160 * k + j * .8];
    });
  }, true),
  // leaves: overlapping leaf shapes in many greens, for tree crowns, hedges and bushes
  leaf: canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#2f5427'; g.fillRect(0, 0, w, h);
    const r = rng(31);
    for (let i = 0; i < 3400; i++) {
      const x = r() * w, y = r() * h, s = 3 + r() * 6, a = r() * TAU, c = r();
      g.fillStyle = c > .78 ? `rgba(${130 + r() * 40 | 0},${175 + r() * 30 | 0},${80 + r() * 20 | 0},.85)` : c > .4 ? `rgba(${64 + r() * 30 | 0},${110 + r() * 30 | 0},${46 + r() * 16 | 0},.85)` : `rgba(${28 + r() * 14 | 0},${54 + r() * 18 | 0},${24 + r() * 10 | 0},.8)`;
      wrapDraw(w, h, x, y, 10, (px, py) => { g.beginPath(); g.ellipse(px, py, s, s * .42, a, 0, TAU); g.fill(); });
    }
  }, true),
  paving: canvasTex(128, 128, (g) => { g.fillStyle = '#d9d3c6'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#b9b1a2'; g.lineWidth = 3; for (let i = 0; i <= 128; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } }, true),
  planks: canvasTex(128, 128, (g) => { for (let i = 0; i < 8; i++) { const c = 150 + (i * 37 % 40); g.fillStyle = `rgb(${c},${c * .74 | 0},${c * .5 | 0})`; g.fillRect(0, i * 16, 128, 15); g.fillStyle = 'rgba(50,30,15,.5)'; g.fillRect(0, i * 16 + 15, 128, 1); } }, true),
  checker: canvasTex(128, 128, (g) => { for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#141414' : '#f4f4f2'; g.fillRect(x * 32, y * 32, 32, 32); } }, true),
  wood: canvasTex(128, 128, (g) => { for (let i = 0; i < 8; i++) { const c = 170 + (i * 53 % 30); g.fillStyle = `rgb(${c},${c * .72 | 0},${c * .5 | 0})`; g.fillRect(0, i * 16, 128, 16); g.fillStyle = 'rgba(70,40,20,.3)'; g.fillRect(0, i * 16, 128, 1); } }, true),
};
const TREE_T = {
  // bark: ridges and furrows running up the trunk, greyer on the ridges
  bark: canvasTex(128, 256, (g, w, h) => {
    paintPixels(g, w, h, (u, v) => {
      const warp = tileFbm(u * 2, v * 3, 2, 3, 81) * .9, f = Math.abs(Math.sin((u * 10 + warp * 1.4) * Math.PI));
      const n = tileFbm(u * 8, v * 16, 8, 16, 83, 3), j = (hash2(u * 1024, v * 2048, 7) - .5) * 20;
      const k = .6 + smooth(.1, .8, f) * .42 + (n - .5) * .3, grey = smooth(.55, 1, f) * 18;
      return [92 * k + grey + j, 78 * k + grey + j, 64 * k + grey + j * .8];
    });
  }, true),
  // one spray of leaves: a hundred and more leaves, each pointing out from the middle, every one its own green
  spray: canvasTex(256, 256, (g, w, h) => {
    const r = rng(57); g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(78,60,42,1)'; g.lineCap = 'round'; g.lineWidth = 2.2;
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + r() * .5; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90); g.stroke(); }
    const leaf = (x, y, s, a, c) => {
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * .55, -s * .42, s * 1.15, 0); g.quadraticCurveTo(s * .55, s * .42, 0, 0); g.fill();
      g.fillStyle = 'rgba(255,255,235,.14)'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * .55, -s * .42, s * 1.15, 0); g.closePath(); g.fill();   // the side catching the light
      g.strokeStyle = 'rgba(20,40,15,.35)'; g.lineWidth = .8; g.beginPath(); g.moveTo(0, 0); g.lineTo(s * 1.05, 0); g.stroke();   // the midrib
      g.restore();
    };
    for (let i = 0; i < 170; i++) {
      const rad = Math.sqrt(r()) * 104, a = r() * TAU, x = 128 + Math.cos(a) * rad, y = 128 + Math.sin(a) * rad;
      const s = 13 + r() * 10, dir = a + (r() - .5) * 1.4, c = r();
      const col = c > .8 ? `rgb(${120 + r() * 35 | 0},${158 + r() * 30 | 0},${62 + r() * 20 | 0})` : c > .35 ? `rgb(${66 + r() * 28 | 0},${108 + r() * 30 | 0},${42 + r() * 16 | 0})` : `rgb(${38 + r() * 16 | 0},${70 + r() * 20 | 0},${30 + r() * 12 | 0})`;
      leaf(x - Math.cos(dir) * s * .5, y - Math.sin(dir) * s * .5, s, dir, col);
    }
  }),
  // a sprig of box hedge: hundreds of small, round, glossy leaves packed tight, for hedges and clipped shrubs
  box: canvasTex(256, 256, (g, w, h) => {
    const r = rng(71); g.clearRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) {
      const rad = Math.sqrt(r()) * 112, a = r() * TAU, x = 128 + Math.cos(a) * rad, y = 128 + Math.sin(a) * rad, s = 6 + r() * 5, c = r();
      g.save(); g.translate(x, y); g.rotate(r() * TAU);
      g.fillStyle = c > .8 ? `rgb(${104 + r() * 30 | 0},${146 + r() * 30 | 0},${58 + r() * 18 | 0})` : c > .35 ? `rgb(${56 + r() * 24 | 0},${98 + r() * 26 | 0},${40 + r() * 14 | 0})` : `rgb(${30 + r() * 14 | 0},${60 + r() * 18 | 0},${26 + r() * 10 | 0})`;
      g.beginPath(); g.ellipse(0, 0, s, s * .62, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,240,.16)'; g.beginPath(); g.ellipse(-s * .2, -s * .18, s * .55, s * .28, 0, 0, TAU); g.fill();   // the shine
      g.restore();
    }
  }),
  // a cluster of flowers: five-petalled blossoms with gold middles, among a few leaves. White, so they can be tinted
  bloom: canvasTex(256, 256, (g, w, h) => {
    const r = rng(93); g.clearRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 96, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d;
      g.save(); g.translate(x, y); g.rotate(r() * TAU); g.fillStyle = `rgb(${60 + r() * 30 | 0},${104 + r() * 30 | 0},${44 + r() * 16 | 0})`;
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(12, -9, 26, 0); g.quadraticCurveTo(12, 9, 0, 0); g.fill(); g.restore(); }
    for (let i = 0; i < 30; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 90, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, s = 9 + r() * 7, rot = r() * TAU, k = 225 + r() * 30 | 0;
      for (let j = 0; j < 5; j++) { const b = rot + j / 5 * TAU; g.fillStyle = `rgb(${k},${k - 4},${k - 10})`; g.beginPath(); g.ellipse(x + Math.cos(b) * s * .55, y + Math.sin(b) * s * .55, s * .55, s * .38, b, 0, TAU); g.fill(); }
      g.fillStyle = 'rgba(120,110,100,.25)'; g.beginPath(); g.arc(x, y, s * .38, 0, TAU); g.fill();
      g.fillStyle = '#e8b93a'; g.beginPath(); g.arc(x, y, s * .2, 0, TAU); g.fill();
    }
  }),
};
const WIND = { value: 0 };   // time, for the breeze
function roadTex(vertical) {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#41444a'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#c9c4b8';
    if (vertical) { g.fillRect(0, 0, 8, 128); g.fillRect(120, 0, 8, 128); g.fillStyle = '#ecd57c'; g.fillRect(61, 0, 6, 64); }
    else { g.fillRect(0, 0, 128, 8); g.fillRect(0, 120, 128, 8); g.fillStyle = '#ecd57c'; g.fillRect(0, 61, 64, 6); }
  }, true);
}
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

// ---------------------------------------------------------------- building kits: futuristic, in the family house's style
// Every house and tower in the gravity world is built the way Arduan's house is: smooth white (or softly tinted)
// plaster, rounded slabs edged with a glowing gold line, wide glass, slim columns and a flat roof. No two neighbours
// are the same: six kinds of house, each with its own size, colours and things on the roof.
const GLOW = mat(0xf3d29a, { emissive: 0xffc067, emissiveIntensity: 1.5, roughness: .3 });
const LIT = mat(0xffe9c4, { emissive: 0xffd9a0, emissiveIntensity: .55, roughness: .2 });
const GLASS_UP = mat(0xd9e9ec, { roughness: .1, metalness: .3, emissive: 0xffe2b8, emissiveIntensity: .18 });
// a glass band: tall panes between slim white mullions, a soft sky reflection and warm light inside
const BAND = canvasTex(256, 64, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#cfe6f0'); gr.addColorStop(.55, '#8fb7cc'); gr.addColorStop(1, '#6d93a8'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,226,170,.35)'; g.fillRect(0, h * .55, w, h * .45);
  g.fillStyle = '#f6f4ef'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 3, h);
}, true);
BAND.repeat.set(1 / 9.6, 1 / 2.6);   // extruded walls take their uvs in metres: one pane every 1.2 m
const BAND_GLOW = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillRect(0, h * .5, w, h * .5); g.fillStyle = '#000'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 3, h); }, true);
BAND_GLOW.repeat.copy(BAND.repeat);
const bandMat = (tint = 0xffffff) => mat(tint, { map: BAND, emissive: 0xffd9a0, emissiveMap: BAND_GLOW, emissiveIntensity: .35, roughness: .08, metalness: .35 });
// the same band for round walls (cylinders take their uvs once round)
const BAND_C = BAND.clone(), BAND_GLOW_C = BAND_GLOW.clone(); [BAND_C, BAND_GLOW_C].forEach(t => { t.repeat.set(3, 1); t.needsUpdate = true; });
const ROUND_BAND = mat(0xffffff, { map: BAND_C, emissive: 0xffd9a0, emissiveMap: BAND_GLOW_C, emissiveIntensity: .35, roughness: .08, metalness: .35 });
const plaster = c => mat(c, { roughness: .38 });
const TOWER_R = TOWER.clone(); TOWER_R.wrapS = TOWER_R.wrapT = THREE.RepeatWrapping; TOWER_R.repeat.set(1 / 9, 1 / 42); TOWER_R.needsUpdate = true;
const TOWER_GLOW_R = TOWER_GLOW.clone(); TOWER_GLOW_R.wrapS = TOWER_GLOW_R.wrapT = THREE.RepeatWrapping; TOWER_GLOW_R.repeat.copy(TOWER_R.repeat); TOWER_GLOW_R.needsUpdate = true;
const curtain = c => mat(c, { map: TOWER_R, emissive: 0xffe8c0, emissiveMap: TOWER_GLOW_R, emissiveIntensity: .4, roughness: .15, metalness: .35 });
const LEAFY = mat(0xffffff, { map: T.leaf, roughness: .95 });

// plan shapes: a rounded rectangle centred on (cx, cz), drawn in (x, -z) so that standing it up turns it the right way
function rrect(w, d, r, cx = 0, cz = 0) {
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2; r = Math.max(.01, Math.min(r, w / 2 - .01, d / 2 - .01));
  const s = new THREE.Shape();
  s.moveTo(x0 + r, -z0); s.lineTo(x1 - r, -z0); s.quadraticCurveTo(x1, -z0, x1, -z0 - r); s.lineTo(x1, -z1 + r); s.quadraticCurveTo(x1, -z1, x1 - r, -z1);
  s.lineTo(x0 + r, -z1); s.quadraticCurveTo(x0, -z1, x0, -z1 + r); s.lineTo(x0, -z0 - r); s.quadraticCurveTo(x0, -z0, x0 + r, -z0);
  return s;
}
// stand a plan shape up as a slab from y to y + h
function rslab(g, shape, y, h, m, seg = 8) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: seg }); geo.rotateX(-Math.PI / 2); geo.translate(0, y, 0);
  const mesh = new THREE.Mesh(geo, m); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); return mesh;
}
// a rounded slab with its glowing gold edge, the family house's signature
function rplate(g, w, d, r, y, h, m, cx = 0, cz = 0) { rslab(g, rrect(w, d, r, cx, cz), y, h, m); rslab(g, rrect(w + .07, d + .07, r + .035, cx, cz), y - .05, .06, GLOW); }
function disc(g, rad, y, h, m, x = 0, z = 0, seg = 40) { return cyl(g, rad, rad, h, m, x, y, z, seg); }
function shrub(g, x, z, s, y = 0) {   // a clipped round shrub
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), LEAFY); m.position.set(x, y + s * .8, z); m.scale.y = .85; m.castShadow = true; m.receiveShadow = true; g.add(m);
}
function planterBox(g, x, z, w, d, r, y = 0) {   // a white planter full of shrubs
  box(g, w, .5, d, plaster(0xf4f2ec), x, y, z);
  for (let i = 0; i < Math.max(1, Math.round(w * d * .9)); i++) shrub(g, x + (r() - .5) * (w - .4), z + (r() - .5) * (d - .4), .28 + r() * .16, y + .35);
}
function roofExtras(g, w, d, y, r, accent) {   // what's up on the roof: solar panels, a garden, a spire or gold rings
  const k = r();
  if (k < .3) { for (let i = 0; i < 3; i++) { const p = box(g, 1.1, .06, 1.6, mat(0x1c2c4a, { metalness: .5, roughness: .25 }), -w * .25 + i * 1.3, y + .35, -d * .15, false); p.rotation.x = -.35; } }
  else if (k < .55) { planterBox(g, -w * .2, -d * .1, w * .35, d * .3, r, y); box(g, w - .6, .06, .05, mat(0xffffff, { transparent: true, opacity: .45 }), 0, y, d / 2 - .4, false); }
  else if (k < .78) { cyl(g, .07, .12, 2.6 + r() * 1.6, plaster(0xf4f2ec), w * .25, y, -d * .2, 10); const tip = new THREE.Mesh(new THREE.SphereGeometry(.16, 12, 8), GLOW); tip.position.set(w * .25, y + 3.6 + r() * 1.2, -d * .2); g.add(tip); }
  else { [[.55, .64], [.95, 1.0]].forEach(([a, b]) => { const ring = new THREE.Mesh(new THREE.RingGeometry(a, b, 40), GLOW); ring.rotation.x = -Math.PI / 2; ring.position.set(0, y + .02, 0); g.add(ring); }); box(g, 1.2, .3, 1.2, mat(accent), w * .28, y, -d * .25); }
}

// ---- windows and doors: every house has real ones, on every side
// A window pane: the sky reflected at the top, a warm room behind, a sheer curtain drawn to one side (or blinds).
function winTex(seed) {
  const r = rng(seed), W = 128, H = 160;
  const tex = canvasTex(W, H, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#d6ecf6'); gr.addColorStop(.38, '#9cc2d6'); gr.addColorStop(.6, '#6f8ea0'); gr.addColorStop(1, '#4e6676'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const room = g.createRadialGradient(w * (.3 + r() * .4), h * .7, 4, w * .5, h * .7, w * .8); room.addColorStop(0, 'rgba(255,214,150,.75)'); room.addColorStop(1, 'rgba(255,200,130,.12)'); g.fillStyle = room; g.fillRect(0, h * .35, w, h * .65);
    const kind = r();
    if (kind < .45) { const left = r() < .5, cw = w * (.22 + r() * .14); for (let x = 0; x < cw; x += 6) { g.fillStyle = `rgba(250,246,236,${.55 + (x / 6 % 2) * .15})`; g.fillRect(left ? x : w - cw + x, 0, 6, h); } }
    else if (kind < .7) { for (let y = 0; y < h * (.25 + r() * .3); y += 7) { g.fillStyle = 'rgba(244,240,230,.85)'; g.fillRect(0, y, w, 5); } }
    else { g.fillStyle = 'rgba(40,60,45,.55)'; g.beginPath(); g.ellipse(w * .78, h * .86, 16, 20, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(60,45,35,.5)'; g.fillRect(w * .73, h * .9, 14, h * .1); }
    g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(w * .15, 0); g.lineTo(w * .38, 0); g.lineTo(w * .05, h * .55); g.lineTo(0, h * .55); g.lineTo(0, h * .22); g.fill();
  });
  const glow = canvasTex(W, H, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#000'); gr.addColorStop(.45, '#000'); gr.addColorStop(1, '#bba080'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  return mat(0xffffff, { map: tex, emissive: 0xffd9a0, emissiveMap: glow, emissiveIntensity: .7, roughness: .06, metalness: .25 });
}
const PANES = [1, 2, 3, 4].map(winTex);
const FRAME_DARK = mat(0x2c3138, { roughness: .32, metalness: .55 }), FRAME_WHITE = mat(0xf7f5f0, { roughness: .3 });
const GARAGE = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#e9e6df'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) { g.fillStyle = '#c9c4ba'; g.fillRect(0, y, w, 3); g.fillStyle = '#fbfaf6'; g.fillRect(0, y + 3, w, 2); } g.fillStyle = 'rgba(150,190,210,.9)'; for (let x = 8; x < w; x += 30) g.fillRect(x, 6, 22, 20); }, true);
const doorMat = c => mat(c, { roughness: .32, metalness: .25 });
// shapes and geometries are shared: there are thousands of windows
const GEO = new Map();
function geoOf(key, make) { if (!GEO.has(key)) GEO.set(key, make()); return GEO.get(key); }
function bx(g, w, h, d, m, x, y, z, shadow = false) {
  const mesh = new THREE.Mesh(geoOf(`b${w.toFixed(2)},${h.toFixed(2)},${d.toFixed(2)}`, () => new THREE.BoxGeometry(w, h, d)), m);
  mesh.position.set(x, y + h / 2, z); mesh.castShadow = shadow; mesh.receiveShadow = true; g.add(mesh); return mesh;
}
function rr(w, h, r) { const s = new THREE.Shape(), x0 = -w / 2, x1 = w / 2; r = Math.max(.005, Math.min(r, w / 2 - .005, h / 2 - .005)); s.moveTo(x0 + r, 0); s.lineTo(x1 - r, 0); s.quadraticCurveTo(x1, 0, x1, r); s.lineTo(x1, h - r); s.quadraticCurveTo(x1, h, x1 - r, h); s.lineTo(x0 + r, h); s.quadraticCurveTo(x0, h, x0, h - r); s.lineTo(x0, r); s.quadraticCurveTo(x0, 0, x0 + r, 0); return s; }
// A window, standing on the wall at (x, y, z) and looking out along +z turned by ry: a frame round a pane, mullions,
// a white sill, and (o.glow) a gold line of light over it. o.r rounds the corners, o.panes splits it into lights.
function win(g, x, y, z, w, h, ry = 0, o = {}) {
  const k = new THREE.Group(); k.position.set(x, y, z); k.rotation.y = ry; g.add(k);
  const fr = o.frame || FRAME_DARK, rad = o.r ?? .06, f = o.fw ?? .09, key = `${w.toFixed(2)},${h.toFixed(2)},${rad.toFixed(2)}`;
  const outer = new THREE.Mesh(geoOf('wf' + key, () => new THREE.ExtrudeGeometry(rr(w, h, rad), { depth: .1, bevelEnabled: false, curveSegments: 4 })), fr); outer.receiveShadow = true; k.add(outer);
  const pane = new THREE.Mesh(geoOf('wp' + key + f, () => { const s = rr(w - f * 2, h - f * 2, Math.max(.01, rad - f * .6)), ge = new THREE.ShapeGeometry(s, 4); ge.translate(0, f, 0); const uv = ge.attributes.uv, p = ge.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, p.getY(i) / h); return ge; }), o.pane || PANES[o.seed ?? ((x * 7 + y * 3 + z * 5) & 3)]);
  pane.position.z = .105; k.add(pane);
  const n = o.panes || (w > 1.9 ? 2 : 1);
  for (let i = 1; i < n; i++) bx(k, .06, h - f * 2, .05, fr, -w / 2 + w * i / n, f, .12);
  if (o.transom) bx(k, w - f * 2, .06, .05, fr, 0, h * o.transom, .12);
  if (o.sill !== false) bx(k, w + .24, .07, .26, FRAME_WHITE, 0, -.07, .11);
  if (o.glow) bx(k, w + .1, .04, .05, GLOW, 0, h + .12, .06);
  return k;
}
// Windows along the flat part of each side of a rounded box w by d (corner radius rad), from y, h tall.
// sides: which of 'back', 'left', 'right', 'front' get them; spacing about every 2.6 m.
function sideWins(g, w, d, rad, y, h, sides = ['back', 'left', 'right'], o = {}) {
  const ww = o.w || 1.3, gap = o.gap || 2.6;
  const run = (len, place) => { const n = Math.max(1, Math.floor((len - .6) / gap)); for (let i = 0; i < n; i++) place((i - (n - 1) / 2) * Math.min(gap, (len - ww) / Math.max(1, n - 1 || 1))); };
  for (const s of sides) {
    if (s === 'back') run(w - rad * 2, u => win(g, u, y, -d / 2 - .005, ww, h, Math.PI, o));
    if (s === 'front') run(w - rad * 2, u => win(g, u, y, d / 2 + .005, ww, h, 0, o));
    if (s === 'right') run(d - rad * 2, u => win(g, w / 2 + .005, y, -u, ww, h, Math.PI / 2, o));
    if (s === 'left') run(d - rad * 2, u => win(g, -w / 2 - .005, y, u, ww, h, -Math.PI / 2, o));
  }
}
// The front door: a door leaf with a long gold handle and a strip of glass beside it in a dark frame, a canopy with
// a light under it, the house number lit up, two steps, and the path to the road. At x, on the wall at z, facing +z.
function frontDoor(g, x, z, o = {}) {
  const k = new THREE.Group(); k.position.set(x, o.y || 0, z); k.rotation.y = o.ry || 0; g.add(k);
  const c = o.color || '#2a2d33', s = o.steps ?? true, y0 = s ? .24 : 0;
  win(k, 0, y0, -.02, 1.75, 2.5, 0, { frame: o.frame || FRAME_DARK, r: .05, sill: false, pane: PANES[2], panes: 1 });
  bx(k, 1.08, 2.32, .1, doorMat(c), -.25, y0 + .09, .14, true);                          // the door itself
  bx(k, .04, 2.12, .03, mat(0x000000, { roughness: .6, transparent: true, opacity: .25 }), -.25, y0 + .19, .205);   // a groove down the middle
  bx(k, .05, 1.1, .08, GOLD, .18, y0 + .75, .22);                                      // the long handle
  bx(k, .3, .18, .04, LIT, 1.15, y0 + 1.55, .03);                                      // the lit house number
  bx(k, 2.5, .14, 1.4, FRAME_WHITE, 0, y0 + 2.62, .62, true);                         // the canopy
  bx(k, 2.54, .04, .04, GLOW, 0, y0 + 2.6, 1.32); bx(k, .5, .03, .3, LIT, 0, y0 + 2.6, .5);
  if (s) { bx(k, 2.1, .12, .9, mat(0xe8e4dc, { roughness: .5 }), 0, 0, .45, true); bx(k, 2.1, .12, .55, mat(0xe8e4dc, { roughness: .5 }), 0, .12, .28, true); }
  if (o.path !== false) bx(k, 1.6, .06, 2.6, mat(0xefece6, { roughness: .3 }), 0, 0, 2.2);
  if (o.lamps !== false) [-1.05, 1.05].forEach(dx => { bx(k, .14, .4, .12, FRAME_DARK, dx * 1.12, y0 + 1.7, .05); bx(k, .1, .3, .03, GLOW, dx * 1.12, y0 + 1.75, .12); });
  return k;
}
// a garage door: sectional panels with a row of little windows, in a dark frame, and the drive
function garage(g, x, z, w) {
  const t = GARAGE.clone(); t.repeat.set(Math.round(w / 1.2), 1); t.needsUpdate = true;
  bx(g, w + .2, 2.45, .08, FRAME_DARK, x, 0, z + .03); bx(g, w, 2.3, .1, mat(0xffffff, { map: t, roughness: .4, metalness: .2 }), x, 0, z + .06);
  bx(g, w + .4, .05, 3, mat(0xdcd8cf, { roughness: .6 }), x, 0, z + 1.6);
}
// a glass balcony rail along the front
function rail(g, w, y, z) {
  bx(g, w, 1, .04, mat(0xcfe6ee, { transparent: true, opacity: .45, roughness: .05, metalness: .3 }), 0, y, z); bx(g, w, .05, .08, GOLD, 0, y + 1, z);
  const n = Math.max(1, Math.round(w / 1.4)); for (let i = 0; i <= n; i++) bx(g, .05, 1, .06, FRAME_WHITE, -w / 2 + w * i / n, y, z);
}

// the six kinds of house. Each takes { wall, accent, door } and a random source, builds round (0, 0) with its door
// on +z, and gives back { g, w, d, top }
const HOUSE_KINDS = [
  function villaHouse({ wall, accent, door }, r) {   // like the family house: two floors, a garage, a balcony, a wide rounded roof
    const g = new THREE.Group(), w = 8.6 + r() * .8, d = 7.8 + r() * .6, rad = 1 + r() * .8;
    rslab(g, rrect(w, d, rad * .6), 0, 3, plaster(wall));
    garage(g, -w * .26, d / 2, w * .34);
    frontDoor(g, w * .1, d / 2, { color: door });
    win(g, w * .33, .7, d / 2, 1.3, 1.7, 0, { glow: true });
    sideWins(g, w, d, rad * .6, .8, 1.5);
    rplate(g, w + .4, d + .4, rad, 3, .3, plaster(wall));
    const uw = w - 1.4, ud = d - 1.4; rslab(g, rrect(uw, ud, rad * .7), 3.3, 2.6, plaster(0xf7f4ee));
    [-1, 0, 1].forEach(i => win(g, i * uw * .3, 3.75, ud / 2, 1.6, 1.85, 0, { glow: true, transom: .7 }));
    sideWins(g, uw, ud, rad * .7, 3.85, 1.5);
    rail(g, w - .4, 3.3, d / 2 + .05);
    rplate(g, w + .8, d + .8, rad + .3, 5.9, .4, plaster(0xf5f2ec));
    [[-w / 2 + .1, d / 2 + .15], [w / 2 - .1, d / 2 + .15]].forEach(([x, z]) => cyl(g, .12, .12, 3, plaster(0xf5f2ec), x, 0, z, 16));
    roofExtras(g, w, d, 6.3, r, accent);
    return { g, w: w + .8, d: d + .8, top: 6.3 };
  },
  function cantilever({ wall, accent, door }, r) {   // a small ground floor, with the upper floor reaching out over the garden
    const g = new THREE.Group(), w = 8.4 + r() * .8, d = 7.6 + r() * .6, side = r() < .5 ? -1 : 1, gw = w * .62, gx = -side * w * .19;
    rslab(g, rrect(gw, d * .82, .7, gx, -.3), 0, 3, plaster(accent));
    frontDoor(g, gx - side * gw * .22, d * .41 - .3 + .01, { color: door });
    win(g, gx + side * gw * .2, .25, d * .41 - .3 + .01, 2.1, 2.5, 0, { panes: 2, sill: false });   // sliding glass doors to the garden
    win(g, gx, .9, -d * .41 - .3, 1.4, 1.5, Math.PI); win(g, gx - side * (gw / 2 + .005), .9, -.3, 1.3, 1.5, -side * Math.PI / 2);
    rplate(g, w, d, 1.4, 3, .4, plaster(wall));
    rslab(g, rrect(w - .2, d - .2, 1.3), 3.4, 2.4, plaster(wall));
    win(g, 0, 3.9, (d - .2) / 2, w * .72, 1.35, 0, { panes: 4, glow: true, r: .2 });   // one long ribbon window
    sideWins(g, w - .2, d - .2, 1.3, 3.95, 1.3, ['back', 'left', 'right'], { r: .2 });
    rplate(g, w, d, 1.5, 5.8, .45, plaster(0xf5f2ec));
    cyl(g, .16, .16, 3, GLOW, side * (w / 2 - .7), 0, d / 2 - .7, 16);
    if (r() < .6) planterBox(g, side * (w / 2 - 1.6), d / 2 - 1.2, 1.6, 1, r);
    roofExtras(g, w, d, 6.25, r, accent);
    return { g, w, d, top: 6.25 };
  },
  function pod({ wall, accent, door }, r) {   // round: a two-floor drum ringed with tall windows, a dome on top
    const g = new THREE.Group(), rad = 3.9 + r() * .4, h = 5.6;
    disc(g, rad, 0, 2.8, plaster(wall), 0, 0, 48); disc(g, rad + .12, 2.8, .25, plaster(0xf5f2ec), 0, 0, 48); disc(g, rad + .16, 2.75, .05, GLOW, 0, 0, 48);
    disc(g, rad - .1, 3.05, h - 3.05, plaster(wall), 0, 0, 48);
    const n = 8;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + Math.PI / n;   // round the drum, missing the door
      const fx = Math.sin(a), fz = Math.cos(a);
      if (fz < .8) win(g, fx * rad, .75, fz * rad, 1.05, 1.6, a, { r: .45, sill: false });
      win(g, fx * (rad - .1), 3.45, fz * (rad - .1), 1.05, 1.55, a, { r: .45, sill: false, glow: true });
    }
    disc(g, rad + .35, h, .25, plaster(0xf5f2ec), 0, 0, 48); disc(g, rad + .39, h - .05, .06, GLOW, 0, 0, 48);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(rad * .8, 36, 14, 0, TAU, 0, Math.PI / 2), r() < .5 ? GLASS_UP : plaster(wall)); dome.position.y = h + .25; dome.scale.y = .6; dome.castShadow = true; g.add(dome);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rad * .8, .07, 6, 48), GLOW); ring.rotation.x = Math.PI / 2; ring.position.y = h + .27; g.add(ring);
    box(g, 2.6, 2.9, 1.2, plaster(accent), 0, 0, rad - .5);   // the porch round the door
    frontDoor(g, 0, rad + .1, { color: door, lamps: false });
    for (let i = 0; i < 2; i++) planterBox(g, (i ? 1 : -1) * (rad - .3), rad - .2, 1, 1, r);
    return { g, w: rad * 2, d: rad * 2, top: h + .25 + rad * .48 };
  },
  function terraces({ wall, accent, door }, r) {   // three floors stepping back, with gardens on the terraces
    const g = new THREE.Group(), w = 8.4 + r() * .6, d = 7.8 + r() * .6, rad = .9 + r() * .8;
    const lv = [[w, d, 0], [w * .8, d * .7, d * .15], [w * .58, d * .48, d * .26]];
    lv.forEach(([lw, ld, oz], i) => {
      const y = i * 2.85, iw = lw - .3, id = ld - .3, zc = -oz;
      rslab(g, rrect(iw, id, rad, 0, zc), y, 2.5, plaster(i === 1 ? accent : wall));
      const sub = new THREE.Group(); sub.position.z = zc; g.add(sub);
      if (i === 0) { frontDoor(sub, -iw * .28, id / 2, { color: door }); win(sub, iw * .18, .3, id / 2, 2.6, 2.1, 0, { panes: 3, glow: true }); }
      else win(sub, 0, y + .35, id / 2, iw * .62, 1.7, 0, { panes: i === 1 ? 3 : 2, glow: true, r: .12 });
      sideWins(sub, iw, id, rad, y + .6, 1.4);
      rplate(g, lw, ld, rad + .2, y + 2.5, .35, plaster(i === 2 ? 0xf5f2ec : 0xf7f4ee), 0, zc);
      if (i < 2) { const nf = -lv[i + 1][2] + lv[i + 1][1] / 2, f = zc + ld / 2; planterBox(g, lw * .28, (nf + f) / 2, Math.min(2, lw * .26), Math.max(.5, (f - nf) * .4), r, y + 2.85);
        const t = new THREE.Group(); t.position.z = f - .1; g.add(t); rail(t, lw * .4, y + 2.85, 0); t.position.x = -lw * .22; }
    });
    roofExtras(g, w * .58, d * .48, 8.4, r, accent);
    return { g, w, d, top: 8.9 };
  },
  function capsule({ wall, accent, door }, r) {   // one long smooth pill on two floors, with round-cornered windows
    const g = new THREE.Group(), w = 8.8 + r() * .6, d = 6.8 + r() * .8, rad = d / 2 - .02;
    rslab(g, rrect(w, d, rad), 0, 2.6, plaster(wall)); rslab(g, rrect(w + .02, d + .02, rad + .01), 2.55, .1, mat(accent, { roughness: .3 }));
    rslab(g, rrect(w, d, rad), 2.65, 2.4, plaster(wall)); rplate(g, w + .3, d + .3, rad + .15, 5.05, .45, plaster(0xf5f2ec));
    const fl = w / 2 - rad * .55;
    [-1, 1].forEach(s => { win(g, s * fl * .62, .7, d / 2, 1.5, 1.55, 0, { r: .5 }); win(g, s * fl * .62, .7, -d / 2, 1.5, 1.55, Math.PI, { r: .5 }); });
    [-1, 0, 1].forEach(i => { win(g, i * fl * .62, 3.15, d / 2, 1.5, 1.5, 0, { r: .5, glow: true }); win(g, i * fl * .62, 3.15, -d / 2, 1.5, 1.5, Math.PI, { r: .5 }); });
    [-1, 1].forEach(s => { for (const y of [.9, 3.3]) win(g, s * (w / 2 + .005), y, 0, 1.1, 1.1, s * Math.PI / 2, { r: .5, sill: false }); });   // round windows at the ends
    frontDoor(g, 0, d / 2, { color: door, steps: false }); planterBox(g, w * .32, d / 2 + .8, 1.8, .6, r);
    roofExtras(g, w * .7, d, 5.5, r, accent);
    return { g, w: w + .3, d: d + .3, top: 5.5 };
  },
  function archHouse({ wall, accent, door }, r) {   // tall, with one great framed glass arch across the front
    const g = new THREE.Group(), w = 7.8 + r() * .8, d = 7.6 + r() * .6, h = 5.8 + r() * .4;
    rslab(g, rrect(w, d, 1.4), 0, h, plaster(wall));
    const a = w * .3, top = h - .9, sh = new THREE.Shape();
    sh.moveTo(-a, 0); sh.lineTo(-a, top - a); sh.absarc(0, top - a, a, Math.PI, 0, true); sh.lineTo(a, 0); sh.lineTo(-a, 0);
    const ag = new THREE.ShapeGeometry(sh, 16), uv = ag.attributes.uv, p = ag.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + a) / (2 * a), p.getY(i) / top);
    const glass = new THREE.Mesh(ag, PANES[0]); glass.position.z = d / 2 + .02; g.add(glass);
    const rim = new THREE.Shape(); rim.moveTo(-a - .3, 0); rim.lineTo(-a - .3, top - a); rim.absarc(0, top - a, a + .3, Math.PI, 0, true); rim.lineTo(a + .3, 0); rim.lineTo(a, 0); rim.lineTo(a, top - a); rim.absarc(0, top - a, a, 0, Math.PI, false); rim.lineTo(-a, 0);
    const rm = new THREE.Mesh(new THREE.ExtrudeGeometry(rim, { depth: .3, bevelEnabled: false, curveSegments: 16 }), plaster(0xf5f2ec)); rm.position.z = d / 2; rm.castShadow = true; g.add(rm);
    const gl = new THREE.Mesh(new THREE.ExtrudeGeometry(rim, { depth: .04, bevelEnabled: false, curveSegments: 16 }), GLOW); gl.position.z = d / 2 + .3; gl.scale.set(1.02, 1.005, 1); g.add(gl);
    for (let y = 2.9; y < top; y += 1.5) bx(g, a * 2 - .05, .07, .07, FRAME_DARK, 0, y, d / 2 + .05);   // the arch's transoms
    [-a / 2, a / 2].forEach(x => bx(g, .07, top - 2.9, .07, FRAME_DARK, x, 2.9, d / 2 + .05));
    frontDoor(g, 0, d / 2 + .04, { color: door, lamps: false });
    [-1, 1].forEach(s => { win(g, s * (w / 2 - .85), .8, d / 2, .9, 1.6, 0, { r: .4 }); win(g, s * (w / 2 - .85), 3.4, d / 2, .9, 1.6, 0, { r: .4 }); bx(g, .12, h - .4, .2, mat(accent), s * (w / 2 - .02), 0, d / 2 - .4, true); });
    sideWins(g, w, d, 1.4, .8, 1.6); sideWins(g, w, d, 1.4, 3.4, 1.6, undefined, { glow: true });
    rplate(g, w + .5, d + .5, 1.6, h, .4, plaster(0xf5f2ec));
    roofExtras(g, w, d, h + .4, r, accent);
    return { g, w: w + .5, d: d + .5, top: h + .4 };
  },
];
let lastKind = -1;
// A house: front door on +z. o.kind picks one of the six; otherwise it's chosen at random, never the same as the last.
function makeHouse({ wall = '#f4efe6', roof = '#5b6470', accent, door = '#2a2d33', seed = 1, kind } = {}) {
  const r = rng(seed);
  let k = kind ?? (r() * HOUSE_KINDS.length | 0); if (kind == null && k === lastKind) k = (k + 1 + (r() * (HOUSE_KINDS.length - 1) | 0)) % HOUSE_KINDS.length;
  lastKind = k;
  return HOUSE_KINDS[k]({ wall, accent: accent || roof, door }, r);
}
// a lot on a body: put a house there and make it solid. Houses go in the body's house group (merged later), if it has one.
function placeHouse(b, house, x, z, rot, w, d, top, tag) {
  house.position.set(x, 0, z); house.rotation.y = rot; (b.houses || b.group).add(house);
  const sw = Math.abs(Math.sin(rot)) > .5;
  const hw = (sw ? d : w) / 2, hd = (sw ? w : d) / 2;
  return solid(b, x - hw, x + hw, z - hd, z + hd, 0, top, tag);
}
// A tower: a rounded curtain of windows, white floor plates every few storeys edged in gold light, and a crown.
// Some twist a little as they rise, some step in.
function tower(b, x, z, w, d, h, color, crown, seed = (x * 31 + z * 17) | 0) {
  const r = rng(seed), g = new THREE.Group(); g.position.set(x, 0, z); (b.houses || b.group).add(g);
  const rad = Math.min(w, d) * (.18 + r() * .25), twist = r() < .4 ? (r() - .5) * .5 : 0, taper = r() < .35;
  const plates = Math.max(2, Math.round(h / 7));
  for (let i = 0; i < plates; i++) {
    const y0 = h * i / plates, y1 = h * (i + 1) / plates, k = taper ? 1 - i / plates * .25 : 1;
    const part = new THREE.Group(); part.rotation.y = twist * i / plates; g.add(part);
    rslab(part, rrect(w * k, d * k, rad * k), y0, y1 - y0 - .35, curtain(color));
    rplate(part, w * k + .7, d * k + .7, rad * k + .35, y1 - .35, .35, WHITE);
  }
  const kt = taper ? .75 : 1;
  if (crown) { cyl(g, w * .28 * kt, w * .34 * kt, 2.2, GLASS, 0, h, 0, 32); const ring = new THREE.Mesh(new THREE.TorusGeometry(w * .42 * kt, .12, 8, 48), GLOW); ring.rotation.x = Math.PI / 2; ring.position.y = h + 3; g.add(ring); cyl(g, .12, .12, 5, GOLD, 0, h + 2.2, 0, 8); }
  else { const top = new THREE.Mesh(new THREE.SphereGeometry(Math.min(w, d) * .3 * kt, 28, 10, 0, TAU, 0, Math.PI / 2), GLASS_UP); top.position.y = h; top.scale.y = .5; g.add(top); }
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

await stage(.55, "Building Arduan's house…");
// ---------------------------------------------------------------- Arduan's house: the real family house
// Built by villa.js, then trimmed to the house and its front garden (villa.js also draws a street, neighbours,
// hedges and far-off hills, which the town doesn't need). Villa coordinates: the house fills x 0–16,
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

// ---------------------------------------------------------------- buildings that float
// Arduan's house, his friends' houses and the city's landmarks can each be floated to another plot: it lifts off
// its lot, sails through the air and settles down on the new one, and the camera follows it there. A mover's group
// is placed with its middle on the plot's middle, turned to the plot's road; its solid boxes ({x0..z1, y0, y1}) are
// in that group's own coordinates, and are turned and placed onto the plot's body when it lands.
const MOVERS = [];
function makeMover(o) {
  const m = { plot: null, solids: [], walks: [], walkS: [], ...o };
  if (!m.local) { const [w, d, h] = m.box; m.local = [{ x0: -w / 2, x1: w / 2, z0: -d / 2, z1: d / 2, y0: 0, y1: h }]; }
  if (m.merge !== false) mergeStatic(m.g);
  MOVERS.push(m); if (m.home) setMover(m, m.home);
  return m;
}
// Small movers fit any plot, big ones any but the small. The huge ones (the schools and the like) only fit a lot at
// least as big as they are, and on one of the big lots anything has to fit inside it.
function extent(m) {
  if (m.hw == null) { m.hw = Math.max(...m.local.map(b => Math.max(-b.x0, b.x1))); m.hd = Math.max(...m.local.map(b => Math.max(-b.z0, b.z1))); }
  return m;
}
const fits = (m, p) => p.on ? m !== p.on : m.size === 'huge' || p.size === 'huge' ? p.size !== 'small' && extent(m).hw <= p.hw + .5 && m.hd <= p.hd + .5 : m.size === 'small' || p.size !== 'small';
function liftMover(m) {
  if (!m.plot) return;
  const b = m.plot.body, gone = new Set(m.solids), goneW = new Set(m.walkS);
  b.boxes = b.boxes.filter(s => !gone.has(s)); if (goneW.size) b.walk = b.walk.filter(w => !goneW.has(w));
  m.solids = []; m.walkS = []; m.plot.taken = null; m.plot = null;
}
function setMover(m, p) {
  liftMover(m);
  m.plot = p; p.taken = m;
  const py = p.y || 0;
  p.body.group.add(m.g); m.g.position.set(p.x, py, p.z); m.g.quaternion.setFromAxisAngle(new V3(0, 1, 0), p.rot); m.g.updateMatrixWorld(true);
  const a = new V3(), c = new V3(), up = new V3(0, 1, 0);
  const turn = bx => { a.set(bx.x0, 0, bx.z0).applyAxisAngle(up, p.rot); c.set(bx.x1, 0, bx.z1).applyAxisAngle(up, p.rot); return [p.x + Math.min(a.x, c.x), p.x + Math.max(a.x, c.x), p.z + Math.min(a.z, c.z), p.z + Math.max(a.z, c.z)]; };
  m.solids = m.local.map(bx => solid(p.body, ...turn(bx), bx.y0 + py, bx.y1 + py, m.id));
  m.walkS = m.walks.map(w => { const [x0, x1, z0, z1] = turn(w), s = { x0, x1, z0, z1, y: w.y + py }; p.body.walk.push(s); return s; });
  if (m.onPlace) m.onPlace(p);
}
// A big place's own town coordinates (where it was first built) ⇄ the coordinates of the body it stands on now.
// toOrig gives null when you aren't on its body (or it's in the air).
function toOrig(m, v, out = new V3()) {
  const p = m.plot; if (!p || P.body !== p.body) return null;
  return out.set(v.x - p.x, v.y - (p.y || 0), v.z - p.z).applyAxisAngle(UP, -p.rot).add(new V3(m.ox, 0, m.oz));
}
function fromOrig(m, x, y, z, out = new V3()) { const p = m.plot; return out.set(x - m.ox, y, z - m.oz).applyAxisAngle(UP, p.rot).add(new V3(p.x, p.y || 0, p.z)); }
// Stacking: any building can float onto the roof of another. A roof is a plot of its own, made when it's wanted, on
// the same body as the building under it and as high as its top. Nothing can float out from under something stacked
// on it: float the top one off first.
const topOf = m => Math.max(m.top || 0, ...m.local.map(b => b.y1));
function roofPlot(base) {
  const p = base.plot; if (!p) return null;
  const r = base.roof ||= { id: 'roof:' + base.id, on: base, size: 'roof', taken: null, label: 'On top of ' + base.name.replace(/^The /, 'the ') };
  return Object.assign(r, { body: p.body, x: p.x, z: p.z, rot: p.rot, y: (p.y || 0) + topOf(base) });
}
const stackedOn = m => MOVERS.find(o => o.plot && o.plot.on === m);
// the flight: up off its lot, across in a long arc, and gently down onto the new plot, a ring of gold light under it
let flight = null;
const FLIGHT_GLOW = new THREE.MeshBasicMaterial({ color: 0xffd89a, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
function flyMover(m, p) {
  if (flight || p.taken || !fits(m, p) || (m.id === 'arduan' && inRoom)) return false;
  { const top = stackedOn(m); if (top) { toast(`${top.name} ${verb(top, 'is', 'are')} sitting on top of ${m.name.replace(/^The /, 'the ')}. Float ${verb(top, 'it', 'them')} off first`, 4); return false; } }
  scene.updateMatrixWorld();
  const p0 = m.g.getWorldPosition(new V3()), q0 = m.g.getWorldQuaternion(new THREE.Quaternion());
  liftMover(m); scene.attach(m.g); p.taken = m;
  const bq = p.body.group.getWorldQuaternion(new THREE.Quaternion()), bp = p.body.group.getWorldPosition(new V3());
  const q1 = bq.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), p.rot));
  const p1 = new V3(p.x, p.y || 0, p.z).applyQuaternion(bq).add(bp);
  const up0 = new V3(0, 1, 0).applyQuaternion(q0), up1 = new V3(0, 1, 0).applyQuaternion(bq), D = p0.distanceTo(p1), H = 22 + D * .22;
  const r = (m.hw ? Math.hypot(m.hw, m.hd) * .8 : Math.max(...m.local.map(b => Math.max(Math.abs(b.x0), Math.abs(b.x1), Math.abs(b.z0), Math.abs(b.z1))))) * 1.05;
  const glow = new THREE.Mesh(new THREE.RingGeometry(r * .55, r, 64).rotateX(-Math.PI / 2), FLIGHT_GLOW); glow.position.y = -.4; m.g.add(glow);
  const top = Math.max(m.top || 0, ...m.local.map(b => b.y1));
  if (m.onLift) m.onLift();
  flight = { m, p, p0, p1, q0, q1, c1: p0.clone().addScaledVector(up0, H), c2: p1.clone().addScaledVector(up1, H), up0, up1, t: 0, hold: 0,
    dur: reduceMotion ? 1.6 : clamp(4.2 + D / 70, 4.5, 11), glow, top, cam: camera.position.clone(), seen: new V3() };
  closePanels(); toast(m.name + verb(m, ' lifts off its lot and floats', ' lift off their lot and float') + ' away to ' + p.label + '…', 4);
  return true;
}
function stepFlight(dt, t) {
  const f = flight, m = f.m;
  if (f.t < 1) {
    f.t = Math.min(1, f.t + dt / f.dur);
    const k = f.t * f.t * (3 - 2 * f.t), u = 1 - k;   // slow to lift off, slow to settle
    m.g.position.set(0, 0, 0).addScaledVector(f.p0, u * u * u).addScaledVector(f.c1, 3 * u * u * k).addScaledVector(f.c2, 3 * u * k * k).addScaledVector(f.p1, k * k * k);
    const wob = Math.sin(f.t * Math.PI) * (reduceMotion ? 0 : 1);   // a gentle sway in the air
    m.g.quaternion.slerpQuaternions(f.q0, f.q1, k).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * 1.7) * .035 * wob, 0, Math.sin(t * 1.3) * .05 * wob)));
    f.glow.material.opacity = .45 + Math.sin(t * 6) * .2; f.glow.scale.setScalar(1 + Math.sin(t * 4) * .06);
    if (f.t >= 1) land();
  } else if ((f.hold += dt) > 1.6) flight = null;   // a moment to see it settled, then back to you
  // the camera: off to one side of its path, a little above, turning to keep it in view
  const up = f.up0.clone().lerp(f.up1, Math.min(1, f.t * 1.3)).normalize();
  const mid = m.g.getWorldPosition(new V3()).addScaledVector(up, f.top * .45);
  const along = f.p1.clone().sub(f.p0); along.addScaledVector(up, -along.dot(up)); if (along.lengthSq() < 1) along.set(1, 0, 0).applyQuaternion(f.q0); along.normalize();
  const side = new V3().crossVectors(up, along).normalize(), R = 18 + Math.max(f.top * 1.6, (f.m.hd || 0) * 1.5);
  const want = mid.clone().addScaledVector(side, R).addScaledVector(along, -R * .55).addScaledVector(up, R * .45);
  f.cam.lerp(want, damp(dt, 1.8)); f.seen.lerp(mid, f.t === 0 ? 1 : damp(dt, 6));
  camera.position.copy(f.cam); camera.up.copy(up); camera.lookAt(f.seen.lengthSq() ? f.seen : mid);
}
function land() {
  const { m, p, glow } = flight; m.g.remove(glow); glow.geometry.dispose();
  p.taken = null; setMover(m, p);
  if (m.id !== 'arduan') { (save.movers ||= {})[m.id] = p.id; persist(); }
  if (m.onLand) m.onLand();
  toast(m.name + verb(m, ' settles', ' settle') + ' down on ' + p.label.replace(/^The /, 'the ') + '. Float there to visit ' + verb(m, 'it', 'them') + '.', 4.5);
  refreshPlots(); if (!$('move').hidden) fillMove();
}

// ---------------------------------------------------------------- plots: free land for Arduan's house
const plots = [];
const plotMarkGeo = new THREE.RingGeometry(12.4, 13.2, 64); plotMarkGeo.rotateX(-Math.PI / 2);
const plotMarkMat = new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: .85, side: THREE.DoubleSide, fog: false });
function addPlot(b, x, z, rot, label, o = {}) {
  const size = o.size || 'big';
  const mark = new THREE.Group(); mark.position.set(x, .08, z); mark.visible = false; b.group.add(mark);
  // a lot's half width and depth (along its own road, and back from it): a big plot is about 26 m across
  const hw = o.hw || (size === 'small' ? 6 : 13), hd = o.hd || hw;
  if (size === 'small') mark.scale.set(.46, 1, .46);
  if (size === 'huge') { mark.scale.set(hw / 12.8, 1, hd / 12.8); mark.rotation.y = rot; }
  mark.add(new THREE.Mesh(plotMarkGeo, plotMarkMat));
  const pad = new THREE.Mesh(new THREE.CircleGeometry(12.4, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: .16, fog: false })); mark.add(pad);
  const t = nameTag(size === 'huge' ? 'Free lot (big)' : 'Free plot', '#ffd36b'); t.material.depthTest = true; t.scale.set(size === 'huge' ? 6 * 12.8 / hw : 6, 1.5, 1); t.position.y = 5; mark.add(t);
  const p = { id: o.id || b.id + ':' + b.plots.length, body: b, x, z, rot, label, mark, taken: null, size, hw, hd };
  b.plots.push(p); plots.push(p); return p;
}

// ---------------------------------------------------------------- big places that float
// The two schools, the ice rink, the tennis courts, Lilith and Brayden's mansion and Mr. Walker's apartments are built
// straight into the town. To float one, everything its building code adds to the town (meshes, solids, walkable floors,
// zones, trees, lamps and walk-in areas) is gathered into one group round the middle of its lot, `area` (x0..z1, in the
// town's coordinates, where it was first built). Its old lot becomes a big lot of its own size, free for anything else
// once it has floated away. Code that still thinks in the town's coordinates (camera walls, the ice, the lift, the doors)
// asks toOrig() where you are as if the place had never moved, and fromOrig() to turn a spot back.
const BIG = {};
const verb = (m, one, many) => m.plural ? many : one;   // 'The tennis courts stand here', 'The rink stands here'
function bigPlace(id, name, area, build, o = {}) {
  const n = { h: town.houses.children.length, g: town.group.children.length, b: town.boxes.length, w: town.walk.length, z: town.zones.length, t: TREES.length, l: LAMPS.length, e: ESTATES.length };
  build();
  const ox = (area.x0 + area.x1) / 2, oz = (area.z0 + area.z1) / 2, hw = (area.x1 - area.x0) / 2, hd = (area.z1 - area.z0) / 2;
  const g = new THREE.Group(), gh = new THREE.Group(); g.add(gh);
  const shift = c => { c.position.x -= ox; c.position.z -= oz; c.updateMatrix(); };
  town.houses.children.slice(n.h).forEach(c => { shift(c); gh.add(c); });
  town.group.children.slice(n.g).forEach(c => { shift(c); g.add(c); });
  const loc = s => ({ ...s, x0: s.x0 - ox, x1: s.x1 - ox, z0: s.z0 - oz, z1: s.z1 - oz });
  const local = town.boxes.splice(n.b).map(loc), walks = town.walk.splice(n.w).map(loc);
  const zones = town.zones.splice(n.z), estates = ESTATES.splice(n.e);
  const trees = TREES.splice(n.t).map(([x, z, k]) => [x - ox, z - oz, k]), lamps = LAMPS.splice(n.l).map(([x, z]) => [x - ox, z - oz]);
  if (trees.length) plantTrees({ group: g }, trees);
  if (lamps.length) plantLamps({ group: g }, lamps);
  mergeStatic(gh, o.skip || []);
  const lot = addPlot(town, ox, oz, 0, o.lot, { size: 'huge', id: 'town:' + id, hw, hd });
  const m = makeMover({ id, name, g, local, walks, size: 'huge', merge: false, hw, hd, ox, oz, area, zones, estates, top: o.top, home: lot, onLand: o.onLand, plural: o.plural });
  BIG[id] = m; return m;
}
// a travel stop by a big place, wherever it stands now: (x, y, z, yaw) in its own town coordinates
function bigDest(id, x, y, z, yaw, label, sub) {
  const m = BIG[id]; if (!m || !m.plot) return null;
  const v = fromOrig(m, x, y, z), moved = m.plot !== m.home;
  return { label, sub: moved ? m.plot.label : sub, body: m.plot.body, x: v.x, y: v.y, z: v.z, yaw: yaw + m.plot.rot };
}

// ---- the sea: moving water drawn by its own shader. Several swells and finer ripples bend the surface; looking
// across it you see the sky reflected (the same sky as overhead), looking down you see into deep blue water that turns
// turquoise in the shallows by the cliffs and the beach, with a glitter of sun, foam breaking at the foot of the
// cliffs, and the odd whitecap.
const SEA = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 }, uSun: { value: SUN_DIR.clone() },
    top: skyMat.uniforms.top, mid: skyMat.uniforms.mid, low: skyMat.uniforms.low, up: skyMat.uniforms.up,
    fogColor: { value: scene.fog.color }, fogNear: { value: scene.fog.near }, fogFar: { value: scene.fog.far },
  },
  vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `
    uniform float uTime, fogNear, fogFar; uniform vec3 uSun, top, mid, low, up, fogColor; varying vec3 vW;
    float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f); return mix(mix(hsh(i), hsh(i + vec2(1, 0)), u.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), u.x), u.y); }
    // the finer ripples fade out with distance (fine detail far off only flickers)
    float waves(vec2 p, float t, float d){
      float s = sin(dot(p, vec2(.12, .05)) + t * 1.1) * .35 + sin(dot(p, vec2(-.07, .15)) + t * 1.4) * .25;
      float m = 1. - smoothstep(60., 260., d), f = 1. - smoothstep(10., 70., d);
      s += (sin(dot(p, vec2(.31, -.22)) + t * 2.1) * .12 + sin(dot(p, vec2(-.45, -.38)) + t * 2.7) * .07) * (.4 + .6 * m);
      s += (vn(p * .25 + vec2(t * .2, t * .12)) - .5) * .45 + (vn(p * .7 - vec2(t * .35, -t * .2)) - .5) * .22 * m + (vn(p * 1.6 + vec2(t * .6, t * .45)) - .5) * .08 * f;
      return s;
    }
    float sdBox(vec2 p, vec2 a, vec2 b, float r){ vec2 c = (a + b) * .5, e = (b - a) * .5 - r, q = abs(p - c) - e; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
    void main(){
      vec2 p = vW.xz; float t = uTime, dist = length(cameraPosition - vW);
      float e = .3 + dist * .004, h0 = waves(p, t, dist);
      vec3 N = normalize(vec3(-(waves(p + vec2(e, 0.), t, dist) - h0) / e * .7, 1., -(waves(p + vec2(0., e), t, dist) - h0) / e * .7));
      N = normalize(mix(N, vec3(0., 1., 0.), smoothstep(150., 1000., dist) * .6));   // calmer far off, so it doesn't shimmer
      vec3 V = normalize(cameraPosition - vW);
      float fres = .02 + .98 * pow(1. - max(dot(N, V), 0.), 5.);
      vec3 R = reflect(-V, N); float hy = abs(dot(R, up));
      vec3 sky = hy > .12 ? mix(mid, top, smoothstep(.12, .7, hy)) : mix(low, mid, smoothstep(-.05, .12, hy));
      float cliff = min(sdBox(p, vec2(-30., -250.), vec2(178., 150.), 3.), min(sdBox(p, vec2(178., -250.), vec2(9000., 9000.), 3.), min(sdBox(p, vec2(-30., 214.), vec2(9000., 9000.), 3.), sdBox(p, vec2(138., 150.), vec2(9000., 9000.), 3.))));   // the town and the mainland
      float shore = min(cliff, min(sdBox(p, vec2(-64., 114.), vec2(-28., 170.), 9.), sdBox(p, vec2(-40., 146.), vec2(120., 177.), 9.)));
      float shallow = 1. - smoothstep(0., 34., shore);
      vec3 body = mix(vec3(.02, .13, .23), vec3(.04, .27, .38), smoothstep(-.3, .45, h0) * .7);
      body = mix(body, vec3(.12, .5, .52), shallow * .85);
      body += vec3(.02, .07, .06) * max(dot(N, normalize(vec3(uSun.x, .0, uSun.z))), 0.);
      vec3 col = mix(body, sky, fres);
      float sd = max(dot(R, uSun), 0.);
      col += vec3(1., .95, .85) * (pow(sd, 300.) * 2. + pow(sd, 30.) * .15);
      float fn = vn(p * .9 + vec2(t * .5, -t * .3)) * vn(p * 2.3 - vec2(t * .4, t * .2));
      float foam = (1. - smoothstep(0., 3. + sin(t * 1.2 + cliff * .7) * 1.2, cliff)) * smoothstep(.1, .3, fn + .12);
      foam += smoothstep(.66, .76, h0 * .7 + fn) * .3 * (1. - smoothstep(150., 500., dist));
      col = mix(col, vec3(.9, .95, .96), clamp(foam, 0., 1.) * .8);
      col = mix(col, pow(fogColor, vec3(1. / 2.2)), smoothstep(fogNear, fogFar, dist));
      gl_FragColor = vec4(col, 1.);
    }`,
});

// ---- the land: grass on top, broken into patches of deeper and drier green so it never looks tiled, and cliffs of
// layered rock that bulge and fold, mossy at the top and dark and wet where the sea meets them
const grassTiles = new Map();   // the grass, repeated n times across a face whose uvs run 0 to 1
function grassTiled(n) { if (!grassTiles.has(n)) { const t = T.grass.clone(); t.repeat.set(n, n); t.needsUpdate = true; grassTiles.set(n, t); } return grassTiles.get(n); }
function noise2(x, z, s = 1) { return tileFbm(x, z, 1 << 20, 1 << 20, s, 4); }
function buildLand(G) {
  const W = 208, D = 400, CX = 74, CZ = -50;   // the land runs from x -30 to 178 and z -250 to 150
  T.grass.repeat.set(1, 1);
  const top = new THREE.PlaneGeometry(W, D, 104, 200).rotateX(-Math.PI / 2);
  { const p = top.attributes.position, uv = top.attributes.uv, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + CX, z = p.getZ(i) + CZ, n = noise2(x * .035, z * .035, 3), m = noise2(x * .09 + 40, z * .09, 9);
      const k = .78 + n * .42, dry = smooth(.55, .8, m) * .22;
      col[i * 3] = k * (1 + dry * .5); col[i * 3 + 1] = k * (1 + dry * .1); col[i * 3 + 2] = k * (1 - dry * .4);
      uv.setXY(i, x / 9, -z / 9);   // a 9 m tile of grass
    }
    top.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
  const lawn = new THREE.Mesh(top, mat(0xffffff, { map: T.grass, vertexColors: true, roughness: .95, bumpMap: T.grass, bumpScale: 1.2 }));
  lawn.position.set(CX, 0, CZ); lawn.receiveShadow = true; G.add(lawn);
  // the cliffs: a box whose sides are pushed out by noise (the same push for a corner shared by two sides)
  const geo = new THREE.BoxGeometry(W, 14, D, 70, 10, 133), p = geo.attributes.position, uv = geo.attributes.uv, col = new Float32Array(p.count * 3), nrm = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ex = Math.abs(Math.abs(x) - W / 2) < .01, ez = Math.abs(Math.abs(z) - D / 2) < .01;
    const wy = y - 7, t = smooth(0, 2.2, -wy);   // world y: 0 at the top edge
    const u = x + z, n = noise2(u * .06, wy * .16, 13), n2 = noise2(u * .25, wy * .5, 17);
    const push = t * (n * 3.2 + n2 * .8 - .6);
    if (ex) p.setX(i, x + Math.sign(x) * push);
    if (ez) p.setZ(i, z + Math.sign(z) * push);
    // texture in metres, so the rock layers run level all the way round
    if (Math.abs(nrm.getY(i)) < .5) uv.setXY(i, (ex ? z : x) / 12, wy / 7);
    const moss = 1 - smooth(0, 1.6, -wy), wet = smooth(-9.5, -11.5, wy), k = .9 + n2 * .2;
    col[i * 3] = k * (1 - moss * .45 - wet * .45); col[i * 3 + 1] = k * (1 - moss * .12 - wet * .4); col[i * 3 + 2] = k * (1 - moss * .5 - wet * .3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const cliff = new THREE.Mesh(geo, mat(0xffffff, { map: T.rock, vertexColors: true, roughness: .92, bumpMap: T.rock, bumpScale: 2 }));
  cliff.position.set(CX, -7.03, CZ); cliff.receiveShadow = true; cliff.castShadow = true; G.add(cliff);
  // boulders fallen at the foot of the cliffs, half in the water
  const rk = rng(88), bould = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 1), mat(0xffffff, { map: T.rock, roughness: .95 }), 140), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 140; i++) {
    const side = rk() * 4 | 0, a = rk(), out = 2.5 + rk() * 5;
    let x, z; if (side === 0) { x = CX - W / 2 - out; z = CZ - D / 2 + a * D; } else if (side === 1) { x = CX + W / 2 + out; z = CZ - D / 2 + a * D; } else if (side === 2) { z = CZ - D / 2 - out; x = CX - W / 2 + a * W; } else { z = CZ + D / 2 + out; x = CX - W / 2 + a * W; }
    if ((side === 0 && z > 108) || (side === 3 && x < 124)) continue;   // the beach is here
    const s = .6 + rk() * 1.8; q.setFromEuler(e.set(rk() * 3, rk() * 3, rk() * 3)); m4.compose(new V3(x, -11.2 + s * .3, z), q, new V3(s, s * (.6 + rk() * .4), s * (.8 + rk() * .5))); bould.setMatrixAt(i, m4);
  }
  bould.castShadow = bould.receiveShadow = true; G.add(bould);
}

// ---------------------------------------------------------------- the Skyfall Arcade: every Gravity Thief game, inside the town
// One world, with the games inside it. In the park stands the Skyfall Arcade, a glass hall under a floating white roof.
// Inside, each game is its own little arcade machine: a dark cabinet with a holographic screen playing the game's
// attract loop, a hologram of the game turning in the air above it, and a ring of light on the floor in front. Walk up
// to one and press E to play: Skyline Sprint and the Gravity Tube (race3d.js), Orbit Hop, Skyfall and Gravity Cube
// (arcade3d.js). The Gravity Tube's portal still glows at the end of the High School's atrium, as it always has.
const ARCADE_C = { x: 14, z: 54 };
const HALL = { x0: 3, x1: 25, z0: 44, z1: 64, H: 6.2, door: [12, 16] };
const PORTALS = [
  { game: 'tube', name: 'Gravity Tube', tag: 'GRAVITY TUBE', a: 0xff5fd2, b: 0x9b6bff, x: 20, z: -94.1, y: .02, face: 0, in: 'high' },   // inside the High School: it floats with it
  { game: 'skyfall', name: 'Skyfall', tag: 'SKYFALL', a: 0xffb36b, b: 0xff8fb8, x: 14, z: 62.2, face: Math.PI, arcade: true, cab: true },
  { game: 'skyline', name: 'Skyline Sprint', tag: 'SKYLINE SPRINT', a: 0x7ff6ff, b: 0xffd36b, x: 8.5, z: 62.2, face: Math.PI, cab: true },
  { game: 'cube', name: 'Gravity Cube', tag: 'GRAVITY CUBE', a: 0xff8fe6, b: 0xb48cff, x: 19.5, z: 62.2, face: Math.PI, arcade: true, cab: true },
  { game: 'orbit', name: 'Orbit Hop', tag: 'ORBIT HOP', a: 0x7fd6a0, b: 0x8fa8ff, x: 4.8, z: 54, face: Math.PI / 2, arcade: true, cab: true },
  { game: 'tube', name: 'Gravity Tube', tag: 'GRAVITY TUBE', a: 0xff5fd2, b: 0x9b6bff, x: 23.2, z: 54, face: -Math.PI / 2, cab: true },
];
const hexOf = n => '#' + n.toString(16).padStart(6, '0');
function swirlTex(a, b) {
  return canvasTex(256, 256, (g) => {
    const rg = g.createRadialGradient(128, 128, 4, 128, 128, 128);
    rg.addColorStop(0, 'rgba(255,255,255,.95)'); rg.addColorStop(.35, hexOf(a) + 'cc'); rg.addColorStop(.8, hexOf(b) + '88'); rg.addColorStop(1, hexOf(b) + '00');
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (let i = 0; i < 7; i++) { g.strokeStyle = i % 2 ? 'rgba(255,255,255,.5)' : hexOf(a) + 'aa'; g.lineWidth = 7 - i * .6; g.beginPath(); for (let k = 0; k < 60; k++) { const u = k / 59, r = 10 + u * 110, th = i * .9 + u * 4.2; k ? g.lineTo(128 + Math.cos(th) * r, 128 + Math.sin(th) * r) : g.moveTo(128 + Math.cos(th) * r, 128 + Math.sin(th) * r); } g.stroke(); }
  });
}
// a cabinet's screen: the game's attract loop, drawn once on a tall canvas that scrolls (see animatePortals)
function screenTex(Pt) {
  const r = rng(Pt.x * 7 + Pt.z), A = hexOf(Pt.a), B = hexOf(Pt.b);
  const t = canvasTex(256, 512, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h); bg.addColorStop(0, '#0b0f24'); bg.addColorStop(.5, '#1a1240'); bg.addColorStop(1, '#0b0f24'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${.2 + r() * .6})`; g.fillRect(r() * w, r() * h, 2, 2); }
    g.lineWidth = 4; g.strokeStyle = A; g.fillStyle = B;
    if (Pt.game === 'skyline') { for (let k = 0; k < 2; k++) for (let x = 0; x < w; x += 26) { const bh = 40 + r() * 120, y = k * 256 + 250 - bh; g.strokeRect(x + 3, y, 20, bh); } g.fillRect(0, 252, w, 4); g.fillRect(0, 508, w, 4); }
    else if (Pt.game === 'orbit') { for (let k = 0; k < 6; k++) { const x = 40 + r() * 176, y = k * 86 + 40, rr = 14 + r() * 18; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill(); g.beginPath(); g.ellipse(x, y, rr * 2, rr * .6, -.4, 0, TAU); g.stroke(); } }
    else if (Pt.game === 'skyfall') { for (let k = 0; k < 26; k++) { const x = r() * w, y = r() * h, l = 20 + r() * 50; const gr = g.createLinearGradient(x, y - l, x, y); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, k % 2 ? A : B); g.strokeStyle = gr; g.beginPath(); g.moveTo(x, y - l); g.lineTo(x, y); g.stroke(); g.fillStyle = '#fff'; g.fillRect(x - 3, y - 3, 6, 6); } }
    else if (Pt.game === 'cube') { for (let k = 0; k < 14; k++) { const x = 20 + r() * 200, y = r() * h, s = 18 + r() * 24; g.strokeStyle = k % 2 ? A : B; g.strokeRect(x, y, s, s); g.strokeRect(x + s * .3, y - s * .3, s, s); g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * .3, y - s * .3); g.moveTo(x + s, y); g.lineTo(x + s * 1.3, y - s * .3); g.stroke(); } }
    else { for (let k = 0; k < 8; k++) { g.strokeStyle = k % 2 ? A : B; g.beginPath(); g.ellipse(128, k * 64 + 32, 110 - (k % 4) * 20, 26, 0, 0, TAU); g.stroke(); } }
  }, true);
  return t;
}
function titleTex(Pt) {
  return canvasTex(512, 128, (g, w, h) => {
    g.font = '700 54px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = hexOf(Pt.a); g.shadowBlur = 18; g.fillStyle = '#ffffff'; g.fillText(Pt.tag, w / 2, h / 2);
  });
}
const holoMat = (c, o = .5) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
function buildPortals() {
  const G = town.group, { x0, x1, z0, z1, H } = HALL, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, [d0, d1] = HALL.door;
  // the hall: a white plinth, glass walls on slim gold posts, a white roof floating over them, its name in light
  for (let i = TREES.length - 1; i >= 0; i--) { const [x, z] = TREES[i]; if (x > x0 - 3 && x < x1 + 3 && z > z0 - 4 && z < z1 + 3) TREES.splice(i, 1); }
  rslab(G, rrect(x1 - x0 + 1, z1 - z0 + 1, 2.2, cx, cz), 0, .12, WHITE); rslab(G, rrect(x1 - x0 + 1.07, z1 - z0 + 1.07, 2.25, cx, cz), .08, .05, GLOW);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - .4, z1 - z0 - .4).rotateX(-Math.PI / 2), mat(0x1c1f2e, { roughness: .25, metalness: .4 })); floor.position.set(cx, .13, cz); floor.receiveShadow = true; G.add(floor);
  walk(town, x0, x1, z0, z1, .13);
  for (let x = x0 + 2; x < x1 - 1; x += 2) { const ln = box(G, .04, .01, z1 - z0 - 1, holoMat(0x7f9cff, .35), x, .14, cz, false); ln.renderOrder = 1; }
  const glassW = mat(0xd9ecf2, { transparent: true, opacity: .3, roughness: .05, metalness: .4, depthWrite: false, side: THREE.DoubleSide });
  const wall = (ax, az, bx2, bz, solidToo = true) => { const len = Math.hypot(bx2 - ax, bz - az), m = box(G, len, H, .08, glassW, (ax + bx2) / 2, .12, (az + bz) / 2, false); m.rotation.y = -Math.atan2(bz - az, bx2 - ax); if (solidToo) solid(town, Math.min(ax, bx2) - .15, Math.max(ax, bx2) + .15, Math.min(az, bz) - .15, Math.max(az, bz) + .15, 0, H); };
  wall(x0, z0, d0, z0); wall(d1, z0, x1, z0); wall(x0, z1, x1, z1); wall(x0, z0, x0, z1); wall(x1, z0, x1, z1);
  box(G, d1 - d0, H - 3.2, .08, glassW, (d0 + d1) / 2, 3.32, z0, false);
  [[x0, z0], [x1, z0], [x0, z1], [x1, z1], [d0, z0], [d1, z0], [cx, z1], [x0, cz], [x1, cz]].forEach(([x, z]) => cyl(G, .1, .1, H, GOLD, x, .12, z, 10));
  rplate(G, x1 - x0 + 3, z1 - z0 + 3, 3, H + .12, .5, WHITE, cx, cz);
  // inside, the back and side walls are dark, lined with neon, so the screens glow
  const darkW = mat(0x14152a, { roughness: .4, metalness: .3 }), neonA = mat(0xffffff, { emissive: 0xff8fb8, emissiveIntensity: 1.6 }), neonB = mat(0xffffff, { emissive: 0x7ff6ff, emissiveIntensity: 1.6 });
  box(G, x1 - x0 - .6, H - .2, .1, darkW, cx, .12, z1 - .25, false); box(G, .1, H - .2, z1 - z0 - 6, darkW, x0 + .25, .12, cz + 2.6, false); box(G, .1, H - .2, z1 - z0 - 6, darkW, x1 - .25, .12, cz + 2.6, false);
  [[3.6, neonA], [4.6, neonB]].forEach(([y, m]) => { box(G, x1 - x0 - .7, .05, .05, m, cx, y, z1 - .33, false); box(G, .05, .05, z1 - z0 - 6, m, x0 + .33, y, cz + 2.6, false); box(G, .05, .05, z1 - z0 - 6, m, x1 - .33, y, cz + 2.6, false); });
  box(G, d1 - d0 + .6, .06, .06, GLOW, (d0 + d1) / 2, 3.25, z0 - .06, false);
  sign(G, 'Skyfall Arcade', '#ffb36b', cx, H + 2.2, z0, 1.6);
  { const lt = new THREE.PointLight(0xb48cff, 26, 22, 1.4); lt.position.set(cx, H - .6, cz); G.add(lt); }
  // the cabinets
  PORTALS.forEach(Pt => {
    if (Pt.cab) return buildCabinet(G, Pt);
    const g = new THREE.Group(); g.position.set(Pt.x, Pt.y || 0, Pt.z);
    g.rotation.y = Pt.face ?? Math.atan2(ARCADE_C.x - Pt.x, ARCADE_C.z - Pt.z);
    const glow = (c, k = 2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: .3 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, .1, 40), mat(0xefece6, { roughness: .25 })); base.position.y = .05; base.receiveShadow = true; g.add(base);
    const baseRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, .035, 8, 60), glow(Pt.a)); baseRing.rotation.x = Math.PI / 2; baseRing.position.y = .11; g.add(baseRing);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, .1, 14, 64), glow(Pt.a, 2.4)); ring.position.y = 1.6; g.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.08, .045, 10, 64, Math.PI * 1.4), glow(Pt.b, 2.2)); ring2.position.y = 1.6; g.add(ring2);
    const ring3 = new THREE.Mesh(new THREE.TorusGeometry(1.42, .03, 8, 64, Math.PI * .9), glow(Pt.b, 2)); ring3.position.y = 1.6; g.add(ring3);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.18, 48), new THREE.MeshBasicMaterial({ map: swirlTex(Pt.a, Pt.b), transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false }));
    disc.position.y = 1.6; g.add(disc);
    const n = 70, pos = new Float32Array(n * 3), seeds = [];
    for (let i = 0; i < n; i++) seeds.push([Math.random() * TAU, 1.3 + Math.random() * .5, Math.random()]);
    const pts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: Pt.b, size: .07, transparent: true, opacity: .9, depthWrite: false }));
    pts.position.y = 1.6; pts.frustumCulled = false; g.add(pts);
    const light = new THREE.PointLight(Pt.a, 6, 7, 1.6); light.position.set(0, 1.6, .6); g.add(light);
    const tag = nameTag(Pt.tag, hexOf(Pt.a)); tag.material.depthTest = true; tag.scale.set(2.4, .6, 1); tag.position.y = 3.35; g.add(tag);
    if (Pt.in) { const m = BIG[Pt.in]; g.position.x -= m.ox; g.position.z -= m.oz; m.g.add(g); } else G.add(g);
    Object.assign(Pt, { g, ring2, ring3, disc, pts, seeds, cool: 0, hint: false });
  });
  town.zones.unshift({ x0: x0 - 1, x1: x1 + 1, z0: z0 - 1, z1: z1 + 1, name: 'The Skyfall Arcade, in the park' });
}
// an arcade machine: its screen faces +z in its own coordinates (turned by Pt.face)
function buildCabinet(G, Pt) {
  const g = new THREE.Group(); g.position.set(Pt.x, .13, Pt.z); g.rotation.y = Pt.face; G.add(g);
  const shell = mat(0x15162a, { roughness: .3, metalness: .6 }), edge = mat(0xffffff, { emissive: Pt.a, emissiveIntensity: 1.6 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.1, 1.9, .9, 3, .12), shell); body.position.set(0, .95, -.1); body.castShadow = true; g.add(body);
  const top = new THREE.Mesh(new RoundedBoxGeometry(1.14, .32, 1.05, 3, .1), shell); top.position.set(0, 2.05, -.02); g.add(top);
  [-1, 1].forEach(sd => { const e = new THREE.Mesh(new THREE.BoxGeometry(.03, 1.95, .03), edge); e.position.set(sd * .56, 1.05, .36); g.add(e); });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.0, .08, .42), shell); deck.position.set(0, 1.02, .42); deck.rotation.x = .25; g.add(deck);
  const stick = new THREE.Mesh(new THREE.SphereGeometry(.06, 12, 8), mat(Pt.b, { emissive: Pt.b, emissiveIntensity: .8 })); stick.position.set(-.24, 1.13, .44); g.add(stick);
  [0, .14, .28].forEach((dx, i) => { const btn = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .03, 14), mat(i % 2 ? Pt.a : Pt.b, { emissive: i % 2 ? Pt.a : Pt.b, emissiveIntensity: 1.2 })); btn.position.set(.06 + dx, 1.1, .45); btn.rotation.x = .25; g.add(btn); });
  // the screen, tilted back, and the hologram of it floating out in front, flickering
  const tex = screenTex(Pt); tex.repeat.set(1, .5);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.86, .74), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.set(0, 1.55, .36); scr.rotation.x = -.18; g.add(scr);
  const holo = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: .32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  holo.position.set(0, 2.85, .3); g.add(holo);
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.3, 1.1)), new THREE.LineBasicMaterial({ color: Pt.a, transparent: true, opacity: .8 })); frame.position.copy(holo.position); g.add(frame);
  const title = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .35), new THREE.MeshBasicMaterial({ map: titleTex(Pt), transparent: true, depthWrite: false, toneMapped: false })); title.position.set(0, 2.2, .5); g.add(title);
  // a little hologram of the game turning over the cabinet
  const icon = new THREE.Group(); icon.position.set(0, 3.75, .1); g.add(icon);
  const im = holoMat(Pt.a, .75), im2 = holoMat(Pt.b, .6);
  if (Pt.game === 'orbit') { icon.add(new THREE.Mesh(new THREE.SphereGeometry(.18, 16, 12), im)); const ring = new THREE.Mesh(new THREE.TorusGeometry(.34, .02, 6, 40), im2); ring.rotation.x = 1.2; icon.add(ring); }
  else if (Pt.game === 'cube') { icon.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.4, .4, .4)), new THREE.LineBasicMaterial({ color: Pt.a }))); icon.add(new THREE.Mesh(new THREE.BoxGeometry(.2, .2, .2), im2)); }
  else if (Pt.game === 'skyfall') { const st = new THREE.Mesh(new THREE.OctahedronGeometry(.26, 0), im); st.scale.y = 1.5; icon.add(st); }
  else if (Pt.game === 'skyline') { [-.15, 0, .15].forEach((x, i) => { const b = new THREE.Mesh(new THREE.BoxGeometry(.11, .25 + i % 2 * .2, .11), i % 2 ? im : im2); b.position.x = x; icon.add(b); }); }
  else { const tb = new THREE.Mesh(new THREE.TorusGeometry(.25, .07, 10, 32), im); icon.add(tb); }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.05, .4, 1.4, 20, 1, true), holoMat(Pt.a, .12)); beam.position.set(0, 3.0, .1); g.add(beam);
  // a ring of light on the floor in front, where you stand to play
  const pad = new THREE.Mesh(new THREE.RingGeometry(.45, .55, 40).rotateX(-Math.PI / 2), holoMat(Pt.a, .7)); pad.position.set(0, .02, 1.3); g.add(pad);
  const light = new THREE.PointLight(Pt.a, 4, 5, 1.6); light.position.set(0, 1.7, .9); g.add(light);
  { const s = Math.sin(Pt.face), c = Math.cos(Pt.face), hw = Math.abs(c) * .6 + Math.abs(s) * .55, hd = Math.abs(s) * .6 + Math.abs(c) * .55;
    solid(town, Pt.x - hw, Pt.x + hw, Pt.z - hd, Pt.z + hd, 0, 2.2); }
  Object.assign(Pt, { g, tex, holo, frame, icon, pad, cool: 0, hint: false, ph: Pt.x * .37 });
}
function animatePortals(t) {
  PORTALS.forEach(Pt => {
    if (Pt.cab) {   // the screens scroll their attract loops, the holograms flicker and turn
      Pt.tex.offset.y = (t * .05 + Pt.ph) % 1;
      const fl = reduceMotion ? 1 : .8 + Math.sin(t * 13 + Pt.ph) * .08 + (Math.sin(t * 3.1 + Pt.ph * 3) > .97 ? -.4 : 0);
      Pt.holo.material.opacity = .32 * fl; Pt.frame.material.opacity = .8 * fl;
      Pt.icon.rotation.y = t * 1.2; Pt.icon.position.y = 3.75 + Math.sin(t * 1.6 + Pt.ph) * .08;
      Pt.pad.material.opacity = .45 + Math.sin(t * 3 + Pt.ph) * .25;
      return;
    }
    Pt.ring2.rotation.z = t * 1.7; Pt.ring3.rotation.z = -t * 1.1; Pt.disc.rotation.z = -t * 1.3;
    const a = Pt.pts.geometry.attributes.position;
    Pt.seeds.forEach(([th, r, u], i) => { const k = (u + t * .35) % 1, rr = r * (1 - k * .85), q = th + t * (1.5 + u); a.setXYZ(i, Math.cos(q) * rr, Math.sin(q) * rr, (k - .5) * .4); });
    a.needsUpdate = true;
  });
}
// walking into a portal: a hint when you're close, the game when you step onto it. At a cabinet: a hint, and E plays.
let inGame = false;
// where a portal stands now, in its body's coordinates (one inside a big place goes wherever that place has floated)
function portalAt(Pt) {
  if (!Pt.in) return { body: town, x: Pt.x, y: Pt.y || 0, z: Pt.z, a: Pt.cab ? Pt.face : Pt.g.rotation.y };
  const m = BIG[Pt.in]; if (!m.plot) return null;
  const v = fromOrig(m, Pt.x, Pt.y || 0, Pt.z); return { body: m.plot.body, x: v.x, y: v.y, z: v.z, a: Pt.g.rotation.y + m.plot.rot };
}
// the cabinet you're standing in front of, if any
function cabinetNear() {
  if (P.body !== town) return null;
  return PORTALS.find(Pt => Pt.cab && Math.hypot(P.p.x - (Pt.x + Math.sin(Pt.face) * 1.3), P.p.z - (Pt.z + Math.cos(Pt.face) * 1.3)) < 1.3) || null;
}
function checkPortals(dt) {
  if (travel || inRoom || inGame || flight) return;
  PORTALS.forEach(Pt => {
    Pt.cool = Math.max(0, Pt.cool - dt);
    const at = portalAt(Pt); if (!at || at.body !== P.body) return;
    if (Pt.cab) {
      const d = Math.hypot(P.p.x - (Pt.x + Math.sin(Pt.face) * 1.3), P.p.z - (Pt.z + Math.cos(Pt.face) * 1.3));
      if (d < 1.3 && !Pt.hint) { Pt.hint = true; toast(`${Pt.name}: ${isTouch ? 'tap E' : 'press E'} to play`); } else if (d > 2.2) Pt.hint = false;
      return;
    }
    const d = Math.hypot(P.p.x - at.x, P.p.z - at.z), low = Math.abs(P.p.y - at.y) < 2.5;
    if (d < 4 && low && !Pt.hint && !Pt.cool) { Pt.hint = true; toast(`${Pt.name}: walk into the portal to play`); } else if (d > 5) Pt.hint = false;
    if (!Pt.cool && low && d < .85) playGame(Pt);
  });
}
function playGame(Pt) {
  if (inGame || !Pt) return;
  const api = Pt.arcade ? window.GravityArcade : window.GravityRace;
  if (!api) { toast('The game is still warming up…'); return; }
  inGame = true; keys.clear(); hold.clear(); stick.id = null; stick.dx = stick.dy = 0; $('stick').classList.remove('on');
  if (P.fly) toggleFly();
  closePanels(); document.body.classList.add('in-game');
  if (document.pointerLockElement) document.exitPointerLock?.();
  const onExit = () => {   // back where you were: in front of the cabinet, or out of the portal facing away from it
    const at = portalAt(Pt) || { body: town, x: Pt.x, y: Pt.y || 0, z: Pt.z, a: Pt.g.rotation.y }, a = at.a;
    P.body = at.body; P.v.set(0, 0, 0); dispQ.copy(bodyQ(at.body));
    if (Pt.cab) { P.p.set(at.x + Math.sin(a) * 1.5, .13, at.z + Math.cos(a) * 1.5); P.yaw = P.face = a; }
    else { P.p.set(at.x + Math.sin(a) * 2.6, at.y, at.z + Math.cos(a) * 2.6); P.yaw = P.face = a + Math.PI; }
    Pt.cool = 1.5; Pt.hint = true; inGame = false; keys.clear(); clock.getDelta();
    document.body.classList.remove('in-game');
    toast(Pt.cab ? 'Back in the Skyfall Arcade. Press E to play again, or try another machine' : 'Back in the town. Walk into any portal to play again');
  };
  if (Pt.arcade) api.start({ game: Pt.game, who, onExit });
  else api.start({ game: Pt.game, runner: who, muted: false, back: 'Back to the town', onExit });
}

// The beach's outline, in town (x, z): from the bottom of the ramp, out round the corner and along the south cliffs.
const BEACH_PTS = [[-30, 116], [-40, 113], [-52, 117], [-61, 128], [-64, 142], [-61, 158], [-50, 168], [-30, 174], [0, 176], [30, 177], [60, 176], [90, 174], [110, 170], [120, 162], [118, 154], [105, 148], [60, 147], [10, 147], [-24, 147], [-28, 140], [-28, 126]];
// a smooth closed outline, pushed out by `grow` metres all round (for the wet sand and the foam)
function beachShape(grow) {
  const curve = new THREE.SplineCurve(BEACH_PTS.map(([x, z]) => new V2(x, z)).concat([new V2(...BEACH_PTS[0])]));
  const pts = curve.getSpacedPoints(160); pts.pop();
  let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p.x * q.y - q.x * p.y; });
  const sgn = area > 0 ? 1 : -1;
  const out = pts.map((p, i) => { const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length], tx = b.x - a.x, tz = b.y - a.y, l = Math.hypot(tx, tz) || 1; return new V2(p.x + sgn * tz / l * grow, -(p.y - sgn * tx / l * grow)); });
  return new THREE.Shape(out);
}

// ---------------------------------------------------------------- the mainland (Anadel's notebook map)
// The town is not an island. It sits on the corner of a much bigger land: the sea (the wavy line on her map) is only
// to the north and the west. East of the town, and south of it across a little cove by the beach, the city keeps
// going, block after block of more buildings; and past the city the deserted land runs on, empty and dry, to the
// horizon. In town coordinates: the town is x -30 to 178, z -250 to 150. The mainland is everything east of x 178
// and south of the cove (z 214), with the sea's coast running on along z -250 and x -30.
const MAIN = {
  coveX: 138, coveZ: 214,   // the cove: between the town's south cliff (z 150), x -30 and x 138, and the south city (z 214)
  edge: 760,                // how far out (see mOut) you can walk: past it an old fence
  far: 3400,                // the land runs on this far, well into the haze
};
// is (x, z) on the mainland (not the town's own plateau, not the cove, not the sea)?
const onMain = (x, z) => x >= -30 && z >= -250 && !(x < 178 && z < 150) && !(x < MAIN.coveX && z < MAIN.coveZ);
// how far out from the town: 0 at its east edge or the cove, growing east and south
const mOut = (x, z) => Math.max(x - 178, z - 150, 0);
// how far from the sea (the north coast, the west coast and the cove's shores)
function seaDist(x, z) {
  let d = Math.min(z + 250, x + 30);
  d = Math.min(d, Math.hypot(Math.max(0, -30 - x, x - MAIN.coveX), Math.max(0, 150 - z, z - MAIN.coveZ)));   // the cove
  return Math.max(d, 0);
}
// the ground's height: flat through the city and the near part of the deserted land, then dunes rising in the haze
function mainH(x, z) {
  const k = smooth(MAIN.edge + 10, MAIN.edge + 420, mOut(x, z)) * smooth(0, 90, seaDist(x, z));
  if (k <= 0) return 0;
  const n = noise2(x * .0045, z * .0045, 5), ridge = 1 - Math.abs(n * 2 - 1);
  return k * (ridge * ridge * 22 + noise2(x * .014 + 7, z * .014, 6) * 5);
}

// building faces: rows of windows, a bay every 4 m and a floor every 3.5 m (the uvs run in bays and floors)
const FACADE = canvasTex(128, 128, (g) => {
  const r = rng(71); g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 64) for (let x = 0; x < 128; x += 64) {
    g.fillStyle = r() > .7 ? '#a9c4d6' : '#7d98b2'; g.fillRect(x + 7, y + 12, 50, 40);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 7, y + 12, 50, 5);
  }
  g.fillStyle = '#e0dcd2'; g.fillRect(0, 60, 128, 4); g.fillRect(0, 124, 128, 4);
}, true);
const FACADE_GLOW = canvasTex(128, 128, (g) => { const r = rng(71); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 128; y += 64) for (let x = 0; x < 128; x += 64) { g.fillStyle = r() > .7 ? '#fff' : '#1a1a1a'; g.fillRect(x + 7, y + 12, 50, 40); } }, true);

// A block of plain buildings, all merged into one mesh: a box each (its uvs in bays and floors, so every window is the
// same size whatever the building), its own tint, a white roof slab and a line of gold light round the top.
function skyline(G, list) {
  const walls = [], roofs = [], glows = [], c = new THREE.Color();
  list.forEach(({ x, z, w, d, h, tint, roof }) => {
    const g = new THREE.BoxGeometry(w, h, d).translate(x, h / 2, z), uv = g.attributes.uv, col = new Float32Array(uv.count * 3);
    c.set(tint);
    for (let i = 0; i < uv.count; i++) {
      const f = i >> 2;   // the box's faces, four corners each: +x, -x, +y, -y, +z, -z
      const across = f < 2 ? d : w;
      if (f === 2 || f === 3) uv.setXY(i, .02, .02); else uv.setXY(i, uv.getX(i) * across / 8, uv.getY(i) * h / 7);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); walls.push(g);
    if (roof) {
      roofs.push(new THREE.BoxGeometry(w + 1.2, .5, d + 1.2).translate(x, h + .25, z));
      glows.push(new THREE.BoxGeometry(w + 1.3, .12, d + 1.3).translate(x, h - .05, z));
    } else roofs.push(new THREE.BoxGeometry(w * .5, 2.4, d * .5).translate(x, h + 1.2, z));   // a plant room on the roof
  });
  const add = (geos, m, shadow) => { if (!geos.length) return; const mesh = new THREE.Mesh(mergeGeometries(geos), m); mesh.castShadow = shadow; mesh.receiveShadow = true; G.add(mesh); geos.forEach(g => g.dispose()); };
  add(walls, new THREE.MeshStandardMaterial({ map: FACADE, emissive: 0xffe2b0, emissiveMap: FACADE_GLOW, emissiveIntensity: .3, vertexColors: true, roughness: .35, metalness: .15 }), true);
  add(roofs, WHITE, true); add(glows, GLOW, false);
}

// a stretch of cliff along one of the mainland's coasts: layered rock, pushed out by noise, mossy at the top and
// wet at the waterline, from the ground down into the sea. (ax, az) to (bx, bz), with the sea on the side `out` points to.
function coastCliff(G, ax, az, bx, bz, out) {
  const len = Math.hypot(bx - ax, bz - az), segs = Math.max(4, Math.round(len / 3));
  const geo = new THREE.PlaneGeometry(len, 15, segs, 10), p = geo.attributes.position, uv = geo.attributes.uv, col = new Float32Array(p.count * 3);
  const tx = (bx - ax) / len, tz = (bz - az) / len;
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i) + len / 2, y = p.getY(i) - 7.5 + .02;   // y 0 at the top, down to -15
    const wx = ax + tx * s, wz = az + tz * s, u = wx + wz;
    const t = smooth(0, 2.2, -y), n = noise2(u * .06, y * .16, 13), n2 = noise2(u * .25, y * .5, 17);
    const push = t * (n * 3.2 + n2 * .8 - .3);
    p.setXYZ(i, wx + out[0] * push, y, wz + out[1] * push);
    uv.setXY(i, s / 12, y / 7);
    const moss = 1 - smooth(0, 1.6, -y), wet = smooth(-9.5, -11.5, y), k = .9 + n2 * .2;
    col[i * 3] = k * (1 - moss * .45 - wet * .45); col[i * 3 + 1] = k * (1 - moss * .12 - wet * .4); col[i * 3 + 2] = k * (1 - moss * .5 - wet * .3);
  }
  // face the sea: flip the winding if the plane's front looks the other way
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const front = [-tz, tx];   // the plane, laid along the coast, faces this way once its corners are placed
  if (front[0] * out[0] + front[1] * out[1] < 0) { const ix = geo.index.array; for (let i = 0; i < ix.length; i += 3) { const a = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = a; } }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat(0xffffff, { map: T.rock, vertexColors: true, roughness: .92, bumpMap: T.rock, bumpScale: 2 }));
  m.receiveShadow = true; G.add(m);
}

function buildMainland(G, road) {
  const r = rng(404);
  // ---- the ground: one sheet over the whole mainland, fine near the town and coarse out in the haze, cut exactly
  // along the coasts. Grass through the city, turning dry, then sand and dust.
  const xs = [], zs = [];
  for (let x = -30; x < 1000; x += 8) xs.push(x); for (let x = 1000; x <= MAIN.far; x += 40) xs.push(x);
  for (let z = -250; z < 1000; z += 8) zs.push(z); for (let z = 1000; z <= MAIN.far; z += 40) zs.push(z);
  const NX = xs.length, pos = new Float32Array(NX * zs.length * 3), uvG = new Float32Array(NX * zs.length * 2), col = new Float32Array(NX * zs.length * 3);
  zs.forEach((z, j) => xs.forEach((x, i) => {
    const v = j * NX + i, m = mOut(x, z), h = mainH(x, z);
    pos[v * 3] = x; pos[v * 3 + 1] = h; pos[v * 3 + 2] = z;
    uvG[v * 2] = x / 9; uvG[v * 2 + 1] = -z / 9;
    const n = noise2(x * .035, z * .035, 3), dry = smooth(330, 470, m), shade = .78 + n * .42;
    // grass: the town's own patchy green, drying to straw; sand: pale, with darker dust in the hollows
    const sandK = smooth(470, 520, m), dip = smooth(0, 10, h);
    const gr = [shade * (1 + dry * .5), shade * (1 - dry * .05), shade * (1 - dry * .55)];
    const sd = [.92 + n * .16 - (1 - dip) * .06 * sandK, .86 + n * .14 - (1 - dip) * .08 * sandK, .8 + n * .12];
    for (let c = 0; c < 3; c++) col[v * 3 + c] = gr[c] + (sd[c] - gr[c]) * sandK;
  }));
  const grassIx = [], sandIx = [];
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2; if (!onMain(cx, cz)) continue;
    const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1, list = mOut(cx, cz) < 495 ? grassIx : sandIx;
    list.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uvG, 2)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex([...grassIx, ...sandIx]); geo.addGroup(0, grassIx.length, 0); geo.addGroup(grassIx.length, sandIx.length, 1);
  geo.computeVertexNormals();
  const sandT = T.sand.clone(); sandT.needsUpdate = true; sandT.repeat.set(9 / 5, 9 / 5);   // the uvs are in 9 m tiles; sand tiles every 5 m
  const ground = new THREE.Mesh(geo, [mat(0xffffff, { map: T.grass, vertexColors: true, roughness: .95, bumpMap: T.grass, bumpScale: 1.2 }), mat(0xffffff, { map: sandT, vertexColors: true, roughness: 1 })]);
  ground.position.y = -.005; ground.receiveShadow = true; G.add(ground);

  // ---- the coasts: the cliff runs on along the north and the west, and round the cove
  coastCliff(G, 178, -250, MAIN.far, -250, [0, -1]);              // the north coast, on east from the town's
  coastCliff(G, -30, MAIN.coveZ, -30, MAIN.far, [-1, 0]);         // the west coast of the south city
  coastCliff(G, -30, MAIN.coveZ, MAIN.coveX, MAIN.coveZ, [0, -1]); // the cove's south shore
  coastCliff(G, MAIN.coveX, 150, MAIN.coveX, MAIN.coveZ, [-1, 0]); // the cove's east shore
  { // boulders at the foot of the new cliffs, half in the water
    const bould = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 1), mat(0xffffff, { map: T.rock, roughness: .95 }), 160), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 160; i++) {
      const side = i % 4, a = r(), o = 2.5 + r() * 5; let x, z;
      if (side === 0) { x = 180 + a * 900; z = -250 - o; } else if (side === 1) { x = -30 - o; z = MAIN.coveZ + 4 + a * 800; }
      else if (side === 2) { x = -26 + a * (MAIN.coveX + 22); z = MAIN.coveZ - o; } else { x = MAIN.coveX - o; z = 152 + a * 60; }
      const s = .6 + r() * 1.8; q.setFromEuler(e.set(r() * 3, r() * 3, r() * 3)); m4.compose(new V3(x, -11.2 + s * .3, z), q, new V3(s, s * (.6 + r() * .4), s * (.8 + r() * .5))); bould.setMatrixAt(i, m4);
    }
    bould.castShadow = bould.receiveShadow = true; G.add(bould);
  }

  // ---- where you can walk: all of it, out to the old fence, with a rail along the cliffs
  const EX = 178 + MAIN.edge, EZ = 150 + MAIN.edge;   // the fence: x 938, z 910
  walk(town, 178, EX, -250, EZ); walk(town, -30, 178, MAIN.coveZ, EZ); walk(town, MAIN.coveX, 178, 150, MAIN.coveZ);
  const railM = mat(0xd9ecf2, { transparent: true, opacity: .4, depthWrite: false });
  const rail = (x0, x1, z0, z1) => {   // a glass rail with a gold top, just inside the cliff edge
    const w = x1 - x0, d = z1 - z0; box(G, Math.max(w, .1), 1.1, Math.max(d, .1), railM, (x0 + x1) / 2, 0, (z0 + z1) / 2, false); box(G, Math.max(w, .14), .08, Math.max(d, .14), GOLD, (x0 + x1) / 2, 1.1, (z0 + z1) / 2, false);
    solid(town, x0 - .2, x1 + .2, z0 - .2, z1 + .2, 0, 1.2);
  };
  rail(178, EX, -247.5, -247.5); rail(-27.5, -27.5, MAIN.coveZ + 2.5, EZ); rail(-27.5, MAIN.coveX - 2.5, MAIN.coveZ + 2.5, MAIN.coveZ + 2.5); rail(MAIN.coveX + 2.5, MAIN.coveX + 2.5, 150, MAIN.coveZ + 2.5);
  // the promenade along the north cliff goes on east, with its trees and lamps
  box(G, 380, .06, 6, mat(0xd9d3c6, { map: T.paving }), 178 + 190, 0, -238, false);
  for (let x = 184; x < 556; x += 9) { TREES.push([x, -244, r() * .7]); if (x % 18 < 9) LAMPS.push([x + 4.5, -233]); }
  // the old fence where the walking stops: weathered posts and a sagging wire, out in the deserted land
  {
    const posts = [];
    for (let x = 178; x <= EX; x += 6) posts.push([x, EZ]); for (let z = -244; z <= EZ; z += 6) posts.push([EX, z]); for (let x = -26; x < 178; x += 6) posts.push([x, EZ]);
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(.22, 1.5, .22).translate(0, .75, 0), mat(0x7a6650, { roughness: 1 }), posts.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    posts.forEach(([x, z], i) => { q.setFromEuler(e.set((r() - .5) * .25, r() * 3, (r() - .5) * .25)); m4.compose(new V3(x, 0, z), q, new V3(1, .7 + r() * .5, 1)); im.setMatrixAt(i, m4); });
    im.castShadow = true; G.add(im);
    const wire = mat(0x4a4038, { roughness: .8, metalness: .4 });
    box(G, EX + 26, .03, .03, wire, (EX - 26) / 2, 1.05, EZ, false); box(G, .03, .03, EZ + 244, wire, EX, 1.05, (EZ - 244) / 2, false);
    solid(town, -30, EX, EZ - .3, EZ + .3, 0, 3); solid(town, EX - .3, EX + .3, -250, EZ, 0, 3);
  }

  // ---- the streets of the city beyond the town: the town's four roads carry on east (road A all the way out across
  // the deserted land), avenues run north to south, and more streets cross the south city
  const H = [   // [x0, x1, z0, z1]: the cross streets, laid whole; the avenues are cut where they cross them
    [178, 560, -160, -150], [178, 560, -86, -76], [178, EX - 4, -6, 4], [178, 560, 30, 40], [178, 560, 66, 76], [178, 560, 102, 112],
    [MAIN.coveX, 560, 156, 166], [-24, 560, 244, 254], [-24, 560, 334, 344], [-24, 560, 424, 434], [-24, 560, 514, 524],
  ];
  const V = [[184, -244, 524], [274, -244, 524], [364, -244, 524], [454, -244, 524], [544, -244, 524], [16, 220, 524], [96, 220, 524]];   // [x0, z from, z to], 10 m wide
  H.forEach(([x0, x1, z0, z1]) => road(x0, x1, z0, z1, false));
  V.forEach(([x0, za, zb]) => {
    const cuts = H.filter(h => h[0] <= x0 && h[1] >= x0 + 10 && h[3] > za && h[2] < zb).sort((a, b) => a[2] - b[2]);
    let z = za; cuts.forEach(h => { if (h[2] > z) road(x0, x0 + 10, z, h[2], true); z = Math.max(z, h[3]); }); if (zb > z) road(x0, x0 + 10, z, zb, true);
  });
  const roads = [...H, ...V.map(([x0, za, zb]) => [x0, x0 + 10, za, zb])];
  const nearRoad = (x, z, m) => roads.some(([x0, x1, z0, z1]) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m);
  // lamps and trees along the avenues and streets near the town
  roads.forEach(([x0, x1, z0, z1]) => {
    const along = x1 - x0 > z1 - z0, a0 = along ? x0 : z0, a1 = Math.min(along ? x1 : z1, along ? 560 : 524);
    for (let a = a0 + 9; a < a1; a += 24) {
      const pts = along ? [[a, z0 - 2], [a + 12, z1 + 2]] : [[x0 - 2, a], [x1 + 2, a + 12]];
      pts.forEach(([x, z], k) => { if (!onMain(x, z) || nearRoad(x, z, -.5)) return; if (k) TREES.push([x, z, r() * .75]); else LAMPS.push([x, z]); });
    }
  });

  // ---- the buildings: lots on a grid, every one off the roads. Near the town they're built like the town's own
  // (futuristic houses and gold-banded towers); further out, plain blocks, rising to a cluster of tall ones in the
  // middle of the east city, and fewer and lower toward the edge where the city gives way to the deserted land.
  const town2 = (x, z) => Math.hypot(Math.max(0, -30 - x, x - 178), Math.max(0, -250 - z, z - 150));   // how far from the town's own land
  const far = [];
  const C = { walls: ['#f7f4ee', '#f7f4ee', '#dfe8ee', '#efe6da', '#e5efe2', '#f3e1d6'], roofs: ['#8f9e8b', '#c9a66b', '#3d4652', '#7fa7bf'], tower: ['#e7ecef', '#f1efe9', '#dde6e4'] }, TINTS = [0xffffff, 0xf3ece0, 0xe4eef2, 0xf6e4d8, 0xe6efe2, 0xdfe6ee];
  for (let z = -236; z < 540; z += 22) for (let x = -14; x < 560; x += 22) {
    const lx = x + (r() - .5) * 3, lz = z + (r() - .5) * 3, m = mOut(lx, lz);
    if (!onMain(lx, lz) || seaDist(lx, lz) < 12 || nearRoad(lx, lz, 10) || town2(lx, lz) < 12) continue;
    if (lz < -228) continue;   // the promenade
    if (r() < .1) { TREES.push([lx, lz, r() * .8], [lx + 5, lz + 4, r() * .8]); continue; }   // a little green here and there
    const d = town2(lx, lz);
    // which road does it face? the nearest
    let best = 1e9, rot = 0;
    roads.forEach(([x0, x1, z0, z1]) => {
      const cx = clamp(lx, x0, x1), cz = clamp(lz, z0, z1), dd = Math.hypot(lx - cx, lz - cz);
      if (dd < best) { best = dd; rot = Math.abs(lx - cx) > Math.abs(lz - cz) ? (cx > lx ? Math.PI / 2 : -Math.PI / 2) : (cz > lz ? 0 : Math.PI); }
    });
    // low under the Right Diagonal City, which hangs over the east city
    const capped = lx > 200 && lx < 345 && lz > -25 && lz < 125;
    if (d < 64 || (lx < 178 && lz < 300)) {
      if (r() < .34 && !capped) { const w = 11 + r() * 5, h = 24 + r() * 42; tower(town, lx, lz, w, w * (.8 + r() * .3), h, C.tower[r() * C.tower.length | 0], r() < .5, r() * 1e9 | 0); }
      else { const hs = makeHouse({ wall: C.walls[r() * C.walls.length | 0], roof: C.roofs[r() * C.roofs.length | 0], seed: r() * 1e9 | 0 }); placeHouse(town, hs.g, lx, lz, rot, hs.w, hs.d, hs.top); }
      continue;
    }
    const down = Math.exp(-((lx - 430) ** 2 + (lz - 300) ** 2) / (2 * 95 * 95)), edgeK = 1 - smooth(300, 400, m);
    if (r() > .55 + edgeK * .45) continue;   // thinning out toward the deserted land
    let h = (10 + r() * 22) * (.45 + edgeK * .55) + down * (40 + r() * 70);
    if (capped) h = Math.min(h, 30);
    const w = 12 + r() * 7, dd = 12 + r() * 7;
    far.push({ x: lx, z: lz, w, d: dd, h, tint: TINTS[r() * TINTS.length | 0], roof: h > 22 || r() < .5 });
    solid(town, lx - w / 2, lx + w / 2, lz - dd / 2, lz + dd / 2, 0, h + .5, 'far');
  }
  skyline(G, far);

  // ---- the deserted land: nobody lives out here any more. Dry scrub, scattered rocks, and the shells of a few old
  // buildings, roofless, their windows empty, half buried in the dust.
  {
    const pick = (lo, hi) => { for (let k = 0; k < 40; k++) { const x = -30 + r() * (EX + 400), z = -240 + r() * (EZ + 600); const m = mOut(x, z); if (m > lo && m < hi && onMain(x, z) && seaDist(x, z) > 10 && !nearRoad(x, z, 4)) return [x, z]; } return null; };
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 1), mat(0xc9b08a, { map: T.rock, roughness: .95 }), 260);
    for (let i = 0; i < 260; i++) { const p = pick(420, 1300) || [700, 700], s = .4 + r() ** 2 * 3.2; q.setFromEuler(e.set(r() * 3, r() * 3, r() * 3)); m4.compose(new V3(p[0], mainH(p[0], p[1]) + s * .2, p[1]), q, new V3(s * (1 + r() * .6), s * (.45 + r() * .4), s)); rocks.setMatrixAt(i, m4); }
    rocks.castShadow = rocks.receiveShadow = true; G.add(rocks);
    const scrub = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), mat(0x8a7f55, { roughness: 1, flatShading: true }), 420);
    for (let i = 0; i < 420; i++) { const p = pick(380, 1100) || [700, 700], s = .35 + r() * .7; q.setFromEuler(e.set(0, r() * 3, 0)); m4.compose(new V3(p[0], mainH(p[0], p[1]) + s * .25, p[1]), q, new V3(s * 1.3, s * .7, s * 1.2)); scrub.setMatrixAt(i, m4); }
    scrub.receiveShadow = true; G.add(scrub);
    // the old shells: four broken walls each, no roof
    const shellM = new THREE.MeshStandardMaterial({ map: FACADE, color: 0xb9ab95, roughness: 1 }), walls = [];
    for (let i = 0; i < 26; i++) {
      const p = pick(430, 900); if (!p) continue;
      const [x, z] = p, w = 9 + r() * 10, d = 8 + r() * 9, y = mainH(x, z) - .4, a = r() * TAU, ca = Math.cos(a), sa = Math.sin(a);
      [[0, -d / 2, w, .5], [0, d / 2, w, .5], [-w / 2, 0, .5, d], [w / 2, 0, .5, d]].forEach(([ox, oz, ww, wd]) => {
        if (r() < .2) return;   // one wall long gone
        const h = 2.5 + r() * 9, g = new THREE.BoxGeometry(ww, h, wd).translate(0, h / 2, 0), uv = g.attributes.uv;
        for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * Math.max(ww, wd) / 8, uv.getY(k) * h / 7);
        g.rotateY(a).translate(x + ox * ca + oz * sa, y, z - ox * sa + oz * ca); walls.push(g);
      });
      if (mOut(x, z) < MAIN.edge - 5) solid(town, x - Math.max(w, d) / 2, x + Math.max(w, d) / 2, z - Math.max(w, d) / 2, z + Math.max(w, d) / 2, 0, 3, 'far');
    }
    if (walls.length) { const mesh = new THREE.Mesh(mergeGeometries(walls), shellM); mesh.castShadow = mesh.receiveShadow = true; G.add(mesh); }
  }

  town.zones.push(
    { x0: MAIN.coveX, x1: 178, z0: 150, z1: MAIN.coveZ, name: 'The cove, below the mansion' },
    { x0: 178, x1: 560, z0: -250, z1: MAIN.coveZ, name: 'The city, east of the town' },
    { x0: -30, x1: 560, z0: MAIN.coveZ, z1: 540, name: 'The city, south across the cove' },
    { x0: 560, x1: 4000, z0: -250, z1: 4000, name: 'The deserted land' }, { x0: -30, x1: 560, z0: 540, z1: 4000, name: 'The deserted land' },
  );
}

// ---------------------------------------------------------------- the town (up)
const RING_C = new V3(75, 280, 50), RING_R = 280;   // the gravity ring: every city faces this point
const town = makeBody('town', 'The town', new V3(), new THREE.Quaternion(), { kill: -30 });
const ROADS = [];   // for the map
let ACADEMY = null;   // what buildAcademy hands back: its armillary and the floating things in the lab spin
const CAM_MESHES = [];   // walls the camera shouldn't go through (inside the house and the Academy)
let taytumAt = 150;
let FOAM = null;   // the line of foam where the waves come in on the beach
const TREES = [], LAMPS = [];
const MS = { x: 92, z: -24, R: 7.9 };   // the Middle School's rotunda: its middle and radius
const HOVER = [];   // { mesh, a: [x, z], b: [x, z], y, len, speed, s }
const ESTATE = { x: 91.9, z: 53.2, rot: -Math.PI / 2, x0: 39, x1: 105, z0: 40.3, z1: 65.7 };   // Arduan's estate: his house's lot, and how it's turned
const MS_CAM = [], MS_SPIN = [];   // its camera walls, and the gold ring that turns over its dome
let MS_ORB = null;   // the ball floating over the courtyard fountain
const ESTATES = [];   // { name, x0, x1, z0, z1, cam, floors }: the walk-in buildings, for the camera and for where()
await stage(.62, 'Raising the town out of the sea…');
await (async function buildTown() {
  const G = town.group;
  // the land: the town's own plateau, the corner of the mainland, its cliffs on the sea sides
  buildLand(G);
  town.houses = new THREE.Group(); G.add(town.houses);
  walk(town, -30, 178, -250, 150);
  // the sea, far below: north and west of the town, and in the cove (east and south is the mainland, see buildMainland)
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), SEA);
  sea.position.y = -11; sea.receiveShadow = false; G.add(sea);

  // roads: four across (A to D, top to bottom on the map) and the west avenue
  const H = roadTex(false), Vt = roadTex(true);
  const road = (x0, x1, z0, z1, vertical) => {
    const t = (vertical ? Vt : H).clone(); t.needsUpdate = true; t.repeat.set(vertical ? 1 : (x1 - x0) / 10, vertical ? (z1 - z0) / 10 : 1);
    box(G, x1 - x0, .05, z1 - z0, new THREE.MeshStandardMaterial({ map: t, roughness: .9 }), (x0 + x1) / 2, 0, (z0 + z1) / 2, false);
    walk(town, x0, x1, z0, z1, .05);   // stand on the road's top, not 5 cm down in it (it hid the shoes)
    ROADS.push([x0, x1, z0, z1]);
  };
  road(-30, 178, -6, 4); road(-30, 178, 30, 40); road(-10, 178, 66, 76); road(-10, 178, 102, 112); road(-10, 0, 4, 102, true);

  await stage(.68, 'Opening the High School…');
  // ---- the top street, north of road A
  // the High School: the real one, built by academy.js. Its front doors face road A.
  // It can float away (see bigPlace); its car park stays by the road.
  bigPlace('high', 'The High School', { x0: -2, x1: 42, z0: -106, z1: -28.6 }, () => {
    const A = new THREE.Group(), AT = { x: 20, y: .02, z: -48.6 }; A.position.set(AT.x, AT.y, AT.z); G.add(A);   // set back from road A, behind its car park
    ACADEMY = buildAcademy(A, { town: true });
    ACADEMY_COL.forEach(b => solid(town, b.x0 + AT.x, b.x1 + AT.x, b.z0 + AT.z, b.z1 + AT.z, b.y0 + AT.y, b.y1 + AT.y));
    ACADEMY_CAM.forEach(m => CAM_MESHES.push(m));
    mergeStatic(A, [...ACADEMY_SPIN, ACADEMY.armillary, ...ACADEMY.labFloat.map(f => f.o)]);
  }, { lot: "The High School's lot, the top street", top: 30 });
  { parkingLot(-1, 41, -28.6, 18, 22, 'High School');
    box(G, 14, .04, 2.2, mat(0xd9d3c6, { map: T.paving }), 20, 0, -29.6, false); }
  // the two buildings
  tower(town, 50, -24, 12, 30, 26, '#e7ecef', true); sign(G, 'Building', '#d8e6f2', 50, 29, -9, 1.1);
  tower(town, 65, -24, 12, 30, 32, '#dde6e4', false); sign(G, 'Building', '#d8e6f2', 65, 35, -9, 1.1);
  bigPlace('middle', 'The Middle School', { x0: 74, x1: 110, z0: -96, z1: -27.5 }, () => { setBack(-22, buildMiddleSchool); MS.z -= 22; },
    { lot: "The Middle School's lot, the top street", skip: MS_SPIN, top: 20 });
  parkingLot(74, 110, -27.5, 90, 94, 'Middle School');
  buildCafe();
  // a narrow shop next to the café, windows stacked up its front, as on the map
  { const S = new THREE.Group(); S.position.set(127.5, 0, -19); town.houses.add(S);
    rslab(S, rrect(5, 20, 1.8), 0, 12, plaster(0xece7df)); rplate(S, 5.5, 20.5, 2, 12, .4, WHITE);
    for (let y = .6; y < 11; y += 2.9) { rslab(S, rrect(3.4, 1.4, .6, 0, 10.2), y, 2.2, bandMat()); rslab(S, rrect(3.5, 1.5, .65, 0, 10.2), y + 2.2, .12, GLOW); } }
  solid(town, 125, 130, -29, -9, 0, 12);
  // the ice skating rink: an oval of ice inside white boards, under a glass canopy on slim gold posts.
  // The ice is slippery: see ICE in the loop.
  bigPlace('rink', 'The ice skating rink', { x0: 135, x1: 169, z0: -37, z1: -10 }, () => { const o = new THREE.Group(); o.position.set(152, 0, -24); o.scale.set(1.35, 1, 1); G.add(o);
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
    sign(G, 'Ice Skating Rink', '#bfe9ff', 152, 12, -11, 1.4); }, { lot: "The ice rink's lot, the top street", top: 9 });
  buildCity(road);
  // the gap in the boards is the gate, on the street side


  await stage(.74, 'Building the streets of houses…');
  // ---- the houses, row by row. Lots are 11 m wide; rows face their road.
  const WALLS = ['#f7f4ee', '#f7f4ee', '#f7f4ee', '#efe6da', '#dfe8ee', '#f3e1d6', '#e5efe2', '#f6f1dc', '#d9e2e8'];
  const ROOFS = ['#8f9e8b', '#c9a66b', '#3d4652', '#7fa7bf', '#b98a7a', '#4a5560', '#a3b8a0'];
  const DOORS = ['#2a2d33', '#8f9e8b', '#c9a66b', '#3d4652', '#f4f2ec'];
  const named = {
    'b2n:150': { who: 'Taytum', color: '#4fe0d8', make: () => taytumHouse() },
    'b1s:72': { who: 'Daire', color: '#ffb48a', house: { wall: '#cfdcc6', roof: '#3f4a3c', door: '#2f3b2d', kind: 3 } },
    'b1n:140': { who: 'Ihro', color: '#ffd36b', house: { wall: '#ecd9b6', roof: '#7a4a32', door: '#5a3a26', kind: 2 } },
    'b2n:34': { who: 'Gunner', color: '#ff8f8f', house: { wall: '#b9c2cb', roof: '#2f3640', door: '#b0302a', kind: 1 } },
  };
  const free = new Set();
  const rows = [
    { key: 'b1n', z: 11, rot: Math.PI, x0: 28, x1: 172 }, { key: 'b1s', z: 23, rot: 0, x0: 28, x1: 172 },
    { key: 'b2n', z: 47, rot: Math.PI, x0: 28, x1: 172, skip: [[44, 101]] }, { key: 'b2s', z: 59, rot: 0, x0: 28, x1: 172, skip: [[44, 101]] },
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
      if (frees.has(x)) { addPlot(town, x, row.z, row.rot, 'The town, ' + streetName(row.z)); return; }
      let made;
      if (n && n.make) { made = n.make(); taytumAt = x; }
      else made = makeHouse(n && n.house ? { ...n.house, seed: x * 7 + row.z * 13 } : { wall: WALLS[r() * WALLS.length | 0], roof: ROOFS[r() * ROOFS.length | 0], door: DOORS[r() * DOORS.length | 0], seed: r() * 1e9 | 0 });
      if (n) {   // a friend's house: it can float off to another plot, so it has a lot of its own and isn't merged in
        const lot = addPlot(town, x, row.z, row.rot, n.who + "'s lot, " + streetName(row.z), { size: 'small', id: 'town:' + n.who.toLowerCase() });
        const g = new THREE.Group(); g.add(made.g); sign(g, n.who + "'s house", n.color, 0, made.top + 2.2, 0);
        makeMover({ id: n.who.toLowerCase(), name: n.who + "'s house", g, box: [made.w, made.d, made.top], size: 'small', home: lot });
      } else placeHouse(town, made.g, x, row.z, row.rot, made.w, made.d, made.top);
      // a tree between this lot and the next, at the kerb
      if (r() < .7) TREES.push([x + 5.5, front, r()]);
    });
  });
  // the big lots: Arduan's, facing third road, and a free one at the east end of third street
  { const p = addPlot(town, ESTATE.x, ESTATE.z, ESTATE.rot, "Arduan's lot, in the town", { id: 'town:home' }); p.home = true; }
  buildEstate();
  addPlot(town, 155, 89, Math.PI, 'The town, third street', { id: 'town:east' });
  // the park at the west end of the first two blocks, with a pond
  // second street (z 30 to 40) runs through the park, so the trees grow either side of it, and not in the pond
  const POND = { x: 14, z: 17 };
  for (let i = 0; i < 26; i++) {
    const x = 4 + r() * 20; let z = 6 + r() * 44; if (z > 28) z += 14; const s = r();
    if (Math.hypot((x - POND.x) / 1.4, z - POND.z) > 6.2) TREES.push([x, z, s]);
  }
  { const pond = new THREE.Mesh(new THREE.CircleGeometry(5, 40).rotateX(-Math.PI / 2), mat(0x5fa8c8, { roughness: .1, metalness: .3 })); pond.position.set(POND.x, .06, POND.z); pond.scale.set(1.4, 1, 1); G.add(pond); }
  // lawn trees along the bottom and in the gaps
  for (let i = 0; i < 18; i++) TREES.push([8 + r() * 120, 128 + r() * 18, r()]);
  // the tennis courts: two courts, nets and a low fence
  bigPlace('tennis', 'The tennis courts', { x0: 96.5, x1: 127.5, z0: 88, z1: 102 }, () => { const cx = 112, cz = 95;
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
    town.zones.push({ x0: cx - 15, x1: cx + 15, z0: cz - 7, z1: cz + 7, name: 'The tennis courts' }); }, { lot: "The tennis courts' lot, third street", top: 5, plural: true });
  await stage(.81, 'The mansion, the apartments and the boardwalk down to the sea…');
  bigPlace('mansion', "Lilith and Brayden's mansion", { x0: 134, x1: 178, z0: 112, z1: 150 }, buildMansion,
    { lot: "The mansion's lot, the bottom of the map", top: MAN.top + 5, onLand: () => rehomeNPCs() });
  buildBoardwalk();
  bigPlace('apartments', "Mr. Walker's apartments", { x0: -30, x1: -10, z0: 4, z1: 30.5 }, buildApartmentsHere,
    { lot: "The apartments' lot, the west end of second street", top: APT.fh * APT.floors + 5, plural: true });
  await stage(.83, 'The city beyond the town, and the deserted land past it…');
  buildMainland(G, road);
  // streetlamps along every road
  [[-1, 178, -6], [-1, 178, 4], [-1, 178, 30], [-1, 178, 40], [-1, 178, 66], [-1, 178, 76], [-1, 178, 102], [-1, 178, 112]].forEach(([x0, x1, z]) => { for (let x = x0 + 8; x < x1; x += 22) LAMPS.push([x, z]); });
  await stage(.86, 'Lighting the game portals and planting the trees…');
  buildPortals();
  // no tree ever stands in a road
  for (let i = TREES.length - 1; i >= 0; i--) { const [x, z] = TREES[i]; if (ROADS.some(([x0, x1, z0, z1]) => x > x0 - 1 && x < x1 + 1 && z > z0 - 1 && z < z1 + 1)) TREES.splice(i, 1); }
  plantTrees(town, TREES); plantLamps(town, LAMPS);
  mergeStatic(town.houses);

  town.zones.push(
    { x0: -2, x1: 42, z0: -28.6, z1: -6, name: 'The High School car park' }, { x0: 42, x1: 72, z0: -42, z1: -6, name: 'The top street' },
    { x0: 74, x1: 110, z0: -27.5, z1: -6, name: 'The Middle School car park' }, { x0: 111, x1: 125, z0: -31, z1: -6, name: 'The café' },
    { x0: 2, x1: 26, z0: 4, z1: 66, name: 'The park' },
    // the schools, the rink, the courts, the mansion and the apartments name themselves wherever they float to (see where())
    { x0: -90, x1: -59, z0: 138, z1: 144, y1: -6, name: 'The jetty, out over the sea' }, { x0: -66, x1: -28, z0: 110, z1: 180, y1: -6, name: 'The beach' }, { x0: -48, x1: 124, z0: 146, z1: 180, y1: -6, name: 'The beach' },
    { x0: -42, x1: -35.5, z0: 40, z1: 127, name: 'The boardwalk, on the way down to the sea' }, { x0: -36, x1: -30, z0: -244, z1: 146, name: 'The boardwalk along the cliff' },
  );
  town.spawn = { x: 60, z: 69, yaw: 0 };
})();
function streetName(z) { return z < 30 ? 'first street' : z < 66 ? 'second street' : z < 102 ? 'third street' : 'fourth street'; }

// Trees, the way real ones look from the street: a trunk of furrowed bark that forks into limbs, and a crown of
// hundreds of sprays of leaves (cut-outs, so the sky shows through the gaps between them), thick and dark deep
// inside, bright where the sun reaches the top. Tall dark cypresses too, like the ones in the family house's garden.
// Each shape is made a few times over and shared; every tree is turned, sized and tinted on its own, and the crowns
// sway a little in the breeze.
function swaying(m) {   // the crowns lean and flutter a little, each tree in its own time; the trunks stay put
  m.onBeforeCompile = s => {
    s.uniforms.uWind = WIND;
    s.vertexShader = 'uniform float uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * .23 + instanceMatrix[3].z * .17;
      #else
        float ph = 0.;
      #endif
      float sway = smoothstep(1.8, 7.5, position.y);
      transformed.x += (sin(uWind * 1.1 + ph) * .1 + sin(uWind * 3.3 + ph * 2. + position.y * 1.7) * .025) * sway;
      transformed.z += (cos(uWind * .9 + ph * 1.3) * .07 + cos(uWind * 2.9 + ph + position.x * 1.9) * .02) * sway;`);
  };
  m.customProgramCacheKey = () => 'sway';
  return m;
}
// a crown: the clumps it's made of ([x, y, z, size]); gives back { core, cards }. The core is a dark, knobbly mass
// deep inside, so you can't see straight through; the cards are the sprays of leaves all over its surface.
function crownParts(clumps, seed, card = 1.35, density = 30) {
  const r = rng(seed), cores = [], P = [], N = [], UV = [], C = [], I = [];
  const mid = new V3(); clumps.forEach(([x, y, z]) => mid.add(new V3(x, y, z))); mid.multiplyScalar(1 / clumps.length);
  const top = Math.max(...clumps.map(c => c[1] + c[3])), bot = Math.min(...clumps.map(c => c[1] - c[3]));
  clumps.forEach(([cx, cy, cz, s]) => {
    const g = new THREE.IcosahedronGeometry(s * .66, 1); g.translate(cx, cy, cz); cores.push(g);
    const n = Math.round(s * s * density);
    for (let i = 0; i < n; i++) {
      const d = new V3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); if (d.lengthSq() > 1 || d.lengthSq() < .01) { i--; continue; } d.normalize();
      if (d.y < -.5 && r() < .6) continue;   // fewer underneath
      const p = new V3(cx, cy, cz).addScaledVector(d, s * (.62 + r() * .42));
      const nrm = d.clone().add(new V3(r() - .5, r() - .5, r() - .5).multiplyScalar(1.3)).normalize();
      const t = new V3().crossVectors(nrm, Math.abs(nrm.y) > .9 ? new V3(1, 0, 0) : new V3(0, 1, 0)).normalize(), b = new V3().crossVectors(nrm, t);
      const a = r() * TAU, ca = Math.cos(a), sa = Math.sin(a), hs = card * (.75 + r() * .45) * (.6 + s * .3) / 2;
      const tt = t.clone().multiplyScalar(ca).addScaledVector(b, sa).multiplyScalar(hs), bb = t.clone().multiplyScalar(-sa).addScaledVector(b, ca).multiplyScalar(hs);
      const out = p.clone().sub(mid).normalize().lerp(new V3(0, 1, 0), .25).normalize();   // light it as part of a round crown, not as a flat card
      const lit = .5 + smooth(bot, top, p.y) * .5 + (r() - .5) * .14, k = P.length / 3;
      [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].forEach(([u, v, s0, t0]) => {
        P.push(p.x + tt.x * u + bb.x * v, p.y + tt.y * u + bb.y * v, p.z + tt.z * u + bb.z * v); N.push(out.x, out.y, out.z); UV.push(s0, t0); C.push(lit, lit, lit * .94);
      });
      I.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  });
  const core = mergeGeometries(cores); cores.forEach(g => g.dispose());
  const p = core.attributes.position, col = new Float32Array(p.count * 3), key = new Map();
  for (let i = 0; i < p.count; i++) {   // knobbly, and dark: it's the shade deep inside the tree
    const id = p.getX(i).toFixed(2) + ',' + p.getY(i).toFixed(2) + ',' + p.getZ(i).toFixed(2); if (!key.has(id)) key.set(id, .85 + r() * .25);
    const f = key.get(id); p.setXYZ(i, mid.x + (p.getX(i) - mid.x) * f, mid.y + (p.getY(i) - mid.y) * f, mid.z + (p.getZ(i) - mid.z) * f);
    const lit = .55 + smooth(bot, top, p.getY(i)) * .35; col.set([lit, lit * 1.05, lit * .9], i * 3);
  }
  core.setAttribute('color', new THREE.BufferAttribute(col, 3)); core.computeVertexNormals();
  const cards = new THREE.BufferGeometry();
  cards.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); cards.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  cards.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); cards.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); cards.setIndex(I);
  return { core, cards };
}
// a trunk of bark, flaring at the root and forking into limbs that reach up into the crown
function trunkGeo(seed, h = 3, limbs = 4) {
  const r = rng(seed), parts = [];
  const t = new THREE.CylinderGeometry(.11, .2, h, 9, 5).translate(0, h / 2, 0);
  const p = t.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + Math.sin(y * 1.3 + seed) * .06); }   // not quite straight
  parts.push(t, new THREE.CylinderGeometry(.19, .3, .4, 9).translate(0, .2, 0));
  for (let i = 0; i < limbs; i++) {
    const L = 1.3 + r() * 1.1, g = new THREE.CylinderGeometry(.035, .085, L, 6).translate(0, L / 2, 0);
    g.rotateZ(.45 + r() * .5); g.rotateY(i / limbs * TAU + r() * .8); g.translate(0, h * (.66 + r() * .26), 0); parts.push(g);
  }
  const geo = mergeGeometries(parts); parts.forEach(g => g.dispose()); return geo;
}
// three broadleaf shapes (round, tall and spreading) and the cypress, each made once
function treeKinds() {
  if (treeKinds.k) return treeKinds.k;
  const broad = [
    { trunk: trunkGeo(3, 3, 4), ...crownParts([[0, 3.6, 0, 1.6], [.95, 3.2, .35, 1.15], [-.85, 3.3, -.45, 1.2], [.2, 4.6, -.2, 1.1], [-.35, 2.9, .85, 1], [.55, 4.1, -.95, .95]], 5) },
    { trunk: trunkGeo(8, 3.6, 3), ...crownParts([[0, 4.2, 0, 1.3], [.4, 5.3, .2, 1.05], [-.5, 3.6, .3, 1.05], [.3, 3.5, -.6, 1], [-.1, 6.1, -.1, .8]], 9) },
    { trunk: trunkGeo(13, 2.6, 5), ...crownParts([[0, 3.5, 0, 1.4], [1.5, 3.1, .3, 1.15], [-1.45, 3.2, -.2, 1.2], [.3, 3.4, 1.4, 1.05], [-.2, 3.3, -1.4, 1.05], [.1, 4.3, 0, 1.1]], 21) },
  ];
  // the cypress: a slim dark column of short sprays, packed close all the way up
  const cyp = [], r = rng(33);
  for (let y = 1.1; y < 7.6; y += .42) { const k = (y - 1.1) / 6.6, rad = .78 * (1 - k * .82) * (1 + Math.sin(y * 2.3) * .06); cyp.push([(r() - .5) * .08, y, (r() - .5) * .08, Math.max(.25, rad)]); }
  const c = crownParts(cyp, 41, 1.05, 80);
  treeKinds.k = { broad, cypress: { trunk: new THREE.CylinderGeometry(.1, .18, 1.6, 7).translate(0, .8, 0), ...c } };
  return treeKinds.k;
}
function plantTrees(b, list) {
  const K = treeKinds(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), up = new V3(0, 1, 0);
  const barkT = TREE_T.bark; barkT.repeat.set(1, 2);
  const bark = mat(0xffffff, { map: barkT, roughness: 1 });
  const coreM = swaying(new THREE.MeshStandardMaterial({ color: 0x3d5e2f, vertexColors: true, roughness: 1 }));
  const leafM = swaying(new THREE.MeshStandardMaterial({ map: TREE_T.spray, alphaTest: .5, side: THREE.DoubleSide, vertexColors: true, roughness: .8 }));
  const groups = [[], [], [], []];   // three broadleaf kinds, then the cypresses
  list.forEach(t => groups[t[2] >= .8 ? 3 : (t[2] * 97 | 0) % 3].push(t));
  groups.forEach((g, gi) => {
    if (!g.length) return;
    const kind = gi < 3 ? K.broad[gi] : K.cypress;
    const im = (geo, mm) => { const o = new THREE.InstancedMesh(geo, mm, g.length); o.castShadow = true; o.receiveShadow = true; b.group.add(o); return o; };
    const trunk = im(kind.trunk, bark), core = im(kind.core, coreM), cards = im(kind.cards, leafM);
    g.forEach(([x, z, k], i) => {
      const s = gi < 3 ? .8 + k * .55 : .85 + (k - .8) * 2, sx = s * (.9 + (k * 7 % 1) * .22), sz = s * (.9 + (k * 13 % 1) * .22);
      q.setFromAxisAngle(up, k * 40); m.compose(new V3(x, 0, z), q, new V3(sx, s, sz));
      trunk.setMatrixAt(i, m); core.setMatrixAt(i, m); cards.setMatrixAt(i, m);
      // every tree its own green: some fresh and yellowish, some deep and blue, a few dusty
      const a = k * 31 % 1, bb = k * 53 % 1;
      if (gi < 3) c.setRGB(.86 + a * .22, .92 + bb * .12, .7 + (1 - a) * .3); else c.setRGB(.62 + a * .1, .74 + bb * .1, .62 + a * .12);
      cards.setColorAt(i, c); core.setColorAt(i, c);
    });
  });
}
function plantLamps(b, list) {
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .1, 4.2, 6).translate(0, 2.1, 0), DARK, list.length);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(.26, 10, 8).translate(0, 4.3, 0), mat(0xfff2cc, { emissive: 0xffd88a, emissiveIntensity: 1.6 }), list.length);
  const m = new THREE.Matrix4(); list.forEach(([x, z], i) => { m.makeTranslation(x, 0, z); pole.setMatrixAt(i, m); head.setMatrixAt(i, m); });
  b.group.add(pole, head);
}

// build something as usual, then set everything it made back from the road by dz (the Middle School is drawn where
// it first stood, by road A; it now stands behind its car park)
function setBack(dz, build) {
  const n = { h: town.houses.children.length, g: town.group.children.length, b: town.boxes.length, z: town.zones.length, t: TREES.length, l: LAMPS.length };
  build();
  [...town.houses.children.slice(n.h), ...town.group.children.slice(n.g)].forEach(o => { o.position.z += dz; });
  [...town.boxes.slice(n.b), ...town.zones.slice(n.z)].forEach(s => { s.z0 += dz; s.z1 += dz; });
  [...TREES.slice(n.t), ...LAMPS.slice(n.l)].forEach(t => { t[1] += dz; });
}
// ---- a car park in front of a school: from road A (z -6) back to z0, rows of bays either side of a walk up the
// middle to the front doors, with the aisles opening onto the road, planted islands, lamps and cars parked here and there
function car(g, x, z, yaw, color) {
  const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = yaw; g.add(c);
  const body = new THREE.Mesh(geoOf('carBody', () => new RoundedBoxGeometry(1.86, .72, 4.5, 3, .28)), mat(color, { roughness: .22, metalness: .55 }));
  body.position.y = .66; body.castShadow = true; c.add(body);
  const cab = new THREE.Mesh(geoOf('carCab', () => new RoundedBoxGeometry(1.66, .6, 2.5, 3, .26)), mat(0x1c252e, { roughness: .08, metalness: .6 }));
  cab.position.set(0, 1.18, -.15); cab.castShadow = true; c.add(cab);
  [[-.86, 1.45], [.86, 1.45], [-.86, -1.45], [.86, -1.45]].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(geoOf('wheel', () => new THREE.CylinderGeometry(.34, .34, .26, 18).rotateZ(Math.PI / 2)), mat(0x16181b, { roughness: .8 })); w.position.set(wx, .34, wz); c.add(w); });
  [-.6, .6].forEach(dx => { const l = bx(c, .42, .1, .04, LIT, dx, .78, 2.26); l.castShadow = false; const t = bx(c, .42, .1, .04, mat(0xc0303a, { emissive: 0x8a1018, emissiveIntensity: .6 }), dx, .78, -2.26); t.castShadow = false; });
}
function parkingLot(x0, x1, z0, wx0, wx1, name) {
  const G = town.houses, z1 = -6, r = rng(Math.round(x0 * 7 + 3)), BAY = 2.7, DEEP = 5.2;
  const CAR_COLORS = [0xf4f4f2, 0xf4f4f2, 0xc9ccd1, 0x2a2d33, 0x1f3a5f, 0x8f9e8b, 0xa9cbe0, 0xd9c7a8, 0x7a2e2e, 0x4b5563];
  const tar = mat(0x3d4046, { roughness: .88 }), line = mat(0xf4f2ea, { roughness: .6 }), kerb = mat(0xe9e6df, { roughness: .5 });
  box(G, x1 - x0, .045, z1 - z0, tar, (x0 + x1) / 2, 0, (z0 + z1) / 2, false);
  // the walk up the middle to the doors, lined with low hedges
  box(G, wx1 - wx0, .07, z1 - z0, mat(0xd9d3c6, { map: T.paving }), (wx0 + wx1) / 2, 0, (z0 + z1) / 2, false);
  [wx0 - .25, wx1 + .25].forEach(x => { box(G, .5, .55, z1 - z0 - 2, VILLA_MT.hedge, x, 0, (z0 + z1) / 2 - 1); solid(town, x - .25, x + .25, z0 + 1, z1 - 1, 0, .55); });
  // a kerb and a planted bank along the back, by the school
  box(G, x1 - x0, .16, 1.6, kerb, (x0 + x1) / 2, 0, z0 + .8);
  [[x0, wx0 - .5], [wx1 + .5, x1]].forEach(([a, b]) => {
    for (let x = a + .8; x < b - .5; x += 1.1) shrub(G, x, z0 + .8, .34 + r() * .14, .16);
    // each side: bays along both edges, an aisle down the middle that opens onto the road
    const mid = (a + b) / 2, rows = [[a + .4, 1], [b - .4, -1]];   // bay rows: their outer edge, and which way the bays run
    const zA = z0 + 3.4, zB = z1 - .6, n = Math.floor((zB - zA) / BAY);
    rows.forEach(([edge, dir]) => {
      const xi = edge + dir * DEEP;
      for (let i = 0; i <= n; i++) { const z = zA + i * BAY; box(G, DEEP, .012, .12, line, edge + dir * DEEP / 2, .045, z, false); }
      box(G, .12, .012, n * BAY, line, xi, .045, zA + n * BAY / 2, false);
      for (let i = 0; i < n; i++) if (r() < .72) {
        const cz = zA + (i + .5) * BAY, cx = edge + dir * (DEEP / 2 + .1);
        car(G, cx, cz, dir > 0 ? -Math.PI / 2 : Math.PI / 2, CAR_COLORS[r() * CAR_COLORS.length | 0]);
        solid(town, cx - 2.25, cx + 2.25, cz - .95, cz + .95, 0, 1.5);
      }
    });
    // arrows painted in the aisle, and a lamp at each end of it
    for (let z = zA + 2; z < zB - 2; z += 7) { const ar = bx(G, .14, .012, 1.6, line, mid, .045, z); const h1 = bx(G, .14, .012, .7, line, mid - .22, .045, z - .7); h1.rotation.y = -.6; const h2 = bx(G, .14, .012, .7, line, mid + .22, .045, z - .7); h2.rotation.y = .6; }
    LAMPS.push([a + .4, z0 + 2.2], [b - .4, z0 + 2.2]);
    TREES.push([a + .6, z0 + .8, r() * .7], [b - .6, z0 + .8, r() * .7]);
  });
  sign(town.group, name + ' parking', '#cfe3ff', (x0 + wx0) / 2, 3.2, z1 - .4, .75);
}
// ---------------------------------------------------------------- the city, beyond the schools
// North of the schools the land runs on to a futuristic city: two avenues up from road A (one west of the High
// School, one east of the rink), three cross streets, towers of glass and white light, a sky bridge, a park with a
// fountain, a promenade along the cliff, hover cars gliding over the streets, and plots where buildings can float in.
// Its three landmarks, the Observatory, the Glass Pavilion and the Lantern Tower, can be floated anywhere.
function landmark(kind) {
  const g = new THREE.Group(), local = [];
  const solidBox = (x0, x1, z0, z1, y1) => local.push({ x0, x1, z0, z1, y0: 0, y1 });
  if (kind === 'observatory') {   // a round white drum, a ring of glass, and a dome with its telescope looking out
    disc(g, 8.6, 0, .3, WHITE, 0, 0, 56); disc(g, 8.7, .28, .05, GLOW, 0, 0, 56);
    disc(g, 7.6, .3, 5, plaster(0xf4f2ec), 0, 0, 56); disc(g, 7.7, 5.3, .12, GLOW, 0, 0, 56);
    cyl(g, 7, 7, 2.4, GLASS_UP, 0, 5.4, 0, 56); disc(g, 7.5, 7.8, .35, WHITE, 0, 0, 56);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(6.6, 48, 20, 0, TAU, 0, Math.PI / 2), mat(0xf7f6f2, { roughness: .25, metalness: .2 })); dome.position.y = 8.1; dome.castShadow = true; g.add(dome);
    const slit = new THREE.Mesh(new THREE.SphereGeometry(6.65, 8, 20, -.12, .24, .05, Math.PI / 2 - .05), mat(0x1c2c4a, { metalness: .5, roughness: .3, side: THREE.DoubleSide })); slit.position.y = 8.1; g.add(slit);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(.55, .75, 6, 20), mat(0xd9ad52, { metalness: .85, roughness: .3 })); scope.position.set(0, 12.6, 2.4); scope.rotation.x = .75; g.add(scope);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(8.4, .08, 6, 96), GLOW); ring.rotation.x = Math.PI / 2; ring.position.y = 15.4; g.add(ring);
    frontDoor(g, 0, 7.6, { color: '#1f3a5f', path: false });
    solidBox(-7.7, 7.7, -7.7, 7.7, 15);
  } else if (kind === 'pavilion') {   // a long glass hall under a floating white roof on slim gold posts
    rslab(g, rrect(20, 14, 3), 0, .35, WHITE); rslab(g, rrect(20.1, 14.1, 3.05), .3, .06, GLOW);
    rslab(g, rrect(17, 11, 2.4), .35, 4.6, mat(0xd9ecf2, { transparent: true, opacity: .38, roughness: .05, metalness: .4, depthWrite: false }));
    rplate(g, 22, 16, 3.4, 5.1, .45, WHITE);
    [[-9.6, -6.6], [9.6, -6.6], [-9.6, 6.6], [9.6, 6.6], [0, -7.4], [0, 7.4]].forEach(([x, z]) => cyl(g, .12, .12, 4.8, GOLD, x, .35, z, 10));
    for (let i = 0; i < 5; i++) planterBox(g, -6 + i * 3, 0, 1.6, 1.6, rng(70 + i), .35);
    const sculpt = new THREE.Mesh(new THREE.TorusKnotGeometry(1, .22, 120, 12), GOLD); sculpt.position.set(0, 2.8, 0); sculpt.scale.setScalar(.8); g.add(sculpt);
    solidBox(-8.5, 8.5, -5.5, 5.5, 5); solidBox(-11, 11, -8, 8, .35);
  } else {   // the Lantern Tower: slim, white and glass, lit floor by floor, a great glowing lantern on top
    const H = 44;
    for (let i = 0; i < 11; i++) { const y = i * 4, k = 1 - i * .022;
      rslab(g, rrect(9 * k, 9 * k, 2.6 * k), y, 3.65, curtain(0xeef2f4)); rplate(g, 9.8 * k, 9.8 * k, 2.9 * k, y + 3.65, .35, WHITE); }
    cyl(g, 2.4, 3.2, 1.2, WHITE, 0, H, 0, 32);
    const lan = new THREE.Mesh(new THREE.SphereGeometry(2.6, 32, 20), mat(0xfff2cc, { emissive: 0xffd27a, emissiveIntensity: 1.6, transparent: true, opacity: .92 })); lan.position.y = H + 3.6; lan.scale.y = 1.25; g.add(lan);
    [0, 1, 2].forEach(i => { const r = new THREE.Mesh(new THREE.TorusGeometry(3.2 + i * .5, .07, 6, 64), GOLD); r.rotation.set(Math.PI / 2 + i * .5, i * 1.1, 0); r.position.y = H + 3.6; g.add(r); });
    cyl(g, .1, .1, 5, GOLD, 0, H + 6.5, 0, 8);
    frontDoor(g, 0, 4.5, { color: '#c9a66b', path: false });
    solidBox(-4.6, 4.6, -4.6, 4.6, H + 6);
  }
  return { g, local };
}
function buildCity(road) {
  const G = town.group, r = rng(777), COL = ['#e7ecef', '#f1efe9', '#dde6e4', '#e9eef4', '#f3ede4', '#dfe9ea'];
  // the streets
  road(-14, -4, -250, -6, true); road(169, 178, -250, -6, true);
  road(-14, 178, -128, -118); road(-14, 178, -178, -168); road(-14, 178, -228, -218);
  road(56, 66, -218, -128, true); road(112, 122, -218, -128, true);
  // pale paving under every block, so the towers stand on plazas
  const pave = mat(0xe4dfd4, { map: T.paving, roughness: .6 });
  [[-4, 56], [66, 112], [122, 169]].forEach(([x0, x1]) => [[-168, -128], [-218, -178]].forEach(([z0, z1]) => {
    if (x0 === 66 && z0 === -218) return;   // the park stays green
    const t = T.paving.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set((x1 - x0) / 6, (z1 - z0) / 6); t.needsUpdate = true;
    box(G, x1 - x0, .06, z1 - z0, mat(0xe4dfd4, { map: t, roughness: .6 }), (x0 + x1) / 2, 0, (z0 + z1) / 2, false);
  }));
  // the first row of blocks: four towers joined by a sky bridge; the Lantern Tower between two slim ones; the Pavilion
  [[8, -158, 14, 14, 58], [42, -158, 14, 14, 74], [8, -137, 13, 11, 38], [42, -137, 13, 11, 46]].forEach(([x, z, w, d, h]) => tower(town, x, z, w, d, h, COL[r() * COL.length | 0], r() < .6));
  { const y = 30, bridge = new THREE.Group(); bridge.position.set(25, y, -158); G.add(bridge);
    box(bridge, 21, 3, 4, mat(0xd9ecf2, { transparent: true, opacity: .45, roughness: .05, metalness: .4, depthWrite: false }), 0, 0, 0, false);
    box(bridge, 21.4, .35, 4.4, WHITE, 0, -.35, 0); box(bridge, 21.4, .35, 4.4, WHITE, 0, 3, 0);
    [-2.2, 2.2].forEach(z => box(bridge, 21.4, .06, .06, GLOW, 0, 0, z, false)); }
  tower(town, 71.5, -148, 8, 28, 58, '#e9eef4', true); tower(town, 106.5, -148, 8, 28, 66, '#f1efe9', false);
  const P1 = addPlot(town, 89, -148, Math.PI, 'The city, first street', { id: 'city:lantern' });
  const P2 = addPlot(town, 145.5, -148, Math.PI, 'The city, by the east avenue', { id: 'city:pavilion' });
  // the second row: the Observatory and a free plot; the park; the Sky Spire with two towers
  const P3 = addPlot(town, 15, -198, 0, 'The city, second street', { id: 'city:observatory' });
  addPlot(town, 42, -198, 0, 'The city, second street, by the park', { id: 'city:free1' });
  tower(town, 145.5, -198, 18, 18, 118, '#e7ecef', true); sign(G, 'The Sky Spire', '#d8e6f2', 145.5, 126, -188, 1.6);
  tower(town, 128, -184, 9, 9, 44, '#dfe9ea', false); tower(town, 163, -212, 9, 9, 52, '#f3ede4', true);
  [P1, P2, P3].forEach(p => { p.city = true; });
  plots.filter(p => p.id === 'city:free1').forEach(p => { p.city = true; });
  [['lantern', 'The Lantern Tower', P1], ['pavilion', 'The Glass Pavilion', P2], ['observatory', 'The Observatory', P3]].forEach(([k, name, p]) => {
    const { g, local } = landmark(k); sign(g, name, '#ffe6b8', 0, Math.max(...local.map(b => b.y1)) + 3, 0, 1.2);
    makeMover({ id: k, name, g, local, size: 'big', home: p });
  });
  // the park: lawns, a round pool with a fountain of light, paths in a cross, trees all round, benches and lamps
  { const cx = 89, cz = -198;
    box(G, 46, .05, 4, pave, cx, 0, cz, false); box(G, 4, .05, 40, pave, cx, 0, cz, false);
    disc(G, 7.5, 0, .06, pave, cx, cz); disc(G, 5, 0, .6, WHITE, cx, cz); disc(G, 5.05, .58, .05, GLOW, cx, cz);
    const water = new THREE.Mesh(new THREE.CircleGeometry(4.7, 48).rotateX(-Math.PI / 2), mat(0x7fc8e2, { roughness: .05, metalness: .4, emissive: 0x24607a, emissiveIntensity: .35 })); water.position.set(cx, .62, cz); G.add(water);
    solid(town, cx - 5, cx + 5, cz - 5, cz + 5, 0, .6);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, jet = new THREE.Mesh(new THREE.CylinderGeometry(.05, .14, 3.2, 8), mat(0xdff6ff, { transparent: true, opacity: .55, emissive: 0x9fdcff, emissiveIntensity: .6, depthWrite: false })); jet.position.set(cx + Math.cos(a) * 2.6, 2.2, cz + Math.sin(a) * 2.6); G.add(jet); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, .14, 10, 64), GOLD); ring.position.set(cx, 5.5, cz); G.add(ring); HOVER.ring = ring;
    for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, rr = 15 + (i % 2) * 3; TREES.push([cx + Math.cos(a) * rr * 1.2, cz + Math.sin(a) * rr * .95, r() * .7]); }
    [[-9, 0], [9, 0], [0, -9], [0, 9]].forEach(([dx, dz]) => { const b = box(G, dx ? .6 : 2.4, .45, dx ? 2.4 : .6, WHITE, cx + dx, 0, cz + dz); solid(town, cx + dx - (dx ? .3 : 1.2), cx + dx + (dx ? .3 : 1.2), cz + dz - (dx ? 1.2 : .3), cz + dz + (dx ? 1.2 : .3), 0, .45); });
    town.zones.push({ x0: 66, x1: 112, z0: -218, z1: -178, name: 'The city park' }); }
  // the promenade along the north cliff: paving, a glass rail, trees and lamps, and the sea beyond
  box(G, 192, .06, 6, pave, 82, 0, -238, false);
  box(G, 192, 1.1, .1, mat(0xd9ecf2, { transparent: true, opacity: .4, depthWrite: false }), 82, 0, -247.5, false); box(G, 192, .08, .14, GOLD, 82, 1.1, -247.5, false);
  solid(town, -14, 178, -248, -247.3, 0, 1.2);
  for (let x = -8; x < 176; x += 9) { TREES.push([x, -244, r() * .7]); if (x % 18 < 9) LAMPS.push([x + 4.5, -233]); }
  // planted strips and lamps along the new streets
  for (let z = -240; z < -12; z += 18) LAMPS.push([-15, z], [179, z]);
  [-118, -168, -218].forEach(z => { for (let x = -2; x < 168; x += 20) LAMPS.push([x, z + 1]); });
  for (let z = -244; z < -132; z += 9) if (z < -222 || (z > -214 && z < -182) || z > -164) TREES.push([-22 + r() * 4, z, r() * .7]);
  // hover cars: little glass pods gliding over the streets, each lane one way
  { const body = new RoundedBoxGeometry(1.9, .85, 3.8, 3, .38), glowG = new THREE.CircleGeometry(.9, 20).rotateX(Math.PI / 2);
    const lanes = [[-11.5, -10, -11.5, -248], [-6.5, -248, -6.5, -10], [171.5, -10, 171.5, -248], [175.5, -248, 175.5, -10],
      [-12, -125.5, 176, -125.5], [176, -120.5, -12, -120.5], [-12, -175.5, 176, -175.5], [176, -170.5, -12, -170.5], [-12, -225.5, 176, -225.5], [176, -220.5, -12, -220.5]];
    const CARS = [0xf4f4f2, 0x1f3a5f, 0xc9ccd1, 0x8fdcc2, 0xf08a76, 0x2a2d33, 0xa9cbe0];
    lanes.forEach(([ax, az, bx2, bz], li) => { const len = Math.hypot(bx2 - ax, bz - az);
      for (let k = 0; k < 3; k++) {
        const m = new THREE.Group(); G.add(m);
        const shell = new THREE.Mesh(body, mat(CARS[(li * 3 + k) % CARS.length], { roughness: .2, metalness: .6 })); shell.castShadow = true; m.add(shell);
        const cab = new THREE.Mesh(geoOf('hovcab', () => new THREE.SphereGeometry(.8, 20, 10, 0, TAU, 0, Math.PI / 2).scale(1, .7, 1.7)), mat(0x1c252e, { roughness: .05, metalness: .6 })); cab.position.y = .4; m.add(cab);
        const g2 = new THREE.Mesh(glowG, FLIGHT_GLOW); g2.position.y = -.45; m.add(g2);
        m.rotation.y = Math.atan2(bx2 - ax, bz - az);
        HOVER.push({ mesh: m, a: [ax, az], b: [bx2, bz], y: 6 + (li % 3) * 1.6, len, speed: 11 + r() * 6, s: (k / 3 + r() * .2) * len });
      } }); }
  town.zones.push({ x0: -14, x1: 178, z0: -250, z1: -116, name: 'The city' }, { x0: -14, x1: 178, z0: -250, z1: -228, name: 'The city, the promenade' });
}
function animateCity(dt, t) {
  if (reduceMotion) return;
  HOVER.forEach(h => {
    if (h.spin) { h.spin.children.forEach((c, i) => { if (i) { c.rotation.x += dt * (.3 + i * .15); c.rotation.y += dt * .2 * i; } }); return; }
    if (h.circle) { h.s += dt * h.speed; h.mesh.position.set(Math.cos(h.s) * h.circle, h.y + Math.sin(t * 1.1 + h.circle) * .4, Math.sin(h.s) * h.circle); h.mesh.rotation.y = -h.s + (h.speed > 0 ? 0 : Math.PI); return; }
    h.s = (h.s + dt * h.speed) % h.len; const k = h.s / h.len; h.mesh.position.set(h.a[0] + (h.b[0] - h.a[0]) * k, h.y + Math.sin(t * 1.3 + h.len + h.s * .1) * .25, h.a[1] + (h.b[1] - h.a[1]) * k); });
  if (HOVER.ring) { HOVER.ring.rotation.x = t * .4; HOVER.ring.rotation.y = t * .25; }
}
// ---- the Middle School: the High School's little sister. The same white, gold light and navy banners, but laid out
// its own way: a round glass rotunda you walk into (the lobby, under a glass dome with a gold ring floating over it),
// and two-storey classroom wings that wrap round a courtyard behind it, with bright coloured fins between the windows,
// a gravity fountain, outdoor steps for lessons in the sun, and a little observatory up on the roof.
function buildMiddleSchool() {
  const G = new THREE.Group(); town.houses.add(G);                                     // the wings, in town coordinates
  const Rg = new THREE.Group(); Rg.position.set(MS.x, 0, MS.z); town.houses.add(Rg);   // the rotunda, round its middle
  const R = MS.R, H = 9.2, MZ = 4.6;   // the rotunda's wall height, and the gallery level inside
  const at = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];   // a = 0 looks out the front doors (+z, to the road)
  const annulus = (g, r0, r1, y, h, m) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, 0, TAU, false); const hole = new THREE.Path(); hole.absarc(0, 0, r0, 0, TAU, true); s.holes.push(hole); return rslab(g, s, y, h, m, 48); };
  const glass = ACAD_MT.glass, banner = ACAD_MT.banner, wallM = plaster(0xf6f4ef);
  const TEAL = '#3fb8b0', CORAL = '#f08a76', SUN = '#ffd36b', LILAC = '#a99ae0', FINS = [TEAL, CORAL, SUN, LILAC];
  const lockerTeal = (() => { const t = ACAD_lockerTex('#2f9e98', '#1f716d').clone(); t.repeat.set(3, 1); t.needsUpdate = true; return mat(0xffffff, { map: t, roughness: .45, metalness: .15 }); })();
  const lockerCoral = (() => { const t = ACAD_lockerTex('#e9806c', '#b85a4a').clone(); t.repeat.set(3, 1); t.needsUpdate = true; return mat(0xffffff, { map: t, roughness: .45, metalness: .15 }); })();

  // ================================================================ the rotunda
  { const marble = ACAD_T.marble.clone(); marble.repeat.set(5, 5); marble.needsUpdate = true;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 64).rotateX(-Math.PI / 2), mat(0xffffff, { map: marble, roughness: .12 })); floor.position.y = .03; floor.receiveShadow = true; Rg.add(floor);
    [2.9, 6.2].forEach(rr => { const l = new THREE.Mesh(new THREE.RingGeometry(rr, rr + .07, 64).rotateX(-Math.PI / 2), GOLD); l.position.y = .04; Rg.add(l); }); }
  const N = 20, step = TAU / N;
  for (let i = 0; i < N; i++) {
    const a = (i + .5) * step, [x, z] = at(a, R + .05);   // the ribs, between the panels
    const rib = bx(Rg, .45, H, .6, wallM, x, 0, z, true); rib.rotation.y = a;
    const [gx, gz] = at(a, R + .37); const gl = bx(Rg, .08, H - .8, .03, GLOW, gx, .4, gz); gl.rotation.y = a;
    // the panels: glass all round upstairs; downstairs glass at the front, white wall with lockers behind
    const pa = i * step, [px, pz] = at(pa, R), cw = 2 * R * Math.sin(step / 2) - .4, back = Math.cos(pa) < -.1, door = i === 0 || i === N / 2;
    if (!door) {
      if (back) { const p = bx(Rg, cw, MZ, .3, wallM, px, 0, pz, true); p.rotation.y = pa; }
      else { const p = bx(Rg, cw, MZ - .1, .04, glass, px, .05, pz); p.rotation.y = pa; const t = bx(Rg, cw, .06, .08, GOLD, px, 2.6, pz); t.rotation.y = pa; }
    }
    const u = bx(Rg, cw, H - MZ - .7, .04, glass, px, MZ + .6, pz); u.rotation.y = pa;
    const t2 = bx(Rg, cw, .06, .08, GOLD, px, MZ + 2.6, pz); t2.rotation.y = pa;
    if (back && !door) {   // lockers and a screen on the inside of the back walls
      const [lx, lz] = at(pa, R - .4), dir = Math.sin(pa);
      if (Math.abs(pa - Math.PI * 1.35) < .3) { const s = bx(Rg, cw - .2, 1.7, .06, mat(0xffffff, { map: ACAD_STARS[1], emissive: 0xffffff, emissiveMap: ACAD_STARS[1], emissiveIntensity: .8 }), lx, 1.4, lz); s.rotation.y = pa + Math.PI; }
      else if (dir > 0) { const l = bx(Rg, cw - .1, 2.3, .45, i % 2 ? lockerTeal : lockerCoral, lx, 0, lz, true); l.rotation.y = pa + Math.PI; }
    }
    if (i % 2 === 1 && Math.cos(a) < .5) { const [bxp, bzp] = at(a, R - .38); const b = new THREE.Mesh(geoOf('banner', () => new THREE.PlaneGeometry(1, 3.1)), banner); b.position.set(bxp, MZ + 3.1, bzp); b.rotation.y = a + Math.PI; Rg.add(b); }
  }
  // the band between the floors, the gallery inside it with its glass rail, and the roof
  { const band = new THREE.Mesh(new THREE.CylinderGeometry(R + .35, R + .35, .62, 64, 1, true), wallM); band.position.y = MZ + .31; band.castShadow = true; Rg.add(band);
    [MZ, MZ + .62].forEach(y => { const l = new THREE.Mesh(new THREE.TorusGeometry(R + .37, .045, 6, 96), GLOW); l.rotation.x = Math.PI / 2; l.position.y = y; Rg.add(l); }); }
  annulus(Rg, 5.3, R + .3, MZ, .5, wallM);
  { const r = new THREE.Mesh(new THREE.CylinderGeometry(5.3, 5.3, 1, 64, 1, true), glass); r.position.y = MZ + 1; Rg.add(r);
    const t = new THREE.Mesh(new THREE.TorusGeometry(5.3, .05, 6, 80), GOLD); t.rotation.x = Math.PI / 2; t.position.y = MZ + 1.5; Rg.add(t);
    const e = new THREE.Mesh(new THREE.TorusGeometry(5.28, .03, 6, 80), GLOW); e.rotation.x = Math.PI / 2; e.position.y = MZ - .02; Rg.add(e); }
  annulus(Rg, 6.6, R + .6, H, .55, WHITE);
  { const l = new THREE.Mesh(new THREE.TorusGeometry(R + .62, .06, 6, 96), GLOW); l.rotation.x = Math.PI / 2; l.position.y = H; Rg.add(l);
    const dome = new THREE.Group(); dome.position.y = H + .5; dome.scale.y = .42; Rg.add(dome);
    const glassDome = new THREE.Mesh(new THREE.SphereGeometry(6.7, 48, 16, 0, TAU, 0, Math.PI / 2), ACAD_MT.vault); dome.add(glassDome);
    for (let k = 0; k < 8; k++) { const arc = new THREE.Mesh(new THREE.TorusGeometry(6.7, .09, 6, 32, Math.PI), WHITE); arc.rotation.y = k / 8 * Math.PI; dome.add(arc); }
    const cap = new THREE.Mesh(new THREE.TorusGeometry(1.2, .14, 8, 32), GOLD); cap.rotation.x = Math.PI / 2; cap.position.y = H + .5 + 6.7 * .42 - .05; Rg.add(cap); }
  // inside: a round planter with a tree in the middle, a ring of cushioned bench round it, a gold ring chandelier
  disc(Rg, 1.6, 0, .6, wallM); disc(Rg, 1.64, .58, .05, GLOW); disc(Rg, 1.45, .6, .02, mat(0x5a4632, { roughness: 1 }));
  annulus(Rg, 2.1, 2.9, 0, .38, wallM); annulus(Rg, 2.15, 2.85, .38, .1, mat(0x2d4a70, { roughness: .8 }));
  TREES.push([MS.x, MS.z, .3]);
  [3.2, 2.2].forEach((rr, k) => { const c = new THREE.Mesh(new THREE.TorusGeometry(rr, .07, 8, 64), k ? GOLD : GLOW); c.rotation.x = Math.PI / 2; c.position.y = H - 1.4 - k * .3; Rg.add(c); });
  for (let k = 0; k < 4; k++) { const [x, z] = at(k / 4 * TAU + .4, 3.2); bx(Rg, .03, 1.4, .03, GOLD, x, H - 1.4, z); }
  // the reception desk, curving round the west side at the back
  { const s = new THREE.Shape(), a0 = Math.PI * .58, a1 = Math.PI * .86;
    s.absarc(0, 0, 5.3, a0, a1, false); s.absarc(0, 0, 4.6, a1, a0, true);
    rslab(Rg, s, 0, 1.05, wallM, 16); const top = s.clone(); rslab(Rg, top, 1.05, .06, GOLD, 16);
    const sign = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#2d4a70'; g.beginPath(); g.roundRect(0, 0, w, h, 14); g.fill(); g.fillStyle = '#ffd36b'; g.font = '600 30px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Welcome!', w / 2, h / 2 + 2); });
    const [sx, sz] = at(-Math.PI * .78, 4.55); const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .4), mat(0xffffff, { map: sign, roughness: .5 })); sg.position.set(sx, .55, sz); sg.rotation.y = -Math.PI * .78 + Math.PI; Rg.add(sg); }
  // the front: the doors stand open in a gold frame under a long rounded canopy, the school's name standing on it
  { const [fx, fz] = [0, R + .2];
    bx(Rg, .12, 3.4, .3, GOLD, -1.05, 0, fz); bx(Rg, .12, 3.4, .3, GOLD, 1.05, 0, fz); bx(Rg, 2.22, .14, .3, GOLD, 0, 3.4, fz);
    bx(Rg, .7, 3.3, .04, glass, -1.5, 0, fz + .2); bx(Rg, .7, 3.3, .04, glass, 1.5, 0, fz + .2);
    rplate(Rg, 11, 4.6, 2, 4.0, .35, WHITE, fx, R + 1.4);
    [-4.6, 4.6].forEach(x => cyl(Rg, .14, .14, 4, GOLD, x, 0, R + 3.2, 16));
    const name = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = '#e3bf76'; g.font = '700 74px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MIDDLE  SCHOOL', w / 2, h / 2 + 4); });
    const nm = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 1.3), new THREE.MeshStandardMaterial({ map: name, transparent: true, emissive: 0xffc461, emissiveMap: name, emissiveIntensity: .8 })); nm.position.set(0, 5.05, R + 3.55); Rg.add(nm);
    box(G, 11, .04, 10, mat(0xd9d3c6, { map: T.paving }), MS.x, 0, -11, false);   // the front plaza
    [-6.5, 6.5].forEach(dx => planterBox(G, MS.x + dx, -9.5, 2.6, 1.4, rng(5 + dx))); }
  // the back door, out to the courtyard
  bx(Rg, .12, 3.2, .3, GOLD, -1.05, 0, -R - .2); bx(Rg, .12, 3.2, .3, GOLD, 1.05, 0, -R - .2); bx(Rg, 2.22, .14, .3, GOLD, 0, 3.2, -R - .2);
  rplate(Rg, 5, 2.4, 1, 3.4, .25, WHITE, 0, -R - 1.1);
  // above it all, a gold ring floating and turning, with a little sun inside it
  { const f = new THREE.Group(); f.position.set(MS.x, H + 6.2, MS.z); town.group.add(f);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, .16, 12, 64), GOLD); f.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.8, .07, 8, 48), GLOW); ring2.rotation.x = Math.PI / 2; f.add(ring2);
    const sunBall = new THREE.Mesh(new THREE.SphereGeometry(.6, 24, 16), mat(0xfff1c8, { emissive: 0xffc461, emissiveIntensity: 1.6 })); f.add(sunBall);
    f.rotation.x = .35; MS_SPIN.push(f); }
  // walls you bump into: a ring of posts round the rotunda, with gaps for the two doors
  for (let k = 0; k < 64; k++) {
    const a = k / 64 * TAU, [x, z] = at(a, R + .05), off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    if (off < .17 || off > Math.PI - .15) continue;
    solid(town, MS.x + x - .42, MS.x + x + .42, MS.z + z - .42, MS.z + z + .42, 0, H + .6);
  }
  solid(town, MS.x - 1.6, MS.x + 1.6, MS.z - 1.6, MS.z + 1.6, 0, .6);   // the planter
  [1.11, 1.22, 1.32].forEach(k => { const [x, z] = at(Math.PI * k, 4.95); solid(town, MS.x + x - .55, MS.x + x + .55, MS.z + z - .55, MS.z + z + .55, 0, 1.1); });   // the desk
  [-4.6, 4.6].forEach(x => solid(town, MS.x + x - .15, MS.x + x + .15, MS.z + R + 3.05, MS.z + R + 3.35, 0, 4));
  { const c = new THREE.Mesh(new THREE.CylinderGeometry(R - .3, R - .3, H, 48, 1, true), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); c.position.set(MS.x, H / 2, MS.z); c.layers.set(HIDDEN); town.group.add(c); MS_CAM.push(c); }

  // ================================================================ the wings round the courtyard
  // Two floors of classrooms. Tall windows in dark frames, gold light along each floor, and a coloured fin
  // between every pair of windows (teal, coral, sunshine and lilac), which is what makes it the Middle School.
  const WH = 8.6;
  function wing(x0, x1, z0, z1, faces) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    rslab(G, rrect(w, d, 1.2, cx, cz), 0, 4.1, wallM); rplate(G, w + .3, d + .3, 1.3, 4.1, .35, WHITE, cx, cz);
    rslab(G, rrect(w, d, 1.2, cx, cz), 4.45, WH - 4.45, wallM); rplate(G, w + .5, d + .5, 1.4, WH, .45, WHITE, cx, cz);
    let f = 0;
    for (const [side, skip, only] of faces) {   // side: which wall; skip: a stretch kept clear downstairs (for a door); only: where the wall shows
      const long = side === 'w' || side === 'e', len = long ? d : w, n = Math.floor((len - 2.4) / 3.2);
      for (let i = 0; i <= n; i++) {
        const u = -(n * 3.2) / 2 + i * 3.2, ux = long ? (side === 'w' ? x0 : x1) : cx + u, uz = long ? cz + u : (side === 'n' ? z0 : z1);
        const ry = side === 'w' ? -Math.PI / 2 : side === 'e' ? Math.PI / 2 : side === 'n' ? Math.PI : 0;
        const along = long ? uz : ux;
        if (only && (along < only[0] || along > only[1])) continue;
        if (!(skip && along > skip[0] && along < skip[1])) win(G, ux, .55, uz, 2, 2.9, ry, { glow: true, transom: .74, panes: 2 });
        win(G, ux, 4.95, uz, 2, 2.9, ry, { glow: true, transom: .74, panes: 2 });
        if (i < n && !(only && (along + 3.2 > only[1]))) {   // the fin after this window
          const fx = long ? ux + (side === 'w' ? -.25 : .25) : ux + 1.6, fz = long ? uz + 1.6 : uz + (side === 'n' ? -.25 : .25);
          const fin = bx(G, long ? .5 : .26, WH - .2, long ? .26 : .5, plaster(FINS[f++ % 4]), fx, .1, fz, true);
        }
      }
    }
    solid(town, x0, x1, z0, z1, 0, WH + .45);
  }
  wing(76, 84, -66, -23, [['w'], ['e', [-48, -40], [-62.5, -24]], ['s']]);
  wing(100, 108, -66, -23, [['e'], ['w', [-48, -40], [-62.5, -24]], ['s']]);
  wing(76, 108, -73, -63, [['n'], ['s', [85, 99], [85, 99]]]);
  // doors from the wings and the back hall into the courtyard
  frontDoor(G, 84, -44, { ry: Math.PI / 2, color: TEAL, path: false, steps: false });
  frontDoor(G, 100, -44, { ry: -Math.PI / 2, color: CORAL, path: false, steps: false });
  // the courtyard: paths in a cross, the gravity fountain, benches, trees, and steps to sit on for lessons outside
  { const pv = mat(0xe6e0d4, { map: T.paving, roughness: .6 });
    box(G, 2.6, .05, 30, pv, MS.x, 0, -47, false); box(G, 15.6, .05, 2.6, pv, MS.x, 0, -44, false);
    walk(town, MS.x - 1.3, MS.x + 1.3, -62, -32, .05); walk(town, MS.x - 7.8, MS.x + 7.8, -45.3, -42.7, .05);   // on the paving, not in it
    const fz = -44; disc(G, 3.2, 0, .55, wallM, MS.x, fz); disc(G, 3.25, .53, .05, GLOW, MS.x, fz);
    const water = new THREE.Mesh(new THREE.CircleGeometry(2.9, 48).rotateX(-Math.PI / 2), mat(0x7fd0ea, { roughness: .05, metalness: .4, emissive: 0x2a7090, emissiveIntensity: .4 })); water.position.set(MS.x, .5, fz); G.add(water);
    solid(town, MS.x - 3.1, MS.x + 3.1, fz - 3.1, fz + 3.1, 0, .55);
    MS_ORB = new THREE.Mesh(new THREE.SphereGeometry(.7, 32, 20), mat(0xcfeeff, { roughness: .05, metalness: .3, emissive: 0x4fb8e0, emissiveIntensity: .7 })); MS_ORB.position.set(MS.x, 2.2, fz); town.group.add(MS_ORB);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.2, .05, 8, 48), GLOW); halo.rotation.x = Math.PI / 2; halo.position.set(MS.x, .9, fz); G.add(halo);
    [[-5.5, -36], [5.5, -36], [-5.5, -52], [5.5, -52]].forEach(([dx, z]) => { box(G, 2.4, .45, .6, wallM, MS.x + dx, 0, z); box(G, 2.4, .08, .5, mat(SUN, { roughness: .6 }), MS.x + dx, .45, z, false); solid(town, MS.x + dx - 1.2, MS.x + dx + 1.2, z - .3, z + .3, 0, .53); });
    TREES.push([86.5, -33, .5], [97.5, -33, .4], [86.5, -57, .6], [97.5, -57, .35]);
    [0, 1, 2].forEach(k => { const z1 = -60 + k * -1, y1 = .4 * (k + 1); box(G, 12, y1, 1, k % 2 ? wallM : plaster(0xeae5dc), MS.x, 0, z1 - .5); bx(G, 12, .04, .04, GLOW, MS.x, y1, z1); solid(town, MS.x - 6, MS.x + 6, z1 - 1, z1, 0, y1); }); }
  // up on the roofs: solar panels on the side wings, and a little observatory on the back
  [80, 104].forEach(x => { for (let z = -62; z < -27; z += 3) { const p = bx(G, 5.4, .06, 1.6, mat(0x1c2c4a, { metalness: .5, roughness: .25 }), x, WH + .9, z); p.rotation.x = -.3; bx(G, .1, .5, .1, FRAME_DARK, x, WH + .45, z); } });
  { const ox = MS.x, oz = -68, y = WH + .45; disc(G, 2.8, y, 1.4, wallM, ox, oz); disc(G, 2.86, y + 1.35, .06, GLOW, ox, oz);
    const d = new THREE.Mesh(new THREE.SphereGeometry(2.8, 32, 14, 0, TAU, 0, Math.PI / 2), WHITE); d.position.set(ox, y + 1.4, oz); d.castShadow = true; G.add(d);
    const slit = bx(G, .7, .05, 2.9, FRAME_DARK, ox, y + 1.4, oz + 1.2); slit.rotation.x = -.9; slit.position.set(ox, y + 3.1, oz + 1.1);
    planterBox(G, 84, -68, 4, 1.4, rng(19), y); planterBox(G, 100, -68, 4, 1.4, rng(23), y); }
  sign(town.group, 'Middle School', '#ffd36b', MS.x, H + 10.5, MS.z, 1.6);
  town.zones.push({ x0: MS.x - R, x1: MS.x + R, z0: MS.z - R, z1: MS.z + R, name: 'The Middle School, the rotunda' }, { x0: 84, x1: 100, z0: -63, z1: -32, name: 'The Middle School courtyard' });
}

// ---- the café, as Anadel drew it: two floors, black and white. Downstairs, the front corners are rounded, with the
// door on the left and a long window across the right. Upstairs, a balcony runs right along the front behind a row of
// black posts; on the left it's an open terrace under a sloping glass awning, and on the right a room with a long
// window across its front and a rounded roof. Inside: the counter and the pastry case at the back, a table and two
// chairs by the window, and a stair up the right-hand wall, through its hole in the floor, into the room upstairs.
function buildCafe() {
  const CAFE = { x0: 111, x1: 124, z0: -30, z1: -8, H: 4.2, TY: 4.5, TX: 117, BH: 3.6, R: 1.6, S: { x0: 122.3, x1: 123.65, zBot: -14.5, zTop: -26 } };
  const G = town.group, { x0, x1, z0, z1, H, TY, TX, BH, R, S } = CAFE, t = .3, cx = (x0 + x1) / 2, zc = (z0 + z1) / 2;
  const black = mat(0x111214, { roughness: .3, metalness: .4 }), white = mat(0xf7f6f2, { roughness: .35 });
  const whiteDS = mat(0xf7f6f2, { roughness: .35, side: THREE.DoubleSide }), blackDS = mat(0x111214, { roughness: .3, metalness: .4, side: THREE.DoubleSide });
  const glass = mat(0xbfe2f0, { transparent: true, opacity: .35, roughness: .05, metalness: .3, side: THREE.DoubleSide, depthWrite: false });
  const railGlass = mat(0xcfe6ee, { transparent: true, opacity: .4, roughness: .05, side: THREE.DoubleSide, depthWrite: false });
  const wallX = (a, b, z, y0, h, m = white) => { box(G, b - a, h, t, m, (a + b) / 2, y0, z); solid(town, a, b, z - t / 2, z + t / 2, y0, y0 + h); };
  const wallZ = (a, b, x, y0, h, m = white) => { box(G, t, h, b - a, m, x, y0, (a + b) / 2); solid(town, x - t / 2, x + t / 2, a, b, y0, y0 + h); };
  const arc = (ccx, ccz, th, y0, h, m, r = R, sol = true) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20, 1, true, th, Math.PI / 2), m); c.position.set(ccx, y0 + h / 2, ccz); c.castShadow = c.receiveShadow = true; G.add(c);
    if (sol) for (let k = 0; k <= 3; k++) { const a = th + k / 3 * Math.PI / 2, px = ccx + Math.sin(a) * r, pz = ccz + Math.cos(a) * r; solid(town, px - .25, px + .25, pz - .25, pz + .25, y0, y0 + h); }
  };
  // a black frame round an opening in the front (x a–b, y c–d), standing just proud of the wall
  const frame = (a, b, c, d, z) => { box(G, b - a + .24, .12, .08, black, (a + b) / 2, c - .12, z, false); box(G, b - a + .24, .12, .08, black, (a + b) / 2, d, z, false); box(G, .12, d - c, .08, black, a - .06, c, z, false); box(G, .12, d - c, .08, black, b + .06, c, z, false); };
  const fz = z1 - t / 2, LX = x0 + R, RX = x1 - R;

  // ---- downstairs: the floor, the walls, the rounded front corners
  box(G, x1 - x0, .06, z1 - z0, mat(0xffffff, { map: T.checker }), cx, 0, zc, false); T.checker.repeat.set(3, 5);
  wallX(x0, x1, z0 + t / 2, 0, H); wallZ(z0, z1 - R, x0 + t / 2, 0, H); wallZ(z0, z1 - R, x1 - t / 2, 0, H);
  arc(LX, z1 - R, Math.PI * 1.5, 0, H, whiteDS); arc(RX, z1 - R, 0, 0, H, whiteDS);
  // the front, left to right: the door, a panel, the long window
  const D = [112.8, 114.8], WN = [116.2, 121.8], sill = .8, head = 3.4;
  wallX(LX, D[0], fz, 0, H); box(G, D[1] - D[0], H - 2.7, t, white, (D[0] + D[1]) / 2, 2.7, fz); solid(town, D[0], D[1], fz - t / 2, fz + t / 2, 2.7, H);
  frame(D[0], D[1], .12, 2.7, z1 + .02); box(G, D[1] - D[0], .05, .06, GOLD, (D[0] + D[1]) / 2, 2.62, z1 + .07, false);
  wallX(D[1], WN[0], fz, 0, H);
  wallX(WN[0], WN[1], fz, 0, sill); wallX(WN[0], WN[1], fz, head, H - head);
  box(G, WN[1] - WN[0], head - sill, .06, glass, (WN[0] + WN[1]) / 2, sill, fz, false); solid(town, WN[0], WN[1], fz - t / 2, fz + t / 2, sill, head);
  frame(WN[0], WN[1], sill, head, z1 + .02);
  wallX(WN[1], RX, fz, 0, H);
  // a black band along the foot of the walls, round the corners too
  box(G, RX - LX, .35, .05, black, cx, 0, z1 + .01, false); arc(LX, z1 - R, Math.PI * 1.5, 0, .35, blackDS, R + .02, false); arc(RX, z1 - R, 0, 0, .35, blackDS, R + .02, false);

  // ---- the floor upstairs: all across, with the stair's hole on the right, and out over the front as the balcony
  const HX = S.x0 - .05, BZ = z1 + 1.5;
  [[x0, HX, z0, z1], [HX, x1, z0, S.zTop], [HX, x1, S.zBot, z1], [x0 - .2, x1 + .2, z1, BZ]].forEach(([a, b, c, d]) => {
    box(G, b - a, TY - H, d - c, white, (a + b) / 2, H, (c + d) / 2); solid(town, a, b, c, d, H, TY);
  });
  box(G, x1 - x0 + .4, .3, .06, black, cx, H, BZ + .03, false); box(G, x1 - x0 + .4, .05, .07, GLOW, cx, TY - .02, BZ + .04, false);
  box(G, TX - x0, .03, z1 - z0, mat(0xe9e4da, { map: T.paving, roughness: .5 }), (x0 + TX) / 2, TY, zc, false);
  // the balcony's rail: black posts all along the front and down both ends, a black rail on top
  const RY = 1.1;
  for (let x = x0 - .1; x <= x1 + .11; x += .55) box(G, .1, RY, .1, black, x, TY, BZ - .1, false);
  for (let z = z1 + .45; z < BZ - .2; z += .55) [x0 - .1, x1 + .1].forEach(x => box(G, .1, RY, .1, black, x, TY, z, false));
  box(G, x1 - x0 + .3, .08, .14, black, cx, TY + RY, BZ - .1, false);
  [x0 - .1, x1 + .1].forEach(x => box(G, .14, .08, BZ - z1, black, x, TY + RY, (z1 + BZ) / 2, false));
  solid(town, x0 - .2, x1 + .2, BZ - .2, BZ, TY, TY + RY); solid(town, x0 - .2, x0, z1, BZ, TY, TY + RY); solid(town, x1, x1 + .2, z1, BZ, TY, TY + RY);
  // the terrace (left): black posts down its open side and along the back, as along the front
  for (let z = z0 + .2; z < z1; z += .55) box(G, .1, RY, .1, black, x0 + .1, TY, z, false);
  for (let x = x0 + .4; x < TX; x += .55) box(G, .1, RY, .1, black, x, TY, z0 + .1, false);
  box(G, .14, .08, z1 - z0, black, x0 + .1, TY + RY, zc, false); box(G, TX - x0, .08, .14, black, (x0 + TX) / 2, TY + RY, z0 + .1, false);
  solid(town, x0, x0 + .2, z0, z1, TY, TY + RY); solid(town, x0, TX, z0, z0 + .2, TY, TY + RY);
  // its awning: smoked glass on black ribs, low on the left, rising to the room's roof
  { const lo = TY + 2.6, hi = TY + BH - .1, w = TX - x0 + .6, len = Math.hypot(w, hi - lo), tilt = Math.atan2(hi - lo, w), za = z0 - .3, zb = BZ;
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(len, .06, zb - za), mat(0x2b3036, { transparent: true, opacity: .55, roughness: .1, metalness: .5 }));
    sheet.position.set(x0 - .6 + w / 2, (lo + hi) / 2, (za + zb) / 2); sheet.rotation.z = tilt; sheet.castShadow = true; G.add(sheet);
    for (let z = zb - .05; z > za; z -= 3.2) { const rib = new THREE.Mesh(new THREE.BoxGeometry(len, .14, .1), black); rib.position.set(x0 - .6 + w / 2, (lo + hi) / 2 - .08, z); rib.rotation.z = tilt; G.add(rib); }
    [BZ - .25, zc + 3, z0 + .5].forEach(z => { box(G, .1, lo - TY, .1, black, x0 + .35, TY, z); solid(town, x0 + .3, x0 + .4, z - .05, z + .05, TY, lo); });
    const edge = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, zb - za), GLOW); edge.position.set(x0 - .6, lo, (za + zb) / 2); G.add(edge); }
  // a little table and two stools out on the terrace, and a planter at the back
  { const g = new THREE.Group(); g.position.set(x0 + 3.2, TY, z1 - 2.4); G.add(g);
    cyl(g, .42, .42, .04, white, 0, .72, 0, 24); cyl(g, .04, .04, .72, black, 0, 0, 0, 8);
    [-.8, .8].forEach(dx => { cyl(g, .22, .22, .05, black, dx, .45, 0, 16); cyl(g, .03, .03, .45, GOLD, dx, 0, 0, 8); }); }
  planterBox(G, x0 + 3.2, z0 + 1.4, 3, 1.2, rng(31), TY);

  // ---- the room upstairs (right): its walls, the long window across its front, the door from the terrace
  const RT = TY + BH, DZ = [-12.6, -10.6];
  wallX(TX, x1, z0 + t / 2, TY, BH); wallZ(z0, z1, x1 - t / 2, TY, BH);
  wallZ(z0, DZ[0], TX + t / 2, TY, BH); wallZ(DZ[1], z1, TX + t / 2, TY, BH);
  box(G, t, BH - 2.5, DZ[1] - DZ[0], white, TX + t / 2, TY + 2.5, (DZ[0] + DZ[1]) / 2); solid(town, TX, TX + t, DZ[0], DZ[1], TY + 2.5, RT);
  { const z = TX - .02; box(G, .08, .12, DZ[1] - DZ[0] + .24, black, z, TY + 2.5, (DZ[0] + DZ[1]) / 2, false); [DZ[0] - .06, DZ[1] + .06].forEach(zz => box(G, .08, 2.5, .12, black, z, TY, zz, false)); }
  const UW = [TX + .7, x1 - .7], us = TY + .8, uh = TY + 2.9;
  wallX(TX, UW[0], fz, TY, BH); wallX(UW[1], x1, fz, TY, BH);
  wallX(UW[0], UW[1], fz, TY, us - TY); wallX(UW[0], UW[1], fz, uh, RT - uh);
  box(G, UW[1] - UW[0], uh - us, .06, glass, (UW[0] + UW[1]) / 2, us, fz, false); solid(town, UW[0], UW[1], fz - t / 2, fz + t / 2, us, uh);
  frame(UW[0], UW[1], us, uh, z1 + .02);
  // its roof: a slab, and the rounded white cap on top with a glowing line round it
  box(G, x1 - TX, .25, z1 - z0, white, (TX + x1) / 2, RT, zc); solid(town, TX, x1, z0, z1, RT, RT + .25);
  { const cap = new THREE.Mesh(new RoundedBoxGeometry(x1 - TX + .8, 1, z1 - z0 + .8, 4, .45), white); cap.position.set((TX + x1) / 2, RT + .7, zc); cap.castShadow = cap.receiveShadow = true; G.add(cap);
    const line = new THREE.Mesh(new RoundedBoxGeometry(x1 - TX + .86, .08, z1 - z0 + .86, 3, .04), GLOW); line.position.set((TX + x1) / 2, RT + .25, zc); G.add(line);
    solid(town, TX - .4, x1 + .4, z0 - .4, z1 + .4, RT + .25, RT + 1.2); }
  sign(G, 'Café', '#ffffff', (TX + x1) / 2, RT + 2.4, z1 + .6, 1.2);
  // inside it: a sofa and a low table by the window, a lamp, and a glass rail round the stair's hole
  box(G, x1 - TX - .3, .02, z1 - z0 - .3, mat(0xd9c6a6, { roughness: .7 }), (TX + x1) / 2 - .1, TY, zc, false);
  box(G, 3.2, .45, .9, black, 119.6, TY, -9.6); box(G, 3.2, .5, .2, black, 119.6, TY + .45, -9.2); solid(town, 118, 121.2, -10.05, -9.1, TY, TY + .5);
  cyl(G, .5, .5, .04, white, 119.6, TY + .42, -11.4, 24); cyl(G, .06, .06, .42, GOLD, 119.6, TY, -11.4, 8);
  box(G, .06, RY, S.zBot - S.zTop, railGlass, HX - .03, TY, (S.zBot + S.zTop) / 2, false); box(G, x1 - t - HX, RY, .06, railGlass, (HX + x1 - t) / 2, TY, S.zBot + .03, false);
  box(G, .06, .05, S.zBot - S.zTop, GOLD, HX - .03, TY + RY, (S.zBot + S.zTop) / 2, false); box(G, x1 - t - HX, .05, .06, GOLD, (HX + x1 - t) / 2, TY + RY, S.zBot + .03, false);
  solid(town, HX - .1, HX, S.zTop, S.zBot, TY, TY + RY); solid(town, HX, x1 - t, S.zBot, S.zBot + .1, TY, TY + RY);
  { const l = new THREE.PointLight(0xffe2bd, 14, 11, 1.6); l.position.set(120.5, RT - .6, -18); G.add(l); }

  // ---- the stair: up the right-hand wall, climbing towards the back, from the café floor to the room upstairs.
  { const sg = new THREE.Group(); G.add(sg);
    const n = 14, rise = TY / n, run = (S.zBot - S.zTop) / n;
    for (let i = 0; i < n; i++) {
      const h = rise * (i + 1), zb = S.zBot - run * i, za = zb - run;
      box(sg, S.x1 - S.x0, h, run, white, (S.x0 + S.x1) / 2, 0, (za + zb) / 2);
      box(sg, S.x1 - S.x0, .03, .05, GOLD, (S.x0 + S.x1) / 2, h - .02, zb - .02, false);
      solid(town, S.x0, S.x1, za, zb, 0, h);
    }
    box(sg, .05, 1, S.zBot - S.zTop, railGlass, S.x0 - .03, TY / 2, (S.zBot + S.zTop) / 2, false);
    solid(town, S.x0 - .08, S.x0, S.zTop, S.zBot, 0, TY + 1); }

  // ---- inside, downstairs: the counter and the pastry case, the table and two chairs by the window, the lights
  const kx = 115.6;
  box(G, 7, 1.1, 1, black, kx, 0, z0 + 3); box(G, 7.2, .08, 1.2, mat(0xf2f0ea, { roughness: .15, metalness: .2 }), kx, 1.1, z0 + 3);
  box(G, 3.4, .7, .9, mat(0xe8f4f8, { transparent: true, opacity: .4 }), kx - 1.5, 1.18, z0 + 3);
  ['#f2c79b', '#e9a3a8', '#d8b27a', '#fff0d0'].forEach((c, i) => { const p = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 8), mat(c)); p.scale.y = .6; p.position.set(kx - 2.7 + i * .8, 1.32, z0 + 3); G.add(p); });
  solid(town, kx - 3.5, kx + 3.5, z0 + 2.5, z0 + 3.5, 0, 1.2);
  const tbl = new THREE.Group(); tbl.position.set(119, 0, z1 - 1.7); G.add(tbl);
  cyl(tbl, .55, .55, .05, white, 0, .74, 0, 28); cyl(tbl, .05, .05, .74, black, 0, 0, 0, 8); cyl(tbl, .3, .3, .04, black, 0, 0, 0, 16);
  [-1, 1].forEach(sd => {
    const ch = new THREE.Group(); ch.position.set(sd * 1, 0, 0); ch.rotation.y = sd * Math.PI / 2; tbl.add(ch);
    box(ch, .5, .06, .5, black, 0, .46, 0); box(ch, .5, .55, .06, black, 0, .5, .23);
    [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]].forEach(([a, b]) => box(ch, .04, .46, .04, GOLD, a, 0, b));
  });
  const lamp = new THREE.PointLight(0xffe2bd, 30, 14, 1.6); lamp.position.set(cx - 1, 3.6, zc); G.add(lamp);
  [-6, 0, 6].forEach(dz => { const pend = new THREE.Mesh(new THREE.SphereGeometry(.22, 12, 8), mat(0xfff4d8, { emissive: 0xffdc9a, emissiveIntensity: 2 })); pend.position.set(cx - 1, 3.4, zc + dz); G.add(pend); });
}

// ---- Taytum's house: aqua-themed, but more navy blue
function taytumHouse() {
  const g = new THREE.Group(), navy = plaster('#2a4f8c'), deep = plaster('#172f57'), aqua = mat(0x4fe0d8, { emissive: 0x1aa59e, emissiveIntensity: .55, roughness: .3 });
  rslab(g, rrect(9, 8.4, 2.2), 0, 3, navy);
  rslab(g, rrect(9.06, 8.46, 2.23), 1.2, .14, aqua);
  rslab(g, rrect(9.6, 9, 2.5), 3, .35, deep); rslab(g, rrect(9.67, 9.07, 2.54), 2.95, .06, aqua);
  rslab(g, rrect(7.6, 7, 2), 3.35, 2.4, plaster('#dfeaf2'));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.2, 32, 12, 0, TAU, 0, Math.PI / 2), aqua); dome.scale.y = .55; dome.position.set(-1.4, 6.15, -.8); g.add(dome);
  // windows in white frames all round, both floors, and the navy door with the aqua light
  frontDoor(g, -1.2, 4.2, { color: '#4fe0d8', frame: deep, steps: false, path: false });
  win(g, 2.3, .55, 4.2, 2.4, 1.9, 0, { frame: FRAME_WHITE, panes: 2, sill: false });
  sideWins(g, 9, 8.4, 2.2, .7, 1.5, ['back', 'left', 'right'], { frame: FRAME_WHITE, sill: false, w: 1.2 });
  [-2.2, 0, 2.2].forEach(x => win(g, x, 3.75, 3.5, 1.5, 1.65, 0, { frame: FRAME_WHITE, glow: true, r: .3 }));
  sideWins(g, 7.6, 7, 2, 3.8, 1.5, ['back', 'left', 'right'], { frame: FRAME_WHITE, r: .3 });
  box(g, 1.7, .06, 2.6, mat(0xd9d3c6, { map: T.paving }), -1.2, 0, 5.5, false);
  return { g, w: 9.6, d: 9, top: 7.4 };
}

// ---- Lilith and Brayden's mansion: three stories, elegant light blue, gold and white, organic futuristic shapes
// ---- Arduan's estate: the house with the gardens and the long drive it had when it was first built in 3D. The lot
// runs the length of the block between second and third roads, so the house is turned side-on at its east end, and
// the marble drive runs from his garage the whole way down the lot, then curves round to the gates on third road.
// The planters, cypresses, flower beds and blossom trees are the first garden's, in the same places by the house.
function buildEstate() {
  const G = town.houses, M = VILLA_MT, r = rng(612);
  // the first garden's coordinates (villa x and z, front door to +z) to the town's
  const V = (vx, vz) => [ESTATE.x - (vz - VC.z), ESTATE.z + (vx - VC.x)];
  const rect = (x0, z0, x1, z1, y0, y1, m, hard = true) => {   // a block from x0..x1, z0..z1, in town coordinates
    box(G, x1 - x0, y1 - y0, z1 - z0, m, (x0 + x1) / 2, y0, (z0 + z1) / 2);
    if (hard) solid(town, x0, x1, z0, z1, y0, y1);
  };
  const ball = (x, y, z, rad, m, sy = 1) => { const b = new THREE.Mesh(geoOf('ball', () => new THREE.IcosahedronGeometry(1, 2)), m); b.position.set(x, y, z); b.scale.set(rad, rad * sy, rad); b.castShadow = true; b.receiveShadow = true; G.add(b); };
  const marble = mat(0xefece6, { roughness: .25 }), stone = mat(0xf4f2ec, { roughness: .35 });
  // the drive: a ribbon of white marble, 5.8 m wide
  { const pts = [], W2 = 2.9;
    for (let x = 86.5; x > 54; x -= 1) pts.push([x, 48.4]);
    for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 - i / 24 * Math.PI / 2; pts.push([54 + Math.cos(a) * 8, 56.4 + Math.sin(a) * 8]); }
    for (let z = 57.4; z <= 66.4; z += 1) pts.push([46, z]);
    const P = [], UV = [], I = []; let L = 0;
    pts.forEach(([x, z], i) => {
      const [ax, az] = pts[Math.max(0, i - 1)], [bx2, bz] = pts[Math.min(pts.length - 1, i + 1)];
      let tx = bx2 - ax, tz = bz - az; const tl = Math.hypot(tx, tz); tx /= tl; tz /= tl;
      if (i) L += Math.hypot(x - pts[i - 1][0], z - pts[i - 1][1]);
      P.push(x - tz * W2, .035, z + tx * W2, x + tz * W2, .035, z - tx * W2); UV.push(0, L / 3, 2, L / 3);
      if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); geo.setIndex(I); geo.computeVertexNormals();
    if (geo.attributes.normal.getY(0) < 0) { const n = geo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); geo.index.array.reverse(); }
    const t = T.paving.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
    const drive = new THREE.Mesh(geo, mat(0xf3f0ea, { map: t, roughness: .3 })); drive.receiveShadow = true; G.add(drive); }
  // the front path from the porch, and a round fountain court where it meets the drive
  box(G, 21.4, .04, 2.6, marble, 72.5, 0, 53.5, false);
  const FX = 61.5, FZ = 57;
  disc(G, 3.6, 0, .05, marble, FX, FZ);
  disc(G, 1.9, 0, .55, stone, FX, FZ); disc(G, 1.95, .53, .05, GLOW, FX, FZ);
  { const water = new THREE.Mesh(new THREE.CircleGeometry(1.78, 40).rotateX(-Math.PI / 2), mat(0x7fc8e2, { roughness: .05, metalness: .4, emissive: 0x24607a, emissiveIntensity: .3 })); water.position.set(FX, .57, FZ); G.add(water);
    cyl(G, .18, .3, 1.3, stone, FX, .57, FZ, 16); const top = new THREE.Mesh(new THREE.SphereGeometry(.32, 20, 12), GOLD); top.position.set(FX, 1.95, FZ); G.add(top); }
  solid(town, FX - 1.9, FX + 1.9, FZ - 1.9, FZ + 1.9, 0, .55);
  [[FX - 3.1, FZ + 2.6, Math.PI * .78], [FX + 3.1, FZ + 2.6, -Math.PI * .78]].forEach(([x, z, a]) => {   // two white benches facing the fountain
    const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = a; G.add(b);
    box(b, 1.8, .08, .55, stone, 0, .42, 0); box(b, 1.8, .5, .07, stone, 0, .5, -.26); [-.75, .75].forEach(dx => box(b, .08, .42, .5, stone, dx, 0, 0)); });
  // flowering shrubs: a mound of small leaves dotted with white (or pink) flowers, as in the first garden
  const blooms = (x0, z0, x1, z1, y, n, pink) => {
    for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * r(), z = z0 + (z1 - z0) * r(), k = .24 + r() * .16;
      ball(x, y + k * .6, z, k, M.leaf2, .75);
      for (let j = 0; j < 3; j++) ball(x + (r() - .5) * k * 1.3, y + k * (.9 + r() * .4), z + (r() - .5) * k * 1.3, .09 + r() * .04, pink && r() < .5 ? M.blossom : M.bloom); }
  };
  // a neat garden tree, its round crown green or in pink blossom
  const gardenTree = (x, z, s, m) => {
    cyl(G, .08 * s, .13 * s, 2.4 * s, mat(0x8a7560, { map: TREE_T.bark }), x, 0, z, 9); solid(town, x - .2, x + .2, z - .2, z + .2, 0, 2.4 * s);
    ball(x, 2.8 * s, z, 1.0 * s, m, .9); ball(x + .55 * s, 3.05 * s, z + .2 * s, .72 * s, m); ball(x - .5 * s, 3.15 * s, z - .3 * s, .68 * s, m); ball(x + .1 * s, 3.5 * s, z + .35 * s, .6 * s, m);
  };
  // the box-hedge planters full of white flowers, each round a little tree
  const planter = (x0, z0, x1, z1, tree) => {
    const t = .35, h = .55;
    rect(x0, z0, x1, z0 + t, 0, h, M.hedge); rect(x0, z1 - t, x1, z1, 0, h, M.hedge); rect(x0, z0 + t, x0 + t, z1 - t, 0, h, M.hedge); rect(x1 - t, z0 + t, x1, z1 - t, 0, h, M.hedge);
    box(G, x1 - x0 - 2 * t, .2, z1 - z0 - 2 * t, mat(0x5b4a3a, { roughness: 1 }), (x0 + x1) / 2, 0, (z0 + z1) / 2, false);
    blooms(x0 + t + .25, z0 + t + .25, x1 - t - .25, z1 - t - .25, .2, Math.round((x1 - x0) * (z1 - z0) * 1.1), r() < .4);
    if (tree) gardenTree((x0 + x1) / 2, (z0 + z1) / 2, .9, tree);
  };
  // the first garden's four, either side of the drive and the path by the house (villa z 19.6–23.6 and 25.4–29.4)
  [[19.6, 23.6], [25.4, 29.4]].forEach(([c, d], j) => { const [xa] = V(0, d), [xb] = V(0, c);
    planter(xa, 55.7, xb, 61.3, j ? M.blossom : M.leaf); planter(xa, 41.5, xb, 45.1, j ? M.leaf : M.blossom); });
  // and more down the drive, and in the garden by the gates
  planter(66.8, 55.7, 70.8, 61.3, false); planter(66.8, 41.5, 70.8, 45.1, M.blossom); planter(60.8, 41.5, 64.8, 45.1, M.leaf); planter(54.6, 41.5, 58.6, 45.1, false);
  planter(40.4, 41.5, 44.6, 45.1, M.blossom); planter(40.4, 46.6, 44.6, 50.2, false);
  // white shrubs between the drive and the path
  for (let x = 63; x < 83; x += 2.6) blooms(x, 51.5, x + 2, 52, 0, 3, x > 75);
  // the cypresses: tall, dark and slim, in an avenue down the drive and either side of the gates
  [77.6, 71.8, 65.8, 59.7].forEach(x => TREES.push([x, 43.3, .9]));
  [[50.5, 45.3], [42.2, 54], [42.2, 60], [49.8, 61.6], [65.6, 62.8], [57.4, 62.8], [83.6, 62.9]].forEach(([x, z], i) => TREES.push([x, z, .86 + i % 3 * .03]));
  // blossom trees, and a green one, round the lawns
  [[43, 52.6, 1.2, M.blossom], [52.2, 62.4, 1.1, M.blossom], [40.9, 63.2, .95, M.leaf], [73.7, 63.3, .9, M.blossom]].forEach(([x, z, s, m]) => gardenTree(x, z, s, m));
  // the hedge round it all, with the gates on third road
  rect(ESTATE.x0, 40.3, ESTATE.x1, 41, 0, .95, M.hedge); rect(ESTATE.x0, 41, ESTATE.x0 + .7, 65, 0, .95, M.hedge); rect(ESTATE.x1 - .7, 41, ESTATE.x1, 65, 0, .95, M.hedge);
  rect(ESTATE.x0, 65, 42.15, 65.7, 0, .95, M.hedge); rect(49.85, 65, ESTATE.x1, 65.7, 0, .95, M.hedge);
  [42.6, 49.4].forEach(x => {   // the gate posts: white, with a gold lamp on top
    rect(x - .45, 64.9, x + .45, 65.8, 0, 2.4, stone); box(G, 1.05, .12, 1.05, stone, x, 2.4, 65.35, false);
    const l = new THREE.Mesh(new THREE.SphereGeometry(.24, 16, 10), GLOW); l.position.set(x, 2.75, 65.35); G.add(l);
  });
  sign(town.group, "Arduan's house", '#7fd3ff', 46, 4.2, 66.2, .9);
  // garden lamps along the drive
  for (let x = 59; x < 86; x += 9) LAMPS.push([x, 51.75]);
  town.zones.push({ x0: ESTATE.x0, x1: ESTATE.x1, z0: ESTATE.z0, z1: ESTATE.z1, name: "Arduan's garden" });
}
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
// Built with the family house's own kit (see estates.js), so you can walk in: its walls, stairs and rails go into the
// town's solids, and the camera stays inside its walls.
function kitBuilding(build, area) {
  const root = new THREE.Group(); town.group.add(root); const col = [], cam = [];
  setVillaWorld({ root, col, cam }); build();
  col.forEach(c => solid(town, c.x0, c.x1, c.z0, c.z1, c.y0, c.y1));
  mergeStatic(root); ESTATES.push({ ...area, cam });
}
function buildMansion() {
  kitBuilding(kitMansion, { name: "Lilith and Brayden's mansion", x0: MAN.x0 - 3, x1: MAN.x1 + 3, z0: MAN.z0 - 3, z1: MAN.z1 + 3, floors: [[MAN.f3 - .3, 'the pavilion and the roof terrace'], [MAN.f2 - .3, 'upstairs'], [.3, 'on the stairs'], [-1, 'downstairs']] });
  const G = town.group, cx = (MAN.x0 + MAN.x1) / 2;
  // the front court: pale paving, a path of marble to the doors between two reflecting pools, lamps and cypresses
  box(G, 40, .05, 36, mat(0xeef3f4, { map: T.paving }), cx, -.04, 131, false);
  box(G, 5.4, .03, 8, mat(0xf6f4ef, { roughness: .3 }), 157.3, 0, 116, false);
  [146.5, 168].forEach(x => {
    const pool = new THREE.Mesh(new THREE.CircleGeometry(3, 40).rotateX(-Math.PI / 2), mat(0x8fd6ef, { roughness: .05, metalness: .5, emissive: 0x2a7090, emissiveIntensity: .4 }));
    pool.scale.set(1.9, 1, .75); pool.position.set(x, .06, 116); G.add(pool);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3, .09, 6, 48), GOLD); rim.rotation.x = Math.PI / 2; rim.scale.set(1.9, .75, 1); rim.position.set(x, .08, 116); G.add(rim);
  });
  [153.6, 161].forEach(x => { cyl(G, .1, .14, 3.4, GOLD, x, 0, 114, 10); const l = new THREE.Mesh(new THREE.SphereGeometry(.32, 14, 10), mat(0xfff4d6, { emissive: 0xffd890, emissiveIntensity: 2 })); l.position.set(x, 3.6, 114); G.add(l); });
  TREES.push([141.2, 118.6, .9], [172.8, 118.6, .92], [141.2, 142, .88], [172.8, 142, .95]);
  sign(town.group, "Lilith and Brayden's mansion", '#b8e6ff', cx, MAN.top + 4, 118, 1.6);
}

// ---- Mr. Walker's apartment building (blue and white), on the land at the west end of road B, and the boardwalk
// that runs along the top of the cliff beside it, over the sea
function buildBoardwalk() {
  const G = town.group;
  const planks = (len) => { const t = T.planks.clone(); t.needsUpdate = true; t.repeat.set(1, len / 4); t.rotation = Math.PI / 2; return mat(0xffffff, { map: t, roughness: .85 }); };
  const rail = mat(0xf2f0ea), post = mat(0x6e5640, { map: T.rock, roughness: 1 });
  // along the top of the cliff
  box(G, 5.5, .3, 390, planks(390), -32.75, -.3, -49);
  walk(town, -35.5, -30, -244, 146);
  // its sea-side rail, with a gap at the top of the way down (z 40 to 46)
  [[-244, 40], [46, 146]].forEach(([z0, z1]) => { box(G, .1, .1, z1 - z0, rail, -35.4, 1, (z0 + z1) / 2); solid(town, -35.6, -35.3, z0, z1, 0, 1.05); });
  [[-244, -243.8], [145.8, 146]].forEach(([z0, z1]) => solid(town, -35.6, -30, z0, z1, 0, 1.05));
  for (let z = -242; z <= 144; z += 4) if (z < 40 || z > 46) box(G, .1, 1, .1, rail, -35.4, 0, z);
  for (let z = -242; z <= 142; z += 12) { cyl(G, .25, .25, 11, post, -34.8, -11.3, z, 8); if (z > 124) solid(town, -35.05, -34.55, z - .25, z + .25, -11, -.3); }
  for (let z = -234; z <= 140; z += 22) LAMPS.push([-35, z]);

  // ---- the way down to the sea: off the boardwalk at the end of second street, a landing, then a long gentle ramp
  // down the face of the cliff to a beach at the bottom, and a jetty out over the water
  const X0 = -41.5, X1 = -36, ZT = 46, ZB = 126, DROP = 10.5, yAt = z => -DROP * clamp((z - ZT) / (ZB - ZT), 0, 1);
  box(G, X1 - X0 + .5, .3, 6, planks(6), (X0 + X1 + .5) / 2, -.3, 43); walk(town, X0, -35.5, 40, ZT);
  solid(town, X0 - .1, -35.5, 39.8, 40, 0, 1.05); box(G, X1 - X0 + .6, .1, .1, rail, (X0 + X1 + .5) / 2, 1, 40);
  const L = Math.hypot(ZB - ZT, DROP), tilt = Math.atan2(DROP, ZB - ZT);
  const ramp = box(G, X1 - X0, .3, L, planks(L), (X0 + X1) / 2, 0, (ZT + ZB) / 2); ramp.rotation.x = tilt; ramp.position.y = -DROP / 2 - .15 / Math.cos(tilt);
  for (let i = 0, n = 160; i < n; i++) { const z0 = ZT + (ZB - ZT) * i / n, z1 = ZT + (ZB - ZT) * (i + 1) / n; walk(town, X0, X1, z0, z1, yAt((z0 + z1) / 2)); }
  // rails both sides (the cliff side too: below it is the gap under the boardwalk), with gold lights on the posts
  [X0 + .05, X1 - .05].forEach(x => {
    const hr = box(G, .08, .08, L, rail, x, 0, (ZT + ZB) / 2); hr.rotation.x = tilt; hr.position.y = -DROP / 2 + 1;
    for (let z = ZT; z <= ZB; z += 4) { box(G, .1, 1, .1, rail, x, yAt(z), z); const l = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), GLOW); l.position.set(x, yAt(z) + 1.08, z); G.add(l); }
  });
  solid(town, X0 - .2, X0, 40, ZB, -11, 1.05); solid(town, X1, X1 + .2, ZT, ZB, -11, 1.05);
  // stilts under the ramp, down into the sea
  for (let z = ZT + 8; z < ZB; z += 10) [X0 + .3, X1 - .3].forEach(x => cyl(G, .18, .18, yAt(z) + 11.6, post, x, -11.6, z, 8));

  // ---- the beach: a long strand of soft sand at the foot of the cliffs, from the bottom of the ramp round the
  // corner and all along the south of the town, wet and darker where the waves come in, then a line of foam
  const sand = (() => { const t = T.sand.clone(); t.needsUpdate = true; t.repeat.set(.25, .25); return t; })();
  const BEACH = beachShape(0);
  { const geo = new THREE.ExtrudeGeometry(BEACH, { depth: .8, bevelEnabled: true, bevelThickness: .24, bevelSize: .6, bevelSegments: 3, curveSegments: 40 }); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat(0xffffff, { map: sand, roughness: 1 })); m.position.y = -11.55; m.receiveShadow = true; G.add(m); }
  { const geo = new THREE.ExtrudeGeometry(beachShape(2.2), { depth: .4, bevelEnabled: true, bevelThickness: .12, bevelSize: .5, bevelSegments: 2, curveSegments: 40 }); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat(0xb39a72, { map: sand, roughness: .35, metalness: .1 })); m.position.y = -11.42; m.receiveShadow = true; G.add(m); }
  const foam = beachShape(5); foam.holes.push(beachShape(1.2));
  FOAM = new THREE.Mesh(new THREE.ShapeGeometry(foam, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .4, depthWrite: false }));
  FOAM.position.y = -10.94; G.add(FOAM);
  walk(town, -58, -33.5, 122, 166, -10.5); walk(town, -46, 114, 153.5, 171, -10.5);
  // parasols with loungers, all along the sand, and a few rocks
  const r = rng(404);
  [[-50, 134], [-44, 152], [-20, 162], [12, 165], [44, 165], [78, 163], [104, 160]].forEach(([x, z], i) => {
    cyl(G, .06, .06, 2.6, GOLD, x, -10.5, z, 8);
    const top = new THREE.Mesh(new THREE.SphereGeometry(1.7, 28, 8, 0, TAU, 0, Math.PI / 2), mat([0xf7f4ee, 0x8fdcc2, 0xa3b596, 0xffd0a8][i % 4], { roughness: .5, side: THREE.DoubleSide })); top.scale.y = .32; top.position.set(x, -8, z); top.castShadow = true; G.add(top);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.7, .04, 6, 40), GLOW); rim.rotation.x = Math.PI / 2; rim.position.set(x, -8, z); G.add(rim);
    [-1, 1].forEach(sd => { const lo = box(G, .8, .25, 2, WHITE, x + sd * 1.1, -10.5, z + .4); lo.rotation.x = .08; box(G, .8, .5, .2, WHITE, x + sd * 1.1, -10.35, z - .55).rotation.x = -.6; solid(town, x + sd * 1.1 - .4, x + sd * 1.1 + .4, z - .6, z + 1.4, -10.5, -10.1); });
  });
  for (let i = 0; i < 22; i++) {
    const s = .4 + r() * .9, west = i < 7, x = west ? -60 + r() * 4 : -40 + r() * 155, z = west ? 124 + r() * 40 : 171 + r() * 3;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 1), mat(0xffffff, { map: T.rock, roughness: .95 })); rock.position.set(x, -10.7, z); rock.rotation.set(r() * 3, r() * 3, r() * 3); rock.scale.y = .6; rock.castShadow = true; G.add(rock);
  }
  // the jetty, out to sea from the beach
  const JZ = 141, JX0 = -86, JX1 = -60;
  { const t = T.planks.clone(); t.needsUpdate = true; t.repeat.set(1, (JX1 - JX0) / 4); box(G, JX1 - JX0, .25, 4, mat(0xffffff, { map: t, roughness: .85 }), (JX0 + JX1) / 2, -10.55, JZ); }
  walk(town, JX0, JX1 + 1, JZ - 2, JZ + 2, -10.3);
  for (let x = JX0 + 1; x < JX1; x += 5) [JZ - 1.8, JZ + 1.8].forEach(z => { cyl(G, .16, .16, 2.4, post, x, -12, z, 8); box(G, .1, .9, .1, rail, x, -10.3, z); });
  [JZ - 1.9, JZ + 1.9].forEach(z => { box(G, JX1 - JX0, .08, .08, rail, (JX0 + JX1) / 2, -9.4, z); solid(town, JX0, JX1, z - .1, z + .1, -10.3, -9.3); });
  solid(town, JX0 - .2, JX0, JZ - 2, JZ + 2, -10.3, -9.3); box(G, .08, .08, 4, rail, JX0, -9.4, JZ);
  { const l = new THREE.Mesh(new THREE.SphereGeometry(.3, 14, 10), mat(0xfff4d6, { emissive: 0xffd890, emissiveIntensity: 2 })); l.position.set(JX0 + .5, -7.4, JZ - 1.8); G.add(l); cyl(G, .07, .1, 3, GOLD, JX0 + .5, -10.3, JZ - 1.8, 8); }
  sign(G, 'The beach', '#ffe6b8', -46, -5.5, 140, 1.2); sign(G, 'The beach', '#ffe6b8', 40, -5.5, 162, 1.2);
}
// Mr. Walker's: built with the family house's kit (see estates.js), so you can go in
function buildApartmentsHere() {
  const G = town.group;
  kitBuilding(kitApartments, { name: "Mr. Walker's apartments", x0: APT.x0 - 1, x1: APT.x1 + 1, z0: APT.z0 - 1, z1: APT.z1 + 4, floors: [[APT.fh - .3, 'first floor'], [.3, 'on the stairs'], [-1, 'the lobby']] });
  box(G, 8, .04, 3, mat(0xd9d3c6, { map: T.paving }), -21, 0, 28.5, false);
  sign(G, "Mr. Walker's apartments", '#9fd0ff', -21, APT.fh * APT.floors + 4, 17, 1.5);
}

await stage(.88, 'Hanging the gravity cities at every angle…');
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
const NORMAL_COLORS = { walls: ['#f7f4ee', '#f7f4ee', '#dfe8ee', '#efe6da', '#e5efe2', '#f3e1d6'], roofs: ['#8f9e8b', '#c9a66b', '#3d4652', '#7fa7bf'], tower: ['#e7ecef', '#f1efe9', '#dde6e4'] };
CITY_DEFS.forEach((d, i) => {
  const up = new V3(-Math.sin(d.phi), Math.cos(d.phi), 0);
  const pos = RING_C.clone().addScaledVector(up, -RING_R);
  const q = new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), d.phi);
  const b = makeBody(d.id, d.name, pos, q, { palette: d.palette || 'normal', kill: -45, note: d.note, city: true });
  const C = d.palette === 'upside' ? UPSIDE_COLORS : NORMAL_COLORS, r = rng(100 + i * 17), G = b.group, warm = d.palette === 'upside';
  const accent = warm ? 0xffb98a : 0xbfe0ff, accentM = mat(0xffffff, { emissive: accent, emissiveIntensity: 1.4 });
  // the platform: lawn on a white hull edged with light; underneath, the hull narrows in rings of gold to its gravity
  // engine, a glowing core that holds the whole city warm
  const S = 54;   // half its width
  const top = mat(warm ? 0x9ad8b8 : 0xffffff, warm ? { roughness: .8 } : { map: grassTiled(12), roughness: .95 });
  const base = new THREE.Mesh(new RoundedBoxGeometry(S * 2, 4, S * 2, 3, 1.8), top); base.position.y = -2; base.receiveShadow = true; G.add(base);
  const hullM = mat(warm ? 0xf6e7da : 0xf4f3ef, { roughness: .35, metalness: .15 });
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(S * 1.18, S * .35, 30, 8, 1), hullM); hull.rotation.y = Math.PI / 8; hull.position.y = -19; G.add(hull);
  [-8, -16, -24, -31].forEach((y, k) => { const rad = S * 1.18 - (S * .83) * (-y - 4) / 30; const ring = new THREE.Mesh(new THREE.TorusGeometry(rad * .93, .28, 6, 8), k % 2 ? GOLD : accentM); ring.rotation.set(Math.PI / 2, 0, Math.PI / 8); ring.position.y = y; G.add(ring); });
  const core = new THREE.Mesh(new THREE.SphereGeometry(9, 32, 16), mat(0xffffff, { emissive: warm ? 0xffc785 : 0x8fd8ff, emissiveIntensity: 1.8 })); core.position.y = -36; G.add(core);
  const edge = new THREE.Mesh(new THREE.TorusGeometry(S * Math.SQRT2, .45, 6, 4), accentM); edge.rotation.set(Math.PI / 2, 0, Math.PI / 4); edge.position.y = .05; G.add(edge);
  // a glass rail round the edge
  const railM = mat(0xd9ecf2, { transparent: true, opacity: .38, roughness: .05, depthWrite: false });
  [[0, -S + .6, S * 2, .1], [0, S - .6, S * 2, .1], [-S + .6, 0, .1, S * 2], [S - .6, 0, .1, S * 2]].forEach(([x, z, w, dd]) => { box(G, w, 1.1, dd, railM, x, 0, z, false); box(G, w ? w : .14, .08, dd ? dd : .14, GOLD, x, 1.1, z, false); });
  solid(b, -S, S, -S, -S + .7, 0, 1.2); solid(b, -S, S, S - .7, S, 0, 1.2); solid(b, -S, -S + .7, -S, S, 0, 1.2); solid(b, S - .7, S, -S, S, 0, 1.2);
  walk(b, -S, S, -S, S);
  b.houses = new THREE.Group(); G.add(b.houses);
  // streets: a ring road and a cross, paved, with lines of light along them
  const pv = mat(warm ? 0xf0d9c4 : 0xd9d3c6, { map: T.paving });
  [-17, 17].forEach(c => { box(G, S * 2 - 8, .05, 7, pv, 0, 0, c, false); box(G, 7, .05, S * 2 - 8, pv, c, 0, 0, false);
    [-3.6, 3.6].forEach(o => { box(G, S * 2 - 8, .02, .12, accentM, 0, .05, c + o, false); box(G, .12, .02, S * 2 - 8, accentM, c + o, .05, 0, false); }); });
  box(G, S * 2 - 8, .05, 6, pv, 0, 0, -S + 6, false); box(G, S * 2 - 8, .05, 6, pv, 0, 0, S - 6, false); box(G, 6, .05, S * 2 - 8, pv, -S + 6, 0, 0, false); box(G, 6, .05, S * 2 - 8, pv, S - 6, 0, 0, false);
  // the plaza in the middle: a pool, and the city's gravity compass, three gold rings turning round a ball of light
  disc(G, 11, 0, .06, pv, 0, 0); disc(G, 5, 0, .5, WHITE, 0, 0); disc(G, 5.05, .48, .05, accentM, 0, 0);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(4.7, 48).rotateX(-Math.PI / 2), mat(0x7fc8e2, { roughness: .05, metalness: .4, emissive: 0x24607a, emissiveIntensity: .35 })); pool.position.y = .52; G.add(pool);
  solid(b, -5, 5, -5, 5, 0, .5);
  const compass = new THREE.Group(); compass.position.y = 7.5; G.add(compass);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(1.1, 32, 16), mat(0xffffff, { emissive: accent, emissiveIntensity: 1.6 })); compass.add(orb);
  [3, 3.6, 4.2].forEach((rr, k) => { const t = new THREE.Mesh(new THREE.TorusGeometry(rr, .12, 8, 64), warm ? mat(0xf08a76, { metalness: .6, roughness: .3 }) : GOLD); t.rotation.set(k * 1.05, k * .7, 0); compass.add(t); });
  HOVER.push({ spin: compass });
  sign(G, d.name, warm ? '#ffcf9e' : '#ffd36b', 0, 15, 0, 1.8);
  // a 3 by 3 grid of blocks round the plaza: clusters of towers, or futuristic homes, and three free plots
  const cells = []; [-34, 0, 34].forEach(x => [-34, 0, 34].forEach(z => { if (x || z) cells.push([x, z]); }));
  const freeCells = new Set(); while (freeCells.size < 3) freeCells.add(r() * cells.length | 0);
  const tops = {};
  cells.forEach(([x, z], k) => {
    const rot = Math.abs(x) >= Math.abs(z) ? (x > 0 ? -Math.PI / 2 : Math.PI / 2) : (z > 0 ? Math.PI : 0);   // face the plaza
    if (freeCells.has(k)) { addPlot(b, x, z, rot, d.name); return; }
    const kind = r();
    if (kind < .62) {   // towers: one tall one, or a pair, or three of different heights
      const n = 1 + (r() * 3 | 0), spots = n === 1 ? [[0, 0, 15]] : n === 2 ? [[-6, -4, 10], [6, 5, 10]] : [[-6.5, -6.5, 9], [6.5, -5, 9], [0, 7, 10]];
      spots.forEach(([dx, dz, w]) => { const h = 22 + r() * (n === 1 ? 70 : 48); tower(b, x + dx, z + dz, w, w * (.8 + r() * .3), h, C.tower[r() * C.tower.length | 0], r() < .55, r() * 1e9 | 0); tops[x + ',' + z] = Math.max(tops[x + ',' + z] || 0, h); });
    } else {   // homes: two futuristic houses side by side, and a little garden
      [-6, 6].forEach(o => { const h = makeHouse({ wall: C.walls[r() * C.walls.length | 0], roof: C.roofs[r() * C.roofs.length | 0], seed: r() * 1e9 | 0 }); const sw = Math.abs(Math.sin(rot)) > .5; placeHouse(b, h.g, x + (sw ? 0 : o), z + (sw ? o : 0), rot, h.w, h.d, h.top); });
    }
  });
  // sky bridges between tall neighbours
  [[-34, -34, 0, -34], [34, -34, 34, 0], [34, 34, 0, 34], [-34, 34, -34, 0]].forEach(([ax, az, bx2, bz]) => {
    const ha = tops[ax + ',' + az], hb = tops[bx2 + ',' + bz]; if (!ha || !hb) return;
    const y = Math.min(ha, hb) * .62, len = Math.hypot(bx2 - ax, bz - az) - 12, br = new THREE.Group(); br.position.set((ax + bx2) / 2, y, (az + bz) / 2); br.rotation.y = Math.atan2(bx2 - ax, bz - az); b.houses.add(br);
    box(br, 3.6, 2.8, len, railM, 0, 0, 0, false); box(br, 4, .3, len, WHITE, 0, -.3, 0); box(br, 4, .3, len, WHITE, 0, 2.8, 0); [-1.9, 1.9].forEach(o => box(br, .08, .08, len, accentM, o, 0, 0, false));
  });
  mergeStatic(b.houses);
  // trees and lamps along the outer promenade, and hover pods circling the city
  const trees = [], lamps = [];
  for (let k = -48; k <= 48; k += 8) { [[k, -S + 2.6], [k, S - 2.6], [-S + 2.6, k], [S - 2.6, k]].forEach(([x, z]) => trees.push([x, z, r() * .75])); }
  [-17, 17].forEach(c => { for (let k = -44; k <= 44; k += 14) lamps.push([k, c - 4.3], [c + 4.3, k]); });
  plantTrees(b, trees); plantLamps(b, lamps);
  for (let k = 0; k < 7; k++) {
    const m = new THREE.Group(); G.add(m);
    const shell = new THREE.Mesh(geoOf('podBody', () => new RoundedBoxGeometry(1.9, .85, 3.8, 3, .38)), mat([0xf4f4f2, 0x1f3a5f, 0xc9ccd1, 0x8fdcc2, 0xf08a76][k % 5], { roughness: .2, metalness: .6 })); m.add(shell);
    const g2 = new THREE.Mesh(geoOf('podGlow', () => new THREE.CircleGeometry(.9, 20).rotateX(Math.PI / 2)), FLIGHT_GLOW); g2.position.y = -.45; m.add(g2);
    HOVER.push({ mesh: m, circle: 42 + (k % 3) * 5, y: 14 + (k % 4) * 4, speed: (.12 + r() * .1) * (k % 2 ? 1 : -1), s: r() * TAU });
  }
  b.spawn = { x: 0, z: 8, yaw: 0 };
});

// floating plots of land over the town: some the right way warm, some upside down
const ISLANDS = [
  { id: 'isl1', name: 'The floating town over the park', pos: new V3(14, 40, 50), flip: false },
  { id: 'isl2', name: 'The floating town over the café', pos: new V3(128, 44, 14), flip: false },
  { id: 'isl3', name: 'The upside-down town over first street', pos: new V3(80, 76, 18), flip: true },
  { id: 'isl4', name: 'The upside-down town over the tennis courts', pos: new V3(118, 70, 104), flip: true },
];
// Each is a little floating town: a ring of futuristic homes round a free plot in the middle, a path of white stone
// with lamps, trees and flower beds, a rim of gold light, and rock hanging underneath with crystals glowing in it.
ISLANDS.forEach((d, i) => {
  const q = new THREE.Quaternion(); if (d.flip) q.setFromAxisAngle(new V3(0, 0, 1), Math.PI);
  const b = makeBody(d.id, d.name, d.pos, q, { kill: -45, palette: 'normal', island: true });
  const G = b.group, r = rng(300 + i), RAD = 34;
  b.houses = new THREE.Group(); G.add(b.houses);
  cyl(G, RAD, RAD - 1, 2, mat(0xffffff, { map: grassTiled(7), roughness: .95 }), 0, -2, 0, 72);
  const rock = new THREE.Mesh(new THREE.ConeGeometry(RAD - 1, 38, 14, 4), mat(0x8b7d6b, { map: T.rock, roughness: .95 }));
  { const p = rock.geometry.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k), f = 1 + (noise2(p.getX(k) * .2 + i, p.getZ(k) * .2, 5 + i) - .5) * .5 * (y < 18 ? 1 : 0); p.setX(k, p.getX(k) * f); p.setZ(k, p.getZ(k) * f); } rock.geometry.computeVertexNormals(); }
  rock.rotation.x = Math.PI; rock.position.y = -21; G.add(rock);
  const crystal = mat(0xcfeeff, { emissive: 0x6fc8ff, emissiveIntensity: 1.2, roughness: .1, metalness: .2 });
  for (let k = 0; k < 9; k++) { const a = r() * TAU, rr = 6 + r() * 16, h = 2 + r() * 4, c = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), crystal); c.scale.set(.6, h, .6); c.position.set(Math.cos(a) * rr, -6 - (1 - rr / 24) * 18 * r() - h, Math.sin(a) * rr); c.rotation.z = (r() - .5) * .4; G.add(c); }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(RAD, .35, 8, 96), GLOW); rim.rotation.x = Math.PI / 2; rim.position.y = -.1; G.add(rim);
  walk(b, -RAD + 3, RAD - 3, -12, 12); walk(b, -12, 12, -RAD + 3, RAD - 3); walk(b, -24, 24, -24, 24);
  // the path round the plot, with lamps, and spokes out to the houses
  const pv = mat(0xefece6, { roughness: .3 });
  { const ring = new THREE.Mesh(new THREE.RingGeometry(14.2, 17.2, 64).rotateX(-Math.PI / 2), pv); ring.position.y = .03; ring.receiveShadow = true; G.add(ring); }
  const homes = 7, lamps = [], trees = [];
  for (let k = 0; k < homes; k++) {
    const a = (k + .5) / homes * TAU, x = Math.sin(a) * 25, z = Math.cos(a) * 25;
    const h = makeHouse({ wall: NORMAL_COLORS.walls[r() * NORMAL_COLORS.walls.length | 0], roof: NORMAL_COLORS.roofs[r() * NORMAL_COLORS.roofs.length | 0], seed: 900 + i * 31 + k });
    const s = Math.min(1, 8.6 / Math.max(h.w, h.d)); h.g.scale.setScalar(s);
    placeHouse(b, h.g, x, z, a + Math.PI, h.w * s, h.d * s, h.top * s);
    const sp = box(G, 2.2, .04, 5, pv, Math.sin(a) * 19, 0, Math.cos(a) * 19, false); sp.rotation.y = a;
    lamps.push([Math.sin(a + .45) * 18, Math.cos(a + .45) * 18]);
    trees.push([Math.sin(a + TAU / homes / 2) * 27.5, Math.cos(a + TAU / homes / 2) * 27.5, r() * .75]);
  }
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + .3; planterBox(G, Math.sin(a) * 12.9, Math.cos(a) * 12.9, 1.4, 1.4, r); }
  plantTrees(b, trees); plantLamps(b, lamps);
  mergeStatic(b.houses);
  sign(G, d.name.replace(/^The /, ''), '#ffe6b8', 0, 9, -14, 1.1);
  addPlot(b, 0, 0, 0, d.name);
  b.spawn = { x: 0, z: 19.5, yaw: 0 };
});

// ---------------------------------------------------------------- the sky fields: room for the biggest buildings
// The schools, the rink, the tennis courts, the mansion and the apartments are too big for a plot in town, so two wide
// floating meadows hang off the ends of the town, each with two great lots side by side: one the right way up, past
// the city, and one upside down, out past the beach.
const FIELDS = [
  { id: 'field1', name: 'The sky field past the city', pos: new V3(75, 55, -360), flip: false },
  { id: 'field2', name: 'The upside-down sky field past the beach', pos: new V3(75, 95, 300), flip: true },
];
const FIELD = { W: 64, D: 56, lot: { hw: 27, hd: 43, x: 31.5, z: -5 } };   // half its width and depth; each lot's half size and middle
FIELDS.forEach((d, i) => {
  const q = new THREE.Quaternion(); if (d.flip) q.setFromAxisAngle(new V3(0, 0, 1), Math.PI);
  const b = makeBody(d.id, d.name, d.pos, q, { kill: -50, field: true });
  const G = b.group, r = rng(520 + i), { W, D } = FIELD;
  // the meadow, a rim of gold light, rock hanging underneath with crystals glowing in it
  const meadow = new THREE.Mesh(new RoundedBoxGeometry(W * 2, 3, D * 2, 3, 1.4), mat(0xffffff, { map: grassTiled(16), roughness: .95 }));
  meadow.position.y = -1.5; meadow.receiveShadow = true; G.add(meadow);
  const rock = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 18, 4), mat(0x8b7d6b, { map: T.rock, roughness: .95 }));
  rock.scale.set(W * 1.05, 52, D * 1.05); rock.rotation.x = Math.PI; rock.position.y = -28; G.add(rock);
  const crystal = mat(0xcfeeff, { emissive: 0x6fc8ff, emissiveIntensity: 1.2, roughness: .1, metalness: .2 });
  for (let k = 0; k < 16; k++) { const a = r() * TAU, rr = .2 + r() * .55, h = 3 + r() * 6, c = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), crystal); c.scale.set(1, h, 1); c.position.set(Math.cos(a) * W * rr, -4 - (1 - rr) * 30 * r() - h, Math.sin(a) * D * rr); c.rotation.z = (r() - .5) * .4; G.add(c); }
  [[0, -D, W * 2, .4], [0, D, W * 2, .4], [-W, 0, .4, D * 2], [W, 0, .4, D * 2]].forEach(([x, z, w, dd]) => box(G, w, .3, dd, GLOW, x, -.2, z, false));
  // a glass rail round the edge, so nobody walks off by accident
  const railM = mat(0xd9ecf2, { transparent: true, opacity: .38, roughness: .05, depthWrite: false });
  [[0, -D + .6, W * 2, .1], [0, D - .6, W * 2, .1], [-W + .6, 0, .1, D * 2], [W - .6, 0, .1, D * 2]].forEach(([x, z, w, dd]) => { box(G, w, 1.1, dd, railM, x, 0, z, false); box(G, w, .08, dd, GOLD, x, 1.1, z, false); });
  solid(b, -W, W, -D, -D + .7, 0, 1.2); solid(b, -W, W, D - .7, D, 0, 1.2); solid(b, -W, -W + .7, -D, D, 0, 1.2); solid(b, W - .7, W, -D, D, 0, 1.2);
  walk(b, -W, W, -D, D);
  // a white path along the front of the lots and up between them, lamps along it, trees round the back and sides
  const pv = mat(0xefece6, { roughness: .3 }), L = FIELD.lot;
  box(G, W * 2 - 6, .04, 5, pv, 0, 0, L.z + L.hd + 4.5, false); box(G, 5, .04, D * 2 - 6, pv, 0, 0, 0, false);
  const lamps = [], trees = [];
  for (let x = -W + 6; x <= W - 6; x += 12) lamps.push([x, L.z + L.hd + 1.6]);
  for (let z = -D + 8; z < L.z + L.hd; z += 12) lamps.push([-2.9, z], [2.9, z]);
  for (let x = -W + 3; x <= W - 3; x += 7) trees.push([x, -D + 3, r() * .75]);
  for (let z = -D + 9; z <= D - 3; z += 8) trees.push([-W + 2.6, z, r() * .75], [W - 2.6, z, r() * .75]);
  plantTrees(b, trees); plantLamps(b, lamps);
  sign(G, d.name.replace(/^The /, ''), '#ffe6b8', 0, 12, L.z + L.hd + 4.5, 1.6);
  [[-1, 'the left lot'], [1, 'the right lot']].forEach(([s, side]) => addPlot(b, s * L.x, L.z, 0, d.name + ', ' + side, { size: 'huge', hw: L.hw, hd: L.hd, id: d.id + (s < 0 ? ':left' : ':right') }));
  b.spawn = { x: 0, z: L.z + L.hd + 4.5, yaw: 0 };
});

// ---------------------------------------------------------------- moving Arduan's house
const SAVE_KEY = 'gravity-town';
const save = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch { return {}; } })();
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode: no saving */ } };
let homePlot = null;
const UP = new V3(0, 1, 0);
// villa coordinates ⇄ the coordinates of the body the house stands on
function villaToBody(v, out = new V3()) { return out.set(v.x - VC.x, v.y, v.z - VC.z).applyAxisAngle(UP, homePlot.rot).add(new V3(homePlot.x, homePlot.y || 0, homePlot.z)); }
function bodyToVilla(p, out = new V3()) { return out.set(p.x - homePlot.x, p.y - (homePlot.y || 0), p.z - homePlot.z).applyAxisAngle(UP, -homePlot.rot).add(new V3(VC.x, 0, VC.z)); }
// his house is a mover too: its walls, floors and stairs (villa coordinates) are its solid boxes, round its middle VC
const ARDUAN = makeMover({ id: 'arduan', name: "Arduan's house", g: villa, size: 'big', merge: false,
  local: villaCol.map(b => ({ x0: b.x0 - VC.x, x1: b.x1 - VC.x, z0: b.z0 - VC.z, z1: b.z1 - VC.z, y0: b.y0, y1: b.y1 })),
  onPlace: p => { homePlot = p; save.plot = p.id; persist(); } });
function moveHouseTo(p) { setMover(ARDUAN, p); refreshPlots(); }
function doorOf() { // where to stand to go in: in the house's body's coordinates
  const d = villaToBody(new V3(8.6, 0, 19.6));
  return { body: homePlot.body, x: d.x, y: d.y, z: d.z, yaw: homePlot.rot };
}
let moving = false, moverSel = null;
function refreshPlots() { plots.forEach(p => { p.mark.visible = moving && !p.taken && (!moverSel || fits(moverSel, p)); }); }
// Everyone goes back where they were floated to last time. Those that moved are lifted first, so a lot one of them
// left is free for whatever was floated onto it (Arduan's house on the High School's old lot, say).
{ const want = Object.entries(save.movers || {}).map(([id, pid]) => [MOVERS.find(m => m.id === id), plots.find(p => p.id === pid)]).filter(([m, p]) => m && p && fits(m, p));
  const roofs = Object.entries(save.movers || {}).filter(([, pid]) => pid.startsWith('roof:')).map(([id, pid]) => [MOVERS.find(m => m.id === id), pid.slice(5)]).filter(([m]) => m);
  if ((save.plot || '').startsWith('roof:')) roofs.push([ARDUAN, save.plot.slice(5)]);
  [...want, ...roofs].forEach(([m]) => liftMover(m));
  moveHouseTo(plots.find(p => p.id === save.plot && !p.taken) || plots.find(p => p.home));
  want.forEach(([m, p]) => { if (!p.taken) setMover(m, p); });
  for (let pass = 0; pass < 4; pass++) roofs.forEach(([m, bid]) => { const base = MOVERS.find(o => o.id === bid); if (!base || !base.plot || base === m || (m.plot && (m.plot.on || m !== ARDUAN))) return; const r = roofPlot(base); if (!r.taken) setMover(m, r); });
  MOVERS.forEach(m => { if (!m.plot) { const p = m.home && !m.home.taken ? m.home : plots.find(p => !p.taken && fits(m, p)); if (p) setMover(m, p); } }); }
moverSel = ARDUAN;

await stage(.9, "Floating the furniture in Arduan's room…");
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

// ---------------------------------------------------------------- Creator mode: build your own upside-down world
// The game has two modes, kept apart the way a game keeps its adventure and its creative worlds apart. Adventure is
// the town. Creator (chosen on the title screen, ?mode=creator) is a world of its own: a wide empty plain hanging
// upside down in the sky, nothing else in sight, where you build a whole upside-down town for people to explore.
// N switches between building (pick a piece, click where it goes, R turns it, X is the eraser) and walking round
// what you've built. Share code gives a line of text that builds your world for anyone who loads it. Nothing you
// build ever appears in Adventure, and Adventure's town never appears here.
const CREATOR = params.get('mode') === 'creator';
const YOURS = makeBody('yours', 'Your World', new V3(-150, 150, -250), new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), Math.PI), { kill: -50, note: 'upside down, and yours to build', yours: true });
{ const G = YOURS.group, S = 50, r = rng(808);
  const grid = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#f4f1fa'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(150,130,200,.35)'; g.lineWidth = 2; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, h); g.moveTo(0, i * 32); g.lineTo(w, i * 32); g.stroke(); } }, true);
  grid.repeat.set(S / 8, S / 8);
  const base = new THREE.Mesh(new RoundedBoxGeometry(S * 2, 3, S * 2, 3, 1.4), mat(0xffffff, { map: grid, roughness: .7 })); base.position.y = -1.5; base.receiveShadow = true; G.add(base);
  const rock = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 16, 4), mat(0x8b7d9b, { map: T.rock, roughness: .95 })); rock.scale.set(S * 1.1, 40, S * 1.1); rock.rotation.x = Math.PI; rock.position.y = -22; G.add(rock);
  const crystal = mat(0xe6d9ff, { emissive: 0xa98cff, emissiveIntensity: 1.2, roughness: .1 });
  for (let k = 0; k < 12; k++) { const a = r() * TAU, rr = .2 + r() * .55, h = 3 + r() * 5, c = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), crystal); c.scale.set(1, h, 1); c.position.set(Math.cos(a) * S * rr, -4 - (1 - rr) * 24 * r() - h, Math.sin(a) * S * rr); G.add(c); }
  [[0, -S, S * 2, .4], [0, S, S * 2, .4], [-S, 0, .4, S * 2], [S, 0, .4, S * 2]].forEach(([x, z, w, d]) => box(G, w, .3, d, mat(0xffffff, { emissive: 0xb48cff, emissiveIntensity: 1.4 }), x, -.2, z, false));
  const railM = mat(0xe6dcf8, { transparent: true, opacity: .38, roughness: .05, depthWrite: false });
  [[0, -S + .6, S * 2, .1], [0, S - .6, S * 2, .1], [-S + .6, 0, .1, S * 2], [S - .6, 0, .1, S * 2]].forEach(([x, z, w, d]) => { box(G, w, 1.1, d, railM, x, 0, z, false); box(G, w, .08, d, GOLD, x, 1.1, z, false); });
  solid(YOURS, -S, S, -S, -S + .7, 0, 1.2); solid(YOURS, -S, S, S - .7, S, 0, 1.2); solid(YOURS, -S, -S + .7, -S, S, 0, 1.2); solid(YOURS, S - .7, S, -S, S, 0, 1.2);
  walk(YOURS, -S, S, -S, S);
  sign(G, 'Your World', '#d9c8ff', 0, 9, S - 12, 1.8);
  sign(G, 'N: build, or walk round what you built', '#ffe6b8', 0, 7.4, S - 12, 1.1);
  YOURS.spawn = { x: 0, z: S - 8, yaw: 0 };
}

// ---- the pieces. Each builds round (0, 0) with its front to +z, and gives back { g, local, top } (solid boxes in its
// own coordinates). Houses take a seed, so the same one comes back next time.
const pc = c => mat(c, { roughness: .4 });
const PIECES = {
  house: { name: 'House', make(seed) { const r = rng(seed), h = makeHouse({ kind: seed % HOUSE_KINDS.length, wall: NORMAL_COLORS.walls[r() * NORMAL_COLORS.walls.length | 0], roof: NORMAL_COLORS.roofs[r() * NORMAL_COLORS.roofs.length | 0], seed }); mergeStatic(h.g); return { g: h.g, local: [{ x0: -h.w / 2, x1: h.w / 2, z0: -h.d / 2, z1: h.d / 2, y0: 0, y1: h.top }], top: h.top }; } },
  upside: { name: 'Upside-down house', make(seed) {   // a house hanging upside down from a gold arch, its roof a few feet off the ground
    const r = rng(seed), g = new THREE.Group(), h = makeHouse({ kind: seed % HOUSE_KINDS.length, wall: UPSIDE_COLORS.walls[r() * UPSIDE_COLORS.walls.length | 0], roof: UPSIDE_COLORS.roofs[r() * UPSIDE_COLORS.roofs.length | 0], seed });
    mergeStatic(h.g); const H = h.top + 2.2; h.g.rotation.z = Math.PI; h.g.position.y = H; g.add(h.g);
    [-1, 1].forEach(sd => cyl(g, .16, .16, H + .4, GOLD, sd * (h.w / 2 + .5), 0, 0, 10)); box(g, h.w + 1.4, .3, .5, GOLD, 0, H, 0);
    return { g, local: [{ x0: -h.w / 2 - .7, x1: -h.w / 2 - .3, z0: -.3, z1: .3, y0: 0, y1: H }, { x0: h.w / 2 + .3, x1: h.w / 2 + .7, z0: -.3, z1: .3, y0: 0, y1: H }, { x0: -h.w / 2, x1: h.w / 2, z0: -h.d / 2, z1: h.d / 2, y0: 2.2, y1: H }], top: H + .3 }; } },
  tower: { name: 'Glass tower', make(seed) {
    const r = rng(seed), g = new THREE.Group(), h = 18 + (r() * 4 | 0) * 4, c = NORMAL_COLORS.walls[r() * NORMAL_COLORS.walls.length | 0];
    for (let y = 0; y < h; y += 4) { rslab(g, rrect(7, 7, 2.2), y, 3.65, curtain(c)); rplate(g, 7.7, 7.7, 2.5, y + 3.65, .35, WHITE); }
    return { g, local: [{ x0: -3.85, x1: 3.85, z0: -3.85, z1: 3.85, y0: 0, y1: h }], top: h }; } },
  shop: { name: 'Little shop', make(seed) {
    const r = rng(seed), g = new THREE.Group(), c = ['#ffd36b', '#8fdcc2', '#f6b98e', '#b48cff', '#7fd3ff'][r() * 5 | 0];
    rslab(g, rrect(6, 5, 1), 0, 3.6, plaster('#f7f4ee')); rplate(g, 6.6, 5.6, 1.2, 3.6, .3, WHITE);
    box(g, 4, 2.2, .06, mat(0xcfe8f2, { transparent: true, opacity: .45, roughness: .05 }), .6, .5, 2.52, false); box(g, 1.1, 2.4, .08, doorMat('#2a2d33'), -2.1, 0, 2.52, false);
    const awn = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 6.2, 16, 1, true, 0, Math.PI), mat(c, { side: THREE.DoubleSide })); awn.rotation.z = Math.PI / 2; awn.position.set(0, 3.1, 2.6); g.add(awn);
    return { g, local: [{ x0: -3, x1: 3, z0: -2.5, z1: 2.5, y0: 0, y1: 3.9 }], top: 3.9 }; } },
  stairs: { name: 'Steps up', make() {   // a flight of white steps, to climb onto what you've built
    const g = new THREE.Group(), local = [];
    for (let i = 0; i < 10; i++) { const y = (i + 1) * .4, z = 2.5 - i * .6; box(g, 2, .4, .6, WHITE, 0, y - .4, z - .3); local.push({ x0: -1, x1: 1, z0: z - .6, z1: z, y0: 0, y1: y }); }
    box(g, 2.06, .04, 6, GLOW, 0, 0, -.3, false);
    return { g, local, top: 4 }; } },
  platform: { name: 'Sky deck', make() {   // a round deck on a glowing stem, to build on top of
    const g = new THREE.Group(); disc(g, 5, 3.8, .3, WHITE, 0, 0, 40); disc(g, 5.06, 3.75, .06, GLOW, 0, 0, 40); cyl(g, .5, .8, 3.8, GLASS_UP, 0, 0, 0, 20);
    return { g, local: [{ x0: -3.6, x1: 3.6, z0: -3.6, z1: 3.6, y0: 3.8, y1: 4.1 }, { x0: -.7, x1: .7, z0: -.7, z1: .7, y0: 0, y1: 3.8 }], top: 4.1 }; } },
  tree: { name: 'Tree', make(seed) {
    const r = rng(seed), g = new THREE.Group(), h = 2.6 + r() * 1.4; cyl(g, .16, .24, h, mat(0x6b4a32, { roughness: .9 }), 0, 0, 0, 8);
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1 + r() * .6, 1), mat([0x5f9a4c, 0x6fae58, 0x4f8a42][i % 3], { flatShading: true, roughness: .9 })); c.position.set((r() - .5) * 1.4, h + r() * 1.2, (r() - .5) * 1.4); c.castShadow = true; g.add(c); }
    return { g, local: [{ x0: -.3, x1: .3, z0: -.3, z1: .3, y0: 0, y1: h }], top: h + 2 }; } },
  lamp: { name: 'Lamp', make() { const g = new THREE.Group(); cyl(g, .07, .1, 4, FRAME_DARK, 0, 0, 0, 8); const b = new THREE.Mesh(new THREE.SphereGeometry(.3, 16, 10), GLOW); b.position.y = 4.2; g.add(b); return { g, local: [{ x0: -.15, x1: .15, z0: -.15, z1: .15, y0: 0, y1: 4 }], top: 4.5 }; } },
  fountain: { name: 'Gravity fountain', make() {
    const g = new THREE.Group(); disc(g, 3, 0, .6, WHITE, 0, 0, 40); const w = new THREE.Mesh(new THREE.CircleGeometry(2.7, 40).rotateX(-Math.PI / 2), mat(0x7fc8e2, { roughness: .05, metalness: .4, emissive: 0x24607a, emissiveIntensity: .4 })); w.position.y = .62; g.add(w);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(.6, 24, 16), mat(0xffffff, { emissive: 0x8fd8ff, emissiveIntensity: 1.6 })); orb.position.y = 2.6; g.add(orb); g.userData.bob = orb;
    return { g, local: [{ x0: -3, x1: 3, z0: -3, z1: 3, y0: 0, y1: .6 }], top: .6 }; } },
};
// ---- placing, saving and loading pieces. A piece: { t, b (body id), x, y, z, r (quarter turns), s (seed) }
const built = [];
let builder = false, buildTool = 'house', buildRot = 0, buildGhost = null, buildGhostT = null, buildAim = null, nextSeed = 1;
const turnPt = (r, x, z) => { const c = Math.round(Math.cos(r * Math.PI / 2)), s = Math.round(Math.sin(r * Math.PI / 2)); return [x * c + z * s, -x * s + z * c]; };
function placePiece(rec) {
  const b = byId[rec.b], D = PIECES[rec.t]; if (!b || !D) return null;
  const made = D.make(rec.s); rec.g = made.g; rec.top = made.top; rec.solids = [];
  made.g.position.set(rec.x, rec.y, rec.z); made.g.rotation.y = rec.r * Math.PI / 2; made.g.userData.piece = rec; b.group.add(made.g);
  made.g.traverse(o => { if (o.isMesh) o.userData.piece = rec; });
  const at = (x, z, h, y0, y1) => { const [px, pz] = turnPt(rec.r, x, z); rec.solids.push(solid(b, rec.x + px - h, rec.x + px + h, rec.z + pz - h, rec.z + pz + h, rec.y + y0, rec.y + y1, 'piece')); };
  made.local.forEach(l => { const [ax, az] = turnPt(rec.r, l.x0, l.z0), [cx2, cz2] = turnPt(rec.r, l.x1, l.z1); rec.solids.push(solid(b, rec.x + Math.min(ax, cx2), rec.x + Math.max(ax, cx2), rec.z + Math.min(az, cz2), rec.z + Math.max(az, cz2), rec.y + l.y0, rec.y + l.y1, 'piece')); });
  built.push(rec); return rec;
}
function removePiece(rec) {
  const b = byId[rec.b];
  rec.g.parent?.remove(rec.g);
  b.boxes = b.boxes.filter(s => !rec.solids.includes(s));
  built.splice(built.indexOf(rec), 1);
}
const saveBuild = () => { save.build = built.map(({ t, b, x, y, z, r, s }) => ({ t, b, x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), r, s })); persist(); };
(save.build || [{ t: 'upside', b: 'yours', x: -16, y: 0, z: 14, r: 0, s: 7 }, { t: 'house', b: 'yours', x: 10, y: 0, z: 12, r: 0, s: 2 }, { t: 'tree', b: 'yours', x: 12, y: 0, z: 22, r: 0, s: 3 }])
  .filter(o => o.b === 'yours' && PIECES[o.t]).forEach(o => { placePiece({ ...o }); nextSeed = Math.max(nextSeed, (o.s || 0) + 1); });

// where the pointer is aiming, on the body you're standing on: walk along the ray until it meets the ground, a roof
// or anything solid, and stand on its top
function aimAt(e) {
  const r = canvas.getBoundingClientRect(); ndcB.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  rayB.setFromCamera(ndcB, camera);
  const b = P.body, o = toLocal(b, rayB.ray.origin.clone()), d = toLocal(b, rayB.ray.origin.clone().add(rayB.ray.direction)).sub(o).normalize();
  const near = b.boxes.filter(s => s.tag !== 'car'), p = new V3();
  for (let s = .5; s < 160; s += s < 30 ? .25 : .6) {
    p.copy(o).addScaledVector(d, s);
    for (const w of b.walk) if (p.x >= w.x0 && p.x <= w.x1 && p.z >= w.z0 && p.z <= w.z1 && p.y <= w.y && p.y > w.y - 1.5) return { x: p.x, y: w.y, z: p.z };
    for (const q of near) if (p.x >= q.x0 && p.x <= q.x1 && p.z >= q.z0 && p.z <= q.z1 && p.y <= q.y1 && p.y >= q.y0) return { x: p.x, y: q.y1, z: p.z };
  }
  return null;
}
const rayB = new THREE.Raycaster(), ndcB = new V2();
function setBuilder(on) {
  if (!CREATOR) return;
  builder = on; document.body.classList.toggle('builder', on); $('btnMode').setAttribute('aria-pressed', on); $('btnMode').firstChild.textContent = on ? 'Building ' : 'Walking round ';
  $('build').hidden = !on; if (on) { closePanels(); fillBuild(); }
  if (!on && buildGhost) { buildGhost.parent?.remove(buildGhost); buildGhost = null; buildGhostT = null; }
  toast(on ? `Building: pick a piece, then ${isTouch ? 'tap' : 'click'} where it goes. R turns it` : 'Walking round Your World. N to build again', 4.5);
}
function fillBuild() {
  const row = $('buildPieces'); row.innerHTML = '';
  [...Object.entries(PIECES).map(([k, D]) => [k, D.name]), ['erase', '🧽 Eraser']].forEach(([k, name]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', k === buildTool);
    b.addEventListener('click', () => { buildTool = k; if (buildGhost) { buildGhost.parent?.remove(buildGhost); buildGhost = null; buildGhostT = null; } fillBuild(); }); row.appendChild(b);
  });
  const mine = built.filter(p => p.b === 'yours').length;
  $('buildNote').textContent = `${mine} piece${mine === 1 ? '' : 's'} in Your World`;
}
let lastAim = 0;
function buildHover(e) {
  const now = performance.now(); if (now - lastAim < 90) return; lastAim = now;
  const a = aimAt(e); buildAim = a;
  if (buildTool === 'erase' || !a) { if (buildGhost) buildGhost.visible = false; return; }
  if (!buildGhost || buildGhostT !== buildTool) {
    if (buildGhost) buildGhost.parent?.remove(buildGhost);
    const m = PIECES[buildTool].make(nextSeed); buildGhost = m.g; buildGhostT = buildTool;
    buildGhost.traverse(o => { if (o.isMesh || o.isSprite) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .45; o.material.depthWrite = false; o.castShadow = false; } });
  }
  P.body.group.add(buildGhost); buildGhost.visible = true; buildGhost.position.set(a.x, a.y, a.z); buildGhost.rotation.y = buildRot * Math.PI / 2;
}
function buildClick(e) {
  if (buildTool === 'erase') {
    rayB.setFromCamera(ndcB.set((e.clientX - canvas.getBoundingClientRect().left) / canvas.clientWidth * 2 - 1, -(e.clientY - canvas.getBoundingClientRect().top) / canvas.clientHeight * 2 + 1), camera);
    const hit = rayB.intersectObjects(built.map(p => p.g), true)[0];
    let o = hit && hit.object; while (o && !o.userData.piece) o = o.parent;
    if (!o) { toast('Click something you built to take it away'); return; }
    const rec = o.userData.piece; removePiece(rec); saveBuild(); fillBuild(); toast(PIECES[rec.t].name + ' taken away', 2); return;
  }
  const a = aimAt(e); if (!a) { toast('Aim at the ground, a roof or something you built'); return; }
  if (P.body !== YOURS) { toast('Build in Your World'); return; }
  const rec = placePiece({ t: buildTool, b: P.body.id, x: a.x, y: a.y, z: a.z, r: buildRot, s: nextSeed++ });
  if (!rec) { toast("You can't build here"); return; }
  if (buildGhost) { buildGhost.parent?.remove(buildGhost); buildGhost = null; buildGhostT = null; }
  saveBuild(); fillBuild(); toast(`${PIECES[rec.t].name} built${a.y > .5 ? ', stacked up on top' : ''}`, 1.8);
}
// share code: your world as a line of text, and loading one in
function shareCode() {
  const list = built.filter(p => p.b === 'yours').map(({ t, x, y, z, r, s }) => [t, +x.toFixed(1), +y.toFixed(1), +z.toFixed(1), r, s]);
  return 'GT1:' + btoa(unescape(encodeURIComponent(JSON.stringify(list))));
}
function loadCode(code) {
  try {
    const list = JSON.parse(decodeURIComponent(escape(atob(code.trim().replace(/^GT1:/, '')))));
    if (!Array.isArray(list)) throw 0;
    [...built].filter(p => p.b === 'yours').forEach(removePiece);
    list.forEach(([t, x, y, z, r, s]) => { if (PIECES[t] && [x, y, z].every(Number.isFinite) && Math.abs(x) < 52 && Math.abs(z) < 52 && y > -1 && y < 200) placePiece({ t, b: 'yours', x, y, z, r: r & 3, s: s | 0 }); });
    saveBuild(); fillBuild(); return true;
  } catch { return false; }
}
await stage(.93, 'Waking everyone up…');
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
// and when they're not the one you play, they stand at their spots as cut-outs too, turning to face the camera
const npcSprites = {};
Object.keys(NPC_SPOTS).forEach(k => {
  if (!PHOTO_SHEETS[k]) return;
  const c = chars[k], s = npcSprites[k] = new SpriteBody(scene, PHOTO_SHEETS[k]);
  c.home.body.group.add(s.g);
  c.spriteTag = nameTag(LOOKS[k].name, LOOKS[k].tag); c.spriteTag.material.depthTest = true;
  c.spriteTag.position.y = s.height + .4; s.g.add(c.spriteTag);
});
// Lilith and Brayden wait outside their mansion, wherever it has floated to (their spots are in its own town coordinates)
const NPC_AT_MANSION = { lilith: [150, 113.5, Math.PI], brayden: [160, 113.5, Math.PI] };
function rehomeNPCs(seat = true) {
  const m = BIG.mansion; if (!m.plot) return;
  Object.entries(NPC_AT_MANSION).forEach(([k, [x, z, yaw]]) => {
    const c = chars[k], v = fromOrig(m, x, 0, z); c.home = { body: m.plot.body, x: v.x, z: v.z, yaw: yaw + m.plot.rot };
    if (npcSprites[k]) c.home.body.group.add(npcSprites[k].g);
  });
  if (seat) seatNPCs();
}
rehomeNPCs(false);
function seatNPCs() {
  Object.values(chars).forEach(c => {
    const R = c.rig.root;
    if (c.k === who) { playerFrame.add(R); R.visible = !sprites[who]; c.tag.visible = false; return; }
    c.home.body.group.add(R); R.visible = !npcSprites[c.k]; c.tag.visible = true;
    const gy = groundAt(c.home.body, c.home.x, c.home.z, 0); R.position.set(c.home.x, Number.isFinite(gy) ? gy : 0, c.home.z); R.rotation.y = c.home.yaw;
  });
}


// ---------------------------------------------------------------- people on the streets, and the Council
// Townsfolk walk up and down the pavements (and the streets of the gravity cities). Walk up to anyone and press E to
// chat: a line or two about the day, what to do, somewhere to explore, or what they love (chat3d.js). Sometimes they
// give you something wacky, which goes in your pockets (P).
// The Council: the bad guys, though they'd never say so. They're watching Arduan from their grand domed hall floating
// high over his house, in white and aqua uniforms, meeting on its top floor round a map of the town, with a lens
// beneath it turned on him wherever he goes.
const WALK_PATHS = [   // [body, x0, z0, x1, z1]: each walker goes up and down one stretch of pavement
  ['town', 30, 3.4, 104, 3.4], ['town', 136, 3.5, 170, 3.5], ['town', 30, 30.8, 92, 30.8], ['town', 96, 30.8, 160, 30.8],
  ['town', 80, 75.3, 170, 75.3], ['town', 6, 102.8, 70, 102.8], ['town', 74, 102.8, 130, 102.8], ['town', -33, 48, -33, 110],
  ['upside', -40, -13.4, 40, -13.4], ['upside', 13.4, -40, 13.4, 40], ['left', -40, 13.4, 40, 13.4],
];
const folk = [];
WALK_PATHS.forEach(([bid, x0, z0, x1, z1], i) => {
  const f = FOLK[i % FOLK.length], b = byId[bid];
  const rig = makeHuman({ name: f.role, tag: '#ffe6b8', ...f.look }); rig.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const tag = nameTag(f.role, '#ffe6b8'); tag.material.depthTest = true; tag.scale.set(2.6, .65, 1); tag.position.y = 2.3; rig.root.add(tag);
  b.group.add(rig.root);
  folk.push({ f, rig, body: b, a: [x0, z0], b: [x1, z1], len: Math.hypot(x1 - x0, z1 - z0), s: (i * .37) % 1, dir: i % 2 ? 1 : -1, phase: 0, t: i, seen: 0, gave: false, stop: 0, kind: 'folk' });
});
function stepFolk(dt, t) {
  folk.forEach(w => {
    const R = w.rig.root, talking = chat && chat.who === w;
    const near = w.body === P.body && Math.hypot(P.p.x - R.position.x, P.p.z - R.position.z) < 2.2;
    let speed = 0;
    if (talking || (near && !driving)) {   // stop and turn to you
      const want = Math.atan2(P.p.x - R.position.x, P.p.z - R.position.z) + Math.PI; R.rotation.y += angDiff(want - R.rotation.y) * damp(dt, 6);
    } else {
      speed = 1.25; w.s += w.dir * speed * dt / w.len;
      if (w.s > 1) { w.s = 1; w.dir = -1; } else if (w.s < 0) { w.s = 0; w.dir = 1; }
      const want = Math.atan2(-(w.b[0] - w.a[0]) * w.dir, -(w.b[1] - w.a[1]) * w.dir); R.rotation.y += angDiff(want - R.rotation.y) * damp(dt, 5);
    }
    const x = w.a[0] + (w.b[0] - w.a[0]) * w.s, z = w.a[1] + (w.b[1] - w.a[1]) * w.s, gy = groundAt(w.body, x, z, 2);
    R.position.set(x, Number.isFinite(gy) ? gy : 0, z);
    w.phase += dt * speed * 2.2; pose(w.rig, speed ? 'run' : 'idle', w.phase, speed * 2.6, dt, t + w.t);
  });
}

// ---- the Council: real people in crisp white uniforms trimmed with aqua (a collar, a sash, a belt, stripes down
// the trousers), a small gold badge on the chest
const COUNCIL_FACES = [
  { skin: 0xe8bf9c, hair: 0x2b1d14 }, { skin: 0xc68c64, hair: 0x1a120c, longHair: true }, { skin: 0xf0c9a8, hair: 0xd9d4cc },
  { skin: 0x8d5a3b, hair: 0x15100c }, { skin: 0xeac2a0, hair: 0x9a6a42, longHair: true }, { skin: 0xd6a27a, hair: 0x3a2418 },
  { skin: 0xf2d0b0, hair: 0xe0c27a, longHair: true }, { skin: 0xa86f4c, hair: 0x2a1a12 }, { skin: 0xdcae88, hair: 0x5a3420, longHair: true },
];
const UNIFORM = { top: 0xf5f8f8, inner: 0x2fd0c6, pants: 0xf5f8f8, shoes: 0x23b3ab, sole: 0xf5f8f8 };
const AQUA = mat(0x2fd0c6, { emissive: 0x0f6e69, emissiveIntensity: .35, roughness: .35 });
function councilPerson(i, seated = false) {
  const rig = makeHuman({ ...COUNCIL_FACES[i % COUNCIL_FACES.length], ...UNIFORM });
  const ring = (parent, r, tube, x, y, z, sz = 1) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 6, 24), AQUA); m.rotation.x = Math.PI / 2; m.scale.set(1, sz, 1); m.position.set(x, y, z); parent.add(m); return m; };
  ring(rig.torso, .1, .03, 0, .65, 0);                         // the collar
  ring(rig.hips, .2, .03, 0, .12, 0, .8);                       // the belt
  const sash = new THREE.Mesh(new THREE.BoxGeometry(.06, .5, .02), AQUA); sash.position.set(0, .4, -.152); sash.rotation.z = .55; rig.torso.add(sash);
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .012, 16), GOLD); badge.rotation.x = Math.PI / 2; badge.position.set(-.11, .52, -.15); rig.torso.add(badge);
  [rig.armL, rig.armR].forEach(sh => { const e = new THREE.Mesh(new THREE.BoxGeometry(.13, .03, .15), AQUA); e.position.y = .05; sh.add(e); });
  [rig.elL, rig.elR].forEach(el => ring(el, .058, .016, 0, -.22, 0));   // aqua cuffs
  [[rig.legL, -1], [rig.legR, 1]].forEach(([hp, sd]) => { const s = new THREE.Mesh(new THREE.BoxGeometry(.015, .4, .04), AQUA); s.position.set(sd * .085, -.22, 0); hp.add(s); });
  [rig.knL, rig.knR].forEach((kn, k) => { const s = new THREE.Mesh(new THREE.BoxGeometry(.015, .36, .04), AQUA); s.position.set((k ? 1 : -1) * .072, -.2, 0); kn.add(s); });
  rig.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  if (seated) {   // sitting up straight at the table, hands resting on it
    rig.legL.rotation.x = rig.legR.rotation.x = 1.45; rig.knL.rotation.x = rig.knR.rotation.x = -1.45;
    rig.armL.rotation.x = rig.armR.rotation.x = -.45; rig.elL.rotation.x = rig.elR.rotation.x = -.9;
  }
  return { g: rig.root, head: rig.neck, rig };
}
const watchers = [];
// ---- the Council's hall, floating high over Arduan's house. A round tower of three tiers, each wider than the one
// below: white floors edged in gold, curved glass walls, and eighteen white ribs sweeping up round it in a slow twist to
// a glass dome. The lobby is downstairs, with a golden sculpture turning in the air; the first floor is the archive,
// with a garden balcony all the way round; the top floor is the meeting hall under the dome, where the Council sits
// round a table of light under a chandelier of gold rings. In the middle at the back, two gravity lifts: step into the
// aqua light to float up, the white light to float down. Fountains out front, and under it all the great lens.
const CH = { FL: [0, 4.5, 9], TOP: 14.5, RW: [11, 12, 13], HOLE: [-3.2, 3.2, -9, -2.6], TABLE: [0, 3.6] };
function councilLift(p) {   // the speed the lifts carry you at, if you're in one
  const [x0, x1, z0, z1] = CH.HOLE; if (p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) return null;
  if (p.x < 0) { const top = CH.FL[2] + .4; return p.y < top ? 3.4 : (top - p.y) * 4; }
  return p.y > .02 ? -2.6 : null;
}
const council = makeBody('council', "The Council's hall", new V3(ESTATE.x, 112, ESTATE.z), new THREE.Quaternion(), { kill: -60, note: 'high over Arduan\'s house', palette: 'normal' });
let councilLens = null;
{ const G = council.group, { FL, TOP, RW, HOLE, TABLE } = CH, slate = mat(0x23252c, { roughness: .6, metalness: .3 }), silver = mat(0xb9c2cf, { metalness: .85, roughness: .25 });
  const cool = mat(0xffffff, { emissive: 0x7fe8e0, emissiveIntensity: 1.2 }), marble = mat(0xf4f3f0, { roughness: .18, metalness: .08 }), pale = mat(0xeef0f4, { roughness: .3 });
  const glassM = (tint, op) => new THREE.MeshStandardMaterial({ color: tint, roughness: .04, metalness: .6, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide });
  const pane = glassM(0xd5f2f2, .24), paneTop = glassM(0xbfeeea, .2), water = mat(0x5fd6d0, { roughness: .05, metalness: .5, emissive: 0x0d4a48, emissiveIntensity: .4 });
  const R = 24, SEG = 96;
  const ringSolids = (r, y0, y1, n, gap = null) => { for (let k = 0; k < n; k++) { const a = k / n * TAU, x = Math.sin(a) * r, z = Math.cos(a) * r; if (gap && Math.abs(angDiff(a)) < gap) continue; const h = Math.PI * r / n + .1; solid(council, x - h, x + h, z - h, z + h, y0, y1); } };
  const torus = (r, tube, m, y, x = 0, z = 0, arc = TAU) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, Math.max(24, Math.round(r * 10)), arc), m); t.rotation.x = Math.PI / 2; t.position.set(x, y, z); G.add(t); return t; };
  const circle = (r) => { const s = new THREE.Shape(); s.absarc(0, 0, r, 0, TAU, false); return s; };
  const holePath = rrect(HOLE[1] - HOLE[0], HOLE[3] - HOLE[2], 1, (HOLE[0] + HOLE[1]) / 2, (HOLE[2] + HOLE[3]) / 2);
  // where you can stand on a round floor: strips across it, leaving out the lifts' well
  const roundWalk = (r, y) => { for (let z = -r; z < r; z += .8) { const zz = Math.max(Math.abs(z), Math.abs(z + .8)), hw = Math.sqrt(Math.max(0, r * r - zz * zz)); if (hw < .5) continue;
    if (z + .8 > HOLE[2] && z < HOLE[3]) { walk(council, -hw, HOLE[0], z, z + .8, y); walk(council, HOLE[1], hw, z, z + .8, y); } else walk(council, -hw, hw, z, z + .8, y); } };
  // ---- the platform: pale stone with gold rings set in it, a glowing rim, a glass balustrade round the edge
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(R, R - 2, 1.8, SEG), slate); deck.position.y = -.9; deck.receiveShadow = true; G.add(deck);
  disc(G, R - .2, -.02, .04, marble, 0, 0, SEG);
  [R - 3, 16.5].forEach(r => torus(r, .04, GOLD, .03));
  const under = new THREE.Mesh(new THREE.ConeGeometry(R - 2, 12, SEG, 1, true), slate); under.rotation.x = Math.PI; under.position.y = -7.8; G.add(under);
  torus(R, .14, cool, .02);
  walk(council, -R + 1, R - 1, -R + 1, R - 1);
  const bal = new THREE.Mesh(new THREE.CylinderGeometry(R - .4, R - .4, 1.1, SEG, 1, true), pane); bal.position.y = .55; G.add(bal); torus(R - .4, .05, GOLD, 1.1);
  ringSolids(R - .4, 0, 1.1, 64);
  // out front: a white path to the doors between two long reflecting pools, each with a row of fountains, and slim
  // pillars of light; round the rest of the plaza, trees in white planters
  box(G, 4.6, .03, R - RW[0] - 1, pale, 0, 0, RW[0] + (R - RW[0] - 1) / 2, false);
  const jets = [];
  [-1, 1].forEach(sd => {
    const cx = sd * 5.6, cz = 17.5;
    rplate(G, 4.4, 9, 1.6, 0, .45, WHITE, cx, cz); rslab(G, rrect(3.8, 8.4, 1.3, cx, cz), .45, .02, water); solid(council, cx - 2.2, cx + 2.2, cz - 4.5, cz + 4.5, 0, .45);
    for (let i = 0; i < 4; i++) { const j = new THREE.Mesh(new THREE.CylinderGeometry(.04, .09, 1, 8).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: 0xe8fbff, transparent: true, opacity: .55, emissive: 0x7fe8e0, emissiveIntensity: .4 })); j.position.set(cx, .45, cz - 3 + i * 2); G.add(j); jets.push(j); }
    [13, 17.5, 22].forEach(z => { cyl(G, .08, .08, 3.6, cool, sd * 2.8, 0, z, 10); cyl(G, .14, .14, .05, GOLD, sd * 2.8, 3.6, z, 12); solid(council, sd * 2.8 - .15, sd * 2.8 + .15, z - .15, z + .15, 0, 3.6); });
  });
  council.jets = jets;
  const tree = (x, z, s = 1) => {
    cyl(G, .9 * s, .75 * s, .8, WHITE, x, 0, z, 24); torus(.9 * s, .03, GOLD, .8, x, z); solid(council, x - .9 * s, x + .9 * s, z - .9 * s, z + .9 * s, 0, .8);
    cyl(G, .1 * s, .16 * s, 2.4 * s, mat(0x6b5444, { roughness: .9 }), x, .8, z, 8);
    [[0, 2.9, 1.1], [.4, 2.5, .8], [-.45, 2.4, .75], [0, 3.6, .75]].forEach(([dx, y, r]) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 1), LEAFY); m.position.set(x + dx * s, .8 + y * s, z + (dx ? .2 : 0) * s); m.castShadow = true; G.add(m); });
  };
  for (let k = 0; k < 14; k++) { const a = Math.PI * .22 + k / 13 * Math.PI * 1.56; tree(Math.sin(a) * 20, Math.cos(a) * 20, .95); }
  // ---- the tower. The floors: the first floor's slab reaches right out as a balcony all the way round (and is the
  // porch over the doors), the top floor's a little less; the roof is a gold-edged ring under the dome
  rplate(G, 2 * RW[0] + .6, 2 * RW[0] + .6, RW[0] + .3, 0, .06, marble);
  [3.5, 7, 10].forEach(r => torus(r, .03, GOLD, .07));   // gold rings set in the lobby floor
  const slab = (r, y, withHole = true, m = WHITE) => { const s = circle(r); if (withHole) s.holes.push(holePath); rslab(G, s, y - .4, .4, m, 48); torus(r + .02, .05, GLOW, y - .2); };
  slab(14.6, FL[1]); slab(13.6, FL[2]); slab(13.4, TOP, false);
  rplate(G, 2 * RW[2], 2 * RW[2], RW[2] - .01, FL[2], .03, marble);
  roundWalk(14.2, FL[1]); roundWalk(RW[2] - .3, FL[2]);
  // the walls: curved glass, slim white mullions, a band of gold where each floor meets the next
  for (let f = 0; f < 3; f++) {
    const y0 = FL[f], h = (f < 2 ? FL[f + 1] - .4 : TOP - .4) - y0, r = RW[f], gap = f === 0 ? .3 : f === 1 ? .2 : 0;
    const geo = new THREE.CylinderGeometry(r, r, h, SEG, 1, true, gap, TAU - 2 * gap); geo.rotateY(0); const w = new THREE.Mesh(geo, f === 2 ? paneTop : pane);
    w.position.y = y0 + h / 2; w.rotation.y = 0; G.add(w);
    ringSolids(r, y0, y0 + h, 56, gap ? gap + .02 : null);
    for (let k = 0; k < 32; k++) { const a = k / 32 * TAU; if (gap && Math.abs(angDiff(a)) < gap) continue; cyl(G, .05, .05, h, pale, Math.sin(a) * r, y0, Math.cos(a) * r, 6); }
  }
  // the doors: a tall arch of gold round the opening, and the name over it
  { const a = new THREE.Mesh(new THREE.TorusGeometry(3.1, .09, 8, 48, Math.PI), GOLD); a.position.set(0, .6, RW[0] * Math.cos(.3) + .1); G.add(a);
    [-1, 1].forEach(sd => box(G, .18, .6, .18, GOLD, sd * 3.1, 0, RW[0] * Math.cos(.3) + .1)); }
  sign(G, 'The Council', '#d9ad52', 0, 3.75, RW[0] + 1.4, 1.1);
  // the ribs: white, sweeping up and round from the plaza to the rim of the dome, a slow quarter-turn twist
  const ribR = y => 11.7 + 2.3 * Math.pow(y / TOP, .75);
  for (let k = 0; k < 18; k++) {
    const a0 = k / 18 * TAU, pts = [];
    for (let i = 0; i <= 24; i++) { const y = i / 24 * TOP, a = a0 + (y / TOP) * .55, r = ribR(y); pts.push(new V3(Math.sin(a) * r, y, Math.cos(a) * r)); }
    const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, .17, 8), WHITE); rib.castShadow = true; G.add(rib);
    [.5, 5.5].forEach(y => { const a = a0 + (y / TOP) * .55, r = ribR(y), x = Math.sin(a) * r, z = Math.cos(a) * r; solid(council, x - .25, x + .25, z - .25, z + .25, y - .5, y + 3); });
  }
  torus(ribR(TOP), .12, GOLD, TOP);
  // the balcony's rail, and planters spilling over it
  { const r = 14.3, rail = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.05, SEG, 1, true), pane); rail.position.y = FL[1] + .52; G.add(rail); torus(r, .05, GOLD, FL[1] + 1.05);
    ringSolids(r, FL[1], FL[1] + 1.05, 72);
    for (let k = 0; k < 24; k++) { const a = (k + .5) / 24 * TAU; if (Math.abs(angDiff(a)) < .25) continue; const x = Math.sin(a) * 13.7, z = Math.cos(a) * 13.7; shrub(G, x, z, .45, FL[1]); } }
  // the dome: clear glass ribbed with gold, an open ring at the top, a slim spire and a ring of light turning over it
  { const D = new THREE.Group(); D.position.y = TOP; D.scale.y = .55; G.add(D);
    D.add(new THREE.Mesh(new THREE.SphereGeometry(RW[2] + .2, 64, 20, 0, TAU, .08, Math.PI / 2 - .08), paneTop));
    for (let k = 0; k < 18; k++) { const m = new THREE.Mesh(new THREE.TorusGeometry(RW[2] + .22, .06, 6, 40, Math.PI / 2 - .08), GOLD); m.rotation.y = k / 18 * TAU; D.add(m); }
    [.35, .7].forEach(f => { const t = new THREE.Mesh(new THREE.TorusGeometry((RW[2] + .22) * Math.cos(f * Math.PI / 2), .05, 6, 96), GOLD); t.rotation.x = Math.PI / 2; t.position.y = (RW[2] + .22) * Math.sin(f * Math.PI / 2); D.add(t); }); }
  const crown = TOP + (RW[2] + .2) * .55;
  torus((RW[2] + .2) * Math.sin(.08), .14, GOLD, crown - .05);
  cyl(G, .04, .16, 6, silver, 0, crown - 1, 0, 12);
  const halo = torus(3.2, .1, cool, crown + 2.6); council.halo = halo;
  const halo2 = torus(2.2, .06, GOLD, crown + 3.4); council.halo2 = halo2;
  // ---- the gravity lifts: two shafts of light in a glass well at the back, aqua going up and white coming down,
  // with rings drifting along them
  const lifts = [];
  [[-1.6, 0x7fe8e0, 1], [1.6, 0xfff4dc, -1]].forEach(([x, col, dir]) => {
    const z = (HOLE[2] + HOLE[3]) / 2, glow = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, TOP - .4, 32, 1, true), glow); shaft.position.set(x, (TOP - .4) / 2, z); G.add(shaft);
    disc(G, 1.45, .07, .03, mat(0xffffff, { emissive: col, emissiveIntensity: 1.3 }), x, z, 32);
    const rm = mat(0xffffff, { emissive: col, emissiveIntensity: 1.5 });
    for (let i = 0; i < 5; i++) { const r = torus(1.35, .035, rm, 0, x, z); lifts.push({ r, dir, k: i / 5 }); }
    sign(G, dir > 0 ? 'Float up' : 'Float down', dir > 0 ? '#7fe8e0' : '#fff4dc', x, 3.1, HOLE[3] - .2, .5);
  });
  council.lifts = lifts;
  // glass rails round the lifts' well upstairs (the front is open, to step in)
  [FL[1], FL[2]].forEach(y => {
    [[HOLE[0] - .12, HOLE[0], HOLE[2], HOLE[3]], [HOLE[1], HOLE[1] + .12, HOLE[2], HOLE[3]], [HOLE[0], HOLE[1], HOLE[2] - .12, HOLE[2]]].forEach(([x0, x1, z0, z1]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 1, z1 - z0), pane); m.position.set((x0 + x1) / 2, y + .5, (z0 + z1) / 2); G.add(m);
      box(G, x1 - x0 + .04, .04, z1 - z0 + .04, GOLD, (x0 + x1) / 2, y + 1, (z0 + z1) / 2, false); solid(council, x0, x1, z0, z1, y, y + 1);
    });
  });
  // the map of the town, with Arduan's house lit red: on the archive's screens, and over the meeting table
  const mapTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = 'rgba(20,30,50,.0)'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(150,235,230,.85)'; g.lineWidth = 3;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(20, 30 + i * 48); g.lineTo(236, 30 + i * 48); g.stroke(); }
    g.beginPath(); g.moveTo(30, 20); g.lineTo(30, 236); g.stroke();
    g.fillStyle = 'rgba(150,235,230,.5)'; for (let i = 0; i < 40; i++) g.fillRect(40 + (i * 37) % 190, 40 + Math.floor(i / 6) * 30, 14, 10);
    g.fillStyle = '#ff4f5e'; g.shadowColor = '#ff4f5e'; g.shadowBlur = 14; g.beginPath(); g.arc(150, 150, 12, 0, TAU); g.fill();
  });
  // a curved slab: part of a ring, from angle a0 to a1 (0 is the front)
  const arcSlab = (r0, r1, a0, a1, y, h, m, cx = 0, cz = 0) => { const s = new THREE.Shape(); s.absarc(cx, -cz, r1, Math.PI / 2 - a1, Math.PI / 2 - a0, false); s.absarc(cx, -cz, r0, Math.PI / 2 - a0, Math.PI / 2 - a1, true); return rslab(G, s, y, h, m, 32); };
  const arcSolid = (r0, r1, a0, a1, y0, y1, cx = 0, cz = 0) => { for (let a = a0; a < a1; a += .12) { const r = (r0 + r1) / 2, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r, e = (r1 - r0) / 2 + .1; solid(council, x - e, x + e, z - e, z + e, y0, y1); } };
  // ---- downstairs, the lobby: a curved desk of white and gold, a golden sculpture turning over a pedestal, trees
  arcSlab(5.2, 6, .55, 1.25, 0, 1.05, WHITE); arcSlab(5.1, 6.1, .55, 1.25, 1.05, .05, GOLD); arcSolid(5.2, 6, .55, 1.25, 0, 1.1);
  { cyl(G, 1, 1.2, .6, WHITE, 0, 0, 3.4, 40); torus(1, .03, GOLD, .6, 0, 3.4); solid(council, -1.1, 1.1, 2.3, 4.5, 0, .6);
    const sc = new THREE.Group(); sc.position.set(0, 2.4, 3.4); G.add(sc); council.sculpture = sc;
    [[1.1, 0], [.85, Math.PI / 2], [.6, Math.PI / 4]].forEach(([r, rot]) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, .05, 8, 64), GOLD); t.rotation.set(rot, rot * .7, 0); sc.add(t); });
    sc.add(new THREE.Mesh(new THREE.SphereGeometry(.28, 24, 16), AQUA)); }
  [[-6.5, 2], [-5.5, -5.5], [6.5, -4]].forEach(([x, z]) => tree(x, z, .7));
  // ---- the first floor, the archive: a curve of screens round the back, white curved sofas, the balcony outside
  for (let k = 0; k < 7; k++) {
    const a = Math.PI * .62 + k * .26, x = Math.sin(a) * (RW[1] - .6), z = Math.cos(a) * (RW[1] - .6);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4), new THREE.MeshBasicMaterial({ map: mapTex, color: 0xbff5f0 })); s.position.set(x, FL[1] + 1.9, z); s.lookAt(0, FL[1] + 1.9, 0); G.add(s);
    const f = new THREE.Mesh(new THREE.BoxGeometry(2.34, 1.54, .05), GOLD); f.position.copy(s.position); f.quaternion.copy(s.quaternion); f.translateZ(-.04); G.add(f);
  }
  [[-1.2, .9], [.3, 2.4]].forEach(([a0, a1]) => { arcSlab(6.4, 7.4, a0, a1, FL[1], .45, WHITE); arcSlab(7.1, 7.4, a0, a1, FL[1] + .45, .55, WHITE); arcSlab(6.4, 7.1, a0, a1, FL[1] + .45, .1, AQUA); arcSolid(6.4, 7.4, a0, a1, FL[1], FL[1] + .5); });
  // ---- the top floor: the meeting. A round white table with a ring of aqua light in it, the map of the town turning
  // slowly over it, seven tall white chairs, the seven of the Council in them, and a chandelier of gold rings
  const [TX, TZ] = TABLE, TY = FL[2];
  torus(4.6, .05, AQUA, TY + .04, TX, TZ);
  cyl(G, .5, .8, .78, WHITE, TX, TY, TZ, 32); disc(G, 2.5, TY + .78, .1, WHITE, TX, TZ, 64); torus(2.5, .05, GOLD, TY + .83, TX, TZ); torus(1.9, .04, AQUA, TY + .89, TX, TZ);
  solid(council, TX - 2.5, TX + 2.5, TZ - 2.5, TZ + 2.5, TY, TY + .88);
  const map = new THREE.Mesh(new THREE.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: mapTex, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  map.position.set(TX, TY + 1.7, TZ); G.add(map); council.map = map;
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * TAU, sx = Math.sin(a), sz = Math.cos(a);
    const chair = new THREE.Group(); chair.position.set(TX + sx * 3.25, TY, TZ + sz * 3.25); chair.rotation.y = a; G.add(chair);
    box(chair, .62, .48, .6, WHITE, 0, 0, 0); box(chair, .66, 1.9, .1, WHITE, 0, .48, .32); box(chair, .7, .05, .14, GOLD, 0, 2.38, .32, false); box(chair, .5, .9, .02, AQUA, 0, .9, .26, false);
    solid(council, chair.position.x - .35, chair.position.x + .35, chair.position.z - .35, chair.position.z + .35, TY, TY + 2.4);
    const c = councilPerson(k, true); c.g.position.set(TX + sx * 3.1, TY - .5, TZ + sz * 3.1); c.g.rotation.y = a; G.add(c.g);
    watchers.push({ ...c, body: council, yaw: a, kind: 'council', role: 'A member of the Council', seated: true });
  }
  [[3.4, 13.6], [2.6, 13.1], [1.8, 12.6]].forEach(([r, y]) => { torus(r, .07, GOLD, y, TX, TZ); torus(r - .12, .025, cool, y - .06, TX, TZ);
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + r; cyl(G, .01, .01, TOP + 3 - y, silver, TX + Math.sin(a) * r, y, TZ + Math.cos(a) * r, 4); } });
  // the lens: a great dark eye hanging underneath, with a cold beam reaching down
  councilLens = new THREE.Group(); councilLens.position.y = -14.5; G.add(councilLens);
  const iris = new THREE.Mesh(new THREE.SphereGeometry(2.4, 32, 20), mat(0x101218, { metalness: .9, roughness: .15 })); councilLens.add(iris);
  const pupil = new THREE.Mesh(new THREE.CircleGeometry(1.2, 32), new THREE.MeshBasicMaterial({ color: 0xbff5f0 })); pupil.position.z = 2.35; councilLens.add(pupil);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.55, .15, 8, 48), GOLD); councilLens.add(ring);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 5, 100, 24, 1, true).translate(0, -50, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7fe8e0, transparent: true, opacity: .07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  beam.position.z = 2.4; councilLens.add(beam);
  council.spawn = { x: 0, z: R - 2.5, yaw: 0 };
}
const _look = new V3();
let liftHinted = false;
function stepCouncil(dt, t) {
  if (!reduceMotion) {
    council.map.rotation.y += dt * .1; council.halo.rotation.z += dt * .15; council.halo2.rotation.z -= dt * .25;
    council.sculpture.rotation.y += dt * .35; council.sculpture.children.forEach((c, i) => { if (c.geometry.type === 'TorusGeometry') c.rotation.x += dt * (.2 + i * .15); });
    council.jets.forEach((j, i) => { j.scale.y = 1.4 + Math.sin(t * 2.2 + i * 1.3) * .5; });
  }
  council.lifts.forEach(l => { const u = ((l.dir > 0 ? t * .12 : -t * .12) + l.k) % 1, f = (u + 1) % 1; l.r.position.y = .3 + f * (CH.TOP - 1.2); });
  if (P.body === council && !liftHinted && Math.hypot(P.p.x, P.p.z - (CH.HOLE[2] + CH.HOLE[3]) / 2) < 6) { liftHinted = true; toast('The gravity lifts: step into the aqua light to float up, the white light to float down. Step out at any floor', 5); }
  // the lens follows Arduan: you, if you're playing him, or else his house
  const target = who === 'arduan' && !inGame ? toWorld(P.body, _look.set(P.p.x, P.p.y + 1, P.p.z)) : toWorld(homePlot.body, _look.set(homePlot.x, 4, homePlot.z));
  if (councilLens) { const m = new THREE.Matrix4().lookAt(councilLens.getWorldPosition(new V3()), target, new V3(0, 1, 0)); const q = new THREE.Quaternion().setFromRotationMatrix(m);
    const pq = council.group.getWorldQuaternion(new THREE.Quaternion()).invert(); q.premultiply(pq); q.multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), Math.PI)); councilLens.quaternion.slerp(q, damp(dt, 2)); }
  watchers.forEach(w => {
    if (!w.seated) pose(w.rig, 'idle', 0, 0, dt, t + w.yaw);
    if (w.body !== P.body) return;
    const d = Math.hypot(P.p.x - w.g.position.x, P.p.z - w.g.position.z);
    const watching = (who === 'arduan' && d < 40) || d < 3 || (chat && chat.who === w);
    const want = watching ? Math.atan2(P.p.x - w.g.position.x, P.p.z - w.g.position.z) + Math.PI : w.yaw;
    if (w.seated) { w.head.rotation.y += angDiff(want - w.yaw - w.head.rotation.y) * damp(dt, 3); w.head.rotation.y = clamp(w.head.rotation.y, -.6, .6); }
    else { w.g.rotation.y += angDiff(want - w.g.rotation.y) * damp(dt, 2.5); }
  });
}

// ---- chatting: E by anyone on the street. A chat is a few lines, one at a time (E or the button for the next)
let chat = null;
const ITEM_KEY = 'gravity-pockets';
const castTalk = {};
function chatNear() {
  let best = null, bd = 2.4;
  folk.forEach(w => { if (w.body !== P.body) return; const d = Math.hypot(P.p.x - w.rig.root.position.x, P.p.z - w.rig.root.position.z); if (d < bd) { bd = d; best = w; } });
  watchers.forEach(w => { if (w.body !== P.body || Math.abs(P.p.y - w.g.position.y) > 2) return; const d = Math.hypot(P.p.x - w.g.position.x, P.p.z - w.g.position.z); if (d < bd) { bd = d; best = w; } });
  Object.values(chars).forEach(c => {   // Arduan's family and friends (all but the one you're playing)
    if (c.k === who || !CAST_CHAT[c.k] || c.home.body !== P.body) return;
    const d = Math.hypot(P.p.x - c.home.x, P.p.z - c.home.z); if (d < bd) { bd = d; best = castTalk[c.k] ||= { kind: 'cast', k: c.k, c, seen: 0, role: LOOKS[c.k].name }; best.body = c.home.body; best.pos = c.home; }
  });
  return best;
}
function startChat(w) {
  let c;
  if (w.kind === 'council') c = councilChat(who === 'arduan');
  else if (w.kind === 'cast') {
    const gift = !w.gave && w.seen >= 1 && Math.random() < .5;
    c = castChat(w.k, { seen: w.seen, gift, have: save.items || [] }); w.seen++;
    if (c.item) { w.gave = true; (save.items ||= []).push(c.item.name); persist(); }
  } else {
    const have = save.items || [], gift = !w.gave && (w.seen >= 1 || Math.random() < .35);
    c = folkChat(w.f, { seen: w.seen, gift, have }); w.seen++;
    if (c.item) { w.gave = true; (save.items ||= []).push(c.item.name); persist(); }
  }
  chat = { who: w, lines: c.lines, item: c.item, i: 0 };
  $('chatWho').textContent = w.kind === 'folk' || !w.role ? w.f.role : w.role; $('chat').hidden = false; $('chat').classList.toggle('council', w.kind === 'council');
  showChatLine();
}
function showChatLine() {
  const c = chat; $('chatLine').textContent = c.lines[c.i];
  const last = c.i === c.lines.length - 1;
  $('chatGift').hidden = !(last && c.item); if (last && c.item) $('chatGift').textContent = `${LOOKS[who].name} got ${c.item.name.replace(/^(A|An) /, m => m.toLowerCase())}! ${c.item.about} (It's in your pockets: P)`;
  $('chatNext').textContent = last ? 'Bye! ' : 'Next '; $('chatNext').insertAdjacentHTML('beforeend', '<kbd>E</kbd>');
}
function nextChat() { if (!chat) return; if (chat.i < chat.lines.length - 1) { chat.i++; showChatLine(); } else endChat(); }
function endChat() { chat = null; $('chat').hidden = true; }
$('chatNext').addEventListener('click', nextChat);
function fillPockets() {
  const list = $('pocketList'); list.innerHTML = '';
  const items = (save.items || []).map(n => ITEMS.find(i => i.name === n)).filter(Boolean);
  if (!items.length) { const p = document.createElement('p'); p.className = 'panel-note'; p.textContent = 'Nothing yet. Stop people in the street and chat (E): now and then they give you something.'; list.appendChild(p); return; }
  items.forEach(it => { const b = document.createElement('div'); b.className = 'pocket'; b.innerHTML = '<b></b><small></small>'; b.firstChild.textContent = it.name; b.lastChild.textContent = it.about; list.appendChild(b); });
}

// ---------------------------------------------------------------- the player
const P = { body: town, p: new V3(town.spawn.x, 0, town.spawn.z), v: new V3(), face: Math.PI, yaw: 0, pitch: .32, dist: 5, grounded: true, fly: false, low: false, phase: 0, speed: 0 };
const dispQ = new THREE.Quaternion();   // the frame the camera sees from: follows your body's turn, softly
let travel = null, inRoom = null, sleeping = false, playing = false, holding = null;
const R_PLAYER = .3;

function groundAt(b, x, z, y) {
  let g = -Infinity;
  for (const w of b.walk) if (x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1 && w.y <= y + .55 && w.y > g) g = w.y;
  for (const s of b.boxes) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && s.y1 <= y + .55 && s.y1 > g) g = s.y1;
  return g;
}
// ---------------------------------------------------------------- gravity handoff: fly (or fall) from one place's
// gravity into another's. Each walkable place holds you while you're over its ground: inside its footprint, on its
// floor side. In the air, the place whose ground is nearest under you takes over, and the world turns round softly to
// its "down". So you can fly up from the town to the Upside-Down City (or a sideways city, a floating plot, Your
// World) and land on it, on foot or in a flying car, instead of tumbling back.
const _wq = new THREE.Quaternion(), _lq = new THREE.Quaternion();
let pullBodies = null;
function footprint(b) {
  if (!b.foot) { const f = b.foot = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity }; for (const w of b.walk) { f.x0 = Math.min(f.x0, w.x0); f.x1 = Math.max(f.x1, w.x1); f.z0 = Math.min(f.z0, w.z0); f.z1 = Math.max(f.z1, w.z1); } }
  return b.foot;
}
// how high over a place's ground a world point is, if that place holds it (else Infinity)
function heldBy(b, w, low = -.5) {   // low: how far under its ground still counts (the place you're in: down to its sea)
  if (b.room || b.flipOf || !b.walk.length) return Infinity;
  const l = toLocal(b, w, _hl), f = footprint(b);
  if (l.x < f.x0 || l.x > f.x1 || l.z < f.z0 || l.z > f.z1 || l.y < low) return Infinity;
  return l.y;
}
const _hl = new V3();
// which place should hold something at world point w that's now held by `cur`: cur, or a place clearly nearer
function pullOf(cur, w) {
  pullBodies ||= bodies.filter(b => !b.room && !b.flipOf && b.walk.length);
  const mine = heldBy(cur, w, cur.kill);
  let best = cur, bh = mine - 6;   // a little give, so you don't flicker between two at the halfway point
  for (const b of pullBodies) { if (b === cur) continue; const h = heldBy(b, w); if (h < bh) { bh = h; best = b; } }
  return best;
}
// move a position, a velocity and a heading from one place's coordinates to another's
function rehome(from, to, p, v, h) {
  const w = toWorld(from, p), lp = toLocal(to, w);
  bodyQ(from, _wq); bodyQ(to, _lq).invert();
  const dirW = new V3(-Math.sin(h), 0, -Math.cos(h)).applyQuaternion(_wq).applyQuaternion(_lq);
  const out = { p: lp, h: Math.hypot(dirW.x, dirW.z) > .05 ? Math.atan2(-dirW.x, -dirW.z) : h };
  if (v) out.v = v.clone().applyQuaternion(_wq).applyQuaternion(_lq);
  return out;
}
function gravityToast(b) {
  toast(b.palette === 'upside' ? 'The Upside-Down City’s gravity takes hold: the world turns over. Come down and land!'
    : b === town ? 'The town’s gravity takes hold again' : `${b.name}’s gravity takes hold${b.note ? ': ' + b.note : ''}. Come down and land!`, 3.2);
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

// ---------------------------------------------------------------- the cars you can drive (their models: cars3d.js)
// Parked round the town. Walk up to one and press E: whoever you're playing climbs in and takes the wheel, and you
// can see them through the glass. W and S go and brake (and reverse), A and D steer, Shift boosts. Space is the
// handbrake, except in the Halo, which floats: Space lifts it into the sky and C brings it down, out over the sea
// too. E again to climb out; each car stays where you leave it.
// Any car can fly: V folds its wheels down flat and it lifts off like the Halo (V again and it's a road car).
// The futuristic buses and vans: one of each is parked on fourth road for you to drive, and a Skybus and a Glider van
// run a loop round the town on their own (along the top road, up over the houses, back along second street and up
// the west avenue), stopping at the café, second street and the park. Walk up to one and press E to ride it; Q takes
// the wheel, and when you climb out it flies itself back to its route.
const CAR_SPOTS = [
  { id: 'aurora', kind: 'aurora', x: 80, z: 48.4, h: Math.PI / 2 },   // on Arduan's drive, by the garage
  { id: 'vega', kind: 'vega', x: 60, z: 68.2, h: -Math.PI / 2 },   // third road, by his gates
  { id: 'terra', kind: 'terra', x: 36, z: 68.2, h: -Math.PI / 2 },
  { id: 'halo', kind: 'halo', x: 66, z: 73.8, h: Math.PI / 2 },
  { id: 'aurora2', kind: 'aurora', color: 0x7a2e3a, x: 132, z: 2.2, h: -Math.PI / 2 },   // outside the café
  { id: 'halo2', kind: 'halo', color: 0xf2f1ec, x: -9, z: -40, h: 0 },   // the west avenue, up to the city
  { id: 'bus1', kind: 'bus', x: 40, z: 110, h: Math.PI / 2 },   // fourth road: a bus and a van to drive
  { id: 'van1', kind: 'van', color: 0x2f4f6f, x: 72, z: 110, h: Math.PI / 2 },
  { id: 'shuttleBus', kind: 'bus', auto: 0, x: 0, z: 0, h: 0 },   // these two drive themselves round the town
  { id: 'shuttleVan', kind: 'van', color: 0xf3c9a8, auto: .5, x: 0, z: 0, h: 0 },
];
// the shuttles' loop: a smooth curve through these points, round and round (y is how high it flies)
const ROUTE = new THREE.CatmullRomCurve3([
  [-5, 0, 20], [-4, 0, 4], [5, 0, -1], [80, 0, -1], [150, 0, -1], [163, 3, 0], [171, 13, 10], [171, 15, 20], [168, 7, 31], [157, 0, 35], [80, 0, 35], [10, 0, 35], [-3, 0, 32],
].map(([x, y, z]) => new V3(x, y, z)), true, 'centripetal');
const ROUTE_LEN = ROUTE.getLength(), ROUTE_PTS = ROUTE.getSpacedPoints(800);
const STOPS = [{ x: 112, z: -1, name: 'the café' }, { x: 62, z: 35, name: 'second street' }, { x: -5, z: 14, name: 'the park' }].map(st => {
  let best = 0, bd = Infinity; ROUTE_PTS.forEach((q, i) => { const d = Math.hypot(q.x - st.x, q.z - st.z); if (d < bd) { bd = d; best = i; } });
  return { ...st, u: best / ROUTE_PTS.length };
});
const hov = c => !!c.flying;   // a car flying (the Halo, or any car with its wheels folded)
const cars = [];
let driving = null, nearCar = null, driveCam = null, bumpT = 0;
function angDiff(d) { return Math.atan2(Math.sin(d), Math.cos(d)); }
const SEA_Y = -10.6;   // as low as the Halo goes: just over the waves
function carFloor(c, x = c.p.x, z = c.p.z, y = c.p.y) { const g = groundAt(c.body, x, z, y + .1); return Number.isFinite(g) ? g : hov(c) && c.body === town ? SEA_Y : -Infinity; }
function parkBox(c) {   // a parked car is solid: you walk round it (or jump up on its roof)
  const s = Math.abs(Math.sin(c.h)), co = Math.abs(Math.cos(c.h)), hx = co * c.K.W / 2 + s * c.K.L / 2, hz = s * c.K.W / 2 + co * c.K.L / 2;
  c.box = solid(c.body, c.p.x - hx, c.p.x + hx, c.p.z - hz, c.p.z + hz, c.p.y, c.p.y + c.height, 'car');
}
function unparkBox(c) { const i = c.body.boxes.indexOf(c.box); if (i >= 0) c.body.boxes.splice(i, 1); c.box = null; }
function placeCar(c, t = 0) {
  c.g.position.copy(c.p); c.g.rotation.y = c.h;
  if (hov(c)) {   // it floats a little over whatever's under it, bobbing, its pool of light on the ground below
    c.g.position.y += .22 + (reduceMotion ? 0 : Math.sin(t * 2.1 + c.h) * .05);
    const fl = carFloor(c), lift = c.p.y - fl;
    c.lights.pool.position.y = -lift - .22 + .03; c.lights.pool.visible = lift < 14 && fl > SEA_Y;
  } else if (c.lights.pool && !c.K.hover) c.lights.pool.visible = false;
  c.tilt.rotation.set(c.pitch, 0, c.roll);
}
CAR_SPOTS.forEach(s => {
  const c = buildCar(s.kind, s.color), sv = s.auto == null && save.cars?.[s.id];
  Object.assign(c, { id: s.id, body: town, p: new V3(s.x, 0, s.z), h: s.h, v: 0, alt: 0, steer: 0, roll: 0, pitch: 0, vy: 0, safe: [], safeT: 0, flying: !!c.K.hover });
  if (sv && Number.isFinite(sv.x) && Number.isFinite(sv.y)) { c.p.set(sv.x, sv.y, sv.z); c.h = sv.h; if (sv.fly != null) c.flying = !!sv.fly; if (sv.b && byId[sv.b] && !byId[sv.b].room && !byId[sv.b].flipOf) c.body = byId[sv.b]; }
  if (s.auto != null) { c.auto = { u: s.auto, wait: 0, ret: null, stop: null }; autoPlace(c); }
  if (!c.K.hover) setFlight(c, c.flying ? 1 : 0);
  const g = groundAt(c.body, c.p.x, c.p.z, c.p.y + .3); if (Number.isFinite(g)) c.p.y = g;
  c.g.traverse(o => { if (o.isMesh) o.userData.car = c; });
  c.body.group.add(c.g); setLights(c, false); placeCar(c); parkBox(c); cars.push(c);
});
function carNear() {   // the car you're standing by, if any: close to its side, nose or tail
  if (P.fly || travel || inRoom) return null;
  let best = null, bd = Infinity;
  for (const c of cars) {
    if (c.body !== P.body || Math.abs(P.p.y - c.p.y) > 2.2) continue;
    const dx = P.p.x - c.p.x, dz = P.p.z - c.p.z, lx = dx * Math.cos(c.h) - dz * Math.sin(c.h), lz = dx * Math.sin(c.h) + dz * Math.cos(c.h);
    const ox = Math.max(0, Math.abs(lx) - c.K.W / 2), oz = Math.max(0, Math.abs(lz) - c.K.L / 2), d = Math.hypot(ox, oz);
    if (d < 1.6 && d < bd) { bd = d; best = c; }
  }
  return best;
}
function sitPose(R) {   // sitting at the wheel: thighs forward, shins down, hands out to the wheel
  if (R.kind === 'cat') return;
  R.legL.rotation.x = R.legR.rotation.x = 1.5; R.knL.rotation.x = R.knR.rotation.x = -1.45;
  R.armL.rotation.set(.95, 0, -.12); R.armR.rotation.set(.95, 0, .12); R.elL.rotation.x = R.elR.rotation.x = .55;
  R.torso.rotation.set(.08, 0, 0); R.hips.position.y = 0;
}
function seatDriver() {
  const c = driving, ch = chars[who], R = ch.rig.root;
  ch.scale ??= R.scale.y; const s = ch.scale * .82;   // a touch smaller at the wheel, so everyone fits under the glass
  c.tilt.add(R); R.visible = true; ch.tag.visible = false; R.rotation.set(0, 0, 0); R.scale.setScalar(s);
  R.position.set(c.seat.x, c.seat.y - (ch.rig.kind === 'cat' ? .3 : 1.0 * s), c.seat.z);
  sitPose(ch.rig);
}
function enterCar(c) {
  driving = c; nearCar = null; unparkBox(c);
  Object.assign(c, { v: 0, vy: 0, steer: 0, alt: c.p.y });
  driveCam = { dist: P.dist, pitch: P.pitch };
  P.dist = Math.max(P.dist, c.K.L > 8 ? 15 : c.K.big ? 10 : hov(c) ? 9 : 8); P.pitch = .24; P.yaw = c.h;
  P.fly = false; $('btnFly').setAttribute('aria-pressed', false); document.body.classList.remove('flying');
  closePanels(); seatDriver(); setLights(c, true); c.lit = 'on';
  document.body.classList.add('driving'); $('speedo').hidden = false;
  const keysHelp = isTouch ? 'The stick drives, ▲ ' + (hov(c) ? 'lifts, ▼ sinks' : 'is the handbrake') + ', ✈ ' + (hov(c) ? 'lands it as a road car' : 'makes it fly') + ', E gets out'
    : 'W and S go and brake, A and D steer, Shift boosts, ' + (hov(c) ? 'Space lifts you up, C brings you down, V folds the wheels back down' : 'Space is the handbrake, V makes it fly') + ', E gets out';
  toast(`${LOOKS[who].name} is driving ${c.K.name}. ${keysHelp}`, 6);
}
function exitCar(force = false) {
  const c = driving; if (!c) return;
  const fl = carFloor(c);
  if (!force && Math.abs(c.v) > 5) { toast('Slow down first (S brakes), then climb out'); return; }
  if (!force && hov(c) && fl <= SEA_Y) { toast(`Bring ${c.K.name} in over land first, then climb out`); return; }
  if (hov(c) && fl <= SEA_Y) { const s = CAR_SPOTS.find(s => s.id === c.id); moveCarTo(c, town); c.p.set(s.x, 0, s.z); c.h = s.h; }   // floated away over the sea: it flies itself home
  else if (hov(c) || !Number.isFinite(fl)) c.p.y = Number.isFinite(fl) ? fl : 0;   // a flying car comes down to land
  driving = null; c.v = 0; c.steer = 0; c.roll = c.pitch = 0;
  setLights(c, false); c.lit = 'off'; placeCar(c);
  parkBox(c); stepOut(c);
  document.body.classList.remove('driving'); $('speedo').hidden = true;
  if (c.auto) { unparkBox(c); if (c.body !== town) { const r = rehome(c.body, town, c.p, null, c.h); moveCarTo(c, town); c.p.copy(r.p); c.h = r.h; placeCar(c); } c.auto.ret = { p0: c.p.clone(), h0: c.h, t: 0 }; if (!force) toast(`${LOOKS[who].name} climbed out. ${c.K.name[4].toUpperCase() + c.K.name.slice(5)} flies itself back to its route`, 3); return; }
  (save.cars ||= {})[c.id] = { x: +c.p.x.toFixed(2), y: +c.p.y.toFixed(2), z: +c.p.z.toFixed(2), h: +c.h.toFixed(3), fly: c.flying ? 1 : 0, b: c.body.id }; persist();
  if (!force) toast(`${LOOKS[who].name} climbed out of ${c.K.name}`, 2.2);
}
// step out of a car: on the driver's side, or the other side, or behind or in front, wherever there's room
function stepOut(c) {
  const f = new V3(-Math.sin(c.h), 0, -Math.cos(c.h)), left = new V3(-Math.cos(c.h), 0, Math.sin(c.h)), W = c.K.W / 2 + .7, L = c.K.L / 2 + .9;
  const tries = [left.clone().multiplyScalar(W), left.clone().multiplyScalar(-W), f.clone().multiplyScalar(-L), f.clone().multiplyScalar(L)];
  let out = null;
  for (const o of tries) {
    const q = c.p.clone().add(o), g = groundAt(c.body, q.x, q.z, c.p.y + .3); if (!Number.isFinite(g) || Math.abs(g - c.p.y) > 1.2) continue;
    q.y = g; const moved = q.clone(); collide(c.body, moved); if (moved.distanceTo(q) < .05) { out = q; break; }
  }
  if (!out) { out = c.p.clone(); out.y = c.p.y + c.height; }   // nowhere to step: climb out onto the roof
  P.body = c.body; P.p.copy(out); P.v.set(0, 0, 0); P.face = c.h; P.grounded = false;
  if (driveCam) { P.dist = driveCam.dist; P.pitch = driveCam.pitch; }
  { const ch = chars[who]; if (ch.scale) ch.rig.root.scale.setScalar(ch.scale); }
  seatNPCs();   // back to being you, on foot
}
// a car changes which place's gravity holds it: it goes into that place's coordinates
function moveCarTo(c, b) { if (c.body === b) return; c.body = b; b.group.add(c.g); }
// V while driving: the wheels fold flat and the car flies, or fold back down and it's a road car again
function toggleCarFlight() {
  const c = driving; if (!c) return;
  if (c.K.hover) { toast(`${c.K.name[4].toUpperCase() + c.K.name.slice(5)} always flies: it has no wheels to fold`, 2.5); return; }
  c.flying = !c.flying; c.alt = c.p.y; c.vy = 0;
  toast(c.flying ? `The wheels fold flat: ${c.K.name} is a flying car. Space lifts, C brings it down, V to land` : `Wheels down: ${c.K.name} is a road car again`, 3.5);
}
// ---- the shuttles: where they are on their loop, and riding along
function autoPlace(c) {
  const u = ((c.auto.u % 1) + 1) % 1, p = ROUTE.getPointAt(u), tg = ROUTE.getTangentAt(u);
  c.p.copy(p); c.h = Math.atan2(-tg.x, -tg.z); c.flying = p.y > .4;
}
let riding = null;
function seatRider() {
  const c = riding, ch = chars[who], R = ch.rig.root;
  ch.scale ??= R.scale.y; const s = ch.scale * .9;
  c.tilt.add(R); R.visible = true; ch.tag.visible = false; R.rotation.set(0, 0, 0); R.scale.setScalar(s);
  R.position.set(c.ride.x, c.ride.y - (ch.rig.kind === 'cat' ? .3 : 1.0 * s), c.ride.z);
  sitPose(ch.rig);
}
function ride(c) {
  riding = c; nearCar = null; driveCam = { dist: P.dist, pitch: P.pitch };
  P.fly = false; $('btnFly').setAttribute('aria-pressed', false); document.body.classList.remove('flying');
  P.dist = Math.max(P.dist, c.K.L > 8 ? 14 : 10); P.pitch = .3; P.yaw = c.h;
  closePanels(); seatRider(); document.body.classList.add('riding');
  const next = nextStop(c);
  toast(`${LOOKS[who].name} hops on ${c.K.name}. Next stop: ${next.name}. E hops off, Q takes the wheel`, 5);
}
function nextStop(c) { const u = ((c.auto.u % 1) + 1) % 1; return STOPS.map(st => ({ st, d: ((st.u - u) % 1 + 1) % 1 })).sort((a, b) => a.d - b.d)[0].st; }
function hopOff(force = false) {
  const c = riding; if (!c) return;
  if (!force && c.p.y - Math.max(0, carFloor(c)) > 1.5) { toast('Wait till it comes back down to the road, then hop off'); return; }
  riding = null; document.body.classList.remove('riding');
  stepOut(c);
  if (!force) toast(`${LOOKS[who].name} hopped off ${c.K.name}`, 2.2);
}
function takeWheel() {
  const c = riding; if (!c) return;
  riding = null; document.body.classList.remove('riding');
  { const ch = chars[who]; if (ch.scale) ch.rig.root.scale.setScalar(ch.scale); }
  c.auto.ret = null; c.auto.wait = 0; enterCar(c);
}
function stepShuttles(dt, t) {
  cars.forEach(c => {
    if (!c.auto || c === driving) return;
    const A = c.auto;
    unparkBox(c);
    if (A.ret) {   // flying back to its route after someone drove it off
      A.ret.t = Math.min(1, A.ret.t + dt / 4); const k = ease(A.ret.t), to = ROUTE.getPointAt(((A.u % 1) + 1) % 1), tg = ROUTE.getTangentAt(((A.u % 1) + 1) % 1);
      c.p.lerpVectors(A.ret.p0, to, k); c.p.y += Math.sin(A.ret.t * Math.PI) * 14; c.h = A.ret.h0 + angDiff(Math.atan2(-tg.x, -tg.z) - A.ret.h0) * k; c.flying = true; c.v = 0;
      if (A.ret.t >= 1) A.ret = null;
    } else if (A.wait > 0) { A.wait -= dt; c.v = 0; }
    else {
      const v = 10, u0 = ((A.u % 1) + 1) % 1; A.u += v * dt / ROUTE_LEN; const u1 = ((A.u % 1) + 1) % 1; c.v = v;
      const st = STOPS.find(st => (u0 < st.u && u1 >= st.u) || (u0 > u1 && (st.u > u0 || st.u <= u1)));
      if (st) { A.wait = 3.5; if (riding === c) toast(`${st.name[0].toUpperCase() + st.name.slice(1)}! E hops off here. Next stop: ${nextStop({ auto: { u: A.u + .01 } }).name}`, 3.4); }
      autoPlace(c);
    }
    if (!c.K.hover) { const want = c.flying ? 1 : 0; if (Math.abs(c.fold - want) > .001) setFlight(c, c.fold + clamp(want - c.fold, -dt * 1.5, dt * 1.5)); }
    c.wheels.forEach(w => { w.spin.rotation.x -= c.v * dt / c.K.wheelR; });
    c.pitch = 0; c.roll = 0; placeCar(c, t);
    if (riding !== c) parkBox(c);
    if (c.lit !== 'on') { setLights(c, true); c.lit = 'on'; }
  });
  if (riding) { const c = riding; P.p.copy(c.p); P.v.set(0, 0, 0); P.face = c.h; P.speed = 0; P.grounded = true; if (look.size === 0) P.yaw += angDiff(c.h - P.yaw) * damp(dt, 1.4); }
}
function collideCar(c) {   // three circles down the car's length against every wall; returns how hard it hit
  const K = c.K, R = K.W / 2 * .92, fx = -Math.sin(c.h), fz = -Math.cos(c.h), reach = K.L / 2 - R;
  let hit = 0;
  for (const k of [-1, 0, 1]) {
    for (const s of c.body.boxes) {
      if (s.y1 <= c.p.y + .45 || s.y0 >= c.p.y + c.height) continue;   // kerbs it drives up onto; bridges it goes under
      const px = c.p.x + fx * reach * k, pz = c.p.z + fz * reach * k;
      const cx = clamp(px, s.x0, s.x1), cz = clamp(pz, s.z0, s.z1), dx = px - cx, dz = pz - cz, d2 = dx * dx + dz * dz;
      if (d2 >= R * R) continue;
      let nx, nz, depth;
      if (d2 > 1e-6) { const d = Math.sqrt(d2); nx = dx / d; nz = dz / d; depth = R - d; }
      else { const o = [[px - s.x0, -1, 0], [s.x1 - px, 1, 0], [pz - s.z0, 0, -1], [s.z1 - pz, 0, 1]].sort((a, b) => a[0] - b[0])[0]; nx = o[1]; nz = o[2]; depth = o[0] + R; }
      c.p.x += nx * depth; c.p.z += nz * depth;
      hit = Math.max(hit, -(nx * fx + nz * fz) * Math.sign(c.v || 1));   // 1: head on, 0: a scrape along the side
    }
  }
  return hit;
}
function driveStep(dt, t, ix, iz) {
  const c = driving, K = c.K, v0 = c.v;
  const boost = keys.has('shift') || hold.has('boost'), spaceDown = keys.has(' ') || hold.has('jump');
  const top = boost ? K.boost : K.max;
  let braking = false, handbrake = false;
  // the pedals
  if (iz > .05) {
    if (c.v < -.3) { c.v = Math.min(0, c.v + 26 * iz * dt); braking = true; }
    else c.v += K.accel * (boost ? 1.6 : 1) * iz * dt * Math.max(0, 1 - (c.v / top) ** 2);
  } else if (iz < -.05) {
    if (c.v > .3) { c.v = Math.max(0, c.v + 30 * iz * dt); braking = true; }
    else c.v = Math.max(-10, c.v + 9 * iz * dt);
  }
  if (c.v > top) c.v += (top - c.v) * damp(dt, 1.2);   // let go of the boost: it eases back down
  c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), (Math.abs(iz) > .05 ? .8 : 2.6 + .0035 * c.v * c.v) * dt);   // rolling and the air
  if (!hov(c) && spaceDown) { handbrake = true; braking = true; c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 16 * dt); }
  // the steering: it turns the way you're rolling. Wheels bite almost at once and still corner tightly at speed;
  // the Halo eases into its turns and out of them, so it glides instead of twitching
  const sp = Math.abs(c.v);
  c.steer += (-ix - c.steer) * damp(dt, hov(c) ? (ix ? 3.2 : 4.5) : (ix ? 9 : 12));
  const grip = hov(c)
    ? (.35 + .65 * clamp(sp / 6, 0, 1)) / (1 + sp / 60)   // it can turn on the spot, like a drone
    : clamp(sp / 1.5, 0, 1) / (1 + sp / 80) * (handbrake ? 1.6 : 1);
  c.h += c.steer * K.turn * grip * (hov(c) && sp < .5 ? 1 : Math.sign(c.v)) * dt;
  // the Halo: Space lifts, C sinks; it never goes below what's under it (or the waves)
  if (hov(c)) {
    const up = spaceDown, dn = keys.has('c') || keys.has('x') || hold.has('down');
    c.vy += (((up ? 8 : 0) - (dn ? 8 : 0)) - c.vy) * damp(dt, 3);   // it rises and sinks smoothly, not in jerks
    c.alt = Math.min(c.alt + c.vy * dt, 900); if (c.body === town) c.alt = Math.max(c.alt, SEA_Y);   // up to the cities in the sky
  }
  // move, in small steps, bumping off walls
  const n = Math.max(1, Math.ceil(Math.abs(c.v) * dt / .3)), h = dt / n, fx = -Math.sin(c.h), fz = -Math.cos(c.h);
  let hit = 0;
  for (let i = 0; i < n; i++) {
    c.p.x += fx * c.v * h; c.p.z += fz * c.v * h;
    hit = Math.max(hit, collideCar(c));
    const fl = carFloor(c);
    if (hov(c)) { c.alt = Math.max(c.alt, fl); c.p.y += (c.alt - c.p.y) * damp(h, 2.5); if (c.p.y < fl) c.p.y = fl; }
    else if (Number.isFinite(fl) && fl >= c.p.y - .02) { c.p.y = fl; c.vy = 0; }   // on the ground (and up kerbs)
    else { c.vy -= 24 * h; c.p.y += c.vy * h; if (Number.isFinite(fl) && c.p.y <= fl) { c.p.y = fl; c.vy = 0; } }
  }
  // flying: another place's gravity can take the car, and you can land it there (upside down, sideways…)
  if (hov(c)) {
    const nb = pullOf(c.body, toWorld(c.body, c.p, tmpW));
    if (nb !== c.body) {
      const from = c.body, r = rehome(from, nb, c.p, null, c.h), dYaw = r.h - c.h;
      moveCarTo(c, nb); c.p.copy(r.p); c.h = r.h; c.alt = c.p.y; c.vy = Math.max(0, c.vy); c.safe.length = 0;
      P.body = nb; P.yaw += dYaw; gravityToast(nb);
    }
  } else if (c.body !== town && c.p.y < c.body.kill) { const s = c.safe[0] || { x: c.body.spawn.x, y: 0, z: c.body.spawn.z, h: c.h }; c.safe.length = 0; c.p.set(s.x, s.y, s.z); c.h = s.h; c.v = 0; c.vy = 0; toast(`A tow drone lifts ${K.name} back onto ${c.body.name}`, 3); }
  if (hit > .35 && sp > 4) {   // a real knock: it bounces back a little
    c.v = -c.v * .25 * hit + c.v * (1 - hit) * .5;
    if (bumpT <= 0 && sp > 12) { toast('Bump! ' + K.name[4].toUpperCase() + K.name.slice(5) + ' is fine: it’s built for this', 1.8); bumpT = 3; }
  }
  bumpT -= dt;
  // remember where it last stood on solid ground, in case it goes over the cliff
  c.safeT -= dt; if (c.safeT <= 0 && c.vy === 0 && Number.isFinite(carFloor(c))) { c.safeT = .5; c.safe.push({ x: c.p.x, y: c.p.y, z: c.p.z, h: c.h }); if (c.safe.length > 6) c.safe.shift(); }
  if (c.body === town && c.p.y < SEA_Y - .5) {
    const s = c.safe[0] || { ...CAR_SPOTS.find(s => s.id === c.id), y: 0 };
    c.p.set(s.x, s.y, s.z); c.h = s.h; c.v = 0; c.vy = 0; c.safe.length = 0;
    toast(`Splash! A tow drone fishes ${K.name} out of the sea and sets it back on the road`, 3.5);
  }
  // the car leans out on corners, dips its nose under braking; the Halo banks into its turns like a plane
  const acc = (c.v - v0) / Math.max(dt, 1e-3), turnRate = c.steer * grip * c.v;
  c.roll += ((hov(c) ? clamp(turnRate * .008, -.16, .16) : clamp(-turnRate * .005, -.04, .04)) - c.roll) * damp(dt, hov(c) ? 3 : 6);
  c.pitch += ((hov(c) ? clamp(-c.v * .002, -.06, .06) - clamp(c.vy * .012, -.08, .08) : clamp(acc * .004, -.05, .04)) - c.pitch) * damp(dt, hov(c) ? 3 : 6);
  if (!K.hover) { const want = c.flying ? 1 : 0; if (Math.abs(c.fold - want) > .001) setFlight(c, c.fold + clamp(want - c.fold, -dt * 2, dt * 2)); }
  c.wheels.forEach(w => { w.spin.rotation.x -= c.v * dt / K.wheelR; if (w.front && !c.flying) w.g.rotation.y = c.steer * .42; });
  placeCar(c, t);
  const lit = braking ? 'brake' : 'on';
  if (lit !== c.lit) { setLights(c, true, braking); c.lit = lit; }
  // you are where the car is; the camera swings round behind it as it goes, unless you're looking about
  P.p.copy(c.p); P.v.set(0, 0, 0); P.face = c.h; P.speed = 0; P.grounded = true;
  if (look.size === 0 && (sp > 1.5 || hov(c))) P.yaw += angDiff(c.h - P.yaw) * damp(dt, c.v < 0 ? .6 : hov(c) ? 2.6 : 4);
  $('speedo').firstChild.textContent = Math.round(sp * 3.6);
}
let clock_dt = 0, lastChatHint = null;
function animateCars(t) {   // the parked Halos bob on their lift rings
  cars.forEach(c => { if (c !== driving && !c.auto && hov(c)) placeCar(c, t); });
  stepShuttles(clock_dt, t);
  if (!driving && !riding && playing && !travel && !inRoom) {
    const n = carNear();
    if (n && n !== nearCar) toast(n.auto ? `${isTouch ? 'Tap E' : 'Press E'} to ride ${n.K.name}${n.auto.wait > 0 ? ': it’s waiting at the stop' : ''}` : `${isTouch ? 'Tap E' : 'Press E'} to drive ${n.K.name}`, 3);
    nearCar = n;
  }
}

// ---------------------------------------------------------------- input
const keys = new Set(), hold = new Set();
const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 };
const look = new Map();
const isTouch = matchMedia('(pointer: coarse)').matches;
if (isTouch) document.body.classList.add('touch');
addEventListener('keydown', e => {
  if (!playing || inGame || e.ctrlKey || e.metaKey || e.altKey) return;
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
  else if (k === 't' && !inRoom && !CREATOR) togglePanel('travel');
  else if (k === 'b' && !inRoom && !CREATOR) togglePanel('move');
  else if (k === 'b' && inRoom) { const d = $('decor'); d.hidden = !d.hidden; if (!d.hidden) buildDecorButtons(); }
  else if (k === 'z' && inRoom) trySleep();
  else if (k === 'p' && !CREATOR) togglePanel('pockets');
  else if (k === 'm' && !CREATOR) { mapOn = !mapOn; $('btnMap').setAttribute('aria-pressed', mapOn); }
  else if (k === 'r' && inRoom) rotateHeld();
  else if (k === 'r' && builder) { buildRot = (buildRot + 1) % 4; if (buildGhost) buildGhost.rotation.y = buildRot * Math.PI / 2; }
  else if (k === 'n' && CREATOR) setBuilder(!builder);
  else if (k === 'x' && builder) { buildTool = buildTool === 'erase' ? 'house' : 'erase'; fillBuild(); }
  else if (k === 'tab') switchWho();
  else if (k === 'escape') { closePanels(); $('decor').hidden = true; }
  else if (k === 'v') { if (driving) toggleCarFlight(); else if (inRoom) flipRoom(); }
  else if (k === 'q' && riding) takeWheel();
}
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  if (!playing) return;
  canvas.setPointerCapture(e.pointerId);
  if (e.pointerType === 'touch' && e.clientX < innerWidth * .45 && stick.id === null) {
    Object.assign(stick, { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
    const el = $('stick'); el.style.left = e.clientX + 'px'; el.style.top = e.clientY + 'px'; el.classList.add('on'); return;
  }
  look.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: e.timeStamp });
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId === stick.id) {
    stick.dx = clamp((e.clientX - stick.x) / 50, -1, 1); stick.dy = clamp((e.clientY - stick.y) / 50, -1, 1);
    $('stick').querySelector('i').style.transform = `translate(${stick.dx * 32}px,${stick.dy * 32}px)`; return;
  }
  const L = look.get(e.pointerId);
  if (L) { P.yaw -= (e.clientX - L.x) * .006; P.pitch = clamp(P.pitch + (e.clientY - L.y) * .004, -.45, 1.25); L.x = e.clientX; L.y = e.clientY; }
  else if (inRoom && e.pointerType === 'mouse') hover(e);
  else if (builder && e.pointerType === 'mouse') buildHover(e);
});
function endPointer(e) {
  if (e.pointerId === stick.id) { stick.id = null; stick.dx = stick.dy = 0; $('stick').classList.remove('on'); $('stick').querySelector('i').style.transform = ''; return; }
  const L = look.get(e.pointerId); look.delete(e.pointerId);
  if (L && e.type === 'pointerup' && Math.hypot(e.clientX - L.sx, e.clientY - L.sy) < 7 && e.timeStamp - L.t < 800) click(e);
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
// the walk-in buildings (the mansion and the apartments) go by where you are in their own town coordinates
const tmpO = new V3(), tmpE = new V3();
function inside(e, o) { const m = e.name.startsWith('Lilith') ? MAN : APT; return o.x > m.x0 && o.x < m.x1 && o.z > m.z0 && o.z < m.z1; }
function estateAt() {
  for (const m of MOVERS) {
    if (!m.estates || !m.estates.length) continue;
    const o = toOrig(m, P.p, tmpE); if (!o) continue;
    const e = m.estates.find(e => o.x > e.x0 && o.x < e.x1 && o.z > e.z0 && o.z < e.z1); if (e) return { e, o };
  }
  return null;
}
// which big place you're in, and its zone (the rotunda, the courtyard…), wherever it has floated to
function bigAt() {
  for (const m of Object.values(BIG)) {
    const o = toOrig(m, P.p, tmpE), a = m.area; if (!o || o.x < a.x0 || o.x > a.x1 || o.z < a.z0 || o.z > a.z1) continue;
    const z = m.zones.find(z => o.x >= z.x0 && o.x <= z.x1 && o.z >= z.z0 && o.z <= z.z1);
    return z ? z.name : m.name;
  }
  return null;
}
function where() {
  if (inRoom) return "Arduan's room · standing on " + FACE_NAME[roomFaceOf()];
  if (P.body === homePlot.body && !travel) { const v = bodyToVilla(P.p, tmp3); if (v.x > 0 && v.x < 16 && v.z > 0 && v.z < 15.5) return "Arduan's house · " + (v.y > ROOMA.y0 - .3 ? 'upstairs' : v.y > .3 ? 'on the stairs' : 'downstairs'); }
  if (travel) return 'Floating to ' + travel.dest.label;
  if (flight) return flight.t < 1 ? flight.m.name + verb(flight.m, ' is', ' are') + ' floating to ' + flight.p.label : flight.m.name + verb(flight.m, ' has', ' have') + ' landed';
  const b = P.body;
  { const m = MOVERS.find(m => m.id !== 'arduan' && m.size !== 'huge' && m.plot && m.plot.body === b && Math.hypot(P.p.x - m.plot.x, P.p.z - m.plot.z) < 7); if (m) return m.name + ' · ' + m.plot.label; }
  { const e = estateAt(); if (e && inside(e.e, e.o)) return e.e.name + ' · ' + e.e.floors.find(([y]) => P.p.y > y)[1]; }
  { const n = bigAt(); if (n) return (b === town ? 'The town' : b.name) + ' · ' + n; }
  if (b === council) return "The Council's hall · " + (P.p.y > 8.7 ? 'the meeting, top floor' : councilLift(P.p) !== null && P.p.y > .3 ? 'in a gravity lift' : P.p.y > 4.2 ? 'the archive, first floor' : 'the lobby');
  if (b === town) { const z = town.zones.find(z => P.p.x >= z.x0 && P.p.x <= z.x1 && P.p.z >= z.z0 && P.p.z <= z.z1 && !(P.p.y > z.y1)); return 'The town' + (z ? ' · ' + z.name : ''); }
  return b.name + (b.note ? ' · ' + b.note : '');
}
let lastWhere = '';
const panels = { travel: $('travel'), move: $('move'), pockets: $('pockets') };
const PANEL_BTN = { travel: 'btnTravel', move: 'btnMove', pockets: 'btnPockets' };
function closePanels() { Object.entries(panels).forEach(([k, el]) => { el.hidden = true; $(PANEL_BTN[k]).setAttribute('aria-pressed', false); }); moving = false; refreshPlots(); }
function togglePanel(k) {
  const open = panels[k].hidden; closePanels(); if (!open) return;
  panels[k].hidden = false; $(PANEL_BTN[k]).setAttribute('aria-pressed', true);
  if (k === 'travel') fillTravel(); else if (k === 'pockets') fillPockets(); else { moving = true; refreshPlots(); fillMove(); }
  panels[k].querySelector('.panel-body button')?.focus({ preventScroll: true });
}
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closePanels));
$('btnTravel').addEventListener('click', () => togglePanel('travel'));
$('btnMove').addEventListener('click', () => togglePanel('move'));
$('btnPockets').addEventListener('click', () => togglePanel('pockets'));
$('btnMode').addEventListener('click', () => setBuilder(!builder));
$('btnBuildX').addEventListener('click', () => setBuilder(false));
$('btnRot').addEventListener('click', () => press('r'));
$('btnShare').addEventListener('click', () => { const c = shareCode(); $('buildCode').value = c; $('buildCode').select(); navigator.clipboard?.writeText(c).then(() => toast('Your World\'s code is copied. Anyone who loads it gets your world'), () => toast('Here is Your World\'s code: copy it from the box')); });
$('btnLoad').addEventListener('click', () => { const c = $('buildCode').value; if (!c.trim()) { toast('Paste a world code in the box first'); return; } toast(loadCode(c) ? 'World loaded! Float to Your World (T) to explore it' : "That code didn't work. Check it's all there", 4); });
$('btnClear').addEventListener('click', () => { if (!confirm('Take away everything in Your World?')) return; [...built].filter(p => p.b === 'yours').forEach(removePiece); saveBuild(); fillBuild(); toast('Your World is empty again'); });
$('btnFly').addEventListener('click', toggleFly); $('btnLow').addEventListener('click', toggleLow);
$('btnMap').addEventListener('click', () => press('m')); $('btnWho').addEventListener('click', switchWho);

const DESTS = () => [
  { group: 'The town', items: [
    { label: "Arduan's house", sub: homePlot.label, get: () => { const d = doorOf(); return { body: d.body, x: d.x + Math.sin(d.yaw) * 3, z: d.z + Math.cos(d.yaw) * 3, yaw: d.yaw }; } },
    { label: 'The Skyfall Arcade', sub: 'the arcade machines, in the park', body: town, x: 14, z: 41.5, yaw: Math.PI },
    bigDest('high', 20, .02, -89, 0, 'The Gravity Tube portal', 'at the end of the High School atrium'),
    { label: 'The café', sub: 'the top street', body: town, x: 113, z: -3, yaw: 0 },
    { label: "The Council's hall", sub: "high over Arduan's house: they meet on the top floor", body: council, ...spawnOf(council) },
    bigDest('high', 20, 0, -24, 0, 'The High School', 'on the top street'),
    bigDest('middle', 92, 0, -24, 0, 'The Middle School', 'the top street'),
    bigDest('rink', 152, 0, -6, 0, 'The ice skating rink', 'the top street'),
    ...MOVERS.filter(m => m !== ARDUAN && m.size !== 'huge' && m.plot).map(m => { const p = m.plot, a = p.rot; return { label: m.name, sub: p.label, body: p.body, x: p.x + Math.sin(a) * 9, z: p.z + Math.cos(a) * 9, yaw: a }; }),
    bigDest('tennis', 112, 0, 106, 0, 'The tennis courts', 'third street'),
    bigDest('mansion', 156, 0, 106, Math.PI, "Lilith and Brayden's mansion", 'the bottom of the map'),
    bigDest('apartments', -21, 0, 34, 0, "Mr. Walker's apartments", 'the west end of second street'),
    { label: 'The boardwalk', sub: 'along the cliff, over the sea', body: town, x: -32.5, z: 52, yaw: Math.PI },
    { label: 'The beach', sub: 'at the bottom of the boardwalk, by the sea', body: town, x: -48, y: -10.5, z: 140, yaw: Math.PI / 2 },
  ].filter(Boolean) },
  { group: 'Floating plots', items: [...ISLANDS, ...FIELDS].map(d => ({ label: d.name, sub: d.flip ? 'upside down' : 'the right way up', body: byId[d.id], ...spawnOf(byId[d.id]) })) },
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
  const add = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; list.appendChild(e); return e; };
  add('h3', 'Which building?');
  const row = add('div', '', 'move-who');
  MOVERS.forEach(m => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = m.name; b.setAttribute('aria-pressed', m === moverSel);
    b.addEventListener('click', () => { moverSel = m; refreshPlots(); fillMove(); }); row.appendChild(b);
  });
  { const b = add('button', '', 'auto'); b.type = 'button'; b.innerHTML = '<span>✨ Let it float on its own</span><small>it picks a free spot, or a roof</small>';
    b.addEventListener('click', () => autoFloat(moverSel)); }
  const roofs = MOVERS.filter(m => m !== moverSel && m.plot).map(roofPlot).filter(Boolean);
  const groups = [['The town', p => p.body === town && !p.city], ['The city', p => p.body === town && p.city], ['Floating towns', p => p.body.island], ['Sky fields', p => p.body.field], ['Gravity cities', p => p.body.city], ['Stacked on another building', null]];
  groups.forEach(([name, f]) => {
    const here = f ? plots.filter(f) : roofs; if (!here.length) return;
    add('h3', name);
    here.forEach(p => {
      const b = document.createElement('button'); b.type = 'button';
      b.innerHTML = '<span></span><small></small>'; b.firstChild.textContent = p.label;
      b.lastChild.textContent = p.taken ? (p.taken === moverSel ? 'it stands here now' : p.taken.name + verb(p.taken, ' stands', ' stand') + ' here') : p.on ? 'stack it up there' : fits(moverSel, p) ? (p.size === 'huge' ? 'a big lot, free: float it here' : 'free: float it here') : 'too small for it';
      if (p.taken || !fits(moverSel, p)) { b.disabled = true; if (p.taken === moverSel) b.setAttribute('aria-current', 'true'); }
      b.addEventListener('click', () => flyMover(moverSel, p));
      list.appendChild(b);
    });
  });
}

// a building floats off by itself to a free spot it likes: usually a plot, now and then the roof of another building
function autoFloat(m) {
  const free = plots.filter(p => !p.taken && fits(m, p) && p !== m.plot), roofs = MOVERS.filter(o => o !== m && o.plot && !(o.roof && o.roof.taken) && o.plot.on !== m).map(roofPlot).filter(p => p && fits(m, p));
  const pool = roofs.length && (Math.random() < .3 || !free.length) ? roofs : free;
  if (!pool.length) { toast('Nowhere free for it to float to right now'); return; }
  flyMover(m, pool[Math.random() * pool.length | 0]);
}

// ---------------------------------------------------------------- actions
function jump() {
  if (travel || sleeping || driving || riding) return;
  if (P.fly) return;
  if (P.grounded) { P.v.y = P.low ? 6.5 : 8.4; P.grounded = false; }
}
function toggleFly() { if (inRoom || driving || riding) return; P.fly = !P.fly; $('btnFly').setAttribute('aria-pressed', P.fly); document.body.classList.toggle('flying', P.fly); toast(P.fly ? 'Flying: Space up, Shift down' : 'Walking again'); }
function toggleLow() { P.low = !P.low; $('btnLow').setAttribute('aria-pressed', P.low); toast(P.low ? 'Low gravity' : 'Normal gravity'); }
function switchWho() {
  const order = ['arduan', 'lilith', 'brayden', 'lucio', 'day', 'cat']; who = order[(order.indexOf(who) + 1) % order.length];
  setWho(who); toast(driving ? LOOKS[who].name + ' takes the wheel' : 'Now walking as ' + LOOKS[who].name);
}
function setWho(k) { Object.values(chars).forEach(c => { if (c.scale) c.rig.root.scale.setScalar(c.scale); }); who = k; seatNPCs(); if (driving) seatDriver(); if (riding) seatRider(); $('btnWho').textContent = 'Playing: ' + LOOKS[k].name; }
function act() {
  if (travel) return;
  if (driving) return exitCar();
  if (riding) return hopOff();
  if (inRoom) {
    if (holding) return setDown();
    const near = furnitureNear();
    if (near) return liftUp(near);
    toast('Walk up to a piece of furniture and press E to float it', 3);
    return;
  }
  // moving the house and standing on a free plot: move it here
  if (moving) {
    const p = P.body.plots.find(p => !p.taken && fits(moverSel, p) && (p.size === 'huge' ? Math.abs(P.p.x - p.x) < p.hw && Math.abs(P.p.z - p.z) < p.hd : Math.hypot(P.p.x - p.x, P.p.z - p.z) < (p.size === 'small' ? 5.7 : 12.5)));
    if (p && flyMover(moverSel, p)) return;
  }
  if (chat) return nextChat();
  { const cab = cabinetNear(); if (cab) return playGame(cab); }
  { const w = chatNear(); if (w) return startChat(w); }
  { const c = carNear(); if (c) return c.auto && !c.auto.ret ? ride(c) : c.auto ? toast('It’s flying back to its route. Catch it at a stop') : enterCar(c); }
  const d = doorOf();
  if (P.body === d.body && Math.hypot(P.p.x - d.x, P.p.z - d.z) < 4) return toast("Walk right in: the front doors are open. His room is up the stairs, on the right", 4);
  if (P.body === town && Math.hypot(P.p.x - 112.8, P.p.z + 7) < 3) return toast('Walk right in: the café door is open. The stairs at the back go up to the room upstairs, and out onto the balcony and the terrace');
  // the lifts in Mr. Walker's building: up to the first floor, or back down to the lobby
  const apt = toOrig(BIG.apartments, P.p, new V3()), man = toOrig(BIG.mansion, P.p, new V3()), hs = toOrig(BIG.high, P.p, new V3());
  if (apt && apt.x > -20 && apt.x < -15 && apt.z > APT.z0 && apt.z < APT.z0 + 2.6) {
    const up = P.p.y < 1.5;
    return fade(up ? 'Ding! First floor' : 'Ding! The lobby', () => { P.p.copy(fromOrig(BIG.apartments, apt.x, up ? APT.fh : 0, APT.z0 + 1.6)); P.v.set(0, 0, 0); toast(up ? "First floor. Mr. Walker's flat, 2A, is the open door" : 'The lobby. The front doors are open'); });
  }
  if (apt && Math.hypot(apt.x + 21, apt.z - 29) < 4) return toast("Walk right in: the doors are open. Take the stairs, or the lift at the back, up to Mr. Walker's flat");
  if (man && Math.hypot(man.x - 157.3, man.z - 117) < 5) return toast("Walk right in: the front doors are open. Lilith's room is at the top of the stairs on the right, Brayden's on the left");
  if (hs && Math.abs(hs.x - 20) < 8 && hs.z > -36 && hs.z < -26) return toast('Walk right in: the High School doors are open');
  toast(moving ? 'Stand on a glowing free plot and press E to float ' + moverSel.name + ' there' : "Walk in Arduan's front door and up the stairs to his room");
}

// ---------------------------------------------------------------- floating from place to place
function floatTo(dest) {
  if (travel || inRoom) return;
  if (driving) exitCar(true);   // you park the car and float off on your own
  if (riding) hopOff(true);
  const S0 = toWorld(P.body, P.p), E = toWorld(dest.body, new V3(dest.x, (dest.y || 0) + .3, dest.z));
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
  P.body = d.body; P.p.set(d.x, (d.y || 0) + .3, d.z); P.v.set(0, 0, 0); P.yaw = d.yaw; P.face = d.yaw; P.grounded = false;
  toast(d.body.palette === 'upside' ? 'You landed in the Upside-Down City. Look up: the town hangs over your head!' : 'Landed: ' + d.label);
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
    const d = doorOf(); P.body = d.body; P.p.set(d.x + Math.sin(d.yaw) * 1.5, 0, d.z + Math.cos(d.yaw) * 1.5); P.v.set(0, 0, 0); P.yaw = d.yaw; P.face = d.yaw; P.dist = 5; P.pitch = .32;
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
// flip the whole room over: it turns end over end, so whatever was on the floor is on the ceiling, the window wall
// swaps with the back wall, and the two side walls turn upside down
function flipRoom() {
  if (!inRoom || sleeping) return;
  setHolding(null);
  fade('The room turns over…', () => {
    const Rx = new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), Math.PI);
    furniture.forEach(item => {
      const F = roomFaces[item.f].group, p = new V3(item.x, 0, item.z).applyQuaternion(F.quaternion).add(F.position);
      const n = new V3(0, 1, 0).applyQuaternion(F.quaternion).applyQuaternion(Rx), d = new V3(Math.sin(item.yaw), 0, Math.cos(item.yaw)).applyQuaternion(F.quaternion).applyQuaternion(Rx);
      p.sub(RC).applyQuaternion(Rx).add(RC);
      const f = FACE_N.findIndex(m => m.distanceTo(n) < .01), G2 = roomFaces[f].group, inv = G2.quaternion.clone().invert();
      const lp = p.sub(G2.position).applyQuaternion(inv), ld = d.applyQuaternion(inv);
      Object.assign(item, { f, x: lp.x, z: lp.z, yaw: Math.atan2(ld.x, ld.z) }); putFurniture(item);
    });
    saveFurniture(); toast('The whole room turned over: what was on the floor is on the ceiling now', 4);
  }, .6);
}
function hintRoom() { toast(`Arduan's room. Walk up to any furniture and ${isTouch ? 'tap' : 'press'} E to float it. Carry it where you like and E again to set it down. G walks you up the wall you're looking at.`, 6); }
// ---- carrying: walk up to a piece, E floats it up in front of you, it bobs along wherever you walk (up the walls
// too, after G), and E sets it down on whatever surface you're standing on
const CARRY = { bed: 1.9, desk: 1.6, shelf: 1.5, rug: 1.8, telescope: 1.3 };
const carryDist = t => CARRY[t] || 1.2;
function furnitureNear() {
  const f = roomFaceOf(); if (f < 0) return null;
  const lp = toLocal(roomFaces[f], toWorld(P.body, P.p));
  let best = null, bd = 2.3;
  furniture.forEach(i => { if (i.f !== f || i === holding) return; const d = Math.hypot(i.x - lp.x, i.z - lp.z) - (i.t === 'bed' || i.t === 'rug' ? .6 : 0); if (d < bd) { bd = d; best = i; } });
  return best;
}
function liftUp(item) { setHolding(item); toast(`The ${FURN[item.t].name.toLowerCase()} floats up. Walk it where you want it and press E to set it down${isTouch ? '' : ' (R turns it)'}`, 3.5); }
function setDown() {
  const item = holding, f = roomFaceOf(); if (f < 0) return;
  const d = carryDist(item.t), w = toWorld(P.body, new V3(P.p.x - Math.sin(P.face) * d, P.p.y, P.p.z - Math.cos(P.face) * d));
  const lp = toLocal(roomFaces[f], w);
  // it keeps facing the way you carried it
  const q = bodyQ(roomFaces[f]).invert().multiply(item.g.getWorldQuaternion(new THREE.Quaternion()));
  const yaw = new THREE.Euler().setFromQuaternion(q, 'YXZ').y;
  holding = null; Object.assign(item, { f, x: lp.x, z: lp.z, yaw }); delete item.fresh;
  putFurniture(item); saveFurniture(); setHolding(null);
  toast(`${FURN[item.t].name} set down on ${FACE_NAME[f]}`, 2);
}
function carryHeld(t) {   // each frame: the piece you're carrying floats in front of you, bobbing
  if (!holding || !holding.g || !inRoom) return;
  const g = holding.g, d = carryDist(holding.t), bob = reduceMotion ? 0 : Math.sin(t * 2.4) * .07;
  if (g.parent !== P.body.group) P.body.group.add(g);
  g.position.set(P.p.x - Math.sin(P.face) * d, P.p.y + .45 + bob, P.p.z - Math.cos(P.face) * d);
  g.rotation.set(0, P.face + holding.yaw, 0);
}
function trySleep() {
  const f = roomFaceOf(), lp = toLocal(roomFaces[f], toWorld(P.body, P.p));
  const bed = furniture.find(i => i.t === 'bed' && i !== holding && i.f === f && Math.hypot(i.x - lp.x, i.z - lp.z) < 2.6);
  if (bed) return sleep(bed);
  const any = furniture.find(i => i.t === 'bed' && i !== holding);
  toast(holding && holding.t === 'bed' ? 'Set the bed down first (E), then sleep in it' : any ? `The bed is on ${FACE_NAME[any.f]}. Look at it and press G to make it your floor, then walk to the bed and sleep.` : 'No bed! Press B to add one, anywhere you like.', 4.5);
}
function buildDecorButtons() {
  const row = $('decorAdd'); if (row.childElementCount) return;
  Object.entries(FURN).forEach(([t, F]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = '+ ' + F.name; b.dataset.t = t; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { setHolding(null); setHolding({ t, f: 0, x: 0, z: 0, yaw: 0, fresh: true }); $('decor').hidden = true; toast(`A ${FURN[t].name.toLowerCase()} floats in front of you. Walk it where you want it and press E to set it down`, 3.5); });
    row.appendChild(b);
  });
}
$('btnRotate').addEventListener('click', rotateHeld);
$('btnDrop').addEventListener('click', () => { if (holding) { const h = holding; setHolding(null, true); if (!h.fresh) toast(FURN[h.t].name + ' put away'); } else toast('Pick something up first'); });
$('btnFlip').addEventListener('click', flipToLook); $('btnFlipRoom').addEventListener('click', flipRoom); $('btnSleep').addEventListener('click', trySleep); $('btnLeave').addEventListener('click', leaveRoom);
let ghost = null;
function setHolding(item, discard) {
  if (ghost) { ghost.parent?.remove(ghost); ghost = null; }
  if (holding && holding.fresh && holding.g && holding !== item) holding.g.parent?.remove(holding.g);
  if (holding && !discard && !item && !holding.fresh) putFurniture(holding);   // let go: it goes back where it was
  if (holding && discard && !holding.fresh) { furniture.splice(furniture.indexOf(holding), 1); holding.g.parent?.remove(holding.g); saveFurniture(); }
  holding = item;
  document.querySelectorAll('#decorAdd button').forEach(b => b.setAttribute('aria-pressed', !!item && item.fresh && b.dataset.t === item.t));
  if (item && !item.g) { item.g = furnMesh(item.t); item.g.userData.item = item; }
  if (item) {
    ghost = furnMesh(item.t); ghost.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .55; } }); ghost.visible = false; scene.add(ghost);
    $('decorHint').textContent = `Carrying the ${FURN[item.t].name.toLowerCase()}. Press E to set it down (R turns it).`;
  } else $('decorHint').textContent = 'Pick something to add. It floats in front of you: walk it where you want it and press E to set it down.';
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
  if (builder && !inRoom) return buildClick(e);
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
const MAP = { x0: -169, x1: 257, z0: -250, z1: 176 };
const mapBase = (() => {
  const c = document.createElement('canvas'); c.width = 488; c.height = 488; const g = c.getContext('2d');
  const sx = c.width / (MAP.x1 - MAP.x0), sz = c.height / (MAP.z1 - MAP.z0), R = (x0, x1, z0, z1) => [(x0 - MAP.x0) * sx, (z0 - MAP.z0) * sz, (x1 - x0) * sx, (z1 - z0) * sz];
  g.fillStyle = 'rgba(45,127,168,.85)'; g.beginPath(); g.roundRect(0, 0, c.width, c.height, 22); g.fill();
  g.fillStyle = '#8fbf6a'; g.fillRect(...R(-30, 178, -250, 150)); g.fillRect(...R(178, MAP.x1, -250, MAP.z1)); g.fillRect(...R(138, 178, 150, MAP.z1));   // the mainland, east and south
  g.fillStyle = '#ecd9a8'; g.beginPath(); beachShape(0).getPoints().forEach((p, i) => { const [x, z] = R(p.x, p.x, -p.y, -p.y); i ? g.lineTo(x, z) : g.moveTo(x, z); }); g.fill();
  g.fillStyle = '#c9a77a'; g.fillRect(...R(-35.5, -30, -244, 146)); g.fillRect(...R(-41.5, -35.5, 40, 126));
  g.fillStyle = '#4a4d52'; ROADS.forEach(r => g.fillRect(...R(...r)));
  g.fillStyle = '#f4efe6'; town.boxes.forEach(s => { if (s.y0 < 1 && s.y0 > -1 && !s.tag) g.fillRect(...R(s.x0, s.x1, s.z0, s.z1)); });
  return c;
})();
function drawMap() {
  const show = mapOn && playing && !inRoom && P.body === town && !travel;
  mapC.style.display = show ? '' : 'none'; if (!show) return;
  const W = mapC.width, H = mapC.height; mg.clearRect(0, 0, W, H); mg.drawImage(mapBase, 0, 0, W, H);
  const sx = W / (MAP.x1 - MAP.x0), sz = H / (MAP.z1 - MAP.z0), at = (x, z) => [(x - MAP.x0) * sx, (z - MAP.z0) * sz];
  mg.fillStyle = '#f4efe6'; MOVERS.forEach(m => { if (m.plot && m.plot.body === town && m !== ARDUAN) { const [mx, mz] = at(m.plot.x, m.plot.z); mg.fillRect(mx - 3, mz - 3, 6, 6); } });
  if (homePlot.body === town) { const [hx, hz] = at(homePlot.x, homePlot.z); mg.fillStyle = '#7fd3ff'; mg.fillRect(hx - 3.5, hz - 3.5, 7, 7); mg.fillStyle = '#fff'; mg.font = '700 11px Fredoka, sans-serif'; mg.fillText('★', hx - 4, hz - 5); }
  cars.forEach(c => { if (c.body !== town || c === driving) return; const [cx, cz] = at(c.p.x, c.p.z); mg.fillStyle = '#ffe08a'; mg.beginPath(); mg.arc(cx, cz, 2.6, 0, TAU); mg.fill(); });
  const [px, pz] = at(P.p.x, P.p.z); mg.save(); mg.translate(px, pz); mg.rotate(-P.face);
  mg.fillStyle = '#ffd36b'; mg.strokeStyle = '#22201a'; mg.lineWidth = 1.5; mg.beginPath(); mg.moveTo(0, -7); mg.lineTo(5, 5); mg.lineTo(-5, 5); mg.closePath(); mg.fill(); mg.stroke(); mg.restore();
}

// ---------------------------------------------------------------- the loop
const clock = new THREE.Clock();
let light = 0;   // 0 normal light, 1 the upside-down city's light
const tmp = new V3(), tmp2 = new V3(), camLocal = new V3();
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const qB = new THREE.Quaternion(), tmpW = new V3(), camRay = new THREE.Raycaster(); camRay.layers.enable(HIDDEN);
let hinted = false, lastFurnHint = null;
function camWalls() {   // the walls near you that the camera shouldn't see through
  if (P.body === homePlot.body && bodyToVilla(P.p, tmp3).distanceTo(new V3(8, P.p.y, 8)) < 16) return villaCam;
  { const o = toOrig(BIG.high, P.p, tmpO); if (o && o.x > -6 && o.x < 46 && o.z < -26 && o.z > -112) return CAM_MESHES; }
  { const o = toOrig(BIG.middle, P.p, tmpO); if (o && Math.hypot(o.x - MS.x, o.z - MS.z) < MS.R + .4) return MS_CAM; }
  { const e = estateAt(); if (e) return e.e.cam; }
  return null;
}
function step(dt, t) {
  scene.updateMatrixWorld();
  // ---- input → a wish to move, camera-relative
  let ix = 0, iz = 0;
  if (playing && !sleeping && !travel && !flight) {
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
  } else if (driving || riding) {
    if (driving) driveStep(dt, t, ix, iz);
    bodyQ(P.body, qB); dispQ.slerp(qB, damp(dt, 3));
    bodyP(P.body, playerFrame.position); playerFrame.quaternion.copy(qB);
  } else {
    const b = P.body, p = P.p;
    const ri = P.grounded && toOrig(BIG.rink, p, tmpO), onIce = !!ri && ((ri.x - 152) / 1.35) ** 2 + (ri.z + 24) ** 2 < 10.3 ** 2;   // the rink, wherever it is: you glide
    const kxz = damp(dt, onIce ? 1.6 : P.grounded || P.fly ? 12 : 3);
    P.v.x += (wx - P.v.x) * kxz; P.v.z += (wz - P.v.z) * kxz;
    if (P.fly) { const up = keys.has(' ') || hold.has('jump'), dn = keys.has('shift') || hold.has('down'); P.v.y += ((up ? 12 : dn ? -12 : 0) - P.v.y) * damp(dt, 6); }
    else if (!sleeping) P.v.y -= (P.low ? 7 : 24) * dt;
    if (b === council && !P.fly) { const lv = councilLift(p); if (lv !== null) P.v.y = lv; }   // the Council's gravity lifts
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
    // in the air: another place's gravity can take you, so you land there instead of falling back
    if (!P.grounded && !b.room && !b.flipOf) {
      const nb = pullOf(b, toWorld(b, p, tmpW));
      if (nb !== b) {
        const r = rehome(b, nb, p, P.v, P.face), dYaw = r.h - P.face;
        P.body = nb; P.p.copy(r.p); P.v.copy(r.v); P.face = r.h; P.yaw += dYaw;
        if (!P.fly) P.v.y = Math.max(P.v.y, -20);   // a soft catch
        gravityToast(nb);
      }
    }
    if (!P.fly && P.v.y < -60) P.v.y = -60;   // the air slows a long fall
    if (P.fly && P.body !== town && p.y < -700) { p.set(P.body.spawn.x, 0, P.body.spawn.z); P.v.set(0, 0, 0); toast('Lost in the sky? The breeze carries you back onto ' + P.body.name); }
    if (p.y < b.kill && P.body === b && !(P.fly && b !== town)) {
      if (b === town) { p.set(-46, -10.5, 139); toast('Splash! You fell in the sea. A wave carries you up onto the beach'); }
      else { p.set(b.spawn.x, 0, b.spawn.z); toast('The breeze carries you back onto ' + (b.island ? 'the floating town' : b.name)); }
      P.v.set(0, 0, 0);
    }
    const hs = Math.hypot(P.v.x, P.v.z); P.speed = hs;
    if (hs > .4) { const want = Math.atan2(-P.v.x, -P.v.z); let d = want - P.face; d = Math.atan2(Math.sin(d), Math.cos(d)); P.face += d * damp(dt, 12); }
    bodyQ(P.body, qB); dispQ.slerp(qB, damp(dt, P.body.room ? 5 : 3));
    bodyP(P.body, playerFrame.position); playerFrame.quaternion.copy(qB);
  }
  const nowIn = !travel && roomFaceOf() >= 0;
  if (nowIn !== inRoom) {
    inRoom = nowIn; document.body.classList.toggle('in-room', inRoom); $('decor').hidden = true;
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
  if (flight) stepFlight(dt, t);   // watching a building float across

  // ---- the character
  camLocal.copy(camera.position).sub(playerFrame.position).applyQuaternion(playerFrame.quaternion.clone().invert());
  const mode = travel ? 'air' : sleeping ? 'idle' : !P.grounded && !P.fly ? 'air' : P.speed > .5 ? 'run' : 'idle';
  Object.entries(sprites).forEach(([k, s]) => k === who
    ? s.update({ pos: lp, face: P.face, camera: { position: camLocal }, speed: P.speed, dt, grounded: P.grounded || P.fly, hide: !playing || close || !!driving || !!riding })
    : s.update({ pos: lp, face: P.face, camera: { position: camLocal }, hide: true }));
  const me = chars[who].rig;
  if (!driving && !riding) {
    me.root.visible = !sprites[who] && !close;
    me.root.position.copy(lp); me.root.rotation.y = P.face;
    P.phase += dt * P.speed * 2.2;
    pose(me, mode, P.phase, P.speed * 2.6, dt, t);
  }
  Object.values(chars).forEach(c => { if (c.k === who) return; c.t += dt; c.rig.root.rotation.y = c.home.yaw + Math.sin(c.t * .4) * .5; pose(c.rig, 'idle', 0, 0, dt, t + c.t); });
  Object.entries(npcSprites).forEach(([k, s]) => {
    const c = chars[k];
    if (k === who) { s.update({ pos: c.rig.root.position, face: 0, camera, hide: true }); return; }
    s.update({ pos: c.rig.root.position, face: c.rig.root.rotation.y, camera: { position: toLocal(c.home.body, camera.position, tmp3) } });
  });

  // ---- light: sun and sky turn with you; the upside-down city has its own colours
  const want = (travel ? (travel.t > .5 ? travel.dest.body : P.body) : P.body).palette === 'upside' ? 1 : 0;
  light += (want - light) * damp(dt, 1.6);
  const A = LIGHT.normal, B = LIGHT.upside;
  ['top', 'mid', 'low'].forEach((u, i) => skyMat.uniforms[u].value.lerpColors(A.sky[i], B.sky[i], light));
  skyMat.uniforms.up.value.set(0, 1, 0).applyQuaternion(dispQ); skyMat.uniforms.uSun.value.copy(SUN_DIR).applyQuaternion(dispQ); skyMat.uniforms.uTime.value = reduceMotion ? 0 : t;
  sun.color.lerpColors(A.sun, B.sun, light); skyMat.uniforms.uSunCol.value.copy(sun.color); hemi.color.lerpColors(A.hemiTop, B.hemiTop, light); hemi.groundColor.lerpColors(A.hemiLow, B.hemiLow, light);
  scene.fog.color.lerpColors(A.fog, B.fog, light); renderer.setClearColor(scene.fog.color);
  hemi.position.set(0, 1, 0).applyQuaternion(dispQ);
  SEA.uniforms.uSun.value.copy(SUN_DIR).applyQuaternion(dispQ); SEA.uniforms.uTime.value = reduceMotion ? 0 : t;
  sun.target.position.copy(playerW); sun.position.copy(playerW).addScaledVector(SUN_DIR.clone().applyQuaternion(dispQ), 100);
  sky.position.copy(camera.position);
  // free plots pulse while you're choosing one
  if (moving) plotMarkMat.opacity = .55 + Math.sin(t * 4) * .3;

  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show'); }
  if (!reduceMotion) WIND.value = t;
  animatePortals(t); checkPortals(dt);
  if (FOAM && !reduceMotion) { const w = Math.sin(t * 1.1); FOAM.material.opacity = .3 + w * .16; }
  // the Academy's armillary, stars and floating lab things turn, as on its own page
  animateCity(dt, t); clock_dt = dt; animateCars(t); stepFolk(dt, t); stepCouncil(dt, t);
  if (chat) { const w = chat.who, wp = w.kind === 'council' ? w.g.position : w.kind === 'cast' ? w.pos : w.rig.root.position; if (w.body !== P.body || Math.hypot(P.p.x - wp.x, P.p.z - wp.z) > 4.5) endChat(); }
  carryHeld(t);
  if (inRoom && !holding && !sleeping) { const n = furnitureNear(); if (n && n !== lastFurnHint) toast(`${isTouch ? 'Tap' : 'Press'} E to float the ${FURN[n.t].name.toLowerCase()}${n.t === 'bed' ? (isTouch ? ', or Zz to sleep in it' : ', or Z to sleep in it') : ''}`, 2.4); lastFurnHint = n; } else if (!inRoom) lastFurnHint = null;
  if (!chat && !driving && !riding && playing && !travel && !inRoom) { const w = chatNear(); if (w && w !== lastChatHint) toast(`${isTouch ? 'Tap E' : 'Press E'} to chat with ${(w.role || w.f.role).replace(/^A /, 'a ').replace(/^The /, 'the ')}`, 2.6); lastChatHint = w; }
  if (MS_ORB && MS_ORB.getWorldPosition(tmpO).distanceTo(camera.position) < 140) {
    MS_SPIN.forEach(o => { o.rotation.y += dt * .35; o.children[1].rotation.y -= dt * .6; });
    MS_ORB.position.y = 2.3 + Math.sin(t * 1.3) * .35; MS_ORB.rotation.y += dt * .5;
  }
  if (ACADEMY && ACADEMY.armillary.getWorldPosition(tmpO).distanceTo(camera.position) < 120) {
    ACADEMY_SPIN.forEach((o, i) => { o.rotation.y += dt * (.25 + (i % 3) * .1); });
    ACADEMY.armillary.rotation.y += dt * .3; ACADEMY.armillary.children[0].rotation.z += dt * .4;
    ACADEMY.labFloat.forEach(f => { f.o.position.y = f.y + .25 + Math.sin(t * f.k + f.ph) * .3; if (f.spin) { f.o.rotation.x += dt * f.spin * .4; f.o.rotation.y += dt * f.spin; } else f.o.rotation.z = Math.sin(t * f.k * .7 + f.ph) * .25; });
  }
  const w = (driving ? 'Driving ' + driving.K.name.slice(4) + ' · ' : riding ? 'Riding ' + riding.K.name.slice(4) + ' · next stop: ' + nextStop(riding).name + ' · ' : '') + where(); if (w !== lastWhere) { lastWhere = w; $('where').textContent = w; }
  drawMap();
}
function frame() {
  if (inGame) { clock.getDelta(); requestAnimationFrame(frame); return; }   // the town holds still while a game is on
  const dt = Math.min(clock.getDelta(), 1 / 20), t = clock.elapsedTime;
  step(dt, t);
  if (window.__cam) { const [x, y, z, tx, ty, tz] = window.__cam; camera.position.set(x, y, z); camera.up.set(0, 1, 0); camera.lookAt(tx, ty, tz); }   // a fixed camera, for tests and screenshots
  renderer.render(scene, camera); requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- every plant made real
// The town's trees are real, but the older plants (the round shrubs in planters, the box hedges, the cone cypresses
// and the blobs of flowers in the house's garden, the Academy and the mansion) were plain green shapes. Each of them is
// kept as the dark, shady middle of the plant, and covered all over with sprays of leaves (or flowers), like the trees.
const FOLIAGE = new Map([   // material → [card texture, card size in metres, tint, the colour its middle turns]
  [LEAFY, ['box', .34, [.95, 1, .88], 0x2c4825]],
  [ACAD_MT.leaf, ['spray', .34, [.95, 1, .88], 0x2c4825]], [ACAD_MT.leaf2, ['spray', .3, [1.08, 1.1, .9], 0x35552b]], [ACAD_MT.ivy, ['spray', .2, [.85, .95, .8], 0x2a4323]],
  [VILLA_MT.leaf, ['spray', .36, [.95, 1, .88], 0x2c4825]], [VILLA_MT.leaf2, ['box', .3, [1.05, 1.08, .92], 0x35552b]],
  [VILLA_MT.hedge, ['box', .42, [.8, .9, .76], 0x1f3a1c]], [VILLA_MT.cypress, ['spray', .44, [.62, .74, .62], 0x1c331a]],
  [VILLA_MT.blossom, ['bloom', .32, [1, .74, .84], 0x7a4f5a]], [VILLA_MT.bloom, ['bloom', .2, [1, 1, .98], null]],
]);
const foliageMats = {};
function foliageMat(tex) {
  return foliageMats[tex] ||= new THREE.MeshStandardMaterial({ map: TREE_T[tex], alphaTest: .5, side: THREE.DoubleSide, vertexColors: true, roughness: .8 });
}
FOLIAGE.forEach(([, , , core], m) => { if (core === null) m.visible = false; else { m.color.set(core).multiplyScalar(1.6); m.map = T.leaf; m.roughness = 1; m.metalness = 0; m.needsUpdate = true; } });
function foliate(root, skip = []) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), mm = new THREE.Matrix4(), skipSet = new Set(skip), r = rng(4242);
  const out = {}, A = new V3(), B = new V3(), C = new V3(), n = new V3(), p = new V3(), e1 = new V3(), e2 = new V3(), upv = new V3(0, 1, 0);
  (function walk(o, shown) {
    if (skipSet.has(o)) return;
    shown = shown && o.visible;
    if (o.isMesh && shown && !o.isInstancedMesh && (o.layers.mask & 1) && FOLIAGE.has(o.material)) {
      const [tex, size, tint] = FOLIAGE.get(o.material), g = o.geometry, pos = g.attributes.position, idx = g.index;
      const T_ = out[tex] ||= { P: [], N: [], UV: [], C: [], I: [] };
      mm.multiplyMatrices(inv, o.matrixWorld);
      const dens = 4.4 / (size * size), tris = idx ? idx.count / 3 : pos.count / 3;
      for (let t = 0; t < tris; t++) {
        const ia = idx ? idx.getX(t * 3) : t * 3, ib = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, ic = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
        A.fromBufferAttribute(pos, ia).applyMatrix4(mm); B.fromBufferAttribute(pos, ib).applyMatrix4(mm); C.fromBufferAttribute(pos, ic).applyMatrix4(mm);
        e1.subVectors(B, A); e2.subVectors(C, A); n.crossVectors(e1, e2); const area = n.length() / 2; if (area < 1e-6) continue; n.normalize();
        if (n.y < -.6) continue;   // underneath, where nobody looks
        let k = area * dens; k = Math.floor(k) + (r() < k % 1 ? 1 : 0);
        for (let i = 0; i < k; i++) {
          let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
          p.copy(A).addScaledVector(e1, u).addScaledVector(e2, v);
          const hs = size * (.7 + r() * .6) / 2;
          p.addScaledVector(n, hs * .35);
          const nr = n.clone().add(new V3(r() - .5, r() - .5, r() - .5).multiplyScalar(1.4)).normalize();
          const ta = new V3().crossVectors(nr, Math.abs(nr.y) > .9 ? new V3(1, 0, 0) : upv).normalize(), tb = new V3().crossVectors(nr, ta);
          const a = r() * TAU, ca = Math.cos(a), sa = Math.sin(a);
          const tt = ta.clone().multiplyScalar(ca).addScaledVector(tb, sa).multiplyScalar(hs), bb = ta.clone().multiplyScalar(-sa).addScaledVector(tb, ca).multiplyScalar(hs);
          const ln = n.clone().lerp(upv, .3).normalize();   // lit as part of a rounded plant, not as a flat card
          const lit = .62 + (n.y * .5 + .5) * .38 + (r() - .5) * .14, base = T_.P.length / 3;
          [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]].forEach(([x, y, s0, t0]) => {
            T_.P.push(p.x + tt.x * x + bb.x * y, p.y + tt.y * x + bb.y * y, p.z + tt.z * x + bb.z * y); T_.N.push(ln.x, ln.y, ln.z); T_.UV.push(s0, t0);
            T_.C.push(lit * tint[0], lit * tint[1], lit * tint[2]);
          });
          T_.I.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
      }
    }
    o.children.forEach(c => walk(c, shown));
  })(root, true);
  let cards = 0;
  Object.entries(out).forEach(([tex, d]) => {
    if (!d.I.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(d.P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(d.N, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(d.UV, 2)); geo.setAttribute('color', new THREE.Float32BufferAttribute(d.C, 3)); geo.setIndex(d.I);
    const mesh = new THREE.Mesh(geo, foliageMat(tex)); mesh.castShadow = true; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; root.add(mesh);
    cards += d.I.length / 6;
  });
  return cards;
}
{ let cards = 0; MOVERS.forEach(m => { cards += foliate(m.g); }); bodies.forEach(b => { cards += foliate(b.group, MOVERS.map(m => m.g)); }); if (params.has('debug')) console.log('foliage cards', cards); }

await stage(.96, 'Switching on the lights…');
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
  // places in town: ?at=academy, arcade or beach
  const SPOTS = { academy: bigDest('high', 20, 0, -24, 0), arcade: { body: town, x: 14, y: .13, z: 48, yaw: Math.PI }, beach: { body: town, x: -48, y: -10.5, z: 140, yaw: Math.PI / 2 } };
  if (SPOTS[at]) { const s = SPOTS[at]; P.body = s.body; P.p.set(s.x, s.y, s.z); P.yaw = P.face = s.yaw; dispQ.copy(bodyQ(s.body)); }
}
// the two modes: Creator shows only Your World (the town is still there, out of sight, but you never see it);
// Adventure never shows Your World
if (CREATOR) {
  const keep = new Set([sky, hemi, sun, sun.target, playerFrame, YOURS.group, camera]);
  scene.children.forEach(o => { if (!keep.has(o) && !o.isLight) o.visible = false; });
  P.body = YOURS; P.p.set(YOURS.spawn.x, 0, YOURS.spawn.z); P.yaw = P.face = YOURS.spawn.yaw; dispQ.copy(bodyQ(YOURS));
  document.body.classList.add('creator'); mapOn = false;
} else YOURS.group.visible = false;
$('btnSwitch').firstChild.textContent = CREATOR ? 'Adventure ' : 'Creator ';
$('btnSwitch').addEventListener('click', () => { persist(); location.search = CREATOR ? '?play' : '?play&mode=creator'; });
function begin() {
  playing = true; document.body.classList.add('playing'); $('intro').hidden = true; canvas.focus?.();
  const game = PORTALS.find(Pt => Pt.game === params.get('game'));
  if (params.has('room')) enterRoom();
  else if (game) playGame(game);
  else if (params.get('drive')) { const c = cars.find(c => c.id === params.get('drive')); if (c) { P.body = c.body; P.p.copy(c.p); enterCar(c); } }   // ?game=skyline, tube, orbit, skyfall or cube opens that game straight away
  else if (CREATOR) { setBuilder(true); toast(`Creator mode: this is Your World, upside down and all yours. Pick a piece and ${isTouch ? 'tap' : 'click'} where it goes; N to walk round it`, 6); }
  else toast("You're outside Arduan's house. Walk in the front door (his room is upstairs), T floats you anywhere, B moves his house", 5.5);
}
$('go').addEventListener('click', begin);
// get the graphics card ready for every material before the first picture (the bar keeps creeping meanwhile)
LOAD.creep?.(.99);
try { await renderer.compileAsync(scene, camera); } catch (e) {}
frame();
$('loading').hidden = true; $('go').hidden = false;
// the title screen: once the world is built, "Step into the city" (or any key) takes you to the character picker
{ const title = $('title');
  const open = () => { if (title.hidden) return; title.hidden = true; removeEventListener('keydown', key); $('go').focus?.(); };
  const key = e => { if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key !== 'Tab') { e.preventDefault(); open(); } };
  LOAD.set(1, 'Ready'); $('titleLoad').hidden = true; $('titleGo').hidden = false; $('titleCreator').hidden = false;
  $('titleGo').addEventListener('click', () => CREATOR ? (location.search = '') : open()); $('titleCreator').addEventListener('click', () => CREATOR ? open() : (location.search = '?mode=creator')); addEventListener('keydown', key);
  if (params.has('play')) title.hidden = true; }
if (params.has('play')) begin();
window.GravityTown = { buildClick, buildHover, setBuilder, get built() { return built; }, shareCode, loadCode, roofPlot, autoFloat, folk, watchers, act, press, get chat() { return chat; }, ride, hopOff, takeWheel, get riding() { return riding; }, toggleCarFlight, flipRoom, cars, enterCar, exitCar, get driving() { return driving; }, PORTALS, playGame, MOVERS, flyMover, get flight() { return flight; }, get inGame() { return inGame; }, renderer, P, bodies, plots, furniture, floatTo, moveHouseTo, enterRoom, leaveRoom, setFace, villaToBody, roomFaceOf, get homePlot() { return homePlot; }, get inRoom() { return inRoom; }, get travel() { return travel; } };
