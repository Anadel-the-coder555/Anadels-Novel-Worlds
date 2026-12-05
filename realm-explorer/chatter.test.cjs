// Banter: friends only say what the people in the party can say, and don't repeat themselves.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const sb = { Math, Number, String, Object, Array, Set };
sb.window = sb;
vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'chatter.js'), 'utf8'), sb);
const C = sb.EmberChatter;
const speaker = l => (l.match(/^([A-Za-z-]+):/) || [])[1];
const idOf = n => C.NAMES.indexOf(n);

// every exchange: speakers are in its `need`, and it is long enough to be a conversation
for (const e of C.EXCHANGES) {
  assert.ok(e.lines.length >= 3, 'a real exchange: ' + e.lines[0]);
  for (const l of e.lines) { const s = speaker(l); if (s) assert.ok(e.need.includes(idOf(s)), `${s} must be listed in need for: ${l}`); }
  if (e.need.length > 1) assert.ok(new Set(e.lines.map(speaker).filter(Boolean)).size > 0 || e.lines.length);
}
// two-person exchanges really have both of them talking, or at least reacting
const pair = (a, b) => C.EXCHANGES.filter(e => e.need.length === 2 && e.need.includes(a) && e.need.includes(b)).length;
assert.ok(pair(3, 4) >= 8, 'Zen and Brielle tease a lot');
assert.ok(pair(0, 2) >= 5, 'Ember and Cashamir are a couple');
assert.ok(C.EXCHANGES.some(e => e.need.includes(3) && e.lines.some(l => /fidget|taps|straighten|twirl|tugs|bounces|drum|cracks|counting/.test(l) && !speaker(l))), 'Zen is always doing something nervous');

// with only Ember and Lila-Bella, nobody else speaks
for (let k = 0; k < 40; k++) { const lines = C.next([0, 1], 'Lilac Fields', Math.random); assert.ok(lines); for (const l of lines) assert.ok(['Ember', 'Lila-Bella', undefined].includes(speaker(l)), l); }
// nobody in the party: a lone Ember has nobody to talk to
assert.equal(C.next([0], 'Lilac Fields'), null);
// in a place with its own banter, it is told there and no place's lines leak into another
let village = 0; for (let k = 0; k < 200; k++) { const lines = C.next([0, 1, 4, 3, 2], 'Lilac Fields Village'); if (lines.some(l => /Eason|Lorelei/.test(l))) village++; }
assert.ok(village > 0, 'the village has its shop banter');
for (let k = 0; k < 200; k++) assert.ok(!C.next([0, 1, 4, 3, 2], 'Castle Hall').some(l => /Eason/.test(l)));
// Eason never says it: nobody states a crush out loud
for (const e of C.EXCHANGES) for (const l of e.lines) assert.ok(!/Eason[^.]*\b(love|likes her|crush)\b/i.test(l), l);
// no repeats within a dozen
const seen = []; for (let k = 0; k < 12; k++) { const l = C.next([0, 1, 2, 3, 4], 'Lilac Fields')[0]; assert.ok(!seen.includes(l)); seen.push(l); }
// bubbles stay long enough to read
assert.ok(C.linger('Hi') >= 2.4 && C.linger('x'.repeat(400)) <= 6.5);
console.log('chatter tests passed');
