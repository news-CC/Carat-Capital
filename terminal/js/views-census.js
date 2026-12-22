/* US imports by ten-digit tariff line (US Census Bureau): the one customs source that records stone size.
   Natural polished is split at half a carat; lab-grown polished is counted in stones. Needs the collector's census step. */
(function () {
  'use strict';
  const { h, clear, fmt, C, E, store, isNum } = JXC;
  const D = JXC.data.census || null;
  const SMALL = '7102390010', LARGE = '7102390050', LGD = '7104911000';
  const light = c => JXC.mix(c, C.bg_1, 0.55);
  const sum = (a, i0, i1) => { let s = 0; for (let i = i0; i < i1; i++) s += a[i] || 0; return s; };
  const div = (a, b) => (isNum(a) && isNum(b) && b > 0 ? a / b : null);

  JXC.define({
    id: 'usSizes', code: 'USZ', title: 'US imports by stone size', w: 12, h: 9, minW: 4, minH: 6,
    keys: 'us united states imports stone size half carat 0.5 small large melee lab-grown stones pieces duty tariff paid india israel belgium census tariff line hts',
    render(ctx) {
      if (!D || !D.months || !D.world || !D.world[SMALL]) {
        ctx.body.append(JXC.empty('No US size data yet', 'This card needs a free US Census key saved in collector/config/census-key.txt, then a data refresh.'));
        ctx.foot('Source when available: US Census Bureau, imports by ten-digit tariff line.');
        return { table: () => null };
      }
      const end = D.months.indexOf(D.last) + 1, months = D.months.slice(0, end), n = months.length;
      const name = id => (id === 'ALL' ? 'All countries' : (D.names && D.names[id]) || JXC.cname(id));
      const ser = (code, who) => (who === 'ALL' ? D.world[code] : (D.by[code] || {})[who]) || null;
      const sups = codes => { const ids = []; for (const c of codes) for (const id of Object.keys(D.by[c] || {})) if (!ids.includes(id)) ids.push(id); return ids; };
      let view = store.get('usz.view', 'bands'), meas = store.get('usz.meas', 'v'), who = store.get('usz.who', 'ALL'), lastTable = null;
      if (!['bands', 'sup', 'lgd', 'duty'].includes(view)) view = 'bands';

      const ctl = h('div.bar-ctl'), head = h('div.headline'), el = h('div.chart');
      ctx.body.append(ctl, head, el);
      const ch = JXC.makeChart(el);
      const redo = () => { draw(); ctx.tableChanged(); };
      const mLab = months.map(fmt.monthShort);
      const big = (v, cap, sw) => h('span', sw ? h('span.swatch', { style: { background: sw } }) : null, h('span.big', v), h('span.cap', ' ' + cap));
      const cut = a => (a ? a.slice(0, end) : months.map(() => null));
      const last12 = `12 months to ${fmt.month(D.last)}`;

      function controls() {
        clear(ctl).append(JXC.seg([['bands', 'Size bands'], ['sup', 'By supplier'], ['lgd', 'Lab-grown stones'], ['duty', 'Duty paid']], view, v => { view = v; store.set('usz.view', v); controls(); redo(); }, 'What to show'));
        if (view === 'bands') ctl.append(JXC.seg([['v', 'Value'], ['q', 'Carats'], ['p', 'US$ a carat']], meas === 's' ? 'v' : meas, v => { meas = v; store.set('usz.meas', v); redo(); }, 'Measure'));
        if (view === 'sup') ctl.append(JXC.seg([['q', 'By carats'], ['v', 'By value']], meas === 'q' ? 'q' : 'v', v => { meas = v; store.set('usz.meas', v); redo(); }, 'Measure'));
        if (view === 'lgd') ctl.append(JXC.seg([['v', 'Value'], ['q', 'Stones'], ['p', 'US$ a stone']], meas, v => { meas = v; store.set('usz.meas', v); redo(); }, 'Measure'));
        if (view !== 'sup') {
          const ids = view === 'lgd' ? sups([LGD]) : view === 'duty' ? sups([LARGE, LGD]) : sups([LARGE, SMALL]);
          if (who !== 'ALL' && !ids.includes(who)) who = 'ALL';
          ctl.append(h('span.lab', 'From'), JXC.select([['ALL', 'All countries'], ...ids.map(i => [i, name(i)])], who, v => { who = v; store.set('usz.who', v); redo(); }, 'Supplying country'));
        }
      }

      function bands() {
        const S = ser(SMALL, who), L = ser(LARGE, who), m = meas === 'q' || meas === 'p' ? meas : 'v';
        const sv = cut(S && S.v), sq = cut(S && S.q), lv = cut(L && L.v), lq = cut(L && L.q);
        const a0 = Math.max(0, n - 12), tv = sum(sv, a0, n) + sum(lv, a0, n), tq = sum(sq, a0, n) + sum(lq, a0, n);
        ctx.sub(`natural polished diamonds from ${name(who).toLowerCase() === 'all countries' ? 'all countries' : name(who)} · split at half a carat · monthly`);
        if (tq > 0) head.append(big(fmt.share(sum(sq, a0, n) / tq * 100, 0), 'of the carats', light(C.s2)), big(fmt.share(div(sum(sv, a0, n), tv) * 100, 0), `of the value were stones of 0.5 carat or less, ${last12}`));
        const ps = div(sum(sv, a0, n), sum(sq, a0, n)), pl = div(sum(lv, a0, n), sum(lq, a0, n));
        if (ps && pl) head.append(h('span.cap', `$${fmt.n(ps, 0)} a carat for the small stones, $${fmt.n(pl, 0)} for the larger ones`));
        const nameS = '0.5 carat or less', nameL = 'Over 0.5 carat';
        if (m === 'p') {
          const A = sq.map((q, i) => { const v = div(sv[i], q); return v == null ? null : Math.round(v); }), B = lq.map((q, i) => { const v = div(lv[i], q); return v == null ? null : Math.round(v); });
          ch.set(E.base({ legend: E.legend(), grid: { top: 34, right: 22 },
            tooltip: E.axisTip(v => '$' + fmt.n(v, 0) + ' a carat'),
            xAxis: E.cat(mLab, { boundaryGap: false }), yAxis: E.val({ type: 'log', logBase: 10, axisLabel: { formatter: v => '$' + fmt.compact(v) } }),
            series: [E.line(nameL, B, C.s2, { connectNulls: false }), E.line(nameS, A, C.s2, { connectNulls: false, lineStyle: { type: [6, 4] } })] }), true);
          lastTable = { cols: [{ t: 'Month', l: 1 }, { t: '0.5 ct or less, US$ a carat', f: v => fmt.n(v, 0) }, { t: 'Over 0.5 ct, US$ a carat', f: v => fmt.n(v, 0) }], sort: 0, rows: months.map((mo, i) => [{ v: mo, t: fmt.month(mo) }, A[i], B[i]]) };
        } else {
          const A = m === 'v' ? sv : sq, B = m === 'v' ? lv : lq, f = m === 'v' ? fmt.usd : v => fmt.compact(v) + ' ct';
          ch.set(E.base({ legend: E.legend(), grid: { top: 34, right: 22 },
            tooltip: E.tip({ formatter: p => { p = [].concat(p); const i = p[0].dataIndex, t = (A[i] || 0) + (B[i] || 0); return E.tt(fmt.month(months[i]), [{ color: C.s2, name: nameL, value: f(B[i]) }, { color: light(C.s2), name: nameS, value: f(A[i]) }], t > 0 ? `small stones: ${fmt.share(A[i] / t * 100, 0)} of the ${m === 'v' ? 'value' : 'carats'}` : ''); } }),
            xAxis: E.cat(mLab), yAxis: E.val({ axisLabel: { formatter: f } }),
            series: [E.bar(nameL, B, C.s2, { stack: 'a', barMaxWidth: 14, itemStyle: { borderRadius: 0, borderColor: C.bg_1, borderWidth: 1 } }), E.bar(nameS, A, light(C.s2), { stack: 'a', barMaxWidth: 14, itemStyle: { borderRadius: [3, 3, 0, 0], borderColor: C.bg_1, borderWidth: 1 } })] }), true);
          lastTable = { cols: [{ t: 'Month', l: 1 }, { t: '0.5 ct or less, US$', f: v => fmt.usd(v) }, { t: '0.5 ct or less, carats', f: v => fmt.compact(v) }, { t: 'Over 0.5 ct, US$', f: v => fmt.usd(v) }, { t: 'Over 0.5 ct, carats', f: v => fmt.compact(v) }], sort: 0, rows: months.map((mo, i) => [{ v: mo, t: fmt.month(mo) }, sv[i], sq[i], lv[i], lq[i]]) };
        }
      }

      function suppliers() {
        const k = meas === 'q' ? 'q' : 'v', a0 = Math.max(0, n - 12);
        const rows = sups([LARGE, SMALL]).map(id => { const S = ser(SMALL, id), L = ser(LARGE, id); const s = S ? sum(S[k], a0, n) : 0, l = L ? sum(L[k], a0, n) : 0, val = (S ? sum(S.v, a0, n) : 0) + (L ? sum(L.v, a0, n) : 0);
          return { id, s, l, val, share: s + l > 0 ? s / (s + l) * 100 : null, ps: S ? div(sum(S.v, a0, n), sum(S.q, a0, n)) : null, pl: L ? div(sum(L.v, a0, n), sum(L.q, a0, n)) : null }; })
          .filter(r => r.val > 0 && r.share != null).sort((a, b) => b.val - a.val).slice(0, 12);
        ctx.sub(`natural polished · share of each supplier's ${k === 'q' ? 'carats' : 'value'} that is stones of 0.5 carat or less · ${last12}`);
        const top = rows.find(r => r.id === 'IND') || rows[0];
        if (top) head.append(big(fmt.share(top.share, 0), `of ${name(top.id)}'s ${k === 'q' ? 'carats' : 'value'} to the US were stones of 0.5 carat or less`, light(C.s2)));
        const most = rows.slice().sort((a, b) => b.share - a.share)[0];
        if (most && top && most.id !== top.id) head.append(h('span.cap', `highest: ${name(most.id)}, ${fmt.share(most.share, 0)}`));
        const rv = rows.slice().reverse();
        ch.set(E.base({ legend: E.legend(), grid: { top: 34, right: 30, left: 10 },
          tooltip: E.tip({ axisPointer: { type: 'shadow' }, formatter: p => { p = [].concat(p); const r = rv[p[0].dataIndex]; return E.tt(name(r.id), [{ color: light(C.s2), name: '0.5 carat or less', value: fmt.share(r.share, 1) }, { color: C.s2, name: 'Over 0.5 carat', value: fmt.share(100 - r.share, 1) }], `${fmt.usd(r.val)} in all` + (r.ps ? ` · small $${fmt.n(r.ps, 0)} a carat` : '') + (r.pl ? ` · larger $${fmt.n(r.pl, 0)}` : '')); } }),
          xAxis: E.val({ max: 100, axisLabel: { formatter: v => v + '%' } }), yAxis: E.cat(rv.map(r => name(r.id))),
          series: [E.hbar('0.5 carat or less', rv.map(r => Math.round(r.share * 10) / 10), light(C.s2), { stack: 'a', itemStyle: { borderRadius: 0, borderColor: C.bg_1, borderWidth: 1 } }), E.hbar('Over 0.5 carat', rv.map(r => Math.round((100 - r.share) * 10) / 10), C.s2, { stack: 'a', itemStyle: { borderRadius: [0, 4, 4, 0], borderColor: C.bg_1, borderWidth: 1 } })] }), true);
        lastTable = { cols: [{ t: 'Supplier', l: 1 }, { t: 'All polished, US$', f: v => fmt.usd(v) }, { t: `0.5 ct or less, share of ${k === 'q' ? 'carats' : 'value'}`, f: v => fmt.share(v, 1) }, { t: 'Small, US$ a carat', f: v => fmt.n(v, 0) }, { t: 'Larger, US$ a carat', f: v => fmt.n(v, 0) }], sort: 1, rows: rows.map(r => [name(r.id), r.val, r.share, r.ps, r.pl]) };
      }

      function labgrown() {
        const S = ser(LGD, who), v = cut(S && S.v), q = cut(S && S.q), a0 = Math.max(0, n - 12), p0 = Math.max(0, n - 24);
        const m = meas === 'q' || meas === 'p' ? meas : 'v';
        ctx.sub(`lab-grown polished diamonds from ${who === 'ALL' ? 'all countries' : name(who)} · counted in stones, not carats · monthly`);
        const tv = sum(v, a0, n), tq = sum(q, a0, n), pv = sum(v, p0, a0), pq = sum(q, p0, a0);
        head.append(big(fmt.compact(tq), `stones worth ${fmt.usd(tv)}, ${last12}`, C.s1));
        if (tq > 0) head.append(big('$' + fmt.n(tv / tq, 2), 'a stone' + (pq > 0 && a0 - p0 === 12 ? `, against $${fmt.n(pv / pq, 2)} in the 12 months before` : '')));
        const P = q.map((x, i) => { const r = div(v[i], x); return r == null ? null : Math.round(r * 100) / 100; });
        const data = m === 'v' ? v : m === 'q' ? q : P, f = m === 'v' ? fmt.usd : m === 'q' ? (x => fmt.compact(x) + ' stones') : (x => '$' + fmt.n(x, 2) + ' a stone');
        const nm = m === 'v' ? 'Lab-grown polished, US$' : m === 'q' ? 'Lab-grown polished, stones' : 'Lab-grown polished, US$ a stone';
        ch.set(E.base({ grid: { top: 16, right: 22 }, tooltip: E.axisTip(f),
          xAxis: E.cat(mLab, m === 'p' ? { boundaryGap: false } : {}), yAxis: E.val({ min: 0, axisLabel: { formatter: x => (m === 'v' ? fmt.usd(x) : m === 'q' ? fmt.compact(x) : '$' + fmt.n(x, 0)) } }),
          series: [m === 'p' ? E.line(nm, data, C.s1, { connectNulls: false }) : E.bar(nm, data, C.s1, { barMaxWidth: 14 })] }), true);
        lastTable = { cols: [{ t: 'Month', l: 1 }, { t: 'US$', f: x => fmt.usd(x) }, { t: 'Stones', f: x => fmt.compact(x) }, { t: 'US$ a stone', f: x => fmt.n(x, 2) }], sort: 0, rows: months.map((mo, i) => [{ v: mo, t: fmt.month(mo) }, v[i], q[i], P[i]]) };
      }

      function duty() {
        const rate = codes => months.map((mo, i) => { let d = 0, c = 0; for (const code of codes) { const S = ser(code, who); if (S) { d += S.d[i] || 0; c += S.c[i] || 0; } } return c > 0 ? Math.round(d / c * 1000) / 10 : null; });
        const N = rate([SMALL, LARGE]), L = rate([LGD]);
        const lastOf = a => { for (let i = a.length - 1; i >= 0; i--) if (a[i] != null) return [a[i], i]; return null; };
        const ln = lastOf(N), ll = lastOf(L);
        ctx.sub(`duty charged as a share of import value · ${who === 'ALL' ? 'all countries' : 'from ' + name(who)} · monthly`);
        if (ln) head.append(big(fmt.share(ln[0], 1), `on natural polished, ${fmt.month(months[ln[1]])}`, C.s2));
        if (ll) head.append(big(fmt.share(ll[0], 1), `on lab-grown polished, ${fmt.month(months[ll[1]])}`, C.s1));
        ch.set(E.base({ legend: E.legend(), grid: { top: 34, right: 22 }, tooltip: E.axisTip(v => fmt.share(v, 1) + ' of value'),
          xAxis: E.cat(mLab, { boundaryGap: false }), yAxis: E.val({ min: 0, axisLabel: { formatter: v => v + '%' } }),
          series: [E.line('Natural polished', N, C.s2, { connectNulls: false }), E.line('Lab-grown polished', L, C.s1, { connectNulls: false })] }), true);
        lastTable = { cols: [{ t: 'Month', l: 1 }, { t: 'Natural polished, duty % of value', f: v => fmt.share(v, 1) }, { t: 'Lab-grown polished, duty % of value', f: v => fmt.share(v, 1) }], sort: 0, rows: months.map((mo, i) => [{ v: mo, t: fmt.month(mo) }, N[i], L[i]]) };
      }

      function draw() {
        clear(head);
        if (ch.chart) ch.chart.clear();
        if (view === 'sup') suppliers(); else if (view === 'lgd') labgrown(); else if (view === 'duty') duty(); else bands();
        const notes = {
          bands: 'The US is the only large importer whose customs codes split polished diamonds by size, and only at half a carat. ',
          sup: 'The country is where the stone was produced or last substantially changed, as declared to US Customs. ',
          lgd: 'US Customs counts lab-grown polished in stones, so no carat weight or size split exists for them. ',
          duty: 'Calculated duty divided by the value of imports for consumption; jumps mark tariff changes. ',
        };
        ctx.foot(notes[view] + 'Customs value, general imports. Source: ', JXC.srcLink('US Census Bureau, imports by ten-digit tariff line', D.url));
      }
      controls(); draw();
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => lastTable };
    },
  });

  const ws = JXC.workspaces.find(w => w.id === 'lgd');
  if (ws && !ws.layout.some(l => l[0] === 'usSizes')) {
    const y = Math.max(0, ...ws.layout.map(l => l[2] + l[4]));
    ws.layout.push(['usSizes', 0, y, 12, 9]);
  }
})();
