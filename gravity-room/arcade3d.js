// Gravity Thief · the Gravity Arcade. Three gravity-defying 3D games, reached through the glowing portals of the
// Gravity Arcade plaza in Celedonia's park (town3d.js):
//   Orbit Hop    – run round tiny planets and leap from one to the next. Every planet has its own gravity, so you
//                  fall "up" onto the next one, dodge moons and spikes, and grab star shards on the way to the beacon.
//   Skyfall      – fall UP from the garden to the upside-down Sky City. Thread the rings for combos, dodge the junk
//                  the Gravity Thief stole, and skim past it for close calls.
//   Gravity Cube – a glass cube in the sky where every wall is a floor. Walk up the walls, flip to the ceiling and
//                  race the Gravity Thief for shards. Every so often a gravity storm throws everyone onto a new wall.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LOOKS, makeRig, pose, canvasTex, nameTag } from './cast3d.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const damp = (dt, k) => 1 - Math.exp(-dt * k);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const fmt = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const AX = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)];
const Y = AX[1], Z = AX[2];
const best = {
  get(k) { try { const v = parseFloat(localStorage.getItem('gravity-arcade-' + k)); return isFinite(v) ? v : null; } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('gravity-arcade-' + k, String(v)); } catch (e) {} },
};

// ---------------------------------------------------------------- vector helpers for worlds where "up" can point anywhere
const _m = new THREE.Matrix4(), _r = V(), _f = V(), _b = V(), _ax = V();
// turn an object so its feet point down -up and its face looks along fwd (the cast's rigs face -z)
function orient(obj, fwd, up) {
  _r.crossVectors(fwd, up).normalize(); _f.crossVectors(up, _r); _b.copy(_f).negate();
  _m.makeBasis(_r, up, _b); obj.quaternion.setFromRotationMatrix(_m);
}
// make fwd lie flat on the ground whose up is up
function flatten(fwd, up) {
  fwd.addScaledVector(up, -fwd.dot(up));
  if (fwd.lengthSq() < 1e-6) fwd.crossVectors(up, Math.abs(up.y) < .9 ? Y : AX[0]);
  return fwd.normalize();
}
// swing v toward t by at most maxA radians. If they point opposite ways, swing round the fallback axis
function turnToward(v, t, maxA, fallback) {
  const a = v.angleTo(t); if (a < 1e-4) { v.copy(t); return v; }
  _ax.crossVectors(v, t); if (_ax.lengthSq() < 1e-8) _ax.copy(fallback); _ax.normalize();
  return v.applyAxisAngle(_ax, Math.min(a, maxA)).normalize();
}
function randDir(r) { const a = r() * TAU, z = r() * 2 - 1, s = Math.sqrt(1 - z * z); return V(Math.cos(a) * s, z, Math.sin(a) * s); }

// ---------------------------------------------------------------- textures, glows, shards
const TEX = {};
function tex() {
  if (TEX.dot) return TEX;
  TEX.dot = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  TEX.cloud = canvasTex(128, 128, g => { for (let i = 0; i < 10; i++) { const x = 28 + Math.random() * 72, y = 36 + Math.random() * 56, r = 20 + Math.random() * 28, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); } });
  TEX.grid = canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1.5; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); }
  }, true);
  TEX.swirl = canvasTex(256, 256, (g, w, h) => {
    const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,.95)'); r.addColorStop(.5, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 6;
    for (let k = 0; k < 4; k++) { g.beginPath(); for (let i = 0; i < 60; i++) { const a = k * TAU / 4 + i * .09, rr = i * 2; g.lineTo(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr); } g.stroke(); }
  });
  return TEX;
}
function glow(color, size, opacity = .8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex().dot, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.set(size, size, 1); return s;
}
const SHARD_GEO = new THREE.OctahedronGeometry(.32, 0);
function shard(color = 0x7ff6ff, size = 1) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(SHARD_GEO, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6, roughness: .2, metalness: .3 }));
  m.scale.set(size, size * 1.5, size); g.add(m); g.add(glow(color, 1.6 * size, .55)); g.userData.gem = m; return g;
}
function sky(top, mid, low) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, mid: { value: new THREE.Color(mid) }, low: { value: new THREE.Color(low) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top, mid, low; varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = h > 0. ? mix(mid, top, smoothstep(0.,.75,h)) : mix(mid, low, smoothstep(0.,-.75,h)); gl_FragColor = vec4(c,1.); }',
  }));
  m.renderOrder = -1; return m;
}
function stars(n, r, size = 1.6) {
  const pos = new Float32Array(n * 3), rr = rng(5);
  for (let i = 0; i < n; i++) { const d = randDir(rr).multiplyScalar(r * (.8 + rr() * .2)); pos.set([d.x, d.y, d.z], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size, map: tex().dot, transparent: true, depthWrite: false, fog: false, color: 0xffffff, blending: THREE.AdditiveBlending }));
}

// ---------------------------------------------------------------- particles
class Particles {
  constructor(scene, n = 800) {
    this.n = n; this.i = 0;
    this.pos = new Float32Array(n * 3).fill(-1e5); this.col = new Float32Array(n * 3); this.base = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n).fill(1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: .4, map: tex().dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.points.frustumCulled = false; scene.add(this.points); this.tmp = new THREE.Color();
  }
  emit(x, y, z, vx, vy, vz, color, life = .6) {
    const i = this.i, j = i * 3; this.i = (i + 1) % this.n; this.tmp.set(color);
    this.pos[j] = x; this.pos[j + 1] = y; this.pos[j + 2] = z; this.vel[j] = vx; this.vel[j + 1] = vy; this.vel[j + 2] = vz;
    this.base[j] = this.tmp.r * 1.6; this.base[j + 1] = this.tmp.g * 1.6; this.base[j + 2] = this.tmp.b * 1.6; this.life[i] = this.max[i] = life;
  }
  burst(p, color, n = 24, sp = 7, life = .7) { for (let i = 0; i < n; i++) { const d = randDir(Math.random), v = sp * (.4 + Math.random() * .6); this.emit(p.x, p.y, p.z, d.x * v, d.y * v, d.z * v, color, life * (.6 + Math.random() * .6)); } }
  update(dt) {
    const f = Math.pow(.25, dt);
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue; const j = i * 3;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[j + 1] = -1e5; continue; }
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
      this.vel[j] *= f; this.vel[j + 1] *= f; this.vel[j + 2] *= f;
      const u = this.life[i] / this.max[i]; this.col[j] = this.base[j] * u; this.col[j + 1] = this.base[j + 1] * u; this.col[j + 2] = this.base[j + 2] * u;
    }
    this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.color.needsUpdate = true;
  }
  clear() { this.life.fill(0); for (let i = 0; i < this.n; i++) this.pos[i * 3 + 1] = -1e5; }
}

// ---------------------------------------------------------------- sound: a light synth loop and effects
class Sound {
  constructor() { this.ac = null; this.muted = false; this.timer = 0; }
  init() {
    if (!this.ac) {
      try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      const ac = this.ac; this.out = ac.createGain(); this.out.gain.value = this.muted ? 0 : .5;
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; this.out.connect(comp).connect(ac.destination);
      this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.bus = ac.createGain(); this.bus.gain.value = .7; this.bus.connect(this.out);
    }
    if (this.ac.state === 'suspended') this.ac.resume();
  }
  setMuted(m) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : .5; }
  osc(type, f0, f1, dur, vol, when = 0, dest) {
    if (!this.ac) return; const ac = this.ac, t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(dest || this.out); o.start(t); o.stop(t + dur + .05);
  }
  hiss(dur, vol, f0, f1, type = 'bandpass', when = 0, dest) {
    if (!this.ac) return; const ac = this.ac, t = ac.currentTime + when, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); f.Q.value = 1.2;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f).connect(g).connect(dest || this.out); s.start(t); s.stop(t + dur + .05);
  }
  fx(name) {
    if (!this.ac || this.muted) return;
    const arp = (base, notes, type = 'triangle', gap = .05, vol = .07, dur = .16) => notes.forEach((n, i) => this.osc(type, base * 2 ** (n / 12), base * 2 ** (n / 12), dur, vol, i * gap));
    switch (name) {
      case 'jump': this.osc('sine', 280, 680, .16, .12); break;
      case 'djump': this.osc('triangle', 380, 1100, .22, .12); this.hiss(.2, .07, 800, 3000); break;
      case 'land': this.osc('sine', 140, 60, .12, .16); break;
      case 'shard': arp(1046, [0, 7], 'triangle', .05, .07, .14); break;
      case 'gold': arp(784, [0, 4, 7, 12, 16], 'square', .04, .05, .14); break;
      case 'ring': arp(523, [0, 5, 9, 12], 'square', .035, .05, .14); break;
      case 'close': this.hiss(.25, .12, 4000, 900); break;
      case 'hit': this.hiss(.35, .3, 2200, 160, 'lowpass'); this.osc('square', 140, 45, .3, .12); break;
      case 'flip': this.osc('sawtooth', 110, 880, .45, .08); this.hiss(.45, .12, 300, 4200); break;
      case 'launch': this.osc('sawtooth', 90, 700, .6, .09); this.hiss(.6, .16, 200, 5000); break;
      case 'lost': this.osc('sine', 700, 70, .9, .12); break;
      case 'storm': this.osc('sawtooth', 60, 40, 1.4, .1); this.hiss(1.4, .16, 120, 2400, 'lowpass'); break;
      case 'steal': arp(392, [7, 3, 0], 'triangle', .07, .06, .16); break;
      case 'beep': this.osc('square', 440, 440, .18, .08); break;
      case 'go': this.osc('square', 880, 880, .4, .08); this.osc('square', 1320, 1320, .4, .05); break;
      case 'win': arp(392, [0, 4, 7, 12, 16, 19, 24], 'square', .09, .06, .3); break;
      case 'lose': arp(392, [7, 3, 0, -5], 'triangle', .16, .08, .4); break;
    }
  }
  startMusic(kind) {
    if (!this.ac) return; this.stopMusic();
    this.kind = kind; this.bpm = { orbit: 112, skyfall: 136, cube: 124 }[kind] || 120; this.step = 0; this.next = this.ac.currentTime + .06;
    this.timer = setInterval(() => { const ac = this.ac; while (this.next < ac.currentTime + .12) { this.play(this.step, this.next - ac.currentTime); this.next += 60 / this.bpm / 4; this.step++; } }, 25);
  }
  stopMusic() { clearInterval(this.timer); this.timer = 0; }
  play(i, w) {
    if (this.muted) return;
    const st = i % 16, bar = Math.floor(i / 16) % 4, B = this.bus, f = n => 440 * 2 ** ((n - 69) / 12);
    const prog = {
      orbit: [[57, 64, 69, 72], [53, 60, 65, 69], [55, 62, 67, 71], [52, 59, 64, 67]],
      skyfall: [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 55, 59], [45, 52, 57, 61]],
      cube: [[48, 55, 60, 63], [44, 51, 56, 60], [46, 53, 58, 62], [43, 50, 55, 58]],
    }[this.kind] || [[57, 64, 69, 72]];
    const ch = prog[bar % prog.length];
    if (st % 4 === 0) this.osc('sine', 150, 45, .3, this.kind === 'orbit' ? .3 : .45, w, B);
    if (this.kind !== 'orbit' && (st === 4 || st === 12)) this.hiss(.14, .18, 1800, 900, 'bandpass', w, B);
    if (st % 2 === 1) this.hiss(.04, .04, 9000, 7000, 'highpass', w, B);
    if (st % 4 === 2) this.osc('triangle', f(ch[0] - 12), f(ch[0] - 12), .22, .08, w, B);
    const n = ch[[0, 1, 2, 3, 2, 1, 3, 2][st % 8]] + 12;
    if (this.kind !== 'orbit' || st % 2 === 0) this.osc(this.kind === 'orbit' ? 'sine' : 'square', f(n), f(n), this.kind === 'orbit' ? .3 : .1, this.kind === 'orbit' ? .045 : .02, w, B);
  }
}

