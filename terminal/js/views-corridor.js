/* Country trade: is there evidence of pressure on cutters, and where did shipments move? Default India, natural: rough
   imports (HS 7102.31) against polished exports (HS 7102.39), US$ and carats in separate rows, three months against the
   same three a year earlier at the latest month both are on file; which one led; what a stock calculation would still
   need; where the polished goods went, with each partner's own report beside the reporter's; the trade body's monthly
   figures against customs; and the policy timeline. Lab-grown uses 7104.21 and 7104.91. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, C, E, store } = JXC;
  const D = JXC.data || {}, T = D.trade || {}, R = D.research || {};
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const plab = p => { const m = /^(\d{4})-(\d{2})$/.exec(String(p || '')); return m ? MON[+m[2] - 1] + ' ' + m[1] : String(p || ''); };
  const PAIRS = { nat: { rough: '710231', pol: '710239', name: 'natural', gjepc: 'gjepc_cpd_exports-monthly' }, lab: { rough: '710421', pol: '710491', name: 'lab-grown', gjepc: 'gjepc_lgd_exports-monthly' } };
  // The selection is shared with Diamond prices (JXC.mkSel): stone type, reporting country and time window.
  const st = () => { const m = JXC.mkSel ? JXC.mkSel() : { iso: 'IND', track: 'nat', months: 24 }; return { iso: m.iso, tr: m.track, months: m.months }; };
  const setSt = p => JXC.mkSet(Object.assign({}, p.iso ? { iso: p.iso } : {}, p.tr ? { track: p.tr } : {}, p.months ? { months: p.months } : {}));
  const mon = (cmd, flow, iso) => (((T.monthly || {})[cmd] || {})[flow] || {})[iso] || null;
  const months = T.months || [];
  const on = (ctx, draw) => ctx.on((s, keys) => { if (keys.includes('mkSel')) draw(); });
  const reporters = () => { const a = new Set(); for (const pr of Object.values(PAIRS)) { for (const i of Object.keys(((T.monthly || {})[pr.rough] || {}).M || {})) a.add(i); for (const i of Object.keys(((T.monthly || {})[pr.pol] || {}).X || {})) a.add(i); } return [...a].sort((x, y) => JXC.cname(x).localeCompare(JXC.cname(y))); };
  const SRC = () => [h('span', 'Source: '), JXC.srcLink('UN Comtrade', T.sourceUrl || 'https://comtradeplus.un.org/'), JXC.kindTag('official')];
  // The latest month both runs have a value for: the comparison stops there, later unmatched months are listed apart.
  function common(a, b) { let i = months.length - 1; while (i >= 0 && !(a && b && isNum(a.v[i]) && isNum(b.v[i]))) i--; return i; }
  const addMonth = (p, k) => { const t = +String(p).slice(0, 4) * 12 + +String(p).slice(5, 7) - 1 + k; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
  const sum = (arr, a, b) => { let t = 0; for (let k = a; k <= b; k++) { if (!arr || !isNum(arr[k])) return null; t += arr[k]; } return t; };
  const ch = (a, b) => isNum(a) && isNum(b) && b ? (a / b - 1) * 100 : null;

  /* ---------- header ---------- */
  JXC.define({ id: 'crHead', code: 'HDG', title: 'Country trade', kind: 'head', open: false, keys: 'country trade corridor reporter', w: 12, h: 1, minW: 2, minH: 1,
    render(ctx) {
      const s = st();
      const sel = JXC.select(reporters().map(i => [i, JXC.cname(i)]), s.iso, v => setSt({ iso: v }), 'Reporting country');
      const seg = JXC.seg([['nat', 'Natural'], ['lab', 'Lab-grown']], s.tr, v => setSt({ tr: v }), 'Which diamonds');
      const note = h('span.x');
      const paint = () => { const x = st(), p = PAIRS[x.tr]; note.textContent = `Rough imports HS ${p.rough.slice(0, 4)}.${p.rough.slice(4)} against polished exports HS ${p.pol.slice(0, 4)}.${p.pol.slice(4)} · customs values in US$ (exports FOB, imports CIF) and reported carats · UN Comtrade, data to ${plab(T.latestMonth || months[months.length - 1])} · a country's own report wins over a partner's mirror.`; };
      paint();
      const wsel = JXC.select([[12, '12 months'], [24, '24 months'], [36, '36 months']], st().months, v => setSt({ months: +v }), 'Time window');
      ctx.body.append(h('div.hd.dp-hd', h('span.t', 'Country trade'), sel, seg, wsel, h('button.linkbtn', { type: 'button', title: 'Same stone type and window, in Diamond prices', onclick: () => JXC.grid.open('dprices') }, 'Diamond prices →'), note));
      on(ctx, () => { seg.setValue(st().tr); paint(); });
      return {};
    } });

  /* ---------- the matched comparison, shared by the screen and the supplier brief ----------
     Four flows where the data permit: rough imports and exports (7102.31 / 7104.21), polished imports and exports
     (7102.39 / 7104.91). The comparison ends at the latest month that rough imports and polished exports both have,
     and sets three months against the same three a year earlier, in US$ and carats separately. */
  const FLOWS = (p) => [['Rough imports', p.rough, 'M'], ['Rough exports', p.rough, 'X'], ['Polished imports', p.pol, 'M'], ['Polished exports', p.pol, 'X']];
  function matched(iso, tr, endShift) {
    const p = PAIRS[tr], r = mon(p.rough, 'M', iso), x = mon(p.pol, 'X', iso);
    let i = common(r, x) - (endShift || 0); if (i < 14) return null;
    const ya = i - 12;
    const rows = FLOWS(p).flatMap(([name, cmd, fl]) => { const m = mon(cmd, fl, iso); return [['US$', 'v'], ['carats', 'c']].map(([u, k]) => {
      const now = m ? sum(m[k], i - 2, i) : null, then = m ? sum(m[k], ya - 2, ya) : null;
      return { name: name + ', ' + u, cmd, fl, k, unit: u, now, then, chg: ch(now, then), have: !!m }; }); });
    return { i, ya, from: months[i - 2], to: months[i], fromY: months[ya - 2], toY: months[ya], rows, p };
  }
  // The growth gap the brief's supplier question uses: rough import volume growth minus polished export volume growth.
  function gapOf(mt) { if (!mt) return null; const ri = mt.rows.find(r => r.name === 'Rough imports, carats'), px = mt.rows.find(r => r.name === 'Polished exports, carats'); return ri && px && isNum(ri.chg) && isNum(px.chg) ? { ri, px, gap: ri.chg - px.chg } : null; }
  JXC.corridor = { matched, gapOf, mon, months: () => months, PAIRS };

  /* ---------- top: the four flows, aligned ---------- */
  JXC.define({ id: 'crTop', code: 'CRT', title: 'Rough and polished, in and out, month by month', keys: 'rough imports exports polished monthly carats value three months coverage', w: 8, h: 8, minW: 4, minH: 5,
    render(ctx) {
      const e1 = h('div.chart.dp-half'), e2 = h('div.chart.dp-half'), tb = h('div.dp-tbl');
      ctx.body.append(e1, e2, tb);
      const c1 = JXC.makeChart(e1), c2 = JXC.makeChart(e2); let tab = null;
      const draw = () => {
        clear(tb); const s = st(), p = PAIRS[s.tr];
        const fl = FLOWS(p).map(([n, cmd, f], j) => ({ n, m: mon(cmd, f, s.iso), col: [C.s4, C.s5, C.s3, C.s1][j] }));
        if (!fl.some(x => x.m)) { tb.append(JXC.empty('No monthly customs figures for ' + JXC.cname(s.iso), 'Pick another country.')); c1.set({}, true); c2.set({}, true); ctx.sub(''); return; }
        const xs = months.slice(-s.months), off = months.length - xs.length, cut = a => a ? a.slice(off) : xs.map(() => null);
        const opt = (title, k, f) => E.base({ legend: E.legend(), grid: { top: 30, bottom: 18 }, title: { text: title, textStyle: { fontSize: 12, color: C.ink_2, fontWeight: 500 }, right: 8, top: 0 }, tooltip: E.axisTip(v => v == null ? 'not reported' : f(v)), xAxis: E.cat(xs.map(plab)), yAxis: E.val({ axisLabel: { formatter: f } }),
          series: fl.filter(x => x.m).map(x => E.line(x.n, cut(x.m[k]), x.col, { showSymbol: false, connectNulls: false })) });
        c1.set(opt('US$', 'v', v => fmt.usd(v))); c2.set(opt('Carats', 'c', v => fmt.compact(v) + ' ct'));
        const mt = matched(s.iso, s.tr);
        if (!mt) { tb.append(h('p.dp-txt', 'Fewer than fifteen months where rough imports and polished exports are both on file, so no three-month comparison is made.')); ctx.sub(JXC.cname(s.iso)); tab = null; return; }
        const later = months.slice(mt.i + 1).filter((m0, k) => fl.some(x => x.m && isNum(x.m.v[mt.i + 1 + k])));
        const cov = x => { const m = x.m; if (!m) return 'not reported'; const n = xs.filter((_, j) => isNum(m.v[off + j])).length; return n + ' of ' + xs.length + ' months'; };
        tab = { cols: [{ t: 'Measure', l: 1 }, { t: 'HS', l: 1 }, { t: mt.fromY + ' to ' + mt.toY }, { t: mt.from + ' to ' + mt.to }, { t: 'Change, %' }], rows: mt.rows.map(z => [z.name, z.cmd, isNum(z.then) ? z.then : '', isNum(z.now) ? z.now : '', isNum(z.chg) ? z.chg : '']) };
        const fmtU = z => v => z.k === 'v' ? fmt.usd(v) : fmt.compact(v) + ' ct';
        tb.append(h('table.t', h('thead', h('tr', h('th.l', 'Three months, ' + JXC.cname(s.iso) + ' reports, partner World'), h('th', plab(mt.fromY) + '–' + plab(mt.toY)), h('th', plab(mt.from) + '–' + plab(mt.to)), h('th', 'Change'))),
          h('tbody', mt.rows.map(z => h('tr', h('td.l', z.name, h('span.br-d', ' · HS ' + z.cmd)), h('td.num', isNum(z.then) ? fmtU(z)(z.then) : z.have ? 'not reported' : 'no data'), h('td.num.br-now', isNum(z.now) ? fmtU(z)(z.now) : z.have ? 'not reported' : 'no data'), h('td.num', isNum(z.chg) ? fmt.pct(z.chg) : '–'))))),
          h('p.dp-txt.muted', 'Coverage in the chart window: ' + fl.map(x => x.n.toLowerCase() + ' ' + cov(x)).join('; ') + '.' + (later.length ? ' Later months with only some flows on file, left out of the comparison: ' + later.map(plab).join(', ') + '.' : '')));
        ctx.sub(JXC.cname(s.iso) + ' · ' + p.name + ' · matched to ' + plab(mt.to) + ' · ' + s.months + '-month chart');
        ctx.foot(...SRC(), h('span', 'Customs values as declared: exports FOB, imports CIF, in US$; carats as reported. Values and carats are charted separately. Rough exports and polished imports are shown where the country reports them.'));
        ctx.tableChanged();
      };
      draw(); on(ctx, draw);
      return { resize: () => { c1.resize(); c2.resize(); }, destroy: () => { c1.dispose(); c2.dispose(); }, table: () => tab };
    } });

  /* ---------- the commercial question: volume growth that outruns shipments ---------- */
  JXC.define({ id: 'crAsk', code: 'CRQ', title: 'The question for suppliers', keys: 'growth gap rough polished volume inventory question supplier', w: 4, h: 8, minW: 3, minH: 4,
    render(ctx) {
      const box = h('div.scroll.dp-txt'); ctx.body.append(box);
      const draw = () => {
        clear(box); const s = st(), mt = matched(s.iso, s.tr), g = gapOf(mt);
        if (!g) { box.append(h('p', 'Rough import and polished export carats are not both on file for ' + JXC.cname(s.iso) + ' over fifteen months, so the gap cannot be worked out.')); ctx.sub(''); return; }
        const val = r => mt.rows.find(z => z.name === r);
        const w1 = gapOf(matched(s.iso, s.tr, 1)), w2 = gapOf(matched(s.iso, s.tr, 2));
        box.append(h('p', h('b', plab(mt.from) + ' to ' + plab(mt.to) + ', against the same months a year earlier: '), 'rough imports by volume ' + fmt.pct(g.ri.chg) + ', polished exports by volume ' + fmt.pct(g.px.chg) + '. By value: rough imports ' + fmt.pct((val('Rough imports, US$') || {}).chg) + ', polished exports ' + fmt.pct((val('Polished exports, US$') || {}).chg) + '.'),
          h('p', 'Growth gap (Carat Capital calculation): ' + fmt.pct(g.ri.chg) + ' − ' + fmt.pct(g.px.chg) + ' = ', h('b', (g.gap >= 0 ? '+' : '−') + fmt.n(Math.abs(g.gap), 1) + ' percentage points'), '. Rough is coming in faster than polished goes out.'),
          h('h4', 'The two windows before (each overlaps this one)'),
          ...[[w1, 1], [w2, 2]].map(([w, k]) => h('p', w ? plab(matched(s.iso, s.tr, k).from) + ' to ' + plab(matched(s.iso, s.tr, k).to) + ': ' + (w.gap >= 0 ? '+' : '−') + fmt.n(Math.abs(w.gap), 1) + ' points (shares ' + (3 - k) + ' month' + (3 - k === 1 ? '' : 's') + ' with this window)' : 'not on file')),
          h('h4', 'Ask suppliers'), h('p', 'How old is the polished stock you are offering? Have orders been delayed or cancelled, and in which sizes? What discount to the asking price are you giving now?'),
          h('h4', 'What this cannot show'), h('p', 'Customs flows cannot establish inventory: yields from rough to polished, the timing between import and export, domestic sales and goods returned all sit between the two. Treat the gap as a reason to ask, not a stock figure.'),
          h('h4', 'Next check'), h('p', 'The customs figures for ' + plab(addMonth(mt.to, 1)) + ', and GJEPC\u2019s next monthly report.'));
        ctx.sub(JXC.cname(s.iso) + ' · ' + plab(mt.to));
      };
      draw(); on(ctx, draw); return { evidence: () => null };
    } });

  /* ---------- right of the top: which led, and what a stock calculation still needs ---------- */
  JXC.define({ id: 'crLead', code: 'CRL', title: 'Which moved first, and what is missing', keys: 'lead lag correlation stock inventory missing inputs', w: 4, h: 8, minW: 3, minH: 4,
    render(ctx) {
      const box = h('div.scroll.dp-txt'); ctx.body.append(box);
      const draw = () => {
        clear(box); const s = st(), p = PAIRS[s.tr], r = mon(p.rough, 'M', s.iso), x = mon(p.pol, 'X', s.iso);
        // Change on a year earlier for each month, then the correlation with rough shifted 0 to 6 months ahead (calculated here).
        const yoy = a => months.map((m, k) => k >= 12 && a && isNum(a.v[k]) && isNum(a.v[k - 12]) && a.v[k - 12] ? a.v[k] / a.v[k - 12] - 1 : null);
        const ry = yoy(r), xy = yoy(x), corr = lag => { const xs = [], ys = []; for (let k = lag; k < months.length; k++) if (isNum(ry[k - lag]) && isNum(xy[k])) { xs.push(ry[k - lag]); ys.push(xy[k]); } if (xs.length < 8) return null; const mx = xs.reduce((a, b) => a + b) / xs.length, my = ys.reduce((a, b) => a + b) / ys.length; let n = 0, dx = 0, dy = 0; for (let k = 0; k < xs.length; k++) { n += (xs[k] - mx) * (ys[k] - my); dx += (xs[k] - mx) ** 2; dy += (ys[k] - my) ** 2; } return dx && dy ? { r: n / Math.sqrt(dx * dy), n: xs.length } : null; };
        const cs = [0, 1, 2, 3, 4, 5, 6].map(l => ({ l, c: corr(l) })).filter(z => z.c);
        box.append(h('h4', 'Which moved first'));
        if (!cs.length) box.append(h('p', 'Too few months with a change on a year earlier for both runs (fewer than eight), so no lead or lag is worked out.'));
        else {
          const best = cs.slice().sort((a, b) => Math.abs(b.c.r) - Math.abs(a.c.r))[0];
          box.append(h('p', best.l === 0 ? 'Rough imports and polished exports moved together: the closest match is in the same month.' : 'Rough imports led polished exports by about ' + best.l + (best.l === 1 ? ' month' : ' months') + ': that shift gives the closest match.'),
            h('table.t', h('thead', h('tr', h('th.l', 'Rough ahead by'), h('th', 'Correlation'), h('th', 'Months'))), h('tbody', cs.map(z => h('tr' + (z === best ? '.sel' : ''), h('td.l', z.l + (z.l === 1 ? ' month' : ' months')), h('td.num', fmt.n(z.c.r, 2)), h('td.num', z.c.n))))),
            h('p.muted', 'Calculated here: the correlation of the change on a year earlier in each month’s value, with rough imports shifted ahead. Over two years of monthly data this is a pointer, not a proof.'));
        }
        const have = k => !!k;
        box.append(h('h4', 'What a stock calculation still needs'),
          h('p', 'Rough in and polished out alone cannot give the stock held by cutters. Not on file: opening stocks, domestic sales of polished, yield from rough to polished, goods returned unsold.'),
          h('p', 'On file for ' + JXC.cname(s.iso) + ': ' + [['rough imports', mon(p.rough, 'M', s.iso)], ['rough exports', mon(p.rough, 'X', s.iso)], ['polished exports', mon(p.pol, 'X', s.iso)], ['polished imports', mon(p.pol, 'M', s.iso)]].map(([n, v]) => (have(v) ? '✓ ' : '✗ ') + n).join(' · ') + '.'));
        ctx.sub(JXC.cname(s.iso));
      };
      draw(); on(ctx, draw); return {};
    } });

  /* ---------- middle: where the polished goods went, reporter against partner ---------- */
  JXC.define({ id: 'crDest', code: 'CRD', title: 'Where the polished goods went', keys: 'destinations partners mirror exports imports share contribution', w: 12, h: 7, minW: 4, minH: 4,
    render(ctx) {
      const box = h('div.scroll'); ctx.body.append(box); let tab = null;
      const draw = () => {
        clear(box); const s = st(), p = PAIRS[s.tr], P = (T.partners || {})[p.pol] || {};
        const ys = Object.keys(P).filter(y => P[y][s.iso] && P[y][s.iso].X).sort(), y = ys[ys.length - 1], y0 = ys[ys.length - 2];
        if (!y) { box.append(JXC.empty('No partner detail for ' + JXC.cname(s.iso), 'Its customs office reports no partner breakdown on file for this product.')); ctx.sub(''); tab = null; return; }
        const X = P[y][s.iso].X, X0 = y0 ? P[y0][s.iso].X : null, total = X.sum, total0 = X0 ? X0.sum : null;
        const prev = new Map(((X0 && X0.top) || []).map(r => [r[0], r[1]]));
        const mirror = iso => { const m = P[y][iso] && P[y][iso].M; const r = m && (m.top || []).find(z => z[0] === s.iso); return r ? r[1] : null; };
        const top = (X.top || []).slice(0, 10).map(([iso, v]) => { const v0 = prev.get(iso), mi = mirror(iso); return { iso, v, v0, mi, diff: isNum(mi) && v ? (mi / v - 1) * 100 : null, share: total ? v / total * 100 : null, chg: ch(v, v0), contrib: isNum(v0) && isNum(total0) && total0 ? (v - v0) / total0 * 100 : null }; });
        const shown = top.reduce((a, r) => a + r.v, 0), other = total - shown;
        tab = { cols: [{ t: 'Destination', l: 1 }, { t: JXC.cname(s.iso) + ' reports, US$' }, { t: 'Partner reports, US$' }, { t: 'Difference, %' }, { t: 'Share, %' }, { t: 'Change on ' + (y0 || 'year before') + ', %' }, { t: 'Contribution to change, pts' }, { t: 'Basis', l: 1 }],
          rows: [...top.map(r => [JXC.cname(r.iso), r.v, isNum(r.mi) ? r.mi : '', isNum(r.diff) ? r.diff : '', r.share, isNum(r.chg) ? r.chg : '', isNum(r.contrib) ? r.contrib : '', 'direct']), ['Other destinations', other, '', '', total ? other / total * 100 : '', '', '', 'direct']] };
        box.append(h('p.dp-txt', `HS ${p.pol.slice(0, 4)}.${p.pol.slice(4)} exports by ${JXC.cname(s.iso)}, ${y}: ${fmt.usd(total)} to ${X.n} destinations${isNum(total0) ? ', ' + fmt.pct(ch(total, total0)) + ' on ' + y0 : ''}. The top ten and the rest are worked out after the total, so nothing is lost. The partner column is the destination’s own report of imports from ${JXC.cname(s.iso)} (imports are valued CIF and recorded later, so some difference is normal).`),
          h('table.t', h('thead', h('tr', h('th.l', 'Destination'), h('th', 'Reporter says'), h('th', 'Partner says'), h('th', 'Difference'), h('th', 'Share'), h('th', 'Change on ' + (y0 || '–')), h('th', 'Contribution'))),
            h('tbody', top.map(r => h('tr.click', { onclick: () => JXC.go({ iso: r.iso, com: p.pol, flow: 'M' }) }, h('td.l', JXC.cname(r.iso)), h('td.num', fmt.usd(r.v)), h('td.num', isNum(r.mi) ? fmt.usd(r.mi) : 'not reported'), h('td.num', isNum(r.diff) ? fmt.pct(r.diff) : '–'), h('td.num', fmt.share(r.share)), h('td.num', isNum(r.chg) ? fmt.pct(r.chg) : '–'), h('td.num', isNum(r.contrib) ? (r.contrib > 0 ? '+' : r.contrib < 0 ? '−' : '') + fmt.n(Math.abs(r.contrib), 1) + ' pts' : '–'))),
              h('tr', h('td.l.muted', 'Other destinations'), h('td.num', fmt.usd(other)), h('td.num', ''), h('td.num', ''), h('td.num', fmt.share(total ? other / total * 100 : null)), h('td.num', ''), h('td.num', '')))));
        ctx.sub(JXC.cname(s.iso) + ' · ' + y); ctx.foot(...SRC(), h('span', 'Contribution: each destination’s change as points of last year’s total. Click a destination to open its trade.'));
        ctx.tableChanged();
      };
      draw(); on(ctx, draw); return { table: () => tab };
    } });

  /* ---------- bottom: trade body against customs, and the policy timeline ---------- */
  JXC.define({ id: 'crRecon', code: 'CRR', title: 'Trade body against customs', keys: 'gjepc customs reconciliation monthly', w: 8, h: 6, minW: 4, minH: 3,
    render(ctx) {
      const box = h('div.scroll'); ctx.body.append(box); let tab = null;
      const draw = () => {
        clear(box); const s = st(), p = PAIRS[s.tr], g = JXC.series && JXC.series.get(p.gjepc), x = mon(p.pol, 'X', s.iso);
        if (s.iso !== 'IND' || !g) { box.append(h('p.dp-txt', 'No trade-body monthly release is on file for ' + JXC.cname(s.iso) + '. For India, GJEPC’s monthly figures are set against customs here.')); ctx.sub(''); tab = null; return; }
        const gm = new Map(g.points), rows = months.slice(-18).map((m, k) => { const i = months.length - 18 + k, cv = x && isNum(x.v[i]) ? x.v[i] : null, gv = gm.has(m) ? gm.get(m) : null; return { m, gv, cv, d: isNum(gv) && isNum(cv) ? (gv / cv - 1) * 100 : null }; }).reverse();
        tab = { cols: [{ t: 'Month', l: 1 }, { t: 'GJEPC, US$' }, { t: 'Customs (UN Comtrade), US$' }, { t: 'GJEPC above customs, %' }], rows: rows.map(r => [r.m, isNum(r.gv) ? r.gv : '', isNum(r.cv) ? r.cv : '', isNum(r.d) ? r.d : '']), lin: rows.map(r => JXC.series.lin([g], r.m)) };
        box.append(h('table.t', h('thead', h('tr', h('th.l', 'Month'), h('th', 'GJEPC'), h('th', 'Customs'), h('th', 'Difference'))), h('tbody', rows.map(r => h('tr', h('td.l', plab(r.m)), h('td.num', isNum(r.gv) ? h('button.linkbtn', { type: 'button', onclick: () => JXC.inspect(g.id, r.m) }, fmt.usd(r.gv)) : 'not on file'), h('td.num', isNum(r.cv) ? fmt.usd(r.cv) : 'not on file'), h('td.num', isNum(r.d) ? fmt.pct(r.d) : '–'))))),
          h('p.dp-txt.muted', 'GJEPC counts its own scope and revises earlier months in later reports; customs counts HS ' + p.pol + ' as declared. A gap that persists is a difference of scope or timing, not an error in either. Click a GJEPC value for its release.'));
        ctx.sub('India · GJEPC and customs'); ctx.foot(h('span', 'Sources: '), JXC.srcLink(g.src, g.url), JXC.kindTag(g.kind), h('span', ' and '), ...SRC().slice(1));
        ctx.tableChanged();
      };
      draw(); on(ctx, draw); return { table: () => tab };
    } });
  JXC.define({ id: 'crPolicy', code: 'CRP', title: 'Policy timeline', keys: 'policy tariff rules dates timeline', w: 4, h: 6, minW: 3, minH: 3,
    render(ctx) {
      const box = h('div.scroll'); ctx.body.append(box);
      const draw = () => {
        clear(box); const s = st();
        const ev = (R.events || []).filter(e => e.type === 'Policy' && ((e.isos || []).includes(s.iso) || (s.iso === 'USA' && /tariff/i.test(e.title)))).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 30);
        if (!ev.length) { box.append(h('p.dp-txt', 'No policy events on file for ' + JXC.cname(s.iso) + '.')); ctx.sub(''); return; }
        for (const e of ev) box.append(h('div.br-mi', h('div.br-kick', h('span', fmt.day(e.date)), JXC.kindTag('press-report')), h('div.br-mt', e.title), e.url ? h('div.br-src', JXC.srcLink(e.src || 'source', e.url)) : null));
        box.append(h('p.dp-txt.muted', 'A change in trade around a policy date can have another cause (prices, demand, shipment timing): read it as a date to check, not as proof.'));
        ctx.sub(ev.length + ' dated events');
      };
      draw(); on(ctx, draw); return {};
    } });

  JXC.extraScreens.push({ id: 'corridor', tab: 'Country trade', name: 'Country trade', section: 'mk',
    desc: 'Rough in against polished out for one country, month by month in US$ and carats; which moved first; where the polished goods went, with each partner’s own report beside it; the trade body against customs; and policy dates.',
    bands: [[1, ['crHead', 12]], [9, ['crTop', 8], ['crAsk', 4]], [7, ['crDest', 12]], [6, ['crRecon', 8], ['crPolicy', 4]], [6, ['crLead', 12]], [9, ['pipeTrace', 12]]], opts: { filters: [] } });
})();
