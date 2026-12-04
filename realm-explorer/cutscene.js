// Little movies: a painted backdrop that drifts, characters who walk into frame, cinema bars, title cards and
// dialogue with portraits. A scene is a list of steps that play one after another; the player can skip any time
// (Esc, S or the Skip button) and the scene jumps ahead, still stopping at any choice that needs an answer.
//
//   const choice = await EmberCutscene.play([
//     { bg: 'backdrops/castle-hall.jpg', focus: .4 },                  // the picture, and how far along it to look (0 to 1)
//     { fade: 'in' },
//     { enter: 0, from: 'left', at: .3 }, { enter: 3, from: 'right', at: .7 },   // actors are keyed by the numbers in ctx.actors
//     { say: 3, text: 'Ah, Ember!' },                                  // click, Enter or Space moves on
//     { say: { name: 'Evelynn' }, text: 'A speaker with no picture.' },
//     { hop: 0 }, { face: 3, dir: -1 }, { move: 3, to: .6 }, { sparkle: 3 }, { wait: 600 },
//     { title: 'The Castle Hall', sub: 'Chapter one' },
//     { choose: [{ label: 'Join the party', value: true, primary: true }, { label: 'Not yet', value: false }] },
//     { exit: 3, to: 'right' }, { fade: 'out' },
//   ], { actors: { 0: { name, img, frames, fw, fh, h }, … }, portrait: (key, px) => html, duck: on => {} });
//
// Everything is sized in the stage's own units (cqw), so it looks the same at any size. With reduced motion
// there is no drifting, sliding or typing: each step simply happens.
(() => {
'use strict';
const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const BASE_H = 30;   // an actor of height 216 is this tall, in cqw (the stage is 56.25cqw high)
let run = null;      // the scene that is playing

function build(stage) {
  const root = document.createElement('div');
  root.className = 'cine'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'A short scene');
  root.innerHTML = `<div class="cine-bg"></div><div class="cine-actors"></div><div class="cine-fx"></div>
    <div class="cine-bar top"></div><div class="cine-bar bottom"></div>
    <div class="cine-title" hidden><b></b><span></span></div>
    <div class="cine-box" hidden><div class="cine-who"></div><p class="cine-text" aria-live="polite"></p><div class="cine-actions"></div><span class="cine-more" aria-hidden="true">&#9662;</span></div>
    <div class="cine-fade"></div>
    <button type="button" class="cine-skip">Skip <span aria-hidden="true">&#9656;&#9656;</span></button>`;
  stage.appendChild(root);
  return root;
}

function play(steps, ctx = {}) {
  if (run) return Promise.resolve(null);
  const stage = document.getElementById('stage');
  if (!stage) return Promise.resolve(null);
  const root = build(stage), q = s => root.querySelector(s);
  const actorsBox = q('.cine-actors'), box = q('.cine-box'), textEl = q('.cine-text'), who = q('.cine-who'), actions = q('.cine-actions'), fade = q('.cine-fade'), bg = q('.cine-bg'), fx = q('.cine-fx');
  const S = { skipping: false, wake: null, advance: null, sprites: {}, result: null, timers: [], pending: [] };
  run = S;

  // sleeping that a skip cuts short
  const sleep = ms => new Promise(res => {
    if (S.skipping || reduce) return res();
    const t = setTimeout(done, ms); S.timers.push(t);
    function done() { S.wake = null; res(); }
    S.wake = () => { clearTimeout(t); done(); };
  });
  const frame = () => new Promise(res => requestAnimationFrame(() => res()));

  // ---- actors ----
  function actor(key) {
    if (S.sprites[key]) return S.sprites[key];
    const def = ctx.actors?.[key];
    if (!def) return null;
    const H = BASE_H * (def.h || 200) / 216, W = H * def.fw / def.fh;
    const el = document.createElement('div');
    el.className = 'cine-actor';
    el.style.cssText = `width:${W}cqw;height:${H}cqw;background-image:url('${def.img}');background-size:${def.frames * 100}% 100%;opacity:0`;
    el.setAttribute('role', 'img'); el.setAttribute('aria-label', def.name);
    actorsBox.appendChild(el);
    return (S.sprites[key] = { el, def, x: .5, dir: 1, W, H });
  }
  const place = (a, x, dir = a.dir) => { a.x = x; a.dir = dir; a.el.style.left = `${x * 100}%`; a.el.style.setProperty('--dir', dir); };
  const edge = side => side === 'left' ? -.18 : 1.18;
  async function slide(a, to, ms) {
    a.el.style.transition = reduce || S.skipping ? 'none' : `left ${ms}ms ease-in-out`;
    a.el.classList.toggle('walking', !reduce && !S.skipping);
    place(a, to, to > a.x ? 1 : to < a.x ? -1 : a.dir);
    await sleep(ms);
    a.el.classList.remove('walking');
    a.el.style.transition = 'none';
  }

  // ---- speech ----
  async function say(key, text) {
    const a = typeof key === 'object' ? null : actor(key), name = typeof key === 'object' ? key.name : (a?.def.name || '');
    who.innerHTML = `${typeof key !== 'object' && ctx.portrait ? ctx.portrait(key, 56) : ''}<b>${esc(name)}</b>`;
    actions.innerHTML = '';
    box.hidden = false;
    if (a) { a.el.classList.add('talking'); [...actorsBox.children].forEach(c => { if (c !== a.el) c.classList.remove('talking'); }); }
    if (S.skipping) { textEl.textContent = text; return; }
    // typed out; a click finishes the line, the next click moves on
    let n = 0, typing = !reduce;
    textEl.textContent = typing ? '' : text;
    box.classList.toggle('typing', typing);
    S.advance = () => { if (typing) { typing = false; n = text.length; textEl.textContent = text; box.classList.remove('typing'); } else S.next?.(); };
    await new Promise(res => {
      S.next = res;
      if (S.skipping) return res();
      const tick = () => {
        if (!typing || S !== run) return;
        n = Math.min(text.length, n + 2); textEl.textContent = text.slice(0, n);
        if (n >= text.length) { typing = false; box.classList.remove('typing'); } else S.timers.push(setTimeout(tick, 26));
      };
      if (typing) tick();
    });
    box.classList.remove('typing'); S.advance = null; S.next = null;
  }
  async function choose(options) {
    S.skipping = false;   // a choice always waits for you, even if you skipped
    textEl.textContent = textEl.textContent || '';
    actions.innerHTML = options.map((o, i) => `<button type="button" class="${o.primary ? 'cine-primary' : ''}" data-i="${i}">${esc(o.label)}</button>`).join('');
    box.hidden = false;
    const value = await new Promise(res => {
      actions.querySelectorAll('button').forEach(b => b.addEventListener('click', () => res(options[+b.dataset.i].value)));
      actions.querySelector('button')?.focus({ preventScroll: true });
    });
    actions.innerHTML = '';
    return value;
  }

  // ---- little effects ----
  function sparkle(key) {
    if (S.skipping || reduce) return;
    const a = typeof key === 'number' || typeof key === 'string' ? actor(key) : null, cx = a ? a.x * 100 : 50, cy = a ? 100 - a.H * 100 / 56.25 * .55 : 45;
    for (let i = 0; i < 16; i++) {
      const p = document.createElement('i');
      p.style.cssText = `left:${cx + (Math.random() - .5) * 8}%;top:${cy + (Math.random() - .5) * 20}%;--dx:${(Math.random() - .5) * 8}cqw;--dy:${-3 - Math.random() * 8}cqw;animation-delay:${Math.random() * .25}s`;
      fx.appendChild(p); setTimeout(() => p.remove(), 1600);
    }
  }
  async function title(text, sub, ms = 1700) {
    const t = q('.cine-title');
    t.querySelector('b').textContent = text; t.querySelector('span').textContent = sub || '';
    t.hidden = false; t.classList.remove('out'); void t.offsetWidth; t.classList.add('in');
    await sleep(ms);
    t.classList.remove('in'); t.classList.add('out');
    await sleep(500);
    t.hidden = true;
  }
  async function background(step) {
    const x = (step.focus ?? .5) * 100;
    bg.style.backgroundImage = `url('${step.bg}')`;
    bg.style.transition = 'none';
    bg.style.backgroundPosition = `${x}% 50%`;
    bg.style.transform = 'scale(1)';
    bg.style.transformOrigin = `${x}% 60%`;
    if (reduce || S.skipping) return;
    await frame(); await frame();
    const ms = step.dur || 9000, drift = step.drift ?? 6;
    bg.style.transition = `transform ${ms}ms ease-out, background-position ${ms}ms ease-out`;
    bg.style.transform = `scale(${step.zoom || 1.1})`;
    bg.style.backgroundPosition = `${Math.min(100, Math.max(0, x + drift))}% 50%`;
  }

  // ---- the runner ----
  function onKey(e) {
    if (e.key === 'Escape' || e.key === 's' || e.key === 'S') { skip(); }
    else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
      if (e.target?.closest?.('.cine button')) return;   // a focused button does its own thing
      S.advance?.();
    } else if (e.key === 'Tab') return;
    e.stopImmediatePropagation(); e.preventDefault();
  }
  const skip = () => { S.skipping = true; S.wake?.(); S.next?.(); S.advance?.(); };
  const onClick = e => { if (e.target.closest('.cine-skip, .cine-actions')) return; S.advance?.(); };
  addEventListener('keydown', onKey, true);
  root.addEventListener('click', onClick);
  q('.cine-skip').addEventListener('click', skip);
  ctx.duck?.(true);

  return (async () => {
    root.classList.add('on');   // the cinema bars slide in
    await sleep(450);
    try {
      for (const step of steps) {
        if (step.when && !step.when(S.result)) continue;
        if (step.bg) await background(step);
        if (step.fade) {
          fade.style.transition = reduce || S.skipping ? 'none' : `opacity ${step.dur || 700}ms ease`;
          fade.style.opacity = step.fade === 'out' ? 1 : 0;
          await sleep(step.dur || 700);
        }
        if (step.enter != null) {
          const a = actor(step.enter);
          if (a) {
            const side = step.from || 'left';
            a.el.style.transition = 'none'; place(a, edge(side), side === 'left' ? 1 : -1); a.el.style.opacity = 1;
            await frame();
            const walk = slide(a, step.at ?? .5, step.dur || 1300).then(() => { if (step.face) place(a, a.x, step.face); });
            if (step.together) S.pending.push(walk); else await walk;   // together: they walk in at the same time
          }
        }
        if (step.move != null) { const a = actor(step.move); if (a) await slide(a, step.to, step.dur || 900); }
        if (step.exit != null) { const a = actor(step.exit); if (a) { await slide(a, edge(step.to || 'right'), step.dur || 1100); a.el.style.opacity = 0; } }
        if (step.face != null && step.enter == null) { const a = actor(step.face); if (a) place(a, a.x, step.dir || 1); }
        if (step.hop != null) { const a = actor(step.hop); if (a && !reduce && !S.skipping) { a.el.classList.remove('hop'); void a.el.offsetWidth; a.el.classList.add('hop'); await sleep(450); } }
        if (step.sparkle != null) sparkle(step.sparkle);
        if (step.title || step.say != null || step.choose || step.wait) { await Promise.all(S.pending); S.pending = []; }   // everyone has arrived before anyone speaks
        if (step.title) await title(step.title, step.sub, step.dur);
        if (step.say != null) await say(step.say, step.text);
        if (step.choose) S.result = await choose(step.choose);
        if (step.wait) await sleep(step.wait);
        if (step.call) step.call();
      }
    } finally {
      removeEventListener('keydown', onKey, true);
      ctx.duck?.(false);
      S.timers.forEach(clearTimeout);
      root.classList.remove('on'); root.classList.add('out');
      await new Promise(res => setTimeout(res, reduce ? 0 : 350));
      root.remove(); run = null;
    }
    return S.result;
  })();
}

window.EmberCutscene = { play, active: () => !!run, skip: () => run && (run.skipping = true, run.wake?.(), run.next?.(), run.advance?.()) };
})();