// ---------------------------------------------------------------- the player's body, in any game
function makeBody(scene, who) {
  const rig = makeRig(who); scene.add(rig.root);
  rig.root.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return rig;
}

// ================================================================ ORBIT HOP
const OH = { g: 20, jump: 10.5, run: 7.4, turn: 2.9, air: 7, planets: 12 };
const PLANET_COLORS = [0x7fd6a0, 0xf2a65a, 0x8fa8ff, 0xff8fb8, 0xf5e17a, 0x6fe0e0, 0xc39bff, 0xff9f7a, 0x9fe07a, 0x7fb8ff, 0xffc36b, 0xe08fff];
class OrbitHop {
  constructor(app) {
    this.key = 'orbit'; this.title = 'ORBIT HOP'; this.app = app;
    const s = this.scene = new THREE.Scene();
    s.fog = new THREE.FogExp2(0x120a2c, .0028);
    s.add(sky(0x1a0f45, 0x120a2c, 0x06182e), stars(1800, 700, 2.2));
    s.add(new THREE.HemisphereLight(0xcfe0ff, 0x6a4890, 1.6), new THREE.AmbientLight(0x8a7ab8, .9));
    const sun = new THREE.DirectionalLight(0xfff0dd, 2.1); sun.position.set(60, 80, 40); s.add(sun);
    const fill = new THREE.DirectionalLight(0x9fd8ff, 1.2); fill.position.set(-50, -60, -40); s.add(fill);
    // giant far-off planets, just for looks
    [[-260, 60, -380, 90, 0x5a3fa0], [320, -120, -300, 60, 0x2f7fa0], [120, 220, 380, 50, 0xa04f6f]].forEach(([x, y, z, r, c]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 24), new THREE.MeshStandardMaterial({ color: c, roughness: 1, emissive: c, emissiveIntensity: .15, fog: false })); m.position.set(x, y, z); s.add(m);
    });
    this.parts = new Particles(s, 700);
    this.build();
    this.body = null; this.who = null;
  }
  build() {
    const s = this.scene, r = rng(11), P = this.planets = [], links = this.links = [];
    let dir = V(1, 0, 0);
    for (let i = 0; i < OH.planets; i++) {
      const R = i === 0 || i === OH.planets - 1 ? 6.5 : 3.6 + r() * 3.2;
      let c = V();
      if (i > 0) {
        const A = P[i - 1], big = i % 3 === 0, gap = big ? 15 + r() * 4 : 2.6 + r() * 1.2;
        for (let tries = 0; tries < 40; tries++) {
          const d = dir.clone().applyAxisAngle(Y, (r() - .5) * 1.8).applyAxisAngle(V(0, 0, 1), (r() - .5) * .9).normalize();
          c = A.c.clone().addScaledVector(d, A.R + gap + R);
          if (P.slice(0, -1).every(Q => Q.c.distanceTo(c) > Q.R + R + 9)) { dir = d; break; }
        }
        links.push({ a: i - 1, b: i, big, dir: c.clone().sub(A.c).normalize() });
      }
      P.push({ c, R, color: PLANET_COLORS[i % PLANET_COLORS.length] });
    }
    // planets: patchy colours, a soft halo and a few crystals and trees
    const base = new THREE.Color(), dark = new THREE.Color(), tmp = new THREE.Color();
    P.forEach((p, i) => {
      const geo = new THREE.SphereGeometry(p.R, 48, 32), pos = geo.attributes.position, cols = new Float32Array(pos.count * 3);
      base.set(p.color); dark.set(p.color).multiplyScalar(.62);
      const k1 = r() * 3 + 1, k2 = r() * 3 + 1, o = r() * 9;
      for (let v = 0; v < pos.count; v++) {
        const x = pos.getX(v) / p.R, y = pos.getY(v) / p.R, z = pos.getZ(v) / p.R;
        const n = Math.sin(x * k1 * 3 + o) * Math.sin(y * k2 * 3 + o * .5) + Math.sin(z * 5 + x * 2) * .4;
        tmp.copy(base).lerp(dark, clamp(n * .5 + .35, 0, 1)); cols.set([tmp.r, tmp.g, tmp.b], v * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, emissive: p.color, emissiveIntensity: .08 })); m.position.copy(p.c); s.add(m);
      const halo = new THREE.Mesh(new THREE.SphereGeometry(p.R * 1.18, 32, 20), new THREE.MeshBasicMaterial({ color: p.color, transparent: true, opacity: .12, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false }));
      halo.position.copy(p.c); s.add(halo);
      const nDeco = Math.round(p.R * 1.6);
      for (let d = 0; d < nDeco; d++) {
        const dd = randDir(r), q = new THREE.Quaternion().setFromUnitVectors(Y, dd);
        let obj;
        if (r() < .5) { obj = new THREE.Mesh(new THREE.ConeGeometry(.16, .7, 5), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: p.color, emissiveIntensity: .9, roughness: .3 })); obj.position.y = .3; }
        else { obj = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(.05, .07, .5, 6), new THREE.MeshStandardMaterial({ color: 0x6b4b3a })); tr.position.y = .25; const cr = new THREE.Mesh(new THREE.ConeGeometry(.32, .8, 7), new THREE.MeshStandardMaterial({ color: tmp.set(p.color).offsetHSL(.25, 0, -.15).getHex(), roughness: .9 })); cr.position.y = .85; obj.add(tr, cr); }
        const g = new THREE.Group(); g.add(obj); g.position.copy(p.c).addScaledVector(dd, p.R - .02); g.quaternion.copy(q); s.add(g);
      }
    });
    // hints and launch pads where each planet faces the next; shards across the gaps
    this.pads = []; this.shards = []; this.hazards = []; this.moons = [];
    const shardAt = (pos, gold = false) => { const m = shard(gold ? 0xffd36b : 0x7ff6ff, gold ? 1.3 : 1); m.position.copy(pos); s.add(m); this.shards.push({ m, pos: pos.clone(), got: false, gold }); };
    links.forEach(L => {
      const A = P[L.a], B = P[L.b], at = A.c.clone().addScaledVector(L.dir, A.R), q = new THREE.Quaternion().setFromUnitVectors(Y, L.dir);
      const far = B.c.clone().addScaledVector(L.dir, -B.R);
      if (L.big) {
        const pad = new THREE.Group();
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.1, .16, 28), new THREE.MeshStandardMaterial({ color: 0x331a08, emissive: 0xff9a3c, emissiveIntensity: 1.4 }));
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, .07, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffd36b })); ring.rotation.x = Math.PI / 2; ring.position.y = .12;
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(.6, 1, 6, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xffb36b, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = 3;
        pad.add(disc, ring, beam); pad.position.copy(at); pad.quaternion.copy(q); s.add(pad);
        this.pads.push({ pos: at, to: L.b, beam });
        for (let k = 1; k <= 4; k++) shardAt(at.clone().lerp(far, k / 5), k === 2);
      } else {
        const hint = new THREE.Mesh(new THREE.TorusGeometry(.85, .06, 8, 40), new THREE.MeshBasicMaterial({ color: 0x9ff8ff, transparent: true, opacity: .7 }));
        hint.position.copy(at).addScaledVector(L.dir, .05); hint.quaternion.setFromUnitVectors(Z, L.dir); s.add(hint);
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 4, 6), new THREE.MeshBasicMaterial({ color: 0x9ff8ff, transparent: true, opacity: .35 }));
        beam.position.copy(at).addScaledVector(L.dir, 2); beam.quaternion.copy(q); s.add(beam);
        shardAt(at.clone().lerp(far, .5).addScaledVector(L.dir, 0));
      }
    });
    // shards round each planet, high enough that you have to jump for them, and spikes and moons to dodge
    const keep = (i, dd) => links.every(L => (L.a !== i || dd.dot(L.dir) < .82) && (L.b !== i || dd.dot(L.dir) > -.82));
    P.forEach((p, i) => {
      for (let k = 0; k < 3; k++) { let dd; do dd = randDir(r); while (!keep(i, dd)); shardAt(p.c.clone().addScaledVector(dd, p.R + 1.9)); }
      if (i >= 2 && i < P.length - 1) {
        const n = 1 + Math.floor(r() * 2.5);
        for (let k = 0; k < n; k++) {
          let dd; do dd = randDir(r); while (!keep(i, dd));
          const g = new THREE.Group();
          const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.42, 0), new THREE.MeshStandardMaterial({ color: 0x400010, emissive: 0xff2d55, emissiveIntensity: 1.2, flatShading: true }));
          g.add(core);
          for (let j = 0; j < 8; j++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(.08, .5, 5), core.material); const sd = randDir(r); sp.position.copy(sd).multiplyScalar(.45); sp.quaternion.setFromUnitVectors(Y, sd); g.add(sp); }
          g.position.copy(p.c).addScaledVector(dd, p.R + .35); s.add(g);
          this.hazards.push({ m: g, pos: g.position.clone(), r: .85 });
        }
      }
      if (i % 4 === 2) {
        const moon = new THREE.Mesh(new THREE.SphereGeometry(.55, 20, 14), new THREE.MeshStandardMaterial({ color: 0xd8d0ff, emissive: 0x6a4cff, emissiveIntensity: .8 }));
        const axis = randDir(r); s.add(moon);
        const start = flatten(randDir(r), axis);
        this.moons.push({ m: moon, c: p.c, axis, start, R: p.R + .75, w: 1.1 + r() * .5, pos: V() });
      }
    });
    // the beacon on the far side of the last planet
    const L = P[P.length - 1], inDir = links[links.length - 1].dir;
    this.beaconPos = L.c.clone().addScaledVector(inDir, L.R);
    const beacon = this.beacon = new THREE.Group();
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(.35, .5, 4, 16), new THREE.MeshStandardMaterial({ color: 0x3a2a08, emissive: 0xffd36b, emissiveIntensity: 1.4 })); pillar.position.y = 2;
    const top = new THREE.Mesh(new THREE.OctahedronGeometry(.8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd36b, emissiveIntensity: 2.2 })); top.position.y = 4.8;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.4, .08, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffd36b })); halo.position.y = 4.8;
    const g2 = glow(0xffd36b, 8, .7); g2.position.y = 4.8;
    beacon.add(pillar, top, halo, g2); beacon.position.copy(this.beaconPos); beacon.quaternion.setFromUnitVectors(Y, inDir); s.add(beacon);
    this.beaconTop = top; this.beaconHalo = halo;
    this.center = P.reduce((a, p) => a.add(p.c), V()).divideScalar(P.length);
    this.span = Math.max(...P.map(p => p.c.distanceTo(this.center))) + 12;
  }
  reset(who) {
    if (this.who !== who) { if (this.body) this.scene.remove(this.body.root); this.body = makeBody(this.scene, who); this.who = who; }
    const A = this.planets[0], d = this.links[0].dir, up = flatten(V(0, 1, 0), d);
    if (up.lengthSq() < .5) up.set(0, 0, 1);
    this.pl = { p: A.c.clone().addScaledVector(up, A.R), v: V(), up: up.clone(), fwd: d.clone(), bodyUp: up.clone(), grounded: true, cur: 0, air: 1, airT: 0, flip: 0, phase: 0, hurt: 0, lock: 0 };
    this.cp = { i: 0, p: this.pl.p.clone(), up: up.clone(), fwd: d.clone() };
    this.camUp = up.clone(); this.camPos = this.pl.p.clone().addScaledVector(up, 3).addScaledVector(d, -7);
    this.time = 0; this.penalty = 0; this.got = 0; this.lost = 0; this.hits = 0; this.done = false; this.visited = new Set([0]);
    this.shards.forEach(sh => { sh.got = false; sh.m.visible = true; });
    this.parts.clear();
  }
  gravityFor(p) { // the planet pulling hardest, Mario-Galaxy style: one planet at a time
    let best = 0, gi = 0;
    this.planets.forEach((P, i) => { const d = p.distanceTo(P.c), g = (P.R / d) ** 2; if (g > best) { best = g; gi = i; } });
    return gi;
  }
  update(dt, inp, live) {
    const app = this.app, pl = this.pl, T = this.app.t;
    this.parts.update(dt);
    this.shards.forEach((sh, i) => { if (sh.m.visible) { sh.m.userData.gem.rotation.y += dt * 2; sh.m.position.copy(sh.pos); sh.m.position.y += Math.sin(T * 2 + i) * .12; } });
    this.moons.forEach(mo => { mo.pos.copy(mo.start).applyAxisAngle(mo.axis, T * mo.w).multiplyScalar(mo.R).add(mo.c); mo.m.position.copy(mo.pos); });
    this.pads.forEach(pd => { pd.beam.material.opacity = .12 + Math.sin(T * 6) * .06; });
    this.beaconTop.rotation.y += dt * 1.5; this.beaconHalo.rotation.x += dt * .8;
    if (!live || this.done) { if (this.done) pose(this.body, 'win', 0, 0, dt, T); else pose(this.body, 'idle', 0, 0, dt, T); this.place(dt); return; }
    this.time += dt;
    pl.hurt = Math.max(0, pl.hurt - dt); pl.lock = Math.max(0, pl.lock - dt);

    // which planet pulls me, and which way is up
    if (!pl.grounded) pl.cur = this.gravityFor(pl.p);
    const P = this.planets[pl.cur];
    const toP = pl.p.clone().sub(P.c), dist = toP.length();
    pl.up.copy(toP).divideScalar(dist);
    flatten(pl.fwd, pl.up);
    pl.fwd.applyAxisAngle(pl.up, -inp.x * OH.turn * dt);

    if (pl.grounded) {
      const vn = pl.v.dot(pl.up); pl.v.addScaledVector(pl.up, -vn);
      const want = pl.fwd.clone().multiplyScalar(inp.y * OH.run * (inp.y < 0 ? .6 : 1));
      pl.v.lerp(want, damp(dt, 10));
      if (inp.jump) { pl.v.addScaledVector(pl.up, OH.jump); pl.grounded = false; pl.air = 1; app.sound.fx('jump'); }
    } else {
      pl.airT += dt;
      const g = OH.g * (P.R / dist) ** 2;
      pl.v.addScaledVector(pl.up, -g * dt);
      if (pl.lock <= 0) pl.v.addScaledVector(pl.fwd, inp.y * OH.air * dt);
      if (inp.jump && pl.air > 0) {
        pl.air--; const vn = pl.v.dot(pl.up); pl.v.addScaledVector(pl.up, Math.max(0, OH.jump * .8 - vn)); pl.flip = 1; app.sound.fx('djump');
        this.parts.burst(pl.p, 0x9ff8ff, 14, 4, .5);
      }
    }
    // move, then land on (or walk round) whichever planet you touch
    const steps = Math.max(1, Math.ceil(pl.v.length() * dt / .25)), h = dt / steps;
    for (let k = 0; k < steps; k++) {
      pl.p.addScaledVector(pl.v, h);
      for (let i = 0; i < this.planets.length; i++) {
        const Q = this.planets[i], d = pl.p.distanceTo(Q.c);
        if (d < Q.R + (pl.grounded && i === pl.cur ? .25 : 0)) {
          const n = pl.p.clone().sub(Q.c).divideScalar(d);
          pl.p.copy(Q.c).addScaledVector(n, Q.R);
          const vn = pl.v.dot(n); if (vn < 0) pl.v.addScaledVector(n, -vn);
          if (!pl.grounded) { pl.grounded = true; pl.cur = i; pl.airT = 0; pl.flip = 0; app.sound.fx('land'); this.parts.burst(pl.p, Q.color, 10, 3, .4); this.landed(i); }
        }
      }
    }
    if (pl.grounded) { const Q = this.planets[pl.cur]; if (pl.p.distanceTo(Q.c) > Q.R + .3) pl.grounded = false; }

    // launch pads
    if (pl.grounded) this.pads.forEach(pd => {
      if (pl.p.distanceTo(pd.pos) < 1.15) {
        const B = this.planets[pd.to]; pl.v.copy(B.c).sub(pl.p).normalize().multiplyScalar(27);
        pl.grounded = false; pl.air = 1; pl.lock = .5; pl.flip = 1;
        app.sound.fx('launch'); app.flash('rgba(255,180,90,.5)'); app.shake(.4); app.popup('LAUNCH!', 'gold'); this.parts.burst(pl.p, 0xffb36b, 30, 9);
      }
    });
    // shards
    const chest = pl.p.clone().addScaledVector(pl.up, .9);
    this.shards.forEach(sh => {
      if (sh.got || chest.distanceTo(sh.m.position) > 1.35) return;
      sh.got = true; sh.m.visible = false; this.got++; app.sound.fx(sh.gold ? 'gold' : 'shard');
      this.parts.burst(sh.m.position, sh.gold ? 0xffd36b : 0x7ff6ff, 18, 5);
      if (sh.gold) { this.penalty -= 2; app.popup('GOLD SHARD −2s', 'gold'); }
    });
    // spikes and moons
    if (pl.hurt <= 0) {
      const hit = this.hazards.find(hz => chest.distanceTo(hz.pos) < hz.r + .35) || this.moons.find(mo => chest.distanceTo(mo.pos) < 1);
      if (hit) {
        const from = chest.clone().sub(hit.pos || hit.m.position); flatten(from, pl.up);
        pl.v.copy(from).multiplyScalar(6).addScaledVector(pl.up, 8); pl.grounded = false; pl.hurt = 1.2; pl.air = 0;
        this.penalty += 2; this.hits++; app.sound.fx('hit'); app.flash('rgba(255,45,85,.45)'); app.shake(.5); app.popup('OUCH! +2s', 'bad');
      }
    }
    // lost in space: back to the last planet you landed on
    const surf = Math.min(...this.planets.map(Q => pl.p.distanceTo(Q.c) - Q.R));
    if (!pl.grounded && (pl.airT > 5 || surf > 40)) {
      pl.p.copy(this.cp.p); pl.up.copy(this.cp.up); pl.fwd.copy(this.cp.fwd); pl.v.set(0, 0, 0); pl.grounded = true; pl.cur = this.cp.i; pl.airT = 0; pl.flip = 0;
      this.penalty += 3; this.lost++; app.sound.fx('lost'); app.popup('LOST IN SPACE +3s', 'bad'); app.flash('rgba(120,80,255,.5)');
    }
    // the beacon
    if (pl.p.distanceTo(this.beaconPos) < 1.8) {
      this.done = true; app.sound.fx('win'); app.flash('rgba(255,211,107,.6)'); app.big('BEACON LIT!'); this.parts.burst(this.beaconTop.getWorldPosition(V()), 0xffd36b, 60, 12, 1.2); app.finish(1.6);
    }
    // animate
    const hs = pl.v.length();
    pl.phase += dt * (3 + hs * 1.6);
    pose(this.body, !pl.grounded ? (pl.flip > 0 ? 'tuck' : 'air') : pl.hurt > .8 ? 'stumble' : Math.abs(inp.y) > .1 ? 'run' : 'idle', pl.phase, hs * 2.4, dt, T);
    this.place(dt);
  }
  landed(i) {
    const pl = this.pl;
    this.cp = { i, p: pl.p.clone(), up: pl.up.clone(), fwd: pl.fwd.clone() };
    if (!this.visited.has(i)) { this.visited.add(i); if (i > 0 && i < this.planets.length - 1) this.app.popup(`PLANET ${i + 1} / ${this.planets.length}`, 'good'); }
  }
  place(dt) {
    const pl = this.pl, R = this.body;
    turnToward(pl.bodyUp, pl.up, dt * 9, _r.crossVectors(pl.fwd, pl.up).lengthSq() > 1e-6 ? _r.clone().normalize() : pl.fwd);
    const f = flatten(pl.fwd.clone(), pl.bodyUp);
    orient(R.root, f, pl.bodyUp); R.root.position.copy(pl.p);
    if (pl.flip > 0) { pl.flip = Math.max(0, pl.flip - dt * 1.8); R.pivot.rotation.x = (1 - pl.flip) * -TAU; } else R.pivot.rotation.x *= 1 - damp(dt, 10);
    R.root.visible = !(pl.hurt > 0 && Math.floor(this.app.t * 16) % 2);
  }
  camera(cam, dt, intro) {
    const pl = this.pl;
    if (intro !== undefined && intro < 1) {
      const a = this.app.t * .12, far = this.center.clone().add(V(Math.sin(a) * this.span, this.span * .45, Math.cos(a) * this.span));
      const near = pl.p.clone().addScaledVector(pl.up, 3).addScaledVector(pl.fwd, -7);
      cam.position.copy(far).lerp(near, intro * intro); cam.up.copy(Y).lerp(pl.up, intro).normalize();
      cam.lookAt(this.center.clone().lerp(pl.p.clone().addScaledVector(pl.up, 1.2), intro));
      this.camPos.copy(near); this.camUp.copy(pl.up);
      return { speed: 0 };
    }
    turnToward(this.camUp, pl.up, dt * 3.4, pl.fwd);
    const want = pl.p.clone().addScaledVector(this.camUp, 3.1).addScaledVector(pl.fwd, -7.2);
    this.camPos.lerp(want, damp(dt, 6));
    cam.position.copy(this.camPos); cam.up.copy(this.camUp);
    cam.lookAt(pl.p.clone().addScaledVector(this.camUp, 1.2).addScaledVector(pl.fwd, 2.6));
    return { speed: pl.v.length() };
  }
  total() { return this.time + this.penalty; }
  hud() {
    return {
      a: ['SHARDS', `${this.got}<small>/${this.shards.length}</small>`],
      b: ['TIME', fmt(Math.max(0, this.total()))],
      c: ['PLANET', `${this.visited.size}<small>/${this.planets.length}</small>`],
      prog: this.visited.size / this.planets.length,
    };
  }
  results() {
    const t = this.total(), prev = best.get('orbit'), rec = prev === null || t < prev; if (rec) best.set('orbit', t.toFixed(2));
    const medal = t < 70 ? '🥇 Gold' : t < 100 ? '🥈 Silver' : '🥉 Bronze';
    return {
      win: true, head: rec ? 'NEW RECORD!' : 'BEACON LIT!',
      sub: `You hopped ${this.planets.length} planets ${this.got === this.shards.length ? 'and grabbed every single shard. Legendary.' : 'to light the beacon. Can you grab every shard next time?'}`,
      stats: [['Time', fmt(t)], ['Medal', medal], ['Shards', `${this.got} / ${this.shards.length}`], ['Best', fmt(rec ? t : prev)], ['Spikes hit', this.hits], ['Lost in space', this.lost]],
    };
  }
}

