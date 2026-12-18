// Gravity Thief · the cast in 3D, shared by the races (race3d.js), the Gravity Arcade (arcade3d.js) and the town (town3d.js).
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (dt, k) => 1 - Math.exp(-dt * k);

// ---------------------------------------------------------------- the cast, in 3D
const LOOKS = {
  arduan:  { name: 'Arduan',  tag: '#7fd3ff', skin: 0xe2b38c, hair: 0xb48a52, top: 0x3d4a35, pants: 0x222428, shoes: 0x141518, shades: true },
  lucio:   { name: 'Lucio',   tag: '#9cf29c', skin: 0xd6a27a, hair: 0x26180f, top: 0x23272d, pants: 0x1b1c20, shoes: 0x111111, sole: 0xf2f2f2, cap: 0x17191d },
  day:     { name: 'Day',     tag: '#ffd36b', skin: 0xe4b48c, hair: 0x6b4128, top: 0xece6dc, inner: 0x2a2a2a, pants: 0xe8e1d5, shoes: 0xf4f4f4, sole: 0x2a2a2a, big: true },
  lilith:  { name: 'Lilith',  tag: '#ff8fd0', skin: 0xeac2a0, hair: 0x5a3420, top: 0xe8cf72, pants: 0xe6e0d6, shoes: 0xf4f4f4, longHair: true, size: .91 },   // size: a head shorter than Arduan
  mom:     { name: 'Mom',     tag: '#ff9fc4', skin: 0xe8bf9c, hair: 0x9a6a42, top: 0xddd2bf, inner: 0x9fb2b0, pants: 0xeee4d4, shoes: 0xeee4d4 },
  brayden: { name: 'Brayden', tag: '#b48cff', skin: 0xe2b292, hair: 0x6b4128, top: 0xc8201c, inner: 0x9ab4d0, pants: 0x2d2e33, shoes: 0x151515, sole: 0xf0f0f0 },
  brennan: { name: 'Brennan', tag: '#ffa36b', skin: 0xdcae88, hair: 0x3a2418, top: 0x9c958d, inner: 0xe8e2d8, pants: 0xd6cbbd, shoes: 0x7a7a7a },
  cat:     { name: 'Cat',     tag: '#ffffff', cat: true },
  thief:   { name: 'Gravity Thief', tag: '#c9a7ff', skin: 0xcdbfff, hair: 0xf0eaff, top: 0x2a1257, inner: 0xb48cff, pants: 0x150a2e, shoes: 0x0a0612, glow: 0x7a3cff },
};
const CAST = ['arduan', 'lucio', 'day', 'lilith', 'brayden', 'brennan', 'cat'];

