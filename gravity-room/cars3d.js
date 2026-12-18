// Gravity Thief · the futuristic cars of the town, the ones you can climb into and drive (town3d.js does the driving).
// Each car is built from its side profile: the outline of the body, wheel arches and all, is pushed out across the
// car's width, then narrowed towards the nose and the tail and in towards the roof, so it rounds off like a real car.
// The glass cabin is a second, narrower profile on top. Paint is clear-coated, so it shines in the town's light.
//
// Four kinds:
//   aurora  the Aurora, a pearl-white electric coupé with a gold light bar across its nose and tail
//   vega    the Vega GT, a low gold-and-black hypercar (the racing team's road car)
//   terra   the Terra, a tall sage-green crossover with room for everyone
//   halo    the Halo, a hover car: no wheels, four glowing lift rings underneath. It can climb into the sky.
//   van     the Glider, a futuristic minivan: tall, all glass down its sides, room for six
//   bus     the Skybus, a long white town bus with a glass roof line
//
// Every one of them is a flying car too (setFlight): the wheels fold down flat under the body, rings of light
// glow round them, and it lifts off. Fold them back up and it's a car on the road again.
//
// In a car's own coordinates the nose points to -z (the way the characters face), y is up, the ground is y 0.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// what each kind is: its size, its side profile, how it drives
export const CAR_KINDS = {
  aurora: { name: 'the Aurora', L: 4.7, W: 1.96, wheelR: .36, wheelX: [-1.45, 1.42], clear: .2, paint: 0xf2f1ec, accent: 0xffcf7a, trim: 0x1d2228,
    top: [[2.35, .62], [2.05, .78], [1.2, .9], [.4, .94], [-1.2, .96], [-2.1, .92], [-2.35, .8]],   // the body: nose to tail, along its top
    glass: [[1.05, .9], [.35, 1.3], [-.35, 1.4], [-1.25, 1.32], [-2.0, .96]], glassW: .86,   // the cabin, nose to tail, over the belt
    max: 34, boost: 50, accel: 13, turn: 1.9, seat: [-.38, .42, .05] },
  vega: { name: 'the Vega GT', L: 4.6, W: 2.06, wheelR: .37, wheelX: [-1.5, 1.38], clear: .14, paint: 0xd9ad52, accent: 0x7fe6ff, trim: 0x111316, metal: .85,
    top: [[2.3, .42], [1.9, .62], [1.1, .76], [.2, .84], [-1.2, .9], [-1.9, .9], [-2.3, .78]],
    glass: [[.95, .8], [.2, 1.16], [-.6, 1.24], [-1.5, .94]], glassW: .8,
    max: 44, boost: 66, accel: 19, turn: 2.0, seat: [-.36, .36, .15], spoiler: true },
  terra: { name: 'the Terra', L: 4.9, W: 2.06, wheelR: .42, wheelX: [-1.5, 1.5], clear: .27, paint: 0x8fa58a, accent: 0xbff3ff, trim: 0x2a2f2c,
    top: [[2.45, .78], [2.15, 1.0], [1.4, 1.1], [.6, 1.12], [-1.5, 1.14], [-2.3, 1.1], [-2.45, .95]],
    glass: [[1.3, 1.08], [.6, 1.6], [-.2, 1.7], [-1.9, 1.66], [-2.3, 1.14]], glassW: .9,
    max: 30, boost: 44, accel: 11, turn: 1.75, seat: [-.4, .58, .05], rails: true },
  halo: { name: 'the Halo', L: 4.3, W: 2.0, wheelR: 0, wheelX: [], clear: .36, paint: 0x1f3a5f, accent: 0x8ff5ff, trim: 0xe9eef4,
    top: [[2.15, .72], [1.8, .9], [1.0, 1.0], [.2, 1.02], [-1.2, 1.02], [-1.95, .94], [-2.15, .78]],
    glass: [[1.25, .98], [.5, 1.46], [-.3, 1.56], [-1.2, 1.44], [-1.75, 1.0]], glassW: .84,
    max: 38, boost: 58, accel: 14, turn: 2.1, seat: [-.36, .54, .05], hover: true },
  van: { name: 'the Glider van', L: 5.3, W: 2.12, wheelR: .42, wheelX: [-1.8, 1.75], clear: .3, paint: 0xe9eef2, accent: 0x9ff0d8, trim: 0x22282e,
    top: [[2.65, .82], [2.45, 1.08], [1.9, 1.22], [.6, 1.26], [-1.8, 1.28], [-2.65, 1.12]],
    glass: [[1.95, 1.2], [1.2, 2.0], [.2, 2.12], [-1.6, 2.14], [-2.55, 1.24]], glassW: .95, roof: true,
    max: 30, boost: 42, accel: 10, turn: 1.6, seat: [-.45, .62, -.95], ride: [.45, .62, .55], big: true },
  bus: { name: 'the Skybus', L: 10.4, W: 2.6, wheelR: .5, wheelX: [-3.55, 3.4], clear: .36, paint: 0xf4f4f2, accent: 0x8ff5ff, trim: 0x1d2228,
    top: [[5.2, 1.0], [5.0, 1.28], [4.2, 1.36], [0, 1.38], [-4.4, 1.38], [-5.2, 1.22]],
    glass: [[5.0, 1.3], [4.8, 2.7], [2.5, 2.92], [-2.5, 2.94], [-4.8, 2.82], [-5.1, 1.3]], glassW: .97, roof: true,
    max: 22, boost: 30, accel: 7, turn: 1.15, seat: [-.72, .92, -3.95], ride: [.62, .92, .4], big: true },
};

