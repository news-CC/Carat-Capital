/* Markets panels: company screener, price chart, market map, valuation scatter, company profile. Source: Yahoo Finance. */
(function () {
  'use strict';
  const { h, clear, fmt, C, E, store, isNum } = JXC, D = JXC.data;
  const M = D.markets || { equities: [], benchmarks: [], metals: [], fxBoard: [], segments: [], indices: null, notInFeed: [] };
  const EQ = M.equities || [];
  const LGD = ['No lab-grown business of note', 'A small lab-grown business', 'Some lab-grown business', 'A large lab-grown business', 'Lab-grown is the core business'];
  const SALES_BASED = ['evRev', 'revG', 'ps', 'rev'];
  const median = a => { const v = a.filter(isNum).sort((x, y) => x - y); if (!v.length) return null; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
  const quantile = (a, q) => { const v = a.filter(isNum).sort((x, y) => x - y); if (!v.length) return null; const i = (v.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return v[lo] + (v[hi] - v[lo]) * (i - lo); };
  const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : null);
  const lum = hex => { const x = hex.replace('#', ''); const [r, g, b] = [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const dateLabel = (n, long) => { const d = new Date(n * 864e5), mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()]; return long ? d.getUTCDate() + ' ' + mo + ' ' + d.getUTCFullYear() : d.getUTCDate() + ' ' + mo + ' ' + String(d.getUTCFullYear()).slice(2); };
  function segChips(current, onPick) {
    const box = h('div.chips');
    const add = (k, label, n, color) => box.append(h('button', { type: 'button', dataset: { k }, 'aria-pressed': String(current === k), title: k === 'all' ? 'Every company' : JXC.segName(k), onclick: () => onPick(k) }, color ? h('span.swatch', { style: { background: color } }) : null, label, h('small', String(n))));
    add('all', 'All', EQ.length);
    for (const k of JXC.segOrder) { const n = EQ.filter(e => e.seg === k).length; if (n) add(k, JXC.segName(k, true), n, JXC.segColor(k)); }
    box.paint = v => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === v)));
    return box;
  }

  /* ---------- EQS: screener ---------- */
  JXC.define({
    id: 'screen', code: 'EQS', title: 'Company screener', keys: 'equities stocks shares screener companies list valuation multiples', w: 7, h: 7, minW: 4, minH: 3,
    render(ctx) {
      let q = '', lgdOnly = store.get('screen.lgd', false), sort = store.get('screen.sort', { k: 'mcap', d: -1 });
      const pos52 = e => (isNum(e.px) && isNum(e.hi52) && isNum(e.lo52) && e.hi52 > e.lo52 ? Math.max(0, Math.min(100, (e.px - e.lo52) / (e.hi52 - e.lo52) * 100)) : null);
      const COLS = [
        { k: 'name', t: 'Company', l: 1, get: e => e.n, cell: e => [h('span.swatch', { style: { background: JXC.segColor(e.seg) }, title: JXC.segName(e.seg) }), h('span.cn', e.n), h('span.sy', ' ' + e.s), e.stale ? h('span.tag', { style: { marginLeft: '6px' }, title: 'No trade in the price feed for more than a week' }, 'no recent trades') : null] },
        { k: 'c', t: 'Based in', l: 1, get: e => JXC.cname(e.c), cell: e => JXC.cname(e.c), tip: 'Country of the head office' },
        { k: 'px', t: 'Price', get: e => e.px, cell: e => [fmt.px(e.px), h('span.sy', ' ' + (e.ccy || ''))], tip: 'Latest share price in its own currency' },
        { k: 'd1', t: '1D', get: e => e.chg, cell: e => JXC.delta(e.chg, 2), tip: 'Change in the latest session' },
        { k: 'perf', t: () => JXC.perfName(JXC.state.perf)[1], get: e => JXC.perfOf(e, JXC.state.perf), cell: e => JXC.delta(JXC.perfOf(e, JXC.state.perf)), tip: 'Share price change over the period chosen above, in its own currency' },
        { k: 'mcap', t: 'Market value', get: e => e.mcapUsd, cell: e => fmt.usd(e.mcapUsd), tip: 'Value of all shares, in US dollars' },
        { k: 'pe', t: 'P/E', get: e => e.pe, cell: e => fmt.x(e.pe), tip: 'Share price divided by the last twelve months of earnings per share' },
        { k: 'evEbitda', t: 'EV/EBITDA', get: e => e.evEbitda, cell: e => fmt.x(e.evEbitda), tip: 'Enterprise value (market value plus net debt) divided by operating profit before depreciation' },
        { k: 'evRev', t: 'EV/Sales', get: e => (e.flag ? null : e.evRev), cell: e => (e.flag ? '–' : fmt.x(e.evRev, 2)), tip: 'Enterprise value divided by twelve months of sales' },
        { k: 'rev', t: 'Sales', get: e => (e.flag ? null : e.revUsd), cell: e => (e.flag ? h('span.muted', { title: e.note || '' }, 'see note') : fmt.usd(e.revUsd)), tip: 'Sales over the last twelve months, in US dollars' },
        { k: 'revG', t: 'Sales growth', get: e => (e.flag ? null : e.revG), cell: e => (e.flag ? '–' : JXC.delta(e.revG)), tip: 'Latest quarter against the same quarter a year earlier' },
        { k: 'gm', t: 'Gross margin', get: e => e.gm, cell: e => fmt.share(e.gm), tip: 'Gross profit as a share of sales' },
        { k: 'om', t: 'Op. margin', get: e => e.om, cell: e => fmt.share(e.om), tip: 'Operating profit as a share of sales' },
        { k: 'divY', t: 'Dividend', get: e => e.divY, cell: e => fmt.share(e.divY, 2), tip: 'Dividend yield' },
        { k: 'range', t: '52-week range', get: pos52, cell: e => { const p = pos52(e); return p == null ? '–' : h('div.meter', { style: { width: '70px', display: 'inline-block', verticalAlign: 'middle' }, title: `Low ${fmt.px(e.lo52)}, high ${fmt.px(e.hi52)}. Now ${fmt.n(p, 0)}% of the way from low to high.` }, h('i', { style: { width: p.toFixed(0) + '%', background: C.gold } })); }, tip: 'Where the price sits between its lowest and highest of the past year' },
        { k: 'lgd', t: 'Lab-grown', get: e => e.lgd || 0, cell: e => (e.lgd ? h('span', { title: LGD[e.lgd], style: { letterSpacing: '1px', color: C.ink_2 } }, '●'.repeat(e.lgd) + '○'.repeat(4 - e.lgd)) : h('span.muted', '–')), tip: 'How much of the business is lab-grown diamonds, on our own scale of 0 to 4' },
        { k: 'trend', t: '3 months', get: e => (e.perf ? e.perf.m3 : null), cell: e => JXC.spark(e.spark, { w: 64, h: 16 }), tip: 'Daily closing prices over about three months' },
      ];
      const chips = segChips(JXC.state.segment, k => JXC.set({ segment: k }));
      const search = h('input.inp', { type: 'search', placeholder: 'Find a company', 'aria-label': 'Find a company', oninput: JXC.debounce(() => { q = search.value.trim().toLowerCase(); draw(); }, 120) });
      const lgdBtn = h('button', { type: 'button', 'aria-pressed': String(lgdOnly), title: 'Only companies with a real lab-grown business (2 or more on our scale)', onclick: () => { lgdOnly = !lgdOnly; store.set('screen.lgd', lgdOnly); lgdBtn.setAttribute('aria-pressed', String(lgdOnly)); draw(); } }, 'Lab-grown exposure');
      const thead = h('thead'), tbody = h('tbody'), wrap = h('div.scroll', h('table.t.fix1', thead, tbody));
      ctx.body.append(h('div.bar-ctl', chips, h('span', { style: { flex: 1 } }), h('div.chips', lgdBtn), search), wrap);
      thead.addEventListener('click', ev => { const th = ev.target.closest('th[data-k]'); if (!th) return; const k = th.dataset.k; sort = { k, d: sort.k === k ? -sort.d : (COLS.find(c => c.k === k).l ? 1 : -1) }; store.set('screen.sort', sort); draw(); });
      function draw() {
        const s = JXC.state;
        let list = EQ.filter(e => (s.segment === 'all' || e.seg === s.segment) && (!lgdOnly || (e.lgd || 0) >= 2) && (!q || (e.n + ' ' + e.s + ' ' + JXC.cname(e.c) + ' ' + (e.city || '')).toLowerCase().includes(q)));
        const col = COLS.find(c => c.k === sort.k) || COLS[5];
        list = list.slice().sort((a, b) => { const x = col.get(a), y = col.get(b); if (x == null) return 1; if (y == null) return -1; return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * sort.d; });
        clear(thead).append(h('tr', COLS.map(c => h('th' + (c.l ? '.l' : ''), { 'data-k': c.k, 'data-sort': '1', title: c.tip || '', 'aria-sort': c.k === sort.k ? (sort.d > 0 ? 'ascending' : 'descending') : 'none' }, typeof c.t === 'function' ? c.t() : c.t))));
        clear(tbody);
        for (const e of list) tbody.append(h('tr.click' + (e.s === s.symbol ? '.sel' : ''), { onclick: () => JXC.set({ symbol: e.s }), title: e.note || '' }, COLS.map(c => h('td' + (c.l ? '.l' : ''), c.cell(e)))));
        if (!list.length) tbody.append(h('tr', h('td.l', { colspan: COLS.length, style: { padding: '18px', color: C.ink_3 } }, 'No company matches. Clear the search or pick another group.')));
        ctx.sub(`${list.length} of ${EQ.length} companies · click a row to load it everywhere`);
      }
      draw();
      ctx.on((s, keys) => { if (keys.includes('segment')) chips.paint(s.segment); if (keys.some(k => ['segment', 'perf', 'symbol'].includes(k))) draw(); });
      const nf = M.notInFeed || [];
      ctx.foot('Prices and company figures: Yahoo Finance, converted to US dollars at European Central Bank rates.', nf.length ? h('span', { title: nf.map(x => `${x.n}: ${x.why}`).join('\n') }, `  Not in the feed: ${nf.map(x => x.n).join(', ')} (hover for why).`) : null);
      return {};
    },
  });

  /* ---------- GP: price chart ---------- */
  const RANGES = [['m1', '1M', 21], ['m3', '3M', 63], ['m6', '6M', 126], ['ytd', 'YTD', 0], ['y1', '1Y', 252], ['y3', '3Y', 756], ['y5', '5Y', 1e6]];
  JXC.define({
    id: 'chart', code: 'GP', title: 'Price chart', keys: 'graph price history candles volume compare', w: 5, h: 7, minW: 3, minH: 4,
    render(ctx) {
      let range = store.get('gp.range', 'y1'), style = store.get('gp.style', 'line'), cmp = store.get('gp.cmp', {}), token = 0, cur = null, lastTable = null;
      if (!RANGES.some(r => r[0] === range)) range = 'y1';
      const head = h('div.headline'), el = h('div.chart'), cmpBox = h('div.chips');
      const styleSeg = JXC.seg([['line', 'Line'], ['candle', 'Candles']], style, v => { style = v; store.set('gp.style', v); draw(); }, 'Chart style');
      ctx.body.append(h('div.bar-ctl', JXC.seg(RANGES.map(r => [r[0], r[1]]), range, v => { range = v; store.set('gp.range', v); draw(); ctx.tableChanged(); }, 'Range'), styleSeg, h('span.lab', 'Compare with'), cmpBox), head, el);
      const ch = JXC.makeChart(el);
      const idx = M.indices;
      function cmpOptions(e) {
        const o = [];
        if (idx && e && e.kind === 'eq' && idx.series[e.seg]) o.push(['grp', JXC.segName(e.seg, true), e.seg, JXC.segColor(e.seg), 'solid']);
        if (idx && idx.series.all) o.push(['all', 'All jewellery shares', 'all', C.ink_2, [2, 3]]);
        if (idx && idx.series['^GSPC'] && (!e || e.s !== '^GSPC')) o.push(['spx', 'S&P 500', '^GSPC', C.ink_3, [6, 4]]);
        return o;
      }
      function drawCmp(e) {
        clear(cmpBox);
        for (const o of cmpOptions(e)) cmpBox.append(h('button', { type: 'button', 'aria-pressed': String(!!cmp[o[0]]), onclick: () => { cmp[o[0]] = !cmp[o[0]]; store.set('gp.cmp', cmp); draw(); } }, o[1]));
      }
      function load() {
        const sym = JXC.state.symbol, e = JXC.sym(sym), my = ++token; cur = null;
        ctx.sub(e ? `${e.n} · ${e.s}` : 'nothing selected');
        if (!e) { clear(head).append(h('span.cap', 'Pick a company in the screener or search for one above.')); return; }
        JXC.px(sym).then(p => { if (my !== token) return; cur = p; draw(); ctx.tableChanged(); }).catch(() => { if (my !== token) return; clear(head).append(h('span.cap', `No price history on file for ${e.n}.`)); ch.set({ series: [] }, true); });
      }
      function draw() {
        const e = JXC.sym(JXC.state.symbol), p = cur; if (!e || !p || !p.t || !p.t.length) return;
        drawCmp(e);
        const n = p.t.length, R = RANGES.find(r => r[0] === range); let i0;
        if (range === 'ytd') { const y = new Date(p.t[n - 1] * 864e5).getUTCFullYear(); i0 = n - 1; while (i0 > 0 && new Date(p.t[i0] * 864e5).getUTCFullYear() === y) i0--; } else i0 = Math.max(0, n - 1 - R[2]);
        const t = p.t.slice(i0), c = p.c.slice(i0), v = (p.v || []).slice(i0), labels = t.map(x => dateLabel(x));
        const last = c[c.length - 1], first = c.find(isNum), chg = isNum(last) && first ? (last / first - 1) * 100 : null;
        clear(head).append(h('span.big', fmt.px(e.px), h('span.cap', ' ' + (e.kind === 'eq' ? e.ccy || '' : e.kind === 'metal' ? 'US$ an ounce' : ''))), h('span', JXC.delta(e.chg, 2), h('span.cap', ' latest session')), h('span', JXC.delta(chg), h('span.cap', ` over ${R[1]}`)),
          isNum(e.hi52) ? h('span.cap', `52-week range ${fmt.px(e.lo52)} to ${fmt.px(e.hi52)}`) : null);
        const on = cmpOptions(e).filter(o => cmp[o[0]]);
        styleSeg.style.opacity = on.length ? '.45' : '1';
        if (on.length) {
          const reb = arr => { const b = arr.find(isNum); return arr.map(x => (isNum(x) && b ? Math.round((x / b - 1) * 10000) / 100 : null)); };
          const pos = new Map(idx.days.map((d, i) => [d, i]));
          const along = key => { const a = idx.series[key]; let lastV = null; return t.map(d => { const i = pos.get(d); if (i != null && isNum(a[i])) lastV = a[i]; return lastV; }); };
          ch.set(E.base({
            legend: E.legend({ icon: null, itemWidth: 22, itemHeight: 8 }), grid: { top: 34, right: 18 },
            tooltip: E.tip({ formatter: ps => { ps = ps.filter(x => x.value != null).sort((a, b) => b.value - a.value); return ps.length ? E.tt(dateLabel(t[ps[0].dataIndex], true), ps.map(x => ({ color: x.color, name: x.seriesName, value: fmt.pct(x.value) }))) : ''; } }),
            xAxis: E.cat(labels, { boundaryGap: false }), yAxis: E.val({ scale: true, axisLabel: { formatter: x => (x > 0 ? '+' : '') + x + '%' } }),
            series: [E.line(e.n, reb(c), C.gold, { lineStyle: { width: 2.5 }, z: 5, markLine: E.ref(0, 'start') }), ...on.map(o => E.line(o[1], reb(along(o[2])), o[3], { lineStyle: { type: o[4], width: 2 } }))],
          }), true);
        } else {
          const hasVol = v.some(x => x > 0), candle = style === 'candle' && p.o && p.h && p.l;
          const price = candle
            ? { type: 'candlestick', name: e.n, data: t.map((x, i) => { const k = i0 + i, cl = p.c[k]; return isNum(cl) ? [isNum(p.o[k]) ? p.o[k] : cl, cl, isNum(p.l[k]) ? p.l[k] : cl, isNum(p.h[k]) ? p.h[k] : cl] : '-'; }), itemStyle: { color: C.up_fill, color0: C.down_fill, borderColor: C.up_fill, borderColor0: C.down_fill }, barMaxWidth: 9 }
            : E.line(e.n, c, C.gold, { areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: JXC.rgba(C.gold, 0.2) }, { offset: 1, color: JXC.rgba(C.gold, 0) }] } } });
          const g0 = { left: 56, right: 16, top: 12, bottom: hasVol ? '25%' : 26 }, g1 = { left: 56, right: 16, top: '81%', bottom: 24 };
          ch.set(E.base({
            grid: hasVol ? [g0, g1] : [g0], axisPointer: { link: [{ xAxisIndex: 'all' }] },
            tooltip: E.tip({ formatter: ps => { ps = [].concat(ps); if (!ps.length) return ''; const i = ps[0].dataIndex, k = i0 + i; const rows = candle ? [{ name: 'Open', value: fmt.px(p.o[k]) }, { name: 'High', value: fmt.px(p.h[k]) }, { name: 'Low', value: fmt.px(p.l[k]) }, { name: 'Close', value: fmt.px(p.c[k]) }] : [{ color: C.gold, name: 'Close', value: fmt.px(p.c[k]) }]; if (hasVol) rows.push({ name: 'Shares traded', value: fmt.compact(p.v[k]) }); return E.tt(dateLabel(t[i], true), rows); } }),
            xAxis: hasVol ? [E.cat(labels, { gridIndex: 0, boundaryGap: !!candle, axisLabel: { show: false } }), E.cat(labels, { gridIndex: 1, boundaryGap: true })] : [E.cat(labels, { boundaryGap: !!candle })],
            yAxis: hasVol ? [E.val({ gridIndex: 0, scale: true, axisLabel: { formatter: x => fmt.px(x) } }), E.val({ gridIndex: 1, splitNumber: 2, axisLabel: { formatter: x => fmt.compact(x, 0) } })] : [E.val({ scale: true, axisLabel: { formatter: x => fmt.px(x) } })],
            series: hasVol ? [Object.assign(price, { xAxisIndex: 0, yAxisIndex: 0 }), E.bar('Shares traded', v, C.mute, { xAxisIndex: 1, yAxisIndex: 1, barMaxWidth: 5, itemStyle: { borderRadius: [1, 1, 0, 0] } })] : [price],
          }), true);
        }
        lastTable = { cols: [{ t: 'Date', l: 1 }, { t: 'Open', f: fmt.px }, { t: 'High', f: fmt.px }, { t: 'Low', f: fmt.px }, { t: 'Close', f: fmt.px }, { t: 'Shares traded', f: x => fmt.compact(x) }], sort: 0, rows: t.map((x, i) => { const k = i0 + i; return [{ v: x, t: dateLabel(x, true) }, p.o ? p.o[k] : null, p.h ? p.h[k] : null, p.l ? p.l[k] : null, p.c[k], p.v ? p.v[k] : null]; }) };
      }
      load();
      ctx.on((s, keys) => { if (keys.includes('symbol')) load(); });
      ctx.foot('Daily closing prices in the listing currency. Comparison lines use US dollars. Source: Yahoo Finance.');
      return { resize: () => ch.resize(), destroy: () => { token++; ch.dispose(); }, table: () => lastTable };
    },
  });

  /* ---------- HMP: market map ---------- */
  const SPAN = { d1: 4, w1: 8, m1: 15, m3: 25, ytd: 40, y1: 50, y3: 100, y5: 150 };
  JXC.define({
    id: 'heat', code: 'HMP', title: 'Market map', keys: 'heat map treemap sectors performance winners losers', w: 4, h: 5, minW: 3, minH: 3,
    render(ctx) {
      let size = store.get('heat.size', 'mcap');
      const key = h('div.legend-row'), el = h('div.chart');
      ctx.body.append(h('div.bar-ctl', h('span.lab', 'Box size'), JXC.seg([['mcap', 'Market value'], ['rev', 'Sales'], ['eq', 'Equal']], size, v => { size = v; store.set('heat.size', v); draw(); }, 'What the box size shows'), h('span', { style: { flex: 1 } }), key), el);
      const ch = JXC.makeChart(el);
      const sizeOf = e => (size === 'mcap' ? e.mcapUsd : size === 'rev' ? (e.flag ? null : e.revUsd) : 1);
      function draw() {
        const p = JXC.state.perf, span = SPAN[p] || 40, pn = JXC.perfName(p);
        clear(key).append(h('span', 'Share price, ' + pn[2] + ':'), ...[-1, -0.5, 0, 0.5, 1].map(f => h('span', h('i', { style: { background: JXC.diverge(f * span, span) } }), (f > 0 ? '+' : f < 0 ? '−' : '') + Math.abs(f * span) + '%' + (Math.abs(f) === 1 ? ' or more' : ''))));
        const groups = JXC.segOrder.map(seg => {
          const kids = EQ.filter(e => e.seg === seg && !e.stale && isNum(sizeOf(e)) && sizeOf(e) > 0).map(e => { const v = JXC.perfOf(e, p), fill = isNum(v) ? JXC.diverge(v, span) : C.bg_2; return { name: e.n, value: sizeOf(e), e, v, itemStyle: { color: fill }, label: { color: lum(fill) > 0.2 ? C.bg_0 : C.ink_1 } }; });
          return kids.length ? { name: JXC.segName(seg, true), children: kids } : null;
        }).filter(Boolean);
        ch.set(E.base({
          tooltip: E.itemTip(x => { const e = x.data && x.data.e; if (!e) return E.tt(x.name, [{ name: size === 'eq' ? 'Companies' : size === 'rev' ? 'Sales' : 'Market value', value: size === 'eq' ? String(x.value) : fmt.usd(x.value) }]); return E.tt(e.n, [{ name: pn[1] + ' change', value: fmt.pct(x.data.v) }, { name: 'Market value', value: fmt.usd(e.mcapUsd) }, e.flag ? null : { name: 'Sales', value: fmt.usd(e.revUsd) }], JXC.segName(e.seg, true) + ' · ' + JXC.cname(e.c)); }),
          series: [{
            type: 'treemap', left: 4, right: 4, top: 4, bottom: 4, roam: false, nodeClick: false, breadcrumb: { show: false }, squareRatio: 1.3, visibleMin: 1,
            label: { show: true, fontSize: 12, lineHeight: 16, overflow: 'truncate', formatter: x => x.name + '\n' + fmt.pct(x.data.v) },
            upperLabel: { show: true, height: 22, color: C.ink_2, fontSize: 12, formatter: x => x.name },
            emphasis: { itemStyle: { borderColor: C.gold, borderWidth: 1 }, upperLabel: { color: C.ink_1 } },
            levels: [{ itemStyle: { borderWidth: 0, gapWidth: 4, borderColor: C.bg_1 } }, { itemStyle: { borderColor: C.bg_2, borderWidth: 2, gapWidth: 2 } }, { itemStyle: { borderColor: C.bg_1, borderWidth: 0, gapWidth: 0 } }],
            data: groups,
          }],
        }), true);
        ctx.sub(`${pn[2]} · box size: ${size === 'mcap' ? 'market value' : size === 'rev' ? 'sales' : 'equal'}`);
      }
      draw();
      if (ch.chart) ch.chart.on('click', x => { if (x.data && x.data.e) JXC.set({ symbol: x.data.e.s }); });
      ctx.on((s, keys) => { if (keys.includes('perf')) { draw(); ctx.tableChanged(); } });
      ctx.foot('Colour shows the share price change in its own currency. Grey means no change or no figure. Source: Yahoo Finance.');
      return {
        resize: () => ch.resize(), destroy: () => ch.dispose(),
        table: () => ({ cols: [{ t: 'Company', l: 1 }, { t: 'Group', l: 1 }, { t: 'Market value', f: x => fmt.usd(x) }, { t: 'Sales', f: x => fmt.usd(x) }, { t: JXC.perfName(JXC.state.perf)[1] }], sort: 2, rows: EQ.filter(e => !e.stale).map(e => { const v = JXC.perfOf(e, JXC.state.perf); return Object.assign([e.n, JXC.segName(e.seg, true), e.mcapUsd, e.flag ? null : e.revUsd, { v, el: JXC.delta(v) }], { onclick: () => JXC.set({ symbol: e.s }), sel: e.s === JXC.state.symbol }); }) }),
      };
    },
  });

  /* ---------- VAL: valuation scatter ---------- */
  const METRICS = {
    om: ['Operating margin', e => e.om, v => fmt.share(v), 'Operating profit as a share of sales'],
    gm: ['Gross margin', e => e.gm, v => fmt.share(v), 'Gross profit as a share of sales'],
    pm: ['Net margin', e => e.pm, v => fmt.share(v), 'Net profit as a share of sales'],
    roe: ['Return on equity', e => e.roe, v => fmt.share(v), 'Net profit as a share of shareholders’ funds'],
    revG: ['Sales growth', e => e.revG, v => fmt.pct(v), 'Latest quarter against a year earlier'],
    evEbitda: ['EV / EBITDA', e => e.evEbitda, v => fmt.x(v), 'Enterprise value divided by operating profit before depreciation'],
    pe: ['P/E', e => e.pe, v => fmt.x(v), 'Share price divided by earnings per share'],
    fpe: ['Forward P/E', e => e.fpe, v => fmt.x(v), 'Share price divided by expected earnings per share'],
    evRev: ['EV / Sales', e => e.evRev, v => fmt.x(v, 2), 'Enterprise value divided by sales'],
    pb: ['Price / Book', e => e.pb, v => fmt.x(v), 'Market value divided by shareholders’ funds'],
    divY: ['Dividend yield', e => e.divY, v => fmt.share(v, 2), 'Yearly dividend as a share of the price'],
    ytd: ['Return this year', e => e.perf && e.perf.ytd, v => fmt.pct(v), 'Share price change since 1 January'],
    y1: ['Return, one year', e => e.perf && e.perf.y1, v => fmt.pct(v), 'Share price change over twelve months'],
    vol30: ['Price swings (30 days)', e => e.vol30, v => fmt.share(v), 'How much the share price has moved day to day, as a yearly rate'],
  };
  JXC.define({
    id: 'valuation', code: 'VAL', title: 'Valuation against quality', keys: 'scatter valuation multiples margins compare peers', w: 4, h: 5, minW: 3, minH: 4,
    render(ctx) {
      let xk = store.get('val.x', 'om'), yk = store.get('val.y', 'evEbitda'), lastTable = null;
      if (!METRICS[xk]) xk = 'om'; if (!METRICS[yk]) yk = 'evEbitda';
      const opts = Object.entries(METRICS).map(([k, m]) => [k, m[0]]);
      const info = h('span.muted', { style: { fontSize: '12px' } }), el = h('div.chart');
      const hiSel = JXC.select([['all', 'All companies'], ...JXC.segOrder.filter(k => EQ.some(e => e.seg === k)).map(k => [k, JXC.segName(k, true)])], JXC.state.segment, v => JXC.set({ segment: v }), 'Group to highlight');
      ctx.body.append(h('div.bar-ctl', h('span.lab', 'Across'), JXC.select(opts, xk, v => { xk = v; store.set('val.x', v); draw(); ctx.tableChanged(); }, 'Measure across'), h('span.lab', 'Up'), JXC.select(opts, yk, v => { yk = v; store.set('val.y', v); draw(); ctx.tableChanged(); }, 'Measure up'), h('span.lab', 'Highlight'), hiSel, info), el);
      const ch = JXC.makeChart(el);
      function draw() {
        const s = JXC.state, X = METRICS[xk], Y = METRICS[yk], salesBased = SALES_BASED.includes(xk) || SALES_BASED.includes(yk);
        const all = EQ.filter(e => !e.stale && !(salesBased && e.flag)).map(e => ({ e, x: X[1](e), y: Y[1](e) })).filter(d => isNum(d.x) && isNum(d.y));
        const lim = k => { const a = all.map(d => d[k]), lo = quantile(a, 0.03), hi = quantile(a, 0.97), pad = (hi - lo) * 0.6 || 1; return [lo - pad, hi + pad]; };
        const lx = lim('x'), ly = lim('y');
        const inside = all.filter(d => d.x >= lx[0] && d.x <= lx[1] && d.y >= ly[0] && d.y <= ly[1]), out = all.filter(d => !inside.includes(d));
        const mx = Math.max(1, ...inside.map(d => d.e.mcapUsd || 0)), sz = d => 7 + 19 * Math.sqrt((d.e.mcapUsd || 0) / mx);
        const hi = s.segment !== 'all', hue = hi ? JXC.segColor(s.segment) : C.ink_2;
        const named = new Set(inside.filter(d => !hi || d.e.seg === s.segment).sort((a, b) => (b.e.mcapUsd || 0) - (a.e.mcapUsd || 0)).slice(0, 7).map(d => d.e.s));
        const pt = d => ({ value: [d.x, d.y, sz(d)], e: d.e, label: { show: named.has(d.e.s) || d.e.s === s.symbol } });
        const base = (name, data, color, o) => E.merge({ type: 'scatter', name, data, symbolSize: v => v[2], itemStyle: { color, opacity: 0.85, borderColor: C.bg_1, borderWidth: 1.5 }, label: { formatter: x => x.data.e.n, position: 'top', color: C.ink_2, fontSize: 12, distance: 3 }, labelLayout: { hideOverlap: true }, emphasis: { scale: 1.15, itemStyle: { opacity: 1, borderColor: C.ink_1 } } }, o || {});
        const sel = inside.find(d => d.e.s === s.symbol), rest = inside.filter(d => d !== sel);
        const medX = median(inside.map(d => d.x)), medY = median(inside.map(d => d.y));
        const series = [];
        if (hi) series.push(base('Other companies', rest.filter(d => d.e.seg !== s.segment).map(pt), C.mute, { itemStyle: { opacity: 0.45 }, z: 2 }), base(JXC.segName(s.segment, true), rest.filter(d => d.e.seg === s.segment).map(pt), hue, { z: 3 }));
        else series.push(base('All companies', rest.map(pt), hue, { itemStyle: { opacity: 0.7 }, z: 2 }));
        if (sel) series.push(base('Selected: ' + sel.e.n, [pt(sel)], C.gold, { z: 6, itemStyle: { opacity: 1, borderColor: C.gold_2, borderWidth: 2 }, label: { color: C.ink_1, fontWeight: 600 } }));
        series[0].markLine = { silent: true, symbol: 'none', lineStyle: { color: C.ink_3, width: 1.5, type: [6, 4] }, label: { color: C.ink_3, fontSize: 12 }, data: [{ xAxis: medX, label: { formatter: 'middle ' + X[2](medX), position: 'insideEndTop' } }, { yAxis: medY, label: { formatter: 'middle ' + Y[2](medY), position: 'insideEndTop' } }] };
        ch.set(E.base({
          legend: E.legend({ icon: 'circle', itemWidth: 9, itemHeight: 9, left: 'auto', right: 12 }), grid: { top: 40, right: 26, bottom: 28, left: 14 },
          tooltip: E.itemTip(x => { const e = x.data && x.data.e; return e ? E.tt(e.n, [{ name: X[0], value: X[2](x.value[0]) }, { name: Y[0], value: Y[2](x.value[1]) }, { name: 'Market value', value: fmt.usd(e.mcapUsd) }], JXC.segName(e.seg, true) + ' · ' + JXC.cname(e.c)) : ''; }),
          xAxis: E.val({ name: X[0], nameLocation: 'middle', nameGap: 24, nameTextStyle: { color: C.ink_3, fontSize: 12 }, scale: true, axisLabel: { formatter: v => X[2](v).replace(/^\+/, '') }, axisLine: { show: true, lineStyle: { color: C.line_2 } } }),
          yAxis: E.val({ name: Y[0], nameTextStyle: { color: C.ink_3, fontSize: 12, align: 'left' }, scale: true, axisLabel: { formatter: v => Y[2](v).replace(/^\+/, '') } }),
          series,
        }), true);
        info.textContent = `${inside.length} companies. Bubble size: market value.` + (out.length ? ` Off the scale and left out: ${out.slice(0, 5).map(d => d.e.n).join(', ')}${out.length > 5 ? ' and ' + (out.length - 5) + ' more' : ''}.` : '');
        info.title = X[0] + ': ' + X[3] + '. ' + Y[0] + ': ' + Y[3] + '.';
        ctx.sub(`${Y[0]} against ${X[0].toLowerCase()}`);
        lastTable = { cols: [{ t: 'Company', l: 1 }, { t: 'Group', l: 1 }, { t: X[0], f: X[2] }, { t: Y[0], f: Y[2] }, { t: 'Market value', f: v => fmt.usd(v) }], sort: 4, rows: all.map(d => Object.assign([d.e.n, JXC.segName(d.e.seg, true), d.x, d.y, d.e.mcapUsd], { onclick: () => JXC.set({ symbol: d.e.s }), sel: d.e.s === s.symbol })) };
      }
      draw();
      if (ch.chart) ch.chart.on('click', x => { if (x.data && x.data.e) JXC.set({ symbol: x.data.e.s }); });
      ctx.on((s, keys) => { if (keys.includes('segment')) hiSel.value = s.segment; if (keys.includes('segment') || keys.includes('symbol')) { draw(); ctx.tableChanged(); } });
      ctx.foot('Dashed lines mark the middle company on each measure. Source: Yahoo Finance company figures.');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => lastTable };
    },
  });

  /* ---------- DES: company profile ---------- */
  const REC = { strong_buy: 'Strong buy', buy: 'Buy', hold: 'Hold', underperform: 'Underperform', sell: 'Sell', none: null };
  JXC.define({
    id: 'company', code: 'DES', title: 'Company profile', keys: 'description profile fundamentals financials multiples analysts', w: 4, h: 5, minW: 3, minH: 3,
    render(ctx) {
      const box = h('div.scroll.pad'); ctx.body.append(box);
      let ch = null, step = store.get('des.step', 'y');
      const kv = pairs => h('dl.kv', pairs.filter(Boolean).map(([k, v, extra]) => [h('dt', k), h('dd', v, extra ? h('span.muted', '  ' + extra) : null)]));
      function draw() {
        if (ch) { ch.dispose(); ch = null; }
        const e = JXC.sym(JXC.state.symbol); clear(box);
        if (!e) { ctx.sub('nothing selected'); box.append(JXC.empty('Pick a company', 'Use the screener, the market map or the search box at the top.')); return; }
        ctx.sub(`${e.n} · ${e.s}`);
        const p = JXC.state.perf;
        box.append(h('div', { style: { display: 'flex', gap: '8px', alignItems: 'baseline', flexWrap: 'wrap' } }, h('span.lead', e.n, h('small', [e.s, e.exch].filter(Boolean).join(' · '))), h('span', { style: { flex: 1 } }), h('button.btn.sm', { type: 'button', onclick: () => JXC.grid.show('chart', 'markets') }, 'Price chart')));
        if (e.kind !== 'eq') {
          box.append(h('div', { style: { margin: '8px 0' } }, h('span', { style: { fontSize: '22px', fontWeight: 600 } }, fmt.px(e.px)), h('span.muted', '  ' + (e.u || e.pair || 'index points')), '   ', JXC.delta(e.chg, 2), h('span.muted', ' latest session')),
            h('div.h2', 'Change over'), kv(JXC.PERIODS.map(x => [x[2], JXC.delta(JXC.perfOf(e, x[0]))])));
          return;
        }
        const peers = EQ.filter(x => x.seg === e.seg && !x.stale), med = k => median(peers.map(x => x[k])), grp = JXC.segName(e.seg, true);
        box.append(h('div', { style: { display: 'flex', gap: '5px', flexWrap: 'wrap', margin: '6px 0' } }, h('span.tag', h('span.swatch', { style: { background: JXC.segColor(e.seg) } }), JXC.segName(e.seg)),
          h('button.tag', { type: 'button', style: { cursor: 'pointer', background: 'none' }, title: 'Open the country profile', onclick: () => JXC.go({ iso: e.c }) }, [e.city, JXC.cname(e.c)].filter(Boolean).join(', ')),
          e.lgd ? h('span.tag.gold', { title: 'Our own scale of 0 to 4' }, LGD[e.lgd]) : null, e.stale ? h('span.tag', 'no recent trades') : null));
        if (e.note) box.append(h('p.note', { style: { margin: '0 0 8px' } }, e.note));
        box.append(h('div', h('span', { style: { fontSize: '22px', fontWeight: 600 } }, fmt.px(e.px)), h('span.muted', '  ' + (e.ccy || '')), '   ', JXC.delta(e.chg, 2), h('span.muted', ' latest session   '), JXC.delta(JXC.perfOf(e, p)), h('span.muted', ' ' + JXC.perfName(p)[2])));
        if (isNum(e.hi52) && isNum(e.lo52) && e.hi52 > e.lo52) { const pos = Math.max(0, Math.min(100, (e.px - e.lo52) / (e.hi52 - e.lo52) * 100)); box.append(h('div', { style: { margin: '8px 0 2px' } }, h('div.meter', h('i', { style: { width: pos.toFixed(0) + '%', background: C.gold } })), h('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: C.ink_3, marginTop: '2px' } }, h('span', '52-week low ' + fmt.px(e.lo52)), h('span', isNum(e.dd1y) ? `${fmt.n(Math.abs(e.dd1y), 0)}% below its one-year high` : ''), h('span', 'high ' + fmt.px(e.hi52))))); }
        const col = (title, pairs) => h('div', { style: { flex: '1 1 250px', minWidth: 0 } }, h('div.h2', { style: { marginTop: '12px' } }, title), kv(pairs));
        box.append(h('div', { style: { display: 'flex', gap: '4px 18px', flexWrap: 'wrap' } },
          col('Size, US dollars', [['Market value', fmt.usd(e.mcapUsd)], ['Enterprise value', fmt.usd(e.evUsd)], e.flag ? ['Sales', 'see note above'] : ['Sales, 12 months', fmt.usd(e.revUsd)], ['Operating profit (EBITDA)', fmt.usd(e.ebitdaUsd)], ['Net debt', fmt.usd(e.netDebtUsd)], ['Employees', fmt.n(e.employees)]]),
          col(`Valuation (middle of ${grp})`, [['P/E', fmt.x(e.pe), fmt.x(med('pe'))], ['Forward P/E', fmt.x(e.fpe), fmt.x(med('fpe'))], ['EV / EBITDA', fmt.x(e.evEbitda), fmt.x(med('evEbitda'))], e.flag ? null : ['EV / Sales', fmt.x(e.evRev, 2), fmt.x(med('evRev'), 2)], ['Price / Book', fmt.x(e.pb), fmt.x(med('pb'))], ['Dividend yield', fmt.share(e.divY, 2), fmt.share(med('divY'), 2)]]),
          col(`Profit and growth (middle of ${grp})`, [['Gross margin', fmt.share(e.gm), fmt.share(med('gm'))], ['Operating margin', fmt.share(e.om), fmt.share(med('om'))], ['Net margin', fmt.share(e.pm), fmt.share(med('pm'))], ['Return on equity', fmt.share(e.roe), fmt.share(med('roe'))], e.flag ? null : ['Sales growth', fmt.pct(e.revG), fmt.pct(med('revG'))]]),
          col('Share price', [...JXC.PERIODS.slice(1).map(x => [x[2], JXC.delta(JXC.perfOf(e, x[0]))]), ['Price swings, 30 days', fmt.share(e.vol30), fmt.share(med('vol30'))], isNum(e.beta) ? ['Beta', fmt.n(e.beta, 2)] : null])));
        const fin = (step === 'q' && e.quarterly && e.quarterly.length ? e.quarterly : e.yearly) || [];
        if (fin.length && !e.flag) {
          const el = h('div', { style: { height: '150px' } });
          box.append(h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', marginTop: '12px' } }, h('div.h2', { style: { margin: 0, flex: 1 } }, 'Sales and net profit, US dollars'), e.quarterly && e.quarterly.length ? JXC.seg([['y', 'By year'], ['q', 'By quarter']], step, v => { step = v; store.set('des.step', v); draw(); }, 'Time step') : null), el);
          ch = JXC.makeChart(el, E.base({
            legend: E.legend(), grid: { top: 26, right: 10 },
            tooltip: E.axisTip(v => fmt.usd(v)), xAxis: E.cat(fin.map(r => String(r[0]))), yAxis: E.val({ splitNumber: 3, axisLabel: { formatter: v => fmt.usd(v) } }),
            series: [E.bar('Sales', fin.map(r => r[1]), C.s1), E.bar('Net profit', fin.map(r => r[2]), C.s2)],
          }));
        }
        const upside = isNum(e.target) && isNum(e.px) && e.px ? (e.target / e.px - 1) * 100 : null;
        if (isNum(e.target) || e.earn || REC[e.rec]) box.append(h('div.h2', 'Analysts and calendar'), kv([isNum(e.target) ? ['Average price target', fmt.px(e.target) + ' ' + (e.ccy || ''), null] : null, isNum(upside) ? ['Target against today’s price', JXC.delta(upside)] : null, REC[e.rec] ? ['Average view', REC[e.rec], e.analysts ? `${e.analysts} analysts` : null] : null, e.earn ? ['Next results', fmt.day(e.earn), e.earnEst ? 'date estimated' : null] : null]));
        const news = ((D.news || {}).items || []).filter(i => (i.y || []).includes(e.s)).slice(0, 5);
        if (news.length) { box.append(h('div.h2', 'Latest headlines')); news.forEach(i => box.append(h('div', { style: { padding: '4px 0', borderBottom: '1px solid ' + C.line, fontSize: '12px' } }, safeUrl(i.u) ? h('a', { href: i.u, target: '_blank', rel: 'noopener noreferrer', style: { color: C.ink_1 } }, i.t) : i.t, h('span.muted', { style: { fontSize: '12px' } }, `  ${i.s || ''} · ${fmt.ago(i.d)} ago`)))); }
        box.append(h('div', { style: { marginTop: '10px', fontSize: '12px', display: 'flex', gap: '14px', flexWrap: 'wrap' } }, safeUrl(e.site) ? h('a', { href: e.site, target: '_blank', rel: 'noopener noreferrer' }, 'Company website') : null, h('a', { href: 'https://finance.yahoo.com/quote/' + encodeURIComponent(e.s), target: '_blank', rel: 'noopener noreferrer' }, 'Source page on Yahoo Finance')));
      }
      draw();
      ctx.on((s, keys) => { if (keys.includes('symbol') || keys.includes('perf')) draw(); });
      return { resize: () => ch && ch.resize(), destroy: () => ch && ch.dispose() };
    },
  });

  /* ================= Size, valuation and analyst cards (companies extension) ================= */
  const live = () => EQ.filter(e => !e.stale);
  const yfoot = (ctx, line) => ctx.foot(h('span', (line ? line + ' ' : '') + 'Source: '), JXC.srcLink('Yahoo Finance', 'https://finance.yahoo.com/'), h('span', ', in US dollars at European Central Bank rates.'));
  const keyRow = segs => h('div.legend-row', { style: { padding: '0 18px 6px' } }, segs.map(k => h('span', h('i', { style: { background: JXC.segColor(k) } }), JXC.segName(k, true))));
  const segList = () => JXC.segOrder.filter(k => EQ.some(e => e.seg === k));
  const MULT = {
    pe: ['P/E', e => e.pe, v => fmt.x(v), 'Price divided by the last twelve months of earnings per share'],
    fpe: ['Forward P/E', e => e.fpe, v => fmt.x(v), 'Price divided by the earnings per share analysts expect'],
    evEbitda: ['EV / EBITDA', e => e.evEbitda, v => fmt.x(v), 'Enterprise value divided by operating profit before depreciation'],
    evRev: ['EV / Sales', e => (e.flag ? null : e.evRev), v => fmt.x(v, 2), 'Enterprise value divided by twelve months of sales'],
    pb: ['Price / Book', e => e.pb, v => fmt.x(v), 'Market value divided by shareholders’ funds'],
    divY: ['Dividend yield', e => e.divY, v => fmt.share(v, 2), 'Yearly dividend as a share of the price'],
  };
  // Multiples that are negative or extreme say little; keep them out of medians and comparisons.
  const sane = (k, v) => isNum(v) && (k === 'divY' ? v >= 0 && v < 25 : v > 0 && v < (k === 'evRev' || k === 'pb' ? 60 : 250));

  /* ---------- MKV: where the market value sits ---------- */
  JXC.define({
    id: 'mcapTree', code: 'MKV', title: 'Where market value sits', keys: 'market value treemap concentration size segment country share', w: 7, h: 8, minW: 4, minH: 6,
    render(ctx) {
      let by = store.get('mkv.by', 'seg');
      const tiles = h('div.cc-tiles'), el = h('div.chart.cc-chart');
      ctx.body.append(h('div.bar-ctl', h('span.lab', 'Group boxes by'), JXC.seg([['seg', 'Industry group'], ['c', 'Country']], by, v => { by = v; store.set('mkv.by', v); draw(); }, 'Group by')), tiles, keyRow(segList()), el);
      const ch = JXC.makeChart(el);
      function draw() {
        const L = live().filter(e => e.mcapUsd > 0), tot = L.reduce((s, e) => s + e.mcapUsd, 0);
        const top5 = L.slice().sort((a, b) => b.mcapUsd - a.mcapUsd).slice(0, 5), t5 = top5.reduce((s, e) => s + e.mcapUsd, 0);
        const groups = {}; for (const e of L) { const k = by === 'seg' ? e.seg : e.c; (groups[k] = groups[k] || []).push(e); }
        const gs = Object.entries(groups).map(([k, list]) => ({ k, list, v: list.reduce((s, e) => s + e.mcapUsd, 0) })).sort((a, b) => b.v - a.v);
        const hhi = L.reduce((s, e) => s + (e.mcapUsd / tot * 100) ** 2, 0);
        clear(tiles).append(JXC.tile({ label: 'Total market value', value: fmt.usd(tot), vs: `${L.length} companies` }), JXC.tile({ label: 'Five largest', value: fmt.share(t5 / tot * 100, 0), vs: top5.map(e => e.n).slice(0, 3).join(', ') + '…', title: top5.map(e => e.n).join(', ') }),
          JXC.tile({ label: 'Largest ' + (by === 'seg' ? 'group' : 'country'), value: fmt.share(gs[0].v / tot * 100, 0), vs: by === 'seg' ? JXC.segName(gs[0].k, true) : JXC.cname(gs[0].k) }),
          JXC.tile({ label: 'Concentration index', value: fmt.n(hhi, 0), vs: 'out of 10,000', title: 'Sum of squared market shares (Herfindahl). Above 2,500 means a few companies dominate.' }));
        ch.set(E.base({
          tooltip: E.itemTip(x => { const e = x.data && x.data.e; if (!e) return E.tt(x.name, [{ name: 'Market value', value: fmt.usd(x.value) }, { name: 'Share of total', value: fmt.share(x.value / tot * 100) }]); return E.tt(e.n, [{ name: 'Market value', value: fmt.usd(e.mcapUsd) }, { name: 'Share of total', value: fmt.share(e.mcapUsd / tot * 100, 2) }], JXC.segName(e.seg, true) + ' · ' + JXC.cname(e.c)); }),
          series: [{ type: 'treemap', left: 4, right: 4, top: 4, bottom: 4, roam: false, nodeClick: false, breadcrumb: { show: false }, squareRatio: 1.2, visibleMin: 2,
            label: { show: true, fontSize: 12, color: C.ink_1, overflow: 'truncate', formatter: x => x.name + '\n' + fmt.usd(x.value) },
            upperLabel: { show: true, height: 22, color: C.ink_2, fontSize: 12, formatter: x => x.name + '  ' + fmt.share(x.value / tot * 100, 0) },
            levels: [{ itemStyle: { borderWidth: 0, gapWidth: 4, borderColor: C.bg_1 } }, { itemStyle: { borderColor: C.bg_2, borderWidth: 2, gapWidth: 2 } }, { itemStyle: { borderColor: C.bg_1, borderWidth: 1, gapWidth: 1 } }],
            data: gs.map(g => ({ name: by === 'seg' ? JXC.segName(g.k, true) : JXC.cname(g.k), children: g.list.map(e => ({ name: e.n, value: e.mcapUsd, e, itemStyle: { color: JXC.mix(JXC.segColor(e.seg), C.bg_1, 0.35) } })) })) }],
        }), true);
        ctx.sub('boxes sized by market value and coloured by industry group' + (by === 'seg' ? '' : ', grouped by country'));
        ctx.tableChanged();
      }
      draw();
      if (ch.chart) ch.chart.on('click', x => { if (x.data && x.data.e) JXC.set({ symbol: x.data.e.s }); });
      yfoot(ctx, 'Companies without recent trades are left out.');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(),
        table: () => { const L = live().filter(e => e.mcapUsd > 0), tot = L.reduce((s, e) => s + e.mcapUsd, 0); return { cols: [{ t: 'Company', l: 1 }, { t: 'Group', l: 1 }, { t: 'Country', l: 1 }, { t: 'Market value', f: v => fmt.usd(v) }, { t: 'Share of total', f: v => fmt.share(v, 2) }], sort: 3, rows: L.map(e => Object.assign([e.n, JXC.segName(e.seg, true), JXC.cname(e.c), e.mcapUsd, e.mcapUsd / tot * 100], { onclick: () => JXC.set({ symbol: e.s }) })) }; } };
    },
  });

  /* ---------- VFT: price against fundamentals, with a fitted line ---------- */
  const FITS = {
    pe_g: ['P/E against sales growth', 'revG', 'pe', 'Sales growth', 'P/E', v => fmt.pct(v), v => fmt.x(v)],
    evs_om: ['EV/Sales against operating margin', 'om', 'evRev', 'Operating margin', 'EV / Sales', v => fmt.share(v), v => fmt.x(v, 2)],
    pb_roe: ['Price/Book against return on equity', 'roe', 'pb', 'Return on equity', 'Price / Book', v => fmt.share(v), v => fmt.x(v)],
  };
  JXC.define({
    id: 'valFit', code: 'VFT', title: 'Price against fundamentals', keys: 'valuation regression fair value pe growth ev sales margin price book roe', w: 7, h: 8, minW: 4, minH: 6,
    render(ctx) {
      let k = store.get('vft.k', 'evs_om'), last = null; if (!FITS[k]) k = 'evs_om';
      const el = h('div.chart.cc-chart'), info = h('div.cc-how');
      ctx.body.append(h('div.bar-ctl', JXC.seg(Object.entries(FITS).map(([key, f]) => [key, f[0].split(' against ')[0] + ' / ' + f[3].toLowerCase()]), k, v => { k = v; store.set('vft.k', v); draw(); ctx.tableChanged(); }, 'Pair'), info), keyRow(segList()), el);
      const ch = JXC.makeChart(el);
      function draw() {
        const F0 = FITS[k], xs = F0[1], ys = F0[2];
        let pts = live().filter(e => !(e.flag && (xs === 'revG' || ys === 'evRev')) && isNum(e[xs]) && sane(ys, e[ys])).map(e => ({ e, x: e[xs], y: e[ys] }));
        const qx = [quantile(pts.map(p => p.x), 0.04), quantile(pts.map(p => p.x), 0.96)], qy = quantile(pts.map(p => p.y), 0.95);
        pts = pts.filter(p => p.x >= qx[0] && p.x <= qx[1] && p.y <= qy * 1.3);
        if (pts.length < 6) { ch.set({ series: [] }, true); info.textContent = 'Not enough companies with both figures.'; return; }
        const mx = pts.reduce((s, p) => s + p.x, 0) / pts.length, my = pts.reduce((s, p) => s + p.y, 0) / pts.length;
        let sxy = 0, sxx = 0, syy = 0; pts.forEach(p => { sxy += (p.x - mx) * (p.y - my); sxx += (p.x - mx) ** 2; syy += (p.y - my) ** 2; });
        const b = sxx ? sxy / sxx : 0, a = my - b * mx, r2 = sxx && syy ? (sxy * sxy) / (sxx * syy) : 0;
        const fit = x => a + b * x, lo = Math.min(...pts.map(p => p.x)), hi = Math.max(...pts.map(p => p.x));
        pts.forEach(p => { p.fit = fit(p.x); p.prem = p.fit > 0 ? (p.y / p.fit - 1) * 100 : null; });
        const named = new Set(pts.slice().sort((x, y) => Math.abs(y.prem || 0) - Math.abs(x.prem || 0)).slice(0, 5).map(p => p.e.s)); named.add(JXC.state.symbol);
        const series = segList().map(sk => ({ type: 'scatter', name: JXC.segName(sk, true), data: pts.filter(p => p.e.seg === sk).map(p => ({ value: [p.x, p.y], e: p.e, p, label: { show: named.has(p.e.s) } })), symbolSize: 10, itemStyle: { color: JXC.segColor(sk), opacity: 0.85, borderColor: C.bg_1, borderWidth: 1 }, label: { formatter: x => x.data.e.n, position: 'top', color: C.ink_2, fontSize: 11.5 }, labelLayout: { hideOverlap: true } })).filter(s => s.data.length);
        series.push({ type: 'line', name: 'Fitted line', data: [[lo, fit(lo)], [hi, fit(hi)]], showSymbol: false, lineStyle: { color: C.ink_3, width: 1.5, type: [6, 4] }, itemStyle: { color: C.ink_3 }, tooltip: { show: false }, silent: true });
        ch.set(E.base({ legend: E.legend({ icon: 'circle', itemWidth: 9, itemHeight: 9, show: false }), grid: { top: 26, right: 22, bottom: 30, left: 14 },
          tooltip: E.itemTip(x => { const p = x.data && x.data.p; return p ? E.tt(p.e.n, [{ name: F0[3], value: F0[5](p.x) }, { name: F0[4], value: F0[6](p.y) }, { name: 'Line would suggest', value: F0[6](p.fit) }, { name: 'Above (+) or below the line', value: fmt.pct(p.prem, 0) }], JXC.segName(p.e.seg, true)) : ''; }),
          xAxis: E.val({ name: F0[3], nameLocation: 'middle', nameGap: 24, nameTextStyle: { color: C.ink_3, fontSize: 12 }, scale: true, axisLabel: { formatter: v => F0[5](v).replace(/^\+/, '') }, axisLine: { show: true, lineStyle: { color: C.line_2 } } }),
          yAxis: E.val({ name: F0[4], nameTextStyle: { color: C.ink_3, fontSize: 12, align: 'left' }, scale: true, axisLabel: { formatter: v => F0[6](v) } }), series }), true);
        info.textContent = `Dashed line: the straight-line fit across ${pts.length} companies (R² ${fmt.n(r2, 2)}; near 0 means the measure explains little). Far above the line: priced richly for its numbers; far below: cheaply.`;
        ctx.sub(F0[0] + ', twelve months to the latest report');
        last = { cols: [{ t: 'Company', l: 1 }, { t: 'Group', l: 1 }, { t: F0[3], f: F0[5] }, { t: F0[4], f: F0[6] }, { t: 'Fitted', f: F0[6] }, { t: 'Above or below the line', f: v => fmt.pct(v, 0) }], sort: 5, rows: pts.map(p => Object.assign([p.e.n, JXC.segName(p.e.seg, true), p.x, p.y, p.fit, p.prem], { onclick: () => JXC.set({ symbol: p.e.s }) })) };
      }
      draw();
      if (ch.chart) ch.chart.on('click', x => { if (x.data && x.data.e) JXC.set({ symbol: x.data.e.s }); });
      yfoot(ctx, 'Loss-makers, negative multiples and the most extreme 4% at each end are left out.');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => last };
    },
  });

  /* ---------- SMX: typical valuation by group ---------- */
  JXC.define({
    id: 'segMultiples', code: 'SMX', title: 'Typical valuation by group', keys: 'median multiples segment pe ev ebitda price book dividend', w: 5, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let k = store.get('smx.k', 'evEbitda'), last = null; if (!MULT[k]) k = 'evEbitda';
      const el = h('div.chart.cc-chart');
      ctx.body.append(h('div.bar-ctl', JXC.select(Object.entries(MULT).map(([key, m]) => [key, m[0]]), k, v => { k = v; store.set('smx.k', v); draw(); ctx.tableChanged(); }, 'Measure'), h('span.cc-how', 'Bar: the middle company. Tooltip: the middle half of the group.')), el);
      const ch = JXC.makeChart(el);
      function draw() {
        const m = MULT[k];
        const rows = segList().map(sk => { const v = live().filter(e => e.seg === sk).map(m[1]).filter(x => sane(k, x)); return { sk, n: v.length, med: median(v), q1: quantile(v, 0.25), q3: quantile(v, 0.75) }; }).filter(r => r.n >= 2).sort((a, b) => b.med - a.med);
        ch.set(E.base({ grid: { left: 8, right: 56, top: 8, bottom: 8, containLabel: true },
          tooltip: E.itemTip(x => { const r = rows[x.dataIndex]; return E.tt(JXC.segName(r.sk), [{ color: JXC.segColor(r.sk), name: 'Middle company', value: m[2](r.med) }, { name: 'Middle half', value: m[2](r.q1) + ' to ' + m[2](r.q3) }, { name: 'Companies', value: String(r.n) }]); }),
          xAxis: E.val({ axisLabel: { formatter: v => m[2](v) }, splitNumber: 3 }), yAxis: E.cat(rows.map(r => JXC.segName(r.sk, true)), { inverse: true, axisLabel: { interval: 0, color: C.ink_2 } }),
          series: [{ type: 'bar', name: m[0], barMaxWidth: 16, data: rows.map(r => ({ value: r.med, itemStyle: { color: JXC.segColor(r.sk), borderRadius: [0, 4, 4, 0] } })), label: { show: true, position: 'right', color: C.ink_2, fontSize: 11.5, formatter: x => m[2](x.value) } }] }), true);
        ctx.sub(`${m[0]}, middle company in each group · ${m[3].toLowerCase()}`);
        last = { cols: [{ t: 'Group', l: 1 }, { t: 'Companies' }, { t: 'Lower quarter', f: m[2] }, { t: 'Middle', f: m[2] }, { t: 'Upper quarter', f: m[2] }], sort: 3, rows: rows.map(r => [JXC.segName(r.sk, true), r.n, r.q1, r.med, r.q3]) };
      }
      draw();
      yfoot(ctx, 'Negative and extreme multiples are left out.');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => last };
    },
  });

  /* ---------- PRM: dearer or cheaper than its group ---------- */
  JXC.define({
    id: 'premium', code: 'PRM', title: 'Dear or cheap vs its group', keys: 'premium discount relative valuation peers median', w: 5, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let k = store.get('prm.k', 'pe'), last = null; if (!MULT[k] || k === 'divY') k = 'pe';
      const el = h('div.chart.cc-chart');
      const opts = Object.entries(MULT).filter(([key]) => key !== 'divY').map(([key, m]) => [key, m[0]]);
      const segSel = JXC.select(segList().map(sk => [sk, JXC.segName(sk, true)]), JXC.state.segment === 'all' ? segList()[0] : JXC.state.segment, v => JXC.set({ segment: v }), 'Group');
      ctx.body.append(h('div.bar-ctl', JXC.select(opts, k, v => { k = v; store.set('prm.k', v); draw(); ctx.tableChanged(); }, 'Measure'), segSel), h('div.legend-row', { style: { padding: '0 18px 6px' } }, h('span', h('i', { style: { background: C.s2 } }), 'dearer than the middle of its group'), h('span', h('i', { style: { background: C.s1 } }), 'cheaper')), el);
      const ch = JXC.makeChart(el); JXC.CC.clickSelect(ch);
      function draw() {
        const m = MULT[k], sk = JXC.state.segment === 'all' ? segList()[0] : JXC.state.segment; segSel.value = sk;
        const peers = live().filter(e => e.seg === sk && sane(k, m[1](e))), med = median(peers.map(m[1]));
        const rows = peers.map(e => ({ e, v: m[1](e), p: (m[1](e) / med - 1) * 100 })).sort((a, b) => b.p - a.p);
        JXC.CC.fitBars(el, rows.length, ch);
        if (rows.length < 2) { ch.set({ series: [] }, true); ctx.sub('not enough companies with this figure'); return; }
        ch.set(JXC.CC.hbar(rows.map(r => ({ name: r.e.n, value: Math.round(r.p), color: r.p >= 0 ? C.s2 : C.s1, e: r.e, extra: [{ name: m[0], value: m[2](r.v) }, { name: 'Group middle', value: m[2](med) }] })), { fmt: v => fmt.pct(v, 0), label: 'Against group middle' }), true);
        ctx.sub(`${m[0]} against the middle of ${JXC.segName(sk, true)} (${m[2](med)}), ${rows.length} companies`);
        last = { cols: [{ t: 'Company', l: 1 }, { t: m[0], f: m[2] }, { t: 'Group middle', f: m[2] }, { t: 'Premium or discount', f: v => fmt.pct(v, 0) }], sort: 3, rows: rows.map(r => Object.assign([r.e.n, r.v, med, r.p], { onclick: () => JXC.set({ symbol: r.e.s }) })) };
      }
      draw();
      ctx.on((s, keys) => { if (keys.includes('segment')) { draw(); ctx.tableChanged(); } });
      yfoot(ctx, 'Premium = company multiple divided by the group’s middle multiple, minus one.');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => last };
    },
  });

  /* ---------- ANL: what analysts expect ---------- */
  const RECS = [['strong_buy', 'Strong buy'], ['buy', 'Buy'], ['hold', 'Hold'], ['underperform', 'Underperform'], ['sell', 'Sell']];
  JXC.define({
    id: 'analysts', code: 'ANL', title: 'What analysts expect', keys: 'analysts target price upside recommendations consensus', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let view = store.get('anl.view', 'up'), last = null;
      const el = h('div.chart.cc-chart'), key = h('div');
      ctx.body.append(h('div.bar-ctl', JXC.seg([['up', 'Upside to target'], ['mix', 'Views by group']], view, v => { view = v; store.set('anl.view', v); draw(); ctx.tableChanged(); }, 'Show'), h('span.cc-how', 'Upside: average analyst price target against today’s price. Only companies covered by at least 3 analysts.')), key, el);
      const ch = JXC.makeChart(el); JXC.CC.clickSelect(ch);
      const recCol = i => [JXC.mix(C.s1, '#ffffff', 0.1), JXC.mix(C.s1, C.bg_3, 0.45), C.mute, JXC.mix(C.s2, C.bg_3, 0.45), C.s2][i];
      function draw() {
        const cov = live().filter(e => isNum(e.target) && e.px > 0 && (e.analysts || 0) >= 3);
        if (view === 'up') {
          const rows = cov.map(e => ({ e, u: (e.target / e.px - 1) * 100 })).sort((a, b) => b.u - a.u);
          const shown = rows.length > 20 ? [...rows.slice(0, 10), ...rows.slice(-10)] : rows;
          JXC.CC.fitBars(el, shown.length, ch);
          clear(key).append(keyRow([...new Set(shown.map(r => r.e.seg))]));
          ch.set(JXC.CC.hbar(shown.map(r => ({ name: r.e.n, value: Math.round(r.u * 10) / 10, color: JXC.segColor(r.e.seg), e: r.e, extra: [{ name: 'Target', value: fmt.px(r.e.target) + ' ' + (r.e.ccy || '') }, { name: 'Price', value: fmt.px(r.e.px) }, { name: 'Analysts', value: String(r.e.analysts) }, { name: 'Average view', value: REC[r.e.rec] || '–' }] })), { fmt: v => fmt.pct(v, 0), label: 'Upside to target' }), true);
          ctx.sub(`${rows.length} covered companies` + (rows.length > 20 ? ', the 10 most and 10 least upside (all in the table)' : ''));
          last = { cols: [{ t: 'Company', l: 1 }, { t: 'Group', l: 1 }, { t: 'Price' , f: v => fmt.px(v) }, { t: 'Average target', f: v => fmt.px(v) }, { t: 'Upside', f: v => fmt.pct(v, 0) }, { t: 'Analysts' }, { t: 'Average view', l: 1 }], sort: 4, rows: rows.map(r => Object.assign([r.e.n, JXC.segName(r.e.seg, true), r.e.px, r.e.target, r.u, r.e.analysts, REC[r.e.rec] || '–'], { onclick: () => JXC.set({ symbol: r.e.s }) })) };
        } else {
          el.style.minHeight = '';
          const segs = segList().filter(sk => live().some(e => e.seg === sk && REC[e.rec]));
          clear(key).append(h('div.legend-row', { style: { padding: '0 18px 6px' } }, RECS.map(([, l], i) => h('span', h('i', { style: { background: recCol(i) } }), l))));
          ch.set(E.base({ grid: { left: 8, right: 24, top: 8, bottom: 8, containLabel: true }, tooltip: E.tip({ axisPointer: { type: 'shadow' }, formatter: ps => E.tt(ps[0].name, ps.filter(p => p.value).map(p => ({ color: p.color, name: p.seriesName, value: p.value + ' companies' }))) }),
            xAxis: E.val({ minInterval: 1 }), yAxis: E.cat(segs.map(sk => JXC.segName(sk, true)), { inverse: true, axisLabel: { interval: 0, color: C.ink_2 } }),
            series: RECS.map(([rk, l], i) => ({ type: 'bar', name: l, stack: 'r', barMaxWidth: 16, itemStyle: { color: recCol(i), borderColor: C.bg_1, borderWidth: 1 }, data: segs.map(sk => live().filter(e => e.seg === sk && e.rec === rk).length || null) })) }), true);
          ctx.sub('average analyst view on each covered company, counted by group');
          last = { cols: [{ t: 'Group', l: 1 }, ...RECS.map(r => ({ t: r[1] }))], sort: -1, rows: segs.map(sk => [JXC.segName(sk, true), ...RECS.map(([rk]) => live().filter(e => e.seg === sk && e.rec === rk).length)]) };
        }
      }
      draw();
      const held = EQ.filter(e => e.targetNote);
      ctx.foot(h('span', held.length ? { title: held.map(e => e.n + ': ' + e.targetNote).join('\n') } : {}, 'Targets are in the listing currency.' + (held.length ? ' Target withheld for ' + held.map(e => e.n).join(', ') + ': it predates a large price fall (hover for detail). ' : ' ') + 'Source: '), JXC.srcLink('Yahoo Finance', 'https://finance.yahoo.com/'));
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => last };
    },
  });

  /* ---------- DIV: dividends ---------- */
  JXC.define({
    id: 'dividends', code: 'DIV', title: 'Highest dividend yields', keys: 'dividend yield income payout ranking', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let last = null;
      const el = h('div.chart.cc-chart'), key = h('div');
      ctx.body.append(h('div.bar-ctl', segChipsDiv(), h('span.cc-how', 'Yearly dividend as a share of today’s price.')), key, el);
      function segChipsDiv() { return JXC.select([['all', 'All companies'], ...segList().map(sk => [sk, JXC.segName(sk, true)])], JXC.state.segment, v => JXC.set({ segment: v }), 'Group'); }
      const ch = JXC.makeChart(el); JXC.CC.clickSelect(ch);
      function draw() {
        const seg = JXC.state.segment;
        const rows = live().filter(e => (seg === 'all' || e.seg === seg) && sane('divY', e.divY) && e.divY > 0).sort((a, b) => b.divY - a.divY);
        const none = live().filter(e => (seg === 'all' || e.seg === seg) && !(e.divY > 0)).length;
        const shown = rows.slice(0, 20);
        JXC.CC.fitBars(el, shown.length, ch);
        clear(key).append(keyRow([...new Set(shown.map(e => e.seg))]));
        ch.set(JXC.CC.hbar(shown.map(e => ({ name: e.n, value: e.divY, color: JXC.segColor(e.seg), e, extra: [{ name: 'Market value', value: fmt.usd(e.mcapUsd) }] })), { fmt: v => fmt.share(v, 2), label: 'Dividend yield' }), true);
        ctx.sub(`${rows.length} pay a dividend${rows.length > 20 ? ', top 20 shown (all in the table)' : ''} · ${none} pay none or have no figure`);
        last = { cols: [{ t: 'Company', l: 1 }, { t: 'Group', l: 1 }, { t: 'Dividend yield', f: v => fmt.share(v, 2) }, { t: 'Market value', f: v => fmt.usd(v) }], sort: 2, rows: rows.map(e => Object.assign([e.n, JXC.segName(e.seg, true), e.divY, e.mcapUsd], { onclick: () => JXC.set({ symbol: e.s }) })) };
      }
      draw();
      ctx.on((s, keys) => { if (keys.includes('segment')) { draw(); ctx.tableChanged(); } });
      yfoot(ctx, '');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => last };
    },
  });

  /* ---------- ERW: results calendar by week ---------- */
  JXC.define({
    id: 'earnWeeks', code: 'ERW', title: 'Results calendar by week', keys: 'earnings results calendar weeks reporting dates', w: 6, h: 9, minW: 4, minH: 6,
    render(ctx) {
      const el = h('div.chart', { style: { flex: '0 0 150px' } }), list = h('div.scroll.rows', { style: { flex: '1 1 0' } });
      ctx.body.append(el, list);
      const ch = JXC.makeChart(el);
      const monday = iso => { const d = new Date(iso.slice(0, 10) + 'T00:00:00Z'); const wd = (d.getUTCDay() + 6) % 7; return new Date(d.getTime() - wd * 864e5).toISOString().slice(0, 10); };
      const today = new Date().toISOString().slice(0, 10);
      const up = EQ.filter(e => e.earn && String(e.earn).slice(0, 10) >= today).sort((a, b) => String(a.earn).localeCompare(String(b.earn)));
      const weeks = []; for (const e of up) { const w = monday(String(e.earn)); let g = weeks.find(x => x.w === w); if (!g) weeks.push(g = { w, list: [] }); g.list.push(e); }
      const wk = weeks.slice(0, 12), lab = w => { const d = new Date(w + 'T00:00:00Z'); return 'w/c ' + d.getUTCDate() + ' ' + JXC.CC.MON[d.getUTCMonth()]; };
      if (!wk.length) { clear(list).append(JXC.empty('No results dates ahead', 'No company on file has a coming results date.')); ctx.sub('nothing scheduled'); return {}; }
      ch.set(E.base({ grid: { top: 14, left: 30, right: 12, bottom: 22 }, tooltip: E.axisTip(v => v + ' companies'), xAxis: E.cat(wk.map(g => lab(g.w))), yAxis: E.val({ minInterval: 1, splitNumber: 2 }), series: [E.bar('Companies reporting', wk.map(g => g.list.length), C.s1)] }));
      for (const g of wk) {
        list.append(h('div.h2', { style: { padding: '0 18px', margin: '10px 0 4px' } }, `Week of ${lab(g.w).slice(4)} · ${g.list.length}`));
        for (const e of g.list) list.append(h('div.row.click', { tabindex: 0, role: 'button', onclick: () => JXC.go({ sym: e.s }), onkeydown: k => { if (k.key === 'Enter') JXC.go({ sym: e.s }); } }, h('span.tm', { style: { width: '62px' } }, fmt.day(e.earn)), h('div.bd', h('span.h', h('span.swatch', { style: { background: JXC.segColor(e.seg) } }), ' ', e.n), h('div.m', h('span', JXC.segName(e.seg, true)), e.earnEst ? h('span.tag', 'date estimated') : null))));
      }
      ctx.sub(`${up.length} companies have a coming results date; next 12 weeks shown`);
      yfoot(ctx, 'Dates marked estimated are not yet confirmed by the company.');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => ({ cols: [{ t: 'Week', l: 1 }, { t: 'Date', l: 1 }, { t: 'Company', l: 1 }, { t: 'Group', l: 1 }, { t: 'Confirmed', l: 1 }], sort: 1, dir: 1, rows: up.map(e => Object.assign([lab(monday(String(e.earn))), { v: e.earn, t: fmt.day(e.earn) }, e.n, JXC.segName(e.seg, true), e.earnEst ? 'estimated' : 'yes'], { onclick: () => JXC.go({ sym: e.s }) })) }) };
    },
  });

  // Add the new cards to the Markets workspace, below the existing ones.
  // Markets keeps the trading cards; the valuation cards get their own workspace, placed right after Markets.
  const mws = JXC.workspaces.find(w => w.id === 'markets');
  if (mws) mws.layout = [['screen', 0, 0, 12, 8], ['chart', 0, 8, 7, 10], ['company', 7, 8, 5, 10], ['heat', 0, 18, 6, 10], ['breadth', 6, 18, 6, 10], ['technicals', 0, 28, 12, 9]];
  const mi = JXC.workspaces.findIndex(w => w.id === 'markets'), nextWs = mi >= 0 && JXC.workspaces[mi + 1] ? JXC.workspaces[mi + 1].id : undefined;
  JXC.addWorkspace({ id: 'valuation', name: 'Valuation', icon: 'scale', filters: [],
    desc: 'What the listed companies are worth, how they are priced against their numbers and peers, and what analysts expect.',
    layout: [['mcapTree', 0, 0, 7, 11], ['segMultiples', 7, 0, 5, 11], ['valuation', 0, 11, 6, 10], ['valFit', 6, 11, 6, 10], ['premium', 0, 21, 6, 11], ['analysts', 6, 21, 6, 11], ['dividends', 0, 32, 6, 11], ['earnWeeks', 6, 32, 6, 11]] }, nextWs);
})();
