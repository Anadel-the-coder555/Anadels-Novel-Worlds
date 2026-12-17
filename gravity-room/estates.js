// Gravity Thief · two of the town's big buildings, built with the family house's own kit (villa.js), so they share
// its look: smooth plaster, arches standing out round the doors and windows, wide glass with slim gold mullions,
// rounded slabs edged in glowing gold, glass balconies. And like the house, you can walk in: every wall, step and
// rail is solid, every door is a real opening.
//
//   buildMansion()     Lilith and Brayden's mansion, three floors in pale blue, white and gold
//   buildApartments()  Mr. Walker's apartment building, five floors in blue and white, with a lift
//
// Both build in the town's own coordinates (metres; x east, z south, y up) into whatever world setWorld() points at.
import * as THREE from 'three';
import { canvasTex } from './cast3d.js';
import { MT, mat as freshMat, art, box, deco, trim, cyl, ball, picture, wall, slab, railing, roundRect, slabShape, glowEdge, railArc, uvScale, W } from './villa.js';
// the family house's plaster is sage green (it's Arduan's colour); these buildings keep the kit's original white
const PLASTER = freshMat(0xf7f4ee, { roughness: .35 });

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const EXT = .25, INT = .14;
// one material per colour and finish, shared, so the town can merge everything that uses it into one mesh
const mats = new Map();
const mat = (c, o = {}) => { const k = c + '|' + Object.entries(o).map(([a, v]) => a + ':' + (v && v.isTexture ? v.uuid : v)).join(); if (!mats.has(k)) mats.set(k, freshMat(c, o)); return mats.get(k); };

