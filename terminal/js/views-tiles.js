/* Board tiles: the name plate, single figures with their trend, short rankings, rings, trend tiles with
   highest / average / lowest, and the filled "slicer" tiles that filter the rest of the board.
   Every figure is read from the same data files as the larger cards; nothing is estimated here. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, C, E } = JXC;
  const D = JXC.data || {}, T = D.trade || { commodities: [], totals: {}, flows: {}, monthly: {}, months: [] }, M = D.markets || { equities: [], metals: [], fxBoard: [], segments: [], indices: null };
  const EQ = (M.equities || []).filter(e => e.kind === 'eq' || e.seg);
  const R = (D.research && D.research.records) || [];
  const srcOf = (name, url, note) => [h('span', 'Source: ', JXC.srcLink(name, url)), note ? h('span', note) : null];
  const TRADE_SRC = () => srcOf(T.source || 'UN Comtrade', T.sourceUrl);
  const MKT_SRC = note => srcOf('Yahoo Finance public quotes', 'https://finance.yahoo.com/', note);
  const median = a => { const s = a.filter(isNum).sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
  const sum = a => a.filter(isNum).reduce((x, y) => x + y, 0);
  const iso = n => new Date(n * 86400000).toISOString().slice(0, 10);
  const tot = (code, y, fl) => (((T.totals[code] || {})[y] || {})[fl || 'X']) || null;
  // Years that are reasonably complete: the newest year fills in slowly as countries report.
  const goodYears = code => { const best = JXC.bestYear(code); return JXC.tradeYears(code).filter(y => !best || y <= best); };
  const stillFilling = code => { const best = JXC.bestYear(code), last = JXC.latestYear(code); return best && last && last > best ? `${last} is still being reported and is left out.` : null; };
  const comName = code => { const c = JXC.com(code); return c ? c.label : code; };
  const comShort = code => { const c = JXC.com(code); return c ? c.short : code; };
  const comColor = code => { const c = JXC.com(code); return JXC.famColor(c && c.fam); };
  const chg = (a, b) => isNum(a) && isNum(b) && b > 0 ? (a / b - 1) * 100 : null;
  // Change of a daily series over a named period.
  function periodChange(vals, days, p) {
    const n = vals.length; if (n < 2) return null;
    const last = vals[n - 1], dl = days[n - 1]; let i;
    if (p === 'd1') i = n - 2;
    else {
      const back = { w1: 7, m1: 30, m3: 91, y1: 365, y3: 1096, y5: 1826 }[p];
      const from = p === 'ytd' ? Math.floor(Date.UTC(new Date(dl * 86400000).getUTCFullYear(), 0, 1) / 86400000) - 1 : dl - back;
      i = 0; for (let k = n - 1; k >= 0; k--) if (days[k] <= from) { i = k; break; }
    }
    return chg(last, vals[i]);
  }
  const perfLabel = p => 'over ' + JXC.perfName(p)[2];

  /* ---------- a single figure with its trend ---------- */
  function kpi(o) {
    JXC.define({
      id: o.id, code: o.code || 'KPI', title: o.title, kind: 'kpi', keys: o.keys || [], w: 2, h: 2, minW: 2, minH: 2,
      render(ctx) {
        const num = h('b'), unit = h('small'), dl = h('div.kp-d'), chartEl = h('div.chart');
        ctx.body.append(h('div.kp', h('div.kp-n', num, unit), dl, chartEl));
        const ch = JXC.makeChart(chartEl); let cur = {};
        function draw() {
          cur = o.get(ctx.state, draw) || {};
          num.textContent = cur.value == null ? '–' : cur.value; unit.textContent = cur.unit || '';
          clear(dl); if (cur.delta != null) dl.append(JXC.delta(cur.delta, cur.dd == null ? 1 : cur.dd, cur.du || '%')); if (cur.vs) dl.append(h('span', cur.vs));
          ctx.sub(cur.sub || '');
          const s = cur.series || [], f = cur.f || (v => fmt.compact(v)), col = cur.color || C.s1;
          chartEl.style.display = s.length >= 2 ? '' : 'none';
          if (s.length >= 2) ch.set(E.base({
            tooltip: E.axisTip(v => f(v)),
            xAxis: E.cat(s.map(p => p[0]), { boundaryGap: !!cur.bars, axisLabel: { interval: 'auto' } }),
            yAxis: E.val({ scale: !cur.bars, axisLabel: { formatter: v => f(v) } }),
            series: [cur.bars ? E.bar(cur.yName || o.title, s.map(p => p[1]), col) : E.line(cur.yName || o.title, s.map(p => p[1]), col, { areaStyle: { color: JXC.rgba(col, 0.13) } })],
          }));
          ctx.foot(...(cur.src || []));
        }
        draw();
        ctx.on((st, keys) => { if (!o.keys || keys.some(k => o.keys.includes(k))) { draw(); ctx.tableChanged(); } });
        return {
          resize: () => ch.resize(), destroy: () => ch.dispose(),
          table: () => { const s = cur.series || []; return s.length ? { cols: [{ t: cur.xName || 'Period', l: 1 }, { t: cur.yName || o.title, f: cur.f || (v => fmt.compact(v)) }], rows: s.map(p => [p[0], p[1]]) } : null; },
        };
      },
    });
  }

  // World trade in one product, by year.
  function worldKpi(id, title, codeOf, flowOf, keys) {
    kpi({
      id, title, keys, get(st) {
        const code = codeOf(st), fl = flowOf ? flowOf(st) : 'X', ys = goodYears(code), y = keys && keys.includes('year') && ys.includes(String(st.year)) ? String(st.year) : ys[ys.length - 1];
        const t = tot(code, y, fl); if (!t) return { sub: 'no figures on file' };
        const like = JXC.tradeLike(code, y, fl);
        return { value: fmt.usd(t.w), delta: like ? like.pct : undefined, vs: like ? `on ${+y - 1}, same ${like.n} countries` : `${t.n} countries reporting`, sub: `${comShort(code)} · ${fl === 'M' ? 'imports' : 'exports'} · ${y}`,
          series: ys.map(yy => [yy, (tot(code, yy, fl) || {}).w]).filter(p => isNum(p[1])), bars: true, f: v => fmt.usd(v), color: comColor(code), xName: 'Year', yName: `World ${fl === 'M' ? 'imports' : 'exports'}, US$`,
          src: [...TRADE_SRC(), stillFilling(code) ? h('span', stillFilling(code)) : null,
            like ? h('span', `Change worked out over the ${like.n} countries that reported in both years: ${fmt.usd(like.before)} in ${+y - 1} against ${fmt.usd(like.now)} in ${y}. ${like.onlyBefore} reported only in ${+y - 1} and ${like.onlyNow} only in ${y}; they are left out of the change but counted in the total.`) : null] };
      },
    });
  }
  worldKpi('kLgdExp', 'Lab-grown exports: world', () => '710491');
  worldKpi('kNatExp', 'Natural polished exports: world', () => '710239');
  worldKpi('kJewExp', 'Fine jewellery exports: world', () => '7113');
  worldKpi('kWorld', 'World trade: chosen product', st => st.commodity, st => st.flow, ['commodity', 'flow', 'year']);

  // Lab-grown share of polished diamond export value.
  const lgdShareSeries = () => goodYears('710491').filter(y => tot('710239', y)).map(y => { const a = tot('710491', y).w, b = tot('710239', y).w; return [y, a / (a + b) * 100]; });
  kpi({
    id: 'kLgdShare', title: 'Lab-grown share: of exports', get() {
      const s = lgdShareSeries(); if (!s.length) return {}; const l = s[s.length - 1], p = s[s.length - 2];
      return { value: fmt.share(l[1]), delta: p ? l[1] - p[1] : undefined, du: ' pts', vs: p ? 'on ' + p[0] : '', sub: 'of polished diamond export value · ' + l[0], series: s, f: v => fmt.share(v), color: C.s1, xName: 'Year', yName: 'Lab-grown share of polished diamond export value',
        src: [...TRADE_SRC(), h('span', 'Lab-grown (HS 7104.91) as a share of lab-grown plus natural polished (HS 7102.39) world exports.')] };
    },
  });
  // What a carat of polished stones is declared at, for the largest exporter that reports carats.
  function unitSeries(code, fl) {
    const ys = goodYears(code), last = tot(code, ys[ys.length - 1], fl); if (!last) return null;
    const lead = last.top.find(r => isNum(r[2]) && r[2] > 0 && r[1] > 0); if (!lead) return null;
    const s = ys.map(y => { const r = ((tot(code, y, fl) || {}).top || []).find(x => x[0] === lead[0]); return r && isNum(r[2]) && r[2] > 0 ? [y, r[1] / r[2]] : null; }).filter(Boolean);
    return { iso: lead[0], s };
  }
  function unitKpi(id, title, codeOf, keys) {
    kpi({
      id, title, keys, get(st) {
        const code = codeOf(st), u = unitSeries(code, 'X'); if (!u || !u.s.length) return { sub: 'no carat figures reported for ' + JXC.lc(comShort(code)) };
        const l = u.s[u.s.length - 1], p = u.s[u.s.length - 2];
        return { value: '$' + fmt.n(l[1], l[1] < 100 ? 2 : 0), unit: 'a carat', delta: p ? chg(l[1], p[1]) : undefined, vs: p ? 'on ' + p[0] : '', sub: `${JXC.cname(u.iso)} · ${comShort(code)} · ${l[0]}`,
          series: u.s, f: v => '$' + fmt.n(v, v < 100 ? 2 : 0), color: comColor(code), xName: 'Year', yName: 'Export value per carat, US$',
          src: [...TRADE_SRC(), h('span', `Export value divided by carats for ${JXC.cname(u.iso)}, the largest exporter that reports carats. A declared customs average, not a price list.`)] };
      },
    });
  }
  unitKpi('kLgdPrice', 'Lab-grown value: per carat', () => '710491');
  unitKpi('kUnitSel', 'Value per carat: chosen product', st => st.commodity, ['commodity']);
  // The leading exporter's share of the world total.
  function leadKpi(id, title, codeOf, keys) {
    kpi({
      id, title, keys, get(st) {
        const code = codeOf(st), fl = keys ? st.flow : 'X', ys = goodYears(code), y = keys && ys.includes(String(st.year)) ? String(st.year) : ys[ys.length - 1], t = tot(code, y, fl); if (!t || !t.top.length) return { sub: 'no figures on file' };
        const lead = t.top[0][0], s = ys.map(yy => { const tt = tot(code, yy, fl); const r = tt && tt.top.find(x => x[0] === lead); return r && tt.w > 0 ? [yy, r[1] / tt.w * 100] : null; }).filter(Boolean);
        const l = s.find(p => p[0] === y) || s[s.length - 1], p = s[s.indexOf(l) - 1];
        return { value: fmt.share(l[1]), unit: JXC.cname(lead), delta: p ? l[1] - p[1] : undefined, du: ' pts', vs: p ? 'on ' + p[0] : '', sub: `${comShort(code)} · ${fl === 'M' ? 'imports' : 'exports'} · ${y}`,
          series: s, f: v => fmt.share(v), color: comColor(code), xName: 'Year', yName: `${JXC.cname(lead)}: share of world ${fl === 'M' ? 'imports' : 'exports'}`, src: TRADE_SRC() };
      },
    });
  }
  leadKpi('kIndiaShare', 'Largest lab-grown exporter: share', () => '710491');
  leadKpi('kTopShare', 'Largest trader: share of world', st => st.commodity, ['commodity', 'flow', 'year']);

  // A researched figure that is published for several periods.
  function recKpi(id, title, test, o = {}) {
    kpi({
      id, title, get() {
        const rs = R.filter(r => isNum(r.value) && test(r)).sort((a, b) => String(a.period).localeCompare(String(b.period))); if (!rs.length) return { sub: 'no figure on file' };
        const l = rs[rs.length - 1], p = rs[rs.length - 2], pc = String(l.unit).toLowerCase() === 'percent';
        const f = o.f || (pc ? v => fmt.share(v, v % 1 ? 1 : 0) : v => JXC.recValue({ value: v, unit: l.unit }));
        return { value: f(l.value), delta: p ? (pc ? l.value - p.value : chg(l.value, p.value)) : undefined, du: pc ? ' pts' : '%', vs: p ? 'on ' + p.period : '', sub: `${l.entity || l.src} · ${l.period}`,
          series: rs.map(r => [String(r.period), r.value]), f, color: o.color || C.s1, bars: o.bars, xName: 'Period', yName: o.yName || title,
          src: [h('span', 'Source: ', JXC.srcLink(l.src || l.entity, l.url)), JXC.kindTag(l.kind), o.note ? h('span', o.note) : null] };
      },
    });
  }
  recKpi('kRings', 'US engagement rings: lab-grown', r => /^Share of US engagement rings with a lab-grown/.test(r.metric), { yName: 'Rings with a lab-grown centre stone', note: 'Share of surveyed couples whose ring has a lab-grown centre stone.' });
  recKpi('kAppraised', 'Appraised rings: lab-grown share', r => /^Lab-grown share of newly appraised engagement rings/.test(r.metric), { yName: 'Lab-grown share of newly appraised rings', note: 'One US insurer’s appraisals, not the whole market.' });
  recKpi('kStoneLgd', 'Lab-grown ring stone: carats', r => /^Median centre-stone weight of newly appraised engagement rings, lab-grown/.test(r.metric), { f: v => fmt.n(v, 2) + ' ct', yName: 'Median lab-grown centre stone, carats' });
  recKpi('kDeBeers', 'De Beers rough sales: quarter', r => /^De Beers consolidated rough diamond sales value/.test(r.metric), { f: v => fmt.usd(v), bars: true, color: C.s2, yName: 'Rough diamond sales, US$' });

  /* ---------- markets ---------- */
  function pxSeries(sym, redraw, n = 260) {
    const P = (window.JXC_PX || {})[sym];
    if (!P) { JXC.px(sym).then(() => redraw()).catch(() => {}); return null; }
    const k = Math.max(0, P.t.length - n); return P.t.slice(k).map((t, i) => [iso(t), P.c[k + i]]).filter(p => isNum(p[1]));
  }
  function quoteKpi(id, title, sym, unit, color, list) {
    kpi({
      id, title, keys: ['perf'], get(st, redraw) {
        const e = (list() || []).find(x => x.s === sym); if (!e) return { sub: 'not in the price feed' };
        const s = pxSeries(sym, redraw) || (e.spark || []).map((v, i) => [String(i + 1), v]);
        return { value: fmt.px(e.px), unit, delta: JXC.perfOf(e, st.perf), vs: perfLabel(st.perf), sub: `${e.n} · ${e.exch || ''}`, series: s, f: v => fmt.px(v), color, xName: 'Day', yName: `${e.n}, ${unit}`,
          src: MKT_SRC(e.stale ? 'Last price is from an earlier session.' : 'Daily closing prices, one year.') };
      },
    });
  }
  quoteKpi('kGold', 'Gold: US$ an ounce', 'GC=F', 'US$ / oz', C.s4, () => M.metals);
  quoteKpi('kSilver', 'Silver: US$ an ounce', 'SI=F', 'US$ / oz', C.s8 || C.mute, () => M.metals);
  quoteKpi('kPlat', 'Platinum: US$ an ounce', 'PL=F', 'US$ / oz', C.s6, () => M.metals);
  quoteKpi('kInr', 'US dollar: in Indian rupees', 'INR=X', '₹ per US$', C.s5, () => M.fxBoard);
  const IDX = M.indices;
  const idxSeries = (key, n = 260) => { if (!IDX || !IDX.series[key]) return []; const v = IDX.series[key], k = Math.max(0, v.length - n); return v.slice(k).map((x, i) => [iso(IDX.days[k + i]), x]).filter(p => isNum(p[1])); };
  kpi({
    id: 'kBasket', title: 'All companies: share basket', keys: ['perf'], get(st) {
      if (!IDX || !IDX.series.all) return { sub: 'no basket on file' }; const v = IDX.series.all;
      return { value: fmt.n(v[v.length - 1], 1), unit: 'index', delta: periodChange(v, IDX.days, st.perf), vs: perfLabel(st.perf), sub: `${(IDX.counts || {}).all || EQ.length} companies, equal weight`, series: idxSeries('all'), f: x => fmt.n(x, 1), color: C.ink_2, xName: 'Day', yName: 'Equal-weight basket, start = 100',
        src: MKT_SRC(`Every listed company counts equally; prices converted to ${IDX.basis || 'US dollars'}.`) };
    },
  });
  const bySeg = fn => (M.segments || []).map(s => [s.short, fn(EQ.filter(e => e.seg === s.key))]).filter(p => isNum(p[1]));
  const inSeg = st => EQ.filter(e => !e.flag || true).filter(e => st.segment === 'all' || !st.segment || e.seg === st.segment);
  kpi({
    id: 'kMcap', title: 'Market value: listed companies', get() {
      const v = sum(EQ.map(e => e.mcapUsd)), n = EQ.filter(e => isNum(e.mcapUsd)).length;
      return { value: fmt.usd(v), sub: `${n} companies with a market value`, vs: 'added up in US dollars', series: bySeg(es => sum(es.map(e => e.mcapUsd))), bars: true, f: x => fmt.usd(x), color: C.ink_2, xName: 'Sector', yName: 'Market value, US$', src: MKT_SRC('Share price times shares in issue, converted at today’s exchange rates.') };
    },
  });
  kpi({
    id: 'kUp', title: 'Shares rising: over the period', keys: ['perf'], get(st) {
      const es = EQ.filter(e => isNum(JXC.perfOf(e, st.perf))), up = es.filter(e => JXC.perfOf(e, st.perf) > 0).length; if (!es.length) return {};
      return { value: fmt.share(up / es.length * 100, 0), unit: `${up} of ${es.length}`, vs: perfLabel(st.perf), sub: 'companies whose share price is up',
        series: (M.segments || []).map(s => { const g = es.filter(e => e.seg === s.key); return g.length ? [s.short, g.filter(e => JXC.perfOf(e, st.perf) > 0).length / g.length * 100] : null; }).filter(Boolean), bars: true, f: x => fmt.share(x, 0), color: C.ink_2, xName: 'Sector', yName: 'Companies with a rising share price', src: MKT_SRC() };
    },
  });
  // The middle company on one measure, with the middle of each sector behind it.
  function midKpi(id, title, field, f, ok, note) {
    kpi({
      id, title, keys: ['segment'], get(st) {
        const good = e => isNum(e[field]) && (!ok || ok(e[field])), es = inSeg(st).filter(good); if (!es.length) return { sub: 'no figures on file' };
        return { value: f(median(es.map(e => e[field]))), sub: `middle of ${es.length} companies` + (st.segment && st.segment !== 'all' ? ' · ' + JXC.segName(st.segment, true) : ''), vs: 'half are above, half below',
          series: bySeg(g => median(g.filter(good).map(e => e[field]))), bars: true, f, color: C.ink_2, xName: 'Sector', yName: title.split(':')[0] + ', middle company', src: MKT_SRC(note || 'Latest reported twelve months.') };
      },
    });
  }
  const X = d => v => fmt.n(v, d) + '×', PC = v => fmt.share(v, 1);
  midKpi('kPE', 'Price to earnings: middle company', 'pe', X(1), v => v > 0 && v < 200, 'Share price over the last twelve months’ earnings; loss-makers are left out.');
  midKpi('kFpe', 'Forward P/E: middle company', 'fpe', X(1), v => v > 0 && v < 200, 'Share price over analysts’ expected earnings.');
  midKpi('kEvEbitda', 'EV to EBITDA: middle company', 'evEbitda', X(1), v => v > 0 && v < 100, 'Company value including debt, over operating profit before depreciation.');
  midKpi('kPb', 'Price to book: middle company', 'pb', X(1), v => v > 0 && v < 100);
  midKpi('kDivY', 'Dividend yield: middle company', 'divY', PC, v => v > 0 && v < 40, 'Only companies that pay a dividend.');
  midKpi('kGm', 'Gross margin: middle company', 'gm', PC);
  midKpi('kOm', 'Operating margin: middle company', 'om', PC);
  midKpi('kPm', 'Net margin: middle company', 'pm', PC);
  midKpi('kRoe', 'Return on equity: middle company', 'roe', PC, v => Math.abs(v) < 200);
  midKpi('kRevG', 'Sales growth: middle company', 'revG', v => fmt.pct(v, 1), v => Math.abs(v) < 300, 'Latest reported sales against a year earlier.');
  midKpi('kVol', 'Price swings: middle company', 'vol30', PC, null, 'How much the share price moved over the last 30 days, at a yearly rate.');
  midKpi('kDd', 'Fall from one-year high: middle', 'dd1y', v => fmt.pct(v, 1), null, 'How far the share price is below its highest close of the past year.');
  midKpi('kBeta', 'Beta: middle company', 'beta', v => fmt.n(v, 2), v => Math.abs(v) < 5, 'How strongly the share moves with its home market: 1 means in step.');
  kpi({
    id: 'kRev', title: 'Sales: listed companies', keys: ['segment'], get(st) {
      const es = inSeg(st).filter(e => isNum(e.revUsd) && !e.flag);
      return { value: fmt.usd(sum(es.map(e => e.revUsd))), sub: `${es.length} companies` + (st.segment && st.segment !== 'all' ? ' · ' + JXC.segName(st.segment, true) : '') + ', latest twelve months', vs: 'added up in US dollars', series: bySeg(g => sum(g.filter(e => !e.flag).map(e => e.revUsd))), bars: true, f: x => fmt.usd(x), color: C.ink_2, xName: 'Sector', yName: 'Sales, US$', src: MKT_SRC('Groups such as luxury houses include their non-jewellery sales.') };
    },
  });

  /* ---------- prices and demand ---------- */
  function macroKpi(id, title, key, color) {
    kpi({
      id, title, get() {
        const s = ((D.macro || {}).series || {})[key]; if (!s || !s.last) return { sub: 'no figures on file' };
        const idx = s.unit === 'index';
        return { value: idx ? fmt.n(s.last.v, 1) : fmt.compact(s.last.v), unit: idx ? 'index' : (s.unit || ''), delta: s.yoy, vs: 'on a year earlier', sub: fmt.month(s.last.d), series: (s.pts || []).slice(-72).map(p => [p[0], p[1]]), f: v => idx ? fmt.n(v, 1) : fmt.compact(v), color: color || C.s3, xName: 'Month', yName: s.title,
          src: [h('span', 'Source: ', JXC.srcLink(s.src, s.url)), s.what ? h('span', s.what) : null] };
      },
    });
  }
  macroKpi('kCpi', 'US jewellery prices: in shops', 'cpi_jewelry', C.s3);
  macroKpi('kImpDia', 'US diamond import prices', 'imp_diamonds', C.s2);
  macroKpi('kSpend', 'US spending: on jewellery', 'pce_jewelry', C.s5);
  macroKpi('kJobs', 'US jewellery shop jobs', 'emp_jewelry_retail', C.s6);

  /* ---------- news, deals, sources ---------- */
  const NEWS = D.news || { flow: {}, items: [], tagNames: {} }, flowDays = Object.keys(NEWS.flow || {}).sort();
  function newsKpi(id, title, tag, what) {
    kpi({
      id, title, get() {
        if (!flowDays.length) return { sub: 'no headlines on file' };
        const s = flowDays.map(d => [d, (NEWS.flow[d] || {})[tag] || 0]), last7 = sum(s.slice(-7).map(p => p[1]));
        return { value: fmt.n(last7), unit: 'in 7 days', vs: `collected since ${fmt.day(flowDays[0])}`, sub: what, series: s, bars: true, f: v => fmt.n(v), color: C.s7, xName: 'Day', yName: 'Headlines a day',
          src: [h('span', 'Source: ', JXC.srcLink(NEWS.source || 'News feeds', null)), h('span', 'The feeds were added over time, so earlier days hold fewer headlines; the newest day is still filling in.')] };
      },
    });
  }
  newsKpi('kNews', 'Headlines: all topics', 'all', 'jewellery and diamond trade news');
  newsKpi('kLgdNews', 'Headlines: lab-grown', 'lgd', 'stories about lab-grown diamonds');
  const EV = (D.research && D.research.events) || [], PC_ = (D.research && D.research.companies) || [];
  function eventKpi(id, title, types, what, value) {
    kpi({
      id, title, get() {
        const es = EV.filter(e => types.includes(e.type) && e.date); if (!es.length) return { sub: 'no events on file' };
        const by = {}; es.forEach(e => { const y = e.date.slice(0, 4); by[y] = (by[y] || 0) + (value ? (e.valueUsd || 0) : 1); });
        const s = Object.keys(by).sort().map(y => [y, by[y]]), f = value ? v => fmt.usd(v) : v => fmt.n(v);
        return { value: value ? fmt.usd(sum(es.map(e => e.valueUsd))) : fmt.n(es.length), unit: value ? `${es.filter(e => isNum(e.valueUsd)).length} with a stated value` : 'on file', sub: what, series: s, bars: true, f, color: C.s5, xName: 'Year', yName: value ? 'Stated value, US$' : 'Events',
          src: [h('span', 'Source: the research ledger, each event with its own cited report.'), h('span', 'A record of what has been reported, not a complete count of the market.')] };
      },
    });
  }
  eventKpi('kDeals', 'Deals and funding: on file', ['Deal', 'Funding', 'Listing'], 'takeovers, fund-raisings and listings');
  eventKpi('kDealValue', 'Deal value: stated', ['Deal', 'Funding', 'Listing'], 'where the amount was made public', true);
  eventKpi('kClosures', 'Closures and bankruptcies', ['Closure', 'Bankruptcy'], 'companies that shut or went under');
  kpi({
    id: 'kPrivate', title: 'Private firms: tracked', get() {
      const by = {}; PC_.forEach(c => { by[c.status || 'unknown'] = (by[c.status || 'unknown'] || 0) + 1; });
      return { value: fmt.n(PC_.length), unit: `${PC_.filter(c => isNum(c.revUsd)).length} publish sales`, sub: 'unlisted jewellers, growers and brands', series: Object.entries(by).sort((a, b) => b[1] - a[1]).map(p => [p[0].charAt(0).toUpperCase() + p[0].slice(1), p[1]]), bars: true, f: v => fmt.n(v), color: C.s5, xName: 'Status', yName: 'Companies',
        src: [h('span', 'Source: the research ledger, each company with its own cited report.')] };
    },
  });
  const SRC = (D.status && D.status.sources) || [];
  kpi({
    id: 'kSources', title: 'Data sources: working', get() {
      const ok = SRC.filter(s => s.ok && s.state !== 'partial').length, partly = SRC.filter(s => s.ok && s.state === 'partial').length;
      return { value: `${ok} of ${SRC.length}`, sub: D.status ? 'last collected ' + fmt.stamp(D.status.generatedAt) : '', vs: ok === SRC.length ? 'all answered at the last collection' : partly ? `${partly} partly working, ${SRC.length - ok - partly} not answering` : 'some did not answer', series: SRC.map(s => [s.name.split(/[ (:]/)[0], s.records || 0]), bars: true, f: v => fmt.compact(v), color: C.ink_2, xName: 'Source', yName: 'Records held', src: [h('span', 'Each source is listed with its link on this screen.')] };
    },
  });
  kpi({
    id: 'kRecords', title: 'Records held: all sources', get() {
      return { value: fmt.compact(sum(SRC.map(s => s.records))), sub: `${SRC.length} sources`, vs: 'figures, prices, headlines and filings', series: SRC.slice().sort((a, b) => (b.records || 0) - (a.records || 0)).map(s => [s.name.split(/[ (:]/)[0], s.records || 0]), bars: true, f: v => fmt.compact(v), color: C.ink_2, xName: 'Source', yName: 'Records held', src: [h('span', 'Counted at the last collection.')] };
    },
  });
  kpi({
    id: 'kLedger', title: 'Researched figures: by kind', get() {
      const k = (D.research && D.research.kinds) || {}, names = { official: 'Official', 'company-reported': 'Company', 'analyst-estimate': 'Estimate', 'press-report': 'Press' };
      return { value: fmt.n(R.length), unit: 'figures', sub: 'each with a named source and link', vs: `${((D.research || {}).gaps || []).length} known gaps listed`, series: Object.keys(k).map(x => [names[x] || x, k[x]]), bars: true, f: v => fmt.n(v), color: C.ink_2, xName: 'Kind of source', yName: 'Figures', src: [h('span', 'Official statistics, company reports, analyst estimates and press reports are kept apart.')] };
    },
  });

  /* ---------- a short ranking ---------- */
  function top5(o) {
    JXC.define({
      id: o.id, code: 'TOP', title: o.title, kind: 'top5', keys: o.keys || [], w: 3, h: 4, minW: 2, minH: 3,
      render(ctx) {
        const box = h('div.t5'); ctx.body.append(box); let cur = { rows: [] }, was = false, cap = o.n || 5;
        // As many rows as the tile has room for (a row is about 29px), never fewer than three.
        const room = () => { const hh = box.clientHeight; return hh > 60 ? Math.max(3, Math.min(12, Math.floor((hh - 6) / 29))) : (o.n || 5); };
        function draw() {
          cur = o.get(ctx.state) || { rows: [] }; ctx.sub(cur.sub || ''); clear(box);
          const open = ctx.isOpen(), show = cur.rows.slice(0, open ? 30 : cap);
          if (!show.length) { box.append(JXC.empty('Nothing to rank', cur.empty || 'There are no figures on file for this choice.')); ctx.foot(); return; }
          const max = Math.max(1e-9, ...show.map(r => Math.abs(r.value) || 0));
          show.forEach(r => {
            // A row opens its own company or country page, on the small tile as well as in the opened card.
            const act = r.go ? ev => { if (ev) ev.stopPropagation(); if (open) JXC.unmax(); JXC.go(r.go); } : null;
            box.append(h('div.t5-r' + (act ? '.click' : ''), act ? { onclick: act, tabindex: 0, role: 'button', title: 'Open ' + r.name, onkeydown: e => { if (e.key === 'Enter') act(e); } } : { title: r.name },
              h('span.n', r.name), h('span.v', r.text), h('i', { style: { width: Math.max(1.5, Math.abs(r.value) / max * 100).toFixed(1) + '%', background: r.color || cur.color || C.s1 } })));
          });
          ctx.foot(...(cur.src || []));
        }
        draw();
        const refit = () => { if (ctx.isOpen()) return; const c = room(); if (c !== cap) { cap = c; draw(); } };
        const ro = new ResizeObserver(JXC.debounce(refit, 80)); ro.observe(box);
        ctx.on((st, keys) => { if (!o.keys || keys.some(k => o.keys.includes(k))) { draw(); ctx.tableChanged(); } });
        return {
          destroy: () => ro.disconnect(),
          resize() { const op = ctx.isOpen(); if (op !== was) { was = op; if (!op) cap = o.n || 5; draw(); if (!op) setTimeout(refit, 320); } },
          table: () => cur.rows.length ? { cols: cur.cols, rows: cur.rows.map(r => r.cells), sort: cur.sort == null ? 1 : cur.sort, dir: cur.dir || -1 } : null,
        };
      },
    });
  }
  function traders(id, title, flow) {
    top5({
      id, title, keys: ['commodity', 'year'], get(st) {
        const code = st.commodity, y = String(st.year), t = tot(code, y, flow); if (!t) return { rows: [], sub: `${comShort(code)} · ${y}` };
        return { sub: `${comShort(code)} · ${y}`, color: comColor(code), src: TRADE_SRC(),
          cols: [{ t: 'Country', l: 1 }, { t: flow === 'M' ? 'Imports, US$' : 'Exports, US$', f: v => fmt.usd(v) }, { t: 'Share of world', f: v => fmt.share(v) }],
          rows: t.top.map(r => ({ name: JXC.cname(r[0]), value: r[1], text: fmt.usd(r[1]), go: { iso: r[0] }, cells: [JXC.cname(r[0]), r[1], t.w > 0 ? r[1] / t.w * 100 : null] })) };
      },
    });
  }
  traders('tExporters', 'Top exporters: chosen product', 'X');
  traders('tImporters', 'Top importers: chosen product', 'M');
  top5({
    id: 'tRoutes', title: 'Busiest routes: chosen product', keys: ['commodity', 'year'], get(st) {
      const f = (T.flows || {})[st.commodity] || {}, ys = Object.keys(f).sort(), y = ys.includes(String(st.year)) ? String(st.year) : ys[ys.length - 1];
      if (!y) return { rows: [], sub: comShort(st.commodity), empty: 'Country-to-country routes are not on file for this product.' };
      return { sub: `${comShort(st.commodity)} · ${y}`, color: comColor(st.commodity), src: TRADE_SRC(),
        cols: [{ t: 'From', l: 1 }, { t: 'To', l: 1 }, { t: 'Value, US$', f: v => fmt.usd(v) }], sort: 2,
        rows: f[y].map(r => ({ name: `${JXC.cname(r[0])} → ${JXC.cname(r[1])}`, value: r[2], text: fmt.usd(r[2]), cells: [JXC.cname(r[0]), JXC.cname(r[1]), r[2]] })) };
    },
  });
  // Listed companies ranked on one measure.
  function ranked(id, title, o) {
    top5({
      id, title, keys: o.keys || [], n: o.n, get(st) {
        const v = e => o.val(e, st), es = (o.pool ? o.pool(st) : EQ).filter(e => isNum(v(e)) && (!o.ok || o.ok(v(e), e))).sort((a, b) => (o.asc ? 1 : -1) * (v(a) - v(b)));
        return { sub: (o.sub ? o.sub(st) : '') || `${es.length} companies`, src: MKT_SRC(o.note), dir: o.asc ? 1 : -1,
          cols: [{ t: 'Company', l: 1 }, { t: o.col || title, f: o.f }, { t: 'Sector', l: 1 }, { t: 'Country', l: 1 }],
          rows: es.map(e => ({ name: e.n, value: v(e), text: o.f(v(e)), color: o.color ? o.color(v(e), e) : JXC.segColor(e.seg), go: { sym: e.s }, cells: [e.n, v(e), JXC.segName(e.seg, true), JXC.cname(e.c) || e.c || ''] })) };
      },
    });
  }
  const P = v => fmt.pct(v, 1);
  ranked('tCompanies', 'Largest companies: by market value', { val: e => e.mcapUsd, f: v => fmt.usd(v), col: 'Market value, US$', note: 'Bars are coloured by sector.' });
  ranked('tGainers', 'Biggest risers: over the period', { keys: ['perf'], val: (e, st) => JXC.perfOf(e, st.perf), ok: v => v > 0, f: P, col: 'Share price change', sub: st => perfLabel(st.perf), color: () => C.up_fill || C.up });
  ranked('tLosers', 'Biggest fallers: over the period', { keys: ['perf'], val: (e, st) => JXC.perfOf(e, st.perf), ok: v => v < 0, asc: true, f: P, col: 'Share price change', sub: st => perfLabel(st.perf), color: () => C.down_fill || C.down });
  ranked('tGrowers', 'Growers: share prices', { keys: ['perf'], n: 6, pool: () => EQ.filter(e => e.seg === 'lgd'), val: (e, st) => JXC.perfOf(e, st.perf), f: P, col: 'Share price change', sub: st => perfLabel(st.perf), color: v => v >= 0 ? (C.up_fill || C.up) : (C.down_fill || C.down) });
  ranked('tRevenue', 'Largest companies: by sales', { val: e => e.flag ? null : e.revUsd, f: v => fmt.usd(v), col: 'Sales, US$', note: 'Latest reported twelve months. Bars are coloured by sector.' });
  ranked('tMargin', 'Highest operating margins', { val: e => e.flag ? null : e.om, ok: v => v < 90, f: PC, col: 'Operating margin', note: 'Operating profit as a share of sales, latest twelve months.' });
  ranked('tYield', 'Highest dividend yields', { val: e => e.divY, ok: v => v > 0 && v < 40, f: PC, col: 'Dividend yield' });
  ranked('tVol', 'Widest price swings: 30 days', { val: e => e.vol30, f: PC, col: '30-day swings, yearly rate' });
  ranked('tDrawdown', 'Furthest below one-year high', { val: e => e.dd1y, asc: true, f: P, col: 'Below one-year high', color: () => C.down_fill || C.down });
  top5({
    id: 'tSegments', title: 'Sectors: share baskets', keys: ['perf'], n: 8, get(st) {
      if (!IDX) return { rows: [] };
      const rows = (M.segments || []).map(s => { const v = IDX.series[s.key]; const c = v ? periodChange(v, IDX.days, st.perf) : null; return isNum(c) ? { name: s.short, value: c, text: fmt.pct(c, 1), color: JXC.segColor(s.key), cells: [s.label, c, (IDX.counts || {})[s.key] || null] } : null; }).filter(Boolean).sort((a, b) => b.value - a.value);
      return { rows, sub: perfLabel(st.perf), cols: [{ t: 'Sector', l: 1 }, { t: 'Basket change', f: P }, { t: 'Companies', f: v => fmt.n(v) }], src: MKT_SRC('Each sector is an equal-weight basket of its listed companies.') };
    },
  });
  top5({
    id: 'tNewsTags', title: 'Most covered topics: in the news', n: 6, get() {
      const by = {}; flowDays.forEach(d => { for (const [k, v] of Object.entries(NEWS.flow[d])) if (k !== 'all') by[k] = (by[k] || 0) + v; });
      const rows = Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ name: (NEWS.tagNames || {})[k] || k, value: v, text: fmt.n(v), color: C.s7, cells: [(NEWS.tagNames || {})[k] || k, v] }));
      return { rows, sub: flowDays.length ? `since ${fmt.day(flowDays[0])}` : '', cols: [{ t: 'Topic', l: 1 }, { t: 'Headlines', f: v => fmt.n(v) }], src: [h('span', 'A headline can count under more than one topic.')] };
    },
  });
  top5({
    id: 'tNewsSources', title: 'Most active publishers', n: 6, get() {
      const by = {}; (NEWS.items || []).forEach(i => { if (i.s) by[i.s] = (by[i.s] || 0) + 1; });
      const rows = Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ name: k, value: v, text: fmt.n(v), color: C.s7, cells: [k, v] }));
      return { rows, sub: `${(NEWS.items || []).length} headlines on file`, cols: [{ t: 'Publisher', l: 1 }, { t: 'Headlines', f: v => fmt.n(v) }], src: [h('span', 'Counted from the headlines currently held.')] };
    },
  });
  top5({
    id: 'tDealTypes', title: 'Company events: by kind', n: 8, get() {
      const by = {}; EV.forEach(e => { by[e.type || 'Other'] = (by[e.type || 'Other'] || 0) + 1; });
      const rows = Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ name: k, value: v, text: fmt.n(v), color: C.s5, cells: [k, v] }));
      return { rows, sub: `${EV.length} events on file`, cols: [{ t: 'Kind of event', l: 1 }, { t: 'Events', f: v => fmt.n(v) }], src: [h('span', 'Source: the research ledger, each event with its own cited report.')] };
    },
  });
  top5({
    id: 'tPrivateRev', title: 'Largest private companies: by sales', get() {
      const rows = PC_.filter(c => isNum(c.revUsd)).sort((a, b) => b.revUsd - a.revUsd).map(c => ({ name: c.name, value: c.revUsd, text: fmt.usd(c.revUsd), color: C.s5, cells: [c.name, c.revUsd, c.revPeriod || '', JXC.cname(c.iso) || ''] }));
      return { rows, sub: `${rows.length} that publish sales`, cols: [{ t: 'Company', l: 1 }, { t: 'Sales, US$', f: v => fmt.usd(v) }, { t: 'Period', l: 1, wrap: 1 }, { t: 'Country', l: 1 }], src: [h('span', 'Source: each company’s own report or a cited press report; converted to US dollars.')] };
    },
  });

  /* ---------- rings: where lab-grown stands ---------- */
  function ring(pct, color) {
    const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), r = 24, c = 2 * Math.PI * r;
    s.setAttribute('viewBox', '0 0 60 60'); s.setAttribute('aria-hidden', 'true');
    const mk = (stroke, dash) => { const e = document.createElementNS(NS, 'circle'); e.setAttribute('cx', 30); e.setAttribute('cy', 30); e.setAttribute('r', r); e.setAttribute('fill', 'none'); e.setAttribute('stroke', stroke); e.setAttribute('stroke-width', 7); if (dash) { e.setAttribute('stroke-dasharray', dash); e.setAttribute('stroke-linecap', 'round'); e.setAttribute('transform', 'rotate(-90 30 30)'); } return e; };
    s.append(mk(C.bg_3 || '#222227'), mk(color, `${(Math.max(0, Math.min(100, pct)) / 100 * c).toFixed(1)} ${c.toFixed(1)}`));
    return s;
  }
  JXC.define({
    id: 'rLgd', code: 'RNG', title: 'Lab-grown: where it stands', kind: 'rings', keys: [], w: 3, h: 4, minW: 2, minH: 3,
    render(ctx) {
      const items = [];
      const sh = lgdShareSeries(); if (sh.length) { const l = sh[sh.length - 1]; items.push({ v: l[1], name: 'of polished diamond export value', per: l[0], src: T.source || 'UN Comtrade' }); }
      const ys = goodYears('710491'), y = ys[ys.length - 1], t = tot('710491', y);
      if (t && t.top.length && t.w > 0) items.push({ v: t.top[0][1] / t.w * 100, name: `of lab-grown exports come from ${JXC.cname(t.top[0][0])}`, per: y, src: T.source || 'UN Comtrade' });
      const kn = R.filter(r => isNum(r.value) && /^Share of US engagement rings with a lab-grown/.test(r.metric)).sort((a, b) => String(a.period).localeCompare(String(b.period))).pop();
      if (kn) items.push({ v: kn.value, name: 'of US engagement rings have a lab-grown stone', per: kn.period, src: kn.src || kn.entity });
      if (!items.length) { ctx.body.append(JXC.empty('No figures on file', 'These shares need the trade and research files.')); return {}; }
      ctx.sub('three shares, each of 100%');
      ctx.body.append(h('div.rings', items.map(i => h('div.ring', ring(i.v, C.s1), h('div.rt', h('b', fmt.share(i.v, i.v % 1 ? 1 : 0)), h('span', i.name + ' · ' + i.per))))));
      ctx.foot(h('span', 'Sources: ' + [...new Set(items.map(i => i.src))].join('; ') + '.'), h('span', 'Trade shares are by value. The ring survey covers couples who answered it.'));
      return { table: () => ({ cols: [{ t: 'Measure', l: 1, wrap: 1 }, { t: 'Share', f: v => fmt.share(v) }, { t: 'Period', l: 1 }, { t: 'Source', l: 1, wrap: 1 }], rows: items.map(i => ['Share ' + i.name, i.v, String(i.per), i.src]) }) };
    },
  });

  /* ---------- a trend with its highest, average and lowest ---------- */
  function trend(o) {
    JXC.define({
      id: o.id, code: 'TRD', title: o.title, kind: 'trend', keys: o.keys || [], w: 3, h: 4, minW: 2, minH: 3,
      render(ctx) {
        const chartEl = h('div.chart'), hal = h('div.hal'); ctx.body.append(chartEl, hal);
        const ch = JXC.makeChart(chartEl); let cur = {};
        function draw() {
          cur = o.get(ctx.state, draw) || {}; const s = (cur.series || []).filter(p => isNum(p[1])), f = cur.f || (v => fmt.compact(v)), col = cur.color || C.s1;
          ctx.sub(cur.sub || ''); clear(hal);
          if (s.length < 2) { ch.set(E.base({ title: { text: cur.wait || 'No figures on file', left: 'center', top: 'middle', textStyle: { color: C.ink_3, fontSize: 12.5, fontWeight: 400 } } })); return; }
          const vals = s.map(p => p[1]), hi = s.reduce((a, p) => p[1] > a[1] ? p : a), lo = s.reduce((a, p) => p[1] < a[1] ? p : a), avg = sum(vals) / vals.length;
          ch.set(E.base({
            tooltip: E.axisTip(v => f(v)), xAxis: E.cat(s.map(p => p[0]), { boundaryGap: !!cur.bars }), yAxis: E.val({ scale: !cur.bars, axisLabel: { formatter: v => f(v) } }),
            series: [Object.assign(cur.bars ? E.bar(cur.yName || o.title, vals, col) : E.line(cur.yName || o.title, vals, col, { areaStyle: { color: JXC.rgba(col, 0.13) } }), { markLine: E.ref(avg, 'average') })],
          }));
          const cell = (k, v, sub, mark) => h('div', { title: sub }, h('div.k', mark ? h('span.' + mark, mark === 'up' ? '▲' : '▼') : null, k), h('div.v', f(v)));
          hal.append(cell('Highest', hi[1], hi[0], 'up'), cell('Average', avg, `${s.length} points`), cell('Lowest', lo[1], lo[0], 'down'));
          ctx.foot(...(cur.src || []));
        }
        draw();
        ctx.on((st, keys) => { if (!o.keys || keys.some(k => o.keys.includes(k))) { draw(); ctx.tableChanged(); } });
        return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => { const s = cur.series || []; return s.length ? { cols: [{ t: cur.xName || 'Period', l: 1 }, { t: cur.yName || o.title, f: cur.f || (v => fmt.compact(v)) }], rows: s.map(p => [p[0], p[1]]) } : null; } };
      },
    });
  }
  trend({
    id: 'hGold', title: 'Gold price: one year', get(st, redraw) {
      const s = pxSeries('GC=F', redraw);
      return { series: s || [], wait: 'Loading prices…', sub: 'US$ an ounce, daily close', f: v => '$' + fmt.n(v, 0), color: C.s4, xName: 'Day', yName: 'Gold, US$ an ounce', src: MKT_SRC('COMEX gold futures, front contract.') };
    },
  });
  trend({
    id: 'hBasket', title: 'All companies basket: one year', get() {
      return { series: idxSeries('all'), sub: 'equal weight, start of history = 100', f: v => fmt.n(v, 1), color: C.ink_2, xName: 'Day', yName: 'Equal-weight basket', src: MKT_SRC(`Every listed company counts equally; prices converted to ${(IDX && IDX.basis) || 'US dollars'}.`) };
    },
  });
  trend({
    id: 'hMonthly', title: 'Monthly exports: chosen product', keys: ['commodity', 'country'], get(st) {
      const m = ((T.monthly || {})[st.commodity] || {}).X || {}, t = tot(st.commodity, JXC.bestYear(st.commodity));
      const pick = st.country && m[st.country] ? st.country : ((t && t.top.map(r => r[0]).find(i => m[i])) || Object.keys(m)[0]);
      if (!pick) return { series: [], sub: comShort(st.commodity), wait: 'No monthly figures on file for this product' };
      return { series: (T.months || []).map((mo, i) => [mo, m[pick].v[i]]).filter(p => isNum(p[1])), bars: true, sub: `${JXC.cname(pick)} · ${comShort(st.commodity)}`, f: v => fmt.usd(v), color: comColor(st.commodity), xName: 'Month', yName: `${JXC.cname(pick)} exports, US$`,
        src: [...TRADE_SRC(), h('span', 'Shows the country picked on the globe when it reports monthly, otherwise the largest exporter that does.')] };
    },
  });

  /* ---------- slicers: filled tiles that filter the board ---------- */
  function slicer(o) {
    JXC.define({
      id: o.id, code: 'FLT', title: o.title, kind: o.tight ? 'slicer.pn--tight' : 'slicer', open: false, keys: o.keys, w: 2, h: o.h || 4, minW: 2, minH: 2,
      render(ctx) {
        const box = h('div.sl'); ctx.body.append(box);
        function draw() {
          clear(box); ctx.sub(o.sub ? o.sub(ctx.state) : '');
          for (const g of o.groups(ctx.state)) {
            if (g.head) box.append(h('div.sl-h', g.head));
            const grp = h('div.sl-g' + (g.cols ? '.c' + g.cols : '')); box.append(grp);
            for (const [v, text, tip] of g.options) grp.append(h('button', { type: 'button', 'aria-pressed': String(String(g.value) === String(v)), title: tip || text, onclick: () => g.pick(v) }, text));
          }
        }
        draw(); ctx.on((st, keys) => { if (keys.some(k => o.keys.includes(k))) draw(); });
        return {};
      },
    });
  }
  slicer({ id: 'sProduct', title: 'Product', h: 5, keys: ['commodity'], sub: () => 'filters the trade cards',
    groups: st => { const sc = JXC.grid && JXC.grid.ws && JXC.grid.ws.scope, list = (T.commodities || []).filter(c => !sc || !sc.coms || sc.coms.includes(c.code)); return [{ value: st.commodity, options: list.map(c => [c.code, c.short, c.label + ' (' + c.hs + ')']), pick: v => JXC.set({ commodity: v }) }]; } });
  slicer({ id: 'sYear', title: 'Year', h: 3, keys: ['commodity', 'year', 'flow'], sub: st => comShort(st.commodity),
    groups: st => [{ cols: 'A', value: st.year, options: JXC.tradeYears(st.commodity).map(y => [y, y]), pick: v => JXC.set({ year: v }) },
      { head: 'Direction', cols: 2, value: st.flow, options: [['X', 'Exports'], ['M', 'Imports']], pick: v => JXC.set({ flow: v }) }] });
  slicer({ id: 'sPeriod', title: 'Period', h: 2, tight: true, keys: ['perf'],
    groups: st => [{ cols: 4, value: st.perf, options: JXC.PERIODS.map(p => [p[0], p[1], 'Change ' + perfLabel(p[0])]), pick: v => JXC.set({ perf: v }) }] });
  slicer({ id: 'sSegment', title: 'Sector', h: 5, keys: ['segment'], sub: () => 'filters the company cards',
    groups: st => [{ value: st.segment || 'all', options: [['all', 'All companies']].concat((M.segments || []).map(s => [s.key, s.short, s.label])), pick: v => JXC.set({ segment: v }) }] });

  // Other files build their own tiles with the same makers.
  JXC.tiles = { kpi, worldKpi, unitKpi, leadKpi, recKpi, quoteKpi, top5, ranked, trend, slicer, tot, goodYears, stillFilling, comShort, comName, comColor, TRADE_SRC, MKT_SRC, srcOf, median, sum, chg, periodChange, perfLabel };

  /* ---------- the name plate ---------- */
  JXC.define({
    id: 'brand', code: 'CC', title: 'Carat Capital Terminal', kind: 'brand', open: false, keys: [], w: 2, h: 2, minW: 2, minH: 2,
    render(ctx) {
      const st = D.status || {}, ok = SRC.filter(s => s.ok).length;
      ctx.body.append(h('div.bt',
        h('img.sym', { src: 'assets/brand/carat-capital-symbol-S-reverse.png', alt: '' }),
        h('div.nm', 'Carat Capital ', h('span', 'Terminal')),
        h('div.st', h('b', fmt.n(JXC.co && JXC.co.all().length ? JXC.co.all().length : EQ.length)), ' companies · ', h('b', fmt.n(T.reporterCount || 0)), ' countries · ', h('b', fmt.n(((D.profiles || {}).sources || []).length || ok)), ' sources')));
      if (st.generatedAt) ctx.body.firstChild.title = 'Data last collected ' + fmt.stamp(st.generatedAt);
      return {};
    },
  });
})();