const mats = new Map();
function once(key, make) { if (!mats.has(key)) mats.set(key, make()); return mats.get(key); }
const paintMat = (c, metal = .55) => once('paint' + c + metal, () => new THREE.MeshPhysicalMaterial({ color: c, metalness: metal, roughness: .32, clearcoat: 1, clearcoatRoughness: .06 }));
const trimMat = c => once('trim' + c, () => new THREE.MeshPhysicalMaterial({ color: c, metalness: .5, roughness: .35, clearcoat: .6, clearcoatRoughness: .1 }));
const GLASS = () => once('glass', () => new THREE.MeshPhysicalMaterial({ color: 0x15222e, metalness: .3, roughness: .04, clearcoat: 1, transparent: true, opacity: .52, depthWrite: false }));
const TYRE = () => once('tyre', () => new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: .86 }));
const RIM = () => once('rim', () => new THREE.MeshStandardMaterial({ color: 0xb4bcc6, metalness: .85, roughness: .22 }));
const UNDER = () => once('under', () => new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: .7 }));
// the lights glow in their own colour; brighter while someone's driving (see setLights)
const glowMat = c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .6, roughness: .2 });
const haloMat = c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

// a side profile (x along the car, nose at +x; y up), pushed out across width w, then rounded off in plan and section
function profileSolid(shape, w, L, o = {}) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth: w - .16, bevelEnabled: true, bevelThickness: .08, bevelSize: .07, bevelSegments: 4, curveSegments: 18, steps: 1 });
  geo.translate(0, 0, -(w - .16) / 2);
  const p = geo.attributes.position, half = L / 2;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i); let z = p.getZ(i);
    const t = Math.abs(x) / half;
    z *= 1 - (o.plan ?? .16) * Math.pow(Math.min(t, 1), 3.2);   // narrower at the nose and the tail
    z *= 1 - (o.tumble ?? .1) * smooth(o.y0 ?? .55, o.y1 ?? 1.2, y);   // and in towards the top
    p.setZ(i, z);
  }
  geo.rotateY(Math.PI / 2);   // the profile's +x (the nose) to -z
  geo.computeVertexNormals();
  return geo;
}
function bodyShape(K) {
  const L = K.L, h = L / 2, b = K.clear, s = new THREE.Shape(), ar = K.wheelR + .07;
  s.moveTo(-h + .25, b);
  K.wheelX.forEach(wx => { s.lineTo(wx - ar, b); s.lineTo(wx - ar, K.wheelR); s.absarc(wx, K.wheelR, ar, Math.PI, 0, true); s.lineTo(wx + ar, b); });
  s.lineTo(h - .3, b); s.quadraticCurveTo(h, b, h, b + .22);
  s.splineThru(K.top.map(([x, y]) => new THREE.Vector2(x, y)));
  s.quadraticCurveTo(-h, b, -h + .25, b);
  return s;
}
function glassShape(K) {
  const g = K.glass, s = new THREE.Shape(), y0 = Math.min(g[0][1], g[g.length - 1][1]) - .06;
  s.moveTo(g[0][0], y0); s.lineTo(g[0][0], g[0][1]);
  s.splineThru(g.slice(1).map(([x, y]) => new THREE.Vector2(x, y)));
  s.lineTo(g[g.length - 1][0], y0); s.lineTo(g[0][0], y0);
  return s;
}
const yTop = (K, x) => {   // the height of the body's top at x along the car
  const t = K.top; for (let i = 0; i < t.length - 1; i++) { const [x0, y0] = t[i], [x1, y1] = t[i + 1]; if (x <= x0 && x >= x1) return y0 + (y1 - y0) * (x0 - x) / (x0 - x1); }
  return t[0][1];
};

