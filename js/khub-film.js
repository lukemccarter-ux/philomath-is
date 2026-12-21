/* kHub film: one prompt, start to finish, as a short animated run.
   A ball leaves the chat, shoots along a track, and stops at each checkpoint while the readings come in:
   context from the vault, routing by rules, sub-agents that check each other, a person at the gate,
   and where the results land. The readings are an illustration of a typical run, not live data.

   How it works: everything on screen is a pure function of one clock (render(t)), so play, pause,
   replay and jumping to a step are all the same call. No library. The static diagram
   (img/khub-flow.svg) stays in the page as the "full map" and as the fallback without JavaScript. */
(function () {
  'use strict';
  var host = document.getElementById('khubFilm');
  if (!host || !document.createElementNS || !window.requestAnimationFrame) return;
  var mapImg = host.querySelector('img');
  var NS = 'http://www.w3.org/2000/svg';
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* the site's palette, plus one accent for the ball */
  var C = { bg: '#20201d', dot: 'rgba(248,245,237,.085)', track: 'rgba(248,245,237,.22)', paper: '#f8f5ed', paper2: '#e9e5d9',
            ink: '#292925', soft: '#5c5b53', rule: '#cec9bb', ox: '#813c37', blue: '#426075',
            orange: '#D97757', glow: '#F4B8A0', err: '#d9443a', okbg: '#dbe7de', ok: '#24543a' };
  var SERIF = "'Literata',Georgia,'Times New Roman',serif", SANS = "'Public Sans','Helvetica Neue',Arial,sans-serif";
  var ARIAL = "'Arial Nova',Arial,Arimo,'Liberation Sans','Helvetica Neue',Helvetica,sans-serif";   /* the closing line only */

  /* ---------- small helpers ---------- */
  function el(name, attrs, parent, text) {
    var n = document.createElementNS(NS, name), k;
    for (k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function S(t, a, b) { return clamp((t - a) / (b - a)); }                     /* 0..1 between two times */
  function io(u) { return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }   /* ease in and out */
  function out(u) { return 1 - Math.pow(1 - u, 3); }                           /* ease out */
  function back(u) { var c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); }
  function lerp(a, b, u) { return a + (b - a) * u; }
  function text(parent, x, y, str, size, fill, family, weight, extra) {
    var a = { x: x, y: y, 'font-size': size, fill: fill, 'font-family': family || SANS, 'font-weight': weight || 400 };
    if (extra) for (var k in extra) a[k] = extra[k];
    return el('text', a, parent, str);
  }

  /* ---------- the clock: when each thing happens (seconds) ---------- */
  var T = { type0: 0.7, type1: 2.5, send: 2.8, shrink0: 3.5, shrink1: 4.2,
            go1: 4.2, at1: 5.5, leave1: 10.0, at2: 11.2, leave2: 15.6, at3: 16.9, leave3: 24.0, merge: 25.1,
            atGate: 25.5, click: 27.3, open1: 28.0, through0: 28.1, through1: 28.6, at5: 29.8, back0: 32.0, back1: 35.0, end: 35.8, DUR: 38.6 };
  var STEP_START = [0, T.go1, T.leave1, T.leave2, T.leave3, T.through1];        /* where a click on a step jumps to */
  var STEP_ON = [0, T.at1 - 0.4, T.at2 - 0.4, T.at3 - 0.5, T.atGate - 0.6, T.at5 - 0.6];
  var STEPS = [['The ask', 'One prompt, from any chat.'], ['Context', 'The vault answers first.'], ['Routing', 'Rules pick the model, not the chat.'],
               ['Sub-agents', 'Checked twice. Sent back until it passes.'], ['Approval', 'A person says yes.'], ['Where it lands', 'Where the next chat will find it.']];
  var YS = [140, 380, 620, 860];                                                /* the four lanes */

  /* ---------- build ---------- */
  var style = document.createElement('style');
  style.textContent =
    '.film-stage{position:relative;background:' + C.bg + ';border-radius:6px;overflow:hidden;aspect-ratio:16/9;line-height:0}' +
    '.film-stage.compact{aspect-ratio:4/5}' +
    '.film-stage.compact .film-ui{top:.45rem;right:.45rem}.film-stage.compact .film-ui button{font-size:.72rem;padding:.3rem .5rem}' +
    '.film-stage svg{display:block;width:100%;height:100%}' +
    '.film-ui{position:absolute;top:.7rem;right:.7rem;display:flex;gap:.4rem;line-height:1.2}' +
    '.film-ui button,.film-toggle{font:600 .8rem/1.2 ' + SANS + ';letter-spacing:.02em;cursor:pointer}' +
    '.film-ui button{color:' + C.paper + ';background:rgba(248,245,237,.10);border:1px solid rgba(248,245,237,.35);padding:.45rem .75rem;border-radius:3px}' +
    '.film-ui button:hover{background:rgba(248,245,237,.2)}' +
    '.film-ui{transition:opacity .4s}.film-stage.film-end .film-ui{opacity:.35}.film-stage.film-end .film-ui:hover,.film-stage.film-end .film-ui:focus-within{opacity:1}' +
    '.film-ui button:focus-visible,.film-toggle:focus-visible{outline:3px solid ' + C.orange + ';outline-offset:2px}' +
    '.film-start{position:absolute;inset:0;display:grid;place-items:center;background:rgba(32,32,29,.35);border:0;cursor:pointer;line-height:1.2}' +
    '.film-start span{font:600 1rem/1.2 ' + SANS + ';color:' + C.ink + ';background:' + C.orange + ';padding:.8rem 1.4rem;border-radius:3px}' +
    '.film-bar{display:flex;justify-content:flex-end;margin-top:.5rem}' +
    '.film-toggle{color:#813c37;background:none;border:0;border-bottom:1px solid currentColor;padding:.1rem 0}' +
    '.film-stage [data-step]{cursor:pointer}' +
    '.film-grain{position:absolute;inset:0;pointer-events:none;background-size:128px 128px;box-shadow:inset 0 0 150px rgba(0,0,0,.42);transition:opacity .5s}.film-stage.film-end .film-grain{opacity:0}' +
    '.film-off{display:none!important}';
  document.head.appendChild(style);

  var stage = document.createElement('div'); stage.className = 'film-stage';
  var svg = el('svg', { role: 'img', 'aria-label': 'Animation of one prompt running through kHub: the ask, context from the vault, routing by rules, sub-agents that check each other, a person approving, and where the results land.' });
  stage.appendChild(svg);
  var ui = document.createElement('div'); ui.className = 'film-ui';
  var bPlay = document.createElement('button'); bPlay.type = 'button'; bPlay.textContent = 'Pause';
  var bRe = document.createElement('button'); bRe.type = 'button'; bRe.textContent = 'Replay';
  ui.appendChild(bPlay); ui.appendChild(bRe); stage.appendChild(ui);
  var bStart = document.createElement('button'); bStart.type = 'button'; bStart.className = 'film-start';
  bStart.setAttribute('aria-label', 'Play the animation'); bStart.innerHTML = '<span>Play the run</span>'; stage.appendChild(bStart);
  var bar = document.createElement('div'); bar.className = 'film-bar';
  var bMap = document.createElement('button'); bMap.type = 'button'; bMap.className = 'film-toggle'; bMap.textContent = 'See the full map';
  bar.appendChild(bMap);
  host.insertBefore(stage, host.firstChild);
  host.insertBefore(bar, stage.nextSibling);

  var defs = el('defs', {}, svg);
  var pat = el('pattern', { id: 'kfDots', width: 44, height: 44, patternUnits: 'userSpaceOnUse' }, defs);
  el('circle', { cx: 3, cy: 3, r: 1.8, fill: C.dot }, pat);
  var glow = el('filter', { id: 'kfGlow', x: '-150%', y: '-150%', width: '400%', height: '400%' }, defs);
  el('feGaussianBlur', { stdDeviation: 9 }, glow);
  var shadow = el('filter', { id: 'kfShadow', x: '-20%', y: '-20%', width: '140%', height: '150%' }, defs);
  el('feDropShadow', { dx: 0, dy: 10, stdDeviation: 14, 'flood-color': '#000', 'flood-opacity': 0.35 }, shadow);

  /* the backdrop: slow colour haze, the dot grid, drifting motes, and a paper grain over everything. All of it moves with the clock and the camera. */
  var seed = 7; function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function haze(id, color, a) { var g = el('radialGradient', { id: id }, defs); el('stop', { offset: 0, 'stop-color': color, 'stop-opacity': a }, g); el('stop', { offset: 1, 'stop-color': color, 'stop-opacity': 0 }, g); }
  haze('kfHazeA', C.orange, 0.17); haze('kfHazeB', '#5d86a3', 0.2); haze('kfHazeC', C.paper, 0.08);
  var hazeG = el('g', {}, svg);
  var hazes = ['kfHazeA', 'kfHazeB', 'kfHazeC'].map(function (id) { return el('circle', { r: 100, fill: 'url(#' + id + ')' }, hazeG); });
  var dotsG = el('g', {}, svg);
  el('rect', { x: -3000, y: -1500, width: 14000, height: 4500, fill: 'url(#kfDots)' }, dotsG);
  var motesG = el('g', {}, svg), motes = [];
  for (var mi = 0; mi < 46; mi++) motes.push({ x: rnd(), y: rnd(), d: 0.1 + rnd() * 0.32, r: 1.2 + rnd() * 2.4, vx: -5 - rnd() * 14, vy: -3 - rnd() * 7, ph: rnd() * 6.28, n: el('circle', { fill: rnd() < 0.3 ? C.orange : C.paper }, motesG) });
  var grain = document.createElement('div'); grain.className = 'film-grain';
  try {
    var cv = document.createElement('canvas'); cv.width = cv.height = 256;
    var g2 = cv.getContext('2d'), im = g2.createImageData(256, 256), px8 = im.data;
    for (var gi = 0; gi < px8.length; gi += 4) { var v = rnd() < 0.5 ? 255 : 0; px8[gi] = px8[gi + 1] = px8[gi + 2] = v; px8[gi + 3] = Math.floor(rnd() * rnd() * 52); }
    g2.putImageData(im, 0, 0);
    /* the grain sits on the backdrop only, under the cards; the edge shading stays on top */
    var gp = el('pattern', { id: 'kfGrain', width: 200, height: 200, patternUnits: 'userSpaceOnUse' }, defs);
    el('image', { href: cv.toDataURL('image/png'), width: 200, height: 200 }, gp);
    el('rect', { x: -20, y: -20, width: 2000, height: 2000, fill: 'url(#kfGrain)', 'pointer-events': 'none' }, svg);
  } catch (e) { /* no grain is fine */ }
  stage.insertBefore(grain, ui);
  var world = el('g', {}, svg);
  var gTracks = el('g', { fill: 'none', 'stroke-linecap': 'round' }, world);
  var gCards = el('g', {}, world);
  var gBalls = el('g', {}, world);
  var hud = el('g', {}, svg);

  /* tracks: a dim line that the ball lights up as it passes */
  function track(d) {
    el('path', { d: d, stroke: C.track, 'stroke-width': 3 }, gTracks);
    var lit = el('path', { d: d, stroke: C.orange, 'stroke-width': 4, opacity: 0.9 }, gTracks);
    var len = lit.getTotalLength();
    lit.setAttribute('stroke-dasharray', len); lit.setAttribute('stroke-dashoffset', len);
    return { p: lit, len: len, at: function (u) { var q = lit.getPointAtLength(len * clamp(u)); return [q.x, q.y]; }, light: function (u) { lit.setAttribute('stroke-dashoffset', len * (1 - clamp(u))); } };
  }
  var P1 = track('M380,500 L1180,500');
  var P2 = track('M1820,500 L2780,500');
  var P3 = YS.map(function (y) { return track('M3420,500 C3920,500 3900,' + y + ' 4400,' + y); });
  var P4 = YS.map(function (y) { return track('M5040,' + y + ' C5340,' + y + ' 5320,500 5600,500'); });
  var P5 = track('M5600,500 L5820,500');
  var P6 = track('M5820,500 L6100,500');
  var P7 = YS.map(function (y) { return track('M6100,500 C6560,500 6540,' + y + ' 7000,' + y); });
  /* the way back: dots, laid down one by one */
  var RET = el('path', { d: 'M7300,948 L7300,1090 Q7300,1120 7270,1120 L1530,1120 Q1500,1120 1500,1090 L1500,742', fill: 'none', stroke: 'none' }, gTracks);
  var RLEN = RET.getTotalLength(), retDots = [], i;
  for (i = 0; i * 28 < RLEN; i++) { var q = RET.getPointAtLength(i * 28); retDots.push(el('circle', { cx: q.x, cy: q.y, r: 3.2, fill: C.paper, opacity: 0 }, gTracks)); }
  var retLabel = text(gTracks, 4400, 1172, 'WHAT LANDS FEEDS THE NEXT CHAT', 22, C.paper, SANS, 700, { 'text-anchor': 'middle', 'letter-spacing': '.16em', opacity: 0 });

  /* cards */
  /* every card uses one look: a serif title and a sans line under it. A card seen from further back (the four
     sub-agents, the four landing places) is drawn larger by the same amount, so the lettering reads the same size on screen. */
  function card(x, y, w, h, title, sub, titleSize, subSize) {
    var g = el('g', {}, gCards), inner = el('g', {}, g);
    el('rect', { width: w, height: h, rx: 14, fill: C.paper, filter: 'url(#kfShadow)' }, inner);
    var ts = titleSize || 36, ss = subSize || 23, ty = ts > 44 ? ts + 12 : ts + 24;
    text(inner, 36, ty, title, ts, C.ink, SERIF, 500, { 'letter-spacing': '-.02em' });
    if (sub) text(inner, 36, ty + ss + 10, sub, ss, C.soft);
    var prog = el('rect', { x: 14, y: 0, width: 0, height: 6, rx: 3, fill: C.orange }, inner);
    return { g: g, inner: inner, x: x, y: y, w: w, h: h, prog: prog,
      show: function (u) {                                           /* pop in from slightly below */
        var e = back(clamp(u)), s = lerp(0.9, 1, e);
        g.setAttribute('opacity', clamp(u * 2.2));
        g.setAttribute('transform', 'translate(' + (x + w / 2 * (1 - s)) + ',' + (y + h / 2 * (1 - s) + (1 - out(clamp(u))) * 26) + ') scale(' + s + ')');
      },
      busy: function (u) { prog.setAttribute('width', (w - 28) * clamp(u)); prog.setAttribute('opacity', u >= 1 ? 0.35 : 1); } };
  }
  function tick(parent, cx, cy, k) {                                   /* a small check that draws itself */
    var o = el('g', { opacity: 0 }, parent), g = k ? el('g', { transform: 'translate(' + cx * (1 - k) + ',' + cy * (1 - k) + ') scale(' + k + ')' }, o) : o;
    el('circle', { cx: cx, cy: cy, r: 17, fill: C.okbg }, g);
    var p = el('path', { d: 'M' + (cx - 8) + ',' + cy + ' l6,6 l10,-12', fill: 'none', stroke: C.ok, 'stroke-width': 3.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': 30, 'stroke-dashoffset': 30 }, g);
    return function (u) { o.setAttribute('opacity', clamp(u * 3)); p.setAttribute('stroke-dashoffset', 30 * (1 - out(clamp(u)))); };
  }
  function reading(c, idx, label, value) {                          /* a question, then the answer typed in */
    var y = 168 + idx * 76, g = el('g', { opacity: 0 }, c.inner);
    text(g, 36, y, label, 21, C.soft);
    var v = text(g, 36, y + 31, '', 25, C.ink, SANS, 600);
    var tk = tick(g, c.w - 52, y + 12);
    el('line', { x1: 36, x2: c.w - 36, y1: y + 50, y2: y + 50, stroke: C.rule, 'stroke-width': 1 }, g);
    return function (t, t0) {
      var u = S(t, t0, t0 + 0.75);
      g.setAttribute('opacity', clamp(u * 4)); g.setAttribute('transform', 'translate(0,' + (1 - out(clamp(u * 2))) * 14 + ')');
      v.textContent = value.slice(0, Math.round(value.length * clamp(u * 1.25)));
      tk(S(t, t0 + 0.55, t0 + 0.9));
    };
  }

  /* 1. the chat */
  var chat = card(-350, 310, 700, 380, 'A new chat', null, 36);
  /* three chat tools from three different makers. The marks are plain shapes in the site's colours, not anyone's logo. */
  [['Claude', 'Anthropic'], ['ChatGPT', 'OpenAI'], ['Gemini', 'Google']].forEach(function (m, k) {
    var x = 36 + k * 156;
    el('rect', { x: x, y: 92, width: 146, height: 40, rx: 20, fill: C.paper2 }, chat.inner);
    if (k === 0) el('circle', { cx: x + 25, cy: 112, r: 8, fill: C.ox }, chat.inner);
    if (k === 1) el('rect', { x: x + 17, y: 104, width: 16, height: 16, rx: 3, fill: C.blue }, chat.inner);
    if (k === 2) el('path', { d: 'M' + (x + 25) + ',103 l9,17 h-18 Z', fill: C.ok }, chat.inner);
    text(chat.inner, x + 42, 119, m[0], 20, C.ink, SANS, 600);
    text(chat.inner, x + 73, 154, m[1], 18, C.soft, SANS, 400, { 'text-anchor': 'middle' });
  });
  text(chat.inner, 664, 119, 'any model', 20, C.soft, SANS, 400, { 'text-anchor': 'end' });
  var PROMPT = 'What is still open this week?';
  var bubble = el('g', { opacity: 0 }, chat.inner);
  el('rect', { x: 250, y: 168, width: 414, height: 62, rx: 22, fill: C.ink }, bubble);
  text(bubble, 457, 208, PROMPT, 24, C.paper, SANS, 500, { 'text-anchor': 'middle' });
  var inputG = el('g', {}, chat.inner);
  el('rect', { x: 36, y: 276, width: 548, height: 70, rx: 12, fill: '#fff', stroke: C.rule, 'stroke-width': 2 }, inputG);
  var typed = text(inputG, 58, 320, '', 24, C.ink);
  var caret = el('rect', { x: 58, y: 296, width: 3, height: 32, fill: C.orange }, inputG);
  var sendBtn = el('circle', { cx: 630, cy: 311, r: 34, fill: C.orange }, chat.inner);
  el('path', { d: 'M616,311 h26 m-10,-10 l10,10 l-10,10', fill: 'none', stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, chat.inner);

  /* 2. the vault */
  var vault = card(1180, 262, 640, 476, 'kHub vault', 'plain markdown you own');
  var vR = [reading(vault, 0, 'Which copy wins?', 'One source of truth'), reading(vault, 1, 'Is it fresh?', 'Synced today'),
            reading(vault, 2, 'What does the question need?', '3 notes loaded'), reading(vault, 3, 'Everything else', 'Left on the shelf')];
  var badge = el('g', { opacity: 0 }, gCards);
  el('rect', { x: 1640, y: 232, width: 230, height: 50, rx: 25, fill: C.orange }, badge);
  text(badge, 1755, 265, '+1 handoff note', 21, C.ink, SANS, 700, { 'text-anchor': 'middle' });

  /* 3. the router */
  var router = card(2780, 262, 640, 476, 'n8n router', 'through OpenRouter: one gateway, many labs');
  var rR = [reading(router, 0, 'What kind of data is this?', 'Work: approved models only'), reading(router, 1, 'Sensitive info', 'Masked before anything leaves'),
            reading(router, 2, 'Who does which job?', 'The rules table decides'), reading(router, 3, 'Spend limit', 'Checked before every call')];

  /* 4. four sub-agents */
  function station(k, title, sub) {
    var c = card(4400, YS[k] - 100, 640, 200, title, sub, 52, 33);
    c.res = text(c.inner, 36, 168, '', 33, C.ink, SANS, 600);
    c.chipG = el('g', { opacity: 0 }, c.inner);
    c.chipR = el('rect', { x: 444, y: 130, width: 160, height: 52, rx: 5, fill: C.okbg }, c.chipG);
    c.chipT = text(c.chipG, 524, 167, '', 30, C.ok, SANS, 700, { 'text-anchor': 'middle', 'letter-spacing': '.08em' });
    return c;
  }
  var st = [station(0, 'Research', 'gathers and cites sources'), station(1, 'Do the work', 'drafts, sums, sorts'),
            station(2, 'QA check', 'pass or fail on a fixed test'), station(3, 'Context-free review', 'sees only the ask and the result')];
  function backPath(d) {                                            /* a dotted way back to "Do the work" */
    var p = el('path', { d: d, fill: 'none', stroke: C.err, 'stroke-width': 3, 'stroke-dasharray': '2 12', 'stroke-linecap': 'round', opacity: 0 }, gTracks);
    return { p: p, len: p.getTotalLength(), dot: el('circle', { r: 11, fill: C.err, opacity: 0 }, gBalls) };
  }
  var fixA = backPath('M5040,620 C5165,620 5165,380 5040,380'), fixB = backPath('M5040,860 C5215,860 5215,380 5040,380');

  /* 5. the gate */
  var gate = card(5620, 110, 560, 252, 'You approve', null, 36);
  text(gate.inner, 36, 104, 'Nothing is sent or changed', 23, C.soft);
  text(gate.inner, 36, 136, 'until a person says yes.', 23, C.soft);
  var apR = el('rect', { x: 36, y: 168, width: 210, height: 56, rx: 6, fill: C.ox }, gate.inner);
  var apT = text(gate.inner, 141, 204, 'Approve', 23, '#fff', SANS, 700, { 'text-anchor': 'middle' });
  el('circle', { cx: 5900, cy: 430, r: 9, fill: C.paper }, gTracks);
  el('circle', { cx: 5900, cy: 570, r: 9, fill: C.paper }, gTracks);
  var barrier = el('line', { x1: 5900, y1: 430, x2: 5900, y2: 570, stroke: C.orange, 'stroke-width': 9, 'stroke-linecap': 'round' }, gTracks);
  var cursor = el('path', { d: 'M0,0 L0,34 L9,26 L15,40 L21,37 L15,24 L27,24 Z', fill: '#fff', stroke: C.ink, 'stroke-width': 2.5, 'stroke-linejoin': 'round', opacity: 0 }, gBalls);

  /* 6. where it lands */
  function landing(k, title, sub) {
    var c = card(7000, YS[k] - 85, 600, 170, title, sub, 52, 33);
    c.stamp = tick(c.inner, 536, 60, 1.5);
    return c;
  }
  var ld = [landing(0, 'Handoff note', 'back into kHub'), landing(1, 'Mission Control', 'open work, one board'),
            landing(2, 'Daily brief', 'what needs you'), landing(3, 'Receipt log', 'every change, dated')];

  /* the ball, its glow and its tail */
  function Ball() {
    this.tail = []; for (var k = 0; k < 12; k++) this.tail.push(el('circle', { r: 10, fill: C.orange, opacity: 0 }, gBalls));
    this.halo = el('circle', { r: 30, fill: C.glow, filter: 'url(#kfGlow)', opacity: 0 }, gBalls);
    this.core = el('circle', { r: 15, fill: C.orange, opacity: 0 }, gBalls);
    this.hot = el('circle', { r: 6, fill: '#fff', opacity: 0 }, gBalls);
  }
  Ball.prototype.put = function (posAt, t) {          /* posAt(t) -> [x, y, size, moving] or null */
    var p = posAt(t), k;
    if (!p) { this.core.setAttribute('opacity', 0); this.halo.setAttribute('opacity', 0); this.hot.setAttribute('opacity', 0); for (k = 0; k < 12; k++) this.tail[k].setAttribute('opacity', 0); return; }
    var s = p[2];
    this.core.setAttribute('cx', p[0]); this.core.setAttribute('cy', p[1]); this.core.setAttribute('r', 15 * s); this.core.setAttribute('opacity', 1);
    this.hot.setAttribute('cx', p[0] - 3 * s); this.hot.setAttribute('cy', p[1] - 3 * s); this.hot.setAttribute('r', 5 * s); this.hot.setAttribute('opacity', 0.85);
    this.halo.setAttribute('cx', p[0]); this.halo.setAttribute('cy', p[1]); this.halo.setAttribute('r', 34 * s); this.halo.setAttribute('opacity', 0.85);
    for (k = 0; k < 12; k++) {
      var q = p[3] ? posAt(t - (k + 1) * 0.016) : null;
      if (q && q[3]) { this.tail[k].setAttribute('cx', q[0]); this.tail[k].setAttribute('cy', q[1]); this.tail[k].setAttribute('r', 13 * s * (1 - k / 13)); this.tail[k].setAttribute('opacity', 0.5 * (1 - k / 12)); }
      else this.tail[k].setAttribute('opacity', 0);
    }
  };
  var main = new Ball(), subs = [new Ball(), new Ball(), new Ball(), new Ball()], orb = new Ball();
  function pulse(t) { return 0.62 + 0.1 * Math.sin(t * 7); }

  function mainAt(t) {
    if (t < T.shrink0 + 0.3) return null;
    if (t < T.go1) return [380, 500, back(S(t, T.shrink0 + 0.3, T.go1)), false];
    if (t < T.at1) { var a = P1.at(io(S(t, T.go1, T.at1))); return [a[0], a[1], 1, true]; }
    if (t < T.leave1 - 0.25) return [1180, 500, pulse(t), false];
    if (t < T.leave1) return null;
    if (t < T.at2) { var b = P2.at(io(S(t, T.leave1, T.at2))); return [b[0], b[1], 1, true]; }
    if (t < T.leave2 - 0.25) return [2780, 500, pulse(t), false];
    if (t < T.merge) return null;
    if (t < T.atGate) { var c = P5.at(io(S(t, T.merge, T.atGate))); return [c[0], c[1], 1, true]; }
    if (t < T.through0) return [5820, 500, 0.9 + 0.1 * Math.sin(t * 7), false];
    if (t < T.through1) { var d = P6.at(io(S(t, T.through0, T.through1))); return [d[0], d[1], 1, true]; }
    return null;
  }
  function subAt(k) {
    return function (t) {
      var d = k * 0.07;
      if (t < T.leave2) return null;
      if (t < T.at3) { var a = P3[k].at(io(S(t, T.leave2 + d, T.at3 - 0.21 + d))); return [a[0], a[1], 0.78, t > T.leave2 + d]; }
      if (t < T.leave3) return [4400, YS[k], pulse(t + k) * 0.8, false];
      if (t < T.merge) { var b = P4[k].at(io(S(t, T.leave3 + d, T.merge - 0.21 + d))); return [b[0], b[1], 0.78, true]; }
      if (t < T.through1) return null;
      if (t < T.at5) { var c = P7[k].at(io(S(t, T.through1 + d, T.at5 - 0.21 + d))); return [c[0], c[1], 0.78, t > T.through1 + d]; }
      if (t < T.back0) return [7000, YS[k], pulse(t + k) * 0.8 * (1 - S(t, T.back0 - 0.6, T.back0)), false];
      return null;
    };
  }
  var subPos = [subAt(0), subAt(1), subAt(2), subAt(3)];
  function retPoint(u) { var p = RET.getPointAtLength(RLEN * clamp(u)); return [p.x, p.y]; }
  function orbAt(t) {
    if (t < T.back0 || t > T.back1 + 0.1) return null;
    var p = retPoint(io(S(t, T.back0, T.back1))); return [p[0], p[1], 0.7, true];
  }

  /* ---------- the camera: where it looks at each moment ---------- */
  var mode = '', W = 1600, H = 900;
  function shots() {
    var wide = mode === 'wide';
    var one = wide ? 1.15 : 1;                                       /* a single card fills more of a wide frame */
    return { chat: [0, 500, one], vault: [1500, 500, one], router: [3100, 500, one],
             stations: wide ? [4500, 520, 0.8] : [4720, 450, 0.7], gate: [5900, 390, one],
             land: wide ? [6990, 520, 0.8] : [7300, 450, 0.7], home: [1500, 540, wide ? 1.05 : 0.96] };
  }
  function mix(a, b, u) { return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; }
  function cameraAt(t) {
    var s = shots();
    if (t < T.go1 + 0.12) return s.chat;
    if (t < T.at1 + 0.15) return mix(s.chat, s.vault, io(S(t, T.go1 + 0.12, T.at1 + 0.15)));
    if (t < T.leave1 + 0.12) return s.vault;
    if (t < T.at2 + 0.15) return mix(s.vault, s.router, io(S(t, T.leave1 + 0.12, T.at2 + 0.15)));
    if (t < T.leave2 + 0.1) return s.router;
    if (t < T.at3 + 0.1) return mix(s.router, s.stations, io(S(t, T.leave2 + 0.1, T.at3 + 0.1)));
    if (t < T.leave3 + 0.15) return s.stations;
    if (t < T.atGate) return mix(s.stations, s.gate, io(S(t, T.leave3 + 0.15, T.atGate)));
    if (t < T.through0 + 0.2) return s.gate;
    if (t < T.at5) return mix(s.gate, s.land, io(S(t, T.through0 + 0.2, T.at5)));
    if (t < T.back0) return s.land;
    if (t < T.back1) {                                              /* ride the way back, looking a little ahead */
      var u = io(S(t, T.back0, T.back1)), p = retPoint(u), z = lerp(s.land[2], 0.8, clamp(u * 4));
      var ride = [p[0], Math.min(p[1], 900) - 120, z];
      if (u < 0.12) return mix(s.land, ride, u / 0.12);
      if (u > 0.9) return mix(ride, s.home, (u - 0.9) / 0.1);
      return ride;
    }
    return s.home;
  }

  /* ---------- heads-up display: where we are, and a way to jump ---------- */
  var capN, capT, capS, rail = [], marker, railX0, railX1, endG, endT1, endT2, endLogo;
  /* the kHub mark, redrawn for this palette: a k at the hub, six spokes out to six nodes on a faint track, and one node is the orange ball */
  function logo(parent, cx, cy, size) {
    var g = el('g', { transform: 'translate(' + cx + ',' + cy + ') scale(' + size / 200 + ')' }, parent), nodes = [];
    var cols = [C.orange, '#a9c6d8', '#7fa3bd', '#7fb5ad', '#a9c6d8', '#5d86a3'];   /* same six node colours as the kHub mark on the page */
    el('rect', { x: -100, y: -100, width: 200, height: 200, rx: 46, fill: '#1b1b19', stroke: 'rgba(248,245,237,.2)', 'stroke-width': 2 }, g);
    el('circle', { r: 72, fill: 'none', stroke: 'rgba(248,245,237,.16)', 'stroke-width': 2 }, g);
    for (var k = 0; k < 6; k++) {
      var a = (-90 + k * 60) * Math.PI / 180, x = 72 * Math.cos(a), y = 72 * Math.sin(a), n = el('g', {}, g);
      el('line', { x1: x * 0.74, y1: y * 0.74, x2: x, y2: y, stroke: cols[k], 'stroke-width': 7, 'stroke-linecap': 'round' }, n);
      if (k === 0) el('circle', { cx: x, cy: y, r: 16, fill: C.orange, filter: 'url(#kfGlow)', opacity: 0.5 }, n);
      el('circle', { cx: x, cy: y, r: 11, fill: cols[k] }, n);
      nodes.push({ n: n, x: x, y: y });
    }
    el('path', { d: 'M-17,-33 V31 M-17,9 L15,-13 M-4,0 L17,31', fill: 'none', stroke: C.paper, 'stroke-width': 13, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g);
    return { g: g, nodes: nodes };
  }
  function buildHud() {
    while (hud.firstChild) hud.removeChild(hud.firstChild);
    var wide = mode === 'wide';
    var top = el('g', {}, hud);
    capN = text(top, wide ? 54 : 34, wide ? 76 : 62, '', wide ? 22 : 20, C.orange, SANS, 700, { 'letter-spacing': '.14em' });
    capT = text(top, wide ? 54 : 34, wide ? 128 : 108, '', wide ? 46 : 40, C.paper, SERIF, 500, { 'letter-spacing': '-.02em' });
    capS = text(top, wide ? 54 : 34, wide ? 166 : 142, '', wide ? 23 : 21, 'rgba(248,245,237,.72)');
    railX0 = wide ? 90 : 60; railX1 = W - railX0;
    var y = H - (wide ? 62 : 52);
    el('line', { x1: railX0, x2: railX1, y1: y, y2: y, stroke: 'rgba(248,245,237,.28)', 'stroke-width': 2 }, hud);
    rail = STEPS.map(function (s, k) {
      var x = lerp(railX0, railX1, k / 5), g = el('g', { 'data-step': k, tabindex: 0, role: 'button', 'aria-label': 'Jump to step ' + (k + 1) + ': ' + s[0] }, hud);
      el('rect', { x: x - (wide ? 110 : 55), y: y - 36, width: wide ? 220 : 110, height: 78, fill: 'transparent' }, g);
      var c = el('circle', { cx: x, cy: y, r: 8, fill: C.bg, stroke: C.paper, 'stroke-width': 2 }, g);
      var l = text(g, x, y + 34, wide ? s[0] : String(k + 1), wide ? 19 : 20, C.paper, SANS, 600, { 'text-anchor': k === 0 ? 'start' : k === 5 ? 'end' : 'middle', opacity: 0.6 });
      if (k === 0) l.setAttribute('x', x - 8); if (k === 5) l.setAttribute('x', x + 8);
      return { c: c, l: l };
    });
    marker = el('circle', { cy: y, r: 6, fill: C.orange }, hud);
    endG = el('g', { opacity: 0, 'pointer-events': 'none' }, hud);
    el('rect', { x: -2, y: -2, width: W + 4, height: H + 4, fill: '#000' }, endG);   /* the title card: solid black, only the words */
    /* the title card: the mark, the name under it as the logo's own lettering, then the line in white */
    endLogo = logo(endG, W / 2, H / 2 - (wide ? 80 : 85), wide ? 170 : 150);
    /* the name as a wordmark: heavy, tight, two colours, with the k in the same orange as the ball */
    /* "Hub" in heavy type; the k is drawn with the same round-ended strokes as the k inside the mark, at the size the letter had */
    var kF = wide ? 102 : 83, hubF = wide ? 84 : 68, baseY = H / 2 + (wide ? 96 : 70);
    endT2 = el('text', { y: baseY, 'font-size': hubF, 'font-family': SANS, 'font-weight': 700, 'letter-spacing': '-.045em', fill: C.paper }, endG, 'Hub');
    var hubW = 0; try { hubW = endT2.getComputedTextLength(); } catch (e) { hubW = 0; }
    if (!(hubW > 0)) hubW = hubF * 1.8;
    var kS = kF * 0.74 / 78, kW = 48 * kS, kGap = kF * 0.03, kX0 = W / 2 - (kW + kGap + hubW) / 2;
    el('path', { d: 'M-17,-33 V31 M-17,9 L15,-13 M-4,0 L17,31', fill: 'none', stroke: C.orange, 'stroke-width': 14, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: 'translate(' + (kX0 + 24 * kS) + ',' + (baseY - 38 * kS) + ') scale(' + kS + ')' }, endG);
    endT2.setAttribute('x', kX0 + kW + kGap);
    endT1 = text(endG, W / 2, H / 2 + (wide ? 166 : 118), 'Getting the most out of every chat', wide ? 53 : 34, C.paper, SERIF, 500, { 'text-anchor': 'middle', 'letter-spacing': '-.03em' });
  }
  function stepAt(t) { var k = 0; for (var j = 0; j < 6; j++) if (t >= STEP_ON[j]) k = j; return k; }

  /* ---------- draw one moment ---------- */
  function render(t) {
    var cam = cameraAt(t), z = cam[2];
    world.setAttribute('transform', 'translate(' + (W / 2 - cam[0] * z) + ',' + (H / 2 - cam[1] * z) + ') scale(' + z + ')');
    dotsG.setAttribute('transform', 'translate(' + (W / 2 - cam[0] * z * 0.5) + ',' + (H / 2 - cam[1] * z * 0.5) + ') scale(' + z + ')');
    var px = cam[0] * z, py = cam[1] * z, FW = W + 200, FH = H + 200, mk, m;
    hazes[0].setAttribute('cx', W * (0.24 + 0.14 * Math.sin(t * 0.23 + px * 0.0009))); hazes[0].setAttribute('cy', H * (0.3 + 0.12 * Math.cos(t * 0.19))); hazes[0].setAttribute('r', H * 0.8);
    hazes[1].setAttribute('cx', W * (0.78 + 0.13 * Math.cos(t * 0.17 + px * 0.0007))); hazes[1].setAttribute('cy', H * (0.72 + 0.14 * Math.sin(t * 0.21))); hazes[1].setAttribute('r', H * 0.9);
    hazes[2].setAttribute('cx', W * (0.5 + 0.3 * Math.sin(t * 0.11 + px * 0.0005))); hazes[2].setAttribute('cy', H * (0.5 + 0.25 * Math.cos(t * 0.13))); hazes[2].setAttribute('r', H * 0.6);
    for (mk = 0; mk < motes.length; mk++) {
      m = motes[mk];
      m.n.setAttribute('cx', ((m.x * FW + t * m.vx - px * m.d) % FW + FW) % FW - 100);
      m.n.setAttribute('cy', ((m.y * FH + t * m.vy - py * m.d + 14 * Math.sin(t * 0.6 + m.ph)) % FH + FH) % FH - 100);
      m.n.setAttribute('r', m.r); m.n.setAttribute('opacity', (0.14 + 0.22 * (0.5 + 0.5 * Math.sin(t * 1.3 + m.ph))) * (0.4 + m.d * 1.6));
    }

    /* the ask */
    chat.show(S(t, 0.05, 0.6));
    var tu = S(t, T.type0, T.type1), n = Math.round(PROMPT.length * tu), sent = t >= T.send;
    typed.textContent = sent ? '' : PROMPT.slice(0, n);
    caret.setAttribute('x', 58 + (sent ? 0 : n * 12.6)); caret.setAttribute('opacity', (t * 2.2) % 1 < 0.55 ? 1 : 0);
    sendBtn.setAttribute('r', 34 - 5 * Math.sin(Math.PI * S(t, T.send - 0.12, T.send + 0.2)));
    var sh = out(S(t, T.shrink0, T.shrink1 - 0.25)), bu = S(t, T.send, T.send + 0.35);
    bubble.setAttribute('opacity', clamp(bu * 2) * (1 - S(t, T.shrink1 - 0.35, T.shrink1 - 0.2)));
    bubble.setAttribute('transform', 'translate(' + (457 + (730 - 457) * sh) + ',' + (199 + (190 - 199) * sh + (1 - out(bu)) * 60) + ') scale(' + (1 - 0.93 * sh) + ') translate(-457,-199)');

    /* context */
    vault.show(S(t, T.go1 + 0.5, T.at1 + 0.1)); vault.busy(S(t, T.at1, T.leave1 - 0.3));
    vR[0](t, T.at1 + 0.4); vR[1](t, T.at1 + 1.4); vR[2](t, T.at1 + 2.4); vR[3](t, T.at1 + 3.3);
    /* routing */
    router.show(S(t, T.leave1 + 0.5, T.at2 + 0.1)); router.busy(S(t, T.at2, T.leave2 - 0.3));
    rR[0](t, T.at2 + 0.4); rR[1](t, T.at2 + 1.35); rR[2](t, T.at2 + 2.3); rR[3](t, T.at2 + 3.2);
    /* sub-agents */
    /* sub-agents: the QA check fails the first draft and sends it back; it passes on the second; then the reviewer asks for two more fixes before it stamps SAFE */
    var a3 = T.at3;
    for (var k = 0; k < 4; k++) { st[k].show(S(t, T.leave2 + 0.45 + k * 0.08, a3 - 0.1 + k * 0.08)); st[k].busy(S(t, a3, a3 + [0.7, 6.1, 4.1, 6.5][k])); }
    function typeIn(str, t0) { var u = S(t, t0, t0 + 0.5); return str.slice(0, Math.round(str.length * u)); }
    st[0].res.textContent = typeIn('6 sources, cited', a3 + 0.5);
    st[1].res.textContent = t < a3 + 3.1 ? typeIn('Draft 1', a3 + 0.9) : t < a3 + 5.6 ? typeIn('Draft 2, one fix in', a3 + 3.1) : typeIn('Draft 3, two more fixes in', a3 + 5.6);
    st[2].res.textContent = t < a3 + 2.1 ? typeIn('Fixed test run', a3 + 1.5) : t < a3 + 3.5 ? typeIn('One check failed', a3 + 2.1) : typeIn('Test run again', a3 + 3.5);
    st[3].res.textContent = t < a3 + 6.0 ? typeIn('Two fixes asked', a3 + 4.2) : typeIn('Second look', a3 + 6.0);
    function chip(c, label, bad, t0, t1) {                          /* a stamp: green for a pass, oxblood for a send-back */
      if (t < t0 || (t1 != null && t >= t1)) return false;
      var u = S(t, t0, t0 + 0.35), b = back(u);
      c.chipG.setAttribute('opacity', u); c.chipT.textContent = label;
      c.chipR.setAttribute('fill', bad ? '#f3d5cf' : C.okbg); c.chipT.setAttribute('fill', bad ? C.ox : C.ok);
      c.chipG.setAttribute('transform', 'translate(' + (524 * (1 - b)) + ',' + (156 * (1 - b)) + ') scale(' + b + ')');
      return true;
    }
    if (!(chip(st[2], 'FAIL', true, a3 + 2.1, a3 + 3.5) || chip(st[2], 'PASS', false, a3 + 4.1))) st[2].chipG.setAttribute('opacity', 0);
    if (!(chip(st[3], 'FIX', true, a3 + 4.6, a3 + 6.0) || chip(st[3], 'SAFE', false, a3 + 6.5))) st[3].chipG.setAttribute('opacity', 0);
    st[0].chipG.setAttribute('opacity', 0); st[1].chipG.setAttribute('opacity', 0);
    function shake(c, t0) { var u = S(t, t0, t0 + 0.5); c.inner.setAttribute('transform', 'translate(' + (u > 0 && u < 1 ? 9 * Math.sin(u * 28) * (1 - u) : 0) + ',0)'); }
    shake(st[2], a3 + 2.1); shake(st[3], a3 + 4.6);
    function sendBack(f, t0) {
      var u = S(t, t0, t0 + 0.8);
      f.p.setAttribute('opacity', u > 0 ? 0.9 * (1 - S(t, t0 + 1.2, t0 + 1.8)) : 0);
      if (u > 0 && u < 1) { var q = f.p.getPointAtLength(f.len * io(u)); f.dot.setAttribute('cx', q.x); f.dot.setAttribute('cy', q.y); f.dot.setAttribute('opacity', 1); f.dot.setAttribute('fill', u > 0.88 ? C.orange : C.err); } else f.dot.setAttribute('opacity', 0);
    }
    sendBack(fixA, a3 + 2.3); sendBack(fixB, a3 + 4.8);
    /* the gate */
    gate.show(S(t, T.merge - 0.5, T.atGate));
    var cu = io(S(t, T.atGate + 0.7, T.click - 0.1)), cx = lerp(6240, 5790, cu), cy = lerp(520, 316, cu), press = Math.sin(Math.PI * S(t, T.click - 0.08, T.click + 0.2));
    cursor.setAttribute('opacity', S(t, T.atGate + 0.6, T.atGate + 0.9) * (1 - S(t, T.open1, T.open1 + 0.4)));
    cursor.setAttribute('transform', 'translate(' + cx + ',' + (cy + press * 5) + ') scale(' + (1.5 - press * 0.15) + ')');
    var ok = t >= T.click;
    apR.setAttribute('fill', ok ? C.ok : C.ox); apT.textContent = ok ? 'Approved' : 'Approve';
    barrier.setAttribute('transform', 'rotate(' + (-78 * io(S(t, T.click + 0.1, T.open1))) + ' 5900 430)');
    /* where it lands */
    for (k = 0; k < 4; k++) { ld[k].show(S(t, T.through1 + 0.3 + k * 0.08, T.at5 - 0.2 + k * 0.08)); ld[k].stamp(S(t, T.at5 + 0.1 + k * 0.4, T.at5 + 0.5 + k * 0.4)); ld[k].busy(S(t, T.at5, T.at5 + 0.3 + k * 0.4)); }
    /* the way back */
    var ru = io(S(t, T.back0, T.back1)), lit = Math.floor(retDots.length * ru);
    for (k = 0; k < retDots.length; k++) retDots[k].setAttribute('opacity', k < lit ? 0.55 : 0);
    retLabel.setAttribute('opacity', 0.75 * S(t, T.back0 + 0.9, T.back0 + 1.5));
    var bd = S(t, T.back1, T.back1 + 0.45);
    badge.setAttribute('opacity', clamp(bd * 2)); badge.setAttribute('transform', 'translate(' + (1755 * (1 - back(bd))) + ',' + (257 * (1 - back(bd))) + ') scale(' + back(bd) + ')');

    /* tracks light up behind the ball */
    P1.light(io(S(t, T.go1, T.at1))); P2.light(io(S(t, T.leave1, T.at2))); P5.light(io(S(t, T.merge, T.atGate))); P6.light(io(S(t, T.through0, T.through1)));
    for (k = 0; k < 4; k++) { var d = k * 0.07; P3[k].light(io(S(t, T.leave2 + d, T.at3 - 0.21 + d))); P4[k].light(io(S(t, T.leave3 + d, T.merge - 0.21 + d))); P7[k].light(io(S(t, T.through1 + d, T.at5 - 0.21 + d))); }

    main.put(mainAt, t); for (k = 0; k < 4; k++) subs[k].put(subPos[k], t); orb.put(orbAt, t);

    /* caption, rail, end card */
    var s = stepAt(t), fade = 1;
    for (k = 1; k < 6; k++) { var dt = Math.abs(t - STEP_ON[k]); if (dt < 0.25) fade = Math.min(fade, dt / 0.25); }
    capN.textContent = (s + 1) + ' / 6'; capT.textContent = STEPS[s][0]; capS.textContent = STEPS[s][1];
    capN.parentNode.setAttribute('opacity', fade * (1 - S(t, T.end - 0.4, T.end)));
    var mx = railX0;
    for (k = 0; k < 6; k++) {
      var on = k <= s; rail[k].c.setAttribute('fill', on ? C.orange : C.bg); rail[k].c.setAttribute('stroke', on ? C.orange : C.paper); rail[k].l.setAttribute('opacity', k === s ? 1 : 0.55);
      if (k < 5 && t >= STEP_ON[k]) mx = lerp(lerp(railX0, railX1, k / 5), lerp(railX0, railX1, (k + 1) / 5), S(t, STEP_ON[k], STEP_ON[k + 1]));
    }
    if (t >= STEP_ON[5]) mx = railX1;
    marker.setAttribute('cx', mx);
    endG.setAttribute('opacity', S(t, T.end, T.end + 0.8));
    for (k = 0; k < 6; k++) {                                      /* the mark's nodes pop out one after another */
      var lu, ln = endLogo.nodes[k];
      if (t < T.DUR) lu = back(S(t, T.end + 0.4 + k * 0.1, T.end + 0.8 + k * 0.1));
      else { var lp = (t - T.DUR) % 5; lu = lp < 0.3 ? 1 - io(lp / 0.3) : back(S(lp, 0.45 + k * 0.1, 0.85 + k * 0.1)); }   /* after the film: tuck the nodes in and pop them out again every 5 seconds */
      ln.n.setAttribute('transform', 'translate(' + ln.x * (1 - lu) + ',' + ln.y * (1 - lu) + ') scale(' + lu + ')');
    }
    stage.classList.toggle('film-end', t >= T.end + 0.4);        /* on the title card the buttons step back */
  }

  /* ---------- play, pause, replay, jump ---------- */
  var t = 0, playing = false, started = false, last = 0, raf = 0, inView = false, userPaused = false;
  function frame(now) {
    raf = 0; if (!playing) return;
    t += Math.min(0.1, (now - last) / 1000); last = now;
    render(t);
    if (playing) raf = requestAnimationFrame(frame);
  }
  function play() { if (playing) return; if (!started) t = 0; started = true; bStart.classList.add('film-off'); playing = true; bPlay.textContent = 'Pause'; last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); }
  function pause() { playing = false; bPlay.textContent = 'Play'; }
  function seek(to) { started = true; t = to; render(t); userPaused = false; play(); }
  bPlay.addEventListener('click', function () { if (playing) { userPaused = true; pause(); } else { userPaused = false; play(); } });
  bRe.addEventListener('click', function () { seek(0); });
  bStart.addEventListener('click', function () { userPaused = false; seek(0); });
  function stepClick(e) { var g = e.target.closest && e.target.closest('[data-step]'); if (g) { seek(STEP_START[+g.getAttribute('data-step')]); return true; } return false; }
  svg.addEventListener('click', stepClick);
  svg.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { if (stepClick(e)) e.preventDefault(); } });

  /* the full map: the static diagram, for anyone who wants to read it all at once */
  var mapOn = false;
  function setMap(on) {
    mapOn = on; stage.classList.toggle('film-off', on); if (mapImg) mapImg.classList.toggle('film-off', !on);
    bMap.textContent = on ? 'Back to the animation' : 'See the full map';
    if (on) pause(); else if (started && !userPaused && inView) play();
  }
  bMap.addEventListener('click', function () { setMap(!mapOn); });

  /* size: a wide frame on a laptop, a tall one on a phone */
  function fit() {
    var m = stage.clientWidth >= 640 || stage.clientWidth === 0 ? 'wide' : 'compact';
    if (m === mode) return;
    mode = m; W = m === 'wide' ? 1600 : 800; H = m === 'wide' ? 900 : 1000;
    stage.classList.toggle('compact', m === 'compact');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    buildHud(); render(t);
  }
  if (window.ResizeObserver) new ResizeObserver(fit).observe(stage); else addEventListener('resize', fit);

  /* start when it scrolls into view; rest when it scrolls away. With reduced motion, wait to be asked. */
  if (mapImg) mapImg.classList.add('film-off');
  fit();
  render(RM ? T.at1 + 4.2 : T.type1 + 0.1);   /* the still shown before it plays */
  if (RM) { bPlay.textContent = 'Play'; }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) {
      inView = en[0].isIntersecting && en[0].intersectionRatio >= 0.45;
      if (inView) { if (!RM && !mapOn && !userPaused) play(); }
      else if (playing) pause();
    }, { threshold: [0, 0.45, 0.8] }).observe(stage);
  }
  window.khubFilm = { seek: function (x) { pause(); started = true; bStart.classList.add('film-off'); t = x; render(t); }, play: play, pause: pause, duration: T.DUR };   /* for checking a moment by hand */
})();
