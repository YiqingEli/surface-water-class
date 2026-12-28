/* 判定算法：单因子评价、超标倍数、主要污染指标、时段平均、秩相关趋势 */
(function (g) {
  var W = g.WQ;
  function limits(it, water) { return water === 'lake' && it.lake ? it.lake : it.lim; }

  /* 把一格文字读成数。返回 {v, nd, raw} 或 {err} 或 null（空格子）
   * 低于检出限（<0.01、0.01L、ND0.01）按检出限的一半参加评价 */
  function readCell(x) {
    if (x === null || x === undefined) return null;
    if (typeof x === 'number') return isFinite(x) && x >= 0 ? { v: x, raw: String(x) } : { err: String(x) };
    var s = String(x).trim().replace(/[０-９．]/g, function (c) { return c === '．' ? '.' : String.fromCharCode(c.charCodeAt(0) - 65248); }).replace(/＜/g, '<').replace(/，/g, ',');
    if (!s || /^(-+|—+|\/|无|未测|未监测|na|n\/a)$/i.test(s)) return null;
    if (/^(未检出|nd)$/i.test(s)) return { v: 0, nd: 1, raw: s };
    var num = '(\\d+(?:\\.\\d+)?(?:e[-+]?\\d+)?)', m;
    if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
    if ((m = s.match(new RegExp('^(?:<|nd|未检出)\\s*' + num + '$', 'i'))) || (m = s.match(new RegExp('^' + num + '\\s*(?:l|nd)$', 'i')))) return { v: +m[1] / 2, nd: 1, raw: s };
    if ((m = s.match(new RegExp('^' + num + '$', 'i')))) return { v: +m[1], raw: s };
    if ((m = s.match(/^(\d+(?:\.\d+)?)\s*[×x*]\s*10\^?(-?\d+)$/i))) return { v: +m[1] * Math.pow(10, +m[2]), raw: s };
    return { err: s };
  }

  /* 单项类别 1~6；限值相同的按最优的那类算 */
  function classOf(it, v, water) {
    if (it.lakeOnly && water !== 'lake') return 0;
    if (it.kind === 'range') return v >= it.lim[0] && v <= it.lim[1] ? 1 : 6;
    var L = limits(it, water);
    for (var i = 0; i < 5; i++) if (it.kind === 'min' ? v >= L[i] : v <= L[i]) return i + 1;
    return 6;
  }
  /* 超标倍数 =（实测 − III 类限值）÷ III 类限值；pH、溶解氧不算 */
  function times(it, v, water) {
    if (it.kind !== 'max') return null;
    var L = limits(it, water)[2];
    return v > L ? (v - L) / L : null;
  }
  function fmtTimes(t) { if (t === null) return ''; var a = t.toFixed(1); return a === '0.0' ? String(+t.toPrecision(1)) : a; }

  function judge(rec) {
    var rows = [], solo = [];
    W.ITEMS.forEach(function (it) {
      var c = rec.vals[it.id]; if (!c || c.err) return;
      var k = classOf(it, c.v, rec.water);
      var r = { it: it, v: c.v, nd: c.nd, raw: c.raw, cls: k, over: k > 3, times: times(it, c.v, rec.water) };
      (it.solo ? solo : rows).push(r);
    });
    var cls = rows.reduce(function (m, r) { return Math.max(m, r.cls); }, 0);
    var over = rows.filter(function (r) { return r.over; });
    return { rec: rec, cls: cls, rows: rows, solo: solo, over: over,
      key: rows.filter(function (r) { return r.cls === cls && cls > 0; }), main: mainOf(over), n: rows.length };
  }

  /* 主要污染指标：类别差的在前，同类别比超标倍数，取前 3；
   * 倍数并列的都列出；超标多于 3 项时不列溶解氧；氰化物和汞、铅、镉、六价铬超标的全部列出 */
  function mainOf(over) {
    var tox = over.filter(function (r) { return r.it.toxic; });
    var a = over.filter(function (r) { return !(over.length > 3 && r.it.id === 'do'); })
      .sort(function (x, y) { return y.cls - x.cls || (y.times === null ? -1 : y.times) - (x.times === null ? -1 : x.times); });
    var top = a.slice(0, 3);
    if (a.length > 3) { var e = a[2]; a.slice(3).forEach(function (r) { if (r.cls === e.cls && r.times === e.times) top.push(r); }); }
    tox.forEach(function (r) { if (top.indexOf(r) < 0) top.push(r); });
    return top;
  }

  /* 时段平均：各项取算术平均；pH 先换成氢离子浓度平均再换回来 */
  function average(recs) {
    var vals = {};
    W.ITEMS.forEach(function (it) {
      var a = recs.map(function (r) { return r.vals[it.id]; }).filter(function (c) { return c && !c.err; });
      if (!a.length) return;
      var m = a.reduce(function (s, c) { return s + (it.id === 'ph' ? Math.pow(10, -c.v) : c.v); }, 0) / a.length;
      if (it.id === 'ph') m = -Math.log10(m);
      m = +m.toPrecision(10);
      vals[it.id] = { v: m, raw: String(+m.toPrecision(3)), n: a.length };
    });
    return { site: recs[0].site, water: recs[0].water, date: '平均', avg: recs.length, vals: vals };
  }

  /* 秩相关系数临界值（单侧 0.05）；表里没有的 N 用小一档的，更严 */
  var WP = [[5, .9], [6, .829], [7, .714], [8, .643], [9, .6], [10, .564], [12, .506], [14, .456], [16, .425], [18, .399], [20, .377], [22, .359], [24, .343], [26, .329], [28, .317], [30, .306]];
  function trend(it, vals) {
    var n = vals.length; if (n < 5) return { n: n, dir: null };
    var s = vals.slice().sort(function (a, b) { return a - b; });
    var d2 = vals.reduce(function (t, v, i) { var r = (s.indexOf(v) + s.lastIndexOf(v)) / 2 + 1; return t + Math.pow(r - (i + 1), 2); }, 0);
    var rs = 1 - 6 * d2 / (n * n * n - n), wp = WP[0][1];
    if (s[0] === s[n - 1]) rs = 0;
    WP.forEach(function (w) { if (n >= w[0]) wp = w[1]; });
    var dir = Math.abs(rs) > wp + 1e-9 ? (rs > 0 ? 1 : -1) : 0;
    var good = it.kind === 'range' || !dir ? 0 : (it.kind === 'min' ? dir : -dir);
    return { n: n, rs: rs, wp: wp, dir: dir, good: good };
  }
  Object.assign(W, { limits: limits, readCell: readCell, classOf: classOf, judge: judge, average: average, trend: trend, fmtTimes: fmtTimes });
})(typeof window === 'undefined' ? globalThis : window);