// ---------------------------------------------------------------- shared pieces
// an arch standing out from a wall that runs along x, round an opening from s0 to s1 (as on the family house's
// front). face: the wall's outer face (z), dir: -1 if the wall looks north (-z), +1 south.
function archX(s0, s1, top, r, face, dir, m = PLASTER, y0 = 0, depth = .24, rim = .34) {
  const sh = new THREE.Shape();
  sh.moveTo(s0 - rim, 0); sh.lineTo(s0 - rim, top + rim); sh.lineTo(s1 + rim, top + rim); sh.lineTo(s1 + rim, 0); sh.lineTo(s1, 0);
  sh.lineTo(s1, top - r); sh.quadraticCurveTo(s1, top, s1 - r, top); sh.lineTo(s0 + r, top); sh.quadraticCurveTo(s0, top, s0, top - r); sh.lineTo(s0, 0);
  const a = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 14 }), m);
  a.position.set(0, y0, dir < 0 ? face - depth : face); a.castShadow = a.receiveShadow = true; W.root.add(a);
  const g = new THREE.Shape();   // the thin gold light line just inside it
  g.moveTo(s0 - .06, 0); g.lineTo(s0 - .06, top - r); g.quadraticCurveTo(s0 - .06, top + .06, s0 + r, top + .06); g.lineTo(s1 - r, top + .06); g.quadraticCurveTo(s1 + .06, top + .06, s1 + .06, top - r); g.lineTo(s1 + .06, 0);
  g.lineTo(s1, 0); g.lineTo(s1, top - r); g.quadraticCurveTo(s1, top, s1 - r, top); g.lineTo(s0 + r, top); g.quadraticCurveTo(s0, top, s0, top - r); g.lineTo(s0, 0);
  const l = new THREE.Mesh(new THREE.ExtrudeGeometry(g, { depth: .03, bevelEnabled: false, curveSegments: 14 }), MT.gold);
  l.position.set(0, y0, dir < 0 ? face - depth - .03 : face + depth); W.root.add(l);
}
// a rounded floor plate seen from outside: white, edged in a glowing gold line, with holes where stairs come through.
// It's only for looks: the walkable floor is a slab() underneath it.
function plate(x0, z0, x1, z1, r, y, h, holes = [], m = PLASTER) {
  const sh = roundRect(x0, z0, x1, z1, r);
  holes.forEach(([a0, b0, a1, b1]) => { const p = new THREE.Path(); p.moveTo(a0, -b0); p.lineTo(a0, -b1); p.lineTo(a1, -b1); p.lineTo(a1, -b0); p.lineTo(a0, -b0); sh.holes.push(p); });
  slabShape(sh, y, h, m); glowEdge(roundRect(x0 - .03, z0 - .03, x1 + .03, z1 + .03, r + .02), y - .02);
}
// a balcony's rail all round a rounded rectangle (inset from its edge), with gaps where doors meet it: gaps along
// the north side only, [x0, x1]
function rimRail(x0, z0, x1, z1, r, y, gapsN = []) {
  const R = r - .15;
  let cur = x0 + r; [...gapsN, [x1 - r, x1 - r]].forEach(([a, b]) => { if (a > cur) railing(cur, z0 + .15, a, z0 + .15, y); cur = Math.max(cur, b); });
  railing(x0 + r, z1 - .15, x1 - r, z1 - .15, y);
  railing(x0 + .15, z0 + r, x0 + .15, z1 - r, y); railing(x1 - .15, z0 + r, x1 - .15, z1 - r, y);
  railArc(x0 + r, z0 + r, R, Math.PI, Math.PI / 2, y); railArc(x1 - r, z0 + r, R, Math.PI / 2, Math.PI / 2, y);
  railArc(x1 - r, z1 - r, R, 0, Math.PI / 2, y); railArc(x0 + r, z1 - r, R, Math.PI * 1.5, Math.PI / 2, y);
}
// a straight flight of stairs along z, from (zFrom, y0) up to (zTo, y1); x0–x1 wide
function flight(x0, x1, zFrom, zTo, y0, y1, n, tread = MT.woodLight) {
  const d = (zTo - zFrom) / n, s = Math.sign(d);
  for (let i = 0; i < n; i++) {
    const za = zFrom + i * d, zb = za + d, top = y0 + (i + 1) * (y1 - y0) / n;
    box(x0, y0, Math.min(za, zb), x1, top - .04, Math.max(za, zb), MT.inner, { cam: false });
    deco(x0, top - .04, Math.min(za, zb) - .02, x1, top, Math.max(za, zb) + .02, tread);
  }
  // gold banisters both sides, with glass between: solid, so nobody falls off
  const L = Math.hypot(zTo - zFrom, y1 - y0), tilt = Math.atan2(y1 - y0, Math.abs(zTo - zFrom)) * -s;
  [x0 - .03, x1 + .03].forEach(x => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(.05, .06, L), MT.trim); rail.position.set(x, (y0 + y1) / 2 + .95, (zFrom + zTo) / 2); rail.rotation.x = tilt; W.root.add(rail);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(.03, .9, L), MT.glass); gl.position.set(x, (y0 + y1) / 2 + .48, (zFrom + zTo) / 2); gl.rotation.x = tilt; W.root.add(gl);
    for (let i = 0; i <= 8; i++) { const u = i / 8, z = lerp(zFrom, zTo, u), y = lerp(y0, y1, u); deco(x - .02, y, z - .02, x + .02, y + .95, z + .02, MT.trim); }
    box(x - .03, y0, Math.min(zFrom, zTo), x + .03, y1 + 1, Math.max(zFrom, zTo), MT.glass, { hidden: true });
  });
}
// a door standing open against its jamb: a leaf of white with a gold edge, or glass in a gold frame
function openLeaf(x, z, along, len, h, y = 0, glass = false) {   // along: 'x' if it lies along x
  const t = .06, [x0, z0, x1, z1] = along === 'x' ? [x, z - t / 2, x + len, z + t / 2] : [x - t / 2, z, x + t / 2, z + len];
  deco(x0, y, z0, x1, y + h, z1, glass ? MT.glass : MT.white);
  if (glass) { deco(x0 - .01, y, z0 - .01, x1 + .01, y + .06, z1 + .01, MT.trim); deco(x0 - .01, y + h - .06, z0 - .01, x1 + .01, y + h, z1 + .01, MT.trim); }
  else { const e = along === 'x' ? [x0 + len - .04, y, z0 - .01, x0 + len, y + h, z1 + .01] : [x0 - .01, y, z0 + len - .04, x1 + .01, y + h, z0 + len]; deco(...e, MT.trim); }
}
// furniture, all square to the walls
const furn = {
  rug(x0, z0, x1, z1, color, y = 0) { deco(x0, y + .03, z0, x1, y + .045, z1, mat(color, { roughness: 1 }), { shadow: false }); },
  roundRug(x, z, r, color, y = 0) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .02, 40), mat(color, { roughness: 1 })); m.position.set(x, y + .04, z); m.receiveShadow = true; W.root.add(m); },
  sofa(x0, z0, x1, z1, color, back, y = 0) {   // back: which side the backrest is on: n, s, e or w
    const c = mat(color, { roughness: .85 }), cu = mat(new THREE.Color(color).multiplyScalar(1.12).getHex() & 0xffffff, { roughness: .9 });
    box(x0, y, z0, x1, y + .42, z1, c);
    const b = { n: [x0, z0, x1, z0 + .22], s: [x0, z1 - .22, x1, z1], e: [x1 - .22, z0, x1, z1], w: [x0, z0, x0 + .22, z1] }[back];
    box(b[0], y + .42, b[1], b[2], y + .85, b[3], c);
    const ns = back === 'n' || back === 's', n = Math.max(2, Math.round((ns ? x1 - x0 : z1 - z0) / .85));
    for (let i = 0; i < n; i++) {
      if (ns) { const a = lerp(x0 + .05, x1 - .05, i / n), bb = lerp(x0 + .05, x1 - .05, (i + 1) / n); deco(a + .02, y + .42, back === 'n' ? z0 + .24 : z0 + .04, bb - .02, y + .55, back === 'n' ? z1 - .04 : z1 - .24, cu); }
      else { const a = lerp(z0 + .05, z1 - .05, i / n), bb = lerp(z0 + .05, z1 - .05, (i + 1) / n); deco(back === 'w' ? x0 + .24 : x0 + .04, y + .42, a + .02, back === 'w' ? x1 - .04 : x1 - .24, y + .55, bb - .02, cu); }
    }
  },
  table(x0, z0, x1, z1, top = MT.marble, y = 0, h = .75) {
    box(x0, y + h - .05, z0, x1, y + h, z1, top);
    [[x0 + .08, z0 + .08], [x1 - .12, z0 + .08], [x0 + .08, z1 - .12], [x1 - .12, z1 - .12]].forEach(([a, b]) => box(a, y, b, a + .04, y + h - .05, b + .04, MT.trim));
  },
  roundTable(x, z, r, y = 0, h = .75, top = MT.marble) { cyl(x, y + h - .05, z, r, .05, top, { seg: 32 }); cyl(x, y, z, .05, h - .05, MT.trim, { solid: true }); cyl(x, y, z, r * .45, .04, MT.trim); },
  chair(x, z, face, color = 0xf4f2ec, y = 0) {   // face: the way the sitter looks
    const c = mat(color, { roughness: .7 });
    box(x - .22, y + .44, z - .22, x + .22, y + .5, z + .22, c);
    const b = { n: [x - .22, z + .17, x + .22, z + .22], s: [x - .22, z - .22, x + .22, z - .17], e: [x - .22, z - .22, x - .17, z + .22], w: [x + .17, z - .22, x + .22, z + .22] }[face];
    deco(b[0], y + .5, b[1], b[2], y + 1, b[3], c);
    [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]].forEach(([a, bb]) => deco(x + a - .02, y, z + bb - .02, x + a + .02, y + .44, z + bb + .02, MT.trim));
  },
  bed(x0, z0, x1, z1, head, cover, y = 0) {   // head: the side the headboard is on
    box(x0, y, z0, x1, y + .35, z1, MT.white);
    deco(x0 + .04, y + .35, z0 + .04, x1 - .04, y + .58, z1 - .04, mat(0xfbfaf6, { roughness: .9 }));
    const ns = head === 'n' || head === 's', foot = .6;
    const cv = ns ? (head === 'n' ? [x0 + .02, z0 + foot, x1 - .02, z1 + .02] : [x0 - .02, z0 - .02, x1 + .02, z1 - foot]) : (head === 'w' ? [x0 + foot, z0 - .02, x1 + .02, z1 + .02] : [x0 - .02, z0 - .02, x1 - foot, z1 + .02]);
    deco(cv[0], y + .5, cv[1], cv[2], y + .63, cv[3], mat(cover, { roughness: .95 }));
    const hb = { n: [x0 - .05, z0 - .12, x1 + .05, z0], s: [x0 - .05, z1, x1 + .05, z1 + .12], w: [x0 - .12, z0 - .05, x0, z1 + .05], e: [x1, z0 - .05, x1 + .12, z1 + .05] }[head];
    box(hb[0], y, hb[1], hb[2], y + 1.3, hb[3], mat(cover, { roughness: .8 }));
    deco(hb[0], y + 1.3, hb[1], hb[2], y + 1.35, hb[3], MT.trim);
    // two pillows at the head
    const pw = ns ? (x1 - x0) / 2 - .15 : (z1 - z0) / 2 - .15;
    for (let k = 0; k < 2; k++) {
      if (ns) { const a = x0 + .1 + k * (pw + .1), zz = head === 'n' ? z0 + .1 : z1 - .5; deco(a, y + .58, zz, a + pw, y + .72, zz + .4, MT.white); }
      else { const a = z0 + .1 + k * (pw + .1), xx = head === 'w' ? x0 + .1 : x1 - .5; deco(xx, y + .58, a, xx + .4, y + .72, a + pw, MT.white); }
    }
  },
  shelf(x0, z0, x1, z1, h, y = 0, seed = 1, face = 's') {   // a bookcase against a wall, its books facing the room (face)
    box(x0, y, z0, x1, y + h, z1, MT.white, { hidden: true });
    const along = face === 'n' || face === 's', r = (() => { let s = seed; return () => (s = (s * 9301 + 49297) % 233280) / 233280; })();
    const back = { n: [x0, z1 - .04, x1, z1], s: [x0, z0, x1, z0 + .04], e: [x0, z0, x0 + .04, z1], w: [x1 - .04, z0, x1, z1] }[face];
    deco(back[0], y, back[1], back[2], y + h, back[3], MT.white);
    if (along) { deco(x0, y, z0, x0 + .04, y + h, z1, MT.white); deco(x1 - .04, y, z0, x1, y + h, z1, MT.white); }
    else { deco(x0, y, z0, x1, y + h, z0 + .04, MT.white); deco(x0, y, z1 - .04, x1, y + h, z1, MT.white); }
    const cols = [0x3f5d8a, 0xc9a66b, 0x8f3b3b, 0x5d7f5a, 0xe9e2d0, 0x2a2d33, 0x9d7ed6, 0xe8a87c];
    for (let sy = y; sy < y + h - .2; sy += .42) {
      deco(x0, sy, z0, x1, sy + .03, z1, MT.white, { shadow: false });
      if (sy === y) continue;
      let p = (along ? x0 : z0) + .06; const end = (along ? x1 : z1) - .06;
      while (p < end - .1) {
        const w = .04 + r() * .05, bh = .24 + r() * .12, c = C(cols[r() * cols.length | 0]), d = .2 + r() * .04;
        if (along) { const zb = face === 's' ? z0 + .04 : z1 - .04 - d; deco(p, sy + .03, zb, p + w, sy + .03 + bh, zb + d, c, { shadow: false }); }
        else { const xb = face === 'e' ? x0 + .04 : x1 - .04 - d; deco(xb, sy + .03, p, xb + d, sy + .03 + bh, p + w, c, { shadow: false }); }
        p += w + .006 + (r() < .07 ? .14 : 0);
      }
    }
    deco(x0, y + h - .03, z0, x1, y + h, z1, MT.white);
  },
  plant(x, z, s = 1, y = 0) {   // a tall plant in a white pot
    cyl(x, y, z, .22 * s, .5 * s, MT.white, { solid: true, seg: 18 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; ball(x + Math.cos(a) * .18 * s, y + (.85 + (i % 3) * .25) * s, z + Math.sin(a) * .18 * s, .26 * s, i % 2 ? MT.leaf : MT.leaf2, 1, 1.3, 1); }
    ball(x, y + 1.35 * s, z, .24 * s, MT.leaf2, 1, 1.4, 1);
  },
  lamp(x, z, y = 0, h = 1.5) { cyl(x, y, z, .16, .03, MT.trim); cyl(x, y, z, .02, h, MT.trim); const s = new THREE.Mesh(new THREE.CylinderGeometry(.16, .24, .3, 20, 1, true), MT.lampGlow); s.position.set(x, y + h, z); W.root.add(s); },
  pendant(x, z, y, r = .22) { cyl(x, y, z, .01, .6, MT.trim); ball(x, y - .05, z, r, MT.lampGlow); },
  chandelier(x, z, y, r = 1.2) {   // rings of gold with glowing drops
    [r, r * .62].forEach((rr, i) => { const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, .035, 8, 48), MT.trim); ring.rotation.x = Math.PI / 2; ring.position.set(x, y - i * .45, z); W.root.add(ring);
      for (let k = 0; k < (i ? 10 : 16); k++) { const a = k / (i ? 10 : 16) * TAU; ball(x + Math.cos(a) * rr, y - i * .45 - .14, z + Math.sin(a) * rr, .07, MT.lampGlow, 1, 1.6, 1); } });
    cyl(x, y, z, .015, .3, MT.trim); ball(x, y - .7, z, .16, MT.lampGlow);
  },
  screen(x0, y0, z0, x1, y1, z1) { deco(x0, y0, z0, x1, y1, z1, MT.black); const t = .015, inset = .05; if (x1 - x0 > z1 - z0) deco(x0 + inset, y0 + inset, z0 - t, x1 - inset, y1 - inset, z1 + t, MT.screen, { shadow: false }); else deco(x0 - t, y0 + inset, z0 + inset, x1 + t, y1 - inset, z1 - inset, MT.screen, { shadow: false }); },
};
const colors = new Map();
const C = hex => { if (!colors.has(hex)) colors.set(hex, mat(hex)); return colors.get(hex); };
// the floor's finish, as a thin layer on top of the floor slab
const floorOf = (x0, z0, x1, z1, y, m, uv = 2) => deco(x0, y, z0, x1, y + .025, z1, m, { uv, shadow: false });

