/* Markets > Natural against lab-grown, and retail demand: one comparison, in the same saved-comparison system as the notes.
   - Each kind of evidence stays in its own row: retail value, units, ticket, gross margin, returns, stock, wholesale
     indices, customs, searches, surveys and management commentary. Frequencies are never charted as if equivalent.
   - Shares of natural and lab-grown are shown only within a common denominator (the same customs basis, the same month).
     A change in share cannot establish that individual shoppers switched.
   - Revenue change is bridged into volume and ticket only for a comparable cohort, with the arithmetic shown; a changed
     store panel or product mix is flagged. A private extract can be loaded; nothing is invented.
   - Saved as a "market comparison" document: Original and Latest, rules and additions to a report work as for notes. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, store, E, C } = JXC;
  const D = JXC.data || {}, CEN = D.census || {}, LC = JXC.ledgerCore;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const plab = p => { const m = /^(\d{4})-(\d{2})$/.exec(String(p || '')); return m ? MON[+m[2] - 1] + ' ' + m[1] : String(p || ''); };
  const S = id => JXC.series && JXC.series.get(id);
  const sel = () => Object.assign({ market: 'USA', months: 24 }, store.get('nl.sel', {}) || {});
  const setSel = p => { store.set('nl.sel', Object.assign(sel(), p)); JXC.set({ nlSel: Date.now() }); };

  // Matched shares on a common denominator, month by month.
  function shares(market) {
    if (market === 'USA') {
      const mo = CEN.months || [], w = CEN.world || {}, nat = mo.map((m, i) => ((w['7102390010'] || { v: [] }).v[i] || 0) + ((w['7102390050'] || { v: [] }).v[i] || 0)), lab = mo.map((m, i) => (w['7104911000'] || { v: [] }).v[i]);
      const pts = mo.map((m, i) => isNum(lab[i]) && nat[i] > 0 ? [m, lab[i] / (lab[i] + nat[i]) * 100, lab[i], nat[i]] : null).filter(Boolean);
      return { id: 'calc:share:USA-lab-polished-imports', title: 'Lab-grown share of US polished diamond imports by value (calculated)', denom: 'US imports for consumption of polished diamonds, all origins: lines 7102.39.0010 and 7102.39.0050 (natural) plus 7104.91.1000 (lab-grown), customs value in US$', src: CEN.src, url: CEN.url, pts };
    }
    const n = S('gjepc_cpd_exports-monthly'), l = S('gjepc_lgd_exports-monthly'); if (!n || !l) return null;
    const ln = new Map(l.points), pts = n.points.map(([p, v]) => isNum(ln.get(p)) && v > 0 ? [p, ln.get(p) / (ln.get(p) + v) * 100, ln.get(p), v] : null).filter(Boolean);
    return { id: 'calc:share:IND-lab-polished-exports', title: 'Lab-grown share of India’s polished diamond exports by value (calculated)', denom: 'India’s exports of cut and polished natural diamonds plus polished lab-grown diamonds, GJEPC provisional monthly figures, US$', src: 'GJEPC provisional statistics', url: JXC.series.srcFor(n, n.points[n.points.length - 1][0]), pts };
  }
  const register = sh => { if (sh && sh.pts.length && JXC.series && JXC.series.add) JXC.series.add({ id: sh.id, title: sh.title, unit: 'percent', points: sh.pts.map(p => [p[0], +p[1].toFixed(6)]), src: 'Carat Capital calculation from ' + sh.src, url: sh.url, kind: 'calculated', group: 'calc', groupName: 'Calculated', track: 'all' }); return sh; };
  JXC.natlab = { shares, register };

  // Each kind of evidence, kept apart, with what it can and cannot say.
  function evidence(market) {
    const last = s => s && s.points.length ? s.points[s.points.length - 1] : null, row = (kind, what, s, freq, geo, basis, limit) => { const L = last(s); return { kind, what, val: L ? L[1] : null, unit: s ? s.unit : null, period: L ? L[0] : null, freq, geo, basis, limit, src: s ? s.src : null, url: s && L ? JXC.series.srcFor(s, L[0]) : null, sid: s ? s.id : null }; };
    const rows = [];
    if (market === 'USA') {
      rows.push(row('Retail value', 'US personal spending on jewellery and watches', S('us-pce-jewellery-watches'), 'yearly', 'United States', 'national accounts, current US$', 'All jewellery and watches: natural and lab-grown are not split.'));
      rows.push(row('Retail value', 'US jewellery store sales', S('us-jewelry-store-sales-monthly'), 'monthly', 'United States', 'Census retail trade', 'Stores only; series on file ends early.'));
      rows.push(row('Survey', 'Lab-grown share of engagement-ring centre stones (The Knot survey)', S('knot-lgd-centre-stone-share'), 'yearly', 'United States', 'survey of couples', 'A survey of engaged couples, not sales; panel and wording can change.'));
      rows.push(row('Survey', 'Average engagement ring spend (The Knot)', S('knot-avg-engagement-ring-spend'), 'yearly', 'United States', 'survey, US$', 'Mixes natural and lab-grown purchases.'));
      rows.push(row('Wholesale index', 'Lab-grown wholesale prices, change on a year earlier (Edahn Golan)', S('golan-lgd-wholesale-price-change'), 'quarterly', 'US-focused', 'IGI-certified loose stones', 'A basket index, not a transaction price.'));
      rows.push(row('Wholesale index', 'Natural polished asking prices, 1 carat, change in the month (RAPI)', S('rapi-100-monthly-change'), 'monthly', 'global platform', 'asking prices', 'Asks, not trades.'));
    } else {
      rows.push(row('Customs and trade body', 'India polished natural exports (GJEPC)', S('gjepc_cpd_exports-monthly'), 'monthly', 'India', 'provisional, US$', 'Exports, not consumer demand.'));
      rows.push(row('Customs and trade body', 'India polished lab-grown exports (GJEPC)', S('gjepc_lgd_exports-monthly'), 'monthly', 'India', 'provisional, US$', 'Exports, not consumer demand.'));
    }
    const ex = (D.accounts && D.accounts.exposure) || {};
    for (const [s, x] of Object.entries(ex)) { const f = x.fields && x.fields.lab_grown; if (f && f.kind === 'disclosed' && /\d/.test(f.value || '')) rows.push({ kind: 'Management commentary', what: (x.issuer || s) + ': ' + f.value, val: null, period: f.doc_date, freq: 'annual report', geo: (x.fields.regions || {}).value ? 'see regions' : '–', basis: 'company disclosure', limit: 'The company’s own measure and scope; not comparable across companies.', src: x.issuer, url: f.url }); }
    return rows;
  }
  // What matched retail data would need, and what is absent from public sources.
  const MISSING = ['units sold by natural and lab-grown for the same stores and periods', 'average realised ticket (after discounts) per type', 'product and size band per sale', 'returns per type', 'store panel and comparable-store flag', 'stock on hand and age per type', 'gross margin per type'];

  JXC.define({ id: 'nlMain', code: 'NLM', title: 'Natural against lab-grown: matched shares', keys: 'natural lab-grown share substitution demand retail imports exports', w: 8, h: 9, minW: 4, minH: 5,
    render(ctx) {
      const bar = h('div.th-bar'), el = h('div.chart'), box = h('div.dp-txt'); ctx.body.append(bar, el, box);
      const ch = JXC.makeChart(el); let tab = null;
      const draw = () => {
        clear(bar); clear(box); const s = sel(), sh = register(shares(s.market));
        bar.append(JXC.seg([['USA', 'US imports'], ['IND', 'India exports']], s.market, v => setSel({ market: v }), 'Market and basis'), JXC.select([[12, '12 months'], [24, '24 months'], [36, '36 months']], s.months, v => setSel({ months: +v }), 'Window'),
          h('button.btn.sm', { type: 'button', onclick: () => JXC.report.open('market', { market: s.market, months: s.months }) }, 'Save or print as a market comparison'),
          h('button.btn.sm', { type: 'button', title: 'Add this finding, with its source, to a supplier brief you choose', onclick: () => { const sh2 = shares(s.market), L2 = sh2 && sh2.pts[sh2.pts.length - 1]; if (L2 && JXC.report.supplier) JXC.report.supplier({ subject: 'Natural against lab-grown', title: 'Lab-grown ' + fmt.n(L2[1], 1) + '% of ' + (s.market === 'USA' ? 'US polished import value' : 'India\u2019s polished export value'), lede: 'Calculated on one basis: ' + sh2.denom + '. A share of value does not show switching.', src: { name: sh2.src, url: sh2.url }, period: L2[0] }); } }, 'Add to a supplier brief'),
          h('button.btn.sm', { type: 'button', title: 'Create a rule on this share in Theses and alerts', onclick: () => { const sh2 = register(shares(s.market)); if (sh2 && JXC.thesis) JXC.thesis.addRule(sh2.id); } }, 'Set alert'));
        if (!sh || !sh.pts.length) { box.append(JXC.empty('No matched months on file', '')); ch.set({}, true); return; }
        const pts = sh.pts.slice(-s.months);
        ch.set(E.base({ grid: { top: 16 }, tooltip: E.axisTip(v => v == null ? 'not on file' : fmt.n(v, 1) + '%'), xAxis: E.cat(pts.map(p => plab(p[0]))), yAxis: E.val({ axisLabel: { formatter: v => v + '%' } }), series: [E.bar('Lab-grown share of value', pts.map(p => p[1]), C.s3)] }));
        const L = pts[pts.length - 1], Y = sh.pts.find(p => p[0] === String(+String(L[0]).slice(0, 4) - 1) + String(L[0]).slice(4));
        box.append(h('p', h('b', 'Lab-grown was ' + fmt.n(L[1], 1) + '% of ' + (s.market === 'USA' ? 'US polished diamond import value' : 'India’s polished diamond export value') + ' in ' + plab(L[0])), Y ? ', against ' + fmt.n(Y[1], 1) + '% a year earlier (' + (L[1] - Y[1] >= 0 ? '+' : '−') + Math.abs(L[1] - Y[1]).toFixed(1) + ' points).' : '.'),
          h('p.muted', 'Denominator: ' + sh.denom + '. Calculated here from ' + sh.src + '. A share of trade value moves with prices as well as volumes, and lab-grown prices have fallen fast; a rising share does not show that shoppers switched, and trade is not retail demand.'));
        tab = { cols: [{ t: 'Month', l: 1 }, { t: 'Lab-grown share, %' }, { t: 'Lab-grown value, US$' }, { t: 'Natural value, US$' }], rows: pts.map(p => [p[0], p[1], p[2], p[3]]), lin: pts.map(p => ({ src: sh.src, url: sh.url, kind: 'calculated' })) };
        ctx.sub(sh.title + ' · ' + plab(L[0])); ctx.foot(h('span', 'Source: '), JXC.srcLink(sh.src, sh.url)); ctx.tableChanged();
      };
      draw(); ctx.on((st, keys) => { if (keys.includes('nlSel')) draw(); });
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => tab };
    } });

  JXC.define({ id: 'nlEv', code: 'NLE', title: 'Evidence by kind, kept apart', keys: 'retail value units ticket margin returns stock wholesale customs survey commentary frequency', w: 4, h: 9, minW: 3, minH: 5,
    render(ctx) {
      const box = h('div.scroll.dp-txt'); ctx.body.append(box); let tab = null;
      const draw = () => {
        clear(box); const rows = evidence(sel().market);
        const kinds = ['Retail value', 'Units', 'Ticket', 'Gross margin', 'Returns', 'Stock', 'Wholesale index', 'Customs and trade body', 'Search', 'Survey', 'Management commentary'];
        for (const k of kinds) { const rs = rows.filter(r => r.kind === k); box.append(h('h4', k), rs.length ? h('div', rs.map(r => h('p', h('b', r.what + ': '), isNum(r.val) ? (r.unit === 'USD' ? fmt.usd(r.val) : fmt.n(r.val, Math.abs(r.val) < 100 ? 1 : 0) + (r.unit === 'percent' ? '%' : ' ' + (r.unit || ''))) + ' (' + r.period + ', ' + r.freq + ')' : '(' + (r.period || '–') + ')', ' · ', h('span.muted', r.geo + ' · ' + r.basis + '. ' + r.limit), r.url ? [' ', JXC.srcLink('source', r.url)] : null))) : h('p.muted', 'No public source on file for this market. ' + (k === 'Units' || k === 'Ticket' || k === 'Returns' ? 'Needs a retailer panel or your own sales extract.' : ''))); }
        tab = { cols: [{ t: 'Kind', l: 1 }, { t: 'What', l: 1 }, { t: 'Value' }, { t: 'Unit', l: 1 }, { t: 'Period', l: 1 }, { t: 'Frequency', l: 1 }, { t: 'Basis', l: 1 }, { t: 'Source', l: 1 }], rows: rows.map(r => [r.kind, r.what, isNum(r.val) ? r.val : '', r.unit || '', r.period || '', r.freq, r.basis, r.url || '']) };
        ctx.sub(rows.length + ' sources, ' + new Set(rows.map(r => r.freq)).size + ' frequencies'); ctx.tableChanged();
      };
      draw(); ctx.on((st, keys) => { if (keys.includes('nlSel')) draw(); }); return { table: () => tab };
    } });

  // Which filters each dataset can honour.
  JXC.define({ id: 'nlCap', code: 'NLC', title: 'What each dataset can answer', keys: 'filters country period channel product size grade price band basis capability', w: 6, h: 6, minW: 4, minH: 4,
    render(ctx) {
      const F = ['Country', 'Month', 'Channel', 'Product', 'Size', 'Grade', 'Price band', 'Natural vs lab'];
      const DS = [['US customs (Census)', [1, 1, 0, 1, '½ ct split', 0, 0, 1]], ['India exports (GJEPC)', [1, 1, 0, 1, 0, 0, 0, 1]], ['RAPI asking prices', [0, 1, 0, 1, 1, '1 basket', 0, 0]], ['Edahn Golan lab-grown index', [0, 'quarter', 0, 1, 0, 0, 0, 'lab only']], ['The Knot survey', [1, 'year', 0, 'rings', 'carat', 0, 'spend', 1]], ['US retail spending (FRED)', [1, 'year', 0, 0, 0, 0, 0, 0]], ['Company reports', ['scope', 'fiscal', 'some', 'some', 0, 0, 0, 'some']], ['Your own sales extract', [1, 1, 1, 1, 1, 1, 1, 1]]];
      const cell = x => h('td.num', x === 1 ? 'yes' : x === 0 ? '\u2013' : String(x));
      const table = h('table.t', h('thead', h('tr', h('th.l', 'Dataset'), ...F.map(f => h('th', f)))), h('tbody', ...DS.map(([n, v]) => h('tr', h('td.l', n), ...v.map(cell)))));
      ctx.body.append(h('div.scroll', table, h('p.dp-txt.muted', '"yes" = the dataset can be filtered this way; "\u2013" = it cannot; other words say how far it goes. Filters a dataset cannot honour are not applied to it.')));
      ctx.sub('8 datasets × 8 filters'); return {};
    } });

  // Revenue bridge and the private extract.
  JXC.define({ id: 'nlBridge', code: 'NLB', title: 'Revenue bridge: volume and ticket', keys: 'bridge revenue units ticket volume mix returns store panel comparable', w: 6, h: 6, minW: 4, minH: 4,
    render(ctx) {
      const box = h('div.scroll.dp-txt'); ctx.body.append(box);
      const draw = () => {
        clear(box); if (!LC) return;
        const v = Object.assign({ u0: 100, t0: 1000, u1: 110, t1: 900, s0: '', s1: '', r1: '' }, store.get('nl.bridge', {}));
        const inp = (k, lab) => h('label', lab, h('input.rpx-inp', { type: 'number', value: v[k], 'aria-label': lab, onchange: e => { store.set('nl.bridge', Object.assign(v, { [k]: e.target.value })); draw(); } }));
        const b = LC.bridge({ units: +v.u0, value: +v.u0 * +v.t0, stores: v.s0 === '' ? null : +v.s0 }, { units: +v.u1, value: +v.u1 * +v.t1, returnUnits: +v.r1 || 0, returnValue: (+v.r1 || 0) * +v.t1, stores: v.s1 === '' ? null : +v.s1 });
        box.append(h('p.muted', 'For one comparable cohort (same stores, same product). Filled with the brief’s worked example; replace it with your own figures or an extract. Nothing here is a market estimate.'),
          h('div.lg-grid', inp('u0', 'Units before'), inp('t0', 'Ticket before'), inp('u1', 'Units now'), inp('t1', 'Ticket now'), inp('r1', 'Returned units now'), inp('s0', 'Stores before'), inp('s1', 'Stores now')),
          b.ok ? h('div.lg-ok', h('p', h('b', 'Revenue ' + fmt.n(b.before.value, 0) + ' → ' + fmt.n(b.now.value, 0) + ' (' + (b.total >= 0 ? '+' : '−') + fmt.n(Math.abs(b.total), 0) + ')')), h('p', 'Units: ' + (b.volume >= 0 ? '+' : '−') + fmt.n(Math.abs(b.volume), 0) + ' (' + b.before.units + ' → ' + b.now.units + ' at the earlier ticket ' + fmt.n(b.before.ticket, 2) + '). Ticket: ' + (b.ticket >= 0 ? '+' : '−') + fmt.n(Math.abs(b.ticket), 0) + ' (' + fmt.n(b.before.ticket, 2) + ' → ' + fmt.n(b.now.ticket, 2) + ' on ' + b.now.units + ' units). Check: the two add up to the change.'), b.warn.length ? h('p.br-amber', b.warn.join('. ') + '.') : null) : h('p', b.why),
          h('h4', 'Matched retail data that is not public'), h('p', 'To split this by natural and lab-grown for a market, each of these is needed: ' + MISSING.join('; ') + '. None is published for any market on file; a retailer panel or your own extract can supply them.'));
        ctx.sub(b.ok ? 'example or your cohort' : '');
      };
      draw(); return {};
    } });

  JXC.extraScreens.push({ id: 'natlab', tab: 'Natural against lab-grown', name: 'Natural against lab-grown, and retail demand', section: 'cmp', before: 'lgd',
    desc: 'Matched shares of natural and lab-grown on one denominator, each kind of evidence kept apart, what each dataset can be filtered by, and a revenue bridge for comparable cohorts. Save it and reopen it like a note.',
    bands: [[9, ['nlMain', 8], ['nlEv', 4]], [6, ['nlCap', 12]], [7, ['nlBridge', 12]]], opts: { filters: [] } });

  /* ---------- the printable, saveable market comparison ---------- */
  if (JXC.report && JXC.report.add) JXC.report.add({ id: 'market', name: 'Market comparison', desc: 'Natural against lab-grown on one denominator, with the evidence kept apart.', make: p => {
    if (p.doc && p.mode === 'original' && JXC.report.originalDoc) return JXC.report.originalDoc(p);
    const market = p.market || sel().market, months = +(p.months || sel().months), sh = register(shares(market)), d = JXC.report.newDoc('Market comparison: natural against lab-grown, ' + (market === 'USA' ? 'US imports' : 'India exports'), (JXC.exp ? 'Edition ' + JXC.exp.edition().id : ''));
    d.footer = JXC.report.FOOT; d.compact = true; const figs = [];
    if (!sh || !sh.pts.length) { d.note('No matched months on file.'); return d; }
    const pts = sh.pts.slice(-months), L = pts[pts.length - 1];
    d.p('Lab-grown was ' + fmt.n(L[1], 1) + '% of the value in ' + plab(L[0]) + '. Denominator: ' + sh.denom + '. A share of value moves with prices as well as volumes; it does not show individual switching, and trade is not retail demand.', 'Finding (calculated)', [{ name: sh.src, url: sh.url }]);
    d.table('Matched months', { cols: [{ t: 'Month', l: 1 }, { t: 'Lab-grown share, %', f: v => v.toFixed(1) }, { t: 'Lab-grown, US$', f: v => fmt.usd(v) }, { t: 'Natural, US$', f: v => fmt.usd(v) }], rows: pts.slice(-12).map(p => [p[0], p[1], p[2], p[3]]) }, [{ name: sh.src, url: sh.url }], 'Calculated here, month by month, on one customs or trade-body basis.');
    const ev = evidence(market);
    d.table('Evidence by kind (not combined)', { cols: [{ t: 'Kind', l: 1 }, { t: 'What', l: 1, wrap: 1 }, { t: 'Latest', l: 1 }, { t: 'Frequency', l: 1 }], rows: ev.map(r => [r.kind, r.what, isNum(r.val) ? fmt.n(r.val, 1) + (r.unit === 'percent' ? '%' : '') + ' (' + r.period + ')' : (r.period || '–'), r.freq]) }, ev.filter(r => r.url).map(r => ({ name: r.src || r.what, url: r.url })));
    d.p('Not public for any market on file: ' + MISSING.join('; ') + '.', 'What would settle it');
    figs.push(['Lab-grown share, latest month', fmt.n(L[1], 1) + '%', L[1], { sid: sh.id, period: L[0], url: sh.url }]);
    ev.forEach(r => { if (isNum(r.val)) figs.push([r.what, String(r.val), r.val, { sid: r.sid, period: r.period, url: r.url }]); });
    if (JXC.report.monitoring) JXC.report.monitoring(d, p.doc && JXC.docs ? JXC.docs.get(p.doc) : null);
    return JXC.report.finishDoc ? JXC.report.finishDoc(d, 'market', figs, { market, months }, p, [{ sid: sh.id, label: sh.title + ' (per cent)' }], market === 'USA' ? 'US imports' : 'India exports') : d;
  } });
})();
