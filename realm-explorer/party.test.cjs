// The party roster, meeting friends, and the "A day with…" chapters.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = f => fs.readFileSync(path.join(__dirname, f), 'utf8');

function el() {
  const e = { style: {}, dataset: {}, hidden: false, children: [], className: '', innerHTML: '', classList: { add() {}, remove() {}, toggle() {} },
    appendChild(c) { this.children.push(c); return c; }, setAttribute() {}, addEventListener() {}, focus() {},
    querySelector: () => el(), querySelectorAll: () => [] };
  return e;
}
function boot(store, search = '') {
  const stage = el();
  const sandbox = { Date, Math, Number, String, Object, Array, JSON, URLSearchParams, location: { search }, setTimeout() {},
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
    document: { getElementById: () => stage, createElement: () => el(), body: el() } };
  sandbox.window = sandbox;
  vm.runInNewContext(read('progress.js'), sandbox);
  vm.runInNewContext(read('party.js'), sandbox);
  const said = [], lead = [];
  sandbox.EmberParty.init({ portrait: () => '', say: t => said.push(t), setLead: i => lead.push(i), onJoin() {}, refocus() {} });
  return { P: sandbox.EmberParty, G: sandbox.EmberProgress, said, lead, sandbox };
}

const store = {};
let { P, G, lead } = boot(store);

// a new game: you can play as Ember and Lila-Bella, and Lila walks with you
assert.ok(P.isMet(0) && P.isMet(1) && !P.isMet(2) && !P.isMet(3));
assert.deepEqual([...P.companions()], [1]);
assert.deepEqual(P.standers('Castle Hall').map(s => s.name), ['Zen']);
assert.deepEqual(P.standers('Cashamir’s Villa · Foyer').map(s => s.name), ['Cashamir']);
assert.equal(P.standers('Lilac Fields').length, 0);
// a day for someone you haven't met is locked
assert.equal(P.begin('zen'), false);
assert.equal(P.active(), null);

// meeting Zen starts a meeting; only one at a time
P.meet(3); assert.ok(P.isMeeting());
P.meet(2); assert.ok(P.isMeeting(), 'only one meeting at a time');
P.cancelMeeting();   // "maybe another time": he is still unlocked, and stays at home
assert.ok(P.isMet(3), 'meeting him unlocks playing as him, whatever you answer');
assert.ok(G.state().stickers['met-zen']);
assert.deepEqual([...P.companions()], [1], 'but he did not come along');
assert.equal(P.standers('Castle Hall').length, 1, 'he is still standing in the hall');
const sparks0 = G.sparks();
assert.equal(P.unlock(3), false, 'unlocking twice pays nothing');
assert.equal(G.sparks(), sparks0);

// the first unlock pays 10 Sparks
const before = G.sparks();
assert.equal(P.unlockByName('Evelynn'), true);
assert.equal(G.sparks(), before + 10);
assert.ok(P.isMet(4));
assert.equal(P.unlockByName('Hendrix'), false, 'no picture yet, so not playable');
assert.equal(P.unlockByName('Nobody'), false);

// switching who you play: the one you were playing walks with you
let lead0 = 0;
P.swapLead(0, 3);   // Ember -> Zen
assert.deepEqual([...P.companions()], [0, 1]);
P.swapLead(3, 1);   // Zen -> Lila-Bella (who was walking with you)
assert.deepEqual([...P.companions()], [3, 0]);
P.swapLead(1, 1); assert.deepEqual([...P.companions()], [3, 0], 'switching to yourself changes nothing');
// at most three companions: the longest-serving goes home when a fourth joins
P.unlock(5); P.unlock(6);
assert.equal(P.join(5), true); assert.equal(P.join(6), true);
assert.equal(P.companions().length, P.MAX_COMPANIONS);
assert.ok(P.inParty(6) && !P.inParty(3), 'the oldest companion went home');
assert.equal(P.join(9), false, 'you cannot walk with someone you have not met');
// sending one home puts a standing friend back in their place
P.leave(0);
assert.ok(!P.inParty(0));
P.join(3);
assert.equal(P.standers('Castle Hall').length, 0);
P.leave(3);
assert.equal(P.standers('Castle Hall').length, 1);