// ================================================================ Lilith and Brayden's mansion
// Three floors facing north onto fourth road. Ground floor (pale blue plaster, tall arched windows): the grand
// two-storey foyer with its chandelier and the stairs, the living room with the piano to the west, the kitchen and
// dining room to the east. First floor (white, glass all round, a balcony right round it): Lilith's room west,
// Brayden's east, the hall between. Top floor: a glass pavilion with a domed roof, out on a roof terrace.
const MAN = { x0: 142, x1: 170, z0: 120, z1: 140, f2: 4.2, f3: 8, top: 11.4 };
function buildMansion() {
  const { x0: X0, x1: X1, z0: Z0, z1: Z1, f2: F2, f3: F3, top: TOP } = MAN;
  const blue = mat(0xa9d6f0, { roughness: .35 }), blueDeep = mat(0x8fc4e3, { roughness: .3, metalness: .15 });
  const H1 = F2 - .25, H2 = F3 - F2 - .25;
  const S1 = { x0: 155, x1: 157.4, z0: 128, z1: 136.6 };   // the grand stairs, climbing south from the foyer
  const S2 = { x0: 157.6, x1: 159.4, z0: 128.4, z1: 136.4 };   // the stairs up to the pavilion, climbing north
  const FOY = { x0: 154.6, x1: 159.8 };   // the foyer, open right up to the first floor's ceiling

  // ---- the ground floor
  floorOf(X0, Z0, 150, Z1, 0, MT.wood); floorOf(150, Z0, 162, Z1, 0, MT.marble, 3); floorOf(162, Z0, X1, Z1, 0, MT.tile, 1.2);
  wall('x', Z0, X0 - .12, X1 + .12, 0, H1, EXT, blue, [[143.6, 148.4, .45, 3.3, true], [150, 153.4, .45, 3.3, true], [154.8, 159.8, 0, 3.3], [161.1, 164.2, .45, 3.3, true], [165.6, 168.4, .45, 3.3, true]]);
  [[143.6, 148.4, 3.3, 1.2], [150, 153.4, 3.3, 1], [154.8, 159.8, 3.3, 1.6], [161.1, 164.2, 3.3, 1], [165.6, 168.4, 3.3, 1.2]].forEach(([a, b, t, r]) => archX(a, b, t, r, Z0 - EXT / 2, -1));
  openLeaf(154.85, Z0 + .15, 'z', 1.9, 3.2, 0, true); openLeaf(159.75, Z0 + .15, 'z', 1.9, 3.2, 0, true);   // the front doors, glass, both open
  wall('x', Z1, X0 - .12, X1 + .12, 0, H1, EXT, blue, [[143, 153.8, .1, 3.5, true], [154.6, 157.6, 0, 3.1], [158.4, 169, .1, 3.5, true]]);
  archX(154.6, 157.6, 3.1, 1.2, Z1 + EXT / 2, 1);
  wall('z', X0, Z0, Z1, 0, H1, EXT, blue, [[122, 127, .5, 3.3, true], [132.5, 138, .5, 3.3, true]]);
  wall('z', X1, Z0, Z1, 0, H1, EXT, blue, [[122, 127, .5, 3.3, true], [132.5, 138, .5, 3.3, true]]);
  // white pilasters with gold capitals between the arches
  [[142.9, Z0], [149.2, Z0], [160.4, Z0], [169.1, Z0]].forEach(([x, z]) => { deco(x - .3, 0, z - .45, x + .3, H1, z - .1, PLASTER); deco(x - .34, H1 - .3, z - .5, x + .34, H1 - .22, z - .08, MT.gold); });
  // inside: arched openings from the foyer into the living room and the dining room
  wall('z', 150, Z0, Z1, 0, H1, INT, MT.inner, [[121.4, 126.4, 0, 3.2], [131, 137.6, 0, 3.2]]);
  wall('z', 162, Z0, Z1, 0, H1, INT, MT.inner, [[121.4, 126.4, 0, 3.2], [131, 137.6, 0, 3.2]]);
  furn.chandelier(157.2, 124, F3 - .6, 1.3);
  furn.roundRug(157.2, 124.2, 2.2, 0xdbeef8);
  furn.plant(153.4, 121.1, 1.1); furn.plant(161, 121.1, 1.1);
  furn.table(158.7, 129, 159.6, 132.2, MT.marble, 0, .9); ball(159.15, 1.1, 130.6, .22, C(0xf2a9c6), 1, .8, 1);   // a console with flowers
  picture(150.1 + INT / 2 + .03, 2, 129.2, 1.6, 1.1, art(17, 256, 192, ['#c4e4f5', '#f3d29a', '#ffffff', '#8fc4e3', '#f2a9c6']), 'e');
  // the living room: sofas round a low table, the piano by the window, a wall of books
  furn.rug(143.4, 127.6, 149, 136.4, 0xe9e2d0);
  furn.sofa(143.2, 128.2, 144.2, 135.8, 0xf4f2ec, 'w'); furn.sofa(144.8, 136.4, 148.6, 137.4, 0x8fc4e3, 's');
  furn.table(145.6, 130.6, 147.4, 133.4, MT.marble, 0, .42);
  { const px = 145.4, pz = 122.2; box(px, .6, pz, px + 2.2, 1.05, pz + 1.5, MT.black); deco(px, 1.05, pz + .02, px + 2.2, 1.12, pz + .3, MT.black);   // the grand piano
    deco(px + .1, .92, pz + 1.5, px + 2.1, .98, pz + 1.72, MT.white); for (let i = 0; i < 3; i++) deco(px + .3 + i * .8, 0, pz + .4, px + .4 + i * .8, .6, pz + .5, MT.black);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.1, .03, 1.4), MT.black); lid.position.set(px + 1.1, 1.6, pz + .7); lid.rotation.z = .5; W.root.add(lid);
    furn.chair(px + 1.1, pz + 2.2, 'n', 0x2a2d33); }
  furn.shelf(149.55, 126.8, 150 - INT / 2, 130.6, 2.4, 0, 5, 'w');
  // the kitchen and dining room
  box(X1 - .9, 0, 128.6, X1 - EXT / 2, .92, 136, MT.white); deco(X1 - .95, .92, 128.6, X1 - EXT / 2, .97, 136, MT.counter);   // counter along the east wall
  deco(X1 - .5, 1.5, 128.6, X1 - EXT / 2, 2.4, 132.2, MT.white); deco(X1 - .52, 1.46, 128.6, X1 - .48, 1.5, 132.2, MT.gold);
  box(164.6, 0, 130.4, 167, .95, 134.4, blueDeep); deco(164.5, .95, 130.3, 167.1, 1, 134.5, MT.counter);   // the island
  [131.2, 132.4, 133.6].forEach(z => furn.chair(164.1, z, 'e', 0xf4f2ec));
  furn.table(163.4, 121.8, 168.6, 124.6);
  [164.4, 166, 167.6].forEach(x => { furn.chair(x, 121.2, 's'); furn.chair(x, 125.2, 'n'); });
  [164.6, 166, 167.4].forEach(x => furn.pendant(x, 123.2, H1 - .7)); [131.6, 133.2].forEach(z => furn.pendant(165.8, z, H1 - .7, .16));

  // ---- the stairs: up from the foyer, and from the first-floor hall up to the pavilion
  flight(S1.x0, S1.x1, S1.z0, S1.z1, 0, F2, 19);
  flight(S2.x0, S2.x1, S2.z1, S2.z0, F2, F3, 17);

  // ---- the first floor
  slab(X0 - .12, Z0 - .12, X1 + .12, Z1 + .12, F2 - .25, F2, MT.ceiling, [[FOY.x0, Z0 + .12, FOY.x1, S1.z0], [S1.x0, S1.z0, S1.x1, S1.z1]], { uv: 2 });
  // its balcony, right round: a rounded white plate edged in gold, a glass rail
  const B = { x0: X0 - 1.8, z0: Z0 - 2, x1: X1 + 1.8, z1: Z1 + 1.8, r: 2.6 };
  [[B.x0, B.z0, B.x1, Z0 - .12], [B.x0, Z1 + .12, B.x1, B.z1], [B.x0, Z0 - .12, X0 - .12, Z1 + .12], [X1 + .12, Z0 - .12, B.x1, Z1 + .12]].forEach(([a, b, c, d]) => box(a, F2 - .25, b, c, F2, d, PLASTER, { hidden: true }));
  plate(B.x0, B.z0, B.x1, B.z1, B.r, F2 - .3, .3, [[X0 + .2, Z0 + .2, X1 - .2, Z1 - .2]]);
  rimRail(B.x0, B.z0, B.x1, B.z1, B.r, F2);
  floorOf(X0, Z0, FOY.x0, Z1, F2, MT.wood); floorOf(FOY.x1, Z0, X1, Z1, F2, MT.wood); floorOf(FOY.x0, S1.z1, FOY.x1, Z1, F2, MT.marble, 3);
  // outside walls: white, nearly all glass, slim gold mullions
  wall('x', Z0, X0 - .12, X1 + .12, F2, H2, EXT, PLASTER, [[143, 145.6, .05, 3.2, true], [146, 148, 0, 2.7], [148.4, 154.2, .05, 3.2, true], [154.9, 159.5, .05, 3.2, true], [160.2, 163.6, .05, 3.2, true], [164, 166, 0, 2.7], [166.4, 169.6, .05, 3.2, true]]);
  openLeaf(146.05, Z0 + .15, 'z', .9, 2.6, F2, true); openLeaf(165.95, Z0 + .15, 'z', .9, 2.6, F2, true);
  wall('x', Z1, X0 - .12, X1 + .12, F2, H2, EXT, PLASTER, [[143, 153.8, .05, 3.2, true], [155.2, 159.4, .9, 3, true], [160.2, 169.6, .05, 3.2, true]]);
  wall('z', X0, Z0, Z1, F2, H2, EXT, PLASTER, [[121, 139, .05, 3.2, true]]);
  wall('z', X1, Z0, Z1, F2, H2, EXT, PLASTER, [[121, 128.6, .05, 3.2, true], [129.4, 131.4, 0, 2.7], [131.8, 139, .05, 3.2, true]]);
  openLeaf(X1 - .15, 129.45, 'z', .9, 2.6, F2, true);
  // inside walls: the hall in the middle, the bedrooms either side, their doors at the back by the stairs
  wall('z', FOY.x0, Z0, Z1, F2, H2, INT, MT.inner, [[137.2, 138.8, 0, 2.5]]);
  wall('z', FOY.x1, Z0, Z1, F2, H2, INT, MT.inner, [[137.2, 138.8, 0, 2.5]]);
  // a rail where the foyer opens up, looking down at the chandelier
  railing(FOY.x0 + .12, S1.z0 - .05, S1.x0, S1.z0 - .05, F2); railing(S1.x1, S1.z0 - .05, FOY.x1 - .12, S1.z0 - .05, F2);
  // Lilith's room: pale blue and gold, a canopy bed, a dressing table, a reading chair
  furn.rug(144.6, 125.8, 152, 134.2, 0xf2d98a, F2);
  furn.bed(X0 + .2, 127.8, 144.6, 131.6, 'w', 0xc4e4f5, F2);
  [127.2, 132.2].forEach(z => { box(X0 + .2, F2, z - .5, X0 + .8, F2 + .55, z + .1, MT.white); furn.lamp(X0 + .5, z - .2, F2 + .55, .45); });
  [[X0 + .25, 127.7], [146.3, 127.7], [X0 + .25, 131.6], [146.3, 131.6]].forEach(([x, z]) => cyl(x, F2, z, .04, 2.6, MT.trim));
  deco(X0 + .2, F2 + 2.6, 127.6, 146.4, F2 + 2.68, 131.8, MT.gold);
  deco(X0 + .3, F2 + .7, 127.66, 146.3, F2 + 2.6, 127.7, mat(0xf4f2ec, { transparent: true, opacity: .5, side: THREE.DoubleSide }), { shadow: false });
  deco(X0 + .3, F2 + .7, 131.7, 146.3, F2 + 2.6, 131.74, mat(0xf4f2ec, { transparent: true, opacity: .5, side: THREE.DoubleSide }), { shadow: false });
  box(150.8, F2, 121, 153.8, F2 + .78, 121.6, MT.white); deco(150.8, F2 + .78, 120.95, 153.8, F2 + .83, 121.65, MT.gold);   // dressing table and mirror
  { const mirror = new THREE.Mesh(new THREE.CircleGeometry(.7, 40), mat(0xdfeef5, { metalness: .9, roughness: .05 })); mirror.position.set(152.3, F2 + 1.7, Z0 + EXT / 2 + .02); W.root.add(mirror);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.72, .04, 8, 40), MT.gold); ring.position.copy(mirror.position); W.root.add(ring); }
  furn.chair(152.3, 122.3, 'n', 0xf6ecc4, F2);
  box(150.8, F2, 133, FOY.x0 - INT / 2, F2 + 2.4, 136.4, MT.white); deco(150.78, F2 + 1.2, 133, 150.8, F2 + 1.26, 136.4, MT.gold);   // the wardrobe
  furn.sofa(147.6, 136.6, 149.4, 138.4, 0xf2c94c, 's', F2); furn.lamp(150, 138.6, F2, 1.5);   // her yellow reading chair
  furn.plant(143.2, 138.6, 1, F2);
  // Brayden's room: deep blue, a desk with two screens, shelves of trophies and books
  furn.rug(161, 125.6, 168.6, 134.4, 0x3f5d8a, F2);
  furn.bed(166, 127.8, X1 - .2, 131.6, 'e', 0x2f4f7a, F2);
  [127.2, 132.2].forEach(z => box(X1 - .8, F2, z - .5, X1 - .2, F2 + .55, z + .1, MT.white));
  furn.table(160.6, 121, 163.8, 122, MT.white, F2); furn.chair(162.2, 122.7, 'n', 0x2a2d33, F2);
  furn.screen(160.9, F2 + .95, 121.1, 162.1, F2 + 1.6, 121.16); furn.screen(162.3, F2 + .95, 121.1, 163.5, F2 + 1.6, 121.16);
  furn.shelf(FOY.x1 + INT / 2, 131, FOY.x1 + .47, 136, 2.2, F2, 7, 'e');
  for (let i = 0; i < 3; i++) { cyl(FOY.x1 + .3, F2 + 2.22, 131.6 + i * 1.6, .06, .3, MT.gold); ball(FOY.x1 + .3, F2 + 2.6, 131.6 + i * 1.6, .12, MT.gold); }
  furn.sofa(165.4, 136.4, 168.6, 137.4, 0x8fc4e3, 's', F2);
  // the hall: the stairs up, a bench, a picture
  picture(FOY.x0 + INT / 2 + .03, F2 + 1.6, 139, 1.2, .8, art(23, 192, 128), 'e');

  // ---- the top floor: a roof terrace all round the glass pavilion
  slab(X0 - .12, Z0 - .12, X1 + .12, Z1 + .12, F3 - .25, F3, MT.ceiling, [[S2.x0, S2.z0, S2.x1, S2.z1]], { uv: 2 });
  plate(X0 - .9, Z0 - .9, X1 + .9, Z1 + .9, 2, F3 - .3, .32, [[X0 + .2, Z0 + .2, X1 - .2, Z1 - .2]]);
  [[X0 - .9, Z0 - .9, X1 + .9, Z0 - .12], [X0 - .9, Z1 + .12, X1 + .9, Z1 + .9], [X0 - .9, Z0, X0 - .12, Z1], [X1 + .12, Z0, X1 + .9, Z1]].forEach(([a, b, c, d]) => box(a, F3 - .25, b, c, F3, d, PLASTER, { hidden: true }));
  rimRail(X0 - .9, Z0 - .9, X1 + .9, Z1 + .9, 2, F3);
  floorOf(X0, Z0, X1, Z1, F3, mat(0xe6dccb, { map: MT.wood.map, roughness: .8 }), 2);
  const P = { x0: 148, x1: 164, z0: 123, z1: 137 }, PH = 3.2;
  wall('x', P.z0, P.x0, P.x1, F3, PH, .16, PLASTER, [[148.4, 154.6, .05, 3, true], [155, 157, 0, 2.6], [157.4, 163.6, .05, 3, true]]);
  openLeaf(155.05, P.z0 + .12, 'z', .95, 2.5, F3, true);
  wall('x', P.z1, P.x0, P.x1, F3, PH, .16, PLASTER, [[148.4, 149.6, .05, 3, true], [150, 152, 0, 2.6], [152.4, 163.6, .05, 3, true]]);
  wall('z', P.x0, P.z0, P.z1, F3, PH, .16, PLASTER, [[123.4, 136.6, .05, 3, true]]);
  wall('z', P.x1, P.z0, P.z1, F3, PH, .16, PLASTER, [[123.4, 136.6, .05, 3, true]]);
  // its roof: a big rounded plate, a glass dome ringed in gold on top
  const RT = F3 + PH;
  slab(P.x0 - .1, P.z0 - .1, P.x1 + .1, P.z1 + .1, RT, RT + .3, PLASTER, [], { hidden: true });
  plate(P.x0 - 1.4, P.z0 - 1.4, P.x1 + 1.4, P.z1 + 1.4, 4, RT, .35);
  deco(P.x0, RT - .02, P.z0, P.x1, RT, P.z1, MT.ceiling, { shadow: false });
  { const dome = new THREE.Mesh(new THREE.SphereGeometry(4.2, 40, 14, 0, TAU, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xcfeaf7, transparent: true, opacity: .45, roughness: .05, metalness: .3, side: THREE.DoubleSide, depthWrite: false }));
    dome.position.set(156, RT + .35, 130); dome.scale.y = .55; W.root.add(dome);
    [4.22, 2.6].forEach((r, i) => { const ring = new THREE.Mesh(new THREE.TorusGeometry(r, .09 - i * .03, 8, 64), MT.gold); ring.rotation.x = Math.PI / 2; ring.position.set(156, RT + .4 + i * 1.65, 130); W.root.add(ring); });
    ball(156, RT + .35 + 4.2 * .55, 130, .22, MT.gold); }
  // inside the pavilion: a curved sofa round a low table, a telescope at the window, plants
  furn.rug(149.2, 124.4, 156.4, 132.6, 0xf6ecc4, F3);
  furn.sofa(149.2, 124.6, 150.2, 132, 0xf4f2ec, 'w', F3); furn.sofa(150.4, 132, 155.6, 133, 0xc4e4f5, 's', F3);
  furn.roundTable(152.8, 128.4, .8, F3, .42);
  { const tx = 161.6, tz = 124.6; [0, 1, 2].forEach(k => { const a = k / 3 * TAU, leg = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.5, 6), MT.trim); leg.position.set(tx + Math.cos(a) * .3, F3 + .7, tz + Math.sin(a) * .3); leg.rotation.set(Math.sin(a) * .22, 0, -Math.cos(a) * .22); W.root.add(leg); });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(.09, .13, 1.4, 16), MT.white); tube.position.set(tx, F3 + 1.55, tz - .2); tube.rotation.x = .9; W.root.add(tube);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(.135, .135, .08, 16), MT.gold); band.position.copy(tube.position); band.rotation.x = .9; W.root.add(band); }
  furn.plant(148.6, 136.2, 1.1, F3); furn.plant(163.4, 136.2, 1.1, F3); furn.plant(148.6, 123.7, .9, F3);
  // the terrace: loungers looking out over the sea, planters, a little pool
  [[143.4, 121], [143.4, 125]].forEach(([x, z]) => { box(x, F3, z, x + 2, F3 + .35, z + .8, MT.white); const back = new THREE.Mesh(new THREE.BoxGeometry(.6, .06, .8), MT.white); back.position.set(x + .25, F3 + .6, z + .4); back.rotation.z = -.7; W.root.add(back); });
  box(165.2, F3, 124, 169, F3 + .45, 135, MT.white);
  deco(165.4, F3 + .45, 124.2, 168.8, F3 + .47, 134.8, mat(0x6fc6e8, { roughness: .05, metalness: .3, emissive: 0x1f6f90, emissiveIntensity: .35 }), { shadow: false });
  [[143, 138.4], [168.6, 138.4], [156, 121.2]].forEach(([x, z]) => { box(x - .6, F3, z - .4, x + .6, F3 + .5, z + .4, PLASTER); for (let i = 0; i < 3; i++) ball(x - .35 + i * .35, F3 + .7, z, .3, i % 2 ? MT.leaf : MT.leaf2); });
}

