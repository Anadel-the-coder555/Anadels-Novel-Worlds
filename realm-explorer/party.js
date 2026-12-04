// Who you can play as, who walks with you, how you meet new friends, and "A day with…" chapters.
// Meeting someone UNLOCKS playing as them (you choose under "Play as" below the stage, any time). Companions are
// the other characters walking with you (up to three); when you switch characters, the one you were playing
// becomes a companion.
// Everything about the cast that a writer might want to change is in the two tables at the top: MEET (where each
// companion waits and what they say) and DAYS (the three-step chapters). Walker numbers match WALKERS in game.js:
// 0 Ember, 1 Lila-Bella, 2 Cashamir (the Icy-Blue Prince), 3 Zen (Zendayo, the Ivory & Gold Prince), then the people
// you meet around the realm who have pictures: 4 Evelynn, 5 Annalise, 6 Benton, 7 Eason, 8 Leighton, 9 Lorelei.
//
//   EmberParty.companions()       who walks with you (the leader is chosen in game.js)
//   EmberParty.unlock(who)        meeting someone: you can now play as them
//   EmberParty.standers(place)    companions waiting at a place, for game.js to draw and talk to
//   EmberParty.meet(who)          the meeting card (first hello, or "shall I come along?")
//   EmberParty.visit / played     tell the days a place was reached / a game finished; both say what they finished
(() => {
'use strict';
const KEY = 'realm-ember-party';
const NAMES = ['Ember', 'Lila-Bella', 'Cashamir', 'Zen', 'Evelynn', 'Annalise', 'Benton', 'Eason', 'Leighton', 'Lorelei'];
const MAX_COMPANIONS = 3;

// ---- meeting: where each companion waits, and what they say. `x` is how far along the place (0 to 1). ----
const MEET = {
  3: { place: 'Castle Hall', x: .34, epithet: 'Zendayo, the Ivory & Gold Prince',
    intro: ['Ah, Ember! I hoped it would be you coming through the hall.',
      'I’m Zendayo, though everyone calls me Zen. I’ve been looking for someone to practise the royal waltz with.',
      'Would you let me walk with you? I know every corner of the castle, and I’m told I’m not a bad dancer.'],
    reply: 'Hello, Zen! It’s lovely to meet you.', after: 'Wonderful! Come along, then. I’ll show you the way to the ballroom.',
    joined: 'Zen falls into step beside you. “Lead on, Ember!”', again: 'Shall I come along? I’d be glad to.', stays: 'I’ll wait right here in the hall.' },
  2: { place: 'Cashamir’s Villa · Foyer', x: .3, epithet: 'Cashamir, the Icy-Blue Prince',
    intro: ['You found your way up from the lake. Welcome to my villa, Ember.',
      'I’m Cashamir. The lake, the boats and the music room are all here to share, and I’d love to show you.',
      'May I join your party? A long road is always better with friends.'],
    reply: 'Hello, Cashamir! Your villa is beautiful.', after: 'Splendid! Let me fetch my coat. The lake is lovely at this hour.',
    joined: 'Cashamir smiles and joins you. “Where to first?”', again: 'Shall I come along? Just say the word.', stays: 'I’ll be here at the villa whenever you want me.' },
};

// ---- days: three steps each. A step is { visit: 'Place name' } or { play: 'hub:game' } (the keys games are saved under).
// A step only counts while that character is the one leading, so you really are playing as them.
const DAYS = [
  { id: 'ember', who: 0, title: 'A Day in Celedonia', blurb: 'Explore the village and try your hand at the stage.', reward: 30, sym: 'flower',
    steps: [{ text: 'Visit Lilac Fields Village', visit: 'Lilac Fields Village' }, { text: 'Cut the silk for a ball gown', play: 'dress:silk' }, { text: 'Star in the village play', play: 'stage:play' }] },
  { id: 'lila', who: 1, title: 'A Baking Day with Lila-Bella', blurb: 'Flour, honey and a houseful of guests.', reward: 30, sym: 'ribbon',
    steps: [{ text: 'Bake with Evelynn', play: 'kitchen:bake' }, { text: 'Throw a treehouse party', play: 'treehouse:party' }, { text: 'Weave flower crowns at the festival', play: 'festival:crown' }] },
  { id: 'zen', who: 3, title: 'A Royal Day with Zen', blurb: 'Waltzes and roses at the castle.', reward: 40, sym: 'crown',
    steps: [{ text: 'Visit the Royal Ballroom', visit: 'Royal Ballroom' }, { text: 'Lead the royal waltz', play: 'royal-event:waltz' }, { text: 'Tend the royal gardens', play: 'garden:tend' }] },
  { id: 'cashamir', who: 2, title: 'A Lakeside Day with Cashamir', blurb: 'Boats, music and the villa by the water.', reward: 40, sym: 'sun',
    steps: [{ text: 'Visit the villa by the lake', visit: 'Cashamir’s Villa · Lakeside' }, { text: 'Sail with Cashamir', play: 'boating:boat' }, { text: 'Dance with Cashamir', play: 'villa-dance:dance' }] },
];

// ---- saved state ----
const fresh = () => ({ v: 2, unlocked: [0, 1], party: [1], active: null, done: {}, prog: {} });
let state = fresh(), hooks = {}, card = null, meeting = null;
const listeners = [];
const prog = id => state.prog[id] || (state.prog[id] = DAYS.find(d => d.id === id).steps.map(() => false));
function load() {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('party') : null;   // ?party=all (everyone met) or ?party=reset
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && q !== 'reset') {
      if (raw.v === 2) state = { ...fresh(), ...raw };
      else if (raw.v === 1) state = { ...fresh(), ...raw, v: 2, unlocked: raw.met || [0, 1], party: (raw.party || [1]).filter(i => i !== 0) };   // from the first version: who you'd met, and who walked with you
    }
  } catch (_) { /* start fresh */ }
  if (q === 'all') { state.unlocked = NAMES.map((_, i) => i); state.party = [1, 2, 3]; }
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {} };
const changed = () => { save(); listeners.forEach(f => { try { f(); } catch (_) {} }); window.EmberProgress?.refresh?.(); };
const P = () => window.EmberProgress;

