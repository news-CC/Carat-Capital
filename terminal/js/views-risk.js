/* Companies extension (views-risk): risk and return cards, computed from daily closing prices. Source: Yahoo Finance. */
(function () {
  'use strict';
  const { h, clear, fmt, C, E, store, isNum } = JXC, D = JXC.data, CC = JXC.CC;
  const F = CC.F, EQ = CC.EQ, M = CC.M;
  const RISK = F.risk || {};
  const MIN = (F.method || {}).minObs || 60;
  const ms = d => d * 864e5;
  const dayTip = (vf) => E.tip({ formatter: ps => { ps = [].concat(ps).filter(p => p.value && p.value[1] != null); if (!ps.length) return ''; return E.tt(CC.dayLabel(ps[0].value[0] / 864e5, true), ps.map(p => ({ color: p.color, name: p.seriesName, value: vf(p.value[1], p) }))); } });
  const yPct = o => E.val(Object.assign({ scale: true, axisLabel: { formatter: v => (v > 0 ? '+' : '') + fmt.n(v, 0) + '%' } }, o || {}));
  const fail = (ctx, el, e) => { console.error(e); clear(el).append(JXC.empty('Not enough data to draw this', String(e && e.message || e))); };
  const segPick = (cur, onChange) => JXC.select([['all', 'All companies'], ...CC.segs().map(k => [k, JXC.segName(k, true)])], cur, onChange, 'Group');
  const KEYNAME = { lgdx: 'Lab-grown exposed', nat: 'Natural miners', 'GC=F': 'Gold', 'SI=F': 'Silver', '^GSPC': 'S&P 500' };
  const keyName = k => KEYNAME[k] || (JXC.segOrder.includes(k) ? JXC.segName(k, true) : ((JXC.sym(k) || {}).n || k));
  const footSrc = (ctx, line) => ctx.foot(line ? h('span', line + ' ') : null, h('span', 'Source: '), CC.src.yahoo());

  /* ---------- RRS: risk against return ---------- */
  JXC.define({
    id: 'riskReturn', code: 'RRS', title: 'Risk against return', keys: 'risk return volatility sharpe scatter annualised', w: 7, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let win = store.get('rrs.win', 'y1'), last = null;
      const el = h('div.chart.cc-chart');
      ctx.body.append(h('div.bar-ctl', JXC.seg([['y1', 'One year'], ['y3', 'Three years']], win, v => { win = v; store.set('rrs.win', v); draw(); ctx.tableChanged(); }, 'Period'), CC.gap(), CC.how('Return: yearly rate in US dollars. Swings: yearly standard deviation of daily returns. Needs ' + MIN + ' trading days.')), el);
      const ch = JXC.makeChart(el); CC.clickSelect(ch);
      function draw() {
        const rk = 'ret_' + win, vk = 'vol_' + win;
        const pts = EQ.filter(e => !e.stale && RISK[e.s] && isNum(RISK[e.s][rk]) && isNum(RISK[e.s][vk])).map(e => ({ e, x: RISK[e.s][vk], y: RISK[e.s][rk] }));
        if (!pts.length) { clear(el); el.append(JXC.empty('Not enough price history', 'Risk figures appear after the daily refresh.')); return; }
        const hiX = CC.quantile(pts.map(p => p.x), 0.97) * 1.25, loY = CC.quantile(pts.map(p => p.y), 0.02), hiY = CC.quantile(pts.map(p => p.y), 0.98);
        const padY = (hiY - loY) * 0.15;
        const inside = pts.filter(p => p.x <= hiX && p.y >= loY - padY && p.y <= hiY + padY), out = pts.length - inside.length;
        const mx = Math.max(1, ...inside.map(p => p.e.mcapUsd || 0)), sz = p => 6 + 18 * Math.sqrt((p.e.mcapUsd || 0) / mx);
        const named = new Set(inside.slice().sort((a, b) => (b.e.mcapUsd || 0) - (a.e.mcapUsd || 0)).slice(0, 6).map(p => p.e.s)); named.add(JXC.state.symbol);
        const series = CC.segs().map(k => ({
          type: 'scatter', name: JXC.segName(k, true), data: inside.filter(p => p.e.seg === k).map(p => ({ value: [p.x, p.y, sz(p)], e: p.e, label: { show: named.has(p.e.s) } })),
          symbolSize: v => v[2], itemStyle: { color: JXC.segColor(k), opacity: 0.85, borderColor: C.bg_1, borderWidth: 1 },
          label: { formatter: x => x.data.e.n, position: 'top', color: C.ink_2, fontSize: 11.5 }, labelLayout: { hideOverlap: true }, emphasis: { scale: 1.2 },
        })).filter(s => s.data.length);
        series[0].markLine = { silent: true, symbol: 'none', lineStyle: { color: C.ink_3, width: 1.5, type: [6, 4] }, label: { color: C.ink_3, fontSize: 11.5, position: 'insideEndTop', formatter: 'no change' }, data: [{ yAxis: 0 }] };
        ch.set(E.base({
          legend: E.legend({ icon: 'circle', itemWidth: 9, itemHeight: 9 }), grid: { top: 58, right: 24, bottom: 30, left: 14 },
          tooltip: E.itemTip(x => { const e = x.data && x.data.e; if (!e) return ''; const r = RISK[e.s]; return E.tt(e.n, [{ name: 'Return a year', value: fmt.pct(x.value[1]) }, { name: 'Price swings a year', value: fmt.share(x.value[0]) }, { name: 'Return per unit of swing', value: fmt.n(r['rr_' + win], 2) }, { name: 'Market value', value: fmt.usd(e.mcapUsd) }], JXC.segName(e.seg, true) + ' · ' + JXC.cname(e.c)); }),
          xAxis: E.val({ name: 'Price swings a year (volatility)', nameLocation: 'middle', nameGap: 24, nameTextStyle: { color: C.ink_3, fontSize: 12 }, min: 0, axisLabel: { formatter: v => v + '%' }, axisLine: { show: true, lineStyle: { color: C.line_2 } } }),
          yAxis: E.val({ name: 'Return a year, US$', nameTextStyle: { color: C.ink_3, fontSize: 12, align: 'left' }, scale: true, axisLabel: { formatter: v => (v > 0 ? '+' : '') + v + '%' } }),
          series,
        }), true);
        ctx.sub(`${inside.length} companies over ${win === 'y1' ? 'one year' : 'three years'}; up and to the left is better` + (out ? ` · ${out} off the scale (in the table)` : ''));
        last = { cols: [{ t: 'Company', l: 1 }, { t: 'Group', l: 1 }, { t: 'Return a year', f: v => fmt.pct(v) }, { t: 'Swings a year', f: v => fmt.share(v) }, { t: 'Return per unit of swing', f: v => fmt.n(v, 2) }, { t: 'Worst fall, 5 years', f: v => fmt.pct(v) }, { t: 'Market value', f: v => fmt.usd(v) }], sort: 4, rows: pts.map(p => Object.assign([p.e.n, JXC.segName(p.e.seg, true), p.y, p.x, RISK[p.e.s]['rr_' + win], RISK[p.e.s].mdd, p.e.mcapUsd], { onclick: () => JXC.set({ symbol: p.e.s }), sel: p.e.s === JXC.state.symbol })) };
      }
      try { draw(); } catch (e) { fail(ctx, el, e); }
      ctx.on((s, k) => { if (k.includes('symbol')) draw(); });
      footSrc(ctx, 'Bubble size: market value. Return per unit of swing is return divided by volatility, with no risk-free rate taken off.');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => last };
    },
  });

  /* ---------- GLD: which jewellers move with gold ---------- */
  const SENS = { gold: ['bGold_', 'cGold_', 'nGold_', 'gold', 'Gold'], mkt: ['bMkt_', 'cMkt_', 'nMkt_', 'its own stock market', 'Own market'], spx: ['bSpx_', 'cSpx_', null, 'the S&P 500', 'S&P 500'] };
  JXC.define({
    id: 'goldBeta', code: 'GLD', title: 'Who moves with gold', keys: 'gold beta sensitivity correlation market beta s&p', w: 5, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let by = store.get('gld.by', 'gold'), win = store.get('gld.win', 'y1'), last = null;
      if (!SENS[by]) by = 'gold';
      const el = h('div.chart.cc-chart'), key = h('div');
      ctx.body.append(h('div.bar-ctl', JXC.seg([['gold', 'Gold'], ['mkt', 'Own market'], ['spx', 'S&P 500']], by, v => { by = v; store.set('gld.by', v); draw(); ctx.tableChanged(); }, 'Measured against'), JXC.seg([['y1', '1Y'], ['y3', '3Y']], win, v => { win = v; store.set('gld.win', v); draw(); ctx.tableChanged(); }, 'Period'), segPick(JXC.state.segment, v => JXC.set({ segment: v }))), h('div', { style: { padding: '0 18px' } }, key), el);
      const ch = JXC.makeChart(el); CC.clickSelect(ch);
      function draw() {
        const S = SENS[by], seg = JXC.state.segment;
        const all = EQ.filter(e => !e.stale && RISK[e.s] && (seg === 'all' || e.seg === seg));
        const ok = all.filter(e => isNum(RISK[e.s][S[0] + win])).map(e => ({ e, b: RISK[e.s][S[0] + win], c: RISK[e.s][S[1] + win], n: S[2] ? RISK[e.s][S[2] + win] : null })).sort((a, b) => b.b - a.b);
        let shown = ok; if (ok.length > 20) shown = [...ok.slice(0, 10), ...ok.slice(-10)];
        CC.fitBars(el, shown.length, ch);
        clear(key).append(CC.segKey([...new Set(shown.map(x => x.e.seg))]));
        if (!shown.length) { ch.set({ series: [] }, true); ctx.sub('not enough data'); return; }
        ch.set(CC.hbar(shown.map(x => ({ name: x.e.n, value: x.b, color: JXC.segColor(x.e.seg), e: x.e, extra: [{ name: 'Correlation', value: fmt.n(x.c, 2) }, x.n ? { name: 'Common days', value: fmt.n(x.n) } : null], foot: JXC.segName(x.e.seg, true) })), { fmt: v => fmt.n(v, 2), label: 'Beta to ' + S[4] }), true);
        ctx.sub(`beta to ${S[3]}, ${win === 'y1' ? 'one year' : 'three years'} · ${ok.length} companies` + (ok.length > 20 ? ', the 10 highest and 10 lowest (all in the table)' : '') + (all.length - ok.length ? ` · ${all.length - ok.length} without enough data` : ''));
        last = { cols: [{ t: 'Company', l: 1 }, { t: 'Group', l: 1 }, { t: 'Beta', f: v => fmt.n(v, 2) }, { t: 'Correlation', f: v => fmt.n(v, 2) }, { t: 'Common days', f: v => fmt.n(v) }], sort: 2, rows: ok.map(x => Object.assign([x.e.n, JXC.segName(x.e.seg, true), x.b, x.c, x.n], { onclick: () => JXC.set({ symbol: x.e.s }) })) };
      }
      try { draw(); } catch (e) { fail(ctx, el, e); }
      ctx.on((s, k) => { if (k.includes('segment')) { draw(); ctx.tableChanged(); } });
      footSrc(ctx, 'Beta: average % move in the share for a 1% move in the benchmark, from daily US-dollar returns (own currency for own market), at least ' + MIN + ' common days. Gold: COMEX futures. Asian shares close before New York opens, which weakens same-day links.');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => last };
    },
  });

  /* ---------- COR: correlation matrix ---------- */
  JXC.define({
    id: 'corrMatrix', code: 'COR', title: 'How groups move together', keys: 'correlation matrix heat map clustered diversification', w: 6, h: 8, minW: 4, minH: 6,
    render(ctx) {
      const Cr = F.corr || null;
      if (!Cr) { ctx.body.append(JXC.empty('No correlation figures yet', 'They appear after the daily refresh.')); return {}; }
      let mode = store.get('cor.mode', 'grp'), win = store.get('cor.win', 'y1'), last = null;
      const el = h('div.chart.cc-chart', { style: { minHeight: '380px' } }), segSel = h('span');
      ctx.body.append(h('div.bar-ctl', JXC.seg([['grp', 'Groups'], ['co', 'Companies in a group']], mode, v => { mode = v; store.set('cor.mode', v); draw(); ctx.tableChanged(); }, 'Show'), segSel, JXC.seg([['m3', '3M'], ['y1', '1Y'], ['y3', '3Y']], win, v => { win = v; store.set('cor.win', v); draw(); ctx.tableChanged(); }, 'Period'), CC.gap(), CC.how('Correlation of daily US-dollar returns: 1 together, 0 unrelated, −1 opposite.')), el);
      const ch = JXC.makeChart(el);
      const pos = C.s1, neg = C.s2;
      function draw() {
        const seg = JXC.state.segment !== 'all' && Cr.seg[JXC.state.segment] ? JXC.state.segment : Object.keys(Cr.seg)[0];
        clear(segSel); if (mode === 'co') segSel.append(JXC.select(Object.keys(Cr.seg).map(k => [k, JXC.segName(k, true)]), seg, v => JXC.set({ segment: v }), 'Group'));
        const S = mode === 'grp' ? Cr.basket : Cr.seg[seg]; if (!S || !S[win]) { ch.set({ series: [] }, true); return; }
        const m = S[win];
        // A basket with exactly the same members as a group (natural miners = the Miners group today) would show as a duplicate row.
        const dup = new Set(); S.keys.forEach((k, i) => S.keys.forEach((k2, j) => { if (j > i && !dup.has(i) && m[i][j] != null && m[i][j] > 0.9995 && ['lgdx', 'nat'].includes(k2)) dup.add(j); }));
        const order = CC.clusterOrder(m).filter(i => !dup.has(i)), keys = order.map(i => S.keys[i]), names = keys.map(k => CC.short(keyName(k), 18));
        const data = []; order.forEach((i, a) => order.forEach((j, b) => data.push([b, a, m[i][j]])));
        // Numbers only when a cell is big enough to hold them; the tooltip and table always carry them.
        const live = ch.chart && !ch.chart.isDisposed(), cw = live ? ch.chart.getWidth() : 400, chh = live ? ch.chart.getHeight() : 400;
        const cellW = (cw - 150) / keys.length, cellH = (chh - 110) / keys.length, cell = Math.min(cellW, cellH * 1.6), small = cellW < 32 || cellH < 18;
        ch.set(E.base({
          grid: { left: 8, right: 16, top: 8, bottom: 8, containLabel: true },
          tooltip: E.itemTip(x => E.tt(keyName(keys[x.value[1]]) + ' and ' + keyName(keys[x.value[0]]), [{ name: 'Correlation', value: isNum(x.value[2]) ? fmt.n(x.value[2], 2) : 'not enough data' }])),
          xAxis: E.cat(names, { axisLabel: { rotate: 50, fontSize: small ? 10.5 : 11.5, interval: 0, color: C.ink_2 }, splitArea: { show: false } }),
          yAxis: E.cat(names, { inverse: true, axisLabel: { fontSize: small ? 10.5 : 11.5, interval: 0, color: C.ink_2 } }),
          visualMap: { show: false, min: -1, max: 1, dimension: 2, inRange: { color: [neg, JXC.mix(neg, C.bg_3, 0.55), C.bg_3, JXC.mix(pos, C.bg_3, 0.55), pos] } },
          series: [{ type: 'heatmap', data, label: { show: !small, fontSize: cell < 36 ? 10 : 11, color: C.ink_1, formatter: x => (isNum(x.value[2]) ? fmt.n(x.value[2], 2) : '') }, itemStyle: { borderColor: C.bg_1, borderWidth: 1.5, borderRadius: 3 }, emphasis: { itemStyle: { borderColor: C.ink_1 } } }],
        }), true);
        const leg = h('span');
        ctx.sub((mode === 'grp' ? 'groups, gold, silver and the S&P 500' + (dup.size ? ' (' + [...dup].map(j => keyName(S.keys[j])).join(', ') + ' left out: same members as a group)' : '') : `${keys.length - 2} largest companies in ${JXC.segName(seg, true)}, with gold and the S&P 500`) + ` · ${{ m3: 'three months', y1: 'one year', y3: 'three years' }[win]} · similar rows sit together`);
        last = { cols: [{ t: '', l: 1 }, ...keys.map(k => ({ t: CC.short(keyName(k), 14), f: v => fmt.n(v, 2) }))], sort: -1, rows: order.map(i => [keyName(S.keys[i]), ...order.map(j => m[i][j])]) };
        void leg;
      }
      try { draw(); } catch (e) { fail(ctx, el, e); }
      ctx.on((s, k) => { if (k.includes('segment') && mode === 'co') { draw(); ctx.tableChanged(); } });
      let rw = 0; const redraw = () => { const w = ch.chart && !ch.chart.isDisposed() ? ch.chart.getWidth() : 0; if (w && w !== rw) { rw = w; try { draw(); } catch (e) { /* keep last */ } } };
      ctx.foot(h('span', 'Blue: move together. Orange: move apart. Grey: unrelated. Lab-grown exposed: companies scoring 3 or 4 on our lab-grown scale. Source: '), CC.src.yahoo());
      requestAnimationFrame(redraw);
      return { resize: () => { ch.resize(); redraw(); }, destroy: () => ch.dispose(), table: () => last };
    },
  });

  /* ---------- LGN: lab-grown against natural ---------- */
  JXC.define({
    id: 'lgdVsNat', code: 'LGN', title: 'Lab-grown vs natural miners', keys: 'lab grown natural spread relative basket miners growers', w: 6, h: 8, minW: 4, minH: 6,
    render(ctx) {
      const B = F.baskets;
      if (!B || !B.days) { ctx.body.append(JXC.empty('No baskets yet', 'They appear after the daily refresh.')); return {}; }
      let rng = store.get('lgn.rng', 'y3'), last = null;
      const el = h('div.chart.cc-chart');
      ctx.body.append(h('div.bar-ctl', JXC.seg([['y1', '1Y'], ['y3', '3Y'], ['y5', '5Y']], rng, v => { rng = v; store.set('lgn.rng', v); draw(); ctx.tableChanged(); }, 'Range'), CC.gap(), CC.how('Equal-weighted baskets in US dollars, set to 100 at the start. Lower panel: lab-grown basket divided by natural basket.')), el);
      const ch = JXC.makeChart(el);
      function draw() {
        const n = B.days.length, back = { y1: 261, y3: 783, y5: 1e6 }[rng], i0 = Math.max(0, n - 1 - back);
        const reb = a => { const b = a[i0]; return a.slice(i0).map(v => (isNum(v) && b ? v / b * 100 : null)); };
        const L = reb(B.lgdx), N = reb(B.nat), G = reb(B.gold), t = B.days.slice(i0).map(ms);
        const ratio = L.map((v, i) => (isNum(v) && isNum(N[i]) && N[i] ? v / N[i] * 100 : null));
        const pr = a => a.map((v, i) => [t[i], v == null ? null : Math.round(v * 10) / 10]);
        ch.set(E.base({
          legend: E.legend(), axisPointer: { link: [{ xAxisIndex: 'all' }] },
          grid: [{ left: 50, right: 18, top: 56, height: '44%' }, { left: 50, right: 18, top: '72%', bottom: 26 }],
          tooltip: dayTip(v => fmt.n(v, 1)),
          xAxis: [E.time({ gridIndex: 0, axisLabel: { show: false } }), E.time({ gridIndex: 1 })],
          yAxis: [E.val({ gridIndex: 0, scale: true, axisLabel: { showMinLabel: false }, name: 'Start = 100', nameTextStyle: { color: C.ink_3, fontSize: 11.5, align: 'left' } }), E.val({ gridIndex: 1, scale: true, splitNumber: 2, name: 'Lab-grown ÷ natural', nameTextStyle: { color: C.ink_3, fontSize: 11.5, align: 'left' } })],
          series: [E.line('Lab-grown exposed', pr(L), C.s1), E.line('Natural miners', pr(N), C.s2), E.line('Gold', pr(G), C.ink_3, { lineStyle: { type: [6, 4], width: 1.5 } }),
            E.line('Lab-grown ÷ natural', pr(ratio), C.gold, { xAxisIndex: 1, yAxisIndex: 1, markLine: E.ref(100, 'level') })],
        }), true);
        const lr = L[L.length - 1], nr = N[N.length - 1];
        ctx.sub(`since ${CC.dayLabel(B.days[i0], true)}: lab-grown exposed ${fmt.pct(lr - 100, 0)}, natural miners ${fmt.pct(nr - 100, 0)}`);
        last = { cols: [{ t: 'Date', l: 1 }, { t: 'Lab-grown exposed', f: v => fmt.n(v, 1) }, { t: 'Natural miners', f: v => fmt.n(v, 1) }, { t: 'Gold', f: v => fmt.n(v, 1) }, { t: 'Ratio', f: v => fmt.n(v, 1) }], sort: 0, rows: t.map((x, i) => [{ v: x, t: CC.dayLabel(x / 864e5, true) }, L[i], N[i], G[i], ratio[i]]).filter((_, i) => i % 5 === 0) };
      }
      try { draw(); } catch (e) { fail(ctx, el, e); }
      const nm = list => (list || []).map(s => (JXC.sym(s) || {}).n || s).join(', ');
      ctx.foot(h('span', { title: 'Lab-grown exposed: ' + nm(B.members.lgdx) + '\nNatural miners: ' + nm(B.members.nat) }, `Lab-grown exposed: ${B.members.lgdx.length} companies scoring 3 or 4 on our lab-grown scale. Natural miners: ${B.members.nat.length} pure diamond miners (Anglo American and Rio Tinto left out as diversified). Hover for names. Source: `), CC.src.yahoo());
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => last };
    },
  });

  /* ---------- DD: drawdown ---------- */
  JXC.define({
    id: 'drawdown', code: 'DD', title: 'How far below the peak', keys: 'drawdown underwater maximum drawdown recovery peak', w: 6, h: 7, minW: 4, minH: 5,
    render(ctx) {
      let subj = store.get('dd.subj', 'co'), seg = store.get('dd.seg', 'all'), token = 0;
      const head = h('div.headline'), el = h('div.chart.cc-chart'), segBox = h('span');
      ctx.body.append(h('div.bar-ctl', JXC.seg([['co', 'Selected company'], ['grp', 'A group']], subj, v => { subj = v; store.set('dd.subj', v); load(); }, 'Subject'), segBox, CC.gap(), CC.how('Percent below the highest close so far, over five years.')), head, el);
      const ch = JXC.makeChart(el);
      function paint(name, t, c, ccyNote) {
        const uw = CC.underwater(t, c); let worst = 0, wi = 0; uw.forEach((v, i) => { if (isNum(v) && v < worst) { worst = v; wi = i; } });
        let pk = wi; while (pk > 0 && uw[pk] < 0) pk--; let rec = -1; for (let i = wi; i < uw.length; i++) if (uw[i] >= -0.0001) { rec = i; break; }
        clear(head).append(h('span.big', fmt.pct(worst, 0)), h('span.cap', 'worst fall from a peak'), h('span.cap', `peak ${CC.dayLabel(t[pk], true)}, low ${CC.dayLabel(t[wi], true)}`), h('span.cap', rec >= 0 ? `back to the peak after ${rec - wi} trading days` : 'not yet back to that peak'), h('span.cap', 'now ' + fmt.pct(uw[uw.length - 1], 0)));
        ch.set(E.base({ grid: { top: 14, left: 46, right: 18, bottom: 26 }, tooltip: dayTip(v => fmt.pct(v, 1)), xAxis: E.time(), yAxis: E.val({ max: 0, axisLabel: { formatter: v => v + '%' } }),
          series: [E.line(name, t.map((d, i) => [ms(d), isNum(uw[i]) ? Math.round(uw[i] * 10) / 10 : null]), C.ink_2, { areaStyle: { color: JXC.rgba(C.ink_3, 0.18) } })] }), true);
        ctx.sub(name + (ccyNote ? ' · ' + ccyNote : ''));
      }
      function load() {
        const my = ++token; clear(segBox);
        if (subj === 'grp') {
          segBox.append(JXC.select([['all', 'All jewellery shares'], ...CC.segs().map(k => [k, JXC.segName(k, true)])], seg, v => { seg = v; store.set('dd.seg', v); load(); }, 'Group'));
          const I = M.indices; if (!I || !I.series[seg]) { clear(head); ch.set({ series: [] }, true); return; }
          const t = [], c = []; I.days.forEach((d, i) => { if (isNum(I.series[seg][i])) { t.push(d); c.push(I.series[seg][i]); } });
          paint(seg === 'all' ? 'All jewellery shares' : JXC.segName(seg, true), t, c, 'equal-weighted basket in US dollars'); return;
        }
        const e = JXC.sym(JXC.state.symbol); if (!e) { clear(head).append(h('span.cap', 'Pick a company in the screener.')); return; }
        JXC.px(e.s).then(p => { if (my !== token) return; const n = p.t.length, i0 = Math.max(0, n - 1260); paint(e.n, p.t.slice(i0), p.c.slice(i0), 'in ' + (e.ccy || 'its own currency')); }).catch(() => { if (my === token) { clear(head).append(h('span.cap', 'No price history on file for ' + e.n + '.')); ch.set({ series: [] }, true); } });
      }
      try { load(); } catch (e) { fail(ctx, el, e); }
      ctx.on((s, k) => { if (k.includes('symbol') && subj === 'co') load(); });
      footSrc(ctx, 'The table lists every company’s worst fall over five years and how long it took to recover.');
      return {
        resize: () => ch.resize(), destroy: () => { token++; ch.dispose(); },
        table: () => ({ cols: [{ t: 'Company', l: 1 }, { t: 'Group', l: 1 }, { t: 'Worst fall', f: v => fmt.pct(v) }, { t: 'Peak', l: 1 }, { t: 'Low', l: 1 }, { t: 'Days falling' }, { t: 'Days to recover' }, { t: 'Now below peak', f: v => fmt.pct(v) }], sort: 2, dir: 1,
          rows: EQ.filter(e => RISK[e.s] && isNum(RISK[e.s].mdd)).map(e => { const r = RISK[e.s]; return Object.assign([e.n, JXC.segName(e.seg, true), r.mdd, { v: r.ddPeak, t: CC.dayLabel(r.ddPeak, true) }, { v: r.ddTrough, t: CC.dayLabel(r.ddTrough, true) }, r.ddFallDays, { v: r.ddRecDays, t: r.ddRecDays == null ? 'not yet' : fmt.n(r.ddRecDays) }, r.ddNow], { onclick: () => JXC.set({ symbol: e.s }) }); }) }),
      };
    },
  });

  /* ---------- RCR: rolling correlation ---------- */
  JXC.define({
    id: 'rollCorr', code: 'RCR', title: 'Link to gold over time', keys: 'rolling correlation gold s&p 90 day', w: 6, h: 7, minW: 4, minH: 5,
    render(ctx) {
      let token = 0, last = null; const W = 90;
      const el = h('div.chart.cc-chart');
      ctx.body.append(h('div.bar-ctl', CC.how(`Correlation of daily US-dollar returns over the past ${W} common trading days, recalculated each day. Needs ${MIN} days in the window.`)), el);
      const ch = JXC.makeChart(el);
      function roll(a, b, fx) {
        const P = CC.pair(a, b), out = [];
        for (let i = W; i < P.t.length; i++) { const x = P.ra.slice(i - W, i), y = P.rb.slice(i - W, i); out.push([ms(P.t[i - 1]), x.length >= MIN ? Math.round(CC.corr(x, y) * 100) / 100 : null]); }
        void fx; return out;
      }
      function load() {
        const my = ++token, e = JXC.sym(JXC.state.symbol);
        if (!e || e.kind !== 'eq') { ctx.sub('pick a company'); ch.set({ series: [] }, true); return; }
        Promise.all([JXC.px(e.s), JXC.px('GC=F'), JXC.px('^GSPC')]).then(([p, g, s]) => {
          if (my !== token) return;
          const a = roll(p, g), b = roll(p, s);
          ch.set(E.base({ legend: E.legend(), grid: { top: 34, left: 40, right: 18, bottom: 26 }, tooltip: dayTip(v => fmt.n(v, 2)), xAxis: E.time(), yAxis: E.val({ min: -1, max: 1, splitNumber: 4 }),
            series: [E.line('With gold', a, C.s4, { markLine: E.ref(0, 'no link') }), E.line('With the S&P 500', b, C.s1)] }), true);
          ctx.sub(`${e.n} · latest: gold ${fmt.n((a[a.length - 1] || [])[1], 2)}, S&P 500 ${fmt.n((b[b.length - 1] || [])[1], 2)}`);
          last = { cols: [{ t: 'Date', l: 1 }, { t: 'With gold', f: v => fmt.n(v, 2) }, { t: 'With the S&P 500', f: v => fmt.n(v, 2) }], sort: 0, rows: a.filter((_, i) => i % 5 === 0).map(r => { const m = b.find(x => x[0] === r[0]); return [{ v: r[0], t: CC.dayLabel(r[0] / 864e5, true) }, r[1], m ? m[1] : null]; }) };
          ctx.tableChanged();
        }).catch(() => { if (my === token) { ch.set({ series: [] }, true); ctx.sub('no price history for ' + e.n); } });
      }
      load();
      ctx.on((s, k) => { if (k.includes('symbol')) load(); });
      footSrc(ctx, 'Prices converted with the listing currency left as is: both lines compare returns over the same days.');
      return { resize: () => ch.resize(), destroy: () => { token++; ch.dispose(); }, table: () => last };
    },
  });

  /* ---------- DST: distribution of daily moves ---------- */
  JXC.define({
    id: 'returnDist', code: 'DST', title: 'How big the daily moves are', keys: 'histogram distribution daily returns best worst days', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let rng = store.get('dst.rng', 'y3'), token = 0, last = null;
      const el = h('div.chart', { style: { flex: '1.6 1 0' } }), side = h('div.scroll.pad', { style: { flex: '1 1 0', borderLeft: '1px solid ' + C.line, minWidth: '170px' } });
      ctx.body.append(h('div.bar-ctl', JXC.seg([['y1', '1Y'], ['y3', '3Y'], ['y5', '5Y']], rng, v => { rng = v; store.set('dst.rng', v); load(); }, 'Range'), CC.gap(), CC.how('Count of trading days by the size of the day’s move, in the listing currency.')), h('div.split', el, side));
      const ch = JXC.makeChart(el);
      function load() {
        const my = ++token, e = JXC.sym(JXC.state.symbol);
        if (!e || e.kind !== 'eq') { ctx.sub('pick a company'); return; }
        JXC.px(e.s).then(p => {
          if (my !== token) return;
          const lastDay = p.t[p.t.length - 1], from = lastDay - { y1: 365, y3: 1095, y5: 1830 }[rng];
          const rs = CC.dailyRets(p, from);
          if (rs.length < MIN) { clear(side); ch.set({ series: [] }, true); ctx.sub(e.n + ' · not enough data'); return; }
          const sd = CC.std(rs.map(x => x.r)), step = Math.max(0.25, Math.round(sd / 2 * 4) / 4), lim = Math.ceil(Math.min(4 * sd, Math.max(...rs.map(x => Math.abs(x.r)))) / step) * step;
          const bins = []; for (let x = -lim; x < lim - 1e-9; x += step) bins.push([x, x + step, 0]);
          let tailLo = 0, tailHi = 0;
          rs.forEach(x => { if (x.r < -lim) tailLo++; else if (x.r >= lim) tailHi++; else { const k = Math.min(bins.length - 1, Math.floor((x.r + lim) / step)); bins[k][2]++; } });
          ch.set(E.base({ grid: { top: 16, left: 40, right: 12, bottom: 30 },
            tooltip: E.itemTip(x => { const b = bins[x.dataIndex]; return E.tt(`${fmt.pct(b[0], 2)} to ${fmt.pct(b[1], 2)}`, [{ name: 'Days', value: fmt.n(b[2]) }, { name: 'Share of days', value: fmt.share(b[2] / rs.length * 100) }]); }),
            xAxis: E.cat(bins.map(b => fmt.n((b[0] + b[1]) / 2, 1) + '%'), { axisLabel: { interval: Math.max(0, Math.round(bins.length / 7) - 1) } }), yAxis: E.val({ splitNumber: 3 }),
            series: [E.bar('Days', bins.map(b => ({ value: b[2], itemStyle: { color: b[1] <= 0 ? JXC.mix(C.down_fill, C.bg_3, 0.35) : b[0] >= 0 ? JXC.mix(C.up_fill, C.bg_3, 0.35) : C.mute, borderRadius: [3, 3, 0, 0] } })), C.mute, { barCategoryGap: '8%', barMaxWidth: 30 })] }), true);
          const sorted = rs.slice().sort((a, b) => b.r - a.r), up = rs.filter(x => x.r > 0).length;
          const list = arr => h('div', arr.map(x => h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px', fontSize: '12.5px', padding: '2px 0' } }, h('span.muted', CC.dayLabel(x.t, true)), JXC.delta(x.r))));
          clear(side).append(h('dl.kv', h('dt', 'Days up'), h('dd', fmt.share(up / rs.length * 100, 0)), h('dt', 'Typical day'), h('dd', '±' + fmt.n(sd, 2) + '%'), h('dt', 'Beyond the scale'), h('dd', `${tailLo} down, ${tailHi} up`)), h('div.h2', 'Best days'), list(sorted.slice(0, 5)), h('div.h2', 'Worst days'), list(sorted.slice(-5).reverse()));
          ctx.sub(`${e.n} · ${rs.length} trading days`);
          last = { cols: [{ t: 'Date', l: 1 }, { t: 'Change', f: v => fmt.pct(v, 2) }], sort: 1, rows: rs.map(x => [{ v: x.t, t: CC.dayLabel(x.t, true) }, x.r]) };
          ctx.tableChanged();
        }).catch(() => { if (my === token) { ctx.sub('no price history for ' + e.n); ch.set({ series: [] }, true); } });
      }
      load();
      ctx.on((s, k) => { if (k.includes('symbol')) load(); });
      footSrc(ctx, 'Green bars: rising days; red bars: falling days. The table lists every day.');
      return { resize: () => ch.resize(), destroy: () => { token++; ch.dispose(); }, table: () => last };
    },
  });

  /* ---------- MCL: monthly returns calendar and seasonality ---------- */
  JXC.define({
    id: 'monthCal', code: 'MCL', title: 'Month-by-month returns', keys: 'monthly returns calendar seasonality diwali chinese new year holidays', w: 6, h: 9, minW: 4, minH: 6,
    render(ctx) {
      let subj = store.get('mcl.subj', 'co'), seg = store.get('mcl.seg', 'all'), token = 0, last = null;
      const el = h('div.chart.cc-chart'), segBox = h('span');
      ctx.body.append(h('div.bar-ctl', JXC.seg([['co', 'Selected company'], ['grp', 'A group']], subj, v => { subj = v; store.set('mcl.subj', v); load(); }, 'Subject'), segBox, CC.gap(), CC.how('Change from one month-end close to the next. Lower panel: average for each calendar month.')), el);
      const ch = JXC.makeChart(el);
      function paint(name, p, note) {
        const mr = CC.monthly(p); if (mr.length < 12) { ch.set({ series: [] }, true); ctx.sub(name + ' · not enough data'); return; }
        const years = [...new Set(mr.map(x => x.y))].sort();
        const data = mr.map(x => ({ value: [x.m, years.indexOf(x.y), Math.round(x.r * 10) / 10], itemStyle: { color: JXC.diverge(x.r, 12) }, partial: x.partial }));
        const avg = CC.MON.map((_, m) => CC.mean(mr.filter(x => x.m === m && !x.partial).map(x => x.r)));
        const hit = CC.MON.map((_, m) => { const a = mr.filter(x => x.m === m && !x.partial); return a.length ? a.filter(x => x.r > 0).length / a.length * 100 : null; });
        const cnt = CC.MON.map((_, m) => mr.filter(x => x.m === m && !x.partial).length);
        ch.set(E.base({
          grid: [{ left: 44, right: 14, top: 8, height: '58%' }, { left: 44, right: 14, top: '74%', bottom: 24 }],
          tooltip: E.itemTip(x => x.seriesIndex === 0 ? E.tt(CC.MON[x.value[0]] + ' ' + years[x.value[1]], [{ name: 'Change', value: fmt.pct(x.value[2]) }], x.data.partial ? 'month so far' : null) : E.tt(CC.MON[x.dataIndex] + ', average of ' + cnt[x.dataIndex] + ' years', [{ name: 'Average change', value: fmt.pct(x.value) }, { name: 'Years it rose', value: fmt.share(hit[x.dataIndex], 0) }])),
          xAxis: [E.cat(CC.MON, { gridIndex: 0, position: 'top', axisLabel: { show: false } }), E.cat(CC.MON, { gridIndex: 1, axisLabel: { interval: 0 } })],
          yAxis: [E.cat(years.map(String), { gridIndex: 0, inverse: true, axisLabel: { interval: 0 } }), E.val({ gridIndex: 1, splitNumber: 2, axisLabel: { formatter: v => v + '%' } })],
          series: [{ type: 'heatmap', xAxisIndex: 0, yAxisIndex: 0, data, label: { show: true, fontSize: 10.5, color: C.ink_1, formatter: x => fmt.n(x.value[2], 0) }, itemStyle: { borderColor: C.bg_1, borderWidth: 2, borderRadius: 3 } },
            E.bar('Average', avg.map(v => ({ value: isNum(v) ? Math.round(v * 100) / 100 : null, itemStyle: { color: v >= 0 ? C.up_fill : C.down_fill, borderRadius: v >= 0 ? [4, 4, 0, 0] : [0, 0, 4, 4] } })), C.mute, { xAxisIndex: 1, yAxisIndex: 1, barMaxWidth: 18 })],
        }), true);
        const best = avg.map((v, i) => [v, i]).filter(x => isNum(x[0])).sort((a, b) => b[0] - a[0]);
        ctx.sub(`${name}${note ? ' (' + note + ')' : ''} · best month on average: ${CC.MON[best[0][1]]}, worst: ${CC.MON[best[best.length - 1][1]]}`);
        last = { cols: [{ t: 'Year', l: 1 }, ...CC.MON.map(m => ({ t: m, f: v => fmt.pct(v) }))], sort: 0, rows: years.map(y => [String(y), ...CC.MON.map((_, m) => { const x = mr.find(r => r.y === y && r.m === m); return x ? x.r : null; })]).concat([['Average', ...avg]]) };
        ctx.tableChanged();
      }
      function load() {
        const my = ++token; clear(segBox);
        if (subj === 'grp') {
          segBox.append(JXC.select([['all', 'All jewellery shares'], ...CC.segs().map(k => [k, JXC.segName(k, true)])], seg, v => { seg = v; store.set('mcl.seg', v); load(); }, 'Group'));
          const I = M.indices; if (!I || !I.series[seg]) return;
          const t = [], c = []; I.days.forEach((d, i) => { if (isNum(I.series[seg][i])) { t.push(d); c.push(I.series[seg][i]); } });
          paint(seg === 'all' ? 'All jewellery shares' : JXC.segName(seg, true), { t, c }, 'US$ basket'); return;
        }
        const e = JXC.sym(JXC.state.symbol); if (!e) return;
        JXC.px(e.s).then(p => { if (my === token) paint(e.n, p, e.ccy); }).catch(() => { if (my === token) { ch.set({ series: [] }, true); ctx.sub('no price history for ' + e.n); } });
      }
      load();
      ctx.on((s, k) => { if (k.includes('symbol') && subj === 'co') load(); });
      footSrc(ctx, 'Diwali falls in October or November and Chinese New Year in January or February: look there for holiday effects. Five years is a short sample, so treat averages with care.');
      return { resize: () => ch.resize(), destroy: () => { token++; ch.dispose(); }, table: () => last };
    },
  });

  /* ---------- RSG: relative strength against the group ---------- */
  JXC.define({
    id: 'relStrength', code: 'RSG', title: 'Company against its group', keys: 'relative strength outperformance group basket ratio', w: 6, h: 7, minW: 4, minH: 5,
    render(ctx) {
      let rng = store.get('rsg.rng', 'y1'), token = 0, last = null;
      const el = h('div.chart.cc-chart');
      ctx.body.append(h('div.bar-ctl', JXC.seg([['y1', '1Y'], ['y3', '3Y'], ['y5', '5Y']], rng, v => { rng = v; store.set('rsg.rng', v); load(); }, 'Range'), CC.gap(), CC.how('Both set to 100 at the start. Lower panel: company divided by its group; rising means it is doing better than its peers.')), el);
      const ch = JXC.makeChart(el);
      function load() {
        const my = ++token, e = JXC.sym(JXC.state.symbol), I = M.indices;
        if (!e || e.kind !== 'eq' || !I || !I.series[e.seg]) { ctx.sub('pick a company'); ch.set({ series: [] }, true); return; }
        JXC.px(e.s).then(p => {
          if (my !== token) return;
          const lastDay = p.t[p.t.length - 1], from = lastDay - { y1: 365, y3: 1095, y5: 1830 }[rng];
          const pos = new Map(I.days.map((d, i) => [d, i])), grp = I.series[e.seg], all = I.series.all;
          const rows = []; for (let i = 0; i < p.t.length; i++) { if (p.t[i] < from) continue; const k = pos.get(p.t[i]); if (k == null || !isNum(grp[k])) continue; rows.push([p.t[i], p.c[i], grp[k], all[k]]); }
          if (rows.length < MIN) { ch.set({ series: [] }, true); ctx.sub(e.n + ' · not enough data'); return; }
          const b = rows[0], idx = rows.map(r => [ms(r[0]), r[1] / b[1] * 100, r[2] / b[2] * 100, r[3] / b[3] * 100]);
          const ratio = idx.map(r => [r[0], Math.round(r[1] / r[2] * 1000) / 10]);
          const r1 = x => Math.round(x * 10) / 10;
          ch.set(E.base({ legend: E.legend(), axisPointer: { link: [{ xAxisIndex: 'all' }] },
            grid: [{ left: 50, right: 18, top: 44, height: '46%' }, { left: 50, right: 18, top: '72%', bottom: 26 }], tooltip: dayTip(v => fmt.n(v, 1)),
            xAxis: [E.time({ gridIndex: 0, axisLabel: { show: false } }), E.time({ gridIndex: 1 })],
            yAxis: [E.val({ gridIndex: 0, scale: true, axisLabel: { showMinLabel: false } }), E.val({ gridIndex: 1, scale: true, splitNumber: 2, name: 'Against group', nameTextStyle: { color: C.ink_3, fontSize: 11.5, align: 'left' } })],
            series: [E.line(e.n, idx.map(r => [r[0], r1(r[1])]), C.gold), E.line(JXC.segName(e.seg, true), idx.map(r => [r[0], r1(r[2])]), JXC.segColor(e.seg)), E.line('All jewellery shares', idx.map(r => [r[0], r1(r[3])]), C.ink_3, { lineStyle: { type: [6, 4], width: 1.5 } }),
              E.line('Company ÷ group', ratio, C.ink_2, { xAxisIndex: 1, yAxisIndex: 1, markLine: E.ref(100, 'level') })] }), true);
          const lr = ratio[ratio.length - 1][1];
          ctx.sub(`${e.n} ${lr >= 100 ? 'ahead of' : 'behind'} ${JXC.segName(e.seg, true)} by ${fmt.n(Math.abs(lr - 100), 1)}% over the range`);
          last = { cols: [{ t: 'Date', l: 1 }, { t: e.n, f: v => fmt.n(v, 1) }, { t: 'Group', f: v => fmt.n(v, 1) }, { t: 'Company ÷ group', f: v => fmt.n(v, 1) }], sort: 0, rows: idx.filter((_, i) => i % 5 === 0).map((r, i) => [{ v: r[0], t: CC.dayLabel(r[0] / 864e5, true) }, r[1], r[2], ratio[i * 5][1]]) };
          ctx.tableChanged();
        }).catch(() => { if (my === token) { ctx.sub('no price history for ' + e.n); ch.set({ series: [] }, true); } });
      }
      load();
      ctx.on((s, k) => { if (k.includes('symbol')) load(); });
      footSrc(ctx, 'The company line is in its own currency; group lines are equal-weighted US-dollar baskets.');
      return { resize: () => ch.resize(), destroy: () => { token++; ch.dispose(); }, table: () => last };
    },
  });

  /* ---------- FXE: currency effect ---------- */
  JXC.define({
    id: 'fxEffect', code: 'FXE', title: 'Currency effect on returns', keys: 'currency effect fx local usd dollar return translation', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let win = store.get('fxe.win', 'y1'), last = null;
      const el = h('div.chart.cc-chart');
      ctx.body.append(h('div.bar-ctl', JXC.seg([['y1', '1Y'], ['y3', '3Y'], ['y5', '5Y']], win, v => { win = v; store.set('fxe.win', v); draw(); ctx.tableChanged(); }, 'Period'), segPick(JXC.state.segment, v => JXC.set({ segment: v })), CC.gap(), CC.how('Share price change in its own currency and in US dollars at ECB daily rates; the gap is the currency effect.')), el);
      const ch = JXC.makeChart(el); CC.clickSelect(ch);
      function draw() {
        const seg = JXC.state.segment;
        const rows = EQ.filter(e => !e.stale && e.ccy !== 'USD' && RISK[e.s] && isNum(RISK[e.s]['loc_' + win]) && isNum(RISK[e.s]['usdc_' + win]) && (seg === 'all' || e.seg === seg))
          .map(e => ({ e, l: RISK[e.s]['loc_' + win], u: RISK[e.s]['usdc_' + win] })).map(x => Object.assign(x, { fx: x.u - x.l })).sort((a, b) => a.fx - b.fx);
        let shown = rows.length > 16 ? [...rows.slice(0, 8), ...rows.slice(-8)] : rows;
        CC.fitBars(el, shown.length * 1.25, ch);
        if (!shown.length) { ch.set({ series: [] }, true); ctx.sub('not enough data'); return; }
        ch.set(E.base({ legend: E.legend(), grid: { left: 8, right: 30, top: 30, bottom: 8, containLabel: true },
          tooltip: E.tip({ axisPointer: { type: 'shadow' }, formatter: ps => { const x = shown[ps[0].dataIndex]; return E.tt(x.e.n, [{ color: C.s1, name: 'In ' + x.e.ccy, value: fmt.pct(x.l) }, { color: C.s3, name: 'In US dollars', value: fmt.pct(x.u) }, { name: 'Currency effect', value: fmt.pct(x.fx) + ' points' }]); } }),
          xAxis: E.val({ axisLabel: { formatter: v => v + '%' } }), yAxis: E.cat(shown.map(x => CC.short(x.e.n, 22)), { inverse: true, axisLabel: { interval: 0, color: C.ink_2 } }),
          series: [E.hbar('Own currency', shown.map(x => ({ value: x.l, e: x.e })), C.s1, { barMaxWidth: 7 }), E.hbar('US dollars', shown.map(x => ({ value: x.u, e: x.e })), C.s3, { barMaxWidth: 7 })] }), true);
        ctx.sub(`${rows.length} companies listed outside the US` + (rows.length > 16 ? ' · the 8 most helped and 8 most hurt (all in the table)' : '') + ', sorted by currency effect');
        last = { cols: [{ t: 'Company', l: 1 }, { t: 'Currency', l: 1 }, { t: 'Own currency', f: v => fmt.pct(v) }, { t: 'US dollars', f: v => fmt.pct(v) }, { t: 'Currency effect, points', f: v => fmt.pct(v) }], sort: 4, rows: rows.map(x => Object.assign([x.e.n, x.e.ccy, x.l, x.u, x.fx], { onclick: () => JXC.set({ symbol: x.e.s }) })) };
      }
      try { draw(); } catch (e) { fail(ctx, el, e); }
      ctx.on((s, k) => { if (k.includes('segment')) { draw(); ctx.tableChanged(); } });
      ctx.foot(h('span', 'Hong Kong and Gulf currencies are pegged to the dollar, so their effect is near zero. Sources: '), CC.src.yahoo(), h('span', ', '), CC.src.ecb());
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => last };
    },
  });

  /* ---------- EVS: event study ---------- */
  JXC.define({
    id: 'eventStudy', code: 'EVS', title: 'Price around deals and news', keys: 'event study deals announcements results reaction', w: 6, h: 8, minW: 4, minH: 6,
    render(ctx) {
      let token = 0, last = null;
      const el = h('div.chart.cc-chart'), list = h('div', { style: { flex: 'none', borderTop: '1px solid ' + C.line } });
      ctx.body.append(h('div.bar-ctl', CC.how('Researched events matched to the company by name. Move: close 1, 5 and 20 trading days after the event day against the close before it.')), el, list);
      const ch = JXC.makeChart(el);
      const withEvents = () => EQ.filter(e => CC.eventsFor(e).length).map(e => [e, CC.eventsFor(e).length]).sort((a, b) => b[1] - a[1]);
      function load() {
        const my = ++token, e = JXC.sym(JXC.state.symbol); clear(list);
        if (!e || e.kind !== 'eq') { ctx.sub('pick a company'); return; }
        const ev = CC.eventsFor(e);
        JXC.px(e.s).then(p => {
          if (my !== token) return;
          const t0 = p.t[0], inRange = ev.filter(x => Date.parse(x.date) / 864e5 >= t0);
          const idxOf = d => { let i = p.t.findIndex(x => x >= d); return i; };
          const rows = inRange.map(x => { const d = Math.floor(Date.parse(x.date.slice(0, 10)) / 864e5), i = idxOf(d); if (i < 1) return null; const base = p.c[i - 1], mv = k => (p.c[i + k - 1] && base ? (p.c[i + k - 1] / base - 1) * 100 : null); return { x, d, i, m1: mv(1), m5: mv(5), m20: mv(20) }; }).filter(Boolean).sort((a, b) => b.d - a.d);
          const pts = p.t.map((d, i) => [ms(d), p.c[i]]);
          ch.set(E.base({ grid: { top: 16, left: 52, right: 16, bottom: 26 }, tooltip: E.tip({ formatter: ps => { ps = [].concat(ps); const pp = ps.find(z => z.seriesType === 'line') || ps[0]; if (!pp) return ''; const d = Math.round(pp.value[0] / 864e5); const hit = rows.filter(r => Math.abs(r.d - d) <= 1); return E.tt(CC.dayLabel(d, true), [{ color: C.gold, name: 'Close', value: fmt.px(pp.value[1]) }, ...hit.map(r => ({ name: r.x.type, value: CC.short(r.x.title, 60) }))]); } }),
            xAxis: E.time(), yAxis: E.val({ scale: true, axisLabel: { formatter: v => fmt.px(v) } }),
            series: [E.line(e.n, pts, C.gold, { markLine: rows.length ? { silent: true, symbol: 'none', lineStyle: { color: C.ink_3, width: 1, type: [4, 4] }, label: { show: false }, data: rows.map(r => ({ xAxis: ms(r.d) })) } : undefined }),
              { type: 'scatter', name: 'Events', data: rows.map(r => [ms(p.t[r.i]), p.c[r.i]]), symbolSize: 9, itemStyle: { color: C.ink_1, borderColor: C.bg_1, borderWidth: 2 }, z: 6 }] }), true);
          if (!rows.length) {
            const alt = withEvents().slice(0, 8);
            list.append(JXC.empty('No matched events for ' + e.n, alt.length ? 'Companies with matched events: ' + alt.map(a => a[0].n + ' (' + a[1] + ')').join(', ') + '.' : 'No researched events match a listed company yet.', alt.length ? { label: 'Show ' + alt[0][0].n, run: () => JXC.set({ symbol: alt[0][0].s }) } : null));
            ctx.sub(e.n + ' · no matched events'); last = null; return;
          }
          const av = k => CC.mean(rows.map(r => r[k]));
          const tbl = { cols: [{ t: 'Date', l: 1 }, { t: 'Type', l: 1 }, { t: 'Event', l: 1, wrap: 1 }, { t: '1 day', f: v => fmt.pct(v) }, { t: '5 days', f: v => fmt.pct(v) }, { t: '20 days', f: v => fmt.pct(v) }], sort: 0, rows: [...rows.map(r => [{ v: r.d, t: CC.dayLabel(r.d, true) }, r.x.type, r.x.title, r.m1, r.m5, r.m20]), [{ v: -1, t: 'Average' }, '', `${rows.length} events`, av('m1'), av('m5'), av('m20')]] };
          list.append(JXC.tableView(tbl.cols, tbl.rows, { sort: 0 }));
          ctx.sub(`${e.n} · ${rows.length} events · average move after 5 days ${fmt.pct(av('m5'))}`);
          last = tbl; ctx.tableChanged();
        }).catch(() => { if (my === token) ctx.sub('no price history for ' + e.n); });
      }
      load();
      ctx.on((s, k) => { if (k.includes('symbol')) load(); });
      ctx.foot(h('span', 'Few events per company, and other news on the same days, so read the averages as anecdotes, not proof. Prices: '), CC.src.yahoo(), h('span', '. Events: the research ledger, each with its source in the Deals card.'));
      return { resize: () => ch.resize(), destroy: () => { token++; ch.dispose(); }, table: () => last };
    },
  });

  /* ---------- BRD: market breadth (lives in Markets) ---------- */
  JXC.define({
    id: 'breadth', code: 'BRD', title: 'How many shares are rising', keys: 'breadth advancers decliners 200 day new highs lows', w: 6, h: 9, minW: 4, minH: 6,
    render(ctx) {
      const B = F.breadth;
      if (!B || !B.days || !B.days.length) { ctx.body.append(JXC.empty('No breadth figures yet', 'They appear after the daily refresh.')); return {}; }
      let rng = store.get('brd.rng', 'y1'), last = null;
      const el = h('div.chart.cc-chart');
      ctx.body.append(h('div.bar-ctl', JXC.seg([['m3', '3M'], ['y1', '1Y'], ['y3', '3Y']], rng, v => { rng = v; store.set('brd.rng', v); draw(); ctx.tableChanged(); }, 'Range'), CC.gap(), CC.how('Across every listed company with prices, in its own currency.')), el);
      const ch = JXC.makeChart(el);
      function draw() {
        const n = B.days.length, i0 = Math.max(0, n - { m3: 63, y1: 252, y3: 1e6 }[rng]);
        const t = B.days.slice(i0).map(ms), sl = a => a.slice(i0);
        const net = sl(B.adv).map((a, i) => { const k = B.n[i0 + i]; return k ? Math.round((a - B.dec[i0 + i]) / k * 1000) / 10 : null; });
        const g = (top, hgt) => ({ left: 46, right: 16, top, height: hgt });
        ch.set(E.base({ axisPointer: { link: [{ xAxisIndex: 'all' }] }, legend: E.legend({ data: ['Above 200-day average', 'Net rising', 'New 52-week highs', 'New 52-week lows'] }),
          grid: [g('9%', '24%'), g('40%', '22%'), g('69%', '22%')], tooltip: dayTip((v, p) => (p.seriesIndex <= 1 ? fmt.n(v, 1) + '%' : fmt.n(Math.abs(v)))),
          xAxis: [0, 1, 2].map(k => E.time({ gridIndex: k, axisLabel: { show: k === 2 } })),
          yAxis: [E.val({ gridIndex: 0, min: 0, max: 100, splitNumber: 2, axisLabel: { formatter: v => v + '%' } }), E.val({ gridIndex: 1, splitNumber: 2, axisLabel: { formatter: v => v + '%' } }), E.val({ gridIndex: 2, splitNumber: 2, axisLabel: { formatter: v => Math.abs(v) } })],
          series: [E.line('Above 200-day average', t.map((x, i) => [x, sl(B.above)[i]]), C.gold, { markLine: E.ref(50, 'half') }),
            E.bar('Net rising', t.map((x, i) => ({ value: [x, net[i]], itemStyle: { color: net[i] >= 0 ? C.up_fill : C.down_fill, borderRadius: 0 } })), C.mute, { xAxisIndex: 1, yAxisIndex: 1, barMaxWidth: 4 }),
            E.bar('New 52-week highs', t.map((x, i) => [x, sl(B.hi)[i]]), C.up_fill, { xAxisIndex: 2, yAxisIndex: 2, barMaxWidth: 4, itemStyle: { borderRadius: 0 } }),
            E.bar('New 52-week lows', t.map((x, i) => [x, -sl(B.lo)[i]]), C.down_fill, { xAxisIndex: 2, yAxisIndex: 2, barMaxWidth: 4, itemStyle: { borderRadius: 0 } })] }), true);
        const la = B.above[n - 1];
        ctx.sub(`${fmt.share(la, 0)} of companies are above their 200-day average · top: share above; middle: risers minus fallers as a share of all; bottom: new highs up, new lows down`);
        last = { cols: [{ t: 'Date', l: 1 }, { t: 'Above 200-day', f: v => fmt.share(v) }, { t: 'Rising' }, { t: 'Falling' }, { t: 'New highs' }, { t: 'New lows' }, { t: 'Companies' }], sort: 0, rows: B.days.slice(i0).map((d, i) => [{ v: d, t: CC.dayLabel(d, true) }, B.above[i0 + i], B.adv[i0 + i], B.dec[i0 + i], B.hi[i0 + i], B.lo[i0 + i], B.n[i0 + i]]) };
      }
      try { draw(); } catch (e) { fail(ctx, el, e); }
      footSrc(ctx, 'Markets close at different times, so the latest day can show fewer companies.');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => last };
    },
  });

  /* ---------- TEC: momentum and technicals table (lives in Markets) ---------- */
  JXC.define({
    id: 'technicals', code: 'TEC', title: 'Momentum and trend', keys: 'momentum technicals rsi moving average 52 week high volume', w: 12, h: 8, minW: 5, minH: 5,
    render(ctx) {
      const chips = CC.segChips(JXC.state.segment, k => JXC.set({ segment: k }));
      const box = h('div', { style: { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' } });
      ctx.body.append(h('div.bar-ctl', chips, CC.gap(), CC.how('Own currency. RSI: 14-day relative strength, above 70 stretched, below 30 washed out. Momentum score: average rank of 3, 6 and 12-month returns, 100 = strongest.')), box);
      const cols = () => [{ t: 'Company', l: 1 }, { t: 'Group', l: 1 }, { t: 'vs 50-day average', f: v => fmt.pct(v) }, { t: 'vs 200-day average', f: v => fmt.pct(v) }, { t: 'From 52-week high', f: v => fmt.pct(v) }, { t: 'RSI' }, { t: '3 months', f: v => fmt.pct(v) }, { t: '6 months', f: v => fmt.pct(v) }, { t: '12 months', f: v => fmt.pct(v) }, { t: 'Momentum score' }, { t: 'Volume vs usual' }];
      const rowsOf = () => EQ.filter(e => RISK[e.s] && !e.stale && (JXC.state.segment === 'all' || e.seg === JXC.state.segment)).map(e => { const r = RISK[e.s];
        return Object.assign([{ v: e.n, el: h('span', h('span.swatch', { style: { background: JXC.segColor(e.seg) } }), ' ' + e.n) }, JXC.segName(e.seg, true), r.vsMa50, r.vsMa200, r.offHigh,
          { v: r.rsi, t: r.rsi == null ? '–' : String(r.rsi) + (r.rsi >= 70 ? ' stretched' : r.rsi <= 30 ? ' washed out' : '') },
          r.m3, r.m6, r.m12, { v: r.mom, el: CC.cellBar(r.mom, 100, r.mom == null ? '–' : String(r.mom), C.gold) },
          { v: r.volRatio, el: r.volRatio == null ? '–' : h('span', { title: 'Average shares traded over the last 5 days against the 3 months before' }, fmt.x(r.volRatio, 1), r.volRatio >= 2 ? h('span.tag', { style: { marginLeft: '6px', color: C.warn } }, 'unusual') : null) }],
        { onclick: () => JXC.set({ symbol: e.s }), sel: e.s === JXC.state.symbol }); });
      function draw() { clear(box).append(JXC.tableView(cols(), rowsOf(), { sort: 9 })); ctx.sub(`${rowsOf().length} companies · click a header to sort, a row to select`); }
      draw();
      ctx.on((s, k) => { if (k.includes('segment')) { chips.paint(s.segment); draw(); } });
      footSrc(ctx, 'Unusual: at least twice the usual daily volume.');
      return { table: () => ({ cols: cols(), rows: rowsOf(), sort: 9 }) };
    },
  });

  /* ---------- workspace ---------- */
  JXC.addWorkspace({ id: 'risk', name: 'Risk and returns', icon: 'pulse', filters: [],
    desc: 'How risky the shares are, what moves them (gold, markets, currencies), and how lab-grown and natural compare.',
    layout: [['riskReturn', 0, 0, 7, 12], ['goldBeta', 7, 0, 5, 12], ['corrMatrix', 0, 12, 7, 11], ['lgdVsNat', 7, 12, 5, 11], ['drawdown', 0, 23, 6, 10], ['rollCorr', 6, 23, 6, 10],
      ['monthCal', 0, 33, 6, 10], ['returnDist', 6, 33, 6, 10], ['relStrength', 0, 43, 6, 9], ['eventStudy', 6, 43, 6, 10], ['fxEffect', 0, 53, 12, 10]] }, 'deals');
})();
