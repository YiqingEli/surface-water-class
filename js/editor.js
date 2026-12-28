/* 填数据：上传、粘贴、手填都落到同一张表里，改好再判定 */
(function () {
  var W = WQ, A = W.app, $ = function (i) { return document.getElementById(i); }, P = $('panel'), cols = [], rows = [], MAX = 240;
  function el(t, x) { var e = document.createElement(t); if (x !== undefined) e.textContent = x; return e; }
  function blank(site, water) { return { site: site || '', date: '', water: water || 'river', v: {} }; }
  function common() { return W.ITEMS.filter(function (i) { return i.common; }).map(function (i) { return i.id; }); }
  function load(recs) { cols = W.ITEMS.filter(function (it) { return recs.some(function (r) { return r.vals[it.id]; }); }).map(function (i) { return i.id; }); rows = recs.map(function (r) { var o = { site: r.site, date: r.date, water: r.water, v: {} }; cols.forEach(function (c) { if (r.vals[c]) o.v[c] = r.vals[c].raw; }); return o; }); draw(); }
  function say(h) { $('res').innerHTML = ''; [].concat(h).forEach(function (x) { var e = el(x.bad ? 'em' : 'span', x.t || x); $('res').appendChild(e); $('res').appendChild(document.createTextNode(' ')); }); }
  function bad(c, x) { if (!x || !String(x).trim()) return false; var v = W.readCell(x); return !!(v && (v.err !== undefined || (c === 'ph' && v.v > 14))); }
  function draw() {
    var t = $('grid'); t.innerHTML = ''; var hr = el('tr'); ['断面', '日期', '水体'].forEach(function (x) { hr.appendChild(el('th', x)); });
    cols.forEach(function (c) { var h = el('th', W.item[c].name), b = el('button', '×'); b.type = 'button'; b.setAttribute('aria-label', '去掉' + W.item[c].name + '这一列'); b.onclick = function () { var kc = cols.slice(), i = cols.indexOf(c); cols.splice(i, 1); draw(); A.toast('去掉了「' + W.item[c].name + '」这一列', function () { cols = kc; draw(); }); }; h.appendChild(b); hr.appendChild(h); }); hr.appendChild(el('th', '')); var th = el('thead'); th.appendChild(hr); t.appendChild(th);
    var tb = el('tbody'); rows.slice(0, MAX).forEach(function (r, i) {
      var tr = el('tr'); function cell(get, set, lab, chk) { var td = el('td'), e = el('input'); e.value = get() || ''; e.setAttribute('aria-label', '第 ' + (i + 1) + ' 行 ' + lab); if (chk) { e.inputMode = 'decimal'; if (bad(chk, e.value)) e.setAttribute('aria-invalid', 'true'); } e.oninput = function () { set(e.value); if (chk) e.setAttribute('aria-invalid', String(bad(chk, e.value))); }; td.appendChild(e); tr.appendChild(td); return td; }
      cell(function () { return r.site; }, function (v) { r.site = v; }, '断面').className = 'w'; var dt = cell(function () { return r.date; }, function (v) { r.date = v; }, '日期'); if (!i) dt.firstChild.placeholder = '2026-01';
      var td = el('td'), s = el('select'); s.add(new Option('河流', 'river')); s.add(new Option('湖库', 'lake')); s.value = r.water; s.setAttribute('aria-label', '第 ' + (i + 1) + ' 行 水体'); s.onchange = function () { rows.forEach(function (q) { if (q === r || (r.site && q.site === r.site)) q.water = s.value; }); draw(); }; td.appendChild(s); tr.appendChild(td);
      cols.forEach(function (c) { cell(function () { return r.v[c]; }, function (v) { r.v[c] = v; }, W.item[c].name, c); });
      td = el('td'); var b = el('button', '×'); b.type = 'button'; b.className = 'del'; b.setAttribute('aria-label', '删掉第 ' + (i + 1) + ' 行'); b.onclick = function () { var k = rows.slice(); rows.splice(i, 1); if (!rows.length) rows = [blank()]; draw(); A.toast('删掉了一行', function () { rows = k; draw(); }); }; td.appendChild(b); tr.appendChild(td); tb.appendChild(tr);
    }); t.appendChild(tb); if (rows.length > MAX) { var x = el('tr'), y = el('td', '后面还有 ' + (rows.length - MAX) + ' 行，没有列出来，判定时一样算。'); y.colSpan = cols.length + 4; y.style.padding = '10px'; x.appendChild(y); tb.appendChild(x); }
    var a = $('addc'); a.innerHTML = ''; a.add(new Option('加一列指标', '')); W.ITEMS.forEach(function (it) { if (cols.indexOf(it.id) < 0) a.add(new Option(it.name + (it.unit ? '（' + it.unit + '）' : ''), it.id)); });
  }
  function take(grid, from) {
    var r = W.toRecords(grid); if (r.error) { say([{ bad: 1, t: r.error }].concat(r.bad && r.bad.length ? [{ bad: 1, t: r.bad.slice(0, 3).join('；') }] : [])); return false; }
    var n = {}; r.recs.forEach(function (x) { n[x.site] = 1; }); load(r.recs);
    var m = [from + '读到 ' + Object.keys(n).length + ' 个断面、' + r.recs.length + ' 行。']; if (r.unknown.length) m.push('没用上的列：' + r.unknown.slice(0, 6).join('、') + (r.unknown.length > 6 ? ' 等' : '') + '。'); if (r.bad.length) m.push({ bad: 1, t: r.bad.length + ' 格读不懂，先空着：' + r.bad.slice(0, 3).join('；') + '。' }); if (!grid.some(function (q) { return q.some(function (h) { return /湖|库|河|水体/.test(String(h || '')); }); })) m.push('表里没写水体，先都按河流算，可以在表里改。'); say(m); return true;
  }
  async function file(f) {
    if (!f) return; try {
      if (/\.xlsx$/i.test(f.name)) { var sh = await W.readXlsx(await f.arrayBuffer()); if (sh.some(function (s) { return s.name === '断面结果'; }) && sh.some(function (s) { return s.name === '逐项结果'; })) return say({ bad: 1, t: '「' + f.name + '」是这个工具导出的结果，不是监测数据。请选原来的监测表。' }); var ok = sh.find(function (s) { return !W.toRecords(s.grid).error; }) || sh[0]; take(ok.grid, '「' + f.name + '」' + (sh.length > 1 ? '的「' + ok.name + '」表' : '')); }
      else if (/\.xls$/i.test(f.name)) say({ bad: 1, t: '这是旧版 .xls，请在 Excel 里另存为 .xlsx 再选。' });
      else { var b = await f.arrayBuffer(), t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { t = new TextDecoder('gb18030').decode(b); } take(W.parseText(t), '「' + f.name + '」'); }
    } catch (e) { console.error(e); say({ bad: 1, t: '「' + f.name + '」打不开，可能不是正常的 Excel 文件。' }); }
  }
  $('open').onclick = function () { A.stop(); if (A.S.demo) { cols = common(); rows = [blank(), blank(), blank()]; draw(); say('填几行就能判；空着的格子当没测。'); } else { load(A.S.recs); say('这是现在用的数据，可以直接改。'); } $('txt').value = ''; P.showModal(); document.body.style.overflow = 'hidden'; };
  function shut() { P.close(); } P.addEventListener('close', function () { document.body.style.overflow = ''; }); $('close').onclick = shut; P.addEventListener('pointerdown', function (e) { if (e.target === P) { var r = P.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) shut(); } });
  $('txt').addEventListener('input', function () { clearTimeout(this._t); var v = this.value, s = this; if (v.trim()) this._t = setTimeout(function () { if (take(W.parseText(v), '')) s.value = ''; }, 250); });
  $('file').onchange = function () { file(this.files[0]); this.value = ''; };
  var dr = $('drop'); ['dragenter', 'dragover'].forEach(function (t) { P.addEventListener(t, function (e) { e.preventDefault(); dr.classList.add('over'); }); }); P.addEventListener('dragleave', function (e) { if (!e.relatedTarget || !P.contains(e.relatedTarget)) dr.classList.remove('over'); }); P.addEventListener('drop', function (e) { e.preventDefault(); dr.classList.remove('over'); file(e.dataTransfer.files[0]); });
  document.addEventListener('dragover', function (e) { e.preventDefault(); }); document.addEventListener('drop', function (e) { e.preventDefault(); if (!P.open && e.dataTransfer.files[0]) { var f = e.dataTransfer.files[0]; $('open').click(); file(f); } });
  $('addr').onclick = function () { var l = rows[rows.length - 1]; rows.push(blank(l && l.site, l && l.water)); draw(); var w = $('gwrap'); w.scrollTop = w.scrollHeight; var r = $('grid').querySelectorAll('tbody tr'); r[Math.min(rows.length, MAX) - 1].querySelectorAll('input')[1].focus(); };
  $('addc').onchange = function () { if (!this.value) return; cols.push(this.value); draw(); var w = $('gwrap'); w.scrollLeft = w.scrollWidth; };
  $('demo').onclick = function () { load(A.sampleRecs()); say('放入了编出来的示例数据，不是真实监测结果。'); };
  function head() { return ['断面', '日期', '水体'].concat(cols.map(function (c) { return W.item[c].name; })); }
  $('tpl').onclick = function () { var h = ['断面', '日期', '水体'].concat(W.ITEMS.map(function (i) { return i.name + (i.unit ? '(' + i.unit + ')' : ''); })); A.download(W.writeXlsx([{ name: '监测数据', widths: h.map(function (x, i) { return i ? Math.max(10, x.length * 1.9) : 20; }), rows: [h.map(function (v) { return { v: v, s: 1 }; }), ['某某断面', '2026-01', '河流']] }]), '水质监测数据_空表.xlsx'); };
  $('go').onclick = function () {
    var g = [head()].concat(rows.map(function (r) { return [r.site, r.date, r.water === 'lake' ? '湖库' : '河流'].concat(cols.map(function (c) { return r.v[c]; })); })), r = W.toRecords(g); if (r.error) return say({ bad: 1, t: '表里还没有能判的数据，至少填一行里的一项指标。' }); if (r.bad.length) { var b = $('grid').querySelector('[aria-invalid=true]'); say({ bad: 1, t: '有 ' + r.bad.length + ' 格读不懂：' + r.bad.slice(0, 3).join('；') + '。改好或清空再判定。' }); if (b) b.focus(); return; }
    var S = A.S, old = S.recs, od = S.demo, os = S.site, isDemo = JSON.stringify(r.recs) === JSON.stringify(A.sampleRecs()); shut(); scrollTo({ top: 0, behavior: 'smooth' }); A.setData(r.recs, isDemo); A.toast(isDemo ? '换回示例数据了' : '已经按你的数据判定', function () { A.setData(old, od, os); });
  };
})();
