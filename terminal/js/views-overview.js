/* Overview panels: key figures, daily brief, movers, sector baskets, news wire. */
(function () {
  'use strict';
  const { h, clear, fmt, C, E, store, isNum } = JXC, D = JXC.data;
  const M = D.markets || { equities: [], metals: [], benchmarks: [], fxBoard: [], segments: [], indices: null };
  const T = D.trade || { totals: {} };
  const BACK = { d1: 1, w1: 5, m1: 21, m3: 63, m6: 126, y1: 252, y3: 756 };
  // Change of a daily series over a named period, using the trading days on file.
  JXC.seriesChange = function (arr, days, p) {
    if (!arr || !arr.length) return null;
    const last = arr.length - 1; let i0;
    if (p === 'ytd') { const y = new Date(days[last] * 864e5).getUTCFullYear(); i0 = last; while (i0 > 0 && new Date(days[i0] * 864e5).getUTCFullYear() === y) i0--; }
    else if (p === 'y5') i0 = 0; else i0 = Math.max(0, last - (BACK[p] || 1));
    const a = arr[last], b = arr[i0];
    return isNum(a) && isNum(b) && b ? (a / b - 1) * 100 : null;
  };
  const latestRec = (re, filter) => JXC.research.filter(r => re.test(r.metric) && isNum(r.value) && (!filter || filter(r))).sort((a, b) => String(b.period).localeCompare(String(a.period)))[0] || null;
  const kindWord = k => ({ official: 'official', 'company-reported': 'company figure', 'analyst-estimate': 'analyst estimate', 'press-report': 'press report' }[k] || k);

  /* ---------- KPI: key figures ---------- */
  JXC.define({
    id: 'kpis', code: 'KPI', title: 'Key figures', keys: 'kpi headline numbers summary', w: 6, h: 3,
    render(ctx) {
      const box = h('div.scroll'); ctx.body.append(box);
      const draw = () => {
        const p = JXC.state.perf, pn = JXC.perfName(p)[2], tiles = h('div.tiles');
        const add = o => tiles.append(JXC.tile(o));
        const idx = M.indices;
        if (idx && idx.series.all) {
          add({ label: `Jewellery and diamond shares (${idx.counts.all})`, value: fmt.pct(JXC.seriesChange(idx.series.all, idx.days, p)), unit: pn, delta: JXC.seriesChange(idx.series.all, idx.days, 'd1'), dd: 2, vs: 'latest session', trend: idx.series.all.slice(-120), src: 'Equal-weight basket in US dollars', onclick: () => JXC.go({ panel: 'baskets' }) });
        }
        for (const s of ['GC=F', 'SI=F', 'PL=F']) {
          const m = (M.metals || []).find(x => x.s === s); if (!m || !isNum(m.px)) continue;
          add({ label: m.n + ', US$ an ounce', value: '$' + fmt.px(m.px), delta: JXC.perfOf(m, p), vs: pn, trend: m.spark, src: m.exch + ' futures', onclick: () => JXC.go({ sym: m.s }) });
        }
        for (const code of ['710491', '710239', '7113']) {
          const y = JXC.bestYear(code), com = JXC.com(code); if (!y || !com) continue;
          const cur = (T.totals[code][y] || {}).X, lf = JXC.tradeLike(code, y, 'X');
          if (!cur || !isNum(cur.w)) continue;
          add({ label: `World exports: ${JXC.lc(com.short)}`, swatch: JXC.famColor(com.fam), value: fmt.usd(cur.w), unit: y, delta: lf ? lf.pct : undefined, vs: lf ? `on ${+y - 1}, same ${lf.n} countries` : `${cur.n} countries reporting`, src: `UN Comtrade, ${cur.n} countries reporting`, onclick: () => { JXC.set({ commodity: code, flow: 'X', year: y }); JXC.grid.show('tradeRank', 'trade'); } });
        }
        {
          const y = JXC.bestYear('710491'), row = y && (((T.totals['710491'][y] || {}).X || {}).top || []).find(r => r[0] === 'IND');
          const prow = y && ((((T.totals['710491'][String(+y - 1)] || {}).X || {}).top) || []).find(r => r[0] === 'IND');
          if (row && row[2]) { const v = row[1] / row[2], pv = prow && prow[2] ? prow[1] / prow[2] : null; add({ label: 'India lab-grown polished, export value per carat', swatch: C.s1, value: '$' + fmt.n(v, 0), unit: y, delta: pv ? (v / pv - 1) * 100 : undefined, vs: pv ? 'on ' + (+y - 1) : undefined, src: 'UN Comtrade: customs value divided by carats', onclick: () => JXC.go({ panel: 'unitValue' }) }); }
        }
        {
          // Lab-grown's share of the polished diamond trade by value; opens the Lab-grown workspace.
          const y = JXC.bestYear('710491'), py = String(+y - 1), w = (code, yr) => ((((T.totals[code] || {})[yr] || {}).X) || {}).w;
          const a = y && w('710491', y), b = y && w('710239', y), pa = y && w('710491', py), pb = y && w('710239', py);
          if (isNum(a) && isNum(b) && a + b > 0 && JXC.workspaces.some(x => x.id === 'lgd')) {
            const s = a / (a + b) * 100, ps = isNum(pa) && isNum(pb) && pa + pb > 0 ? pa / (pa + pb) * 100 : null;
            add({ label: 'Lab-grown share of polished diamond exports, by value', swatch: C.s1, value: fmt.n(s, 1) + '%', unit: y, vs: ps != null ? `${fmt.n(ps, 1)}% in ${py}` : undefined, src: 'UN Comtrade: lab-grown ÷ (lab-grown + natural), all reporting countries', onclick: () => JXC.go({ ws: 'lgd' }) });
          }
        }
        const S = (D.macro || {}).series || {};
        const macroTile =(key, label, asChange) => {
          const s = S[key]; if (!s || !s.last) return;
          if (asChange) add({ label, value: fmt.pct(s.yoy), unit: 'on a year earlier', vs: fmt.month(s.last.d), trend: s.pts.slice(-48).map(x => x[1]), trendColor: C.ink_2, src: s.src, onclick: () => JXC.go({ panel: 'macro', series: key }) });
          else add({ label, value: (s.unit.startsWith('USD billion') ? '$' + fmt.n(s.last.v, 1) + 'bn' : fmt.n(s.last.v, 1)), unit: fmt.month(s.last.d), delta: s.yoy, vs: 'on a year earlier', trend: s.pts.slice(-48).map(x => x[1]), trendColor: C.ink_2, src: s.src, onclick: () => JXC.go({ panel: 'macro', series: key }) });
        };
        macroTile('cpi_jewelry', 'US shop prices for jewellery', true);
        macroTile('imp_diamonds', 'US import prices for diamonds', true);
        macroTile('pce_jewelry', 'US spending on jewellery and watches', false);
        const inr = (M.fxBoard || []).find(x => x.s === 'INR=X');
        if (inr && isNum(inr.px)) add({ label: 'Indian rupees to one US dollar', value: fmt.n(inr.px, 2), delta: JXC.perfOf(inr, p), vs: pn, trend: inr.spark, trendColor: C.ink_2, src: 'Currency market', onclick: () => JXC.go({ sym: 'INR=X' }) });
        const rs = [
          [latestRec(/^Share of US engagement rings with a lab-grown/i), 'US engagement rings with a lab-grown centre stone'],
          [latestRec(/^Global lab-grown diamond jewellery retail sales/i), 'Lab-grown diamond jewellery sales, world'],
          [latestRec(/^Global natural rough diamond production \(volume\)/i), 'Natural rough diamond output, world'],
          [latestRec(/^India gross gem and jewellery exports/i, r => /^FY\d{4}-\d{2}$/.test(r.period)), "India's gem and jewellery exports"],
        ];
        for (const [r, label] of rs) if (r) add({ label, value: JXC.recValue(r), unit: r.period, delta: isNum(r.yoy) ? r.yoy : undefined, vs: isNum(r.yoy) ? 'on a year earlier' : undefined, src: `${r.entity || r.src}, ${kindWord(r.kind)}`, title: r.note || '', onclick: () => JXC.go({ panel: 'insight', sec: r.sec }) });
        clear(box).append(tiles);
      };
      draw();
      ctx.on((s, keys) => { if (keys.includes('perf')) draw(); });
      ctx.sub('click a figure to open its detail');
    },
  });

  /* ---------- BRF: daily brief ---------- */
  JXC.define({
    id: 'brief', code: 'BRF', title: 'Markets and trade, one line each', keys: 'summary today markets strip one line', w: 3, h: 5,
    render(ctx) {
      const B = D.brief;
      if (!B || !B.items || !B.items.length) { ctx.body.append(JXC.empty('No brief yet', 'It is written at the end of each data run.')); return; }
      const box = h('div.scroll.rows.brief'); ctx.body.append(box);
      const rich = text => String(text).split('*').map((part, i) => i % 2 ? h('b', part) : part);
      for (const it of B.items) {
        const icon = it.tone === 'up' ? h('span.ic.up', { title: 'up' }, '▲') : it.tone === 'down' ? h('span.ic.down', { title: 'down' }, '▼') : h('span.ic.muted', '•');
        box.append(h('div.row' + (it.go ? '.click' : ''), it.go ? { style: { cursor: 'pointer' }, tabindex: 0, role: 'button', onclick: () => JXC.go(it.go), onkeydown: e => { if (e.key === 'Enter') JXC.go(it.go); } } : null, icon, h('div.bd', rich(it.text))));
      }
      ctx.sub('computed from the data, ' + fmt.stamp(B.asOf));
    },
  });

  /* ---------- MOV: movers ---------- */
  JXC.define({
    id: 'movers', code: 'MOV', title: 'Movers', keys: 'gainers losers risers fallers shares', w: 3, h: 5,
    render(ctx) {
      const box = h('div.scroll'); ctx.body.append(box);
      const row = (e, p) => h('tr.click' + (e.s === JXC.state.symbol ? '.sel' : ''), { onclick: () => JXC.go({ sym: e.s }) },
        h('td.l', h('span.nm', e.n), h('span.sy', e.s)), h('td', fmt.px(e.px)), h('td', JXC.delta(JXC.perfOf(e, p))));
      const draw = () => {
        const p = JXC.state.perf, es = M.equities.filter(e => !e.stale && isNum(JXC.perfOf(e, p)));
        const sorted = es.slice().sort((a, b) => JXC.perfOf(b, p) - JXC.perfOf(a, p));
        const block = (title, list) => h('table.t', h('thead', h('tr', h('th.l', title), h('th', 'Last'), h('th', JXC.perfName(p)[1]))), h('tbody', list.map(e => row(e, p))));
        clear(box).append(block('Rising most', sorted.slice(0, 8).filter(e => JXC.perfOf(e, p) > 0)), block('Falling most', sorted.slice(-8).reverse().filter(e => JXC.perfOf(e, p) < 0)));
        ctx.sub(JXC.perfName(p)[2] + ', local currency');
      };
      draw();
      ctx.on((s, keys) => { if (keys.includes('perf') || keys.includes('symbol')) draw(); });
      return {
        table: () => ({ cols: [{ t: 'Company', l: 1 }, { t: 'Ticker', l: 1 }, { t: 'Last' }, ...JXC.PERIODS.map(x => ({ t: x[1] }))], sort: 2 + JXC.PERIODS.findIndex(x => x[0] === JXC.state.perf), rows: M.equities.filter(e => !e.stale).map(e => Object.assign([e.n, e.s, { v: e.px, t: fmt.px(e.px) }, ...JXC.PERIODS.map(x => { const v = JXC.perfOf(e, x[0]); return { v, el: JXC.delta(v) }; })], { onclick: () => JXC.go({ sym: e.s }) })) }),
      };
    },
  });

  /* ---------- IDX: sector baskets ---------- */
  const RANGES = [['m6', '6M', 126], ['y1', '1Y', 252], ['y3', '3Y', 756], ['y5', '5Y', 1e6]];
  JXC.define({
    id: 'baskets', code: 'IDX', title: 'Sector baskets', keys: 'index indices segments performance compare', w: 6, h: 4,
    render(ctx) {
      const idx = M.indices;
      if (!idx || !idx.series || !idx.days.length) { ctx.body.append(JXC.empty('No basket data', 'Share prices have not been collected yet.')); return; }
      let range = store.get('baskets.range', 'y1');
      const defs = [{ k: 'all', n: `All ${idx.counts.all} companies`, c: C.ink_1, w: 2.5 },
        ...JXC.segOrder.filter(k => idx.series[k]).map(k => ({ k, n: `${JXC.segName(k, true)} (${idx.counts[k]})`, c: JXC.segColor(k), w: 2 })),
        { k: '^GSPC', n: 'S&P 500', c: C.ink_3, w: 1.5, dash: [5, 4] }, { k: 'GC=F', n: 'Gold', c: C.gold_dim, w: 1.5, dash: [2, 3] }];
      let on = store.get('baskets.on', null) || Object.fromEntries(defs.map(d => [d.n, ['all', 'lgd', 'miners', 'retail_west', 'india', '^GSPC'].includes(d.k)]));
      const ctl = h('div.bar-ctl', h('span.lab', 'Since'), JXC.seg(RANGES.map(r => [r[0], r[1]]), range, v => { range = v; store.set('baskets.range', v); draw(); }, 'Range'), h('span.muted', { style: { fontSize: '12px' } }, 'start of range = 0%. Click a name to show or hide it.'));
      const el = h('div.chart'); ctx.body.append(ctl, el);
      const ch = JXC.makeChart(el);
      const cut = () => Math.max(0, idx.days.length - 1 - RANGES.find(r => r[0] === range)[2]);
      const rebased = (k, i0) => { const a = idx.series[k]; let base = a[i0], j = i0; while (!isNum(base) && j < a.length) base = a[++j]; return idx.days.slice(i0).map((d, i) => [d * 864e5, isNum(a[i0 + i]) && base ? Math.round((a[i0 + i] / base - 1) * 10000) / 100 : null]); };
      function draw() {
        const i0 = cut();
        ch.set(E.base({
          legend: E.legend({ data: defs.map(d => ({ name: d.n })), selected: on }),
          grid: { top: 34, right: 18 },
          tooltip: E.tip({ formatter: ps => { ps = ps.filter(p => p.value[1] != null).sort((a, b) => b.value[1] - a.value[1]); return ps.length ? E.tt(fmt.dayNum(ps[0].value[0] / 864e5), ps.map(p => ({ color: p.color, name: p.seriesName, value: fmt.pct(p.value[1]) }))) : ''; } }),
          xAxis: E.time(), yAxis: E.val({ axisLabel: { formatter: v => (v > 0 ? '+' : '') + v + '%' }, scale: true }),
          series: defs.map(d => E.line(d.n, rebased(d.k, i0), d.c, { lineStyle: { width: d.w, type: d.dash || 'solid' }, z: d.k === 'all' ? 5 : 2, markLine: d.k === 'all' ? E.ref(0, 'start') : undefined })),
        }));
      }
      draw();
      if (ch.chart) ch.chart.on('legendselectchanged', e => { on = e.selected; store.set('baskets.on', on); });
      ctx.foot('Each basket gives every company the same weight, in US dollars. Source: Yahoo Finance prices, ECB exchange rates.');
      return {
        resize: () => ch.resize(), destroy: () => ch.dispose(),
        table: () => ({ cols: [{ t: 'Basket', l: 1 }, ...['d1', 'w1', 'm1', 'm3', 'ytd', 'y1', 'y3', 'y5'].map(p => ({ t: JXC.perfName(p)[1] }))], rows: defs.map(d => [d.n, ...['d1', 'w1', 'm1', 'm3', 'ytd', 'y1', 'y3', 'y5'].map(p => { const v = JXC.seriesChange(idx.series[d.k], idx.days, p); return { v, el: JXC.delta(v) }; })]), sortable: true }),
      };
    },
  });

  /* ---------- NWS: news wire ---------- */
  JXC.define({
    id: 'news', code: 'NWS', title: 'News wire', keys: 'headlines press articles', w: 6, h: 4,
    render(ctx) {
      const N = D.news;
      if (!N || !N.items || !N.items.length) { ctx.body.append(JXC.empty('No headlines yet', 'They are collected on every data run.')); return; }
      let tag = store.get('news.tag', 'all'), q = '', mine = false;
      const count = t => N.items.filter(i => t === 'all' || (i.g || []).includes(t)).length;
      const chips = h('div.chips');
      const tags = [['all', 'All'], ...(N.tags || Object.keys(N.tagNames)).map(t => [t, N.tagNames[t] || t])];
      const paint = () => chips.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === tag)));
      for (const [t, name] of tags) chips.append(h('button', { type: 'button', dataset: { t }, onclick: () => { tag = t; store.set('news.tag', t); paint(); draw(); } }, name, h('small', String(count(t)))));
      const search = h('input.inp', { type: 'search', placeholder: 'Filter headlines', 'aria-label': 'Filter headlines', oninput: JXC.debounce(() => { q = search.value.trim().toLowerCase(); draw(); }, 120) });
      const only = h('button', { type: 'button', 'aria-pressed': 'false', title: 'Only headlines about the selected company', onclick: () => { mine = !mine; only.setAttribute('aria-pressed', String(mine)); draw(); } }, 'Selected company');
      const list = h('div.scroll.rows');
      ctx.body.append(h('div.bar-ctl', chips, h('span.grow', { style: { flex: 1 } }), h('div.chips', only), search), list);
      const safe = u => /^https?:\/\//i.test(u || '');
      function draw() {
        const sym = JXC.state.symbol;
        const items = N.items.filter(i => (tag === 'all' || (i.g || []).includes(tag)) && (!q || (i.t + ' ' + (i.s || '')).toLowerCase().includes(q)) && (!mine || (i.y || []).includes(sym))).slice(0, 220);
        clear(list);
        if (!items.length) { list.append(JXC.empty('No headlines match', mine ? 'Nothing on file mentions ' + ((JXC.sym(sym) || {}).n || 'this company') + '.' : 'Try another topic or a shorter search.')); return; }
        for (const i of items) {
          list.append(h('div.row', h('span.tm', { title: fmt.stamp(i.d) }, fmt.ago(i.d)),
            h('div.bd', safe(i.u) ? h('a.h', { href: i.u, target: '_blank', rel: 'noopener noreferrer' }, i.t) : h('span.h', i.t),
              h('div.m', h('span', i.s || ''), (i.g || []).map(g => h('span.tag', N.tagNames[g] || g)), (i.y || []).map(s => { const e = JXC.sym(s); return e ? h('button.tag.gold', { type: 'button', style: { cursor: 'pointer', background: 'none' }, onclick: () => JXC.go({ sym: s }) }, e.n) : null; })))));
        }
        ctx.sub(`${items.length} of ${N.items.length} headlines`);
      }
      paint(); draw();
      ctx.on((s, keys) => { if (keys.includes('symbol') && mine) draw(); });
      ctx.foot(N.source || 'Headlines link to the original publishers.');
    },
  });
})();
