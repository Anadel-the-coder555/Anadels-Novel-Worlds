// Ember's memory: what you've played, how many stars you earned, the places you've found, your Sparks and your
// stickers. Everything lives in localStorage under one key, so it survives a refresh and costs nothing to keep.
//
//   EmberProgress.award({ key, name, icon, stars, season })  after a game: pays Sparks, remembers the best stars, may earn stickers
//   EmberProgress.visit(placeName, { quiet })                the first time a place is found: pays a few Sparks
//   EmberProgress.open({ games, places })                    the Realm Book (a dialog); games = EmberScenes.HUBS, places = [names]
//   EmberProgress.onChange(fn)                               called with the state whenever it changes
(() => {
'use strict';
const KEY = 'realm-ember-progress';
const SEASON_NAMES = { spring: 'Spring', summer: 'Summer', fall: 'Fall', winter: 'Winter' };

// ---- the little painted symbols: one set, drawn the same way everywhere (HUD, results, the Book, stickers) ----
const SYMBOLS = {
  star: '<path d="M12 2.2l2.9 6.5 7.1.7-5.3 4.7 1.5 7-6.2-3.7-6.2 3.7 1.5-7L2 9.4l7.1-.7z"/>',
  spark: '<path d="M12 1.5c.7 5.6 2.4 8 8.5 10.5-6.1 2.5-7.8 4.9-8.5 10.5-.7-5.6-2.4-8-8.5-10.5C9.6 9.5 11.3 7.1 12 1.5z"/>',
  book: '<path d="M4 4.5c3-1.2 5.8-1 8 .8 2.2-1.8 5-2 8-.8v14c-3-1.2-5.8-1-8 .8-2.2-1.8-5-2-8-.8z"/><path d="M12 5.3v14" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  leaf: '<path d="M5 19C4 9 10 4 20 4c0 10-5 16-14 15.5M5 19l8-8" fill-rule="evenodd"/>',
  flower: '<circle cx="12" cy="6.5" r="3.4"/><circle cx="17.5" cy="11" r="3.4"/><circle cx="15.5" cy="17.5" r="3.4"/><circle cx="8.5" cy="17.5" r="3.4"/><circle cx="6.5" cy="11" r="3.4"/><circle cx="12" cy="12.5" r="2.6" fill="#fff6df"/>',
  sun: '<circle cx="12" cy="12" r="4.6"/><path d="M12 2v3.4M12 18.6V22M2 12h3.4M18.6 12H22M4.9 4.9l2.4 2.4M16.7 16.7l2.4 2.4M19.1 4.9l-2.4 2.4M7.3 16.7l-2.4 2.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/>',
  snow: '<path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 3.5l3 2.6 3-2.6M9 20.5l3-2.6 3 2.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  pin: '<path d="M12 22c-5-5.6-7-9-7-12.2A7 7 0 0 1 19 9.8C19 13 17 16.4 12 22z"/><circle cx="12" cy="9.6" r="2.6" fill="#fff6df"/>',
  ribbon: '<circle cx="12" cy="9" r="6"/><path d="M8 14l-2 8 6-3.4 6 3.4-2-8z"/>',
  crown: '<path d="M3 18.5L2.5 7l5.2 4.6L12 4l4.3 7.6L21.5 7 21 18.5z"/>',
  check: '<path d="M4.5 12.8l5 5 10-11" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2"/>',
};
const icon = (name, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="currentColor">${SYMBOLS[name] || ''}</svg>`;

// ---- stickers: small rewards for milestones. `test` looks at the saved state. ----
const sum = o => Object.values(o).reduce((s, n) => s + n, 0);
const STICKERS = [
  { id: 'first', sym: 'flower', name: 'First steps', how: 'Play any game', test: s => sum(s.plays) >= 1 },
  { id: 'three', sym: 'star', name: 'Three golden stars', how: 'Earn 3 stars in one game', test: s => Object.values(s.best).some(n => n >= 3) },
  { id: 'busy', sym: 'ribbon', name: 'Busy bee', how: 'Play 10 games', test: s => sum(s.plays) >= 10 },
  { id: 'stars10', sym: 'star', name: 'Star collector', how: 'Collect 10 stars', test: s => sum(s.best) >= 10 },
  { id: 'stars30', sym: 'crown', name: 'Starlight crown', how: 'Collect 30 stars', test: s => sum(s.best) >= 30 },
  { id: 'places5', sym: 'pin', name: 'Wanderer', how: 'Find 5 places', test: s => Object.keys(s.places).length >= 5 },
  { id: 'places20', sym: 'pin', name: 'Explorer', how: 'Find 20 places', test: s => Object.keys(s.places).length >= 20 },
  { id: 'sparks100', sym: 'spark', name: 'A pocketful of Sparks', how: 'Earn 100 Sparks', test: s => s.earned >= 100 },
  { id: 'sparks500', sym: 'spark', name: 'Sparks in the sky', how: 'Earn 500 Sparks', test: s => s.earned >= 500 },
  { id: 'spring', sym: 'flower', name: 'Spring blossom', how: 'Play a game in spring', test: s => s.seasons.spring },
  { id: 'summer', sym: 'sun', name: 'Summer sun', how: 'Play a game in summer', test: s => s.seasons.summer },
  { id: 'fall', sym: 'leaf', name: 'Autumn leaf', how: 'Play a game in fall', test: s => s.seasons.fall },
  { id: 'winter', sym: 'snow', name: 'Winter frost', how: 'Play a game in winter', test: s => s.seasons.winter },
];

// ---- the save file ----
const blank = () => ({ v: 1, sparks: 0, earned: 0, best: {}, plays: {}, info: {}, places: {}, seasons: {}, stickers: {} });
let state = blank();
const listeners = [], awardListeners = [];
const extraStickers = [], extraTabs = [];   // other systems (the party and its days) add their own
function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && raw.v === 1) state = { ...blank(), ...raw };
  } catch (_) { /* no saved game, or it was unreadable: start fresh */ }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) { /* private mode: it just won't be kept */ } }
function changed() { save(); listeners.forEach(f => { try { f(state); } catch (_) {} }); }
const allStickers = () => [...STICKERS, ...extraStickers];
function checkStickers() {   // returns the ones earned just now
  const fresh = [];
  for (const k of STICKERS) if (!state.stickers[k.id] && k.test(state)) { state.stickers[k.id] = Date.now(); fresh.push(k); }
  return fresh;
}
const earn = n => { state.sparks += n; state.earned += n; };

// Sparks for a finished game: a little for taking part, more for each star, and extra for each star beyond your best.
// stars = null for games that aren't scored in stars: a flat reward and a mark in the Book.
function award({ key, name, icon: ic, stars = null, season = null }) {
  const prev = state.best[key] || 0;
  const s = stars == null ? null : Math.max(0, Math.min(3, Math.round(stars)));
  const gain = s == null ? 6 : 3 + 2 * s + 4 * Math.max(0, s - prev);
  if (s != null) state.best[key] = Math.max(prev, s); else state.best[key] = prev;
  state.plays[key] = (state.plays[key] || 0) + 1;
  state.info[key] = { name, icon: ic };
  if (season && SEASON_NAMES[season]) state.seasons[season] = 1;
  earn(gain);
  const stickers = checkStickers();
  changed();
  const result = { sparks: gain, stars: s, prev, newBest: s != null && s > prev, stickers };
  awardListeners.forEach(f => { try { f(key, result); } catch (_) {} });
  return result;
}
function visit(place, { quiet = false } = {}) {
  if (!place || state.places[place]) return 0;
  state.places[place] = 1;
  earn(2);
  const stickers = checkStickers();
  changed();
  if (!quiet) { toast(`${icon('pin')} <b>${place}</b> found <span>+2 ${icon('spark')}</span>`); stickers.forEach(k => toast(`${icon(k.sym)} Sticker: <b>${k.name}</b>`, 4200)); }
  return 2;
}

// Other systems hand out their own stickers and Sparks: grant('met-zen') pays nothing by itself; bonus(n) does.
function addStickers(list) { list.forEach(k => { if (!extraStickers.some(e => e.id === k.id)) extraStickers.push({ test: () => false, ...k }); }); }
function grant(id) {   // returns the sticker if it was new
  const k = allStickers().find(s => s.id === id);
  if (!k || state.stickers[id]) return null;
  state.stickers[id] = Date.now(); changed(); return k;
}
function bonus(n) { if (n > 0) { earn(n); changed(); } }
function addTab(tab) { if (!extraTabs.some(t => t.id === tab.id)) extraTabs.push(tab); }

// ---- a little message that slides in over the stage ----
let toastBox = null;
function toast(html, ms = 3000) {
  const stage = document.getElementById('stage');
  if (!stage) return;
  if (!toastBox) { toastBox = document.createElement('div'); toastBox.className = 'toasts'; toastBox.setAttribute('role', 'status'); stage.appendChild(toastBox); }
  const t = document.createElement('div');
  t.className = 'toast'; t.innerHTML = html;
  toastBox.appendChild(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 500);
}

// ---- the Realm Book ----
let dlg = null, tab = 'games', bookCtx = { games: {}, places: [] };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const starRow = n => [1, 2, 3].map(i => icon('star', i <= n ? 'on' : 'off')).join('');

function progressOf() {
  const games = Object.entries(bookCtx.games || {}).flatMap(([hk, h]) => (h.games || []).filter(g => !g.out).map(g => `${hk}:${g.id}`));
  const played = games.filter(k => state.plays[k]).length;
  const places = bookCtx.places || [];
  const found = places.filter(p => state.places[p]).length;
  const got = allStickers().filter(k => state.stickers[k.id]).length;
  const total = games.length + places.length + allStickers().length;
  return { games, played, places, found, got, total, pct: total ? Math.floor((played + found + got) / total * 100) : 0 };
}
function render() {
  const P = progressOf();
  dlg.querySelector('.book-pct').innerHTML = `<b>${P.pct}%</b> of the realm discovered`;
  dlg.querySelector('.book-bar i').style.width = P.pct + '%';
  dlg.querySelector('.book-sparks').innerHTML = `${icon('spark')} <b>${state.sparks}</b> Sparks`;
  dlg.querySelectorAll('[role=tab]').forEach(b => { const on = b.dataset.tab === tab; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
  const body = dlg.querySelector('.book-body');
  const extra = extraTabs.find(t => t.id === tab);
  if (extra) { extra.render(body); return; }
  if (tab === 'games') {
    body.innerHTML = `<p class="book-count">${P.played} of ${P.games.length} games played &middot; ${sum(state.best)} stars collected</p>` +
      Object.entries(bookCtx.games || {}).map(([hk, h]) => {
        const list = (h.games || []).filter(g => !g.out);
        if (!list.length) return '';
        return `<section><h3>${esc(h.title)}</h3><ul class="book-grid">${list.map(g => {
          const k = `${hk}:${g.id}`, n = state.plays[k] || 0, best = state.best[k] || 0;
          return n ? `<li class="entry done"><span class="entry-ico" aria-hidden="true">${g.icon}</span><span class="entry-name">${esc(g.name)}</span><span class="entry-stars" role="img" aria-label="${best} of 3 stars">${starRow(best)}</span><span class="entry-sub">played ${n} time${n > 1 ? 's' : ''}</span></li>`
            : `<li class="entry"><span class="entry-ico" aria-hidden="true">${icon('lock')}</span><span class="entry-name">${esc(g.name)}</span><span class="entry-sub">not played yet</span></li>`;
        }).join('')}</ul></section>`;
      }).join('');
  } else if (tab === 'places') {
    body.innerHTML = `<p class="book-count">${P.found} of ${P.places.length} places found. Keep walking: there are more to discover!</p>
      <ul class="book-grid places">${P.places.map(p => state.places[p]
        ? `<li class="entry done"><span class="entry-ico" aria-hidden="true">${icon('pin')}</span><span class="entry-name">${esc(p)}</span></li>`
        : `<li class="entry"><span class="entry-ico" aria-hidden="true">${icon('lock')}</span><span class="entry-name">Somewhere new&hellip;</span></li>`).join('')}</ul>`;
  } else {
    body.innerHTML = `<p class="book-count">${P.got} of ${allStickers().length} stickers earned</p>
      <ul class="book-stickers">${allStickers().map(k => state.stickers[k.id]
        ? `<li class="sticker got"><span class="medal">${icon(k.sym)}</span><b>${esc(k.name)}</b><span>${esc(k.how)}</span></li>`
        : `<li class="sticker"><span class="medal">${icon('lock')}</span><b>${esc(k.name)}</b><span>${esc(k.how)}</span></li>`).join('')}</ul>`;
  }
}
function build() {
  dlg = document.createElement('dialog');
  dlg.className = 'book'; dlg.setAttribute('aria-labelledby', 'bookTitle');
  dlg.innerHTML = `<div class="book-head">
      <h2 id="bookTitle">${icon('book')} The Realm Book</h2>
      <div class="book-sparks" aria-live="polite"></div>
      <button class="atlas-close" type="button" aria-label="Close the book">&times;</button>
    </div>
    <div class="book-prog"><span class="book-pct"></span><span class="book-bar" aria-hidden="true"><i></i></span></div>
    <div class="book-tabs" role="tablist" aria-label="Sections"></div>
    <div class="book-body" role="tabpanel" tabindex="0"></div>`;
  dlg.querySelector('.atlas-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('keydown', e => {   // arrows, Page Up/Down, Home and End scroll the book from the tabs or the close button too, never the page behind
    const body = dlg.querySelector('.book-body');
    if (e.target === body || e.ctrlKey || e.metaKey || e.altKey) return;
    const page = body.clientHeight * .9, by = { ArrowDown: 70, ArrowUp: -70, PageDown: page, PageUp: -page }[e.key];
    if (by !== undefined) body.scrollBy({ top: by }); else if (e.key === 'Home') body.scrollTo({ top: 0 }); else if (e.key === 'End') body.scrollTo({ top: body.scrollHeight }); else return;
    e.preventDefault();
  });
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  document.body.appendChild(dlg);
}
function buildTabs() {   // Games, Places, Stickers, then whatever else was added (Days)
  const bar = dlg.querySelector('.book-tabs'), tabs = [['games', 'Games'], ['places', 'Places'], ['stickers', 'Stickers'], ...extraTabs.map(t => [t.id, t.label])];
  if (bar.children.length === tabs.length) return;
  bar.innerHTML = '';
  tabs.forEach(([id, label]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.tab = id; b.textContent = label;
    b.addEventListener('click', () => { tab = id; render(); dlg.querySelector('.book-body').scrollTop = 0; });
    b.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const order = tabs.map(t => t[0]), i = order.indexOf(tab);
      tab = order[(i + (e.key === 'ArrowRight' ? 1 : order.length - 1)) % order.length]; render(); dlg.querySelector('.book-body').scrollTop = 0; dlg.querySelector(`[data-tab=${tab}]`).focus();
      e.stopPropagation(); e.preventDefault();
    });
    bar.appendChild(b);
  });
}
function open(ctx, wantTab) {
  if (ctx) bookCtx = ctx;
  if (!dlg) build();
  if (dlg.open) return;
  buildTabs();
  if (wantTab) tab = wantTab;
  render();
  dlg.showModal();
  dlg.querySelector('[role=tab][aria-selected=true]')?.focus();
}
const close = () => { if (dlg?.open) dlg.close(); };

load();
window.EmberProgress = {
  award, visit, open, close, toast, icon, STICKERS, addStickers, grant, bonus, addTab, refresh: () => { if (dlg?.open) render(); },
  onAward: f => awardListeners.push(f),
  isOpen: () => !!dlg?.open,
  state: () => state,
  sparks: () => state.sparks,
  onChange: f => listeners.push(f),
  _reset: () => { state = blank(); changed(); },
  _test: { progressOf, setCtx: c => { bookCtx = c; }, load: () => { state = blank(); load(); return state; }, KEY },
};
})();