function wheel(K) {
  const g = new THREE.Group(), spin = new THREE.Group(); g.add(spin);
  const r = K.wheelR, w = .28;
  // the tyre: a lathe of a rounded section, so its shoulders are soft
  const pts = []; for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + i / 12 * Math.PI; pts.push(new THREE.Vector2(r - .06 + Math.cos(a) * .06, Math.sin(a) * w / 2)); }
  pts.unshift(new THREE.Vector2(r * .68, -w / 2)); pts.push(new THREE.Vector2(r * .68, w / 2));
  const tyre = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), TYRE()); tyre.rotation.z = Math.PI / 2; tyre.castShadow = true; spin.add(tyre);
  // the rim: a dark disc, five slim spokes and a ring of light
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r * .7, r * .7, w * .7, 28).rotateZ(Math.PI / 2), RIM()); spin.add(disc);
  for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(w * .76, r * 1.2, .05), RIM()); sp.rotation.x = i / 5 * TAU; spin.add(sp); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * .62, .018, 6, 36).rotateY(Math.PI / 2), glowMat(K.accent)); spin.add(ring);
  return { g, spin, ring };
}

// build one car. Returns its parts for town3d.js to drive: g (placed and turned in the town), body (tilts as it
// corners and brakes: tilt), wheels, lights, the seat where the driver sits, and the kind (its size and how it drives).
export function buildCar(kindName, color) {
  const K = { ...CAR_KINDS[kindName] }, g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const paint = paintMat(color ?? K.paint, K.metal), trim = trimMat(K.trim), lights = { head: [], tail: [], glow: [] };
  const shell = new THREE.Mesh(profileSolid(bodyShape(K), K.W, K.L, { plan: .17, tumble: .12, y0: .55, y1: 1.05 }), paint);
  shell.castShadow = true; shell.receiveShadow = true; body.add(shell);
  const glass = new THREE.Mesh(profileSolid(glassShape(K), K.W * K.glassW, K.L, { plan: .3, tumble: .26, y0: K.glass[0][1] - .1, y1: Math.max(...K.glass.map(p => p[1])) }), GLASS());
  glass.renderOrder = 2; body.add(glass);
  // a dark sill along each side, between the wheels, and a dark underside
  const sill = new THREE.Mesh(new THREE.BoxGeometry(.06, .14, K.L * .5), trim);
  [-1, 1].forEach(sd => { const s = sill.clone(); s.position.set(sd * (K.W / 2 - .07), K.clear + .1, .04); body.add(s); });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(K.W * .84, .08, K.L * .86), UNDER()); floor.position.y = K.clear + .04; body.add(floor);
  // the light bars: one right across the nose, one right across the tail, set into the body
  const nose = K.L / 2, ny = yTop(K, nose - .12) - .1, ty = yTop(K, -nose + .1) - .12;
  const head = new THREE.Mesh(new THREE.BoxGeometry(K.W * .82, .055, .06), glowMat(K.accent)); head.position.set(0, ny, -nose + .07); body.add(head); lights.head.push(head);
  [-1, 1].forEach(sd => { const eye = new THREE.Mesh(new THREE.BoxGeometry(.32, .085, .07), glowMat(0xffffff)); eye.position.set(sd * K.W * .33, ny - .02, -nose + .1); body.add(eye); lights.head.push(eye); });
  const tail = new THREE.Mesh(new THREE.BoxGeometry(K.W * .86, .07, .06), glowMat(0xff2a3a)); tail.position.set(0, ty, nose - .05); body.add(tail); lights.tail.push(tail);
  // a thin line of the accent colour along each flank, at the belt
  [-1, 1].forEach(sd => { const ln = new THREE.Mesh(new THREE.BoxGeometry(.02, .02, K.L * .62), glowMat(K.accent)); ln.position.set(sd * (K.W / 2 - .1), K.glass[0][1] - .16, .1); body.add(ln); lights.glow.push(ln); });
  if (K.spoiler) {   // the Vega's wing, on two black blades
    const wing = new THREE.Mesh(new THREE.BoxGeometry(K.W * .9, .05, .36), trim); wing.position.set(0, ty + .42, nose - .32); wing.rotation.x = -.08; wing.castShadow = true; body.add(wing);
    [-1, 1].forEach(sd => { const bl = new THREE.Mesh(new THREE.BoxGeometry(.04, .34, .22), trim); bl.position.set(sd * K.W * .3, ty + .24, nose - .32); body.add(bl); });
  }
  if (K.roof) {   // the van and the bus: a white roof over the glass, edged in light, and a lit sign over the windscreen
    const gy = Math.max(...K.glass.map(p => p[1])), len = Math.abs(K.glass[0][0] - K.glass[K.glass.length - 1][0]) * .96;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(K.W * .97, .26, len), paint); roof.position.set(0, gy - .14, -(K.glass[0][0] + K.glass[K.glass.length - 1][0]) / 2); roof.castShadow = true; body.add(roof);
    // white pillars between the windows, down both sides, so it reads as a van or a bus and not a bubble
    const belt = K.glass[0][1], ph = gy - belt - .1, n = Math.max(2, Math.round(len / 1.5));
    for (let i = 0; i <= n; i++) { const z = roof.position.z - len / 2 + len * i / n; [-1, 1].forEach(sd => { const pl = new THREE.Mesh(new THREE.BoxGeometry(.1, ph, .14), paint); pl.position.set(sd * K.W * .455, belt + ph / 2, z); body.add(pl); }); }
    const beltLine = new THREE.Mesh(new THREE.BoxGeometry(K.W * .96, .12, len), paint); beltLine.position.set(0, belt - .02, roof.position.z); body.add(beltLine);
    [-1, 1].forEach(sd => { const ln = new THREE.Mesh(new THREE.BoxGeometry(.03, .03, len), glowMat(K.accent)); ln.position.set(sd * K.W * .485, gy - .1, roof.position.z); body.add(ln); lights.glow.push(ln); });
    const board = new THREE.Mesh(new THREE.BoxGeometry(K.W * .6, .16, .05), glowMat(0xffd36b)); board.position.set(0, gy - .2, -K.glass[0][0] + .12); body.add(board); lights.glow.push(board);
  }
  if (K.rails) [-1, 1].forEach(sd => { const r = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, 1.9), trimMat(0xd9dde2)); r.position.set(sd * K.W * .32, 1.72, -.7); body.add(r); });
  // wheels in their arches, or, on the Halo, rings of light it floats on
  const wheels = [];
  K.wheelX.forEach((wx, i) => [-1, 1].forEach(sd => {
    const w = wheel(K); w.g.position.set(sd * (K.W / 2 - .16), K.wheelR, -wx); w.front = wx > 0; body.add(w.g); wheels.push(w); lights.glow.push(w.ring);
  }));
  // under every wheel, a ring of light that glows when the car flies (see setFlight)
  const thrust = [];
  wheels.forEach(w => { const ring = new THREE.Mesh(new THREE.TorusGeometry(K.wheelR * .95, .05, 8, 36).rotateX(Math.PI / 2), haloMat(K.accent)); ring.position.copy(w.g.position); ring.position.y = K.clear - .05; ring.visible = false; body.add(ring); thrust.push(ring); });
  if (!K.hover) { const pool = new THREE.Mesh(new THREE.CircleGeometry(1.4, 40).rotateX(-Math.PI / 2), haloMat(K.accent)); pool.scale.set(K.W / 2, 1, K.L / 2.4); pool.position.y = .03; pool.visible = false; g.add(pool); lights.pool = pool; }
  if (K.hover) {
    [[-.62, -1.25], [.62, -1.25], [-.62, 1.25], [.62, 1.25]].forEach(([x, z]) => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(.42, .5, .16, 28), trim); pod.position.set(x, K.clear - .02, z); body.add(pod);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.38, .045, 8, 36).rotateX(Math.PI / 2), glowMat(K.accent)); ring.position.set(x, K.clear - .1, z); body.add(ring); lights.glow.push(ring);
    });
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.4, 40).rotateX(-Math.PI / 2), haloMat(K.accent)); pool.scale.set(1, 1, 1.6); pool.position.y = .03; g.add(pool);
    lights.pool = pool;
  }
  const seat = new THREE.Vector3(...K.seat);
  const height = Math.max(...K.glass.map(p => p[1]));
  const ride = K.ride ? new THREE.Vector3(...K.ride) : null;
  return { kind: kindName, K, g, tilt: body, wheels, lights, seat, ride, height, thrust, fold: 0 };
}

// lights up when someone's at the wheel, dim when it's parked; the tail lights flare when braking
export function setLights(car, on, braking = false) {
  car.lights.head.forEach(m => { m.material.emissiveIntensity = on ? 2.2 : .35; });
  car.lights.tail.forEach(m => { m.material.emissiveIntensity = braking ? 3.2 : on ? 1.2 : .3; });
  car.lights.glow.forEach(m => { m.material.emissiveIntensity = on ? 1.8 : .5; });
  if (car.lights.pool) car.lights.pool.material.opacity = on ? .28 : .1;
}
// wheels down (k 0) or folded flat under the car to fly (k 1); the rings under them glow as they fold
export function setFlight(car, k) {
  car.fold = k;
  car.wheels.forEach(w => { const sd = Math.sign(w.g.position.x); w.g.rotation.z = sd * k * Math.PI / 2; w.g.position.y = car.K.wheelR - k * car.K.wheelR * .55; });
  car.thrust.forEach(r => { r.visible = k > .02; r.material.opacity = .7 * k; r.scale.setScalar(.6 + k * .4); });
}
