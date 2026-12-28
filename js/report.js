/* 导出：一页小结（画在 canvas 上，屏幕看到的和 PDF 是同一张）、Excel 结果表 */
(function (g) {
  var W = g.WQ, F = '"WQ Serif","Songti SC","SimSun",serif', PW = 595, PH = 842;
  function drawSheet(cv, D, T, k) {
    W.lastSheet = D; cv.width = Math.round(PW * k); cv.height = Math.round(PH * k); var c = cv.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = '#fff'; c.fillRect(0, 0, PW, PH);
    var INK = '#0c2530', G = '#4c636c', J = D.J, X = 42, R = PW - 42, water = D.cur.water;
    function t(s, x, y, z, w, col, al) { c.font = (w || 400) + ' ' + (z || 9) + 'px ' + F; c.fillStyle = col || INK; c.textAlign = al || 'left'; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); return c.measureText(s).width; }
    function fit(s, max, z, w) { c.font = (w || 400) + ' ' + z + 'px ' + F; if (c.measureText(s).width <= max) return s; while (s && c.measureText(s + '…').width > max) s = s.slice(0, -1); return s + '…'; }
    function wrap(s, x, y, max, z, lh, col, w) { c.font = (w || 400) + ' ' + z + 'px ' + F; var l = '', n = 0; s.match(/[A-Za-z0-9.\-]+|[^]/g).forEach(function (q) { if (c.measureText(l + q).width > max && !/^[，。、；：）》]/.test(q)) { t(l, x, y + n++ * lh, z, w, col); l = ''; } l += q; }); t(l, x, y + n * lh, z, w, col); return y + (n + 1) * lh; }
    function line(y, col) { c.fillStyle = col || '#d5dfe2'; c.fillRect(X, y, R - X, .6); }
    function dark(k) { return ['#999', '#2f86ad', '#1f6fb8', '#25804e', '#8a6a00', '#b2550f', '#bd2c20'][k]; }
    t(fit(D.site, 360, 21, 600), X, 58, 21, 600); t('水质评价小结', R, 58, 12, 700, G, 'right');
    t(D.when + '，' + (water === 'lake' ? '湖库' : '河流') + '，GB 3838-2002，单因子评价法', X, 76, 9.5, 400, G);
    if (D.demo) t('示例数据，非真实监测', R, 76, 9.5, 700, '#bd2c20', 'right');
    /* 结论 */
    var y = 92, hh = 92, C = W.CLASS[J.cls]; c.fillStyle = J.cls ? T.COL[J.cls] : '#ccd'; c.fillRect(X, y + 14, 3, hh - 22);
    var dk = '#0c2530'; if (C) { var w = t(C.n, X + 14, y + 72, 58, 500, dk); t('类', X + 18 + w, y + 72, 20, 500, dk); t(C.s, X + 18 + w, y + 44, 12, 600, dk); }
    var key = J.key.map(function (r) { return r.it.name; }), s1 = !C ? '这一期没有能定类的指标。' : J.cls <= 2 && key.length > 3 ? J.n + ' 项指标都在' + C.t + '以内。' : '定类指标：' + key.slice(0, 6).join('、') + (key.length > 6 ? ' 等 ' + key.length + ' 项' : '') + '。';
    var s2 = J.over.length ? '主要污染指标：' + J.main.map(function (r) { return r.it.name + (r.times === null ? '' : '（超标 ' + W.fmtTimes(r.times) + ' 倍）'); }).join('、') + '。' : '没有指标超过Ⅲ类标准。';
    var yy = wrap(s1, X + 192, y + 42, R - X - 206, 11, 16, dk, 600); wrap(s2, X + 192, yy + 4, R - X - 206, 11, 16, dk, 500);
    /* 逐项 */
    y = 210; t('逐项结果', X, y, 12, 600); t('单位 mg/L（pH 无量纲）', R, y, 8.5, 400, G, 'right'); y += 8;
    var rows = J.rows, two = rows.length > 11, cw = two ? (R - X - 22) / 2 : R - X, per = two ? Math.ceil(rows.length / 2) : rows.length, rh = 16.2;
    for (var b = 0; b < (two ? 2 : 1); b++) { var x0 = X + b * (cw + 22), q = two ? [0, .47, .64, .80, 1] : [0, .40, .60, .78, 1]; t('指标', x0, y + 12, 8.5, 400, G); t('实测', x0 + cw * q[2], y + 12, 8.5, 400, G, 'right'); t('类别', x0 + cw * q[3], y + 12, 8.5, 400, G, 'right'); t('超标倍数', x0 + cw, y + 12, 8.5, 400, G, 'right'); c.fillStyle = '#8fa4ab'; c.fillRect(x0, y + 17, cw, .7);
      rows.slice(b * per, (b + 1) * per).forEach(function (r, i) { var Y = y + 17 + (i + 1) * rh - 4.6; if (r.over) { c.fillStyle = T.COL[r.cls] + '55'; c.fillRect(x0 - 3, Y - 11.2, cw + 6, rh - .4); } t(r.it.name, x0, Y, 9.5, r.over ? 700 : 400); t(T.show(r), x0 + cw * q[2], Y, 9.5, r.over ? 700 : 400, INK, 'right'); t(W.CLASS[r.cls].n, x0 + cw * q[3], Y, 9.5, 700, dark(r.cls), 'right'); t(r.times !== null ? W.fmtTimes(r.times) : r.over ? '超标' : '', x0 + cw, Y, 9.5, 700, INK, 'right'); }); }
    y += 17 + per * rh + 14;
    if (J.solo.filter(function (r) { return r.cls; }).length) { t('单独评价：' + J.solo.filter(function (r) { return r.cls; }).map(function (r) { return r.it.name + ' ' + T.show(r) + ' ' + r.it.unit + '，' + W.CLASS[r.cls].t; }).join('；') + '。不参与断面定类。', X, y, 9, 400, G); y += 12; }
    /* 各断面逐期 */
    y += 18; t('各断面逐期类别', X, y, 12, 600); y += 10; var show = D.sites, maxS = 6; var me = show.findIndex(function (s) { return s.name === D.site; }); if (show.length > maxS) { show = show.slice(0, maxS); if (me >= maxS) show[maxS - 1] = D.sites[me]; }
    var dates = []; D.sites.forEach(function (s) { s.ser.forEach(function (r) { if (dates.indexOf(r.date) < 0) dates.push(r.date); }); }); dates.sort(function (a, b) { return a.localeCompare(b, 'zh', { numeric: true }); }); var cut = dates.length > 24 ? dates.slice(-24) : dates, gx = X + 104, gw = (R - gx) / (cut.length + (dates.length > 1 ? 1.5 : 0));
    if (dates.length > 1) t('平均', R - gw / 2, y + 7, 8, 400, G, 'center'); var every = Math.ceil(26 / gw); cut.forEach(function (d, i) { if (i % every === 0) t(T.brief(d), gx + gw * (i + .5), y + 7, 8, 400, G, 'center'); }); y += 12;
    show.forEach(function (s) { t(fit(s.name, 98, 9, s.name === D.site ? 800 : 400), X, y + 11.5, 9, s.name === D.site ? 800 : 400); function cell(x, r) { var k = W.judge(r).cls; if (!k) return; c.fillStyle = T.COL[k]; c.fillRect(x, y, gw + .3, 17.4); if (gw > 15) t(W.CLASS[k].n, x + gw / 2, y + 11.6, k === 6 ? Math.min(8.5, gw / 2.6) : 9, 700, INK, 'center'); }
      cut.forEach(function (d, i) { var r = s.ser.find(function (q) { return q.date === d; }); if (r) cell(gx + gw * i, r); }); if (dates.length > 1) cell(R - gw, W.average(s.ser)); y += 18; });
    if (D.sites.length > maxS || dates.length > 24) { t((D.sites.length > maxS ? '共 ' + D.sites.length + ' 个断面，只列 ' + maxS + ' 个。' : '') + (dates.length > 24 ? '只列最近 24 期，平均按全部期次算。' : '') + '全部结果见 Excel。', X, y + 9, 8.5, 400, G); y += 12; }
    /* 趋势 */
    var its = W.ITEMS.filter(function (it) { return it.common && it.kind !== 'range' && D.ser.filter(function (r) { return r.vals[it.id]; }).length >= 2; });
    if (its.length) { y += 20; t('逐期变化（' + (D.ser.length) + ' 期，本断面）', X, y, 12, 600); y += 8; var tw = (R - X + 18) / 3, sh = Math.max(20, Math.min(50, (PH - 76 - y) / Math.ceil(Math.min(6, its.length) / 3) - 38)), rowH = sh + 34; its.slice(0, 6).forEach(function (it, i) { var vals = D.ser.map(function (r) { return r.vals[it.id]; }).filter(Boolean).map(function (q) { return q.v; }), tr = W.trend(it, vals), bx = X + (i % 3) * tw, by = y + Math.floor(i / 3) * rowH, w = tw - 18, h = sh, L = W.limits(it, water)[2], mx = Math.max.apply(null, vals.concat(L)) * 1.05, mn = Math.min.apply(null, vals.concat(L, it.kind === 'min' ? [] : 0)) * .95;
      t(it.name, bx, by + 12, 9.5, 700); t(tr.dir === null ? '不足 5 期' : tr.dir ? (tr.dir > 0 ? '上升' : '下降') : '无明显升降', bx + w, by + 12, 9.5, 700, tr.good > 0 ? '#25804e' : tr.good < 0 ? '#bd2c20' : G, 'right');
      function py(v) { return by + 18 + h - (v - mn) / (mx - mn || 1) * h; } c.strokeStyle = '#9fb3ba'; c.lineWidth = .7; c.setLineDash([3, 2.4]); c.beginPath(); c.moveTo(bx, py(L)); c.lineTo(bx + w, py(L)); c.stroke(); c.setLineDash([]); c.strokeStyle = '#14506b'; c.lineWidth = 1.4; c.lineJoin = 'round'; c.beginPath(); vals.forEach(function (v, n) { var x = bx + w * n / (vals.length - 1); n ? c.lineTo(x, py(v)) : c.moveTo(x, py(v)); }); c.stroke(); }); y += Math.ceil(Math.min(6, its.length) / 3) * rowH + 4;
      t('虚线是Ⅲ类限值。升降用秩相关系数法判断（单侧 0.05）；逐月数据带季节变化。', X, y, 8.5, 400, G); }
    line(PH - 50); wrap('低于检出限按一半计；数值未先修约。评价方法参照《地表水环境质量评价技术规范（征求意见稿）》（2022）。供学习和初步判断，不代替正式监测报告。', X, PH - 37, R - X, 8, 11.5, G);
    W.sheetEnd = y;
  }
  /* 一张图装进一页 A4 */
  async function canvasPdf(cv) {
    var jpg = new Uint8Array(await (await new Promise(function (r) { cv.toBlob(r, 'image/jpeg', .93); })).arrayBuffer()), e = new TextEncoder(), parts = [], off = [], n = 0;
    function put(x) { var b = typeof x === 'string' ? e.encode(x) : x; parts.push(b); n += b.length; } function obj(i, s) { off[i] = n; put(i + ' 0 obj\n' + s + '\nendobj\n'); }
    var body = 'q 595.28 0 0 841.89 0 0 cm /I Do Q'; put('%PDF-1.4\n'); obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, '<</Type/Pages/Kids[3 0 R]/Count 1>>'); obj(3, '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I 5 0 R>>>>/Contents 4 0 R>>'); obj(4, '<</Length ' + body.length + '>>\nstream\n' + body + '\nendstream');
    off[5] = n; put('5 0 obj\n<</Type/XObject/Subtype/Image/Width ' + cv.width + '/Height ' + cv.height + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + jpg.length + '>>\nstream\n'); put(jpg); put('\nendstream\nendobj\n');
    var x = n; put('xref\n0 6\n0000000000 65535 f \n' + [1, 2, 3, 4, 5].map(function (i) { return String(off[i]).padStart(10, '0') + ' 00000 n \n'; }).join('') + 'trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF'); return new Blob(parts, { type: 'application/pdf' });
  }
  function resultXlsx(sites, T) {
    function h(a) { return a.map(function (v) { return { v: v, s: 1 }; }); } function cl(k) { return k ? { v: W.CLASS[k].t, s: k + 1 } : ''; }
    var A = [h(['断面', '期次', '水体', '类别', '水质状况', '定类指标', '超标项数', '主要污染指标（超标倍数）'])], B = [h(['断面', '期次', '指标', '实测值', '单位', '类别', 'Ⅲ类限值', '超标倍数', '说明'])], C = [h(['断面', '指标', '期数', '秩相关系数', '临界值', '变化', '水质'])];
    sites.forEach(function (s) {
      s.ser.concat(s.ser.length > 1 ? [W.average(s.ser)] : []).forEach(function (r) { var j = W.judge(r), d = r.avg ? r.avg + '期平均' : r.date;
        A.push([s.name, d, r.water === 'lake' ? '湖库' : '河流', cl(j.cls), j.cls ? W.CLASS[j.cls].s : '无法定类', j.key.map(function (q) { return q.it.name; }).join('、'), j.over.length, j.main.map(function (q) { return q.it.name + (q.times === null ? '' : '（' + W.fmtTimes(q.times) + '）'); }).join('、')]);
        j.rows.concat(j.solo).forEach(function (q) { B.push([s.name, d, q.it.name, q.nd ? q.raw : +T.num(q.v), q.it.unit, cl(q.cls), q.it.kind === 'range' ? '6～9' : q.cls ? W.limits(q.it, r.water)[2] : '', q.times === null ? '' : +W.fmtTimes(q.times), !q.cls ? '河流不评价' : (q.it.solo ? '单独评价，不参与定类' : '') + (q.nd ? '低于检出限，按一半计' : '')]); }); });
      W.ITEMS.forEach(function (it) { if (it.lakeOnly && s.ser[0].water !== 'lake') return; var v = s.ser.map(function (r) { return r.vals[it.id]; }).filter(Boolean).map(function (q) { return q.v; }); if (!v.length) return; var t = W.trend(it, v); C.push([s.name, it.name, t.n, t.dir === null ? '' : +t.rs.toFixed(3), t.dir === null ? '' : t.wp, t.dir === null ? '不足 5 期' : t.dir > 0 ? '上升' : t.dir < 0 ? '下降' : '平稳', t.good > 0 ? '变好' : t.good < 0 ? '变差' : '']); });
    });
    return W.writeXlsx([{ name: '断面结果', widths: [20, 12, 8, 9, 11, 34, 10, 48], rows: A }, { name: '逐项结果', widths: [20, 12, 20, 12, 8, 9, 10, 10, 26], rows: B }, { name: '趋势', widths: [20, 20, 8, 12, 9, 12, 8], rows: C }]);
  }
  W.drawSheet = drawSheet; W.canvasPdf = canvasPdf; W.resultXlsx = resultXlsx;
})(window);
