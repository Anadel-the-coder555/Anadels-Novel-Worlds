// Free roam in the 2D game (classic.html), with the real game code and a minimal DOM.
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
const sandbox = { console, Math: Object.assign(Object.create(Math), { random: () => .5 }), Number, String, Promise, Error, Set,
  localStorage: { getItem() {}, setItem() {} }, setTimeout() {}, clearTimeout() {},
  matchMedia: () => ({ matches: false }), ResizeObserver: class { observe() {} },
  document: { getElementById: get, querySelectorAll: () => [], fonts: { load: async () => {} } },
  window: { devicePixelRatio: 1 },
  Image: class { set src(v) { this.width = 1620; this.height = 540; this.onload(); } },
  addEventListener: (k, f) => handlers[k] = f,
  requestAnimationFrame() {},
};
let source = fs.readFileSync(path.join(__dirname, 'game.js'), 'utf8');
assert.doesNotMatch(source, /GravityCup|Adventure|storyOn|spawnStars/, 'the cup and the shard adventure are gone');
source = source.replace(/\}\)\(\);\s*$/, `globalThis.testGame = {
  boys, update, render, goThrough, swap, arriveIn: k => { pendingTo = k; arrive(); },
  getRoom: () => roomK, getControl: () => ctrl.arrows, ROOMS, getW: () => worldW, getFY: () => FY
}; })();`);
vm.runInNewContext(source, sandbox);
setImmediate(() => {
  const g = sandbox.testGame;
  g.update(.04); g.render();
  assert.equal(g.getRoom(), 'arduan');
  // the 3D races live in Celedonia now: no race portals here, and every door leads to a room
  const portals = Object.values(g.ROOMS).flatMap(r => r.doors.filter(d => d.game));
  assert.equal(portals.length, 0, 'no race portals in the 2D game');
  for (const [k, r] of Object.entries(g.ROOMS)) for (const d of r.doors) assert.ok(g.ROOMS[d.to], `${k}: door to ${d.to}`);
  for (const room of ['sky', 'atrium']) { g.arriveIn(room); assert.equal(g.getRoom(), room); g.update(.04); g.render(); }
  g.swap(); assert.equal(g.getControl(), 'lucio');
  console.log('Free roam passed: no cup or shard game, no race portals, every door leads to a room.');
});