// ================================================================ SKYFALL
const SF = { top: 2400, w: 8, start: 22, max: 44, accel: .5, move: 16 };
const SKY_STOPS = [[0, 0x9ccbf0], [700, 0xf5b27a], [1300, 0xd9708f], [1800, 0x5b3d99], [2400, 0x160f38]];
function skyAt(y, out) {
  for (let i = 1; i < SKY_STOPS.length; i++) if (y <= SKY_STOPS[i][0] || i === SKY_STOPS.length - 1) {
    const [y0, c0] = SKY_STOPS[i - 1], [y1, c1] = SKY_STOPS[i];
    return out.set(c0).lerp(_c2.set(c1), clamp((y - y0) / (y1 - y0), 0, 1));
  }
  return out;
}
const _c2 = new THREE.Color();
class Skyfall {
  constructor(app) {
    this.key = 'skyfall'; this.title = 'SKYFALL'; this.app = app;
    const s = this.scene = new THREE.Scene();
    s.background = new THREE.Color(0x9ccbf0); s.fog = new THREE.Fog(0x9ccbf0, 30, 190);
    s.add(new THREE.HemisphereLight(0xffffff, 0x6a7a99, 1.5));
    const sun = new THREE.DirectionalLight(0xfff0dd, 1.6); sun.position.set(20, 40, 30); s.add(sun);
    const under = this.under = new THREE.DirectionalLight(0xffe8d0, 2.2); under.position.set(5, -40, -25); s.add(under, under.target);
    this.parts = new Particles(s, 500);
    // the garden falling away below you
    const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 48), new THREE.MeshStandardMaterial({ color: 0x5d8c4f, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -30; s.add(ground);
    const house = new THREE.Mesh(new THREE.BoxGeometry(16, 6, 15), new THREE.MeshStandardMaterial({ color: 0xf4f1ea })); house.position.set(0, -27, 6); s.add(house);
    // the upside-down Sky City waiting at the top
    const city = this.city = new THREE.Group(), rc = rng(9);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(70, 60, 6, 40), new THREE.MeshStandardMaterial({ color: 0xe9e4f5, roughness: .4 })); city.add(plate);
    for (let i = 0; i < 46; i++) {
      const a = rc() * TAU, d = rc() * 58, h = 10 + rc() * 40, w = 2 + rc() * 4;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(w * .6, w, h, 8), new THREE.MeshStandardMaterial({ color: 0xf6f2ff, emissive: rc() < .5 ? 0xffd9a0 : 0x9fe8ff, emissiveIntensity: .35 }));
      t.position.set(Math.cos(a) * d, -3 - h / 2, Math.sin(a) * d); city.add(t);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(w * .6, h * .4, 8), t.material); tip.rotation.x = Math.PI; tip.position.set(t.position.x, -3 - h - h * .2, t.position.z); city.add(tip);
    }
    const gate = new THREE.Mesh(new THREE.TorusGeometry(6, .5, 12, 60), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd36b, emissiveIntensity: 2 })); gate.rotation.x = Math.PI / 2; gate.position.y = -14; city.add(gate);
    city.position.y = SF.top + 22; s.add(city);
    // clouds rushing past, recycled
    this.clouds = [];
    for (let i = 0; i < 34; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex().cloud, transparent: true, opacity: .4, depthWrite: false })); sp.scale.setScalar(12 + Math.random() * 18); s.add(sp); this.clouds.push(sp); }
    this.bloom = .3;
    this.stars = stars(900, 300, 1.8); this.stars.material.opacity = 0; s.add(this.stars);
    this.objs = []; this.body = null; this.who = null;
    // shared looks for the junk the Gravity Thief stole
    const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .6, ...o });
    this.junkMats = { rock: M(0x8a8790, { flatShading: true }), car: [M(0xc8201c, { metalness: .4, roughness: .3 }), M(0x3d6fd6, { metalness: .4, roughness: .3 }), M(0xf2c94c, { metalness: .4, roughness: .3 })], glass: M(0x1a2230, { roughness: .1, metalness: .6 }), tyre: M(0x151515), sofa: M(0x8f6bd6), wood: M(0xa07650), white: M(0xf0ece4), gold: M(0xffd36b, { emissive: 0xffb84a, emissiveIntensity: .6 }) };
  }
  junk(kind) {
    const g = new THREE.Group(), J = this.junkMats, b = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
    let r = 1.2;
    if (kind === 'rock') { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 0), J.rock); m.scale.set(1, .8, 1.1); g.add(m); r = 1.3; }
    else if (kind === 'car') { const c = J.car[Math.floor(Math.random() * 3)]; b(2, .7, 4, c); b(1.7, .6, 2, J.glass, 0, .6, -.2); [[-1, -1.3], [1, -1.3], [-1, 1.3], [1, 1.3]].forEach(([x, z]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .3, 12), J.tyre); w.rotation.z = Math.PI / 2; w.position.set(x, -.3, z); g.add(w); }); r = 2; }
    else if (kind === 'sofa') { b(2.6, .6, 1, J.sofa); b(2.6, .9, .3, J.sofa, 0, .6, .4); b(.3, .5, 1, J.sofa, -1.3, .45); b(.3, .5, 1, J.sofa, 1.3, .45); r = 1.4; }
    else if (kind === 'fridge') { b(1, 2.2, .9, J.white); b(.06, .5, .06, J.gold, .35, .4, -.48); r = 1.2; }
    else if (kind === 'piano') { b(2.2, 1, 1, J.glass); b(2.2, .08, .3, J.white, 0, .55, -.55); b(.15, .8, .15, J.wood, -.9, -.9); b(.15, .8, .15, J.wood, .9, -.9); r = 1.5; }
    else if (kind === 'beam') { b(SF.w * 1.2, .5, .5, J.gold); r = .5; }
    return { g, r };
  }
  cloudAt(c, y) { const a = Math.random() * TAU, d = 14 + Math.random() * 30; c.position.set(Math.cos(a) * d, y, Math.sin(a) * d); }
  clearObjs() { this.objs.forEach(o => this.scene.remove(o.g)); this.objs = []; }
  spawnRow(y) {
    const d = clamp(y / SF.top, 0, 1), rr = Math.random, W = SF.w - 1;
    const roll = rr();
    // a ring to fly through, often with shards leading into it
    if (roll < .34) {
      const x = (rr() * 2 - 1) * (W - 1.5), z = (rr() * 2 - 1) * (W - 1.5), gold = rr() < .12;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, .16, 10, 40), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: gold ? 0xffd36b : 0x7ff6ff, emissiveIntensity: 1.8 }));
      ring.rotation.x = Math.PI / 2; ring.position.set(x, y, z); this.scene.add(ring);
      this.objs.push({ kind: 'ring', g: ring, x, y, z, r: 2.1, gold });
      for (let k = 1; k <= 3; k++) this.addShard(x, y - k * 3.5, z);
    }
    // stolen junk floating up with you
    const n = 1 + Math.floor(d * 3 + rr() * 1.6);
    for (let k = 0; k < n; k++) {
      const kinds = ['rock', 'car', 'sofa', 'fridge', 'piano'], kind = d > .35 && rr() < .14 ? 'beam' : kinds[Math.floor(rr() * kinds.length)];
      const { g, r } = this.junk(kind), x = kind === 'beam' ? 0 : (rr() * 2 - 1) * W, z = (rr() * 2 - 1) * W, yy = y + 5 + rr() * 6;
      g.position.set(x, yy, z); if (kind === 'beam') g.rotation.y = rr() * Math.PI; else g.rotation.set(rr() * 3, rr() * 3, rr() * 3);
      this.scene.add(g);
      this.objs.push({ kind, g, x, y: yy, z, r, spin: kind === 'beam' ? 0 : (rr() - .5) * 2, beam: kind === 'beam', ang: g.rotation.y });
    }
    if (rr() < .25) this.addShard((rr() * 2 - 1) * W, y + 9, (rr() * 2 - 1) * W);
    if (rr() < .05 + d * .04) { // a shield bubble: one more heart
      const m = new THREE.Mesh(new THREE.SphereGeometry(.7, 20, 14), new THREE.MeshStandardMaterial({ color: 0xff8fd0, emissive: 0xff5fb8, emissiveIntensity: 1.2, transparent: true, opacity: .85 }));
      const x = (rr() * 2 - 1) * W, z = (rr() * 2 - 1) * W; m.position.set(x, y + 3, z); this.scene.add(m);
      this.objs.push({ kind: 'heart', g: m, x, y: y + 3, z, r: 1 });
    }
  }
  addShard(x, y, z) { const m = shard(0x7ff6ff, .9); m.position.set(x, y, z); this.scene.add(m); this.objs.push({ kind: 'shard', g: m, x, y, z, r: 1.1 }); }
  reset(who) {
    if (this.who !== who) { if (this.body) this.scene.remove(this.body.root); this.body = makeBody(this.scene, who); this.who = who; }
    this.clearObjs(); this.parts.clear();
    this.pl = { x: 0, y: 0, z: 0, vx: 0, vz: 0, speed: SF.start, boost: 0, hearts: 3, hurt: 0 };
    this.score = 0; this.combo = 0; this.bestCombo = 0; this.rings = 0; this.ringsSeen = 0; this.shardsGot = 0; this.closeCalls = 0; this.done = false; this.win = false; this.time = 0;
    this.nextRow = 26; this.milestone = 500;
    this.clouds.forEach(c => this.cloudAt(c, Math.random() * 200 - 20));
    this.camPos = V(0, -8, -9);
  }
  update(dt, inp, live) {
    const app = this.app, pl = this.pl, T = app.t;
    this.parts.update(dt);
    const sk = skyAt(pl.y, this.scene.background); this.scene.fog.color.copy(sk);
    this.under.position.set(pl.x + 5, pl.y - 40, pl.z - 25); this.under.target.position.set(pl.x, pl.y, pl.z);
    this.stars.material.opacity = clamp((pl.y - 1500) / 800, 0, 1); this.stars.position.y = pl.y;
    this.clouds.forEach(c => { if (c.position.y < pl.y - 25) this.cloudAt(c, pl.y + 150 + Math.random() * 60); c.material.opacity = .4 * (1 - clamp((pl.y - 1600) / 600, 0, .85)); });
    this.objs.forEach(o => { if (o.spin) { o.g.rotation.x += dt * o.spin; o.g.rotation.y += dt * o.spin * .7; } if (o.kind === 'shard') o.g.userData.gem.rotation.y += dt * 3; if (o.beam) { o.ang += dt * .9; o.g.rotation.y = o.ang; } });
    const R = this.body;
    if (!live) { pose(R, 'air', 0, 0, dt, T); this.placeBody(dt, inp); return; }
    if (this.done) { pl.y += pl.speed * .3 * dt; pose(R, this.win ? 'win' : 'stumble', 0, 0, dt, T); this.placeBody(dt, { x: 0, y: 0 }); return; }
    this.time += dt;
    pl.hurt = Math.max(0, pl.hurt - dt);
    pl.speed = Math.min(SF.max, pl.speed + SF.accel * dt);
    pl.boost = Math.max(0, pl.boost - dt * 6);
    const sp = pl.speed + pl.boost;
    pl.vx += (inp.x * SF.move - pl.vx) * damp(dt, 9); pl.vz += (inp.y * SF.move - pl.vz) * damp(dt, 9);
    pl.x = clamp(pl.x + pl.vx * dt, -SF.w, SF.w); pl.z = clamp(pl.z + pl.vz * dt, -SF.w, SF.w);
    const y0 = pl.y; pl.y += sp * dt;
    this.score += sp * dt * .5;
    while (this.nextRow < pl.y + 170 && this.nextRow < SF.top - 30) { this.spawnRow(this.nextRow); this.nextRow += lerp(17, 11, clamp(this.nextRow / SF.top, 0, 1)); }
    // what you passed this frame
    const keep = [];
    for (const o of this.objs) {
      const crossed = o.y > y0 - o.r && o.y <= pl.y + o.r, dx = pl.x - o.x, dz = pl.z - o.z, hd = Math.hypot(dx, dz);
      if (o.kind === 'ring' && y0 < o.y && pl.y >= o.y) {
        this.ringsSeen++;
        if (hd < o.r - .2) {
          this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo); this.rings++;
          const pts = (o.gold ? 300 : 100) * this.combo; this.score += pts; pl.boost = Math.min(18, pl.boost + (o.gold ? 14 : 7));
          app.sound.fx(o.gold ? 'gold' : 'ring'); app.popup(`${o.gold ? 'GOLD RING' : 'RING'} +${pts}${this.combo > 1 ? `  ×${this.combo}` : ''}`, o.gold ? 'gold' : 'good');
          this.parts.burst(V(o.x, o.y, o.z), o.gold ? 0xffd36b : 0x7ff6ff, 28, 8); o.g.material.emissiveIntensity = 4; o.dead = 1;
        } else if (this.combo > 0) { app.popup('COMBO LOST', 'bad'); this.combo = 0; }
      } else if (o.kind === 'shard' && Math.hypot(pl.x - o.x, pl.y + .9 - o.y, pl.z - o.z) < o.r + .4) {
        this.score += 25; this.shardsGot++; app.sound.fx('shard'); this.parts.burst(o.g.position, 0x7ff6ff, 12, 4); this.scene.remove(o.g); continue;
      } else if (o.kind === 'heart' && Math.hypot(pl.x - o.x, pl.y + .9 - o.y, pl.z - o.z) < 1.5) {
        pl.hearts = Math.min(3, pl.hearts + 1); app.sound.fx('gold'); app.popup(pl.hearts === 3 ? 'SHIELD FULL' : '+1 SHIELD', 'good'); this.scene.remove(o.g); continue;
      } else if (o.kind !== 'ring' && o.kind !== 'shard' && o.kind !== 'heart' && crossed && !o.passed) {
        const along = o.beam ? Math.abs(Math.cos(o.ang) * dx - Math.sin(o.ang) * dz) : 0;
        const near = o.beam ? (along < SF.w * .6 + .4 ? Math.abs(Math.sin(o.ang) * dx + Math.cos(o.ang) * dz) : 99) : hd; // distance from the spinning beam
        const hitR = o.beam ? .9 : o.r + .45;
        if (near < hitR && pl.hurt <= 0) {
          pl.hearts--; pl.hurt = 1.5; o.passed = true; this.combo = 0; app.sound.fx('hit'); app.flash('rgba(255,45,85,.5)'); app.shake(.6);
          this.parts.burst(V(pl.x, pl.y + 1, pl.z), 0xff5f7a, 26, 7);
          if (pl.hearts <= 0) { this.done = true; this.win = false; app.big('WIPED OUT'); app.finish(1.4); } else app.popup(`HIT! ${pl.hearts} SHIELD${pl.hearts > 1 ? 'S' : ''} LEFT`, 'bad');
        } else if (o.y <= pl.y && near < hitR + 1.6 && pl.hurt <= 0) { o.passed = true; this.closeCalls++; this.score += 50; app.sound.fx('close'); app.popup('CLOSE CALL +50', 'good'); }
        else if (o.y <= pl.y - o.r) o.passed = true;
      }
      if (o.y < pl.y - 30 || o.dead > 1.5) { this.scene.remove(o.g); continue; }
      if (o.dead) { o.dead += dt * 3; o.g.scale.setScalar(1 + (o.dead - 1) * .8); o.g.material.opacity = 1; }
      keep.push(o);
    }
    this.objs = keep;
    if (pl.y >= this.milestone && pl.y < SF.top) { app.popup(`${this.milestone} m`, 'good'); this.milestone += 500; }
    if (pl.y >= SF.top && !this.done) { this.done = true; this.win = true; this.score += 1000 + pl.hearts * 500; app.big('SKY CITY!'); app.flash('rgba(255,211,107,.6)'); app.sound.fx('win'); this.parts.burst(V(pl.x, pl.y + 2, pl.z), 0xffd36b, 60, 12, 1.2); app.finish(1.8); }
    // trail
    if (Math.random() < .7) this.parts.emit(pl.x + (Math.random() - .5) * .4, pl.y - .2, pl.z + (Math.random() - .5) * .4, 0, -6, 0, pl.boost > 1 ? 0x9ff8ff : 0xffffff, .4);
    pose(R, pl.hurt > 1 ? 'stumble' : 'air', 0, 0, dt, T);
    this.placeBody(dt, inp);
  }
  placeBody(dt, inp) {
    const pl = this.pl, R = this.body;
    R.root.position.set(pl.x, pl.y, pl.z);
    R.root.rotation.set(.35 + pl.vz * .025, Math.PI, pl.vx * .03);
    R.root.visible = !(pl.hurt > 0 && Math.floor(this.app.t * 16) % 2);
  }
  camera(cam, dt, intro) {
    const pl = this.pl;
    const want = V(pl.x * .6, pl.y - 6.5, -2.5 + pl.z * .6);
    if (intro !== undefined && intro < 1) want.lerp(V(0, pl.y - 16, -14), 1 - intro);
    this.camPos.lerp(want, damp(dt, intro !== undefined && intro < 1 ? 3 : 8));
    if (intro !== undefined && intro < 1) this.camPos.copy(want);
    cam.position.copy(this.camPos); cam.up.set(0, 0, 1);
    cam.lookAt(pl.x * .6, pl.y + 20, pl.z * .4 + 9);
    return { speed: pl.speed + pl.boost, boosting: pl.boost > 2 };
  }
  hud() {
    const pl = this.pl;
    return {
      a: ['SCORE', Math.floor(this.score).toLocaleString('en')],
      b: ['ALTITUDE', `${Math.min(SF.top, Math.floor(pl.y))}<small> m</small>`],
      c: ['SHIELD', '<span class="ah-hearts">' + '♥'.repeat(Math.max(0, pl.hearts)) + '<i>' + '♥'.repeat(3 - Math.max(0, pl.hearts)) + '</i></span>' + (this.combo > 1 ? `<small> ×${this.combo}</small>` : '')],
      prog: clamp(pl.y / SF.top, 0, 1),
    };
  }
  results() {
    const sc = Math.floor(this.score), prev = best.get('skyfall'), rec = prev === null || sc > prev; if (rec) best.set('skyfall', sc);
    return {
      win: this.win, head: this.win ? (rec ? 'NEW HIGH SCORE!' : 'YOU REACHED THE SKY CITY!') : (rec ? 'NEW HIGH SCORE!' : 'WIPED OUT'),
      sub: this.win ? 'You fell all the way up and through the city gate. Gravity who?' : `You fell ${Math.floor(this.pl.y)} m up before the junk got you. The Sky City is at ${SF.top} m.`,
      stats: [['Score', sc.toLocaleString('en')], ['Best', (rec ? sc : prev).toLocaleString('en')], ['Altitude', `${Math.min(SF.top, Math.floor(this.pl.y))} m`], ['Rings', `${this.rings} / ${this.ringsSeen}`], ['Best combo', '×' + this.bestCombo], ['Close calls', this.closeCalls]],
    };
  }
}

