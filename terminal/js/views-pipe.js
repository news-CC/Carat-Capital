/* Trade > Country trade: the pipeline, link by link, from rough supply to the companies exposed.
   For each link: the latest reading, its clock (frequency and how late it arrives), unit, scope, direction, source, the
   evidence that disagrees and the limit of the connection to the next link. Each link opens the screen that holds it.
   Customs and trade statistics never trace a particular stone; the links are timing and volume, not custody. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum } = JXC;
  const S = id => JXC.series && JXC.series.get(id);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const plab = p => { const m = /^(\d{4})-(\d{2})$/.exec(String(p || '')); return m ? MON[+m[2] - 1] + ' ' + m[1] : String(p || ''); };
  const chg = s => { if (!s || s.points.length < 2) return null; const a = s.points[s.points.length - 1], b = s.points.find(x => String(x[0]) === yearBack(String(a[0]))); return b && isNum(b[1]) && b[1] ? (a[1] / b[1] - 1) * 100 : null; };
  const yearBack = p => { let m; if ((m = /^(\d{4})(-.*)$/.exec(p))) return (+m[1] - 1) + m[2]; return null; };
  const latest = s => s && s.points.length ? s.points[s.points.length - 1] : null;

  JXC.define({ id: 'pipeTrace', code: 'PIP', title: 'The pipeline, link by link', keys: 'pipeline rough polished processing prices retail exposed firms chain trace', w: 12, h: 9, minW: 6, minH: 5,
    render(ctx) {
      const box = h('div.scroll'); ctx.body.append(box); let tab = null;
      const draw = () => {
        clear(box); const sel = JXC.mkSel ? JXC.mkSel() : { iso: 'IND', track: 'nat' }, C = JXC.corridor, mt = C && C.matched ? C.matched(sel.iso, sel.track) : null, g = mt && C.gapOf(mt);
        const dbv = S('debeers-sales-volume-quarterly'), dbp = S('debeers-avg-price-quarterly'), cpd = S('gjepc_cpd_exports-monthly'), rapi = S('rapi-100-monthly-change'), hk = S('csd-hk-jewellery-watches-retail-yoy-monthly-long'), pce = S('us-pce-jewellery-watches');
        const L = s => latest(s), yoy = s => { const c = chg(s); return isNum(c) ? fmt.pct(c) + ' on a year earlier' : ''; };
        const links = [
          ['Rough supply', dbv && L(dbv) ? 'De Beers rough sales ' + fmt.compact(L(dbv)[1]) + ' ct in ' + L(dbv)[0] + (yoy(dbv) ? ', ' + yoy(dbv) : '') + (dbp && L(dbp) ? '; realised US$' + fmt.n(L(dbp)[1], 0) + '/ct' : '') : 'not on file', 'quarterly, about 2 weeks after the quarter', 'carats; US$ per carat', 'one producer (De Beers), all sales channels', 'De Beers production and sales reports', 'Realised price mixes quality and size; the like-for-like index can move the other way (Diamond prices › Producer prices).', 'A producer’s sales are not the market’s supply; others sell by tender and auction.', 'dprices'],
          ['Processing', g ? JXC.cname(sel.iso) + ': rough imports by volume ' + fmt.pct(g.ri.chg) + ' against polished exports ' + fmt.pct(g.px.chg) + ' (' + plab(mt.from) + '–' + plab(mt.to) + '), a gap of ' + (g.gap >= 0 ? '+' : '−') + Math.abs(g.gap).toFixed(1) + ' points' : 'not on file for ' + JXC.cname(sel.iso), 'monthly, 2–3 months late', 'carats and US$, separately', JXC.cname(sel.iso) + ' as reporter, partner World', 'UN Comtrade', 'By value both flows fell; the two earlier windows had the opposite sign (Country trade › The question for suppliers).', 'Customs cannot show stock: yields, timing, domestic sales and returns sit between the flows.', 'corridor'],
          ['Polished exports', cpd && L(cpd) ? 'India cut and polished exports US$' + fmt.compact(L(cpd)[1]) + ' in ' + plab(L(cpd)[0]) + (yoy(cpd) ? ', ' + yoy(cpd) : '') : 'not on file', 'monthly, about 2–4 weeks late (trade body, provisional)', 'US$', 'India, all destinations', 'GJEPC provisional statistics', 'Customs records for the same months differ by a few per cent (Country trade › reconciliation).', 'Exports are shipments, not sales to consumers.', 'corridor'],
          ['Market prices', rapi && L(rapi) ? '1-carat asking prices ' + fmt.pct(L(rapi)[1]) + ' in ' + plab(L(rapi)[0]) : 'not on file', 'monthly, early the next month', 'per cent change in asking prices', 'RapNet listings, round D–H, IF–VS2', 'Rapaport RAPI', 'Smaller sizes moved more (0.30 carat); asks are not trades.', 'An asking-price index does not say what changed hands.', 'dprices'],
          ['Retail evidence', (hk && L(hk) ? 'Hong Kong jewellery and watch retail ' + fmt.pct(L(hk)[1]) + ' on a year earlier (' + plab(L(hk)[0]) + ')' : '') + (pce && L(pce) ? '; US spending on jewellery and watches US$' + fmt.compact(L(pce)[1]) + ' (' + L(pce)[0] + ')' : '') || 'not on file', 'monthly (Hong Kong) and yearly (US)', 'value, local currency or US$', 'all jewellery and watches; natural and lab-grown not split', 'Census and Statistics Department (HK); US BEA via FRED', 'Survey shares of lab-grown in engagement rings rise while trade value shares stay small (Markets › Natural against lab-grown).', 'Retail value mixes gold, watches and both diamond types.', 'natlab'],
          ['Exposed firms', 'Eleven companies with documented exposure (disclosed, interpretation, unknown kept apart)', 'annual and quarterly reports', 'as each company reports', 'company scope', 'Company documents', 'Disclosure rarely includes sensitivities; De Beers alone prints its own.', 'Carrying lab-grown goods does not show earnings sensitivity.', 'issuer'],
        ];
        const names = Object.fromEntries(JXC.workspaces.map(w => [w.id, w.name]));
        box.append(h('p.dp-txt.muted', 'Each link is a separate measure with its own clock and scope. Read across for timing and direction only: trade statistics never trace a particular stone, and route changes alone cannot establish origin or wrongdoing.'),
          h('table.t.pipe-t', h('thead', h('tr', ['Link', 'Latest', 'Clock', 'Unit', 'Scope', 'Source', 'Evidence that disagrees', 'Limit of the connection', ''].map(c => h('th.l', c)))),
            h('tbody', links.map(l => h('tr', h('td.l', h('b', l[0])), h('td.l.w', l[1]), h('td.l', l[2]), h('td.l', l[3]), h('td.l.w', l[4]), h('td.l', l[5]), h('td.l.w.muted', l[6]), h('td.l.w.muted', l[7]), h('td.l', h('button.linkbtn', { type: 'button', onclick: () => JXC.grid.open(l[8]) }, (names[l[8]] || l[8]) + ' →')))))));
        tab = { cols: ['Link', 'Latest', 'Clock', 'Unit', 'Scope', 'Source', 'Disagreeing evidence', 'Limit'].map(t => ({ t, l: 1 })), rows: links.map(l => l.slice(0, 8)) };
        ctx.sub(JXC.cname(sel.iso) + ' · ' + (sel.track === 'lab' ? 'lab-grown' : 'natural')); ctx.tableChanged();
      };
      draw(); ctx.on((st, keys) => { if (keys.includes('mkSel')) draw(); }); return { table: () => tab };
    } });
})();
