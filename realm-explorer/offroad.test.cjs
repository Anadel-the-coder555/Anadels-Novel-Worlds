const assert = require('node:assert/strict');
const O = require('./offroad.js');
let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;   // the same "random" every run
// a ride lasts its time, then ends
let S = O.create(rand); let n = 0;
while (!S.over && n++ < 5000) O.step(S, .02);
assert(S.over && Math.abs(S.t - O.DURATION) < .1, 'the ride ends after about 40 seconds');
// lanes: ↑ ↓ move one lane and stop at the edges
S = O.create(rand); O.nudge(S, -1); O.nudge(S, -1); O.nudge(S, -1); assert.equal(S.lane, 0);
O.nudge(S, 1); O.nudge(S, 1); O.nudge(S, 1); O.nudge(S, 1); O.nudge(S, 1); assert.equal(S.lane, O.LANES - 1);
// there is always a free lane: never every lane blocked at once
for (let i = 0; i < 400; i++) { S = O.create(rand); S.t = i % 40; O.spawn(S); const blocked = new Set(S.things.filter(t => t.kind !== 'star').map(t => t.lane)); assert(blocked.size < O.LANES, 'always a way through'); assert(blocked.size >= 1); }
// a rock in your lane is a hit (and slows you); a star is caught; neither counts twice
S = O.create(rand); S.things = [{ kind: 'rock', lane: 1, x: 250 + 400 * .3 }, { kind: 'star', lane: 1, x: 250 + 400 * .3 + 300 }];
O.step(S, .016); assert.equal(S.hits, 1); assert(S.stun > 0); O.step(S, .016); assert.equal(S.hits, 1, 'one bump, one hit');
S.things = [{ kind: 'star', lane: 1, x: 250 + 400 * .3 }]; O.step(S, .016); assert.equal(S.collected, 1); assert.equal(S.things.length, 0, 'a caught star is gone');
S.things = [{ kind: 'rock', lane: 3, x: 250 + 400 * .3 }]; S.stun = 0; O.step(S, .016); assert.equal(S.hits, 1, 'a rock in another lane is missed');
// stars for a good ride
assert.equal(O.starsFor({ collected: 13, hits: 1 }), 3); assert.equal(O.starsFor({ collected: 8, hits: 4 }), 2); assert.equal(O.starsFor({ collected: 0, hits: 9 }), 1, 'everyone gets at least one');
// a whole ride played by "always stay in the lane with nothing in it" finishes with stars
S = O.create(rand);
while (!S.over) {
  const danger = l => S.things.some(t => t.kind !== 'star' && t.lane === l && t.x > 200 && t.x < 800);
  if (danger(S.lane)) { const alt = [0, 1, 2, 3].filter(l => !danger(l)).sort((a, b) => Math.abs(a - S.lane) - Math.abs(b - S.lane))[0]; if (alt !== undefined) O.nudge(S, Math.sign(alt - S.lane)); }
  O.step(S, .016);
}
assert(O.starsFor(S) >= 1);
console.log('offroad tests passed');
