/* 跑法：node test/判定测试.js */
const fs = require('fs'), vm = require('vm'), assert = require('assert'), path = require('path');
['standard', 'judge', 'table', 'sample'].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8')));
const W = globalThis.WQ; let n = 0;
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };
const near = (a, b, m) => { assert(Math.abs(a - b) < 1e-6, `${m}: ${a} vs ${b}`); n++; };
const rec = (o, water = 'river') => ({ site: 'x', date: '1', water, vals: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, W.readCell(v)])) });

/* 1. 每一项、每一条限值：正好等于、差一点点，两边都测；期望值另外独立算 */
for (const it of W.ITEMS) for (const water of ['river', 'lake']) {
  if (it.kind === 'range') { eq(W.classOf(it, 6, water), 1); eq(W.classOf(it, 9, water), 1); eq(W.classOf(it, 5.99, water), 6); eq(W.classOf(it, 9.01, water), 6); continue; }
  if (it.lakeOnly && water === 'river') { eq(W.classOf(it, 99, water), 0); continue; }
  const L = W.limits(it, water);
  L.forEach(l => {
    const e = l * 1e-6, worse = it.kind === 'min' ? l - e : l + e;
    const want = v => { const ok = L.map(x => it.kind === 'min' ? v >= x : v <= x); return ok.includes(true) ? ok.indexOf(true) + 1 : 6; };
    eq(W.classOf(it, l, water), want(l), it.name); eq(W.classOf(it, worse, water), want(worse), it.name);
    assert(W.classOf(it, worse, water) > W.classOf(it, l, water)); n++;
  });
}
/* 2. 读格子 */
near(W.readCell('0.01L').v, .005, 'L'); near(W.readCell('<0.02').v, .01, '<'); near(W.readCell('ND0.02').v, .01, 'ND'); near(W.readCell('１．５').v, 1.5, '全角');
near(W.readCell('1,200').v, 1200, '千分位'); near(W.readCell('2.4×10^3').v, 2400, '科学计数'); eq(W.readCell('—'), null); eq(W.readCell(''), null); assert(W.readCell('abc').err); assert(W.readCell(-1).err); n += 2;
/* 3. 断面定类、超标倍数 */
let j = W.judge(rec({ do: 6.5, nh3n: 0.8, cod: 18 })); eq(j.cls, 3); eq(j.over.length, 0); eq(j.main.length, 0);
j = W.judge(rec({ nh3n: 1.6, cod: 24, tp: .1 })); eq(j.cls, 5); eq(j.key.map(r => r.it.id), ['nh3n']); near(j.over.find(r => r.it.id === 'nh3n').times, .6, '倍数'); eq(j.main.map(r => r.it.id), ['nh3n', 'cod']);
eq(W.judge(rec({ tp: .06 })).cls, 2); eq(W.judge(rec({ tp: .06 }, 'lake')).cls, 4);
eq(W.judge(rec({ nh3n: .1, fc: 99999, tn: 9 }, 'lake')).cls, 1);              // 总氮、粪大肠菌群不参与
j = W.judge(rec({ ph: 5, nh3n: .1 })); eq(j.cls, 6); eq(j.over[0].times, null);
/* 4. 主要污染指标的特殊规则 */
j = W.judge(rec({ do: 1, cod: 41, nh3n: 2.1, tp: .5, bod5: 11 })); assert(!j.main.some(r => r.it.id === 'do')); eq(j.main.length, 3); n++;
j = W.judge(rec({ do: 1, cod: 25 })); eq(j.main.map(r => r.it.id), ['do', 'cod']);
j = W.judge(rec({ cod: 41, nh3n: 2.1, tp: .5, hg: .0005 })); assert(j.main.some(r => r.it.id === 'hg')); eq(j.main.length, 4); n++;
j = W.judge(rec({ cod: 24, codmn: 7.2, nh3n: 1.2, tp: .24 })); eq(j.main.length >= 3, true);
eq(W.fmtTimes(.6), '0.6'); eq(W.fmtTimes(.02), '0.02');
/* 5. 时段平均：pH 按氢离子算 */
let a = W.average([rec({ ph: 6, cod: 10 }), rec({ ph: 8, cod: 20 })]); near(a.vals.cod.v, 15, '平均'); assert(Math.abs(a.vals.ph.v - 6.29671) < 1e-4); n++;
/* 6. 秩相关 */
let t = W.trend(W.item.cod, [1, 2, 3, 4, 5, 6]); eq([t.rs, t.dir, t.good], [1, 1, -1]); t = W.trend(W.item.do, [1, 2, 3, 4, 5, 6]); eq(t.good, 1);
near(W.trend(W.item.cod, [2, 1, 4, 3, 5]).rs, .8, 'rs'); eq(W.trend(W.item.cod, [2, 1, 4, 3, 5]).dir, 0); eq(W.trend(W.item.cod, [3, 3, 3, 3, 3]).dir, 0); eq(W.trend(W.item.cod, [1, 2]).dir, null);
/* 7. 读表：别名、单位、日期、坏格子 */
let r = W.toRecords(W.parseText('点位名称\t采样时间\tCODMn(mg/L)\tNH3-N\t砷(μg/L)\t天气\nA\t2026年3月\t3.2\t0.4\t60\t晴\n\t2026/4/5\tabc\t<0.02\t1\t雨'));
eq(r.recs.length, 2); eq(r.recs[0].date, '2026-03'); eq(r.recs[1].date, '2026-04-05'); eq(r.recs[1].site, 'A'); near(r.recs[0].vals.as.v, .06, 'μg'); eq(r.unknown, ['天气']); eq(r.bad.length, 1);
r = W.toRecords(W.parseText('断面,日期,"铬(六价)",六价铬,总磷\nB,46023,0.004L,1,0.3')); eq(r.recs[0].date, '2026-01-01'); eq(r.unknown.length, 1); near(r.recs[0].vals.cr6.v, .002, 'Cr');
r = W.toRecords([['断面', '砷', '总磷'], ['', 'μg/L', 'mg/L'], ['C', 60, .1]]); near(r.recs[0].vals.as.v, .06, '单位行'); assert(W.toRecords([['你好']]).error); n++;
/* 8. 示例数据：每项都读得进来，城区从好变差再变好 */
r = W.toRecords(W.SAMPLE); eq(r.recs.length, 48); eq(r.unknown, []); eq(r.bad, []);
for (const s of [...new Set(r.recs.map(x => x.site))]) console.log(s.padEnd(12), r.recs.filter(x => x.site === s).map(x => W.CLASS[W.judge(x).cls].n).join(' '), '| 平均', W.CLASS[W.judge(W.average(r.recs.filter(x => x.site === s))).cls].n);
console.log('全部通过，共', n, '项检查');
