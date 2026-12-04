// Time of day: activities move the day along, a new day brings a new theme and wish, shops close in the evening.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');

function boot(store, search = '') {
  const sandbox = { Date, Math, Number, String, Object, Array, JSON, URLSearchParams, location: { search }, setTimeout() {},
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    document: { getElementById: () => null } };
  sandbox.window = sandbox;
  vm.runInNewContext(read('progress.js'), sandbox);
  vm.runInNewContext(read('day.js'), sandbox);
  return { D: sandbox.EmberDay, G: sandbox.EmberProgress };
}

const store = {};
let { D, G } = boot(store);
let t = D.today();
assert.equal(t.day, 1); assert.equal(t.name, 'Morning'); assert.equal(t.pips.total, 6);

// two activities fill the morning
let f = D.activity(); assert.equal(f.slotChanged, false);
assert.equal(D.today().used, 1);
D.activity();
assert.equal(D.today().name, 'Afternoon'); assert.equal(D.today().used, 0);
assert.deepEqual({ ...D.consume() }, { slotChanged: true, newDay: false });
assert.deepEqual({ ...D.consume() }, { slotChanged: false, newDay: false }, 'announced once');
// the evening: shops close
D.activity(); D.activity();
assert.equal(D.today().name, 'Evening');
assert.equal(D.isOpen('dress'), false); assert.equal(D.isOpen('kitchen'), true);
D.consume();
// after the evening, night falls and it is a new day
D.activity(); D.activity();
f = D.consume();
assert.equal(f.newDay, true); assert.equal(D.today().day, 2); assert.equal(D.today().name, 'Morning');
assert.equal(D.isOpen('dress'), true);
// resting passes a part of the day without an activity
D.rest(); assert.equal(D.today().name, 'Afternoon');

// every day has a theme and a wish, the same each time it is asked, and never the same theme two days running
for (let day = 1; day < 200; day++) {
  assert.notEqual(D._test.themeIndex(day), D._test.themeIndex(day + 1), `day ${day} and ${day + 1} differ`);
  assert.equal(D._test.wishKey(day), D._test.wishKey(day));
}
const keys = new Set(Array.from({ length: 60 }, (_, i) => D._test.wishKey(i + 1)));
assert.ok(keys.size >= 10, 'a good variety of wishes over two months: ' + keys.size);

// the wish: granted once a day for 12 Sparks
const wish = D.today().wish.key, before = G.sparks();
assert.equal(D.played('nothing:here'), null);
const got = D.played(wish);
assert.equal(got.reward, 12); assert.equal(G.sparks(), before + 12);
assert.equal(D.played(wish), null, 'only once a day');
assert.equal(D.today().wish.done, true);

// it survives a reload, and the address can jump to a time of day
assert.equal(boot(store).D.today().day, 2);
assert.equal(boot(store, '?time=evening').D.today().name, 'Evening');
assert.equal(boot(store, '?day=9').D.today().day, 9);
store['realm-ember-day'] = '{nope';
assert.equal(boot(store).D.today().day, 1);

// every wish names a real game (this is what would silently break if a game were renamed)
const sb = { Math, Number, String, Object, Array, Set, JSON, matchMedia: () => ({ matches: false }), Image: class { set src(v) {} },
  document: { getElementById: () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, append() {}, setAttribute() {}, addEventListener() {}, focus() {}, querySelector: () => ({}), querySelectorAll: () => [] }), createElement: () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, append() {}, setAttribute() {}, addEventListener() {} }) }, addEventListener() {} };
sb.window = sb;
vm.runInNewContext(read('scenes.js'), sb);
const HUBS = sb.EmberScenes.HUBS, real = new Set(Object.entries(HUBS).flatMap(([h, v]) => v.games.map(g => `${h}:${g.id}`)));
for (const th of D.THEMES) for (const k of th.wish) assert.ok(real.has(k), `${th.id}: ${k} is a real game`);
// and so does every shop that closes
for (const shop of ['carpenter', 'dress', 'haberdashery', 'shoes', 'toys', 'books']) assert.ok(HUBS[shop], shop + ' exists');
console.log('day tests passed');
