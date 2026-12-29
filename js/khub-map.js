/* kHub full map: every lane, what it reads, where its work lands, how it reaches a model, and the checks around it.
   Shown when "See the full map" is pressed under the film. Click a filter to light up a kind of lane; click a lane
   to see its wiring. Names are generic on purpose: no employer, site, vendor or person is named.
   The film script shows and hides the old diagram image; this script stands in for that image and follows it. */
(function () {
  'use strict';
  var host = document.getElementById('khubFilm');
  if (!host || !document.createElementNS) return;
  var img = host.querySelector('img');
  if (!img) return;
  var NS = 'http://www.w3.org/2000/svg';
  var C = { bg: '#20201d', paper: '#f8f5ed', soft: 'rgba(248,245,237,.62)', line: 'rgba(248,245,237,.13)', box: '#2b2b27', edge: 'rgba(248,245,237,.22)',
            orange: '#D97757', blue: '#7fa3bd', green: '#8fc0a0', red: '#e07a70', grey: '#8d8a80', peach: '#F4B8A0' };
  var SERIF = "'Literata',Georgia,serif", SANS = "'Lexend',system-ui,-apple-system,'Segoe UI',Roboto,'Helvetica Neue',sans-serif", MONO = "ui-monospace,'SF Mono',Menlo,Consolas,monospace";
  function el(n, a, p, t) { var e = document.createElementNS(NS, n), k; for (k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; if (p) p.appendChild(e); return e; }
  function h(tag, cls, parent, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; }

  /* ---------- the data ---------- */
  var SRC = { cmms: 'Maintenance system', tele: 'Vehicle telematics', fuel: 'Fuel system', mail: 'Email', cal: 'Calendar and tasks', files: 'File store and notes vault', feeds: 'Newsletters and security feeds', web: 'Website form', runs: 'Run tables' };
  var OUT = { cmmsw: 'Maintenance system (writes)', email: 'Email', chat: 'Chat alerts', vault: 'Notes vault (handoffs, decisions)', board: 'Mission Control (open-work board)', site: 'Website' };
  var STATE = { live: ['Live', C.green], pilot: ['Pilot or in test', C.blue], draft: ['Draft or early', C.peach], off: ['Parked or retired', C.grey] };
  var TYPE = { report: 'Reports and briefs', check: 'Checks and watchdogs', feed: 'Data feeds', read: 'Reading and research', core: 'Core' };
  var AI = { dispatch: 'Through dispatch', direct: 'Direct to the gateway', none: 'No model' };
  /* id, name, group, type, state, when it runs, model path, reads, lands, one line */
  var L = [
    ['003', 'Daily brief', 'hub', 'report', 'live', 'several times a day', 'direct', ['files', 'cmms', 'cal', 'mail'], ['email', 'vault'], 'Gathers what changed and what needs a decision into one short brief.'],
    ['005', 'Task and question research', 'hub', 'read', 'draft', 'on demand', 'direct', ['cal', 'mail'], [], 'Picks up a flagged question, searches the web and drafts an answer with sources.'],
    ['006', 'Inbox digest', 'hub', 'report', 'live', 'weekdays', 'direct', ['files'], ['vault'], 'Grades new learnings waiting in the vault inbox. It never moves or edits them.'],
    ['007', 'Weekly wins and Monday advisor', 'hub', 'report', 'live', 'weekly', 'direct', ['files', 'cal', 'cmms'], ['email'], 'Looks back over the week and sets up Monday.'],
    ['011', 'Attachment reader with OCR', 'hub', 'read', 'live', 'as files arrive', 'direct', ['files'], ['vault'], 'Reads PDFs and scans into structured notes, with a second route for image-only pages.'],
    ['012', 'Newsletter scout', 'hub', 'read', 'live', 'weekdays', 'direct', ['feeds', 'mail'], ['vault'], 'Sifts the newsletters for what is worth acting on.'],
    ['014', 'Friday review', 'hub', 'report', 'draft', 'weekly', 'direct', ['files', 'cal'], ['email'], 'Goals, pain points and where things were left off.'],
    ['017', 'Mission Control aggregator', 'hub', 'report', 'live', 'weekdays', 'direct', ['files', 'runs'], ['board'], 'Builds one list of open items from every handoff note, so no chat owns the to-do list.'],
    ['031', 'Dream: nightly review', 'hub', 'report', 'pilot', 'nightly', 'dispatch', ['files', 'cal', 'mail'], ['email'], 'A nightly pass over the vault that sends one morning note of things worth a second look.'],
    ['033', 'Decisions log merger', 'hub', 'feed', 'draft', 'by hand', 'none', ['files'], ['vault'], 'The single writer for the decisions log: merges rows dropped by chat sessions, backing up first.'],
    ['001', 'Data quality check', 'ops', 'check', 'live', 'daily', 'direct', ['cmms'], ['email'], 'Scans new records for missing or doubtful data.'],
    ['002', 'Comment summaries', 'ops', 'report', 'off', 'parked', 'none', ['cmms'], [], 'Parked until there is enough volume to be worth it.'],
    ['004', 'Duplicate check', 'ops', 'check', 'pilot', 'on demand', 'none', ['files'], [], 'Catches the same document arriving twice.'],
    ['008', 'Monthly operating report', 'ops', 'report', 'draft', 'monthly', 'none', ['files', 'cmms'], [], 'Monthly numbers from two differently shaped workbooks.'],
    ['010', 'Document to instruction set', 'ops', 'read', 'off', 'retired', 'none', ['files'], [], 'Turned reference documents into step-by-step instructions; retired as a lane, kept as a method.'],
    ['013', 'Ledger report', 'ops', 'report', 'off', 'on hold', 'none', ['cmms'], [], 'On hold by design until the spec is settled.'],
    ['015', 'Follow-up watchdog', 'ops', 'check', 'off', 'parked', 'direct', ['files', 'cmms'], ['email'], 'Checks that an issue written on a paper sheet has a record behind it.'],
    ['016', 'Reconciliation check', 'ops', 'check', 'draft', 'early', 'none', ['cmms'], [], 'Reconciles what was ordered with what was used.'],
    ['018', 'Daily role updates', 'ops', 'report', 'pilot', 'daily', 'direct', ['files'], ['email'], 'Short role-based updates from the same state files.'],
    ['019', 'Meter data feed', 'ops', 'feed', 'live', 'daily', 'none', ['fuel'], ['cmmsw'], 'Reads one system and writes readings into another, after a shadow period that wrote only to its own table.'],
    ['020', 'Second meter data feed', 'ops', 'feed', 'live', 'daily', 'none', ['tele'], ['cmmsw'], 'A second source for the same readings, shadow-tested first.'],
    ['029', 'Daily completion check', 'ops', 'check', 'live', 'daily', 'none', ['cmms'], ['email'], 'Confirms a required daily check was done.'],
    ['009', 'Stack health and spend', 'watch', 'check', 'live', 'daily', 'none', ['runs'], ['chat'], 'Confirms every lane ran, flags stale code and reports what the models cost.'],
    ['027', 'Feed health monitor', 'watch', 'check', 'live', 'daily', 'none', ['runs'], ['chat'], 'Watches the data feeds and says so when one goes quiet.'],
    ['030', 'Exposure watch', 'watch', 'check', 'live', 'daily', 'dispatch', ['feeds'], ['chat', 'vault'], 'A daily security check of the stack against public advisories. It adapts its own watch terms.'],
    ['026', 'Field-note draft notice', 'site', 'report', 'live', 'weekly', 'none', ['files'], ['chat'], 'Says when the week\'s field note draft is ready to review.'],
    ['032', 'AI Report Card', 'site', 'read', 'pilot', 'on request', 'direct', ['web'], ['site'], 'Guest data: its own key, zero retention asked on every call, pinned by host, and it keeps no content.'],
    ['025', 'Manager', 'core', 'core', 'live', 'on demand', 'dispatch', [], [], 'The chief of staff: plans a job, hands each part to a role, and holds no model or key of its own.'],
    ['024', 'Dispatch', 'core', 'core', 'live', 'on demand', 'dispatch', [], [], 'Role, task and data zone in; the model comes from one table. Every guard on the right runs here.']
  ];
  var GROUPS = [['hub', 'Knowledge hub'], ['ops', 'Operations'], ['watch', 'Watchers'], ['site', 'Website and services']];
  var GUARDS = ['Data zones: a role that may not see the data is refused', 'Masking: company and contact details swapped out before anything leaves', 'Fail closed: no proof of masking, nothing sent',
                'Spend guard: daily cap, per-call cap, balance floor', 'Host pin: only the model lab\'s own platform', 'Fallback chain across three labs', 'Run log: one line per call, no content'];
  var RULES = ['Built as a draft with a manual trigger first', 'One real run before it counts', 'Independent review from the requirement alone', 'A person approves every publish and every send', 'Failure alert on every lane', 'Rollback step written before the change'];

  /* ---------- frame ---------- */
  var css = document.createElement('style');
  css.textContent =
    '#khubFilm>img{display:none!important}' +
    '.kmap{background:' + C.bg + ';border-radius:6px;color:' + C.paper + ';font-family:' + SANS + ';padding:.9rem .9rem 1rem;line-height:1.35}' +
    '.kmap.kmap-off{display:none}' +
    '.kmap-top{display:flex;flex-wrap:wrap;gap:.35rem .4rem;align-items:center;margin-bottom:.6rem}' +
    '.kmap-top b{font:600 .68rem/1 ' + MONO + ';letter-spacing:.08em;text-transform:uppercase;color:' + C.soft + ';margin:0 .15rem 0 .5rem}' +
    '.kmap-top b:first-child{margin-left:0}' +
    '.kmap button.kf{font:500 .76rem/1.2 ' + SANS + ';color:' + C.paper + ';background:rgba(248,245,237,.07);border:1px solid rgba(248,245,237,.22);border-radius:99px;padding:.3rem .65rem;cursor:pointer}' +
    '.kmap button.kf:hover{background:rgba(248,245,237,.16)}.kmap button.kf[aria-pressed=true]{background:' + C.orange + ';border-color:' + C.orange + ';color:#20201d;font-weight:600}' +
    '.kmap button:focus-visible{outline:3px solid ' + C.orange + ';outline-offset:2px}' +
    '.kmap-scroll{overflow-x:auto}.kmap-scroll svg{display:block;width:100%;min-width:980px;height:auto}' +
    '.kmap-info{margin-top:.7rem;border-top:1px solid ' + C.line + ';padding-top:.7rem;font-size:.86rem;min-height:4.6rem}' +
    '.kmap-info h4{font:500 1.15rem/1.2 ' + SERIF + ';margin:0 0 .25rem}.kmap-info h4 code{font:500 .72rem ' + MONO + ';color:' + C.orange + ';margin-right:.5rem}' +
    '.kmap-info p{margin:.15rem 0;color:' + C.soft + '}.kmap-info p b{color:' + C.paper + ';font-weight:600}' +
    '.kmap [data-lane]{cursor:pointer}.kmap .dim{opacity:.16}.kmap .edge{transition:opacity .2s}.kmap [data-lane],.kmap [data-end]{transition:opacity .2s}' +
    '@keyframes kmapFlow{to{stroke-dashoffset:-28}}.kmap .hot{stroke-dasharray:6 8;animation:kmapFlow 1s linear infinite}' +
    '@media(prefers-reduced-motion:reduce){.kmap .hot{animation:none}}';
  document.head.appendChild(css);
  var wrap = h('div', 'kmap kmap-off'); wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', 'Map of every kHub lane and check');
  img.parentNode.insertBefore(wrap, img.nextSibling);
  var top = h('div', 'kmap-top', wrap), scroll = h('div', 'kmap-scroll', wrap), info = h('div', 'kmap-info', wrap);
  info.setAttribute('aria-live', 'polite');
  var W = 1600, H = 730, svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': 'Sources on the left, lanes in the middle, the dispatch core and model labs, and where the work lands on the right.' }, scroll);
  var gE = el('g', { fill: 'none' }, svg), gN = el('g', {}, svg);
  /* Lexend runs about 7% wider than the face the boxes were laid out for, so drawn labels in it are set 7% smaller to keep their fit */
  function fs(n) { return Math.round(n * 0.93 * 10) / 10; }
  function label(x, y, s, size, fill, fam, w, extra) { var a = { x: x, y: y, 'font-size': (fam && fam !== SANS) ? size : fs(size), fill: fill || C.paper, 'font-family': fam || SANS, 'font-weight': w || 400 }; if (extra) for (var k in extra) a[k] = extra[k]; return el('text', a, gN, s); }
  function head(x, y, s) { label(x, y, s.toUpperCase(), 13, C.soft, MONO, 600, { 'letter-spacing': '.1em' }); }

  /* ---------- nodes ---------- */
  var pos = {}, laneEl = {}, endEl = {}, edges = [];
  function endNode(key, name, x, y, w) {
    var g = el('g', { 'data-end': key }, gN);
    el('rect', { x: x, y: y, width: w, height: 38, rx: 6, fill: C.box, stroke: C.line }, g);
    el('text', { x: x + 12, y: y + 24, 'font-size': fs(14.5), fill: C.paper, 'font-family': SANS }, g, name);
    pos[key] = { l: x, r: x + w, y: y + 19 }; endEl[key] = g;
  }
  head(20, 44, 'Reads from');
  Object.keys(SRC).forEach(function (k, i) { endNode('s:' + k, SRC[k], 20, 62 + i * 52, 232); });
  head(1356, 44, 'Lands in');
  Object.keys(OUT).forEach(function (k, i) { endNode('o:' + k, OUT[k], 1356, 62 + i * 52, 228); });

  var LX = 300, LW = 232, LG = 12, y = 30;
  GROUPS.forEach(function (g) {
    var items = L.filter(function (l) { return l[2] === g[0]; });
    head(LX, y + 14, g[1] + '  ' + items.length); y += 26;
    items.forEach(function (l, i) {
      var x = LX + (i % 3) * (LW + LG), yy = y + Math.floor(i / 3) * 44;
      var n = el('g', { 'data-lane': l[0], tabindex: 0, role: 'button', 'aria-label': 'Lane ' + l[0] + ', ' + l[1] + ', ' + STATE[l[4]][0] }, gN);
      el('rect', { x: x, y: yy, width: LW, height: 36, rx: 6, fill: C.box, stroke: C.line }, n);
      el('circle', { cx: x + 13, cy: yy + 18, r: 5, fill: STATE[l[4]][1] }, n);
      el('text', { x: x + 25, y: yy + 22.5, 'font-size': 11.5, fill: C.orange, 'font-family': MONO, 'font-weight': 600 }, n, l[0]);
      el('text', { x: x + 54, y: yy + 23, 'font-size': fs(13), fill: C.paper, 'font-family': SANS }, n, l[1].length > 27 ? l[1].slice(0, 26) + '\u2026' : l[1]);
      if (l[6] !== 'none') el('rect', { x: x + LW - 9, y: yy + 8, width: 4, height: 20, rx: 2, fill: l[6] === 'dispatch' ? C.orange : C.blue }, n);
      pos['l:' + l[0]] = { l: x, r: x + LW, y: yy + 18 }; laneEl[l[0]] = n;
    });
    y += Math.ceil(items.length / 3) * 44 + 14;
  });

  /* the core: manager, dispatch with its guards, the table, the gateway and the labs */
  var CX = 1062, coreY = 40;
  head(CX, 44, 'Core');
  function coreBox(id, x, yy, w, hh, title, sub) {
    var n = el('g', { 'data-lane': id, tabindex: 0, role: 'button', 'aria-label': 'Lane ' + id + ', ' + title }, gN);
    el('rect', { x: x, y: yy, width: w, height: hh, rx: 8, fill: '#33312b', stroke: C.orange, 'stroke-width': 1.5 }, n);
    el('text', { x: x + 14, y: yy + 24, 'font-size': 11.5, fill: C.orange, 'font-family': MONO, 'font-weight': 600 }, n, id);
    el('text', { x: x + 46, y: yy + 26, 'font-size': 19, fill: C.paper, 'font-family': SERIF, 'font-weight': 500 }, n, title);
    if (sub) el('text', { x: x + 14, y: yy + 46, 'font-size': fs(12.5), fill: C.soft, 'font-family': SANS }, n, sub);
    pos['l:' + id] = { l: x, r: x + w, y: yy + hh / 2 }; laneEl[id] = n; return n;
  }
  coreBox('025', CX, 62, 262, 58, 'Manager', 'plans the job; holds no model, no key');
  var dsp = coreBox('024', CX, 150, 262, 250, 'Dispatch', 'role + task + data zone in');
  GUARDS.forEach(function (gd, i) { var p = gd.split(': '); el('text', { x: CX + 14, y: 150 + 74 + i * 25, 'font-size': fs(12), fill: C.paper, 'font-family': SANS }, dsp, '\u2713 ' + p[0]); });
  endNode('c:table', 'Model table (one JSON file)', CX, 420, 262);
  endNode('c:gate', 'Model gateway', CX, 500, 262);
  ['Anthropic', 'OpenAI', 'Google'].forEach(function (n, i) { endNode('c:lab' + i, n, CX + i * 90, 574, 82); });
  /* the rules sit under the last group of lanes, wherever that ends */
  var RY = Math.max(y + 22, 560);
  head(300, RY, 'Rules for every change');
  RULES.forEach(function (r, i) { label(300 + (i % 2) * 340, RY + 26 + Math.floor(i / 2) * 24, '\u2713 ' + r, 12.5, C.soft); });
  H = RY + 150; svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);

  /* ---------- edges ---------- */
  function edge(a, b, cls, color) {
    var A = pos[a], B = pos[b]; if (!A || !B) return;
    var x1 = A.r, x2 = B.l, mx = (x1 + x2) / 2;
    if (x2 < x1) { x1 = A.l; x2 = B.r; mx = (x1 + x2) / 2; }
    var p = el('path', { d: 'M' + x1 + ',' + A.y + ' C' + mx + ',' + A.y + ' ' + mx + ',' + B.y + ' ' + x2 + ',' + B.y, stroke: color || C.edge, 'stroke-width': 1.4, 'class': 'edge ' + (cls || '') }, gE);
    edges.push({ a: a, b: b, p: p, color: color || C.edge });
  }
  function vedge(a, b, color) {   /* a short straight link inside the core column */
    var A = pos[a], B = pos[b], x = (A.l + A.r) / 2, xb = (B.l + B.r) / 2;
    var p = el('path', { d: 'M' + x + ',' + (A.y + 19) + ' L' + xb + ',' + (B.y - 19), stroke: color, 'stroke-width': 1.6, 'class': 'edge' }, gE);
    edges.push({ a: a, b: b, p: p, color: color });
  }
  L.forEach(function (l) {
    l[7].forEach(function (s) { edge('s:' + s, 'l:' + l[0]); });
    l[8].forEach(function (o) { edge('l:' + l[0], 'o:' + o); });
    if (l[2] !== 'core') { if (l[6] === 'dispatch') edge('l:' + l[0], 'l:024', '', C.orange); if (l[6] === 'direct') edge('l:' + l[0], 'c:gate', '', C.blue); }
  });
  el('path', { d: 'M1193,120 L1193,150', stroke: C.orange, 'stroke-width': 1.6 }, gE);
  el('path', { d: 'M1193,400 L1193,420 M1193,458 L1193,500', stroke: C.orange, 'stroke-width': 1.6, 'class': 'hot' }, gE);
  [0, 1, 2].forEach(function (i) { vedge('c:gate', 'c:lab' + i, C.orange); });
  /* legend */
  [[C.green, 'Live'], [C.blue, 'Pilot or in test'], [C.peach, 'Draft or early'], [C.grey, 'Parked or retired']].forEach(function (s, i) { el('circle', { cx: 28 + i * 0, cy: 560 + i * 22, r: 5, fill: s[0] }, gN); label(42, 564.5 + i * 22, s[1], 12.5, C.soft); });
  el('rect', { x: 24, y: 652, width: 4, height: 18, rx: 2, fill: C.orange }, gN); label(42, 666, 'Model calls go through dispatch', 12.5, C.soft);
  el('rect', { x: 24, y: 676, width: 4, height: 18, rx: 2, fill: C.blue }, gN); label(42, 690, 'Direct to the gateway', 12.5, C.soft);
  label(300, RY + 116, 'Click a lane to trace it. Click a filter to light up a kind.', 14, C.paper, SERIF, 500);

  /* ---------- filters and selection ---------- */
  var filter = null, picked = null, btns = [];
  function addFilters(title, list) { h('b', '', top, title); list.forEach(function (f) { var b = h('button', 'kf', top, f[0]); b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', function () { picked = null; filter = filter === f ? null : f; paint(); }); f.btn = b; btns.push(f); }); }
  addFilters('Kind', Object.keys(TYPE).map(function (k) { return [TYPE[k], function (l) { return l[3] === k; }]; }));
  addFilters('State', Object.keys(STATE).map(function (k) { return [STATE[k][0], function (l) { return l[4] === k; }]; }));
  addFilters('Model path', [['Through dispatch', function (l) { return l[6] === 'dispatch'; }], ['Direct to the gateway', function (l) { return l[6] === 'direct'; }], ['No model', function (l) { return l[6] === 'none'; }]]);
  function names(keys, dict) { return keys.length ? keys.map(function (k) { return dict[k]; }).join(', ') : 'nothing outside the lane'; }
  function paint() {
    var on = {}, ends = {}, any = !!(filter || picked);
    L.forEach(function (l) { if (picked ? l[0] === picked : (filter ? filter[1](l) : true)) on[l[0]] = 1; });
    edges.forEach(function (e) {
      var la = e.a.slice(0, 2) === 'l:' ? e.a.slice(2) : null, lb = e.b.slice(0, 2) === 'l:' ? e.b.slice(2) : null;
      var lit = any && ((la && on[la] && (picked || !lb || lb === '024')) || (lb && on[lb] && lb !== '024' && lb !== '025'));
      if (picked === '024' || picked === '025') lit = (lb === picked) || (la === picked);
      if (e.a.slice(0, 2) === 'c:') lit = !any || lit || true;
      e.p.setAttribute('stroke', lit ? (e.color === C.edge ? C.paper : e.color) : e.color);
      e.p.setAttribute('stroke-width', lit && any ? 2 : 1.4);
      e.p.setAttribute('class', 'edge' + (lit && any && e.a.slice(0, 2) !== 'c:' ? ' hot' : '') + (any && !lit ? ' dim' : ''));
      if (lit && any) { ends[e.a] = 1; ends[e.b] = 1; if (la && picked === '024') on[la] = 1; }
    });
    L.forEach(function (l) { laneEl[l[0]].setAttribute('class', any && !on[l[0]] && !(ends['l:' + l[0]]) ? 'dim' : ''); });
    Object.keys(endEl).forEach(function (k) { endEl[k].setAttribute('class', any && k.slice(0, 2) !== 'c:' && !ends[k] ? 'dim' : ''); });
    btns.forEach(function (f) { f.btn.setAttribute('aria-pressed', f === filter ? 'true' : 'false'); });
    info.innerHTML = '';
    if (picked) {
      var l = L.filter(function (x) { return x[0] === picked; })[0], t = h('h4', '', info); h('code', '', t, 'LANE ' + l[0]); t.appendChild(document.createTextNode(l[1]));
      h('p', '', info, l[9]);
      var p = h('p', '', info); p.innerHTML = '<b>State</b> ' + STATE[l[4]][0] + ' \u00b7 <b>Runs</b> ' + l[5] + ' \u00b7 <b>Kind</b> ' + TYPE[l[3]];
      p = h('p', '', info); p.innerHTML = '<b>Reads</b> ' + names(l[7], SRC) + ' \u00b7 <b>Lands in</b> ' + names(l[8], OUT) + ' \u00b7 <b>Model</b> ' + AI[l[6]];
      if (l[0] === '024') { p = h('p', '', info); p.textContent = GUARDS.join('. ') + '.'; }
    } else {
      var n = L.filter(function (x) { return !filter || filter[1](x); }).length;
      h('h4', '', info, filter ? filter[0] + ': ' + n + ' of ' + L.length + ' lanes' : L.length + ' lanes, ' + L.filter(function (x) { return x[4] === 'live'; }).length + ' live');
      h('p', '', info, filter ? 'Lit lines show what these lanes read, where their work lands and how they reach a model.' : 'Each lane does one job. Pick a filter above, or click a lane to see what it reads, where its work lands, and which path it takes to a model. Lane numbers are the real ones; names are kept generic.');
    }
  }
  function pick(e) { var g = e.target.closest && e.target.closest('[data-lane]'); if (!g) return false; var id = g.getAttribute('data-lane'); filter = null; picked = picked === id ? null : id; paint(); return true; }
  svg.addEventListener('click', pick);
  svg.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { if (pick(e)) e.preventDefault(); } });
  paint();

  /* follow the film's own switch: when it shows the old image, show this map in its place */
  function sync() { wrap.classList.toggle('kmap-off', img.classList.contains('film-off')); }
  if (window.MutationObserver) new MutationObserver(sync).observe(img, { attributes: true, attributeFilter: ['class'] });
  sync();
  window.khubMap = { show: function () { wrap.classList.remove('kmap-off'); }, pick: function (id) { picked = id; filter = null; paint(); }, filter: function (i) { picked = null; filter = btns[i]; paint(); } };
})();
