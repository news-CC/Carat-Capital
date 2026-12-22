/* Companies extension: shared maths and small pieces for the financials, risk, valuation and deal-flow cards. */
(function () {
  'use strict';
  const { h, clear, fmt, C, E, isNum } = JXC, D = JXC.data;
  const M = D.markets || { equities: [], segments: [], fx: { rates: { USD: 1 } } };
  const F = D.fundamentals || { companies: {}, risk: {} };
  const EQ = M.equities || [];
  const CC = JXC.CC = { F, M, EQ };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  CC.MON = MON;

  /* ---------- numbers ---------- */
  const nums = a => a.filter(isNum).sort((x, y) => x - y);
  CC.median = a => { const v = nums(a); if (!v.length) return null; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
  CC.quantile = (a, q) => { const v = nums(a); if (!v.length) return null; const i = (v.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return v[lo] + (v[hi] - v[lo]) * (i - lo); };
  CC.mean = a => { const v = a.filter(isNum); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
  CC.sum = a => a.filter(isNum).reduce((s, x) => s + x, 0);
  CC.std = a => { const v = a.filter(isNum); if (v.length < 2) return null; const m = CC.mean(v); return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1)); };
  CC.corr = (a, b) => { const x = [], y = []; for (let i = 0; i < a.length; i++) if (isNum(a[i]) && isNum(b[i])) { x.push(a[i]); y.push(b[i]); } if (x.length < 3) return null; const mx = CC.mean(x), my = CC.mean(y); let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; } return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null; };
  CC.div = (a, b) => (isNum(a) && isNum(b) && b !== 0 ? a / b : null);

  /* ---------- currency ---------- */
  const SUB = { GBp: ['GBP', 100], GBX: ['GBP', 100], ZAc: ['ZAR', 100], ILA: ['ILS', 100] };
  CC.usd = (v, ccy) => { if (!isNum(v) || !ccy) return null; const [b, d] = SUB[ccy] || [ccy, 1]; const r = ((M.fx || {}).rates || {})[b]; return r ? v / d / r : null; };
  CC.fxDate = (M.fx || {}).date || null;
  CC.fxLine = 'Converted to US dollars at the European Central Bank rate of ' + (CC.fxDate ? fmt.day(CC.fxDate) : 'the latest day') + ' (Yahoo Finance for currencies it does not publish, such as the dirham and the rouble) for every year, so trends show the business, not currency moves.';

  /* ---------- labels ---------- */
  CC.dayLabel = (n, long) => { const d = new Date(n * 864e5); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + (long ? d.getUTCFullYear() : String(d.getUTCFullYear()).slice(2)); };
  CC.fyLabel = d => { const m = /^(\d{4})-(\d{2})/.exec(d || ''); if (!m) return d || ''; return +m[2] <= 6 ? 'FY' + m[1] : (m[2] === '12' ? m[1] : 'FY' + m[1]); };
  CC.qLabel = d => { const m = /^(\d{4})-(\d{2})/.exec(d || ''); return m ? MON[+m[2] - 1] + ' ’' + m[1].slice(2) : d; };
  CC.segName = k => JXC.segName(k, true);
  CC.segs = () => JXC.segOrder.filter(k => EQ.some(e => e.seg === k));
  CC.live = () => EQ.filter(e => !e.stale);
  CC.short = (n, max = 22) => (String(n).length > max ? String(n).slice(0, max - 1) + '…' : String(n));

  /* ---------- statements and ratios ---------- */
  const cache = {};
  // Each period: raw figures in the reporting currency plus ratios. Averages use the period before when there is one.
  CC.fin = function (sym) {
    if (cache[sym]) return cache[sym];
    const raw = (F.companies || {})[sym]; if (!raw) return null;
    const build = (S, annual) => {
      if (!S || !S.d) return [];
      const g = (k, i) => (S[k] && isNum(S[k][i]) ? S[k][i] : null);
      const rows = S.d.map((d, i) => {
        const r = { d, i }; for (const k of Object.keys(S)) if (Array.isArray(S[k]) && k !== 'd') r[k] = g(k, i);
        return r;
      });
      rows.forEach((r, i) => {
        const p = rows[i - 1] || null, avg = k => (p && isNum(p[k]) && isNum(r[k]) ? (p[k] + r[k]) / 2 : r[k]);
        const cogs = isNum(r.cogs) ? r.cogs : (isNum(r.rev) && isNum(r.gp) ? r.rev - r.gp : null);
        const days = annual ? 365 : 91.25;
        r.gm = CC.div(r.gp, r.rev) != null ? CC.div(r.gp, r.rev) * 100 : null;
        r.om = CC.div(r.op, r.rev) != null ? CC.div(r.op, r.rev) * 100 : null;
        r.nm = CC.div(r.ni, r.rev) != null ? CC.div(r.ni, r.rev) * 100 : null;
        r.invDays = isNum(cogs) && cogs > 0 && isNum(avg('inv')) ? avg('inv') / cogs * days : null;
        r.invTurn = isNum(cogs) && cogs > 0 && isNum(avg('inv')) && avg('inv') > 0 ? cogs / avg('inv') * (annual ? 1 : 4) : null;
        // Accounts that list costs by type put only materials in cost of sales, which inflates inventory days.
        // Sign used: cost of sales under 35% of sales while year-end stock is over 60% of a year's sales.
        r.byType = annual && isNum(cogs) && isNum(r.rev) && r.rev > 0 && isNum(r.inv) && cogs / r.rev < 0.35 && r.inv / r.rev > 0.6;
        r.invShare = CC.div(r.inv, r.ta) != null ? CC.div(r.inv, r.ta) * 100 : null;
        r.netDebt = isNum(r.debt) && isNum(r.cash) ? r.debt - r.cash : null;
        r.ndEbitda = annual && isNum(r.netDebt) && isNum(r.ebitda) && r.ebitda > 0 ? r.netDebt / r.ebitda : null;
        r.de = isNum(r.debt) && isNum(r.eq) && r.eq > 0 ? r.debt / r.eq : null;
        r.intCover = annual && isNum(r.ebit) && isNum(r.int) && Math.abs(r.int) > 0 ? r.ebit / Math.abs(r.int) : null;
        r.cashConv = isNum(r.ocf) && isNum(r.ni) && r.ni > 0 ? r.ocf / r.ni : null;
        r.fcfX = isNum(r.fcf) ? r.fcf : (isNum(r.ocf) && isNum(r.capex) ? r.ocf + r.capex : null);
        r.capexInt = isNum(r.capex) && isNum(r.rev) && r.rev > 0 ? Math.abs(r.capex) / r.rev * 100 : null;
        r.at = isNum(r.rev) && isNum(avg('ta')) && avg('ta') > 0 ? r.rev / avg('ta') : null;
        r.lev = isNum(avg('ta')) && isNum(avg('eq')) && avg('eq') > 0 ? avg('ta') / avg('eq') : null;
        r.roe = isNum(r.ni) && isNum(avg('eq')) && avg('eq') > 0 ? r.ni / avg('eq') * 100 * (annual ? 1 : 4) : null;
        r.revG = p && isNum(p.rev) && p.rev > 0 && isNum(r.rev) ? (r.rev / p.rev - 1) * 100 : null;
        r.niG = p && isNum(p.ni) && p.ni > 0 && isNum(r.ni) ? (r.ni / p.ni - 1) * 100 : null;
      });
      return rows;
    };
    const out = { sym, ccy: raw.ccy, years: build(raw.a, true), quarters: build(raw.q, false) };
    out.byType = out.years.some(r => r.byType);
    // Year-on-year for quarters: the same quarter a year earlier.
    out.quarters.forEach(q => { const t = Date.parse(q.d); const prev = out.quarters.find(x => Math.abs(Date.parse(x.d) - (t - 365 * 864e5)) < 20 * 864e5); q.revG = prev && isNum(prev.rev) && prev.rev > 0 && isNum(q.rev) ? (q.rev / prev.rev - 1) * 100 : null; });
    return cache[sym] = out;
  };
  // The latest full year with sales, its ratios, and measures that need the share price.
  CC.latest = function (sym) {
    const f = CC.fin(sym), e = JXC.sym(sym); if (!f || !e) return null;
    const ys = f.years.filter(r => isNum(r.rev) && r.rev > 0); if (!ys.length) return null;
    const r = Object.assign({}, ys[ys.length - 1]);
    const first = ys.length >= 4 ? ys[ys.length - 4] : null;
    r.cagr3 = first && first.rev > 0 ? (Math.pow(r.rev / first.rev, 1 / 3) - 1) * 100 : null;
    r.ccy = f.ccy; r.revUsd = CC.usd(r.rev, f.ccy); r.niUsd = CC.usd(r.ni, f.ccy); r.invUsd = CC.usd(r.inv, f.ccy); r.cashUsd = CC.usd(r.cash, f.ccy); r.ndUsd = CC.usd(r.netDebt, f.ccy);
    r.fcfUsd = CC.usd(r.fcfX, f.ccy);
    r.fcfYield = isNum(r.fcfUsd) && e.mcapUsd ? r.fcfUsd / e.mcapUsd * 100 : null;
    r.revPerEmp = isNum(r.revUsd) && e.employees > 0 ? r.revUsd / e.employees : null;
    r.e = e; r.fy = CC.fyLabel(r.d); r.byType = f.byType;
    return r;
  };
  CC.risk = sym => (F.risk || {})[sym] || null;
  CC.byTypeNote = 'Cost of sales under 35% of sales while stock is over 60% of a year’s sales: likely costs listed by type (materials only), so inventory days are not comparable.';
  CC.flagged = e => !!(e && e.flag);    // bullion traders: sales are not jewellery sales

  /* ---------- prices ---------- */
  // Month-end closes and month returns from a daily price file: [{y, m, r}] in percent.
  CC.monthly = function (p) {
    const out = []; if (!p || !p.t) return out; let last = null, prevClose = null;
    for (let i = 0; i < p.t.length; i++) {
      const d = new Date(p.t[i] * 864e5), key = d.getUTCFullYear() * 12 + d.getUTCMonth();
      if (last && key !== last.key) { if (prevClose) out.push({ y: last.y, m: last.m, r: (last.c / prevClose - 1) * 100 }); prevClose = last.c; }
      last = { key, y: d.getUTCFullYear(), m: d.getUTCMonth(), c: p.c[i] };
    }
    if (last && prevClose) out.push({ y: last.y, m: last.m, r: (last.c / prevClose - 1) * 100, partial: true });
    return out;
  };
  CC.dailyRets = (p, from) => { const r = []; for (let i = 1; i < p.t.length; i++) if (p.t[i] >= (from || 0) && p.c[i - 1] > 0 && p.c[i] > 0) r.push({ t: p.t[i], r: (p.c[i] / p.c[i - 1] - 1) * 100 }); return r; };
  // Aligns two daily series on the days both traded; returns paired simple returns.
  CC.pair = function (a, b, from) {
    const t = [], ra = [], rb = []; let i = 0, j = 0, pa = null, pb = null;
    while (i < a.t.length && j < b.t.length) {
      if (a.t[i] < b.t[j]) i++; else if (a.t[i] > b.t[j]) j++;
      else { const ca = a.c[i], cb = b.c[j]; if (pa && pb && ca > 0 && cb > 0 && a.t[i] >= (from || 0)) { t.push(a.t[i]); ra.push(ca / pa - 1); rb.push(cb / pb - 1); } pa = ca; pb = cb; i++; j++; }
    }
    return { t, ra, rb };
  };
  // Underwater curve: percent below the running peak.
  CC.underwater = (t, c) => { let pk = -Infinity; return c.map(v => { if (!isNum(v)) return null; pk = Math.max(pk, v); return (v / pk - 1) * 100; }); };

  /* ---------- events: match researched deals to a listed company by its name or brands ---------- */
  const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/\b(ltd|limited|inc|plc|corp|corporation|co|company|group|holdings?|sa|se|ag|nv|spa|the)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  CC.norm = norm;
  CC.eventsFor = function (e) {
    if (!e) return [];
    const keys = [e.n, ...(e.alias || [])].map(norm).filter(k => k.length >= 4);
    const ev = ((D.research || {}).events || []).filter(x => x && x.date && /^\d{4}-\d{2}-\d{2}/.test(x.date));
    return ev.filter(x => { const hay = ' ' + norm([x.title, ...(x.ents || [])].join(' ')) + ' '; return keys.some(k => hay.includes(' ' + k + ' ')); });
  };

  /* ---------- correlation ordering: average-linkage clustering so similar rows sit together ---------- */
  CC.clusterOrder = function (m) {
    const n = m.length; let groups = Array.from({ length: n }, (_, i) => [i]);
    const sim = (a, b) => { let s = 0, k = 0; for (const i of a) for (const j of b) if (isNum(m[i][j])) { s += m[i][j]; k++; } return k ? s / k : -2; };
    while (groups.length > 1) {
      let best = -Infinity, bi = 0, bj = 1;
      for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) { const s = sim(groups[i], groups[j]); if (s > best) { best = s; bi = i; bj = j; } }
      const merged = groups[bi].concat(groups[bj]); groups = groups.filter((_, k) => k !== bi && k !== bj); groups.push(merged);
    }
    return groups[0];
  };

  /* ---------- UI pieces ---------- */
  // Company picker grouped by segment (native select, same look as the others).
  CC.picker = function (value, onChange, o = {}) {
    const el = h('select.sel', { 'aria-label': o.label || 'Company', onchange: () => onChange(el.value), style: { maxWidth: o.maxW || '230px' } });
    if (o.none) el.append(h('option', { value: '' }, o.none));
    for (const k of CC.segs()) {
      const g = h('optgroup', { label: JXC.segName(k, true) });
      EQ.filter(e => e.seg === k && (!o.filter || o.filter(e))).sort((a, b) => a.n.localeCompare(b.n)).forEach(e => { const op = h('option', { value: e.s }, e.n); if (e.s === value) op.selected = true; g.append(op); });
      if (g.children.length) el.append(g);
    }
    return el;
  };
  // Segment chips with counts, single choice, synced to the shared segment.
  CC.segChips = function (cur, onPick, o = {}) {
    const box = h('div.chips', { role: 'group', 'aria-label': 'Group' });
    const add = (k, label, n, color) => box.append(h('button', { type: 'button', dataset: { k }, 'aria-pressed': String(cur === k), title: k === 'all' ? 'Every company' : JXC.segName(k), onclick: () => { box.paint(k); onPick(k); } }, color ? h('span.swatch', { style: { background: color } }) : null, label, h('small', String(n))));
    const list = o.list || EQ;
    add('all', 'All', list.length);
    for (const k of CC.segs()) { const n = list.filter(e => e.seg === k).length; if (n) add(k, JXC.segName(k, true), n, JXC.segColor(k)); }
    box.paint = v => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === v)));
    return box;
  };
  // A key of the groups shown, for single-series charts coloured by group.
  CC.segKey = function (segs) {
    return h('div.legend-row.cc-key', segs.map(k => h('span', h('i', { style: { background: JXC.segColor(k) } }), JXC.segName(k, true))));
  };
  // One plain line on how a measure is calculated.
  CC.how = text => h('div.cc-how', { title: text }, text);
  // Ranked bar charts: give each bar about 18px so labels never overprint; the card body scrolls when needed.
  CC.fitBars = (el, n, ch) => { const want = Math.max(240, Math.round(n * 18 + 44)) + 'px'; if (el.style.minHeight !== want) { el.style.minHeight = want; if (ch) requestAnimationFrame(() => ch.resize()); } };
  CC.gap = () => h('span', { style: { flex: 1 } });
  CC.lab = t => h('span.lab', t);

  // Horizontal ranked bar chart. rows: [{name, value, color, e, extra}] in display order (top first).
  CC.hbar = function (rows, o = {}) {
    const vf = o.fmt || (v => fmt.n(v, 1));
    const vals = rows.map(r => r.value);
    const hasNeg = vals.some(v => v < 0);
    return E.base({
      grid: { left: 8, right: 64, top: 8, bottom: 8, containLabel: true },
      tooltip: E.itemTip(x => { const r = rows[x.dataIndex]; return r ? E.tt(r.name, [{ color: r.color, name: o.label || 'Value', value: vf(r.value) }, ...(r.extra || [])], r.foot || null) : ''; }),
      xAxis: E.val({ axisLabel: { formatter: v => vf(v).replace(/^\+/, '') }, splitNumber: 3, max: o.max, min: o.min }),
      yAxis: E.cat(rows.map(r => CC.short(r.name, o.labelMax || 24)), { inverse: true, axisLabel: { color: C.ink_2, fontSize: 12, hideOverlap: false, interval: 0 } }),
      series: [{
        type: 'bar', name: o.label || 'Value', barMaxWidth: 14, barCategoryGap: '30%',
        data: rows.map(r => ({ value: r.value, e: r.e, itemStyle: { color: r.color || C.s1, borderRadius: r.value < 0 ? [4, 0, 0, 4] : [0, 4, 4, 0] } })),
        label: { show: true, position: hasNeg ? 'right' : 'right', color: C.ink_2, fontSize: 11.5, formatter: x => (x.value < 0 && hasNeg ? '' : vf(x.value)) },
        markLine: hasNeg ? { silent: true, symbol: 'none', lineStyle: { color: C.line_2, width: 1, type: 'solid' }, label: { show: false }, data: [{ xAxis: 0 }] } : undefined,
      }],
    });
  };
  // Click on a chart item that carries a company: select it everywhere.
  CC.clickSelect = ch => { if (ch && ch.chart) ch.chart.on('click', x => { const e = x.data && x.data.e; if (e && e.s) JXC.set({ symbol: e.s }); }); };
  // In-cell bar for tables: value text plus a thin bar scaled to the column maximum.
  CC.cellBar = (v, max, text, color) => (isNum(v) ? h('span.cc-cell', h('span.cc-cbar', h('i', { style: { width: Math.max(2, Math.min(100, Math.abs(v) / (max || 1) * 100)).toFixed(0) + '%', background: color || C.s1 } })), h('span.num', text)) : '–');
  CC.src = {
    yahoo: () => JXC.srcLink('Yahoo Finance', 'https://finance.yahoo.com/'),
    ecb: () => JXC.srcLink('ECB rates via Frankfurter (Yahoo Finance where the ECB has none)', 'https://frankfurter.dev/'),
    research: () => JXC.srcLink('Research ledger (each record links its source)', null),
  };
  CC.enough = n => isNum(n) && n >= ((F.method || {}).minObs || 60);
})();
