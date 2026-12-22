/* Trade panels: largest traders, corridors, trend, value per carat, country profile. Source: UN Comtrade. */
(function () {
  'use strict';
  const { h, clear, fmt, C, E, store, isNum } = JXC, D = JXC.data;
  const T = D.trade || { commodities: [], totals: {}, partners: {}, flows: {}, monthly: {}, months: [] };
  const M = D.markets || { equities: [] };
  const tot = (code, year, flow) => (((T.totals[code] || {})[year] || {})[flow]) || null;
  const flowWord = f => (f === 'X' ? 'exports' : 'imports');
  const perCt = (v, ct) => (isNum(v) && isNum(ct) && ct > 0 ? v / ct : null);
  const peakN = (code, flow) => Math.max(0, ...JXC.tradeYears(code).map(y => (tot(code, y, flow) || {}).n || 0));
  const partial = (code, year, flow) => { const t = tot(code, year, flow); return !!t && t.n < peakN(code, flow) * 0.9; };
  const flowYears = code => Object.keys(T.flows[code] || {}).sort();
  const flowYear = (code, year) => { const ys = flowYears(code); return ys.includes(String(year)) ? String(year) : (ys.length ? ys[ys.length - 1] : null); };
  const SRC = 'Source: UN Comtrade customs statistics.';
  const NEUTRAL = [[C.ink_2, 'solid'], [C.ink_2, [6, 4]], [C.ink_3, [2, 3]], [C.ink_3, [9, 3, 2, 3]]];
  // Main centres keep their own colour everywhere; other countries are drawn in neutral ink with a dash pattern.
  function countryStyles(isos) { let k = 0; const out = {}; for (const iso of isos) { const c = JXC.countryColor(iso); if (c) out[iso] = { c, d: 'solid' }; else { out[iso] = { c: NEUTRAL[k % 4][0], d: NEUTRAL[k % 4][1] }; k++; } } return out; }
  const HATCH = { symbol: 'rect', dashArrayX: [1, 0], dashArrayY: [3, 4], rotation: -Math.PI / 4, color: 'rgba(13,13,15,.55)' };

  /* ---------- TRK: largest traders ---------- */
  JXC.define({
    id: 'tradeRank', code: 'TRK', title: 'Largest traders', keys: 'ranking exporters importers countries league table top', w: 3, h: 7, minW: 2, minH: 3,
    render(ctx) {
      const head = h('div.headline'), list = h('div.scroll'); ctx.body.append(head, list);
      function draw() {
        const s = JXC.state, com = JXC.com(s.commodity), t = tot(s.commodity, s.year, s.flow);
        clear(head); clear(list);
        ctx.sub(`${com ? com.short : ''} · ${flowWord(s.flow)} · ${s.year}`);
        if (!t || !t.top.length) { head.classList.add('hide'); list.append(JXC.empty('No figures for this choice', `No country has reported ${flowWord(s.flow)} of this product for ${s.year}.`)); ctx.foot(SRC); return; }
        head.classList.remove('hide');
        const lf = JXC.tradeLike(s.commodity, s.year, s.flow);
        head.append(h('span.big', fmt.usd(t.w)), h('span.cap', `world ${flowWord(s.flow)}, ${t.n} countries reporting`), lf ? h('span', JXC.delta(lf.pct), h('span.cap', ` on ${+s.year - 1}, same ${lf.n} countries`)) : null);
        list.append(JXC.bars(t.top.slice(0, 60).map(r => {
          const pc = perCt(r[1], r[2]);
          return { name: JXC.cname(r[0]), value: r[1], text: fmt.usd(r[1]), sub: fmt.share(r[1] / t.w * 100), sel: r[0] === s.country, onclick: () => JXC.set({ country: s.country === r[0] ? null : r[0] }), title: `${JXC.cname(r[0])}: ${fmt.usd(r[1])}, ${fmt.share(r[1] / t.w * 100)} of the world total` + (pc ? `; ${fmt.compact(r[2])} carats at $${fmt.n(pc, 0)} a carat` : '') };
        }), { color: JXC.famColor(com && com.fam) }));
        ctx.foot((partial(s.commodity, s.year, s.flow) ? `${s.year} is still filling in: ${t.n} countries have reported, against ${peakN(s.commodity, s.flow)} in a full year. ` : '') + SRC);
      }
      draw();
      ctx.on((s, keys) => { if (keys.some(k => ['commodity', 'flow', 'year', 'country'].includes(k))) { draw(); ctx.tableChanged(); } });
      return {
        table() {
          const s = JXC.state, t = tot(s.commodity, s.year, s.flow), p = tot(s.commodity, String(+s.year - 1), s.flow), pm = new Map(((p || {}).top || []).map(r => [r[0], r[1]]));
          return { cols: [{ t: 'Country', l: 1 }, { t: 'Value', f: v => fmt.usd(v) }, { t: 'Share', f: v => fmt.share(v) }, { t: 'Carats', f: v => fmt.compact(v) }, { t: 'US$ a carat', f: v => fmt.n(v, 0) }, { t: String(+s.year - 1), f: v => fmt.usd(v) }, { t: 'Change' }], sort: 1,
            rows: ((t || {}).top || []).map(r => { const pv = pm.get(r[0]), ch = pv ? (r[1] / pv - 1) * 100 : null; return Object.assign([JXC.cname(r[0]), r[1], r[1] / t.w * 100, r[2], perCt(r[1], r[2]), pv, { v: ch, el: JXC.delta(ch) }], { onclick: () => JXC.set({ country: r[0] }), sel: r[0] === s.country }); }) };
        },
      };
    },
  });

  /* ---------- FLW: corridors ---------- */
  JXC.define({
    id: 'tradeFlow', code: 'FLW', title: 'Trade corridors', keys: 'sankey flows from to bilateral partners who sells to whom', w: 4, h: 7, minW: 3, minH: 4,
    render(ctx) {
      let n = store.get('flow.n', 18), year = null;
      const info = h('span.muted', { style: { fontSize: '12px' } });
      const ctl = h('div.bar-ctl', JXC.select([[10, '10 largest'], [18, '18 largest'], [30, '30 largest']], n, v => { n = +v; store.set('flow.n', n); draw(); }, 'How many corridors to draw'), info);
      const el = h('div.chart'), none = h('div.hide'); ctx.body.append(ctl, el, none);
      const ch = JXC.makeChart(el);
      const pick = () => { const s = JXC.state; year = flowYear(s.commodity, s.year); const all = year ? T.flows[s.commodity][year] : []; return (s.country ? all.filter(f => f[0] === s.country || f[1] === s.country) : all).slice().sort((a, b) => b[2] - a[2]); };
      function draw() {
        const s = JXC.state, com = JXC.com(s.commodity), all = pick(), shown = all.slice(0, n), has = shown.length > 0;
        el.classList.toggle('hide', !has); none.className = has ? 'hide' : 'empty'; clear(none);
        ctx.sub(`${com ? com.short : ''} · ${year || s.year}` + (s.country ? ` · touching ${JXC.cname(s.country)}` : ''));
        if (!has) {
          none.append(h('div', h('b', com && com.totalsOnly ? 'No partner detail for this product' : s.country ? `No large corridor touches ${JXC.cname(s.country)}` : 'No partner detail on file'),
            com && com.totalsOnly ? 'Country-to-country detail is collected for diamonds and for fine jewellery as a whole. Pick one of those products above.' : s.country ? 'Only the largest corridors are kept. Clear the country to see them all.' : 'Run the collector to load it.'));
          info.textContent = ''; return;
        }
        info.textContent = `${shown.length} of ${all.length} corridors on file, ${year}` + (String(year) !== String(s.year) ? `. Partner detail is held for ${flowYears(s.commodity).join(' and ')} only.` : '. Left sells, right buys.');
        const nodes = {}, links = [];
        for (const f of shown) { nodes['x:' + f[0]] = 1; nodes['m:' + f[1]] = 1; links.push({ source: 'x:' + f[0], target: 'm:' + f[1], value: f[2], f }); }
        ch.set(E.base({
          tooltip: E.itemTip(p => {
            if (p.dataType === 'edge') { const f = p.data.f, pc = perCt(f[2], f[3]); return E.tt(`${JXC.cname(f[0])} to ${JXC.cname(f[1])}`, [{ name: 'Value', value: fmt.usd(f[2]) }, isNum(f[3]) && f[3] ? { name: 'Carats', value: fmt.compact(f[3]) } : null, pc ? { name: 'Per carat', value: '$' + fmt.n(pc, 0) } : null], f[4] ? 'Taken from the importer’s records' : 'Taken from the exporter’s records'); }
            const iso = p.name.slice(2); return E.tt(JXC.cname(iso), [{ color: p.color, name: p.name[0] === 'x' ? 'Sold in the corridors shown' : 'Bought in the corridors shown', value: fmt.usd(p.value) }], 'Click to select this country');
          }),
          series: [{
            type: 'sankey', left: 104, right: 104, top: 10, bottom: 10, nodeWidth: 9, nodeGap: 6, draggable: false, layoutIterations: 48,
            emphasis: { focus: 'adjacency', lineStyle: { opacity: 0.62 } }, lineStyle: { color: 'source', opacity: 0.3, curveness: 0.5 },
            label: { color: C.ink_2, fontSize: 12, width: 94, overflow: 'truncate', formatter: p => JXC.cname(p.name.slice(2)) }, labelLayout: { hideOverlap: true },
            data: Object.keys(nodes).map(id => { const iso = id.slice(2), sel = iso === s.country; return { name: id, itemStyle: { color: JXC.countryColor(iso) || C.mute, borderWidth: 0 }, label: Object.assign({ position: id[0] === 'x' ? 'left' : 'right' }, sel ? { color: C.gold_2, fontWeight: 600 } : {}) }; }),
            links,
          }],
        }), true);
        ch.resize();
      }
      draw();
      if (ch.chart) ch.chart.on('click', p => { const iso = p.dataType === 'node' ? p.name.slice(2) : p.dataType === 'edge' ? p.data.f[0] : null; if (iso) JXC.set({ country: JXC.state.country === iso ? null : iso }); });
      ctx.on((s, keys) => { if (keys.some(k => ['commodity', 'year', 'country'].includes(k))) { draw(); ctx.tableChanged(); } });
      ctx.foot('The exporter’s own figure is used where there is one; otherwise the buyer’s. ' + SRC);
      return {
        resize: () => ch.resize(), destroy: () => ch.dispose(),
        table: () => ({ cols: [{ t: 'From', l: 1 }, { t: 'To', l: 1 }, { t: 'Value', f: v => fmt.usd(v) }, { t: 'Carats', f: v => fmt.compact(v) }, { t: 'US$ a carat', f: v => fmt.n(v, 0) }, { t: 'Reported by', l: 1 }], sort: 2, rows: pick().map(f => Object.assign([JXC.cname(f[0]), JXC.cname(f[1]), f[2], f[3], perCt(f[2], f[3]), f[4] ? 'importer' : 'exporter'], { onclick: () => JXC.set({ country: f[0] }) })) }),
      };
    },
  });

  /* ---------- TRD: trend ---------- */
  JXC.define({
    id: 'tradeTrend', code: 'TRD', title: 'Trade over time', keys: 'trend monthly yearly history time series', w: 4, h: 5, minW: 3, minH: 3,
    render(ctx) {
      let mode = store.get('trend.mode', 'm'), lastTable = null;
      const seg = JXC.seg([['m', 'By month'], ['y', 'By year']], mode, v => { mode = v; store.set('trend.mode', v); draw(); ctx.tableChanged(); }, 'Time step');
      const info = h('span.muted', { style: { fontSize: '12px' } });
      const el = h('div.chart'); ctx.body.append(h('div.bar-ctl', seg, info), el);
      const ch = JXC.makeChart(el);
      function draw() {
        const s = JXC.state, com = JXC.com(s.commodity), mo = ((T.monthly[s.commodity] || {})[s.flow]) || {}, months = T.months || [];
        const useMonths = mode === 'm' && Object.keys(mo).length > 0;
        ctx.sub(`${com ? com.short : ''} · ${flowWord(s.flow)}`);
        if (useMonths) {
          const recent = iso => mo[iso].v.slice(-15).reduce((a, v) => a + (v || 0), 0);
          let isos = Object.keys(mo).sort((a, b) => recent(b) - recent(a)).slice(0, 6);
          if (s.country && mo[s.country] && !isos.includes(s.country)) isos = [...isos.slice(0, 5), s.country];
          const st = countryStyles(isos);
          info.textContent = `The six largest ${s.flow === 'X' ? 'exporters' : 'importers'} that report monthly` + (s.country && !mo[s.country] ? `. ${JXC.cname(s.country)} does not report this by month.` : '.');
          ch.set(E.base({
            legend: E.legend({ icon: null, itemWidth: 22, itemHeight: 8 }), grid: { top: 34, right: 18 },
            tooltip: E.tip({ formatter: ps => { ps = ps.filter(p => p.value != null).sort((a, b) => b.value - a.value); return ps.length ? E.tt(fmt.month(months[ps[0].dataIndex]), ps.map(p => ({ color: p.color, name: p.seriesName, value: fmt.usd(p.value) }))) : ''; } }),
            xAxis: E.cat(months.map(fmt.monthShort), { boundaryGap: false }), yAxis: E.val({ axisLabel: { formatter: v => fmt.usd(v) } }),
            series: isos.map(iso => E.line(JXC.cname(iso), mo[iso].v, st[iso].c, { connectNulls: false, lineStyle: { type: st[iso].d, width: iso === s.country ? 3 : 2 }, z: iso === s.country ? 5 : 2 })),
          }), true);
          lastTable = { cols: [{ t: 'Month', l: 1 }, ...isos.map(i => ({ t: JXC.cname(i), f: v => fmt.usd(v) }))], rows: months.map((m, i) => [{ v: m, t: fmt.month(m) }, ...isos.map(iso => mo[iso].v[i])]), sort: 0 };
        } else {
          const years = JXC.tradeYears(s.commodity), iso = s.country;
          const val = y => { const t = tot(s.commodity, y, s.flow); if (!t) return null; if (!iso) return t.w; const r = t.top.find(x => x[0] === iso); return r ? r[1] : null; };
          const color = JXC.famColor(com && com.fam);
          info.textContent = (iso ? JXC.cname(iso) : 'World total') + (mode === 'm' ? '. This product is not collected by month.' : '') + (iso ? '' : ' Hatched years are still filling in.');
          ch.set(E.base({
            grid: { top: 16, right: 18 },
            tooltip: E.tip({ axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,.04)' } }, formatter: ps => { const p = [].concat(ps)[0]; if (!p || p.value == null) return ''; const t = tot(s.commodity, p.name, s.flow); return E.tt(p.name, [{ color, name: iso ? JXC.cname(iso) : 'World', value: fmt.usd(p.value) }], t ? `${t.n} countries reporting` + (partial(s.commodity, p.name, s.flow) ? ', still filling in' : '') : ''); } }),
            xAxis: E.cat(years), yAxis: E.val({ axisLabel: { formatter: v => fmt.usd(v) } }),
            series: [E.bar(iso ? JXC.cname(iso) : 'World', years.map(y => ({ value: val(y), itemStyle: !iso && partial(s.commodity, y, s.flow) ? { decal: HATCH } : {} })), color)],
          }), true);
          lastTable = { cols: [{ t: 'Year', l: 1 }, { t: iso ? JXC.cname(iso) : 'World', f: v => fmt.usd(v) }, { t: 'Countries reporting' }], rows: years.map(y => [y, val(y), (tot(s.commodity, y, s.flow) || {}).n]), sort: 0 };
        }
      }
      draw();
      ctx.on((s, keys) => { if (keys.some(k => ['commodity', 'flow', 'country'].includes(k))) { draw(); ctx.tableChanged(); } });
      ctx.foot('Countries report on their own schedules, so the newest months hold fewer of them. ' + SRC);
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => lastTable };
    },
  });

  /* ---------- UVL: customs value per carat ---------- */
  const PAIRS = { pol: ['710491', '710239', 'polished'], rough: ['710421', '710231', 'rough'] };
  JXC.define({
    id: 'unitValue', code: 'UVL', title: 'Value per carat', keys: 'price per carat unit value lab grown natural customs', w: 4, h: 5, minW: 3, minH: 4,
    render(ctx) {
      let pair = store.get('uvl.pair', 'pol'), rep = store.get('uvl.rep', 'IND'), lastTable = null;
      if (!PAIRS[pair]) pair = 'pol';
      // On a lab-grown-only or natural-only screen the card shows that one kind of stone, not the comparison.
      const coms = (JXC.grid && JXC.grid.ws && JXC.grid.ws.scope && JXC.grid.ws.scope.coms) || null;
      const only = !coms ? null : coms.every(c => c === '710491' || c === '710421') ? 'lab' : coms.every(c => c === '710239' || c === '710231') ? 'nat' : null;
      const fixed = only && coms.length === 1 ? ((coms[0] === '710421' || coms[0] === '710231') ? 'rough' : 'pol') : null;
      if (fixed) pair = fixed;
      const mon = (code, iso) => (((T.monthly[code] || {})[JXC.state.flow]) || {})[iso] || null;
      const hasCt = m => !!m && !!m.c && m.c.filter(x => x > 0).length >= 6;
      const size = (code, iso) => { const m = mon(code, iso); return m ? m.v.slice(-15).reduce((a, v) => a + (v || 0), 0) : 0; };
      function reporters() {
        const [a, b] = PAIRS[pair], f = JXC.state.flow, A = ((T.monthly[a] || {})[f]) || {}, B = ((T.monthly[b] || {})[f]) || {};
        const both = Object.keys(A).filter(i => hasCt(A[i])), only = Object.keys(B).filter(i => hasCt(B[i]) && !both.includes(i));
        return [...both.sort((x, y) => size(a, y) - size(a, x)), ...only.sort((x, y) => size(b, y) - size(b, x))];
      }
      const reportersHere = () => { if (!only) return reporters(); const code = PAIRS[pair][only === 'lab' ? 0 : 1], M2 = ((T.monthly[code] || {})[JXC.state.flow]) || {}; return Object.keys(M2).filter(i => hasCt(M2[i])).sort((x, y) => size(code, y) - size(code, x)); };
      const repBox = h('span'), head = h('div.headline'), el = h('div.chart');
      ctx.body.append(h('div.bar-ctl', fixed ? null : JXC.seg([['pol', 'Polished'], ['rough', 'Rough']], pair, v => { pair = v; store.set('uvl.pair', v); draw(); ctx.tableChanged(); }, 'Polished or rough'), h('span.lab', 'Reported by'), repBox), head, el);
      const ch = JXC.makeChart(el);
      function draw() {
        const s = JXC.state, list = reportersHere(), months = T.months || [], [a, b, word] = PAIRS[pair];
        if (s.country && list.includes(s.country)) rep = s.country;
        if (!list.includes(rep)) rep = list[0] || null;
        clear(repBox).append(JXC.select(list.map(i => [i, JXC.cname(i)]), rep, v => { rep = v; store.set('uvl.rep', v); draw(); ctx.tableChanged(); }, 'Reporting country'));
        clear(head);
        ctx.sub(`${flowWord(s.flow)} · customs value divided by carats`);
        if (!rep) { el.classList.add('hide'); head.append(h('span.cap', 'No country reports carats for this choice.')); lastTable = null; return; }
        el.classList.remove('hide');
        const ma = mon(a, rep), mb = mon(b, rep);
        const pa = months.map((m, i) => (hasCt(ma) ? perCt(ma.v[i], ma.c[i]) : null)), pb = months.map((m, i) => (hasCt(mb) ? perCt(mb.v[i], mb.c[i]) : null));
        let end = months.length; while (end > 1 && pa[end - 1] == null && pb[end - 1] == null) end--;
        const lab = months.slice(0, end), A = pa.slice(0, end).map(v => (v == null ? null : Math.round(v * 100) / 100)), B = pb.slice(0, end).map(v => (v == null ? null : Math.round(v * 100) / 100));
        const lastOf = arr => { for (let i = arr.length - 1; i >= 0; i--) if (arr[i] != null) return [arr[i], i]; return null; };
        let la = lastOf(A), lb = lastOf(B); if (only === 'nat') la = null; if (only === 'lab') lb = null;
        if (la) head.append(h('span', h('span.swatch', { style: { background: C.s1 } }), h('span.big', '$' + fmt.n(la[0], 0)), h('span.cap', ` lab-grown ${word}, ${fmt.month(lab[la[1]])}`)));
        if (lb) head.append(h('span', h('span.swatch', { style: { background: C.s2 } }), h('span.big', '$' + fmt.n(lb[0], 0)), h('span.cap', ` natural ${word}, ${fmt.month(lab[lb[1]])}`)));
        if (la && lb && la[0] > 0) head.append(h('span.cap', `natural is ${fmt.n(lb[0] / la[0], lb[0] / la[0] < 10 ? 1 : 0)} times lab-grown`));
        if (!la && !only) head.append(h('span.cap', `${JXC.cname(rep)} does not report lab-grown ${word} in carats.`));
        const ttl = (text, top) => ({ text, left: 6, top, textStyle: { color: C.ink_2, fontSize: 12, fontWeight: 500, fontFamily: '"IBM Plex Sans", system-ui, sans-serif' } });
        const end$ = { show: true, formatter: p => '$' + fmt.n(p.value, 0), color: C.ink_1, fontSize: 12, distance: 6 };
        const parts = [la ? { name: `Lab-grown ${word}`, data: A, color: C.s1 } : null, lb ? { name: `Natural ${word}`, data: B, color: C.s2 } : null].filter(Boolean);
        if (ch.chart) ch.chart.clear();
        if (!parts.length) { lastTable = null; return; }
        const two = parts.length === 2;
        ch.set(E.base({
          title: parts.map((p, i) => ttl(p.name + ', US$ a carat', i === 0 ? 2 : '47%')),
          grid: two ? [{ left: 52, right: 56, top: 22, bottom: '57%' }, { left: 52, right: 56, top: '57%', bottom: 24 }] : [{ left: 52, right: 56, top: 26, bottom: 24 }],
          axisPointer: { link: [{ xAxisIndex: 'all' }] },
          tooltip: E.tip({ formatter: ps => { ps = [].concat(ps); const i = ps[0] ? ps[0].dataIndex : 0; return E.tt(fmt.month(lab[i]), [{ color: C.s1, name: `Lab-grown ${word}`, value: A[i] == null ? 'not reported' : '$' + fmt.n(A[i], 2) + ' a carat' }, { color: C.s2, name: `Natural ${word}`, value: B[i] == null ? 'not reported' : '$' + fmt.n(B[i], 2) + ' a carat' }].filter((x, k) => !only || (only === 'lab' ? k === 0 : k === 1)), JXC.cname(rep) + ', ' + flowWord(s.flow)); } }),
          xAxis: parts.map((p, i) => E.cat(lab.map(fmt.monthShort), Object.assign({ gridIndex: i, boundaryGap: false }, two && i === 0 ? { axisLabel: { show: false } } : {}))),
          yAxis: parts.map((p, i) => E.val({ gridIndex: i, scale: true, splitNumber: 3, axisLabel: { formatter: v => '$' + fmt.n(v) } })),
          series: parts.map((p, i) => E.line(p.name, p.data, p.color, { xAxisIndex: i, yAxisIndex: i, connectNulls: false, endLabel: end$ })),
        }), true);
        lastTable = { cols: [{ t: 'Month', l: 1 }, { t: 'Lab-grown US$ a carat', f: v => fmt.n(v, 2) }, { t: 'Lab-grown carats', f: v => fmt.compact(v) }, { t: 'Natural US$ a carat', f: v => fmt.n(v, 2) }, { t: 'Natural carats', f: v => fmt.compact(v) }], sort: 0,
          rows: lab.map((m, i) => [{ v: m, t: fmt.month(m) }, A[i], ma && ma.c ? ma.c[i] : null, B[i], mb && mb.c ? mb.c[i] : null]) };
        if (only) { const keep = only === 'lab' ? [0, 1, 2] : [0, 3, 4]; lastTable.cols = keep.map(k => lastTable.cols[k]); lastTable.rows = lastTable.rows.map(r => keep.map(k => r[k])); }
      }
      draw();
      ctx.on((s, keys) => { if (keys.includes('flow') || keys.includes('country')) { draw(); ctx.tableChanged(); } });
      ctx.foot('An average across every size and quality that crossed the border, not a price list. ' + SRC);
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => lastTable };
    },
  });

  /* ---------- CTY: country profile ---------- */
  const CENTRES = ['IND', 'USA', 'HKG', 'CHN', 'ARE', 'BEL', 'ISR', 'BWA', 'THA', 'CHE', 'ITA', 'ZAF', 'RUS', 'CAN', 'GBR', 'SGP'];
  JXC.define({
    id: 'country', code: 'CTY', title: 'Country profile', keys: 'country profile partners exports imports companies', w: 4, h: 5, minW: 3, minH: 3,
    render(ctx) {
      const box = h('div.scroll.pad'); ctx.body.append(box);
      const rankOf = (code, year, flow, iso) => { const t = tot(code, year, flow); if (!t) return null; const i = t.top.findIndex(r => r[0] === iso); return i < 0 ? null : { rank: i + 1, v: t.top[i][1], ct: t.top[i][2], share: t.top[i][1] / t.w * 100 }; };
      function partners(code, year, iso, flow) {
        const p = ((((T.partners[code] || {})[year] || {})[iso]) || {})[flow];
        if (p && p.top.length) return { rows: p.top.slice(0, 6), full: true };
        const fl = ((T.flows[code] || {})[year]) || [];
        const rows = fl.filter(f => (flow === 'X' ? f[0] : f[1]) === iso).map(f => [flow === 'X' ? f[1] : f[0], f[2], f[3]]).sort((a, b) => b[1] - a[1]).slice(0, 6);
        return { rows, full: false };
      }
      function draw() {
        const s = JXC.state, iso = s.country; clear(box);
        if (!iso) {
          ctx.sub('nothing selected');
          box.append(h('div.h2', 'Pick a country'), h('p.note', { style: { margin: '0 0 8px' } }, 'Click a country on the globe or in any ranking, or start with one of the main centres.'), h('div.chips', CENTRES.filter(i => JXC.country(i)).map(i => h('button', { type: 'button', onclick: () => JXC.set({ country: i }) }, JXC.cname(i)))));
          return;
        }
        const c = JXC.country(iso) || { n: iso }, com = JXC.com(s.commodity), y = s.year;
        ctx.sub(`${c.n} · ${com ? com.short : ''} · ${y}`);
        box.append(h('div', { style: { display: 'flex', gap: '8px', alignItems: 'baseline', flexWrap: 'wrap' } }, h('span.lead', c.n, h('small', [c.rg, c.hub].filter(Boolean).join(' · '))), h('span', { style: { flex: 1 } }),
          JXC.cpos(iso) ? h('button.btn.sm', { type: 'button', onclick: () => { JXC.set({ focus: { ll: JXC.cpos(iso), name: c.n } }); JXC.grid.show('globe'); } }, 'Show on globe') : null,
          h('button.btn.sm', { type: 'button', onclick: () => JXC.set({ country: null }) }, 'Clear')));
        const x = rankOf(s.commodity, y, 'X', iso), m = rankOf(s.commodity, y, 'M', iso);
        const line = (r, word) => (r ? [fmt.usd(r.v), h('span.muted', `  #${r.rank} in the world, ${fmt.share(r.share)}`)] : h('span.muted', `no ${word} reported`));
        box.append(h('div.h2', `${com ? com.label : ''}, ${y}`), h('dl.kv', h('dt', 'Exports'), h('dd', line(x, 'exports')), h('dt', 'Imports'), h('dd', line(m, 'imports')),
          x && m ? [h('dt', 'Balance'), h('dd', fmt.usd(x.v - m.v), h('span.muted', x.v >= m.v ? '  net seller' : '  net buyer'))] : null,
          x && perCt(x.v, x.ct) ? [h('dt', 'Export value per carat'), h('dd', '$' + fmt.n(perCt(x.v, x.ct), 0))] : null,
          m && perCt(m.v, m.ct) ? [h('dt', 'Import value per carat'), h('dd', '$' + fmt.n(perCt(m.v, m.ct), 0))] : null));
        const fy = flowYear(s.commodity, y);
        if (fy) {
          const px = partners(s.commodity, fy, iso, 'X'), pm = partners(s.commodity, fy, iso, 'M');
          if (px.rows.length || pm.rows.length) {
            const col = (title, p) => h('div', { style: { flex: 1, minWidth: '150px' } }, h('div.h2', { style: { marginTop: '12px' } }, title), p.rows.length ? JXC.bars(p.rows.map(r => ({ name: JXC.cname(r[0]), value: r[1], text: fmt.usd(r[1]), onclick: () => JXC.set({ country: r[0] }) })), { rank: false, color: JXC.famColor(com && com.fam) }) : h('div.muted', { style: { fontSize: '12px' } }, 'None among the corridors on file.'));
            box.append(h('div', { style: { display: 'flex', gap: '14px', flexWrap: 'wrap' } }, col(`Sells most to (${fy})`, px), col(`Buys most from (${fy})`, pm)));
          }
        }
        const rows = (T.commodities || []).map(cm => { const yy = JXC.tradeYears(cm.code).includes(String(y)) ? String(y) : JXC.bestYear(cm.code); const a = rankOf(cm.code, yy, 'X', iso), b = rankOf(cm.code, yy, 'M', iso); return a || b ? { cm, yy, a, b } : null; }).filter(Boolean);
        if (rows.length) {
          box.append(h('div.h2', 'Every product'), h('table.t', h('thead', h('tr', h('th.l', 'Product'), h('th', 'Year'), h('th', 'Exports'), h('th', 'Imports'), h('th', 'Balance'))),
            h('tbody', rows.map(r => h('tr.click' + (r.cm.code === s.commodity ? '.sel' : ''), { onclick: () => JXC.set({ commodity: r.cm.code }) }, h('td.l', h('span.swatch', { style: { background: JXC.famColor(r.cm.fam) } }), r.cm.short), h('td', r.yy), h('td', r.a ? fmt.usd(r.a.v) : '–'), h('td', r.b ? fmt.usd(r.b.v) : '–'), h('td', r.a && r.b ? fmt.usd(r.a.v - r.b.v) : '–'))))));
        }
        const kp = JXC.kpRows ? JXC.kpRows().find(r => r.iso === iso) : null;
        if (kp) { const e = kp.extra || {}; box.append(h('div.h2', `Natural diamond mining, ${kp.period}`), h('dl.kv', h('dt', 'Rough output'), h('dd', fmt.compact(kp.value) + ' carats'), isNum(e.value_usd) ? [h('dt', 'Value at the mine'), h('dd', fmt.usd(e.value_usd))] : null, isNum(e.usd_per_carat) ? [h('dt', 'Average per carat'), h('dd', '$' + fmt.n(e.usd_per_carat, 0))] : null), h('div.muted', { style: { fontSize: '12px', marginTop: '3px' } }, 'Kimberley Process annual statistics. ', JXC.srcLink('source', kp.url))); }
        const eq = M.equities.filter(e => e.c === iso).sort((p, q) => (q.mcapUsd || 0) - (p.mcapUsd || 0));
        if (eq.length) {
          const p = s.perf;
          box.append(h('div.h2', `Listed companies based here (${eq.length})`), h('table.t', h('thead', h('tr', h('th.l', 'Company'), h('th', 'Market value'), h('th', JXC.perfName(p)[1]))),
            h('tbody', eq.slice(0, 12).map(e => h('tr.click', { onclick: () => JXC.go({ sym: e.s }) }, h('td.l', h('span.swatch', { style: { background: JXC.segColor(e.seg) } }), e.n), h('td', fmt.usd(e.mcapUsd)), h('td', JXC.delta(JXC.perfOf(e, p))))))));
        }
        const recs = JXC.research.filter(r => r.iso === iso && r.sec !== 'natural_production_country');
        if (recs.length) {
          box.append(h('div.h2', `Researched figures (${recs.length})`));
          recs.slice(0, 6).forEach(r => box.append(h('div', { style: { display: 'flex', gap: '8px', alignItems: 'baseline', padding: '3px 0', borderBottom: '1px solid ' + C.line, fontSize: '12px' } }, h('span', { style: { flex: 1, minWidth: 0 } }, (r.entity ? r.entity + ': ' : '') + r.metric, h('span.muted', '  ' + (r.period || ''))), h('b', { style: { whiteSpace: 'nowrap' } }, JXC.recValue(r)), JXC.kindTag(r.kind))));
          box.append(h('button.btn.sm', { type: 'button', style: { marginTop: '8px' }, onclick: () => { JXC.ui.ledgerQ = c.n; if (JXC.ui.ledgerSet) JXC.ui.ledgerSet(c.n); JXC.grid.show('ledger', 'sources'); } }, recs.length > 6 ? `See all ${recs.length} with sources` : 'See them with sources'));
        }
      }
      draw();
      ctx.on((s, keys) => { if (keys.some(k => ['commodity', 'year', 'country', 'perf'].includes(k))) draw(); });
      ctx.foot('Trade: UN Comtrade. Companies: Yahoo Finance. Other figures link to their sources.');
    },
  });
})();
