/* Companies extension (views-dealflow): private companies and deal-flow analytics, from the research ledger. */
(function () {
  'use strict';
  const { h, clear, fmt, C, E, store, isNum } = JXC, D = JXC.data, CC = JXC.CC;
  const R = D.research || { companies: [], events: [] };
  const COS = (R.companies || []).filter(c => c && c.name);
  const EV = (R.events || []).filter(e => e && e.title && e.date);
  const yearOf = d => +String(d).slice(0, 4);
  const rFoot = (ctx, line) => ctx.foot(h('span', (line ? line + ' ' : '') + 'Source: the research ledger; every record links to the page it was read from (open the Private companies or Deals cards). Money converted to US dollars at the latest ECB rate.'));
  // Fixed colour per kind of company; anything past the eighth folds into Other.
  const KINDS = ['Mining', 'Cutting and polishing', 'Lab-grown grower', 'Lab-grown brand or retailer', 'Jewellery retailer', 'Luxury house', 'Grading and services', 'Trading platform'];
  const kindOf = c => (KINDS.includes(c.seg) ? c.seg : 'Other');
  const kindColor = k => (KINDS.includes(k) ? C['s' + (KINDS.indexOf(k) + 1)] : C.mute);
  const kindsPresent = () => [...KINDS.filter(k => COS.some(c => kindOf(c) === k)), ...(COS.some(c => kindOf(c) === 'Other') ? ['Other'] : [])];
  const kindKey = ks => h('div.legend-row', { style: { padding: '0 18px 6px' } }, ks.map(k => h('span', h('i', { style: { background: kindColor(k) } }), k)));
  const DEAL_TYPES = ['Deal', 'Funding', 'Listing'];
  const TYPE_COL = { Deal: C.s1, Funding: C.s3, Listing: C.s4 };
  const showCo = c => { JXC.set({ pvt: c.id || c.name }); JXC.grid.show('private'); };

  /* ---------- DLY: money in deals by year ---------- */
  JXC.define({
    id: 'dealsYear', code: 'DLY', title: 'Deal money by year', keys: 'm&a funding ipo deal value by year count', w: 7, h: 8, minW: 4, minH: 6,
    render(ctx) {
      const el = h('div.chart.cc-chart');
      ctx.body.append(h('div.bar-ctl', h('span.cc-how', 'Upper panel: summed disclosed value of acquisitions, funding rounds and listings on file. Lower panel: number of such events, valued or not.')), el);
      const ch = JXC.makeChart(el);
      const ev = EV.filter(e => DEAL_TYPES.includes(e.type));
      if (!ev.length) { clear(el).append(JXC.empty('No deals on file', '')); return {}; }
      const years = []; for (let y = Math.min(...ev.map(e => yearOf(e.date))); y <= Math.max(...ev.map(e => yearOf(e.date))); y++) years.push(y);
      const val = t => years.map(y => { const v = CC.sum(ev.filter(e => e.type === t && yearOf(e.date) === y).map(e => e.valueUsd)); return v || null; });
      const cnt = t => years.map(y => ev.filter(e => e.type === t && yearOf(e.date) === y).length || null);
      const types = DEAL_TYPES.filter(t => ev.some(e => e.type === t));
      ch.set(E.base({ legend: E.legend({ data: types }), axisPointer: { link: [{ xAxisIndex: 'all' }] },
        grid: [{ left: 56, right: 16, top: 56, height: '38%' }, { left: 56, right: 16, top: '70%', bottom: 26 }],
        tooltip: E.tip({ axisPointer: { type: 'shadow' }, formatter: ps => E.tt(ps[0].name, ps.filter(p => p.value != null).map(p => ({ color: p.color, name: p.seriesName + (p.seriesIndex < types.length ? ', value' : ', count'), value: p.seriesIndex < types.length ? fmt.usd(p.value) : String(p.value) }))) }),
        xAxis: [E.cat(years.map(String), { gridIndex: 0, axisLabel: { show: false } }), E.cat(years.map(String), { gridIndex: 1 })],
        yAxis: [E.val({ gridIndex: 0, axisLabel: { formatter: v => fmt.usd(v), showMinLabel: false }, name: 'Disclosed value', nameTextStyle: { color: C.ink_3, fontSize: 11.5, align: 'left' } }), E.val({ gridIndex: 1, splitNumber: 2, minInterval: 1, name: 'Events', nameTextStyle: { color: C.ink_3, fontSize: 11.5, align: 'left' } })],
        series: [...types.map(t => E.bar(t, val(t), TYPE_COL[t], { stack: 'v', itemStyle: { borderRadius: 0 } })), ...types.map(t => E.bar(t, cnt(t), TYPE_COL[t], { stack: 'c', xAxisIndex: 1, yAxisIndex: 1, itemStyle: { borderRadius: 0 } }))] }));
      const valued = ev.filter(e => isNum(e.valueUsd));
      ctx.sub(`${ev.length} deals, funding rounds and listings on file; ${valued.length} with a disclosed value totalling ${fmt.usd(CC.sum(valued.map(e => e.valueUsd)))}`);
      rFoot(ctx, 'One very large deal (such as LVMH buying Tiffany) can dominate a year.');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(),
        table: () => ({ cols: [{ t: 'Year', l: 1 }, ...types.map(t => ({ t: t + ' value', f: v => fmt.usd(v) })), ...types.map(t => ({ t: t + ' count' }))], sort: 0, rows: years.map((y, i) => [String(y), ...types.map(t => val(t)[i]), ...types.map(t => cnt(t)[i] || 0)]) }) };
    },
  });

  /* ---------- DLS: deal size distribution ---------- */
  const BUCKETS = [[0, 10e6, 'Under $10m'], [10e6, 50e6, '$10m–50m'], [50e6, 100e6, '$50m–100m'], [100e6, 500e6, '$100m–500m'], [500e6, 1e9, '$500m–1bn'], [1e9, 5e9, '$1bn–5bn'], [5e9, Infinity, '$5bn and over']];
  JXC.define({
    id: 'dealSize', code: 'DLS', title: 'How big the deals are', keys: 'deal size distribution histogram funding round size', w: 5, h: 8, minW: 4, minH: 5,
    render(ctx) {
      const el = h('div.chart.cc-chart');
      ctx.body.append(h('div.bar-ctl', CC.how('Acquisitions, funding rounds and listings with a disclosed value, counted by size band.')), el);
      const ch = JXC.makeChart(el);
      // Only money that changed hands: results, write-downs and court figures are amounts too, but not deal sizes.
      const ev = EV.filter(e => isNum(e.valueUsd) && e.valueUsd > 0 && DEAL_TYPES.includes(e.type));
      const skipped = EV.filter(e => isNum(e.valueUsd) && e.valueUsd > 0 && !DEAL_TYPES.includes(e.type)).length;
      const ser = DEAL_TYPES.filter(t => ev.some(e => e.type === t));
      const cnt = t => BUCKETS.map(b => ev.filter(e => e.type === t && e.valueUsd >= b[0] && e.valueUsd < b[1]).length || null);
      ch.set(E.base({ legend: E.legend({ data: ser }), grid: { top: 34, left: 8, right: 20, bottom: 8, containLabel: true },
        tooltip: E.tip({ axisPointer: { type: 'shadow' }, formatter: ps => E.tt(ps[0].name, ps.filter(p => p.value).map(p => ({ color: p.color, name: p.seriesName, value: p.value + ' events' }))) }),
        xAxis: E.val({ minInterval: 1 }), yAxis: E.cat(BUCKETS.map(b => b[2]), { axisLabel: { interval: 0, color: C.ink_2 } }),
        series: ser.map(t => E.hbar(t, cnt(t), TYPE_COL[t], { stack: 's', itemStyle: { borderRadius: 0, borderColor: C.bg_1, borderWidth: 1 } })) }));
      const med = CC.median(ev.map(e => e.valueUsd));
      ctx.sub(`${ev.length} deals, rounds and listings with a value · middle one ${fmt.usd(med)}`);
      rFoot(ctx, `Small deals are rarely priced in public, so the low bands are under-counted. ${skipped} other dated amounts (results, write-downs, court cases) are not deal sizes and are left out.`);
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => ({ cols: [{ t: 'Date', l: 1 }, { t: 'Type', l: 1 }, { t: 'What happened', l: 1, wrap: 1 }, { t: 'Value, US$', f: v => fmt.usd(v) }], sort: 3, rows: ev.map(e => [e.date, e.type, e.title, e.valueUsd]) }) };
    },
  });

  /* ---------- CLS: closures and bankruptcies ---------- */
  JXC.define({
    id: 'closures', code: 'CLS', title: 'Closures and bankruptcies', keys: 'bankruptcy closure insolvency administration failures timeline', w: 7, h: 8, minW: 4, minH: 6,
    render(ctx) {
      const ev = EV.filter(e => ['Closure', 'Bankruptcy'].includes(e.type)).sort((a, b) => String(b.date).localeCompare(String(a.date)));
      const gone = COS.filter(c => ['bankrupt', 'closed'].includes(c.status));
      const el = h('div.chart', { style: { flex: '0 0 240px', minHeight: '240px' } }), list = h('div.rows', { style: { flex: 'none', borderTop: '1px solid ' + C.line } });
      ctx.body.append(el, list); ctx.body.style.overflowY = 'auto';
      if (!ev.length) { clear(el).append(JXC.empty('No closures on file', '')); return {}; }
      const ch = JXC.makeChart(el);
      const cats = ['Bankruptcy', 'Closure'], t = d => Date.parse(String(d).length === 7 ? d + '-15' : String(d).slice(0, 10));
      ch.set(E.base({ legend: E.legend({ data: cats }), grid: { top: 30, left: 90, right: 20, bottom: 24 },
        tooltip: E.itemTip(x => E.tt(x.data.e.date + ' · ' + x.data.e.type, [{ name: 'Event', value: CC.short(x.data.e.title, 70) }])),
        xAxis: E.time(), yAxis: E.cat(cats, { axisLabel: { color: C.ink_2 } }),
        series: cats.map((k, i) => ({ type: 'scatter', name: k, data: ev.filter(e => e.type === k).map(e => ({ value: [t(e.date), k], e })), symbolSize: 11, itemStyle: { color: i ? C.s4 : C.s8, borderColor: C.bg_1, borderWidth: 1.5, opacity: 0.9 } })) }));
      for (const e of ev) list.append(h('div.row', h('span.tm', { style: { width: '76px' } }, e.date), h('div.bd', h('span.h', e.title), h('div.m', h('span.tag', e.type), (e.ents || []).length ? h('span', e.ents.join(', ')) : null, e.url ? JXC.srcLink(e.src || 'source', e.url) : null))));
      ctx.sub(`${ev.length} dated closures and bankruptcies; ${gone.length} private companies on file are bankrupt or closed`);
      rFoot(ctx, '');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => ({ cols: [{ t: 'Date', l: 1 }, { t: 'Type', l: 1 }, { t: 'What happened', l: 1, wrap: 1 }, { t: 'Source', l: 1 }], sort: 0, rows: ev.map(e => [e.date, e.type, e.title, { v: e.src, el: JXC.srcLink(e.src || 'source', e.url) }]) }) };
    },
  });

  /* ---------- PVM: country by kind matrix ---------- */
  JXC.define({
    id: 'pvtMatrix', code: 'PVM', title: 'Private firms by country', keys: 'private companies country segment matrix map', w: 7, h: 8, minW: 4, minH: 6,
    render(ctx) {
      const el = h('div.chart.cc-chart');
      ctx.body.append(h('div.bar-ctl', h('span.cc-how', 'Number of private companies on file by head-office country and kind of business. Click a cell to list them in the Private companies card.')), el);
      const ch = JXC.makeChart(el);
      const byC = {}; COS.forEach(c => { const k = c.iso || '–'; byC[k] = (byC[k] || 0) + 1; });
      const top = Object.entries(byC).filter(([k]) => k !== '–').sort((a, b) => b[1] - a[1]).slice(0, 12).map(x => x[0]);
      const cOf = c => (top.includes(c.iso) ? c.iso : 'OTH');
      const cols = [...top, ...(COS.some(c => cOf(c) === 'OTH') ? ['OTH'] : [])], rows = kindsPresent();
      const data = []; let mx = 1;
      rows.forEach((k, i) => cols.forEach((cc, j) => { const n = COS.filter(c => kindOf(c) === k && cOf(c) === cc).length; mx = Math.max(mx, n); data.push([j, i, n || null]); }));
      const cname = k => (k === 'OTH' ? 'Other' : JXC.cname(k));
      ch.set(E.base({ grid: { left: 8, right: 14, top: 8, bottom: 50, containLabel: true },
        tooltip: E.itemTip(x => { const list = COS.filter(c => kindOf(c) === rows[x.value[1]] && cOf(c) === cols[x.value[0]]); return E.tt(rows[x.value[1]] + ' · ' + cname(cols[x.value[0]]), [{ name: 'Companies', value: String(list.length) }], list.slice(0, 8).map(c => c.name).join(', ') + (list.length > 8 ? '…' : '')); }),
        xAxis: E.cat(cols.map(cname), { axisLabel: { rotate: 40, interval: 0, color: C.ink_2 } }), yAxis: E.cat(rows, { inverse: true, axisLabel: { interval: 0, color: C.ink_2 } }),
        visualMap: { show: false, min: 1, max: mx, dimension: 2, inRange: { color: [JXC.ramp(C.s1, 0.15), JXC.ramp(C.s1, 1)] } },
        series: [{ type: 'heatmap', data, label: { show: true, color: C.ink_1, fontSize: 11.5, formatter: x => x.value[2] || '' }, itemStyle: { borderColor: C.bg_1, borderWidth: 2, borderRadius: 3 } }] }));
      if (ch.chart) ch.chart.on('click', x => { const list = COS.filter(c => kindOf(c) === rows[x.value[1]] && cOf(c) === cols[x.value[0]]); if (list[0]) { store.set('pvt.filter', { kind: rows[x.value[1]] === 'Other' ? 'all' : rows[x.value[1]], iso: cols[x.value[0]] === 'OTH' ? 'all' : cols[x.value[0]], status: 'all' }); showCo(list[0]); JXC.set({ pvtF: Date.now() }); } });
      ctx.sub(`${COS.length} private companies in ${Object.keys(byC).length} countries; the 12 with most companies shown, the rest as other`);
      rFoot(ctx, 'Darker blue: more companies.');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => ({ cols: [{ t: 'Kind', l: 1 }, ...cols.map(c => ({ t: cname(c) }))], sort: -1, rows: rows.map((k, i) => [k, ...cols.map((_, j) => data.find(d => d[0] === j && d[1] === i)[2] || 0)]) }) };
    },
  });

  /* ---------- PVS: status mix ---------- */
  const STATUS = [['operating', 'Operating', () => C.s1], ['acquired', 'Acquired', () => C.s7], ['for sale', 'For sale', () => C.warn], ['bankrupt', 'Bankrupt', () => C.down_fill], ['closed', 'Closed', () => C.mute]];
  JXC.define({
    id: 'pvtStatus', code: 'PVS', title: 'Operating, sold or gone', keys: 'status operating acquired bankrupt closed for sale mix', w: 5, h: 8, minW: 4, minH: 5,
    render(ctx) {
      const el = h('div.chart.cc-chart');
      ctx.body.append(h('div.bar-ctl', h('span.cc-how', 'Status as stated by the cited source for each private company.')), el);
      const ch = JXC.makeChart(el);
      const rows = kindsPresent();
      ch.set(E.base({ legend: E.legend({ data: STATUS.map(s => s[1]) }), grid: { top: 34, left: 8, right: 20, bottom: 8, containLabel: true },
        tooltip: E.tip({ axisPointer: { type: 'shadow' }, formatter: ps => E.tt(ps[0].name, ps.filter(p => p.value).map(p => ({ color: p.color, name: p.seriesName, value: String(p.value) }))) }),
        xAxis: E.val({ minInterval: 1 }), yAxis: E.cat(rows, { inverse: true, axisLabel: { interval: 0, color: C.ink_2 } }),
        series: STATUS.map(([k, l, col]) => E.hbar(l, rows.map(r => COS.filter(c => kindOf(c) === r && c.status === k).length || null), col(), { stack: 's', itemStyle: { borderRadius: 0, borderColor: C.bg_1, borderWidth: 1 } })) }));
      const n = k => COS.filter(c => c.status === k).length;
      ctx.sub(STATUS.map(([k, l]) => `${l.toLowerCase()} ${n(k)}`).join(' · '));
      rFoot(ctx, '');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => ({ cols: [{ t: 'Company', l: 1 }, { t: 'Kind', l: 1 }, { t: 'Country', l: 1 }, { t: 'Status', l: 1 }], sort: 3, rows: COS.map(c => Object.assign([c.name, kindOf(c), c.iso ? JXC.cname(c.iso) : '–', c.status || '–'], { onclick: () => showCo(c) })) }) };
    },
  });

  /* ---------- PVL: revenue league table ---------- */
  JXC.define({
    id: 'pvtLeague', code: 'PVL', title: 'Largest private companies', keys: 'private revenue league table ranking largest', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      let what = store.get('pvl.what', 'rev');
      const el = h('div.chart.cc-chart'), key = h('div');
      ctx.body.append(h('div.bar-ctl', JXC.seg([['rev', 'Sales'], ['val', 'Valuation']], what, v => { what = v; store.set('pvl.what', v); draw(); ctx.tableChanged(); }, 'Measure'), h('span.cc-how', 'Latest figure on file; periods differ, shown in the tooltip.')), key, el);
      const ch = JXC.makeChart(el);
      let last = null;
      function draw() {
        const k = what === 'rev' ? 'revUsd' : 'valUsd';
        const rows = COS.filter(c => isNum(c[k]) && c[k] > 0).sort((a, b) => b[k] - a[k]);
        const shown = rows.slice(0, 15);
        CC.fitBars(el, shown.length, ch);
        clear(key).append(kindKey([...new Set(shown.map(kindOf))]));
        ch.set(CC.hbar(shown.map(c => ({ name: c.name, value: c[k], color: kindColor(kindOf(c)), e: null, extra: [{ name: 'Period', value: what === 'rev' ? (c.revPeriod || '–') : (c.valDate || '–') }, { name: 'Kind', value: kindOf(c) }, { name: 'Status', value: c.status || '–' }] })), { fmt: v => fmt.usd(v), label: what === 'rev' ? 'Sales, US$' : 'Valuation, US$', labelMax: 26 }), true);
        ctx.sub(`${rows.length} private companies with a published ${what === 'rev' ? 'sales figure' : 'valuation'}${rows.length > 15 ? ', top 15 (all in the table)' : ''}`);
        last = { cols: [{ t: 'Company', l: 1 }, { t: 'Kind', l: 1 }, { t: what === 'rev' ? 'Sales, US$' : 'Valuation, US$', f: v => fmt.usd(v) }, { t: 'Period', l: 1 }, { t: 'Source', l: 1 }], sort: 2, rows: rows.map(c => Object.assign([c.name, kindOf(c), c[k], what === 'rev' ? c.revPeriod : c.valDate, { v: 1, el: JXC.srcLink('source', what === 'rev' ? c.revUrl : c.valUrl) }], { onclick: () => showCo(c) })) };
      }
      draw();
      if (ch.chart) ch.chart.on('click', x => { const k = what === 'rev' ? 'revUsd' : 'valUsd'; const c = COS.filter(cc => isNum(cc[k]) && cc[k] > 0).sort((a, b) => b[k] - a[k])[x.dataIndex]; if (c) showCo(c); });
      rFoot(ctx, 'Different years and currencies, so read it as scale, not an exact ranking.');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => last };
    },
  });

  /* ---------- ACQ: most active names in deals ---------- */
  JXC.define({
    id: 'dealNames', code: 'ACQ', title: 'Who turns up most in deals', keys: 'acquirers investors most active buyers deal names', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      const el = h('div.chart.cc-chart');
      ctx.body.append(h('div.bar-ctl', h('span.cc-how', 'How many deals, funding rounds and listings on file name each company or investor, as buyer, seller, investor or target.')), el);
      const ch = JXC.makeChart(el);
      const ev = EV.filter(e => DEAL_TYPES.includes(e.type)), cnt = {};
      ev.forEach(e => new Set((e.ents || []).map(x => String(x).trim())).forEach(n => { if (n) (cnt[n] = cnt[n] || []).push(e); }));
      const rows = Object.entries(cnt).filter(([, l]) => l.length >= 2).sort((a, b) => b[1].length - a[1].length || b[1].reduce((s, e) => s + (e.valueUsd || 0), 0) - a[1].reduce((s, e) => s + (e.valueUsd || 0), 0)).slice(0, 20);
      CC.fitBars(el, rows.length, ch);
      if (!rows.length) { clear(el).append(JXC.empty('No name appears in more than one deal yet', '')); return {}; }
      ch.set(CC.hbar(rows.map(([n, l]) => ({ name: n, value: l.length, color: C.s1, extra: [{ name: 'Disclosed value', value: fmt.usd(CC.sum(l.map(e => e.valueUsd))) }, { name: 'Latest', value: l.map(e => e.date).sort().pop() }] })), { fmt: v => fmt.n(v), label: 'Deals on file' }), true);
      ctx.sub(`names in two or more of the ${ev.length} deals on file`);
      rFoot(ctx, 'Counts what has been researched so far, not every deal ever done.');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => ({ cols: [{ t: 'Name', l: 1 }, { t: 'Deals' }, { t: 'Disclosed value', f: v => fmt.usd(v) }, { t: 'Deals named', l: 1, wrap: 1 }], sort: 1, rows: Object.entries(cnt).map(([n, l]) => [n, l.length, CC.sum(l.map(e => e.valueUsd)) || null, l.map(e => e.date + ': ' + e.title).join(' | ')]) }) };
    },
  });

  /* ---------- LGM: lab-grown stance of private companies ---------- */
  const LGDS = [['none', 'None'], ['small', 'Small part'], ['significant', 'Significant'], ['pure-play', 'Lab-grown only'], ['opposed', 'Publicly against'], [null, 'Not known']];
  JXC.define({
    id: 'lgdMix', code: 'LGM', title: 'Private firms and lab-grown', keys: 'lab grown exposure private companies mix stance', w: 5, h: 8, minW: 4, minH: 5,
    render(ctx) {
      const el = h('div.chart.cc-chart');
      ctx.body.append(h('div.bar-ctl', h('span.cc-how', 'Our reading of each company’s own public statements, by kind of business.')), el);
      const ch = JXC.makeChart(el);
      const rows = kindsPresent();
      const col = i => [JXC.ramp(C.s3, 0.1), JXC.ramp(C.s3, 0.4), JXC.ramp(C.s3, 0.7), JXC.ramp(C.s3, 1), C.s2, C.mute][i];
      const val = (r, k) => COS.filter(c => kindOf(c) === r && (k == null ? !c.lgd : c.lgd === k)).length || null;
      ch.set(E.base({ legend: E.legend({ data: LGDS.map(x => x[1]) }), grid: { top: 34, left: 8, right: 20, bottom: 8, containLabel: true },
        tooltip: E.tip({ axisPointer: { type: 'shadow' }, formatter: ps => E.tt(ps[0].name, ps.filter(p => p.value).map(p => ({ color: p.color, name: p.seriesName, value: String(p.value) }))) }),
        xAxis: E.val({ minInterval: 1 }), yAxis: E.cat(rows, { inverse: true, axisLabel: { interval: 0, color: C.ink_2 } }),
        series: LGDS.map(([k, l], i) => E.hbar(l, rows.map(r => val(r, k)), col(i), { stack: 's', itemStyle: { borderRadius: 0, borderColor: C.bg_1, borderWidth: 1 } })) }));
      ctx.sub(`${COS.filter(c => c.lgd === 'pure-play').length} lab-grown-only companies, ${COS.filter(c => c.lgd === 'opposed').length} publicly against, of ${COS.length}`);
      rFoot(ctx, 'Greens from light to dark: none to lab-grown only.');
      return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => ({ cols: [{ t: 'Kind', l: 1 }, ...LGDS.map(x => ({ t: x[1] }))], sort: -1, rows: rows.map(r => [r, ...LGDS.map(([k]) => val(r, k) || 0)]) }) };
    },
  });

  JXC.addWorkspace({ id: 'pvtcap', name: 'Private capital', icon: 'people', filters: [],
    desc: 'Private companies, deal and funding money, closures and who is behind the deals.',
    layout: [['dealsYear', 0, 0, 7, 9], ['dealSize', 7, 0, 5, 9], ['pvtMatrix', 0, 9, 7, 9], ['pvtStatus', 7, 9, 5, 9], ['pvtLeague', 0, 18, 6, 10], ['dealNames', 6, 18, 6, 10], ['closures', 0, 28, 7, 9], ['lgdMix', 7, 28, 5, 9], ['private', 0, 37, 12, 10]] }, 'sources');
})();
