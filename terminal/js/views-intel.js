/* Intelligence panels: price and demand gauges, metals and currencies, research figures, private companies, deals and calendar, sources, research ledger. */
(function () {
  'use strict';
  const { h, clear, fmt, C, E, store, isNum } = JXC, D = JXC.data;
  const M = D.markets || { equities: [], metals: [], fxBoard: [] };
  const R = D.research || { records: [], sections: {}, counts: {}, companies: [], events: [], gaps: [], notes: [] };
  const SECS = R.sections || {};
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : null);
  const link = (name, url) => (safeUrl(url) ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, name || 'source') : (name ? h('span', name) : null));
  const pad2 = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
  // A calendar day written as YYYY-MM-DD, read without any time-zone shift.
  const isoDay = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? (+m[3]) + ' ' + MON[+m[2] - 1] + ' ' + m[1] : (s ? String(s) : '–'); };
  const when = s => (!s ? '–' : /T\d/.test(s) ? fmt.stamp(s) : /^\d{4}-\d{2}-\d{2}$/.test(s) ? isoDay(s) : /^\d{4}-\d{2}$/.test(s) ? fmt.month(s) : String(s));
  const KINDS = [['official', 'Official'], ['company-reported', 'Company'], ['analyst-estimate', 'Estimate'], ['press-report', 'Press']];
  const gap = () => h('span', { style: { flex: 1 } });
  const dash = v => (v == null || v === '' ? '–' : v);

  // Chips to filter research by how solid a figure is. Single choice, with counts.
  function kindChips(list, cur, onPick) {
    const box = h('div.chips', { role: 'group', 'aria-label': 'Type of figure' });
    const add = (k, label, n) => box.append(h('button', { type: 'button', dataset: { k }, 'aria-pressed': String(cur === k), onclick: () => { box.paint(k); onPick(k); } }, label, h('small', String(n))));
    add('all', 'All types', list.length);
    for (const [k, label] of KINDS) { const n = list.filter(r => r.kind === k).length; if (n) add(k, label, n); }
    box.paint = v => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === v)));
    return box;
  }
  // A table that sorts on header click and keeps its sort between visits. cols: [{k, t, l, wrap, tip, get, cell}]
  function sortTable(cols, key, def, cls) {
    let sort = store.get(key, def), rows = [], attrs = null, emptyText = '';
    if (!cols.some(c => c.k === sort.k)) sort = def;
    const thead = h('thead'), tbody = h('tbody'), el = h('div.scroll', h('table.t' + (cls || ''), thead, tbody));
    thead.addEventListener('click', ev => { const th = ev.target.closest('th[data-k]'); if (!th) return; const k = th.dataset.k; sort = { k, d: sort.k === k ? -sort.d : (cols.find(c => c.k === k).l ? 1 : -1) }; store.set(key, sort); paint(); });
    function paint() {
      const col = cols.find(c => c.k === sort.k) || cols[0];
      const list = rows.slice().sort((a, b) => { const x = col.get(a), y = col.get(b); if (x == null || x === '') return 1; if (y == null || y === '') return -1; return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * sort.d; });
      clear(thead).append(h('tr', cols.map(c => h('th' + (c.l ? '.l' : ''), { 'data-k': c.k, 'data-sort': '1', title: c.tip || '', 'aria-sort': c.k === sort.k ? (sort.d > 0 ? 'ascending' : 'descending') : 'none' }, c.t))));
      clear(tbody);
      for (const r of list) { const a = attrs ? attrs(r) : {}; tbody.append(h('tr' + (a.onclick ? '.click' : '') + (a.sel ? '.sel' : ''), { onclick: a.onclick || null, title: a.title || null }, cols.map(c => h('td' + (c.l ? '.l' : '') + (c.wrap ? '.wrap' : ''), dash(c.cell(r)))))); }
      if (!list.length) tbody.append(h('tr', h('td.l', { colspan: cols.length, style: { padding: '18px', color: C.ink_3, whiteSpace: 'normal' } }, emptyText)));
    }
    return { el, set(rs, rowAttrs, empty) { rows = rs; attrs = rowAttrs; emptyText = empty || 'Nothing matches.'; paint(); } };
  }

  /* ---------- ECO: prices and demand gauges ---------- */
  const S = (D.macro || {}).series || {};
  const showMacro = (s, v) => { if (!isNum(v)) return '–'; const u = String(s.unit || ''); if (/^USD billion/i.test(u)) return '$' + fmt.n(v, 1) + 'bn'; if (u === 'index') return fmt.n(v, 1); return fmt.n(v, 1) + ' ' + u; };
  const unitWord = s => (/^USD billion/i.test(s.unit) ? 'US$ billions a year' : s.unit === 'index' ? 'index points' : s.unit);
  const prevDate = (d, freq) => { const m = /^(\d{4})(?:-(\d{2}))?$/.exec(d); if (!m) return null; return freq === 'A' || !m[2] ? String(+m[1] - 1) : (+m[1] - 1) + '-' + m[2]; };
  // Change on the same date a year earlier, matched by date so a gap in the data can never shift the comparison.
  const yoyOf = s => { const by = new Map(s.pts.map(p => [p[0], p[1]])); return s.pts.map(p => { const b = by.get(prevDate(p[0], s.freq)); return [p[0], isNum(p[1]) && isNum(b) && b ? Math.round((p[1] / b - 1) * 10000) / 100 : null]; }).filter(p => p[1] != null); };
  JXC.define({
    id: 'macro', code: 'ECO', title: 'Prices and demand gauges', keys: 'macro economy consumer prices cpi import prices spending jobs sentiment inflation', w: 6, h: 7, minW: 3, minH: 4,
    render(ctx) {
      const keys = Object.keys(S);
      if (!keys.length) { ctx.body.append(JXC.empty('No gauges on file', 'They are collected from US government statistics on every data run.')); return {}; }
      let mode = store.get('eco.mode', 'lvl'), cmp = store.get('eco.cmp', ''), lastTable = null;
      const cur = () => (S[JXC.state.macro] ? JXC.state.macro : keys[0]);
      const sel = JXC.select(keys.map(k => [k, S[k].title]), cur(), v => JXC.set({ macro: v }), 'Gauge');
      sel.style.maxWidth = '280px';
      const modeSeg = JXC.seg([['lvl', 'Level'], ['yoy', 'Change on a year earlier']], mode, v => { mode = v; store.set('eco.mode', v); draw(); ctx.tableChanged(); }, 'Show');
      const cmpBox = h('span', { style: { display: 'inline-flex', gap: '6px', alignItems: 'center' } });
      const head = h('div.headline'), el = h('div.chart');
      ctx.body.append(h('div.bar-ctl', sel, modeSeg, gap(), cmpBox), head, el);
      const ch = JXC.makeChart(el);
      function drawCmp(k) {
        const s = S[k], opts = keys.filter(x => x !== k && S[x].freq === s.freq);
        if (cmp && !opts.includes(cmp)) cmp = '';
        clear(cmpBox).append(h('span.lab', 'Compare with'), JXC.select([['', 'Nothing'], ...opts.map(x => [x, S[x].title])], cmp, v => { cmp = v; store.set('eco.cmp', v); draw(); ctx.tableChanged(); }, 'Compare with'));
        cmpBox.title = s.freq === 'A' ? 'Only other yearly series can be compared with a yearly one.' : 'Only other monthly series can be compared with a monthly one.';
      }
      function draw() {
        const k = cur(), s = S[k]; drawCmp(k);
        if (sel.value !== k) sel.value = k;
        const o = cmp ? S[cmp] : null, yoy = mode === 'yoy';
        ctx.sub(s.title + (o ? ' and ' + o.title : ''));
        clear(head).append(h('span.big', showMacro(s, s.last && s.last.v)), h('span.cap', s.last ? (s.freq === 'A' ? 'year ' : '') + fmt.month(s.last.d) : ''), h('span', JXC.delta(s.yoy), h('span.cap', ' on a year earlier')));
        if (o) head.append(h('span.cap', `Compared with: ${o.title}, ${showMacro(o, o.last && o.last.v)} in ${fmt.month(o.last && o.last.d)}, `, JXC.delta(o.yoy), ' on a year earlier'));
        const A = yoy ? yoyOf(s) : s.pts.filter(p => isNum(p[1])), B = o ? (yoy ? yoyOf(o) : o.pts.filter(p => isNum(p[1]))) : null;
        let dates, sa, sb = null, label, valFmt, axFmt;
        if (B) {
          const ma = new Map(A), mb = new Map(B), shared = A.map(p => p[0]).filter(d => mb.has(d)).sort();
          if (!shared.length) { ch.set({ series: [] }, true); clear(head).append(h('span.cap', 'These two series have no dates in common, so they cannot be drawn together.')); lastTable = null; return; }
          const d0 = shared[0];
          dates = [...new Set([...A.map(p => p[0]), ...B.map(p => p[0])])].filter(d => d >= d0).sort();
          if (yoy) { sa = dates.map(d => (ma.has(d) ? ma.get(d) : null)); sb = dates.map(d => (mb.has(d) ? mb.get(d) : null)); label = 'Change on a year earlier'; valFmt = v => fmt.pct(v); axFmt = v => (v > 0 ? '+' : '') + v + '%'; }
          else { const a0 = ma.get(d0), b0 = mb.get(d0), rb = (m, b) => d => (m.has(d) && b ? Math.round(m.get(d) / b * 1000) / 10 : null); sa = dates.map(rb(ma, a0)); sb = dates.map(rb(mb, b0)); label = `Both set to 100 in ${fmt.month(d0)}`; valFmt = v => fmt.n(v, 1); axFmt = v => v; }
        } else {
          dates = A.map(p => p[0]); sa = A.map(p => p[1]);
          if (yoy) { label = 'Change on a year earlier'; valFmt = v => fmt.pct(v); axFmt = v => (v > 0 ? '+' : '') + v + '%'; } else { label = unitWord(s); valFmt = v => showMacro(s, v); axFmt = v => (/^USD billion/i.test(s.unit) ? '$' + v + 'bn' : fmt.compact(v)); }
        }
        head.append(h('span.cap', { style: { marginLeft: 'auto' } }, 'Chart: ' + JXC.lc(label)));
        const tipRow = (name, color, arr, i, raw) => { const v = arr[i]; if (v == null) return null; let txt = valFmt(v); if (raw && !yoy && B) { const rv = new Map(raw.pts).get(dates[i]); if (isNum(rv)) txt += '  (' + showMacro(raw, rv) + ')'; } return { color, name, value: txt }; };
        ch.set(E.base({
          legend: B ? E.legend() : undefined, grid: { top: B ? 34 : 22, right: 18 },
          tooltip: E.tip({ formatter: ps => { ps = [].concat(ps); if (!ps.length) return ''; const i = ps[0].dataIndex; return E.tt(fmt.month(dates[i]), [tipRow(s.title, C.s1, sa, i, s), B ? tipRow(o.title, C.s2, sb, i, o) : null]); } }),
          xAxis: E.cat(dates.map(d => fmt.monthShort(d)), { boundaryGap: false }),
          yAxis: E.val({ scale: !yoy, axisLabel: { formatter: axFmt } }),
          series: [E.line(s.title, sa, C.s1, { z: 3, markLine: yoy ? E.ref(0, 'no change') : (B ? E.ref(100, 'start') : undefined) }), B ? E.line(o.title, sb, C.s2) : null].filter(Boolean),
        }), true);
        const cols = [{ t: s.freq === 'A' ? 'Year' : 'Month', l: 1 }, { t: s.title + (yoy ? ', change' : B ? ', set to 100' : '') }];
        if (B) cols.push({ t: o.title + (yoy ? ', change' : ', set to 100') });
        lastTable = { cols, sort: 0, dir: -1, rows: dates.map((d, i) => { const row = [{ v: d, t: fmt.month(d) }, { v: sa[i], t: sa[i] == null ? '–' : valFmt(sa[i]) }]; if (B) row.push({ v: sb[i], t: sb[i] == null ? '–' : valFmt(sb[i]) }); return row; }) };
        ctx.foot(h('span', { title: s.what || '' }, (s.what || '') + ' '), link('Source: ' + (s.src || 'source'), s.url));
      }
      draw();
      ctx.on((st, ks) => { if (ks.includes('macro')) { draw(); ctx.tableChanged(); } });
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => lastTable };
    },
  });

  /* ---------- MTL: metals and currencies ---------- */
  const METAL_COLOR = () => ({ 'GC=F': C.s2, 'SI=F': C.ink_2, 'PL=F': C.s1, 'PA=F': C.s3 });
  const MRANGES = [['m1', '1M', 31], ['m3', '3M', 92], ['m6', '6M', 183], ['y1', '1Y', 366], ['y3', '3Y', 1096], ['y5', '5Y', 1827]];
  JXC.define({
    id: 'metals', code: 'MTL', title: 'Metals and currencies', keys: 'gold silver platinum palladium bullion fx currencies rupee dollar exchange rates', w: 6, h: 6, minW: 4, minH: 4,
    render(ctx) {
      const metals = M.metals || [], fx = M.fxBoard || [], col = METAL_COLOR();
      let range = store.get('mtl.range', 'y1'), token = 0, px = null, lastTable = null;
      if (!MRANGES.some(r => r[0] === range)) range = 'y1';
      const tiles = h('div.tiles', { style: { flex: 'none' } }), note = h('span.muted', { style: { fontSize: '12px' } }), el = h('div.chart', { style: { minHeight: '150px' } }), fxBox = h('div.scroll');
      const left = h('div', { style: { flex: '1.25 1 0', display: 'flex', flexDirection: 'column', minHeight: 0 } },
        h('div.bar-ctl', h('span.lab', 'Change since'), JXC.seg(MRANGES.map(r => [r[0], r[1]]), range, v => { range = v; store.set('mtl.range', v); drawChart(); ctx.tableChanged(); }, 'Range'), note), el);
      const right = h('div', { style: { flex: '1 1 0', display: 'flex', flexDirection: 'column', minHeight: 0, borderLeft: '1px solid ' + C.line } }, h('div.h2', { style: { margin: '8px 10px 4px' } }, 'Currencies'), fxBox);
      ctx.body.append(tiles, h('div.split', left, right));
      const ch = JXC.makeChart(el);
      function drawTiles() {
        const p = JXC.state.perf, pn = JXC.perfName(p);
        clear(tiles);
        if (!metals.length) { tiles.append(JXC.empty('No metal prices on file', '')); return; }
        for (const m of metals) tiles.append(JXC.tile({ label: m.n + ', US$ an ounce', swatch: col[m.s] || C.mute, value: isNum(m.px) ? '$' + fmt.px(m.px) : '–', delta: JXC.perfOf(m, p), vs: pn[2], trend: m.spark, src: m.exch ? m.exch + ' futures' : null, onclick: () => JXC.go({ sym: m.s }) }));
      }
      function drawFx() {
        const p = JXC.state.perf, pn = JXC.perfName(p);
        clear(fxBox);
        if (!fx.length) { fxBox.append(JXC.empty('No currency rates on file', '')); return; }
        fxBox.append(JXC.tableView([{ t: 'Pair', l: 1 }, { t: 'What it is', l: 1 }, { t: 'Rate' }, { t: '1D' }, { t: pn[1] }, { t: '3 months' }],
          fx.map(e => Object.assign([e.pair || e.s, e.n, { v: e.px, t: fmt.px(e.px) }, { v: e.chg, el: JXC.delta(e.chg, 2) }, { v: JXC.perfOf(e, p), el: JXC.delta(JXC.perfOf(e, p)) }, { v: null, el: JXC.spark(e.spark, { w: 64, h: 16, color: C.ink_2 }) }], { onclick: () => JXC.go({ sym: e.s }), sel: e.s === JXC.state.symbol })), { sort: -1 }));
        const sc = fxBox.firstChild; if (sc && sc.classList) sc.classList.remove('scroll');
      }
      function load() {
        const my = ++token; note.textContent = 'Loading price history…';
        Promise.all(metals.map(m => JXC.px(m.s).then(d => ({ m, d }), () => ({ m, d: null })))).then(list => { if (my !== token) return; px = list; drawChart(); ctx.tableChanged(); });
      }
      function drawChart() {
        if (!px) return;
        const ok = px.filter(x => x.d && x.d.t && x.d.t.length), bad = px.filter(x => !ok.includes(x));
        note.textContent = bad.length ? `No price history on file for ${bad.map(x => x.m.n).join(', ')}.` : 'start of range = 0%';
        if (!ok.length) { ch.set({ series: [] }, true); lastTable = null; return; }
        const days = MRANGES.find(r => r[0] === range)[2], last = Math.max(...ok.map(x => x.d.t[x.d.t.length - 1])), cut = last - days;
        const lines = ok.map(({ m, d }) => {
          let i0 = d.t.findIndex((t, i) => t >= cut && isNum(d.c[i])); if (i0 < 0) return { m, data: [] };
          const base = d.c[i0];
          return { m, data: d.t.slice(i0).map((t, j) => [t * 864e5, isNum(d.c[i0 + j]) && base ? Math.round((d.c[i0 + j] / base - 1) * 10000) / 100 : null]) };
        });
        ch.set(E.base({
          legend: E.legend(), grid: { top: 34, right: 18 },
          tooltip: E.tip({ formatter: ps => { ps = [].concat(ps).filter(p => p.value && p.value[1] != null).sort((a, b) => b.value[1] - a.value[1]); return ps.length ? E.tt(fmt.dayNum(ps[0].value[0] / 864e5), ps.map(p => ({ color: p.color, name: p.seriesName, value: fmt.pct(p.value[1]) }))) : ''; } }),
          xAxis: E.time(), yAxis: E.val({ scale: true, axisLabel: { formatter: v => (v > 0 ? '+' : '') + v + '%' } }),
          series: lines.map((x, i) => E.line(x.m.n, x.data, col[x.m.s] || C.mute, { z: 3, markLine: i === 0 ? E.ref(0, 'start') : undefined })),
        }), true);
        const allDays = [...new Set(lines.flatMap(x => x.data.map(p => p[0])))].sort((a, b) => a - b), maps = lines.map(x => new Map(x.data));
        lastTable = { cols: [{ t: 'Date', l: 1 }, ...lines.map(x => ({ t: x.m.n, f: v => fmt.pct(v) }))], sort: 0, dir: -1, rows: allDays.map(t => [{ v: t, t: fmt.dayNum(t / 864e5) }, ...maps.map(mp => (mp.has(t) ? mp.get(t) : null))]) };
      }
      drawTiles(); drawFx(); load();
      ctx.sub('metals in US dollars an ounce · currencies against the US dollar');
      ctx.on((s, keys) => { if (keys.includes('perf')) { drawTiles(); drawFx(); } else if (keys.includes('symbol')) drawFx(); });
      ctx.foot('Metal futures and currency rates: Yahoo Finance. The chart shows each metal’s price change since the start of the range.');
      return { resize: () => ch.resize(), destroy: () => { token++; ch.dispose(); }, table: () => lastTable };
    },
  });

  /* ---------- RSH: research figures ---------- */
  const axisFmt = (unit, v) => { const u = String(unit || '').toLowerCase(); if (u === 'percent') return v + '%'; if (u === 'usd') return fmt.usd(v); if (u === 'usd per carat') return '$' + fmt.compact(v); if (u === 'carats') return fmt.compact(v) + ' ct'; return fmt.compact(v); };
  // Series worth a chart: one measure, one entity, one unit, at least three periods of the same kind (all years, all quarters, all months...).
  function chartSeries(recs) {
    const g = new Map();
    for (const r of recs) { if (!isNum(r.value) || r.unit === 'text' || !r.period) continue; const k = [r.metric, r.entity || r.iso || '', r.unit].join('|'); if (!g.has(k)) g.set(k, []); g.get(k).push(r); }
    const out = [];
    for (const list of g.values()) {
      const byShape = new Map();
      for (const r of list) { const sh = String(r.period).replace(/\d/g, '9'); if (!byShape.has(sh)) byShape.set(sh, new Map()); const pm = byShape.get(sh), old = pm.get(r.period); if (!old || String(r.sdate || '') > String(old.sdate || '')) pm.set(r.period, r); }
      const best = [...byShape.values()].sort((a, b) => b.size - a.size)[0];
      if (!best || best.size < 3) continue;
      const pts = [...best.values()].sort((a, b) => String(a.period).localeCompare(String(b.period)));
      out.push({ r: pts[pts.length - 1], pts });
    }
    return out;
  }
  JXC.define({
    id: 'insight', code: 'RSH', title: 'Research figures', keys: 'research market size prices demand exports policy hubs lab grown natural estimates', w: 6, h: 5, minW: 3, minH: 3,
    render(ctx) {
      const secKeys = Object.keys(SECS).filter(k => JXC.research.some(r => r.sec === k));
      if (!secKeys.length) { ctx.body.append(JXC.empty('No research figures yet', 'They are part of the research ledger.')); return {}; }
      let kind = 'all', q = '', charts = [];
      const cur = () => (secKeys.includes(JXC.state.rsec) ? JXC.state.rsec : secKeys[0]);
      const recs = () => JXC.research.filter(r => r.sec === cur());
      const sel = JXC.select(secKeys.map(k => [k, SECS[k] + ' (' + JXC.research.filter(r => r.sec === k).length + ')']), cur(), v => JXC.set({ rsec: v }), 'Topic');
      const chipHost = h('span', { style: { display: 'contents' } });
      const search = h('input.inp', { type: 'search', placeholder: 'Find a figure', 'aria-label': 'Find a figure', oninput: JXC.debounce(() => { q = search.value.trim().toLowerCase(); draw(); }, 120) });
      const box = h('div.scroll');
      ctx.body.append(h('div.bar-ctl', sel, chipHost, gap(), search), box);
      const chips = () => { kind = 'all'; clear(chipHost).append(kindChips(recs(), kind, k => { kind = k; draw(); })); };
      const kill = () => { charts.forEach(c => c.dispose()); charts = []; };
      const match = r => (kind === 'all' || r.kind === kind) && (!q || [r.metric, r.entity, r.country, r.city, r.period, r.src, r.note].filter(Boolean).join(' ').toLowerCase().includes(q));
      function draw() {
        kill(); clear(box);
        if (sel.value !== cur()) sel.value = cur();
        const all = recs(), list = all.filter(match).sort((a, b) => String(b.period || '').localeCompare(String(a.period || '')));
        ctx.sub(`${SECS[cur()]} · ${list.length} of ${all.length} figures`);
        if (!list.length) { box.append(JXC.empty('No figure matches', 'Pick another type or clear the search.')); return; }
        const ser = chartSeries(list);
        if (ser.length) {
          const cards = h('div.cards', { style: { gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' } });
          box.append(h('div.h2', { style: { margin: '10px 10px 0' } }, 'Figures over time'), cards);
          for (const { r, pts } of ser) {
            const el = h('div', { style: { height: '150px' } }), periods = pts.map(p => String(p.period)), vals = pts.map(p => p.value), bars = pts.length <= 8, name = r.entity || 'Figure';
            cards.append(h('div.card', h('h4', h('b', { style: { fontWeight: 600, minWidth: 0 } }, r.metric), h('span', r.entity || (r.iso ? JXC.cname(r.iso) : ''))), el,
              h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', fontSize: '12px', color: C.ink_3, marginTop: '4px' } }, 'Latest:', JXC.kindTag(r.kind), link(r.src || 'source', r.url), h('span', `${pts.length} periods, each listed below with its source`))));
            charts.push(JXC.makeChart(el, E.base({
              grid: { top: 10, right: 10, bottom: 2, left: 2 },
              tooltip: E.axisTip(v => JXC.recValue({ value: v, unit: r.unit })),
              xAxis: E.cat(periods), yAxis: E.val({ splitNumber: 3, scale: !bars, axisLabel: { formatter: v => axisFmt(r.unit, v) } }),
              series: [bars ? E.bar(name, vals, C.s1) : E.line(name, vals, C.s1, { showSymbol: vals.length <= 16 })],
            })));
          }
          box.append(h('div.h2', { style: { margin: '12px 10px 4px' } }, 'Every figure, newest first'));
        }
        list.forEach(r => box.append(JXC.recRow(r)));
      }
      chips(); draw();
      ctx.on((s, keys) => { if (keys.includes('rsec')) { chips(); draw(); ctx.tableChanged(); } });
      ctx.foot('Each figure carries its type and a link to where it was published. Estimates from different sources often disagree; they are shown side by side, not averaged.');
      return {
        resize: () => charts.forEach(c => c.resize()), destroy: kill,
        table: () => ({ cols: [{ t: 'Who or where', l: 1 }, { t: 'What', l: 1, wrap: 1 }, { t: 'Figure' }, { t: 'Period', l: 1 }, { t: 'Type', l: 1 }, { t: 'Source', l: 1 }, { t: 'Published', l: 1 }], sort: 3, dir: -1,
          rows: recs().map(r => [r.entity || [r.city, r.iso && r.iso !== 'WLD' ? JXC.cname(r.iso) : null].filter(Boolean).join(', ') || 'World', r.metric, { v: r.value, t: JXC.recValue(r) }, r.period || '', { v: r.kind, el: JXC.kindTag(r.kind) }, { v: r.src, el: link(r.src || 'source', r.url) }, r.sdate || '']) }),
      };
    },
  });

  /* ---------- PVT: private companies and brands ---------- */
  const usdWith = (v, extra, full) => (isNum(v) ? h('span', { title: full || '' }, fmt.usd(v), extra ? h('span.muted', { style: { fontSize: '12px' } }, ' ' + extra) : null) : '–');
  const shortPer = p => { const m = /(FY|CY)?\s?(20\d\d)(-\d\d)?/.exec(String(p || '')); return m ? (m[1] || '') + m[2] + (m[3] || '') : ''; };
  const placeOf = c => [c.city, c.iso ? JXC.cname(c.iso) : null].filter(Boolean).join(', ');
  JXC.define({
    id: 'private', code: 'PVT', title: 'Private companies and brands', keys: 'private companies brands unlisted growers retailers revenue valuation owners', w: 7, h: 7, minW: 4, minH: 4,
    render(ctx) {
      const all = (R.companies || []).filter(c => c && c.name);
      if (!all.length) {
        ctx.body.append(h('div.empty', h('div', h('b', 'Being researched'), 'Listed companies are in the Markets workspace.', h('div', { style: { marginTop: '10px' } }, h('button.btn.sm', { type: 'button', onclick: () => JXC.grid.open('markets') }, 'Open Markets')))));
        ctx.sub('no companies on file yet');
        return {};
      }
      let q = '';
      const idOf = c => c.id || c.name;
      const COLS = [
        { k: 'name', t: 'Company', l: 1, get: c => c.name, cell: c => h('span.cn', { title: c.name, style: { display: 'inline-block', maxWidth: '170px', overflow: 'hidden', textOverflow: 'ellipsis', verticalAlign: 'bottom' } }, c.name) },
        { k: 'seg', t: 'Kind', l: 1, get: c => c.seg, cell: c => c.seg },
        { k: 'where', t: 'Country', l: 1, get: c => String(placeOf(c) || '').split(', ').pop(), cell: c => h('span', { title: placeOf(c) || '' }, String(placeOf(c) || '').split(', ').pop() || '–') },
        { k: 'rev', t: 'Revenue', tip: 'Converted to US dollars; the period it covers is shown beside it', get: c => (isNum(c.revUsd) ? c.revUsd : null), cell: c => usdWith(c.revUsd, shortPer(c.revPeriod), c.revPeriod) },
        { k: 'val', t: 'Valuation', tip: 'Last reported valuation, converted to US dollars, with its date', get: c => (isNum(c.valUsd) ? c.valUsd : null), cell: c => usdWith(c.valUsd, c.valDate ? when(c.valDate) : null) },
      ];
      const search = h('input.inp', { type: 'search', placeholder: 'Find a company', 'aria-label': 'Find a company', oninput: JXC.debounce(() => { q = search.value.trim().toLowerCase(); draw(); }, 120) });
      // Filters by kind, country and status; other cards can set them (store 'pvt.filter') and then bump state.pvtF.
      let flt = Object.assign({ kind: 'all', iso: 'all', status: 'all' }, store.get('pvt.filter', {}));
      const count = (k, v) => all.filter(c => c[k] === v).length;
      const opts = (k, label) => [['all', label], ...[...new Set(all.map(c => c[k]).filter(Boolean))].sort((a, b) => count(k, b) - count(k, a)).map(v => [v, (k === 'iso' ? JXC.cname(v) : v) + ' (' + count(k, v) + ')'])];
      const fbox = h('span', { style: { display: 'contents' } });
      const paintF = () => { clear(fbox).append(JXC.select(opts('seg', 'All kinds'), flt.kind, v => { flt.kind = v; store.set('pvt.filter', flt); draw(); }, 'Kind'), JXC.select(opts('iso', 'All countries'), flt.iso, v => { flt.iso = v; store.set('pvt.filter', flt); draw(); }, 'Country'), JXC.select(opts('status', 'Any status'), flt.status, v => { flt.status = v; store.set('pvt.filter', flt); draw(); }, 'Status')); };
      paintF();
      const tbl = sortTable(COLS, 'pvt.sort', { k: 'rev', d: -1 });
      const detail = h('div.scroll.pad', { style: { flex: '1 1 0', borderLeft: '1px solid ' + C.line } });
      tbl.el.style.flex = '2.4 1 0';
      ctx.body.append(h('div.bar-ctl', fbox, h('span.muted', { style: { fontSize: '12px' } }, 'Click a company to read its detail and sources. Money is in US dollars.'), gap(), search), h('div.split', tbl.el, detail));
      const kv = pairs => h('dl.kv.w', pairs.filter(Boolean).map(([k, v]) => [h('dt', k), h('dd', dash(v))]));
      function drawDetail() {
        const c = all.find(x => idOf(x) === JXC.state.pvt);
        clear(detail);
        if (!c) { detail.append(JXC.empty('Pick a company', 'Its description, figures and sources show here.')); return; }
        const listed = c.sym && JXC.sym(c.sym);
        detail.append(h('div', { style: { display: 'flex', gap: '8px', alignItems: 'baseline', flexWrap: 'wrap' } }, h('span.lead', c.name, c.seg ? h('small', c.seg) : null), gap(), listed ? h('button.btn.sm', { type: 'button', onclick: () => JXC.go({ sym: c.sym }) }, 'Open its listed company') : null));
        if (c.what) detail.append(h('p.note', { style: { margin: '6px 0 8px' } }, c.what));
        detail.append(kv([
          ['Based in', placeOf(c) || null],
          ['Owner', c.own],
          ['Revenue, US$', isNum(c.revUsd) ? fmt.usd(c.revUsd) + (c.revPeriod ? ', ' + c.revPeriod : '') : null],
          isNum(c.rev) && c.revCcy && c.revCcy !== 'USD' ? ['Revenue as reported', fmt.compact(c.rev) + ' ' + c.revCcy] : null,
          ['Valuation, US$', isNum(c.valUsd) ? fmt.usd(c.valUsd) + (c.valDate ? ', ' + when(c.valDate) : '') : null],
          isNum(c.val) && c.valCcy && c.valCcy !== 'USD' ? ['Valuation as reported', fmt.compact(c.val) + ' ' + c.valCcy] : null,
          ['Employees', isNum(c.emp) ? fmt.n(c.emp) : c.emp],
          ['Status', c.status],
          ['Lab-grown diamonds', c.lgd ? ({ none: 'Does not sell them', small: 'A small part of the business', significant: 'A significant part of the business', 'pure-play': 'Lab-grown only', opposed: 'Publicly against them' }[c.lgd] || c.lgd) + ' (our reading of its public statements)' : null],
        ]));
        if (c.note) detail.append(h('div.h2', 'Note'), h('p.note', { style: { margin: 0 } }, c.note));
        if (c.valNote) detail.append(h('div.h2', 'About the valuation'), h('p.note', { style: { margin: 0 } }, c.valNote));
        const links = [link('Company website', c.url), link('Revenue source', c.revUrl), link('Valuation source', c.valUrl)].filter(x => x && x.tagName === 'A');
        detail.append(h('div.h2', 'Sources'), links.length ? h('div', { style: { display: 'flex', gap: '14px', flexWrap: 'wrap', fontSize: '12px' } }, links) : h('p.note', { style: { margin: 0 } }, 'No source link on file.'));
        if (c.ll) detail.append(h('div', { style: { marginTop: '10px' } }, h('button.btn.sm', { type: 'button', onclick: () => JXC.focusOn(c.ll, c.name) }, 'Show on globe')));
      }
      function draw() {
        const KN = ['Mining', 'Cutting and polishing', 'Lab-grown grower', 'Lab-grown brand or retailer', 'Jewellery retailer', 'Luxury house', 'Grading and services', 'Trading platform'];
        const list = all.filter(c => (flt.kind === 'all' || c.seg === flt.kind || (flt.kind === 'Other' && !KN.includes(c.seg))) && (flt.iso === 'all' || c.iso === flt.iso) && (flt.status === 'all' || c.status === flt.status))
          .filter(c => !q || [c.name, c.what, c.own, c.city, c.iso ? JXC.cname(c.iso) : '', c.status].filter(Boolean).join(' ').toLowerCase().includes(q));
        tbl.set(list, c => ({ onclick: () => JXC.set({ pvt: idOf(c) }), sel: idOf(c) === JXC.state.pvt, title: c.note || '' }), 'No company matches. Clear the search.');
        ctx.sub(`${list.length} of ${all.length} companies`);
      }
      draw(); drawDetail();
      ctx.on((s, keys) => { if (keys.includes('pvtF')) { flt = Object.assign({ kind: 'all', iso: 'all', status: 'all' }, store.get('pvt.filter', {})); paintF(); } if (keys.includes('pvt') || keys.includes('pvtF')) { draw(); drawDetail(); } });
      ctx.foot('Private companies do not publish accounts. Figures come from press reports, filings and company statements; a dash means nothing reliable was found.');
      return {};
    },
  });

  /* ---------- EVT: deals and calendar ---------- */
  JXC.define({
    id: 'events', code: 'EVT', title: 'Deals and calendar', keys: 'deals mergers acquisitions funding events calendar earnings results dates', w: 5, h: 7, minW: 3, minH: 4,
    render(ctx) {
      const ev = (R.events || []).filter(e => e && e.title).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      let view = ev.length ? store.get('evt.view', 'deals') : 'cal', type = 'all';
      if (!['deals', 'cal'].includes(view)) view = 'deals';
      const cal = () => { const t = today(); return (M.equities || []).filter(e => e.earn && String(e.earn).slice(0, 10) >= t).sort((a, b) => String(a.earn).localeCompare(String(b.earn))); };
      const chipBox = h('div.chips'), list = h('div.scroll.rows');
      ctx.body.append(h('div.bar-ctl', JXC.seg([['deals', 'Deals and events'], ['cal', 'Results calendar']], view, v => { view = v; store.set('evt.view', v); draw(); ctx.tableChanged(); }, 'Show'), chipBox), list);
      const types = [...new Set(ev.map(e => e.type).filter(Boolean))].sort();
      function drawChips() {
        clear(chipBox); chipBox.classList.toggle('hide', view !== 'deals' || !types.length);
        const add = (k, label, n) => chipBox.append(h('button', { type: 'button', 'aria-pressed': String(type === k), onclick: () => { type = k; drawChips(); draw(); } }, label, h('small', String(n))));
        add('all', 'All', ev.length); types.forEach(t => add(t, t, ev.filter(e => e.type === t).length));
      }
      const dateOf = d => (/^\d{4}-\d{2}-\d{2}/.test(d || '') ? isoDay(d) : /^\d{4}-\d{2}$/.test(d || '') ? fmt.month(d) : dash(d));
      const days = d => Math.round((Date.parse(String(d).slice(0, 10)) - Date.parse(today())) / 864e5);
      function draw() {
        clear(list); drawChips();
        if (view === 'deals') {
          if (!ev.length) { list.append(JXC.empty('Being researched', 'Deals and events will appear here. Listed companies are in the Markets workspace, and their results dates are under Results calendar.')); ctx.sub('no deals on file yet'); return; }
          const rows = ev.filter(e => type === 'all' || e.type === type);
          for (const e of rows) {
            const val = isNum(e.valueUsd) ? fmt.usd(e.valueUsd) : null, orig = isNum(e.value) && e.ccy && e.ccy !== 'USD' ? fmt.compact(e.value) + ' ' + e.ccy : null;
            list.append(h('div.row', h('span.tm', { style: { width: '76px' } }, dateOf(e.date)),
              h('div.bd', h('span.h', { style: { display: 'block' } }, e.title),
                h('div.m', e.type ? h('span.tag', e.type) : null, val ? h('b', { style: { color: C.ink_1 }, title: orig ? 'As reported: ' + orig : '' }, val) : (orig ? h('b', { style: { color: C.ink_1 } }, orig) : null),
                  (e.ents || []).length ? h('span', [].concat(e.ents).join(', ')) : null, (e.isos || []).length ? h('span', [].concat(e.isos).map(JXC.cname).join(', ')) : null,
                  link(e.src || 'source', e.url)))));
          }
          ctx.sub(`${rows.length} of ${ev.length} deals and events, newest first`);
        } else {
          const rows = cal();
          if (!rows.length) { list.append(JXC.empty('No results dates ahead', 'No listed company on file has announced its next results date.')); ctx.sub('results calendar'); return; }
          for (const e of rows) {
            const n = days(e.earn), go = () => JXC.go({ sym: e.s });
            list.append(h('div.row.click', { tabindex: 0, role: 'button', style: { cursor: 'pointer' }, onclick: go, onkeydown: k => { if (k.key === 'Enter') go(); } }, h('span.tm', { style: { width: '76px' } }, isoDay(e.earn)),
              h('div.bd', h('span.h', { style: { display: 'block' } }, e.n, h('span.muted', { style: { fontSize: '12px', marginLeft: '6px' } }, e.s)),
                h('div.m', h('span', h('span.swatch', { style: { background: JXC.segColor(e.seg) } }), JXC.segName(e.seg, true)), h('span', n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`), e.earnEst ? h('span.tag', { title: 'The company has not confirmed this date' }, 'date estimated') : null))));
          }
          ctx.sub(`${rows.length} results dates ahead, soonest first`);
        }
      }
      draw();
      ctx.foot('Results dates: Yahoo Finance. Deals: company statements and the trade press, each with its source.');
      return {
        table: () => (view === 'deals'
          ? { cols: [{ t: 'Date', l: 1 }, { t: 'Type', l: 1 }, { t: 'What happened', l: 1, wrap: 1 }, { t: 'Value, US$' }, { t: 'Source', l: 1 }], sort: 0, dir: -1, rows: ev.map(e => [{ v: e.date, t: dateOf(e.date) }, e.type || '', e.title, { v: isNum(e.valueUsd) ? e.valueUsd : null, t: fmt.usd(e.valueUsd) }, { v: e.src, el: link(e.src || 'source', e.url) }]) }
          : { cols: [{ t: 'Results date', l: 1 }, { t: 'Company', l: 1 }, { t: 'Group', l: 1 }, { t: 'Date confirmed', l: 1 }], sort: 0, dir: 1, rows: cal().map(e => Object.assign([{ v: e.earn, t: isoDay(e.earn) }, e.n, JXC.segName(e.seg, true), e.earnEst ? 'No, estimated' : 'Yes'], { onclick: () => JXC.go({ sym: e.s }) })) }),
      };
    },
  });

  /* ---------- SRC: data sources and freshness ---------- */
  const NOT_FREE = [
    'Rapaport, IDEX and RapNet diamond price lists need a paid subscription.',
    'Accounts of private companies are not published.',
    'Nobody publishes official factory output by city.',
    'Alrosa’s Moscow share price is not in the public feed.',
    'Monthly trade detail by partner country fills in over several days, because the UN service limits daily requests.',
  ];
  const KIND_LINE = {
    official: 'Published by a government, customs office or official body such as the Kimberley Process.',
    'company-reported': 'Stated by the company itself, in results, reports or announcements.',
    'analyst-estimate': 'An analyst’s or consultancy’s estimate. Good for scale, not an exact count.',
    'press-report': 'Reported by the trade or general press, usually quoting someone else.',
  };
  const statusOf = s => (s.state === 'partial' ? h('span.status.warn', '⚠ Partly working') : s.ok === true ? h('span.status.ok', '✓ Working') : s.ok === false ? h('span.status.bad', '✕ Failed') : h('span.status.warn', '⚠ Not checked'));
  JXC.define({
    id: 'sources', code: 'SRC', title: 'Data sources and freshness', keys: 'sources freshness status health data quality gaps caveats methodology', w: 6, h: 12, minW: 3, minH: 4,
    render(ctx) {
      const st = D.status || { sources: [] }, src = st.sources || [];
      const box = h('div.scroll.pad'); ctx.body.append(box);
      const section = (title, items, intro) => { box.append(h('div.h2', { style: { marginTop: '16px' } }, title)); if (intro) box.append(h('p.note', { style: { margin: '0 0 6px' } }, intro)); if (!items.length) { box.append(h('p.note', { style: { margin: 0, color: C.ink_3 } }, 'Nothing recorded.')); return; } box.append(h('ul', { style: { margin: 0, paddingLeft: '18px' } }, items.map(t => h('li.note', { style: { margin: '0 0 5px' } }, t)))); };
      box.append(h('div.h2', 'Where the figures come from'));
      if (!src.length) box.append(JXC.empty('No source status on file', 'It is written at the end of each data run.'));
      else box.append(h('div.cards', { style: { padding: 0, gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))' } }, src.map(s => h('div.card',
        h('h4', h('span', { style: { fontSize: '13px', color: C.ink_1, whiteSpace: 'normal' } }, link(s.name, s.url) || s.name), statusOf(s)),
        s.what ? h('p.note', { style: { margin: '6px 0' } }, s.what) : null,
        h('dl.kv', h('dt', 'Kind'), h('dd', s.kind === 'live' ? 'Collected automatically' : s.kind === 'curated' ? 'Researched by hand' : dash(s.kind)), h('dt', 'Records'), h('dd', fmt.n(s.records)), h('dt', 'Data as of'), h('dd', when(s.asOf)), h('dt', 'Last checked'), h('dd', s.checkedAt ? fmt.ago(s.checkedAt) + ' ago' : '–')),
        s.note ? h('p.note', { style: { margin: '6px 0 0', color: C.ink_3 } }, s.note) : null))));
      box.append(h('div.h2', { style: { marginTop: '16px' } }, 'How figures are labelled'));
      const kc = R.kinds || {};
      box.append(h('dl', { style: { display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '6px 10px', margin: 0, fontSize: '12px', alignItems: 'baseline' } }, KINDS.map(([k]) => [h('dt', JXC.kindTag(k)), h('dd.note', { style: { margin: 0 } }, KIND_LINE[k], isNum(kc[k]) ? h('span.muted', ` ${fmt.n(kc[k])} figures.`) : null)])));
      section('Looked for and not found', (R.gaps || []).map(g => g.text).filter(Boolean));
      section('Cautions and conflicts', (R.notes || []).map(n => n.text).filter(Boolean));
      section('Not available for free', NOT_FREE);
      section('About the trade figures', ((D.trade || {}).notes || []).filter(Boolean));
      const F = JXC.feedHealth();
      ctx.sub((st.generatedAt ? 'last data run ' + fmt.stamp(st.generatedAt) : 'no data run recorded') + ' · ' + F.line + (F.errors.length ? ' · ' + F.errors.length + ' step error' + (F.errors.length === 1 ? '' : 's') : ''));
      return { table: () => ({ cols: [{ t: 'Source', l: 1 }, { t: 'Kind', l: 1 }, { t: 'Records' }, { t: 'Data as of', l: 1 }, { t: 'Status', l: 1 }], sort: 0, dir: 1, rows: src.map(s => [{ v: s.name, el: link(s.name, s.url) || s.name }, s.kind === 'live' ? 'Collected automatically' : 'Researched by hand', s.records, { v: s.asOf, t: when(s.asOf) }, { v: s.ok ? 1 : 0, el: statusOf(s) }]) }) };
    },
  });

  /* ---------- LDG: research ledger ---------- */
  JXC.define({
    id: 'ledger', code: 'LDG', title: 'Research ledger', keys: 'ledger all research figures sources table search audit', w: 6, h: 12, minW: 4, minH: 4,
    render(ctx) {
      const all = JXC.research;
      if (!all.length) { ctx.body.append(JXC.empty('No research figures yet', 'They are added as the research files are written.')); return {}; }
      let q = String(JXC.ui.ledgerQ || '').trim().toLowerCase(), sec = 'all', kind = 'all';
      JXC.ui.ledgerQ = null;
      const whoOf = r => r.entity || [r.city, r.iso && r.iso !== 'WLD' ? JXC.cname(r.iso) : null].filter(Boolean).join(', ') || 'World';
      const COLS = [
        { k: 'sec', t: 'Topic', l: 1, get: r => SECS[r.sec] || r.sec, cell: r => SECS[r.sec] || r.sec },
        { k: 'metric', t: 'What', l: 1, wrap: 1, get: r => r.metric, cell: r => r.metric },
        { k: 'who', t: 'Who or where', l: 1, get: whoOf, cell: whoOf },
        { k: 'value', t: 'Figure', get: r => (isNum(r.value) ? r.value : null), cell: r => JXC.recValue(r) },
        { k: 'period', t: 'Period', l: 1, get: r => r.period, cell: r => r.period },
        { k: 'kind', t: 'Type', l: 1, get: r => r.kind, cell: r => JXC.kindTag(r.kind) },
        { k: 'src', t: 'Source', l: 1, get: r => r.src, cell: r => h('span', { style: { display: 'inline-block', maxWidth: '170px', overflow: 'hidden', textOverflow: 'ellipsis', verticalAlign: 'bottom' }, title: r.src || '' }, link(r.src || 'source', r.url)) },
        { k: 'sdate', t: 'Published', l: 1, get: r => r.sdate, cell: r => r.sdate },
      ];
      const search = h('input.inp', { type: 'search', placeholder: 'Search every figure', 'aria-label': 'Search every figure', value: q, oninput: JXC.debounce(() => { q = search.value.trim().toLowerCase(); draw(); }, 120) });
      search.value = q;
      const secKeys = Object.keys(SECS).filter(k => all.some(r => r.sec === k));
      const chipHost = h('span', { style: { display: 'contents' } });
      const chips = () => { kind = 'all'; clear(chipHost).append(kindChips(all.filter(r => sec === 'all' || r.sec === sec), kind, k => { kind = k; draw(); })); };
      const tbl = sortTable(COLS, 'ldg.sort', { k: 'sdate', d: -1 });
      ctx.body.append(h('div.bar-ctl', JXC.select([['all', 'All topics'], ...secKeys.map(k => [k, SECS[k]])], sec, v => { sec = v; chips(); draw(); }, 'Topic'), chipHost, gap(), search), tbl.el);
      function draw() {
        const list = all.filter(r => (sec === 'all' || r.sec === sec) && (kind === 'all' || r.kind === kind) && (!q || [SECS[r.sec], r.metric, r.entity, r.country, r.city, r.period, r.src, r.note, r.unit].filter(Boolean).join(' ').toLowerCase().includes(q)));
        tbl.set(list, r => ({ title: r.note || '' }), 'No figure matches. Clear the search or pick another topic or type.');
        ctx.sub(`${list.length} of ${all.length} figures` + (q ? ` matching "${q}"` : ''));
      }
      const setQ = v => { q = String(v || '').trim().toLowerCase(); search.value = q; draw(); };
      JXC.ui.ledgerSet = setQ;
      chips(); draw();
      ctx.foot('Hover a row for its note. Every figure links to where it was published.');
      return { destroy: () => { if (JXC.ui.ledgerSet === setQ) delete JXC.ui.ledgerSet; } };
    },
  });
})();
