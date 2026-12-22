/* Chart builder and Reports.
   Chart builder: make your own chart in three plain steps (what to look at, how to draw it, the result), save it as a
   picture or a table, or add it to "My report".
   Reports: ready-made reports on a white page (one track at a time, a country, a company, a product, or the user's own
   charts) that print well, download as one web page or as the data. Every figure carries its source. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, C, E, store } = JXC;
  const D = JXC.data || {};
  const T = D.trade || { commodities: [], totals: {}, flows: {}, monthly: {}, months: [], partners: {} };
  const M = D.markets || { equities: [], metals: [], fxBoard: [], benchmarks: [], segments: [], indices: null };
  const EQ = (M.equities || []).filter(e => e.kind === 'eq' || e.seg);
  const RES = () => D.research || {};
  const RECS = () => RES().records || [];
  const PAL = () => [C.s1, C.s2, C.s3, C.s4, C.s5, C.s6, C.s7, C.s8];
  const MAXS = 8, DAY = 86400000;
  const FONT = '"IBM Plex Sans", system-ui, sans-serif';
  const trunc = (s, n) => { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
  const cap1 = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
  const uniq = a => [...new Set(a)];
  const median = a => { const s = a.filter(isNum).sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
  const listJoin = a => a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const slug = s => String(s || 'chart').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 70) || 'chart';
  const clone = o => JSON.parse(JSON.stringify(o));
  const collected = () => { const g = D.status && D.status.generatedAt; return g ? fmt.stamp(g) : 'an unknown date'; };

  /* ---------- units: how a number is written ---------- */
  const U = {
    usd: { k: 'usd', name: 'US$', f: v => fmt.usd(v), ax: v => fmt.usd(v) },
    ct: { k: 'ct', name: 'carats', f: v => fmt.compact(v) + ' ct', ax: v => fmt.compact(v) },
    ppc: { k: 'ppc', name: 'US$ per carat', f: v => '$' + fmt.n(v, v < 100 ? 2 : 0) + ' / ct', ax: v => '$' + fmt.compact(v) },
    pct: { k: 'pct', name: 'percent', f: v => fmt.n(v, Math.abs(v) < 10 && v % 1 ? 1 : 0) + '%', ax: v => fmt.n(v, 0) + '%' },
    chg: { k: 'chg', name: 'percent change', f: v => fmt.pct(v), ax: v => fmt.n(v, 0) + '%' },
    x: { k: 'x', name: 'times', f: v => fmt.x(v), ax: v => fmt.n(v, 0) + '×' },
    idx: { k: 'idx', name: 'index, first point = 100', f: v => fmt.n(v, 1), ax: v => fmt.n(v, 0) },
    pts: { k: 'pts', name: 'index points', f: v => fmt.n(v, 1), ax: v => fmt.n(v, 0) },
    num: { k: 'num', name: '', f: v => fmt.n(v, 2), ax: v => fmt.n(v, 1) },
    people: { k: 'people', name: 'people', f: v => fmt.compact(v), ax: v => fmt.compact(v) },
  };
  const unitCache = {};
  function unitOf(u) {
    if (!u) return U.num; if (typeof u === 'object') return u; if (U[u]) return U[u];
    const s = String(u), l = s.toLowerCase();
    const map = { usd: 'usd', 'us$': 'usd', percent: 'pct', '%': 'pct', carats: 'ct', 'usd per carat': 'ppc', 'index points': 'pts', index: 'pts' };
    if (map[l]) return U[map[l]];
    return unitCache[s] || (unitCache[s] = { k: 'u:' + s, name: s, f: v => fmt.compact(v) + ' ' + s, ax: v => fmt.compact(v) });
  }
  const unitLabel = u => ({ USD: 'US dollars', percent: 'Percent', carats: 'Carats', 'USD per carat': 'US$ per carat', 'index points': 'Index points', units: 'Units', workers: 'Workers' }[u] || cap1(u));

  /* ---------- trade helpers ---------- */
  const tot = (code, y, fl) => ((((T.totals || {})[code] || {})[y] || {})[fl || 'X']) || null;
  const best = code => JXC.bestYear(code);
  const goodYears = code => { const b = best(code); return JXC.tradeYears(code).filter(y => !b || y <= b); };
  const com = code => JXC.com(code) || { code, label: code, short: code, fam: '' };
  const PCOL = { '710491': 's1', '710239': 's2', '7113': 's3', '710421': 's7', '710231': 's8', '711319': 's4', '711311': 's6', '7117': 's5' };
  const comColor = code => C[PCOL[code]] || JXC.famColor(com(code).fam);
  const PNAME = { '710491': 'polished lab-grown diamonds', '710421': 'rough lab-grown diamonds', '710239': 'polished natural diamonds', '710231': 'rough natural diamonds', '7113': 'fine jewellery', '711319': 'jewellery of precious metal other than silver', '711311': 'silver jewellery', '7117': 'fashion jewellery' };
  const pname = code => PNAME[code] || JXC.lc(com(code).label);
  const flowWord = fl => fl === 'M' ? 'imports' : 'exports';
  const traders = fl => fl === 'M' ? 'importers' : 'exporters';
  const ctCache = {};
  const hasCt = code => ctCache[code] != null ? ctCache[code] : (ctCache[code] = JXC.tradeYears(code).some(y => ['X', 'M'].some(f => { const t = tot(code, y, f); return t && t.top.some(r => isNum(r[2]) && r[2] > 0); })));
  const validYear = (code, y) => JXC.tradeYears(code).includes(String(y)) ? String(y) : best(code);
  const TRADE_SRC = () => ({ name: String(T.source || 'UN Comtrade').split(/\.\s/)[0], url: T.sourceUrl || 'https://comtradeplus.un.org/' });
  const MKT_SRC = { name: 'Yahoo Finance public quotes', url: 'https://finance.yahoo.com/' };
  const FX_SRC = { name: 'Frankfurter (European Central Bank reference rates)', url: 'https://frankfurter.dev/' };
  const FUND_SRC = { name: 'Yahoo Finance fundamentals time series', url: 'https://finance.yahoo.com/' };
  const TM = { w: ['Value', U.usd, 'by value'], ct: ['Carats', U.ct, 'by carats'], ppc: ['US$ per carat', U.ppc, 'by value per carat'] };
  const rowPpc = r => isNum(r[2]) && r[2] > 0 && isNum(r[1]) && r[1] > 0 ? r[1] / r[2] : null;
  const rowVal = (r, m) => m === 'w' ? r[1] : m === 'ct' ? (isNum(r[2]) && r[2] > 0 ? r[2] : null) : rowPpc(r);
  function worldVal(code, y, fl, m) {
    const t = tot(code, y, fl); if (!t) return null; if (m === 'w') return t.w;
    let v = 0, c = 0; for (const r of t.top) if (isNum(r[2]) && r[2] > 0) { v += r[1] || 0; c += r[2]; }
    if (m === 'ct') return isNum(t.ct) && t.ct > 0 ? t.ct : (c || null);
    return c > 0 ? v / c : null;
  }
  const stillFilling = code => { const b = best(code), l = JXC.latestYear(code); return b && l && l > b ? `${l} is still being reported, so it is left out of yearly lines.` : null; };
  function tradeCountries(code, fl) {
    const seen = new Map(); for (const yy of JXC.tradeYears(code)) { const t = tot(code, yy, fl); if (t) for (const r of t.top) if (!seen.has(r[0])) seen.set(r[0], 0); }
    const t = tot(code, best(code), fl); if (t) for (const r of t.top) seen.set(r[0], r[1] || 0);
    return [...seen.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0]);
  }
  const monthlyOf = (code, fl, iso) => ((((T.monthly || {})[code] || {})[fl] || {})[iso]) || null;
  function worldMonthly(code, fl, m) {
    const all = Object.values(((T.monthly || {})[code] || {})[fl] || {}), n = (T.months || []).length, k = [], v = [];
    for (let i = 0; i < n; i++) {
      let cnt = 0, sv = 0, cv = 0, cc = 0;
      for (const s of all) { const x = s.v && s.v[i]; if (!isNum(x)) continue; cnt++; sv += x; const c = s.c && s.c[i]; if (isNum(c) && c > 0) { cv += x; cc += c; } }
      k.push(cnt); v.push(m === 'w' ? sv : m === 'ct' ? (cc || null) : (cc > 0 ? cv / cc : null));
    }
    const top = Math.max(0, ...k); return v.map((x, i) => k[i] >= top * 0.75 && k[i] > 0 ? x : null);
  }
  const PGROUPS = () => [['Lab-grown', 'lgd'], ['Natural', 'nat'], ['Jewellery', 'jw']].map(([label, fam]) => ({ label, items: (T.commodities || []).filter(c => c.fam === fam).map(c => [c.code, c.label]) })).filter(g => g.items.length);

  /* ---------- companies ---------- */
  const TRACKN = { lab: 'Lab-grown', nat: 'Natural', jw: 'Jewellery', both: 'Lab-grown and natural' };
  const TRACKC = () => ({ lab: C.s1, nat: C.s2, jw: C.s3, both: C.s7 });
  function coList() { try { return JXC.co && typeof JXC.co.all === 'function' ? (JXC.co.all() || []) : []; } catch (e) { return []; } }
  function coBySym() { const m = {}; for (const c of coList()) if (c && c.sym) m[c.sym] = c; return m; }
  const segTrack = seg => seg === 'lgd' ? 'lab' : seg === 'miners' ? 'nat' : seg === 'services' ? 'both' : 'jw';
  function eqTrack(e, map) { const c = (map || coBySym())[e.s]; const t = c && c.track; return TRACKN[t] ? t : segTrack(e.seg); }
  const CM = [
    ['mcapUsd', 'Market value', 'usd', 'Size', 1], ['revUsd', 'Sales, last year', 'usd', 'Size', 1], ['employees', 'Employees', 'people', 'Size', 1],
    ['gm', 'Gross margin', 'pct', 'Profit'], ['om', 'Operating margin', 'pct', 'Profit'], ['pm', 'Net margin', 'pct', 'Profit'], ['roe', 'Return on equity', 'pct', 'Profit'],
    ['revG', 'Sales growth, last year', 'chg', 'Growth and income'], ['divY', 'Dividend yield', 'pct', 'Growth and income'],
    ['pe', 'Price to earnings (P/E)', 'x', 'Valuation', 1], ['fpe', 'Forward P/E', 'x', 'Valuation', 1], ['pb', 'Price to book value', 'x', 'Valuation', 1], ['ps', 'Price to sales', 'x', 'Valuation', 1], ['evEbitda', 'EV to EBITDA', 'x', 'Valuation', 1],
    ['vol30', 'Price swings, last 30 days', 'pct', 'Risk'], ['dd1y', 'Fall from 1-year high', 'chg', 'Risk'], ['beta', 'Beta (moves with the market)', 'num', 'Risk'],
    ['p:d1', 'Return today', 'chg', 'Returns'], ['p:w1', 'Return over 1 week', 'chg', 'Returns'], ['p:m1', 'Return over 1 month', 'chg', 'Returns'], ['p:m3', 'Return over 3 months', 'chg', 'Returns'],
    ['p:m6', 'Return over 6 months', 'chg', 'Returns'], ['p:ytd', 'Return this year', 'chg', 'Returns'], ['p:y1', 'Return over 1 year', 'chg', 'Returns'], ['p:y3', 'Return over 3 years', 'chg', 'Returns'], ['p:y5', 'Return over 5 years', 'chg', 'Returns'],
  ];
  const cmOf = k => CM.find(m => m[0] === k) || CM[0];
  const CMG = () => uniq(CM.map(m => m[3])).map(g => ({ label: g, items: CM.filter(m => m[3] === g).map(m => [m[0], m[1]]) }));
  function cmVal(e, k) { const m = cmOf(k); let v = k.startsWith('p:') ? (k === 'p:d1' ? e.chg : (e.perf || {})[k.slice(2)]) : e[k]; if (!isNum(v)) return null; if (m[4] && v <= 0) return null; return v; }
  function eqFilterGroups() {
    const map = coBySym(), cnt = f => EQ.filter(f).length;
    const tr = Object.keys(TRACKN).map(t => ['t:' + t, `${TRACKN[t]} (${cnt(e => eqTrack(e, map) === t)})`]).filter(o => !/\(0\)$/.test(o[1]));
    const sg = (M.segments || []).map(s => ['s:' + s.key, `${s.label} (${cnt(e => e.seg === s.key)})`]);
    const cs = uniq(EQ.map(e => e.c)).filter(Boolean).map(c => [c, cnt(e => e.c === c)]).sort((a, b) => b[1] - a[1] || JXC.cname(a[0]).localeCompare(JXC.cname(b[0]))).map(([c, n]) => ['c:' + c, `${JXC.cname(c)} (${n})`]);
    return [{ label: '', items: [['all', `All listed companies (${EQ.length})`]] }, { label: 'Track', items: tr }, { label: 'Sector', items: sg }, { label: 'Country', items: cs }];
  }
  function filterEq(f) {
    const map = coBySym(); f = f || 'all';
    if (f.startsWith('t:')) return EQ.filter(e => eqTrack(e, map) === f.slice(2));
    if (f.startsWith('s:')) return EQ.filter(e => e.seg === f.slice(2));
    if (f.startsWith('c:')) return EQ.filter(e => e.c === f.slice(2));
    return EQ.slice();
  }
  function filterPhrase(f) {
    f = f || 'all'; if (f === 'all') return '';
    if (f.startsWith('t:')) return ` on the ${JXC.lc(TRACKN[f.slice(2)] || '')} track`;
    if (f.startsWith('s:')) return ` in ${JXC.lc(JXC.segName(f.slice(2)))}`;
    if (f.startsWith('c:')) return ` based in ${JXC.cname(f.slice(2))}`;
    return '';
  }

  /* ---------- research classification: which track a figure, event or headline belongs to ---------- */
  const LAB_RE = /lab[- ]?grown|laboratory[- ]grown|lab[- ]created|synthetic|\bLGD\b|\bCVD\b|\bHPHT\b/i;
  const NAT_RE = /natural|\brough\b|\bmines?\b|mining|miner|kimberley|de beers|alrosa|okavango|debswana|catoca|\bkp\b/i;
  const JW_RE = /jewel|\bgold\b|silver|platinum|retail|bridal|ring/i;
  function textTrack(s) { if (LAB_RE.test(s)) return 'lab'; if (NAT_RE.test(s)) return 'nat'; if (JW_RE.test(s)) return 'jw'; return 'gen'; }
  function recTrack(r) {
    if (/^lgd_/.test(r.sec)) return 'lab'; if (/^natural_/.test(r.sec)) return 'nat';
    return textTrack([r.metric, r.entity, r.unit === 'text' ? r.note : ''].filter(Boolean).join(' '));
  }
  const secName = k => (RES().sections || {})[k] || cap1(String(k).replace(/_/g, ' '));
  function rseries() {
    const a = [].concat((D.research && D.research.series) || [], (D.profiles && D.profiles.series) || []), seen = new Set();
    return a.filter(s => s && s.id && Array.isArray(s.points) && s.points.length && !seen.has(s.id) && seen.add(s.id));
  }
  const groupName = g => cap1(String(g || 'Other').replace(/[_-]+/g, ' '));

  /* ---------- colours: an entity keeps its colour, no two series share one, at most eight ---------- */
  function assignColors(keys, pref) {
    const used = new Set(), out = {};
    keys.forEach(k => { const c = pref ? pref(k) : null; if (c && !used.has(c)) { out[k] = c; used.add(c); } });
    const pal = PAL(); keys.forEach(k => { if (!out[k]) { const c = pal.find(x => !used.has(x)) || C.mute; out[k] = c; used.add(c); } });
    return out;
  }

  const empty = (title, text, action) => ({ empty: { title, text, action } });

  /* =====================================================================================================
     Datasets. Each has: name, desc, kind (cat | time | scatter), def() params, draw (what step 2 offers),
     ui(params, set) -> controls, build(params, view) -> result (or a promise of one).
     ===================================================================================================== */
  const DS = {};
  const ORDER = [['Trade', ['tc', 'tt', 'rt', 'cp']], ['Listed companies', ['c1', 'c2', 'px']], ['Research and economy', ['rs', 'rf', 'mc']]];

  // Trade by country
  DS.tc = {
    name: 'Trade by country', desc: 'Which countries sell or buy the most of a product in one year.', kind: 'cat',
    def: () => ({ code: '710491', flow: 'X', year: '', m: 'w' }), vdef: { type: 'hbar', top: 10 },
    draw: { types: ['hbar', 'bar', 'table'], top: true, values: true, log: true },
    ui(p, set) {
      return [F('Product', selG(PGROUPS(), p.code, v => set({ code: v, year: '' }), 'Product'), 'code'),
        F('Direction', JXC.seg([['X', 'Exports'], ['M', 'Imports']], p.flow, v => set({ flow: v }), 'Direction'), 'flow'),
        F('Year', yearSel(p.code, p.year, v => set({ year: v })), 'year'),
        F('Measure', measureSeg(p.code, p.m, v => set({ m: v })), 'm', hasCt(p.code) ? null : 'Jewellery is not reported in carats.')];
    },
    build(p, v) {
      const code = p.code, fl = p.flow === 'M' ? 'M' : 'X', y = validYear(code, p.year), t = tot(code, y, fl), c = com(code), m = hasCt(code) ? (TM[p.m] ? p.m : 'w') : 'w', mm = TM[m];
      if (!t) return empty('No figures for this choice', `There are no ${flowWord(fl)} figures for ${pname(code)} in ${y}. Pick another year or product.`);
      let rows = t.top.map(r => ({ iso: r[0], v: r[1], ct: isNum(r[2]) && r[2] > 0 ? r[2] : null, ppc: rowPpc(r), val: rowVal(r, m) })).filter(r => isNum(r.val) && r.val > 0).sort((a, b) => b.val - a.val);
      const all = rows.length; if (!all) return empty('No figures for this choice', `No country reported ${pname(code)} ${m === 'w' ? '' : 'in carats '}for ${y}.`);
      const n = Math.min(v.top || 10, all); rows = rows.slice(0, n);
      const ct = hasCt(code);
      const cols = [{ t: 'Rank' }, { t: 'Country', l: 1 }, { t: 'Value, US$', f: U.usd.f }, { t: 'Share of world value', f: x => fmt.share(x) }].concat(ct ? [{ t: 'Carats', f: U.ct.f }, { t: 'US$ per carat', f: U.ppc.f }] : []);
      return {
        kind: 'cat', unit: mm[1], title: `${c.label}: largest ${traders(fl)}, ${y}`,
        caption: `The ${n} countries that ${fl === 'M' ? 'imported' : 'exported'} the most ${pname(code)} in ${y}, ${mm[2]}${n < all ? `, out of ${all} that reported` : ''}.`,
        cats: rows.map(r => JXC.cname(r.iso)), keys: rows.map(r => r.iso), series: [{ name: `${cap1(flowWord(fl))}, ${mm[1].name}`, color: comColor(code), data: rows.map(r => r.val) }],
        notes: [y > best(code) ? `${y} is still being reported, so its totals will rise as more countries report.` : null,
          m === 'ppc' ? 'Only countries that report carats. Customs value divided by carats: an average across all sizes and qualities, not a price list.' : null],
        src: [TRADE_SRC()],
        table: { cols, rows: rows.map((r, i) => [i + 1, JXC.cname(r.iso), r.v, t.w > 0 && isNum(r.v) ? r.v / t.w * 100 : null].concat(ct ? [r.ct, r.ppc] : [])) },
      };
    },
  };

  // Trade over time
  DS.tt = {
    name: 'Trade over time', desc: 'How one product’s trade has moved, for the world or chosen countries.', kind: 'time',
    def: () => ({ code: '710491', flow: 'X', isos: ['WLD', 'IND'], freq: 'Y', m: 'w' }), vdef: { type: 'line' },
    draw: { types: ['line', 'area', 'bar', 'table'], index: true, log: true, values: true },
    ui(p, set) {
      const hasM = !!(T.monthly || {})[p.code];
      const opts = [['WLD', 'World']].concat((p.freq === 'M' && hasM ? Object.keys(((T.monthly[p.code] || {})[p.flow]) || {}) : tradeCountries(p.code, p.flow)).map(i => [i, JXC.cname(i)]));
      return [F('Product', selG(PGROUPS(), p.code, v => set({ code: v }), 'Product'), 'code'),
        F('Direction', JXC.seg([['X', 'Exports'], ['M', 'Imports']], p.flow, v => set({ flow: v }), 'Direction'), 'flow'),
        F('How often', JXC.seg([['Y', 'Yearly'], ['M', 'Monthly']].filter(o => o[0] === 'Y' || hasM), hasM ? p.freq : 'Y', v => set({ freq: v }), 'How often'), 'freq', hasM ? null : 'Monthly figures are not collected for this product.'),
        F('World or countries', multi([{ label: 'Largest first', items: opts }], p.isos, v => set({ isos: v }), { add: 'Add a country' }), 'isos'),
        F('Measure', measureSeg(p.code, p.m, v => set({ m: v })), 'm')];
    },
    build(p, v) {
      const code = p.code, fl = p.flow === 'M' ? 'M' : 'X', c = com(code), m = hasCt(code) ? (TM[p.m] ? p.m : 'w') : 'w', mm = TM[m];
      const monthly = p.freq === 'M' && (T.monthly || {})[code];
      let isos = (p.isos || []).slice(0, MAXS); if (!isos.length) isos = ['WLD'];
      const colors = assignColors(isos, i => i === 'WLD' ? C.ink_2 : JXC.countryColor(i));
      let x, raw, series = [], missing = [];
      if (monthly) {
        const n = (T.months || []).length, from = p.last ? Math.max(0, n - p.last) : 0;
        x = (T.months || []).slice(from);
        for (const iso of isos) {
          let d;
          if (iso === 'WLD') d = worldMonthly(code, fl, m);
          else { const s = monthlyOf(code, fl, iso); d = s ? s.v.map((val, i) => m === 'w' ? val : m === 'ct' ? (isNum(s.c && s.c[i]) && s.c[i] > 0 ? s.c[i] : null) : (isNum(val) && isNum(s.c && s.c[i]) && s.c[i] > 0 ? val / s.c[i] : null)) : null; }
          d = d ? d.slice(from).map(q => isNum(q) && q > 0 ? q : null) : null;
          if (!d || !d.some(isNum)) { missing.push(iso === 'WLD' ? 'the world' : JXC.cname(iso)); continue; }
          series.push({ key: iso, name: iso === 'WLD' ? 'World' : JXC.cname(iso), color: colors[iso], data: d, unit: mm[1] });
        }
        raw = x; x = x.map(fmt.monthShort);
      } else {
        x = goodYears(code);
        for (const iso of isos) {
          const d = x.map(y => { if (iso === 'WLD') return worldVal(code, y, fl, m); const t = tot(code, y, fl), r = t && t.top.find(q => q[0] === iso); return r ? rowVal(r, m) : null; }).map(q => isNum(q) && q > 0 ? q : null);
          if (!d.some(isNum)) { missing.push(iso === 'WLD' ? 'the world' : JXC.cname(iso)); continue; }
          series.push({ key: iso, name: iso === 'WLD' ? 'World' : JXC.cname(iso), color: colors[iso], data: d, unit: mm[1] });
        }
      }
      if (!series.length) return empty('No figures for this choice', `There are no ${monthly ? 'monthly ' : ''}${flowWord(fl)} ${m === 'w' ? '' : 'in carats '}of ${pname(code)} on file for ${listJoin(missing)}.`);
      const names = series.map(s => s.name === 'World' ? 'the world' : s.name);
      return {
        kind: 'time', xType: 'cat', x, rawX: raw, unit: mm[1], series,
        title: `${c.label}: ${flowWord(fl)} over time`,
        caption: `${monthly ? 'Monthly' : 'Yearly'} ${flowWord(fl)} of ${pname(code)} ${mm[2]}, for ${listJoin(names)}.`,
        notes: [missing.length ? `No figures on file for ${listJoin(missing)}.` : null,
          monthly ? 'Each country reports on its own schedule, so the newest months hold fewer countries.' : stillFilling(code),
          monthly && isos.includes('WLD') ? 'World is the sum of the countries on file; months where fewer than three quarters of them have reported are left out.' : null,
          m === 'ppc' ? 'Customs value divided by carats, for countries that report carats: an average across all sizes and qualities.' : null,
          !monthly && com(code).since >= 2022 ? 'Lab-grown diamonds have their own customs codes only since 2022.' : null],
        src: [TRADE_SRC()],
      };
    },
  };

  // Routes
  DS.rt = {
    name: 'Routes', desc: 'The biggest country-to-country flows of a product in one year.', kind: 'cat',
    def: () => ({ code: '710491', year: '', from: 'all' }), vdef: { type: 'hbar', top: 15 },
    draw: { types: ['hbar', 'bar', 'table'], top: true, values: true, log: true },
    ui(p, set) {
      const codes = Object.keys(T.flows || {}), groups = PGROUPS().map(g => ({ label: g.label, items: g.items.filter(it => codes.includes(it[0])) })).filter(g => g.items.length);
      const code = codes.includes(p.code) ? p.code : codes[0]; const ys = Object.keys((T.flows || {})[code] || {}).sort().reverse();
      const y = ys.includes(String(p.year)) ? String(p.year) : (ys.includes(String(best(code))) ? String(best(code)) : ys[0]);
      const rows = ((T.flows[code] || {})[y]) || [], ex = new Map(); rows.forEach(r => ex.set(r[0], (ex.get(r[0]) || 0) + (r[2] || 0)));
      return [F('Product', selG(groups, code, v => set({ code: v, year: '', from: 'all' }), 'Product'), 'code'),
        F('Year', JXC.select(ys.map(yy => [yy, yy + (yy > best(code) ? ' (still being reported)' : '')]), y, v => set({ year: v }), 'Year'), 'year'),
        F('From', selG([{ label: '', items: [['all', 'All exporting countries']] }, { label: 'Exporters, largest first', items: [...ex.entries()].sort((a, b) => b[1] - a[1]).map(e => [e[0], JXC.cname(e[0])]) }], p.from, v => set({ from: v }), 'From'), 'from')];
    },
    build(p, v) {
      const codes = Object.keys(T.flows || {}), code = codes.includes(p.code) ? p.code : codes[0]; if (!code) return empty('No routes on file', 'Trade routes have not been collected yet.');
      const ys = Object.keys(T.flows[code] || {}).sort(), y = ys.includes(String(p.year)) ? String(p.year) : (ys.includes(String(best(code))) ? String(best(code)) : ys[ys.length - 1]);
      let rows = ((T.flows[code] || {})[y] || []).filter(r => p.from === 'all' || !p.from || r[0] === p.from).filter(r => isNum(r[2]) && r[2] > 0).sort((a, b) => b[2] - a[2]);
      if (!rows.length) return empty('No routes for this choice', 'Pick another year or exporter.');
      const all = rows.length, n = Math.min(v.top || 15, all); rows = rows.slice(0, n);
      const c = com(code), fromName = p.from && p.from !== 'all' ? JXC.cname(p.from) : null;
      return {
        kind: 'cat', unit: U.usd, title: `${c.label}: largest routes, ${y}`,
        caption: `The ${n} largest ${fromName ? `routes out of ${fromName}` : 'country-to-country routes'} for ${pname(code)} in ${y}, by value.`,
        cats: rows.map(r => `${JXC.cname(r[0])} → ${JXC.cname(r[1])}`), series: [{ name: 'Value, US$', color: comColor(code), data: rows.map(r => r[2]) }],
        notes: [y > best(code) ? `${y} is still being reported.` : null, rows.some(r => r[4]) ? 'Where the exporter did not report a route, the importer’s figure is used (marked “importer” in the table).' : null],
        src: [TRADE_SRC()],
        table: { cols: [{ t: 'Rank' }, { t: 'From', l: 1 }, { t: 'To', l: 1 }, { t: 'Value, US$', f: U.usd.f }].concat(hasCt(code) ? [{ t: 'Carats', f: U.ct.f }, { t: 'US$ per carat', f: U.ppc.f }] : []).concat([{ t: 'Reported by', l: 1 }]),
          rows: rows.map((r, i) => [i + 1, JXC.cname(r[0]), JXC.cname(r[1]), r[2]].concat(hasCt(code) ? [isNum(r[3]) && r[3] > 0 ? r[3] : null, isNum(r[3]) && r[3] > 0 ? r[2] / r[3] : null] : []).concat([r[4] ? 'importer' : 'exporter'])) },
      };
    },
  };

  // Compare products
  DS.cp = {
    name: 'Compare products', desc: 'Several products side by side, world totals by year.', kind: 'time',
    def: () => ({ codes: ['710491', '710239'], flow: 'X', m: 'w' }), vdef: { type: 'line' },
    draw: { types: ['line', 'bar', 'area', 'table'], index: true, log: true, values: true },
    ui(p, set) {
      const anyCt = (p.codes || []).some(hasCt);
      return [F('Products', multi(PGROUPS(), p.codes, v => set({ codes: v }), { add: 'Add a product' }), 'codes'),
        F('Direction', JXC.seg([['X', 'Exports'], ['M', 'Imports']], p.flow, v => set({ flow: v }), 'Direction'), 'flow'),
        F('Measure', JXC.seg([['w', 'Value']].concat(anyCt ? [['ct', 'Carats'], ['ppc', 'US$ per carat']] : []), anyCt ? p.m : 'w', v => set({ m: v }), 'Measure'), 'm', anyCt ? null : 'Jewellery is not reported in carats.')];
    },
    build(p, v) {
      const codes = (p.codes || []).filter(c => JXC.com(c)).slice(0, MAXS); if (!codes.length) return empty('Pick a product', 'Add one or more products in step 1.');
      const fl = p.flow === 'M' ? 'M' : 'X', m = TM[p.m] ? p.m : 'w', mm = TM[m];
      const x = uniq(codes.flatMap(goodYears)).sort(), noCt = [];
      const series = [];
      for (const code of codes) {
        if (m !== 'w' && !hasCt(code)) { noCt.push(com(code).label); continue; }
        const d = x.map(y => { const q = worldVal(code, y, fl, m); return isNum(q) && q > 0 ? q : null; });
        if (d.some(isNum)) series.push({ key: code, name: com(code).label, color: comColor(code), data: d, unit: mm[1] });
      }
      if (!series.length) return empty('No figures for this choice', 'None of these products is reported this way. Try Value.');
      return {
        kind: 'time', xType: 'cat', x, unit: mm[1], series, title: `Products compared: world ${flowWord(fl)}`,
        caption: `World ${flowWord(fl)} by year ${mm[2]}: ${listJoin(series.map(s => pname(s.key)))}.`,
        notes: [noCt.length ? `${listJoin(noCt)}: not reported in carats, so left out.` : null, codes.some(c => com(c).since >= 2022) ? 'Lab-grown diamonds (and the jewellery sub-codes) are counted separately only since 2022.' : null,
          codes.includes('7113') && codes.some(c => ['711319', '711311'].includes(c)) ? 'Non-silver and silver precious jewellery are parts of fine jewellery, not extra to it.' : null,
          m === 'ppc' ? 'World average: value divided by carats for the countries that report carats.' : null,
          'The newest year is left out while countries are still reporting it.'],
        src: [TRADE_SRC()],
      };
    },
  };

  // Listed companies: one measure
  DS.c1 = {
    name: 'Listed companies: one measure', desc: 'Rank companies, sectors or countries on size, profit, value or returns.', kind: 'cat',
    def: () => ({ m: 'mcapUsd', by: 'co', f: 'all', order: 'desc' }), vdef: { type: 'hbar', top: 15 },
    draw: { types: ['hbar', 'bar', 'table'], top: true, values: true, log: true },
    ui(p, set) {
      return [F('Measure', selG(CMG(), p.m, v => set({ m: v }), 'Measure'), 'm'),
        F('Show', JXC.seg([['co', 'Each company'], ['seg', 'Sectors'], ['track', 'Tracks'], ['c', 'Countries']], p.by, v => set({ by: v }), 'Show'), 'by', p.by === 'co' ? null : 'Each bar is the middle value (median) of the companies in it.'),
        F('Which companies', selG(eqFilterGroups(), p.f, v => set({ f: v }), 'Which companies'), 'f'),
        F('Order', JXC.seg([['desc', 'Highest first'], ['asc', 'Lowest first']], p.order, v => set({ order: v }), 'Order'), 'order')];
    },
    build(p, v) {
      const mm = cmOf(p.m), u = unitOf(mm[2]), list = filterEq(p.f), map = coBySym(), dir = p.order === 'asc' ? 1 : -1;
      const vals = list.map(e => ({ e, v: cmVal(e, mm[0]) })).filter(r => isNum(r.v));
      if (!vals.length) return empty('No figures for this choice', 'None of these companies reports this measure. Try another measure or group.');
      const left = list.length - vals.length;
      const notes = [left ? `${left} ${left === 1 ? 'company has' : 'companies have'} no figure${mm[4] ? ' (or a loss, where the measure needs a profit)' : ''} and ${left === 1 ? 'is' : 'are'} left out.` : null];
      const tc = TRACKC();
      if (p.by === 'co') {
        const rows = vals.sort((a, b) => (a.v - b.v) * dir), n = Math.min(v.top || 15, rows.length), sh = rows.slice(0, n);
        const segs = uniq(sh.map(r => r.e.seg));
        return {
          kind: 'cat', unit: u, title: `${mm[1]}: listed companies${filterPhrase(p.f)}`,
          caption: `${mm[1]} of ${n === rows.length ? 'all ' + n : 'the ' + n + ' ' + (dir < 0 ? 'highest' : 'lowest') + ' of ' + rows.length} listed companies${filterPhrase(p.f)}, ${dir < 0 ? 'highest' : 'lowest'} first. Colour shows the sector.`,
          cats: sh.map(r => r.e.n), colors: sh.map(r => JXC.segColor(r.e.seg)), legendItems: segs.map(s => [JXC.segName(s, true), JXC.segColor(s)]),
          series: [{ name: mm[1], color: C.s1, data: sh.map(r => r.v) }], notes, src: [MKT_SRC],
          table: { cols: [{ t: 'Rank' }, { t: 'Company', l: 1 }, { t: 'Ticker', l: 1 }, { t: 'Sector', l: 1 }, { t: 'Track', l: 1 }, { t: 'Country', l: 1 }, { t: mm[1], f: u.f }],
            rows: sh.map((r, i) => [i + 1, r.e.n, r.e.s, JXC.segName(r.e.seg, true), TRACKN[eqTrack(r.e, map)], JXC.cname(r.e.c), r.v]) },
        };
      }
      const keyOf = p.by === 'seg' ? e => e.seg : p.by === 'track' ? e => eqTrack(e, map) : e => e.c;
      const nameOf = p.by === 'seg' ? k => JXC.segName(k, true) : p.by === 'track' ? k => TRACKN[k] : k => JXC.cname(k);
      const colOf = p.by === 'seg' ? k => JXC.segColor(k) : p.by === 'track' ? k => tc[k] : k => JXC.countryColor(k) || C.s1;
      const g = new Map(); vals.forEach(r => { const k = keyOf(r.e); if (!g.has(k)) g.set(k, []); g.get(k).push(r); });
      let rows = [...g.entries()].map(([k, rs]) => ({ k, n: rs.length, v: median(rs.map(r => r.v)), top: rs.slice().sort((a, b) => b.v - a.v)[0].e.n })).sort((a, b) => (a.v - b.v) * dir);
      const n = Math.min(v.top || 15, rows.length); rows = rows.slice(0, n);
      const byW = { seg: 'sector', track: 'track', c: 'country' }[p.by];
      return {
        kind: 'cat', unit: u, title: `${mm[1]}: middle value by ${byW}`,
        caption: `The middle value (median) of ${JXC.lc(mm[1])} for listed companies${filterPhrase(p.f)} in each ${byW}, ${dir < 0 ? 'highest' : 'lowest'} first.`,
        cats: rows.map(r => nameOf(r.k)), colors: rows.map(r => colOf(r.k)), series: [{ name: `${mm[1]}, median`, color: C.s1, data: rows.map(r => r.v) }],
        notes: notes.concat([rows.some(r => r.n < 3) ? 'Groups of one or two companies are shown, but their middle value says little.' : null]), src: [MKT_SRC],
        tipExtra: i => `${rows[i].n} ${rows[i].n === 1 ? 'company' : 'companies'}`,
        table: { cols: [{ t: cap1(byW), l: 1 }, { t: 'Middle value', f: u.f }, { t: 'Companies' }, { t: 'Highest', l: 1 }], rows: rows.map(r => [nameOf(r.k), r.v, r.n, r.top]) },
      };
    },
  };

  // Listed companies: two measures
  DS.c2 = {
    name: 'Listed companies: two measures', desc: 'Each company as a dot: one measure across, another up.', kind: 'scatter',
    def: () => ({ x: 'revG', y: 'p:y1', f: 'all' }), vdef: { type: 'dots' },
    draw: { types: ['dots', 'table'], logxy: true },
    ui(p, set) {
      return [F('Across', selG(CMG(), p.x, v => set({ x: v }), 'Measure across'), 'x'),
        F('Up', selG(CMG(), p.y, v => set({ y: v }), 'Measure up'), 'y'),
        F('Which companies', selG(eqFilterGroups(), p.f, v => set({ f: v }), 'Which companies'), 'f')];
    },
    build(p, v) {
      const mx = cmOf(p.x), my = cmOf(p.y), ux = unitOf(mx[2]), uy = unitOf(my[2]), list = filterEq(p.f);
      let rows = list.map(e => ({ e, x: cmVal(e, mx[0]), y: cmVal(e, my[0]) })).filter(r => isNum(r.x) && isNum(r.y));
      const before = rows.length; if (v.logx) rows = rows.filter(r => r.x > 0); if (v.logy) rows = rows.filter(r => r.y > 0);
      if (!rows.length) return empty('No figures for this choice', 'No company reports both measures. Try another pair.');
      const segs = uniq(rows.map(r => r.e.seg)), map = coBySym();
      return {
        kind: 'scatter', ux, uy, xName: mx[1], yName: my[1], title: `${my[1]} against ${JXC.lc(mx[1])}`,
        caption: `Each dot is one of ${rows.length} listed companies${filterPhrase(p.f)}: ${JXC.lc(mx[1])} across, ${JXC.lc(my[1])} up. Colour shows the sector.`,
        series: segs.map(s => ({ name: JXC.segName(s, true), color: JXC.segColor(s), data: rows.filter(r => r.e.seg === s).map(r => ({ name: r.e.n, value: [r.x, r.y] })) })),
        notes: [list.length - before ? `${list.length - before} companies without both figures are left out.` : null, before - rows.length ? 'Log scale leaves out zero and negative values.' : null], src: [MKT_SRC],
        table: { cols: [{ t: 'Company', l: 1 }, { t: 'Sector', l: 1 }, { t: 'Track', l: 1 }, { t: 'Country', l: 1 }, { t: mx[1], f: ux.f }, { t: my[1], f: uy.f }], rows: rows.map(r => [r.e.n, JXC.segName(r.e.seg, true), TRACKN[eqTrack(r.e, map)], JXC.cname(r.e.c), r.x, r.y]), sort: 5 },
      };
    },
  };

  // Share prices, metals, currencies and baskets
  const PERIODS = [['m1', '1M', 30, 'one month'], ['m3', '3M', 91, 'three months'], ['m6', '6M', 182, 'six months'], ['y1', '1Y', 365, 'one year'], ['y3', '3Y', 1096, 'three years'], ['y5', '5Y', 1826, 'five years']];
  function pxItems() {
    const IDX = M.indices, out = [];
    if (IDX && IDX.series) out.push({ label: 'Sector baskets (equal weight, US$)', items: Object.keys(IDX.series).filter(k => k === 'all' || (M.segments || []).some(s => s.key === k)).map(k => ['idx:' + k, k === 'all' ? 'Basket: all companies' : 'Basket: ' + JXC.segName(k, true)]) });
    out.push({ label: 'Metals', items: (M.metals || []).map(m => [m.s, m.n]) });
    out.push({ label: 'Currencies', items: (M.fxBoard || []).map(m => [m.s, m.n]) });
    out.push({ label: 'Stock market indices', items: (M.benchmarks || []).map(m => [m.s, m.n]) });
    out.push({ label: 'Companies', items: EQ.slice().sort((a, b) => a.n.localeCompare(b.n)).map(e => [e.s, `${e.n} (${e.s})`]) });
    return out.filter(g => g.items.length);
  }
  const METAL_C = () => ({ 'GC=F': C.s4, 'SI=F': C.s8, 'PL=F': C.s6, 'PA=F': C.s7 });
  function pxPref(k) { if (k === 'idx:all') return C.ink_2; if (k.startsWith('idx:')) return JXC.segColor(k.slice(4)); if (METAL_C()[k]) return METAL_C()[k]; const e = JXC.sym(k); return e && e.seg ? JXC.segColor(e.seg) : null; }
  function pxName(k) { if (k === 'idx:all') return 'Basket: all companies'; if (k.startsWith('idx:')) return 'Basket: ' + JXC.segName(k.slice(4), true); const e = JXC.sym(k); return e ? e.n : k; }
  function pxUnit(k) {
    if (k.startsWith('idx:')) return 'basket';
    const e = JXC.sym(k); if (!e) return k;
    if ((M.metals || []).some(m => m.s === k)) return 'US$ an ounce';
    if ((M.fxBoard || []).some(m => m.s === k)) return 'fx:' + k;
    if ((M.benchmarks || []).some(m => m.s === k)) return 'points:' + k;
    return e.ccy || 'price';
  }
  DS.px = {
    name: 'Share prices', desc: 'Companies, metals, currencies and sector baskets over a period.', kind: 'time',
    def: () => ({ syms: ['idx:lgd', 'idx:miners', 'idx:all', 'GC=F'], per: 'y1' }), vdef: { type: 'line', index: true },
    draw: { types: ['line', 'area', 'table'], index: true, log: true },
    ui(p, set) {
      return [F('What to compare', multi(pxItems(), p.syms, v => set({ syms: v }), { add: 'Add a company, metal or basket' }), 'syms'),
        F('Period', JXC.seg(PERIODS.map(x => [x[0], x[1]]), p.per, v => set({ per: v }), 'Period'), 'per')];
    },
    build(p, v) {
      const keys = (p.syms || []).slice(0, MAXS).filter(k => k.startsWith('idx:') ? !!(M.indices && M.indices.series && M.indices.series[k.slice(4)]) : !!JXC.sym(k));
      if (!keys.length) return empty('Pick something to compare', 'Add a company, metal, currency or basket in step 1.');
      const per = PERIODS.find(x => x[0] === p.per) || PERIODS[3], colors = assignColors(keys, pxPref);
      const load = k => {
        if (k.startsWith('idx:')) { const I = M.indices, s = I.series[k.slice(4)]; return Promise.resolve(I.days.map((d, i) => [d, s[i]])); }
        return JXC.px(k).then(P => P.t.map((d, i) => [d, P.c[i]])).catch(() => null);
      };
      return Promise.all(keys.map(load)).then(all => {
        const last = Math.max(...all.filter(Boolean).map(a => a.length ? a[a.length - 1][0] : 0)), from = last - per[2];
        const series = [], missing = [];
        keys.forEach((k, i) => {
          const a = all[i]; if (!a) { missing.push(pxName(k)); return; }
          const d = a.filter(q => q[0] >= from && isNum(q[1])).map(q => [q[0] * DAY, q[1]]);
          if (d.length < 2) { missing.push(pxName(k)); return; }
          const uk = pxUnit(k);
          series.push({ key: k, name: pxName(k), color: colors[k], data: d, unit: { k: uk, name: uk, f: x => fmt.px(x), ax: x => fmt.px(x) } });
        });
        if (!series.length) return empty('No prices on file', `No price history is on file for ${listJoin(keys.map(pxName))}.`);
        return {
          kind: 'time', xType: 'time', unit: series[0].unit, series, headFmt: ms => fmt.dayNum(ms / DAY),
          title: `Prices over ${per[3]}`, caption: `Daily closing prices over ${per[3]}: ${listJoin(series.map(s => s.name))}.`,
          notes: [missing.length ? `No price history on file for ${listJoin(missing)}.` : null, keys.some(k => k.startsWith('idx:')) ? 'Baskets weigh every listed company in a sector equally, in US dollars.' : null, 'Prices are in each company’s own currency.'],
          src: [MKT_SRC].concat(keys.some(k => k.startsWith('idx:')) ? [FX_SRC] : []),
        };
      });
    },
  };

  // Research series (collected by research; appear by themselves when they arrive)
  DS.rs = {
    name: 'Research series', desc: 'Yearly and monthly series collected by research: production, prices, sales.', kind: 'time',
    def: () => ({ group: '', unit: '', ids: [] }), vdef: { type: 'line' },
    draw: { types: ['line', 'bar', 'area', 'table'], index: true, log: true, values: true },
    pick(p) {
      const all = rseries(); if (!all.length) return null;
      const groups = uniq(all.map(s => s.group || 'Other')), group = groups.includes(p.group) ? p.group : groups[0];
      const inG = all.filter(s => (s.group || 'Other') === group), units = uniq(inG.map(s => s.unit || '')), unit = units.includes(p.unit) ? p.unit : units[0];
      const inU = inG.filter(s => (s.unit || '') === unit); let ids = (p.ids || []).filter(id => inU.some(s => s.id === id)); if (!ids.length) ids = inU.slice(0, 4).map(s => s.id);
      return { all, groups, group, inG, units, unit, inU, ids };
    },
    ui(p, set) {
      const k = DS.rs.pick(p);
      if (!k) return [h('p.cbx-hint', 'No research series are on file yet. They appear here by themselves when the research team adds them.')];
      const lab = s => trunc([s.track && s.track !== 'both' ? cap1(s.track) : null, s.entity || null, s.title].filter(Boolean).join(' · '), 80);
      return [F('Group', JXC.select(k.groups.map(g => [g, `${groupName(g)} (${k.all.filter(s => (s.group || 'Other') === g).length})`]), k.group, v => set({ group: v, unit: '', ids: [] }), 'Group'), 'group'),
        k.units.length > 1 ? F('Unit', JXC.select(k.units.map(u => [u, `${unitLabel(u) || 'No unit'} (${k.inG.filter(s => (s.unit || '') === u).length})`]), k.unit, v => set({ unit: v, ids: [] }), 'Unit'), 'unit', 'One unit at a time, so the chart never mixes units.') : null,
        F('Series', multi([{ label: '', items: k.inU.map(s => [s.id, lab(s)]) }], k.ids, v => set({ ids: v }), { add: 'Add a series' }), 'ids')];
    },
    build(p, v) {
      const k = DS.rs.pick(p);
      if (!k) return empty('Research series are not on file yet', 'The research team is collecting yearly and monthly series (production, prices, sales). They will appear here by themselves. Meanwhile, try Researched figures.', { label: 'Show researched figures', ds: 'rf' });
      const sel = k.ids.map(id => k.inU.find(s => s.id === id)).filter(Boolean).slice(0, MAXS);
      const x = uniq(sel.flatMap(s => s.points.map(q => String(q[0])))).sort();
      const colors = assignColors(sel.map(s => s.id), id => { const s = sel.find(q => q.id === id); return s && s.iso3 ? JXC.countryColor(s.iso3) : null; });
      const u = unitOf(k.unit);
      const series = sel.map(s => { const m = new Map(s.points.map(q => [String(q[0]), q[1]])); return { key: s.id, name: trunc(s.entity ? `${s.entity}: ${s.title}` : s.title, 60), color: colors[s.id], data: x.map(q => isNum(m.get(q)) ? m.get(q) : null), unit: u }; });
      const srcs = uniq(sel.map(s => s.source_name + '|' + (s.source_url || ''))).map(z => { const [name, url] = z.split('|'); return { name: name || 'Research', url }; });
      return {
        kind: 'time', xType: 'cat', x, unit: u, series, title: `${groupName(k.group)}${k.unit ? ': ' + JXC.lc(unitLabel(k.unit)) : ''}`,
        caption: `${listJoin(sel.map(s => s.entity || s.title))}, ${sel.every(s => s.freq === 'M') ? 'by month' : sel.every(s => s.freq === 'Q') ? 'by quarter' : 'by period'}, in ${JXC.lc(unitLabel(k.unit)) || 'the published unit'}.`,
        notes: sel.length === 1 && sel[0].note ? [sel[0].note] : [uniq(sel.map(s => s.track)).filter(Boolean).length > 1 ? 'These series come from different tracks (for example lab-grown and natural).' : null],
        src: srcs,
      };
    },
  };

  // Researched figures
  DS.rf = {
    name: 'Researched figures', desc: 'Figures researched from reports and filings, compared as bars, one unit at a time.', kind: 'cat',
    def: () => ({ sec: 'natural_production_country', unit: '', metric: '', period: '' }), vdef: { type: 'hbar', top: 15 },
    draw: { types: ['hbar', 'bar', 'table'], top: true, values: true, log: true },
    pick(p) {
      const num = RECS().filter(r => isNum(r.value) && r.unit !== 'text'); if (!num.length) return null;
      const secs = uniq(num.map(r => r.sec)), sec = secs.includes(p.sec) ? p.sec : secs[0];
      const inS = num.filter(r => r.sec === sec), cnt = (a, f) => { const m = new Map(); a.forEach(r => m.set(f(r), (m.get(f(r)) || 0) + 1)); return [...m.entries()].sort((x, y) => y[1] - x[1]); };
      const units = cnt(inS, r => r.unit), unit = units.some(u => u[0] === p.unit) ? p.unit : units[0][0];
      const inU = inS.filter(r => r.unit === unit), metrics = cnt(inU, r => r.metric), metric = p.metric === 'all' || metrics.some(m => m[0] === p.metric) ? p.metric : metrics[0][0];
      const inM = metric === 'all' ? inU : inU.filter(r => r.metric === metric), periods = cnt(inM, r => String(r.period));
      const autoP = (() => { const ps = periods.filter(q => q[1] >= 3).map(q => q[0]).sort(); return ps.length && periods.length > 1 ? ps[ps.length - 1] : 'all'; })();
      const period = p.period === 'all' || periods.some(q => q[0] === p.period) ? p.period : autoP;
      return { num, secs, sec, inS, units, unit, inU, metrics, metric, inM, periods, period, recs: period === 'all' ? inM : inM.filter(r => String(r.period) === period) };
    },
    ui(p, set) {
      const k = DS.rf.pick(p); if (!k) return [h('p.cbx-hint', 'No researched figures are on file.')];
      const sc = s => k.num.filter(r => r.sec === s).length;
      return [F('Topic', JXC.select(k.secs.map(s => [s, `${secName(s)} (${sc(s)})`]), k.sec, v => set({ sec: v, unit: '', metric: '', period: '' }), 'Topic'), 'sec'),
        F('Unit', JXC.select(k.units.map(u => [u[0], `${unitLabel(u[0])} (${u[1]})`]), k.unit, v => set({ unit: v, metric: '', period: '' }), 'Unit'), 'unit', 'Bars only compare figures in the same unit.'),
        F('Figure', JXC.select([['all', `Every figure in this unit (${k.inU.length})`]].concat(k.metrics.map(m => [m[0], `${trunc(m[0], 70)} (${m[1]})`])), k.metric, v => set({ metric: v, period: '' }), 'Figure'), 'metric'),
        F('Period', JXC.select([['all', 'All periods']].concat(k.periods.slice().sort((a, b) => String(b[0]).localeCompare(String(a[0]))).map(q => [q[0], `${q[0]} (${q[1]})`])), k.period, v => set({ period: v }), 'Period'), 'period')];
    },
    build(p, v) {
      const k = DS.rf.pick(p); if (!k) return empty('No researched figures on file', 'Researched figures appear here when the research ledger has them.');
      let rs = k.recs.slice().sort((a, b) => b.value - a.value); if (!rs.length) return empty('No figures for this choice', 'Pick another figure or period.');
      const all = rs.length, n = Math.min(v.top || 15, all); rs = rs.slice(0, n);
      const u = unitOf(k.unit), many = uniq(rs.map(r => String(r.period))).length > 1, mixed = k.metric === 'all';
      const who = r => r.entity || r.country || (r.iso && r.iso !== 'WLD' ? JXC.cname(r.iso) : 'World');
      const label = r => [mixed ? trunc(r.metric, 34) : null, who(r), many ? String(r.period) : null].filter(Boolean).join(', ');
      const kindName = kd => ({ official: 'Official', 'company-reported': 'Company', 'analyst-estimate': 'Estimate', 'press-report': 'Press' }[kd] || 'Unrated');
      const srcs = uniq(rs.map(r => (r.src || 'Research ledger') + '|' + (r.url || ''))).map(z => { const [name, url] = z.split('|'); return { name, url }; });
      return {
        kind: 'cat', unit: u, title: mixed ? `${secName(k.sec)}: ${JXC.lc(unitLabel(k.unit))}` : trunc(k.metric, 90),
        caption: `${n < all ? `The ${n} largest of ${all}` : `All ${all}`} researched figures${mixed ? ` on ${JXC.lc(secName(k.sec))}` : ''} in ${JXC.lc(unitLabel(k.unit))}${k.period !== 'all' ? `, for ${k.period}` : ''}. Hover a bar for its source.`,
        cats: rs.map(label), series: [{ name: unitLabel(k.unit), color: C.s1, data: rs.map(r => r.value) }],
        colors: rs.map(r => ({ lab: C.s1, nat: C.s2, jw: C.s3 }[recTrack(r)] || C.s7)), legendItems: uniq(rs.map(recTrack)).map(t => [{ lab: 'Lab-grown', nat: 'Natural', jw: 'Jewellery' }[t] || 'General', { lab: C.s1, nat: C.s2, jw: C.s3 }[t] || C.s7]),
        tipExtra: i => `${rs[i].period} · ${kindName(rs[i].kind)} · ${trunc(rs[i].src || '', 60)}`,
        notes: [mixed ? 'Different figures share this unit; read each bar’s name before comparing.' : null, 'Researched figures come from many publishers and are not always measured the same way.'],
        src: srcs.length > 4 ? srcs.slice(0, 4).concat([{ name: `and ${srcs.length - 4} more (see the table)` }]) : srcs,
        table: { cols: [{ t: 'Figure', l: 1, wrap: 1 }, { t: 'Who or where', l: 1 }, { t: 'Period', l: 1 }, { t: 'Value', f: u.f }, { t: 'How solid', l: 1 }, { t: 'Source', l: 1 }],
          rows: rs.map(r => [r.metric, who(r), String(r.period), r.value, { v: kindName(r.kind), t: kindName(r.kind), el: JXC.kindTag(r.kind) }, { v: r.src, t: r.src + (r.url ? ' (' + r.url + ')' : ''), el: JXC.srcLink(trunc(r.src || 'source', 48), r.url) }]) },
      };
    },
  };

  // Economy gauges
  const MAC = () => (D.macro && D.macro.series) || {};
  const pToMs = s => { const [y, m] = String(s).split('-'); return m ? Date.UTC(+y, +m - 1, 1) : Date.UTC(+y, 6, 1); };
  DS.mc = {
    name: 'Economy gauges', desc: 'US jewellery prices, import prices, producer prices and jobs.', kind: 'time',
    def: () => ({ keys: ['cpi_jewelry', 'cpi_all'], yoy: 'yoy', range: 'y5' }), vdef: { type: 'line' },
    draw: { types: ['line', 'area', 'table'], index: true, log: true },
    ui(p, set) {
      const S = MAC(); if (!Object.keys(S).length) return [h('p.cbx-hint', 'No economy series are on file.')];
      return [F('Gauges', multi([{ label: '', items: Object.entries(S).map(([k, s]) => [k, s.title]) }], p.keys, v => set({ keys: v }), { add: 'Add a gauge' }), 'keys'),
        F('Show', JXC.seg([['raw', 'As published'], ['yoy', 'Change on a year earlier']], p.yoy, v => set({ yoy: v }), 'Show'), 'yoy'),
        F('Period', JXC.seg([['y3', '3 years'], ['y5', '5 years'], ['all', 'All']], p.range, v => set({ range: v }), 'Period'), 'range')];
    },
    build(p, v) {
      const S = MAC(), keys = (p.keys || []).filter(k => S[k]).slice(0, MAXS); if (!keys.length) return empty('Pick a gauge', 'Add one or more gauges in step 1.');
      const yoy = p.yoy === 'yoy', colors = assignColors(keys);
      const lastMs = Math.max(...keys.map(k => { const pts = S[k].pts || []; return pts.length ? pToMs(pts[pts.length - 1][0]) : 0; }));
      const from = p.range === 'all' ? -Infinity : lastMs - (p.range === 'y3' ? 3 : 5) * 366 * DAY;
      const series = [];
      for (const k of keys) {
        const s = S[k], pts = (s.pts || []).filter(q => isNum(q[1])), m = new Map(pts.map(q => [String(q[0]), q[1]]));
        const prevOf = per => { const [y, mo] = String(per).split('-'); return mo ? (+y - 1) + '-' + mo : String(+y - 1); };
        let d = pts.map(q => [pToMs(q[0]), yoy ? (m.has(prevOf(q[0])) && m.get(prevOf(q[0])) ? (q[1] / m.get(prevOf(q[0])) - 1) * 100 : null) : q[1]]).filter(q => q[0] >= from && isNum(q[1]));
        if (d.length < 2) continue;
        series.push({ key: k, name: cap1(s.title.replace(/^US /, '')), color: colors[k], data: d, unit: yoy ? U.chg : unitOf(s.unit), freq: s.freq });
      }
      if (!series.length) return empty('Not enough figures', 'These gauges have too few points for this period.');
      const srcs = uniq(keys.map(k => S[k].src + '|' + (S[k].url || ''))).map(z => { const [name, url] = z.split('|'); return { name, url }; });
      return {
        kind: 'time', xType: 'time', unit: series[0].unit, series, canIndex: !yoy, headFmt: ms => { const d = new Date(ms); return series.every(s => s.freq === 'A') ? String(d.getUTCFullYear()) : fmt.month(d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0')); },
        title: keys.length === 1 ? S[keys[0]].title : 'US economy gauges', refLine: yoy ? 0 : null,
        caption: `US ${listJoin(keys.map(k => S[k].title.replace(/^US /, '')))}, ${yoy ? 'change on the same period a year earlier' : 'as published'}, ${p.range === 'all' ? 'all years on file' : 'last ' + (p.range === 'y3' ? 'three' : 'five') + ' years'}.`,
        notes: keys.slice(0, 3).map(k => S[k].what ? `${S[k].title}: ${S[k].what}` : null).concat([yoy && v.index ? 'Index to 100 does not apply to changes on a year earlier.' : null]),
        src: srcs,
      };
    },
  };

  /* ---------- after a dataset answers: index, unit checks, log scale ---------- */
  function indexIt(res) {
    res.series.forEach(s => {
      const pairs = res.xType === 'time', vals = pairs ? s.data.map(q => q[1]) : s.data, base = vals.find(q => isNum(q) && q > 0);
      if (!base) { s.data = pairs ? [] : vals.map(() => null); return; }
      s.data = pairs ? s.data.map(q => [q[0], isNum(q[1]) ? q[1] / base * 100 : null]) : vals.map(q => isNum(q) ? q / base * 100 : null);
      s.unit = U.idx;
    });
    res.unit = U.idx; res.indexed = true; res.refLine = 100;
  }
  function finish(res, v) {
    if (!res || res.empty) return res;
    res.notes = (res.notes || []).filter(Boolean);
    if (res.kind === 'time') {
      const units = uniq(res.series.map(s => (s.unit || res.unit || U.num).k));
      let idx = !!v.index && res.canIndex !== false;
      if (!idx && units.length > 1 && res.canIndex !== false) { idx = true; res.notes.unshift('These are measured in different units or currencies, so each is shown as an index: its first point = 100.'); res.forced = true; }
      if (idx) indexIt(res);
    }
    if (v.log && res.kind !== 'scatter') {
      let cut = 0; const pos = q => { if (isNum(q) && q > 0) return q; if (isNum(q)) cut++; return null; };
      res.series.forEach(s => { s.data = res.xType === 'time' ? s.data.map(q => [q[0], pos(q[1])]) : s.data.map(pos); });
      if (res.kind === 'cat') { const keep = res.series[0].data.map(isNum); if (keep.some(k => !k)) { const f = a => a && a.filter((_, i) => keep[i]); res.cats = f(res.cats); res.colors = f(res.colors); res.series[0].data = f(res.series[0].data); if (res.table) { const names = new Set(res.cats); res.table = Object.assign({}, res.table, { rows: res.table.rows.filter(r => r.some(c => names.has(c))) }); } } }
      if (cut) res.notes.push('Log scale leaves out zero and negative values.');
    }
    return res;
  }
  // The table under a chart, when the dataset did not write its own.
  function autoTable(res) {
    const u = res.unit || U.num;
    if (res.kind === 'cat') return { cols: [{ t: 'Rank' }, { t: 'Name', l: 1 }, { t: res.series[0].name, f: u.f }], rows: res.cats.map((c, i) => [i + 1, c, res.series[0].data[i]]) };
    if (res.kind === 'scatter') return { cols: [{ t: 'Name', l: 1 }, { t: 'Group', l: 1 }, { t: res.xName, f: res.ux.f }, { t: res.yName, f: res.uy.f }], rows: res.series.flatMap(s => s.data.map(d => [d.name, s.name, d.value[0], d.value[1]])) };
    const long = res.xType === 'time' || res.x.length > 60;
    if (long) {
      const lab = q => res.xType === 'time' ? (res.headFmt ? res.headFmt(q) : fmt.dayNum(q / DAY)) : String(q);
      return { cols: [{ t: 'Series', l: 1 }, { t: 'From', l: 1 }, { t: 'To', l: 1 }, { t: 'First', f: x => (res.series[0].unit || u).f(x) }, { t: 'Last', f: x => (res.series[0].unit || u).f(x) }, { t: 'Change', f: x => fmt.pct(x) }, { t: 'Highest', f: x => (res.series[0].unit || u).f(x) }, { t: 'Lowest', f: x => (res.series[0].unit || u).f(x) }],
        rows: res.series.map(s => { const pts = (res.xType === 'time' ? s.data : s.data.map((q, i) => [res.x[i], q])).filter(q => isNum(q[1])); if (!pts.length) return [s.name, '–', '–', null, null, null, null, null]; const a = pts[0], b = pts[pts.length - 1], vs = pts.map(q => q[1]); return [s.name, lab(a[0]), lab(b[0]), a[1], b[1], a[1] > 0 ? (b[1] / a[1] - 1) * 100 : null, Math.max(...vs), Math.min(...vs)]; }) };
    }
    return { cols: [{ t: 'Period', l: 1 }].concat(res.series.map(s => ({ t: s.name, f: (s.unit || u).f }))), rows: res.x.map((x, i) => [x].concat(res.series.map(s => s.data[i]))) };
  }
  const tableOf = res => res.table || autoTable(res);

  /* ---------- the chart option, for the dark screen or for white paper ---------- */
  const TH = { dark: () => ({ ink2: C.ink_2, ink3: C.ink_3, line: C.line, line2: C.line_2, bg: C.bg_1, png: '#0e0e11', paper: false }), paper: () => ({ ink2: '#3d3c42', ink3: '#5f5e66', line: '#e8e5df', line2: '#c9c6bf', bg: '#ffffff', png: '#ffffff', paper: true }) };
  // A legend that wraps onto more lines instead of paging, and the room it needs above the plot.
  function legendRoom(names, width) {
    const w = Math.max(240, (width || 700) - 24); let rows = 1, x = 0;
    names.forEach(n => { const iw = 16 + 5 + String(n).length * 6.8 + 14; if (x && x + iw > w) { rows++; x = 0; } x += iw; });
    return { legend: { type: 'plain' }, rows };
  }
  function optionFor(res, v, th, width) {
    const lr = legendRoom(res.series ? res.series.map(s => s.name) : [], width), lgTop = 16 + lr.rows * 22;
    th = th || TH.dark(); v = v || {};
    const u = res.unit || U.num, type = v.type, log = !!v.log;
    const col = c => th.paper && c === C.ink_2 ? '#55545c' : c;
    const axLab = { color: th.ink3 }, split = { lineStyle: { color: th.line } };
    const valAx = o => E.val(E.merge({ type: log ? 'log' : 'value', axisLabel: Object.assign({ formatter: x => u.ax(x) }, axLab), splitLine: split }, o || {}));
    const refMark = y => ({ silent: true, symbol: 'none', lineStyle: { color: th.ink3, width: 1, type: [5, 4] }, label: { show: y === 100, formatter: '100', color: th.ink3, fontSize: 12, position: 'insideEndTop' }, data: [{ yAxis: y }] });
    if (res.kind === 'cat') {
      const s = res.series[0], hb = type !== 'bar', many = res.cats.length > 8;
      const data = s.data.map((x, i) => ({ value: x, itemStyle: res.colors ? { color: col(res.colors[i]) } : undefined }));
      const label = v.values ? { show: true, position: hb ? 'right' : 'top', formatter: q => u.f(q.value), color: th.ink2, fontSize: 12, fontFamily: FONT } : { show: false };
      const catAx = E.cat(res.cats, { inverse: hb, axisLine: { lineStyle: { color: th.line2 } }, axisLabel: Object.assign({}, axLab, { formatter: x => trunc(x, hb ? 32 : 16), interval: hb ? 0 : 'auto', hideOverlap: !hb, rotate: !hb && many ? 35 : 0 }) });
      const ser = (hb ? E.hbar : E.bar)(s.name, data, col(s.color), { label, barMaxWidth: hb ? 18 : 30, barCategoryGap: '30%' });
      return E.base({ grid: { left: 10, right: v.values && hb ? 84 : 26, top: v.values && !hb ? 26 : 12, bottom: 8, containLabel: true },
        tooltip: E.itemTip(q => E.tt(res.cats[q.dataIndex], [{ color: q.color, name: s.name, value: u.f(q.value) }], res.tipExtra ? res.tipExtra(q.dataIndex) : null)),
        xAxis: hb ? valAx() : catAx, yAxis: hb ? catAx : valAx(), series: [ser] });
    }
    if (res.kind === 'scatter') {
      const ax = (lg, uu, name, o) => E.val(E.merge({ type: lg ? 'log' : 'value', scale: !lg, name, nameTextStyle: { color: th.ink2, fontSize: 12, fontFamily: FONT }, axisLabel: Object.assign({ formatter: x => uu.ax(x) }, axLab), splitLine: split }, o));
      const series = res.series.map(s => ({ type: 'scatter', name: s.name, data: s.data, symbolSize: 11, itemStyle: { color: col(s.color), opacity: 0.88, borderColor: th.bg, borderWidth: 1 }, emphasis: { scale: 1.4 } }));
      const allX = res.series.flatMap(s => s.data.map(d => d.value[0])), allY = res.series.flatMap(s => s.data.map(d => d.value[1]));
      const zero = []; if (!v.logx && Math.min(...allX) < 0 && Math.max(...allX) > 0) zero.push({ xAxis: 0 }); if (!v.logy && Math.min(...allY) < 0 && Math.max(...allY) > 0) zero.push({ yAxis: 0 });
      if (zero.length && series[0]) series[0].markLine = { silent: true, symbol: 'none', lineStyle: { color: th.line2, width: 1, type: [5, 4] }, label: { show: false }, data: zero };
      return E.base({ grid: { left: 14, right: 26, top: res.series.length > 1 ? lgTop + 18 : 34, bottom: 34, containLabel: true },
        legend: res.series.length > 1 ? E.legend({ type: 'plain', right: 12, textStyle: { color: th.ink2 } }) : undefined,
        tooltip: E.itemTip(q => E.tt(q.data.name, [{ color: q.color, name: res.xName, value: res.ux.f(q.data.value[0]) }, { name: res.yName, value: res.uy.f(q.data.value[1]) }], q.seriesName)),
        xAxis: ax(v.logx, res.ux, res.xName, { nameLocation: 'middle', nameGap: 30 }), yAxis: ax(v.logy, res.uy, res.yName, { nameLocation: 'end', nameGap: 14, nameTextStyle: { align: 'left' } }), series });
    }
    const multi = res.series.length > 1, isT = res.xType === 'time', bar = type === 'bar' && !isT;
    const xAx = isT ? E.time({ axisLine: { lineStyle: { color: th.line2 } }, axisLabel: axLab }) : E.cat(res.x, { boundaryGap: bar, axisLine: { lineStyle: { color: th.line2 } }, axisLabel: axLab });
    const series = res.series.map(s => bar
      ? E.bar(s.name, s.data, col(s.color), { barMaxWidth: multi ? 16 : 30, label: v.values ? { show: true, position: 'top', formatter: q => u.f(q.value), color: th.ink2, fontSize: 12 } : undefined })
      : E.line(s.name, s.data, col(s.color), { areaStyle: type === 'area' ? { color: JXC.rgba(col(s.color).length === 7 ? col(s.color) : '#888888', multi ? 0.1 : 0.16) } : undefined, showSymbol: !isT && res.x.length <= 12, symbolSize: 6, itemStyle: { borderColor: th.bg } }));
    const ref = res.refLine != null ? res.refLine : null;
    if (ref != null && series[0] && !log) series[0].markLine = refMark(ref);
    return E.base({ grid: { left: 10, right: 26, top: multi ? lgTop + 6 : 16, bottom: 8, containLabel: true },
      legend: multi ? E.legend({ type: 'plain', right: 12, textStyle: { color: th.ink2 } }) : undefined,
      tooltip: E.axisTip(x => u.f(x), res.headFmt ? q => res.headFmt(q.axisValue) : null),
      xAxis: xAx, yAxis: valAx({ scale: type === 'line' && !bar }), series });
  }
  const chartHeight = (res, v, base) => res.kind === 'cat' && v.type !== 'bar' ? Math.max(base, res.cats.length * 28 + 40) : base;
  function make(dsId, p, v) {
    const ds = DS[dsId]; if (!ds) return empty('This chart is no longer available', 'Its data set was removed.');
    const pp = Object.assign(ds.def(), p || {}), vv = Object.assign({}, ds.vdef, v || {});
    let r; try { r = ds.build(pp, vv); } catch (e) { console.error('builder ' + dsId, e); return empty('This chart could not be drawn', String(e && e.message || e)); }
    return r && typeof r.then === 'function' ? r.then(x => finish(x, vv)).catch(e => { console.error(e); return empty('This chart could not be drawn', String(e && e.message || e)); }) : finish(r, vv);
  }
  const fullCaption = res => res.caption + (res.indexed && !res.forced ? ' Each line starts at 100, to compare growth rather than size.' : '');

  /* ---------- files ---------- */
  function download(name, data, type) {
    try {
      const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'text/plain' });
      const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    } catch (e) { JXC.toast('The file could not be saved here.'); }
  }
  const cellV = c => (c && typeof c === 'object' && !c.nodeType) ? c.v : c;
  const cellT = (c, col) => c == null ? '' : (typeof c === 'object' && !c.nodeType) ? (c.t != null ? String(c.t) : c.v == null ? '' : String(c.v)) : c.nodeType ? c.textContent : (col && col.f && typeof c === 'number' ? String(col.f(c)) : String(c));
  const q = x => { const s = String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csvRows = t => [t.cols.map(c => q(c.t)).join(','), ...t.rows.map(r => t.cols.map((c, i) => { const v = cellV(r[i]); return q(typeof v === 'number' ? v : cellT(r[i], c)); }).join(','))];
  function wrapText(g, text, maxW) { const words = String(text).split(/\s+/), lines = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } if (cur) lines.push(cur); return lines; }
  /* ---------- small controls ---------- */
  function F(label, ctrl, key, hint) {
    if (ctrl && ctrl.nodeType && key) ctrl.dataset.k = key;
    return h('div.cbx-f', h('div.cbx-fl', label), ctrl, hint ? h('div.cbx-hint', hint) : null);
  }
  // A select with groups: groups = [{ label, items: [[value, text]] }]
  function selG(groups, value, onChange, label) {
    const el = h('select.sel', { 'aria-label': label || '', onchange: () => onChange(el.value) });
    for (const g of groups) {
      const opts = g.items.map(([v, t]) => { const o = h('option', { value: v }, t); if (String(v) === String(value)) o.selected = true; return o; });
      if (g.label) el.append(h('optgroup', { label: g.label }, opts)); else opts.forEach(o => el.append(o));
    }
    return el;
  }
  function yearSel(code, value, onChange) {
    const b = best(code), ys = JXC.tradeYears(code).slice().reverse(), y = validYear(code, value);
    return JXC.select(ys.map(yy => [yy, yy + (yy === b ? ' (newest complete year)' : yy > b ? ' (still being reported)' : '')]), y, onChange, 'Year');
  }
  function measureSeg(code, m, onChange) {
    const ok = hasCt(code);
    return JXC.seg([['w', 'Value']].concat(ok ? [['ct', 'Carats'], ['ppc', 'US$ per carat']] : []), ok ? m : 'w', onChange, 'Measure');
  }
  // Several picks shown as removable chips, with a pop-up to add more (at most eight).
  function multi(groups, values, onChange, o = {}) {
    const lookup = new Map(); groups.forEach(g => g.items.forEach(it => lookup.set(String(it[0]), it[1])));
    const vals = (values || []).map(String).filter(v => lookup.has(v)).slice(0, MAXS);
    const wrap = h('div.cbx-multi');
    const chips = h('div.cbx-chips', vals.map(v => h('span.cbx-chip', h('span', trunc(lookup.get(v), 44)),
      h('button', { type: 'button', title: 'Remove ' + lookup.get(v), 'aria-label': 'Remove ' + lookup.get(v), onclick: () => onChange(vals.filter(x => x !== v)) }, '×'))));
    if (!vals.length) chips.append(h('span.cbx-hint', 'Nothing picked yet.'));
    const full = vals.length >= MAXS;
    const sel = h('select.sel.cbx-add', { 'aria-label': o.add || 'Add', disabled: full ? true : null, onchange: () => { if (sel.value) onChange(vals.concat(sel.value)); } },
      h('option', { value: '' }, full ? `Up to ${MAXS} at a time` : (o.add || 'Add') + '…'));
    for (const g of groups) {
      const opts = g.items.filter(it => !vals.includes(String(it[0]))).map(([v, t]) => h('option', { value: v }, t));
      if (!opts.length) continue;
      if (g.label) sel.append(h('optgroup', { label: g.label }, opts)); else opts.forEach(x => sel.append(x));
    }
    wrap.append(chips, sel);
    return wrap;
  }
  function toggle(label, on, onChange, o = {}) {
    const inp = h('input', { type: 'checkbox', disabled: o.disabled ? true : null, onchange: () => onChange(inp.checked) }); inp.checked = !!on;
    return h('label.cbx-tg' + (o.disabled ? '.off' : ''), { title: o.title || '' }, inp, h('span.tr', { 'aria-hidden': 'true' }), h('span.tl', label));
  }
  const TYPE_NAME = { hbar: 'Sideways bars', bar: 'Bars', line: 'Lines', area: 'Area', dots: 'Dots', table: 'Table only' };
  function srcLine(srcs) {
    const ok = (srcs || []).filter(s => s && s.name); if (!ok.length) return null;
    const out = [h('b', 'Source: ')]; ok.forEach((s, i) => { if (i) out.push(', '); out.push(s.url ? JXC.srcLink(s.name, s.url) : h('span', s.name)); });
    return out;
  }
  // A deep link is applied once: after that the card keeps the user's own later choices.
  const usedLinks = new Set();
  function readHash(key) { const m = new RegExp('[#&?]' + key + '=([^&?#]+)').exec(location.hash + location.search); if (!m || usedLinks.has(key + m[1])) return null; usedLinks.add(key + m[1]); try { return JSON.parse(decodeURIComponent(m[1])); } catch (e) { return null; } }

  /* =====================================================================================================
     Card 1: Chart builder
     ===================================================================================================== */
  const BKEY = 'builder.v1';
  JXC.define({
    id: 'builder', code: 'BLD', title: 'Chart builder', kind: 'tool', open: false, w: 12, h: 12, minW: 6, minH: 8,
    render(ctx) {
      ctx.sub('Make your own chart in three steps');
      const st = Object.assign({ ds: 'tc', p: {}, v: {} }, store.get(BKEY, {}));
      const link = readHash('bset'); if (link && DS[link.ds]) { st.ds = link.ds; if (link.p) st.p[link.ds] = Object.assign({}, st.p[link.ds] || {}, link.p); if (link.v) st.v[link.ds] = Object.assign({}, st.v[link.ds] || {}, link.v); }
      if (!DS[st.ds]) st.ds = 'tc';
      const params = () => Object.assign(DS[st.ds].def(), st.p[st.ds] || {});
      const view = () => { const ds = DS[st.ds], v = Object.assign({}, ds.vdef, st.v[st.ds] || {}); if (!ds.draw.types.includes(v.type)) v.type = ds.draw.types[0]; return v; };
      const save = () => store.set(BKEY, st);
      const s1 = h('section.cbx-step', { 'aria-labelledby': 'cbx-s1' }), s2 = h('section.cbx-draw', { 'aria-labelledby': 'cbx-s2' }), out = h('section.cbx-out', { 'aria-live': 'polite' });
      const root = h('div.cbx', h('div.cbx-left', s1), h('div.cbx-right', s2, out));
      ctx.body.append(root);
      let ch = null, cur = null, tok = 0;
      const stepHead = (n, id, title, text) => h('div.cbx-sh', h('span.cbx-n', n), h('div', h('h3', { id }, title), text ? h('p', text) : null));
      function keepFocus(fn) {
        const ae = document.activeElement, holder = ae && ae.closest && ae.closest('[data-k]'), k = holder && root.contains(holder) ? holder.dataset.k : null, bv = ae && ae.dataset ? ae.dataset.v : null;
        fn();
        if (k) { const el = root.querySelector('[data-k="' + k + '"]'); const t = el && (bv != null ? el.querySelector('button[data-v="' + bv + '"]') : (el.matches('select, input, button') ? el : el.querySelector('select, input, button'))); if (t) t.focus({ preventScroll: true }); }
      }
      function setP(patch) { st.p[st.ds] = Object.assign(params(), patch); save(); keepFocus(() => { drawS1(); drawS2(); }); run(); }
      function setV(patch) { st.v[st.ds] = Object.assign(view(), patch); save(); keepFocus(drawS2); run(); }
      function pick(id) { if (st.ds === id) return; st.ds = id; save(); drawS1(); drawS2(); run(); const b = s1.querySelector('[data-ds="' + id + '"]'); if (b) b.focus({ preventScroll: true }); }
      function drawS1() {
        clear(s1).append(stepHead('1', 'cbx-s1', 'What to look at', 'Pick the data. Its choices open underneath.'));
        for (const [g, ids] of ORDER) {
          s1.append(h('div.cbx-g', g));
          for (const id of ids) {
            const ds = DS[id], on = id === st.ds;
            s1.append(h('button.cbx-ds', { type: 'button', 'aria-pressed': String(on), dataset: { ds: id }, onclick: () => pick(id) }, h('b', ds.name), h('span', ds.desc)));
            if (on) { let kids = []; try { kids = ds.ui(params(), setP).filter(Boolean); } catch (e) { console.error(e); kids = [h('p.cbx-hint', 'These choices could not be shown.')]; } s1.append(h('div.cbx-opts', kids)); }
          }
        }
      }
      function drawS2() {
        const ds = DS[st.ds], v = view(), d = ds.draw;
        clear(s2).append(h('div.cbx-dh', h('span.cbx-n', '2'), h('h3', { id: 'cbx-s2' }, 'How to draw it')));
        const box = h('div.cbx-dopts');
        box.append(F('Chart type', JXC.seg(d.types.map(t => [t, TYPE_NAME[t]]), v.type, x => setV({ type: x }), 'Chart type'), 'type'));
        if (d.top) box.append(F('How many', JXC.seg([5, 10, 15, 20, 30].map(n => [n, String(n)]), v.top || 10, x => setV({ top: +x }), 'How many'), 'top'));
        const tg = h('div.cbx-tgs');
        if (d.index) { const off = st.ds === 'mc' && params().yoy === 'yoy'; tg.append(toggle('Index to 100', v.index && !off, x => setV({ index: x }), { disabled: off, title: off ? 'Not for changes on a year earlier' : 'Each line starts at 100, to compare growth rather than size' })); }
        if (d.log && v.type !== 'table') tg.append(toggle('Log scale', v.log, x => setV({ log: x }), { title: 'Spreads out small and large values' }));
        if (d.logxy && v.type !== 'table') { tg.append(toggle('Log scale across', v.logx, x => setV({ logx: x }))); tg.append(toggle('Log scale up', v.logy, x => setV({ logy: x }))); }
        if (d.values && (v.type === 'hbar' || v.type === 'bar')) tg.append(toggle('Show values', v.values, x => setV({ values: x })));
        if (tg.childNodes.length) box.append(F('Options', tg, 'tg'));
        s2.append(box);
      }
      function run() {
        const my = ++tok, r = make(st.ds, params(), view());
        if (r && typeof r.then === 'function') { paintWait(); r.then(x => { if (my === tok) paint(x); }); } else paint(r);
      }
      function disposeChart() { if (ch) { ch.dispose(); ch = null; } }
      function paintWait() { disposeChart(); clear(out).append(h('div.cbx-wait', h('span.cbx-spin'), 'Loading prices…')); }
      let addedNote = null;
      function paint(res) {
        disposeChart(); clear(out); cur = res; addedNote = null;
        const v = view();
        if (!res || res.empty) {
          const e = (res && res.empty) || { title: 'Nothing to show', text: 'Change a choice in step 1.' };
          out.append(h('div.cbx-sh', h('span.cbx-n', '3'), h('div', h('h3', 'Your chart'))), JXC.empty(e.title, e.text, e.action ? { label: e.action.label, run: () => pick(e.action.ds) } : null));
          return;
        }
        const t = tableOf(res), noChart = v.type === 'table';
        // Picture, data, citation and page all leave through js/export.js, with the sources and the data edition attached.
        const exp = JXC.exp.buttons(() => ({ title: res.title, screen: 'Chart builder', shows: '', method: fullCaption(res), sources: (res.src || []).map(x => ({ name: x.name, url: x.url, kind: x.kind || 'official' })), table: t, chart: !noChart && ch ? ch.chart : null }), { chart: !noChart });
        const status = h('span.cbx-added');
        const addBtn = h('button.btn.sm.primary', { type: 'button', title: 'Keep this chart for My report on the Reports screen', onclick: () => {
          const items = store.get('report.items', []); items.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ds: st.ds, p: clone(params()), v: clone(view()), title: res.title, caption: fullCaption(res), at: new Date().toISOString() });
          store.set('report.items', items);
          clear(status).append(h('span', `Added. My report has ${items.length} ${items.length === 1 ? 'chart' : 'charts'}. `), h('button.linkbtn', { type: 'button', onclick: () => JXC.report.open('mine') }, 'Open My report'));
          JXC.toast('Chart added to My report.');
        } }, 'Add to my report');
        out.append(h('div.cbx-rh', h('div.cbx-rt', h('span.cbx-n', '3'), h('div', h('h3.cbx-title', res.title), h('p.cbx-cap', fullCaption(res)))), h('div.cbx-acts', exp, addBtn), status));
        if (!noChart) {
          if (res.legendItems && res.legendItems.length > 1) out.append(h('div.cbx-legend', res.legendItems.map(([n, c]) => h('span', h('i', { style: { background: c } }), n))));
          const el = h('div.cbx-chart'); el.style.height = chartHeight(res, v, 0) ? chartHeight(res, v, 0) + 'px' : ''; if (res.kind === 'cat' && v.type !== 'bar') el.classList.add('fit');
          out.append(el); ch = JXC.makeChart(el, optionFor(res, v, TH.dark(), el.clientWidth));
        }
        const foot = h('div.cbx-foot');
        if (res.notes.length) foot.append(h('ul.cbx-notes', res.notes.map(n => h('li', n))));
        const sl = srcLine(res.src); if (sl) foot.append(h('p.cbx-src', sl, h('span', ' · Data collected ' + collected())));
        out.append(foot);
        out.append(h('div.cbx-table' + (noChart ? '.big' : ''), h('div.cbx-th', h('h4', 'The numbers'), h('span', `${t.rows.length} ${t.rows.length === 1 ? 'row' : 'rows'} · click a heading to sort`)), JXC.tableView(t.cols, t.rows, { sort: t.sort != null ? t.sort : -1, dir: t.dir || -1 })));
      }
      drawS1(); drawS2(); run();
      return {
        resize: () => ch && ch.resize(),
        destroy: () => { tok++; disposeChart(); },
        table: () => cur && !cur.empty ? Object.assign({}, tableOf(cur)) : null,
      };
    },
  });

  /* =====================================================================================================
     Reports
     ===================================================================================================== */
  function newDoc(title, sub) {
    const d = { title, sub, blocks: [], srcs: new Map() };
    d.src = s => { if (!s || !s.name || /^and \d+ more/.test(s.name)) return; const k = s.name; if (!d.srcs.has(k)) d.srcs.set(k, { name: s.name, url: s.url }); else if (s.url && !d.srcs.get(k).url) d.srcs.get(k).url = s.url; };
    d.add = b => { d.blocks.push(b); (b.srcs || []).forEach(d.src); return b; };
    d.h2 = t => d.add({ k: 'h2', t }); d.h3 = t => d.add({ k: 'h3', t }); d.p = (t, label, srcs) => d.add({ k: 'p', t, label, srcs });
    d.figs = items => { const ok = items.filter(Boolean); if (ok.length) d.add({ k: 'figs', items: ok, srcs: ok.map(i => i.src).filter(Boolean) }); };
    d.chart = (title, res, view, srcsHint, cls) => d.add({ k: 'chart', title, res, view: view || {}, srcs: srcsHint || [], cls });
    d.table = (title, t, srcs, note, cls) => { if (t && t.rows && t.rows.length) d.add({ k: 'table', title, t, srcs: srcs || [], note, cls }); };
    d.list = (title, items, srcs, none) => d.add({ k: 'list', title, items, srcs: (srcs || []).concat(items.map(i => i.src).filter(Boolean)), none });
    d.note = t => d.add({ k: 'note', t });
    return d;
  }
  const tradeMainSrc = () => [TRADE_SRC()];
  function likeText(code, y, fl) { const l = JXC.tradeLike(code, y, fl); return l ? [JXC.delta(l.pct), ` on ${+y - 1}, same ${l.n} countries`] : null; }
  function eventsFor(test, n = 10) { return (RES().events || []).filter(test).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, n).map(e => ({ d: e.date, t: e.title, tag: e.type, v: isNum(e.valueUsd) ? fmt.usd(e.valueUsd) : null, src: { name: e.src || 'source', url: e.url } })); }
  function newsFor(test, n = 10) { return (((D.news || {}).items) || []).filter(test).sort((a, b) => String(b.d).localeCompare(String(a.d))).slice(0, n).map(x => ({ d: x.d, t: x.t, src: { name: x.s || 'news', url: x.u } })); }
  const recTable = rs => ({ cols: [{ t: 'Figure', l: 1, wrap: 1 }, { t: 'Who or where', l: 1 }, { t: 'Period', l: 1 }, { t: 'Value' }, { t: 'How solid', l: 1 }, { t: 'Source', l: 1 }],
    rows: rs.map(r => [r.metric, r.entity || r.country || (r.iso && r.iso !== 'WLD' ? JXC.cname(r.iso) : 'World'), String(r.period || ''), { v: r.value, t: JXC.recValue(r) }, ({ official: 'Official', 'company-reported': 'Company', 'analyst-estimate': 'Estimate', 'press-report': 'Press' }[r.kind] || 'Unrated'), { v: r.src, t: r.src, href: r.url }]) });
  function eqTable(list, self) {
    return { cols: [{ t: 'Company', l: 1 }, { t: 'Ticker', l: 1 }, { t: 'Sector', l: 1 }, { t: 'Country', l: 1 }, { t: 'Market value', f: U.usd.f }, { t: 'Sales, last year', f: U.usd.f }, { t: 'Return, 1 year', f: U.chg.f }, { t: 'P/E', f: U.x.f }],
      rows: list.map(e => [self && e.s === self ? { v: e.n, t: e.n + ' (this company)' } : e.n, e.s, JXC.segName(e.seg, true), JXC.cname(e.c), e.mcapUsd, e.revUsd, (e.perf || {}).y1, isNum(e.pe) && e.pe > 0 ? e.pe : null]) };
  }
  const topIsos = (code, fl, n) => { const t = tot(code, best(code), fl); return t ? t.top.filter(r => r[1] > 0).slice(0, n).map(r => r[0]) : []; };

  const TRK = {
    lab: { title: 'Lab-grown diamond market report', short: 'lab-grown', codes: ['710491', '710421'], news: x => (x.g || []).includes('lgd'), other: 'nat', sub: 'Lab-grown diamonds only, from rough to polished, with the listed companies that grow and sell them.' },
    nat: { title: 'Natural diamond market report', short: 'natural', codes: ['710239', '710231'], news: x => (x.g || []).includes('natural') && !(x.g || []).includes('lgd') && !LAB_RE.test(x.t), other: 'lab', sub: 'Natural diamonds only, from the mine to polished, with the listed miners.' },
    jw: { title: 'Jewellery market report', short: 'jewellery', codes: ['7113', '711319', '711311', '7117'], news: x => ((x.g || []).includes('retail') || (x.g || []).includes('gold')) && !(x.g || []).includes('lgd') && !(x.g || []).includes('natural') && !LAB_RE.test(x.t), sub: 'Finished jewellery: trade, researched figures, listed jewellers and luxury houses.' },
  };
  function marketReport(tr) {
    const R = TRK[tr], doc = newDoc(R.title, R.sub), main = R.codes[0], y = best(main), t = tot(main, y, 'X'), map = coBySym();
    const cos = EQ.filter(e => eqTrack(e, map) === tr).sort((a, b) => (b.mcapUsd || 0) - (a.mcapUsd || 0));
    const recs = RECS().filter(r => recTrack(r) === tr);
    const size = recs.filter(r => r.sec === 'market_size' && r.unit === 'USD' && isNum(r.value)).sort((a, b) => String(b.period).localeCompare(String(a.period)))[0];
    doc.h2('Key figures');
    doc.figs([
      t ? { l: `World exports of ${pname(main)}, ${y}`, v: fmt.usd(t.w), s: likeText(main, y, 'X') || `${t.n} countries reporting`, src: TRADE_SRC() } : null,
      t && t.top[0] ? { l: `Largest exporter, ${y}`, v: JXC.cname(t.top[0][0]), s: fmt.share(t.top[0][1] / t.w * 100) + ' of world exports', src: TRADE_SRC() } : null,
      hasCt(main) && isNum(worldVal(main, y, 'X', 'ppc')) ? { l: `Average declared value per carat, ${y}`, v: U.ppc.f(worldVal(main, y, 'X', 'ppc')), s: 'exports, countries that report carats', src: TRADE_SRC() } : null,
      cos.length ? { l: 'Listed companies on this track', v: String(cos.length), s: 'worth ' + fmt.usd(cos.reduce((a, e) => a + (e.mcapUsd || 0), 0)) + ' together', src: MKT_SRC } : null,
      size ? { l: trunc(size.metric, 60), v: JXC.recValue(size), s: `${size.period}${size.entity ? ', ' + size.entity : ''}`, src: { name: size.src, url: size.url } } : null,
    ]);
    doc.h2('Trade');
    if (t) {
      const yrs = goodYears(main), y0 = yrs[0], t0 = tot(main, y0, 'X');
      doc.p(`Countries reported ${fmt.usd(t.w)} of ${pname(main)} exports in ${y}${t0 && y0 !== y ? `, against ${fmt.usd(t0.w)} in ${y0}` : ''}. ${JXC.cname(t.top[0][0])} was the largest exporter with ${fmt.share(t.top[0][1] / t.w * 100)} of the total.${stillFilling(main) ? ' ' + stillFilling(main) : ''}`, null, tradeMainSrc());
    }
    doc.chart('World exports by year', make('cp', { codes: R.codes, flow: 'X', m: 'w' }, { type: 'bar' }));
    doc.table(`Largest exporters of ${pname(main)}, ${y}`, (make('tc', { code: main, flow: 'X', year: y, m: 'w' }, { top: 12 }) || {}).table, tradeMainSrc());
    doc.table(`Largest importers of ${pname(main)}, ${y}`, (make('tc', { code: main, flow: 'M', year: y, m: 'w' }, { top: 12 }) || {}).table, tradeMainSrc());
    if (R.codes.some(hasCt)) doc.chart('Average declared value per carat, world exports', make('cp', { codes: R.codes.filter(hasCt), flow: 'X', m: 'ppc' }, { type: 'line' }));
    if ((T.monthly || {})[main]) doc.chart(`Monthly exports of ${pname(main)}: the five largest exporters`, make('tt', { code: main, flow: 'X', isos: topIsos(main, 'X', 5), freq: 'M', m: 'w', last: 24 }, { type: 'line' }));
    doc.h2('Researched figures');
    const bySec = new Map(); recs.filter(r => r.unit !== 'text' && isNum(r.value)).forEach(r => { if (!bySec.has(r.sec)) bySec.set(r.sec, []); bySec.get(r.sec).push(r); });
    if (!bySec.size) doc.note(`No researched figures on file for the ${R.short} track.`);
    for (const [sec, rs] of bySec) doc.table(secName(sec), recTable(rs.sort((a, b) => String(b.period).localeCompare(String(a.period))).slice(0, 30)), uniq(rs.slice(0, 30).map(r => r.src)).map(n => ({ name: n, url: (rs.find(r => r.src === n) || {}).url })));
    const pol = recs.filter(r => r.unit === 'text');
    if (pol.length) doc.list('Policy and rules', pol.slice(0, 12).map(r => ({ d: r.period, t: r.metric + (r.note ? ': ' + trunc(r.note, 260) : ''), src: { name: r.src, url: r.url } })));
    doc.h2('Listed companies');
    if (cos.length) doc.table(`${cos.length} listed companies, largest first`, eqTable(cos.slice(0, 40)), [MKT_SRC], 'Market value and sales in US dollars at current exchange rates.');
    else doc.note('No listed companies on file for this track.');
    doc.h2('Latest events');
    const evTest = e => { const s = e.title + ' ' + (e.ents || []).join(' '); const k = textTrack(s); return tr === 'lab' ? k === 'lab' : k === tr && !LAB_RE.test(s); };
    doc.list(null, eventsFor(evTest, 12), [], 'No events on file for this track.');
    doc.h2('Headlines');
    doc.list(null, newsFor(R.news, 12), [], 'No headlines on file for this track.');
    if (R.other) {
      const a = tr === 'lab' ? '710491' : '710239', b = tr === 'lab' ? '710239' : '710491', yy = [best(a), best(b)].sort()[0], ta = tot(a, yy, 'X'), tb = tot(b, yy, 'X');
      if (ta && tb) {
        const pa = worldVal(a, yy, 'X', 'ppc'), pb = worldVal(b, yy, 'X', 'ppc');
        doc.h2('Comparison: against ' + (tr === 'lab' ? 'natural diamonds' : 'lab-grown diamonds'));
        doc.p(`In ${yy}, countries reported ${fmt.usd(ta.w)} of exports of ${pname(a)} against ${fmt.usd(tb.w)} of ${pname(b)}, so ${pname(a)} made up ${fmt.share(ta.w / (ta.w + tb.w) * 100)} of polished diamond export value.` + (isNum(pa) && isNum(pb) ? ` On average a carat of ${pname(a)} was declared at ${U.ppc.f(pa)}, against ${U.ppc.f(pb)} for ${pname(b)}.` : ''), 'Comparison', tradeMainSrc());
      }
    }
    return doc;
  }

  // Countries that appear in the trade data
  function countryOptions() { const s = new Set(); for (const code of Object.keys(T.totals || {})) { const b = best(code); for (const fl of ['X', 'M']) { const t = tot(code, b, fl); if (t) t.top.forEach(r => s.add(r[0])); } } return [...s].filter(i => i && i !== 'WLD').map(i => [i, JXC.cname(i)]).sort((a, b) => a[1].localeCompare(b[1])); }
  function countryReport(p) {
    const iso = p.iso || 'IND', name = JXC.cname(iso), doc = newDoc(`${name}: country report`, `Trade in every product, partners, companies and researched figures for ${name}.`);
    const codes = (T.commodities || []).map(c => c.code), share = [];
    for (const code of codes) {
      const y = best(code), row = { code, y }; for (const fl of ['X', 'M']) { const t = tot(code, y, fl); const i = t ? t.top.findIndex(r => r[0] === iso) : -1; row[fl] = i >= 0 ? { v: t.top[i][1], s: t.w > 0 ? t.top[i][1] / t.w * 100 : null, rank: i + 1, of: t.top.length } : null; }
      if (row.X || row.M) share.push(row);
    }
    if (!share.length) { doc.note(`${name} does not appear in the trade figures on file.`); }
    doc.h2('Key figures');
    doc.figs(share.filter(r => r.X && ['710491', '710239', '710231', '7113'].includes(r.code)).map(r => ({ l: `Exports of ${pname(r.code)}, ${r.y}`, v: fmt.usd(r.X.v), s: `number ${r.X.rank} in the world, ${fmt.share(r.X.s)} of the total`, src: TRADE_SRC() })));
    doc.h2('Share of world trade');
    doc.table(`${name} in world trade, newest complete year of each product`, { cols: [{ t: 'Product', l: 1 }, { t: 'Year', l: 1 }, { t: 'Exports', f: U.usd.f }, { t: 'Share', f: x => fmt.share(x) }, { t: 'Rank', l: 1 }, { t: 'Imports', f: U.usd.f }, { t: 'Share', f: x => fmt.share(x) }, { t: 'Rank', l: 1 }],
      rows: share.map(r => [com(r.code).label, r.y, r.X ? r.X.v : null, r.X ? r.X.s : null, r.X ? `${r.X.rank} of ${r.X.of}` : '–', r.M ? r.M.v : null, r.M ? r.M.s : null, r.M ? `${r.M.rank} of ${r.M.of}` : '–']) }, tradeMainSrc());
    const ex = share.filter(r => r.X).map(r => r.code), im = share.filter(r => r.M).map(r => r.code);
    const bySeries = (fl, list) => { const x = uniq(list.flatMap(goodYears)).sort(); const cl = assignColors(list, comColor); const series = list.map(code => ({ key: code, name: com(code).label, color: cl[code], unit: U.usd, data: x.map(y => { const t = tot(code, y, fl), r = t && t.top.find(q => q[0] === iso); return r && r[1] > 0 ? r[1] : null; }) })).filter(s => s.data.some(isNum)); return series.length ? finish({ kind: 'time', xType: 'cat', x, unit: U.usd, series, title: '', caption: `${name}: ${flowWord(fl)} by year for each product, US$.`, src: [TRADE_SRC()], notes: [] }, {}) : null; };
    doc.h2('Trade by year');
    if (ex.length) doc.chart(`${name}: exports by year`, bySeries('X', ex), { type: 'line' });
    if (im.length) doc.chart(`${name}: imports by year`, bySeries('M', im), { type: 'line' });
    doc.h2('Top partners');
    const partner = (code, fl) => { const y = best(code), P = ((((T.partners || {})[code] || {})[y] || {})[iso] || {})[fl]; if (!P || !P.top || !P.top.length) return; doc.table(`${fl === 'X' ? 'Where its exports' : 'Where its imports'} of ${pname(code)} ${fl === 'X' ? 'go' : 'come from'}, ${y}`, { cols: [{ t: 'Rank' }, { t: 'Partner', l: 1 }, { t: 'Value', f: U.usd.f }, { t: 'Share', f: x => fmt.share(x) }], rows: P.top.slice(0, 10).map((r, i) => [i + 1, JXC.cname(r[0]), r[1], P.sum > 0 ? r[1] / P.sum * 100 : null]) }, tradeMainSrc()); };
    const bigX = share.filter(r => r.X && (T.partners || {})[r.code]).sort((a, b) => b.X.v - a.X.v).slice(0, 2), bigM = share.filter(r => r.M && (T.partners || {})[r.code]).sort((a, b) => b.M.v - a.M.v).slice(0, 2);
    bigX.forEach(r => partner(r.code, 'X')); bigM.forEach(r => partner(r.code, 'M'));
    if (!bigX.length && !bigM.length) doc.note('No partner breakdown on file for this country.');
    const mon = ex.filter(code => monthlyOf(code, 'X', iso));
    if (mon.length) {
      const n = (T.months || []).length, from = Math.max(0, n - 24), cl = assignColors(mon, comColor);
      const series = mon.map(code => ({ key: code, name: com(code).label, color: cl[code], unit: U.usd, data: monthlyOf(code, 'X', iso).v.slice(from).map(x => isNum(x) && x > 0 ? x : null) })).filter(s => s.data.some(isNum));
      if (series.length) { doc.h2('Monthly trend'); doc.chart(`${name}: monthly exports`, finish({ kind: 'time', xType: 'cat', x: T.months.slice(from).map(fmt.monthShort), unit: U.usd, series, caption: `${name}: monthly exports by product over the last two years, US$.`, notes: ['The newest months may not be reported yet.'], src: [TRADE_SRC()] }, {}), { type: 'line' }); }
    }
    doc.h2('Companies based there');
    const eqs = EQ.filter(e => e.c === iso).sort((a, b) => (b.mcapUsd || 0) - (a.mcapUsd || 0));
    if (eqs.length) doc.table('Listed companies', eqTable(eqs), [MKT_SRC]);
    const pv = coList().length ? coList().filter(c => c.iso === iso && !c.listed) : (RES().companies || []).filter(c => c.iso === iso);
    if (pv.length) doc.table('Private companies and brands', { cols: [{ t: 'Company', l: 1 }, { t: 'What it does', l: 1, wrap: 1 }, { t: 'Sales, US$', f: U.usd.f }, { t: 'Source', l: 1 }], rows: pv.slice(0, 40).map(c => [c.name, trunc(c.what || c.stageName || c.trackName || '', 160), isNum(c.revUsd) ? c.revUsd : null, c.revUrl || c.url ? { v: 'link', t: 'company figures', href: c.revUrl || c.url } : '–']) }, [{ name: 'Research ledger: company profiles' }]);
    if (!eqs.length && !pv.length) doc.note(`No companies based in ${name} are on file.`);
    doc.h2('Researched figures that mention it');
    const rr = RECS().filter(r => r.iso === iso || r.country === name).sort((a, b) => String(b.period).localeCompare(String(a.period)));
    if (rr.length) doc.table(`${rr.length} researched figures`, recTable(rr.filter(r => r.unit !== 'text').slice(0, 40)), uniq(rr.slice(0, 40).map(r => r.src)).map(n => ({ name: n, url: (rr.find(r => r.src === n) || {}).url })));
    else doc.note('No researched figures mention this country.');
    doc.h2('Latest events');
    doc.list(null, eventsFor(e => (e.isos || []).includes(iso), 10), [], 'No events on file for this country.');
    return doc;
  }

  // Companies to report on
  function companyGroups() {
    const cl = coList();
    if (cl.length) { const it = c => [c.id, c.name + (c.sym ? ` (${c.sym})` : '')]; return [{ label: 'Listed companies', items: cl.filter(c => c.listed).sort((a, b) => String(a.name).localeCompare(String(b.name))).map(it) }, { label: 'Private companies', items: cl.filter(c => !c.listed).sort((a, b) => String(a.name).localeCompare(String(b.name))).map(it) }].filter(g => g.items.length); }
    return [{ label: 'Listed companies', items: EQ.slice().sort((a, b) => a.n.localeCompare(b.n)).map(e => ['eq:' + e.s, `${e.n} (${e.s})`]) },
      { label: 'Private companies', items: (RES().companies || []).filter(c => !(c.sym && JXC.sym(c.sym) && sameCo(c.name, JXC.sym(c.sym)))).slice().sort((a, b) => a.name.localeCompare(b.name)).map(c => ['pv:' + c.id, c.name]) }].filter(g => g.items.length);
  }
  function findCompany(id) {
    id = String(id || ''); let co = null;
    if (JXC.co && typeof JXC.co.get === 'function') { try { co = JXC.co.get(id.replace(/^(eq|pv):/, '')) || JXC.co.get(id); } catch (e) { co = null; } }
    const RC = RES().companies || [];
    let eq = null, pv = null;
    if (co) { eq = (co.eq && co.eq.s ? co.eq : null) || (co.sym ? JXC.sym(co.sym) : null); pv = (co.pv && co.pv.name ? co.pv : null) || RC.find(c => c.id === co.id || (co.sym && c.sym === co.sym)) || null; }
    else if (id.startsWith('eq:')) eq = JXC.sym(id.slice(3));
    else if (id.startsWith('pv:')) pv = RC.find(c => c.id === id.slice(3)) || null;
    else { eq = JXC.sym(id); pv = RC.find(c => c.id === id) || null; }
    if (eq && eq.kind && eq.kind !== 'eq' && !eq.seg) eq = null;
    // A researched profile can carry its parent's ticker (a brand owned by a listed group): only join the two when the names agree.
    let mixed = false;
    if (eq && pv && !sameCo(pv.name, eq)) { pv = null; mixed = true; }
    if (eq && !pv) pv = RC.find(c => c.sym === eq.s && sameCo(c.name, eq)) || null;
    if (pv && !eq && pv.sym) { const e2 = JXC.sym(pv.sym); if (e2 && e2.seg && sameCo(pv.name, e2)) eq = e2; }
    if (!co && !eq && !pv) return null;
    return { co, eq, pv, mixed, name: (eq && eq.n) || (co && co.name) || (pv && pv.name) };
  }
  const coNorm = s => String(s || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/&/g, ' and ').replace(/\b(ltd|limited|inc|corp|corporation|plc|co|company|group|holdings?|sa|ag|nv|pvt|private|llc|llp|the)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  function sameCo(name, eq) {
    const a = coNorm(name); if (!a) return false;
    const b = coNorm(eq.n);   // the name only: aliases are often brands the group owns, not the group
    return !!b && (a === b || a.split(' ')[0] === b.split(' ')[0]);
  }
  function companyReport(p) {
    const groups = companyGroups(), first = groups[0] && groups[0].items[0] && groups[0].items[0][0];
    const c = findCompany(p.id || first);
    if (!c) { const d = newDoc('Company report', ''); d.note('This company is not on file. Pick another one on the left.'); return d; }
    const { co, eq, pv, name, mixed } = c, map = coBySym(), pf = co && co.pf;
    const track = eq ? eqTrack(eq, map) : co && TRACKN[co.track] ? co.track : pv ? textTrack([pv.seg, pv.what, pv.lgd === 'pure-play' ? 'lab-grown' : ''].join(' ')) : null;
    const where = (eq ? [eq.city, JXC.cname(eq.c)] : [(co && co.city) || (pv && pv.city), JXC.cname((co && co.iso) || (pv && pv.iso))]).filter(x => x && x !== '–').join(', ');
    const doc = newDoc(name, [eq ? `Listed on ${eq.exch || 'a stock exchange'} as ${eq.s}` : 'Private company', eq ? JXC.segName(eq.seg) : (pv && pv.seg) || (co && co.stageName), where].filter(Boolean).join(' · '));
    doc.h2('What it does');
    const pfWhat = pf && pf.summary, what = pfWhat || (pv && pv.what) || (eq && eq.note) || (!mixed && co && co.what);
    doc.p(what || 'No description on file.', null, pfWhat ? [{ name: pf.source_name || 'Research ledger: company profiles', url: pf.source_url }] : pv && pv.what ? [{ name: 'Research ledger: company profiles', url: pv.url }] : eq && eq.note ? [{ name: 'Research ledger: listed companies' }] : []);
    if (eq && eq.note && what !== eq.note) doc.p(eq.note);
    doc.table('Facts', { cols: [{ t: 'Item', l: 1 }, { t: 'Detail', l: 1, wrap: 1 }], rows: [['Headquarters', where || '–'], ['Sector', eq ? JXC.segName(eq.seg) : (pv && pv.seg) || (co && co.stageName) || '–'], ['Track', TRACKN[track] || (co && co.trackName) || '–'], ['Status', eq ? 'Listed' : (pv && pv.status) || (co && co.status) || '–'], pv && pv.own ? ['Owner', pv.own] : null, eq && isNum(eq.employees) ? ['Employees', fmt.n(eq.employees)] : pv && isNum(pv.emp) ? ['Employees', fmt.n(pv.emp)] : null, eq && eq.site ? ['Website', { v: eq.site, t: eq.site, href: eq.site }] : null].filter(Boolean) }, eq ? [MKT_SRC] : []);
    doc.h2('Key figures');
    if (eq) {
      doc.figs([{ l: 'Share price', v: fmt.px(eq.px) + ' ' + (eq.ccy || ''), s: [JXC.delta(eq.chg), ' today'], src: MKT_SRC }, { l: 'Market value', v: fmt.usd(eq.mcapUsd), s: 'US$', src: MKT_SRC }, { l: 'Sales, last year', v: fmt.usd(eq.revUsd), s: isNum(eq.revG) ? [JXC.delta(eq.revG), ' on the year before'] : 'US$', src: MKT_SRC },
        { l: 'Net margin', v: isNum(eq.pm) ? U.pct.f(eq.pm) : '–', s: 'profit per dollar of sales', src: MKT_SRC }, { l: 'Price to earnings', v: isNum(eq.pe) && eq.pe > 0 ? fmt.x(eq.pe) : '–', s: isNum(eq.pe) && eq.pe > 0 ? 'share price over yearly profit' : 'no profit to compare', src: MKT_SRC }, { l: 'Return over 1 year', v: fmt.pct((eq.perf || {}).y1), s: 'share price, own currency', src: MKT_SRC }]);
    }
    const figs = (co && JXC.co && typeof JXC.co.figures === 'function' ? (() => { try { return JXC.co.figures(co) || []; } catch (e) { return []; } })() : [])
      .filter(f => f && !(eq && f.market) && !(mixed && f.src === 'Research ledger') && (isNum(f.value) || f.text));
    if (figs.length) doc.table('Researched figures', { cols: [{ t: 'Figure', l: 1, wrap: 1 }, { t: 'Value' }, { t: 'Period', l: 1 }, { t: 'Source', l: 1 }], rows: figs.map(f => [f.label, { v: f.value, t: JXC.co && typeof JXC.co.figValue === 'function' ? JXC.co.figValue(f) : isNum(f.value) ? JXC.recValue({ value: f.value, unit: f.unit }) : String(f.text || '–') }, f.period || '', { v: f.src, t: f.src || 'source', href: f.url }]) }, figs.map(f => ({ name: f.src, url: f.url })));
    else if (pv) doc.figs([isNum(pv.revUsd) ? { l: 'Sales', v: fmt.usd(pv.revUsd), s: trunc(pv.revPeriod || '', 90), src: { name: 'Company figures', url: pv.revUrl || pv.url } } : null, isNum(pv.valUsd) ? { l: 'Last valuation', v: fmt.usd(pv.valUsd), s: [pv.valDate, pv.valNote].filter(Boolean).join(' · '), src: { name: 'Valuation source', url: pv.valUrl } } : null]);
    if (!eq && !figs.length && !(pv && (isNum(pv.revUsd) || isNum(pv.valUsd)))) doc.note('No figures on file for this company.');
    if (eq) {
      doc.h2('Share price');
      const syms = [eq.s].concat(M.indices && M.indices.series && M.indices.series[eq.seg] ? ['idx:' + eq.seg] : []);
      doc.chart(`${name}: share price over five years`, make('px', { syms, per: 'y5' }, { type: 'line', index: true }), { type: 'line' });
      const F2 = ((D.fundamentals || {}).companies || {})[eq.s], A = F2 && F2.a;
      if (A && A.d) {
        const ccy = A.ccy || F2.ccy || '', fm = x => isNum(x) ? fmt.compact(x) + ' ' + ccy : '–';
        const rows = A.d.map((d, i) => [d, A.rev && A.rev[i], A.op && A.op[i], A.ni && A.ni[i], A.fcf && A.fcf[i], A.cash && A.cash[i], A.debt && A.debt[i]]).filter(r => r.slice(1).some(isNum)).reverse();
        doc.h2('Accounts');
        doc.table(`Yearly accounts, in ${ccy || 'the reporting currency'}`, { cols: [{ t: 'Year end', l: 1 }, { t: 'Sales', f: fm }, { t: 'Operating profit', f: fm }, { t: 'Net profit', f: fm }, { t: 'Free cash flow', f: fm }, { t: 'Cash', f: fm }, { t: 'Debt', f: fm }], rows }, [FUND_SRC]);
        const x = rows.slice().reverse().map(r => r[0].slice(0, 4)), cl = assignColors(['rev', 'ni']);
        const series = [{ key: 'rev', name: 'Sales', color: cl.rev, unit: { k: 'c', f: fm, ax: v => fmt.compact(v) }, data: rows.slice().reverse().map(r => isNum(r[1]) ? r[1] : null) }, { key: 'ni', name: 'Net profit', color: cl.ni, unit: { k: 'c', f: fm, ax: v => fmt.compact(v) }, data: rows.slice().reverse().map(r => isNum(r[3]) ? r[3] : null) }];
        doc.chart(`${name}: sales and net profit by year`, finish({ kind: 'time', xType: 'cat', x, unit: series[0].unit, series, caption: `Sales and net profit by financial year, in ${ccy || 'the reporting currency'}.`, src: [FUND_SRC], notes: [], canIndex: false }, {}), { type: 'bar' });
      }
    }
    const names = uniq([name, eq && eq.n, pv && pv.name].concat((eq && eq.alias) || []).filter(Boolean).map(s => String(s).replace(/\s*\(.*?\)\s*/g, ' ').replace(/\b(limited|ltd|plc|inc|corp|corporation|group|holdings?|s\.?a\.?|n\.?v\.?|ag|co)\b\.?/gi, '').trim()).filter(s => s.length >= 4));
    const hit = s => names.some(n => new RegExp('\\b' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(s));
    doc.h2('Events');
    doc.list(null, eventsFor(e => hit((e.ents || []).join(' | ')) || hit(e.title), 12), [], 'No events on file for this company.');
    doc.h2('Headlines');
    doc.list(null, newsFor(x => (eq && (x.y || []).includes(eq.s)) || hit(x.t), 12), [], 'No headlines on file for this company.');
    if (eq) {
      doc.h2('Peers');
      const peers = EQ.filter(e => e.seg === eq.seg).sort((a, b) => (b.mcapUsd || 0) - (a.mcapUsd || 0)).slice(0, 12);
      if (!peers.includes(eq)) peers.push(eq);
      doc.table(`Listed companies in ${JXC.lc(JXC.segName(eq.seg))}`, eqTable(peers, eq.s), [MKT_SRC]);
    }
    return doc;
  }
  function productReport(p) {
    const code = JXC.com(p.code) ? p.code : '710491', c = com(code), y = best(code), doc = newDoc(`${c.label}: product report`, `${c.hs || ''}`.trim());
    const tx = tot(code, y, 'X'), tm = tot(code, y, 'M');
    doc.h2('Key figures');
    doc.figs([tx ? { l: `World exports, ${y}`, v: fmt.usd(tx.w), s: likeText(code, y, 'X') || `${tx.n} countries reporting`, src: TRADE_SRC() } : null,
      tm ? { l: `World imports, ${y}`, v: fmt.usd(tm.w), s: likeText(code, y, 'M') || `${tm.n} countries reporting`, src: TRADE_SRC() } : null,
      tx && tx.top[0] ? { l: `Largest exporter, ${y}`, v: JXC.cname(tx.top[0][0]), s: fmt.share(tx.top[0][1] / tx.w * 100) + ' of world exports', src: TRADE_SRC() } : null,
      tm && tm.top[0] ? { l: `Largest importer, ${y}`, v: JXC.cname(tm.top[0][0]), s: fmt.share(tm.top[0][1] / tm.w * 100) + ' of world imports', src: TRADE_SRC() } : null,
      hasCt(code) && isNum(worldVal(code, y, 'X', 'ppc')) ? { l: `Average declared value per carat, ${y}`, v: U.ppc.f(worldVal(code, y, 'X', 'ppc')), s: 'exports, countries that report carats', src: TRADE_SRC() } : null]);
    doc.h2('Trade by year');
    const ys = goodYears(code), cl = assignColors(['X', 'M']);
    doc.chart('World exports and imports by year', finish({ kind: 'time', xType: 'cat', x: ys, unit: U.usd, series: [{ key: 'X', name: 'Exports', color: cl.X, unit: U.usd, data: ys.map(yy => worldVal(code, yy, 'X', 'w')) }, { key: 'M', name: 'Imports', color: cl.M, unit: U.usd, data: ys.map(yy => worldVal(code, yy, 'M', 'w')) }], caption: `World exports and imports of ${pname(code)} by year, US$. Exports are valued at the border, imports including freight and insurance, so they differ.`, notes: [stillFilling(code)], src: [TRADE_SRC()] }, {}), { type: 'bar' });
    doc.h2('Who trades it');
    doc.table(`Largest exporters, ${y}`, (make('tc', { code, flow: 'X', year: y, m: 'w' }, { top: 12 }) || {}).table, tradeMainSrc());
    doc.table(`Largest importers, ${y}`, (make('tc', { code, flow: 'M', year: y, m: 'w' }, { top: 12 }) || {}).table, tradeMainSrc());
    if (hasCt(code) && tx) doc.chart('Declared value per carat: the five largest exporters', make('tt', { code, flow: 'X', isos: topIsos(code, 'X', 5).filter(i => { const r = tx.top.find(q => q[0] === i); return r && rowPpc(r); }), freq: 'Y', m: 'ppc' }, { type: 'line' }));
    if ((T.flows || {})[code]) doc.table(`Largest routes, ${y}`, (make('rt', { code, year: y, from: 'all' }, { top: 12 }) || {}).table, tradeMainSrc());
    if ((T.monthly || {})[code]) { doc.h2('Monthly trend'); doc.chart('Monthly exports: the five largest exporters', make('tt', { code, flow: 'X', isos: topIsos(code, 'X', 5), freq: 'M', m: 'w', last: 24 }, { type: 'line' })); }
    const tr = { lgd: 'lab', nat: 'nat', jw: 'jw' }[c.fam];
    const rr = RECS().filter(r => recTrack(r) === tr && r.unit !== 'text' && isNum(r.value)).sort((a, b) => String(b.period).localeCompare(String(a.period))).slice(0, 25);
    doc.h2('Researched figures for this track');
    if (rr.length) doc.table(`${TRACKN[tr]}: the newest researched figures`, recTable(rr), uniq(rr.map(r => r.src)).map(n => ({ name: n, url: (rr.find(r => r.src === n) || {}).url })));
    else doc.note('No researched figures on file for this track.');
    return doc;
  }
  function mineReport(p, ctl) {
    const items = store.get('report.items', []), title = store.get('report.title', 'My report');
    const doc = newDoc(title, items.length ? `${items.length} ${items.length === 1 ? 'chart' : 'charts'} made in the Chart builder.` : '');
    doc.editTitle = true;
    if (!items.length) { doc.add({ k: 'emptyMine' }); return doc; }
    items.forEach((it, i) => {
      const res = make(it.ds, it.p, it.v);
      doc.add({ k: 'chart', title: it.title, caption: it.caption, res, view: Object.assign({}, it.v, { type: it.v && it.v.type === 'table' ? 'table' : it.v && it.v.type }), srcs: [],
        tools: [h('button.btn.sm.plain', { type: 'button', disabled: i === 0 ? true : null, title: 'Move up', onclick: () => ctl.move(i, -1) }, '↑ Up'), h('button.btn.sm.plain', { type: 'button', disabled: i === items.length - 1 ? true : null, title: 'Move down', onclick: () => ctl.move(i, 1) }, '↓ Down'), h('button.btn.sm.plain', { type: 'button', title: 'Remove from my report', onclick: () => ctl.remove(i) }, 'Remove')] });
    });
    return doc;
  }
  const TPL = [
    { id: 'lab', name: 'Lab-grown market report', desc: 'Lab-grown only: trade, prices, researched figures, companies, events.', make: () => marketReport('lab') },
    { id: 'nat', name: 'Natural diamond market report', desc: 'Natural only: rough and polished trade, mines, prices, miners.', make: () => marketReport('nat') },
    { id: 'jw', name: 'Jewellery market report', desc: 'Finished jewellery: trade, demand, jewellers, luxury houses.', make: () => marketReport('jw') },
    { id: 'country', name: 'Country report', desc: 'One country: its trade, partners, companies and figures.', make: countryReport, param: 'iso' },
    { id: 'company', name: 'Company report', desc: 'One company: what it does, figures, share price, peers.', make: companyReport, param: 'id' },
    { id: 'product', name: 'Product report', desc: 'One traded product: who sells and buys it, prices, routes.', make: productReport, param: 'code' },
    { id: 'mine', name: 'My report', desc: 'The charts you added from the Chart builder.', make: mineReport },
  ];

  /* ---------- the paper ---------- */
  function ptable(t) {
    const tb = h('tbody');
    const table = h('table.rpx-t', h('thead', h('tr', t.cols.map(c => h('th' + (c.l ? '.l' : ''), c.t)))), tb);
    for (const r of t.rows) tb.append(h('tr', t.cols.map((c, i) => {
      const cell = r[i], obj = cell && typeof cell === 'object' && !cell.nodeType;
      let shown = obj ? (cell.href ? h('a', { href: cell.href, target: '_blank', rel: 'noopener noreferrer' }, cell.t || cell.v || 'link') : (cell.t != null ? cell.t : cell.v)) : (c.f && typeof cell === 'number' ? c.f(cell) : cell);
      if (shown && shown.nodeType && !obj) shown = shown.textContent;
      return h('td' + (c.l ? '.l' : '') + (c.wrap ? '.w' : ''), shown == null || shown === '' ? '–' : shown);
    })));
    return h('div.rpx-tw', table);
  }
  function srcP(srcs) { const sl = srcLine(srcs); return sl ? h('p.rpx-src', sl) : null; }
  function renderDoc(doc, paper, ctl) {
    paper.classList.toggle('rpx-compact', !!doc.compact);
    const charts = [], data = [];
    if (doc.bare) { for (const b of doc.blocks) { if (b.k === 'node') { const el = b.el || (b.make && b.make()); if (el) paper.append(el); } else if (b.k === 'saved') { const w = h('div.dc-saved'); w.innerHTML = b.html || ''; paper.append(w); (b.data || []).forEach(x => data.push(x)); } } return { charts, data, drawSources: () => {} }; }
    const h1 = h('h1.rpx-h1', doc.title);
    const hd = h('header.rpx-hd', h('div.rpx-kick', 'Carat Capital Terminal · Report'), h1, doc.sub ? h('p.rpx-sub', doc.sub) : null, h('p.rpx-date', 'Data collected on ' + collected()));
    if (doc.editTitle) hd.insertBefore(h('label.rpx-title-edit.rpx-noprint', h('span', 'Title of your report'), (() => { const inp = h('input.rpx-inp', { type: 'text', value: doc.title, maxlength: 120, oninput: () => { h1.textContent = inp.value || 'My report'; store.set('report.title', inp.value || 'My report'); } }); return inp; })()), h1);
    paper.append(hd);
    for (const b of doc.blocks) {
      if (b.k === 'h2') paper.append(h('h2.rpx-h2', b.t));
      else if (b.k === 'h3') paper.append(h('h3.rpx-h3', b.t));
      else if (b.k === 'p') paper.append(h('div.rpx-pw' + (b.label ? '.rpx-cmp' : '') + (b.cls ? '.' + b.cls : ''), b.label ? h('div.rpx-label', b.label) : null, h('p.rpx-p', b.t), srcP(b.srcs)));
      else if (b.k === 'note') paper.append(h('p.rpx-note', b.t));
      else if (b.k === 'snap') { if (JXC.report.snap) paper.append(JXC.report.snap(b)); }
      else if (b.k === 'node') { const el = b.el || (b.make && b.make()); if (el) paper.append(el); }
      else if (b.k === 'figs') paper.append(h('div.rpx-figs', b.items.map(i => h('div.rpx-fig', h('div.l', i.l), h('div.v', i.v), i.s ? h('div.s', i.s) : null, i.src ? h('div.rpx-fsrc', 'Source: ', i.src.url ? JXC.srcLink(i.src.name, i.src.url) : i.src.name) : null))));
      else if (b.k === 'table') { paper.append(h('section.rpx-block' + (b.cls ? '.' + b.cls : ''), b.title ? h('h3.rpx-h3', b.title) : null, ptable(b.t), b.note ? h('p.rpx-note', b.note) : null, srcP(b.srcs))); data.push({ title: b.title, t: b.t, note: b.note, srcs: b.srcs }); }
      else if (b.k === 'list') {
        paper.append(h('section.rpx-block', b.title ? h('h3.rpx-h3', b.title) : null, b.items.length ? h('ul.rpx-list', b.items.map(i => h('li', h('span.d', i.d ? (/^\d{4}-\d{2}-\d{2}/.test(String(i.d)) ? fmt.day(i.d) : String(i.d)) : ''), h('div', h('span.t', i.t), i.v ? h('span.vv', ' · ' + i.v) : null, i.src ? h('span.s', ' · ', i.src.url ? JXC.srcLink(i.src.name, i.src.url) : i.src.name) : null)))) : h('p.rpx-note', b.none || 'Nothing on file.')));
        if (b.items.length) data.push({ title: b.title || 'List', t: { cols: [{ t: 'Date', l: 1 }, { t: 'What', l: 1 }, { t: 'Source', l: 1 }, { t: 'Link', l: 1 }], rows: b.items.map(i => [i.d || '', i.t, i.src ? i.src.name : '', i.src && i.src.url || '']) } });
      }
      else if (b.k === 'emptyMine') paper.append(h('div.rpx-emptymine', h('p', 'Your report is empty.'), h('p', 'In the Chart builder, make a chart and press “Add to my report”. It appears here, in order, with its caption. You can move charts up and down, remove them and give the report a title.'), h('button.btn.primary.rpx-noprint', { type: 'button', onclick: () => JXC.grid && JXC.grid.open && JXC.grid.open('builder') }, 'Open the Chart builder')));
      else if (b.k === 'chart') {
        const box = h('div.rpx-chart'), capEl = h('figcaption.rpx-cap'), fig = h('figure.rpx-figure' + (b.cls ? '.' + b.cls : ''), b.tools ? h('div.rpx-tools.rpx-noprint', b.tools) : null, b.title ? h('h3.rpx-h3', b.title) : null, box, capEl);
        paper.append(fig);
        const entry = { title: b.title, t: null }; data.push(entry);
        const fill = res => {
          clear(box); clear(capEl);
          if (!res || res.empty) { box.classList.add('none'); box.append(h('p.rpx-note', res && res.empty ? res.empty.title + '. ' + (res.empty.text || '') : 'No figures on file for this chart.')); return; }
          (res.src || []).forEach(doc.src);
          entry.t = tableOf(res); entry.title = b.title || res.title;
          const v = b.view || {};
          if (v.type === 'table') { box.classList.add('none'); box.append(ptable(entry.t)); }
          else { box.style.height = chartHeight(res, v, 300) + 'px'; const ch = JXC.makeChart(box, optionFor(res, v, TH.paper(), box.clientWidth || (paper.clientWidth ? paper.clientWidth - 112 : 0))); box.dataset.ci = String(charts.length); charts.push(ch); }
          capEl.append(h('p', b.caption || fullCaption(res)));
          if (res.notes && res.notes.length) capEl.append(h('p.rpx-note', res.notes.join(' ')));
          const sl = srcLine(res.src); if (sl) capEl.append(h('p.rpx-src', sl));
          if (ctl && ctl.srcChanged) ctl.srcChanged();
        };
        if (b.res && typeof b.res.then === 'function') { box.append(h('p.rpx-note', 'Loading…')); b.res.then(fill).catch(() => fill(null)); } else fill(b.res);
      }
    }
    const srcBox = h('section.rpx-sources');
    const drawSources = () => {
      clear(srcBox).append(h('h2.rpx-h2', 'Sources'));
      const list = [...doc.srcs.values()];
      srcBox.append(list.length ? h('ol.rpx-srcs', list.map(s => h('li', s.url ? h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.name) : s.name, s.url ? h('span.u', ' ' + s.url) : null))) : h('p.rpx-note', 'No sources for this report.'));
      srcBox.append(h('p.rpx-note', doc.footer ? `Data collected on ${collected()}. ` + doc.footer : `Data collected on ${collected()}. Every figure is taken as published by its source; nothing is estimated or filled in by the terminal. Customs figures are as reported by each country.`));
    };
    drawSources(); paper.append(srcBox);
    return { charts, data, drawSources };
  }

  // A copy of the paper with every chart turned into a picture, for printing and for the web-page download.
  function paperCopy(paper, charts) {
    const cp = paper.cloneNode(true);
    cp.querySelectorAll('.rpx-noprint').forEach(n => n.remove());
    cp.querySelectorAll('.rpx-chart[data-ci]').forEach(box => {
      const ch = charts[+box.dataset.ci]; if (!ch || !ch.chart) return;
      let url = ''; try { url = ch.chart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' }); } catch (e) { /* ignore */ }
      clear(box); box.style.height = ''; box.classList.add('img');
      if (url) box.append(h('img', { src: url, alt: 'Chart' }));
    });
    return cp;
  }
  function paperCss() {
    let css = '';
    try {
      for (const sh of document.styleSheets) {
        if (!sh.href || !/ext-builder\.css/.test(sh.href)) continue;
        for (const r of sh.cssRules) { if (r.selectorText && /\.rpx-/.test(r.selectorText) && !/\.pn|\.rpx-left|\.rpx-right|\.rpx-bar|\.rpx-desk|\.rpx-tpl|#rpx-print/.test(r.selectorText)) css += r.cssText + '\n'; }
      }
    } catch (e) { css = ''; }
    // Opened from a file, the browser hides the stylesheet's rules: use the generated copy (js/paper-css.js).
    if (!css && window.JXC_PAPER_CSS) css = window.JXC_PAPER_CSS + '\n';
    if (!css) css = '.rpx-paper{max-width:860px;margin:0 auto;padding:48px 56px;background:#fff;color:#16161a;font:14px/1.5 system-ui,sans-serif}.rpx-h1{font-size:30px;margin:4px 0 6px}.rpx-h2{font-size:20px;margin:30px 0 10px;border-top:1px solid #e2dfd8;padding-top:18px}.rpx-h3{font-size:15px;margin:18px 0 8px}.rpx-t{width:100%;border-collapse:collapse;font-size:13px}.rpx-t th,.rpx-t td{border-bottom:1px solid #e8e5df;padding:6px 8px;text-align:right}.rpx-t .l{text-align:left}.rpx-src,.rpx-note,.rpx-date{color:#5f5e66;font-size:12.5px}.rpx-figs{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px}.rpx-fig{border:1px solid #e2dfd8;border-radius:8px;padding:10px 12px}.rpx-fig .v{font-size:22px;font-weight:600}.rpx-chart img{width:100%}';
    return 'body{margin:0;background:#f1efea;}' + css + '@media print{body{background:#fff}.rpx-paper{box-shadow:none!important;padding:0!important;max-width:none!important}}';
  }

  JXC.report = {
    templates: TPL.map(t => ({ id: t.id, name: t.name, desc: t.desc })),
    open(templateId, params) {
      const t = TPL.find(x => x.id === templateId) ? templateId : 'lab';
      store.set('report.cur', { t, p: Object.assign({}, (store.get('report.cur', {}) || {}).t === t ? (store.get('report.cur', {}).p || {}) : {}, params || {}) });
      if (reportLive) { reportLive.show(t, params || {}); return; }
      if (JXC.grid && typeof JXC.grid.open === 'function') JXC.grid.open('reports'); else location.hash = '#ws=reports';
    },
  };
  // Other files add templates (the supplier brief and the investment note) before My report.
  JXC.report.newDoc = newDoc;
  JXC.report.make = make;
  JXC.report.add = t => { TPL.splice(TPL.length - 1, 0, t); JXC.report.templates = TPL.map(x => ({ id: x.id, name: x.name, desc: x.desc })); };
  let reportLive = null;

  JXC.define({
    id: 'reports', code: 'RPT', title: 'Reports', kind: 'tool', open: false, w: 12, h: 12, minW: 6, minH: 8,
    render(ctx) {
      ctx.sub('Ready-made reports to read, print or save as PDF');
      let cur = Object.assign({ t: 'lab', p: {} }, store.get('report.cur', {}));
      const link = readHash('rset'); if (link && TPL.find(x => x.id === link.t)) cur = { t: link.t, p: Object.assign({}, link.p || {}) };
      if (!TPL.find(x => x.id === cur.t)) cur = { t: 'lab', p: {} };
      const left = h('nav.rpx-left', { 'aria-label': 'Report types' }), bar = h('div.rpx-bar'), paper = h('article.rpx-paper'), desk = h('div.rpx-desk', paper), right = h('div.rpx-right', bar, desk);
      ctx.body.append(h('div.rpx', left, right));
      let rendered = null;
      const ctl = {
        move(i, d) { const it = store.get('report.items', []), j = i + d; if (j < 0 || j >= it.length) return; [it[i], it[j]] = [it[j], it[i]]; store.set('report.items', it); build(); },
        remove(i) { const it = store.get('report.items', []); const gone = it.splice(i, 1)[0]; store.set('report.items', it); build(); drawLeft(); JXC.toast('“' + trunc(gone && gone.title || 'Chart', 60) + '” removed from My report.'); },
        srcChanged: JXC.debounce(() => rendered && rendered.drawSources(), 50),
      };
      function paramCtl(t) {
        if (t.paramCtl) return t.paramCtl(cur.p || {}, p => show(t.id, p));
        if (t.id === 'country') { const opts = countryOptions(); const v = cur.p.iso && opts.some(o => o[0] === cur.p.iso) ? cur.p.iso : 'IND'; return F('Country', JXC.select(opts, v, x => show('country', { iso: x }), 'Country'), 'iso'); }
        if (t.id === 'company') { const g = companyGroups(); const all = g.flatMap(x => x.items.map(i => i[0])); const v = all.includes(cur.p.id) ? cur.p.id : (findCompany(cur.p.id) && cur.p.id) || all[0]; const s = selG(g, v, x => show('company', { id: x }), 'Company'); if (cur.p.id && !all.includes(cur.p.id) && findCompany(cur.p.id)) { s.prepend(h('option', { value: cur.p.id, selected: true }, findCompany(cur.p.id).name)); } return F('Company', s, 'id'); }
        if (t.id === 'product') return F('Product', selG(PGROUPS(), JXC.com(cur.p.code) ? cur.p.code : '710491', x => show('product', { code: x }), 'Product'), 'code');
        if (t.id === 'mine') { const n = store.get('report.items', []).length; return h('div.cbx-f', h('p.cbx-hint', n ? `${n} ${n === 1 ? 'chart' : 'charts'} so far. Add more from the Chart builder.` : 'No charts yet. Add them from the Chart builder.'), h('button.linkbtn', { type: 'button', onclick: () => JXC.grid && JXC.grid.open && JXC.grid.open('builder') }, 'Open the Chart builder')); }
        return null;
      }
      function drawLeft() {
        clear(left).append(h('div.cbx-sh', h('div', h('h3', 'Pick a report'), h('p', 'It is written on the right, ready to print.'))));
        for (const t of TPL) {
          const on = t.id === cur.t;
          left.append(h('button.cbx-ds', { type: 'button', 'aria-pressed': String(on), dataset: { t: t.id }, onclick: () => show(t.id, t.id === cur.t ? cur.p : {}) }, h('b', t.name), h('span', t.desc)));
          if (on) { const pc = paramCtl(t); if (pc) left.append(h('div.cbx-opts', pc)); }
        }
      }
      function dispose() { if (rendered) rendered.charts.forEach(c => { try { c.dispose(); } catch (e) { /* ignore */ } }); rendered = null; }
      function build() {
        dispose(); clear(paper); clear(bar);
        const t = TPL.find(x => x.id === cur.t);
        let doc; try { doc = t.make(cur.p || {}, ctl); } catch (e) { console.error('report ' + t.id, e); doc = newDoc(t.name, ''); doc.note('This report could not be written: ' + (e && e.message || e)); }
        rendered = renderDoc(doc, paper, ctl); JXC.report.paperCopy = () => paperCopy(paper, rendered.charts); JXC.report.current = () => ({ paper, rendered, doc });
        const title = () => (paper.querySelector('.rpx-h1') || {}).textContent || t.name;
        bar.append(h('div.rpx-bt', h('b', t.name), h('span', 'Data collected ' + collected())),
          h('div.cbx-acts',
            h('button.btn.sm.primary', { type: 'button', title: 'Opens the print window; choose “Save as PDF” there to keep a PDF', onclick: () => { if (!mayShare()) return; printIt(); } }, 'Print or save as PDF'),
            h('button.btn.sm', { type: 'button', title: 'One file you can open in any browser or attach to an email', onclick: () => { if (!mayShare()) return; const cp = marked(paperCopy(paper, rendered.charts)); download(slug(title()) + '.html', '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + JXC.esc(title()) + '</title><style>' + paperCss() + '</style></head><body>' + cp.outerHTML + '</body></html>', 'text/html'); } }, 'Download as a web page'),
            h('button.btn.sm', { type: 'button', title: 'Every table and chart in this report as one spreadsheet file', onclick: () => {
              // One file, one block per table, each written by js/export.js with its own sources and the data edition.
              const lines = [];
              rendered.data.filter(d => d.t && d.t.rows && d.t.rows.length).forEach(d => { lines.push(JXC.exp.csv({ title: (d.title || 'Table') + ' (from ' + title() + ')', screen: 'My report', method: d.note || '', edition: doc.edition || null, sources: (d.srcs || []).map(x => ({ name: x.name || x.n || String(x), url: x.url || x.u || null, kind: x.kind })), table: d.t }).replace(/^\ufeff/, ''), ''); });
              lines.push(q('Source index')); lines.push([q('ID'), q('Source'), q('Link')].join(',')); (doc.srcIndex || [...doc.srcs.values()]).forEach((s, i) => lines.push([q(s.id || 'S' + (i + 1)), q(s.name), q(s.url || '')].join(',')));
              download(slug(title()) + '.csv', '\ufeff' + lines.join('\r\n'), 'text/csv');
            } }, 'Download the data (CSV)')));
        desk.scrollTop = 0;
      }
      // Viewing a report here is local use. Printing or downloading it distributes it: refused when any cited source is
      // restricted (checked again now, so a saved version is rechecked against today's terms).
      let ownUse = null;
      // The mark rides on the kicker line, so a one-page report stays one page.
      const marked = cp => { if (!ownUse) return cp; const t = 'Own use only, not for distribution: sharing not cleared for ' + ownUse.join(', ');
        const k = cp.querySelector('.rpx-kick'); if (k) k.append(h('span.rpx-ownuse', ' \u00b7 ' + t)); else cp.prepend(h('p.rpx-ownuse', t)); return cp; };
      function mayShare() {
        const links = [...paper.querySelectorAll('a[href]')].map(a => [a.href, a.textContent]), hits = JXC.exp && JXC.exp.restrictedIn ? links.map(([u, t]) => JXC.exp.restrictedIn(u, t)).filter(Boolean) : [];
        if (!hits.length) {
          // Sources whose sharing rights are not established (or are personal/internal use only): the copy is the owner's
          // own, marked on the page as not for distribution. Rechecked at every print or download.
          const held = JXC.rights ? [...new Set(links.map(([u]) => JXC.rights.holdOf({ url: u, purpose: 'page' })).filter(Boolean).map(x => x.name))] : [];
          ownUse = held.length ? held : null;
          if (ownUse) JXC.toast('Marked for your own use, not for distribution: sharing rights are not established for ' + held.join(', ') + '. Record a decision in Data \u203a Sources and rights to remove the mark.');
          return true;
        }
        JXC.toast('Not printed or downloaded: this report cites ' + [...new Set(hits.map(x => x.name))].join(', ') + ' (' + hits[0].why + '). You can read it here; take those sections out to share it.');
        return false;
      }
      function printIt() {
        document.getElementById('rpx-print') && document.getElementById('rpx-print').remove();
        const holder = h('div#rpx-print', marked(paperCopy(paper, rendered.charts)));
        document.body.append(holder); document.documentElement.classList.add('rpx-printing');
        const done = () => { document.documentElement.classList.remove('rpx-printing'); holder.remove(); window.removeEventListener('afterprint', done); };
        window.addEventListener('afterprint', done);
        setTimeout(() => { window.print(); setTimeout(done, 1500); }, 60);
      }
      function show(t, p) { cur = { t, p: p || {} }; store.set('report.cur', cur); drawLeft(); build(); }
      reportLive = { show };
      drawLeft(); build();
      return {
        resize: () => rendered && rendered.charts.forEach(c => c.resize()),
        destroy: () => { dispose(); if (reportLive && reportLive.show === show) reportLive = null; },
      };
    },
  });
})();