// ================================================================ GRAVITY CUBE
const GC = { H: 11, g: 30, run: 7.6, thief: 6.3, turn: 3, jump: 10.5, time: 90, goal: 15, storm: 21 };
const FACES = [V(0, 1, 0), V(0, -1, 0), V(1, 0, 0), V(-1, 0, 0), V(0, 0, 1), V(0, 0, -1)]; // the "up" of each floor
const FACE_TINT = [0x7ff6ff, 0xff8fe6, 0xffd36b, 0x9bff9b, 0xb48cff, 0xff9f7a];
const faceOf = up => FACES.findIndex(f => f.dot(up) > .9);
class GravityCube {
  constructor(app) {
    this.key = 'cube'; this.title = 'GRAVITY CUBE'; this.app = app;
    const s = this.scene = new THREE.Scene(), H = GC.H;
    s.add(sky(0x1c1d5e, 0x7a5fc0, 0xf09ab8));
    s.add(new THREE.HemisphereLight(0xffffff, 0x8899bb, 1.5), new THREE.AmbientLight(0xb0a0ff, .6));
    this.bloom = .4;
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.6); sun.position.set(30, 50, 20); s.add(sun);
    // far-below clouds and the upside-down Sky City above, so you know you're floating in the sky
    for (let i = 0; i < 40; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex().cloud, transparent: true, opacity: .8, depthWrite: false })); const a = Math.random() * TAU, d = 140 + Math.random() * 260; sp.position.set(Math.cos(a) * d, -70 - Math.random() * 60, Math.sin(a) * d); sp.scale.setScalar(60 + Math.random() * 60); sp.material.opacity = .55; s.add(sp); }
    {
      const city = new THREE.Group(), rc = rng(4);
      for (let i = 0; i < 40; i++) { const h = 20 + rc() * 50, w = 3 + rc() * 5, t = new THREE.Mesh(new THREE.CylinderGeometry(w * .6, w, h, 8), new THREE.MeshStandardMaterial({ color: 0xf6f2ff, emissive: 0x9fe8ff, emissiveIntensity: .2 })); const a = rc() * TAU, d = 40 + rc() * 160; t.position.set(Math.cos(a) * d, 160 - h / 2, Math.sin(a) * d); city.add(t); }
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(220, 200, 8, 40), new THREE.MeshStandardMaterial({ color: 0xe9e4f5 })); plate.position.y = 164; city.add(plate); s.add(city);
    }
    // the cube: six glass floors, each its own colour, with glowing edges
    FACES.forEach((up, i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(H * 2, H * 2), new THREE.MeshStandardMaterial({ color: FACE_TINT[i], map: tex().grid, transparent: true, opacity: .42, side: THREE.DoubleSide, roughness: .2, metalness: .1, depthWrite: false, emissive: FACE_TINT[i], emissiveIntensity: .35, emissiveMap: tex().grid }));
      m.material.map = m.material.emissiveMap = tex().grid.clone(); m.material.map.needsUpdate = true; m.material.map.repeat.set(4, 4);
      m.position.copy(up).multiplyScalar(-H); m.quaternion.setFromUnitVectors(Z, up); s.add(m);
    });
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(H * 2, H * 2, H * 2)), new THREE.LineBasicMaterial({ color: 0xffffff }));
    s.add(edges);
    [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1], [-1, 1, 1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1]].forEach(([x, y, z]) => { const gl = glow(0xffffff, 3, .7); gl.position.set(x * H, y * H, z * H); s.add(gl); });
    this.parts = new Particles(s, 700);
    this.shards = [];
    this.thief = { rig: makeBody(s, 'thief') };
    const tag = nameTag('Gravity Thief', LOOKS.thief.tag); tag.position.y = 2.3; tag.scale.set(1.8, .45, 1); this.thief.rig.root.add(tag);
    this.storm = glow(0xb48cff, 60, 0); s.add(this.storm);
    this.body = null; this.who = null;
  }
  ent(face, x, z, rig) { // someone standing on a face, at (x, z) across it
    const up = FACES[face].clone(), H = GC.H;
    const t1 = AX.find(a => Math.abs(a.dot(up)) < .1), t2 = V().crossVectors(up, t1);
    const p = up.clone().multiplyScalar(-H).addScaledVector(t1, x).addScaledVector(t2, z);
    return { rig, p, v: V(), up, bodyUp: up.clone(), fwd: t2.clone().negate(), grounded: true, air: 1, flip: 0, phase: 0, score: 0, flipCool: 0, stun: 0 };
  }
  reset(who) {
    if (this.who !== who) { if (this.body) this.scene.remove(this.body.root); this.body = makeBody(this.scene, who); this.who = who; }
    this.pl = this.ent(0, 0, 5, this.body);
    const th = this.ent(0, 0, -5, this.thief.rig); th.fwd.negate(); th.think = 0; th.target = null; this.th = th;
    this.time = GC.time; this.stormT = GC.storm; this.stormWarn = false; this.done = false; this.flips = 0; this.storms = 0; this.golds = 0;
    this.shards.forEach(s => this.scene.remove(s.m)); this.shards = [];
    for (let i = 0; i < 7; i++) this.spawnShard(false, i === 6);
    this.goldT = 12;
    this.camUp = this.pl.up.clone(); this.camPos = this.pl.p.clone().addScaledVector(this.pl.up, 3).addScaledVector(this.pl.fwd, -6);
    this.parts.clear();
  }
  spawnShard(gold, floating) {
    const H = GC.H, r = Math.random;
    let pos, face = -1;
    if (floating) pos = V((r() * 2 - 1) * (H - 4), (r() * 2 - 1) * (H - 4), (r() * 2 - 1) * (H - 4));
    else {
      for (let tries = 0; tries < 20; tries++) {
        face = Math.floor(r() * 6); const up = FACES[face];
        pos = up.clone().multiplyScalar(-H + 1);
        AX.forEach(a => { if (Math.abs(a.dot(up)) < .1) pos.addScaledVector(a, (r() * 2 - 1) * (H - 2)); });
        if (pos.distanceTo(this.pl.p) > 6 && pos.distanceTo(this.th.p) > 6) break;
      }
    }
    const m = shard(gold ? 0xffd36b : FACE_TINT[face < 0 ? 4 : face], gold ? 1.5 : 1.1); m.position.copy(pos); this.scene.add(m);
    this.shards.push({ m, pos, face, gold, floating, life: gold ? 10 : Infinity });
  }
  move(e, dt, fwdIn, turnIn, jump, flip) {
    const H = GC.H, app = this.app;
    e.flipCool = Math.max(0, e.flipCool - dt); e.stun = Math.max(0, e.stun - dt);
    flatten(e.fwd, e.up);
    e.fwd.applyAxisAngle(e.up, -turnIn * GC.turn * dt);
    const speed = e === this.pl ? GC.run : GC.thief * (this.time < 25 ? 1.15 : 1);
    if (e.grounded) {
      const vn = e.v.dot(e.up); e.v.addScaledVector(e.up, -vn);
      e.v.lerp(e.fwd.clone().multiplyScalar(fwdIn * speed * (fwdIn < 0 ? .6 : 1) * (e.stun > 0 ? .3 : 1)), damp(dt, 10));
      if (jump) { e.v.addScaledVector(e.up, GC.jump); e.grounded = false; e.air = 1; if (e === this.pl) app.sound.fx('jump'); }
    } else {
      e.v.addScaledVector(e.fwd, fwdIn * 7 * dt);
      if (jump && e.air > 0) { e.air--; const vn = e.v.dot(e.up); e.v.addScaledVector(e.up, Math.max(0, GC.jump * .75 - vn)); if (e === this.pl) app.sound.fx('djump'); }
    }
    // flip: gravity turns round and you fall to the face opposite
    if (flip && e.flipCool <= 0) {
      e.up.negate(); e.grounded = false; e.flip = 1; e.flipCool = .7; e.v.addScaledVector(e.up, -4);
      if (e === this.pl) { this.flips++; app.sound.fx('flip'); app.flash('rgba(180,140,255,.35)'); this.parts.burst(e.p, 0xb48cff, 20, 6); }
    }
    if (!e.grounded) e.v.addScaledVector(e.up, -GC.g * dt);
    const vmax = 30; if (e.v.length() > vmax) e.v.setLength(vmax);
    e.p.addScaledVector(e.v, dt);
    const lim = H - .32;
    if (e.grounded) {
      e.p.addScaledVector(e.up, -H - e.p.dot(e.up)); // stay on the floor
      // walk off an edge and you're walking up the wall
      for (const a of AX) {
        if (Math.abs(a.dot(e.up)) > .5) continue;
        const c = e.p.dot(a);
        if (Math.abs(c) > lim) {
          const sg = Math.sign(c), newUp = a.clone().multiplyScalar(-sg), q = new THREE.Quaternion().setFromUnitVectors(e.up, newUp), old = e.up.clone();
          e.p.addScaledVector(a, sg * H - c).addScaledVector(old, .45);
          e.fwd.applyQuaternion(q); e.v.applyQuaternion(q); e.up.copy(newUp);
          if (e === this.pl) app.sound.fx('land');
          break;
        }
      }
    } else {
      for (const a of AX) {
        const c = e.p.dot(a);
        if (Math.abs(c) <= H) continue;
        const sg = Math.sign(c), faceUp = a.clone().multiplyScalar(-sg);
        e.p.addScaledVector(a, sg * H - c);
        const vn = e.v.dot(faceUp); if (vn < 0) e.v.addScaledVector(faceUp, -vn);
        if (faceUp.dot(e.up) > .9 || (e.flip <= 0 && vn < -8)) { // land on the floor you're falling to (or slam into a wall hard and stick)
          e.up.copy(faceUp); e.grounded = true; e.air = 1; e.flip = 0;
          if (e === this.pl) { app.sound.fx('land'); this.parts.burst(e.p, FACE_TINT[faceOf(faceUp)], 10, 3, .4); }
        }
      }
    }
  }
  thiefBrain(dt) {
    const th = this.th;
    th.think -= dt;
    if (th.think <= 0 || !th.target || !this.shards.includes(th.target)) {
      th.think = .6;
      let bestS = null, bd = Infinity;
      this.shards.forEach(s => { const d = s.pos.distanceTo(th.p) + (s.face >= 0 && FACES[s.face].dot(th.up) < -.9 ? 4 : 0) - (s.gold ? 8 : 0); if (d < bd) { bd = d; bestS = s; } });
      th.target = bestS;
    }
    let fwdIn = 0, turnIn = 0, jump = false, flip = false;
    const tg = th.target;
    if (tg && th.stun <= 0) {
      const to = tg.pos.clone().sub(th.p), along = to.dot(th.up), flat = to.clone().addScaledVector(th.up, -along);
      const opposite = tg.face >= 0 && FACES[tg.face].dot(th.up) < -.9;
      if (th.grounded && (opposite || (tg.floating && along > 3.5 && flat.length() < 3))) flip = Math.random() < dt * 2.5;
      else if (th.grounded && tg.floating && along > 1 && along < 3.2 && flat.length() < 2) jump = true;
      if (flat.lengthSq() > .05) {
        const right = V().crossVectors(th.fwd, th.up), side = flat.normalize().dot(right), ahead = flat.dot(th.fwd);
        turnIn = clamp(side * 3 + (ahead < 0 ? Math.sign(side || 1) : 0), -1, 1); fwdIn = ahead > -.2 ? 1 : .3;
      }
    }
    this.move(th, dt, fwdIn, turnIn, jump, flip);
  }
  collect(e, who) {
    const chest = e.p.clone().addScaledVector(e.up, .9);
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i]; if (chest.distanceTo(s.m.position) > 1.4) continue;
      e.score += s.gold ? 3 : 1; this.scene.remove(s.m); this.shards.splice(i, 1);
      this.parts.burst(s.m.position, s.gold ? 0xffd36b : who === 'you' ? 0x7ff6ff : 0xb48cff, 20, 6);
      if (who === 'you') { this.app.sound.fx(s.gold ? 'gold' : 'shard'); if (s.gold) { this.golds++; this.app.popup('GOLD SHARD +3', 'gold'); } }
      else { this.app.sound.fx('steal'); if (s.gold) this.app.popup('THE THIEF GOT THE GOLD!', 'bad'); }
      if (!s.gold) this.spawnShard(false, s.floating);
      if (e.score >= GC.goal && !this.done) this.end();
    }
  }
  end() {
    this.done = true; const w = this.pl.score > this.th.score, d = this.pl.score === this.th.score;
    this.app.big(w ? 'YOU WIN!' : d ? 'DRAW!' : 'THIEF WINS'); this.app.sound.fx(w ? 'win' : 'lose'); this.app.finish(1.6);
  }
  update(dt, inp, live) {
    const app = this.app, T = app.t, pl = this.pl, th = this.th;
    this.parts.update(dt);
    this.shards.forEach((s, i) => { s.m.userData.gem.rotation.y += dt * 2.2; s.m.position.copy(s.pos); if (s.face >= 0) s.m.position.addScaledVector(FACES[s.face], Math.sin(T * 2.4 + i) * .15); });
    if (!live || this.done) {
      [pl, th].forEach(e => { pose(e.rig, this.done ? ((e === pl) === (pl.score >= th.score) ? 'win' : 'idle') : 'idle', 0, 0, dt, T); this.place(e, dt); });
      return;
    }
    this.time -= dt;
    // gravity storms: a warning, then everyone is thrown onto a new floor
    this.stormT -= dt;
    if (this.stormT < 2.5 && !this.stormWarn) { this.stormWarn = true; app.popup('⚠ GRAVITY STORM INCOMING', 'bad'); app.sound.fx('storm'); }
    this.storm.material.opacity = this.stormWarn ? (Math.sin(T * 14) * .5 + .5) * .25 : Math.max(0, this.storm.material.opacity - dt);
    if (this.stormT <= 0) {
      this.stormT = GC.storm; this.stormWarn = false; this.storms++;
      const cur = faceOf(pl.up); let f; do f = Math.floor(Math.random() * 6); while (f === cur || FACES[f].dot(pl.up) < -.9 && Math.random() < .5);
      [pl, th].forEach(e => { e.up.copy(FACES[f]); e.grounded = false; e.flip = 1; e.stun = 0; flatten(e.fwd, e.up); });
      app.big('GRAVITY STORM!'); app.flash('rgba(180,140,255,.55)'); app.shake(.8); app.sound.fx('flip');
    }
    // golden shard now and then
    this.goldT -= dt;
    if (this.goldT <= 0) { this.goldT = 14 + Math.random() * 6; this.spawnShard(true, Math.random() < .5); app.popup('✦ GOLDEN SHARD APPEARED', 'gold'); }
    this.shards.forEach(s => { if (s.gold) { s.life -= dt; if (s.life <= 0) { this.scene.remove(s.m); s.dead = true; } } });
    this.shards = this.shards.filter(s => !s.dead);

    this.move(pl, dt, inp.y, inp.x, inp.jump, inp.action);
    this.thiefBrain(dt);
    // bump into the thief and you knock him dizzy (and he drops a shard if he has one)
    if (pl.p.distanceTo(th.p) < 1.1 && th.stun <= 0 && pl.stun <= 0) {
      const fast = pl.v.length() > th.v.length();
      const loser = fast ? th : pl; loser.stun = 1.6; loser.v.addScaledVector(loser.up, 6);
      loser.grounded = false;
      if (loser.score > 0) { loser.score--; this.spawnShard(false, false); }
      app.sound.fx('hit'); app.shake(.3); app.popup(fast ? 'BODY CHECK! THIEF DROPS A SHARD' : 'THE THIEF BUMPED YOU! −1', fast ? 'good' : 'bad');
    }
    this.collect(pl, 'you'); this.collect(th, 'thief');
    if (this.time <= 0 && !this.done) { this.time = 0; this.end(); }
    [pl, th].forEach(e => {
      const hs = e.v.length(); e.phase += dt * (3 + hs * 1.6);
      pose(e.rig, e.stun > 0 ? 'stumble' : !e.grounded ? (e.flip > 0 ? 'tuck' : 'air') : hs > .8 ? 'run' : 'idle', e.phase, hs * 2.4, dt, T);
      this.place(e, dt);
    });
  }
  place(e, dt) {
    turnToward(e.bodyUp, e.up, dt * 8, _r.crossVectors(e.fwd, e.up).lengthSq() > 1e-6 ? _r.clone().normalize() : e.fwd);
    orient(e.rig.root, flatten(e.fwd.clone(), e.bodyUp), e.bodyUp); e.rig.root.position.copy(e.p);
    if (e.flip > 0 && !e.grounded) { e.flip = Math.max(0, e.flip - dt * 1.6); e.rig.pivot.rotation.x = (1 - e.flip) * -TAU; } else { e.flip = 0; e.rig.pivot.rotation.x *= 1 - damp(dt, 10); }
  }
  camera(cam, dt, intro) {
    const pl = this.pl, H = GC.H;
    if (intro !== undefined && intro < 1) {
      const a = this.app.t * .15, far = V(Math.sin(a) * H * 2.6, H * 1.2, Math.cos(a) * H * 2.6);
      const near = pl.p.clone().addScaledVector(pl.up, 3).addScaledVector(pl.fwd, -6.5);
      cam.position.copy(far).lerp(near, intro * intro); cam.up.copy(Y); cam.lookAt(V().lerp(pl.p, intro));
      this.camPos.copy(near); this.camUp.copy(pl.up); return { speed: 0 };
    }
    turnToward(this.camUp, pl.up, dt * 3.6, pl.fwd);
    const want = pl.p.clone().addScaledVector(this.camUp, 3.2).addScaledVector(pl.fwd, -6.5);
    AX.forEach(a => { const c = want.dot(a); if (Math.abs(c) > H - .4) want.addScaledVector(a, Math.sign(c) * (H - .4) - c); });
    this.camPos.lerp(want, damp(dt, 7));
    cam.position.copy(this.camPos); cam.up.copy(this.camUp);
    cam.lookAt(pl.p.clone().addScaledVector(this.camUp, 1.1).addScaledVector(pl.fwd, 2.5));
    return { speed: pl.v.length() };
  }
  hud() {
    return {
      a: ['YOU', `${this.pl.score}<small>/${GC.goal}</small>`],
      b: ['TIME', `${Math.ceil(Math.max(0, this.time))}<small> s</small>`],
      c: ['THIEF', `${this.th.score}<small>/${GC.goal}</small>`],
      prog: this.pl.score / GC.goal, prog2: this.th.score / GC.goal,
    };
  }
  results() {
    const me = this.pl.score, him = this.th.score, w = me > him, d = me === him, prev = best.get('cube'), rec = w && (prev === null || me - him > prev);
    if (rec) best.set('cube', me - him);
    return {
      win: w, head: w ? 'YOU OUT-STOLE THE THIEF!' : d ? 'DEAD HEAT' : 'THE THIEF GOT AWAY',
      sub: w ? 'Every wall was your floor. Run it back and win by more.' : 'Try flipping to the ceiling for far-away shards, and bump the thief to make him drop one.',
      stats: [['You', me], ['Gravity Thief', him], ['Flips', this.flips], ['Gold shards', this.golds], ['Storms survived', this.storms], ['Best winning margin', rec ? '+' + (me - him) : prev === null ? '—' : '+' + prev]],
    };
  }
}