const isMet = i => state.unlocked.includes(i), inParty = i => state.party.includes(i);
const companions = () => [...state.party];
function join(i) {   // walks with you; with a full party the one who has been along longest goes home
  if (!isMet(i) || inParty(i)) return false;
  state.party.push(i);
  while (state.party.length > MAX_COMPANIONS) state.party.shift();
  changed(); return true;
}
function leave(i) { if (!inParty(i)) return false; state.party = state.party.filter(m => m !== i); changed(); return true; }
// you switch from one character to another: the one you were playing now walks with you, and the new one leads
function swapLead(prev, next) {
  if (prev === next) return;
  state.party = state.party.filter(m => m !== next && m !== prev);
  state.party.unshift(prev);
  while (state.party.length > MAX_COMPANIONS) state.party.pop();
  changed();
}
function standers(place) {   // friends waiting at home: not walking with you, and this is where they live
  return Object.entries(MEET).filter(([i, m]) => m.place === place && !inParty(+i)).map(([i, m]) => ({ who: +i, x: m.x, name: NAMES[i], met: isMet(+i) }));
}
// meeting someone: you can play as them from now on. The first time pays Sparks and a sticker.
function unlock(i, { quiet = false } = {}) {
  if (i == null || i < 0 || i >= NAMES.length || isMet(i)) return false;
  state.unlocked.push(i);
  const pr = P();
  pr?.bonus(10);
  const k = pr?.grant('met-' + NAMES[i].toLowerCase());
  changed();
  if (!quiet && pr) { pr.toast(`${pr.icon('star')} You can now play as <b>${NAMES[i]}</b> <span>+10 ${pr.icon('spark')}</span>`, 4800); if (k) pr.toast(`${pr.icon(k.sym)} Sticker: <b>${k.name}</b>`, 4200); }
  return true;
}
const unlockByName = (name, o) => unlock(NAMES.indexOf(name), o);

