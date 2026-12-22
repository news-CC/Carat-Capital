/* Diamond prices: is a buying-price change supported by comparable goods? One screen with a Natural and a Lab-grown
   basket. Natural opens on Rapaport's RAPI monthly changes by size (asking prices), then De Beers' like-for-like index
   beside its realised price per carat with a price-and-volume bridge, the original against the restated index, and a
   customs check of value per carat by reporter. Lab-grown opens on Edahn Golan's wholesale index. Grades that are not
   published are not offered; no index level is worked out from partial changes. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, C, E, store } = JXC;
  const D = JXC.data || {}, T = D.trade || {};
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const plab = p => { const s = String(p || ''); let m; if ((m = /^(\d{4})-(\d{2})$/.exec(s))) return MON[+m[2] - 1] + ' ' + m[1]; if ((m = /^(\d{4})-Q([1-4])$/.exec(s))) return 'Q' + m[2] + ' ' + m[1]; return s; };
  const addM = (p, k) => { const t = +p.slice(0, 4) * 12 + (+p.slice(5, 7) - 1) + k; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
  const S = id => JXC.series && JXC.series.get(id);
  const map = id => new Map((S(id) || { points: [] }).points);
  const pc = v => fmt.pct(v);
  // One selection shared by Diamond prices and Country trade: stone type, size, reporting country and time window. It
  // survives moving between the two screens and reloading; each card says where its series' scope differs from it.
  JXC.mkSel = () => Object.assign({ track: store.get('dp.track', 'nat'), size: store.get('dp.size', 'rapi-100-monthly-change'), iso: (store.get('cr.sel', {}) || {}).iso || 'IND', months: 24 }, store.get('mk.sel', {}) || {});
  JXC.mkSet = p => { store.set('mk.sel', Object.assign(JXC.mkSel(), p)); JXC.set({ mkSel: JSON.stringify(JXC.mkSel()) }); };
  const track = () => JXC.mkSel().track;
  // Compounding: only consecutive months, as the product of (1 + monthly change) minus 1; a missing month is named.
  const compound = (m, L, n) => { let f = 1; for (let i = 0; i < n; i++) { const p = addM(L, -i); if (!m.has(p)) return { gap: p }; f *= 1 + m.get(p) / 100; } return { v: (f - 1) * 100 }; };
  JXC.mkCompound = compound;
  const SIZES = [['rapi-030-monthly-change', '0.30 carat'], ['rapi-050-monthly-change', '0.50 carat'], ['rapi-100-monthly-change', '1 carat'], ['rapi-300-monthly-change', '3 carats']];
  const checkTxt = s => s && s.checked ? '✓ re-checked ' + fmt.day(s.checked) : 'as the researcher read it';
  const srcEls = (s, p) => s ? [h('span', 'Source: '), JXC.srcLink(s.src || 'source', JXC.series.srcFor(s, p)), JXC.kindTag(s.kind), h('span.muted', checkTxt(s))] : [];
  const onTrack = (ctx, draw) => ctx.on((st, keys) => { if (keys.includes('mkSel')) draw(); });

  /* ---------- header: the basket and what cannot be chosen ---------- */
  JXC.define({ id: 'dpHead', code: 'HDG', title: 'Diamond prices', kind: 'head', open: false, keys: 'diamond prices basket natural lab-grown', w: 12, h: 1, minW: 2, minH: 1,
    render(ctx) {
      const note = h('span.x');
      const paint = v => { note.textContent = v === 'lab' ? 'Polished lab-grown · Edahn Golan LGD Wholesale Price Index · IGI-certified loose stones, cash sales in Mumbai and Surat · change on a year earlier, quarterly. Size, shape and grade cannot be chosen: the index publishes one basket.'
        : 'Polished natural · Rapaport RAPI asking prices · round, D–H, IF–VS2 · 0.30, 0.50, 1 and 3 carats · monthly change. Colour, clarity, lab and market cannot be chosen: RAPI publishes one basket per size and no other grades are on file.'; };
      paint(track());
      const seg = JXC.seg([['nat', 'Natural'], ['lab', 'Lab-grown']], track(), v => { JXC.mkSet({ track: v }); paint(v); }, 'Which basket');
      const wsel = JXC.select([[12, '12 months'], [24, '24 months'], [36, '36 months']], JXC.mkSel().months, v => JXC.mkSet({ months: +v }), 'Time window');
      ctx.body.append(h('div.hd.dp-hd', h('span.t', 'Diamond prices'), seg, wsel, h('button.linkbtn', { type: 'button', title: 'Same stone type and window, in Country trade', onclick: () => JXC.grid.open('corridor') }, 'Country trade →'), note));
      ctx.on((st, keys) => { if (keys.includes('mkSel')) { seg.setValue(track()); paint(track()); } });
      return {};
    } });

  /* ---------- top: monthly changes by size, bars around zero ---------- */
  JXC.define({ id: 'dpTop', code: 'DPR', title: 'Price changes in comparable goods', keys: 'rapi rapaport monthly change size golan lab-grown wholesale', w: 8, h: 6, minW: 4, minH: 4,
    render(ctx) {
      const chips = h('div.chips.dp-chips'), el = h('div.chart'), tbl = h('div.dp-tbl');
      ctx.body.append(chips, el, tbl);
      const ch = JXC.makeChart(el); let tab = null;
      const draw = () => {
        clear(chips); clear(tbl); const sel = JXC.mkSel();
        if (track() === 'lab') {
          const s = S('golan-lgd-wholesale-price-change'); if (!s) { tbl.append(JXC.empty('No lab-grown index on file', '')); return; }
          ch.set(E.base({ grid: { top: 18 }, tooltip: E.axisTip(v => pc(v)), xAxis: E.cat(s.points.map(p => plab(p[0]))), yAxis: E.val({ axisLabel: { formatter: v => v + '%' } }), series: [E.bar('Change on a year earlier', s.points.map(p => p[1]), C.s3)] }));
          tab = { cols: [{ t: 'Quarter', l: 1 }, { t: 'Change on a year earlier, %' }], rows: s.points.map(p => [p[0], p[1]]), lin: s.points.map(p => JXC.series.lin([s], p[0])) };
          tbl.append(h('p.dp-txt', 'A wholesale basket index on its own terms: the publisher\u2019s change on a year earlier for IGI-certified loose stones. It does not quote the price of any one stone, and the size you picked does not apply to it.'),
            h('table.t', h('thead', h('tr', h('th.l', 'Quarter'), h('th', 'Change on a year earlier'))), h('tbody', s.points.slice().reverse().map(p => h('tr.click', { onclick: () => JXC.inspect({ k: 'series', id: s.id, p: p[0] }) }, h('td.l', plab(p[0])), h('td.num', pc(p[1])))))));
          ctx.sub('Edahn Golan · lab-grown wholesale · ' + plab(s.points[s.points.length - 1][0])); ctx.foot(...srcEls(s, s.points[s.points.length - 1][0]), h('span', 'The publisher\u2019s own yearly change. A quarter-on-quarter figure is not on file.'));
          return;
        }
        const one = S('rapi-100-monthly-change'); if (!one) { tbl.append(JXC.empty('No RAPI figures on file', '')); return; }
        const L = one.points[one.points.length - 1][0], size = SIZES.some(z => z[0] === sel.size) ? sel.size : 'rapi-100-monthly-change';
        for (const [id, n] of SIZES) chips.append(h('button', { type: 'button', 'aria-pressed': String(id === size), onclick: () => JXC.mkSet({ size: id }) }, n));
        const xs = Array.from({ length: sel.months }, (_, i) => addM(L, i - sel.months + 1)), m = map(size);
        ch.set(E.base({ grid: { top: 18 }, tooltip: E.axisTip(v => v == null ? 'not on file' : pc(v)), xAxis: E.cat(xs.map(plab)), yAxis: E.val({ axisLabel: { formatter: v => v + '%' } }),
          series: [E.bar(SIZES.find(x => x[0] === size)[1] + ': change in the month', xs.map(x => m.has(x) ? m.get(x) : null), C.s2)] }));
        const rows = SIZES.map(([id, n]) => {
          const mm = map(id), last = [...mm.keys()].sort().pop(), c3 = compound(mm, L, 3), c12 = compound(mm, L, 12), obs = Array.from({ length: 12 }, (_, i) => addM(L, -i)).filter(p => mm.has(p)).length;
          const recent = [0, 1, 2].map(i => mm.get(addM(L, -i))), trend = recent.every(isNum) ? (recent.every(v => v < 0) ? 'falling three months running' : recent.every(v => v > 0) ? 'rising three months running' : 'mixed') : 'gap in the last three months';
          return { n, id, now: mm.get(L), c3, c12, trend, last, obs };
        });
        const cell = c => isNum(c.v) ? pc(c.v) : plab(c.gap) + ' missing';
        tab = { cols: [{ t: 'Size', l: 1 }, { t: plab(L) + ', %' }, { t: 'Three months compounded, %' }, { t: 'Twelve months compounded, %' }, { t: 'Trend', l: 1 }, { t: 'Last release', l: 1 }, { t: 'Months on file of 12' }],
          rows: rows.map(r => [r.n, isNum(r.now) ? r.now : 'not on file', isNum(r.c3.v) ? r.c3.v : plab(r.c3.gap) + ' missing', isNum(r.c12.v) ? r.c12.v : plab(r.c12.gap) + ' missing', r.trend, r.last, r.obs]), lin: rows.map(r => JXC.series.lin([S(r.id)], L)) };
        tbl.append(h('table.t', h('thead', h('tr', h('th.l', 'Size'), h('th', plab(L)), h('th', { title: 'Product of (1 + monthly change) for the last three consecutive months, minus 1' }, '3 months'), h('th', { title: 'Product of (1 + monthly change) for twelve consecutive months, minus 1; not worked out if a month is missing' }, '12 months'), h('th.l', 'Trend'), h('th', 'Last release'), h('th', 'On file, of 12'))),
          h('tbody', rows.map(r => h('tr.click' + (r.id === size ? '.sel' : ''), { onclick: () => JXC.inspect({ k: 'series', id: r.id, p: L }) }, h('td.l', r.n), h('td.num.br-now', isNum(r.now) ? pc(r.now) : 'not on file'), h('td.num', cell(r.c3)), h('td.num', cell(r.c12)), h('td.l.muted', r.trend), h('td.num', plab(r.last)), h('td.num', r.obs + ' of 12'))))),
          h('p.dp-txt.muted', 'Asking prices on RapNet for round D\u2013H, IF\u2013VS2 diamonds, not transaction prices. Compounded figures are approximate: the monthly changes are published rounded to 0.1 point.'));
        ctx.sub('Rapaport RAPI · asking prices · latest ' + plab(L) + ' · ' + sel.months + '-month chart'); ctx.foot(...srcEls(one, L), h('span', 'Click a size for its source and editions.'));
        ctx.tableChanged();
      };
      draw(); onTrack(ctx, draw);
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => tab };
    } });

  /* ---------- right of the top: basket rules, last check, gaps ---------- */
  JXC.define({ id: 'dpRules', code: 'DPB', title: 'Basket, checks and gaps', keys: 'basket rules gaps missing months check', w: 4, h: 6, minW: 3, minH: 3,
    render(ctx) {
      const box = h('div.scroll.dp-txt'); ctx.body.append(box);
      const draw = () => {
        clear(box);
        if (track() === 'lab') { const s = S('golan-lgd-wholesale-price-change'); box.append(h('h4', 'Basket'), h('p', s ? s.note : 'Not on file.'), h('h4', 'Last check'), h('p', checkTxt(s))); ctx.sub('Edahn Golan'); return; }
        const one = S('rapi-100-monthly-change'), L = one.points[one.points.length - 1][0];
        box.append(h('h4', 'Basket'), h('p', one.note.split('. ').slice(0, 3).join('. ') + '.'), h('h4', 'Last check'), h('p', checkTxt(one)), h('h4', 'Gaps in the last 24 months'));
        for (const [id, n] of SIZES) { const mm = map(id), miss = Array.from({ length: 24 }, (_, i) => addM(L, -i)).filter(p => !mm.has(p)).reverse(); box.append(h('p', h('b', n + ': '), miss.length ? miss.map(plab).join(', ') : 'none')); }
        box.append(h('p.muted', 'No index level is worked out from the changes: with months missing, a level would be invented.'));
        ctx.sub('Rapaport RAPI');
      };
      draw(); onTrack(ctx, draw); return {};
    } });

  /* ---------- middle: De Beers' like-for-like index beside its realised price, with the bridge ---------- */
  JXC.define({ id: 'dpDb', code: 'DPD', title: 'Producer prices: like for like against realised', keys: 'de beers index realised price bridge sights volume', w: 8, h: 7, minW: 4, minH: 4,
    render(ctx) {
      const e1 = h('div.chart.dp-half'), e2 = h('div.chart.dp-half'), tb = h('div.dp-tbl'), br = h('div.dp-bridge');
      ctx.body.append(e1, e2, br, tb);
      const c1 = JXC.makeChart(e1), c2 = JXC.makeChart(e2); let tab = null;
      const draw = () => {
        clear(tb); clear(br);
        if (track() === 'lab') {
          c1.set({}, true); c2.set({}, true); e1.style.display = e2.style.display = 'none';
          const s = S('golan-lgd-wholesale-price-change');
          br.append(h('p', 'No producer of lab-grown diamonds publishes a like-for-like price index or a realised price per carat on file here. The wholesale index above is the only comparable-goods measure.'), ...(s && /comparable/.test(s.note) ? [h('p.muted', 'Method break: ' + s.note.split('. ').filter(x => /basket|comparable/.test(x)).join('. ') + '.')] : []));
          ctx.sub('No producer index for lab-grown'); tab = null; return;
        }
        e1.style.display = e2.style.display = '';
        const ids = { v: 'debeers-sales-value-quarterly', q: 'debeers-sales-volume-quarterly', a: 'debeers-avg-price-quarterly', x: 'debeers-price-index-quarterly-restated', s: 'debeers-sights-quarterly' };
        const M = Object.fromEntries(Object.entries(ids).map(([k, id]) => [k, map(id)]));
        const qs = [...M.a.keys()].sort().slice(-8);
        const axis = E.cat(qs.map(plab));
        c1.set(E.base({ grid: { top: 22, bottom: 18 }, title: { text: 'Like-for-like price index (restated)', textStyle: { fontSize: 12, color: C.ink_2, fontWeight: 500 }, left: 0, top: 0 }, tooltip: E.axisTip(v => v == null ? 'not published on this basis' : fmt.n(v, 0)), xAxis: axis, yAxis: E.val({ scale: true }), series: [E.line('Index', qs.map(q => M.x.has(q) ? M.x.get(q) : null), C.s1, { showSymbol: true, connectNulls: false })] }));
        c2.set(E.base({ grid: { top: 22, bottom: 18 }, title: { text: 'Realised price, US$ a carat', textStyle: { fontSize: 12, color: C.ink_2, fontWeight: 500 }, left: 0, top: 0 }, tooltip: E.axisTip(v => '$' + fmt.n(v, 0)), xAxis: axis, yAxis: E.val({ scale: true }), series: [E.line('US$ a carat', qs.map(q => M.a.get(q)), C.s2, { showSymbol: true })] }));
        // Price-and-volume bridge for the latest quarter against the one before (the review's method).
        const L = qs[qs.length - 1], P = qs[qs.length - 2];
        if (L && P && M.v.has(L) && M.v.has(P) && M.q.has(L) && M.q.has(P)) {
          const u0 = M.v.get(P) / M.q.get(P), u1 = M.v.get(L) / M.q.get(L), dq = M.q.get(L) - M.q.get(P), du = u1 - u0;
          const vol = dq * (u0 + u1) / 2, uv = du * (M.q.get(P) + M.q.get(L)) / 2, tot = M.v.get(L) - M.v.get(P);
          br.append(h('p', h('b', plab(L) + ' against ' + plab(P) + ': '), 'rough sales moved ', h('b', fmt.usd(tot)), '. Selling more or fewer carats accounts for ', h('b', fmt.usd(vol)), ' and the change in value per carat ("price and mix") for ', h('b', fmt.usd(uv)), '. Calculated here: volume effect = change in carats × average value per carat; price-and-mix effect = change in value per carat × average carats; the two add up to the change in sales.'));
        }
        const rows = qs.slice().reverse().map(q => [q, M.v.get(q), M.q.get(q), M.a.get(q), M.s.get(q), M.x.get(q)]);
        tab = { cols: [{ t: 'Quarter', l: 1 }, { t: 'Rough sales, US$' }, { t: 'Carats sold' }, { t: 'Realised US$ a carat' }, { t: 'Sights' }, { t: 'Index, restated' }], rows: rows.map(r => r.map(v => v == null ? '' : v)), lin: rows.map(r => JXC.series.lin([S(ids.v)], r[0])) };
        tb.append(h('table.t', h('thead', h('tr', tab.cols.map((c, i) => h(i ? 'th' : 'th.l', c.t)))), h('tbody', rows.map(r => h('tr', h('td.l', plab(r[0])), h('td.num', fmt.usd(r[1])), h('td.num', isNum(r[2]) ? fmt.compact(r[2]) + ' ct' : '–'), h('td.num', isNum(r[3]) ? '$' + fmt.n(r[3], 0) : '–'), h('td.num', isNum(r[4]) ? r[4] : '–'), h('td.num', isNum(r[5]) ? fmt.n(r[5], 0) : '–'))))));
        ctx.sub('De Beers · to ' + plab(L)); ctx.foot(...srcEls(S(ids.v), L), h('span', 'Each chart has its own scale; an index and a price per carat are never drawn on one axis.'));
        ctx.tableChanged();
      };
      draw(); onTrack(ctx, draw);
      return { resize: () => { c1.resize(); c2.resize(); }, destroy: () => { c1.dispose(); c2.dispose(); }, table: () => tab };
    } });

  /* ---------- original against restated ---------- */
  JXC.define({ id: 'dpRestate', code: 'DPV', title: 'Original against restated index', keys: 'restated original index vintage edition', w: 4, h: 7, minW: 3, minH: 3,
    render(ctx) {
      const box = h('div.scroll'); ctx.body.append(box); let tab = null;
      const draw = () => {
        clear(box);
        if (track() === 'lab') { box.append(h('p.dp-txt', 'No restatement is on file for the lab-grown index.')); ctx.sub(''); tab = null; return; }
        const o = map('debeers-price-index-quarterly-original'), r = map('debeers-price-index-quarterly-restated');
        const qs = [...new Set([...o.keys(), ...r.keys()])].sort().reverse();
        tab = { cols: [{ t: 'Quarter', l: 1 }, { t: 'Original basis' }, { t: 'Restated basis' }], rows: qs.map(q => [q, o.has(q) ? o.get(q) : '', r.has(q) ? r.get(q) : '']) };
        box.append(h('table.t', h('thead', h('tr', h('th.l', 'Quarter'), h('th', 'As first published'), h('th', 'Restated'))), h('tbody', qs.map(q => h('tr', h('td.l', plab(q)), h('td.num', o.has(q) ? h('button.linkbtn', { type: 'button', onclick: () => JXC.inspect('debeers-price-index-quarterly-original', q) }, fmt.n(o.get(q), 0)) : '–'), h('td.num', r.has(q) ? h('button.linkbtn', { type: 'button', onclick: () => JXC.inspect('debeers-price-index-quarterly-restated', q) }, fmt.n(r.get(q), 0)) : '–'))))),
          h('p.dp-txt.muted', 'The two bases are different editions of the same index: compare a quarter only with quarters on the same basis. Click a value for its source and editions.'));
        ctx.sub('De Beers price index');
        ctx.tableChanged();
      };
      draw(); onTrack(ctx, draw); return { table: () => tab };
    } });

  /* ---------- bottom: customs value per carat, by reporter ---------- */
  JXC.define({ id: 'dpCustoms', code: 'DPC', title: 'Customs check: value per carat by reporter', keys: 'customs value per carat weight coverage reporter comtrade', w: 12, h: 6, minW: 4, minH: 3,
    render(ctx) {
      const box = h('div.scroll'); ctx.body.append(box); let tab = null;
      const draw = () => {
        clear(box);
        const code = track() === 'lab' ? '710491' : '710239', tot = (T.totals || {})[code] || {};
        const years = Object.keys(tot).sort(), y = years[years.length - 1], X = y && tot[y].X;
        if (!X) { box.append(JXC.empty('No customs totals on file', '')); return; }
        const rows = (X.top || []).slice(0, 25).map(([iso, v, ct]) => ({ iso, v, ct, pc: isNum(ct) && ct > 0 ? v / ct : null }));
        const withW = (X.top || []).filter(r => isNum(r[2]) && r[2] > 0).reduce((a, r) => a + r[1], 0);
        tab = { cols: [{ t: 'Reporter', l: 1 }, { t: 'HS', l: 1 }, { t: 'Direction', l: 1 }, { t: 'Value, US$' }, { t: 'Reported weight, carats' }, { t: 'US$ a carat (calculated here)' }], rows: rows.map(r => [JXC.cname(r.iso), code, 'exports', r.v, isNum(r.ct) ? r.ct : '', isNum(r.pc) ? r.pc : '']) };
        box.append(h('p.dp-txt', 'HS ' + code.slice(0, 4) + '.' + code.slice(4) + ' exports, ' + y + ': ' + fmt.usd(X.w) + ' from ' + X.n + ' reporters. A weight was reported for ' + (X.w ? fmt.n(withW / X.w * 100, 0) : '–') + '% of that value; value per carat is worked out only where a reporter gave one.'),
          h('table.t', h('thead', h('tr', h('th.l', 'Reporter'), h('th', 'Value'), h('th', 'Reported weight'), h('th', 'US$ a carat'), h('th.l', ''))),
            h('tbody', rows.map(r => h('tr.click', { onclick: () => JXC.go({ iso: r.iso, com: code, flow: 'X' }) }, h('td.l', JXC.cname(r.iso)), h('td.num', fmt.usd(r.v)), h('td.num', isNum(r.ct) ? fmt.compact(r.ct) + ' ct' : '–'), h('td.num', isNum(r.pc) ? '$' + fmt.n(r.pc, 2) : '–'), h('td.l.muted', isNum(r.ct) ? '' : 'no weight reported'))))));
        ctx.sub('UN Comtrade · ' + y);
        ctx.foot(h('span', 'Source: '), JXC.srcLink('UN Comtrade', T.sourceUrl || 'https://comtradeplus.un.org/'), JXC.kindTag('official'), h('span', 'Declared customs values, exports FOB. Each reporter is named; a value per carat mixes sizes and qualities and is not a price for comparable goods.'));
        ctx.tableChanged();
      };
      draw(); onTrack(ctx, draw); return { table: () => tab };
    } });

  JXC.extraScreens.push({ id: 'dprices', tab: 'Diamond prices', name: 'Diamond prices', section: 'mk',
    desc: 'Is a buying-price change supported by comparable goods? Natural: RAPI by size, De Beers like for like against realised with a price-and-volume bridge, original against restated, and customs value per carat. Lab-grown: the wholesale index.',
    bands: [[1, ['dpHead', 12]], [9, ['dpTop', 8], ['dpRules', 4]], [7, ['dpDb', 8], ['dpRestate', 4]], [6, ['dpCustoms', 12]], [6, ['mkExposed', 12]]], opts: { filters: [] } });
})();
