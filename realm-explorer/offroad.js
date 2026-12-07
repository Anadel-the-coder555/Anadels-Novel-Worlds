// The off-road sleigh ride: a game that sometimes breaks out on a sleigh ride, when the driver spots a shortcut across the snow.
// Ember does not drive: her friends ride along and the driver steers where the party points. Press ↑ / ↓ (or tap above or below
// the sleigh) to point the way: dodge rocks, trees and drifts, and catch the glittering stars.
//
//   EmberOffroad.start({ passengers, drawSleigh, bg, say, onEnd })   begins a ride (about 40 seconds)
//   EmberOffroad.update(dt) / render(ctx) / nudge(±1) / active()     the game loop calls these while it is running
// onEnd gets { stars: 1-3, collected, hits }. Everything the sleigh looks like is drawn by `drawSleigh` (so the picture, the
// driver and the friends in the seats all come from game.js); this file draws the track, the obstacles and the numbers.
(function (root) {
'use strict';
const VW = 960, VH = 540;
const LANES = 4, LANE_Y = [418, 456, 494, 530], LANE_SCALE = [.58, .7, .84, 1], SLEIGH_X = 250, SLEIGH_W = 400;
const DURATION = 40, HOLD = 2;            // seconds of riding, and a moment's pause at the end
const THINGS = { rock: { hit: true, w: 46, h: 34 }, tree: { hit: true, w: 54, h: 96 }, drift: { hit: true, w: 80, h: 30 }, star: { hit: false, w: 34, h: 34 } };

// ---- the rules (pure: no drawing) ----
function create(rand = Math.random) {
  return { t: 0, lane: 1, laneY: LANE_Y[1], dist: 0, speed: 250, stun: 0, hits: 0, collected: 0, things: [], spawnIn: 1.6, rand, over: false, hold: 0, events: [] };
}
const nudge = (S, d) => { if (S && !S.over) S.lane = Math.max(0, Math.min(LANES - 1, S.lane + d)); };
function spawn(S) {
  const free = [0, 1, 2, 3].sort(() => S.rand() - .5), pick = () => free.pop();
  const blocked = 1 + (S.rand() < Math.min(.55, .2 + S.t / 90) ? 1 : 0);   // one or two lanes blocked, never all four
  for (let i = 0; i < blocked; i++) S.things.push({ kind: ['rock', 'tree', 'drift'][Math.floor(S.rand() * 3)], lane: pick(), x: VW + 80 });
  if (S.rand() < .75) S.things.push({ kind: 'star', lane: pick(), x: VW + 80 + S.rand() * 120 });
}
function step(S, dt) {
  if (S.over) return;
  S.t += dt;
  if (S.t >= DURATION) { S.over = true; return; }
  S.stun = Math.max(0, S.stun - dt);
  const target = S.stun > 0 ? 120 : 250 + S.t * 3;                     // a bump slows the sleigh, then it picks up again
  S.speed += (target - S.speed) * Math.min(1, dt * 4);
  S.dist += S.speed * dt;
  S.laneY += (LANE_Y[S.lane] - S.laneY) * Math.min(1, dt * 9);
  S.spawnIn -= dt;
  if (S.spawnIn <= 0) { spawn(S); S.spawnIn = Math.max(.55, 1.15 - S.t / 70) + S.rand() * .3; }
  const here = Math.round(((S.laneY - LANE_Y[0]) / (LANE_Y[3] - LANE_Y[0])) * (LANES - 1));   // the lane the sleigh is in right now, not the one it is heading for
  for (const o of S.things) {
    o.x -= S.speed * dt;
    if (o.done || o.lane !== here || Math.abs(o.x - SLEIGH_X - SLEIGH_W * .3) > 58) continue;
    o.done = true;
    if (THINGS[o.kind].hit) { if (S.stun <= 0) { S.hits++; S.stun = .9; S.events.push('hit'); } }
    else { S.collected++; S.events.push('star'); }
  }
  S.things = S.things.filter(o => o.x > -120 && !(o.done && !THINGS[o.kind].hit));
}
const starsFor = S => S.collected >= 12 && S.hits <= 2 ? 3 : S.collected >= 7 ? 2 : 1;
const api = { LANES, LANE_Y, DURATION, create, nudge, step, starsFor, spawn };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (!root || !root.document) return;

// ---- the game: drawing it, and handing back to game.js ----
let S = null, opts = null;
function start(o) {
  opts = o; S = create(); S.said = 0;
  S.cue = [[.5, 'Driver: Hold on tight! There’s a shortcut across the snow fields.'], [9, 'Driver: Point me the way, Ember! Round the rocks and trees.'], [24, 'Driver: Nearly there! Keep catching those stars.']];
}
const active = () => !!S;
function finish() { const r = { stars: starsFor(S), collected: S.collected, hits: S.hits }; const cb = opts.onEnd; S = null; cb(r); }
function update(dt) {
  if (!S) return;
  if (S.over) { S.hold += dt; if (S.hold >= HOLD) finish(); return; }
  step(S, dt);
  for (const ev of S.events.splice(0)) opts.say(ev === 'hit' ? 'Everyone: Whoa! That was close!' : ['Lila-Bella: A star!', 'Cashamir: Well caught!', 'Zen: Splendid!', 'Brielle: Got it!'][Math.floor(Math.random() * 4)]);
  while (S.said < S.cue.length && S.t >= S.cue[S.said][0]) opts.say(S.cue[S.said++][1]);
}
function drawThing(ctx, o) {
  const k = LANE_SCALE[o.lane], y = LANE_Y[o.lane], T = THINGS[o.kind], x = o.x, w = T.w * k, h = T.h * k;
  ctx.fillStyle = 'rgba(30,40,70,.2)'; ctx.beginPath(); ctx.ellipse(x, y + 2, w * .6, 6 * k, 0, 0, 7); ctx.fill();
  if (o.kind === 'rock') {
    ctx.fillStyle = '#7b8190'; ctx.beginPath(); ctx.ellipse(x, y - h * .45, w * .55, h * .5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f4f8ff'; ctx.beginPath(); ctx.ellipse(x - w * .05, y - h * .78, w * .4, h * .22, 0, 0, 7); ctx.fill();
  } else if (o.kind === 'tree') {
    ctx.fillStyle = '#5b4332'; ctx.fillRect(x - w * .06, y - h * .2, w * .12, h * .2);
    for (let i = 0; i < 3; i++) {
      const top = y - h + i * h * .27, bw = w * (.5 + i * .25);
      ctx.fillStyle = '#2f5a45'; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + bw * .5, top + h * .38); ctx.lineTo(x - bw * .5, top + h * .38); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4f8ff'; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + bw * .27, top + h * .2); ctx.lineTo(x - bw * .27, top + h * .2); ctx.closePath(); ctx.fill();
    }
  } else if (o.kind === 'drift') {
    ctx.fillStyle = '#e9f0fb'; ctx.beginPath(); ctx.ellipse(x, y - h * .3, w * .55, h * .6, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#c9d6ea'; ctx.beginPath(); ctx.ellipse(x + w * .1, y - h * .1, w * .45, h * .2, 0, 0, 7); ctx.fill();
  } else {
    const pulse = 1 + Math.sin(S.t * 6 + x * .02) * .12;
    ctx.save(); ctx.translate(x, y - h * 1.1); ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffe58a'; ctx.strokeStyle = '#d29a2b'; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? h * .22 : h * .55, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
}
function render(ctx) {
  if (!S) return;
  const bg = opts.bg, bw = bg.width * 600 / bg.height, off = (S.dist * .12) % bw;   // the far hills drift slowly past
  ctx.drawImage(bg, -off, -24, bw, 600); ctx.drawImage(bg, bw - off - 1, -24, bw, 600);
  const g = ctx.createLinearGradient(0, 380, 0, VH); g.addColorStop(0, 'rgba(244,248,255,0)'); g.addColorStop(.25, 'rgba(244,248,255,.8)'); g.addColorStop(1, 'rgba(226,236,250,.96)');
  ctx.fillStyle = g; ctx.fillRect(0, 380, VW, VH - 380);
  ctx.strokeStyle = 'rgba(150,170,205,.35)'; ctx.lineWidth = 2;   // runner tracks in the snow
  LANE_Y.forEach((y, i) => { const dash = 60 * LANE_SCALE[i]; ctx.setLineDash([dash, dash * .8]); ctx.lineDashOffset = (S.dist * LANE_SCALE[i]) % (dash * 1.8); ctx.beginPath(); ctx.moveTo(0, y + 2); ctx.lineTo(VW, y + 2); ctx.stroke(); });
  ctx.setLineDash([]);
  const drawables = [...S.things.map(o => ({ y: LANE_Y[o.lane], f: () => drawThing(ctx, o) })), { y: S.laneY, f: () => {
    const k = (S.laneY - LANE_Y[0]) / (LANE_Y[3] - LANE_Y[0]), sc = LANE_SCALE[0] + (1 - LANE_SCALE[0]) * k, jolt = S.stun > 0 ? Math.sin(S.t * 60) * 3 : 0;
    opts.drawSleigh(ctx, SLEIGH_X, S.laneY + jolt, SLEIGH_W * sc, Math.floor(S.t * 12) % 8);
  } }].sort((a, b) => a.y - b.y);   // nearer things are drawn in front
  drawables.forEach(d => d.f());
  // the numbers
  ctx.save(); ctx.font = '700 22px "Alegreya Sans", sans-serif'; ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(244,231,201,.94)'; ctx.fillRect(16, 70, 190, 40);
  ctx.fillStyle = '#4a3418'; ctx.fillText('★ ' + S.collected + '   💥 ' + S.hits, 28, 98);
  ctx.fillStyle = 'rgba(244,231,201,.94)'; ctx.fillRect(VW - 216, 76, 200, 14);
  ctx.fillStyle = '#d8a446'; ctx.fillRect(VW - 214, 78, 196 * Math.min(1, S.t / DURATION), 10);
  if (S.t < 4) { ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(244,231,201,.94)'; ctx.fillRect(VW / 2 - 250, 120, 500, 42); ctx.fillStyle = '#4a3418'; ctx.font = '600 20px "Alegreya Sans", sans-serif'; ctx.fillText('↑ ↓ (or tap above / below the sleigh) to point the way', VW / 2, 148); }
  if (S.over) { ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(244,231,201,.96)'; ctx.fillRect(VW / 2 - 220, 200, 440, 90); ctx.fillStyle = '#4a3418'; ctx.font = '700 34px "IM Fell English", serif'; ctx.fillText('Journey’s end!', VW / 2, 242); ctx.font = '600 22px "Alegreya Sans", sans-serif'; ctx.fillText('★ ' + S.collected + ' stars caught  ·  ' + '★'.repeat(starsFor(S)) + '☆'.repeat(3 - starsFor(S)), VW / 2, 274); }
  ctx.restore();
}
root.EmberOffroad = { start, update, render, active, nudge: d => nudge(S, d), skip: () => { if (S) { S.over = true; S.hold = HOLD; } }, laneOf: y => { if (!S) return 0; return y < S.laneY - 20 ? -1 : y > S.laneY + 20 ? 1 : 0; } };
})(typeof window !== 'undefined' ? window : this);
