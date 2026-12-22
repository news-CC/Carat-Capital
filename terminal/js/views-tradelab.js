/* Trade analytics workspace: corridor grid, gains and losses, mirror check, hubs, seasonality, screener, product mix, concentration,
   natural supply chain and India's export statistics. Sources: UN Comtrade, Kimberley Process, GJEPC (via the research ledger). */
(function () {
  'use strict';
  const { h, clear, fmt, C, E, store, isNum } = JXC, D = JXC.data, X = JXC.X;
  if (!X) return;
  const A = X.A;
  const BIL = ['710491', '710421', '710239', '710231', '7113'];
  const SIX = ['710491', '710421', '710239', '710231', '7113', '7117'];
  const shadowTip = f => E.tip({ axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,.04)' } }, formatter: f });
  const noBil = (cb, com) => cb.empty('No country-to-country detail for this product', `Partner detail is collected for diamonds and for fine jewellery as a whole. ${com ? com.short + ' has world totals only. ' : ''}Pick another product above.`);
  // Corridor rows for one product: { e, i, v: [per year], q: [...], s: [...] } with the years list.
  function corridors(code) {
    const c = (A.corridors || {})[code]; if (!c) return null; const Y = c.years.length;
    return { years: c.years, rows: c.rows.map(r => ({ e: r[0], i: r[1], v: r.slice(2, 2 + Y), q: r.slice(2 + Y, 2 + 2 * Y), s: r.slice(2 + 2 * Y, 2 + 3 * Y) })) };
  }

  /* ======================================================================
     TMX: the corridor grid
     ====================================================================== */
  JXC.define({
    id: 'tlMatrix', code: 'TMX', title: 'Who sells to whom', keys: 'who sells to whom the corridor grid matrix heat map corridors exporter importer bilateral grid value per carat change', w: 7, h: 9, minW: 5, minH: 6,
    render(ctx) {
      let mode = store.get('tmx.mode', 'v'), n = store.get('tmx.n', 12), lastTable = null;
      const head = h('div.headline');
      ctx.body.append(X.ctl(JXC.seg([['v', 'Value'], ['pc', 'US$ a carat'], ['ch', 'Change on year before']], mode, v => { mode = v; store.set('tmx.mode', v); draw(); ctx.tableChanged(); }, 'Show'), JXC.select([[8, '8 × 8'], [12, '12 × 12'], [16, '16 × 16']], n, v => { n = +v; store.set('tmx.n', n); draw(); ctx.tableChanged(); }, 'Grid size')), head);
      const cb = X.chartBox(ctx);
      let cells = [];
      function draw() {
        const s = JXC.state, com = JXC.com(s.commodity), cr = corridors(s.commodity);
        clear(head);
        if (!cr) { noBil(cb, com); lastTable = null; ctx.sub(com ? com.short : ''); return; }
        const y = X.pickYear(cr.years, s.year), k = cr.years.indexOf(y), k0 = k - 1;
        const ex = new Map(), im = new Map();
        cr.rows.forEach(r => { const v = r.v[k]; if (!v) return; ex.set(r.e, (ex.get(r.e) || 0) + v); im.set(r.i, (im.get(r.i) || 0) + v); });
        const E_ = [...ex.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]), I_ = [...im.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]);
        const map = new Map(cr.rows.map(r => [r.e + '>' + r.i, r]));
        cells = [];
        E_.forEach((e, yi) => I_.forEach((i, xi) => { const r = map.get(e + '>' + i); if (!r || !r.v[k]) return; const v = r.v[k], pc = X.perCt(v, r.q[k]), ch = k0 >= 0 && r.v[k0] >= 1e6 && v ? (v / r.v[k0] - 1) * 100 : null; cells.push({ xi, yi, e, i, v, q: r.q[k], pc, ch, v0: k0 >= 0 ? r.v[k0] : null, s: r.s[k] }); }));
        const shown = X.sum(cells.map(c => c.v)), all = X.sum([...ex.values()]);
        ctx.sub(`${com.short} · ${y} · rows sell, columns buy`);
        head.append(h('span', h('span.big', fmt.share(shown / all * 100, 0)), h('span.cap', ` of all ${fmt.usd(all)} in corridors on file is in this grid`)));
        const hue = JXC.famColor(com.fam);
        const val = c => (mode === 'v' ? (c.v > 0 ? Math.log10(c.v) : null) : mode === 'pc' ? (c.pc ? Math.log10(c.pc) : null) : (isNum(c.ch) ? Math.max(-100, Math.min(100, c.ch)) : null));
        const data = cells.map(c => ({ value: [c.xi, c.yi, val(c)], c })).filter(d => d.value[2] != null);
        if (!data.length) { cb.empty('Not enough data', mode === 'pc' ? 'Too few corridors report carats for this product.' : 'No corridor has a figure for both years.'); lastTable = null; return; }
        const vs = data.map(d => d.value[2]), lo = Math.min(...vs), hi = Math.max(...vs);
        const vm = mode === 'ch'
          ? { min: -100, max: 100, inRange: { color: [C.down_fill, JXC.mix(C.down_fill, C.bg_3, 0.6), C.bg_3, JXC.mix(C.up_fill, C.bg_3, 0.6), C.up_fill] }, text: ['+100% or more', '−100%'] }
          : { min: lo, max: hi === lo ? lo + 1 : hi, inRange: { color: [0, 0.25, 0.5, 0.75, 1].map(t => JXC.ramp(hue, t)) }, text: [mode === 'v' ? fmt.usd(10 ** hi) : '$' + fmt.n(10 ** hi, 0) + '/ct', mode === 'v' ? fmt.usd(10 ** lo) : '$' + fmt.n(10 ** lo, 0) + '/ct'] };
        cb.show(E.base({
          grid: { top: 10, right: 16, bottom: 46, left: 8 },
          tooltip: E.itemTip(p => { const c = p.data.c; return E.tt(`${JXC.cname(c.e)} to ${JXC.cname(c.i)}, ${y}`, [{ name: 'Value', value: fmt.usd(c.v) }, c.q ? { name: 'Carats', value: fmt.compact(c.q) } : null, c.pc ? { name: 'Per carat', value: '$' + fmt.n(c.pc, 0) } : null, c.v0 ? { name: 'Year before', value: fmt.usd(c.v0) } : null, isNum(c.ch) ? { name: 'Change', value: fmt.pct(c.ch) } : null], (c.s ? 'From the buyer’s records' : 'From the seller’s records') + ' · click to select the seller'); }),
          xAxis: E.cat(I_.map(JXC.cname), { position: 'top', axisLabel: { rotate: 40, width: 90, overflow: 'truncate', interval: 0 }, splitArea: { show: false } }),
          yAxis: E.cat(E_.map(JXC.cname), { inverse: true, axisLabel: { width: 100, overflow: 'truncate', interval: 0 } }),
          visualMap: Object.assign({ type: 'continuous', calculable: false, orient: 'horizontal', left: 'center', bottom: 0, itemWidth: 10, itemHeight: 140, textStyle: { color: C.ink_3, fontSize: 11.5 }, dimension: 2 }, vm),
          series: [{ type: 'heatmap', data, itemStyle: { borderColor: C.bg_1, borderWidth: 2, borderRadius: 3 }, emphasis: { itemStyle: { borderColor: C.ink_1, borderWidth: 1 } } }],
        }));
        lastTable = { cols: [{ t: 'Seller', l: 1 }, { t: 'Buyer', l: 1 }, { t: 'Value', f: v => fmt.usd(v) }, { t: 'Carats', f: v => fmt.compact(v) }, { t: 'US$ a carat', f: v => fmt.n(v, 0) }, { t: 'Year before', f: v => fmt.usd(v) }, { t: 'Change' }, { t: 'Reported by', l: 1 }], sort: 2,
          rows: cells.map(c => Object.assign([JXC.cname(c.e), JXC.cname(c.i), c.v, c.q, c.pc, c.v0, { v: c.ch, el: JXC.delta(c.ch) }, c.s ? 'buyer' : 'seller'], { onclick: () => JXC.set({ country: c.e }) })) };
        ctx.foot(`Largest ${n} sellers and buyers by corridor value, ${y}. The seller’s figure is used where it reported, otherwise the buyer’s. Per carat needs ${fmt.n(X.MINCT)} carats; change needs US$1 million the year before. Colours ${mode === 'ch' ? 'run from loss (red) through grey to gain (green)' : 'are on a log scale'}. `, X.SRC());
      }
      draw();
      if (cb.ch.chart) cb.ch.chart.on('click', p => { const c = p.data && p.data.c; if (c) JXC.set({ country: c.e }); });
      ctx.on((s, keys) => { if (keys.some(k => ['commodity', 'year'].includes(k))) { draw(); ctx.tableChanged(); } });
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     TMV: biggest gains and losses among corridors; new and vanished
     ====================================================================== */
  JXC.define({
    id: 'tlMovers', code: 'TMV', title: 'Corridors that grew or shrank', keys: 'corridors that grew shrank opened or closed gainers losers corridors new vanished opened closed change bilateral', w: 5, h: 9, minW: 4, minH: 6,
    render(ctx) {
      let view = store.get('tmv.view', 'gl'), lastTable = null;
      const head = h('div.headline'), list = h('div.scroll');
      ctx.body.append(X.ctl(JXC.seg([['gl', 'Gains and losses'], ['new', 'New'], ['gone', 'Vanished']], view, v => { view = v; store.set('tmv.view', v); draw(); ctx.tableChanged(); }, 'View')), head);
      const cb = X.chartBox(ctx); ctx.body.append(list);
      function draw() {
        const s = JXC.state, com = JXC.com(s.commodity), cr = corridors(s.commodity);
        clear(head); clear(list); list.classList.add('hide');
        if (!cr || cr.years.length < 2) { noBil(cb, com); lastTable = null; ctx.sub(com ? com.short : ''); return; }
        const y1 = X.pickYear(cr.years, s.year), k = Math.max(1, cr.years.indexOf(y1)), y0 = cr.years[k - 1], yy = cr.years[k];
        ctx.sub(`${com.short} · ${y0} to ${yy}`);
        const filed = (iso, flow, y) => !!X.row(s.commodity, y, flow, iso);
        const both = cr.rows.filter(r => r.v[k - 1] && r.v[k]).map(r => Object.assign(r, { d: r.v[k] - r.v[k - 1] }));
        if (view === 'gl') {
          const up = both.filter(r => r.d > 0).sort((a, b) => b.d - a.d).slice(0, 10), dn = both.filter(r => r.d < 0).sort((a, b) => a.d - b.d).slice(0, 10);
          const R = [...dn.slice().reverse(), ...up.slice().reverse()].reverse();
          head.append(h('span.cap', `${both.length} corridors traded in both years: `), h('b', String(both.filter(r => r.d > 0).length)), h('span.cap', ' grew, '), h('b', String(both.filter(r => r.d < 0).length)), h('span.cap', ' shrank'));
          if (!R.length) { cb.empty('No corridor has both years', ''); lastTable = null; return; }
          const L = R.slice().reverse(), mx = Math.max(...L.map(r => Math.abs(r.d)));
          cb.show(E.base({
            grid: { top: 8, right: 16, left: 8, bottom: 6 },
            tooltip: shadowTip(ps => { const r = L[[].concat(ps)[0].dataIndex]; return E.tt(`${JXC.cname(r.e)} to ${JXC.cname(r.i)}`, [{ name: y0, value: fmt.usd(r.v[k - 1]) }, { name: yy, value: fmt.usd(r.v[k]) }, { name: 'Change', value: fmt.usd(r.d) + ' (' + fmt.pct((r.v[k] / r.v[k - 1] - 1) * 100) + ')' }], 'Click to select the seller'); }),
            xAxis: E.val({ axisLabel: { formatter: v => fmt.usd(v) } }), yAxis: E.cat(L.map(r => JXC.cname(r.e) + ' → ' + JXC.cname(r.i)), { axisLabel: { width: 150, overflow: 'truncate', interval: 0 } }),
            series: [E.hbar('Change in value', L.map(r => ({ value: r.d, itemStyle: { color: JXC.diverge(r.d, mx), borderRadius: r.d >= 0 ? [0, 4, 4, 0] : [4, 0, 0, 4] } })), C.ink_3)],
          }));
          if (cb.ch.chart) { cb.ch.chart.off('click'); cb.ch.chart.on('click', p => { const r = L[p.dataIndex]; if (r) JXC.set({ country: r.e }); }); }
          lastTable = { cols: [{ t: 'Seller', l: 1 }, { t: 'Buyer', l: 1 }, { t: y0, f: v => fmt.usd(v) }, { t: yy, f: v => fmt.usd(v) }, { t: 'Change', f: v => fmt.usd(v) }, { t: '%' }], sort: 4, rows: both.map(r => Object.assign([JXC.cname(r.e), JXC.cname(r.i), r.v[k - 1], r.v[k], r.d, { v: (r.v[k] / r.v[k - 1] - 1) * 100, el: JXC.delta((r.v[k] / r.v[k - 1] - 1) * 100) }], { onclick: () => JXC.set({ country: r.e }) })) };
        } else {
          cb.el.classList.add('hide'); list.classList.remove('hide');
          const isNew = view === 'new', ka = isNew ? k : k - 1, kb = isNew ? k - 1 : k, yb = isNew ? y0 : yy;
          // A corridor only counts as opened or closed if the side that reports it filed figures in the other year too.
          const R = cr.rows.filter(r => r.v[ka] >= 5e6 && !r.v[kb] && (r.s[ka] ? filed(r.i, 'M', yb) : filed(r.e, 'X', yb))).sort((a, b) => b.v[ka] - a.v[ka]).slice(0, 30);
          head.append(h('span', h('span.big', String(R.length)), h('span.cap', isNew ? ` corridors of US$5 million or more in ${yy} that had no trade on record in ${y0}` : ` corridors of US$5 million or more in ${y0} with no trade on record in ${yy}`)));
          if (!R.length) list.append(JXC.empty(isNew ? 'No new corridors of that size' : 'No vanished corridors of that size', 'Smaller ones are in the table.'));
          else list.append(JXC.bars(R.map(r => ({ name: JXC.cname(r.e) + ' → ' + JXC.cname(r.i), value: r.v[ka], text: fmt.usd(r.v[ka]), onclick: () => JXC.set({ country: r.e }), title: `${isNew ? 'Opened' : 'Closed'}: ${fmt.usd(r.v[ka])} in ${isNew ? yy : y0}, none on record in ${yb}` })), { color: JXC.famColor(com.fam) }));
          lastTable = { cols: [{ t: 'Seller', l: 1 }, { t: 'Buyer', l: 1 }, { t: isNew ? yy : y0, f: v => fmt.usd(v) }, { t: 'Reported by', l: 1 }], sort: 2, rows: R.map(r => [JXC.cname(r.e), JXC.cname(r.i), r.v[ka], r.s[ka] ? 'buyer' : 'seller']) };
        }
        ctx.foot('Change in each corridor’s value between the two years with partner detail. Opened or closed means no figure at all in the other year while the reporting country did file. ', X.SRC());
      }
      draw();
      ctx.on((s, keys) => { if (keys.some(k => ['commodity', 'year'].includes(k))) { draw(); ctx.tableChanged(); } });
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     TMR: mirror check: what the seller says against what the buyer says
     ====================================================================== */
  JXC.define({
    id: 'tlMirror', code: 'TMR', title: 'Do both sides report the same?', keys: 'do both sides report the same trade mirror statistics discrepancy exporter importer reported gap asymmetry cif fob', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let lastTable = null;
      const head = h('div.headline'); ctx.body.append(head);
      const cb = X.chartBox(ctx);
      function draw() {
        const s = JXC.state, com = JXC.com(s.commodity), mr = (A.mirror || {})[s.commodity];
        clear(head);
        if (!mr) { noBil(cb, com); lastTable = null; ctx.sub(com ? com.short : ''); return; }
        const ys = Object.keys(mr).sort(), y = X.pickYear(ys, s.year), rows = (mr[y] || []).map(r => ({ e: r[0], i: r[1], x: r[2], m: r[3], gap: (r[3] / r[2] - 1) * 100 }));
        ctx.sub(`${com.short} · ${y} · seller’s figure (across) against buyer’s figure (up)`);
        if (!rows.length) { cb.empty('No corridor reported by both sides', ''); lastTable = null; return; }
        const gaps = rows.map(r => r.gap).sort((a, b) => a - b), med = gaps[Math.floor(gaps.length / 2)], within = rows.filter(r => Math.abs(r.gap) <= 10).length;
        head.append(h('span', h('span.big', fmt.pct(med, 0)), h('span.cap', ' typical gap (buyer against seller)')), h('span', h('span.big', String(within)), h('span.cap', ` of ${rows.length} corridors agree within 10%`)));
        const lo = Math.min(...rows.map(r => Math.min(r.x, r.m))), hi = Math.max(...rows.map(r => Math.max(r.x, r.m)));
        const col = JXC.famColor(com.fam);
        cb.show(E.base({
          grid: { top: 16, right: 22, left: 8, bottom: 8 },
          tooltip: E.itemTip(p => { const r = p.data && p.data.r; if (!r) return ''; return E.tt(`${JXC.cname(r.e)} to ${JXC.cname(r.i)}, ${y}`, [{ name: 'Seller says', value: fmt.usd(r.x) }, { name: 'Buyer says', value: fmt.usd(r.m) }, { name: 'Gap', value: fmt.pct(r.gap) }], 'Click to select the seller'); }),
          xAxis: E.val({ type: 'log', logBase: 10, min: lo * 0.8, max: hi * 1.2, name: 'Seller’s figure', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: C.ink_3 }, axisLabel: { formatter: v => fmt.usd(v) } }),
          yAxis: E.val({ type: 'log', logBase: 10, min: lo * 0.8, max: hi * 1.2, axisLabel: { formatter: v => fmt.usd(v) } }),
          series: [{ type: 'scatter', name: 'Corridors', symbolSize: 9, itemStyle: { color: col, opacity: 0.85, borderColor: C.bg_1, borderWidth: 1 }, data: rows.map(r => ({ value: [r.x, r.m], r, itemStyle: r.e === s.country || r.i === s.country ? { color: C.gold_2 } : undefined })),
            markLine: { silent: true, symbol: 'none', lineStyle: { color: C.ink_3, type: [6, 4], width: 1.5 }, label: { formatter: 'both agree', color: C.ink_3, fontSize: 11.5, position: 'insideEndTop' }, data: [[{ coord: [lo * 0.8, lo * 0.8] }, { coord: [hi * 1.2, hi * 1.2] }]] } }],
        }));
        lastTable = { cols: [{ t: 'Seller', l: 1 }, { t: 'Buyer', l: 1 }, { t: 'Seller says', f: v => fmt.usd(v) }, { t: 'Buyer says', f: v => fmt.usd(v) }, { t: 'Gap' }], sort: 2, rows: rows.map(r => Object.assign([JXC.cname(r.e), JXC.cname(r.i), r.x, r.m, { v: r.gap, el: JXC.delta(r.gap) }], { onclick: () => JXC.set({ country: r.e }) })) };
        ctx.foot('Why they differ: buyers count freight and insurance (CIF), sellers do not (FOB); goods shipped in December arrive in January; stones routed through a hub are booked to the hub by one side and the final buyer by the other; and some entries are confidential or coded differently. ', X.SRC());
      }
      draw();
      if (cb.ch.chart) cb.ch.chart.on('click', p => { const r = p.data && p.data.r; if (r) JXC.set({ country: r.e }); });
      ctx.on((s, keys) => { if (keys.some(k => ['commodity', 'year', 'country'].includes(k))) { draw(); ctx.tableChanged(); } });
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     THB: hubs: re-export ratio and net balance
     ====================================================================== */
  const HUBLIST = ['HKG', 'ARE', 'BEL', 'CHE', 'ISR', 'SGP', 'IND', 'USA', 'THA', 'GBR', 'NLD', 'CHN', 'ITA', 'JPN'];
  JXC.define({
    id: 'tlHubs', code: 'THB', title: 'Trading hubs: in and out', keys: 'trading hubs what comes in and what goes out hubs re-export ratio net balance hong kong dubai antwerp belgium switzerland israel singapore surplus deficit', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let view = store.get('thb.view', 'ratio'), lastTable = null;
      const head = h('div.headline');
      ctx.body.append(X.ctl(JXC.seg([['ratio', 'Exports ÷ imports'], ['bal', 'Net balance']], view, v => { view = v; store.set('thb.view', v); draw(); ctx.tableChanged(); }, 'View')), head);
      const cb = X.chartBox(ctx);
      function draw() {
        const s = JXC.state, code = s.commodity, y = s.year, com = JXC.com(code), tx = X.tot(code, y, 'X'), tm = X.tot(code, y, 'M');
        clear(head);
        ctx.sub(`${com ? com.short : ''} · ${y}`);
        if (!tx || !tm) { cb.empty('No figures for this year', ''); lastTable = null; return; }
        const mx = new Map(tx.top.map(r => [r[0], r[1]])), mm = new Map(tm.top.map(r => [r[0], r[1]]));
        const all = [...new Set([...mx.keys(), ...mm.keys()])].map(iso => ({ iso, x: mx.get(iso) || null, m: mm.get(iso) || null })).map(r => Object.assign(r, { bal: (r.x || 0) - (r.m || 0), ratio: r.x && r.m ? r.x / r.m : null }));
        if (view === 'ratio') {
          const R = all.filter(r => HUBLIST.includes(r.iso) && r.ratio && r.x + r.m >= 50e6).sort((a, b) => a.ratio - b.ratio);
          head.append(h('span.cap', 'Above 1: sells more than it buys (a maker or a re-exporting hub). Near 1: a pass-through hub. Below 1: a final market.'));
          if (!R.length) { cb.empty('Not enough data', ''); lastTable = null; return; }
          cb.show(E.base({
            grid: { top: 10, right: 50, left: 8 },
            tooltip: shadowTip(ps => { const r = R[[].concat(ps)[0].dataIndex]; return E.tt(JXC.cname(r.iso) + ', ' + y, [{ name: 'Exports', value: fmt.usd(r.x) }, { name: 'Imports', value: fmt.usd(r.m) }, { name: 'Exports ÷ imports', value: fmt.x(r.ratio, 2) }, { name: 'Balance', value: fmt.usd(r.bal) }], 'Click to select'); }),
            xAxis: E.val({ type: 'log', logBase: 10, axisLabel: { formatter: v => fmt.x(v, v < 1 ? 1 : 0) } }), yAxis: E.cat(R.map(r => JXC.cname(r.iso))),
            series: [E.hbar('Exports ÷ imports', R.map(r => ({ value: Math.round(r.ratio * 100) / 100, iso: r.iso, itemStyle: { color: JXC.countryColor(r.iso) || C.ink_3 } })), C.ink_3, { label: { show: true, position: 'right', color: C.ink_2, fontSize: 12, formatter: p => fmt.x(p.value, 2) }, markLine: { silent: true, symbol: 'none', lineStyle: { color: C.ink_3, type: [6, 4], width: 1.5 }, label: { formatter: 'balanced', color: C.ink_3, fontSize: 11.5, position: 'insideEndTop' }, data: [{ xAxis: 1 }] } })],
          }));
          lastTable = { cols: [{ t: 'Country', l: 1 }, { t: 'Exports', f: v => fmt.usd(v) }, { t: 'Imports', f: v => fmt.usd(v) }, { t: 'Exports ÷ imports', f: v => fmt.x(v, 2) }, { t: 'Balance', f: v => fmt.usd(v) }], sort: 3, rows: all.filter(r => r.ratio).map(r => Object.assign([JXC.cname(r.iso), r.x, r.m, r.ratio, r.bal], { onclick: () => JXC.set({ country: r.iso }) })) };
        } else {
          const R = all.filter(r => r.x || r.m).sort((a, b) => Math.abs(b.bal) - Math.abs(a.bal)).slice(0, 22).sort((a, b) => a.bal - b.bal), mxv = Math.max(...R.map(r => Math.abs(r.bal)));
          head.append(h('span.cap', 'Exports minus imports, largest either way. Right of zero: net seller; left: net buyer.'));
          cb.show(E.base({
            grid: { top: 10, right: 18, left: 8 },
            tooltip: shadowTip(ps => { const r = R[[].concat(ps)[0].dataIndex]; return E.tt(JXC.cname(r.iso) + ', ' + y, [{ name: 'Exports', value: fmt.usd(r.x) }, { name: 'Imports', value: fmt.usd(r.m) }, { name: 'Balance', value: fmt.usd(r.bal) }], 'Click to select'); }),
            xAxis: E.val({ axisLabel: { formatter: v => fmt.usd(v) } }), yAxis: E.cat(R.map(r => JXC.cname(r.iso)), { axisLabel: { interval: 0 } }),
            series: [E.hbar('Net balance', R.map(r => ({ value: r.bal, iso: r.iso, itemStyle: { color: JXC.diverge(r.bal, mxv), borderRadius: r.bal >= 0 ? [0, 4, 4, 0] : [4, 0, 0, 4] } })), C.ink_3)],
          }));
          lastTable = { cols: [{ t: 'Country', l: 1 }, { t: 'Exports', f: v => fmt.usd(v) }, { t: 'Imports', f: v => fmt.usd(v) }, { t: 'Balance', f: v => fmt.usd(v) }], sort: 3, rows: all.map(r => Object.assign([JXC.cname(r.iso), r.x, r.m, r.bal], { onclick: () => JXC.set({ country: r.iso }) })) };
        }
        if (cb.ch.chart) { cb.ch.chart.off('click'); cb.ch.chart.on('click', p => { if (p.data && p.data.iso) JXC.set({ country: p.data.iso }); }); }
        ctx.foot('Each country’s own export total against its own import total for the year (largest 70 on each side). Hubs with ratios near 1 mostly pass goods through. ', X.SRC());
      }
      draw();
      ctx.on((s, keys) => { if (keys.some(k => ['commodity', 'year'].includes(k))) { draw(); ctx.tableChanged(); } });
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     TSN: seasonality
     ====================================================================== */
  const MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  JXC.define({
    id: 'tlSeason', code: 'TSN', title: 'When in the year trade happens', keys: 'seasonality monthly calendar heat map seasonal profile momentum rolling trailing twelve months run rate usual level', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let view = store.get('tsn.view', 'heat'), rep = store.get('tsn.rep', 'IND'), lastTable = null;
      const repBox = h('span'), head = h('div.headline');
      ctx.body.append(X.ctl(JXC.seg([['heat', 'Calendar'], ['prof', 'Typical year'], ['mom', 'Momentum'], ['ttm', 'Twelve-month total']], view, v => { view = v; store.set('tsn.view', v); draw(); ctx.tableChanged(); }, 'View'), repBox), head);
      const cb = X.chartBox(ctx);
      function draw() {
        const s = JXC.state, code = s.commodity, com = JXC.com(code), isos = X.monIsos(code, s.flow), months = X.months;
        clear(repBox); clear(head);
        if (!isos.length) { cb.empty('Not collected by month', 'Monthly figures are held for diamonds and fine jewellery. Pick one of those above.'); lastTable = null; ctx.sub(com ? com.short : ''); return; }
        const size = i => X.sum(X.mon(code, s.flow, i).v.slice(-12));
        const list = isos.slice().sort((a, b) => size(b) - size(a));
        if (s.country && list.includes(s.country)) rep = s.country;
        if (!list.includes(rep)) rep = list[0];
        repBox.append(h('span.lab', 'Reported by'), JXC.select(list.map(i => [i, JXC.cname(i)]), rep, v => { rep = v; store.set('tsn.rep', v); draw(); ctx.tableChanged(); }, 'Reporting country'));
        const m = X.mon(code, s.flow, rep), v = m.v, col = JXC.famColor(com.fam);
        ctx.sub(`${com.short} · ${X.flowWord(s.flow)} · ${JXC.cname(rep)}`);
        const li = X.lastIdx(v);
        if (li >= 0) {
          const mo = +months[li].slice(5), same = months.map((x, i) => (i < li && +x.slice(5) === mo && isNum(v[i]) ? v[i] : null)).filter(isNum);
          head.append(h('span', h('span.big', fmt.usd(v[li])), h('span.cap', ' in ' + fmt.month(months[li]))));
          if (same.length) { const usual = X.sum(same) / same.length; head.append(h('span', JXC.delta((v[li] / usual - 1) * 100), h('span.cap', ` against its usual ${MONS[mo - 1]} (average of ${same.length} earlier year${same.length > 1 ? 's' : ''}, ${fmt.usd(usual)})`))); }
        }
        if (view === 'heat') {
          const years = [...new Set(months.map(x => x.slice(0, 4)))];
          const data = months.map((x, i) => (isNum(v[i]) ? [+x.slice(5) - 1, years.indexOf(x.slice(0, 4)), v[i]] : null)).filter(Boolean);
          const vals = data.map(d => d[2]);
          cb.show(E.base({
            grid: { top: 10, right: 16, bottom: 44, left: 8 },
            tooltip: E.itemTip(p => E.tt(MONS[p.value[0]] + ' ' + years[p.value[1]], [{ color: p.color, name: JXC.cname(rep), value: fmt.usd(p.value[2]) }])),
            xAxis: E.cat(MONS, { splitArea: { show: false } }), yAxis: E.cat(years, { inverse: true }),
            visualMap: { min: Math.min(...vals), max: Math.max(...vals), calculable: false, orient: 'horizontal', left: 'center', bottom: 0, itemWidth: 10, itemHeight: 140, textStyle: { color: C.ink_3, fontSize: 11.5 }, inRange: { color: [0, 0.25, 0.5, 0.75, 1].map(t => JXC.ramp(col, t)) }, formatter: x => fmt.usd(x) },
            series: [{ type: 'heatmap', data, itemStyle: { borderColor: C.bg_1, borderWidth: 2, borderRadius: 3 }, label: { show: true, color: C.ink_1, fontSize: 11, formatter: p => fmt.compact(p.value[2], 0) } }],
          }));
          lastTable = { cols: [{ t: 'Month', l: 1 }, { t: 'Value', f: x => fmt.usd(x) }], sort: 0, rows: months.map((x, i) => [{ v: x, t: fmt.month(x) }, v[i]]) };
        } else if (view === 'prof') {
          const sp = X.seasonal(months, v);
          if (!sp) { cb.empty('Needs a full calendar year', 'A typical year is worked out from complete January to December years only.'); lastTable = null; return; }
          cb.show(E.base({
            grid: { top: 18, right: 18 },
            tooltip: shadowTip(ps => { const p = [].concat(ps)[0]; return E.tt(p.name, [{ color: col, name: 'Typical level', value: fmt.n(p.value, 0) + ' (100 = an average month)' }], 'From ' + sp.years.join(', ')); }),
            xAxis: E.cat(MONS), yAxis: E.val({ min: 0 }),
            series: [E.bar('Typical level', sp.prof.map(x => Math.round(x * 10) / 10), col, { markLine: E.ref(100, 'average month') })],
          }));
          lastTable = { cols: [{ t: 'Month', l: 1 }, { t: 'Typical level (100 = average)', f: x => fmt.n(x, 1) }], sort: -1, rows: sp.prof.map((x, i) => [MONS[i], x]) };
        } else {
          const ser = view === 'mom' ? X.yoy(X.roll(v, 3)) : X.roll(v, 12);
          const [a, b] = (() => { let i = 0, j = ser.length; while (i < j && !isNum(ser[i])) i++; while (j > i && !isNum(ser[j - 1])) j--; return [i, j]; })();
          if (b - a < 2) { cb.empty('Not enough months', view === 'mom' ? 'Momentum needs fifteen months in a row.' : 'A twelve-month total needs twelve months in a row.'); lastTable = null; return; }
          const M = months.slice(a, b), S = ser.slice(a, b).map(x => (isNum(x) ? Math.round(x * 10) / 10 : null));
          cb.show(E.base({
            grid: { top: 18, right: 18 },
            tooltip: E.tip({ formatter: ps => { const i = [].concat(ps)[0].dataIndex; return E.tt(fmt.month(M[i]), [{ color: col, name: view === 'mom' ? 'Three months against the same three a year earlier' : 'Twelve months to this month', value: view === 'mom' ? fmt.pct(S[i]) : fmt.usd(S[i]) }]); } }),
            xAxis: E.cat(M.map(X.mShort), { boundaryGap: false }), yAxis: E.val({ scale: view === 'ttm', axisLabel: { formatter: view === 'mom' ? (x => (x > 0 ? '+' : '') + x + '%') : (x => fmt.usd(x)) } }),
            series: [E.line(view === 'mom' ? 'Momentum' : 'Twelve-month total', S, col, { connectNulls: false, markLine: view === 'mom' ? E.ref(0, 'no change') : undefined, areaStyle: view === 'ttm' ? { color: JXC.rgba(col, 0.08) } : undefined })],
          }));
          lastTable = { cols: [{ t: 'Month', l: 1 }, { t: view === 'mom' ? 'Three-month change on a year earlier' : 'Twelve-month total', f: x => (view === 'mom' ? fmt.pct(x) : fmt.usd(x)) }], sort: 0, rows: M.map((x, i) => [{ v: x, t: fmt.month(x) }, S[i]]) };
        }
        ctx.foot({ heat: 'Each month’s value as reported. ', prof: 'Each complete year divided by its own monthly average, then averaged across years: 120 means a month usually runs 20% above average. ', mom: 'Momentum: the latest three months against the same three a year earlier. ', ttm: 'Run rate: the sum of the latest twelve months, which removes the season. ' }[view] + `${JXC.cname(rep)}’s own records. `, X.SRC());
      }
      draw();
      ctx.on((s, keys) => { if (keys.some(k => ['commodity', 'flow', 'country'].includes(k))) { draw(); ctx.tableChanged(); } });
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     TSC: country screener
     ====================================================================== */
  JXC.define({
    id: 'tlScreen', code: 'TSC', title: 'Country screener', keys: 'screener countries table sort exports imports balance per carat growth share rank sparkline', w: 12, h: 9, minW: 5, minH: 5,
    render(ctx) {
      let q = '';
      const search = h('input.inp', { type: 'search', placeholder: 'Find a country', 'aria-label': 'Find a country', oninput: JXC.debounce(() => { q = search.value.trim().toLowerCase(); draw(); }, 120) });
      const info = X.note(''), box = h('div', { style: { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' } });
      ctx.body.append(X.ctl(search, info), box);
      function rows() {
        const s = JXC.state, code = s.commodity, y = s.year, py = String(+y - 1), tx = X.tot(code, y, 'X'), tm = X.tot(code, y, 'M'), ys = X.years(code);
        if (!tx && !tm) return [];
        const isos = new Set([...(tx ? tx.top.map(r => r[0]) : []), ...(tm ? tm.top.map(r => r[0]) : [])]);
        const f = s.flow, tf = f === 'X' ? tx : tm, rank = new Map(((tf || { top: [] }).top).map((r, i) => [r[0], i + 1]));
        return [...isos].map(iso => { const x = X.row(code, y, 'X', iso), m = X.row(code, y, 'M', iso), cur = f === 'X' ? x : m, prev = X.row(code, py, f, iso); return { iso, x: x && x[1], m: m && m[1], bal: (x ? x[1] : 0) - (m ? m[1] : 0), xpc: x && X.perCt(x[1], x[2]), mpc: m && X.perCt(m[1], m[2]), g: cur && prev && prev[1] > 0 ? (cur[1] / prev[1] - 1) * 100 : null, sh: cur && tf ? cur[1] / tf.w * 100 : null, rank: rank.get(iso) || null, trend: ys.map(yy => { const r = X.row(code, yy, f, iso); return r ? r[1] : null; }) }; });
      }
      function draw() {
        const s = JXC.state, com = JXC.com(s.commodity), R = rows().filter(r => !q || JXC.cname(r.iso).toLowerCase().includes(q));
        clear(box);
        ctx.sub(`${com ? com.short : ''} · ${s.year} · ranked by ${X.flowWord(s.flow)} · click a row to select`);
        info.textContent = `${R.length} countries`;
        if (!R.length) { box.append(JXC.empty('No country matches', q ? 'Try a shorter search.' : 'No figures for this year.')); return; }
        const mx = Math.max(...R.map(r => r.x || 0)), mm = Math.max(...R.map(r => r.m || 0)), col = JXC.famColor(com && com.fam);
        box.append(JXC.tableView([{ t: 'Country', l: 1 }, { t: 'Exports' }, { t: 'Imports' }, { t: 'Balance' }, { t: 'Export US$/ct' }, { t: 'Import US$/ct' }, { t: 'Growth' }, { t: 'World share' }, { t: 'Rank' }, { t: 'Trend' }],
          R.map(r => Object.assign([
            { v: JXC.cname(r.iso), el: h('span', JXC.countryColor(r.iso) ? h('span.swatch', { style: { background: JXC.countryColor(r.iso) } }) : null, JXC.cname(r.iso)) },
            { v: r.x, el: r.x ? X.cellBar(r.x, mx, col, fmt.usd(r.x)) : '–' }, { v: r.m, el: r.m ? X.cellBar(r.m, mm, col, fmt.usd(r.m)) : '–' },
            { v: r.bal, t: fmt.usd(r.bal) }, { v: r.xpc, t: r.xpc ? '$' + fmt.n(r.xpc, 0) : '–' }, { v: r.mpc, t: r.mpc ? '$' + fmt.n(r.mpc, 0) : '–' },
            { v: r.g, el: JXC.delta(r.g) }, { v: r.sh, t: fmt.share(r.sh) }, { v: r.rank == null ? null : -r.rank, t: r.rank ? '#' + r.rank : '–' }, { v: null, el: JXC.spark(r.trend, { w: 70, h: 18, color: C.ink_2 }) },
          ], { onclick: () => JXC.set({ country: JXC.state.country === r.iso ? null : r.iso }), sel: r.iso === s.country })), { sort: s.flow === 'X' ? 1 : 2 }));
        const sc = box.querySelector('.scroll'); if (sc) { sc.style.flex = '1'; sc.style.minHeight = '0'; }
      }
      draw();
      ctx.on((s, keys) => { if (keys.some(k => ['commodity', 'flow', 'year', 'country'].includes(k))) draw(); });
      ctx.foot('Each country’s own reports. Growth and rank use the chosen direction; growth compares with the year before as that country reported it. Per carat needs 1,000 carats. Trend: every year on file. ', X.SRC());
      return {};
    },
  });

  /* ======================================================================
     TPM: product mix by country
     ====================================================================== */
  JXC.define({
    id: 'tlMix', code: 'TPM', title: 'Product mix by country', keys: 'what each country trades product mix product mix composition lab grown natural rough polished jewellery fashion share by country', w: 6, h: 9, minW: 4, minH: 6,
    render(ctx) {
      let mode = store.get('tpm.mode', 'share'), lastTable = null;
      const head = h('div.headline');
      ctx.body.append(X.ctl(JXC.seg([['share', 'Share of its trade'], ['val', 'Value']], mode, v => { mode = v; store.set('tpm.mode', v); draw(); ctx.tableChanged(); }, 'Show')), head);
      const cb = X.chartBox(ctx);
      function draw() {
        const s = JXC.state, f = s.flow, y = +s.year >= 2022 ? String(s.year) : X.years('710491').slice(-1)[0];
        const tot = new Map();
        for (const c of SIX) for (const r of ((X.tot(c, y, f) || { top: [] }).top)) tot.set(r[0], (tot.get(r[0]) || 0) + r[1]);
        const isos = [...tot.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(x => x[0]).reverse();
        clear(head).append(h('span.cap', 'Fine jewellery includes gold and silver jewellery; fashion jewellery is base-metal and imitation. Hatched: rough.'));
        ctx.sub(`${X.flowWord(f)} · ${y} · 15 largest traders across all six products`);
        if (!isos.length) { cb.empty('No figures', ''); lastTable = null; return; }
        const val = (c, iso) => { const r = X.row(c, y, f, iso); return r ? r[1] : 0; };
        cb.show(E.base({
          legend: E.legend(), grid: { top: 34, right: 18, left: 8 },
          tooltip: shadowTip(ps => { ps = [].concat(ps); const iso = isos[ps[0].dataIndex]; return E.tt(JXC.cname(iso) + ', ' + y, ps.filter(p => p.value > 0).map(p => ({ color: X.pcolor(SIX[p.seriesIndex]), name: p.seriesName, value: fmt.usd(val(SIX[p.seriesIndex], iso)) + (mode === 'share' ? '  (' + fmt.share(p.value) + ')' : '') })), 'Total ' + fmt.usd(tot.get(iso)) + ' · click to select'); }),
          xAxis: E.val(mode === 'share' ? { max: 100, axisLabel: { formatter: X.pctAx } } : { axisLabel: { formatter: v => fmt.usd(v) } }), yAxis: E.cat(isos.map(JXC.cname), { axisLabel: { interval: 0 } }),
          series: SIX.map((c, k) => E.hbar(X.short(c), isos.map(iso => { const v = val(c, iso); return mode === 'share' ? Math.round(v / tot.get(iso) * 1000) / 10 : v; }), X.pcolor(c), { stack: 'mix', barMaxWidth: 18, itemStyle: Object.assign({ borderRadius: k === SIX.length - 1 ? [0, 4, 4, 0] : 0 }, X.isRough(c) ? { decal: X.HATCH } : {}) })),
        }));
        if (cb.ch.chart) { cb.ch.chart.off('click'); cb.ch.chart.on('click', p => { const iso = isos[p.dataIndex]; if (iso) JXC.set({ country: iso }); }); }
        lastTable = { cols: [{ t: 'Country', l: 1 }, ...SIX.map(c => ({ t: X.short(c), f: v => fmt.usd(v) })), { t: 'Total', f: v => fmt.usd(v) }], sort: SIX.length + 1, rows: isos.map(iso => Object.assign([JXC.cname(iso), ...SIX.map(c => val(c, iso) || null), tot.get(iso)], { onclick: () => JXC.set({ country: iso }) })) };
        ctx.foot('Each country’s own reports for each product, same year and direction. Gold and silver jewellery are already inside fine jewellery, so they are not added again. ', X.SRC());
      }
      draw();
      ctx.on((s, keys) => { if (keys.some(k => ['flow', 'year'].includes(k))) { draw(); ctx.tableChanged(); } });
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     TCN: concentration of each trade through time
     ====================================================================== */
  JXC.define({
    id: 'tlConc', code: 'TCN', title: 'How concentrated is each trade', keys: 'concentration herfindahl hhi top three market share dominance products', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let m = store.get('tcn.m', 'hhi'), lastTable = null;
      const head = h('div.headline');
      ctx.body.append(X.ctl(JXC.seg([['hhi', 'Herfindahl index'], ['top3', 'Top-three share'], ['n', 'Countries reporting']], m, v => { m = v; store.set('tcn.m', v); draw(); ctx.tableChanged(); }, 'Measure')), head);
      const cb = X.chartBox(ctx);
      function draw() {
        const f = JXC.state.flow, years = [...new Set(SIX.flatMap(c => X.years(c)))].sort();
        const get = (c, y) => { const t = X.tot(c, y, f); if (!t) return null; const v = t.top.map(r => r[1]); return m === 'hhi' ? Math.round(X.hhi(v, t.w)) : m === 'top3' ? Math.round(X.sum(v.slice(0, 3)) / t.w * 1000) / 10 : t.n; };
        clear(head).append(h('span.cap', m === 'hhi' ? 'Herfindahl: the sum of every country’s squared % share. Under 1,500 is spread out, over 2,500 is concentrated.' : m === 'top3' ? 'Share of the world total held by the three largest countries.' : 'How many countries filed figures: the newest year fills in slowly.'));
        ctx.sub(`${X.who(f)} · every product`);
        cb.show(E.base({
          legend: E.legend(), grid: { top: 34, right: 18 },
          tooltip: E.tip({ formatter: ps => { ps = [].concat(ps).filter(p => p.value != null).sort((a, b) => b.value - a.value); return ps.length ? E.tt(ps[0].name, ps.map(p => ({ color: p.color, name: p.seriesName, value: m === 'top3' ? fmt.share(p.value) : fmt.n(p.value, 0) }))) : ''; } }),
          xAxis: E.cat(years, { boundaryGap: false }), yAxis: E.val({ min: 0, max: m === 'top3' ? 100 : null, axisLabel: { formatter: m === 'top3' ? X.pctAx : (v => fmt.n(v)) } }),
          series: SIX.map(c => E.line(X.short(c), years.map(y => get(c, y)), X.pcolor(c), { showSymbol: true, symbolSize: 6, connectNulls: false, lineStyle: { type: X.isRough(c) ? [6, 4] : 'solid' }, markLine: m === 'hhi' && c === SIX[0] ? { silent: true, symbol: 'none', lineStyle: { color: C.ink_3, type: [6, 4], width: 1.2 }, label: { color: C.ink_3, fontSize: 11.5, position: 'insideEndTop' }, data: [{ yAxis: 1500, label: { formatter: 'spread out below' } }, { yAxis: 2500, label: { formatter: 'concentrated above' } }] } : undefined })),
        }));
        lastTable = { cols: [{ t: 'Product', l: 1 }, ...years.map(y => ({ t: y, f: v => (m === 'top3' ? fmt.share(v) : fmt.n(v)) }))], sort: -1, rows: SIX.map(c => [X.short(c), ...years.map(y => get(c, y))]) };
        ctx.foot(`Worked out from each country’s own ${X.flowWord(f)} figure against the world total of all reporters. Rough is drawn dashed. `, X.SRC());
      }
      draw();
      ctx.on((s, keys) => { if (keys.includes('flow')) { draw(); ctx.tableChanged(); } });
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     TNS: natural supply chain: mined against traded; rough against polished
     ====================================================================== */
  JXC.define({
    id: 'tlNatural', code: 'TNS', title: 'Natural: mined, exported, cut', keys: 'natural diamonds mined exported cut kimberley process production mine value per carat rough exports polished uplift natural supply chain', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let view = store.get('tns.view', 'mine'), lastTable = null;
      const head = h('div.headline');
      ctx.body.append(X.ctl(JXC.seg([['mine', 'Mine value against export value'], ['cut', 'Rough in against polished out']], view, v => { view = v; store.set('tns.view', v); draw(); ctx.tableChanged(); }, 'View')), head);
      const cb = X.chartBox(ctx);
      function draw() {
        clear(head);
        if (view === 'mine') {
          const kp = (JXC.kpRows ? JXC.kpRows() : X.recs('natural_production_country').filter(r => r.iso && r.iso !== 'WLD' && r.unit === 'carats'));
          const R = kp.map(r => { const y = String(X.periodYear(r.period)), ex = X.row(X.NATR, y, 'X', r.iso), e = r.extra || {}; return { iso: r.iso, y, ct: r.value, mpc: e.usd_per_carat, ev: ex && ex[1], ect: ex && ex[2], epc: ex ? X.perCt(ex[1], ex[2], 10000) : null }; }).filter(r => isNum(r.mpc) && r.mpc > 0 && isNum(r.epc));
          ctx.sub(`natural rough · ${R.length ? R[0].y : ''} · value per carat at the mine (Kimberley Process) against at export (customs)`);
          if (!R.length) { cb.empty('Not enough data', 'Needs Kimberley Process figures and rough export carats for the same year.'); lastTable = null; return; }
          head.append(h('span.cap', 'Above the line: stones leave the country worth more a carat than recorded at the mine, often because sorting, sales hubs or other countries’ stones are mixed in. Dot size: carats mined.'));
          const lo = Math.min(...R.flatMap(r => [r.mpc, r.epc])), hi = Math.max(...R.flatMap(r => [r.mpc, r.epc])), maxCt = Math.max(...R.map(r => r.ct));
          cb.show(E.base({
            grid: { top: 16, right: 22, left: 8, bottom: 8 },
            tooltip: E.itemTip(p => { const r = p.data && p.data.r; if (!r) return ''; return E.tt(JXC.cname(r.iso) + ', ' + r.y, [{ name: 'Carats mined', value: fmt.compact(r.ct) }, { name: 'Mine value a carat (KP)', value: '$' + fmt.n(r.mpc, 0) }, { name: 'Rough export value a carat', value: '$' + fmt.n(r.epc, 0) }, { name: 'Rough exports', value: fmt.usd(r.ev) + ', ' + fmt.compact(r.ect) + ' ct' }], 'Click to select'); }),
            xAxis: E.val({ type: 'log', logBase: 10, min: lo * 0.7, max: hi * 1.4, name: 'At the mine, US$ a carat', nameLocation: 'middle', nameGap: 26, nameTextStyle: { color: C.ink_3 }, axisLabel: { formatter: v => '$' + fmt.compact(v) } }),
            yAxis: E.val({ type: 'log', logBase: 10, min: lo * 0.7, max: hi * 1.4, axisLabel: { formatter: v => '$' + fmt.compact(v) } }),
            series: [{ type: 'scatter', name: 'Producers', data: R.map(r => ({ value: [r.mpc, r.epc], r, symbolSize: 7 + 26 * Math.sqrt(r.ct / maxCt) })), itemStyle: { color: C.s2, opacity: 0.8, borderColor: C.bg_1, borderWidth: 1 }, label: { show: true, position: 'right', color: C.ink_2, fontSize: 11.5, formatter: p => JXC.cname(p.data.r.iso) }, labelLayout: { hideOverlap: true },
              markLine: { silent: true, symbol: 'none', lineStyle: { color: C.ink_3, type: [6, 4], width: 1.5 }, label: { formatter: 'same value', color: C.ink_3, fontSize: 11.5, position: 'insideEndTop' }, data: [[{ coord: [lo * 0.7, lo * 0.7] }, { coord: [hi * 1.4, hi * 1.4] }]] } }],
          }));
          if (cb.ch.chart) { cb.ch.chart.off('click'); cb.ch.chart.on('click', p => { const r = p.data && p.data.r; if (r) JXC.set({ country: r.iso }); }); }
          lastTable = { cols: [{ t: 'Producer', l: 1 }, { t: 'Year', l: 1 }, { t: 'Carats mined', f: v => fmt.compact(v) }, { t: 'Mine US$/ct', f: v => fmt.n(v, 0) }, { t: 'Export US$/ct', f: v => fmt.n(v, 0) }, { t: 'Rough exports', f: v => fmt.usd(v) }], sort: 2, rows: R.map(r => Object.assign([JXC.cname(r.iso), r.y, r.ct, r.mpc, r.epc, r.ev], { onclick: () => JXC.set({ country: r.iso }) })) };
          ctx.foot('Mine value: Kimberley Process annual statistics (research ledger). Export value: the country’s own rough exports (HS 7102.31) ÷ carats, same year, at least 10,000 carats. ', X.SRC());
        } else {
          const y = JXC.state.year && +JXC.state.year >= 2018 ? String(JXC.state.year) : JXC.bestYear(X.NAT);
          const isos = new Set(((X.tot(X.NAT, y, 'X') || { top: [] }).top).slice(0, 30).map(r => r[0]));
          const R = [...isos].map(iso => { const r = X.row(X.NATR, y, 'M', iso), p = X.row(X.NAT, y, 'X', iso); return { iso, rpc: r && X.perCt(r[1], r[2], 10000), ppc: p && X.perCt(p[1], p[2], 10000), pv: p && p[1] }; }).filter(r => r.rpc && r.ppc && r.ppc / r.rpc < 60 && r.rpc / r.ppc < 60).sort((a, b) => a.pv - b.pv).slice(-14);
          ctx.sub(`natural · ${y} · per carat: rough bought in (open dot) against polished sold out (filled dot)`);
          if (!R.length) { cb.empty('Not enough data', ''); lastTable = null; return; }
          head.append(h('span.cap', 'A proxy for value added in cutting and trading; cutting removes much of each stone’s weight, and hubs re-sell polished they did not cut.'));
          cb.show(E.base({
            legend: E.legend(), grid: { top: 34, right: 22, left: 8 },
            tooltip: shadowTip(ps => { const r = R[[].concat(ps)[0].dataIndex]; return E.tt(JXC.cname(r.iso) + ', ' + y, [{ color: C.s2, name: 'Rough imported', value: '$' + fmt.n(r.rpc, 0) + ' a carat' }, { color: C.s2, name: 'Polished exported', value: '$' + fmt.n(r.ppc, 0) + ' a carat' }, { name: 'Polished ÷ rough', value: fmt.x(r.ppc / r.rpc, 1) }, { name: 'Polished exports', value: fmt.usd(r.pv) }]); }),
            xAxis: E.val({ type: 'log', logBase: 10, axisLabel: { formatter: v => '$' + fmt.compact(v) } }), yAxis: E.cat(R.map(r => JXC.cname(r.iso)), { axisLabel: { interval: 0 } }),
            series: [{ type: 'custom', name: 'Gap', silent: true, renderItem: (p, api) => { const a = api.coord([api.value(0), api.value(2)]), b = api.coord([api.value(1), api.value(2)]); return { type: 'line', shape: { x1: a[0], y1: a[1], x2: b[0], y2: b[1] }, style: { stroke: C.ink_3, lineWidth: 2, opacity: 0.6 } }; }, data: R.map((r, i) => [r.rpc, r.ppc, i]), encode: { x: [0, 1], y: 2 }, z: 1 },
              { type: 'scatter', name: 'Rough imported', symbol: 'emptyCircle', symbolSize: 10, itemStyle: { color: C.s2, borderWidth: 2 }, data: R.map(r => r.rpc).map((v, i) => [v, i]), z: 3 },
              { type: 'scatter', name: 'Polished exported', symbol: 'circle', symbolSize: 10, itemStyle: { color: C.s2, borderColor: C.bg_1, borderWidth: 1.5 }, data: R.map(r => r.ppc).map((v, i) => [v, i]), z: 3 }],
          }));
          lastTable = { cols: [{ t: 'Country', l: 1 }, { t: 'Rough in US$/ct', f: v => fmt.n(v, 0) }, { t: 'Polished out US$/ct', f: v => fmt.n(v, 0) }, { t: 'Ratio', f: v => fmt.x(v, 1) }, { t: 'Polished exports', f: v => fmt.usd(v) }], sort: 4, rows: R.map(r => Object.assign([JXC.cname(r.iso), r.rpc, r.ppc, r.ppc / r.rpc, r.pv], { onclick: () => JXC.set({ country: r.iso }) })) };
          ctx.foot('Each country’s own records: natural rough imports (HS 7102.31) and polished exports (HS 7102.39) ÷ carats, at least 10,000 carats each; ratios beyond 60× are treated as unit errors. ', X.SRC());
        }
      }
      draw();
      ctx.on((s, keys) => { if (keys.includes('year') && view === 'cut') { draw(); ctx.tableChanged(); } });
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     TIN: India's gem and jewellery export statistics (GJEPC)
     ====================================================================== */
  const catCol = m => (/lab-grown/i.test(m) ? C.s1 : /diamond/i.test(m) ? C.s2 : /jewellery/i.test(m) ? C.s3 : /gemstone/i.test(m) ? C.s4 : C.mute);
  JXC.define({
    id: 'tlIndia', code: 'TIN', title: 'India’s exports (GJEPC)', keys: 'india’s gem and jewellery exports gjepc india gjepc exports monthly categories lab grown cut polished gold jewellery silver destinations uae hong kong usa', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      const recs = X.recs('india_exports').filter(r => isNum(r.value) && r.unit === 'USD');
      if (!recs.length) { ctx.body.append(JXC.empty('No GJEPC figures yet', 'They are part of the research ledger.')); return {}; }
      const nOf = p => recs.filter(r => r.period === p).length, periods = [...new Set(recs.map(r => r.period))].sort((a, b) => (/^FY/.test(b) - /^FY/.test(a)) || (nOf(b) - nOf(a)) || String(b).localeCompare(String(a)));
      let per = store.get('tin.per', periods[0]), side = store.get('tin.side', 'cat'), lastTable = null;
      if (!periods.includes(per)) per = periods[0];
      const head = h('div.headline'), perBox = h('span');
      ctx.body.append(X.ctl(JXC.seg([['cat', 'By category'], ['dest', 'By destination']], side, v => { side = v; store.set('tin.side', v); draw(); ctx.tableChanged(); }, 'Split'), perBox), head);
      const cb = X.chartBox(ctx);
      function draw() {
        const isDest = r => /exports to/i.test(r.metric);
        const pool = recs.filter(r => (side === 'dest' ? isDest(r) : !isDest(r) && !/^India gross gem and jewellery exports$/i.test(r.metric) && !/plain and studded/i.test(r.metric)));
        const ps = periods.filter(p => pool.some(r => r.period === p));
        if (!ps.includes(per)) per = ps[0];
        clear(perBox).append(JXC.select(ps.map(p => [p, p.replace(/^(\d{4})-(\d{2})$/, (m, y, mo) => fmt.month(m))]), per, v => { per = v; store.set('tin.per', v); draw(); ctx.tableChanged(); }, 'Period'));
        const R = pool.filter(r => r.period === per).sort((a, b) => a.value - b.value);
        const total = recs.find(r => r.period === per && /^India gross gem and jewellery exports$/i.test(r.metric));
        clear(head);
        if (total) head.append(h('span', h('span.big', fmt.usd(total.value)), h('span.cap', ' gross exports '), JXC.delta(total.yoy), h('span.cap', ' on a year earlier')));
        ctx.sub(`${per} · ${side === 'dest' ? 'largest destinations' : 'by product'} · year-on-year change as GJEPC states it`);
        if (!R.length) { cb.empty('No figures for this period', ''); lastTable = null; return; }
        const name = r => r.metric.replace(/^India (gem and jewellery )?/i, '').replace(/^exports to the /i, 'To the ').replace(/^exports to /i, 'To ').replace(/^./, c => c.toUpperCase());
        cb.show(E.base({
          grid: { top: 10, right: 110, left: 8 },
          tooltip: shadowTip(ps2 => { const r = R[[].concat(ps2)[0].dataIndex]; return E.tt(name(r) + ', ' + r.period, [{ color: catCol(r.metric), name: 'Value', value: fmt.usd(r.value) }, isNum(r.yoy) ? { name: 'On a year earlier', value: fmt.pct(r.yoy) } : null, { name: 'Source', value: r.src || '' }]); }),
          xAxis: E.val({ axisLabel: { formatter: v => fmt.usd(v) } }), yAxis: E.cat(R.map(name), { axisLabel: { width: 170, overflow: 'truncate', interval: 0 } }),
          series: [E.hbar('Value', R.map(r => ({ value: r.value, itemStyle: { color: side === 'dest' ? C.ink_3 : catCol(r.metric) } })), C.ink_3, { label: { show: true, position: 'right', color: C.ink_2, fontSize: 12, formatter: p => { const r = R[p.dataIndex]; return fmt.usd(r.value) + (isNum(r.yoy) ? '  ' + fmt.pct(r.yoy, 0) : ''); } } })],
        }));
        lastTable = { cols: [{ t: 'What', l: 1 }, { t: 'Period', l: 1 }, { t: 'Value', f: v => fmt.usd(v) }, { t: 'On a year earlier' }, { t: 'Source', l: 1 }], sort: 2, rows: pool.map(r => [name(r), r.period, r.value, { v: r.yoy, el: JXC.delta(r.yoy) }, { v: r.src, el: JXC.srcLink(r.src || 'source', r.url) }]) };
        ctx.foot('Gem and Jewellery Export Promotion Council (India) statistics, as recorded in the research ledger. Colours: lab-grown, natural diamonds, jewellery, gemstones. Rough lines are imports. ');
      }
      draw();
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     TFE: form of export: loose stones or finished jewellery
     ====================================================================== */
  const FORM = [
    ['710231', 'Natural rough'], ['710421', 'Lab-grown rough'],
    ['710239', 'Natural polished'], ['710491', 'Lab-grown polished'],
    ['7113', 'Jewellery (HS 7113)'],
  ];
  const FORM_WHO = ['WLD', 'IND', 'HKG', 'USA', 'BEL', 'ISR', 'CHN', 'THA', 'CHE', 'ITA'];
  const J7113 = 'HS 7113 is all jewellery of gold, silver or platinum, with or without stones: customs codes do not say which pieces carry diamonds, so it is not “diamond jewellery”.';
  const gjCol = m => (/lab-grown/i.test(m) ? C.s1 : /diamond/i.test(m) ? C.s2 : /gemstone/i.test(m) ? C.s4 : C.s3);
  JXC.define({
    id: 'tlForm', code: 'TFE', title: 'Loose or set in jewellery', keys: 'form of export loose stones finished jewellery studded set rough polished share 7113 how diamonds leave india exporters ranking gjepc plain studded gold silver platinum', w: 6, h: 8, minW: 4, minH: 6,
    render(ctx) {
      let view = store.get('tfe.view', 'share'), who = store.get('tfe.who', 'IND'), per = store.get('tfe.per', ''), lastTable = null;
      const head = h('div.headline'), whoBox = h('span');
      ctx.body.append(X.ctl(JXC.select([['share', 'Share by year'], ['val', 'Value by year'], ['month', 'Latest months'], ['rank', 'Ranking: share as jewellery'], ['india', 'India in detail (GJEPC)']], view, v => { view = v; store.set('tfe.view', v); draw(); ctx.tableChanged(); }, 'View'), whoBox), head);
      const cb = X.chartBox(ctx);
      const years = () => X.years('710491').filter(y => FORM.every(([c]) => X.tot(c, y, 'X')));
      const val = (c, y, iso) => { const t = X.tot(c, y, 'X'); if (!t) return null; if (iso === 'WLD') return t.w; const r = t.top.find(q => q[0] === iso); return r ? r[1] : 0; };
      const tip = f => E.tip({ trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,.04)' } }, formatter: f });
      const series = (data, o) => FORM.map(([c, n], k) => E.bar(n, data(c), X.pcolor(c), Object.assign({ stack: 'form', barMaxWidth: 34, itemStyle: Object.assign({ borderRadius: k === FORM.length - 1 ? [4, 4, 0, 0] : 0 }, X.isRough(c) ? { decal: X.HATCH } : {}) }, o || {})));
      function byYear() {
        whoBox.append(JXC.select(FORM_WHO.map(i => [i, i === 'WLD' ? 'World (all reporters)' : JXC.cname(i)]), who, v => { who = v; store.set('tfe.who', v); draw(); ctx.tableChanged(); }, 'Exporter'));
        const ys = years(), tot = y => X.sum(FORM.map(([c]) => val(c, y, who) || 0));
        const nm = who === 'WLD' ? 'World' : JXC.cname(who), share = view === 'share';
        ctx.sub(`${nm} · exports by form, ${ys[0]} to ${ys[ys.length - 1]} · ${share ? 'share of the five' : 'US dollars'}`);
        if (!ys.length || !ys.some(y => tot(y) > 0)) { cb.empty('No figures', `${nm} has not reported these products.`); lastTable = null; return; }
        const ly = [...ys].reverse().find(y => tot(y) > 0), js = val('7113', ly, who) / tot(ly) * 100;
        head.append(h('span', h('span.big', fmt.share(js)), h('span.cap', ` left ${nm === 'World' ? 'the reporting countries' : nm} as finished jewellery in ${ly}; the rest as loose stones`)));
        cb.show(E.base({
          legend: E.legend(), grid: { top: 34, right: 18 },
          tooltip: tip(ps => { const y = ys[[].concat(ps)[0].dataIndex]; return E.tt(nm + ', ' + y, FORM.map(([c, n]) => ({ color: X.pcolor(c), name: n, value: fmt.usd(val(c, y, who)) + '  (' + fmt.share(val(c, y, who) / tot(y) * 100) + ')' })), 'Total ' + fmt.usd(tot(y))); }),
          xAxis: E.cat(ys), yAxis: E.val(share ? { max: 100, axisLabel: { formatter: X.pctAx } } : { axisLabel: { formatter: v => fmt.usd(v) } }),
          series: series(c => ys.map(y => { const v = val(c, y, who) || 0, t = tot(y); return share ? (t ? Math.round(v / t * 1000) / 10 : null) : v; })),
        }));
        lastTable = { cols: [{ t: 'Year', l: 1 }, ...FORM.map(([, n]) => ({ t: n, f: v => fmt.usd(v) })), { t: 'Jewellery share', f: v => fmt.share(v) }], sort: 0, rows: ys.map(y => [y, ...FORM.map(([c]) => val(c, y, who)), tot(y) ? val('7113', y, who) / tot(y) * 100 : null]) };
        ctx.foot(`${who === 'WLD' ? 'Sum of all reporting countries’ own export figures; the newest year fills in slowly as countries report. ' : nm + '’s own export records. '}Years start in 2022, when lab-grown got its own codes. ${J7113} `, X.SRC());
      }
      function byMonth() {
        const opts = FORM_WHO.filter(i => i !== 'WLD' && FORM.some(([c]) => X.mon(c, 'X', i)));
        if (!opts.includes(who)) who = opts[0] || 'IND';
        whoBox.append(JXC.select(opts.map(i => [i, JXC.cname(i)]), who, v => { who = v; store.set('tfe.who', v); draw(); ctx.tableChanged(); }, 'Exporter'));
        const M = FORM.map(([c]) => (X.mon(c, 'X', who) || { v: [] }).v), tot = X.months.map((m, i) => X.sum(M.map(a => a[i] || 0)));
        const last = X.lastPos(tot), first = Math.max(0, last - 23), idx = []; for (let i = first; i <= last; i++) idx.push(i);
        ctx.sub(`${JXC.cname(who)} · exports by form, month by month · US dollars`);
        if (last < 0) { cb.empty('No monthly figures', 'Monthly figures exist only for some reporters.'); lastTable = null; return; }
        const k = idx[idx.length - 1], js = (M[4][k] || 0) / tot[k] * 100;
        head.append(h('span', h('span.big', fmt.share(js)), h('span.cap', ` as finished jewellery in ${fmt.month(X.months[k])}`)));
        cb.show(E.base({
          legend: E.legend(), grid: { top: 34, right: 18 },
          tooltip: tip(ps => { const i = idx[[].concat(ps)[0].dataIndex]; return E.tt(fmt.month(X.months[i]), FORM.map(([c, n], j) => ({ color: X.pcolor(c), name: n, value: fmt.usd(M[j][i]) })), 'Total ' + fmt.usd(tot[i])); }),
          xAxis: E.cat(idx.map(i => X.mShort(X.months[i]))), yAxis: E.val({ axisLabel: { formatter: v => fmt.usd(v) } }),
          series: series(c => { const j = FORM.findIndex(f => f[0] === c); return idx.map(i => (isNum(M[j][i]) ? M[j][i] : null)); }, { barMaxWidth: 16 }),
        }));
        lastTable = { cols: [{ t: 'Month', l: 1 }, ...FORM.map(([, n]) => ({ t: n, f: v => fmt.usd(v) })), { t: 'Total', f: v => fmt.usd(v) }], sort: 0, rows: idx.map(i => [{ v: X.months[i], t: fmt.month(X.months[i]) }, ...M.map(a => a[i]), tot[i]]) };
        ctx.foot(`${JXC.cname(who)}’s own monthly export records, last 24 reported months; months not yet reported are left off. ${J7113} `, X.SRC());
      }
      function rank() {
        const ys = years(), y = JXC.state.year && ys.includes(String(JXC.state.year)) ? String(JXC.state.year) : ys[ys.length - 2] || ys[ys.length - 1];
        const isos = [...new Set(FORM.flatMap(([c]) => ((X.tot(c, y, 'X') || {}).top || []).map(r => r[0])))];
        const MIN = 1e9;
        const R = isos.map(iso => { const v = FORM.map(([c]) => val(c, y, iso) || 0), t = X.sum(v); return { iso, v, t, s: t ? v[4] / t * 100 : null }; }).filter(r => r.t >= MIN && r.v[4] > 0).sort((a, b) => b.t - a.t).slice(0, 16).sort((a, b) => a.s - b.s);
        ctx.sub(`Exports · ${y} · share leaving as finished jewellery (HS 7113) rather than loose diamonds · the 16 largest exporters across the five`);
        if (!R.length) { cb.empty('Not enough data', ''); lastTable = null; return; }
        head.append(h('span.cap', 'Low: mostly loose stones (cutting and trading centres). High: mostly finished jewellery.'));
        cb.show(E.base({
          grid: { top: 10, right: 56, left: 8 },
          tooltip: tip(ps => { const r = R[[].concat(ps)[0].dataIndex]; return E.tt(JXC.cname(r.iso) + ', ' + y, [...FORM.map(([c, n], j) => ({ color: X.pcolor(c), name: n, value: fmt.usd(r.v[j]) })), { name: 'Jewellery share', value: fmt.share(r.s) }], 'Click to select'); }),
          xAxis: E.val({ max: 100, axisLabel: { formatter: X.pctAx } }), yAxis: E.cat(R.map(r => JXC.cname(r.iso)), { axisLabel: { interval: 0 } }),
          series: [E.hbar('Share as jewellery', R.map(r => Math.round(r.s * 10) / 10), C.s3, { label: { show: true, position: 'right', color: C.ink_2, fontSize: 11.5, formatter: p => fmt.share(p.value) } })],
        }));
        if (cb.ch.chart) { cb.ch.chart.off('click'); cb.ch.chart.on('click', p => { const r = R[p.dataIndex]; if (r) JXC.set({ country: r.iso }); }); }
        lastTable = { cols: [{ t: 'Exporter', l: 1 }, ...FORM.map(([, n]) => ({ t: n, f: v => fmt.usd(v) })), { t: 'Jewellery share', f: v => fmt.share(v) }], sort: 6, rows: R.map(r => Object.assign([JXC.cname(r.iso), ...r.v, r.s], { onclick: () => JXC.set({ country: r.iso }) })) };
        ctx.foot(`Each country’s own export figures for the five products, ${y}. The UAE does not report to UN Comtrade for these years, so Dubai is missing. ${J7113} `, X.SRC());
      }
      function india() {
        const recs = X.recs('india_exports').filter(r => isNum(r.value) && r.unit === 'USD' && /^India (studded gold|plain gold|silver|platinum) jewellery exports$|^India cut and polished diamond exports$|^India polished lab-grown diamond exports$|^India coloured gemstone exports$/i.test(r.metric));
        const ps = [...new Set(recs.map(r => r.period))].filter(p => recs.some(r => r.period === p && /studded/i.test(r.metric))).sort((a, b) => (/^FY/.test(b) - /^FY/.test(a)) || String(b).localeCompare(String(a)));
        if (!ps.length) { cb.empty('No GJEPC figures', 'They are part of the research ledger.'); lastTable = null; return; }
        if (!ps.includes(per)) per = ps[0];
        whoBox.append(JXC.select(ps.map(p => [p, /^\d{4}-\d{2}$/.test(p) ? fmt.month(p) : p]), per, v => { per = v; store.set('tfe.per', v); draw(); ctx.tableChanged(); }, 'Period'));
        const R = recs.filter(r => r.period === per).sort((a, b) => a.value - b.value);
        const name = r => r.metric.replace(/^India /, '').replace(/ exports$/, '').replace(/^./, c => c.toUpperCase());
        const set = R.filter(r => /jewellery/i.test(r.metric)), loose = R.filter(r => !/jewellery/i.test(r.metric));
        ctx.sub(`India · ${per} · GJEPC export categories, US dollars · year-on-year change as GJEPC states it`);
        head.append(h('span', h('span.swatch', { style: { background: C.s3 } }), h('span.cap', 'jewellery '), h('b', fmt.usd(X.sum(set.map(r => r.value))))), h('span', h('span.cap', 'loose stones '), h('b', fmt.usd(X.sum(loose.map(r => r.value))))));
        cb.show(E.base({
          grid: { top: 10, right: 120, left: 8 },
          tooltip: tip(ps2 => { const r = R[[].concat(ps2)[0].dataIndex]; return E.tt(name(r) + ', ' + r.period, [{ color: gjCol(r.metric), name: 'Value', value: fmt.usd(r.value) }, isNum(r.yoy) ? { name: 'On a year earlier', value: fmt.pct(r.yoy) } : null, { name: 'Source', value: r.src || '' }]); }),
          xAxis: E.val({ axisLabel: { formatter: v => fmt.usd(v) } }), yAxis: E.cat(R.map(name), { axisLabel: { width: 170, overflow: 'truncate', interval: 0 } }),
          series: [E.hbar('Value', R.map(r => ({ value: r.value, itemStyle: { color: gjCol(r.metric) } })), C.s3, { label: { show: true, position: 'right', color: C.ink_2, fontSize: 12, formatter: p => { const r = R[p.dataIndex]; return fmt.usd(r.value) + (isNum(r.yoy) ? '  ' + fmt.pct(r.yoy, 0) : ''); } } })],
        }));
        lastTable = { cols: [{ t: 'Category', l: 1 }, { t: 'Period', l: 1 }, { t: 'Value', f: v => fmt.usd(v) }, { t: 'On a year earlier' }, { t: 'Source', l: 1 }], sort: 2, rows: R.map(r => [name(r), r.period, r.value, { v: r.yoy, el: JXC.delta(r.yoy) }, { v: r.src, el: JXC.srcLink(r.src || 'source', r.url) }]) };
        ctx.foot('GJEPC statistics in the research ledger. Studded gold jewellery is set with diamonds or other stones; GJEPC does not publish lab-grown-set jewellery as its own line. Colours: jewellery, natural diamonds, lab-grown, gemstones. ');
      }
      function draw() {
        clear(head); clear(whoBox);
        if (view === 'month') byMonth(); else if (view === 'rank') rank(); else if (view === 'india') india(); else byYear();
      }
      draw();
      ctx.on((s, keys) => { if (keys.includes('year') && view === 'rank') { draw(); ctx.tableChanged(); } });
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ---------- the workspace ---------- */
  JXC.addWorkspace({
    id: 'tradelab', name: 'Trade analytics', icon: 'matrix', filters: ['trade'],
    desc: 'Every product cut every way: corridors, both sides of each trade, hubs, seasons, concentration and a country screener.',
    layout: [
      ['tlMatrix', 0, 0, 7, 9], ['tlMovers', 7, 0, 5, 9],
      ['tlScreen', 0, 9, 12, 9],
      ['tlSeason', 0, 18, 6, 8], ['tlHubs', 6, 18, 6, 8],
      ['tlMirror', 0, 26, 6, 8], ['tlMix', 6, 26, 6, 8],
      ['tlConc', 0, 34, 6, 8], ['tlNatural', 6, 34, 6, 8],
      ['tlIndia', 0, 42, 6, 8], ['tlForm', 6, 42, 6, 8],
    ],
  }, 'markets');
})();