// ================================================================ the overlay that runs a game
const INFO = {
  orbit: { icon: '🪐', title: 'ORBIT HOP', line: 'A trail of tiny planets, each with its own gravity. Run round them, jump at the glowing rings to fall onto the next one, ride the orange launch pads across the big gaps and light the beacon on the last planet.',
    keys: [['W S', '↑ ↓', 'Run forward · back'], ['A D', '← →', 'Turn'], ['SPACE', '', 'Jump · again in the air for a flip jump'], ['ESC', '', 'Pause']],
    tip: 'Shards float high: jump for them. Red spikes and purple moons cost 2 seconds. Gold shards take 2 seconds off.', act: '' },
  skyfall: { icon: '☁️', title: 'SKYFALL', line: 'The Gravity Thief flipped the sky. Fall UP from the garden to the upside-down Sky City, 2,400 m above, through rings and all the junk he stole.',
    keys: [['A D', '← →', 'Move left · right'], ['W S', '↑ ↓', 'Move away · closer'], ['ESC', '', 'Pause']],
    tip: 'Rings in a row build a combo and a burst of speed. Skim past junk for close-call points. Pink bubbles restore a shield.', act: '' },
  cube: { icon: '🧊', title: 'GRAVITY CUBE', line: 'A glass cube floating in the sky, and every wall is a floor. Walk off any edge to walk up the wall, flip to the ceiling, and grab more shards than the Gravity Thief.',
    keys: [['W S', '↑ ↓', 'Run forward · back'], ['A D', '← →', 'Turn'], ['SPACE', '', 'Jump · double jump'], ['SHIFT', 'E', 'FLIP gravity to the opposite wall'], ['ESC', '', 'Pause']],
    tip: `First to ${GC.goal} or most in ${GC.time} seconds wins. Run into the thief faster than he's going to knock a shard out of him. Watch for gravity storms!`, act: 'FLIP' },
};
const app = {
  sound: new Sound(), built: false, games: {}, phase: 'off', raf: 0, t: 0,
  keys: new Set(), pressed: new Set(),
  init() {
    if (this.built) return; this.built = true;
    const el = this.el = document.createElement('div'); el.className = 'arcade'; el.hidden = true;
    el.innerHTML = `<canvas class="arcade-canvas"></canvas><div class="arcade-flash"></div>
      <div class="arcade-hud">
        <div class="ah-row"><div class="ah-box ah-a"><small></small><b></b></div><div class="ah-box ah-b"><small></small><b></b></div><div class="ah-box ah-c"><small></small><b></b></div></div>
        <div class="ah-prog"><i class="me"></i><i class="th"></i></div>
        <div class="ah-pop"></div><div class="ah-big"></div>
        <button class="ah-pause" type="button" aria-label="Pause">❚❚</button>
      </div>
      <div class="arcade-card" hidden></div>
      <div class="arcade-touch"><div class="at-pad"><button data-t="ArrowUp" aria-label="Forward">▲</button><button data-t="ArrowLeft" aria-label="Left">◀</button><button data-t="ArrowRight" aria-label="Right">▶</button><button data-t="ArrowDown" aria-label="Back">▼</button></div>
        <div class="at-btns"><button data-t="ShiftLeft" class="at-act" aria-label="Flip">FLIP</button><button data-t="Space" class="big at-jump" aria-label="Jump">JUMP</button></div></div>`;
    document.body.appendChild(el);
    this.q = s => el.querySelector(s);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.q('.arcade-canvas'), antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.camera = new THREE.PerspectiveCamera(66, 16 / 9, .1, 3000);
    this.composer = new EffectComposer(this.renderer);
    this.pass = new RenderPass(new THREE.Scene(), this.camera); this.composer.addPass(this.pass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), .55, .4, .85); this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    addEventListener('resize', () => this.resize());
    addEventListener('keydown', e => this.key(e, true), true);
    addEventListener('keyup', e => this.key(e, false), true);
    addEventListener('blur', () => { this.keys.clear(); if (this.phase === 'play' || this.phase === 'count') this.pause(); });
    this.q('.ah-pause').addEventListener('click', () => this.pause());
    el.querySelectorAll('[data-t]').forEach(b => {
      const k = b.dataset.t;
      b.addEventListener('pointerdown', e => { e.preventDefault(); this.sound.init(); b.setPointerCapture?.(e.pointerId); b.classList.add('on'); this.keys.add(k); this.pressed.add(k); if (this.phase === 'intro' && k === 'Space') this.go(); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, () => { b.classList.remove('on'); this.keys.delete(k); }));
    });
  },
  get active() { return this.phase !== 'off'; },
  resize() {
    const w = innerWidth, h = innerHeight; this.renderer.setSize(w, h, false); this.composer.setSize(w, h);
    this.bloom.resolution.set(w / 2, h / 2); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  },
  key(e, down) {
    if (this.phase === 'off') return;
    e.stopPropagation();
    const c = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(c)) e.preventDefault();
    if (!down) { this.keys.delete(c); return; }
    if (e.repeat) return;
    this.sound.init();
    this.keys.add(c); this.pressed.add(c);
    if (c === 'Escape' || c === 'KeyP') { if (this.phase === 'play' || this.phase === 'count') this.pause(); else if (this.phase === 'paused') this.resume(); else if (this.phase === 'done' || this.phase === 'intro') this.exit(); return; }
    if (c === 'KeyM') { this.sound.setMuted(!this.sound.muted); this.popup(this.sound.muted ? 'SOUND OFF' : 'SOUND ON'); return; }
    if (c === 'KeyR' && (this.phase === 'done' || this.phase === 'paused')) { this.restart(); return; }
    if ((c === 'Space' || c === 'Enter') && this.phase === 'intro') { e.preventDefault(); this.go(); return; }
    if ((c === 'Space' || c === 'Enter') && this.phase === 'done' && this.doneT > 1) { e.preventDefault(); this.restart(); }
  },
  input() {
    const k = this.keys, has = (...a) => a.some(x => k.has(x)), hit = (...a) => a.some(x => this.pressed.has(x));
    const inp = {
      x: (has('ArrowRight', 'KeyD') ? 1 : 0) - (has('ArrowLeft', 'KeyA') ? 1 : 0),
      y: (has('ArrowUp', 'KeyW') ? 1 : 0) - (has('ArrowDown', 'KeyS') ? 1 : 0),
      jump: hit('Space'), action: hit('ShiftLeft', 'ShiftRight', 'KeyE', 'KeyK'),
    };
    this.pressed.clear(); return inp;
  },
  start(opts) {
    this.init(); this.opts = opts; this.sound.init();
    const G = { orbit: OrbitHop, skyfall: Skyfall, cube: GravityCube }[opts.game];
    if (!G) return;
    if (!this.games[opts.game]) this.games[opts.game] = new G(this);
    this.game = this.games[opts.game]; this.pass.scene = this.game.scene; this.game.scene.add(this.camera);
    this.el.hidden = false; this.el.dataset.game = opts.game; this.el.classList.toggle('has-act', !!INFO[opts.game].act);
    document.documentElement.classList.add('arcading');
    this.resize(); this.restart(true);
    cancelAnimationFrame(this.raf); this.last = performance.now(); this.raf = requestAnimationFrame(t => this.frame(t));
  },
  who() { return LOOKS[this.opts.who] && this.opts.who !== 'thief' ? this.opts.who : 'arduan'; },
  restart(intro) {
    this.game.reset(this.who());
    this.keys.clear(); this.pressed.clear(); this.shakeT = 0; this.finishIn = 0;
    this.q('.ah-big').textContent = ''; this.q('.ah-pop').className = 'ah-pop';
    if (intro) this.showIntro(); else this.count();
  },
  card(html, focus = '.ac-go') {
    const card = this.q('.arcade-card'); card.innerHTML = html; card.hidden = false;
    card.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => { this.sound.init(); this[b.dataset.do](); }));
    card.querySelector(focus)?.focus({ preventScroll: true });
  },
  showIntro() {
    this.phase = 'intro'; this.introT = 0;
    const I = INFO[this.game.key], b = best.get(this.game.key);
    const bestTxt = b === null ? '' : this.game.key === 'orbit' ? `Your best: ${fmt(b)}` : this.game.key === 'skyfall' ? `Your high score: ${Math.round(b).toLocaleString('en')}` : `Your best win: by ${b}`;
    this.card(`<p class="ac-kicker">${I.icon} GRAVITY ARCADE · playing as ${LOOKS[this.who()].name}</p><h2>${I.title}</h2><p class="ac-line">${I.line}</p>
      <ul class="ac-keys">${I.keys.map(([a, b2, d]) => `<li><span>${a.split(' ').map(x => `<kbd>${x}</kbd>`).join('')}${b2 ? b2.split(' ').map(x => `<kbd>${x}</kbd>`).join('') : ''}</span>${d}</li>`).join('')}</ul>
      <p class="ac-tip">${I.tip}</p>${bestTxt ? `<p class="ac-best">${bestTxt}</p>` : ''}
      <div class="ac-btns"><button class="ac-go" type="button" data-do="go">Play · <kbd>SPACE</kbd></button><button class="ac-out" type="button" data-do="exit">Back to Celedonia · <kbd>ESC</kbd></button></div>`);
  },
  go() { if (this.phase !== 'intro') return; this.q('.arcade-card').hidden = true; this.count(); },
  count() { this.phase = 'count'; this.countT = 3.2; this.lastBeep = 4; this.q('.arcade-card').hidden = true; },
  pause() {
    if (this.phase !== 'play' && this.phase !== 'count') return;
    this.prevPhase = this.phase; this.phase = 'paused'; this.sound.stopMusic();
    this.card(`<h2>PAUSED</h2><div class="ac-btns"><button class="ac-go" type="button" data-do="resume">Resume · <kbd>ESC</kbd></button><button class="ac-re" type="button" data-do="restart">Restart · <kbd>R</kbd></button><button class="ac-out" type="button" data-do="exit">Back to Celedonia</button></div>`);
  },
  resume() { if (this.phase !== 'paused') return; this.phase = this.prevPhase; this.q('.arcade-card').hidden = true; if (this.phase === 'play') this.sound.startMusic(this.game.key); this.last = performance.now(); },
  finish(delay = 1.5) { this.finishIn = delay; },
  showResults() {
    this.phase = 'done'; this.doneT = 0; this.sound.stopMusic();
    const r = this.game.results();
    this.card(`<p class="ac-kicker">${INFO[this.game.key].icon} ${this.game.title}</p><h2 class="${r.win ? 'ac-win' : ''}">${r.head}</h2><p class="ac-line">${r.sub}</p>
      <dl class="ac-stats">${r.stats.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      <div class="ac-btns"><button class="ac-go" type="button" data-do="restart">Play again · <kbd>R</kbd></button><button class="ac-out" type="button" data-do="exit">Back to Celedonia · <kbd>ESC</kbd></button></div>`);
  },
  exit() {
    this.phase = 'off'; this.sound.stopMusic(); cancelAnimationFrame(this.raf);
    this.el.hidden = true; document.documentElement.classList.remove('arcading'); this.keys.clear();
    const cb = this.opts && this.opts.onExit; if (cb) cb(this.game.key);
  },
  popup(text, kind = '') { const el = this.q('.ah-pop'); el.textContent = text; el.className = 'ah-pop'; void el.offsetWidth; el.className = `ah-pop on ${kind}`; },
  big(text) { const b = this.q('.ah-big'); b.textContent = text; b.className = 'ah-big'; void b.offsetWidth; b.className = 'ah-big on'; },
  flash(color) { const f = this.q('.arcade-flash'); f.style.transition = 'none'; f.style.background = color; f.style.opacity = 1; void f.offsetWidth; f.style.transition = 'opacity .5s'; f.style.opacity = 0; },
  shake(a) { this.shakeT = Math.max(this.shakeT, reduceMotion ? a * .2 : a); },
  frame(now) {
    this.raf = requestAnimationFrame(t => this.frame(t));
    const dt = Math.min(.05, (now - this.last) / 1000 || 0); this.last = now;
    if (this.phase === 'paused') { this.composer.render(); return; }
    this.t += dt;
    const g = this.game, inp = this.input();
    let intro;
    if (this.phase === 'intro') { this.introT += dt; intro = 0; }
    if (this.phase === 'count') {
      this.countT -= dt; intro = clamp(1 - (this.countT - .2) / 3, 0, 1);
      const n = Math.ceil(this.countT - .2);
      if (n !== this.lastBeep && n >= 1 && n <= 3) { this.lastBeep = n; this.sound.fx('beep'); this.big(String(n)); }
      if (this.countT <= .2) { this.phase = 'play'; this.sound.fx('go'); this.big('GO!'); this.sound.startMusic(g.key); }
    }
    g.update(dt, inp, this.phase === 'play' || this.phase === 'done');
    if (this.finishIn > 0) { this.finishIn -= dt; if (this.finishIn <= 0) this.showResults(); }
    if (this.phase === 'done') this.doneT += dt;
    const cam = g.camera(this.camera, dt, this.phase === 'play' || this.phase === 'done' ? undefined : intro);
    const fovT = 64 + Math.max(0, (cam.speed || 0) - 20) * .9 + (cam.boosting ? 8 : 0);
    this.camera.fov += (clamp(fovT, 60, 96) - this.camera.fov) * damp(dt, 4); this.camera.updateProjectionMatrix();
    if (this.shakeT > 0) { this.shakeT = Math.max(0, this.shakeT - dt); const a = this.shakeT * .35; this.camera.position.x += (Math.random() - .5) * a; this.camera.position.y += (Math.random() - .5) * a; this.camera.position.z += (Math.random() - .5) * a; }
    this.bloom.strength = g.bloom ?? .55;
    this.composer.render();
    this.drawHud();
  },
  drawHud() {
    const h = this.game.hud(), q = this.q;
    ['a', 'b', 'c'].forEach(k => { const [l, v] = h[k], box = q('.ah-' + k), key = l + v; if (box._k !== key) { box._k = key; box.firstElementChild.textContent = l; box.lastElementChild.innerHTML = v; } });
    q('.ah-prog .me').style.width = (clamp(h.prog || 0, 0, 1) * 100).toFixed(1) + '%';
    const th = q('.ah-prog .th'); th.hidden = h.prog2 === undefined; if (h.prog2 !== undefined) th.style.width = (clamp(h.prog2, 0, 1) * 100).toFixed(1) + '%';
  },
};

// the town opens a game with GravityArcade.start({ game: 'orbit' | 'skyfall' | 'cube', who, onExit })
export const Arcade = {
  start: opts => app.start(opts),
  get active() { return app.active; },
  games: ['orbit', 'skyfall', 'cube'],
  get debug() { return app; },
};
window.GravityArcade = Arcade;
