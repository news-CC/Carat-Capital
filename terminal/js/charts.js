/* Chart helpers on top of ECharts: one look for every chart, hover read-outs, and a table twin for each chart. */
(function () {
  'use strict';
  const { C, esc, fmt, h, clear } = JXC;
  const FONT = '"IBM Plex Sans", system-ui, sans-serif';
  const E = JXC.E = {};
  const merge = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) merge(a[k], b[k]); else a[k] = b[k]; } return a; };
  E.merge = merge;
  E.lab = { color: C.ink_3, fontSize: 12, fontFamily: FONT };
  E.tip = extra => merge({
    trigger: 'axis', confine: true, backgroundColor: 'rgba(30,30,34,.97)', borderColor: 'rgba(255,255,255,.08)', borderWidth: 1, padding: [9, 12],
    textStyle: { color: C.ink_1, fontSize: 12.5, fontFamily: FONT }, extraCssText: 'box-shadow:0 16px 40px rgba(0,0,0,.5);border-radius:10px;',
    axisPointer: { type: 'line', lineStyle: { color: C.ink_3, width: 1, type: 'solid' }, label: { show: false } },
  }, extra || {});
  // Tooltip body: value leads, the series is keyed by a short stroke of its colour. Names are escaped.
  E.tt = (head, rows, foot) => '<div class="tt">' + (head ? '<div class="hd">' + esc(head) + '</div>' : '') +
    rows.filter(Boolean).map(r => '<div class="r">' + (r.color ? '<i style="background:' + r.color + '"></i>' : '') + '<span>' + esc(r.name) + '</span><b>' + esc(r.value) + '</b></div>').join('') +
    (foot ? '<div class="hd" style="margin:4px 0 0">' + esc(foot) + '</div>' : '') + '</div>';
  E.axisTip = (valueFmt, headFmt) => E.tip({ formatter: ps => { ps = [].concat(ps).filter(p => p.value != null && (Array.isArray(p.value) ? p.value[1] != null : true)); if (!ps.length) return ''; const head = headFmt ? headFmt(ps[0]) : ps[0].axisValueLabel; return E.tt(head, ps.map(p => ({ color: p.color, name: p.seriesName, value: valueFmt(Array.isArray(p.value) ? p.value[1] : p.value, p) }))); } });
  E.itemTip = fn => E.tip({ trigger: 'item', formatter: fn });
  E.base = o => merge({ backgroundColor: 'transparent', animationDuration: 300, animationDurationUpdate: 250, textStyle: { fontFamily: FONT, color: C.ink_2 }, grid: { left: 14, right: 20, top: 18, bottom: 10, containLabel: true } }, o);
  E.cat = (data, o) => merge({ type: 'category', data, boundaryGap: true, axisLine: { lineStyle: { color: C.line_2 } }, axisTick: { show: false }, axisLabel: { ...E.lab, hideOverlap: true }, splitLine: { show: false } }, o || {});
  E.val = o => merge({ type: 'value', axisLine: { show: false }, axisTick: { show: false }, axisLabel: { ...E.lab }, splitLine: { lineStyle: { color: C.line, width: 1, type: 'solid' } }, splitNumber: 4 }, o || {});
  E.time = o => merge({ type: 'time', axisLine: { lineStyle: { color: C.line_2 } }, axisTick: { show: false }, axisLabel: { ...E.lab, hideOverlap: true }, splitLine: { show: false } }, o || {});
  E.line = (name, data, color, o) => merge({ type: 'line', name, data, showSymbol: false, symbol: 'circle', symbolSize: 8, connectNulls: true, lineStyle: { width: 2, color, join: 'round', cap: 'round' }, itemStyle: { color, borderColor: C.bg_1, borderWidth: 2 }, emphasis: { focus: 'none', lineStyle: { width: 2 } } }, o || {});
  E.bar = (name, data, color, o) => merge({ type: 'bar', name, data, barMaxWidth: 24, itemStyle: { color, borderRadius: [4, 4, 0, 0] }, emphasis: { itemStyle: { color: JXC.mix(color, '#ffffff', 0.18) } } }, o || {});
  E.hbar = (name, data, color, o) => E.bar(name, data, color, merge({ barMaxWidth: 16, itemStyle: { borderRadius: [0, 4, 4, 0] } }, o || {}));
  E.legend = o => merge({ show: true, top: 0, left: 12, itemWidth: 16, itemHeight: 3, itemGap: 14, icon: 'rect', itemStyle: { borderWidth: 0 }, textStyle: { color: C.ink_2, fontSize: 12, fontFamily: FONT }, inactiveColor: '#55555c', type: 'scroll', pageIconColor: C.ink_2, pageTextStyle: { color: C.ink_3 } }, o || {});
  E.endLabel = name => ({ show: true, formatter: name || '{a}', color: C.ink_2, fontSize: 12, fontFamily: FONT, distance: 6 });
  // A named reference line: dashed, in the secondary ink, never a series colour.
  E.ref = (y, name) => ({ silent: true, symbol: 'none', lineStyle: { color: C.ink_3, width: 1.5, type: [6, 4] }, label: { formatter: name, color: C.ink_3, fontSize: 11.5, position: 'insideEndTop' }, data: [{ yAxis: y }] });

  /* A chart adapts to the room it has. On a small tile it drops its legend (the hover read-out still names each series);
     in a strip-sized tile it becomes a bare trend line. Opening the card's detail gives the full chart back. */
  const one = x => (Array.isArray(x) ? (x.length === 1 ? x[0] : null) : x) || null;
  function fitOption(o, level) {
    if (!level || !o || typeof o !== 'object') return o;
    const out = Object.assign({}, o);
    const lg = one(o.legend), grid = one(o.grid), hadLegend = lg && lg.show !== false;
    if (o.legend) out.legend = Array.isArray(o.legend) ? o.legend.map(l => Object.assign({}, l, { show: false })) : Object.assign({}, o.legend, { show: false });
    if (grid && !Array.isArray(o.grid) && hadLegend && typeof grid.top === 'number' && grid.top > 14 && (lg.top == null || lg.top === 0 || lg.top === 'top')) out.grid = Object.assign({}, grid, { top: 12 });
    if (level >= 2 && grid && !Array.isArray(o.grid) && one(o.xAxis) && one(o.yAxis) && !Array.isArray(o.xAxis) && !Array.isArray(o.yAxis)) {
      const hide = ax => Object.assign({}, ax, { axisLabel: Object.assign({}, ax.axisLabel, { show: false }), axisLine: { show: false }, axisTick: { show: false }, splitLine: { show: false }, name: '' });
      out.grid = { left: 6, right: 6, top: 6, bottom: 6, containLabel: false };
      out.xAxis = hide(o.xAxis); out.yAxis = hide(o.yAxis);
      if (o.dataZoom) out.dataZoom = [].concat(o.dataZoom).map(z => Object.assign({}, z, z.type === 'slider' ? { show: false } : {}));
    } else if (o.dataZoom && grid && !Array.isArray(o.grid)) {
      out.dataZoom = [].concat(o.dataZoom).map(z => Object.assign({}, z, z.type === 'slider' ? { show: false } : {}));
      if ([].concat(o.dataZoom).some(z => z.type === 'slider' && z.show !== false) && typeof (out.grid || grid).bottom === 'number') out.grid = Object.assign({}, out.grid || grid, { bottom: 10 });
    }
    return out;
  }
  JXC.makeChart = function (el, option) {
    if (!window.echarts) { el.append(JXC.empty('Charts could not load', 'The chart library did not load. Reload the page.')); return { set() {}, resize() {}, dispose() {}, chart: null }; }
    const chart = echarts.init(el, null, { renderer: 'canvas' });
    let calls = [], level = 0;
    const want = () => { const w = el.clientWidth, hh = el.clientHeight; if (!w || !hh || el.closest('.is-max')) return 0; return hh < 118 ? 2 : (hh < 176 || w < 250) ? 1 : 0; };
    const replay = () => { calls.forEach((o, i) => chart.setOption(fitOption(o, level), i === 0)); };
    const fit = () => { if (chart.isDisposed()) return; const l = want(); if (l !== level) { level = l; if (calls.length) { try { replay(); } catch (e) { console.error(e); } } } chart.resize(); };
    const set = (o, replace) => { if (chart.isDisposed()) return; level = want(); if (replace !== false) calls = [o]; else calls.push(o); chart.setOption(fitOption(o, level), replace !== false); };
    if (option) set(option);
    const ro = new ResizeObserver(JXC.debounce(fit, 60)); ro.observe(el);
    return { chart, set, resize: fit, dispose() { ro.disconnect(); chart.dispose(); } };
  };

  // Table twin: every chart can be read as a table without hovering.
  JXC.tableView = function (cols, rows, o = {}) {
    const tb = h('tbody');
    const t = h('table.t', h('thead', h('tr', cols.map((c, i) => h('th' + (c.l ? '.l' : ''), o.sortable === false ? null : { 'data-sort': i }, c.t)))), tb);
    let sortI = o.sort != null ? o.sort : -1, dir = o.dir || -1;
    const val = c => (c && typeof c === 'object' && !c.nodeType) ? c.v : c;
    const draw = () => {
      let rs = rows.slice();
      if (sortI >= 0) rs.sort((a, b) => { const x = val(a[sortI]), y = val(b[sortI]); if (x == null) return 1; if (y == null) return -1; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * dir; });
      clear(tb);
      for (const r of rs) tb.append(h('tr' + (r.onclick ? '.click' : '') + (r.sel ? '.sel' : ''), r.onclick ? { onclick: r.onclick } : null, cols.map((c, i) => { const cell = r[i]; const isObj = cell && typeof cell === 'object' && !cell.nodeType; const shown = isObj ? (cell.el || cell.t) : (c.f && typeof cell === 'number' ? c.f(cell) : cell); return h('td' + (c.l ? '.l' : '') + (c.wrap ? '.wrap' : ''), shown == null ? '–' : shown); })));
      t.querySelectorAll('th').forEach((th, i) => th.setAttribute('aria-sort', i === sortI ? (dir > 0 ? 'ascending' : 'descending') : 'none'));
    };
    if (o.sortable !== false) t.querySelector('thead').addEventListener('click', e => { const th = e.target.closest('th[data-sort]'); if (!th) return; const i = +th.dataset.sort; if (i === sortI) dir = -dir; else { sortI = i; dir = cols[i].l ? 1 : -1; } draw(); });
    draw();
    return h('div.scroll', t);
  };
  // Empty state: an icon, a short title, one line of help and, when there is one, an action ({ label, run }).
  JXC.empty = (title, text, action) => h('div.empty', h('div', h('span.ico', JXC.icon(action && action.icon || 'inbox')), h('b', title), text ? h('span', text) : null,
    action ? h('button.btn.sm', { type: 'button', onclick: action.run }, action.label) : null));
})();