function M(color, o = {}) { return new THREE.MeshStandardMaterial({ color, roughness: .6, metalness: .05, ...o }); }
const capsule = (r, len, m) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 12), m);
function joint(parent, x, y, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

function makeHuman(L) {
  const root = new THREE.Group(), pivot = joint(root, 0, 1.0);
  if (L.size) root.scale.setScalar(L.size);
  const glow = L.glow ? { emissive: L.glow, emissiveIntensity: .45 } : {};
  const skin = M(L.skin, glow), top = M(L.top, { roughness: .45, ...glow }), pants = M(L.pants, glow), shoe = M(L.shoes, { roughness: .35 }), hair = M(L.hair, { roughness: .85, ...glow });
  const hips = joint(pivot, 0, 0), torso = joint(hips, 0, 0);
  const chest = capsule(.19, .34, top); chest.position.y = .37; chest.scale.set(1.2, 1, .78); torso.add(chest);
  if (L.inner) { const v = new THREE.Mesh(new THREE.BoxGeometry(.13, .3, .04), M(L.inner, glow)); v.position.set(0, .41, -.145); torso.add(v); }
  const pelvis = capsule(.16, .06, pants); pelvis.position.y = .04; pelvis.scale.set(1.25, 1, .85); hips.add(pelvis);
  const neck = joint(torso, 0, .7);
  const n = capsule(.06, .06, skin); n.position.y = .02; neck.add(n);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.145, 24, 18), skin); head.position.y = .17; head.scale.set(.92, 1.08, 1); neck.add(head);
  const hc = new THREE.Mesh(new THREE.SphereGeometry(.158, 24, 12, 0, TAU, 0, Math.PI * .56), L.cap ? M(L.cap) : hair);
  hc.position.set(0, .19, .015); hc.rotation.x = .28; hc.scale.set(L.big ? 1.12 : .97, L.big ? 1.15 : 1.05, 1.08); neck.add(hc);
  if (L.cap) { const brim = new THREE.Mesh(new THREE.BoxGeometry(.2, .025, .14), M(L.cap)); brim.position.set(0, .25, -.17); brim.rotation.x = -.12; neck.add(brim); }
  if (L.longHair) { const lh = capsule(.12, .36, hair); lh.position.set(0, -.04, .09); lh.scale.set(1.35, 1, .7); neck.add(lh); }
  if (L.shades) { const s = new THREE.Mesh(new THREE.BoxGeometry(.25, .05, .05), M(0x08080a, { metalness: .9, roughness: .15 })); s.position.set(0, .19, -.125); neck.add(s); }
  else { const eyeM = L.glow ? new THREE.MeshBasicMaterial({ color: 0xd9b8ff }) : M(0x1a1410); [-1, 1].forEach(sd => { const e = new THREE.Mesh(new THREE.SphereGeometry(.02, 8, 6), eyeM); e.position.set(sd * .052, .19, -.137); neck.add(e); }); }
  const arm = sd => {
    const sh = joint(torso, sd * .27, .58); const u = capsule(.062, .22, top); u.position.y = -.15; sh.add(u);
    const el = joint(sh, 0, -.31); const f = capsule(.054, .19, top); f.position.y = -.13; el.add(f);
    const h = new THREE.Mesh(new THREE.SphereGeometry(.058, 12, 10), skin); h.position.y = -.29; el.add(h); return [sh, el];
  };
  const leg = sd => {
    const hp = joint(hips, sd * .11, -.02); const th = capsule(.083, .3, pants); th.position.y = -.22; hp.add(th);
    const kn = joint(hp, 0, -.45); const sh = capsule(.07, .3, pants); sh.position.y = -.2; kn.add(sh);
    const ft = new THREE.Mesh(new THREE.BoxGeometry(.12, .09, .27), shoe); ft.position.set(0, -.46, -.05); kn.add(ft);
    if (L.sole) { const so = new THREE.Mesh(new THREE.BoxGeometry(.125, .03, .28), M(L.sole)); so.position.set(0, -.505, -.05); kn.add(so); }
    return [hp, kn];
  };
  const [armL, elL] = arm(-1), [armR, elR] = arm(1), [legL, knL] = leg(-1), [legR, knR] = leg(1);
  return { kind: 'human', root, pivot, hips, torso, neck, armL, armR, elL, elR, legL, legR, knL, knR };
}
function makeCat() {
  const root = new THREE.Group(), pivot = joint(root, 0, .42), body = joint(pivot, 0, 0);
  const fur = M(0x1b1b20, { roughness: .9 }), white = M(0xf0f0f0, { roughness: .9 });
  const torso = capsule(.17, .42, fur); torso.rotation.x = Math.PI / 2; body.add(torso);
  const belly = capsule(.12, .28, white); belly.rotation.x = Math.PI / 2; belly.position.set(0, -.06, -.1); body.add(belly);
  const neck = joint(body, 0, .14, -.33);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.15, 20, 16), fur); head.position.set(0, .07, -.06); neck.add(head);
  const muz = new THREE.Mesh(new THREE.SphereGeometry(.075, 14, 10), white); muz.position.set(0, .02, -.18); neck.add(muz);
  [-1, 1].forEach(sd => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(.06, .13, 4), fur); ear.position.set(sd * .08, .22, -.05); neck.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 6), new THREE.MeshBasicMaterial({ color: 0xb8ff6a })); eye.position.set(sd * .058, .1, -.185); neck.add(eye);
  });
  const legs = [[-1, -.2], [1, -.2], [-1, .22], [1, .22]].map(([sd, z]) => {
    const j = joint(body, sd * .09, -.08, z); const l = capsule(.045, .24, fur); l.position.y = -.16; j.add(l);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), white); paw.position.y = -.32; j.add(paw); return j;
  });
  const tail = joint(body, 0, .08, .36); let tp = tail; const segs = [];
  for (let i = 0; i < 4; i++) { const s = capsule(.035, .12, fur); s.position.y = .08; tp.add(s); const nx = joint(tp, 0, .16); segs.push(tp); tp = nx; }
  tail.rotation.x = .9;
  return { kind: 'cat', root, pivot, body, neck, legs, tail: segs };
}
const makeRig = k => LOOKS[k].cat ? makeCat() : makeHuman(LOOKS[k]);

