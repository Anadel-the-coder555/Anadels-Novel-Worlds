const assert = require('node:assert/strict');
const D = require('./day.js');
assert.equal(D.DAY_LEN, 480, 'a full day is eight minutes');
assert.deepEqual([0, 149, 150, 329, 330, 479].map(D.phaseAt), ['morning', 'morning', 'afternoon', 'afternoon', 'night', 'night']);
assert.equal(D.planFor(1).id, 'zen-waltz', 'the first day is Zen’s');
const ids = []; for (let n = 1; n <= 200; n++) ids.push(D.planFor(n).id);
for (let n = 1; n < ids.length; n++) assert.notEqual(ids[n], ids[n - 1], 'never the same plan two days running');
assert(new Set(ids).size === D.EVENTS.length, 'every kind of day turns up');
assert.equal(D.planFor(7), D.planFor(7), 'a day is the same every time it is asked');
// shopkeepers: the shop is shut only on the day its keeper visits, and every event has what the game needs
const lor = D.EVENTS.find(e => e.id === 'lorelei-ribbons');
assert.equal(D.closedShop(lor, 'dress').name, 'Lorelei');
assert.equal(D.closedShop(lor, 'toys'), null);
assert.equal(D.closedShop(D.EVENTS[0], 'dress'), null);
for (const e of D.EVENTS) {
  assert(e.guests.length && e.intro.length && e.done, e.id);
  assert(e.target && e.goal && e.arrive, e.id + ' always gives you somewhere to go');
  assert(e.then || e.back, e.id + ' says what to do on arriving');
  if (e.back) assert(e.thanks);
  e.guests.forEach(g => assert(g.who != null || (g.img && g.shop), e.id + ' guest'));
}
// the one box at the bottom
const stateOf = (stage, phase, plan = D.EVENTS[0]) => D.goalFor({ stage, plan, phase });
assert(/dressed/.test(stateOf('dress', 'morning')) && /Lila-Bella/.test(stateOf('dress', 'morning')));
assert(/Zen is waiting.*castle foyer/.test(stateOf('greet', 'morning')));
assert(/^Zen and Cashamir are waiting/.test(stateOf('greet', 'morning', D.EVENTS.find(e => e.id === 'zen-cashamir'))));
assert(/Enjoy the rest of the day with Zen/.test(stateOf('free', 'afternoon')), 'friends keep you company');
assert(/tell Lorelei/.test(stateOf('return', 'afternoon', lor)));
assert(/ballroom/.test(stateOf('do', 'afternoon')));
assert(/bed/.test(stateOf('free', 'night')));
assert.equal(D.goalFor({ stage: 'dress', plan: D.EVENTS[0], phase: 'night', asleep: true }), '');
console.log('day tests passed');