// ---- stickers for meeting people and finishing days ----
function registerStickers() {
  P()?.addStickers([
    ...NAMES.slice(2).map((n, k) => ({ id: 'met-' + n.toLowerCase(), sym: ['sun', 'crown', 'flower', 'ribbon', 'pin', 'ribbon', 'star', 'leaf'][k], name: `Play as ${n}`, how: `Meet ${n}` })),
    ...DAYS.map(d => ({ id: 'day-' + d.id, sym: d.sym, name: d.title, how: 'Finish this day in the Days tab' })),
  ]);
}

// ---- the meeting card ----
function ensureCard() {
  if (card) return card;
  card = document.createElement('div');
  card.className = 'meet'; card.hidden = true; card.setAttribute('role', 'dialog'); card.setAttribute('aria-live', 'polite');
  document.getElementById('stage').appendChild(card);
  return card;
}
function meet(i) {
  const m = MEET[i];
  if (!m || meeting != null || inParty(i)) return;
  const first = !isMet(i), lines = first ? m.intro : [m.again];
  meeting = { i, n: 0, lines, first };
  if (first && hooks.cutscene) {   // the first hello is a little scene; saying hello again is just a card
    const lead = hooks.lead?.() ?? 0, others = (hooks.others?.() || []).filter(w => w !== i && w !== lead).slice(0, 2);
    hooks.cutscene([
      { bg: hooks.backdrop?.(), focus: m.x, zoom: 1.1, drift: 4 },
      { enter: i, from: 'right', at: .7, dur: 1200, together: true },
      { enter: lead, from: 'left', at: .34, dur: 1400, together: true },
      ...others.map((w, k) => ({ enter: w, from: 'left', at: .2 - k * .1, dur: 1500, together: true })),
      { say: i, text: lines[0] }, { say: lead, text: m.reply }, { say: i, text: lines[1] }, { say: i, text: lines[2] },
      { choose: [{ label: 'Come along with us', value: true, primary: true }, { label: 'Maybe another time', value: false }] },
      { sparkle: i, when: r => r }, { hop: lead, when: r => r }, { move: i, to: .5, dur: 900, when: r => r },
      { say: i, text: m.after, when: r => r },
    ]).then(r => { if (r) accept(); else decline(); });
    return;
  }
  showLine();
}
function showLine() {
  const { i, n, lines, first } = meeting, m = MEET[i], last = n === lines.length - 1;
  const c = ensureCard();
  c.hidden = false;
  c.innerHTML = `<div class="meet-who">${hooks.portrait ? hooks.portrait(i, 84) : ''}<div><b>${NAMES[i]}</b><span>${m.epithet}</span></div></div>
    <p class="meet-line">${lines[n]}</p>
    <div class="meet-actions">${last
      ? `<button type="button" class="meet-yes">Join the party</button><button type="button" class="meet-no">Not just yet</button>`
      : `<button type="button" class="meet-next">Next</button>`}</div>`;
  c.querySelector('.meet-next')?.addEventListener('click', () => { meeting.n++; showLine(); });
  c.querySelector('.meet-yes')?.addEventListener('click', accept);
  c.querySelector('.meet-no')?.addEventListener('click', decline);
  c.querySelector('button').focus({ preventScroll: true });
}
function closeCard() { if (card) card.hidden = true; meeting = null; hooks.refocus?.(); }
function accept() {
  const { i } = meeting, m = MEET[i];
  closeCard();
  unlock(i);   // meeting them unlocks playing as them, whatever you answer
  join(i);
  P()?.toast(`${P().icon('star')} <b>${NAMES[i]}</b> is coming along`, 3200);
  hooks.say?.(m.joined);
  hooks.onJoin?.(i);
}
function decline() { const { i } = meeting; closeCard(); unlock(i); hooks.say?.(`${NAMES[i]}: ${MEET[i].stays}`); }
const isMeeting = () => meeting != null;
const cancelMeeting = () => { if (meeting) decline(); };

