/* 读写表格：粘贴的文字、CSV、xlsx。不用任何外部库 */
(function (g) {
  var W = g.WQ, dec = new TextDecoder('utf-8'), enc = new TextEncoder();
  function key(s) {
    return String(s).toLowerCase().replace(/[₀-₉]/g, function (c) { return c.charCodeAt(0) - 8320; }).replace(/（/g, '(').replace(/）/g, ')')
      .replace(/\((六价|vi)\)/g, '$1').replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/(mg|ug|μg|µg)\/l/g, '').replace(/[\s\-_/⁻⁺⁰-⁹²³,，、:：]/g, '');
  }
  var SITE = ['断面', '断面名称', '点位', '点位名称', '监测断面', '监测点位', '站点', '站点名称', '采样点', '名称', 'site'],
    DATE = ['日期', '时间', '月份', '监测日期', '监测时间', '采样日期', '采样时间', '年月', 'date'], TYPE = ['水体', '水体类型', '类型', '河流湖库', '断面类型'];
  function col(h) {
    var k = key(h); if (!k) return null;
    if (SITE.indexOf(k) >= 0) return { t: 'site' }; if (DATE.indexOf(k) >= 0) return { t: 'date' }; if (TYPE.indexOf(k) >= 0) return { t: 'water' };
    for (var i = 0; i < W.ITEMS.length; i++) if (W.ITEMS[i].alias.indexOf(k) >= 0) return { t: 'item', id: W.ITEMS[i].id, f: /[uμµ]g\/l/i.test(h) ? 0.001 : 1 };
    return null;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function readDate(x) {
    if (x === null || x === undefined || x === '') return '';
    if (typeof x === 'number' || /^\d{5}(\.\d+)?$/.test(x)) { if (+x > 20000 && +x < 80000) { var d = new Date(Math.round((+x - 25569) * 864e5)); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); } }
    var s = String(x).trim(), m;
    if ((m = s.match(/^(\d{4})\s*[-/.年]\s*(\d{1,2})(?:\s*[-/.月]\s*(\d{1,2}))?/))) return m[1] + '-' + pad(+m[2]) + (m[3] ? '-' + pad(+m[3]) : '');
    if ((m = s.match(/^(\d{4})(\d{2})(\d{2})?$/)) && +m[2] <= 12) return m[1] + '-' + m[2] + (m[3] ? '-' + m[3] : '');
    if ((m = s.match(/^(\d{1,2})\s*月$/))) return pad(+m[1]) + '月';
    return s;
  }
  /* 二维数组 → 监测记录。返回 {recs, unknown, bad, error} */
  function toRecords(grid, water) {
    var hi = -1, cols;
    for (var i = 0; i < Math.min(grid.length, 12); i++) {
      cols = grid[i].map(function (h) { return h === null || h === undefined ? null : col(h); });
      if (cols.filter(function (c) { return c && c.t === 'item'; }).length >= 1 && cols.filter(Boolean).length >= 2) { hi = i; break; }
    }
    if (hi < 0) return { error: '没找到表头。第一行要写指标名字，比如「断面、日期、溶解氧、氨氮、总磷」。' };
    var unknown = grid[hi].filter(function (h, i) { return h !== null && h !== undefined && String(h).trim() && !cols[i]; }).map(String), seen = {}, recs = [], bad = [], last = '', no = 0;
    cols.forEach(function (c, i) { if (!c) return; var k = c.t + (c.id || ''); if (seen[k]) { unknown.push(grid[hi][i] + '（重复的列）'); cols[i] = null; } seen[k] = 1; });
    /* 表头下面单独一行写单位的 */
    var body = grid.slice(hi + 1), u = body[0];
    if (u && u.some(function (x) { return /^[（(]?\s*([muμµ]g\/l|无量纲|个\/l)\s*[)）]?$/i.test(String(x === null || x === undefined ? '' : x).trim()); })) {
      u.forEach(function (x, i) { if (cols[i] && cols[i].t === 'item' && /[uμµ]g\/l/i.test(String(x))) cols[i].f = 0.001; }); body.shift(); hi++;
    }
    body.forEach(function (row, ri) {
      var r = { site: '', date: '', water: water || 'river', vals: {} }, n = 0;
      cols.forEach(function (c, i) {
        var x = row[i]; if (!c || x === null || x === undefined || String(x).trim() === '') return;
        if (c.t === 'site') r.site = String(x).trim(); else if (c.t === 'date') r.date = readDate(x);
        else if (c.t === 'water') r.water = /湖|库|lake/i.test(x) ? 'lake' : 'river';
        else { var v = W.readCell(x); if (!v) return; if (v.err !== undefined || (c.id === 'ph' && v.v > 14)) { bad.push('第 ' + (hi + ri + 2) + ' 行「' + W.item[c.id].name + '」：' + x); return; } if (c.f !== 1) { v.v = +(v.v * c.f).toPrecision(10); v.raw = String(v.v); } r.vals[c.id] = v; n++; }
      });
      if (!r.site) r.site = last || '未命名断面'; else last = r.site;
      if (n) { no++; if (!r.date) r.date = '第' + no + '期'; recs.push(r); }
    });
    if (!recs.length) return { error: '表头认出来了，但下面没有能用的数据。', bad: bad };
    /* 同一断面的水体类型以第一条为准，避免一条线里换标准 */
    var wt = {}; recs.forEach(function (r) { if (!wt[r.site]) wt[r.site] = r.water; r.water = wt[r.site]; });
    return { recs: recs, unknown: unknown, bad: bad };
  }
  function parseText(t) {
    t = t.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
    var first = t.split('\n').find(function (l) { return l.trim(); }) || '', sep = first.indexOf('\t') >= 0 ? '\t' : first.indexOf(',') >= 0 ? ',' : first.indexOf('，') >= 0 ? '，' : first.indexOf(';') >= 0 ? ';' : null;
    if (!sep) return t.split('\n').filter(function (l) { return l.trim(); }).map(function (l) { return l.trim().split(/\s+/); });
    var rows = [], row = [], c = '', q = false;
    for (var i = 0; i < t.length; i++) {
      var ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"' && c === '') q = true;
      else if (ch === sep) { row.push(c); c = ''; }
      else if (ch === '\n') { row.push(c); rows.push(row); row = []; c = ''; } else c += ch;
    }
    row.push(c); rows.push(row);
    return rows.filter(function (r) { return r.some(function (x) { return x.trim(); }); });
  }

  /* ---- xlsx：就是一个 zip，里面是 xml ---- */
  async function unzip(buf) {
    var b = new Uint8Array(buf), v = new DataView(buf), e = b.length - 22, out = {};
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('zip');
    var n = v.getUint16(e + 10, true), p = v.getUint32(e + 16, true);
    for (var i = 0; i < n; i++) {
      var m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), o = v.getUint32(p + 42, true);
      var name = dec.decode(b.subarray(p + 46, p + 46 + nl)), st = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true);
      if (/\.(xml|rels)$/.test(name)) {
        var raw = b.subarray(st, st + cs);
        out[name] = m === 0 ? dec.decode(raw) : await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
      }
      p += 46 + nl + xl + cl;
    }
    return out;
  }
  function xml(s) { return new DOMParser().parseFromString(s, 'application/xml'); }
  function tags(n, t) { return Array.prototype.slice.call(n.getElementsByTagNameNS('*', t)); }
  async function readXlsx(buf) {
    var z = await unzip(buf), ss = [];
    if (z['xl/sharedStrings.xml']) ss = tags(xml(z['xl/sharedStrings.xml']), 'si').map(function (s) { return tags(s, 't').filter(function (t) { return t.parentNode.localName !== 'rPh'; }).map(function (t) { return t.textContent; }).join(''); });
    var rel = {}; tags(xml(z['xl/_rels/workbook.xml.rels']), 'Relationship').forEach(function (r) { rel[r.getAttribute('Id')] = r.getAttribute('Target'); });
    return tags(xml(z['xl/workbook.xml']), 'sheet').map(function (s) {
      var id = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'), t = rel[id] || '', f = z[t[0] === '/' ? t.slice(1) : 'xl/' + t], grid = [];
      if (f) tags(xml(f), 'row').forEach(function (r) {
        var row = [];
        tags(r, 'c').forEach(function (c, i) {
          var ref = (c.getAttribute('r') || '').replace(/\d/g, ''), k = ref ? ref.split('').reduce(function (a, ch) { return a * 26 + ch.charCodeAt(0) - 64; }, 0) - 1 : i, ty = c.getAttribute('t'), vv = tags(c, 'v')[0];
          row[k] = ty === 's' ? ss[+vv.textContent] : ty === 'inlineStr' ? tags(c, 't').map(function (x) { return x.textContent; }).join('') : !vv ? null : ty === 'str' || ty === 'e' ? vv.textContent : +vv.textContent;
        });
        for (var i = 0; i < row.length; i++) if (row[i] === undefined) row[i] = null;
        grid.push(row);
      });
      return { name: s.getAttribute('name'), grid: grid };
    });
  }
  var T = null;
  function crc(b) { if (!T) { T = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; } } var r = -1; for (var i = 0; i < b.length; i++) r = T[(r ^ b[i]) & 255] ^ (r >>> 8); return (r ^ -1) >>> 0; }
  function zip(files) {
    var parts = [], cd = [], off = 0;
    Object.keys(files).forEach(function (n) {
      var nb = enc.encode(n), d = enc.encode(files[n]), c = crc(d);
      function head(central) {
        var h = new DataView(new ArrayBuffer(central ? 46 : 30)), o = central ? 2 : 0;
        h.setUint32(0, central ? 0x02014b50 : 0x04034b50, true); if (central) h.setUint16(4, 20, true);
        h.setUint16(4 + o, 20, true); h.setUint16(6 + o, 0x800, true); h.setUint16(12 + o, 33, true); h.setUint32(14 + o, c, true); h.setUint32(18 + o, d.length, true); h.setUint32(22 + o, d.length, true); h.setUint16(26 + o, nb.length, true);
        if (central) h.setUint32(42, off, true); return new Uint8Array(h.buffer);
      }
      cd.push(head(true), nb); parts.push(head(false), nb, d); off += 30 + nb.length + d.length;
    });
    var size = cd.reduce(function (a, x) { return a + x.length; }, 0), e = new DataView(new ArrayBuffer(22)), n = Object.keys(files).length;
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, n, true); e.setUint16(10, n, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(cd, [new Uint8Array(e.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function esc(s) { return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function A(i) { var s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; }
  /* sheets: [{name, widths, rows:[[格子]]}]；格子是值，或 {v, s}，s=1 表头，2~7 是 I~劣V 的底色 */
  function writeXlsx(sheets) {
    var ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', R = 'http://schemas.openxmlformats.org/', f = {};
    f['[Content_Types].xml'] = H + '<Types xmlns="' + R + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>';
    f['_rels/.rels'] = H + '<Relationships xmlns="' + R + 'package/2006/relationships"><Relationship Id="rId1" Type="' + R + 'officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    f['xl/workbook.xml'] = H + '<workbook ' + ns + ' xmlns:r="' + R + 'officeDocument/2006/relationships"><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + esc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>';
    f['xl/_rels/workbook.xml.rels'] = H + '<Relationships xmlns="' + R + 'package/2006/relationships">' + sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + R + 'officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId99" Type="' + R + 'officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
    var fills = ['FFE9EDF0', 'FFCFE3F5', 'FFDCEBF7', 'FFD9EDD8', 'FFFBF0C2', 'FFFADDBE', 'FFF5C9C2'];
    f['xl/styles.xml'] = H + '<styleSheet ' + ns + '><fonts count="2"><font><sz val="11"/><name val="等线"/></font><font><b/><sz val="11"/><name val="等线"/></font></fonts><fills count="9"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' + fills.map(function (c) { return '<fill><patternFill patternType="solid"><fgColor rgb="' + c + '"/></patternFill></fill>'; }).join('') + '</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="8"><xf xfId="0"/>' + fills.map(function (c, i) { return '<xf xfId="0" fontId="' + (i ? 0 : 1) + '" fillId="' + (i + 2) + '" applyFill="1" applyFont="1"/>'; }).join('') + '</cellXfs></styleSheet>';
    sheets.forEach(function (s, i) {
      f['xl/worksheets/sheet' + (i + 1) + '.xml'] = H + '<worksheet ' + ns + '><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + s.widths.map(function (w, k) { return '<col min="' + (k + 1) + '" max="' + (k + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' + s.rows.map(function (r, y) {
        return '<row r="' + (y + 1) + '">' + r.map(function (c, x) {
          var o = c !== null && typeof c === 'object' ? c : { v: c }, at = ' r="' + A(x) + (y + 1) + '"' + (o.s ? ' s="' + o.s + '"' : '');
          return o.v === null || o.v === undefined || o.v === '' ? '' : typeof o.v === 'number' ? '<c' + at + '><v>' + o.v + '</v></c>' : '<c' + at + ' t="inlineStr"><is><t xml:space="preserve">' + esc(o.v) + '</t></is></c>';
        }).join('') + '</row>';
      }).join('') + '</sheetData></worksheet>';
    });
    return zip(f);
  }
  Object.assign(W, { toRecords: toRecords, parseText: parseText, readXlsx: readXlsx, writeXlsx: writeXlsx, readDate: readDate });
})(typeof window === 'undefined' ? globalThis : window);
