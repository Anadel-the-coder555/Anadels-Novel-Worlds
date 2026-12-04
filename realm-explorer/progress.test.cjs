// The save file: Sparks, best stars, places and stickers, and that they survive a reload.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function boot(store) {
  const sandbox = { Date, Math, Number, String, Object, Array, JSON, setTimeout() {},
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    document: { getElementById: () => null } };
  sandbox.window = sandbox;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'progress.js'), 'utf8'), sandbox);
  return sandbox.EmberProgress;
}

const store = {};
let P = boot(store);
assert.equal(P.sparks(), 0);

// the first game: 1 star = 3 + 2 + 4 = 9 Sparks, plus the "first steps" sticker
let r = P.award({ key: 'kitchen:bake', name: 'Bake', icon: 'x', stars: 1, season: 'winter' });
assert.equal(r.sparks, 9); assert.equal(r.newBest, true);
assert.equal(r.stickers.map(s => s.id).sort().join(), 'first,winter');
// a repeat at the same level pays only for taking part and the stars: 3 + 2
r = P.award({ key: 'kitchen:bake', name: 'Bake', icon: 'x', stars: 1 });
assert.equal(r.sparks, 5); assert.equal(r.newBest, false); assert.equal(r.stickers.length, 0);
// improving to 3 stars pays for the two new ones: 3 + 6 + 8 = 17, and the three-stars sticker
r = P.award({ key: 'kitchen:bake', name: 'Bake', icon: 'x', stars: 3 });
assert.equal(r.sparks, 17); assert.equal(r.prev, 1); assert.ok(r.stickers.some(s => s.id === 'three'));
// a worse run never lowers the best
P.award({ key: 'kitchen:bake', name: 'Bake', icon: 'x', stars: 1 });
assert.equal(P.state().best['kitchen:bake'], 3);
assert.equal(P.state().plays['kitchen:bake'], 4);
// games with no stars: a flat reward, still counted as played
r = P.award({ key: 'boating:boat', name: 'Sail', icon: 'x', stars: null });
assert.equal(r.sparks, 6); assert.equal(r.stars, null); assert.equal(P.state().plays['boating:boat'], 1);
// stars outside 0..3 are clamped
assert.equal(P.award({ key: 'a:b', name: 'B', icon: 'x', stars: 9 }).stars, 3);

// places pay once each
assert.equal(P.visit('Lilac Fields', { quiet: true }), 2);
assert.equal(P.visit('Lilac Fields', { quiet: true }), 0);
assert.equal(P.visit('', { quiet: true }), 0);

// Sparks add up, and lifetime earnings keep counting
const total = P.sparks();
assert.equal(total, 9 + 5 + 17 + 5 + 6 + 21 + 2 );
assert.equal(P.state().earned, total);

// it all survives a reload
const P2 = boot(store);
assert.equal(P2.sparks(), total);
assert.equal(P2.state().best['kitchen:bake'], 3);
assert.ok(P2.state().places['Lilac Fields']);
assert.ok(P2.state().stickers.first);

// the Realm Book's percentage: games + places + stickers
P2._test.setCtx({ games: { kitchen: { title: 'Kitchen', games: [{ id: 'bake' }, { id: 'cook' }, { id: 'x', out: 'picnic' }] } }, places: ['Lilac Fields', 'Treehouse'] });
const prog = P2._test.progressOf();
assert.equal(prog.games.length, 2, 'games that lead out to the realm are not counted');
assert.equal(prog.played, 1); assert.equal(prog.found, 1);
assert.ok(prog.pct > 0 && prog.pct < 100);

// a damaged save file starts fresh rather than breaking the game
store['realm-ember-progress'] = '{not json';
assert.equal(boot(store).sparks(), 0);
console.log('progress tests passed');
