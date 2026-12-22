/* Lab-grown and trade analytics: shared maths and small helpers for views-labgrown, views-tradelab and views-signals. */
(function () {
  'use strict';
  const { h, clear, fmt, C, E, isNum } = JXC, D = JXC.data;
  const T = D.trade || { commodities: [], totals: {}, partners: {}, flows: {}, monthly: {}, months: [] };
  const A = D.analytics || {};
  const X = JXC.X = { T, A };

  X.LGD = '710491'; X.LGDR = '710421'; X.NAT = '710239'; X.NATR = '710231';
  X.MINCT = 1000;           // per-carat figures need at least this many carats behind them
  X.months = T.months || [];
  X.flowWord = f => (f === 'X' ? 'exports' : 'imports');
  X.who = f => (f === 'X' ? 'exporters' : 'importers');
  X.tot = (code, year, flow) => (((T.totals[code] || {})[year] || {})[flow]) || null;
  X.row = (code, year, flow, iso) => { const t = X.tot(code, year, flow); return t ? (t.top.find(r => r[0] === iso) || null) : null; };
  X.years = code => JXC.tradeYears(code);
  X.perCt = (v, ct, min) => (isNum(v) && isNum(ct) && ct >= (min == null ? X.MINCT : min) ? v / ct : null);
  X.mon = (code, flow, iso) => (((T.monthly[code] || {})[flow]) || {})[iso] || null;
  X.monIsos = (code, flow) => Object.keys(((T.monthly[code] || {})[flow]) || {});
  X.hasCt = m => !!m && !!m.c && m.c.filter(x => x >= X.MINCT).length >= 6;
  X.peakN = (code, flow) => Math.max(0, ...X.years(code).map(y => (X.tot(code, y, flow) || {}).n || 0));
  X.partial = (code, year, flow) => { const t = X.tot(code, year, flow); return !!t && t.n < X.peakN(code, flow) * 0.9; };
  X.short = code => { const c = JXC.com(code); return c ? c.short : code; };
  X.label = code => { const c = JXC.com(code); return c ? c.label : code; };

  /* ---------- colours: product follows its family (lab-grown s1, natural s2, jewellery s3); rough is the same hue, hatched ---------- */
  const PCOL = { '710491': 's1', '710421': 's1', '710239': 's2', '710231': 's2', '7113': 's3', '711319': 's3', '711311': 's3', '7117': 's4' };
  X.pcolor = code => C[PCOL[code]] || C.mute;
  X.HATCH = { symbol: 'rect', dashArrayX: [1, 0], dashArrayY: [2, 3], rotation: -Math.PI / 4, color: 'rgba(13,13,15,.6)' };
  X.isRough = code => code === '710421' || code === '710231';
  X.pstyle = code => (X.isRough(code) ? { color: X.pcolor(code), decal: X.HATCH } : { color: X.pcolor(code) });
  // Countries: the eight main centres keep their colour; others are drawn in neutral ink with a dash pattern (as on the trade cards).
  const NEUTRAL = [[C.ink_2, 'solid'], [C.ink_2, [6, 4]], [C.ink_3, [2, 3]], [C.ink_3, [9, 3, 2, 3]]];
  X.countryStyles = isos => { let k = 0; const out = {}; for (const iso of isos) { const c = JXC.countryColor(iso); if (c) out[iso] = { c, d: 'solid' }; else { out[iso] = { c: NEUTRAL[k % 4][0], d: NEUTRAL[k % 4][1] }; k++; } } return out; };
  X.HUBS = ['IND', 'USA', 'HKG', 'CHN', 'ARE', 'BEL', 'ISR', 'BWA'];
  // Kinds of research figure: fixed colours, used only on cards where the kind is what is being compared.
  X.KIND_COL = () => ({ official: C.s3, 'company-reported': C.s7, 'analyst-estimate': C.s4, 'press-report': C.s5 });
  X.KIND_NAME = { official: 'Official', 'company-reported': 'Company', 'analyst-estimate': 'Analyst estimate', 'press-report': 'Press report' };

  /* ---------- maths ---------- */
  X.sum = a => a.reduce((s, v) => s + (isNum(v) ? v : 0), 0);
  X.share = (a, b) => (isNum(a) && isNum(b) && a + b > 0 ? a / (a + b) * 100 : null);
  X.hhi = (vals, total) => { const t = total || X.sum(vals); return t > 0 ? vals.reduce((s, v) => s + (v / t * 100) ** 2, 0) : null; };
  X.index = arr => { const i = arr.findIndex(v => isNum(v) && v > 0); if (i < 0) return arr.map(() => null); const b = arr[i]; return arr.map(v => (isNum(v) ? Math.round(v / b * 1000) / 10 : null)); };
  // Sum of the last k values; null unless all k are present.
  X.roll = (arr, k) => arr.map((v, i) => { if (i < k - 1) return null; let s = 0; for (let j = i - k + 1; j <= i; j++) { if (!isNum(arr[j])) return null; s += arr[j]; } return s; });
  X.yoy = (arr, step = 12) => arr.map((v, i) => (i >= step && isNum(v) && isNum(arr[i - step]) && arr[i - step] > 0 ? (v / arr[i - step] - 1) * 100 : null));
  X.lastPos = arr => { for (let i = arr.length - 1; i >= 0; i--) if (arr[i] > 0) return i; return -1; };
  X.lastIdx = arr =>{ for (let i = arr.length - 1; i >= 0; i--) if (isNum(arr[i])) return i; return -1; };
  // Split a change in value into a price part and a volume part that add up exactly (average weights on each side).
  X.pv = (v0, q0, v1, q1) => { const p0 = v0 / q0, p1 = v1 / q1; return { price: (p1 - p0) * (q0 + q1) / 2, volume: (q1 - q0) * (p0 + p1) / 2, total: v1 - v0, p0, p1, q0, q1 }; };
  // Typical calendar profile: each complete year is divided by its own monthly average, then the twelve months are averaged across years.
  X.seasonal = (months, arr) => {
    const byY = {}; months.forEach((m, i) => { const [y, mo] = m.split('-'); if (!isNum(arr[i])) return; (byY[y] = byY[y] || {})[+mo] = arr[i]; });
    const full = Object.entries(byY).filter(([, o]) => Object.keys(o).length === 12);
    if (!full.length) return null;
    const prof = Array.from({ length: 12 }, (_, i) => { const xs = full.map(([, o]) => o[i + 1] / (X.sum(Object.values(o)) / 12) * 100); return X.sum(xs) / xs.length; });
    return { prof, years: full.map(([y]) => y) };
  };
  X.pearsonPts = (xs, ys) => { const n = xs.length; if (n < 3) return null; const mx = X.sum(xs) / n, my = X.sum(ys) / n; let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { a += (xs[i] - mx) * (ys[i] - my); b += (xs[i] - mx) ** 2; c += (ys[i] - my) ** 2; } return b > 0 && c > 0 ? a / Math.sqrt(b * c) : null; };

  /* ---------- Eurostat monthly EU block ---------- */
  const EU = A.eu || null;
  X.EU = EU;
  X.euSeries = (code, flow, who) => { if (!EU) return null; const blk = who === 'EXT' || !EU.ms[code] || !(EU.ms[code][flow] || {})[who] ? (EU.ext[code] || {})[flow] : EU.ms[code][flow]; return (blk || {})[who] || null; };
  X.euName = who => (who === 'EXT' ? 'European Union (trade with non-EU countries)' : JXC.cname(who) + ' (trade with non-EU countries)');
  X.euMembers = () => (EU ? Object.keys((EU.ms[X.LGD] || {}).M || {}).filter(i => { const a = X.euSeries(X.LGD, 'M', i), b = X.euSeries(X.NAT, 'M', i); return a && b && X.sum(a.q) > 20000 && X.sum(b.q) > 20000; }).sort((a, b) => X.sum(X.euSeries(X.NAT, 'M', b).v) - X.sum(X.euSeries(X.NAT, 'M', a).v)) : []);
  X.EU_SRC = () => JXC.srcLink('Eurostat Comext (EU trade by CN8)', EU ? EU.url : 'https://ec.europa.eu/eurostat/comext/newxtweb/');

  /* ---------- small UI pieces in the house style ---------- */
  X.SRC = () => JXC.srcLink('UN Comtrade', 'https://comtradeplus.un.org/');
  X.gap = () => h('span', { style: { flex: 1 } });
  X.ctl = (...kids) => h('div.bar-ctl', kids);
  X.note = text => h('span.muted', { style: { fontSize: '12px' } }, text);
  // A chart area that can be swapped for an empty state without a throw.
  X.chartBox = ctx => {
    const el = h('div.chart'), none = h('div.hide'); ctx.body.classList.add('xlg'); ctx.body.append(el, none);
    const ch = JXC.makeChart(el);
    return {
      ch, el,
      show(opt) { el.classList.remove('hide'); none.className = 'hide'; clear(none); ch.set(opt, true); ch.resize(); },
      empty(title, text) { el.classList.add('hide'); if (ch.chart) ch.chart.clear(); none.className = 'pn-body'; clear(none).append(JXC.empty(title, text)); },
    };
  };
  X.ttl = (text, top, left) => ({ text, left: left == null ? 6 : left, top, textStyle: { color: C.ink_2, fontSize: 12, fontWeight: 500, fontFamily: '"IBM Plex Sans", system-ui, sans-serif' } });
  X.usdAx = v => fmt.usd(v);
  X.pctAx = v => v + '%';
  X.mShort = m => fmt.monthShort(m);
  // An in-cell bar for tables: value against the column maximum.
  X.cellBar = (v, max, color, text) => h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px', justifyContent: 'flex-end', width: '100%' } },
    h('span', { style: { width: '54px', height: '6px', borderRadius: '3px', background: C.bg_3, overflow: 'hidden', flex: 'none', display: 'inline-block' } }, h('i', { style: { display: 'block', height: '100%', borderRadius: '3px', width: Math.max(2, Math.min(100, Math.abs(v || 0) / (max || 1) * 100)).toFixed(1) + '%', background: color || C.s1 } })),
    h('span.num', text));
  // Latest year with partner detail for a product, preferring the selected one.
  X.corrYears = code => ((A.corridors || {})[code] || {}).years || [];
  X.pickYear = (years, want) => (years.includes(String(want)) ? String(want) : years[years.length - 1] || null);
  // Research helpers.
  X.recs = sec => JXC.research.filter(r => r.sec === sec);
  X.events = () => ((D.research || {}).events || []);
  X.LGD_RE = /lab[- ]?grown|lab-created|laboratory[- ]grown|synthetic|\bLGD|CVD|HPHT|Lightbox|grown diamond/i;
  X.periodYear = p => { const m = /(19|20)\d\d/.exec(String(p || '')); return m ? +m[0] : null; };
})();