// ---- days ----
const dayOf = id => DAYS.find(d => d.id === id);
function begin(id) {
  const d = dayOf(id);
  if (!d || !isMet(d.who)) return false;
  state.active = id; if (state.done[id]) state.prog[id] = d.steps.map(() => false);   // a replay starts the steps again
  changed();
  hooks.setLead?.(d.who);
  return true;
}
function active() {
  const d = state.active && dayOf(state.active);
  if (!d) return null;
  const p = prog(d.id), next = d.steps.findIndex((_, k) => !p[k]);
  return { id: d.id, title: d.title, who: d.who, name: NAMES[d.who], done: p.filter(Boolean).length, total: d.steps.length, next: d.steps[next]?.text || '' };
}
// a step happened: mark it if it belongs to the active day and its character is leading
function step(match, lead) {
  const d = state.active && dayOf(state.active);
  if (!d || lead !== d.who) return null;
  const p = prog(d.id), k = d.steps.findIndex((s, i) => !p[i] && match(s));
  if (k < 0) return null;
  p[k] = true;
  const out = { text: d.steps[k].text, day: d.title, finished: null };
  if (p.every(Boolean)) {
    const first = !state.done[d.id];
    state.done[d.id] = true; state.active = null;
    const pr = P();
    if (first) pr?.bonus(d.reward);
    out.finished = { title: d.title, reward: first ? d.reward : 0, sticker: first ? pr?.grant('day-' + d.id) : null };
  }
  changed();
  return out;
}
function visit(place, lead) {
  const out = step(s => s.visit === place, lead);
  if (out && P()) {
    P().toast(`${P().icon('check')} <b>${out.text}</b>`, 3400);
    if (out.finished) P().toast(`${P().icon('star')} <b>${out.finished.title}</b> finished!${out.finished.reward ? ` <span>+${out.finished.reward} ${P().icon('spark')}</span>` : ''}`, 5000);
  }
  return out;
}
const played = (key, lead) => step(s => s.play === key, lead);

// ---- the Days tab in the Realm Book ----
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function renderDays(body) {
  const act = active();
  body.innerHTML = `<p class="book-count">Spend a day as each friend. Steps only count while they’re the one leading. Meet new friends around the realm to unlock their days.</p>
    <div class="days">${DAYS.map(d => {
      const met = isMet(d.who), p = prog(d.id), done = !!state.done[d.id], on = act?.id === d.id;
      const how = d.who === 3 ? 'Meet Zen in the Castle Hall' : d.who === 2 ? 'Meet Cashamir in his villa, up the steps from the lake' : '';
      return `<article class="day${met ? '' : ' locked'}${on ? ' on' : ''}${done ? ' done' : ''}">
        <div class="day-head">${hooks.portrait ? hooks.portrait(d.who, 52) : ''}<div><h3>${esc(d.title)}</h3><p>${esc(d.blurb)}</p></div></div>
        <ol class="day-steps">${d.steps.map((s, k) => `<li class="${p[k] ? 'ok' : ''}">${P().icon(p[k] ? 'check' : 'pin')} ${esc(s.text)}</li>`).join('')}</ol>
        <div class="day-foot">${!met ? `<span class="day-note">${P().icon('lock')} ${how}</span>`
          : on ? `<span class="day-note">In progress</span>`
          : `<button type="button" class="day-go" data-day="${d.id}">${done ? 'Spend this day again' : 'Begin this day'}</button>`}${done ? `<span class="day-note ok">${P().icon('star')} Finished</span>` : ''}</div></article>`;
    }).join('')}</div>`;
  body.querySelectorAll('.day-go').forEach(b => b.addEventListener('click', () => { P().close(); begin(b.dataset.day); }));
}

function init(h) {
  hooks = h || {};
  registerStickers();
  P()?.addTab({ id: 'days', label: 'Days', render: renderDays });
}
load();
window.EmberParty = {
  init, companions, inParty, isMet, join, leave, swapLead, unlock, unlockByName, standers, meet, isMeeting, cancelMeeting,
  begin, active, visit, played, NAMES, DAYS, MEET,
  onChange: f => listeners.push(f),
  MAX_COMPANIONS,
  _test: { state: () => state, reload: () => { state = fresh(); load(); return state; }, KEY },
};
})();