// pose blending: run, air, tuck (flips), stumble, idle, win
function pose(R, mode, phase, speed, dt, t) {
  const k = damp(dt, 18), set = (o, ax, v) => { o.rotation[ax] += (v - o.rotation[ax]) * k; };
  const a = clamp(speed / 22, .3, 1.15), s = Math.sin(phase), c = Math.cos(phase);
  if (R.kind === 'cat') {
    let f = [0, 0, 0, 0], pitch = 0, bob = 0, tail = .5;
    if (mode === 'run') { f = [s * .9 * a, Math.sin(phase + .5) * .9 * a, -s * .9 * a, -Math.sin(phase + .5) * .9 * a]; pitch = c * .12 * a; bob = Math.abs(s) * .05; tail = .3 + s * .2; }
    else if (mode === 'air' || mode === 'win') { f = [1, 1, -1, -1]; tail = .2; }
    else if (mode === 'tuck') { f = [1.6, 1.6, -1.6, -1.6]; pitch = .3; tail = 1.4; }
    else if (mode === 'stumble') { const w = Math.sin(t * 22); f = [w, -w, w, -w]; pitch = w * .2; }
    else { tail = .6 + Math.sin(t * 2) * .2; }
    R.legs.forEach((l, i) => set(l, 'x', f[i])); set(R.body, 'x', pitch); R.body.position.y += (bob - R.body.position.y) * k;
    R.tail.forEach((sg, i) => set(sg, 'x', i ? tail * .35 : tail + .5)); set(R.tail[0], 'z', Math.sin(t * 3) * .3);
    return;
  }
  let legL = 0, legR = 0, knL = -.05, knR = -.05, armL = 0, armR = 0, elL = .3, elR = .3, armLz = -.12, armRz = .12, lean = 0, bob = 0, twist = 0;
  if (mode === 'run') {
    legL = s * 1.05 * a; legR = -s * 1.05 * a;
    knL = -(.25 + 1.5 * Math.max(0, c)) * a; knR = -(.25 + 1.5 * Math.max(0, -c)) * a;
    armL = -s * .95 * a; armR = s * .95 * a; elL = elR = 1.35;
    lean = -.2 - .14 * a; bob = Math.abs(c) * .07 * a; twist = s * .18 * a;
  } else if (mode === 'air') { legL = .75; knL = -.5; legR = -.45; knR = -1.15; armL = -.4; armR = .3; armLz = -1.15; armRz = 1.15; elL = elR = .5; lean = -.1; }
  else if (mode === 'tuck') { legL = legR = 1.8; knL = knR = -2.3; armL = armR = 1.1; elL = elR = 1.6; lean = .4; }
  else if (mode === 'stumble') { const w = Math.sin(t * 22); legL = .4 + w * .3; legR = -.3; knL = -.8; knR = -.6; armL = -2.2 + w * .6; armR = -2 - w * .6; armLz = -.6; armRz = .6; lean = .35 + w * .1; }
  else if (mode === 'win') { armL = armR = -2.9; armLz = -.35; armRz = .35; elL = elR = .2; bob = Math.abs(Math.sin(t * 7)) * .12; }
  else { armLz = -.14; armRz = .14; elL = elR = .25; bob = Math.sin(t * 2) * .01; }
  set(R.legL, 'x', legL); set(R.legR, 'x', legR); set(R.knL, 'x', knL); set(R.knR, 'x', knR);
  set(R.armL, 'x', armL); set(R.armR, 'x', armR); set(R.armL, 'z', armLz); set(R.armR, 'z', armRz);
  set(R.elL, 'x', elL); set(R.elR, 'x', elR); set(R.torso, 'x', lean); set(R.torso, 'y', twist);
  R.hips.position.y += (bob - R.hips.position.y) * k;
}

// ---------------------------------------------------------------- textures drawn on canvases
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  if (repeat) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; }
  return tex;
}
function nameTag(text, color) {
  const tex = canvasTex(256, 64, (g) => {
    g.font = '700 30px Fredoka, sans-serif'; const w = Math.min(250, g.measureText(text).width + 34);
    g.fillStyle = 'rgba(12,8,30,.72)'; g.beginPath(); g.roundRect(128 - w / 2, 10, w, 44, 22); g.fill();
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 33);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false }));
  s.scale.set(2.2, .55, 1); s.renderOrder = 10; return s;
}

export { LOOKS, CAST, M, capsule, joint, makeHuman, makeCat, makeRig, pose, canvasTex, nameTag };
