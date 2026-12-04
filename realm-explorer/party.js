// Who is walking with you, how you meet new friends, and "A day with…" chapters where you play as each of them.
// Everything about the cast that a writer might want to change is in the two tables at the top: MEET (where each
// companion waits and what they say) and DAYS (the three-step chapters). Walker numbers match WALKERS in game.js:
// 0 Ember, 1 Lila-Bella, 2 Cashamir (the Icy-Blue Prince), 3 Zen (Zendayo, the Ivory & Gold Prince).
//
//   EmberParty.members()          who is in the party now (always Ember; the lead is chosen in game.js)
//   EmberParty.standers(place)    companions waiting at a place, for game.js to draw and talk to
//   EmberParty.meet(who)          the meeting card (first hello, or "shall I come along?")
//   EmberParty.visit / played     tell the days a place was reached / a game finished; both say what they finished
(() => {
'use strict';
const KEY = 'realm-ember-party';
const NAMES = ['Ember', 'Lila-Bella', 'Cashamir', 'Zen'];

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
const fresh = () => ({ v: 1, met: [0, 1], party: [0, 1], active: null, done: {}, prog: {} });
let state = fresh(), hooks = {}, card = null, meeting = null;
const listeners = [];
const prog = id => state.prog[id] || (state.prog[id] = DAYS.find(d => d.id === id).steps.map(() => false));
function load() {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('party') : null;   // ?party=all (everyone met) or ?party=reset
  try { const raw = JSON.parse(localStorage.getItem(KEY)); if (raw && raw.v === 1 && q !== 'reset') state = { ...fresh(), ...raw }; } catch (_) { /* start fresh */ }
  if (q === 'all') { state.met = [0, 1, 2, 3]; state.party = [0, 1, 2, 3]; }
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {} };
const changed = () => { save(); listeners.forEach(f => { try { f(); } catch (_) {} }); window.EmberProgress?.refresh?.(); };
const P = () => window.EmberProgress;

const isMet = i => state.met.includes(i), inParty = i => state.party.includes(i);
const members = () => [...state.party].sort((a, b) => a - b);
function join(i) { if (!isMet(i)) state.met.push(i); if (!inParty(i)) state.party.push(i); changed(); }
function leave(i) { if (i === 0 || !inParty(i)) return false; state.party = state.party.filter(m => m !== i); changed(); return true; }
function standers(place) {   // companions waiting at home: not in the party, and this is where they live
  return Object.entries(MEET).filter(([i, m]) => m.place === place && !inParty(+i)).map(([i, m]) => ({ who: +i, x: m.x, name: NAMES[i], met: isMet(+i) }));
}

// ---- stickers for meeting people and finishing days ----
function registerStickers() {
  P()?.addStickers([
    { id: 'met-zen', sym: 'crown', name: 'Zen joins in', how: 'Meet Zen in the Castle Hall' },
    { id: 'met-cashamir', sym: 'sun', name: 'Cashamir joins in', how: 'Meet Cashamir at his villa' },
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
      { choose: [{ label: 'Join the party', value: true, primary: true }, { label: 'Not just yet', value: false }] },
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
  const { i, first } = meeting, m = MEET[i];
  join(i);
  closeCard();
  const pr = P();
  if (first) { pr?.bonus(10); const k = pr?.grant('met-' + NAMES[i].toLowerCase()); pr?.toast(`${pr.icon('star')} <b>${NAMES[i]}</b> joined your party <span>+10 ${pr.icon('spark')}</span>`, 4200); if (k) pr.toast(`${pr.icon(k.sym)} Sticker: <b>${k.name}</b>`, 4200); }
  else pr?.toast(`${pr.icon('star')} <b>${NAMES[i]}</b> is coming along`, 3200);
  hooks.say?.(m.joined);
  hooks.onJoin?.(i);
}
function decline() { const { i } = meeting; closeCard(); hooks.say?.(`${NAMES[i]}: ${MEET[i].stays}`); }
const isMeeting = () => meeting != null;
const cancelMeeting = () => { if (meeting) decline(); };

// ---- days ----
const dayOf = id => DAYS.find(d => d.id === id);
function begin(id) {
  const d = dayOf(id);
  if (!d || !isMet(d.who)) return false;
  if (!inParty(d.who)) join(d.who);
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
  init, members, inParty, isMet, join, leave, standers, meet, isMeeting, cancelMeeting,
  begin, active, visit, played, NAMES, DAYS, MEET,
  onChange: f => listeners.push(f),
  _test: { state: () => state, reload: () => { state = fresh(); load(); return state; }, KEY },
};
})();
