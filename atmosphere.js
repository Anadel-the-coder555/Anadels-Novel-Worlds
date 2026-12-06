/* Atmosphere: time of day (morning / afternoon / night) and weather (sunny / cloudy / rain)
   laid over any game's existing background art. Nothing in the pictures is replaced: the look is a
   tint layer plus an animated effects canvas that sits just above the game canvas.

   - Weather is chosen per calendar day (same for every game, changes every day, no repeats back to back).
   - Time of day follows the real clock: 05:00-11:59 morning, 12:00-17:59 afternoon, otherwise night.
   - Indoor pictures (rooms, halls, ship cabins...) get a gentler version of the same look.
   - A small chip at the top right lets you pick a time and weather yourself (saved across games).
   - Testing: add ?time=night&weather=rain to any game's address.
   - A game can lock a setting with data-atmos-time / data-atmos-weather on its stage, or opt out
     with data-atmos="off". Any element can be the target with data-atmos (default: the .stage).
*/
(function (root) {
  'use strict';

  var WEATHERS = ['sunny', 'cloudy', 'rain'];
  var TIMES = ['morning', 'afternoon', 'night'];
  var ICON = { sunny: '☀️', cloudy: '☁️', rain: '🌧️', morning: '🌅', afternoon: '🌤️', night: '🌙' };
  var EPOCH = Date.UTC(2024, 0, 1);

  // ---------- pure helpers (also used by the tests) ----------
  function hash(n) {
    var x = Math.imul(n | 0, 2654435761) >>> 0;
    x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; x = Math.imul(x, 3266489917) >>> 0; x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }
  function dayIndex(date) { return Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - EPOCH) / 864e5); }
  // A chain over the days since the epoch where the weather ALWAYS changes from one day to the next.
  function weatherForDay(idx) {
    var w = 'sunny';
    for (var i = 1; i <= idx; i++) {
      var r = hash(i + 17);
      if (w === 'sunny') w = r < .6 ? 'cloudy' : 'rain';
      else if (w === 'cloudy') w = r < .55 ? 'sunny' : 'rain';
      else w = r < .6 ? 'cloudy' : 'sunny';
    }
    return w;
  }
  function timeForHour(h) { return h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 18 ? 'afternoon' : 'night'; }
  var INDOOR = /(dining|bedroom|ballroom|hall|library|study|kitchen|loft|foyer|atrium|workshop|room|below|cabin|galley|corridor|playroom|landing|-inn|shoes|dress|haberdashery|gallery|treehouse)/i;
  function classifyScene(name) {
    var base = String(name || '').split(/[?#]/)[0].split('/').pop();
    return { indoor: INDOOR.test(base), winter: /-winter/i.test(base), name: base };
  }

  var api = { WEATHERS: WEATHERS, TIMES: TIMES, hash: hash, dayIndex: dayIndex, weatherForDay: weatherForDay, timeForHour: timeForHour, classifyScene: classifyScene };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (!root || !root.document) return;
  root.Atmosphere = api;

  var doc = root.document;
  var reduced = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var KEY = 'novelRealm.atmosphere';

  function loadPrefs() { try { return JSON.parse(root.localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function savePrefs(p) { try { root.localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* private mode */ } }
  var prefs = loadPrefs();
  var inst = null;

  function resolve(lockTime, lockWeather) {
    var q; try { q = new URLSearchParams(root.location.search); } catch (e) { q = { get: function () { return null; } }; }
    function pick(list, lock, qv, pv, auto) {
      if (list.indexOf(lock) >= 0) return { v: lock, locked: true };
      if (list.indexOf(qv) >= 0) return { v: qv };
      if (list.indexOf(pv) >= 0) return { v: pv };
      return { v: auto };
    }
    var now = new Date();
    var t = pick(TIMES, lockTime, q.get('time'), prefs.time, timeForHour(now.getHours()));
    if (driven && !t.locked && TIMES.indexOf(q.get('time')) < 0) t = { v: driven, locked: true };   // a game with its own clock sets the time of day
    return {
      time: t,
      weather: pick(WEATHERS, lockWeather, q.get('weather'), prefs.weather, weatherForDay(dayIndex(now)))
    };
  }

  // ---------- styles ----------
  var CSS = [
    '.atmos{position:absolute;inset:0;pointer-events:none;overflow:hidden;border-radius:inherit;--k:1}',
    '.atmos.indoor{--k:.55}',
    '.atmos .l,.atmos .fx{position:absolute;inset:0;width:100%;height:100%}',
    '.atmos .l{opacity:0;transition:opacity 1.6s ease;-webkit-mask-image:linear-gradient(#000,#000 30%,rgba(0,0,0,.2) 62%,rgba(0,0,0,.12));mask-image:linear-gradient(#000,#000 30%,rgba(0,0,0,.2) 62%,rgba(0,0,0,.12))}',   /* the weather sits in the sky and background; the ground, where the characters walk, stays clear */
    '.atmos .l-morning{background:linear-gradient(180deg,rgba(255,190,130,.22),rgba(255,224,185,.07) 60%,rgba(255,240,220,0))}',
    '.atmos .l-sunny{background:radial-gradient(circle at 84% -8%,rgba(255,246,205,.3),rgba(255,236,170,.09) 34%,rgba(255,236,170,0) 66%);mix-blend-mode:screen}',
    '.atmos .l-cloudy{background:rgba(125,138,152,.1);-webkit-backdrop-filter:saturate(.85) brightness(.97);backdrop-filter:saturate(.85) brightness(.97)}',
    '.atmos .l-rain{background:linear-gradient(180deg,rgba(60,75,98,.26),rgba(78,94,115,.12));-webkit-backdrop-filter:saturate(.75) brightness(.9);backdrop-filter:saturate(.75) brightness(.9)}',
    '.atmos .l-night{background:radial-gradient(ellipse at 50% 42%,#7f8cc6 0%,#4f5d98 62%,#2e3769 100%);mix-blend-mode:multiply}',
    '.atmos.t-morning .l-morning,.atmos.t-night .l-night,.atmos.w-cloudy .l-cloudy,.atmos.w-rain .l-rain{opacity:var(--k)}',
    '.atmos.w-sunny:not(.t-night) .l-sunny{opacity:var(--k)}',
    '.atmos-chip{position:fixed;top:10px;right:10px;z-index:60;font:13px/1.3 "Segoe UI",system-ui,sans-serif;color:#f2ecde}',
    '.atmos-chip>button{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:6px 12px;border-radius:20px;border:1px solid rgba(255,255,255,.28);background:rgba(24,30,42,.74);color:inherit;font:inherit;cursor:pointer;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}',
    '.atmos-chip>button:hover{background:rgba(24,30,42,.9)}',
    '.atmos-chip>button:focus-visible{outline:3px solid #d8a446;outline-offset:2px}',
    '.atmos-pop{margin-top:6px;padding:10px 12px;border-radius:12px;background:rgba(24,30,42,.92);border:1px solid rgba(255,255,255,.2);display:grid;gap:8px;min-width:230px}',
    '.atmos-pop[hidden]{display:none}',
    '.atmos-pop p{margin:0;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#b9b3a3}',
    '.atmos-pop div{display:flex;flex-wrap:wrap;gap:5px}',
    '.atmos-pop button{min-height:32px;padding:4px 10px;border-radius:16px;border:1px solid rgba(255,255,255,.22);background:transparent;color:inherit;font:inherit;cursor:pointer}',
    '.atmos-pop button[aria-pressed=true]{background:#d8a446;color:#2b1d0e;border-color:#d8a446}',
    '.atmos-pop button:disabled{opacity:.4;cursor:default}',
    '.atmos-pop small{color:#b9b3a3}'
  ].join('');

  // ---------- effects ----------
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function cloudSprite(rgb) {
    var c = doc.createElement('canvas'); c.width = 420; c.height = 170; var g = c.getContext('2d');
    [[80, 112, 58], [150, 92, 70], [232, 80, 80], [312, 102, 62], [200, 116, 74], [120, 124, 48], [284, 124, 50], [360, 120, 40]].forEach(function (p) {
      var gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], p[2]);
      gr.addColorStop(0, 'rgba(' + rgb + ',.9)'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = gr; g.beginPath(); g.arc(p[0], p[1], p[2], 0, 7); g.fill();
    });
    return c;
  }

  function mount(host, anchor, lockTime, lockWeather) {
    var wrap = doc.createElement('div'); wrap.className = 'atmos'; wrap.setAttribute('aria-hidden', 'true');
    wrap.innerHTML = '<div class="l l-morning"></div><div class="l l-sunny"></div><div class="l l-cloudy"></div><div class="l l-rain"></div><div class="l l-night"></div>';
    var cv = doc.createElement('canvas'); cv.className = 'fx'; wrap.appendChild(cv);
    if (anchor) anchor.insertAdjacentElement('afterend', wrap); else host.appendChild(wrap);
    var cs = root.getComputedStyle(host); if (cs.position === 'static') host.style.position = 'relative';
    var g = cv.getContext('2d');

    var rand = rng(20240607), W = 1, H = 1, scale = 1;
    var drops = [], clouds = [], stars = [], flies = [], ripples = [];
    for (var i = 0; i < 260; i++) drops.push({ u: rand(), v: rand(), l: .6 + rand() * .8, s: .85 + rand() * .6 });
    for (i = 0; i < 8; i++) clouds.push({ u: rand() * 1.5 - .25, v: .02 + rand() * .3, s: .6 + rand() * .9, sp: .004 + rand() * .007 });
    for (i = 0; i < 80; i++) stars.push({ u: rand(), v: rand() * .5, r: .6 + rand() * 1.1, ph: rand() * 6.3 });
    for (i = 0; i < 16; i++) flies.push({ u: rand(), v: .45 + rand() * .5, ph: rand() * 6.3, sp: .5 + rand() });
    var sprites = { light: cloudSprite('255,255,255'), dark: cloudSprite('92,106,124'), night: cloudSprite('78,90,125') };

    var S = { time: 'afternoon', weather: 'sunny', indoor: false, winter: false };
    var lightning = { next: 14 + rand() * 20, queue: [], flash: 0 };
    var t = 0, last = 0, raf = 0;

    function size() {
      var w = host.clientWidth || 1, h = host.clientHeight || 1, d = Math.min(root.devicePixelRatio || 1, 1.5);
      W = Math.max(1, Math.round(w * d)); H = Math.max(1, Math.round(h * d)); cv.width = W; cv.height = H; scale = W / 900;
    }
    function effWeather() { return S.winter && S.weather === 'rain' ? 'cloudy' : S.weather; }

    function apply() {
      wrap.className = 'atmos t-' + S.time + ' w-' + effWeather() + (S.indoor ? ' indoor' : '');
      if (reduced) draw(0);
    }

    function rays(ox, oy, center, spread, rgb, a) {
      for (var i = 0; i < 6; i++) {
        var ang = center + (i - 2.5) * spread / 5, half = .05 + (i % 3) * .015, L = H * 1.5;
        var x1 = ox + Math.cos(ang - half) * L, y1 = oy + Math.sin(ang - half) * L, x2 = ox + Math.cos(ang + half) * L, y2 = oy + Math.sin(ang + half) * L;
        var gr = g.createLinearGradient(ox, oy, ox + Math.cos(ang) * L, oy + Math.sin(ang) * L);
        var al = a * (.7 + .3 * Math.sin(t * .4 + i * 1.3));
        gr.addColorStop(0, 'rgba(' + rgb + ',' + al + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(ox, oy); g.lineTo(x1, y1); g.lineTo(x2, y2); g.closePath(); g.fill();
      }
    }

    function draw(dt) {
      g.clearRect(0, 0, W, H);
      var wx = effWeather(), night = S.time === 'night', out = !S.indoor;

      // sun rays (daytime, clear)
      if (wx === 'sunny' && !night) {
        var morning = S.time === 'morning', k = out ? 1 : .55;
        if (morning) rays(W * .08, -H * .08, 1.0, .9, '255,214,150', .13 * k);
        else rays(W * .86, -H * .08, 2.15, .9, '255,246,205', .12 * k);
      }

      // clouds (outdoors)
      if (out) {
        var n = wx === 'cloudy' ? 7 : wx === 'rain' ? 8 : 3, base = wx === 'cloudy' ? .55 : wx === 'rain' ? .7 : .26;
        var sp = night ? sprites.night : wx === 'rain' ? sprites.dark : sprites.light;
        if (night) base *= .8;
        for (i = 0; i < n; i++) {
          var c = clouds[i]; c.u += c.sp * dt; if (c.u > 1.3) c.u = -.3;
          var cw = W * .3 * c.s, ch = cw * 170 / 420;
          g.globalAlpha = base * (wx === 'sunny' ? .8 : 1);
          g.drawImage(sp, c.u * W - cw / 2, c.v * H - ch / 2, cw, ch);
        }
        g.globalAlpha = 1;
      }

      // night sky
      if (night && out && wx !== 'rain') {
        var clear = wx === 'sunny' ? 1 : .35;
        for (i = 0; i < stars.length; i++) {
          var s = stars[i]; g.globalAlpha = clear * (.35 + .65 * (Math.sin(t * 1.4 + s.ph) * .5 + .5));
          g.fillStyle = '#fff'; g.fillRect(s.u * W, s.v * H, s.r * scale * 1.3, s.r * scale * 1.3);
        }
        g.globalAlpha = clear * (wx === 'sunny' ? 1 : .8);
        var mx = W * .84, my = H * .15, mr = Math.max(9, W * .026);
        var mg = g.createRadialGradient(mx, my, mr * .6, mx, my, mr * 5);
        mg.addColorStop(0, 'rgba(215,228,255,.4)'); mg.addColorStop(1, 'rgba(215,228,255,0)');
        g.fillStyle = mg; g.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
        g.fillStyle = '#f5f2e3'; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill();
        g.fillStyle = 'rgba(190,190,175,.35)'; g.beginPath(); g.arc(mx - mr * .3, my - mr * .2, mr * .28, 0, 7); g.arc(mx + mr * .35, my + mr * .3, mr * .2, 0, 7); g.fill();
        g.globalAlpha = 1;
        if (wx === 'sunny' && !reduced) {
          for (i = 0; i < flies.length; i++) {
            var f = flies[i], fx = (f.u + Math.sin(t * .3 * f.sp + f.ph) * .03) * W, fy = (f.v + Math.cos(t * .4 * f.sp + f.ph) * .02) * H;
            var fa = Math.max(0, Math.sin(t * 1.3 * f.sp + f.ph)) * .9, fr = 5 * scale;
            if (fa < .03) continue;
            var fg = g.createRadialGradient(fx, fy, 0, fx, fy, fr * 2.2); fg.addColorStop(0, 'rgba(225,255,150,' + fa + ')'); fg.addColorStop(1, 'rgba(225,255,150,0)');
            g.fillStyle = fg; g.fillRect(fx - fr * 2.2, fy - fr * 2.2, fr * 4.4, fr * 4.4);
          }
        }
      }
      // warm lamplight indoors at night
      if (night && !out) {
        var fl = .09 + .02 * Math.sin(t * 6.3) + .015 * Math.sin(t * 2.1), lg = g.createRadialGradient(W * .5, H * .78, 0, W * .5, H * .78, W * .6);
        lg.addColorStop(0, 'rgba(255,190,115,' + fl + ')'); lg.addColorStop(1, 'rgba(255,190,115,0)');
        g.fillStyle = lg; g.fillRect(0, 0, W, H);
      }

      // rain
      if (wx === 'rain' && !reduced) {
        var cnt = Math.min(drops.length, Math.max(70, Math.round(W * H / 7000))), ka = out ? 1 : .3;
        if (!out) cnt = Math.round(cnt / 3);
        g.lineWidth = Math.max(1, scale * 1.1); g.lineCap = 'round';
        for (var b = 0; b < 2; b++) {
          g.strokeStyle = 'rgba(214,228,248,' + ((b ? .55 : .32) * ka) + ')'; g.beginPath();
          for (i = b; i < cnt; i += 2) {
            var d = drops[i]; d.v += d.s * dt * 1.15; d.u -= d.s * dt * 1.15 * .16 * H / W;
            if (d.v > 1) { d.v -= 1; if (out && rand() < .16) ripples.push({ u: rand(), v: .64 + rand() * .32, t: 0 }); }
            if (d.u < 0) d.u += 1;
            var x = d.u * W, y = d.v * H, len = 16 * scale * d.l;
            g.moveTo(x, y); g.lineTo(x - len * .16, y + len);
          }
          g.stroke();
        }
        g.lineWidth = Math.max(1, scale);
        for (i = ripples.length - 1; i >= 0; i--) {
          var r = ripples[i]; r.t += dt; if (r.t > .6) { ripples.splice(i, 1); continue; }
          var rx = (3 + r.t * 30) * scale; g.strokeStyle = 'rgba(225,235,250,' + (.34 * (1 - r.t / .6)) + ')';
          g.beginPath(); g.ellipse(r.u * W, r.v * H, rx, rx * .32, 0, 0, 7); g.stroke();
        }
        if (out) {
          lightning.next -= dt;
          if (lightning.next <= 0) { lightning.queue = [0, .17]; lightning.t = 0; lightning.next = 22 + rand() * 30; }
          if (lightning.queue.length) {
            lightning.t += dt;
            if (lightning.t >= lightning.queue[0]) { lightning.queue.shift(); lightning.flash = .38; }
          }
          if (lightning.flash > .005) { g.fillStyle = 'rgba(232,238,255,' + lightning.flash + ')'; g.fillRect(0, 0, W, H); lightning.flash *= Math.pow(.02, dt); }
        }
      }
    }

    function frame(ts) {
      raf = root.requestAnimationFrame(frame);
      if (doc.hidden) { last = 0; return; }
      var dt = last ? Math.min(.1, (ts - last) / 1000) : 0; last = ts; t += dt; draw(dt);
    }

    size();
    if (root.ResizeObserver) new root.ResizeObserver(function () { size(); if (reduced) draw(0); }).observe(host);
    else root.addEventListener('resize', size);
    if (!reduced) raf = root.requestAnimationFrame(frame);

    return {
      wrap: wrap,
      set: function (o) { var c = false; for (var k in o) if (S[k] !== o[k]) { S[k] = o[k]; c = true; } if (c) apply(); },
      get: function () { return { time: S.time, weather: S.weather, indoor: S.indoor }; }
    };
  }

  // ---------- picking up the background from the game's own drawing ----------
  // Games draw their picture with drawImage; watching that one call tells us which place is on screen
  // (and so whether it is a room or the outdoors) without touching any game's code.
  function hookCanvas(canvas, onScene) {
    var proto = root.CanvasRenderingContext2D && root.CanvasRenderingContext2D.prototype;
    if (!proto || proto.__atmosHooked) return;
    var orig = proto.drawImage, seen = typeof WeakMap === 'function' ? new WeakMap() : null, lastImg = null;
    proto.__atmosHooked = true;
    proto.drawImage = function (img) {
      if (img !== lastImg && seen && this.canvas === canvas && img && img.naturalWidth >= 900) {
        var kind = seen.get(img);
        if (kind === undefined) {
          var src = img.currentSrc || img.src || '';
          kind = /\.jpe?g(\?|#|$)/i.test(src) ? classifyScene(src) : null; seen.set(img, kind);
        }
        if (kind) { lastImg = img; onScene(kind); }
      }
      return orig.apply(this, arguments);
    };
  }

  // ---------- the little time / weather chip ----------
  function buildChip() {
    var chip = doc.createElement('div'); chip.className = 'atmos-chip';
    chip.innerHTML = '<button type="button" aria-expanded="false" aria-haspopup="true"></button>' +
      '<div class="atmos-pop" hidden><p>Time of day</p><div data-k="time"></div><p>Weather</p><div data-k="weather"></div><small>“Auto” follows the clock and today’s weather.</small></div>';
    doc.body.appendChild(chip);
    var btn = chip.querySelector('button'), pop = chip.querySelector('.atmos-pop');
    function opts(key, list) {
      var box = pop.querySelector('[data-k=' + key + ']');
      ['auto'].concat(list).forEach(function (v) {
        var b = doc.createElement('button'); b.type = 'button'; b.dataset.v = v;
        b.textContent = (ICON[v] ? ICON[v] + ' ' : '') + v.charAt(0).toUpperCase() + v.slice(1); box.appendChild(b);
      });
      box.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b || b.disabled) return;
        if (b.dataset.v === 'auto') delete prefs[key]; else prefs[key] = b.dataset.v;
        savePrefs(prefs); refresh();
      });
    }
    opts('time', TIMES); opts('weather', WEATHERS);
    btn.addEventListener('click', function () { var o = pop.hidden; pop.hidden = !o; btn.setAttribute('aria-expanded', String(o)); });
    return { chip: chip, btn: btn, pop: pop };
  }

  var ui = null, lockT = '', lockW = '', driven = '';
  function refresh() {
    if (!inst) return;
    var r = resolve(lockT, lockW);
    inst.set({ time: r.time.v, weather: r.weather.v });
    if (!ui) return;
    var s = inst.get(), wl = s.weather === 'sunny' && s.time === 'night' ? 'Clear' : s.weather.charAt(0).toUpperCase() + s.weather.slice(1);
    ui.btn.textContent = ICON[s.time] + ' ' + s.time.charAt(0).toUpperCase() + s.time.slice(1) + ' · ' + (s.time === 'night' && s.weather === 'sunny' ? '🌟' : ICON[s.weather]) + ' ' + wl;
    ['time', 'weather'].forEach(function (k) {
      var locked = (k === 'time' ? r.time : r.weather).locked, cur = prefs[k] || 'auto';
      [].forEach.call(ui.pop.querySelectorAll('[data-k=' + k + '] button'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === cur)); b.disabled = locked; });
    });
  }

  function start() {
    var host = doc.querySelector('[data-atmos]:not([data-atmos=off])') || (doc.querySelector('[data-atmos=off]') ? null : doc.querySelector('.stage'));
    if (!host) return;
    var st = doc.createElement('style'); st.textContent = CSS; doc.head.appendChild(st);
    lockT = host.getAttribute('data-atmos-time') || ''; lockW = host.getAttribute('data-atmos-weather') || '';
    var anchor = null, cvs = host.querySelectorAll('canvas');
    for (var i = 0; i < cvs.length; i++) if (!cvs[i].hidden) { anchor = cvs[i]; break; }
    inst = mount(host, anchor, lockT, lockW);
    if (anchor) hookCanvas(anchor, function (k) { inst.set({ indoor: k.indoor, winter: k.winter }); });
    if (host.getAttribute('data-atmos') === 'indoor') inst.set({ indoor: true });
    ui = buildChip(); refresh();
    root.setInterval(refresh, 60000);
    root.Atmosphere.setScene = function (name) { var k = classifyScene(name); inst.set({ indoor: k.indoor, winter: k.winter }); };
    root.Atmosphere.state = function () { return inst.get(); };
    root.Atmosphere.drive = function (time) { driven = TIMES.indexOf(time) >= 0 ? time : ''; refresh(); };   // a game with its own day: drive('night'), or drive('') to follow the clock again
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : this);
