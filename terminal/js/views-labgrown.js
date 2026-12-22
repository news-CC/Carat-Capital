/* Lab-grown workspace: how lab-grown diamonds compare with natural ones in trade, price, production, demand and rules.
   Sources: UN Comtrade (annual and monthly customs figures), Eurostat Comext (monthly EU figures in euros and carats), the research ledger. */
(function () {
  'use strict';
  const { h, clear, fmt, C, E, store, isNum } = JXC, D = JXC.data, X = JXC.X;
  if (!X) return;
  const { LGD, LGDR, NAT, NATR } = X;
  const EU = X.EU;

  /* ---------- where a monthly series can come from: a Comtrade reporter or Eurostat ---------- */
  // key: 'ct:IND' (UN Comtrade, US dollars) or 'eu:EXT' / 'eu:BEL' (Eurostat, euros; trade with non-EU countries).
  function ent(key) {
    const [k, who] = String(key || '').split(':');
    if (k === 'eu' && EU) return { key, eu: true, who, name: X.euName(who), short: who === 'EXT' ? 'EU' : JXC.cname(who), cur: '€', months: EU.months, mon: (code, flow) => { const s = X.euSeries(code, flow, who); return s ? { v: s.v, q: s.q } : null; }, src: () => X.EU_SRC() };
    return { key, eu: false, who, name: JXC.cname(who), short: JXC.cname(who), cur: '$', months: X.months, mon: (code, flow) => { const m = X.mon(code, flow, who); if (!m) return null; const last = X.lastPos(m.v); const cut = a => a.map((x, i) => (i > last ? null : x)); return { v: cut(m.v), q: cut(m.c || m.v.map(() => null)) }; }, src: () => X.SRC() };   // months after the last non-zero value are not reported yet, so they become gaps
  }
  const money = (cur, v, d) => (cur === '€' ? (v < 0 ? '−€' : '€') + fmt.compact(Math.abs(v), d) : fmt.usd(v, d));
  const perCtTxt = (cur, v) => (isNum(v) ? cur + fmt.n(v, v < 100 ? 1 : 0) + ' a carat' : 'not enough carats');
  const ctOk = m => !!m && m.q.filter(x => x >= X.MINCT).length >= 6;
  // Monthly entities that have both products, optionally with carats for both.
  function entities(codeA, codeB, flow, needCt) {
    const out = [];
    for (const iso of X.monIsos(codeA, flow)) { const a = ent('ct:' + iso), ma = a.mon(codeA, flow), mb = a.mon(codeB, flow); if (ma && mb && (!needCt || (ctOk(ma) && ctOk(mb)))) out.push(a.key); }
    if (EU) { for (const who of ['EXT', ...X.euMembers()]) { const e = ent('eu:' + who), ma = e.mon(codeA, flow), mb = e.mon(codeB, flow); if (ma && mb && (!needCt || (ctOk(ma) && ctOk(mb)))) out.push(e.key); } }
    return out;
  }
  const entOpts = keys => keys.map(k => { const e = ent(k); return [k, e.eu ? (e.who === 'EXT' ? 'EU, all members (Eurostat)' : e.short + ' (Eurostat)') : e.short + ' (UN Comtrade)']; });
  // Three-month sums smooth out single shipments; each point is the three months to that month.
  const roll3 = m => ({ v: X.roll(m.v, 3), q: X.roll(m.q.map(x => (isNum(x) ? x : null)), 3) });
  const ppc = (m, min) => m.v.map((v, i) => X.perCt(v, m.q[i], min || 3 * X.MINCT));
  const cut = (months, arrs) => { let a = 0, b = months.length; while (a < b && arrs.every(x => !isNum(x[a]))) a++; while (b > a && arrs.every(x => !isNum(x[b - 1]))) b--; return [a, b]; };

  /* ======================================================================
     LGS: how much of the diamond trade is lab-grown, by value and by carats
     ====================================================================== */
  JXC.define({
    id: 'lgdShare', code: 'LGS', title: 'Lab-grown share of trade', keys: 'how much of the diamond trade is lab-grown lab grown share penetration value carats polished natural percentage', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let step = store.get('lgs.step', 'y'), where = store.get('lgs.where', 'WLD'), lastTable = null;
      const whereBox = h('span'), head = h('div.headline');
      ctx.body.append(X.ctl(JXC.seg([['y', 'By year'], ['m', 'By month']], step, v => { step = v; store.set('lgs.step', v); draw(); ctx.tableChanged(); }, 'Time step'), h('span.lab', 'Where'), whereBox), head);
      const cb = X.chartBox(ctx);
      function yearOpts(flow) {
        const isos = new Set(); for (const y of X.years(LGD)) { const a = X.tot(LGD, y, flow), b = X.tot(NAT, y, flow); if (!a || !b) continue; const nb = new Set(b.top.map(r => r[0])); a.top.slice(0, 25).forEach(r => { if (nb.has(r[0])) isos.add(r[0]); }); }
        const lst = [['WLD', 'World (all reporting countries)']];
        if (EU) lst.push(['eu:EXT', 'EU, all members (Eurostat)']);
        [...isos].sort((p, q) => ((X.row(LGD, X.years(LGD).slice(-1)[0], flow, q) || [0, 0])[1]) - ((X.row(LGD, X.years(LGD).slice(-1)[0], flow, p) || [0, 0])[1])).forEach(i => lst.push(['ct:' + i, JXC.cname(i)]));
        if (EU) X.euMembers().forEach(w => lst.push(['eu:' + w, JXC.cname(w) + ' (Eurostat)']));
        return lst;
      }
      function yearly(flow) {
        const ys = X.years(LGD);
        if (where === 'WLD') return ys.map(y => { const a = X.tot(LGD, y, flow), b = X.tot(NAT, y, flow); return { p: y, lv: a && a.w, nv: b && b.w, lq: null, nq: null, note: a && b ? `${a.n} and ${b.n} countries reporting` : '' }; });
        const e = ent(where);
        if (e.eu) {
          const ma = e.mon(LGD, flow), mb = e.mon(NAT, flow); if (!ma || !mb) return [];
          const by = {}; e.months.forEach((m, i) => { const y = m.slice(0, 4); const o = by[y] = by[y] || { lv: 0, nv: 0, lq: 0, nq: 0, n: 0 }; if (isNum(ma.v[i]) || isNum(mb.v[i])) o.n++; o.lv += ma.v[i] || 0; o.nv += mb.v[i] || 0; o.lq += ma.q[i] || 0; o.nq += mb.q[i] || 0; });
          return Object.entries(by).sort().map(([y, o]) => ({ p: y + (o.n < 12 ? ' (' + o.n + ' mo)' : ''), lv: o.lv, nv: o.nv, lq: o.lq >= X.MINCT ? o.lq : null, nq: o.nq >= X.MINCT ? o.nq : null, note: o.n < 12 ? `${o.n} months so far` : '' }));
        }
        return ys.map(y => { const a = X.row(LGD, y, flow, e.who), b = X.row(NAT, y, flow, e.who); return { p: y, lv: a && a[1], nv: b && b[1], lq: a && a[2] >= X.MINCT ? a[2] : null, nq: b && b[2] >= X.MINCT ? b[2] : null, note: '' }; });
      }
      function monthly(flow) {
        const e = ent(where), ma = e.mon(LGD, flow), mb = e.mon(NAT, flow); if (!ma || !mb) return [];
        const a = roll3(ma), b = roll3(mb);
        return e.months.map((m, i) => ({ p: m, lv: a.v[i], nv: b.v[i], lq: a.q[i] >= 3 * X.MINCT ? a.q[i] : null, nq: b.q[i] >= 3 * X.MINCT ? b.q[i] : null }));
      }
      function draw() {
        const s = JXC.state, flow = s.flow;
        let opts = step === 'y' ? yearOpts(flow) : entOpts(entities(LGD, NAT, flow, false));
        if (s.country && opts.some(o => o[0] === 'ct:' + s.country)) where = 'ct:' + s.country;
        if (!opts.some(o => o[0] === where)) where = opts.some(o => o[0] === 'ct:IND') ? 'ct:IND' : (opts[0] || [null])[0];
        clear(whereBox).append(JXC.select(opts, where, v => { where = v; store.set('lgs.where', v); draw(); ctx.tableChanged(); }, 'Where'));
        const rows = (step === 'y' ? yearly(flow) : monthly(flow)).map(r => Object.assign(r, { vs: X.share(r.lv, r.nv), qs: r.lq != null && r.nq != null ? X.share(r.lq, r.nq) : null }));
        const e = where === 'WLD' ? { name: 'World', cur: '$', src: X.SRC } : ent(where);
        ctx.sub(`lab-grown polished as a share of all polished diamonds · ${X.flowWord(flow)} · ${e.name}`);
        clear(head);
        const [a, b] = cut(rows.map(r => r.p), [rows.map(r => r.vs), rows.map(r => r.qs)]);
        const R = rows.slice(a, b);
        if (!R.length) { cb.empty('Not enough data', 'This place does not report both lab-grown and natural polished diamonds for this direction.'); lastTable = null; return; }
        const li = X.lastIdx(R.map(r => r.vs)), lq = X.lastIdx(R.map(r => r.qs));
        if (li >= 0) head.append(h('span', h('span.swatch', { style: { background: C.s1 } }), h('span.big', fmt.share(R[li].vs)), h('span.cap', ` of the money, ${step === 'm' ? 'three months to ' + fmt.month(R[li].p) : R[li].p}`)));
        if (lq >= 0) head.append(h('span', h('span.big', fmt.share(R[lq].qs)), h('span.cap', ` of the carats, ${step === 'm' ? 'three months to ' + fmt.month(R[lq].p) : R[lq].p}`)));
        if (li >= 0 && lq >= 0 && R[li].vs > 0) head.append(h('span.cap', `lab-grown is ${fmt.n(R[lq].qs / R[li].vs, 1)} times as big in carats as in money: many stones at a low price each`));
        else if (lq < 0) head.append(h('span.cap', where === 'WLD' ? 'Most countries do not report lab-grown carats, so a world carat share cannot be worked out. Pick India, Canada, Singapore or the EU.' : 'No carat figures for both products here.'));
        const lab = R.map(r => (step === 'm' ? X.mShort(r.p) : r.p));
        cb.show(E.base({
          legend: E.legend(), grid: { top: 34, right: 18 },
          tooltip: E.tip({ formatter: ps => { const i = [].concat(ps)[0].dataIndex, r = R[i]; return E.tt(step === 'm' ? 'Three months to ' + fmt.month(r.p) : r.p, [{ color: C.s1, name: 'Share of value', value: fmt.share(r.vs) }, r.qs != null ? { color: C.s1, name: 'Share of carats', value: fmt.share(r.qs) } : null, { name: 'Lab-grown value', value: money(e.cur, r.lv) }, { name: 'Natural value', value: money(e.cur, r.nv) }, r.lq != null ? { name: 'Lab-grown carats', value: fmt.compact(r.lq) } : null, r.nq != null ? { name: 'Natural carats', value: fmt.compact(r.nq) } : null], r.note || ''); } }),
          xAxis: E.cat(lab, { boundaryGap: step === 'y' }), yAxis: E.val({ min: 0, axisLabel: { formatter: X.pctAx } }),
          series: [E.line('Share of value', R.map(r => r.vs), C.s1, { showSymbol: step === 'y', z: 3 }), R.some(r => r.qs != null) ? E.line('Share of carats', R.map(r => r.qs), C.s1, { showSymbol: step === 'y', lineStyle: { type: [6, 4] }, connectNulls: false }) : null].filter(Boolean),
        }));
        lastTable = { cols: [{ t: step === 'm' ? 'Three months to' : 'Year', l: 1 }, { t: 'Share of value', f: v => fmt.share(v) }, { t: 'Share of carats', f: v => fmt.share(v) }, { t: 'Lab-grown value', f: v => money(e.cur, v) }, { t: 'Natural value', f: v => money(e.cur, v) }, { t: 'Lab-grown carats', f: v => fmt.compact(v) }, { t: 'Natural carats', f: v => fmt.compact(v) }], sort: 0, rows: R.map(r => [step === 'm' ? { v: r.p, t: fmt.month(r.p) } : r.p, r.vs, r.qs, r.lv, r.nv, r.lq, r.nq]) };
        ctx.foot(`Share = lab-grown polished (HS 7104.91) ÷ (lab-grown + natural polished, HS 7102.39), as reported by ${where === 'WLD' ? 'every country that filed' : e.name} for ${X.flowWord(flow)}. ${step === 'm' ? 'Each point sums three months. ' : ''}Carat shares need at least ${fmt.n(X.MINCT)} carats on both sides. `, e.src());
      }
      draw();
      ctx.on((s, keys) => { if (keys.includes('flow') || keys.includes('country')) { draw(); ctx.tableChanged(); } });
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     LPC: price per carat, lab-grown against natural; the discount curve; an index; by destination
     ====================================================================== */
  JXC.define({
    id: 'lgdPrice', code: 'LPC', title: 'Price per carat: lab vs natural', keys: 'lab-grown against natural price per carat price per carat discount curve erosion index lab grown natural destination what the us pays', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let view = store.get('lpc.view', 'ratio'), where = store.get('lpc.where', 'ct:IND'), dy = null, lastTable = null;
      const whereBox = h('span'), head = h('div.headline');
      ctx.body.append(X.ctl(JXC.seg([['ppc', 'Per carat'], ['ratio', 'As % of natural'], ['idx', 'Index'], ['dest', 'By destination']], view, v => { view = v; store.set('lpc.view', v); draw(); ctx.tableChanged(); }, 'View'), whereBox), head);
      const cb = X.chartBox(ctx);
      function destRows() {
        const ys = Object.keys(T().partners[LGD] || {}).sort(); dy = X.pickYear(ys, JXC.state.year);
        const rep = 'IND', lp = ((((T().partners[LGD] || {})[dy] || {})[rep]) || {}).X, np = ((((T().partners[NAT] || {})[dy] || {})[rep]) || {}).X;
        if (!lp) return [];
        const nm = new Map(((np || {}).top || []).map(r => [r[0], r]));
        return lp.top.filter(r => r[2] >= X.MINCT && r[1] >= 1e6).map(r => { const n = nm.get(r[0]); const pl = r[1] / r[2], pn = n && n[2] >= X.MINCT ? n[1] / n[2] : null; return { iso: r[0], v: r[1], q: r[2], pl, pn, ratio: pn ? pl / pn * 100 : null }; }).sort((a, b) => b.v - a.v).slice(0, 14);
      }
      function draw() {
        const s = JXC.state, flow = s.flow;
        clear(head); clear(whereBox);
        if (view === 'dest') {
          const rows = destRows();
          ctx.sub(`what buyers paid India for lab-grown polished, ${dy || ''} · India’s export records`);
          if (!rows.length) { cb.empty('No destination detail', 'India’s export records by destination are not on file yet.'); lastTable = null; return; }
          const avg = X.sum(rows.map(r => r.v)) / X.sum(rows.map(r => r.q));
          head.append(h('span', h('span.big', '$' + fmt.n(avg, 0)), h('span.cap', ` a carat on average across these ${rows.length} destinations`)));
          const R = rows.slice().sort((a, b) => a.pl - b.pl);
          cb.show(E.base({
            grid: { top: 10, right: 60, left: 8 },
            tooltip: E.tip({ axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,.04)' } }, formatter: ps => { const r = R[[].concat(ps)[0].dataIndex]; return E.tt(JXC.cname(r.iso) + ', ' + dy, [{ color: C.s1, name: 'Lab-grown polished', value: '$' + fmt.n(r.pl, 0) + ' a carat' }, { color: C.s2, name: 'Natural polished, same buyer', value: r.pn ? '$' + fmt.n(r.pn, 0) + ' a carat' : 'not enough carats' }, r.ratio ? { name: 'Lab-grown as % of natural', value: fmt.share(r.ratio) } : null, { name: 'Lab-grown value', value: fmt.usd(r.v) }, { name: 'Lab-grown carats', value: fmt.compact(r.q) }], 'Click to select this country'); } }),
            xAxis: E.val({ axisLabel: { formatter: v => '$' + v } }), yAxis: E.cat(R.map(r => JXC.cname(r.iso)), { axisLabel: { width: 110, overflow: 'truncate' } }),
            series: [E.hbar('Lab-grown polished, US$ a carat', R.map(r => ({ value: Math.round(r.pl * 10) / 10, iso: r.iso })), C.s1, { label: { show: true, position: 'right', color: C.ink_2, fontSize: 12, formatter: p => '$' + fmt.n(p.value, 0) } })],
          }));
          bindClick(cb, p => p.data && p.data.iso);
          lastTable = { cols: [{ t: 'Destination', l: 1 }, { t: 'Lab-grown US$ a carat', f: v => fmt.n(v, 1) }, { t: 'Natural US$ a carat', f: v => fmt.n(v, 0) }, { t: 'Lab-grown as % of natural', f: v => fmt.share(v) }, { t: 'Lab-grown value', f: v => fmt.usd(v) }, { t: 'Lab-grown carats', f: v => fmt.compact(v) }], sort: 4, rows: rows.map(r => Object.assign([JXC.cname(r.iso), r.pl, r.pn, r.ratio, r.v, r.q], { onclick: () => JXC.set({ country: r.iso }) })) };
          ctx.foot(`India’s customs value divided by carats, by destination, ${dy}. Only destinations with at least ${fmt.n(X.MINCT)} carats and US$1 million. `, X.SRC());
          return;
        }
        const keys = entities(LGD, NAT, flow, true);
        if (s.country && keys.includes('ct:' + s.country)) where = 'ct:' + s.country;
        if (!keys.includes(where)) where = keys.includes('ct:IND') ? 'ct:IND' : keys[0];
        if (!where) { cb.empty('Not enough data', `No reporter gives carats for both lab-grown and natural polished ${X.flowWord(flow)}.`); lastTable = null; return; }
        whereBox.append(h('span.lab', 'Reported by'), JXC.select(entOpts(keys), where, v => { where = v; store.set('lpc.where', v); draw(); ctx.tableChanged(); }, 'Reported by'));
        const e = ent(where), a = roll3(e.mon(LGD, flow)), b = roll3(e.mon(NAT, flow)), pa = ppc(a), pb = ppc(b);
        const [i0, i1] = cut(e.months, [pa, pb]), months = e.months.slice(i0, i1), A = pa.slice(i0, i1), B = pb.slice(i0, i1);
        const ratio = A.map((v, i) => (isNum(v) && isNum(B[i]) ? v / B[i] * 100 : null));
        const ia = A.findIndex(isNum), ib = B.findIndex(isNum), base = Math.max(ia, ib);
        const idxA = A.map((v, i) => (i >= base && isNum(v) && A[base] ? v / A[base] * 100 : null)), idxB = B.map((v, i) => (i >= base && isNum(v) && B[base] ? v / B[base] * 100 : null));
        ctx.sub(`${e.name} · ${X.flowWord(flow)} · ${e.cur === '€' ? 'euros' : 'US dollars'} a carat, three-month sums`);
        const la = X.lastIdx(A), lb = X.lastIdx(B), lr = X.lastIdx(ratio);
        if (la >= 0) head.append(h('span', h('span.swatch', { style: { background: C.s1 } }), h('span.big', e.cur + fmt.n(A[la], 0)), h('span.cap', ' lab-grown')));
        if (lb >= 0) head.append(h('span', h('span.swatch', { style: { background: C.s2 } }), h('span.big', e.cur + fmt.n(B[lb], 0)), h('span.cap', ' natural')));
        if (lr >= 0) { const fr = ratio.findIndex(isNum); head.append(h('span.cap', `lab-grown fetches ${fmt.share(ratio[lr])} of the natural price per carat` + (fr >= 0 && fr < lr ? `, against ${fmt.share(ratio[fr])} in ${fmt.month(months[fr])}` : '') + ` (three months to ${fmt.month(months[lr])})`)); }
        const tip = E.tip({ formatter: ps => { const i = [].concat(ps)[0].dataIndex; return E.tt('Three months to ' + fmt.month(months[i]), [{ color: C.s1, name: 'Lab-grown', value: perCtTxt(e.cur, A[i]) }, { color: C.s2, name: 'Natural', value: perCtTxt(e.cur, B[i]) }, ratio[i] != null ? { name: 'Lab-grown as % of natural', value: fmt.share(ratio[i]) } : null, view === 'idx' ? { name: 'Index, lab-grown / natural', value: fmt.n(idxA[i], 1) + ' / ' + fmt.n(idxB[i], 1) } : null], e.name); } });
        const xa = E.cat(months.map(X.mShort), { boundaryGap: false });
        if (view === 'ppc') cb.show(E.base({ legend: E.legend(), grid: { top: 34, right: 18 }, tooltip: tip, xAxis: xa, yAxis: E.val({ type: 'log', logBase: 10, axisLabel: { formatter: v => e.cur + fmt.compact(v) } }), series: [E.line('Lab-grown polished', A, C.s1, { connectNulls: false }), E.line('Natural polished', B, C.s2, { connectNulls: false })] }));
        else if (view === 'ratio') cb.show(E.base({ legend: E.legend(), grid: { top: 34, right: 18 }, tooltip: tip, xAxis: xa, yAxis: E.val({ min: 0, axisLabel: { formatter: X.pctAx } }), series: [E.line('Lab-grown price per carat as % of natural', ratio, C.s1, { connectNulls: false, areaStyle: { color: JXC.rgba(C.s1, 0.08) } })] }));
        else cb.show(E.base({ legend: E.legend(), grid: { top: 34, right: 18 }, tooltip: tip, xAxis: xa, yAxis: E.val({ scale: true }), series: [E.line('Lab-grown polished', idxA, C.s1, { connectNulls: false, markLine: E.ref(100, 'start = 100') }), E.line('Natural polished', idxB, C.s2, { connectNulls: false })] }));
        lastTable = { cols: [{ t: 'Three months to', l: 1 }, { t: `Lab-grown ${e.cur} a carat`, f: v => fmt.n(v, 1) }, { t: `Natural ${e.cur} a carat`, f: v => fmt.n(v, 0) }, { t: 'Lab-grown as % of natural', f: v => fmt.share(v) }, { t: 'Lab-grown index', f: v => fmt.n(v, 1) }, { t: 'Natural index', f: v => fmt.n(v, 1) }], sort: 0, rows: months.map((m, i) => [{ v: m, t: fmt.month(m) }, A[i], B[i], ratio[i], idxA[i], idxB[i]]) };
        ctx.foot(`Customs value ÷ carats, ${e.name}’s own ${X.flowWord(flow)} records, summed over three months (at least ${fmt.n(3 * X.MINCT)} carats). An average of every size and quality, not a price list. Index: first month both exist = 100. `, e.src());
      }
      draw();
      ctx.on((s, keys) => { if (keys.some(k => ['flow', 'country', 'year'].includes(k))) { draw(); ctx.tableChanged(); } });
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });
  const T = () => X.T;
  function bindClick(cb, isoOf) { if (cb.ch.chart && !cb.bound) { cb.bound = true; cb.ch.chart.on('click', p => { const iso = isoOf(p); if (iso && JXC.country(iso)) JXC.set({ country: JXC.state.country === iso ? null : iso }); }); } }

  /* ======================================================================
     LPV: more stones, less money: split each change in trade value into price and volume
     ====================================================================== */
  const PRODS = [[LGD, 'Lab-grown polished'], [LGDR, 'Lab-grown rough'], [NAT, 'Natural polished'], [NATR, 'Natural rough']];
  // On a screen about one part of the industry (see sections.js) the product switch offers only that part's products.
  const prodsHere = () => { const sc = JXC.grid && JXC.grid.ws && JXC.grid.ws.scope, l = sc && sc.coms ? PRODS.filter(p => sc.coms.includes(p[0])) : PRODS; return l.length ? l : PRODS; };
  const codeHere = code => { const l = prodsHere(); return l.some(p => p[0] === code) ? code : l[0][0]; };
  JXC.define({
    id: 'lgdPV', code: 'LPV', title: 'Price against volume', keys: 'more stones less money price against volume price effect volume effect decomposition waterfall carats value change lab grown', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let code = codeHere(store.get('lpv.code', LGD)), lastTable = null;
      const head = h('div.headline'), yBox = h('span');
      ctx.body.append(X.ctl(JXC.seg(prodsHere().map(p => [p[0], p[1].replace('Lab-grown', 'LGD')]), code, v => { code = v; store.set('lpv.code', v); draw(); ctx.tableChanged(); }, 'Product'), yBox), head);
      const cb = X.chartBox(ctx);
      let y1 = null;
      function rows(flow) {
        const ys = X.years(code); if (ys.length < 2) return [];
        y1 = ys.includes(String(JXC.state.year)) && ys.indexOf(String(JXC.state.year)) > 0 ? String(JXC.state.year) : ys[ys.length - 1];
        const y0 = String(+y1 - 1), t0 = X.tot(code, y0, flow), t1 = X.tot(code, y1, flow); if (!t0 || !t1) return [];
        const m0 = new Map(t0.top.map(r => [r[0], r])), out = [];
        for (const r of t1.top) {
          const p = m0.get(r[0]); if (!p || !(r[2] >= 10 * X.MINCT) || !(p[2] >= 10 * X.MINCT)) continue;
          const d = X.pv(p[1], p[2], r[1], r[2]); if (d.p1 / d.p0 > 8 || d.p0 / d.p1 > 8) continue;      // a change of unit, not of price
          out.push(Object.assign(d, { iso: r[0], name: JXC.cname(r[0]), v0: p[1], v1: r[1], per: y0 + ' to ' + y1 }));
        }
        out.sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
        const top = out.slice(0, 12);
        if (top.length > 1) { const v0 = X.sum(top.map(r => r.v0)), v1 = X.sum(top.map(r => r.v1)), q0 = X.sum(top.map(r => r.q0)), q1 = X.sum(top.map(r => r.q1)); top.unshift(Object.assign(X.pv(v0, q0, v1, q1), { iso: null, name: 'All shown together', v0, v1, per: y0 + ' to ' + y1, all: true })); }
        // Latest twelve months against the twelve before, where a monthly series with carats exists.
        const ttm = (e, label) => { const m = e.mon(code, flow); if (!m) return; const n = X.lastIdx(m.v); if (n < 23) return; const sl = (a, i, j) => a.slice(i, j); const v1 = X.sum(sl(m.v, n - 11, n + 1)), v0 = X.sum(sl(m.v, n - 23, n - 11)), q1 = X.sum(sl(m.q, n - 11, n + 1)), q0 = X.sum(sl(m.q, n - 23, n - 11)); if (q0 < 12 * X.MINCT || q1 < 12 * X.MINCT || sl(m.q, n - 23, n + 1).some(x => !isNum(x))) return; top.push(Object.assign(X.pv(v0, q0, v1, q1), { iso: e.eu ? null : e.who, name: label, v0, v1, per: 'twelve months to ' + fmt.month(e.months[n]), cur: e.cur, ttm: true })); };
        ttm(ent('ct:IND'), 'India, latest 12 months');   // EU figures are in euros, so they stay on the Europe card rather than share this US$ axis
        return top;
      }
      function draw() {
        const flow = JXC.state.flow, R = rows(flow);
        clear(yBox).append(X.note(y1 ? `${+y1 - 1} to ${y1}, plus the latest twelve months` : ''));
        ctx.sub(`${PRODS.find(p => p[0] === code)[1]} · ${X.flowWord(flow)} · why value changed`);
        clear(head);
        if (!R.length) { cb.empty('Not enough carat figures', `Too few countries report carats for this product in both years. Lab-grown carats come mainly from India, Canada and Singapore; try the EU card for monthly figures.`); lastTable = null; return; }
        const lead = R.find(r => r.iso === 'IND' && !r.ttm) || R.find(r => r.all) || R[0];
        const cur = lead.cur || '$';
        head.append(h('span', h('span.big', money(cur, lead.total)), h('span.cap', ` ${lead.name}, ${lead.per}`)), h('span', h('span.swatch', { style: { background: C.s4 } }), h('span.cap', 'price: '), h('b', money(cur, lead.price))), h('span', h('span.swatch', { style: { background: C.s7 } }), h('span.cap', 'volume: '), h('b', money(cur, lead.volume))));
        const L = R.slice().reverse();
        cb.show(E.base({
          legend: E.legend(), grid: { top: 34, right: 24, left: 8 },
          tooltip: E.tip({ axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,.04)' } }, formatter: ps => { const r = L[[].concat(ps)[0].dataIndex], c = r.cur || '$'; return E.tt(r.name + ', ' + r.per, [{ name: 'Change in value', value: money(c, r.total) }, { color: C.s4, name: 'From price per carat', value: money(c, r.price) }, { color: C.s7, name: 'From number of carats', value: money(c, r.volume) }, { name: 'Price a carat', value: `${c}${fmt.n(r.p0, 0)} → ${c}${fmt.n(r.p1, 0)} (${fmt.pct((r.p1 / r.p0 - 1) * 100)})` }, { name: 'Carats', value: `${fmt.compact(r.q0)} → ${fmt.compact(r.q1)} (${fmt.pct((r.q1 / r.q0 - 1) * 100)})` }]); } }),
          xAxis: E.val({ axisLabel: { formatter: v => fmt.usd(v) } }), yAxis: E.cat(L.map(r => r.name), { axisLabel: { width: 130, overflow: 'truncate' } }),
          series: [E.hbar('From price per carat', L.map(r => r.price), C.s4, { stack: 'pv', itemStyle: { borderRadius: 3 } }), E.hbar('From number of carats', L.map(r => r.volume), C.s7, { stack: 'pv', itemStyle: { borderRadius: 3 } }),
            { type: 'scatter', name: 'Total change', data: L.map(r => r.total), symbol: 'diamond', symbolSize: 11, itemStyle: { color: C.ink_1, borderColor: C.bg_1, borderWidth: 1.5 }, z: 5 }],
        }));
        lastTable = { cols: [{ t: 'Who', l: 1 }, { t: 'Period', l: 1 }, { t: 'Value before', f: v => fmt.usd(v) }, { t: 'Value after', f: v => fmt.usd(v) }, { t: 'Change', f: v => fmt.usd(v) }, { t: 'From price', f: v => fmt.usd(v) }, { t: 'From carats', f: v => fmt.usd(v) }, { t: 'Price a carat before', f: v => fmt.n(v, 1) }, { t: 'after', f: v => fmt.n(v, 1) }, { t: 'Carats before', f: v => fmt.compact(v) }, { t: 'after', f: v => fmt.compact(v) }], sort: 4,
          rows: R.map(r => Object.assign([r.name + (r.cur === '€' ? ' (€)' : ''), r.per, r.v0, r.v1, r.total, r.price, r.volume, r.p0, r.p1, r.q0, r.q1], r.iso ? { onclick: () => JXC.set({ country: r.iso }) } : {})) };
        ctx.foot('Price part = change in value per carat × average carats of the two periods; volume part = change in carats × average value per carat. They add up to the total. Each country’s own reports; only countries with 10,000+ carats in both years; jumps over 8× are treated as a change of unit and left out. ', X.SRC(), EU ? h('span', ' · ', X.EU_SRC()) : null);
      }
      draw();
      ctx.on((s, keys) => { if (keys.some(k => ['flow', 'year'].includes(k))) { draw(); ctx.tableChanged(); } });
      if (cb.ch.chart) cb.ch.chart.on('click', p => { const r = rows(JXC.state.flow).slice().reverse()[p.dataIndex]; if (r && r.iso) JXC.set({ country: r.iso }); });
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     LWH: who makes and who buys lab-grown; concentration; ranks
     ====================================================================== */
  const concOf = (code, y, flow) => { const t = X.tot(code, y, flow); if (!t || !t.w) return null; const v = t.top.map(r => r[1]); return { top3: X.sum(v.slice(0, 3)) / t.w * 100, hhi: X.hhi(v, t.w), n: t.n, lead: t.top[0] }; };
  JXC.define({
    id: 'lgdWho', code: 'LWH', title: 'Who makes and who buys lab-grown', keys: 'exporters importers shares concentration herfindahl hhi top three rank bump who makes who buys', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let pol = store.get('lwh.pol', 'pol'), view = store.get('lwh.view', 'share'), lastTable = null;
      const head = h('div.headline');
      ctx.body.append(X.ctl(JXC.seg([['pol', 'Polished'], ['rough', 'Rough']], pol, v => { pol = v; store.set('lwh.pol', v); draw(); ctx.tableChanged(); }, 'Stage'), JXC.seg([['share', 'Shares by year'], ['rank', 'Ranks by year']], view, v => { view = v; store.set('lwh.view', v); draw(); ctx.tableChanged(); }, 'View')), head);
      const cb = X.chartBox(ctx);
      function draw() {
        const flow = JXC.state.flow, code = pol === 'pol' ? LGD : LGDR, ncode = pol === 'pol' ? NAT : NATR, ys = X.years(code);
        ctx.sub(`${X.short(code)} · ${X.who(flow)} · share of the world total`);
        clear(head);
        const by = JXC.bestYear(code), cl = concOf(code, by, flow), cn = concOf(ncode, by, flow);
        const tile = (c, name, col) => (c ? h('span', h('span.swatch', { style: { background: col } }), h('span.cap', name + ': '), h('b', fmt.share(c.top3)), h('span.cap', ' held by the top three, Herfindahl '), h('b', fmt.n(c.hhi, 0))) : null);
        head.append(tile(cl, 'Lab-grown ' + by, C.s1), tile(cn, 'Natural ' + by, C.s2), h('span.cap', 'Herfindahl: add up each country’s squared % share. Under 1,500 is spread out, over 2,500 is concentrated.'));
        if (!ys.length) { cb.empty('No figures', ''); lastTable = null; return; }
        if (view === 'share') {
          const present = X.HUBS.filter(i => ys.some(y => X.row(code, y, flow, i)));
          const ser = present.map(i => ({ iso: i, data: ys.map(y => { const t = X.tot(code, y, flow), r = X.row(code, y, flow, i); return t && r ? Math.round(r[1] / t.w * 1000) / 10 : 0; }) }));
          const other = ys.map((y, k) => Math.max(0, Math.round((100 - X.sum(ser.map(s => s.data[k]))) * 10) / 10));
          cb.show(E.base({
            legend: E.legend(), grid: { top: 34, right: 18 },
            tooltip: E.tip({ axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,.04)' } }, formatter: ps => { ps = [].concat(ps).filter(p => p.value > 0).sort((a, b) => b.value - a.value); const y = ps[0] && ps[0].name; const t = X.tot(code, y, flow); return E.tt(y + (X.partial(code, y, flow) ? ', still filling in' : ''), ps.map(p => ({ color: p.color, name: p.seriesName, value: fmt.share(p.value) })), t ? `World ${X.flowWord(flow)}: ${fmt.usd(t.w)}, ${t.n} countries reporting` : ''); } }),
            xAxis: E.cat(ys), yAxis: E.val({ max: 100, axisLabel: { formatter: X.pctAx } }),
            series: [...ser.map(s => E.bar(JXC.cname(s.iso), s.data, JXC.countryColor(s.iso), { stack: 'sh', barMaxWidth: 46, itemStyle: { borderRadius: 0 } })), E.bar('All others', other, C.mute, { stack: 'sh', barMaxWidth: 46, itemStyle: { borderRadius: [4, 4, 0, 0] } })],
          }));
          lastTable = { cols: [{ t: 'Country', l: 1 }, ...ys.map(y => ({ t: y, f: v => fmt.share(v) }))], sort: ys.length, rows: [...ser.map(s => [JXC.cname(s.iso), ...s.data]), ['All others', ...other]] };
        } else {
          const rankIn = y => ((X.tot(code, y, flow) || { top: [] }).top).map(r => r[0]);
          const ever = []; ys.forEach(y => rankIn(y).slice(0, 8).forEach(i => { if (!ever.includes(i)) ever.push(i); }));
          const isos = ever.slice(0, 12), st = X.countryStyles(isos);
          cb.show(E.base({
            grid: { top: 18, right: 120, left: 8 },
            tooltip: E.tip({ trigger: 'item', formatter: p => { const iso = isos[p.seriesIndex], y = ys[p.dataIndex], r = X.row(code, y, flow, iso), t = X.tot(code, y, flow); return E.tt(JXC.cname(iso) + ', ' + y, [{ color: st[iso].c, name: 'Rank', value: p.value == null ? 'outside the top 12' : '#' + p.value }, r ? { name: 'Value', value: fmt.usd(r[1]) } : null, r && t ? { name: 'World share', value: fmt.share(r[1] / t.w * 100) } : null]); } }),
            xAxis: E.cat(ys, { boundaryGap: false }), yAxis: E.val({ inverse: true, min: 1, max: 12, interval: 1, axisLabel: { formatter: v => '#' + v } }),
            series: isos.map(iso => E.line(JXC.cname(iso), ys.map(y => { const k = rankIn(y).indexOf(iso); return k >= 0 && k < 12 ? k + 1 : null; }), st[iso].c, { showSymbol: true, symbolSize: 7, connectNulls: false, lineStyle: { type: st[iso].d }, endLabel: E.endLabel(JXC.cname(iso)) })),
          }));
          lastTable = { cols: [{ t: 'Country', l: 1 }, ...ys.map(y => ({ t: y }))], sort: ys.length, dir: 1, rows: isos.map(iso => [JXC.cname(iso), ...ys.map(y => { const k = rankIn(y).indexOf(iso); return k >= 0 ? k + 1 : null; })]) };
        }
        ctx.foot(`Each country’s own ${X.flowWord(flow)} figure ÷ the world total of all reporters. The eight main centres keep their colours; the rest are grouped. `, X.SRC());
      }
      draw();
      ctx.on((s, keys) => { if (keys.includes('flow')) { draw(); ctx.tableChanged(); } });
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     LPP: the pipeline: rough lab-grown to cutting centres to polished buyers
     ====================================================================== */
  JXC.define({
    id: 'lgdPipe', code: 'LPP', title: 'Lab-grown pipeline', keys: 'the lab-grown pipeline rough to polished to buyers pipeline sankey flow rough polished india china cutting growers buyers value chain', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let lastTable = null, yr = null;
      const head = h('div.headline'); ctx.body.append(head);
      const cb = X.chartBox(ctx);
      function draw() {
        const ys = X.corrYears(LGD).filter(y => X.corrYears(LGDR).includes(y)); yr = X.pickYear(ys, JXC.state.year);
        clear(head);
        if (!yr) { cb.empty('No partner detail on file', 'Run the collector to load country-to-country figures.'); lastTable = null; return; }
        const k = ys.indexOf(yr), CR = X.A.corridors[LGDR], CP = X.A.corridors[LGD], ki = CR.years.indexOf(yr), kp = CP.years.indexOf(yr);
        const rough = CR.rows.map(r => ({ e: r[0], i: r[1], v: r[2 + ki], q: r[2 + CR.years.length + ki] })).filter(r => r.v >= 5e6).sort((a, b) => b.v - a.v).slice(0, 14);
        const centres = new Set(rough.map(r => r.i));
        const pol = CP.rows.map(r => ({ e: r[0], i: r[1], v: r[2 + kp], q: r[2 + CP.years.length + kp] })).filter(r => r.v >= 5e6 && (centres.has(r.e) || r.v >= 40e6)).sort((a, b) => b.v - a.v).slice(0, 16);
        if (!rough.length && !pol.length) { cb.empty('No large corridors', ''); lastTable = null; return; }
        const nodes = new Map(), links = [];
        const node = id => { if (!nodes.has(id)) { const iso = id.slice(2); nodes.set(id, { name: id, depth: id[0] === 'r' ? 0 : id[0] === 'c' ? 1 : 2, itemStyle: { color: JXC.countryColor(iso) || C.mute, borderWidth: 0 }, label: id[0] === 'c' ? { position: 'top', distance: 3, backgroundColor: JXC.rgba(C.bg_1, 0.92), padding: [1, 4], borderRadius: 3 } : { position: id[0] === 'r' ? 'left' : 'right', distance: 6 } }); } };
        rough.forEach(r => { node('r:' + r.e); node('c:' + r.i); links.push({ source: 'r:' + r.e, target: 'c:' + r.i, value: r.v, r, stage: 'rough' }); });
        pol.forEach(r => { node('c:' + r.e); node('b:' + r.i); links.push({ source: 'c:' + r.e, target: 'b:' + r.i, value: r.v, r, stage: 'polished' }); });
        const ind = (code, f) => X.row(code, yr, f, 'IND');
        const ri = ind(LGDR, 'M'), px = ind(LGD, 'X');
        if (ri) head.append(h('span', h('span.cap', 'India bought rough worth '), h('b', fmt.usd(ri[1])), ri[2] >= X.MINCT ? h('span.cap', ` at $${fmt.n(ri[1] / ri[2], 1)} a carat`) : null));
        if (px) head.append(h('span', h('span.cap', 'and sold polished worth '), h('b', fmt.usd(px[1])), px[2] >= X.MINCT ? h('span.cap', ` at $${fmt.n(px[1] / px[2], 1)} a carat, ${yr}`) : h('span.cap', ', ' + yr)));
        ctx.sub(`${yr} · grown rough (left) → cut or traded (middle) → bought as polished (right)`);
        cb.show(E.base({
          title: [X.ttl('Rough sellers', 0, 4), X.ttl('Cutting and trading centres', 0, 'center'), Object.assign(X.ttl('Polished buyers', 0), { right: 4, left: null })],
          tooltip: E.itemTip(p => { if (p.dataType === 'edge') { const r = p.data.r, pc = X.perCt(r.v, r.q); return E.tt(`${JXC.cname(r.e)} to ${JXC.cname(r.i)}, ${p.data.stage}`, [{ name: 'Value', value: fmt.usd(r.v) }, r.q ? { name: 'Carats', value: fmt.compact(r.q) } : null, pc ? { name: 'Per carat', value: '$' + fmt.n(pc, 1) } : null]); } const iso = p.name.slice(2); return E.tt(JXC.cname(iso), [{ color: p.color, name: p.name[0] === 'r' ? 'Sells rough' : p.name[0] === 'b' ? 'Buys polished' : 'Through this centre', value: fmt.usd(p.value) }], 'Click to select this country'); }),
          series: [{ type: 'sankey', left: 110, right: 110, top: 26, bottom: 8, nodeWidth: 9, nodeGap: 14, draggable: false, layoutIterations: 40, nodeAlign: 'left',
            emphasis: { focus: 'adjacency', lineStyle: { opacity: 0.6 } }, lineStyle: { color: 'source', opacity: 0.28, curveness: 0.5 },
            label: { color: C.ink_2, fontSize: 12, width: 100, overflow: 'truncate', formatter: p => JXC.cname(p.name.slice(2)) }, labelLayout: { hideOverlap: true },
            data: [...nodes.values()], links }],
        }));
        if (cb.ch.chart && !cb.bound) { cb.bound = true; cb.ch.chart.on('click', p => { const iso = p.dataType === 'node' ? p.name.slice(2) : p.dataType === 'edge' ? p.data.r.e : null; if (iso && JXC.country(iso)) JXC.set({ country: iso }); }); }
        lastTable = { cols: [{ t: 'Stage', l: 1 }, { t: 'From', l: 1 }, { t: 'To', l: 1 }, { t: 'Value', f: v => fmt.usd(v) }, { t: 'Carats', f: v => fmt.compact(v) }, { t: 'US$ a carat', f: v => fmt.n(v, 1) }], sort: 3, rows: links.map(l => [l.stage, JXC.cname(l.r.e), JXC.cname(l.r.i), l.r.v, l.r.q, X.perCt(l.r.v, l.r.q)]) };
        ctx.foot(`Corridors of US$5 million or more, ${yr}: the exporter’s own figure, or the buyer’s where the exporter did not report. Rough (HS 7104.21) then polished (HS 7104.91). `, X.SRC());
      }
      draw();
      ctx.on((s, keys) => { if (keys.includes('year')) { draw(); ctx.tableChanged(); } });
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     LDP: dependence on one partner
     ====================================================================== */
  JXC.define({
    id: 'lgdDep', code: 'LDP', title: 'Reliance on one partner', keys: 'how much each country leans on one partner dependence concentration top customer top supplier united states risk exposure', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      ctx.body.classList.add('xlg');
      let code = codeHere(store.get('ldp.code', LGD)), side = store.get('ldp.side', 'X'), lastTable = null;
      const head = h('div.headline'), list = h('div.scroll');
      ctx.body.append(X.ctl(JXC.seg(prodsHere().map(p => [p[0], p[1].replace('Lab-grown', 'LGD')]), code, v => { code = v; store.set('ldp.code', v); draw(); ctx.tableChanged(); }, 'Product'), JXC.seg([['X', 'Sellers'], ['M', 'Buyers']], side, v => { side = v; store.set('ldp.side', v); draw(); ctx.tableChanged(); }, 'Side')), head, list);
      function draw() {
        const dp = (X.A.deps || {})[code] || {}, ys = Object.keys(dp).sort(), y = X.pickYear(ys, JXC.state.year);
        clear(head); clear(list);
        const rows = y ? ((dp[y] || {})[side] || []).filter(r => r[1] >= 20e6) : [];
        ctx.sub(`${X.short(code)} · ${y || ''} · ${side === 'X' ? 'share of each seller’s exports going to its biggest customer' : 'share of each buyer’s imports coming from its biggest supplier'}`);
        if (!rows.length) { list.append(JXC.empty('No partner detail', 'Country-to-country detail is held for the largest traders only.')); lastTable = null; ctx.foot(X.SRC()); return; }
        const big = rows.filter(r => r[3] >= 50).length;
        head.append(h('span', h('span.big', String(big)), h('span.cap', ` of ${rows.length} ${side === 'X' ? 'sellers send' : 'buyers get'} half or more ${side === 'X' ? 'to' : 'from'} a single country`)));
        const usa = rows.filter(r => r[2] === 'USA').length; if (side === 'X' && usa) head.append(h('span.cap', `the United States is the top customer for ${usa}`));
        list.append(JXC.bars(rows.slice().sort((a, b) => b[3] - a[3]).map(r => ({ name: JXC.cname(r[0]), value: r[3], text: fmt.share(r[3]), sub: (side === 'X' ? 'to ' : 'from ') + JXC.cname(r[2]), sel: r[0] === JXC.state.country, onclick: () => JXC.set({ country: JXC.state.country === r[0] ? null : r[0] }), title: `${JXC.cname(r[0])}: ${fmt.usd(r[1])} in ${y} with ${r[4]} partners; ${fmt.share(r[3])} ${side === 'X' ? 'to' : 'from'} ${JXC.cname(r[2])}` + (r[6] ? `, then ${fmt.share(r[7])} ${JXC.cname(r[6])}` : '') + `. Herfindahl across partners ${fmt.n(r[5], 0)}.` })), { color: X.pcolor(code) }));
        lastTable = { cols: [{ t: 'Country', l: 1 }, { t: side === 'X' ? 'Exports' : 'Imports', f: v => fmt.usd(v) }, { t: 'Top partner', l: 1 }, { t: 'Share', f: v => fmt.share(v) }, { t: 'Second partner', l: 1 }, { t: 'Share', f: v => fmt.share(v) }, { t: 'Partners' }, { t: 'Herfindahl', f: v => fmt.n(v, 0) }], sort: 3, rows: rows.map(r => Object.assign([JXC.cname(r[0]), r[1], JXC.cname(r[2]), r[3], r[6] ? JXC.cname(r[6]) : '–', r[7], r[4], r[5]], { onclick: () => JXC.set({ country: r[0] }) })) };
        ctx.foot(`From each country’s own ${side === 'X' ? 'export' : 'import'} records by partner, ${y}; countries trading US$20 million or more. `, X.SRC());
      }
      draw();
      ctx.on((s, keys) => { if (keys.some(k => ['year', 'country'].includes(k))) { draw(); ctx.tableChanged(); } });
      return { table: () => lastTable };
    },
  });

  /* ======================================================================
     LSB: substitution: lab-grown and natural imports of the same country, indexed
     ====================================================================== */
  JXC.define({
    id: 'lgdSubst', code: 'LSB', title: 'Is lab-grown replacing natural?', keys: 'is lab-grown replacing natural imports side by side substitution replacing cannibalisation imports indexed united states hong kong', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let where = store.get('lsb.where', 'ct:USA'), meas = store.get('lsb.meas', 'v'), lastTable = null;
      const whereBox = h('span'), head = h('div.headline');
      ctx.body.append(X.ctl(JXC.seg([['v', 'Value'], ['q', 'Carats']], meas, v => { meas = v; store.set('lsb.meas', v); draw(); ctx.tableChanged(); }, 'Measure'), h('span.lab', 'Importer'), whereBox), head);
      const cb = X.chartBox(ctx);
      function draw() {
        const keys = entities(LGD, NAT, 'M', meas === 'q');
        if (JXC.state.country && keys.includes('ct:' + JXC.state.country)) where = 'ct:' + JXC.state.country;
        if (!keys.includes(where)) where = keys.includes('ct:USA') ? 'ct:USA' : keys[0];
        clear(whereBox); clear(head);
        if (!where) { cb.empty('Not enough data', meas === 'q' ? 'Few importers report lab-grown carats. Switch to value.' : 'No importer reports both products by month.'); lastTable = null; return; }
        whereBox.append(JXC.select(entOpts(keys), where, v => { where = v; store.set('lsb.where', v); draw(); ctx.tableChanged(); }, 'Importer'));
        const e = ent(where), a = roll3(e.mon(LGD, 'M')), b = roll3(e.mon(NAT, 'M'));
        const sa = meas === 'v' ? a.v : a.q, sb = meas === 'v' ? b.v : b.q;
        const [i0, i1] = cut(e.months, [sa, sb]); let base = i0; while (base < i1 && !(isNum(sa[base]) && sa[base] > 0 && isNum(sb[base]) && sb[base] > 0)) base++;
        const months = e.months.slice(base, i1), A = sa.slice(base, i1), B = sb.slice(base, i1);
        if (months.length < 4) { cb.empty('Not enough months', ''); lastTable = null; return; }
        const iA = X.index(A), iB = X.index(B), n = X.lastIdx(iA), m = X.lastIdx(iB);
        // For the United States: mark the dated US tariff decisions from the research ledger, and cross-check with India's own export records to the US.
        let marks = [], usNote = null;
        if (e.who === 'USA' && !e.eu) {
          const evs = X.events().filter(x => /Policy/.test(x.type) && /tariff/i.test(x.title) && /India|baseline|Supreme Court|Section 301/i.test(x.title)).map(x => ({ d: String(x.date).slice(0, 7), x })).filter(k => months.includes(k.d)).sort((p, q) => p.d.localeCompare(q.d));
          marks = evs.map((k, j) => ({ n: j + 1, i: months.indexOf(k.d), d: k.d, x: k.x }));
          const ip = ((((X.T.monthlyPartners || {}).IND || {}).X || {})[LGD]) || {}, toUS = mo => { const r = (ip[mo] || []).find(r => r[0] === 'USA'); return r ? r[1] : null; };
          const aug = toUS('2025-08'), sep = toUS('2025-09');
          usNote = h('span', marks.length ? 'Dotted lines: ' + marks.map(k => `${k.n} = ${k.x.date}, ${k.x.title.split(/[,.;:]/)[0]}`).join('; ') + '. ' : '',
            isNum(aug) && isNum(sep) ? `The fall matches the US tariffs on Indian goods (50% from 27 Aug 2025): India’s own records show lab-grown polished exports to the US of ${fmt.usd(aug)} in Aug 2025 and ${fmt.usd(sep)} in Sep 2025. ` : '',
            'See ', JXC.srcLink('National Jeweler, 24 Sep 2025', 'https://nationaljeweler.com/articles/14298-tariffs-throw-diamond-trade-into-disarray'), '. Months not yet reported are left off. ');
        }
        ctx.sub(`${e.name} · ${meas === 'v' ? 'import value' : 'carats imported'}, three-month sums, both set to 100 at the start`);
        if (n >= 0) head.append(h('span', h('span.swatch', { style: { background: C.s1 } }), h('span.cap', 'Lab-grown '), h('b', JXC.delta(iA[n] - 100)), h('span.cap', ' since ' + fmt.month(months[0]))));
        if (m >= 0) head.append(h('span', h('span.swatch', { style: { background: C.s2 } }), h('span.cap', 'Natural '), h('b', JXC.delta(iB[m] - 100))));
        const s0 = X.share(A[0], B[0]), s1 = X.share(A[Math.min(n, m)], B[Math.min(n, m)]);
        if (isNum(s0) && isNum(s1)) head.append(h('span.cap', `lab-grown’s share of the two: ${fmt.share(s0)} → ${fmt.share(s1)}`));
        cb.show(E.base({
          legend: E.legend(), grid: { top: 34, right: 18 },
          tooltip: E.tip({ formatter: ps => { const i = [].concat(ps)[0].dataIndex; const f = v => (meas === 'v' ? money(e.cur, v) : fmt.compact(v) + ' ct'); return E.tt('Three months to ' + fmt.month(months[i]), [{ color: C.s1, name: 'Lab-grown polished', value: fmt.n(iA[i], 1) + '  (' + f(A[i]) + ')' }, { color: C.s2, name: 'Natural polished', value: fmt.n(iB[i], 1) + '  (' + f(B[i]) + ')' }]); } }),
          xAxis: E.cat(months.map(X.mShort), { boundaryGap: false }), yAxis: E.val({ scale: true }),
          series: [E.line('Lab-grown polished', iA, C.s1, { connectNulls: false, markLine: E.ref(100, 'start = 100') }), E.line('Natural polished', iB, C.s2, { connectNulls: false, markLine: marks.length ? { silent: true, symbol: 'none', lineStyle: { color: C.ink_3, type: [3, 3], width: 1.2 }, label: { color: C.ink_2, fontSize: 11, position: 'end', formatter: p => p.name }, data: marks.map(k => ({ name: String(k.n), xAxis: k.i })) } : undefined })],
        }));
        lastTable = { cols: [{ t: 'Three months to', l: 1 }, { t: 'Lab-grown index', f: v => fmt.n(v, 1) }, { t: 'Natural index', f: v => fmt.n(v, 1) }, { t: meas === 'v' ? 'Lab-grown value' : 'Lab-grown carats', f: v => (meas === 'v' ? money(e.cur, v) : fmt.compact(v)) }, { t: meas === 'v' ? 'Natural value' : 'Natural carats', f: v => (meas === 'v' ? money(e.cur, v) : fmt.compact(v)) }], sort: 0, rows: months.map((mo, i) => [{ v: mo, t: fmt.month(mo) }, iA[i], iB[i], A[i], B[i]]) };
        ctx.foot(`Both lines start at 100 so their direction can be compared on one scale; the gap in size is in the table. ${e.name}’s own import records. `, usNote, e.src());
      }
      draw();
      ctx.on((s, keys) => { if (keys.includes('country')) { draw(); ctx.tableChanged(); } });
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     LRP: what cutting adds: rough against polished per carat
     ====================================================================== */
  JXC.define({
    id: 'lgdSpread', code: 'LRP', title: 'Customs value a carat: rough in against polished out', keys: 'what cutting adds customs unit value rough against polished rough polished spread value added cutting margin uplift india surat', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let fam = store.get('lrp.fam', 'lgd'), where = store.get('lrp.where', 'ct:IND'), lastTable = null;
      const whereBox = h('span'), head = h('div.headline');
      ctx.body.append(X.ctl(JXC.seg([['lgd', 'Lab-grown', C.s1], ['nat', 'Natural', C.s2]], fam, v => { fam = v; store.set('lrp.fam', v); draw(); ctx.tableChanged(); }, 'Diamond type'), h('span.lab', 'Where'), whereBox), head);
      const cb = X.chartBox(ctx);
      function keysFor(rc, pc) {
        const out = [];
        for (const iso of X.monIsos(pc, 'X')) { const e = ent('ct:' + iso), r = e.mon(rc, 'M'), p = e.mon(pc, 'X'); if (r && p && ctOk(r) && ctOk(p)) out.push(e.key); }
        if (EU) for (const w of ['EXT', ...X.euMembers()]) { const e = ent('eu:' + w), r = e.mon(rc, 'M'), p = e.mon(pc, 'X'); if (r && p && ctOk(r) && ctOk(p)) out.push(e.key); }
        return out;
      }
      function draw() {
        const rc = fam === 'lgd' ? LGDR : NATR, pc = fam === 'lgd' ? LGD : NAT, col = JXC.famColor(fam), keys = keysFor(rc, pc);
        if (!keys.includes(where)) where = keys.includes('ct:IND') ? 'ct:IND' : keys[0];
        clear(whereBox); clear(head);
        if (!where) { cb.empty('Not enough data', 'No country reports carats for both rough imports and polished exports.'); lastTable = null; return; }
        whereBox.append(JXC.select(entOpts(keys), where, v => { where = v; store.set('lrp.where', v); draw(); ctx.tableChanged(); }, 'Where'));
        const e = ent(where), R = ppc(roll3(e.mon(rc, 'M'))), P = ppc(roll3(e.mon(pc, 'X')));
        const [i0, i1] = cut(e.months, [R, P]), months = e.months.slice(i0, i1), r = R.slice(i0, i1), p = P.slice(i0, i1);
        const spread = p.map((v, i) => (isNum(v) && isNum(r[i]) ? v - r[i] : null)), ratio = p.map((v, i) => (isNum(v) && isNum(r[i]) && r[i] > 0 ? v / r[i] : null));
        const n = X.lastIdx(spread);
        ctx.sub(`${e.name} · ${fam === 'lgd' ? 'lab-grown' : 'natural'}: customs value a carat of rough bought in against polished sold out · not a cutting margin`);
        if (n >= 0) head.append(h('span', h('span.big', e.cur + fmt.n(spread[n], 0)), h('span.cap', ` a carat more for polished out than rough in, three months to ${fmt.month(months[n])}`)), h('span', h('span.big', fmt.x(ratio[n], 1)), h('span.cap', ' the rough price')));
        cb.show(E.base({
          legend: E.legend(), grid: { top: 34, right: 18 },
          tooltip: E.tip({ formatter: ps => { const i = [].concat(ps)[0].dataIndex; return E.tt('Three months to ' + fmt.month(months[i]), [{ color: col, name: 'Polished exported', value: perCtTxt(e.cur, p[i]) }, { color: col, name: 'Rough imported', value: perCtTxt(e.cur, r[i]) }, spread[i] != null ? { name: 'Difference', value: e.cur + fmt.n(spread[i], 1) } : null, ratio[i] != null ? { name: 'Polished ÷ rough', value: fmt.x(ratio[i], 1) } : null]); } }),
          xAxis: E.cat(months.map(X.mShort), { boundaryGap: false }), yAxis: E.val({ min: 0, axisLabel: { formatter: v => e.cur + fmt.compact(v) } }),
          series: [E.line('Polished exported', p, col, { connectNulls: false }), E.line('Rough imported', r, col, { connectNulls: false, lineStyle: { type: [6, 4] } })],
        }));
        lastTable = { cols: [{ t: 'Three months to', l: 1 }, { t: `Rough in, ${e.cur} a carat`, f: v => fmt.n(v, 1) }, { t: `Polished out, ${e.cur} a carat`, f: v => fmt.n(v, 1) }, { t: 'Difference', f: v => fmt.n(v, 1) }, { t: 'Ratio', f: v => fmt.x(v, 2) }], sort: 0, rows: months.map((m, i) => [{ v: m, t: fmt.month(m) }, r[i], p[i], spread[i], ratio[i]]) };
        ctx.foot('Rough import value ÷ carats against polished export value ÷ carats, same country, three-month sums. A proxy, not a margin: cutting removes much of each stone’s weight, rough and polished are different stones, and some polished is re-exported uncut. ', e.src());
      }
      draw();
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     LRT: lab-grown price points from published sources
     ====================================================================== */
  // Like-for-like groups: the same measure (metric with source labels removed), the same unit and the same place. Nothing else shares a chart.
  const NOISE = /\s*\((?:analyst|trade-press|industry|rating|press|chinese|the knot|mastercard|estimate|data year|as stated|source)[^)]*\)/gi;
  const normMetric = m => String(m || '').replace(NOISE, '').replace(/\s+/g, ' ').trim();
  function likeGroups(recs) {
    const g = new Map();
    for (const r of recs) { const k = normMetric(r.metric).toLowerCase() + ' | ' + r.unit + ' | ' + (r.iso || 'WLD'); if (!g.has(k)) g.set(k, []); g.get(k).push(r); }
    return [...g.entries()].map(([k, list]) => { list.sort((a, b) => String(a.period).localeCompare(String(b.period))); const geo = list[0].iso && list[0].iso !== 'WLD' ? JXC.cname(list[0].iso) : 'World'; const nm = normMetric(list[list.length - 1].metric); return { k, name: nm, geo, label: (/world|global|united states|india|china|\bUS\b/i.test(nm) ? nm : nm + ', ' + geo), unit: list[0].unit, list }; }).sort((a, b) => b.list.length - a.list.length || a.label.localeCompare(b.label));
  }
  const priceGroups = () => likeGroups(X.recs('lgd_prices').filter(r => isNum(r.value) && r.unit !== 'text'));
  JXC.define({
    id: 'lgdPoints', code: 'LRT', title: 'Published lab-grown prices', keys: 'lab-grown prices from published sources retail wholesale price points per stone carat lab grown price list zimnisky golan tenoris', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      const groups = priceGroups();
      if (!groups.length) { ctx.body.append(JXC.empty('No price points yet', 'They are part of the research ledger.')); return {}; }
      let gk = store.get('lrt.g', groups[0].k), lastTable = null;
      if (!groups.some(g => g.k === gk)) gk = groups[0].k;
      const sel = JXC.select(groups.map(g => [g.k, `${g.label} (${g.list.length})`]), gk, v => { gk = v; store.set('lrt.g', v); draw(); ctx.tableChanged(); }, 'Which price');
      sel.style.maxWidth = '100%';
      const head = h('div.headline'), list = h('div.scroll', { style: { flex: '0 0 auto', maxHeight: '38%' } });
      ctx.body.append(X.ctl(sel), head);
      const cb = X.chartBox(ctx); ctx.body.append(list);
      function draw() {
        const g = groups.find(x => x.k === gk), kc = X.KIND_COL();
        clear(head); clear(list);
        ctx.sub(`${groups.length} kinds of price, never mixed on one line · ${g.list.length} figures in this one`);
        const lastR = g.list[g.list.length - 1], first = g.list[0];
        head.append(h('span', h('span.big', JXC.recValue(lastR)), h('span.cap', ' ' + (lastR.period || ''))));
        if (g.list.length > 1 && first.value > 0 && g.unit !== 'percent') head.append(h('span.cap', 'against ', h('b', JXC.recValue(first)), ' in ' + first.period + ' ', JXC.delta((lastR.value / first.value - 1) * 100, 0)));
        const kinds = [...new Set(g.list.map(r => r.kind))];
        cb.show(E.base({
          legend: kinds.length > 1 ? E.legend() : undefined, grid: { top: kinds.length > 1 ? 34 : 14, right: 18 },
          tooltip: E.itemTip(p => { const r = p.data.r; return E.tt(r.period, [{ color: p.color, name: X.KIND_NAME[r.kind] || r.kind, value: JXC.recValue(r) }, { name: 'Who', value: r.entity || '' }, { name: 'Source', value: r.src || '' }]); }),
          xAxis: E.cat(g.list.map(r => r.period)), yAxis: E.val({ type: g.unit === 'percent' ? 'value' : 'log', logBase: 10, axisLabel: { formatter: v => (g.unit === 'percent' ? v + '%' : '$' + fmt.compact(v)) } }),
          series: [...kinds.map(k => ({ type: 'scatter', name: X.KIND_NAME[k] || k, symbolSize: 11, itemStyle: { color: kc[k] || C.mute, borderColor: C.bg_1, borderWidth: 1.5 }, data: g.list.map((r, i) => (r.kind === k ? { value: [i, r.value], r } : null)).filter(Boolean), z: 4 })),
            g.list.length > 1 ? Object.assign(E.line('Path', g.list.map(r => r.value), C.ink_3, { lineStyle: { type: [4, 4], width: 1.5 }, silent: true }), { tooltip: { show: false } }) : null].filter(Boolean),
        }));
        g.list.slice().reverse().forEach(r => list.append(JXC.recRow(r)));
        lastTable = { cols: [{ t: 'Period', l: 1 }, { t: 'Figure' }, { t: 'Who', l: 1 }, { t: 'Type', l: 1 }, { t: 'Source', l: 1 }], sort: 0, rows: g.list.map(r => [r.period, { v: r.value, t: JXC.recValue(r) }, r.entity || '', { v: r.kind, el: JXC.kindTag(r.kind) }, { v: r.src, el: JXC.srcLink(r.src || 'source', r.url) }]) };
        ctx.foot('Each dot is one published figure, coloured by how solid it is. Different measures (per stone, per carat, retail, wholesale, sizes) are kept apart. ');
      }
      draw();
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     LMS: how big is lab-grown: estimates compared
     ====================================================================== */
  // Size, share, output, capacity and forecasts. Per-piece and per-carat prices live on the prices card; industrial diamond lines are left out.
  const MKT_SECS = ['market_size', 'demand', 'lgd_production_country', 'lgd_market'];
  const mktPool = () => JXC.research.filter(r => isNum(r.value) && MKT_SECS.includes(r.sec) && X.LGD_RE.test(r.metric) && r.unit !== 'USD per carat' && r.unit !== 'text'
    && !/price|spend|cost/i.test(r.metric) && !/industrial|bort|grit|powder|all grades/i.test(r.metric));
  JXC.define({
    id: 'lgdMarket', code: 'LMS', title: 'How big is lab-grown?', keys: 'how big is lab-grown estimates side by side market size estimates forecasts sales share bridal engagement production carats capacity analysts disagree', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      const groups = likeGroups(mktPool());
      if (!groups.length) { ctx.body.append(JXC.empty('No estimates yet', 'They are part of the research ledger.')); return {}; }
      let gk = store.get('lms.g', groups[0].k), lastTable = null;
      if (!groups.some(g => g.k === gk)) gk = groups[0].k;
      const sel = JXC.select(groups.map(g => [g.k, `${g.label} (${g.list.length})`]), gk, v => { gk = v; store.set('lms.g', v); draw(); ctx.tableChanged(); }, 'Which measure');
      sel.style.maxWidth = '100%';
      const head = h('div.headline');
      ctx.body.append(X.ctl(sel), head);
      const cb = X.chartBox(ctx);
      function draw() {
        const g = groups.find(x => x.k === gk), kc = X.KIND_COL(), unit = g.unit;
        const recs = g.list.map(r => ({ r, y: X.periodYear(r.period) })).filter(x => x.y).sort((a, b) => a.y - b.y);
        clear(head);
        ctx.sub(`${g.geo} · ${recs.length} published figure${recs.length === 1 ? '' : 's'} of exactly this measure · ${groups.length} measures in all`);
        if (!recs.length) { cb.empty('No dated figures', ''); lastTable = null; return; }
        const fv = v => (unit === 'percent' ? fmt.share(v, 0) : unit === 'USD' ? fmt.usd(v) : unit === 'carats' ? fmt.compact(v) + ' ct' : fmt.compact(v) + ' ' + unit);
        const byY = new Map(); recs.forEach(x => { if (!byY.has(x.y)) byY.set(x.y, []); byY.get(x.y).push(x.r.value); });
        const spreadYs = [...byY.entries()].filter(([, v]) => v.length > 1);
        const wide = spreadYs.slice().sort((a, b) => (Math.max(...b[1]) / Math.min(...b[1])) - (Math.max(...a[1]) / Math.min(...a[1])))[0];
        const last = recs[recs.length - 1].r;
        head.append(h('span', h('span.big', fv(last.value)), h('span.cap', ` ${last.period}, ${last.entity || last.src || ''}`)));
        if (wide) head.append(h('span.cap', `sources disagree for ${wide[0]}: ${fv(Math.min(...wide[1]))} to ${fv(Math.max(...wide[1]))}`));
        const kinds = [...new Set(recs.map(x => x.r.kind))];
        const ranges = spreadYs.map(([y, v]) => [[y, Math.min(...v)], [y, Math.max(...v)]]);
        const vals = recs.map(x => x.r.value), useLog = unit !== 'percent' && Math.min(...vals) > 0 && Math.max(...vals) / Math.min(...vals) > 20;
        cb.show(E.base({
          legend: E.legend(), grid: { top: 34, right: 18 },
          tooltip: E.itemTip(p => { const r = p.data && p.data.r; if (!r) return ''; return E.tt(r.period, [{ color: p.color, name: X.KIND_NAME[r.kind], value: JXC.recValue(r) }, { name: 'Who', value: r.entity || '' }, { name: 'What', value: r.metric.slice(0, 90) }, { name: 'Source', value: r.src || '' }]); }),
          xAxis: E.val({ type: 'value', min: v => Math.floor(v.min) - 1, max: v => Math.ceil(v.max) + 1, interval: 1, splitLine: { show: false }, axisLabel: { formatter: v => (v % 1 ? '' : String(v)) } }),
          yAxis: E.val({ type: useLog ? 'log' : 'value', logBase: 10, min: useLog ? null : 0, axisLabel: { formatter: v => (unit === 'percent' ? v + '%' : unit === 'USD' ? fmt.usd(v) : fmt.compact(v)) } }),
          series: [{ type: 'lines', coordinateSystem: 'cartesian2d', name: 'Spread between sources', silent: true, polyline: false, lineStyle: { color: C.ink_3, width: 6, opacity: 0.35, cap: 'round' }, data: ranges.map(c => ({ coords: c })), z: 1 },
            ...kinds.map(k => ({ type: 'scatter', name: X.KIND_NAME[k] || k, symbolSize: 11, itemStyle: { color: kc[k] || C.mute, borderColor: C.bg_1, borderWidth: 1.5 }, data: recs.filter(x => x.r.kind === k).map(x => ({ value: [x.y + (kinds.indexOf(k) - (kinds.length - 1) / 2) * 0.08, x.r.value], r: x.r })), z: 3 }))],
        }));
        lastTable = { cols: [{ t: 'Period', l: 1 }, { t: 'Figure' }, { t: 'What', l: 1, wrap: 1 }, { t: 'Who', l: 1 }, { t: 'Type', l: 1 }, { t: 'Source', l: 1 }], sort: 0, rows: recs.map(x => [x.r.period, { v: x.r.value, t: JXC.recValue(x.r) }, x.r.metric, x.r.entity || '', { v: x.r.kind, el: JXC.kindTag(x.r.kind) }, { v: x.r.src, el: JXC.srcLink(x.r.src || 'source', x.r.url) }]) };
        ctx.foot('Only figures of the same measure, unit and place share this chart; every figure as published, never averaged. A grey bar joins the lowest and highest figure for the same year. Prices are on the price-points card.');
      }
      draw();
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     LTL: policy and events timeline, read against the price line
     ====================================================================== */
  const EV_ROWS = [['Policy', /Policy|Legal/], ['Pricing', /Pricing/], ['Production', /Production/], ['Closure', /Closure|Bankruptcy/], ['Deals and money', /Deal|Funding|Listing|Results/], ['Other', /./]];
  const toTime = s => { const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(String(s || '')); if (!m) { const y = X.periodYear(s); return y ? Date.UTC(y, 6, 1) : null; } return Date.UTC(+m[1], m[2] ? +m[2] - 1 : 6, m[3] ? +m[3] : 1); };
  JXC.define({
    id: 'lgdTimeline', code: 'LTL', title: 'Rules, prices and events', keys: 'lab-grown rules prices and events over time timeline events policy tariffs ftc labelling gia lightbox closure grading rules history', w: 12, h: 8, minW: 5, minH: 5,
    render(ctx) {
      let lastTable = null, span = store.get('ltl.span', '2022');
      const head = h('div.headline');
      ctx.body.append(X.ctl(JXC.seg([['2018', 'Since 2018'], ['2022', 'Since 2022'], ['all', 'All years']], span, v => { span = v; store.set('ltl.span', v); draw(); ctx.tableChanged(); }, 'Time span')), head);
      const cb = X.chartBox(ctx);
      function items() {
        const ev = X.events().filter(e => X.LGD_RE.test(e.title + ' ' + (e.ents || []).join(' '))).map(e => ({ t: toTime(e.date), when: e.date, title: e.title, type: e.type, src: e.src, url: e.url }));
        const pol = X.recs('policy').filter(r => X.LGD_RE.test(r.metric + ' ' + (r.note || ''))).map(r => ({ t: toTime(r.period), when: r.period, title: r.metric + (r.unit !== 'text' ? ': ' + JXC.recValue(r) : ''), type: 'Policy', src: r.src, url: r.url }));
        return [...ev, ...pol].filter(x => x.t).sort((a, b) => a.t - b.t);
      }
      function draw() {
        const all = items(), s0 = span === 'all' ? -Infinity : Date.UTC(+span, 0, 1), it = all.filter(x => x.t >= s0); clear(head);
        // Annual averages from the yearly records fill the years before the monthly series starts (same measure: value ÷ carats).
        const yearly = X.years(LGD).map(y => { const r = X.row(LGD, y, 'X', 'IND'); const pc = r && X.perCt(r[1], r[2]); return pc ? [Date.UTC(+y, 6, 1), Math.round(pc * 10) / 10] : null; }).filter(p => p && p[0] >= s0);
        const e = ent('ct:IND'), P = ppc(roll3(e.mon(LGD, 'X') || { v: [], q: [] }));
        const line = e.months.map((m, i) => [Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1, 15), P[i] == null ? null : Math.round(P[i] * 10) / 10]).filter(p => p[1] != null);
        ctx.sub(`${it.length} dated lab-grown events and rules · above them, India’s lab-grown export price per carat`);
        if (!it.length) { cb.empty('No events yet', 'They are part of the research ledger.'); lastTable = null; return; }
        const recent = it.filter(x => x.t >= Date.now() - 365 * 864e5).length;
        head.append(h('span', h('span.big', String(recent)), h('span.cap', ' in the past twelve months')), h('span.cap', 'Hover a dot for the headline; click it to open the source.'));
        const rowOf = x => EV_ROWS.findIndex(r => r[1].test(x.type));
        const t0 = span === 'all' ? Math.min(it[0].t, line.length ? line[0][0] : Infinity) : s0, t1 = Date.now() + 30 * 864e5;
        cb.show(E.base({
          title: [X.ttl('India lab-grown polished exports, US$ a carat: line = three-month sums, diamonds = whole-year averages', 0), X.ttl('Events', '44%')],
          grid: [{ left: 128, right: 18, top: 22, height: '28%', containLabel: false }, { left: 128, right: 18, top: '50%', bottom: 26, containLabel: false }],
          axisPointer: { link: [{ xAxisIndex: 'all' }] },
          tooltip: E.tip({ trigger: 'item', formatter: p => { if (p.seriesName === 'Annual average') return E.tt(new Date(p.value[0]).getUTCFullYear() + ', whole year', [{ color: C.s1, name: 'India lab-grown export price, annual average', value: '$' + fmt.n(p.value[1], 1) + ' a carat' }]); if (p.seriesType === 'line') return E.tt(fmt.month(new Date(p.value[0]).toISOString().slice(0, 7)), [{ color: C.s1, name: 'India lab-grown export price', value: '$' + fmt.n(p.value[1], 1) + ' a carat' }]); const x = p.data.x; return E.tt(String(x.when) + ' · ' + x.type, [{ name: x.title.length > 140 ? x.title.slice(0, 138) + '…' : x.title, value: '' }], x.src ? 'Source: ' + x.src : ''); } }),
          xAxis: [E.time({ gridIndex: 0, min: t0, max: t1, axisLabel: { show: false } }), E.time({ gridIndex: 1, min: t0, max: t1 })],
          yAxis: [E.val({ gridIndex: 0, splitNumber: 2, scale: true, axisLabel: { formatter: v => '$' + v } }), E.cat(EV_ROWS.map(r => r[0]), { gridIndex: 1, inverse: true, axisLabel: { width: 118, overflow: 'break', interval: 0 }, splitLine: { show: true, lineStyle: { color: C.line } } })],
          series: [E.line('India lab-grown export price', line, C.s1, { xAxisIndex: 0, yAxisIndex: 0, connectNulls: false }),
            { type: 'scatter', name: 'Annual average', xAxisIndex: 0, yAxisIndex: 0, symbol: 'diamond', symbolSize: 10, itemStyle: { color: C.s1, borderColor: C.bg_1, borderWidth: 1.5 }, data: yearly, z: 4 },
            { type: 'scatter', name: 'Events', xAxisIndex: 1, yAxisIndex: 1, symbolSize: 9, itemStyle: { color: C.ink_2, borderColor: C.bg_1, borderWidth: 1.5, opacity: 0.9 }, emphasis: { itemStyle: { color: C.ink_1 } }, cursor: 'pointer', data: it.map(x => ({ value: [x.t, Math.max(0, rowOf(x))], x })) }],
        }));
        if (cb.ch.chart && !cb.bound) { cb.bound = true; cb.ch.chart.on('click', p => { const u = p.data && p.data.x && p.data.x.url; if (u && /^https?:\/\//.test(u)) window.open(u, '_blank', 'noopener'); }); }
        lastTable = { cols: [{ t: 'When', l: 1 }, { t: 'Type', l: 1 }, { t: 'What happened', l: 1, wrap: 1 }, { t: 'Source', l: 1 }], sort: 0, rows: it.map(x => [{ v: x.t, t: String(x.when) }, x.type, x.title, { v: x.src, el: JXC.srcLink(x.src || 'source', x.url) }]) };
        ctx.foot('Events: the research ledger’s dated items that mention lab-grown, synthetic, CVD, HPHT or Lightbox, plus policy records. Price: India’s own export records, UN Comtrade. ', X.SRC());
      }
      draw();
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     LEU: Europe month by month (Eurostat): the freshest official carats
     ====================================================================== */
  JXC.define({
    id: 'lgdEU', code: 'LEU', title: 'Europe month by month', keys: 'europe month by month lab-grown and natural eurostat eu europe belgium antwerp monthly carats euros share lab grown natural partners', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      if (!EU) { ctx.body.append(JXC.empty('No EU figures yet', 'They are collected from Eurostat on the next data run.')); return {}; }
      let view = store.get('leu.view', 'share'), who = store.get('leu.who', 'EXT'), lastTable = null;
      const whoBox = h('span'), head = h('div.headline');
      ctx.body.append(X.ctl(JXC.seg([['share', 'Lab-grown share'], ['ppc', '€ a carat'], ['val', 'Value'], ['part', 'By partner']], view, v => { view = v; store.set('leu.view', v); draw(); ctx.tableChanged(); }, 'View'), whoBox), head);
      const cb = X.chartBox(ctx);
      function draw() {
        const flow = JXC.state.flow, opts = [['EXT', 'EU, all members'], ...X.euMembers().map(w => [w, JXC.cname(w)])];
        if (!opts.some(o => o[0] === who)) who = 'EXT';
        clear(whoBox); clear(head);
        if (view !== 'part') whoBox.append(JXC.select(opts, who, v => { who = v; store.set('leu.who', v); draw(); ctx.tableChanged(); }, 'Where'));
        const months = EU.months, latest = months[months.length - 1];
        ctx.sub(`${view === 'part' ? 'EU' : X.euName(who)} · ${X.flowWord(flow)} · to ${fmt.month(latest)}`);
        if (view === 'part') {
          const ps = Object.entries(((EU.ext[LGD] || {})[flow]) || {}).filter(([k]) => k !== 'EXT').map(([iso, s]) => { const n = months.length, v = X.sum(s.v.slice(n - 12)), q = X.sum(s.q.slice(n - 12)), np = X.euSeries(NAT, flow, iso); const nv = np ? X.sum(np.v.slice(n - 12)) : null, nq = np ? X.sum(np.q.slice(n - 12)) : null; return { iso, v, q, pc: X.perCt(v, q), npc: X.perCt(nv, nq), nv }; }).filter(r => r.v > 0).sort((a, b) => a.v - b.v);
          const tot = ((EU.ext[LGD] || {})[flow] || {}).EXT, totV = tot ? X.sum(tot.v.slice(months.length - 12)) : null;
          if (totV) head.append(h('span', h('span.big', '€' + fmt.compact(totV)), h('span.cap', ` lab-grown polished ${flow === 'M' ? 'bought from' : 'sold to'} non-EU countries in the twelve months to ${fmt.month(latest)}`)));
          if (!ps.length) { cb.empty('No partner detail', ''); lastTable = null; return; }
          cb.show(E.base({
            grid: { top: 10, right: 70, left: 8 },
            tooltip: E.tip({ axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,.04)' } }, formatter: q => { const r = ps[[].concat(q)[0].dataIndex]; return E.tt(JXC.cname(r.iso) + ', twelve months', [{ color: C.s1, name: 'Lab-grown polished', value: '€' + fmt.compact(r.v) }, { name: 'Lab-grown € a carat', value: r.pc ? '€' + fmt.n(r.pc, 0) : 'not enough carats' }, { color: C.s2, name: 'Natural polished, same partner', value: r.nv ? '€' + fmt.compact(r.nv) : '–' }, { name: 'Natural € a carat', value: r.npc ? '€' + fmt.n(r.npc, 0) : '–' }, r.nv ? { name: 'Lab-grown share of the two', value: fmt.share(X.share(r.v, r.nv)) } : null]); } }),
            xAxis: E.val({ axisLabel: { formatter: v => '€' + fmt.compact(v) } }), yAxis: E.cat(ps.map(r => JXC.cname(r.iso))),
            series: [E.hbar('Lab-grown polished, last twelve months', ps.map(r => r.v), C.s1, { label: { show: true, position: 'right', color: C.ink_2, fontSize: 12, formatter: p => '€' + fmt.compact(p.value) } })],
          }));
          lastTable = { cols: [{ t: 'Partner', l: 1 }, { t: 'Lab-grown €', f: v => '€' + fmt.compact(v) }, { t: 'Lab-grown carats', f: v => fmt.compact(v) }, { t: 'Lab-grown € a carat', f: v => fmt.n(v, 0) }, { t: 'Natural €', f: v => '€' + fmt.compact(v) }, { t: 'Natural € a carat', f: v => fmt.n(v, 0) }], sort: 1, rows: ps.map(r => [JXC.cname(r.iso), r.v, r.q, r.pc, r.nv, r.npc]) };
          ctx.foot('EU (all 27 members) trade with each partner, last twelve months. Only the main partners are collected. ', X.EU_SRC());
          return;
        }
        const a = X.euSeries(LGD, flow, who), b = X.euSeries(NAT, flow, who);
        if (!a || !b) { cb.empty('Not enough data', ''); lastTable = null; return; }
        const A = roll3({ v: a.v, q: a.q }), B = roll3({ v: b.v, q: b.q });
        const vs = A.v.map((v, i) => X.share(v, B.v[i])), qs = A.q.map((q, i) => (q >= 3 * X.MINCT && B.q[i] >= 3 * X.MINCT ? X.share(q, B.q[i]) : null));
        const pa = ppc(A), pb = ppc(B);
        const [i0, i1] = cut(months, [vs, qs]), M = months.slice(i0, i1), sl = arr => arr.slice(i0, i1);
        const n = X.lastIdx(sl(vs));
        if (n >= 0) head.append(h('span', h('span.swatch', { style: { background: C.s1 } }), h('span.big', fmt.share(sl(vs)[n])), h('span.cap', ' of the value')), h('span', h('span.big', fmt.share(sl(qs)[n])), h('span.cap', ` of the carats, three months to ${fmt.month(M[n])}`)));
        const xa = E.cat(M.map(X.mShort), { boundaryGap: false });
        const tipRows = i => [{ color: C.s1, name: 'Lab-grown value', value: '€' + fmt.compact(sl(A.v)[i]) }, { color: C.s2, name: 'Natural value', value: '€' + fmt.compact(sl(B.v)[i]) }, { name: 'Lab-grown carats', value: fmt.compact(sl(A.q)[i]) }, { name: 'Natural carats', value: fmt.compact(sl(B.q)[i]) }, { name: 'Lab-grown € a carat', value: perCtTxt('€', sl(pa)[i]) }, { name: 'Natural € a carat', value: perCtTxt('€', sl(pb)[i]) }, { name: 'Share of value / carats', value: fmt.share(sl(vs)[i]) + ' / ' + fmt.share(sl(qs)[i]) }];
        const tip = E.tip({ formatter: ps => E.tt('Three months to ' + fmt.month(M[[].concat(ps)[0].dataIndex]), tipRows([].concat(ps)[0].dataIndex)) });
        if (view === 'share') cb.show(E.base({ legend: E.legend(), grid: { top: 34, right: 18 }, tooltip: tip, xAxis: xa, yAxis: E.val({ min: 0, axisLabel: { formatter: X.pctAx } }), series: [E.line('Share of value', sl(vs), C.s1, { connectNulls: false }), E.line('Share of carats', sl(qs), C.s1, { connectNulls: false, lineStyle: { type: [6, 4] } })] }));
        else if (view === 'ppc') cb.show(E.base({ legend: E.legend(), grid: { top: 34, right: 18 }, tooltip: tip, xAxis: xa, yAxis: E.val({ type: 'log', logBase: 10, axisLabel: { formatter: v => '€' + fmt.compact(v) } }), series: [E.line('Lab-grown polished', sl(pa), C.s1, { connectNulls: false }), E.line('Natural polished', sl(pb), C.s2, { connectNulls: false })] }));
        else cb.show(E.base({
          title: [X.ttl('Lab-grown polished, € (three-month sums)', 2), X.ttl('Natural polished, €', '50%')], legend: undefined,
          grid: [{ left: 60, right: 18, top: 22, bottom: '56%' }, { left: 60, right: 18, top: '58%', bottom: 24 }], axisPointer: { link: [{ xAxisIndex: 'all' }] }, tooltip: tip,
          xAxis: [E.cat(M.map(X.mShort), { gridIndex: 0, boundaryGap: false, axisLabel: { show: false } }), E.cat(M.map(X.mShort), { gridIndex: 1, boundaryGap: false })],
          yAxis: [E.val({ gridIndex: 0, splitNumber: 3, axisLabel: { formatter: v => '€' + fmt.compact(v) } }), E.val({ gridIndex: 1, splitNumber: 3, axisLabel: { formatter: v => '€' + fmt.compact(v) } })],
          series: [E.bar('Lab-grown polished', sl(A.v), C.s1, { xAxisIndex: 0, yAxisIndex: 0, barMaxWidth: 10 }), E.bar('Natural polished', sl(B.v), C.s2, { xAxisIndex: 1, yAxisIndex: 1, barMaxWidth: 10 })],
        }));
        lastTable = { cols: [{ t: 'Three months to', l: 1 }, { t: 'Lab-grown €', f: v => '€' + fmt.compact(v) }, { t: 'Natural €', f: v => '€' + fmt.compact(v) }, { t: 'Lab-grown carats', f: v => fmt.compact(v) }, { t: 'Natural carats', f: v => fmt.compact(v) }, { t: 'Share of value', f: v => fmt.share(v) }, { t: 'Share of carats', f: v => fmt.share(v) }, { t: 'Lab-grown € a carat', f: v => fmt.n(v, 1) }, { t: 'Natural € a carat', f: v => fmt.n(v, 0) }], sort: 0, rows: M.map((m, i) => [{ v: m, t: fmt.month(m) }, sl(A.v)[i], sl(B.v)[i], sl(A.q)[i], sl(B.q)[i], sl(vs)[i], sl(qs)[i], sl(pa)[i], sl(pb)[i]]) };
        const cl = EU.cleaning;
        ctx.foot(`Trade with countries outside the EU (CN 7104 91 00 against 7102 39 00), in euros and carats, three-month sums; the EU total adds up all 27 members. Carat shares need a real carat figure on both sides in all three months and at least ${fmt.n(3 * X.MINCT)} carats, otherwise the line has a gap. ` + (cl ? `Left out: ${fmt.n(cl.outliers)} member-month carat cells more than 10 times away from that series’ usual value per carat (coding slips), and EU months where members reporting carats cover under 90% of the value. ` : ''), X.EU_SRC());
      }
      draw();
      ctx.on((s, keys) => { if (keys.includes('flow')) { draw(); ctx.tableChanged(); } });
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     LSC: a scenario calculator: the reader's own assumptions on top of sourced starting values
     ====================================================================== */
  JXC.define({
    id: 'lgdCalc', code: 'LSC', title: 'What if: your own assumptions', keys: 'what if your own price and volume assumptions scenario calculator what if forecast assumptions price fall volume growth india exports', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      const base = JXC.research.find(r => r.id === 'ind-fy2526-lgd-exports') || JXC.research.find(r => r.sec === 'india_exports' && /lab-grown/i.test(r.metric) && /^FY\d{4}-\d{2}$/.test(r.period || ''));
      const avg = JXC.research.find(r => r.sec === 'lgd_prices' && /export value of polished lab-grown diamonds from India/i.test(r.metric) && r.period === (base && base.period)) || JXC.research.find(r => r.sec === 'lgd_prices' && /India/i.test(r.metric) && r.unit === 'usd per carat');
      if (!base || !avg) { ctx.body.append(JXC.empty('No starting figures', 'The calculator needs India’s lab-grown export value and average price from the research ledger.')); return {}; }
      let p = store.get('lsc.p', -15), q = store.get('lsc.q', 10), n = store.get('lsc.n', 4), lastTable = null;
      const num = (val, set, lab, unit, min, max) => { const i = h('input.lsc-num', { type: 'text', inputMode: 'numeric', value: String(val), maxLength: 4, 'aria-label': lab + ' (' + unit + ', ' + min + ' to ' + max + ')', title: min + ' to ' + max, oninput: JXC.debounce(() => { const raw = i.value.replace(/[^0-9.\-−]/g, '').replace('−', '-'); if (raw === '' || raw === '-') return; const v = Math.max(min, Math.min(max, Number(raw))); if (isFinite(v)) { set(v); draw(); ctx.tableChanged(); } }, 250), onblur: () => { i.value = String(cur()); } }); const cur = () => (lab === 'Years' ? n : lab.startsWith('Price') ? p : q); return h('label.lsc-f', h('span', lab), h('span.lsc-box', i, h('span.lsc-u', unit))); };
      const head = h('div.headline');
      ctx.body.append(X.ctl(h('span.lab', 'Your assumptions:'), num(p, v => { p = v; store.set('lsc.p', v); }, 'Price a carat', '% a year', -60, 60), num(q, v => { q = v; store.set('lsc.q', v); }, 'Carats', '% a year', -60, 150), num(n, v => { n = Math.round(v); store.set('lsc.n', n); }, 'Years', 'years', 1, 6)), head);
      const cb = X.chartBox(ctx);
      const ct0 = base.value / avg.value;
      function draw() {
        const rows = [{ k: 0, label: base.period, v: base.value, ct: ct0, pc: avg.value }];
        for (let k = 1; k <= n; k++) { const prev = rows[k - 1], pc = prev.pc * (1 + p / 100), ct = prev.ct * (1 + q / 100); rows.push({ k, label: 'Year ' + k, v: pc * ct, ct, pc }); }
        const last = rows[rows.length - 1], need = (1 / (1 + p / 100) - 1) * 100;
        ctx.sub('India’s lab-grown polished exports, starting from published figures, then your assumptions');
        clear(head).append(h('span', h('span.big', fmt.usd(last.v)), h('span.cap', ` after ${n} year${n > 1 ? 's' : ''} `), JXC.delta((last.v / base.value - 1) * 100, 0)),
          h('span.cap', p < 0 ? `with prices falling ${fmt.n(-p, 0)}% a year, carats must grow ${fmt.n(need, 1)}% a year just for value to stand still` : `with prices rising ${fmt.n(p, 0)}% a year, value holds even if carats fall ${fmt.n(-need, 1)}% a year`));
        cb.show(E.base({
          grid: { top: 18, right: 18 },
          tooltip: E.tip({ axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,.04)' } }, formatter: ps => { const r = rows[[].concat(ps)[0].dataIndex]; return E.tt(r.k ? r.label + ' (your assumptions)' : r.label + ' (published)', [{ color: C.s1, name: 'Export value', value: fmt.usd(r.v) }, { name: 'Carats', value: fmt.compact(r.ct) }, { name: 'Price a carat', value: '$' + fmt.n(r.pc, 2) }]); } }),
          xAxis: E.cat(rows.map(r => r.label)), yAxis: E.val({ axisLabel: { formatter: v => fmt.usd(v) } }),
          series: [E.bar('Export value', rows.map(r => ({ value: Math.round(r.v), itemStyle: r.k ? { decal: X.HATCH } : {} })), C.s1, { barMaxWidth: 46, markLine: E.ref(base.value, 'start') })],
        }));
        lastTable = { cols: [{ t: 'Year', l: 1 }, { t: 'Export value', f: v => fmt.usd(v) }, { t: 'Carats', f: v => fmt.compact(v) }, { t: 'US$ a carat', f: v => fmt.n(v, 2) }, { t: 'Basis', l: 1 }], sort: -1, rows: rows.map(r => [r.label, r.v, r.ct, r.pc, r.k ? 'your assumption' : 'published']) };
        ctx.foot(h('span', 'Start: ', fmt.usd(base.value), ' (', JXC.srcLink(base.src || 'GJEPC', base.url), ', ', base.period, ') at $', fmt.n(avg.value, 2), ' a carat (', JXC.srcLink(avg.src || 'source', avg.url), '), so about ', fmt.compact(ct0), ' carats. Hatched bars are arithmetic on your inputs, not a forecast.'));
      }
      draw();
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     LSZ: stone sizes: what is published, a value-per-carat proxy, and what customs codes record
     ====================================================================== */
  const STONE_COL = s => (/lab-grown/i.test(s) ? C.s1 : /natural/i.test(s) ? C.s2 : C.ink_2);
  JXC.define({
    id: 'lgdSizes', code: 'LSZ', title: 'Stone sizes', keys: 'stone size carat weight centre stone engagement ring average median melee size band value per carat proxy customs codes 0.5 carat schedule b hts', w: 12, h: 8, minW: 4, minH: 6,
    render(ctx) {
      ctx.body.classList.add('xlg');
      let view = store.get('lsz.view', 'pub'), gk = store.get('lsz.g', ''), lastTable = null;
      const head = h('div.headline'), gBox = h('span'), note = h('div.scroll', { style: { display: 'none', padding: '4px 18px 12px', fontSize: '13px', lineHeight: '1.5', color: C.ink_2 } });
      ctx.body.append(X.ctl(JXC.seg([['pub', 'Published sizes'], ['proxy', 'Value per carat (proxy)'], ['codes', 'What customs records']], view, v => { view = v; store.set('lsz.view', v); draw(); ctx.tableChanged(); }, 'View'), gBox), head, note);
      const cb = X.chartBox(ctx);
      // Published size figures: one group per measure and basis, one line per kind of stone.
      const sizeRecs = () => JXC.research.filter(r => isNum(r.value) && r.unit === 'carats' && (r.sec === 'stone_sizes' || (r.sec === 'demand' && /diamond size/i.test(r.metric))));
      const groupOf = r => { const e = r.extra || {}; return e.measure ? e.measure + ' · ' + e.basis : r.metric; };
      const stoneOf = r => { const e = r.extra || {}; return e.stone || (/lab-grown/i.test(r.metric) ? 'lab-grown' : /natural/i.test(r.metric) ? 'natural' : 'all diamonds'); };
      function pub() {
        const recs = sizeRecs(), groups = [...new Set(recs.map(groupOf))].sort((a, b) => recs.filter(r => groupOf(r) === b).length - recs.filter(r => groupOf(r) === a).length);
        if (!groups.length) { cb.empty('No published size figures yet', 'They are part of the research ledger.'); lastTable = null; return; }
        if (!groups.includes(gk)) gk = groups[0];
        gBox.append(JXC.select(groups.map(g => [g, g]), gk, v => { gk = v; store.set('lsz.g', v); draw(); ctx.tableChanged(); }, 'Measure'));
        const R = recs.filter(r => groupOf(r) === gk).map(r => ({ r, y: X.periodYear(r.period), s: stoneOf(r) })).filter(x => x.y).sort((a, b) => a.y - b.y);
        const stones = ['lab-grown', 'natural', 'all diamonds'].filter(s => R.some(x => x.s === s)), years = [...new Set(R.map(x => x.y))];
        ctx.sub(`${gk} · ${R.length} published figure${R.length === 1 ? '' : 's'}, carats · click a dot for its source`);
        const lastY = years[years.length - 1];
        for (const s of stones) { const x = R.filter(q => q.s === s && q.y === lastY)[0]; if (x) head.append(h('span', h('span.swatch', { style: { background: STONE_COL(s) } }), h('span.cap', s + ' '), h('b', fmt.n(x.r.value, 2) + ' ct'), h('span.cap', ' ' + x.r.period))); }
        const at = (s, y) => { const x = R.find(q => q.s === s && q.y === y); return x ? { value: x.r.value, r: x.r } : null; };
        cb.show(E.base({
          legend: E.legend(), grid: { top: 34, right: 22 },
          tooltip: E.itemTip(p => { const r = p.data && p.data.r; if (!r) return ''; return E.tt(r.period, [{ color: STONE_COL(stoneOf(r)), name: stoneOf(r), value: fmt.n(r.value, 2) + ' carats' }, { name: 'Source', value: r.src }], 'Click to open the source'); }),
          xAxis: E.cat(years.map(y => { const p = R.find(x => x.y === y && !/^\d{4}$/.test(String(x.r.period).trim())); return p ? String(p.r.period).replace(/ Jan-Jun$/, ' H1') : String(y); })), yAxis: E.val({ min: 0, axisLabel: { formatter: v => v + ' ct' } }),
          series: stones.map(s => E.line(s.replace(/^./, c => c.toUpperCase()), years.map(y => at(s, y)), STONE_COL(s), { showSymbol: true, symbolSize: 8, connectNulls: true, lineStyle: { type: s === 'all diamonds' ? [5, 4] : 'solid' } })),
        }));
        if (cb.ch.chart) { cb.ch.chart.off('click'); cb.ch.chart.on('click', p => { const r = p.data && p.data.r; if (r && r.url) window.open(r.url, '_blank', 'noopener'); }); }
        lastTable = { cols: [{ t: 'Period', l: 1 }, { t: 'Stone', l: 1 }, { t: 'Carats', f: v => fmt.n(v, 2) }, { t: 'Measure', l: 1 }, { t: 'Source', l: 1 }], sort: 0, rows: R.map(x => [x.r.period, x.s, x.r.value, gk, { v: x.r.src, el: JXC.srcLink(x.r.src, x.r.url) }]) };
        ctx.foot('Only figures of the same measure from the same kind of source share a line: a survey average, an appraisal median and a retail-sales average are never joined. Each is the source’s own figure, as published. ');
      }
      // Proxy: export value per carat by exporter, natural against lab-grown polished.
      function proxy() {
        const y = [...X.years(LGD)].reverse().find(yy => ((X.tot(LGD, yy, 'X') || {}).top || []).filter(r => r[2] >= X.MINCT * 10).length >= 3) || X.years(LGD).slice(-1)[0];
        const pc = (code, iso) => { const r = X.row(code, y, 'X', iso); return r && r[2] >= X.MINCT * 10 ? X.perCt(r[1], r[2], X.MINCT * 10) : null; };
        const isos = [...new Set([LGD, NAT].flatMap(c => ((X.tot(c, y, 'X') || {}).top || []).filter(r => r[2] >= X.MINCT * 10).map(r => r[0])))];
        const big = iso => [NAT, LGD].reduce((s, c) => s + ((X.row(c, y, 'X', iso) || [0, 0])[1] || 0), 0);
        const R = isos.map(iso => ({ iso, n: pc(NAT, iso), l: pc(LGD, iso), t: big(iso) })).filter(r => isNum(r.n) || isNum(r.l)).sort((a, b) => b.t - a.t).slice(0, 12).sort((a, b) => (a.n || a.l) - (b.n || b.l));
        ctx.sub(`Exports · ${y} · average US$ a carat of polished stones, 12 largest exporters that report carats · a proxy, not a size`);
        if (!R.length) { cb.empty('Not enough data', 'Few exporters report carats.'); lastTable = null; return; }
        head.append(h('span.cap', 'Proxy: a higher value per carat usually means larger or better stones, but size and quality cannot be told apart in customs figures.'));
        cb.show(E.base({
          legend: E.legend(), grid: { top: 34, right: 22, left: 8 },
          tooltip: E.tip({ trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,.04)' } }, formatter: ps => { const r = R[[].concat(ps)[0].dataIndex]; return E.tt(JXC.cname(r.iso) + ', ' + y, [isNum(r.n) ? { color: C.s2, name: 'Natural polished', value: '$' + fmt.n(r.n, 0) + ' a carat' } : null, isNum(r.l) ? { color: C.s1, name: 'Lab-grown polished', value: '$' + fmt.n(r.l, 0) + ' a carat' } : null]); } }),
          xAxis: E.val({ type: 'log', logBase: 10, axisLabel: { formatter: v => '$' + fmt.compact(v) } }), yAxis: E.cat(R.map(r => JXC.cname(r.iso)), { axisLabel: { interval: 0 } }),
          series: [{ type: 'scatter', name: 'Natural polished', symbolSize: 11, itemStyle: { color: C.s2, borderColor: C.bg_1, borderWidth: 1.5 }, data: R.map((r, i) => [r.n, i]) },
            { type: 'scatter', name: 'Lab-grown polished', symbolSize: 11, itemStyle: { color: C.s1, borderColor: C.bg_1, borderWidth: 1.5 }, data: R.map((r, i) => [r.l, i]) }],
        }));
        lastTable = { cols: [{ t: 'Exporter', l: 1 }, { t: 'Natural US$/ct', f: v => fmt.n(v, 0) }, { t: 'Lab-grown US$/ct', f: v => fmt.n(v, 0) }], sort: 1, rows: R.map(r => [JXC.cname(r.iso), r.n, r.l]) };
        ctx.foot(`Each exporter’s own records: export value ÷ carats for polished natural (HS 7102.39) and lab-grown (HS 7104.91), ${y}, shown only with at least ${fmt.n(X.MINCT * 10)} carats; most hubs do not report lab-grown carats. One measure (US$ a carat) on a log scale. `, X.SRC());
      }
      // What customs codes record, the lines that exist, and what is missing.
      function codes() {
        cb.el.classList.add('hide');
        note.style.display = '';
        ctx.sub('Why trade statistics cannot show stone sizes, and what is published instead');
        const lines = JXC.research.filter(r => r.sec === 'stone_sizes' && r.unit === 'text');
        const gaps = (((D.research || {}).gaps) || []).filter(g => g.from === 'r6_sizes').map(g => g.text);
        clear(note).append(
          h('p', h('b', 'Customs codes do not record stone size. '), 'The six-digit HS codes used worldwide, the EU’s eight-digit CN codes and India’s ITC-HS codes split diamonds into rough and polished, natural and lab-grown, but not by weight. Only some national ten-digit lines go further.'),
          h('p', h('b', 'United States export schedule (Schedule B): '), ...lines.flatMap((r, i) => [i ? '; ' : '', h('span', r.where + ' ', h('span', { style: { color: C.ink_3 } }, (r.note || '').replace(/^Statistical line as written: /, '').replace(/\.$/, ''))), ' ']), ' ', JXC.srcLink('US Census Bureau', lines[0] && lines[0].url), '. Natural polished is split at half a carat; lab-grown polished is counted in pieces with no size split.'),
          h('p', h('b', 'What would be needed: '), (JXC.data.census ? 'US imports by the 0.5-carat lines are now read from the US Census Bureau (see the card “US imports by stone size” below); still missing are size-band statistics' : 'a free US Census API key to read US trade by the 0.5-carat lines; size-band statistics') + ' from GJEPC or India’s Commerce Ministry, which publish only total carats and value per carat.'),
          gaps.length ? h('div', h('b', 'Looked for and not found:'), h('ul', { style: { margin: '4px 0 0 18px', padding: 0 } }, gaps.map(t => h('li', t)))) : '');
        lastTable = { cols: [{ t: 'Line', l: 1 }, { t: 'As written', l: 1, wrap: 1 }, { t: 'Source', l: 1 }], sort: -1, rows: lines.map(r => [r.where, r.note, { v: r.src, el: JXC.srcLink(r.src, r.url) }]) };
        ctx.foot('US Census Bureau Schedule B (2022 edition) and the research ledger’s list of gaps. ');
      }
      function draw() {
        clear(head); clear(gBox); note.style.display = 'none';
        if (view === 'proxy') proxy(); else if (view === 'codes') codes(); else pub();
      }
      draw();
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ---------- the workspace ---------- */
  JXC.addWorkspace({
    id: 'lgd', name: 'Lab-grown', icon: 'lab', filters: ['trade'],
    desc: 'Lab-grown diamonds against natural ones: share of trade, price per carat, who grows and buys, rules and estimates.',
    layout: [
      ['lgdShare', 0, 0, 6, 8], ['lgdPrice', 6, 0, 6, 8],
      ['lgdPV', 0, 8, 6, 8], ['lgdWho', 6, 8, 6, 8],
      ['lgdTimeline', 0, 16, 12, 8],
      ['lgdPipe', 0, 24, 6, 8], ['lgdDep', 6, 24, 6, 8],
      ['lgdSubst', 0, 32, 6, 8], ['lgdSpread', 6, 32, 6, 8],
      ['lgdEU', 0, 40, 6, 8], ['lgdPoints', 6, 40, 6, 8],
      ['lgdMarket', 0, 48, 6, 8], ['lgdCalc', 6, 48, 6, 8],
      ['lgdSizes', 0, 56, 12, 8],
    ],
  }, 'trade');
})();
