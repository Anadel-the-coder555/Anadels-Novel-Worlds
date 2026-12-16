// Arduan from every side: a small 3D lawn where his photo cut-out walks while you circle him,
// and his three walk sheets looping side by side.
import * as THREE from 'three';
import { SpriteBody, ARDUAN_SHEETS, viewOf } from './sprite3d.js';

const TAU = Math.PI * 2;
const $ = id => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- the 3D lawn
const canvas = $('view'), stage = $('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9d1f0); scene.fog = new THREE.Fog(0xa9d1f0, 30, 90);
const camera = new THREE.PerspectiveCamera(38, 16 / 9, .1, 200);
scene.add(new THREE.HemisphereLight(0xdcebff, 0x7d8f5f, 1.6));
const sun = new THREE.DirectionalLight(0xfff1dc, 2.4); sun.position.set(-6, 12, 8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); scene.add(sun);
const lawn = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.MeshStandardMaterial({ color: 0x77a356, roughness: 1 }));
lawn.rotation.x = -Math.PI / 2; lawn.receiveShadow = true; scene.add(lawn);
const path = new THREE.Mesh(new THREE.RingGeometry(2.1, 2.9, 64), new THREE.MeshStandardMaterial({ color: 0xcdc6b8, roughness: .9 }));
path.rotation.x = -Math.PI / 2; path.position.y = .01; path.receiveShadow = true; scene.add(path);
// a few markers so you can tell which way you're looking
[[0, -9, 0x8fb4c9], [9, 0, 0xf2c14e], [0, 9, 0xe86f68], [-9, 0, 0x9d7ed6]].forEach(([x, z, c]) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), new THREE.MeshStandardMaterial({ color: c })); m.position.set(x, .6, z); m.castShadow = true; scene.add(m);
});
const arduan = new SpriteBody(scene, ARDUAN_SHEETS);

const S = { move: 'circle', spin: false, speed: 1 };
const me = { p: new THREE.Vector3(2.5, 0, 0), face: 0, a: 0 };
let camYaw = 0, camPitch = .12, t = 0, last = performance.now();
const CAM_D = 4.6;
function resize() { const r = stage.getBoundingClientRect(); renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(stage); resize();

// drag to circle him
let drag = null;
stage.addEventListener('pointerdown', e => { drag = e.clientX; stage.setPointerCapture(e.pointerId); setSpin(false); });
stage.addEventListener('pointermove', e => { if (drag === null) return; camYaw -= (e.clientX - drag) * .008; drag = e.clientX; });
['pointerup', 'pointercancel'].forEach(ev => stage.addEventListener(ev, () => { drag = null; }));

// buttons
document.querySelectorAll('[data-move]').forEach(b => b.addEventListener('click', () => {
  S.move = b.dataset.move; document.querySelectorAll('[data-move]').forEach(o => o.setAttribute('aria-pressed', o === b));
}));
// put the camera on the side asked for: in front of his face, at his right side, or behind him
document.querySelectorAll('[data-cam]').forEach(b => b.addEventListener('click', () => {
  setSpin(false);
  const off = { front: 0, side: -Math.PI / 2, back: Math.PI }[b.dataset.cam];
  camYaw = me.face + off;   // camera sits along this direction from him
}));
function setSpin(on) { S.spin = on; $('spin').setAttribute('aria-pressed', on); }
$('spin').addEventListener('click', () => setSpin(!S.spin));
$('speed').addEventListener('input', e => { S.speed = +e.target.value; });

const NAMES = { front: 'front sheet', back: 'back sheet', side: 'side sheet' };
function frame3d(dt) {
  const v = S.move === 'stand' ? 0 : 1.4 * S.speed;
  if (S.move === 'circle') {
    me.a += v * dt / 2.5;                                  // along a circle of radius 2.5
    me.p.set(Math.cos(me.a) * 2.5, 0, Math.sin(me.a) * 2.5);
    me.face = Math.atan2(Math.sin(me.a), -Math.cos(me.a)); // facing along the circle
  }
  if (S.spin) camYaw += dt * .5;
  // the camera stays put while he walks his circle, looking at him from the direction camYaw (relative to the world)
  const cx = me.p.x - Math.sin(camYaw) * CAM_D * Math.cos(camPitch), cz = me.p.z - Math.cos(camYaw) * CAM_D * Math.cos(camPitch);
  camera.position.set(cx, .9 + Math.sin(camPitch) * CAM_D, cz); camera.lookAt(me.p.x, .95, me.p.z);
  const shown = arduan.update({ pos: me.p, face: me.face, camera, speed: v, dt });
  if (shown) { const { rel } = viewOf(me.face, me.p, camera.position); $('now').textContent = `Showing his ${NAMES[shown.view]}${shown.view === 'side' ? (shown.flip ? ', mirrored' : '') : ''} · frame ${shown.frame + 1} · you're ${Math.round(Math.abs(rel) * 180 / Math.PI)}° round from his face`; }
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- the three sheets, side by side
const flat = {};
Object.entries(ARDUAN_SHEETS).forEach(([view, sh]) => { const img = new Image(); img.src = sh.src; flat[view] = { sh, img, cv: $('cv-' + view), lb: $('lb-' + view) }; });
let paused = reduceMotion, step = 0, acc = 0;
$('pause').setAttribute('aria-pressed', paused); $('pause').textContent = paused ? 'Play' : 'Pause';
$('pause').addEventListener('click', () => { paused = !paused; $('pause').setAttribute('aria-pressed', paused); $('pause').textContent = paused ? 'Play' : 'Pause'; });
$('prev').addEventListener('click', () => { paused = true; $('pause').setAttribute('aria-pressed', true); $('pause').textContent = 'Play'; step--; drawSheets(); });
$('next').addEventListener('click', () => { paused = true; $('pause').setAttribute('aria-pressed', true); $('pause').textContent = 'Play'; step++; drawSheets(); });
function drawSheets() {
  Object.values(flat).forEach(({ sh, img, cv, lb }) => {
    if (!img.complete || !img.naturalWidth) return;
    const n = sh.walk.length, i = ((step % n) + n) % n, f = sh.walk[i], g = cv.getContext('2d');
    g.clearRect(0, 0, cv.width, cv.height); g.drawImage(img, f * sh.fw, 0, sh.fw, sh.fh, 0, 0, cv.width, cv.height);
    lb.textContent = `step ${i + 1} of ${n} · sheet frame ${f + 1}`;
  });
}

function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
  frame3d(reduceMotion && S.move !== 'stand' ? dt * .5 : dt);
  if (!paused) { acc += dt * S.speed; if (acc > .12) { acc = 0; step++; } }
  drawSheets();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.ArduanDemo = { S, me, get camYaw() { return camYaw; }, set camYaw(v) { camYaw = v; } };
