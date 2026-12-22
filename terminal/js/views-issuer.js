/* Issuer and peers: is an apparent margin improvement operational, a change in accounting treatment, or a change in the
   peer group? One listed company, one identity across Directory, Accounts, Valuation, Risk, this screen and the notes.
   - Identity: full name, ticker, business model, group or segment scope, fiscal year, currency, latest release, price date.
   - Summary: one reasoned sentence on earnings quality and the strongest counterpoint, then the lines that test it, each
     with its period, comparison and source.
   - Reconciliation: reported, company-adjusted and vendor operating income side by side, with the filed items between
     them. A numerical match to an add-back does not prove the vendor's method.
   - Peers: basis (reported or vendor) and membership (same companies or all available) chosen separately, on economic
     groups; members, exclusions and counts shown; the effect of changing membership kept apart from changing definition.
   Reported figures come from SEC filings (US listings) or, where read, the company's own annual report; never from a
   vendor figure promoted to a filing. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, C, E, store } = JXC;
  const D = JXC.data || {}, FL = (D.filings && D.filings.companies) || {}, AC = (D.accounts && D.accounts.companies) || {}, EN = (D.entities && D.entities.entities) || [], PF = (D.profiles && D.profiles.profiles) || [];
  const CC = () => JXC.CC;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fullDay = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? +m[3] + ' ' + MON[+m[2] - 1] + ' ' + m[1] : String(d || ''); };
  const FUND = () => (D.fundamentals && D.fundamentals.companies) || {};
  const symNow = () => { const s = JXC.state.symbol; return s && FUND()[s] ? s : 'SIG'; };
  const on = (ctx, draw, extra) => ctx.on((st, keys) => { if (keys.includes('symbol') || (extra || []).some(k => keys.includes(k))) draw(); });
  const curPre = ccy => !ccy || ccy === 'USD' ? 'US$' : ccy + ' ';
  const money = (v, ccy) => { if (!isNum(v)) return '–'; const a = Math.abs(v), s = v < 0 ? '−' : ''; return s + curPre(ccy) + (a >= 1e9 ? (a / 1e9).toFixed(2) + 'bn' : a >= 1e6 ? (a / 1e6).toFixed(1) + 'm' : a >= 1e3 ? (a / 1e3).toFixed(0) + 'k' : a.toFixed(0)); };
  const exactTitle = (v, ccy) => isNum(v) ? curPre(ccy) + Math.round(v).toLocaleString('en-US') : '';
  const pct = v => isNum(v) ? fmt.pct(v) : '–', pts = v => isNum(v) ? (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + ' pts' : '–';

  /* ---------- reported figures: SEC filings, else the company's annual report; same row shape as Yahoo's ---------- */
  function reported(sym) {
    const c = FL[sym];
    if (c && c.years && c.years.length) return { src: 'SEC', ccy: c.ccy || 'USD', name: c.name, stale: !!c.stale, verifiedAt: c.verifiedAt, rows: c.years.map(y => {
      const r = { d: y.end, start: y.start, weeks: y.weeks, days: y.days, form: y.form, filed: y.filed, link: y.accn ? c.docBase + y.accn.replace(/-/g, '') + '/' : c.filingsUrl, restated: [], adj: y.adj || [], adjRaw: y.adjRaw || [] };
      for (const [k, v] of Object.entries(y.vals)) { r[k] = v.v; if (v.first != null) r.restated.push(k); }
      if (isNum(r.capex)) r.capex = -Math.abs(r.capex); if (!isNum(r.gp) && isNum(r.rev) && isNum(r.cogs)) r.gp = r.rev - r.cogs;
      r.om = isNum(r.op) && isNum(r.rev) && r.rev ? r.op / r.rev * 100 : null; return r; }), adjusted: c.adjusted || [] };
    const a = AC[sym];
    if (a && a.years && a.years.length) return { src: 'annual report', ccy: a.currency, name: a.issuer, stale: false, verifiedAt: a.checked, rows: a.years.map(y => {
      const r = { d: y.end, start: y.start, weeks: y.weeks || null, days: y.end && y.start ? Math.round((Date.parse(y.end) - Date.parse(y.start)) / 864e5) + 1 : 365, form: 'annual report', filed: y.published, link: y.doc_url, restated: y.restated && !/^none/i.test(y.restated) ? ['noted'] : [], adj: [], adjRaw: [], pages: {} };
      for (const [k, key] of [['rev', 'revenue'], ['op', 'operating_profit'], ['ni', 'net_profit'], ['inv', 'inventories'], ['ocf', 'operating_cash_flow'], ['cogs', 'cost_of_sales'], ['gp', 'gross_profit']]) { const v = y.values && y.values[key]; if (v && isNum(v.v)) { r[k] = v.v * a.mult; r.pages[k] = v; } }
      // Gross profit not printed (Titan): worked out from revenue and the calculated cost of goods sold, and labelled so.
      if (!isNum(r.gp) && isNum(r.rev) && isNum(r.cogs)) { r.gp = r.rev - r.cogs; r.gpCalc = (y.gross_profit_note || 'gross profit not printed') + '; calculated here as revenue minus cost of goods sold'; }
      const ad = y.values && y.values.adjusted_operating_profit; if (ad && isNum(ad.v)) r.adjOp = { v: ad.v * a.mult, label: ad.label || 'adjusted operating profit', page: ad.page, url: ad.url || y.doc_url };
      r.om = isNum(r.op) && isNum(r.rev) && r.rev ? r.op / r.rev * 100 : null; r.segments = y.segments || []; return r; }).sort((x, y) => String(x.d).localeCompare(String(y.d))), adjusted: [] };
    return null;
  }
  const vendor = sym => { const f = CC() && CC().fin(sym); return f ? f.years.filter(r => isNum(r.rev)).map(r => Object.assign({}, r, { om: isNum(r.op) && r.rev ? r.op / r.rev * 100 : null })) : []; };
  const near = (rows, d, days) => rows.find(r => Math.abs(Date.parse(r.d) - Date.parse(d)) < (days || 45) * 864e5) || null;

  /* ---------- identity and research coverage ---------- */
  const entity = sym => EN.find(x => x.id === 'eq:' + sym) || null;
  function coverage(sym) {
    const same = EN.filter(x => /^pf:/.test(x.id) && (x.rel || []).some(r => r[0] === 'same body as' && r[1] === 'eq:' + sym));
    const parts = EN.filter(x => (x.rel || []).some(r => r[0] === 'part of' && r[1] === 'eq:' + sym));
    const cand = ((entity(sym) || {}).aliases || []).filter(a => a[1] === 'candidate');
    if (same.length) return { cls: 'verified issuer', profile: PF.find(p => 'pf:' + p.id === same[0].id), parts };
    if (parts.some(x => /^pf:/.test(x.id))) return { cls: 'segment or subsidiary evidence', profile: PF.find(p => 'pf:' + p.id === parts.find(x => /^pf:/.test(x.id)).id), parts, scope: true };
    if (cand.length) return { cls: 'unresolved match', cand, parts };
    return { cls: 'missing research', parts };
  }
  // Economic groups for peers: what the business does, not where it is listed.
  function econ(e) {
    if (!e) return 'Other';
    const n = String(e.note || '') + ' ' + String(e.n || '');
    if (e.seg === 'miners') return 'Miners';
    if (e.seg === 'luxury') return 'Multi-brand luxury houses';
    if (e.seg === 'lgd') return 'Lab-grown growers and brands';
    if (/consign|resale|pre-owned|recommerce/i.test(n)) return 'Consignment and resale';
    if (e.seg === 'services') return 'Services, grading and marketplaces';
    if (/manufactur|exporter|wholesal|cutting|polishing|refin|bullion/i.test(n)) return 'Manufacturers and wholesalers';
    return 'Jewellery retail chains';
  }
  JXC.issuer = { reported, vendor, econ, coverage };

  /* ---------- header: one identity ---------- */
  JXC.define({ id: 'isHead', code: 'HDG', title: 'Issuer', kind: 'head', open: false, keys: 'issuer company listing filing identity', w: 12, h: 1, minW: 2, minH: 1,
    render(ctx) {
      const eqs = (CC() ? CC().live() : []).filter(e => FUND()[e.s]).sort((a, b) => a.n.localeCompare(b.n));
      const sel = JXC.select(eqs.map(e => [e.s, e.n + ' (' + e.s + ')']), symNow(), v => JXC.set({ symbol: v }), 'Company');
      const x = h('span.x');
      const paint = () => {
        const s = symNow(), e = JXC.sym(s) || {}, R = reported(s), L = R && R.rows[R.rows.length - 1], v = vendor(s), lv = v[v.length - 1], ent = entity(s), owns = EN.filter(y => (y.rel || []).some(r => r[0] === 'part of' && r[1] === 'eq:' + s) && y.type === 'brand').map(y => y.name);
        if (sel.setValue) sel.setValue(s); else sel.value = s;
        clear(x).append(h('b', (R && R.name) || e.n), ' · ' + s + (e.exch ? ' on ' + e.exch : '') + ' · ' + econ(e) + (owns.length ? ' · group, brands kept separate: ' + owns.slice(0, 4).join(', ') : ' · group accounts') + ' · reports in ' + ((R && R.ccy) || (FUND()[s] || {}).ccy || '–') +
          (L ? ' · fiscal year to ' + fullDay(L.d) + (L.weeks ? ' (' + L.weeks + ' weeks)' : '') + ' · latest release ' + (L.filed ? fullDay(L.filed) : '–') : lv ? ' · Yahoo year to ' + fullDay(lv.d) : '') +
          (e.ts ? ' · price ' + fullDay(new Date(e.ts * 1000).toISOString().slice(0, 10)) : '') + ' · ' + (R ? (R.src === 'SEC' ? 'SEC filings' + (R.stale ? ' (last verified ' + fullDay(String(R.verifiedAt).slice(0, 10)) + ')' : '') : 'annual report figures') : 'Yahoo standardised only'),
          h('button.btn.sm', { type: 'button', style: { marginLeft: '8px' }, onclick: () => JXC.report && JXC.report.open('note', { id: s, sel: selectionNow(s) }) }, 'Prepare investment note'));
      };
      paint();
      ctx.body.append(h('div.hd.dp-hd', h('span.t', 'Issuer'), sel, x));
      on(ctx, paint); return {};
    } });

  /* ---------- summary: earnings quality in one sentence, the counterpoint, and the lines that test it ---------- */
  function summary(s) {
    const R = reported(s), rows = R ? R.rows : vendor(s), basis = R ? (R.src === 'SEC' ? 'as filed' : 'as reported in the annual report') : 'Yahoo standardised';
    if (rows.length < 2) return null;
    const L = rows[rows.length - 1], P = rows[rows.length - 2], ccy = R ? R.ccy : (FUND()[s] || {}).ccy;
    const gr = (a, b) => isNum(a) && isNum(b) && b > 0 ? (a / b - 1) * 100 : null;
    const sales = gr(L.rev, P.rev), inv = gr(L.inv, P.inv), om = L.om, omP = P.om, dm = isNum(om) && isNum(omP) ? om - omP : null;
    const gm = isNum(L.gp) && L.rev ? L.gp / L.rev * 100 : null, gmP = isNum(P.gp) && P.rev ? P.gp / P.rev * 100 : null;
    const cogs = r => isNum(r.cogs) ? r.cogs : isNum(r.rev) && isNum(r.gp) ? r.rev - r.gp : null;
    const invDays = isNum(cogs(L)) && cogs(L) > 0 && isNum(L.inv) ? ((isNum(P.inv) ? (L.inv + P.inv) / 2 : L.inv) / cogs(L)) * (L.days || 365) : null;
    const conv = isNum(L.ocf) && isNum(L.ni) && L.ni > 0 ? L.ocf / L.ni : null, convWhy = isNum(L.ni) && L.ni <= 0 ? 'not meaningful: net loss' : !isNum(L.ocf) ? 'operating cash flow not on file' : null;
    const items = (L.adj || []).reduce((t, a) => t + a.addBack, 0), itemsPct = L.rev ? items / L.rev * 100 : null;
    const profitTurn = isNum(L.op) && isNum(P.op) && P.op < 0 && L.op > 0 ? 'returned to an operating profit of ' + money(L.op, ccy) + ' from a loss of ' + money(-P.op, ccy).replace(/^/, '') : isNum(L.op) && isNum(P.op) && P.op > 0 && L.op < 0 ? 'moved to an operating loss of ' + money(-L.op, ccy) + ' from a profit of ' + money(P.op, ccy) : null;
    const lead = profitTurn ? 'Operating income ' + profitTurn + ' in the year to ' + fullDay(L.d) + ' (' + basis + ').'
      : 'Operating margin ' + (dm > 0 ? 'rose ' : dm < 0 ? 'fell ' : 'held ') + (isNum(dm) ? Math.abs(dm).toFixed(1) + ' points to ' : 'at ') + (isNum(om) ? om.toFixed(1) + '%' : '–') + ' in the year to ' + fullDay(L.d) + ' (' + basis + ')' + (isNum(sales) ? ', on sales ' + pct(sales) : '') + '.' + (isNum(itemsPct) && Math.abs(itemsPct) >= 0.5 ? ' Filed charges worth ' + itemsPct.toFixed(1) + '% of sales sit inside that margin; adjusted figures leave them out.' : '');
    const counters = [];
    if (isNum(inv) && isNum(sales) && inv - sales > 5) counters.push({ w: inv - sales, t: 'Inventory grew ' + pct(inv) + ' against sales ' + pct(sales) + ': stock is building faster than sales.' });
    if (isNum(conv) && conv < 0.8) counters.push({ w: (0.8 - conv) * 20, t: 'Operating cash flow was only ' + conv.toFixed(2) + '× net income.' });
    if (isNum(itemsPct) && itemsPct >= 1) counters.push({ w: itemsPct * 3, t: 'Part of the apparent improvement rests on how charges are treated: ' + itemsPct.toFixed(1) + '% of sales separates reported from adjusted operating income.' });
    if (isNum(dm) && dm > 0 && isNum(gm) && isNum(gmP) && gm - gmP < 0) counters.push({ w: 5, t: 'Gross margin fell ' + Math.abs(gm - gmP).toFixed(1) + ' points while operating margin rose: the gain came from costs below gross profit.' });
    if (isNum(invDays) && invDays > 250) counters.push({ w: (invDays - 250) / 15, t: 'Stock covers ' + invDays.toFixed(0) + ' days of cost of sales: capital is tied up, and any markdown would fall on a large base.' });
    if (R && R.stale) counters.push({ w: 10, t: 'The filing figures were last verified ' + fullDay(String(R.verifiedAt).slice(0, 10)) + '; SEC did not answer at the latest run.' });
    // Both years, reported against company-adjusted: how much of the reported change is a change in charges.
    let bridge = null, leadOut = lead;
    if (R) {
      const adjOf = row => { const a = (R.adjusted || []).find(z => z.end === row.d && z.key === 'op'); return a ? { v: a.v, items: a.items || [], src: a.src, url: a.url } : row.adjOp ? { v: row.adjOp.v, items: [], src: (R.name || '') + ' annual report, ' + (row.adjOp.label || 'adjusted operating profit'), url: row.adjOp.url } : null; };
      const aL = adjOf(L), aP = adjOf(P);
      if (aL && aP && isNum(L.op) && isNum(P.op) && L.rev && P.rev) {
        const repChg = L.op - P.op, gapL = aL.v - L.op, gapP = aP.v - P.op, share = repChg > 0 ? (gapP - gapL) / repChg * 100 : null;
        const names = [...new Set([...aP.items, ...aL.items].map(i => i[0]))];
        bridge = { ccy, repL: L.op, repP: P.op, adjL: aL.v, adjP: aP.v, gapL, gapP, share, omL: L.op / L.rev * 100, omP: P.op / P.rev * 100, aomL: aL.v / L.rev * 100, aomP: aP.v / P.rev * 100, itemsL: aL.items, itemsP: aP.items, itemNames: names, srcs: [{ name: aL.src, url: aL.url }].concat(aP.url !== aL.url ? [{ name: aP.src, url: aP.url }] : []) };
        if (isNum(share) && share >= 50) {
          leadOut = 'Reported operating income rose ' + money(repChg, ccy) + ' to ' + money(L.op, ccy) + ' in the year to ' + fullDay(L.d) + ' (' + basis + '); about ' + share.toFixed(0) + '% of that gain came from smaller charges, as the gap to company-adjusted income narrowed from ' + money(gapP, ccy) + ' to ' + money(gapL, ccy) + '. Company-adjusted operating income rose ' + money(aL.v - aP.v, ccy) + ' (margin ' + bridge.aomP.toFixed(1) + '% to ' + bridge.aomL.toFixed(1) + '%).';
          counters.push({ w: 100, t: 'The underlying change is the company-adjusted ' + money(aL.v - aP.v, ccy) + '; whether this year\u2019s ' + money(gapL, ccy) + ' of charges recur, and what drove the rest, is not established by the reconciliation.' });
        }
      }
    }
    const counter = counters.sort((a, b) => b.w - a.w)[0];
    return { R, rows, L, P, ccy, basis, lead: leadOut, bridge, counter: counter ? counter.t : 'No strong counterpoint in these lines; check segment mix and one-off items in the filing.', sales, inv, om, omP, dm, gm, gmP, invDays, conv, convWhy };
  }
  JXC.issuer.summary = summary;
  // Issuer metrics as runs (one point per fiscal year, keyed by the year it ends), so rules, the inspector and notes can
  // use them. Values as reported (filing or annual report); margins in per cent, so changes are in points.
  JXC.issuer.registerSeries = sym => {
    const R = reported(sym); if (!R || !JXC.series || !JXC.series.add) return [];
    const name = R.name || (JXC.sym(sym) || {}).n || sym, rows = R.rows, out = [];
    const mk = (key, label, unit, f) => {
      const pts = rows.map(r => [String(r.d).slice(0, 4), f(r)]).filter(x => isNum(x[1])); if (pts.length < 1) return;
      const id = 'fin:' + sym + ':' + key, ps = Object.fromEntries(rows.map(r => [String(r.d).slice(0, 4), r.link]));
      JXC.series.add({ id, title: name + ': ' + label, unit, points: pts, src: R.src === 'SEC' ? 'SEC EDGAR filings' : name + ' annual reports', url: rows[rows.length - 1].link, ps, kind: 'company-reported', group: 'fin', groupName: 'Company filings', track: 'jw', entity: name });
      out.push({ sid: id, label: label + ' (' + (unit === 'percent' ? 'per cent' : unit) + ')' });
    };
    mk('om', 'reported operating margin', 'percent', r => r.om);
    mk('gm', 'gross margin' + (rows.some(r => r.gpCalc) ? ' (calculated)' : ''), 'percent', r => isNum(r.gp) && r.rev ? r.gp / r.rev * 100 : null);
    mk('rev', 'sales', R.ccy, r => r.rev);
    mk('inv', 'inventory', R.ccy, r => r.inv);
    mk('ocf', 'operating cash flow', R.ccy, r => r.ocf);
    const adj = r => { const a = (R.adjusted || []).find(z => z.end === r.d && z.key === 'op'); return a ? a.v - r.op : r.adjOp ? r.adjOp.v - r.op : null; };
    mk('charges', 'charges between reported and company-adjusted operating income', R.ccy, adj);
    return out;
  };
  JXC.define({ id: 'isTop', code: 'IST', title: 'Earnings quality', keys: 'earnings quality summary sales margin inventory cash conversion', w: 12, h: 5, minW: 4, minH: 4,
    render(ctx) {
      const box = h('div.scroll.is-sum'); ctx.body.append(box); let tab = null;
      const draw = () => {
        clear(box); const s = symNow(), x = summary(s);
        if (!x) { box.append(JXC.empty('Too few years on file', 'At least two fiscal years are needed.')); ctx.sub(''); tab = null; return; }
        const src = x.R ? (x.R.src === 'SEC' ? JXC.srcLink((x.L.form || '10-K') + ' filed ' + fullDay(x.L.filed), x.L.link) : JXC.srcLink('annual report, published ' + fullDay(x.L.filed), x.L.link)) : JXC.srcLink('Yahoo Finance', 'https://finance.yahoo.com/quote/' + s);
        const period = 'year to ' + fullDay(x.L.d) + ' against year to ' + fullDay(x.P.d) + (x.L.weeks && x.P.weeks && x.L.weeks !== x.P.weeks ? ' (' + x.L.weeks + ' against ' + x.P.weeks + ' weeks: not like for like)' : '');
        const lines = [
          ['Sales growth', pct(x.sales), money(x.L.rev, x.ccy) + ' against ' + money(x.P.rev, x.ccy)],
          ['Reported operating margin', isNum(x.om) ? x.om.toFixed(1) + '%' : '–', isNum(x.dm) ? pts(x.dm) + ' from ' + x.omP.toFixed(1).replace('-', '−') + '%' : (isNum(x.P.op) && x.P.op < 0 ? 'a loss the year before' : '–')],
          [x.L.gpCalc ? 'Gross margin (calculated)' : 'Gross margin', isNum(x.gm) ? x.gm.toFixed(1) + '%' : '–', (isNum(x.gm) && isNum(x.gmP) ? pts(x.gm - x.gmP) : 'not on file') + (x.L.gpCalc ? ' · ' + x.L.gpCalc : '')],
          ['Inventory growth against sales', pct(x.inv), isNum(x.inv) && isNum(x.sales) ? 'sales ' + pct(x.sales) + '; gap ' + pts(x.inv - x.sales) : '–'],
          ['Inventory days', isNum(x.invDays) ? x.invDays.toFixed(0) + ' days' : '–', 'average stock ÷ cost of sales × days in the year'],
          ['Operating cash flow', money(x.L.ocf, x.ccy), isNum(x.P.ocf) ? 'against ' + money(x.P.ocf, x.ccy) : '–'],
          ['Cash conversion', isNum(x.conv) ? x.conv.toFixed(2) + '×' : 'NM', x.convWhy || 'operating cash flow ÷ net income'],
        ];
        tab = { cols: [{ t: 'Line', l: 1 }, { t: 'Value', l: 1 }, { t: 'Comparison', l: 1 }, { t: 'Period', l: 1 }, { t: 'Basis', l: 1 }], rows: lines.map(l => [l[0], l[1], l[2], period, x.basis]) };
        box.append(h('p.is-lead', x.lead), h('p.is-counter', h('b', 'Strongest counterpoint: '), x.counter),
          h('table.t.is-lines', h('tbody', lines.map(l => h('tr', h('td.l', l[0]), h('td.num.br-now', l[1]), h('td.l.muted', l[2]))))),
          h('p.dp-txt.muted', 'Period: ' + period + '. Basis: ' + x.basis + '. Source: ', src, x.R && x.R.rows[x.R.rows.length - 1].restated.length ? h('span.br-amber', ' · restated in a later filing') : null));
        ctx.sub(((x.R && x.R.name) || (JXC.sym(s) || {}).n) + ' · ' + x.basis);
        ctx.tableChanged();
      };
      draw(); on(ctx, draw); return { table: () => tab };
    } });

  /* ---------- reconciliation: reported, company-adjusted and vendor side by side ---------- */
  function reconOf(s) {
    const R = reported(s); if (!R) return null;
    const L = R.rows[R.rows.length - 1], v = vendor(s), V = near(v, L.d, 12), yccy = (FUND()[s] || {}).ccy;
    const ca = (R.adjusted || []).find(x => x.end === L.d && x.key === 'op') || (L.adjOp ? { v: L.adjOp.v, label: L.adjOp.label, src: 'annual report', url: L.adjOp.url, checked: null, items: [] } : null);
    const items = (L.adj || []).reduce((t, a) => t + a.addBack, 0);
    return { R, L, V, ca, items, sameCcy: !yccy || yccy === R.ccy, yccy, vend: v[v.length - 1] };
  }
  JXC.issuer.reconOf = reconOf;
  JXC.define({ id: 'isRecon', code: 'ISR', title: 'Operating income: reported, company-adjusted and vendor', keys: 'reconcile filed vendor difference adjusted reported restructuring impairment', w: 12, h: 5, minW: 4, minH: 4,
    render(ctx) {
      const box = h('div.scroll.dp-txt'); ctx.body.append(box); let tab = null;
      const draw = () => {
        clear(box); const s = symNow(), r = reconOf(s);
        if (!r) { box.append(h('p', 'No reported figures are on file for this listing: SEC filings cover seven US listings and audited annual reports have been read for Pandora, Richemont, LVMH, Titan and Chow Tai Fook. Yahoo’s standardised figures are shown elsewhere on this screen, labelled. A missing record here says nothing about the company’s filing obligations.')); ctx.sub('No reported figures on file'); tab = null; return; }
        const { R, L, V, ca } = r, ccy = R.ccy;
        if (V && Date.parse(r.vend.d) - Date.parse(L.d) > 45 * 864e5) box.append(h('p.br-amber', 'Yahoo already shows the year to ' + fullDay(r.vend.d) + '; the latest reported year on file ends ' + fullDay(L.d) + '. The comparison below uses the same year.'));
        if (R.stale) box.append(h('p.br-amber', 'SEC did not answer at the latest run: these filing figures were last verified ' + fullDay(String(R.verifiedAt).slice(0, 10)) + '.'));
        const cell = (v, title) => h('div.is-amt', { title: exactTitle(v, ccy) + (title ? ' · ' + title : '') }, money(v, ccy));
        box.append(h('div.is-recon',
          h('div.is-col', h('div.is-k', 'Reported'), cell(L.op, 'operating income as ' + (R.src === 'SEC' ? 'filed' : 'reported')), h('div.is-s', (R.src === 'SEC' ? (L.form || '10-K') : 'annual report' + (L.pages && L.pages.op && L.pages.op.page ? ', ' + L.pages.op.page : '')) + ', year to ' + fullDay(L.d) + (L.pages && L.pages.op && L.pages.op.label ? ' · ' + L.pages.op.label : ''))),
          h('div.is-col', h('div.is-k', 'Company-adjusted'), ca ? cell(ca.v, ca.label) : h('div.is-amt.muted', 'not on file'), h('div.is-s', ca ? [ca.label ? ca.label + ' · ' : '', ca.url ? JXC.srcLink((ca.src || 'release') + (L.adjOp && L.adjOp.page ? ', ' + L.adjOp.page : ''), ca.url) : ca.src || ''] : 'the company’s own non-GAAP figure, where read')),
          h('div.is-col', h('div.is-k', 'Vendor (Yahoo)'), V && r.sameCcy ? cell(V.op, 'Yahoo standardised') : h('div.is-amt.muted', V ? 'other currency' : 'no matching year'), h('div.is-s', V ? 'year to ' + fullDay(V.d) : '–'))));
        const rows = (L.adj || []).map(a => [a.label, a.addBack, a.tag, a.why]);
        if (rows.length) box.append(h('table.t.is-items', h('thead', h('tr', h('th.l', 'Filed items between reported and adjusted'), h('th', 'Amount'))), h('tbody', rows.map(x => h('tr', { title: 'Filed tag ' + x[2] + (x[3] ? ' · ' + x[3] : '') }, h('td.l', '+ ' + x[0]), h('td.num', { title: exactTitle(x[1], ccy) }, money(x[1], ccy))))), h('tr.th-sum', h('td.l', '= Reported plus these items'), h('td.num', { title: exactTitle(L.op + r.items, ccy) }, money(L.op + r.items, ccy)))));
        if ((L.adjRaw || []).length > (L.adj || []).length) box.append(h('details.is-raw', h('summary', 'Every related tag in the filing (' + L.adjRaw.length + ')'), h('ul', L.adjRaw.map(a => h('li', a.tag + ': ' + exactTitle(a.v, a.unit) + ' (' + a.form + ')')))));
        const notes = [];
        if (V && r.sameCcy && isNum(V.op) && isNum(L.op)) {
          const gap = V.op - L.op, res = V.op - (L.op + r.items);
          notes.push(Math.abs(gap) < Math.abs(L.rev || 0) * 1e-4 ? 'Yahoo’s figure equals the reported one.' : 'Yahoo’s figure is ' + money(Math.abs(gap), ccy) + (gap > 0 ? ' above' : ' below') + ' the reported one (' + (L.rev ? (Math.abs(gap) / L.rev * 1e4).toFixed(0) + ' basis points of sales' : '') + '). ' +
            (rows.length && Math.abs(res) <= Math.max(5e3, Math.abs(L.rev || 0) * 1e-5) ? 'The filed items above add up to the difference. That is a numerical match, not proof of the vendor’s method.' : rows.length ? 'The filed items leave ' + money(res, ccy) + ' unexplained.' : R.src === 'SEC' ? 'No filed item accounts for it.' : 'No item in the annual-report figures on file accounts for it; the vendor’s own definition is not published.'));
        }
        if (ca && V && r.sameCcy && isNum(V.op) && Math.abs(ca.v - V.op) >= 1) notes.push('Company-adjusted (' + money(ca.v, ccy) + ') and Yahoo (' + money(V.op, ccy) + ') differ by ' + money(Math.abs(ca.v - V.op), ccy) + ': they are separate figures and are kept separate.');
        notes.forEach(t => box.append(h('p', t)));
        const xb = summary(s), B = xb && xb.bridge;
        if (B) box.append(h('table.t.is-items', h('thead', h('tr', h('th.l', 'Both years'), h('th', 'Year to ' + fullDay(xb.P.d)), h('th', 'Year to ' + fullDay(xb.L.d)), h('th', 'Change'))),
          h('tbody', [['Reported', B.repP, B.repL], ['Company-adjusted', B.adjP, B.adjL], ['Charges between them', B.gapP, B.gapL]].map(q => h('tr', h('td.l', q[0]), h('td.num', money(q[1], ccy)), h('td.num', money(q[2], ccy)), h('td.num', money(q[2] - q[1], ccy))))),
          h('tr', h('td.l', 'Margins, reported / adjusted'), h('td.num', B.omP.toFixed(1) + '% / ' + B.aomP.toFixed(1) + '%'), h('td.num', B.omL.toFixed(1) + '% / ' + B.aomL.toFixed(1) + '%'), h('td.num', ''))),
          isNum(B.share) ? h('p', 'About ' + B.share.toFixed(0) + '% of the reported gain came from smaller charges (calculated here from the company\u2019s reconciliation for both years).') : null);
        tab = { cols: [{ t: 'Line', l: 1 }, { t: 'Amount, ' + ccy }, { t: 'Source', l: 1 }], rows: [['Reported operating income', L.op, R.src === 'SEC' ? 'SEC ' + (L.form || '') : 'annual report'], ...rows.map(x => ['+ ' + x[0] + ' (' + x[2] + ')', x[1], 'SEC']), ca ? ['Company-adjusted', ca.v, ca.src || ''] : null, V && r.sameCcy ? ['Yahoo standardised', V.op, 'Yahoo Finance'] : null].filter(Boolean) };
        ctx.sub((R.name || s) + ' · ' + ccy + ' · year to ' + fullDay(L.d)); ctx.tableChanged();
      };
      draw(); on(ctx, draw); return { table: () => tab };
    } });

  /* ---------- five years ---------- */
  JXC.define({ id: 'isHist', code: 'ISH', title: 'Five years: sales against stock', keys: 'sales growth inventory growth days cash conversion history', w: 8, h: 7, minW: 4, minH: 4,
    render(ctx) {
      const e1 = h('div.chart.dp-half'), e2 = h('div.chart.dp-half'); ctx.body.append(e1, e2);
      const c1 = JXC.makeChart(e1), c2 = JXC.makeChart(e2); let tab = null;
      const draw = () => {
        const s = symNow(), R = reported(s), rows = (R ? R.rows : vendor(s)).slice(-6);
        const yrs = rows.map((r, i) => { const p = rows[i - 1]; const cogs = isNum(r.cogs) ? r.cogs : isNum(r.rev) && isNum(r.gp) ? r.rev - r.gp : null; const avgInv = p && isNum(p.inv) && isNum(r.inv) ? (p.inv + r.inv) / 2 : r.inv;
          return { d: r.d, salesG: p && isNum(p.rev) && p.rev && isNum(r.rev) ? (r.rev / p.rev - 1) * 100 : null, invG: p && isNum(p.inv) && p.inv && isNum(r.inv) ? (r.inv / p.inv - 1) * 100 : null, invDays: isNum(cogs) && cogs > 0 && isNum(avgInv) ? avgInv / cogs * (r.days || 365) : null, conv: isNum(r.ocf) && isNum(r.ni) && r.ni > 0 ? r.ocf / r.ni : null }; }).slice(1);
        const xs = yrs.map(y => (CC() ? CC().fyLabel(y.d) : y.d));
        c1.set(E.base({ legend: E.legend(), grid: { top: 30, bottom: 18 }, tooltip: E.axisTip(v => fmt.pct(v)), xAxis: E.cat(xs), yAxis: E.val({ axisLabel: { formatter: v => v + '%' } }), series: [E.bar('Sales growth', yrs.map(y => y.salesG), C.s1), E.bar('Inventory growth', yrs.map(y => y.invG), C.s4)] }));
        c2.set(E.base({ legend: E.legend(), grid: { top: 30, bottom: 18 }, tooltip: E.axisTip(v => fmt.n(v, 0) + ' days'), xAxis: E.cat(xs), yAxis: E.val({ axisLabel: { formatter: v => v + 'd' } }), series: [E.bar('Inventory days', yrs.map(y => y.invDays), C.s3)] }));
        tab = { cols: [{ t: 'Year to', l: 1 }, { t: 'Sales growth, %' }, { t: 'Inventory growth, %' }, { t: 'Inventory days (calculated here)' }, { t: 'Cash conversion, ×' }], rows: yrs.map(y => [y.d, y.salesG, y.invG, y.invDays, isNum(y.conv) ? y.conv : 'NM']) };
        ctx.sub((R ? (R.src === 'SEC' ? 'As filed' : 'Annual report') : 'Yahoo standardised') + ' · ' + yrs.length + ' years');
        ctx.foot(h('span', 'Inventory days: average stock ÷ cost of sales × days in that fiscal year. Cash conversion is in the table; NM in a loss year. Each measure has its own chart rather than a second axis.'));
        ctx.tableChanged();
      };
      draw(); on(ctx, draw);
      return { resize: () => { c1.resize(); c2.resize(); }, destroy: () => { c1.dispose(); c2.dispose(); }, table: () => tab };
    } });

  /* ---------- research coverage, lab-grown, mix and what is unknown ---------- */
  JXC.define({ id: 'isMix', code: 'ISM', title: 'Research coverage, lab-grown and mix', keys: 'lab-grown exposure segments risks mix coverage profile', w: 4, h: 7, minW: 3, minH: 4,
    render(ctx) {
      const box = h('div.scroll.dp-txt'); ctx.body.append(box);
      const draw = () => {
        clear(box); const s = symNow(), cv = coverage(s), p = cv.profile, e = JXC.sym(s) || {};
        box.append(h('p', h('b', 'Research coverage: ' + cv.cls + '. '), cv.cls === 'verified issuer' ? 'A research profile is linked as the same body.' : cv.cls === 'segment or subsidiary evidence' ? 'Evidence below is for a unit of the group (' + (p ? p.name : '') + '), not the whole issuer.' : cv.cls === 'unresolved match' ? 'A research record carries this ticker but its name differs (' + cv.cand.map(a => a[0]).join(', ') + '); it is not merged until checked.' : 'No research profile is linked yet.'));
        const claim = x => { if (!x) return null; if (typeof x === 'string') return x.trim() ? [x.trim()] : null; const t = String(x.text || x.note || x.summary || '').trim(); if (!t) return null; const u = x.source_url || x.url; return [t, u ? ' ' : '', u ? JXC.srcLink('source', u) : '']; };
        if (p) {
          const lg = Array.isArray(p.lab_grown_position) ? p.lab_grown_position.map(claim).filter(Boolean) : [claim(p.lab_grown_position)].filter(Boolean);
          box.append(h('h4', 'On lab-grown' + (cv.scope ? ' (' + p.name + ')' : '')), ...(lg.length ? lg.map(c => h('p', ...c)) : [h('p.muted', 'Not stated in the sources read.')]));
          if (p.segments && p.segments.length) box.append(h('h4', 'Segments'), ...p.segments.slice(0, 8).filter(x => x && typeof x === 'object').map(x => h('p', h('b', String(x.name || '') + ': '), isNum(x.share_pct) ? fmt.share(x.share_pct) + (x.period ? ' (' + x.period + ')' : '') + ' ' : '', x.note || '', ' ', x.source_url ? JXC.srcLink('source', x.source_url) : '')));
          if (p.risks && p.risks.length) box.append(h('h4', 'Risks the sources name'), ...p.risks.slice(0, 6).map(r => typeof r === 'string' ? h('p', r) : h('p', String(r.text || ''), ' ', r.source_url ? JXC.srcLink('source', r.source_url) : '')));
        } else if (e.note) box.append(h('p.muted', e.note));
        const R = reported(s), seg = R && R.rows[R.rows.length - 1].segments;
        if (seg && seg.length) box.append(h('h4', 'Segments in the annual report'), ...seg.map(g => h('p', h('b', g.name + ': '), 'revenue ' + money(g.revenue * (AC[s] || {}).mult, R.ccy) + (isNum(g.operating_result) ? ', result ' + money(g.operating_result * (AC[s] || {}).mult, R.ccy) : '') + (g.page ? ' (' + g.page + ')' : ''))));
        box.append(h('h4', 'Not known from public sources'), h('p.muted', 'Comparable-store units, realised ticket, markdowns, the age of stock by diamond type and any earnings sensitivity to lab-grown prices are not published; they are not estimated here.'));
        ctx.sub(cv.cls);
      };
      draw(); on(ctx, draw); return {};
    } });

  /* ---------- peers: basis and membership chosen separately ---------- */
  const STALE_DAYS = 456;
  function peerRows(s, opts) {
    const cc = CC(), me = JXC.sym(s) || {}, grp = opts.group === 'seg' ? (e => e.seg === me.seg) : (e => econ(e) === econ(me));
    const pool = cc.live().filter(e => grp(e) && FUND()[e.s] && (opts.withIssuer || e.s !== s)), now = JXC.now ? JXC.now() : Date.now();
    const out = pool.map(e => {
      const base = { e, issuer: e.s === s, day: e.ts ? new Date(e.ts * 1000).toISOString().slice(0, 10) : null };
      const R = reported(e.s), Lr = R && R.rows[R.rows.length - 1], Lv = cc.latest(e.s);
      const rep = Lr && now - Date.parse(Lr.d) <= STALE_DAYS * 864e5 ? { end: Lr.d, om: Lr.om, ccy: R.ccy, src: R.src === 'SEC' ? (Lr.form || '10-K') + ' filed ' + Lr.filed : 'annual report ' + (Lr.filed || ''), link: Lr.link, ni: Lr.ni, ocf: Lr.ocf, weeks: Lr.weeks || null, def: R.src === 'SEC' ? null : (Lr.pages && Lr.pages.op && Lr.pages.op.label) || null } : null;
      const repWhy = !Lr ? 'no reported figures on file' : !rep ? 'latest reported year ended ' + fullDay(Lr.d) + ': not current' : null;
      let ven = null, venWhy = null;
      if (!Lv) venWhy = 'no full year at Yahoo'; else if (now - Date.parse(Lv.d) > STALE_DAYS * 864e5) venWhy = 'Yahoo’s latest year ended ' + fullDay(Lv.d) + ': not current';
      else { const ebitdaUsd = cc.usd(Lv.ebitda, Lv.ccy), ev = isNum(e.mcapUsd) && isNum(Lv.ndUsd) ? e.mcapUsd + Lv.ndUsd : null;
        ven = { end: Lv.d, om: Lv.om, evE: isNum(ev) && isNum(ebitdaUsd) && ebitdaUsd > 0 ? ev / ebitdaUsd : null, pe: isNum(Lv.niUsd) && Lv.niUsd > 0 && e.mcapUsd ? e.mcapUsd / Lv.niUsd : null, invDays: Lv.byType ? null : Lv.invDays, conv: Lv.cashConv }; }
      // Same companies: both bases must describe the same fiscal year.
      const sameYear = rep && ven && Math.abs(Date.parse(rep.end) - Date.parse(ven.end)) <= 45 * 864e5;
      return Object.assign(base, { rep, repWhy, ven, venWhy, sameYear, sameWhy: rep && ven && !sameYear ? 'fiscal years differ: reported ' + fullDay(rep.end) + ', Yahoo ' + fullDay(ven.end) : null });
    });
    const same = out.filter(r => r.rep && r.ven && r.sameYear);
    return { all: out, same, me };
  }
  JXC.issuer.peerRows = peerRows;
  const peerOpt = s => Object.assign({ basis: FL[s] || AC[s] ? 'reported' : 'vendor', members: 'same', withIssuer: false, group: 'econ' }, store.get('is.peers', {}) || {});
  // The exact peer set on screen, with its member list, frozen for a note or a saved comparison.
  function selectionNow(s) {
    const o = peerOpt(s), open = openCmp(s); if (open) return Object.assign({}, open.opts, { ids: open.ids, name: open.name, frozenAt: open.at });
    const P = peerRows(s, o), avail = o.members === 'same' ? P.same : P.all.filter(r => o.basis === 'reported' ? r.rep : r.ven);
    return Object.assign({}, o, { ids: avail.map(r => r.e.s), frozenAt: new Date().toISOString().slice(0, 10) });
  }
  JXC.issuer.selectionNow = selectionNow;
  // Saved comparisons: a name, the issuer, the selection, the frozen member list and every value at full precision.
  const CMP = 'cmp.saved', cmpList = () => (store.get(CMP, []) || []).filter(c => c && c.name), openCmp = s => { const n = store.get('cmp.open', null); return n ? cmpList().find(c => c.name === n && c.sym === s) || null : null; };
  function saveCmp(s, name) {
    const sel = selectionNow(s), P = peerRows(s, sel), rows = (sel.members === 'same' ? P.same : P.all).filter(r => sel.ids.includes(r.e.s));
    const values = Object.fromEntries(rows.map(r => [r.e.s, { n: r.e.n, rep: r.rep ? { end: r.rep.end, om: r.rep.om, def: r.rep.def || null, src: r.rep.src } : null, ven: r.ven ? { end: r.ven.end, om: r.ven.om, pe: r.ven.pe, evE: r.ven.evE } : null }]));
    const list = cmpList().filter(c => !(c.name === name && c.sym === s));
    list.push({ name, sym: s, at: new Date().toISOString(), edition: JXC.exp ? JXC.exp.edition().id : null, opts: { group: sel.group, basis: sel.basis, members: sel.members, withIssuer: sel.withIssuer }, ids: sel.ids, values });
    store.set(CMP, list); store.set('cmp.open', name);
  }
  JXC.issuer.saveCmp = saveCmp;
  JXC.define({ id: 'isPeers', code: 'ISP', title: 'Peers: basis and membership chosen separately', keys: 'peers valuation ev ebitda pe margin inventory days median basis membership', w: 12, h: 8, minW: 4, minH: 4,
    render(ctx) {
      const bar = h('div.th-bar.is-bar'), box = h('div.scroll'); ctx.body.append(bar, box); let tab = null;
      const opt = () => { const c = openCmp(symNow()); return c ? Object.assign({}, c.opts) : peerOpt(symNow()); };
      const setO = p => { store.set('cmp.open', null); store.set('is.peers', Object.assign(peerOpt(symNow()), p)); draw(); };
      const draw = () => {
        clear(bar); clear(box); const s = symNow(), o = opt(), cc = CC(); if (!cc) return;
        const P = peerRows(s, o), med = (rows, f) => cc.median(rows.map(f).filter(isNum)), n = (rows, f) => rows.map(f).filter(isNum).length, cmp = openCmp(s), view = store.get('cmp.view', 'latest');
        const mine = cmpList().filter(c => c.sym === s), nameIn = h('input.is-name', { type: 'text', placeholder: 'Name this comparison', 'aria-label': 'Name for the saved comparison', maxlength: 60 });
        box.append(h('div.is-cmp', mine.length ? JXC.select([['', 'Live selection'], ...mine.map(c => [c.name, 'Saved: ' + c.name])], cmp ? cmp.name : '', v => { store.set('cmp.open', v || null); draw(); }, 'Saved comparisons') : null,
          cmp ? JXC.seg([['original', 'Original'], ['latest', 'Latest']], view, v => { store.set('cmp.view', v); draw(); }, 'Values as saved or as now') : null,
          nameIn, h('button.btn.sm', { type: 'button', onclick: () => { const nm = nameIn.value.trim(); if (!nm) { nameIn.focus(); return; } saveCmp(s, nm); JXC.toast && JXC.toast('Saved "' + nm + '" with its ' + selectionNow(s).ids.length + ' members and the edition.'); draw(); } }, 'Save comparison'),
          cmp ? h('button.btn.sm', { type: 'button', onclick: () => { store.set(CMP, cmpList().filter(c => c !== cmp && !(c.name === cmp.name && c.sym === cmp.sym))); store.set('cmp.open', null); draw(); } }, 'Delete') : null));
        if (cmp) {
          const nowIds = (o.members === 'same' ? P.same : P.all.filter(r => o.basis === 'reported' ? r.rep : r.ven)).map(r => r.e.s), lost = cmp.ids.filter(id => !nowIds.includes(id));
          const rev = []; for (const id of cmp.ids) { const was = cmp.values[id], r = P.all.find(q => q.e.s === id); if (!was || !r) continue; const k = o.basis === 'reported' ? 'rep' : 'ven', a = was[k], b = r[k];
            if (a && b && (a.end !== b.end || Math.abs((a.om || 0) - (b.om || 0)) > 0.05)) rev.push(was.n + ': ' + (isNum(a.om) ? a.om.toFixed(1) + '%' : '–') + ' (' + fullDay(a.end) + ') → ' + (isNum(b.om) ? b.om.toFixed(1) + '%' : '–') + ' (' + fullDay(b.end) + ')');
            if (a && b && (a.def || null) !== (b.def || null)) rev.push(was.n + ': definition ' + (a.def || 'as reported') + ' → ' + (b.def || 'as reported')); }
          box.append(h('p.dp-txt.is-cmpnote', 'Saved comparison "' + cmp.name + '": frozen ' + fullDay(cmp.at) + ', edition ' + (cmp.edition || '–') + ', ' + cmp.ids.length + ' members. ' + (view === 'original' ? 'Showing the values as saved. ' : 'Showing today\u2019s values for the same members. ') + (rev.length ? 'Revised since: ' + rev.join('; ') + '. ' : 'No value or definition has been revised since. ') + (lost.length ? 'No longer available on this basis: ' + lost.join(', ') + '.' : '')));
        }
        bar.append(h('span.muted', 'Basis'), JXC.seg([['reported', 'Reported'], ['vendor', 'Vendor (Yahoo)']], o.basis, v => setO({ basis: v }), 'Basis'),
          h('span.muted', 'Companies'), JXC.seg([['same', 'Same companies (' + P.same.length + ')'], ['all', 'All available']], o.members, v => setO({ members: v }), 'Membership'),
          h('span.muted', 'Group'), JXC.seg([['econ', 'Economic'], ['seg', 'Market segment']], o.group, v => setO({ group: v }), 'Peer group'),
          h('label.is-chk', h('input', { type: 'checkbox', checked: o.withIssuer ? true : null, onchange: e => setO({ withIssuer: e.target.checked }) }), ' include ' + (P.me.n || s)));
        let avail = o.members === 'same' ? P.same : P.all.filter(r => o.basis === 'reported' ? r.rep : r.ven);
        if (cmp) { avail = avail.filter(r => cmp.ids.includes(r.e.s)); if (view === 'original') avail = avail.map(r => { const w = cmp.values[r.e.s] || {}; return Object.assign({}, r, { rep: w.rep ? Object.assign({}, r.rep, w.rep) : r.rep, ven: w.ven ? Object.assign({}, r.ven, w.ven) : r.ven }); }); }
        const val = (r, k) => o.basis === 'reported' ? (r.rep ? r.rep[k] : null) : (r.ven ? r.ven[k] : null);
        const repSame = med(P.same, r => r.rep.om), venSame = med(P.same, r => r.ven.om), venAll = med(P.all.filter(r => r.ven), r => r.ven.om), nVenAll = P.all.filter(r => r.ven).length;
        const grp = o.group === 'seg' ? JXC.segName(P.me.seg) : econ(P.me);
        box.append(h('p.dp-txt', 'Group: ' + grp + ' · ' + P.all.length + ' compan' + (P.all.length === 1 ? 'y' : 'ies') + (o.withIssuer ? ' including ' + (P.me.n || s) + ' (' + (P.all.length - 1) + ' peers)' : ', ' + (P.me.n || s) + ' left out of the median') + '. ' +
          'Reported figures exist for ' + P.all.filter(r => r.rep).length + ': SEC filings for ' + Object.keys(FL).length + ' US listings and audited annual reports read for ' + Object.keys(AC).length + ' others. A missing record does not mean a company has no filing obligation. Fiscal years count as the same year when their end dates are within 45 days; a 53-week year is named on its row.' + (avail.length < 3 ? ' Fewer than three independent peers: treat any median as a pointer only. The selection is not widened to fill it; choose a broader group yourself if you want context.' : '')));
        box.append(h('div.is-meds', h('div', h('div.is-k', 'Same ' + P.same.length + ' companies, reported'), h('div.is-amt', isNum(repSame) ? repSame.toFixed(1) + '%' : '–')), h('div', h('div.is-k', 'Same ' + P.same.length + ' companies, vendor'), h('div.is-amt', isNum(venSame) ? venSame.toFixed(1) + '%' : '–')), h('div', h('div.is-k', 'All ' + nVenAll + ' with vendor figures'), h('div.is-amt', isNum(venAll) ? venAll.toFixed(1) + '%' : '–')),
          h('p.is-eff', 'Median operating margin. Definition effect (same companies, reported to vendor): ' + (isNum(repSame) && isNum(venSame) ? pts(venSame - repSame) : '–') + '. Membership effect (vendor, same companies to all available): ' + (isNum(venSame) && isNum(venAll) ? pts(venAll - venSame) : '–') + '.')));
        if (!avail.length) {
          box.append(h('div.is-cov', h('p', o.members === 'same' ? 'No company in this group has both reported and vendor figures for the same fiscal year, so the same-companies comparison is empty.' : 'No company in this group has ' + (o.basis === 'reported' ? 'reported figures on file' : 'current vendor figures') + '.'),
            h('button.btn.sm', { type: 'button', onclick: () => setO({ members: 'all', basis: 'vendor' }) }, 'Show all ' + nVenAll + ' with vendor figures')));
        } else {
          const rows = avail.slice().sort((a, b) => (b.e.mcapUsd || 0) - (a.e.mcapUsd || 0)), x = v => isNum(v) ? fmt.n(v, 1) + '×' : '–';
          const cols = ['Company', 'Basis', 'Year to', 'Source', 'Op. margin', 'P / E', 'EV / EBITDA', 'Stock days', 'Cash conv.'];
          box.append(h('div.is-wide', h('table.t.is-peers', h('thead', h('tr', cols.map((c, i) => h(i < 4 ? 'th.l' : 'th', c)))),
            h('tbody', rows.map(r => { const v = o.basis === 'reported' ? r.rep : r.ven, src = o.basis === 'reported' ? JXC.srcLink(r.rep.src, r.rep.link) : JXC.srcLink('Yahoo Finance', 'https://finance.yahoo.com/quote/' + r.e.s); return h('tr.click' + (r.issuer ? '.sel' : ''), { onclick: ev => { if (!ev.target.closest('a')) JXC.set({ symbol: r.e.s }); } },
              h('td.l', r.e.n + (r.issuer ? ' (issuer)' : '')), h('td.l.muted', o.basis === 'reported' ? 'Reported, ' + r.rep.ccy + (r.rep.def ? ' · ' + r.rep.def : '') : 'Yahoo standardised'), h('td.l', fullDay(v.end) + (v.weeks === 53 ? ' (53 weeks)' : '')), h('td.l', src),
              h('td.num', isNum(v.om) ? v.om.toFixed(1) + '%' : '–'), h('td.num', o.basis === 'vendor' ? (isNum(v.pe) ? x(v.pe) : 'NM') : '–'), h('td.num', o.basis === 'vendor' ? (isNum(v.evE) ? x(v.evE) : 'NM') : 'not filed'), h('td.num', o.basis === 'vendor' && isNum(v.invDays) ? v.invDays.toFixed(0) : '–'), h('td.num', o.basis === 'vendor' ? x(v.conv) : '–')); })),
            h('tr', h('td.l', h('b', 'Median')), h('td.l', ''), h('td.l', ''), h('td.l', 'count in brackets'), h('td.num', isNum(med(rows, r => val(r, 'om'))) ? med(rows, r => val(r, 'om')).toFixed(1) + '% (' + n(rows, r => val(r, 'om')) + ')' : '–'), h('td.num', o.basis === 'vendor' ? x(med(rows, r => r.ven.pe)) + ' (' + n(rows, r => r.ven.pe) + ')' : '–'), h('td.num', o.basis === 'vendor' ? x(med(rows, r => r.ven.evE)) + ' (' + n(rows, r => r.ven.evE) + ')' : '–'), h('td.num', ''), h('td.num', '')))));
          tab = { cols: cols.map((c, i) => ({ t: c, l: i < 4 ? 1 : 0 })), rows: rows.map(r => { const v = o.basis === 'reported' ? r.rep : r.ven; return [r.e.n + (r.issuer ? ' (issuer)' : ''), o.basis === 'reported' ? 'Reported ' + r.rep.ccy : 'Yahoo standardised', v.end, o.basis === 'reported' ? r.rep.src + ' ' + (r.rep.link || '') : 'Yahoo Finance', isNum(v.om) ? v.om : '', o.basis === 'vendor' && isNum(v.pe) ? v.pe : '', o.basis === 'vendor' && isNum(v.evE) ? v.evE : '', o.basis === 'vendor' && isNum(v.invDays) ? v.invDays : '', o.basis === 'vendor' && isNum(v.conv) ? v.conv : '']; }) };
        }
        const out = P.all.filter(r => !avail.includes(r));
        if (out.length) box.append(h('details.dp-txt', h('summary', 'Left out (' + out.length + ') and why'), ...out.map(r => h('p', h('b', r.e.n + ': '), (o.members === 'same' ? (r.sameWhy || r.repWhy || r.venWhy) : o.basis === 'reported' ? r.repWhy : r.venWhy) || 'not in the selection'))));
        ctx.sub(grp + ' · ' + (o.basis === 'reported' ? 'reported' : 'vendor') + ' · ' + (o.members === 'same' ? 'same companies' : 'all available') + ' · ' + avail.length + ' compared');
        ctx.foot(h('span', cc.fxLine + ' Multiples (P/E, EV/EBITDA) exist only on the vendor basis: filings do not report EBITDA.'));
        ctx.tableChanged();
      };
      draw(); on(ctx, draw); return { table: () => tab };
    } });

  /* ---------- covenant check: only on terms you hold; a scenario, never a fact ---------- */
  JXC.define({ id: 'isCov', code: 'ISC', title: 'Covenant check (your terms, private)', keys: 'covenant leverage markdown scenario debt ebitda headroom breach', w: 12, h: 7, minW: 4, minH: 4,
    render(ctx) {
      const box = h('div.scroll.dp-txt'); ctx.body.append(box);
      const draw = () => {
        clear(box); const s = symNow(), k = 'cov.' + s, v = Object.assign({ name: '', max: '', testDate: '', ebitda: '', netDebt: '', inventory: '', markdown: '', through: 'yes' }, store.get(k, {}));
        const R = reported(s), L = R && R.rows[R.rows.length - 1];
        const inp = (f, lab, ph) => h('label', lab, h('input.rpx-inp', { value: v[f], placeholder: ph || '', 'aria-label': lab, onchange: e => { v[f] = e.target.value; store.set(k, v); draw(); } }));
        box.append(h('p.muted', 'Public filings do not give covenant definitions, test dates or headroom: they are in private credit agreements. Enter the terms you hold; they stay in this browser. The result is a scenario, kept apart from facts, official alerts and headlines.' + (L && isNum(L.inv) ? ' On file: inventory ' + money(L.inv, R.ccy) + ' at ' + fullDay(L.d) + ' (' + (R.src === 'SEC' ? 'filing' : 'annual report') + ').' : '')),
          h('div.lg-grid', inp('name', 'Covenant (as defined)', 'e.g. net debt ÷ EBITDA'), inp('max', 'Maximum allowed (×)'), inp('testDate', 'Test date', 'YYYY-MM-DD'), inp('ebitda', 'EBITDA as defined (amount)'), inp('netDebt', 'Net debt as defined (amount)'), inp('inventory', 'Inventory marked down (amount)', L && isNum(L.inv) ? String(Math.round(L.inv)) : ''), inp('markdown', 'Markdown (%)'),
            h('label', 'Markdown runs through covenant EBITDA?', h('select.rpx-inp', { onchange: e => { v.through = e.target.value; store.set(k, v); draw(); } }, [['yes', 'yes'], ['no', 'no (excluded by the definition)'], ['unknown', 'not stated']].map(([a, b]) => h('option', { value: a, selected: v.through === a ? true : null }, b))))));
        const n = x => x === '' ? null : +x, need = [['the covenant definition', v.name], ['the maximum', n(v.max)], ['the test date', v.testDate], ['EBITDA as defined', n(v.ebitda)], ['net debt as defined', n(v.netDebt)], ['the inventory marked down', n(v.inventory)], ['the markdown', n(v.markdown)]].filter(([, x]) => x === null || x === '' || (typeof x === 'number' && !isFinite(x)));
        if (v.through === 'unknown') need.push('whether the markdown counts in covenant EBITDA');
        if (need.length) { box.append(h('p.br-amber', 'No breach result: missing ' + need.map(x => x[0] || x).join(', ') + '.')); ctx.sub('terms needed'); return; }
        const hit = n(v.inventory) * n(v.markdown) / 100, e1 = v.through === 'yes' ? n(v.ebitda) - hit : n(v.ebitda), lev0 = n(v.netDebt) / n(v.ebitda), lev1 = e1 > 0 ? (n(v.netDebt) + hit * 0) / e1 : null, head = lev1 != null ? n(v.max) - lev1 : null;
        box.append(h('div.' + (lev1 != null && lev1 <= n(v.max) ? 'lg-ok' : 'lg-block'), h('p', h('b', 'Scenario: ' + (lev1 == null ? 'EBITDA falls to zero or below; the ratio is not meaningful and the test fails on any positive net debt.' : lev1 <= n(v.max) ? 'within the covenant' : 'breaches the covenant') + ' at the ' + v.testDate + ' test.')),
          h('p', 'Markdown: ' + fmt.n(n(v.inventory), 0) + ' × ' + v.markdown + '% = ' + fmt.n(hit, 0) + (v.through === 'yes' ? ', taken through covenant EBITDA: ' + fmt.n(n(v.ebitda), 0) + ' − ' + fmt.n(hit, 0) + ' = ' + fmt.n(e1, 0) : ', excluded from covenant EBITDA by the definition entered') + '. ' + v.name + ': ' + lev0.toFixed(2) + '× before, ' + (lev1 == null ? 'not meaningful' : lev1.toFixed(2) + '×') + ' after, against a maximum of ' + n(v.max).toFixed(2) + '×' + (head != null ? ' (headroom ' + head.toFixed(2) + '×)' : '') + '. Net debt is held as entered; a markdown does not change cash.')));
        ctx.sub('scenario, your terms');
      };
      draw(); on(ctx, draw); return {};
    } });

  /* ---------- documented exposure: what the company itself says, kept apart from interpretation and the unknown ---------- */
  const EXP = () => (D.accounts && D.accounts.exposure) || {};
  const EXP_FIELDS = [['products', 'Products'], ['lab_grown', 'Lab-grown'], ['regions', 'Regions'], ['channels', 'Channels'], ['chain_position', 'Position in the chain'], ['natural_price_exposure', 'Natural diamond prices'], ['lab_price_exposure', 'Lab-grown prices'], ['inventory_ownership', 'Inventory ownership'], ['consignment', 'Consignment'], ['pricing_mechanism', 'Pricing']];
  const KIND = { disclosed: 'Disclosed', interpretation: 'Interpretation', unknown: 'Unknown' };
  JXC.issuer.exposure = sym => EXP()[sym] || null;
  JXC.define({ id: 'isExp', code: 'ISX', title: 'Documented exposure', keys: 'exposure lab-grown natural consignment inventory pricing channel region chain', w: 12, h: 8, minW: 4, minH: 4,
    render(ctx) {
      const box = h('div.scroll.dp-txt'); ctx.body.append(box); let tab = null;
      const draw = () => {
        clear(box); const s = symNow(), x = EXP()[s];
        if (!x) { box.append(h('p', 'No documented exposure table for this company yet. Eleven priority issuers have one (Signet, Pandora, Brilliant Earth, Titan, Chow Tai Fook, Richemont, Anglo American / De Beers, Movado, Birks, Envela, Fossil).')); ctx.sub(''); tab = null; return; }
        const rows = EXP_FIELDS.map(([k, n]) => [n, x.fields[k] || { value: 'not researched', kind: 'unknown' }]);
        box.append(h('p.muted', 'Disclosed: the company says it. Interpretation: reasoned from a disclosure (the reasoning is given). Unknown: not disclosed in the documents checked. A company selling lab-grown goods does not tell you its earnings sensitivity; none is estimated here.' + (x.evidence_period ? ' Evidence period: ' + x.evidence_period + '.' : '')),
          h('table.t.is-exp', h('thead', h('tr', h('th.l', 'Field'), h('th.l', 'What the documents show'), h('th.l', 'Kind'), h('th.l', 'Source'))),
            h('tbody', rows.map(([n, f]) => h('tr', h('td.l', n), h('td.l.w', f.value || '–', f.quote ? h('div.muted', '“' + String(f.quote).slice(0, 220) + (String(f.quote).length > 220 ? '…' : '') + '”') : null), h('td.l', h('span.tag' + (f.kind === 'disclosed' ? '' : f.kind === 'interpretation' ? '.br-amber' : '.br-bg'), KIND[f.kind] || f.kind || '–')), h('td.l', f.url ? JXC.srcLink((f.where || 'source') + (f.doc_date ? ', ' + f.doc_date : ''), f.url) : '–'))))),
          (x.gaps || []).length ? h('p.muted', 'Gaps: ' + x.gaps.join(' ')) : null);
        tab = { cols: [{ t: 'Field', l: 1 }, { t: 'Value', l: 1 }, { t: 'Kind', l: 1 }, { t: 'Quote', l: 1 }, { t: 'Source', l: 1 }, { t: 'Document date', l: 1 }, { t: 'Where', l: 1 }], rows: rows.map(([n, f]) => [n, f.value || '', f.kind || '', f.quote || '', f.url || '', f.doc_date || '', f.where || '']) };
        ctx.sub((x.issuer || s) + ' · checked ' + (x.checked || '–')); ctx.tableChanged();
      };
      draw(); on(ctx, draw); return { table: () => tab };
    } });
  // From a market move: the companies with documented exposure to it, and the metric to check next.
  JXC.define({ id: 'mkExposed', code: 'MKX', title: 'Companies with documented exposure', keys: 'exposed companies lab-grown natural prices issuer link', w: 12, h: 6, minW: 4, minH: 4,
    render(ctx) {
      const box = h('div.scroll.dp-txt'); ctx.body.append(box);
      const draw = () => {
        clear(box); const tr = JXC.mkSel ? JXC.mkSel().track : 'nat', key = tr === 'lab' ? 'lab_price_exposure' : 'natural_price_exposure', key2 = tr === 'lab' ? 'lab_grown' : 'chain_position';
        const rows = Object.entries(EXP()).map(([s, x]) => ({ s, x, f: x.fields[key] || {}, g: x.fields[key2] || {} })).filter(r => r.f.kind && r.f.kind !== 'unknown' || r.g.kind === 'disclosed');
        box.append(h('p.muted', 'For ' + (tr === 'lab' ? 'lab-grown' : 'natural') + ' diamond prices: companies whose own documents discuss this exposure. Disclosure, interpretation and the unknown are kept apart; no ranking or sensitivity is implied. The metric to check next is the one that would show an effect first.'),
          rows.length ? h('table.t', h('thead', h('tr', h('th.l', 'Company'), h('th.l', 'What its documents say'), h('th.l', 'Kind'), h('th.l', 'Check next'))), h('tbody', rows.map(r => h('tr.click', { onclick: e => { if (!e.target.closest('a')) { JXC.set({ symbol: r.s }); JXC.grid.open('issuer'); } } }, h('td.l', r.x.issuer || r.s), h('td.l.w', (r.f.value || r.g.value || '–'), r.f.url ? [' ', JXC.srcLink('source', r.f.url)] : null), h('td.l', KIND[r.f.kind || r.g.kind] || '–'), h('td.l', /retail|jewell/i.test(r.x.fields.chain_position && r.x.fields.chain_position.value || '') ? 'gross margin and inventory days in the next filing' : /min|rough|sight/i.test(r.x.fields.chain_position && r.x.fields.chain_position.value || '') ? 'realised price per carat and rough sales volume' : 'gross margin in the next filing'))))) : h('p', 'No company in the researched set discusses this exposure.'));
        ctx.sub(rows.length + ' companies');
      };
      draw(); ctx.on((st, keys) => { if (keys.includes('mkSel')) draw(); }); return {};
    } });

  /* ---------- coverage: every listed company, what is on file for it and how it is classified ---------- */
  JXC.define({ id: 'cvIssuers', code: 'CVI', title: 'Coverage of every listed company', keys: 'coverage issuers research profile filings annual report vendor unresolved missing', w: 12, h: 11, minW: 6, minH: 5,
    render(ctx) {
      const bar = h('div.th-bar'), box = h('div.scroll'); ctx.body.append(bar, box); let tab = null, f = 'all';
      const draw = () => {
        clear(bar); clear(box); const cc = CC(); if (!cc) return; const now = JXC.now ? JXC.now() : Date.now();
        const rows = cc.live().filter(e => FUND()[e.s]).map(e => { const cv = coverage(e.s), R = reported(e.s), L = R && R.rows[R.rows.length - 1], V = cc.latest(e.s);
          return { e, cls: cv.cls, rep: R ? (R.src === 'SEC' ? 'SEC filings' : 'annual report') : 'none', repEnd: L ? L.d : null, ven: V ? V.d : null, venOld: V ? now - Date.parse(V.d) > STALE_DAYS * 864e5 : true, px: e.ts ? new Date(e.ts * 1000).toISOString().slice(0, 10) : null, grp: econ(e), why: cv.cand ? 'name differs: ' + cv.cand.map(a => a[0]).join(', ') : cv.scope && cv.profile ? 'profile is ' + cv.profile.name : '' }; });
        const counts = {}; rows.forEach(r => counts[r.cls] = (counts[r.cls] || 0) + 1);
        const CL = ['verified issuer', 'segment or subsidiary evidence', 'unresolved match', 'missing research'];
        bar.append(JXC.seg([['all', 'All ' + rows.length], ...CL.map(c => [c, c.charAt(0).toUpperCase() + c.slice(1) + ' ' + (counts[c] || 0)])], f, v => { f = v; draw(); }, 'Coverage class'));
        const show = rows.filter(r => f === 'all' || r.cls === f).sort((a, b) => CL.indexOf(a.cls) - CL.indexOf(b.cls) || a.e.n.localeCompare(b.e.n));
        box.append(h('p.dp-txt', 'Reported figures: ' + rows.filter(r => r.rep !== 'none').length + ' of ' + rows.length + ' (SEC filings ' + rows.filter(r => r.rep === 'SEC filings').length + ', annual reports ' + rows.filter(r => r.rep === 'annual report').length + '). Vendor figures older than fifteen months: ' + rows.filter(r => r.venOld).length + '. A company with no research profile is shown as missing research, never as covered.'),
          h('div.is-wide', h('table.t', h('thead', h('tr', ['Company', 'Ticker', 'Group', 'Research coverage', 'Reported figures', 'Latest reported year', 'Latest vendor year', 'Price date', 'Note'].map((c, i) => h(i < 5 || i === 8 ? 'th.l' : 'th', c)))),
            h('tbody', show.map(r => h('tr.click', { onclick: () => { JXC.set({ symbol: r.e.s }); JXC.grid.open('issuer'); } }, h('td.l', r.e.n), h('td.l.muted', r.e.s), h('td.l', r.grp), h('td.l', r.cls), h('td.l', r.rep), h('td.num', r.repEnd ? fullDay(r.repEnd) : '–'), h('td.num' + (r.venOld ? '.br-amber' : ''), r.ven ? fullDay(r.ven) : 'none'), h('td.num', r.px ? fullDay(r.px) : '–'), h('td.l.muted', r.why)))))));
        tab = { cols: ['Company', 'Ticker', 'Group', 'Research coverage', 'Reported figures', 'Latest reported year', 'Latest vendor year', 'Price date', 'Note'].map((t, i) => ({ t, l: 1 })), rows: show.map(r => [r.e.n, r.e.s, r.grp, r.cls, r.rep, r.repEnd || '', r.ven || '', r.px || '', r.why]) };
        ctx.sub(show.length + ' companies'); ctx.tableChanged();
      };
      draw(); return { table: () => tab };
    } });
  JXC.define({ id: 'acQueue', code: 'ACQ', title: 'Annual-report figures: checks and review queue', keys: 'review queue extraction checks release detection restatement source change', w: 12, h: 6, minW: 6, minH: 4,
    render(ctx) {
      const A = D.accounts || {}, ch = A.checks || [], q = A.queue || [], box = h('div.scroll.dp-txt'); ctx.body.append(box);
      const bad = ch.filter(c => !c.ok);
      box.append(h('p', h('b', ch.length + ' arithmetic checks, ' + bad.length + ' failing. '), bad.map(c => c.sym + ' ' + c.fy + ': ' + c.check + ' (' + c.detail + ')').join('; ') || 'Every printed gross profit equals revenue minus cost of sales.'),
        h('table.t', h('thead', h('tr', h('th.l', 'Company'), h('th.l', 'Item'), h('th.l', 'What to do'), h('th.l', 'Document'))), h('tbody', q.sort((a, b) => String(a.due || '').localeCompare(String(b.due || ''))).map(x => h('tr', h('td.l', x.sym), h('td.l', x.kind), h('td.l.w', x.text), h('td.l', x.url ? JXC.srcLink('report', x.url) : '–'))))),
        h('p.muted', 'Report links last checked ' + (A.watchedAt ? String(A.watchedAt).slice(0, 10) : 'never') + ' (weekly). A failed refresh never removes figures already read.'));
      ctx.sub(q.filter(x => x.kind !== 'next release').length + ' to review'); return {};
    } });
  JXC.extraScreens.push({ id: 'coverage', tab: 'Coverage', name: 'Coverage', section: 'src', desc: 'Every listed company: research coverage class, reported figures on file, vendor and price dates. Click a row to open it in Issuer and peers.',
    bands: [[11, ['cvIssuers', 12]], [6, ['acQueue', 12]]], opts: { filters: [] } });

  JXC.extraScreens.push({ id: 'issuer', tab: 'Issuer and peers', name: 'Issuer and peers', section: 'co', before: 'markets',
    desc: 'One listed company for a meeting: identity, earnings quality in one sentence with its counterpoint, reported, company-adjusted and vendor operating income side by side, five years of sales against stock, research coverage, and peers with basis and membership chosen separately.',
    bands: [[1, ['isHead', 12]], [9, ['isTop', 7], ['isMix', 5]], [13, ['isRecon', 12]], [9, ['isPeers', 12]], [8, ['isExp', 12]], [7, ['isCov', 12]], [7, ['isHist', 12]]], opts: { filters: [] } });
})();
