// Time of day: every day has a morning, an afternoon and an evening, and each part passes as you play (a finished
// game or a picnic is one "activity"; PER_SLOT of them fill a part of the day). After the evening the night falls
// and a new day begins. Each day has its own theme and a wish to grant, chosen from the day number so it is
// different every day and the same wherever it is played. Everything is saved in localStorage.
//
//   EmberDay.today()            { day, slot, used, per, name, theme, wish }
//   EmberDay.activity()         one thing done; may move on to the next part of the day (call consume() when it is time to show it)
//   EmberDay.rest()             let the time pass (the clock's "Rest" button)
//   EmberDay.consume()          { slotChanged, newDay } since the last call, so the game can announce it once
//   EmberDay.played(key)        a game finished: was it today's wish?
//   EmberDay.isOpen(hubKey)     shops close in the evening
//   EmberDay.tint()             the light for this part of the day: a multiply colour and a soft glow
//   ?time=evening or ?day=5 in the address jump there, for testing
(() => {
'use strict';
const KEY = 'realm-ember-day';
const PER_SLOT = 2, WISH_REWARD = 12;
const SLOTS = [
  { id: 'morning', name: 'Morning', sym: 'sunrise', greet: 'Good morning!', rest: 'Rest until the afternoon' },
  { id: 'afternoon', name: 'Afternoon', sym: 'sun', greet: 'Good afternoon!', rest: 'Rest until the evening' },
  { id: 'evening', name: 'Evening', sym: 'moon', greet: 'Good evening!', rest: 'Sleep until morning' },
];
// the light: multiply colour, then a glow from the top of the picture (r, g, b, alpha)
const TINTS = [
  { mul: [255, 243, 222], glow: [255, 214, 150, .16] },   // morning: soft gold, a little hazy
  { mul: [255, 255, 255], glow: [255, 255, 255, 0] },     // afternoon: as painted
  { mul: [255, 186, 150], glow: [120, 70, 150, .2] },     // evening: orange light and a violet sky
];
// the shops that shut for the night (the hub keys in scenes.js)
const SHOPS = ['carpenter', 'dress', 'haberdashery', 'shoes', 'toys', 'books'];
// a theme for each day, and the games that would grant its wish (keys are hub:game)
const THEMES = [
  { id: 'baking', name: 'Baking day', line: 'The treehouse smells of warm bread and honey.', wish: ['kitchen:bake', 'kitchen:cook', 'kitchen:picnic'] },
  { id: 'garden', name: 'Garden day', line: 'The roses are out and the gardens are calling.', wish: ['garden:tend', 'garden:bouquet', 'festival:crown'] },
  { id: 'music', name: 'A day for music', line: 'There is a tune in the air today.', wish: ['royal-event:waltz', 'villa-dance:dance', 'villa-piano:piano'] },
  { id: 'woods', name: 'A day in the woods', line: 'The leaves are rustling and something is hiding in them.', wish: ['treehouse:berries', 'treehouse:hide', 'treehouse:wildlife', 'treehouse:fireflies'] },
  { id: 'market', name: 'Market day', line: 'The village square is busy with shoppers.', wish: ['dress:silk', 'haberdashery:buttons', 'shoes:stockroom', 'toys:windup', 'books:whichbook'] },
  { id: 'horses', name: 'Horse day', line: 'The horses are restless and ready to run.', wish: ['horses:groom', 'horses:ride', 'festival:catch'] },
  { id: 'lake', name: 'A day by the lake', line: 'The water is still and the boats are waiting.', wish: ['boating:boat', 'villa-animals:animals'] },
  { id: 'party', name: 'Party day', line: 'Everyone seems to be planning something.', wish: ['treehouse:party', 'royal-event:banquet', 'royal-kitchen:royal-cook'] },
  { id: 'stage', name: 'Stage day', line: 'The players are rehearsing, and the carpenter is hammering sets.', wish: ['stage:play', 'carpenter:build', 'festival:crown'] },
];

const fresh = () => ({ v: 1, day: 1, slot: 0, used: 0, wishDay: 0, wishDone: false });
let state = fresh(), catalog = {}, flags = { slotChanged: false, newDay: false };
const listeners = [];
function load() {
  try { const raw = JSON.parse(localStorage.getItem(KEY)); if (raw && raw.v === 1) state = { ...fresh(), ...raw }; } catch (_) { /* start fresh */ }
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;   // ?time=evening  ?day=5, to look at a time of day
  const t = SLOTS.findIndex(s => s.id === q?.get('time')), d = Number(q?.get('day'));
  if (t >= 0) { state.slot = t; state.used = 0; }
  if (d >= 1) state.day = Math.floor(d);
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {} };
const changed = () => { save(); listeners.forEach(f => { try { f(); } catch (_) {} }); };

// a small seeded random, so a given day is the same everywhere
function seeded(n) { let a = (n * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const themeCache = [0];   // themeCache[day]: each day's theme, worked out in order so it is never the same as yesterday's
function themeIndex(day) {
  for (let d = themeCache.length; d <= day; d++) {
    const i = Math.floor(seeded(d)() * THEMES.length);
    themeCache[d] = d > 1 && i === themeCache[d - 1] ? (i + 1) % THEMES.length : i;
  }
  return themeCache[day];
}
function wishKey(day) { const th = THEMES[themeIndex(day)], r = seeded(day + 7919); r(); return th.wish[Math.floor(r() * th.wish.length)]; }
function gameName(key) {   // "kitchen:bake" -> "Bake with Evelynn", from the games catalogue when it has been given
  const [hub, id] = key.split(':');
  return catalog[hub]?.games?.find(g => g.id === id)?.name || key;
}

function today() {
  const th = THEMES[themeIndex(state.day)], key = wishKey(state.day), s = SLOTS[state.slot];
  return { day: state.day, slot: state.slot, slotId: s.id, name: s.name, sym: s.sym, greet: s.greet, rest: s.rest, used: state.used, per: PER_SLOT,
    pips: { done: state.slot * PER_SLOT + state.used, total: SLOTS.length * PER_SLOT },
    theme: { id: th.id, name: th.name, line: th.line },
    wish: { key, name: gameName(key), done: state.wishDone && state.wishDay === state.day, reward: WISH_REWARD } };
}
function nextSlot() {
  state.used = 0; state.slot++; flags.slotChanged = true;
  if (state.slot >= SLOTS.length) { state.slot = 0; state.day++; flags.newDay = true; }
}
function activity() {
  if (++state.used >= PER_SLOT) nextSlot();
  changed();
  return { ...flags };
}
function rest() { nextSlot(); changed(); return { ...flags }; }
function consume() { const f = flags; flags = { slotChanged: false, newDay: false }; return f; }
function played(key) {
  if (state.wishDone && state.wishDay === state.day) return null;
  if (key !== wishKey(state.day)) return null;
  state.wishDone = true; state.wishDay = state.day;
  window.EmberProgress?.bonus(WISH_REWARD);
  changed();
  return { text: `Today’s wish: ${gameName(key)}`, reward: WISH_REWARD };
}
const isOpen = hub => !(SHOPS.includes(hub) && state.slot === 2);
const tint = () => TINTS[state.slot];

load();
window.EmberDay = {
  today, activity, rest, consume, played, isOpen, tint, SLOTS, THEMES, PER_SLOT, WISH_REWARD,
  setCatalog: c => { catalog = c || {}; },
  onChange: f => listeners.push(f),
  _test: { state: () => state, reload: () => { state = fresh(); flags = { slotChanged: false, newDay: false }; load(); return state; }, wishKey, themeIndex, KEY },
};
})();