// ================================================================ Mr. Walker's apartments
// Five floors on the land at the west end of second road, facing south across it. Blue glass between white floor
// bands, slim blue fins, a balcony for every flat at the front. In through the glass doors: the lobby, its desk,
// the post boxes, the lifts, and the stairs up to the first floor, where Mr. Walker's flat (2A) is open.
const APT = { x0: -29, x1: -13, z0: 7, z1: 27, fh: 3.6, floors: 5 };
const roomTex = (seed, lit) => canvasTex(256, 256, (g, w, h) => {   // what you see through an upper window: a room, curtains at the sides
  const r = (() => { let s = seed; return () => (s = (s * 9301 + 49297) % 233280) / 233280; })();
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, lit ? '#f3e3c6' : '#7e8a96'); gr.addColorStop(1, lit ? '#d8c2a0' : '#5c6670'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = lit ? 'rgba(255,240,200,.7)' : 'rgba(255,255,255,.08)'; g.beginPath(); g.ellipse(w * (.3 + r() * .4), h * .3, 50, 36, 0, 0, TAU); g.fill();
  g.fillStyle = lit ? '#a88b6a' : '#4d5660'; g.fillRect(w * .15 + r() * 40, h * .62, 90, 50); g.fillRect(w * .55, h * .7, 70, 40);
  g.fillStyle = lit ? '#e6eef2' : '#9aa7b2'; [0, 1].forEach(s => { const x = s ? w - 56 : 0; g.fillRect(x, 0, 56, h); g.fillStyle = 'rgba(0,0,0,.08)'; for (let k = 8; k < 56; k += 12) g.fillRect(x + k, 0, 3, h); g.fillStyle = lit ? '#e6eef2' : '#9aa7b2'; });
  g.fillStyle = lit ? '#efe2c9' : '#68727c'; g.fillRect(0, 0, w, 14);
}, true);
function buildApartments() {
  const { x0: X0, x1: X1, z0: Z0, z1: Z1, fh: FH, floors: NF } = APT, TOP = FH * NF, H = FH - .25;
  const blueGlass = mat(0x2f6fb3, { roughness: .2, metalness: .4, emissive: 0x0e2d52, emissiveIntensity: .25 }), navy = mat(0x1f4f86, { roughness: .4, metalness: .2 });
  const ST = { x0: -28.6, x1: -26.8, z0: 13, z1: 22 };   // the stairs: up from the lobby, climbing north
  const LIFT = [-18.6, -16.4];   // the two lift doors, side by side on the back wall

  // ---- the lobby
  floorOf(X0, Z0, X1, Z1, 0, MT.marble, 2.4);
  wall('x', Z1, X0 - .12, X1 + .12, 0, H, EXT, PLASTER, [[-28.6, -23, .08, 3.25, true], [-22.4, -19.6, 0, 3], [-19, -13.4, .08, 3.25, true]]);
  openLeaf(-22.35, Z1 - .15 - 1.3, 'z', 1.3, 2.9, 0, true); openLeaf(-19.65, Z1 - .15 - 1.3, 'z', 1.3, 2.9, 0, true);
  wall('x', Z0, X0 - .12, X1 + .12, 0, H, EXT, PLASTER, [[-28.4, -26.8, .7, 3.1, true]]);
  wall('z', X0, Z0, Z1, 0, H, EXT, PLASTER, [[8, 12, .6, 3.1, true], [23, 26.4, .6, 3.1, true]]);
  wall('z', X1, Z0, Z1, 0, H, EXT, PLASTER, [[8.4, 12.4, .6, 3.1, true], [14, 19, .6, 3.1, true], [20.4, 26.4, .6, 3.1, true]]);
  // the entrance: a white canopy on slim gold posts, the building's number in gold over the doors
  box(-24.4, H - .1, Z1 + .12, -17.6, H + .2, Z1 + 3.2, PLASTER, { cam: false }); deco(-24.45, H - .14, Z1 + .1, -17.55, H - .08, Z1 + 3.25, MT.gold);
  [-24, -18].forEach(x => cyl(x, 0, Z1 + 2.9, .07, H - .1, MT.trim, { solid: true }));
  { const t = canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#1f4f86'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3d29a'; g.font = '700 64px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('12', w / 2, h / 2 + 4); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, .6), new THREE.MeshStandardMaterial({ map: t, roughness: .4, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .25 })); m.position.set(-21, H + .55, Z1 + .15); W.root.add(m); }
  // the stairs, behind a wall of glass
  flight(ST.x0, ST.x1, ST.z1, ST.z0, 0, FH, 16);
  box(ST.x1 + .2, 0, ST.z0 - .2, ST.x1 + .26, FH - .3, ST.z1, MT.glass, { shadow: false }); deco(ST.x1 + .18, FH - .32, ST.z0 - .2, ST.x1 + .28, FH - .26, ST.z1, MT.trim);
  // the desk, the post boxes, the lifts, somewhere to sit
  box(-22.6, 0, 15.6, -18.4, 1.08, 16.4, MT.white); deco(-22.62, .3, 16.4, -18.38, .5, 16.44, navy); deco(-22.7, 1.08, 15.5, -18.3, 1.13, 16.5, MT.counter); deco(-22.62, .62, 16.42, -18.38, .66, 16.46, MT.gold);
  furn.chair(-20.5, 14.8, 's', 0x2a2d33); furn.screen(-21.2, 1.13, 15.7, -20.2, 1.6, 15.76);
  { const t = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#c9a66b'; g.fillRect(0, 0, w, h); g.fillStyle = '#b08a52'; for (let y = 4; y < h; y += 21) for (let x = 4; x < w; x += 31) { g.fillRect(x, y, 27, 17); g.fillStyle = '#7a5a2e'; g.fillRect(x + 4, y + 6, 12, 2); g.fillStyle = '#b08a52'; } });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), new THREE.MeshStandardMaterial({ map: t, metalness: .6, roughness: .35 })); m.position.set(-25.4, 1.5, Z0 + EXT / 2 + .03); W.root.add(m); }
  LIFT.forEach(x => {
    deco(x - .62, 0, Z0 + EXT / 2, x + .62, 2.5, Z0 + EXT / 2 + .06, MT.trim); deco(x - .55, 0, Z0 + EXT / 2 + .04, x + .55, 2.4, Z0 + EXT / 2 + .08, MT.metal);
    deco(x - .005, 0, Z0 + EXT / 2 + .07, x + .005, 2.4, Z0 + EXT / 2 + .09, MT.dark);
    ball(x + .8, 1.2, Z0 + EXT / 2 + .06, .05, MT.lampGlow);
  });
  furn.sofa(-17, 23.2, -14, 24.2, 0x1f4f86, 's'); furn.sofa(-14.2, 19.6, -13.3, 22.6, 0x1f4f86, 'e'); furn.table(-16.6, 20.2, -15, 22, MT.marble, 0, .42);
  furn.plant(-27.6, 25.6, 1.2); furn.plant(-14, 8.2, 1.1); furn.plant(-24.6, 25.8, .9);
  picture(X1 - EXT / 2 - .03, 1.9, 13.2, 2.4, 1.4, art(31, 256, 160, ['#1f4f86', '#9fd0ff', '#ffffff', '#f3d29a', '#3c7fc4']), 'w');
  [[-21, 12], [-21, 21]].forEach(([x, z]) => furn.pendant(x, z, H - .6, .3));

  // ---- the first floor: a corridor along the back, Mr. Walker's flat (2A) in front of it, the door open
  const F2 = FH;
  slab(X0 - .12, Z0 - .12, X1 + .12, Z1 + .12, F2 - .25, F2, MT.ceiling, [[ST.x0, ST.z0, ST.x1, ST.z1]], { uv: 2 });
  floorOf(X0, Z0, -26.6, Z1, F2, MT.marble, 2.4); floorOf(-26.6, Z0, X1, 10.5, F2, MT.marble, 2.4);
  floorOf(-26.6, 10.5, -20, 18, F2, MT.tile, 1.2); floorOf(-20, 10.5, X1, Z1, F2, MT.wood); floorOf(-26.6, 18, -20, Z1, F2, MT.wood);
  wall('z', -26.6, 10.5, Z1, F2, H, INT, MT.inner, []);   // between the stairwell and the flat
  wall('x', 10.5, -26.6, X1, F2, H, INT, MT.inner, [[-21.6, -20.4, 0, 2.3], [-15.6, -14.4, 0, 2.3]]);
  openLeaf(-20.45, 10.5 + INT / 2, 'z', 1.15, 2.25, F2);
  box(-15.6, F2, 10.5 - .03, -14.4, F2 + 2.28, 10.5 + .03, navy); ball(-14.6, F2 + 1.1, 10.4, .04, MT.trim);   // 2B, shut
  [['2A', -21], ['2B', -15]].forEach(([n, x]) => { const t = canvasTex(64, 32, (g, w, h) => { g.fillStyle = '#c9a66b'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f2a3a'; g.font = '700 22px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, w / 2, h / 2 + 1); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.32, .16), new THREE.MeshStandardMaterial({ map: t, metalness: .5, roughness: .3 })); m.position.set(x, F2 + 2.45, 10.5 - INT / 2 - .01); m.rotation.y = Math.PI; W.root.add(m); });
  LIFT.forEach(x => { deco(x - .62, F2, Z0 + EXT / 2, x + .62, F2 + 2.5, Z0 + EXT / 2 + .06, MT.trim); deco(x - .55, F2, Z0 + EXT / 2 + .04, x + .55, F2 + 2.4, Z0 + EXT / 2 + .08, MT.metal); deco(x - .005, F2, Z0 + EXT / 2 + .07, x + .005, F2 + 2.4, Z0 + EXT / 2 + .09, MT.dark); });
  [-24, -18].forEach(x => furn.pendant(x, 8.9, F2 + H - .5, .18));
  // inside 2A: kitchen and bedroom at the back, the living room at the front with the balcony
  wall('x', 18, -26.6, X1, F2, H, INT, MT.inner, [[-25.8, -22, 0, 2.6], [-17, -15.8, 0, 2.3]]);
  wall('z', -20, 10.5, 18, F2, H, INT, MT.inner, []);
  box(-26.6 + INT / 2, F2, 11, -25.9, F2 + .92, 17.4, MT.white); deco(-26.6 + INT / 2, F2 + .92, 11, -25.85, F2 + .97, 17.4, MT.counter);   // the kitchen
  deco(-26.6 + INT / 2, F2 + 1.5, 11, -26.2, F2 + 2.3, 17.4, navy);
  box(-24.4, F2, 13, -22.6, F2 + .92, 15.6, MT.white); deco(-24.5, F2 + .92, 12.9, -22.5, F2 + .97, 15.7, MT.counter);
  [13.6, 15].forEach(z => furn.chair(-22, z, 'w', 0x1f4f86, F2));
  furn.bed(-17, 11, -14.6, 14, 'n', 0x1f4f86, F2); box(-14.2 - .2, F2, 11, -13.4, F2 + .55, 11.8, MT.white); furn.lamp(-13.8, 11.4, F2 + .55, .45);   // the bedroom
  box(-19.8, F2, 15.6, -18, F2 + 2.2, 17.8, MT.white);
  furn.rug(-25.4, 19.6, -20.4, 25, 0xd6c9b0, F2);
  furn.sofa(-25.8, 20, -24.8, 24.6, 0x5b6470, 'w', F2); furn.table(-23.8, 21.2, -22.4, 23.4, MT.wood, F2, .42);
  furn.screen(-20.36, F2 + .62, 21.4, -20.3, F2 + 1.5, 23);   // the television, on a low cabinet
  box(-20.6, F2, 19.8, -20, F2 + .55, 24.6, MT.white);
  // his desk by the window: a lamp, a globe, a pile of homework to mark
  furn.table(-17.8, 24.8, -14.6, 25.9, MT.wood, F2); furn.chair(-16.2, 24.2, 's', 0x2a2d33, F2); furn.lamp(-14.9, 25.4, F2 + .75, .45);
  for (let i = 0; i < 6; i++) deco(-17.4 + (i % 2) * .05, F2 + .75 + i * .02, 25.1 + (i % 2) * .03, -16.8 + (i % 2) * .05, F2 + .77 + i * .02, 25.6, MT.white, { shadow: false });
  cyl(-15.8, F2 + .75, 25.4, .02, .18, MT.trim); ball(-15.8, F2 + 1.08, 25.4, .16, C(0x3c7fc4));
  furn.shelf(-26.6 + INT / 2, 25, -26.13, 26.6, 2.2, F2, 3, 'e');
  furn.shelf(-19.4, 18 + INT / 2, -17.4, 18 + INT / 2 + .38, 2.2, F2, 11, 's');
  furn.plant(-13.8, 19, 1, F2);
  // the outside of this floor
  wall('x', Z1, X0 - .12, X1 + .12, F2, H, EXT, PLASTER, [[-28.4, -25.4, .7, 3.1, true], [-24.6, -21.4, .7, 3.1, true], [-20.6, -19.2, 0, 2.6], [-18.8, -17.4, .7, 3.1, true], [-16.6, -13.4, .7, 3.1, true]]);
  openLeaf(-19.25, Z1 - .15 - .85, 'z', .85, 2.5, F2, true);
  wall('x', Z0, X0 - .12, X1 + .12, F2, H, EXT, PLASTER, [[-28.4, -26.9, .7, 3.1, true], [-25.8, -22.2, .7, 3.1, true], [-21.4, -19.6, .7, 3.1, true], [-14.6, -13.4, .7, 3.1, true]]);
  wall('z', X0, Z0, Z1, F2, H, EXT, PLASTER, [[8, 11.6, .7, 3.1, true], [12.4, 16.4, .7, 3.1, true], [17.6, 21.6, .7, 3.1, true], [22.4, 26.2, .7, 3.1, true]]);
  wall('z', X1, Z0, Z1, F2, H, EXT, PLASTER, [[8.2, 10.2, .7, 3.1, true], [11, 16.6, .7, 3.1, true], [18.4, 21.6, .7, 3.1, true], [22.4, 26.2, .7, 3.1, true]]);

  // ---- the floors above: the same windows all round, other people's flats behind them, some lit, some not
  const rooms = [roomTex(3, true), roomTex(7, false), roomTex(11, true)].map(t => new THREE.MeshStandardMaterial({ map: t, roughness: .8, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .18 }));
  for (let f = 2; f < NF; f++) {
    const y = f * FH;
    slab(X0 - .12, Z0 - .12, X1 + .12, Z1 + .12, y - .25, y, PLASTER);
    const winX = [[-28.4, -25.4, .7, 3.1, true], [-24.6, -21.4, .7, 3.1, true], [-20.6, -17.4, .7, 3.1, true], [-16.6, -13.4, .7, 3.1, true]];
    const winZ = [[8, 11.6, .7, 3.1, true], [12.4, 16, .7, 3.1, true], [18, 21.6, .7, 3.1, true], [22.4, 26.2, .7, 3.1, true]];
    wall('x', Z1, X0 - .12, X1 + .12, y, H, EXT, PLASTER, winX); wall('x', Z0, X0 - .12, X1 + .12, y, H, EXT, PLASTER, winX);
    wall('z', X0, Z0, Z1, y, H, EXT, PLASTER, winZ); wall('z', X1, Z0, Z1, y, H, EXT, PLASTER, winZ);
    const m = rooms[f % 3], b = box(X0 + .6, y, Z0 + .6, X1 - .6, y + H, Z1 - .6, m); uvScale(b.geometry, X1 - X0 - 1.2, H, Z1 - Z0 - 1.2, 4);
  }
  // the roof: a parapet, the lift's machine room, solar panels, a gold ring of light
  slab(X0 - .12, Z0 - .12, X1 + .12, Z1 + .12, TOP - .25, TOP, PLASTER);
  [[X0 - .3, Z0 - .3, X1 + .3, Z0], [X0 - .3, Z1, X1 + .3, Z1 + .3], [X0 - .3, Z0, X0, Z1], [X1, Z0, X1 + .3, Z1]].forEach(([a, b, c, d]) => box(a, TOP, b, c, TOP + 1.1, d, PLASTER));
  deco(X0 - .34, TOP + 1.1, Z0 - .34, X1 + .34, TOP + 1.16, Z1 + .34, MT.gold, { shadow: false });
  box(-19.4, TOP, 7.4, -15.4, TOP + 2.8, 11, PLASTER); deco(-19.44, TOP + 2.1, 7.36, -15.36, TOP + 2.4, 11.04, navy);
  for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(2.2, .06, 1.4), MT.solar); p.position.set(-26 + (i % 2) * 3.2, TOP + .6, 15 + (i >> 1) * 3.4); p.rotation.x = -.35; W.root.add(p); }

  // ---- the façade, the same on every floor: white floor bands standing out, blue fins between the windows,
  // and a balcony for every front flat with a glass rail
  for (let f = 1; f <= NF; f++) {
    const y = f * FH - .25;
    deco(X0 - .45, y - .05, Z0 - .45, X1 + .45, y + .3, Z1 + .45, PLASTER);
    deco(X0 - .47, y - .1, Z0 - .47, X1 + .47, y - .05, Z1 + .47, MT.gold, { shadow: false });
  }
  // blue glass bands under the windows, right round the building, on every floor above the lobby
  for (let f = 1; f < NF; f++) {
    const y = f * FH, o = EXT / 2 + .03;
    deco(X0 - o, y, Z1 + o - .02, X1 + o, y + .7, Z1 + o, blueGlass, { shadow: false }); deco(X0 - o, y, Z0 - o, X1 + o, y + .7, Z0 - o + .02, blueGlass, { shadow: false });
    deco(X0 - o, y, Z0 - o, X0 - o + .02, y + .7, Z1 + o, blueGlass, { shadow: false }); deco(X1 + o - .02, y, Z0 - o, X1 + o, y + .7, Z1 + o, blueGlass, { shadow: false });
  }
  [-25, -21, -17].forEach(x => deco(x - .12, FH, Z1 + .12, x + .12, TOP, Z1 + .6, blueGlass));
  [-25, -21, -17].forEach(x => deco(x - .12, FH, Z0 - .6, x + .12, TOP, Z0 - .12, blueGlass));
  [12, 17, 22].forEach(z => { deco(X0 - .6, FH, z - .12, X0 - .12, TOP, z + .12, blueGlass); deco(X1 + .12, FH, z - .12, X1 + .6, TOP, z + .12, blueGlass); });
  for (let f = 1; f < NF; f++) {
    const y = f * FH;
    box(-24.8, y - .25, Z1 + .12, -16.8, y, Z1 + 1.7, PLASTER, { cam: false });
    railing(-24.7, Z1 + 1.6, -16.9, Z1 + 1.6, y); railing(-24.7, Z1 + .2, -24.7, Z1 + 1.6, y); railing(-16.9, Z1 + .2, -16.9, Z1 + 1.6, y);
    if (f === 1) { furn.chair(-23.6, 28.2, 's', 0x1f4f86, y); furn.plant(-17.6, 28.3, .7, y); }
  }
}

export { buildMansion, buildApartments, MAN, APT };
