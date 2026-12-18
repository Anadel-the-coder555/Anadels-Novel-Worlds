// Stormy weather for Soulmates: a heaving sea and storm clouds drawn by a shader (the same idea as the moving sea in
// Gravity Thief), laid over the painted sea and sky through a mask made from each painting (storm-mask-*.png: red is
// sea, green is sky, blue is the wet sand the surf runs up). On the island the waves roll in and crash on the beach;
// on the ship, spray bursts over the rail when a big one hits the hull. Rain, wind and lightning go over everything
// outdoors. game.js calls layer() after the painting, spray() before the people, and overlay() over everyone.
(() => {
'use strict';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// per painting: where the horizon sits (fraction of the painting's height), how high the eye is over the water (m),
// and on the island, the row where the sea meets the sand (the breakers crash just before it)
const SEAS = {
  deck: { mask: 'storm-mask-deck.png', hz: .434, eye: 9, rail: 251 },
  upper: { mask: 'storm-mask-upper.png', hz: .251, eye: 11, railFrom: 'railW' },
  goldtooth: { mask: 'storm-mask-goldtooth.png', hz: .43, eye: 9, rail: 232 },
  evangeline: { mask: 'storm-mask-evangeline.png', hz: .44, eye: 9, rail: 240 },
  rival: { mask: 'storm-mask-rival.png', hz: .42, eye: 9, rail: 345 },
  island: { mask: 'storm-mask-island.png', hz: .25, eye: 24, shore: .688, breakAt: 12 },
};

const VERT = 'attribute vec2 p; varying vec2 vUv; void main(){ vUv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }';
const FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uMask, uPaint;
uniform float uT, uU0, uDU, uAsp, uHz, uEye, uShore, uSV, uMode, uFlash, uBoltN, uMurk, uCalm;
uniform vec2 uBolt[10];
const float F = 1.2;          // focal length, in painting heights
const float A = 3.2;          // storm swell height (m)

// smoothstep with its edges either way round (GLSL leaves edge0 > edge1 undefined)
float ss(float a, float b, float x){ return a < b ? smoothstep(a, b, x) : 1. - smoothstep(b, a, x); }
float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f); return mix(mix(hsh(i), hsh(i + vec2(1, 0)), u.x), mix(hsh(i + vec2(0, 1)), hsh(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p){ float s = 0., w = .5; for (int i = 0; i < 5; i++) { s += vn(p) * w; p = p * 2.03 + vec2(17.1, 9.3); w *= .5; } return s; }

// the swell: sharp-crested waves (exp of a sine) from several directions, each pushing the next a little so the
// crests bunch up and the troughs flatten, as they do in a real gale. Deep water: speed follows sqrt(g k).
float swell(vec2 p, int n){
  float h = 0., w = 1., k = .16, a = .35, sum = 0.;
  for (int i = 0; i < 16; i++) {
    if (i >= n) break;
    vec2 d = vec2(sin(a), cos(a));
    float x = dot(d, p) * k + uT * sqrt(9.8 * k), e = exp(sin(x) - 1.);
    h += e * w; sum += w;
    p += d * e * cos(x) * w * 1.6 / k * .08;
    w *= .74; k *= 1.28; a += 2.39;
  }
  return h / sum;
}
// the breakers rolling in to the island: s is how far out from the sand; ph is where we are in the wave (0 its face)
const float LAM = 11., SPD = 4., BRK = 12.;   // spacing of the breakers (m), their speed (m/s), where they break
float surfPhase(vec2 p, float s){ return fract((s + uT * SPD) / LAM + .07 * sin(p.x * .05) + .04 * sin(p.x * .13 + 1.) + .35 * (vn(vec2(p.x * .025, 3.)) - .5) + .12 * (vn(vec2(p.x * .09, 8.)) - .5)); }
float breaker(float ph, float s){
  float f0 = .12;
  float prof = ph < f0 ? pow(ph / f0, 2.) : pow(1. - (ph - f0) / (1. - f0), 2.6);
  float grow = exp(-pow((s - BRK - 2.) / 5., 2.)) * 1.1 + ss(0., 12., s) * .3;   // rears up, then collapses
  return prof * grow;
}
float height(vec2 p, int n){
  float amp = mix(1., .3, uCalm);   // a fine day: the same sea, but a gentle swell
  if (uMode < .5) return swell(p, n) * A * amp;
  float s = uShore - p.y;
  float h = swell(p * 1.6, n) * .45 * ss(0., 10., s);
  return (h + breaker(surfPhase(p, s), s)) * mix(1., .45, uCalm);
}

vec3 stormSky(vec2 q, float u){   // q: painting uv (v from the top)
  float above = clamp((uHz - q.y) / max(uHz, .05), 0., 1.);
  vec2 c = vec2(q.x * uAsp * 2.2, q.y * 5.);
  vec2 wv = vec2(fbm(c + vec2(uT * .05, 0.)), fbm(c + vec2(3.1, uT * .03)));
  float d = fbm(c * 1.3 + wv * 1.6 + vec2(uT * .09, uT * .02));
  float d2 = fbm(c * 3.1 - wv + vec2(uT * .16, 0.));
  vec3 col = mix(vec3(.42, .46, .5), vec3(.2, .22, .26), ss(0., .8, above));
  col = mix(col, vec3(.12, .13, .16), ss(.45, .8, d) * .8);                 // the heavy dark masses
  col += vec3(.1, .1, .11) * ss(.55, .75, d2) * (1. - ss(.5, .9, d)); // torn lighter edges
  // grey curtains of rain hanging under the clouds near the horizon
  float shaft = vn(vec2(q.x * uAsp * 9. + q.y * 3., uT * .2)) * ss(.0, .3, 1. - above);
  col = mix(col, vec3(.38, .41, .44), shaft * .35);
  // lightning: the clouds light up from inside, and the bolt itself
  float glow = 0., core = 0.;
  for (int i = 0; i < 9; i++) {
    if (float(i) + 1. >= uBoltN) break;
    vec2 a = uBolt[i], b = uBolt[i + 1], pa = (q - a) * vec2(uAsp, 1.), ba = (b - a) * vec2(uAsp, 1.);
    float dd = length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.));
    core = max(core, ss(.0035, .0005, dd)); glow += exp(-dd * 55.) * .35;
  }
  col += uFlash * (vec3(.55, .6, .75) * (d * .9 + .2) + vec3(.7, .75, 1.) * glow) + vec3(.95, .97, 1.) * core * uFlash * 1.4;
  return col;
}

void main(){
  vec2 q = vec2(uU0 + vUv.x * uDU, vUv.y);
  vec3 m = texture2D(uMask, q).rgb;
  if (m.r + m.b + m.g * (1. - uCalm) < .01) { gl_FragColor = vec4(0.); return; }
  vec3 outCol = vec3(0.); float alpha = 0.;

  // ---- sky ----
  if (m.g > .01 && uCalm < .5) {
    vec3 sky = stormSky(q, vUv.x) * .72;
    float a = m.g * mix(uMurk, 1., ss(uHz, uHz - .12, q.y));   // the islands show dimly through the murk
    outCol += sky * a; alpha += a;
  }

  // ---- sea: march a ray from the eye down to the moving water ----
  if (m.r > .01 || m.b > .01) {
    float cx = uAsp * .5;
    vec3 ro = vec3(0., uEye, 0.), rd = normalize(vec3(q.x * uAsp - cx, -(q.y - uHz), F));
    float top = uMode < .5 ? A : 3.;
    float t0 = max(0., (uEye - top) / max(-rd.y, 1e-4)), t1 = min(uEye / max(-rd.y, 1e-4), 2500.);
    float t = t0, lt = t0, dh = 0., ldh = 0.;
    bool hit = false;
    float stp = (t1 - t0) / 56.;
    for (int i = 0; i < 56; i++) {
      vec3 pp = ro + rd * t;
      dh = pp.y - height(pp.xz, 6);
      if (dh < 0.) { hit = true; break; }
      lt = t; ldh = dh; t += stp;
    }
    if (hit) { for (int i = 0; i < 7; i++) { float mt = (lt + t) * .5; vec3 pp = ro + rd * mt; float d = pp.y - height(pp.xz, 6); if (d < 0.) t = mt; else lt = mt; } }
    else t = t1;
    vec3 P = ro + rd * t;
    float dist = t, detail = 1. - ss(40., 400., dist);
    int nn = 14;
    float e = .08 + dist * .004, h0 = height(P.xz, nn);
    vec3 N = normalize(vec3(h0 - height(P.xz + vec2(e, 0.), nn), e, h0 - height(P.xz + vec2(0., e), nn)));
    // small chop and rain-pocked ripples close up
    vec2 rp = P.xz * 1.7 + vec2(uT * .9, -uT * 1.3);
    N = normalize(N + vec3(vn(rp) - .5, 0., vn(rp + 7.3) - .5) * .35 * detail);
    N = normalize(mix(N, vec3(0., 1., 0.), ss(200., 1500., dist) * .7));
    vec3 V = -rd;
    float fres = .03 + .97 * pow(1. - max(dot(N, V), 0.), 5.);
    vec3 R = reflect(rd, N);
    vec3 skyR = mix(vec3(.4, .44, .48), vec3(.22, .24, .28), clamp(R.y * 2., 0., 1.)) + uFlash * vec3(.5, .55, .7);
    vec3 deep = uMode < .5 ? vec3(.04, .1, .12) : vec3(.1, .26, .24) + vec3(.05, .08, .05) * vn(P.xz * .15);
    vec3 col = mix(deep, skyR, fres);
    // light through the thin tops of the waves turns them glassy green
    float crest = uMode < .5 ? h0 / A : h0 / 2.;
    col += vec3(.06, .2, .17) * pow(clamp(crest, 0., 1.), 2.) * (1. - fres) * 1.4;
    // foam: whitecaps on the crests, streaks dragged out by the wind, and the churned water behind a breaker
    vec2 fp = P.xz * vec2(.6, .25) + vec2(uT * .2, -uT * .5);
    float lace = vn(fp * 2.) * vn(fp * 5.3 + 3.) + vn(P.xz * .9 - uT * .3) * .4;
    float foam = ss(.62, .82, crest + lace * .35) * (uMode < .5 ? 1. : .5);
    foam += ss(.55, .75, vn(vec2(P.x * .5, P.z * .08 - uT * .4)) * lace) * .5 * detail;   // wind streaks
    if (uMode > .5) {
      float s = uShore - P.z, ph = surfPhase(P.xz, s);
      vec2 lp = vec2(P.x * .5, s * 1.2 + uT * SPD * 1.1);
      float lace2 = vn(lp) * .45 + vn(lp * 2.7 + 5.) * .3 + vn(lp * 6.3 + 2.) * .25;   // lacy, full of holes
      float wave = floor((s + uT * SPD) / LAM + .5);
      float seg = .45 + .55 * ss(.25, .6, vn(vec2(P.x * .06, wave * 3.7)));             // some stretches break harder
      float broken = ss(BRK + 1., BRK - 1.5, s);   // shoreward of the break each wave is a rolling wall of white
      float wall = (ph < .1 ? ss(0., .02, ph) : 1. - ss(.25, .5, ph)) * broken;
      float trail = ss(.98, .45, ph) * broken * .6;                     // the old foam left behind it
      foam += wall * seg * ss(.2, .5, lace2 + .2) * 1.3 + trail * ss(.5, .72, lace2);
      foam += ss(4., 0., s) * ss(.25, .6, lace2) * .9;          // the wash at the edge of the sand
      foam += exp(-pow((s - BRK) / 2.2, 2.)) * ss(.0, .04, ph) * ss(.4, .15, ph) * 1.8;   // the lip crashing down
      foam += ss(.12, .0, ph) * ss(.5, .9, crest) * (1. - broken) * .7;                   // whitecaps before they break
      col = mix(col, vec3(.25, .3, .24), ss(8., 0., s) * .35);        // sand churned up in the shallows
    }
    foam = clamp(foam, 0., 1.);
    vec3 foamCol = vec3(1., 1.03, 1.05) * (.8 + .2 * max(N.y, 0.)) + uFlash * .3;
    if (uCalm > .5) {
      // a sunny day: keep the painted water and make it move, with light and shade rolling across the swells,
      // sparkles where the sun catches a ripple, and a little white water where the waves break on the beach
      vec3 paint = texture2D(uPaint, q).rgb;
      vec3 L = normalize(vec3(-.25, .55, .8));
      float shade = (dot(N, L) - L.y) * 2.6 * (.35 + .65 * detail + .3);
      col = paint * (1. + clamp(shade * mix(1., .6, uMode), -.3, .38));
      col += vec3(.1, .2, .25) * (fres - .05) * .6;
      float spec = pow(max(dot(R, L), 0.), 180.) * (.4 + 1.2 * detail);
      col += vec3(1., .97, .88) * spec * 1.6;
      foam *= uMode > .5 ? .75 : .18;
      col = mix(col, vec3(1., 1., .98), foam * .9);
      col = mix(col, paint, ss(250., 1800., dist) * .8);   // far off, the painting's own haze
    } else {
      col *= .72;                                 // the gloom (the painting gets it from gloom())
      col = mix(col, foamCol, foam * .95);
      // spray and rain mist hanging over the far water
      col = mix(col, (vec3(.4, .43, .46) + uFlash * .4) * .75, ss(60., 900., dist) * .85);
    }
    float a = m.r;
    // the surf running up the sand and sliding back, with wet sand left behind
    if (m.b > .01 && uMode > .5) {
      float x = q.x * uAsp * 40.;
      float ph = fract(uT * SPD / LAM + .07 * sin(x * .05) + .04 * sin(x * .13 + 1.) + .1 * (vn(vec2(x * .02, 3.)) - .5) + .1);
      float run = ss(0., .3, ph) * ss(.98, .5, ph) * (.75 + .5 * vn(vec2(x * .03, floor(uT * SPD / LAM))));   // up, then back down
      float up = (uSV - q.y) * 14.;                                    // how far up the sand this pixel is (0..1)
      float edge = run - up + (vn(vec2(x * .4, 1.)) - .5) * .08;
      float sheet = ss(0., .05, edge);
      float wash = sheet * mix(1., .75, uCalm) * (ss(.12, 0., edge) * .8 + .25 * ss(.35, .7, vn(vec2(x * .6, q.y * 90.))));   // a bright leading edge, thin lace behind
      outCol += vec3(1., 1.02, 1.03) * wash * m.b; alpha += wash * m.b;
      float wet = ss(-.1, 0., max(run, .3) - up) * .3 * m.b * (1. - wash);
      outCol += mix(vec3(.09, .08, .07), vec3(.45, .38, .3), uCalm) * wet; alpha += wet;
    }
    outCol += col * a; alpha += a;
  }
  alpha = min(alpha, 1.);
  gl_FragColor = vec4(min(outCol, vec3(alpha)), alpha);
}`;

function createStorm() {
  const masks = {};
  let gl = null, prog = null, U = {}, cv = null, tex = new Map();
  try {
    cv = document.createElement('canvas');
    gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
    if (gl) {
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      ['uMask', 'uT', 'uU0', 'uDU', 'uAsp', 'uHz', 'uEye', 'uShore', 'uSV', 'uMode', 'uFlash', 'uBoltN', 'uMurk', 'uCalm', 'uPaint', 'uBolt'].forEach(n => { U[n] = gl.getUniformLocation(prog, n === 'uBolt' ? 'uBolt[0]' : n); });
    }
  } catch (e) { console.warn('Storm sea shader unavailable:', e); gl = null; }

  function loadMasks() {
    return Promise.all(Object.entries(SEAS).map(([k, s]) => new Promise(res => {
      const im = new Image(); im.onload = () => { masks[k] = im; res(); }; im.onerror = () => res(); im.src = s.mask;
    })));
  }
  function texFor(k, img = masks[k]) {
    if (tex.has(k)) return tex.get(k);
    let t = null;
    try {
      t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    } catch (e) { t = null; }   // a page opened from disk can't hand its pictures to WebGL: the rain still falls
    tex.set(k, t); return t;
  }

  // ---- lightning: every so often a bolt, a double flicker, and the sky lights up ----
  let nextBolt = 4 + Math.random() * 5, boltAt = -99, bolt = [];
  function flashAt(t) {
    const a = t - boltAt; if (a < 0 || a > 1.1) return 0;
    return Math.max(Math.exp(-a * 9) * 1.2, a > .16 ? Math.exp(-(a - .16) * 6) * .8 : 0, a > .45 ? Math.exp(-(a - .45) * 9) * .35 : 0);
  }
  function makeBolt(u0, du, hz) {
    const pts = []; let x = u0 + du * (.15 + Math.random() * .7), y = 0;
    const end = hz * (.75 + Math.random() * .25), n = 10;
    for (let i = 0; i < n; i++) { pts.push([x, y]); y += end / (n - 1); x += (Math.random() - .5) * .018 * (1 + Math.random()); }
    return pts;
  }

  // ---- rain and spray (2D) ----
  const drops = Array.from({ length: 320 }, () => ({ x: Math.random() * 1100 - 70, y: Math.random() * 600, z: Math.random() }));
  const spray = [];   // { x, y, vx, vy, r, life, max }
  const splashes = [];
  let nextHit = 2, kick = 0, kickV = 0, lastT = 0, nextSurf = 0;

  function burst(x, y, big) {
    const n = big ? 46 : 26;
    for (let i = 0; i < n; i++) {
      const sp = (big ? 330 : 240) * (.4 + Math.random() * .8);
      spray.push({ x: x + (Math.random() - .5) * 70, y: y + Math.random() * 10, vx: (Math.random() - .5) * 120 + 40, vy: -sp, r: 6 + Math.random() * (big ? 22 : 14), life: 0, max: 1.1 + Math.random() * .8 });
      // and flung droplets that arc over and patter down
      spray.push({ x: x + (Math.random() - .5) * 60, y, vx: (Math.random() - .5) * 260 + 30, vy: -sp * (1 + Math.random() * .4), r: 1.2 + Math.random() * 1.8, life: 0, max: .9 + Math.random() * .7, drop: true });
    }
  }

  const api = {
    on: false,
    seas: SEAS,
    ready: loadMasks(),
    // the extra roll and heave the storm gives the ship (radians, px)
    roll(t) { if (!api.on || reduceMotion) return [0, 0]; return [Math.sin(t * .7) * .018 + Math.sin(t * 1.13 + 1) * .008 + kick * .02, Math.sin(t * .7 + 1.2) * 7 + kick * 9]; },
    update(dt, t, room, R) {
      lastT = t;
      if (!api.on) return;
      if (reduceMotion) return;
      kickV += (-kick * 30 - kickV * 6) * dt; kick += kickV * dt;
      if (R && R.outside && t > nextBolt) { boltAt = t; nextBolt = t + 6 + Math.random() * 10; bolt = []; api._wantBolt = true; }
      for (const d of drops) {
        const sp = 900 + d.z * 700; d.y += sp * dt; d.x -= sp * .28 * dt;
        if (d.y > 600) { d.y = -20 - Math.random() * 80; d.x = Math.random() * 1150 - 40; if (Math.random() < .2) splashes.push({ x: d.x - 40, y: 400 + Math.random() * 140, life: 0 }); }
        if (d.x < -80) d.x += 1150;
      }
      for (const s of splashes) s.life += dt;
      while (splashes.length && splashes[0].life > .25) splashes.shift();
      const S = SEAS[room];
      // a big wave hits the hull: the ship jolts and spray comes over the rail
      if (S && room !== 'island' && t > nextHit) {
        nextHit = t + 2.5 + Math.random() * 4.5;
        const big = Math.random() < .4; kickV += big ? 1.6 : .8;
        api._hit = big;
      }
      for (const p of spray) { p.life += dt; p.vy += (p.drop ? 900 : 520) * dt; p.vx *= 1 - .6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!p.drop) p.r += 26 * dt; }
      for (let i = spray.length - 1; i >= 0; i--) if (spray[i].life > spray[i].max) spray.splice(i, 1);
      if (room === 'island' && t > nextSurf) { nextSurf = t + 11 / 4; api._surf = true; }
    },
    // the shader layer, drawn with the same placement as the painting so the ship's roll carries it too
    layer(ctx, room, R, camX, worldW, VW, yoff, h, K) {
      const S = SEAS[room];
      if (!gl || !S || !masks[room]) return;   // the sea moves in any weather
      const tx = texFor(room), tp = texFor('paint:' + room, R.img_); if (!tx || !tp) return;
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tp); gl.uniform1i(U.uPaint, 1);
      const u0 = Math.max(0, camX / worldW), du = Math.min(1 - u0, VW / worldW), asp = R.img_.width / R.img_.height;
      const W = Math.round(Math.min(1100, VW * K * .8)), H = Math.round(W * h / VW);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx); gl.uniform1i(U.uMask, 0);
      const t = reduceMotion ? 12 : lastT;
      if (api._wantBolt) { bolt = makeBolt(u0, du, S.hz); api._wantBolt = false; }
      const fl = reduceMotion || !api.on ? 0 : flashAt(lastT);
      const eye = S.eye, F = 1.2;
      gl.uniform1f(U.uT, t); gl.uniform1f(U.uU0, u0); gl.uniform1f(U.uDU, du); gl.uniform1f(U.uAsp, asp);
      gl.uniform1f(U.uHz, S.hz); gl.uniform1f(U.uEye, eye); gl.uniform1f(U.uMode, S.shore ? 1 : 0);
      gl.uniform1f(U.uShore, S.shore ? eye * F / (S.shore - S.hz) : 0);
      gl.uniform1f(U.uSV, S.shore || 0); gl.uniform1f(U.uMurk, S.shore ? 1 : .62); gl.uniform1f(U.uCalm, api.on ? 0 : 1); gl.uniform1f(U.uFlash, fl);
      const bp = new Float32Array(20); bolt.forEach(([x, y], i) => { bp[i * 2] = x; bp[i * 2 + 1] = y; });
      gl.uniform2fv(U.uBolt, bp); gl.uniform1f(U.uBoltN, fl > .05 ? bolt.length : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      ctx.drawImage(cv, 0, yoff, VW, h);
      // spray thrown up where the breakers crash on the island
      if (room === 'island' && api._surf && api.on && !reduceMotion) {
        api._surf = false;
        const zs = eye * F / (S.shore - S.hz), v = S.hz + eye * F / (zs - S.breakAt);
        const y = yoff + v * h;
        for (let x = 30; x < VW; x += 80 + Math.random() * 60) setTimeout(() => { if (api.on) burst(x + camX, y, false); }, Math.random() * 500);
      }
    },
    spray(ctx, room, R, camX, VW) {
      if (!api.on || reduceMotion) return;
      if (api._hit !== undefined && SEAS[room] && room !== 'island') {
        const big = api._hit; delete api._hit;
        const sx = camX + 80 + Math.random() * (VW - 160);
        let y = SEAS[room].rail;
        if (!y && R.railW) { const pts = R.railW; for (let i = 1; i < pts.length; i++) if (pts[i][0] >= sx) { const [a, b] = [pts[i - 1], pts[i]], f = (sx - a[0]) / Math.max(1, b[0] - a[0]); y = a[1] + (b[1] - a[1]) * f - 8; break; } }
        burst(sx, y || 250, big);
      }
      for (const p of spray) {
        const k = p.life / p.max, a = (1 - k) * (k < .1 ? k / .1 : 1) * .55;
        if (p.drop) { ctx.fillStyle = `rgba(240,246,250,${Math.min(1, a * 1.6)})`; ctx.beginPath(); ctx.arc(p.x - camX, p.y, p.r, 0, 7); ctx.fill(); continue; }
        const g = ctx.createRadialGradient(p.x - camX, p.y, 0, p.x - camX, p.y, p.r);
        g.addColorStop(0, `rgba(235,242,245,${a})`); g.addColorStop(1, 'rgba(235,242,245,0)');
        ctx.fillStyle = g; ctx.fillRect(p.x - camX - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
    },
    // the gloom over the painting itself, before the sea and the people go on
    gloom(ctx, VW, VH, outside) {
      if (!api.on || !outside) return;
      ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#b4bcc8'; ctx.fillRect(-60, -60, VW + 120, VH + 120); ctx.restore();
    },
    // over everyone outdoors: a little more gloom, the rain, and the lightning's flash
    overlay(ctx, VW, VH, outside) {
      if (!api.on || !outside) return;
      const fl = reduceMotion ? 0 : flashAt(lastT);
      ctx.save();
      ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = '#d0d6de'; ctx.fillRect(-60, -60, VW + 120, VH + 120);
      ctx.globalCompositeOperation = 'source-over';
      const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, 'rgba(30,38,48,.35)'); g.addColorStop(.5, 'rgba(60,70,80,.08)'); g.addColorStop(1, 'rgba(20,26,34,.25)');
      ctx.fillStyle = g; ctx.fillRect(-60, -60, VW + 120, VH + 120);
      // rain: long bright streaks close by, short faint ones far off, slanting with the wind
      ctx.lineCap = 'round';
      for (const d of drops) {
        const len = 14 + d.z * 26;
        ctx.strokeStyle = `rgba(210,222,235,${.12 + d.z * .3 + fl * .3})`; ctx.lineWidth = .6 + d.z * 1.1;
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + len * .28, d.y - len); ctx.stroke();
      }
      for (const s of splashes) {
        const k = s.life / .25; ctx.strokeStyle = `rgba(220,230,240,${.4 * (1 - k)})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(s.x, s.y, 2 + k * 7, 1 + k * 2, 0, 0, 7); ctx.stroke();
      }
      if (fl > 0) { ctx.fillStyle = `rgba(215,225,255,${Math.min(.5, fl * .4)})`; ctx.fillRect(-60, -60, VW + 120, VH + 120); }
      ctx.restore();
    },
  };
  return api;
}
window.createStorm = createStorm;
})();
