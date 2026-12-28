/* 界面：把判定结果排成一片水。
 * 每项指标吊一瓶水样，按「在第几类、离下一类多远」沉到相应深度；最深的那瓶定断面类别。
 * 三种排法共用同一批瓶子：A 各项指标、B 一项指标逐期变化、C 同一期各断面。 */
(function () {
  var W = WQ, $ = function (i) { return document.getElementById(i); }, KEY = 'surface-water-v2', calmQ = matchMedia('(prefers-reduced-motion: reduce)');
  var COL = [null, '#8ad4f7', '#45a3ee', '#53c987', '#f3d250', '#f38f42', '#ec5145'], RGB = COL.map(function (c) { return c && [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16) / 255; }); });
  var S = { recs: [], demo: true, site: '', i: 0, mode: 'A', item: null, all: false };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function num(v) { return v >= 1000 ? String(Math.round(v)) : v < .001 && v > 0 ? v.toFixed(6).replace(/0+$/, '') : String(+v.toPrecision(v < 1 ? 3 : 4)); }
  function show(r) { return r.nd ? r.raw : num(r.v); }
  function cmp(a, b) { return a.localeCompare(b, 'zh', { numeric: true }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function sites() { var a = []; S.recs.forEach(function (r) { if (a.indexOf(r.site) < 0) a.push(r.site); }); return a; }
  function series(s) { return S.recs.filter(function (r) { return r.site === (s || S.site); }).sort(function (a, b) { return cmp(a.date, b.date); }); }
  function nice(d) { var m = d.match(/^(\d{4})-(\d\d)(?:-(\d\d))?$/); return m ? m[1] + ' 年 ' + +m[2] + ' 月' + (m[3] ? ' ' + +m[3] + ' 日' : '') : d; }
  function brief(d) { var m = d.match(/^\d{4}-(\d\d)(?:-(\d\d))?$/); return m ? +m[1] + (m[2] ? '.' + +m[2] : ' 月') : d; }
  function when(r) { return r.avg ? r.avg + ' 期平均' : nice(r.date); }

  /* 深度：0~6，每类占一格，格内按数值在上下两个限值之间的位置 */
  function depth(it, v, water, cls) {
    var L = W.limits(it, water), f, k = cls;
    if (it.kind === 'range') { f = k === 1 ? Math.abs(v - 7.5) / 1.5 * .85 : .3 + Math.min(.6, (v < 6 ? 6 - v : v - 9) / 3); }
    else if (it.kind === 'min') f = k === 1 ? 1 - (v - L[0]) / 6.5 : k === 6 ? (L[4] - v) / L[4] : (L[k - 2] - v) / (L[k - 2] - L[k - 1]);
    else { var lo = k > 1 ? L[k - 2] : 0; f = k === 6 ? 1 - 1 / (1 + (v - lo) / lo * 1.4) : (v - lo) / (L[k - 1] - lo); }
    return k - 1 + clamp(f, .06, .93);
  }
  function deepOf(j, water) { return j.key.reduce(function (m, r) { return Math.max(m, depth(r.it, r.v, water, r.cls)); }, 0); }
  function deepest(j, water) { return j.key.slice().sort(function (a, b) { return depth(b.it, b.v, water, b.cls) - depth(a.it, a.v, water, a.cls); })[0]; }

  /* ---- 当前状态算出来的东西 ---- */
  var ser = [], cur = null, J = null;
  function compute() {
    var L = sites(); if (L.indexOf(S.site) < 0) S.site = L[0];
    ser = series(); if (S.i !== 'avg') S.i = clamp(S.i, 0, ser.length - 1); if (S.i === 'avg' && ser.length < 2) S.i = 0;
    cur = S.i === 'avg' ? W.average(ser) : ser[S.i]; J = W.judge(cur);
  }
  function itemsNow() { /* A 模式里要挂出来的指标 */
    var have = {}; ser.forEach(function (r) { for (var k in r.vals) have[k] = 1; });
    var L = W.ITEMS.filter(function (it) { return have[it.id] && !(it.lakeOnly && cur.water !== 'lake'); });
    var main = L.filter(function (it) { return !it.solo; }), few = main.filter(function (it) { return it.common; });
    /* 没展开时，超标的或定类的项目也要露出来 */
    if (!S.all) main = few.length ? main.filter(function (it) { return it.common || J.rows.some(function (r) { return r.it === it && (r.over || (r.cls === J.cls && J.cls > 2)); }); }) : main;
    return { list: S.all ? main.concat(L.filter(function (it) { return it.solo; })) : main, more: L.length - few.length };
  }
  function rowOf(j, id) { return j.rows.concat(j.solo).find(function (r) { return r.it.id === id; }); }
  function values(id) { return ser.map(function (r) { return r.vals[id]; }).filter(function (c) { return c && !c.err; }).map(function (c) { return c.v; }); }

  /* ---- 版面尺寸 ---- */
  var G = {}, scene = null, stage = $('river');
  function measure() {
    var w = stage.clientWidth, h = stage.clientHeight, m = w <= 820, top = document.querySelector('.top').offsetHeight;
    G = { w: w, h: h, m: m, yw: Math.round(m ? top + 22 : Math.max(top + 24, h * .195)) };
    G.t = G.yw + (m ? 26 : 42); G.vp = m ? 206 : 0; G.b = h - (m ? 106 + G.vp + 12 : 164); G.bh = (G.b - G.t) / 6;
    G.l = m ? 66 : w <= 1100 ? 150 : 176; G.r = m ? w - 18 : w - (w <= 1100 ? 340 : 440);
    var tl = m ? 72 : G.l, tr = m ? w - 92 : G.r; G.tl = tl; G.tr = tr;
    G.nh = m ? 92 : clamp(h * .235, 140, 230);
    var g = $('gauge'); g.style.top = (G.yw - 18) + 'px'; g.style.height = (G.b - G.yw + 24) + 'px'; drawGauge(g);
    if (scene) scene.resize(w, h, m ? 1e4 : G.r + 30);
    ground();
    $('months').style.left = tl + 'px'; $('months').style.width = (tr - tl) + 'px'; $('avg').style.left = (tr + (m ? 20 : 46)) + 'px';
    $('more').style.left = (m ? 16 : G.l) + 'px'; $('more').style.top = (m ? h - 106 - 36 : G.b + 6) + 'px'; $('avg').textContent = m ? '平均' : '全期平均';
  }
  /* 下半页的河床剖面，从时间轴那里接下去 */
  var gs = '', gt = 0;
  function ground() { var M = document.querySelector('main'), cut = G.m ? 106 : 124, top = G.h - cut - 30, h = M.offsetHeight - top, k = G.w + 'x' + h; if (k === gs) return; clearTimeout(gt); gt = setTimeout(function () { gs = k; var c = $('ground'); c.style.top = top + 'px'; W.drawGround(c, G.w, h, cut); }, gs ? 120 : 0); }
  function yOf(p) { return G.t + p * G.bh; }
  function drawGauge(g) { /* 水尺：E 字形刻度，一类一格 */
    var w = 30, H = G.b - G.yw + 24, k = g.clientWidth / w || 1, h = H / k, o = (G.t - G.yw + 18) / k, u = G.bh / k, s = '<svg viewBox="0 0 30 ' + h + '" preserveAspectRatio="none"><rect width="30" height="' + h + '" rx="2" fill="#f3f5f0"/>';
    for (var i = -1; i < 7; i++) { var y = o + i * u, c = i % 2 ? '#c8372c' : '#14506b', a = u / 5, d = i % 2 ? '' : 1; if (y + u < 0) continue;
      for (var j = 0; j < 5; j += 2) s += '<rect x="' + (d ? 0 : 11) + '" y="' + (y + j * a) + '" width="19" height="' + a + '" fill="' + c + '"/>'; s += '<rect x="' + (d ? 0 : 23) + '" y="' + y + '" width="7" height="' + u + '" fill="' + c + '"/>'; }
    g.innerHTML = s + '</svg>';
    $('lines').innerHTML = [1, 2, 3, 4, 5, 6].map(function (k) { return '<div style="top:' + yOf(k - 1).toFixed(1) + 'px"><i></i></div>'; }).join('') + '<div style="top:' + yOf(6).toFixed(1) + 'px"></div>';
    Array.prototype.forEach.call($('lines').children, function (d, i) { if (i < 6) { var b = document.createElement('b'); b.textContent = W.CLASS[i + 1].t; d.appendChild(b); b.style.bottom = 'auto'; b.style.top = (G.bh / 2 - (G.m ? 14 : 18)) + 'px'; d.firstChild.style.top = (G.bh / 2 + (G.m ? 2 : 1)) + 'px'; } });
    limits();
  }
  function limText(it, k, water) {
    var L = W.limits(it, water); if (it.kind === 'range') return k === 1 ? '6～9' : k === 6 ? '超出 6～9' : '';
    if (k === 6) return (it.kind === 'min' ? '< ' : '> ') + num(L[4]); if (k > 1 && L[k - 1] === L[k - 2]) return '同上'; return (it.kind === 'min' ? '≥ ' : '≤ ') + num(L[k - 1]);
  }
  function limits() { var it = S.item && S.mode !== 'C' ? W.item[S.item] : null, box = $('lines'); box.classList.toggle('lim', !!it); if (it) Array.prototype.forEach.call(box.querySelectorAll('i'), function (e, i) { e.textContent = limText(it, i + 1, cur.water); }); }

  /* ---- 采样瓶 ---- */
  var discs = {}, mainDisc = null, clock = 0;
  function colX(i, n) { var c = (G.l + G.r) / 2, s = Math.min(G.r - G.l - 48, (n - 1) * 190); return n < 2 ? c : c - s / 2 + s * i / (n - 1); }
  function timeX(i, n) { return n < 2 ? (G.tl + G.tr) / 2 : G.tl + (G.m ? 10 : 24) + (G.tr - G.tl - (G.m ? 20 : 48)) * i / (n - 1); }
  function want() { /* 这一刻要有哪些瓶子 */
    var a = [];
    if (S.mode === 'A') { var L = itemsNow().list; L.forEach(function (it, i) { var r = rowOf(J, it.id); if (!r || !r.cls) return; a.push({ key: 'i:' + it.id, x: colX(i, L.length), p: depth(it, r.v, cur.water, r.cls), cls: r.cls, val: show(r), v: r.nd ? null : r.v, name: it.name, sp: (G.r - G.l - 48) / Math.max(1, L.length - 1), solo: it.solo, on: S.item ? S.item === it.id : J.key.some(function (k) { return k.it === it; }), go: function () { S.item = S.item === it.id ? null : it.id; render(); } }); }); }
    else if (S.mode === 'B') { var it = W.item[S.item], n = ser.length; ser.forEach(function (r, i) { var c = r.vals[S.item]; if (!c) return; var k = W.classOf(it, c.v, r.water); a.push({ key: 'd:' + i, x: G.m ? colX(i, n) : timeX(i, n), p: depth(it, c.v, r.water, k), cls: k, val: show({ v: c.v, nd: c.nd, raw: c.raw }), v: c.nd ? null : c.v, name: brief(r.date), sp: (G.r - G.l - 48) / Math.max(1, n - 1), on: i === S.i, month: 1, go: function () { stop(); S.i = i; render(); } }); });
      /* 太挤时只标选中的、最深最浅的和头尾 */
      if (a.length > 1 && a[0].sp < 40) { var ps = a.map(function (w) { return w.p; }), hi = ps.indexOf(Math.max.apply(null, ps)), lo = ps.indexOf(Math.min.apply(null, ps)), keep = [], gap = 40 / a[0].sp; [a.findIndex(function (w) { return w.on; }), hi, lo, 0, a.length - 1].forEach(function (q) { if (q >= 0 && keep.every(function (k) { return Math.abs(k - q) >= gap; })) keep.push(q); }); a.forEach(function (w, q) { w.quiet = keep.indexOf(q) < 0; }); } }
    else { var L2 = sites().map(function (s) { var x = series(s), r = S.i === 'avg' ? W.average(x) : x.find(function (q) { return q.date === cur.date; }); return r && { s: s, r: r, j: W.judge(r) }; }).filter(function (q) { return q && q.j.cls; });
      L2.forEach(function (q, i) { var d = deepest(q.j, q.r.water); a.push({ key: 's:' + q.s, x: L2.length < 7 && !G.m ? G.l + (G.r - G.l) * (i + .5) / L2.length : colX(i, L2.length), p: deepOf(q.j, q.r.water), cls: q.j.cls, val: W.CLASS[q.j.cls].t, v: null, name: q.s, sp: (G.r - G.l) / L2.length, on: q.s === S.site, quiet: (G.r - G.l) / L2.length < 46 && q.s !== S.site, go: function () { S.site = q.s; render(); } }); }); }
    return a;
  }
  function rekey(from, to) { if (from === to || !discs[from] || discs[from].out || discs[to] && !discs[to].out) return; if (discs[to]) { discs[to].el.remove(); delete discs[to]; } discs[to] = discs[from]; discs[to].key = to; delete discs[from]; }
  function place(first) {
    var a = want(), now = {}, n = 0;
    a.forEach(function (w, i) {
      now[w.key] = 1; var d = discs[w.key];
      if (!d) { var e = document.createElement('div'), b = document.createElement('button'); e.className = 'tag'; b.type = 'button'; b.innerHTML = '<b></b><span></span>'; e.appendChild(b); $('tags').appendChild(e); d = discs[w.key] = { key: w.key, el: e, x: w.x, y: G.yw + 4, vx: 0, vy: 0, r: 0, fs: 0, rot: (i * 2.4) % 6.28, wait: calmQ.matches ? 0 : (first ? .35 : .05) + n++ * (a.length > 14 ? .028 : .07), hot: 0, vis: .5, bend: 0, op: 0, wet: 0, sv: w.v, col: RGB[w.cls].slice() }; b.onclick = function () { stop(); if (d.w && !d.out) d.w.go(); }; b.onpointerenter = function () { d.hov = 1; }; b.onpointerleave = function () { d.hov = 0; }; if (calmQ.matches) { d.y = yOf(w.p); } }
      if (d.out) { d.out = 0; d.wait = 0; d.el.firstChild.tabIndex = 0; }
      d.w = w; d.tx = w.x; d.ty = yOf(w.p); d.tr = clamp(w.sp * (G.m ? .24 : .19), w.sp < 20 ? 3.6 : 6, G.m ? 11.5 : 21) * (w.on ? 1.16 : 1);
      var dense = w.sp < (G.m ? 74 : G.w < 1300 ? 88 : 106); d.dense = dense;
      var need = dense ? 34 + (w.month ? 0 : w.name.length * 15.5) + 18 : 72, upy = d.ty + need > (G.m ? G.b + 8 : G.h - 136); d.up = upy;
      d.el.className = 'tag' + (dense ? ' dense' : '') + (upy ? ' up' : '') + (S.mode === 'A' && (S.item || w.solo) && !w.on ? ' mute' : '') + (w.quiet || !w.month && w.sp < 50 && w.cls < 3 && !w.on ? ' quiet' : '');
      d.el.style.setProperty('--gap', Math.round(upy ? d.tr * 1.62 - 19 : d.tr - (dense ? 18 : 17)) + 'px');
      var sp = d.el.querySelector('span'), nm = w.month && dense ? '' : w.name; if (sp.textContent !== nm) sp.textContent = nm; d.el.style.zIndex = w.on ? 3 : 1;
      d.el.firstChild.setAttribute('aria-label', w.name + ' ' + w.val + '，' + W.CLASS[w.cls].t); d.el.firstChild.setAttribute('aria-pressed', String(!!w.on));
    });
    Object.keys(discs).forEach(function (k) { if (!now[k] && !discs[k].out) { discs[k].out = 1; discs[k].there = 0; discs[k].el.firstChild.tabIndex = -1; discs[k].wait = 0; } });
  }

  /* ---- 罗马数字：三根笔画，换类别时笔画自己挪过去 ---- */
  var NUM = [null, /* 三根笔画的上端、下端位置，然后是粗细、上衬线、下衬线 */
    [0, 0, 0, 0, 0, 0, .068, .068, .068, 1, 1, 1, 1, 1, 1], [-.165, -.165, .165, .165, .165, .165, .066, .066, .066, 1, 1, 1, 1, 1, 1], [-.32, -.32, 0, 0, .32, .32, .064, .064, .064, 1, 1, 1, 1, 1, 1],
    [-.50, -.50, -.20, .125, .45, .175, .064, .066, .017, 1, 1, 1, 1, 0, 0], [-.33, 0, -.33, 0, .33, .052, .070, .070, .018, 1, 1, 1, 0, 0, 0], [-.33, 0, -.33, 0, .33, .052, .070, .070, .018, 1, 1, 1, 0, 0, 0]], WID = [0, .15, .31, .47, .65, .49, .49];
  var N = { b: NUM[1].slice(), x: 0, y: 0, a: 0, off: .13, set: 0 }, jl = { y: 0, set: 0 };
  function numCls() { if (S.mode === 'B' || S.item && S.mode === 'A') { var r = S.i === 'avg' || rowOf(J, S.item) ? rowOf(J, S.item) : null; return r ? r.cls : 0; } return J.cls; }
  function numDeep() { var r = (S.mode === 'B' || S.item && S.mode === 'A') && rowOf(J, S.item); return r ? depth(r.it, r.v, cur.water, r.cls) : deepOf(J, cur.water); }

  /* ---- 水色 ---- */
  var PAL = [{ b: [.065, .525, .625], k: [1.45, .50, .28], c: .27, clr: 1, g: 1 }, { b: [.08, .52, .57], k: [1.35, .53, .38], c: .32, clr: .92, g: 1 }, { b: [.13, .46, .40], k: [1.25, .68, .78], c: .48, clr: .7, g: .84 }, { b: [.29, .42, .23], k: [1.0, .74, 1.05], c: .90, clr: .42, g: .58 }, { b: [.46, .39, .19], k: [.72, .82, 1.15], c: 1.7, clr: .2, g: .34 }, { b: [.46, .34, .19], k: [.74, .92, 1.15], c: 3, clr: .06, g: .16 }];
  function pal(s) { var x = clamp(s - .5, 0, 4.999), i = Math.floor(x), f = x - i, A = PAL[i], B = PAL[i + 1], m = function (a, b) { return a + (b - a) * f; }; return { b: A.b.map(function (v, q) { return m(v, B.b[q]); }), k: A.k.map(function (v, q) { return m(v, B.k[q]); }), c: m(A.c, B.c), clr: m(A.clr, B.clr), g: m(A.g, B.g) }; }
  /* 天色跟着月份走 */
  var SKY = [[[.47, .64, .79], [.90, .92, .93], [.22, .34, .46]], [[.40, .66, .80], [.90, .94, .91], [.14, .37, .36]], [[.27, .58, .82], [.87, .94, .95], [.07, .33, .33]], [[.42, .62, .79], [.97, .92, .83], [.35, .33, .30]]];
  function skyFor(r) { var m = r.date.match(/^\d{4}-(\d\d)/), q = m ? ((+m[1] - 1) / 3) % 4 : 1.5, i = Math.floor(q), f = q - i, A = SKY[i], B = SKY[(i + 1) % 4]; return A.map(function (c, a) { return c.map(function (v, b) { return v + (B[a][b] - v) * f; }); }); }
  var P = null, sky = null, score = null;

  /* ---- 右边的话 ---- */
  function names(L) { return L.map(function (r) { return esc(r.it.name); }).join('、'); }
  function words() {
    var k = J.cls, C = W.CLASS[k], h = '', key = S.mode;
    if (!k) return { key: 'none', html: '<h2>这一期没有能定类的指标</h2>' };
    if (S.mode === 'A' && S.item) {
      var r = rowOf(J, S.item); key = 'why'; if (!r) return { key: 'why0', html: '<h2>这一期没测' + esc(W.item[S.item].name) + '</h2><div class="go"><button type="button" data-do="back">看整个断面</button></div>' };
      var it = r.it, L = W.limits(it, cur.water), u = it.unit ? ' ' + it.unit : '', why;
      if (it.kind === 'range') why = r.cls === 1 ? 'pH 在 6～9 之间就算达标，记作Ⅰ类。' : 'pH 超出了 6～9，按劣Ⅴ类记。';
      else { var g = r.cls > 1 ? num(L[r.cls - 2]) : '', t = r.cls < 6 ? num(L[r.cls - 1]) : ''; why = it.kind === 'min' ? (r.cls === 1 ? '不低于 ' + t : r.cls === 6 ? '低于Ⅴ类限值 ' + num(L[4]) : '低于 ' + g + '，不低于 ' + t) : (r.cls === 1 ? '不超过 ' + t : r.cls === 6 ? '超过Ⅴ类限值 ' + num(L[4]) : '超过 ' + g + '，不超过 ' + t); why += '，所以是' + W.CLASS[r.cls].t + '。'; }
      h = '<h2>' + esc(it.name) + ' ' + esc(show(r)) + u + '</h2><p>' + why + (r.nd ? '低于检出限，按一半算。' : '') + '</p>';
      if (r.times !== null) h += '<p>超标倍数 =（' + num(r.v) + ' − ' + num(L[2]) + '）÷ ' + num(L[2]) + ' = ' + W.fmtTimes(r.times) + ' 倍</p>';
      if (it.solo) h += '<p>这一项单独评价，不影响断面类别。</p>'; else if (J.key.indexOf(r) >= 0) h += '<p>它在最差的一档，断面就按它定为' + C.t + '。</p>';
      h += '<div class="go">' + (values(it.id).length > 1 ? '<button type="button" data-do="trend">看它的逐期变化</button>' : '') + '<button type="button" data-do="back">看整个断面</button></div>';
    } else if (S.mode === 'B') {
      var it2 = W.item[S.item], v = values(S.item), t2 = W.trend(it2, v), r2 = rowOf(J, S.item), dir;
      if (t2.dir === null) dir = '不到 5 期，还不能判断趋势'; else dir = t2.dir ? (t2.dir > 0 ? '明显上升' : '明显下降') + (t2.good > 0 ? '，在变好' : t2.good < 0 ? '，在变差' : '') : '没有明显升降';
      h = '<label class="sr" for="pickit">看哪一项</label><span class="pick"><select id="pickit">' + itemsAll().map(function (x) { return '<option value="' + x.id + '"' + (x.id === S.item ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></span><p class="dir">' + dir + '</p>';
      if (t2.dir !== null) h += '<p>秩相关系数 ' + (t2.rs < 0 ? '−' : '') + Math.abs(t2.rs).toFixed(2) + (t2.dir ? '，超过' : '，没超过') + '临界值 ' + t2.wp + '<span style="white-space:nowrap">（' + t2.n + ' 期）</span></p>';
      h += '<p>' + esc(when(cur)) + '：' + (r2 ? esc(show(r2)) + (it2.unit ? ' ' + it2.unit : '') + '，' + W.CLASS[r2.cls].t : '没测') + '</p>';
    } else {
      h = '<h2>' + C.t + '<span>' + C.s + '</span></h2><p>' + (S.mode === 'C' ? esc(S.site) + '，' : '') + (k <= 2 && J.key.length > 3 ? J.n + ' 项指标都在' + C.t + '以内。' : names(J.key.slice(0, 4)) + (J.key.length > 4 ? '等 ' + J.key.length + ' 项' : '') + '沉得最深，断面按' + (J.key.length > 1 ? '它们' : '它') + '定为' + C.t + '。') + '</p>';
      if (J.over.length) h += '<ul>' + J.main.slice(0, 4).map(function (r) { return '<li><b>' + esc(r.it.name) + '</b><span>' + (r.times === null ? '超标' : '超标 ' + W.fmtTimes(r.times) + ' 倍') + '</span></li>'; }).join('') + '</ul>' + (J.over.length > J.main.length ? '<p>一共 ' + J.over.length + ' 项超过Ⅲ类。</p>' : '');
      else h += '<p>没有指标超过Ⅲ类标准。</p>';
      var solo = S.mode === 'A' && S.all ? J.solo.filter(function (r) { return r.cls; }) : []; if (solo.length) h += '<p>' + names(solo) + '单独评价，不参与定类。</p>';
    }
    return { key: key, html: h };
  }
  function itemsAll() { return W.ITEMS.filter(function (it) { return !(it.lakeOnly && cur.water !== 'lake') && values(it.id).length; }); }
  var vk = '', vt = null;
  function setWords() {
    var w = words(), e = $('vt'); if (e._h === w.html) return; e._h = w.html;
    function put() { e.innerHTML = e._h; e.classList.remove('off'); }
    if (vk === w.key || !vk) { if (document.activeElement && document.activeElement.id === 'pickit') { put(); $('pickit') && $('pickit').focus(); } else put(); } else { e.classList.add('off'); clearTimeout(vt); vt = setTimeout(put, 170); } vk = w.key;
  }
  $('vt').addEventListener('click', function (e) { var d = e.target.dataset && e.target.dataset.do; if (d === 'back') { S.item = null; render(); } if (d === 'trend') go('B'); });
  $('vt').addEventListener('change', function (e) { if (e.target.id === 'pickit') { S.item = e.target.value; render(); } });

  /* ---- 画一遍 ---- */
  var lastMode = null;
  function go(m) {
    if (m === S.mode) return; var from = S.mode, dk = J.cls ? deepest(J, cur.water).it.id : (itemsAll()[0] || {}).id;
    if (m === 'B') { if (!S.item) S.item = dk; if (S.i === 'avg') S.i = ser.length - 1; compute(); }
    /* 当前那瓶留着，挪到新位置；别的收上来 */
    var a = from === 'A' ? 'i:' + (S.item || dk) : from === 'B' ? 'd:' + S.i : 's:' + S.site, b = m === 'A' ? 'i:' + (from === 'B' ? S.item : dk) : m === 'B' ? 'd:' + S.i : 's:' + S.site;
    if (m !== 'B') S.item = from === 'B' && m === 'A' ? S.item : null; S.mode = m; rekey(a, b); render();
  }
  function render(first) {
    compute();
    if (S.item && S.mode !== 'C' && itemsAll().every(function (x) { return x.id !== S.item; })) S.item = S.mode === 'B' ? itemsAll()[0].id : null;
    place(first); limits(); setWords(); bar(); times();
    var more = itemsNow(), b = $('more'); b.classList.toggle('gone', S.mode !== 'A' || !more.more); b.textContent = S.all ? '只看常用指标' : '展开全部 ' + (itemsNow().more + W.ITEMS.filter(function (i) { return i.common && ser.some(function (r) { return r.vals[i.id]; }); }).length) + ' 项'; b.setAttribute('aria-pressed', String(S.all));
    $('say').textContent = S.site + '，' + when(cur) + '，' + (J.cls ? W.CLASS[J.cls].t + '，' + W.CLASS[J.cls].s : '无法定类');
    clearTimeout(render.t); render.t = setTimeout(function () { report(); save(); }, first ? 700 : 350);
  }
  function bar() {
    var L = sites(), b = $('sites'), sig = L.join('|') + G.m; if (b._s !== sig) { b._s = sig; b.innerHTML = '';
      if (L.length > 6 || !G.m && L.join('').length > 46) { var s = document.createElement('select'); s.setAttribute('aria-label', '选断面'); L.forEach(function (n) { s.add(new Option(n, n)); }); s.onchange = function () { S.site = s.value; render(); }; b.appendChild(s); }
      else L.forEach(function (n) { var x = document.createElement('button'); x.type = 'button'; x.textContent = n; x.dataset.s = n; x.onclick = function () { if (S.mode === 'C') { S.site = n; } else S.site = n; render(); }; b.appendChild(x); }); }
    if (b.firstChild.tagName === 'SELECT') b.firstChild.value = S.site; else Array.prototype.forEach.call(b.children, function (x) { x.setAttribute('aria-pressed', String(x.dataset.s === S.site)); });
    Array.prototype.forEach.call($('modes').children, function (x) { x.setAttribute('aria-pressed', String(x.dataset.m === S.mode)); });
    $('demoit').hidden = !S.demo;
    $('takep').textContent = S.site + '，' + when(cur) + '，' + (J.cls ? W.CLASS[J.cls].t + '。' : '无法定类。') + (S.demo ? '现在用的是编出来的示例数据。' : '');
  }
  function times() {
    var m = $('months'), n = ser.length, sig = ser.map(function (r) { return r.date; }).join() + G.tl + '_' + G.tr;
    if (m._s !== sig) { m._s = sig; m.innerHTML = '<div class="cur"></div>' + ser.map(function (r, i) { return '<div class="mo" style="left:' + (timeX(i, n) - G.tl) + 'px"><i></i><u></u></div>'; }).join('');
      var gap = n > 1 ? (timeX(1, n) - timeX(0, n)) : 99, wd = ser.reduce(function (q, r) { return Math.max(q, brief(r.date).length); }, 0) * (G.m ? 7 : 9) + 4, st = Math.max(1, Math.ceil(wd / gap)); m._st = st;
      Array.prototype.forEach.call(m.querySelectorAll('i'), function (e) { var w = clamp(gap * .5, 2, 10); e.style.width = w * .6 + 'px'; e.style.left = -w * .3 + 'px'; }); }
    var years = n > 12 && ser.every(function (r) { return /^\d{4}-\d\d/.test(r.date); });
    Array.prototype.forEach.call(m.querySelectorAll('.mo'), function (e, i) {
      var r = ser[i], k = S.mode === 'B' ? (r.vals[S.item] ? W.classOf(W.item[S.item], r.vals[S.item].v, r.water) : 0) : W.judge(r).cls, on = i === S.i; e.classList.toggle('on', on); e.firstChild.style.height = 5 + k * 6 + 'px'; e.style.setProperty('--k', COL[k] || '#889');
      var t = brief(r.date); if (G.m && n > 8) t = t.replace(' 月', ''); var near = S.i !== 'avg' && !on && Math.abs(i - S.i) < m._st; var lab = on || (i % m._st === 0 && !near) ? t : '';
      if (years && m._st > 1) { var y = r.date.slice(0, 4), nx = i === 0 || ser[i - 1].date.slice(0, 4) !== y; lab = on ? y.slice(2) + '.' + +r.date.slice(5, 7) : nx && (S.i === 'avg' || Math.abs(i - S.i) >= m._st + 1) ? y : ''; } e.lastChild.textContent = lab; });
    var c = m.firstChild; c.style.opacity = S.i === 'avg' ? 0 : 1; if (S.i !== 'avg') c.style.transform = 'translateX(' + (timeX(S.i, n) - G.tl) + 'px)';
    m.setAttribute('aria-valuemin', 1); m.setAttribute('aria-valuemax', n); m.setAttribute('aria-valuenow', S.i === 'avg' ? n : S.i + 1); m.setAttribute('aria-valuetext', when(cur));
    $('avg').hidden = n < 2; $('avg').setAttribute('aria-pressed', String(S.i === 'avg')); $('play').hidden = n < 2;
  }

  /* ---- 每一帧 ---- */
  var last = 0, slow = 0, fast = 0, seen = true, t0 = 0;
  function spring(o, k, tk, vk, w, z, dt) { var a = w * w * (o[tk] - o[k]) - 2 * z * w * o[vk]; o[vk] += a * dt; o[k] += o[vk] * dt; }
  function ease(a, b, k, dt) { return a + (b - a) * (1 - Math.exp(-k * dt)); }
  function frame(ts) {
    requestAnimationFrame(frame); if (!seen || document.hidden) { last = 0; return; }
    var raw = last ? (ts - last) / 1000 : .016, dt = Math.min(.04, raw), calm = calmQ.matches; last = ts; if (!calm) clock += dt; var kk = calm ? 1e3 : 1;
    /* 掉帧就降一点背景的精细度 */
    if (scene && clock > 2.5) { if (raw < .25) slow = slow * .985 + (raw > .026 ? .015 : 0); if (slow > .55 && Q > .5) { slow = 0; Q = Math.max(.5, Q * .82); scene.quality(Q); } }
    var tgt = J.cls ? deepOf(J, cur.water) : 1, p1; score = score === null ? tgt : ease(score, tgt, 1.9 * kk, dt); p1 = pal(score);
    /* 湖库里总磷偏高时水偏绿 */
    var tp = cur.water === 'lake' && rowOf(J, 'tp'), al = tp ? clamp((depth(tp.it, tp.v, 'lake', tp.cls) - 1.2) / 3, 0, .75) : 0; S.al = ease(S.al || 0, al, 1.9 * kk, dt); p1.b = p1.b.map(function (v, i) { return v + ([.17, .46, .17][i] - v) * S.al; });
    var sk = skyFor(cur); sky = sky ? sky.map(function (c, a) { return c.map(function (v, b) { return ease(v, sk[a][b], 1.6 * kk, dt); }); }) : sk;
    if (scene) { scene.calm(calm); scene.waves(clock, dt); }
    var L = [], pts = [], sf = function (x) { return scene ? scene.surf(clamp(x, 0, G.w)) : 0; };
    Object.keys(discs).forEach(function (k) {
      var d = discs[k], w = d.w; if (d.wait > 0) { d.wait -= dt; }
      var live = d.wait <= 0, sy = G.yw + sf(d.x);
      if (live && !d.out) { d.fs = ease(d.fs, 1, 9 * kk, dt); d.r = ease(d.r, d.tr, 8 * kk, dt); }
      if (calm) { d.x = d.tx; d.y = d.ty; } else if (live) { if (d.out) { d.ty = sy + 2; } var st = Math.max(1, Math.ceil(dt / .012)); for (var q = 0; q < st; q++) { spring(d, 'x', 'tx', 'vx', 7, .95, dt / st); spring(d, 'y', 'ty', 'vy', d.out ? 8 : 5.6, d.out ? 1 : .74, dt / st); } }
      if (!d.wet && d.y > sy + 12) { d.wet = 1; scene && scene.poke(d.x, 1.5); }
      if (d.out && (d.y < sy + 16 || calm)) { if (d.wet) { d.wet = 0; scene && scene.poke(d.x, -1.1); } d.r = ease(d.r, 0, 14 * kk, dt); d.fs = ease(d.fs, 0, 11 * kk, dt); if (d.fs < .04) { d.el.remove(); delete discs[k]; return; } }
      if (d.y < sy) d.y = sy;
      d.rot += dt * (.16 + Math.min(3, Math.abs(d.vy) * .012)); var dim = S.mode === 'A' && (S.item || w.solo) && !w.on && !d.hov, hot = w.on && !d.out ? 1 : d.hov ? .5 : 0; d.hot = ease(d.hot, hot, 5 * kk, dt);
      var fog = clamp(1 - .32 * (1 - p1.clr) * ((d.y - G.yw) / (G.b - G.yw)), .55, 1); d.vis = ease(d.vis, (dim ? .5 : 1) * fog, 6 * kk, dt);
      for (var c = 0; c < 3; c++) d.col[c] = ease(d.col[c], RGB[w.cls][c], 4 * kk, dt);
      var sway = calm ? 0 : Math.sin(clock * .7 + d.x * .012) * 3.2 * (d.y - sy) / 300; d.bend = ease(d.bend, clamp(-d.vx * .10, -26, 26) + sway * 1.4, 6, dt); var X = d.x + sway;
      L.push({ x: X, y: d.y, r: d.r, rot: d.rot, fx: d.x, fy: sy, fs: d.fs * (d.dense ? .8 : 1.05), vis: d.vis, hot: d.hot, bend: d.bend, line: (dim ? .35 : .72) * d.fs, col: d.col });
      if (Math.abs(d.y - d.ty) < 46) d.there = 1; var arr = d.there && !d.out && live ? 1 : 0; d.op = ease(d.op, arr, (arr ? 6 : 12) * kk, dt); d.el.style.transform = 'translate(' + X.toFixed(1) + 'px,' + d.y.toFixed(1) + 'px)'; d.el.style.opacity = d.op.toFixed(3); d.el.style.visibility = d.op < .02 ? 'hidden' : '';
      /* 数字滚过去 */
      var b = d.el.firstChild.firstChild, tx = w.val; if (w.v !== null && d.sv !== null && Math.abs(d.sv - w.v) > Math.abs(w.v) * .004 + 1e-9 && !calm) { d.sv = ease(d.sv, w.v, 7, dt); var dp = (String(w.val).split('.')[1] || '').length; tx = d.sv.toFixed(dp); } else d.sv = w.v; if (b.textContent !== tx) b.textContent = tx;
      if (S.mode === 'B' && !d.out && k[0] === 'd') pts.push([+k.slice(2), X, d.y, d.r]);
    });
    /* 连线 */
    var cp = $('curve').firstChild; S.cv = ease(S.cv || 0, S.mode === 'B' && pts.length > 1 ? 1 : 0, (S.mode === 'B' ? 3 : 14) * kk, dt); pts.sort(function (a, b) { return a[0] - b[0]; }); if (pts.length) cp.setAttribute('d', pts.slice(1).map(function (p, i) { /* 连线到瓶边就断开 */ var o = pts[i], dx = p[1] - o[1], dy = p[2] - o[2], n = Math.hypot(dx, dy) || 1, g = o[3] + p[3] + 8 < n * .8 ? 4 : -99, a = Math.max(0, o[3] + g) / n, b = Math.max(0, p[3] + g) / n; return 'M' + (o[1] + dx * a).toFixed(1) + ' ' + (o[2] + dy * a).toFixed(1) + 'L' + (p[1] - dx * b).toFixed(1) + ' ' + (p[2] - dy * b).toFixed(1); }).join('')); cp.style.opacity = (S.cv * .9).toFixed(3);
    /* 数字和判定线 */
    var k = numCls() || 1, has = numCls() ? 1 : 0, dp = has ? numDeep() : 0, h = G.nh, a = 5.5 * kk;
    for (var i = 0; i < 15; i++) N.b[i] = ease(N.b[i], NUM[k][i], a, dt); N.off = ease(N.off, WID[k] + (k === 6 ? .60 : 0), a, dt);
    var bl = $('verdict'), vh = $('vt').offsetHeight, wide = !G.m, left = wide ? bl.offsetLeft : 16, tot = h + 18 + vh, ty = wide ? G.t + 4 + clamp(dp / 6, 0, 1) * Math.max(0, G.b + 14 - G.t - tot) : G.b + 14;
    if (!N.set) { N.y = ty; N.set = 1; } N.y = ease(N.y, ty, 3.2 * kk, dt); N.a = ease(N.a, has * (clock > 1 || calm ? 1 : 0), 2.4 * kk, dt); if (!wide) N.y = ty;
    var nw = wide ? h : h * .82; if (wide) { bl.style.transform = 'translateY(' + N.y.toFixed(1) + 'px)'; $('vt').style.top = (h + 18) + 'px'; $('vt').style.left = '0'; } else { bl.style.transform = 'translateY(' + N.y.toFixed(1) + 'px)'; $('vt').style.top = '0'; $('vt').style.left = '128px'; }
    var lz = $('lie'); lz.style.fontSize = nw * .52 + 'px'; lz.style.top = nw * .46 + 'px'; lz.style.left = '0'; lz.style.opacity = k === 6 && has ? 1 : 0;
    jl.y = jl.set ? ease(jl.y, yOf(dp), 5 * kk, dt) : (jl.set = 1, yOf(0)); var jx = wide ? left - 22 : G.w; var jd = $('judge'); jd.style.width = (jx - jd.offsetLeft) + 'px'; jd.style.transform = 'translateY(' + jl.y.toFixed(1) + 'px)'; jd.style.opacity = (N.a * .8).toFixed(2);
    if (scene) scene.draw({ yw: G.yw, t: clock + 40, pal: p1, sky: sky, score: score, discs: L, num: { x: left + N.off * nw, y: N.y, h: nw, b: N.b, a: N.a } }, calm ? .016 : dt);
  }
  var Q = 1;

  /* ---- 操作 ---- */
  var timer = null, intro = null;
  function stop() { clearTimeout(intro); if (!timer) return; clearInterval(timer); timer = null; $('play').classList.remove('on'); $('play').setAttribute('aria-label', '从头播放'); }
  function play(end, ms) { var n = ser.length; if (S.i === 'avg' || S.i >= n - 1) S.i = 0; else if (S.i) S.i++; render(); $('play').classList.add('on'); $('play').setAttribute('aria-label', '暂停'); timer = setInterval(function () { if (S.i >= (end || ser.length - 1)) return stop(); S.i++; render(); }, ms || 1350); }
  $('play').onclick = function () { timer ? stop() : play(); };
  $('avg').onclick = function () { stop(); if (S.i === 'avg') S.i = S.li || 0; else { S.li = S.i; if (S.mode === 'B') { S.i = 'avg'; go('A'); return; } S.i = 'avg'; } render(); };
  $('more').onclick = function () { S.all = !S.all; render(); };
  $('modes').onclick = function (e) { var m = e.target.dataset.m; if (m) { stop(); go(m); } };
  (function () {
    var m = $('months'), down = false;
    function at(e) { var x = e.clientX - m.getBoundingClientRect().left + G.tl, n = ser.length, b = 0, bd = 1e9; for (var i = 0; i < n; i++) { var d = Math.abs(timeX(i, n) - x); if (d < bd) { bd = d; b = i; } } if (b !== S.i) { S.i = b; render(); } }
    m.addEventListener('pointerdown', function (e) { stop(); down = true; m.setPointerCapture(e.pointerId); at(e); }); m.addEventListener('pointermove', function (e) { if (down) at(e); });
    ['pointerup', 'pointercancel'].forEach(function (t) { m.addEventListener(t, function () { down = false; }); });
    m.addEventListener('keydown', function (e) { var d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key], b = S.i === 'avg' ? ser.length - 1 : S.i, v = e.key === 'Home' ? 0 : e.key === 'End' ? ser.length - 1 : d ? clamp(b + d, 0, ser.length - 1) : null; if (v === null) return; e.preventDefault(); stop(); S.i = v; render(); });
    var lx = null; stage.addEventListener('pointermove', function (e) { var r = stage.getBoundingClientRect(), y = e.clientY - r.top, x = e.clientX - r.left; if (scene && Math.abs(y - G.yw) < 60 && lx !== null) scene.poke(x, clamp((x - lx) * .035, -.8, .8)); lx = x; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('panel').open && S.mode === 'A' && S.item) { S.item = null; render(); } });
  })();

  /* ---- 数据进出 ---- */
  function save() { try { S.demo ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, JSON.stringify({ recs: S.recs, site: S.site })); } catch (e) { /* 存不下就只留在这一页 */ } }
  function sampleRecs() { return W.toRecords(W.SAMPLE).recs; }
  function setData(recs, demo, site) { stop(); clearTimeout(intro); S.recs = recs; S.demo = !!demo; S.site = site || ''; S.item = null; S.mode = 'A'; S.all = false; var n = 0; S.i = 0; compute(); n = ser.length; S.i = demo ? Math.min(7, n - 1) : n - 1; bar(); measure(); $('months')._s = ''; render(); }
  function toast(t, undo) { var e = $('toast'), b = e.querySelector('button'); e.firstChild.textContent = t; b.hidden = !undo; b.onclick = function () { e.classList.remove('on'); undo(); }; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { e.classList.remove('on'); }, 9000); }
  function download(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 20000); }
  function report() { W.drawSheet($('sheet'), { ser: ser, cur: cur, J: J, site: S.site, when: when(cur), demo: S.demo, i: S.i, sites: sites().map(function (s) { return { name: s, ser: series(s) }; }) }, W.sheetTools, Math.min(2, (devicePixelRatio || 1)) * 1.15); }
  W.sheetTools = { num: num, show: show, brief: brief, nice: nice, depth: depth, COL: COL, clamp: clamp };
  function fname(x) { return (S.site + '_' + when(cur) + '_' + x).replace(/[\\/:*?"<>|\s]+/g, ''); }
  $('pdf').onclick = function () { var c = document.createElement('canvas'); report(); W.drawSheet(c, W.lastSheet, W.sheetTools, 3); W.canvasPdf(c).then(function (b) { download(b, fname('水质小结.pdf')); toast('PDF 已存到「下载」文件夹'); }); };
  $('xls').onclick = function () { download(W.resultXlsx(sites().map(function (s) { return { name: s, ser: series(s) }; }), W.sheetTools), '水质判定结果.xlsx'); toast('Excel 已存到「下载」文件夹'); };
  (function () { var h = '<table><thead><tr><th>指标</th><th>Ⅰ类</th><th>Ⅱ类</th><th>Ⅲ类</th><th>Ⅳ类</th><th>Ⅴ类</th></tr></thead><tbody>'; function row(n, L, u) { return '<tr><th>' + n + '</th>' + L.map(function (v) { return '<td>' + v + '</td>'; }).join('') + '</tr>'; } W.ITEMS.forEach(function (it) { var u = it.unit ? '（' + it.unit + '）' : ''; if (it.kind === 'range') h += '<tr><th>' + it.name + '</th><td colspan="5">6～9</td></tr>'; else { h += row(it.name + (it.lake ? '，河流' : it.lakeOnly ? '，湖库' : '') + u, it.lim.map(function (v) { return (it.kind === 'min' ? '≥ ' : '≤ ') + num(v); })); if (it.lake) h += row(it.name + '，湖库' + u, it.lake.map(function (v) { return '≤ ' + num(v); })); } }); $('lims').innerHTML = h + '</tbody></table>'; })();

  /* ---- 开场 ---- */
  try { scene = W.Scene($('gl')); } catch (e) { console.error(e); scene = null; }
  if (!scene) document.body.classList.add('nogl');
  var st = null; try { st = JSON.parse(localStorage.getItem(KEY)); } catch (e) { st = null; }
  if (st && st.recs && st.recs.length) { S.recs = st.recs; S.demo = false; S.site = st.site; S.i = 1e6; } else { S.recs = sampleRecs(); S.i = 0; }
  G.m = stage.clientWidth <= 820; compute(); bar(); measure(); render(true); requestAnimationFrame(frame);
  /* 第一次打开：从 1 月的清水一路走到最差的 8 月，动一下就停 */
  if (S.demo && !calmQ.matches) { intro = setTimeout(function () { intro = null; if (S.i === 0 && S.mode === 'A' && !S.item && !$('panel').open) play(7, 1500); }, 4600); ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(function (t) { addEventListener(t, function () { clearTimeout(intro); }, { once: true, capture: true }); }); }
  if (document.fonts) document.fonts.load('600 16px "WQ Serif"', '水').then(function () { report(); });
  var rz; new ResizeObserver(function () { clearTimeout(rz); rz = setTimeout(function () { if (stage.clientWidth === G.w && stage.clientHeight === G.h) return; measure(); $('months')._s = ''; render(); }, 60); }).observe(stage);
  new ResizeObserver(function () { ground(); }).observe(document.querySelector('main'));
  new IntersectionObserver(function (e) { seen = e[0].isIntersecting; }).observe(stage);
  W.app = { S: S, setData: setData, sampleRecs: sampleRecs, toast: toast, download: download, stop: stop, G: function () { return G; }, discs: discs, num: num, info: function () { return { q: Q, slow: slow, score: score, n: L_(discs) }; } };
  function L_(o) { return Object.keys(o).length; }
})();