// a day: begin switches the leader to Zen
lead.length = 0;
assert.equal(P.begin('zen'), true);
assert.deepEqual(lead, [3]);
assert.equal(P.active().title, 'A Royal Day with Zen');
// steps only count while Zen leads, and only for this day's steps
assert.equal(P.visit('Royal Ballroom', 0), null, 'Ember leading: not counted');
assert.equal(P.played('kitchen:bake', 3), null, 'not a step of this day');
assert.equal(P.visit('Royal Ballroom', 3).text, 'Visit the Royal Ballroom');
assert.equal(P.active().done, 1);
let r = P.played('royal-event:waltz', 3);
assert.equal(r.text, 'Lead the royal waltz'); assert.equal(r.finished, null);
const sparks = G.sparks();
r = P.played('garden:tend', 3);
assert.equal(r.finished.reward, 40); assert.equal(G.sparks(), sparks + 40);
assert.equal(r.finished.sticker.id, 'day-zen');
assert.equal(P.active(), null);
// doing it again earns nothing extra
P.begin('zen');
P.visit('Royal Ballroom', 3); P.played('royal-event:waltz', 3);
const after = G.sparks();
r = P.played('garden:tend', 3);
assert.equal(r.finished.reward, 0); assert.equal(G.sparks(), after);

// it all survives a reload
const again = boot(store);
assert.ok(again.P.isMet(3) && again.P.isMet(4));
assert.ok(again.P._test.state().done.zen);
// ?party=all: everyone unlocked, three companions; ?party=reset starts over
const all = boot(store, '?party=all').P;
assert.equal(all._test.state().unlocked.length, all.NAMES.length); assert.deepEqual([...all.companions()], [1, 2, 3]);
const reset = boot(store, '?party=reset').P;
assert.deepEqual([...reset.companions()], [1]); assert.ok(!reset.isMet(3));
// a save from the first version: who you had met stays unlocked, and Ember is no longer a "companion"
{
  const old = { 'realm-ember-party': JSON.stringify({ v: 1, met: [0, 1, 3], party: [0, 1, 3], active: null, done: {}, prog: {} }) };
  const m = boot(old).P;
  assert.ok(m.isMet(3) && !m.isMet(2)); assert.deepEqual([...m.companions()], [1, 3]);
}
// a damaged save starts fresh
store['realm-ember-party'] = 'nope';
assert.deepEqual([...boot(store).P.companions()], [1]);

// ---- scenes: a game that names Cashamir gets him as a guest even when he isn't in the party ----
{
  const drawing = new Proxy({ measureText: t => ({ width: t.length * 7 }), createRadialGradient: () => ({ addColorStop() {} }), createLinearGradient: () => ({ addColorStop() {} }) }, { get: (o, k) => o[k] || (() => {}) });
  const element = () => ({ style: {}, dataset: {}, hidden: false, classList: { add() {}, remove() {}, toggle() {} }, append() {}, setAttribute() {}, addEventListener() {}, focus() {},
    querySelector: () => element(), querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 540 }) });
  const sheet = { img_: { width: 1164, height: 357 }, frames: 4, fw: 291, fh: 357, ax: 155, h: 200 };
  const sb = { Math, Number, String, Object, Array, Set, JSON, matchMedia: () => ({ matches: false }), Image: class { set src(v) {} },
    document: { getElementById: element, createElement: element }, addEventListener() {} };
  sb.window = sb;
  vm.runInNewContext(read('scenes.js'), sb);
  const E = sb.EmberScenes, cast = ['Ember', 'Lila-Bella'].map((name, who) => ({ name, who, sheet, face: { sheet, box: [176, 44, 76] } }));
  const guest = who => ({ name: who === 2 ? 'Cashamir' : 'Zen', who, sheet, face: { sheet, box: [122, 32, 61] } });
  E.start('boating', { cast, guest, game: 'boat' });
  const S = E._test.state();
  assert.equal(S.partner.who, 2, 'Cashamir is on the boat');
  assert.equal(S.partner.name, 'Cashamir');
  assert.ok(S.mates.includes(S.partner) && S.actors.includes(S.partner), 'and he is drawn and updated like the others');
  E.close();
  // with no guest hook (or no party.js) the old behaviour holds: the first friend stands in
  E.start('boating', { cast, game: 'boat' });
  assert.equal(E._test.state().partner.who, 1);
  E.close();
}
console.log('party tests passed');
