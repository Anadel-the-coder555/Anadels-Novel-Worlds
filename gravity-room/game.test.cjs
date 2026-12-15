// Free roam and the race portals, with the real game code and a minimal DOM.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const nodes = [], handlers = {};
const drawing = new Proxy({
  measureText: text => ({ width: text.length * 8 }),
  createRadialGradient: () => ({ addColorStop() {} }),
}, { get: (o, k) => o[k] || (() => {}) });
function element(id) {
  const node = { id, dataset: {}, style: {}, hidden: false, classList: { add() {}, remove() {} },
    setAttribute() {}, addEventListener(k, f) { this[k] = f; }, focus() {},
    getBoundingClientRect: () => ({ width: 960 }), getContext: () => drawing };
  nodes.push(node); return node;
}
const get = id => nodes.find(n => n.id === id) || element(id);
const races = [];
const sandbox = { console, Math: Object.assign(Object.create(Math), { random: () => .5 }), Number, String, Promise, Error, Set,
  localStorage: { getItem() {}, setItem() {} }, setTimeout() {}, clearTimeout() {},
  matchMedia: () => ({ matches: false }), ResizeObserver: class { observe() {} },
  document: { getElementById: get, querySelectorAll: () => [], fonts: { load: async () => {} } },
  window: { devicePixelRatio: 1, GravityRace: { start: o => races.push(o) } },
  Image: class { set src(v) { this.width = 1620; this.height = 540; this.onload(); } },
  addEventListener: (k, f) => handlers[k] = f,
  requestAnimationFrame() {},
};
let source = fs.readFileSync(path.join(__dirname, 'game.js'), 'utf8');
assert.doesNotMatch(source, /GravityCup|Adventure|storyOn|spawnStars/, 'the cup and the shard adventure are gone');
source = source.replace(/\}\)\(\);\s*$/, `globalThis.testGame = {
  boys, update, render, goThrough, swap, arriveIn: k => { pendingTo = k; arrive(); },
  getRoom: () => roomK, getControl: () => ctrl.arrows, isRacing: () => racing, ROOMS, getW: () => worldW, getFY: () => FY
}; })();`);
vm.runInNewContext(source, sandbox);
setImmediate(() => {
  const g = sandbox.testGame;
  g.update(.04); g.render();
  assert.equal(g.getRoom(), 'arduan');
  // both portals exist, in places you walk to
  const portals = Object.entries(g.ROOMS).flatMap(([k, r]) => r.doors.filter(d => d.game).map(d => [k, d.game]));
  assert.deepEqual(portals.sort(), [['atrium', 'tube'], ['sky', 'skyline']]);
  for (const [room, game] of [['sky', 'skyline'], ['atrium', 'tube']]) {
    g.arriveIn(room); assert.equal(g.getRoom(), room);
    const door = g.ROOMS[room].doors.find(d => d.game), me = g.boys[g.getControl()];
    Object.assign(me, { mode: "surf", surf: "floor", ang: 0 }); me.p[0] = door.x * g.getW(); me.p[1] = g.getFY();
    g.update(.04); g.render();
    g.goThrough();
    assert.equal(g.isRacing(), true, `${game} portal starts a race`);
    const opts = races[races.length - 1];
    assert.equal(opts.game, game); assert.equal(opts.runner, g.getControl());
    const before = [...me.p]; g.update(1); assert.deepEqual([...me.p], before, 'the city holds still during a race');
    opts.onExit(); assert.equal(g.isRacing(), false);
  }
  g.swap(); assert.equal(g.getControl(), 'lucio');
  console.log('Free roam passed: no cup or shard game, two race portals launch the right race with the current runner, the city pauses and resumes.');
});
