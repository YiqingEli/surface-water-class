/* GB 3838-2002《地表水环境质量标准》表 1 基本项目标准限值
 * 数字逐个对过生态环境部网站上的标准扫描件（2026-12-28）。
 * lim：I、II、III、IV、V 类限值；单位 mg/L（另注明的除外）。 */
(function (g) {
  var I = [
    { id: 'ph', name: 'pH', full: 'pH 值', sym: 'pH', unit: '', kind: 'range', lim: [6, 9], common: 1, alias: ['ph', 'ph值'] },
    { id: 'do', name: '溶解氧', sym: 'DO', kind: 'min', lim: [7.5, 6, 5, 3, 2], common: 1, alias: ['溶解氧', 'do'] },
    { id: 'codmn', name: '高锰酸盐指数', sym: 'CODMn', lim: [2, 4, 6, 10, 15], common: 1, alias: ['高锰酸盐指数', 'codmn', 'imn', '高锰酸钾指数'] },
    { id: 'cod', name: '化学需氧量', sym: 'COD', lim: [15, 15, 20, 30, 40], common: 1, alias: ['化学需氧量', 'cod', 'codcr'] },
    { id: 'bod5', name: '五日生化需氧量', sym: 'BOD5', lim: [3, 3, 4, 6, 10], common: 1, alias: ['五日生化需氧量', '生化需氧量', 'bod5', 'bod'] },
    { id: 'nh3n', name: '氨氮', sym: 'NH3-N', lim: [0.15, 0.5, 1.0, 1.5, 2.0], common: 1, alias: ['氨氮', 'nh3n', 'nh4n', '氨氮nh3n'] },
    { id: 'tp', name: '总磷', sym: 'TP', lim: [0.02, 0.1, 0.2, 0.3, 0.4], lake: [0.01, 0.025, 0.05, 0.1, 0.2], common: 1, alias: ['总磷', 'tp'] },
    { id: 'cu', name: '铜', sym: 'Cu', lim: [0.01, 1, 1, 1, 1], alias: ['铜', 'cu'] },
    { id: 'zn', name: '锌', sym: 'Zn', lim: [0.05, 1, 1, 2, 2], alias: ['锌', 'zn'] },
    { id: 'f', name: '氟化物', sym: 'F⁻', lim: [1, 1, 1, 1.5, 1.5], alias: ['氟化物', 'f', '氟'] },
    { id: 'se', name: '硒', sym: 'Se', lim: [0.01, 0.01, 0.01, 0.02, 0.02], alias: ['硒', 'se'] },
    { id: 'as', name: '砷', sym: 'As', lim: [0.05, 0.05, 0.05, 0.1, 0.1], alias: ['砷', 'as'] },
    { id: 'hg', name: '汞', sym: 'Hg', lim: [0.00005, 0.00005, 0.0001, 0.001, 0.001], toxic: 1, alias: ['汞', 'hg'] },
    { id: 'cd', name: '镉', sym: 'Cd', lim: [0.001, 0.005, 0.005, 0.005, 0.01], toxic: 1, alias: ['镉', 'cd'] },
    { id: 'cr6', name: '铬（六价）', sym: 'Cr⁶⁺', lim: [0.01, 0.05, 0.05, 0.05, 0.1], toxic: 1, alias: ['铬六价', '六价铬', 'cr6', 'crvi'] },
    { id: 'pb', name: '铅', sym: 'Pb', lim: [0.01, 0.01, 0.05, 0.05, 0.1], toxic: 1, alias: ['铅', 'pb'] },
    { id: 'cn', name: '氰化物', sym: 'CN⁻', lim: [0.005, 0.05, 0.2, 0.2, 0.2], toxic: 1, alias: ['氰化物', 'cn', '总氰化物'] },
    { id: 'phenol', name: '挥发酚', sym: '', lim: [0.002, 0.002, 0.005, 0.01, 0.1], alias: ['挥发酚'] },
    { id: 'oil', name: '石油类', sym: '', lim: [0.05, 0.05, 0.05, 0.5, 1.0], alias: ['石油类'] },
    { id: 'las', name: '阴离子表面活性剂', sym: 'LAS', lim: [0.2, 0.2, 0.2, 0.3, 0.3], alias: ['阴离子表面活性剂', 'las'] },
    { id: 's', name: '硫化物', sym: 'S²⁻', lim: [0.05, 0.1, 0.2, 0.5, 1.0], alias: ['硫化物', 's', 's2'] },
    /* 下面两项单独评价，不参与断面定类 */
    { id: 'tn', name: '总氮', sym: 'TN', lim: [0.2, 0.5, 1.0, 1.5, 2.0], solo: 1, lakeOnly: 1, alias: ['总氮', 'tn'] },
    { id: 'fc', name: '粪大肠菌群', sym: '', unit: '个/L', lim: [200, 2000, 10000, 20000, 40000], solo: 1, alias: ['粪大肠菌群', '粪大肠菌群数'] }
  ];
  I.forEach(function (x) { x.kind = x.kind || 'max'; if (x.unit === undefined) x.unit = 'mg/L'; });
  var by = {}; I.forEach(function (x) { by[x.id] = x; });
  g.WQ = g.WQ || {};
  g.WQ.ITEMS = I; g.WQ.item = by;
  /* 下标 0 不用；1~5 是 I~V 类，6 是劣 V 类 */
  g.WQ.CLASS = [null,
    { n: 'Ⅰ', t: 'Ⅰ类', s: '优' }, { n: 'Ⅱ', t: 'Ⅱ类', s: '优' }, { n: 'Ⅲ', t: 'Ⅲ类', s: '良好' },
    { n: 'Ⅳ', t: 'Ⅳ类', s: '轻度污染' }, { n: 'Ⅴ', t: 'Ⅴ类', s: '中度污染' }, { n: '劣Ⅴ', t: '劣Ⅴ类', s: '重度污染' }];
})(typeof window === 'undefined' ? globalThis : window);
