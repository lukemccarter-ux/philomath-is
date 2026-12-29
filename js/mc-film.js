/* Mission Control film: one card, start to finish, as a short animated run.
   A chat ends with a handoff note; the pickup files it as numbered cards; one card is opened, snoozed, asked a
   question, answered, given a drafted message and closed. Every card, date and count here is a made-up sample.
   How it works: everything on screen is a pure function of one clock (render(t)), so play, pause, replay and
   jumping to a step are the same call. No library. Without JavaScript the still picture stays in the page. */
(function () {
  'use strict';
  var host = document.getElementById('mcFilm');
  if (!host || !document.createElementNS || !window.requestAnimationFrame) return;
  var still = host.querySelector('img');
  var NS = 'http://www.w3.org/2000/svg', W = 1280, H = 800;
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var C = { bg: '#1c2028', pan: '#232833', deep: '#1b1f27', line: '#39404d', tx: '#e3e6ec', mu: '#8d96a8', dim: '#6b7386',
            red: '#e2666e', blue: '#7fb4e6', yel: '#e9c35c', grn: '#a5d48d', pink: '#e08fc0', paper: '#f8f5ed', ink: '#292925', orange: '#D97757' };
  var MONO = "ui-monospace,'SF Mono',Menlo,Consolas,monospace", SANS = "'Lexend',system-ui,-apple-system,'Segoe UI',Roboto,'Helvetica Neue',sans-serif", SERIF = "'Literata',Georgia,serif";

  function el(n, a, p, s) { var e = document.createElementNS(NS, n), k; for (k in a) e.setAttribute(k, a[k]); if (s != null) e.textContent = s; if (p) p.appendChild(e); return e; }
  function tx(p, x, y, s, size, fill, fam, w, extra) { var a = { x: x, y: y, 'font-size': size, fill: fill || C.tx, 'font-family': fam || SANS, 'font-weight': w || 400 }, k; if (extra) for (k in extra) a[k] = extra[k]; return el('text', a, p, s); }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function S(t, a, b) { return clamp((t - a) / (b - a)); }
  function io(u) { return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
  function out(u) { return 1 - Math.pow(1 - u, 3); }
  function back(u) { var c = 1.70158; return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2); }
  function lerp(a, b, u) { return a + (b - a) * u; }
  function typed(s, u) { return s.slice(0, Math.round(s.length * clamp(u))); }
  function show(g, u, dy) { g.setAttribute('opacity', clamp(u)); if (dy != null) g.setAttribute('transform', 'translate(0,' + (1 - out(clamp(u))) * dy + ')'); }
  function pill(p, x, y, s, col, fill) { var w = s.length * 9.4 + 18, g = el('g', {}, p); el('rect', { x: x, y: y, width: w, height: 26, rx: 3, fill: fill || 'none', stroke: col }, g); tx(g, x + 9, y + 18, s, 14, fill ? C.bg : col, MONO, 700, { 'letter-spacing': '.08em' }); return g; }
  function btn(p, x, y, s, col) { var w = s.length * 9.6 + 30, g = el('g', {}, p), r = el('rect', { x: x, y: y, width: w, height: 38, rx: 3, fill: 'none', stroke: col || C.line }, g); var l = tx(g, x + 15, y + 25, s, 14.5, col || C.mu, MONO, 700, { 'letter-spacing': '.1em' }); return { g: g, r: r, l: l, x: x + w / 2, y: y + 19, w: w }; }

  /* when each thing happens, in seconds */
  var T = { s1: 0, s2: 5.2, s3: 10.2, s4: 14.6, s5: 20.4, s6: 26.4, end: 32.4, DUR: 35.6 };
  var STEP = [T.s1, T.s2, T.s3, T.s4, T.s5, T.s6];
  var STEPS = [['The handoff', 'A chat ends by writing down what is still open.'], ['The pickup', 'Every open item is filed once, numbered and ranked.'], ['Your move', 'Each card says what to do next.'],
               ['Snooze', 'Not today. It comes back on its date.'], ['Ask on the card', 'Type a question. The answer arrives at the next pickup.'], ['Draft, then done', 'Ask for a message draft, read it, close the card.']];

  var css = document.createElement('style');
  css.textContent =
    '.mcf-stage{position:relative;background:' + C.bg + ';border-radius:6px;overflow:hidden;aspect-ratio:16/10;line-height:0}' +
    '.mcf-stage svg{display:block;width:100%;height:100%}' +
    '.mcf-ui{position:absolute;top:.7rem;right:.7rem;display:flex;gap:.4rem;line-height:1.2;transition:opacity .4s}' +
    '.mcf-ui button{font:600 .8rem/1.2 ' + SANS + ';letter-spacing:.02em;cursor:pointer;color:' + C.tx + ';background:rgba(227,230,236,.1);border:1px solid rgba(227,230,236,.35);padding:.45rem .75rem;border-radius:3px}' +
    '.mcf-ui button:hover{background:rgba(227,230,236,.2)}.mcf-ui button:focus-visible,.mcf-start:focus-visible{outline:3px solid ' + C.orange + ';outline-offset:2px}' +
    '.mcf-start{position:absolute;inset:0;display:grid;place-items:center;background:rgba(28,32,40,.4);border:0;cursor:pointer;line-height:1.2}' +
    '.mcf-start span{font:600 1rem/1.2 ' + SANS + ';color:' + C.ink + ';background:' + C.orange + ';padding:.8rem 1.4rem;border-radius:3px}' +
    '.mcf-stage [data-step]{cursor:pointer}.mcf-off{display:none!important}' +
    '@media(max-width:640px){.mcf-ui{top:.4rem;right:.4rem}.mcf-ui button{font-size:.7rem;padding:.3rem .5rem}}';
  document.head.appendChild(css);
  var stage = document.createElement('div'); stage.className = 'mcf-stage';
  var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Animation of one Mission Control card: a chat writes a handoff note, the pickup files it as a numbered card, the card is opened, snoozed until Monday, asked a question, answered at the next pickup, given a drafted message to the insurance agent and marked done. Sample cards only.' });
  stage.appendChild(svg);
  var ui = document.createElement('div'); ui.className = 'mcf-ui';
  var bPlay = document.createElement('button'); bPlay.type = 'button'; bPlay.textContent = 'Pause';
  var bRe = document.createElement('button'); bRe.type = 'button'; bRe.textContent = 'Replay';
  ui.appendChild(bPlay); ui.appendChild(bRe); stage.appendChild(ui);
  var bStart = document.createElement('button'); bStart.type = 'button'; bStart.className = 'mcf-start'; bStart.setAttribute('aria-label', 'Play the animation'); bStart.innerHTML = '<span>Play the run</span>'; stage.appendChild(bStart);
  host.insertBefore(stage, host.firstChild);
  if (still) still.classList.add('mcf-off');

  var defs = el('defs', {}, svg), pat = el('pattern', { id: 'mcfGrid', width: 40, height: 40, patternUnits: 'userSpaceOnUse' }, defs);
  el('path', { d: 'M40 0H0V40', fill: 'none', stroke: 'rgba(227,230,236,.045)' }, pat);
  var sh = el('filter', { id: 'mcfSh', x: '-20%', y: '-20%', width: '140%', height: '150%' }, defs); el('feDropShadow', { dx: 0, dy: 10, stdDeviation: 14, 'flood-color': '#000', 'flood-opacity': 0.4 }, sh);
  el('rect', { width: W, height: H, fill: 'url(#mcfGrid)' }, svg);

  /* the board's top line and its counts */
  var top = el('g', {}, svg);
  tx(top, 60, 148, '>', 22, C.blue, MONO, 700); tx(top, 86, 148, 'MISSION CONTROL', 22, C.tx, MONO, 700, { 'letter-spacing': '.16em' });
  var cnt = tx(top, 1220, 148, '', 17, C.mu, MONO, 400, { 'text-anchor': 'end' });
  el('line', { x1: 60, x2: 1220, y1: 166, y2: 166, stroke: C.line }, top);

  /* 1. the chat and its handoff note */
  var chat = el('g', {}, svg);
  el('rect', { x: 110, y: 210, width: 440, height: 400, rx: 10, fill: C.pan, stroke: C.line }, chat);
  tx(chat, 138, 256, 'A chat, wrapping up', 26, C.tx, SERIF, 500);
  [[138, 296, 300, C.deep], [250, 346, 272, '#2d3442'], [138, 396, 340, C.deep], [220, 446, 302, '#2d3442']].forEach(function (b) { el('rect', { x: b[0], y: b[1], width: b[2], height: 34, rx: 17, fill: b[3] }, chat); });
  var chatLast = tx(chat, 138, 560, '', 19, C.blue, MONO, 600);
  var note = el('g', { filter: 'url(#mcfSh)' }, svg);
  el('rect', { x: 690, y: 220, width: 470, height: 360, rx: 6, fill: C.paper }, note);
  tx(note, 722, 270, 'HANDOFF NOTE', 17, '#813c37', MONO, 700, { 'letter-spacing': '.16em' });
  tx(note, 722, 304, 'what is still open, in plain words', 18, '#5c5b53');
  var NOTES = ['Renew the car insurance by Friday', 'Decide: nightly or weekly backup', 'Review the field-note draft'];
  var noteL = NOTES.map(function (s, i) { el('circle', { cx: 730, cy: 359 + i * 62, r: 5, fill: '#813c37' }, note); return tx(note, 750, 366 + i * 62, '', 22, C.ink, SANS, 600); });

  /* 2. the list of cards */
  var ROWS = [['MC-0412', 'Renew the car insurance before it lapses', 'P1', C.red], ['MC-0398', 'Decide: nightly or weekly backup', 'P2', C.yel], ['MC-0377', "Review this week's field-note draft", 'P2', C.blue]];
  var rows = ROWS.map(function (r, i) {
    var g = el('g', {}, svg), y = 230 + i * 92;
    el('rect', { x: 190, y: y, width: 900, height: 72, fill: C.pan, stroke: C.line }, g); el('rect', { x: 190, y: y, width: 5, height: 72, fill: r[3] }, g);
    el('rect', { x: 216, y: y + 21, width: 108, height: 30, rx: 3, fill: C.deep, stroke: C.line }, g); tx(g, 228, y + 42, r[0], 16, C.tx, MONO, 700, { 'letter-spacing': '.06em' });
    tx(g, 346, y + 45, r[1], 23, C.tx, SANS, 700); pill(g, 1016, y + 23, r[2], r[3]);
    return g;
  });

  /* 3 to 6. the open card */
  var card = el('g', {}, svg), CX = 190, CY = 190;
  el('rect', { x: CX, y: CY, width: 900, height: 500, fill: C.pan, stroke: C.line }, card); el('rect', { x: CX, y: CY, width: 5, height: 500, fill: C.red }, card);
  el('rect', { x: CX + 26, y: CY + 22, width: 108, height: 30, rx: 3, fill: C.deep, stroke: C.line }, card); tx(card, CX + 38, CY + 43, 'MC-0412', 16, C.tx, MONO, 700, { 'letter-spacing': '.06em' });
  tx(card, CX + 156, CY + 46, 'Renew the car insurance before it lapses', 25, C.tx, SANS, 700);
  var urgent = pill(card, CX + 772, CY + 24, 'URGENT', C.red), bfs = pill(card, CX + 696, CY + 24, 'BACK FROM SNOOZE', C.yel);
  el('rect', { x: CX + 26, y: CY + 72, width: 848, height: 70, fill: '#1f242d' }, card); el('rect', { x: CX + 26, y: CY + 72, width: 3, height: 70, fill: C.blue }, card);
  tx(card, CX + 44, CY + 96, 'RECOMMENDED NEXT ACTION', 13, C.mu, MONO, 700, { 'letter-spacing': '.14em' });
  var act = tx(card, CX + 44, CY + 127, '', 21, C.tx);
  function thread(i, tag, col) {
    var g = el('g', {}, card), y = CY + 160 + i * 62;
    el('rect', { x: CX + 26, y: y, width: 848, height: 52, fill: C.deep }, g); el('rect', { x: CX + 26, y: y, width: 3, height: 52, fill: col }, g);
    pill(g, CX + 42, y + 13, tag, col); return { g: g, t: tx(g, CX + 60 + tag.length * 9.4 + 18, y + 34, '', 20, C.tx), y: y };
  }
  var n1 = thread(0, 'SNOOZE', C.pink), n2 = thread(1, 'YOUR NOTE', C.mu), n3 = thread(2, 'REPLY AT PICKUP', C.grn);
  var docChip = el('g', {}, card); el('rect', { x: CX + 42, y: n3.y + 62, width: 284, height: 30, rx: 3, fill: 'none', stroke: C.blue }, docChip); tx(docChip, CX + 54, n3.y + 83, 'message: To the insurance agent', 14, C.blue, MONO, 700);
  el('rect', { x: CX + 26, y: CY + 384, width: 640, height: 38, rx: 3, fill: C.deep, stroke: C.line }, card);
  var inp = tx(card, CX + 40, CY + 409, '', 17, C.tx), ph = tx(card, CX + 40, CY + 409, 'note or question; you get a reply here at a pickup...', 16, C.dim);
  var bSave = btn(card, CX + 676, CY + 384, 'SAVE'), bDone = btn(card, CX + 772, CY + 384, 'DONE', C.grn);
  el('rect', { x: CX + 26, y: CY + 436, width: 170, height: 38, rx: 3, fill: C.deep, stroke: C.line }, card);
  var zz = tx(card, CX + 40, CY + 461, 'ZZZZ...', 15, C.tx, MONO, 700, { 'letter-spacing': '.08em' }); el('path', { d: 'M' + (CX + 170) + ',' + (CY + 451) + ' l6,8 l6,-8', fill: 'none', stroke: C.mu, 'stroke-width': 2 }, card);
  var bx = CX + 208, adds = ['+ INSTRUCTIONS', '+ DOC', '+ MESSAGE', '+ PROMPT'].map(function (s) { var b = btn(card, bx, CY + 436, s); bx += b.w + 10; return b; });
  var doneMark = el('g', { opacity: 0 }, svg); el('circle', { cx: 640, cy: 430, r: 86, fill: C.grn }, doneMark); el('path', { d: 'M598,432 l30,30 l56,-64', fill: 'none', stroke: C.bg, 'stroke-width': 14, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, doneMark);
  /* the snooze calendar, the pickup sweep, the document, the pointer */
  var cal = el('g', { opacity: 0 }, svg); el('rect', { x: 540, y: 330, width: 200, height: 190, rx: 10, fill: C.paper, filter: 'url(#mcfSh)' }, cal); el('rect', { x: 540, y: 330, width: 200, height: 46, rx: 10, fill: '#813c37' }, cal);
  tx(cal, 640, 362, 'SNOOZED', 17, '#fff', MONO, 700, { 'text-anchor': 'middle', 'letter-spacing': '.16em' }); var calD = tx(cal, 640, 470, '', 70, C.ink, SERIF, 500, { 'text-anchor': 'middle' });
  var sweep = el('g', { opacity: 0 }, svg); el('rect', { x: -8, y: 172, width: 6, height: 540, fill: C.yel }, sweep); tx(sweep, 14, 204, 'PICKUP 14:25', 16, C.yel, MONO, 700, { 'letter-spacing': '.14em' });
  var doc = el('g', { opacity: 0, filter: 'url(#mcfSh)' }, svg); el('rect', { x: 800, y: 214, width: 330, height: 400, rx: 6, fill: C.paper }, doc);
  tx(doc, 826, 252, 'DRAFT MESSAGE', 14, '#813c37', MONO, 700, { 'letter-spacing': '.16em' }); tx(doc, 826, 284, 'To: the insurance agent', 20, C.ink, SERIF, 600); el('line', { x1: 826, x2: 1104, y1: 300, y2: 300, stroke: '#cec9bb' }, doc);
  var MSG = ['Hi Sam,', '', 'Please renew the car policy', 'on Quote B, the one with the', 'lower deductible.', '', 'Can you confirm it starts', 'Friday?', '', 'Thanks'], msgL = MSG.map(function (s, i) { return tx(doc, 826, 336 + i * 25, '', 17.5, C.ink); });
  tx(doc, 826, 596, 'a draft: you read it, you send it', 14, '#77756b', MONO);
  var cur = el('path', { d: 'M0,0 L0,30 L8,23 L13,35 L18,33 L13,21 L24,21 Z', fill: '#fff', stroke: C.bg, 'stroke-width': 2, 'stroke-linejoin': 'round', opacity: 0 }, svg);

  /* caption, step rail, end card */
  var hud = el('g', {}, svg), capN = tx(hud, 60, 50, '', 17, C.orange, SANS, 700, { 'letter-spacing': '.14em' }), capT = tx(hud, 60, 92, '', 36, C.tx, SERIF, 500, { 'letter-spacing': '-.02em' }), capS = tx(hud, 380, 90, '', 19, C.mu);
  var RY = 752, rail = STEPS.map(function (s, k) {
    var x = lerp(100, 1180, k / 5), g = el('g', { 'data-step': k, tabindex: 0, role: 'button', 'aria-label': 'Jump to step ' + (k + 1) + ': ' + s[0] }, svg);
    el('rect', { x: x - 90, y: RY - 30, width: 180, height: 70, fill: 'transparent' }, g);
    return { c: el('circle', { cx: x, cy: RY, r: 8, fill: C.bg, stroke: C.tx, 'stroke-width': 2 }, g), l: tx(g, x, RY + 32, s[0], 16, C.tx, SANS, 600, { 'text-anchor': k === 0 ? 'start' : k === 5 ? 'end' : 'middle', opacity: 0.6 }), x: x };
  });
  el('line', { x1: 100, x2: 1180, y1: RY, y2: RY, stroke: 'rgba(227,230,236,.25)', 'stroke-width': 2 }, hud);
  var mark = el('circle', { cy: RY, r: 6, fill: C.orange }, svg);
  var endG = el('g', { opacity: 0, 'pointer-events': 'none' }, svg); el('rect', { x: -2, y: -2, width: W + 4, height: H + 4, fill: '#000' }, endG);
  /* the kHub mark, as on the kHub film's last card: a k at the hub and six nodes, the top one orange */
  var lg = el('g', { transform: 'translate(' + W / 2 + ',286) scale(.8)' }, endG), lnodes = [], LC = [C.orange, '#a9c6d8', '#7fa3bd', '#7fb5ad', '#a9c6d8', '#5d86a3'];
  el('rect', { x: -100, y: -100, width: 200, height: 200, rx: 46, fill: '#1b1b19', stroke: 'rgba(248,245,237,.2)', 'stroke-width': 2 }, lg); el('circle', { r: 72, fill: 'none', stroke: 'rgba(248,245,237,.16)', 'stroke-width': 2 }, lg);
  LC.forEach(function (col, i) { var a = (-90 + i * 60) * Math.PI / 180, x = 72 * Math.cos(a), y = 72 * Math.sin(a), n = el('g', {}, lg); el('line', { x1: x * 0.74, y1: y * 0.74, x2: x, y2: y, stroke: col, 'stroke-width': 7, 'stroke-linecap': 'round' }, n); el('circle', { cx: x, cy: y, r: 11, fill: col }, n); lnodes.push({ n: n, x: x, y: y }); });
  el('path', { d: 'M-17,-33 V31 M-17,9 L15,-13 M-4,0 L17,31', fill: 'none', stroke: C.paper, 'stroke-width': 13, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, lg);
  /* one centred line: the blue > and the title sit together over the tag line. The +3 takes out the letter gap after the last L. */
  var endT = tx(endG, W / 2 + 3, 470, '', 44, C.tx, MONO, 700, { 'text-anchor': 'middle' }); el('tspan', { fill: C.blue }, endT, '>'); el('tspan', { dx: 18, 'letter-spacing': '.14em' }, endT, 'MISSION CONTROL');
  tx(endG, W / 2, 540, 'Nothing open gets lost', 46, C.tx, SERIF, 500, { 'text-anchor': 'middle', 'letter-spacing': '-.02em' });

  function point(t, pts) {                     /* the pointer: [time, x, y] stops, eased between */
    for (var i = 1; i < pts.length; i++) if (t < pts[i][0]) { var u = io(S(t, pts[i - 1][0], pts[i][0])); return [lerp(pts[i - 1][1], pts[i][1], u), lerp(pts[i - 1][2], pts[i][2], u)]; }
    return [pts[pts.length - 1][1], pts[pts.length - 1][2]];
  }
  function press(b, t, t0, col) { var on = t >= t0 && t < t0 + 0.35; b.r.setAttribute('fill', on ? (col || C.mu) : 'none'); b.l.setAttribute('fill', on ? C.bg : (col || C.mu)); }

  function render(t) {
    var k, s = 0; for (k = 0; k < 6; k++) if (t >= STEP[k] - 0.3) s = k;
    /* 1 */
    var a1 = 1 - S(t, T.s2 + 1.6, T.s2 + 2.2);
    show(chat, Math.min(S(t, 0.1, 0.6), 1 - S(t, T.s2 - 0.2, T.s2 + 0.3)), 20);
    chatLast.textContent = typed('> write the handoff note', S(t, 0.9, 1.9));
    note.setAttribute('opacity', Math.min(S(t, 2.0, 2.5), a1));
    note.setAttribute('transform', 'translate(' + (-250 * io(S(t, T.s2 - 0.2, T.s2 + 0.6))) + ',' + (1 - out(S(t, 2.0, 2.6))) * 30 + ')');
    for (k = 0; k < 3; k++) noteL[k].textContent = typed(NOTES[k], S(t, 2.5 + k * 0.6, 3.0 + k * 0.6));
    /* 2 */
    for (k = 0; k < 3; k++) {
      var u = S(t, T.s2 + 0.9 + k * 0.8, T.s2 + 1.4 + k * 0.8), gone = k === 0 ? S(t, T.s3 - 0.1, T.s3 + 0.3) : S(t, T.s3 - 0.3, T.s3 + 0.2);
      rows[k].setAttribute('opacity', clamp(u * 2) * (1 - gone));
      rows[k].setAttribute('transform', 'translate(' + (1 - back(u)) * -60 + ',' + (k ? gone * 40 : 0) + ')');
    }
    /* 3 to 6: the card, with its trips away */
    var away = io(S(t, T.s4 + 2.2, T.s4 + 2.8)) - io(S(t, T.s4 + 4.4, T.s4 + 5.0)), closed = io(S(t, T.s6 + 4.6, T.s6 + 5.3));
    card.setAttribute('opacity', S(t, T.s3 - 0.1, T.s3 + 0.4) * (1 - away) * (1 - closed));
    card.setAttribute('transform', 'translate(' + away * 520 + ',' + closed * 90 + ') scale(' + lerp(0.96, 1, out(S(t, T.s3 - 0.1, T.s3 + 0.5))) + ')');
    act.textContent = typed('Pick one of the two quotes, then press Done.', S(t, T.s3 + 0.9, T.s3 + 2.4));
    var isBack = t >= T.s4 + 4.4; urgent.setAttribute('opacity', isBack ? 0 : 1); bfs.setAttribute('opacity', isBack ? 1 : 0);
    zz.textContent = t >= T.s4 + 1.5 ? 'until Monday' : 'ZZZZ...'; zz.setAttribute('fill', t >= T.s4 + 1.5 && t < T.s4 + 2.3 ? C.yel : C.tx);
    show(n1.g, S(t, T.s4 + 1.7, T.s4 + 2.0)); n1.t.textContent = 'snoozed until Monday from the board';
    show(cal, Math.min(S(t, T.s4 + 2.5, T.s4 + 2.9), 1 - S(t, T.s4 + 4.5, T.s4 + 4.9)), 20);
    calD.textContent = ['FRI', 'SAT', 'SUN', 'MON'][Math.min(3, Math.floor(S(t, T.s4 + 3.0, T.s4 + 3.93) * 4))];   /* days flip 50% faster than first cut; Monday then rests */
    var q = 'Which quote has the lower deductible?', saved = t >= T.s5 + 2.4;
    inp.textContent = saved ? '' : typed(q, S(t, T.s5 + 0.7, T.s5 + 2.0)); ph.setAttribute('opacity', t > T.s5 + 0.7 && !saved ? 0 : 1);
    press(bSave, t, T.s5 + 2.3); show(n2.g, S(t, T.s5 + 2.4, T.s5 + 2.7)); n2.t.textContent = q;
    var sw = S(t, T.s5 + 3.0, T.s5 + 4.3); sweep.setAttribute('opacity', sw > 0 && sw < 1 ? 1 : 0); sweep.setAttribute('transform', 'translate(' + lerp(120, 1160, io(sw)) + ',0)');
    show(n3.g, S(t, T.s5 + 4.0, T.s5 + 4.4)); n3.t.textContent = typed('Quote B: lower deductible, less a month.', S(t, T.s5 + 4.3, T.s5 + 5.3));
    press(adds[2], t, T.s6 + 1.0); show(docChip, S(t, T.s6 + 1.3, T.s6 + 1.6));
    var typedN = Math.round(MSG.join('').length * S(t, T.s6 + 1.9, T.s6 + 3.3)), usedN = 0;
    for (k = 0; k < MSG.length; k++) { msgL[k].textContent = MSG[k].slice(0, Math.max(0, typedN - usedN)); usedN += MSG[k].length; }
    var du = Math.min(S(t, T.s6 + 1.5, T.s6 + 2.0), 1 - S(t, T.s6 + 3.7, T.s6 + 4.1)); doc.setAttribute('opacity', clamp(du)); doc.setAttribute('transform', 'translate(' + (1 - out(du)) * 60 + ',0)');
    press(bDone, t, T.s6 + 4.3, C.grn);
    var dm = S(t, T.s6 + 4.7, T.s6 + 5.2); doneMark.setAttribute('opacity', dm * (1 - S(t, T.end - 0.5, T.end))); doneMark.setAttribute('transform', 'translate(640,430) scale(' + back(dm) + ') translate(-640,-430)');
    /* pointer */
    var p = point(t, [[T.s4 + 0.4, 1000, 720], [T.s4 + 1.3, CX + 110, CY + 458], [T.s5 + 0.3, CX + 110, CY + 458], [T.s5 + 0.7, CX + 300, CY + 404], [T.s5 + 2.0, CX + 300, CY + 404], [T.s5 + 2.3, bSave.x, bSave.y + 4],
                       [T.s6 + 0.5, bSave.x, bSave.y + 4], [T.s6 + 1.0, adds[2].x, adds[2].y + 4], [T.s6 + 3.7, adds[2].x, adds[2].y + 4], [T.s6 + 4.3, bDone.x, bDone.y + 4]]);
    cur.setAttribute('transform', 'translate(' + p[0] + ',' + p[1] + ') scale(1.3)');
    cur.setAttribute('opacity', S(t, T.s4 + 0.4, T.s4 + 0.7) * (1 - away) * (1 - S(t, T.s6 + 4.6, T.s6 + 4.9)));
    /* counts */
    var filed = t < T.s2 + 0.9 ? 0 : Math.min(3, 1 + Math.floor((t - T.s2 - 0.9) / 0.8)), snz = t >= T.s4 + 2.3 && t < T.s4 + 4.4 ? 1 : 0, dn = t >= T.s6 + 4.6 ? 1 : 0;
    cnt.textContent = (filed - snz - dn) + ' your move   ' + snz + ' snoozed   ' + (148 + dn) + ' done';
    /* caption, rail, end */
    var fade = 1; for (k = 1; k < 6; k++) { var dt = Math.abs(t - (STEP[k] - 0.3)); if (dt < 0.25) fade = Math.min(fade, dt / 0.25); }
    capN.textContent = (s + 1) + ' / 6'; capT.textContent = STEPS[s][0]; capS.textContent = STEPS[s][1];
    try { capS.setAttribute('x', 60 + capT.getComputedTextLength() + 26); } catch (e) { /* keep the default */ }
    capN.setAttribute('opacity', fade); capT.setAttribute('opacity', fade); capS.setAttribute('opacity', fade);
    var mx = rail[0].x;
    for (k = 0; k < 6; k++) {
      var on = k <= s; rail[k].c.setAttribute('fill', on ? C.orange : C.bg); rail[k].c.setAttribute('stroke', on ? C.orange : C.tx); rail[k].l.setAttribute('opacity', k === s ? 1 : 0.55);
      if (t >= STEP[k]) mx = lerp(rail[k].x, rail[Math.min(5, k + 1)].x, k < 5 ? S(t, STEP[k], STEP[k + 1]) : 0);
    }
    mark.setAttribute('cx', mx);
    endG.setAttribute('opacity', S(t, T.end, T.end + 0.8)); stage.classList.toggle('mcf-end', t >= T.end + 0.4);
    for (k = 0; k < 6; k++) { var lu = back(S(t, T.end + 0.4 + k * 0.1, T.end + 0.8 + k * 0.1)); lnodes[k].n.setAttribute('transform', 'translate(' + lnodes[k].x * (1 - lu) + ',' + lnodes[k].y * (1 - lu) + ') scale(' + lu + ')'); }
  }

  var t = 0, playing = false, started = false, last = 0, raf = 0, userPaused = false;
  function frame(now) { raf = 0; if (!playing) return; t += Math.min(0.1, (now - last) / 1000); last = now; if (t >= T.DUR) { t = T.DUR; render(t); pause(); return; } render(t); raf = requestAnimationFrame(frame); }
  function play() { if (playing) return; if (!started || t >= T.DUR) t = 0; started = true; bStart.classList.add('mcf-off'); playing = true; bPlay.textContent = 'Pause'; last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); }
  function pause() { playing = false; bPlay.textContent = 'Play'; }
  function seek(to) { started = true; t = to; render(t); userPaused = false; play(); }
  bPlay.addEventListener('click', function () { if (playing) { userPaused = true; pause(); } else { userPaused = false; play(); } });
  bRe.addEventListener('click', function () { seek(0); });
  bStart.addEventListener('click', function () { seek(0); });
  function stepClick(e) { var g = e.target.closest && e.target.closest('[data-step]'); if (g) { seek(STEP[+g.getAttribute('data-step')]); return true; } return false; }
  svg.addEventListener('click', stepClick);
  svg.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { if (stepClick(e)) e.preventDefault(); } });
  render(RM ? T.s5 + 5.6 : 4.6);                 /* the still shown before it plays */
  if (RM) bPlay.textContent = 'Play';
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { var v = en[0].isIntersecting && en[0].intersectionRatio >= 0.45; if (v) { if (!RM && !userPaused && t < T.DUR) play(); } else if (playing) pause(); }, { threshold: [0, 0.45, 0.8] }).observe(stage);
  }
  window.mcFilm = { seek: function (x) { pause(); started = true; bStart.classList.add('mcf-off'); t = x; render(t); }, play: play, pause: pause, duration: T.DUR };
})();
