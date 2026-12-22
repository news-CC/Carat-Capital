/* Companies extension (views-financials): statements, inventory, balance sheets, cash, peers and leaderboards. Source: Yahoo Finance fundamentals. */
(function () {
  'use strict';
  const { h, clear, fmt, C, E, store, isNum } = JXC, CC = JXC.CC;
  const EQ = CC.EQ;
  const ySrc = (ctx, line) => ctx.foot(h('span', (line ? line + ' ' : '') + 'Source: '), JXC.srcLink('Yahoo Finance fundamentals', 'https://finance.yahoo.com/'), h('span', ': Yahoo’s standardised statements, not the filings themselves. Yahoo can leave one-off items such as impairments out of operating profit and EBITDA, so these can differ from the company’s reported figures; check a company’s own page before relying on a margin.'));
  const usdNote = 'Converted to US dollars at the latest ECB rate.';
  const money = (v, ccy) => (isNum(v) ? (v < 0 ? '−' : '') + fmt.compact(Math.abs(v)) + (ccy ? ' ' + ccy : '') : '–');
  const segSel = (cur, fn) => JXC.select([['all', 'All companies'], ...CC.segs().map(k => [k, JXC.segName(k, true)])], cur, fn, 'Group');
  const lat = () => EQ.map(e => CC.latest(e.s)).filter(Boolean);
  const inSeg = (r, seg) => seg === 'all' || r.e.seg === seg;

  /* ---------- FIN: one company's sales and profit ---------- */
  JXC.define({
    id: 'finOne', code: 'FIN', title: 'Sales and profit by year', keys: 'income statement revenue gross operating net profit margins growth quarterly', w: 7, h: 9, minW: 4, minH: 6,
    render(ctx) {
      let step = store.get('fin.step', 'y'), last = null;
      const pick = h('span'), tiles = h('div.cc-tiles'), el = h('div.chart.cc-chart');
      ctx.body.append(h('div.bar-ctl', pick, JXC.seg([['y', 'By year'], ['q', 'By quarter']], step, v => { step = v; store.set('fin.step', v); draw(); ctx.tableChanged(); }, 'Step')), tiles, el);
      const ch = JXC.makeChart(el);
      function draw() {
        const e = JXC.sym(JXC.state.symbol); clear(pick).append(CC.picker(e ? e.s : '', v => JXC.set({ symbol: v })));
        const f = e && CC.fin(e.s); clear(tiles);
        if (!f) { ch.set({ series: [] }, true); ctx.sub(e ? 'no statements on file for ' + e.n : 'pick a company'); last = null; return; }
        const rows = (step === 'q' ? f.quarters : f.years).filter(r => isNum(r.rev) || isNum(r.ni));
        if (!rows.length) { ch.set({ series: [] }, true); ctx.sub('no sales figures for ' + e.n); last = null; return; }
        const L = CC.latest(e.s), lab = step === 'q' ? CC.qLabel : CC.fyLabel;
        if (L) tiles.append(JXC.tile({ label: 'Sales, ' + L.fy, value: money(L.rev), unit: f.ccy, delta: isNum(L.revG) ? L.revG : undefined, vs: 'on the year before' }), JXC.tile({ label: 'Sales growth a year, 3 years', value: fmt.pct(L.cagr3) }), JXC.tile({ label: 'Operating margin', value: fmt.share(L.om) }), JXC.tile({ label: 'Net profit', value: money(L.ni), unit: f.ccy }));
        if (e.flag) tiles.append(h('div.cc-how', { style: { gridColumn: '1/-1' } }, e.note || ''));
        const cats = rows.map(r => lab(r.d)), S = (k, n, c) => E.bar(n, rows.map(r => r[k]), c, { xAxisIndex: 0, yAxisIndex: 0, barMaxWidth: 14 });
        const M2 = (k, n, c) => E.line(n, rows.map(r => (isNum(r[k]) ? Math.round(r[k] * 10) / 10 : null)), c, { xAxisIndex: 1, yAxisIndex: 1, showSymbol: true, symbolSize: 5 });
        ch.set(E.base({ legend: E.legend({ data: ['Sales', 'Gross profit', 'Operating profit', 'Net profit'] }), axisPointer: { link: [{ xAxisIndex: 'all' }] },
          grid: [{ left: 60, right: 16, top: 52, height: '40%' }, { left: 60, right: 16, top: '70%', bottom: 26 }],
          tooltip: E.tip({ formatter: ps => { const i = ps[0].dataIndex, r = rows[i]; return E.tt(cats[i] + (step === 'q' ? ' quarter' : '') + ', ' + f.ccy, [{ color: C.s1, name: 'Sales', value: money(r.rev) }, { color: C.s2, name: 'Gross profit', value: money(r.gp) }, { color: C.s3, name: 'Operating profit', value: money(r.op) }, { color: C.s4, name: 'Net profit', value: money(r.ni) }, { name: 'Gross margin', value: fmt.share(r.gm) }, { name: 'Operating margin', value: fmt.share(r.om) }, { name: 'Net margin', value: fmt.share(r.nm) }, { name: 'Sales growth', value: fmt.pct(r.revG) }]); } }),
          xAxis: [E.cat(cats, { gridIndex: 0, axisLabel: { show: false } }), E.cat(cats, { gridIndex: 1 })],
          yAxis: [E.val({ gridIndex: 0, axisLabel: { formatter: v => fmt.compact(v), showMinLabel: false }, name: f.ccy, nameTextStyle: { color: C.ink_3, fontSize: 11.5, align: 'right' } }), E.val({ gridIndex: 1, splitNumber: 2, axisLabel: { formatter: v => v + '%' }, name: 'Margins', nameTextStyle: { color: C.ink_3, fontSize: 11.5, align: 'left' } })],
          series: [S('rev', 'Sales', C.s1), S('gp', 'Gross profit', C.s2), S('op', 'Operating profit', C.s3), S('ni', 'Net profit', C.s4), M2('gm', 'Gross margin', C.s2), M2('om', 'Operating margin', C.s3), M2('nm', 'Net margin', C.s4)] }), true);
        ctx.sub(`${e.n} · reported in ${f.ccy} · upper panel: amounts; lower panel: margins in the same colours`);
        last = { cols: [{ t: 'Period', l: 1 }, { t: 'Sales', f: v => money(v) }, { t: 'Sales growth', f: v => fmt.pct(v) }, { t: 'Gross profit', f: v => money(v) }, { t: 'Operating profit', f: v => money(v) }, { t: 'Net profit', f: v => money(v) }, { t: 'Gross margin', f: v => fmt.share(v) }, { t: 'Operating margin', f: v => fmt.share(v) }, { t: 'Net margin', f: v => fmt.share(v) }], sort: 0, rows: rows.map(r => [{ v: r.d, t: lab(r.d) }, r.rev, r.revG, r.gp, r.op, r.ni, r.gm, r.om, r.nm]) };
      }
      draw();
      ctx.on((s, k) => { if (k.includes('symbol')) { draw(); ctx.tableChanged(); } });
      ySrc(ctx, 'Amounts in the reporting currency.');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => last };
    },
  });

  /* ---------- INV1: one company's inventory ---------- */
  JXC.define({
    id: 'invTrend', code: 'INV1', title: 'Inventory and days held', keys: 'inventory days turnover stock company trend', w: 5, h: 8, minW: 4, minH: 6,
    render(ctx) {
      let step = store.get('inv1.step', 'y'), last = null;
      const el = h('div.chart.cc-chart');
      ctx.body.append(h('div.bar-ctl', JXC.seg([['y', 'By year'], ['q', 'By quarter']], step, v => { step = v; store.set('inv1.step', v); draw(); ctx.tableChanged(); }, 'Step'), CC.how('Three panels: stock value, days held (average stock ÷ cost of sales × days), and stock as a share of assets.')), el);
      const ch = JXC.makeChart(el);
      function draw() {
        const e = JXC.sym(JXC.state.symbol), f = e && CC.fin(e.s);
        const rows = f ? (step === 'q' ? f.quarters : f.years).filter(r => isNum(r.inv)) : [];
        if (!rows.length) { ch.set({ series: [] }, true); ctx.sub(e ? 'no inventory figures for ' + e.n : 'pick a company'); last = null; return; }
        const lab = step === 'q' ? CC.qLabel : CC.fyLabel, cats = rows.map(r => lab(r.d));
        const g = (top, hgt) => ({ left: 56, right: 16, top, height: hgt });
        ch.set(E.base({ axisPointer: { link: [{ xAxisIndex: 'all' }] }, legend: E.legend({ data: ['Inventory', 'Inventory days', 'Share of assets'] }),
          grid: [g(46, '24%'), g('44%', '20%'), g('74%', '17%')],
          tooltip: E.tip({ formatter: ps => { const r = rows[ps[0].dataIndex]; return E.tt(cats[ps[0].dataIndex], [{ color: C.s3, name: 'Inventory', value: money(r.inv, f.ccy) }, { color: C.s1, name: 'Inventory days', value: fmt.n(r.invDays, 0) }, { color: C.s2, name: 'Share of assets', value: fmt.share(r.invShare) }, { name: 'Turns a year', value: fmt.x(r.invTurn, 1) }]); } }),
          xAxis: [0, 1, 2].map(k => E.cat(cats, { gridIndex: k, axisLabel: { show: k === 2 } })),
          yAxis: [E.val({ gridIndex: 0, splitNumber: 2, axisLabel: { formatter: v => fmt.compact(v), showMinLabel: false }, name: 'Inventory, ' + f.ccy, nameTextStyle: { color: C.ink_3, fontSize: 11.5, align: 'left' } }),
            E.val({ gridIndex: 1, splitNumber: 2, axisLabel: { showMinLabel: false }, name: 'Days', nameTextStyle: { color: C.ink_3, fontSize: 11.5, align: 'left' } }),
            E.val({ gridIndex: 2, splitNumber: 2, axisLabel: { formatter: v => v + '%' }, name: '% of assets', nameTextStyle: { color: C.ink_3, fontSize: 11.5, align: 'left' } })],
          series: [E.bar('Inventory', rows.map(r => r.inv), C.s3, { xAxisIndex: 0, yAxisIndex: 0 }), E.line('Inventory days', rows.map(r => (isNum(r.invDays) ? Math.round(r.invDays) : null)), C.s1, { xAxisIndex: 1, yAxisIndex: 1, showSymbol: true, symbolSize: 5 }), E.line('Share of assets', rows.map(r => (isNum(r.invShare) ? Math.round(r.invShare) : null)), C.s2, { xAxisIndex: 2, yAxisIndex: 2, showSymbol: true, symbolSize: 5 })] }), true);
        ctx.sub(`${e.n} · ${f.ccy}` + (f.byType ? ' · inventory days not comparable: likely costs listed by type' : '') + (step === 'q' ? ' · the feed carries only the last few quarters' : ''));
        last = { cols: [{ t: 'Period', l: 1 }, { t: 'Inventory', f: v => money(v) }, { t: 'Inventory days', f: v => fmt.n(v, 0) }, { t: 'Turns a year', f: v => fmt.x(v, 1) }, { t: 'Share of assets', f: v => fmt.share(v) }], sort: 0, rows: rows.map(r => [{ v: r.d, t: lab(r.d) }, r.inv, r.invDays, r.invTurn, r.invShare]) };
      }
      draw();
      ctx.on((s, k) => { if (k.includes('symbol')) { draw(); ctx.tableChanged(); } });
      ySrc(ctx, 'Gold jewellers carry much of their stock as gold, so long inventory days are normal for them.');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => last };
    },
  });

  /* ---------- generic ranked card on the latest year ---------- */
  function rankCard(o) {
    JXC.define({
      id: o.id, code: o.code, title: o.title, keys: o.keys, w: 6, h: 9, minW: 4, minH: 5,
      render(ctx) {
        let k = store.get(o.id + '.k', Object.keys(o.measures)[0]), last = null; if (!o.measures[k]) k = Object.keys(o.measures)[0];
        const el = h('div.chart.cc-chart'), key = h('div', { style: { padding: '0 18px' } }), how = h('div.cc-how');
        const segBox = segSel(JXC.state.segment, v => JXC.set({ segment: v }));
        ctx.body.append(h('div.bar-ctl', JXC.select(Object.entries(o.measures).map(([kk, m]) => [kk, m[0]]), k, v => { k = v; store.set(o.id + '.k', v); draw(); ctx.tableChanged(); }, 'Measure'), segBox), h('div', { style: { padding: '0 18px 4px' } }, how), key, el);
        const ch = JXC.makeChart(el); CC.clickSelect(ch);
        function draw() {
          const m = o.measures[k], seg = JXC.state.segment; segBox.value = seg;
          const all = lat().filter(r => inSeg(r, seg) && !(m[5] && r.e.flag) && !(m[6] && r.byType));
          const outT = m[6] ? lat().filter(r => inSeg(r, seg) && r.byType).map(r => r.e.n) : [];
          let rows = all.filter(r => isNum(m[1](r))).map(r => ({ r, v: m[1](r) }));
          rows.sort((a, b) => (m[4] === 'asc' ? a.v - b.v : b.v - a.v));
          const shown = rows.slice(0, 15);
          CC.fitBars(el, shown.length, ch);
          how.textContent = m[3] + (outT.length ? ' Left out as not comparable: ' + outT.join(', ') + ' (see foot).' : ''); how.title = how.textContent;
          clear(key).append(CC.segKey([...new Set(shown.map(x => x.r.e.seg))]));
          if (!shown.length) { ch.set({ series: [] }, true); ctx.sub('no company has this figure'); last = null; return; }
          ch.set(CC.hbar(shown.map(x => ({ name: x.r.e.n, value: x.v, color: JXC.segColor(x.r.e.seg), e: x.r.e, extra: [{ name: 'Year', value: x.r.fy }], foot: JXC.segName(x.r.e.seg, true) })), { fmt: m[2], label: m[0] }), true);
          ctx.sub(`${m[0]} · latest reported year · ${rows.length} companies${rows.length > 15 ? ', first 15 shown (all in the table)' : ''}${all.length - rows.length ? ` · ${all.length - rows.length} without the figure` : ''}`);
          last = { cols: [{ t: 'Company', l: 1 }, { t: 'Group', l: 1 }, { t: 'Year', l: 1 }, { t: m[0], f: m[2] }, ...(o.extraCols || []).map(c => ({ t: c[0], f: c[2] }))], sort: 3, dir: m[4] === 'asc' ? 1 : -1, rows: rows.map(x => Object.assign([x.r.e.n, JXC.segName(x.r.e.seg, true), x.r.fy, x.v, ...(o.extraCols || []).map(c => c[1](x.r))], { onclick: () => JXC.set({ symbol: x.r.e.s }) })) };
        }
        draw();
        ctx.on((s, kk) => { if (kk.includes('segment')) { draw(); ctx.tableChanged(); } });
        ySrc(ctx, o.foot);
        return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => last };
      },
    });
  }
  rankCard({ id: 'invRank', code: 'INV', title: 'Inventory days, ranked', keys: 'inventory days turnover ranking stock share of assets', foot: CC.byTypeNote + ' ' + usdNote,
    measures: {
      days: ['Inventory days', r => r.invDays, v => fmt.n(v, 0) + ' days', 'Average stock over the year divided by cost of sales, times 365. Longer means more money tied up in stock.', 'desc', false, true],
      turn: ['Stock turns a year', r => r.invTurn, v => fmt.x(v, 1), 'Cost of sales divided by average stock. Higher means stock sells faster.', 'desc', false, true],
      share: ['Inventory as a share of assets', r => r.invShare, v => fmt.share(v, 0), 'Year-end stock divided by total assets.', 'desc'],
      usd: ['Inventory value, US$', r => r.invUsd, v => fmt.usd(v), 'Year-end stock in US dollars at the latest rate.', 'desc'],
    }, extraCols: [['Inventory, US$', r => r.invUsd, v => fmt.usd(v)]] });
  rankCard({ id: 'balance', code: 'BAL', title: 'Balance-sheet strength', keys: 'net debt ebitda leverage debt equity cash interest cover', foot: usdNote,
    measures: {
      nd: ['Net debt to EBITDA', r => r.ndEbitda, v => fmt.x(v, 1), 'Debt minus cash, divided by operating profit before depreciation. Above 3× is stretched; below zero means more cash than debt.', 'desc'],
      de: ['Debt to equity', r => r.de, v => fmt.x(v, 2), 'Total debt divided by shareholders’ funds.', 'desc'],
      cash: ['Cash, US$', r => r.cashUsd, v => fmt.usd(v), 'Cash and equivalents at the year end.', 'desc'],
      ic: ['Interest cover', r => (isNum(r.intCover) && r.intCover < 500 ? r.intCover : null), v => fmt.x(v, 1), 'Operating profit (EBIT) divided by interest paid. Below 3× is thin. Not every company reports interest separately.', 'asc'],
    }, extraCols: [['Net debt, US$', r => r.ndUsd, v => fmt.usd(v)]] });
  rankCard({ id: 'cashQuality', code: 'CSH', title: 'Do profits turn into cash?', keys: 'cash conversion free cash flow yield capex intensity', foot: usdNote,
    measures: {
      conv: ['Cash conversion', r => (isNum(r.cashConv) && Math.abs(r.cashConv) < 20 ? r.cashConv : null), v => fmt.x(v, 2), 'Cash from operations divided by net profit, profitable companies only. Around 1× or more is healthy; jewellers building stock often run below.', 'desc'],
      fcfy: ['Free cash flow yield', r => r.fcfYield, v => fmt.share(v, 1), 'Free cash flow (operating cash minus capital spending) as a share of today’s market value.', 'desc'],
      capex: ['Capital spending, % of sales', r => r.capexInt, v => fmt.share(v, 1), 'Spending on stores, plants and equipment as a share of sales.', 'desc', true],
    } });
  rankCard({ id: 'revEmp', code: 'RPE', title: 'Sales per employee', keys: 'revenue per employee productivity staff', foot: usdNote + ' Staff numbers are full-time employees as carried by the feed.',
    measures: { rpe: ['Sales per employee, US$', r => r.revPerEmp, v => fmt.usd(v), 'Latest yearly sales in US dollars divided by full-time staff. Wholesalers and exporters score high; store chains lower.', 'desc', true] },
    extraCols: [['Employees', r => r.e.employees, v => fmt.n(v)]] });

  /* ---------- DUP: what drives return on equity ---------- */
  JXC.define({
    id: 'dupont', code: 'DUP', title: 'Drivers of return on equity', keys: 'dupont roe margin asset turnover leverage decomposition', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      const box = h('div', { style: { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' } });
      const segBox = segSel(JXC.state.segment, v => JXC.set({ segment: v }));
      ctx.body.append(h('div.bar-ctl', segBox, h('span.cc-how', 'Return on equity = net margin × asset turnover (sales ÷ assets) × leverage (assets ÷ equity), latest year, averages of opening and closing balances.')), box);
      const cols = [{ t: 'Company', l: 1 }, { t: 'Net margin' }, { t: '× Asset turnover' }, { t: '× Leverage' }, { t: '= Return on equity' }, { t: 'Year', l: 1 }];
      const rowsOf = () => { const seg = JXC.state.segment; const rs = lat().filter(r => inSeg(r, seg) && !r.e.flag && isNum(r.nm) && isNum(r.at) && isNum(r.lev) && isNum(r.roe));
        const mx = k => Math.max(...rs.map(r => Math.abs(r[k])));
        const M = { nm: mx('nm'), at: mx('at'), lev: mx('lev'), roe: mx('roe') };
        return rs.map(r => Object.assign([{ v: r.e.n, el: h('span', h('span.swatch', { style: { background: JXC.segColor(r.e.seg) } }), ' ' + r.e.n) }, { v: r.nm, el: CC.cellBar(r.nm, M.nm, fmt.share(r.nm), C.s1) }, { v: r.at, el: CC.cellBar(r.at, M.at, fmt.x(r.at, 2), C.s2) }, { v: r.lev, el: CC.cellBar(r.lev, M.lev, fmt.x(r.lev, 1), C.s3) }, { v: r.roe, el: CC.cellBar(r.roe, M.roe, fmt.share(r.roe), C.s4) }, r.fy], { onclick: () => JXC.set({ symbol: r.e.s }), sel: r.e.s === JXC.state.symbol })); };
      function draw() { segBox.value = JXC.state.segment; const rs = rowsOf(); clear(box).append(rs.length ? JXC.tableView(cols, rs, { sort: 4 }) : JXC.empty('No company in this group has all four figures', '')); ctx.sub(`${rs.length} companies · high margin, fast-selling stock or borrowed money: which one lifts the return`); }
      draw();
      ctx.on((s, k) => { if (k.includes('segment')) draw(); });
      ySrc(ctx, 'Each bar is scaled to the largest value in its column.');
      return { table: () => ({ cols, rows: rowsOf(), sort: 4 }) };
    },
  });

  /* ---------- PEER: compare up to five companies ---------- */
  const PEER_ROWS = [
    ['Market value', r => r.e.mcapUsd, v => fmt.usd(v)], ['Sales, US$', r => r.revUsd, v => fmt.usd(v)], ['Sales growth, last year', r => r.revG, v => fmt.pct(v)], ['Sales growth a year, 3 years', r => r.cagr3, v => fmt.pct(v)],
    ['Gross margin', r => r.gm, v => fmt.share(v)], ['Operating margin', r => r.om, v => fmt.share(v)], ['Net margin', r => r.nm, v => fmt.share(v)], ['Return on equity', r => r.roe, v => fmt.share(v)],
    ['Inventory days', r => (r.byType ? null : r.invDays), v => fmt.n(v, 0)], ['Net debt to EBITDA', r => r.ndEbitda, v => fmt.x(v, 1)], ['Cash conversion', r => r.cashConv, v => fmt.x(v, 2)],
    ['P/E', r => r.e.pe, v => fmt.x(v)], ['EV / EBITDA', r => r.e.evEbitda, v => fmt.x(v)], ['Dividend yield', r => r.e.divY, v => fmt.share(v, 2)], ['Share price, 1 year', r => r.e.perf && r.e.perf.y1, v => fmt.pct(v)],
  ];
  JXC.define({
    id: 'peers', code: 'PEER', title: 'Compare companies', keys: 'peer comparison side by side benchmark competitors', w: 12, h: 9, minW: 5, minH: 7,
    render(ctx) {
      let picks = store.get('peer.picks', null), token = 0;
      const seed = () => { const e = JXC.sym(JXC.state.symbol) || EQ[0]; return [e.s, ...EQ.filter(x => x.seg === e.seg && x.s !== e.s && !x.stale).sort((a, b) => (b.mcapUsd || 0) - (a.mcapUsd || 0)).slice(0, 3).map(x => x.s)]; };
      if (!Array.isArray(picks) || !picks.length) picks = seed();
      picks = picks.filter(s => JXC.sym(s)).slice(0, 5);
      const bar = h('div.cc-peers'), tbl = h('div.scroll', { style: { flex: '1 1 0' } }), el1 = h('div.chart.cc-chart'), el2 = h('div.chart.cc-chart');
      ctx.body.append(h('div.bar-ctl', bar), h('div.cc-split', tbl, h('div.cc-col', { style: { flex: '1 1 0', borderLeft: '1px solid ' + C.line } }, h('div.h2', { style: { padding: '0 18px', margin: '0' } }, 'Share price, one year, start = 100'), el1, h('div.h2', { style: { padding: '0 18px', margin: '6px 0 0' } }, 'Sales growth by year'), el2)));
      const ch1 = JXC.makeChart(el1), ch2 = JXC.makeChart(el2);
      const col = i => C['s' + (i + 1)];
      const save = () => store.set('peer.picks', picks);
      function drawBar() {
        clear(bar);
        picks.forEach((s, i) => bar.append(h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px' } }, h('span.swatch', { style: { background: col(i) } }), CC.picker(s, v => { picks[i] = v; save(); draw(); }, { maxW: '170px' }), h('button.btn.sm', { type: 'button', title: 'Remove', 'aria-label': 'Remove ' + ((JXC.sym(s) || {}).n || s), onclick: () => { picks.splice(i, 1); save(); draw(); } }, '×'))));
        if (picks.length < 5) bar.append(h('button.btn.sm', { type: 'button', onclick: () => { const nx = EQ.find(e => !picks.includes(e.s) && !e.stale); if (nx) { picks.push(nx.s); save(); draw(); } } }, '+ Add company'));
        bar.append(h('button.btn.sm', { type: 'button', title: 'The selected company and the three largest in its group', onclick: () => { picks = seed(); save(); draw(); } }, 'Reset to selected company’s group'));
      }
      function draw() {
        drawBar();
        const L = picks.map(s => CC.latest(s) || { e: JXC.sym(s), fy: '–' });
        const head = h('tr', h('th.l', 'Measure'), L.map((r, i) => h('th', h('span.swatch', { style: { background: col(i) } }), ' ' + CC.short(r.e.n, 18))));
        const body = PEER_ROWS.map(([name, get, f]) => { const vals = L.map(r => get(r)); const mx = Math.max(...vals.filter(isNum).map(Math.abs), 1e-9); return h('tr', h('td.l', name), vals.map((v, i) => h('td', CC.cellBar(v, mx, f(v), col(i))))); });
        clear(tbl).append(h('table.t', h('thead', head), h('tbody', body, h('tr', h('td.l', 'Latest year'), L.map(r => h('td', r.fy))))));
        const my = ++token;
        Promise.all(picks.map(s => JXC.px(s).catch(() => null))).then(ps => {
          if (my !== token) return;
          const series = ps.map((p, i) => { if (!p) return null; const lastD = p.t[p.t.length - 1], i0 = p.t.findIndex(d => d >= lastD - 365); const b = p.c[i0]; return E.line(JXC.sym(picks[i]).n, p.t.slice(i0).map((d, k) => [d * 864e5, Math.round(p.c[i0 + k] / b * 1000) / 10]), col(i)); }).filter(Boolean);
          ch1.set(E.base({ legend: E.legend({ show: false }), grid: { top: 10, left: 40, right: 14, bottom: 22 }, tooltip: E.tip({ formatter: ps2 => E.tt(CC.dayLabel(ps2[0].value[0] / 864e5, true), ps2.map(p => ({ color: p.color, name: p.seriesName, value: fmt.n(p.value[1], 1) }))) }), xAxis: E.time(), yAxis: E.val({ scale: true }), series }), true);
        });
        const years = [...new Set(picks.flatMap(s => ((CC.fin(s) || {}).years || []).filter(r => isNum(r.revG)).map(r => CC.fyLabel(r.d).replace('FY', ''))))].sort().slice(-4);
        ch2.set(E.base({ legend: E.legend({ show: false }), grid: { top: 10, left: 40, right: 14, bottom: 22 }, tooltip: E.tip({ axisPointer: { type: 'shadow' }, formatter: ps2 => E.tt('Year ' + ps2[0].name, ps2.map(p => ({ color: p.color, name: p.seriesName, value: fmt.pct(p.value) }))) }),
          xAxis: E.cat(years), yAxis: E.val({ axisLabel: { formatter: v => v + '%' } }),
          series: picks.map((s, i) => { const f = CC.fin(s); return E.bar(JXC.sym(s).n, years.map(y => { const r = f && f.years.find(x => CC.fyLabel(x.d).replace('FY', '') === y); return r && isNum(r.revG) ? Math.round(r.revG * 10) / 10 : null; }), col(i), { barMaxWidth: 12 }); }) }), true);
        ctx.sub(`${picks.length} companies · colours follow the picker order · sales and margins from the latest reported year, in US dollars at today’s rate`);
        ctx.tableChanged();
      }
      draw();
      ySrc(ctx, usdNote + ' Bars in each row are scaled to the largest value in that row.');
      return { resize: () => { ch1.resize(); ch2.resize(); }, destroy: () => { token++; ch1.dispose(); ch2.dispose(); },
        table: () => { const L = picks.map(s => CC.latest(s) || { e: JXC.sym(s) }); return { cols: [{ t: 'Measure', l: 1 }, ...L.map(r => ({ t: r.e.n }))], sort: -1, rows: PEER_ROWS.map(([n, g, f]) => [n, ...L.map(r => ({ v: g(r), t: f(g(r)) }))]) }; } };
    },
  });

  /* ---------- LDR: leaderboards ---------- */
  const BOARDS = [
    ['Fastest growing', 'sales growth a year over 3 years', r => (r.e.flag ? null : r.cagr3), v => fmt.pct(v)],
    ['Most profitable', 'operating margin', r => r.om, v => fmt.share(v)],
    ['Best return on equity', 'net profit ÷ equity', r => (isNum(r.roe) && r.roe < 200 ? r.roe : null), v => fmt.share(v)],
    ['Most indebted', 'net debt ÷ EBITDA', r => r.ndEbitda, v => fmt.x(v, 1)],
    ['Slowest-moving stock', 'inventory days', r => (r.byType ? null : r.invDays), v => fmt.n(v, 0) + ' d'],
    ['Largest by sales', 'US$, latest year', r => (r.e.flag ? null : r.revUsd), v => fmt.usd(v)],
  ];
  JXC.define({
    id: 'leaders', code: 'LDR', title: 'Leaderboards', keys: 'leaderboard top fastest growing profitable indebted largest inventory', w: 12, h: 10, minW: 5, minH: 5,
    render(ctx) {
      const grid = h('div.cc-grid'), segBox = segSel(JXC.state.segment, v => JXC.set({ segment: v }));
      ctx.body.append(h('div.bar-ctl', segBox, h('span.cc-how', 'Top five on each measure, latest reported year. Click a name to select it.')), grid);
      function draw() {
        segBox.value = JXC.state.segment; clear(grid);
        const rs = lat().filter(r => inSeg(r, JXC.state.segment));
        for (const [t, sub, get, f] of BOARDS) {
          const top = rs.filter(r => isNum(get(r))).sort((a, b) => get(b) - get(a)).slice(0, 5);
          grid.append(h('div', h('div.h2', t, h('span.muted', { style: { fontWeight: 400, marginLeft: '6px', fontSize: '12px' } }, sub)), top.length ? JXC.bars(top.map(r => ({ name: r.e.n, value: Math.max(0, get(r)), text: f(get(r)), color: JXC.segColor(r.e.seg), onclick: () => JXC.set({ symbol: r.e.s }), sel: r.e.s === JXC.state.symbol, title: JXC.segName(r.e.seg, true) + ' · ' + r.fy }))) : h('p.note', 'No figures.')));
        }
        ctx.sub(JXC.state.segment === 'all' ? 'all companies' : JXC.segName(JXC.state.segment));
      }
      draw();
      ctx.on((s, k) => { if (k.includes('segment') || k.includes('symbol')) draw(); });
      ySrc(ctx, usdNote + ' Bar colour shows the industry group.');
      return { table: () => { const rs = lat().filter(r => inSeg(r, JXC.state.segment)); return { cols: [{ t: 'Company', l: 1 }, { t: 'Group', l: 1 }, ...BOARDS.map(b => ({ t: b[0] }))], sort: 7, rows: rs.map(r => Object.assign([r.e.n, JXC.segName(r.e.seg, true), ...BOARDS.map(b => ({ v: b[2](r), t: b[3](b[2](r)) }))], { onclick: () => JXC.set({ symbol: r.e.s }) })) }; } };
    },
  });

  /* ---------- AGG: group totals through time ---------- */
  JXC.define({
    id: 'segAgg', code: 'AGG', title: 'Group totals through time', keys: 'aggregate segment country revenue sum median margin trend', w: 7, h: 8, minW: 5, minH: 6,
    render(ctx) {
      let by = store.get('agg.by', 'seg'), last = null;
      const el = h('div.chart.cc-chart'), how = h('div.cc-how');
      ctx.body.append(h('div.bar-ctl', JXC.seg([['seg', 'By group'], ['c', 'By country']], by, v => { by = v; store.set('agg.by', v); draw(); ctx.tableChanged(); }, 'Group by'), how), el);
      const ch = JXC.makeChart(el);
      const HUB = ['IND', 'USA', 'HKG', 'CHN', 'ARE', 'BEL', 'ISR', 'BWA'];
      function draw() {
        // Calendar year in which each financial year ends; only companies with sales in all four years, so the totals compare like with like.
        const yearsAll = [...new Set(EQ.flatMap(e => ((CC.fin(e.s) || {}).years || []).filter(r => isNum(r.rev)).map(r => +r.d.slice(0, 4))))].sort();
        const Y = yearsAll.filter(y => y <= new Date().getFullYear()).slice(-4);
        const keyOf = e => (by === 'seg' ? e.seg : (HUB.includes(e.c) ? e.c : 'OTH'));
        const comp = EQ.filter(e => !e.flag).map(e => { const f = CC.fin(e.s); if (!f) return null; const byY = {}; f.years.forEach(r => { if (isNum(r.rev)) byY[+r.d.slice(0, 4)] = r; }); return Y.every(y => byY[y]) ? { e, f, byY } : null; }).filter(Boolean);
        const enough = k => comp.filter(c => keyOf(c.e) === k).length >= 3; // a total or middle value from one or two companies says little
        const keys = (by === 'seg' ? JXC.segOrder.filter(k => comp.some(c => c.e.seg === k)) : [...HUB.filter(k => comp.some(c => keyOf(c.e) === k)), 'OTH']).filter(enough);
        const color = k => (by === 'seg' ? JXC.segColor(k) : k === 'OTH' ? C.mute : JXC.countryColor(k));
        const name = k => (by === 'seg' ? JXC.segName(k, true) : k === 'OTH' ? 'Other countries' : JXC.cname(k));
        const tot = k => Y.map(y => CC.sum(comp.filter(c => keyOf(c.e) === k).map(c => CC.usd(c.byY[y].rev, c.f.ccy))));
        const med = k => Y.map(y => { const v = CC.median(comp.filter(c => keyOf(c.e) === k).map(c => c.byY[y].om)); return isNum(v) ? Math.round(v * 10) / 10 : null; });
        const cnt = k => comp.filter(c => keyOf(c.e) === k).length;
        ch.set(E.base({ legend: E.legend({ data: keys.map(name) }), axisPointer: { link: [{ xAxisIndex: 'all' }] },
          grid: [{ left: 60, right: 16, top: 56, height: '38%' }, { left: 60, right: 16, top: '70%', bottom: 26 }],
          tooltip: E.tip({ formatter: ps => E.tt(ps[0].name, ps.map(p => ({ color: p.color, name: p.seriesName + (p.seriesIndex >= keys.length ? ', middle op. margin' : ', sales'), value: p.seriesIndex >= keys.length ? fmt.share(p.value) : fmt.usd(p.value) }))) }),
          xAxis: [E.cat(Y.map(String), { gridIndex: 0, axisLabel: { show: false } }), E.cat(Y.map(String), { gridIndex: 1 })],
          yAxis: [E.val({ gridIndex: 0, axisLabel: { formatter: v => fmt.usd(v), showMinLabel: false }, name: 'Total sales', nameTextStyle: { color: C.ink_3, fontSize: 11.5, align: 'left' } }), E.val({ gridIndex: 1, splitNumber: 2, axisLabel: { formatter: v => v + '%' }, name: 'Middle operating margin', nameTextStyle: { color: C.ink_3, fontSize: 11.5, align: 'left' } })],
          series: [...keys.map(k => E.line(name(k), tot(k), color(k), { showSymbol: true, symbolSize: 5 })), ...keys.map(k => E.line(name(k), med(k), color(k), { xAxisIndex: 1, yAxisIndex: 1, showSymbol: true, symbolSize: 5 }))] }), true);
        how.textContent = `${comp.length} companies that reported sales in each of ${Y[0]}–${Y[Y.length - 1]} (the year a financial year ends); groups with fewer than three such companies are left out, and so are bullion traders. ${usdNote}`;
        ctx.sub(by === 'seg' ? 'summed sales and the middle operating margin, by industry group' : 'by head-office country; countries outside the eight main hubs are grouped as other');
        last = { cols: [{ t: by === 'seg' ? 'Group' : 'Country', l: 1 }, { t: 'Companies' }, ...Y.map(y => ({ t: 'Sales ' + y, f: v => fmt.usd(v) })), ...Y.map(y => ({ t: 'Op. margin ' + y, f: v => fmt.share(v) }))], sort: 1 + Y.length, rows: keys.map(k => [name(k), cnt(k), ...tot(k), ...med(k)]) };
      }
      draw();
      ySrc(ctx, '');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => last };
    },
  });

  JXC.addWorkspace({ id: 'fin', name: 'Financials', icon: 'ledger', filters: [],
    desc: 'Company accounts side by side: sales, margins, inventory, debt, cash and what drives returns. From Yahoo Finance’s standardised statements, which can differ from the filed accounts.',
    layout: [['finOne', 0, 0, 7, 11], ['invTrend', 7, 0, 5, 11], ['invRank', 0, 11, 6, 10], ['balance', 6, 11, 6, 10], ['peers', 0, 21, 12, 11], ['cashQuality', 0, 32, 6, 10], ['dupont', 6, 32, 6, 10], ['leaders', 0, 42, 12, 10], ['segAgg', 0, 52, 7, 10], ['revEmp', 7, 52, 5, 10]] }, 'risk');
})();
