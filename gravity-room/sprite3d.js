// Gravity Thief · photo cut-outs in 3D. A character drawn from walk sheets (front, back and side) on a flat card
// that turns to face the camera; which sheet shows depends on which side of them the camera sees.
// Used by the family house (house3d.js), the 3D races (race3d.js) and the walk-sheet demo (arduan.html).
// Arduan, Lilith, Lucio and Mom have sheets for every side (PHOTO_SHEETS).
import * as THREE from 'three';

const TAU = Math.PI * 2;
const wrap = d => ((d + Math.PI) % TAU + TAU) % TAU - Math.PI;

// Each sheet is one strip of equal frames, 420 px tall. walk lists the frames of one full cycle (both steps) in
// playing order, idle is the standing frame, ax is where his feet are across a frame, stride is metres per frame.
export const ARDUAN_SHEETS = {
  front: { src: 'arduan-front-walk.png', frames: 7, fw: 170, fh: 420, ax: 85, walk: [1, 2, 3, 4, 5, 6], idle: 0, stride: .26 },   // right foot lands, pass, left foot lands, pass
  back: { src: 'arduan-back-walk.png', frames: 8, fw: 162, fh: 420, ax: 81, walk: [0, 1, 2, 3, 4, 5, 6, 7], idle: 3, stride: .2 },  // right step, pass, left step, pass
  side: { src: 'arduan-side-walk.png', frames: 8, fw: 181, fh: 420, ax: 90, walk: [1, 2, 3, 4, 5, 6, 7], idle: 0, stride: .2 },    // suede jacket, facing right
};

// Lilith in her yellow jacket, white trousers and trainers, a head shorter than Arduan (height in metres; his are
// the default 1.86). Front and back: frame 0 stands, 1–7 walk both steps. Side: frame 0 stands; one step loops
// 2 (heel strike), 4, 3, 5 (back foot peels off and lifts), 1 (passing), so the planted foot slides steadily back.
// Her aqua suit sheets (lilith-front-walk.png, lilith-back-walk.png, lilith-walk.png) are kept for another day.
export const LILITH_SHEETS = {
  height: 1.7,
  glow: .2,   // her pale jacket and trousers wash out at the usual .55 glow; this keeps her photo's own colours
  front: { src: 'lilith-yellow-front-walk.png', frames: 8, fw: 130, fh: 420, ax: 65, walk: [1, 2, 3, 4, 5, 6, 7], idle: 0, stride: .18 },
  back: { src: 'lilith-yellow-back-walk.png', frames: 8, fw: 142, fh: 420, ax: 71, walk: [1, 2, 3, 4, 5, 6, 7], idle: 0, stride: .18 },
  side: { src: 'lilith-yellow-side-walk.png', frames: 8, fw: 184, fh: 420, ax: 92, walk: [2, 4, 3, 5, 1], idle: 0, stride: .136 },   // facing right; one step per loop
};

// Lucio in his cap, bomber jacket and slip-ons. Every sheet: frame 0 stands, 1–6 walk both steps, 7 stands again.
export const LUCIO_SHEETS = {
  front: { src: 'lucio-front-walk.png', frames: 8, fw: 144, fh: 420, ax: 72, walk: [1, 2, 3, 4, 5, 6], idle: 0, stride: .22 },
  back: { src: 'lucio-back-walk.png', frames: 8, fw: 150, fh: 420, ax: 75, walk: [1, 2, 3, 4, 5, 6], idle: 0, stride: .22 },
  side: { src: 'lucio-side-walk.png', frames: 8, fw: 206, fh: 420, ax: 103, walk: [1, 2, 3, 4, 5, 6], idle: 0, stride: .22 },  // facing right
};

// Mom in her cream and sea-green coat and cream boots. Front and back: frame 0 stands, 1–7 walk both steps.
// Side: 0 and 7 stand, 3 and 4 pass; the second step came drawn back to front, so it plays 6 before 5.
export const MOM_SHEETS = {
  front: { src: 'mom-front-walk.png', frames: 8, fw: 131, fh: 420, ax: 65, walk: [1, 2, 3, 4, 5, 6, 7], idle: 0, stride: .2 },
  back: { src: 'mom-back-walk.png', frames: 8, fw: 141, fh: 420, ax: 70, walk: [1, 2, 3, 4, 5, 6, 7], idle: 0, stride: .2 },
  side: { src: 'mom-side-walk.png', frames: 8, fw: 211, fh: 420, ax: 105, walk: [1, 2, 3, 6, 5, 4], idle: 0, stride: .2 },   // facing right
};

// who walks as a photo cut-out in 3D, and their sheets
export const PHOTO_SHEETS = { arduan: ARDUAN_SHEETS, lilith: LILITH_SHEETS, lucio: LUCIO_SHEETS, mom: MOM_SHEETS };

// which side of someone the camera sees: 'front', 'back' or 'side'; flip is true when they walk to the screen's left
export function viewOf(face, from, camPos) {
  const rel = wrap(Math.atan2(-(camPos.x - from.x), -(camPos.z - from.z)) - face), a = Math.abs(rel);
  return { rel, view: a < .8 ? 'front' : a > 2.35 ? 'back' : 'side', flip: a >= .8 && a <= 2.35 && rel > 0 };
}

export class SpriteBody {
  constructor(scene, sheets, height = sheets.height || 1.86, base = '') {
    this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g);
    this.parts = {}; this.dist = 0; this.height = height;
    Object.entries(sheets).filter(([, S]) => S?.src).forEach(([view, S]) => {
      const part = { S, ready: false };
      part.tex = new THREE.TextureLoader().load(base + S.src, () => { part.ready = true; });
      part.tex.colorSpace = THREE.SRGBColorSpace; part.tex.anisotropy = 4;
      part.w = height * S.fw / S.fh;
      const geo = new THREE.PlaneGeometry(part.w, height); geo.translate(0, height / 2, 0);
      part.m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: part.tex, emissive: 0xffffff, emissiveMap: part.tex, emissiveIntensity: sheets.glow ?? .55, alphaTest: .45, side: THREE.DoubleSide, roughness: 1 }));
      part.m.castShadow = true; part.m.visible = false; this.g.add(part.m);
      this.parts[view] = part;
    });
  }
  get ready() { return Object.values(this.parts).every(p => p.ready); }
  // Draw for this frame. Returns what it showed ({ view, frame, flip }), or null if hidden or still loading.
  // pace: how fast the legs go, in m/s (defaults to speed; the races cap it so he doesn't blur).
  // roll: a turn about the view axis, for running on walls or upside down.
  update({ pos, face, camera, speed = 0, dt = 0, grounded = true, hide = false, pace = speed, roll = 0 }) {
    this.dist += pace * dt;
    const { view, flip } = viewOf(face, pos, camera.position), part = this.parts[view];
    if (hide || !part || !part.ready) { this.g.visible = false; return null; }
    Object.values(this.parts).forEach(p => { p.m.visible = p === part; });
    const S = part.S;
    const frame = !grounded ? S.walk[0] : speed > .4 ? S.walk[Math.floor(this.dist / S.stride) % S.walk.length] : S.idle;
    part.tex.repeat.set((flip ? -1 : 1) / S.frames, 1);
    part.tex.offset.set((flip ? frame + 1 : frame) / S.frames, 0);
    part.m.position.x = (flip ? -1 : 1) * (S.fw / 2 - S.ax) / S.fw * part.w;
    this.g.position.copy(pos);
    this.g.rotation.set(0, Math.atan2(camera.position.x - pos.x, camera.position.z - pos.z), roll, 'ZYX');
    this.g.visible = true;
    return { view, frame, flip };
  }
}
