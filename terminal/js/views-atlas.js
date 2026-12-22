/* Industry atlas: the whole industry through different lenses.
   - Where each step happens: a world map of any step, each country's share of every step, country roles side by side.
   - How the trade is built: all of it by value, how concentrated each step is, the trade as a network, the trade over
     time, and who earns the money.
   - The coloured stones, pearls, industrial diamonds and metals around diamonds and jewellery.
   - The firms and people of the trade: Europe's jewellery makers, wholesalers and shops, US establishments and jobs by
     state, Canadian jewellery retail, and researched workforce and cluster figures.
   Every number is read from the data files (UN Comtrade, the Kimberley Process, Eurostat, US QCEW, Statistics Canada and
   the research ledger). Worked-out figures (shares, concentration, value per worker) say on their card how. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, C, E, store } = JXC, T = JXC.tiles, CO = JXC.co, SER = JXC.series, X = JXC.X;
  JXC.extraScreens = JXC.extraScreens || [];
  if (!T || !CO || !SER || !X) return;
  const D = JXC.data || {}, TR = D.trade || {}, WD = TR.wider || { commodities: [], totals: {} }, IND = D.industry || {}, R = D.research || {}, RECS = R.records || [];

  /* ---------- products and families ---------- */
  const FAM = { nat: ['Natural diamonds', C.s2], lgd: ['Lab-grown diamonds', C.s1], jw: ['Jewellery', C.s3], gem: ['Coloured stones and pearls', C.s5], ind: ['Industrial diamonds', C.s7], pm: ['Precious metals', C.s4] };
  const famCol = f => (FAM[f] || [0, C.mute])[1], famName = f => (FAM[f] || [f])[0];
  const BG4 = getComputedStyle(document.documentElement).getPropertyValue('--bg-4').trim() || '#34343A';
  const ALLC = [...(TR.commodities || []), ...(WD.commodities || [])];
  const comOf = code => ALLC.find(c => c.code === code) || null;
  const famOf = code => { const c = comOf(code); return c ? ({ lgd: 'lgd', nat: 'nat', jw: 'jw' }[c.fam] || c.fam) : 'jw'; };
  const totSrc = code => ((TR.totals || {})[code] ? TR.totals : (WD.totals || {}));
  const totOf = (code, y, fl) => (((totSrc(code)[code] || {})[y] || {})[fl]) || null;
  const yearsOf = (code, fl) => Object.keys(totSrc(code)[code] || {}).filter(y => !fl || totOf(code, y, fl)).sort();
  const peakN = (code, fl) => Math.max(0, ...yearsOf(code, fl).map(y => (totOf(code, y, fl) || {}).n || 0));
  // A year is still filling while fewer than four in five of the countries that ever reported this product have reported it.
  const partial = (code, y, fl) => { const t = totOf(code, y, fl); return !t || t.n < peakN(code, fl) * 0.8; };
  const bestYear = (code, fl) => { const ys = yearsOf(code, fl); for (let i = ys.length - 1; i >= 0; i--) if (!partial(code, ys[i], fl)) return ys[i]; return ys[ys.length - 1] || null; };
  const money = v => fmt.usd(v), cts = v => fmt.compact(v) + ' ct', cnt = v => fmt.compact(v);
  const sum = a => a.reduce((s, v) => s + (isNum(v) ? v : 0), 0);
  const SHORTN = { USA: 'US', GBR: 'UK', ARE: 'UAE', COD: 'DR Congo', COG: 'Congo', CAF: 'Central African Rep.', KOR: 'South Korea', PRK: 'North Korea', RUS: 'Russia', TWN: 'Taiwan', VNM: 'Vietnam', IRN: 'Iran', LAO: 'Laos', BOL: 'Bolivia', VEN: 'Venezuela', TZA: 'Tanzania', SYR: 'Syria', MDA: 'Moldova', CZE: 'Czechia', BIH: 'Bosnia', MKD: 'N. Macedonia', DOM: 'Dominican Rep.' };
  const short = iso => SHORTN[iso] || JXC.cname(iso);
  // Line styles for a set of countries: the eight main centres keep their fixed colours; the others get the remaining
  // series colours in turn (solid), so a chart of European countries is not a set of grey lines.
  const palStyles = isos => { const used = new Set(isos.map(i => JXC.countryColor(i)).filter(Boolean)); const free = [C.s4, C.s7, C.s5, C.s8, C.s6, C.s2, C.s1, C.s3].filter(c => !used.has(c)); let k = 0; const out = {}; for (const iso of isos) { const c = JXC.countryColor(iso); out[iso] = c ? { c, d: 'solid' } : k < free.length ? { c: free[k++], d: 'solid' } : { c: C.ink_3, d: [4, 3] }; } return out; };
  const TSRC = () => [h('span', 'Source: '), X.SRC(), JXC.kindTag('official'), h('span', 'Customs values in US dollars as each country reported them (exports FOB, imports CIF).')];

  /* ---------- the steps of the chain, as measures every card can read ---------- */
  const ST = [
    { id: 'mine', label: 'Natural diamonds mined (carats)', short: 'Mined', fam: 'nat', kp: 'kp_production_volume', f: cts },
    { id: 'mineV', label: 'Natural diamonds mined (value)', short: 'Mined value', fam: 'nat', kp: 'kp_production_value', f: money },
    { id: 'natRX', label: 'Natural rough: exports', short: 'Rough exports', fam: 'nat', code: '710231', fl: 'X' },
    { id: 'natRM', label: 'Natural rough: imports', short: 'Rough imports', fam: 'nat', code: '710231', fl: 'M' },
    { id: 'natPX', label: 'Natural polished: exports', short: 'Polished exports', fam: 'nat', code: '710239', fl: 'X' },
    { id: 'natPM', label: 'Natural polished: imports', short: 'Polished imports', fam: 'nat', code: '710239', fl: 'M' },
    { id: 'lgdRX', label: 'Lab-grown rough: exports', short: 'Lab rough exports', fam: 'lgd', code: '710421', fl: 'X' },
    { id: 'lgdRM', label: 'Lab-grown rough: imports', short: 'Lab rough imports', fam: 'lgd', code: '710421', fl: 'M' },
    { id: 'lgdPX', label: 'Lab-grown polished: exports', short: 'Lab polished exports', fam: 'lgd', code: '710491', fl: 'X' },
    { id: 'lgdPM', label: 'Lab-grown polished: imports', short: 'Lab polished imports', fam: 'lgd', code: '710491', fl: 'M' },
    { id: 'gemX', label: 'Coloured stones: exports', short: 'Coloured stone exports', fam: 'gem', code: '7103', fl: 'X' },
    { id: 'pearlX', label: 'Pearls: exports', short: 'Pearl exports', fam: 'gem', code: '7101', fl: 'X' },
    { id: 'jwX', label: 'Fine jewellery: exports', short: 'Jewellery exports', fam: 'jw', code: '7113', fl: 'X' },
    { id: 'jwM', label: 'Fine jewellery: imports', short: 'Jewellery imports', fam: 'jw', code: '7113', fl: 'M' },
    { id: 'fashX', label: 'Fashion jewellery: exports', short: 'Fashion jewellery exports', fam: 'jw', code: '7117', fl: 'X' },
    { id: 'scrapX', label: 'Precious-metal scrap: exports', short: 'Scrap exports', fam: 'pm', code: '7112', fl: 'X' },
    { id: 'goldM', label: 'Gold: imports (bullion included)', short: 'Gold imports', fam: 'pm', code: '7108', fl: 'M' },
  ];
  // Every product of the wider chapter 71, both directions, for the gems and metals screen.
  const WST = (WD.commodities || []).flatMap(c => ['X', 'M'].map(fl => ({ id: 'w' + c.code + fl, label: c.short + ': ' + (fl === 'X' ? 'exports' : 'imports'), short: c.short + (fl === 'X' ? ' exports' : ' imports'), fam: c.fam === 'nat' ? 'nat' : c.fam, code: c.code, fl })));
  const ST_BY = Object.fromEntries([...ST, ...WST].map(s => [s.id, s]));
  const ROLE = ['mine', 'natRX', 'natRM', 'natPX', 'natPM', 'lgdRX', 'lgdPX', 'lgdPM', 'gemX', 'pearlX', 'jwX', 'jwM'];
  const CHAIN = ['mine', 'natRX', 'natRM', 'natPX', 'natPM', 'lgdRX', 'lgdRM', 'lgdPX', 'lgdPM', 'gemX', 'pearlX', 'jwX', 'jwM', 'fashX', 'scrapX', 'goldM'];

  const kpMemo = {};
  const kpRuns = g => kpMemo[g] || (kpMemo[g] = SER.list(g).filter(s => s.iso));
  const readMemo = new Map();
  // One step, one year: every country's figure, the world total and how complete the year is.
  function read(st, want) {
    if (!st) return null;
    const mk = st.id + '|' + (want || ''); if (readMemo.has(mk)) return readMemo.get(mk);
    let out = null;
    if (st.kp) {
      const runs = kpRuns(st.kp), wld = runs.find(s => s.iso === 'WLD'), cs = runs.filter(s => s.iso !== 'WLD');
      const years = [...new Set((wld ? wld.points : cs.flatMap(s => s.points)).map(p => p[0]))].sort();
      const y = years.includes(String(want)) ? String(want) : years[years.length - 1];
      if (y) {
        const rows = cs.map(s => { const p = s.points.find(q => q[0] === y); return p && p[1] > 0 ? [s.iso, p[1]] : null; }).filter(Boolean).sort((a, b) => b[1] - a[1]);
        const wp = wld && wld.points.find(p => p[0] === y), s0 = wld || cs[0] || {};
        out = { year: y, years, rows, total: wp ? wp[1] : sum(rows.map(r => r[1])), n: rows.length, partial: false, src: { name: s0.src || 'Kimberley Process', url: s0.url, kind: 'official' } };
      }
    } else {
      const years = yearsOf(st.code, st.fl);
      if (years.length) {
        const y = years.includes(String(want)) ? String(want) : bestYear(st.code, st.fl), t = totOf(st.code, y, st.fl);
        out = { year: y, years, rows: t.top.filter(r => r[1] > 0).map(r => [r[0], r[1]]), total: t.w, n: t.n, partial: partial(st.code, y, st.fl), src: { name: 'UN Comtrade', url: 'https://comtradeplus.un.org/', kind: 'official' } };
      }
    }
    readMemo.set(mk, out); return out;
  }
  const has = id => { const r = read(ST_BY[id]); return !!(r && r.rows.length); };
  const srcEls = r => [h('span', 'Source: '), JXC.srcLink(r.src.name, r.src.url), JXC.kindTag(r.src.kind)];

  /* ---------- shared picks: cards on one screen follow each other ---------- */
  const HUBS = {};
  function hub(key, def) {
    if (HUBS[key]) return HUBS[key];
    const o = { v: Object.assign({}, def, store.get('at.' + key, {})), subs: new Set() };
    o.set = p => { Object.assign(o.v, p); store.set('at.' + key, o.v); o.subs.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); };
    o.on = fn => { o.subs.add(fn); return () => o.subs.delete(fn); };
    return (HUBS[key] = o);
  }
  const MAIN = hub('main', { m: 'natPX', y: null, iso: 'IND', cmp: ['CHN', 'BEL'] });
  const GEM = hub('gem', { m: 'w7103X', y: null });

  /* ---------- small controls ---------- */
  function measureSelect(list, cur, onPick) {
    const el = h('select.sel', { 'aria-label': 'What to show', onchange: () => onPick(el.value) });
    for (const f of [...new Set(list.map(s => s.fam))]) {
      const g = h('optgroup', { label: famName(f) });
      for (const s of list.filter(x => x.fam === f)) { const op = h('option', { value: s.id }, s.label); if (s.id === cur) op.selected = true; g.append(op); }
      el.append(g);
    }
    return el;
  }
  const yearSelect = (r, onPick) => r && r.years.length > 1 ? JXC.select(r.years.slice().reverse().map(y => [y, y]), r.year, onPick, 'Year') : null;
  const ctlOf = ctx => { const el = h('div.bar-ctl.at-ctl'); ctx.body.insertBefore(el, ctx.body.firstChild); return el; };
  const lab = t => h('span.lab', t);

  /* ---------- the world map ---------- */
  let SHAPE = null;
  function ensureMap() {
    if (SHAPE) return true;
    const G = D.geo; if (!G || !G.topo || !window.topojson || !window.echarts) return false;
    const byId = {}; for (const [iso, c] of Object.entries(G.countries || {})) if (c.id != null) byId[String(+c.id)] = iso;
    const fc = topojson.feature(G.topo, G.topo.objects.countries);
    // A ring that crosses the date line (Russia's far east, Fiji) would be drawn as a band across the whole map:
    // its western points are moved past 180 degrees east instead.
    const fixRing = ring => (ring.some(p => p[0] > 150) && ring.some(p => p[0] < -150)) ? ring.map(p => [p[0] < 0 ? p[0] + 360 : p[0], p[1]]) : ring;
    const fixGeom = g => !g ? g : g.type === 'Polygon' ? { type: g.type, coordinates: g.coordinates.map(fixRing) } : g.type === 'MultiPolygon' ? { type: g.type, coordinates: g.coordinates.map(poly => poly.map(fixRing)) } : g;
    const feats = fc.features.filter(f => f.id != null && byId[String(+f.id)] && byId[String(+f.id)] !== 'ATA').map(f => ({ type: 'Feature', geometry: fixGeom(f.geometry), properties: { name: byId[String(+f.id)] } }));
    echarts.registerMap('cc-world', { type: 'FeatureCollection', features: feats });
    SHAPE = new Set(feats.map(f => f.properties.name)); return true;
  }
  // Countries are shaded on a log scale (the biggest are a hundred times the smallest); places with no outline at this
  // scale (Hong Kong, Singapore, Macao) are drawn as dots so the hubs are never lost.
  function mapOpt(rows, o) {
    const pos = rows.filter(r => r[1] > 0), max = Math.max(...pos.map(r => r[1]));
    const lv = v => Math.log10(v), lo = Math.min(...pos.map(r => lv(r[1]))), hi = Math.max(...pos.map(r => lv(r[1])));
    const shaped = pos.filter(r => SHAPE.has(r[0])), dots = pos.filter(r => !SHAPE.has(r[0]) && JXC.cpos(r[0]));
    const f = o.f, tip = (iso, raw) => E.tt(JXC.cname(iso), [{ color: o.col, name: o.label, value: f(raw) }, o.total > 0 ? { name: 'Share of the total', value: fmt.share(raw / o.total * 100) } : null, o.rank ? { name: 'Rank', value: '#' + (pos.findIndex(r => r[0] === iso) + 1) + ' of ' + pos.length } : null]);
    return {
      backgroundColor: 'transparent', animationDuration: 300,
      tooltip: E.itemTip(p => { const iso = (p.data && p.data.iso) || p.name; const raw = p.data && p.data.raw; return raw == null ? E.tt(JXC.cname(iso), [{ name: o.label, value: 'no figure on file' }]) : tip(iso, raw); }),
      visualMap: { type: 'continuous', min: lo, max: hi === lo ? lo + 1 : hi, seriesIndex: 0, show: o.legend !== false, orient: 'horizontal', left: 10, bottom: 4, itemWidth: 9, itemHeight: 110, calculable: false, text: [f(max), f(Math.pow(10, lo))], textGap: 6,
        textStyle: { color: C.ink_3, fontSize: 11 }, inRange: { color: [JXC.ramp(o.col, 0.06), JXC.ramp(o.col, 0.55), JXC.ramp(o.col, 1)] } },
      geo: { map: 'cc-world', roam: false, ...(o.bounds ? { boundingCoords: o.bounds } : {}), left: 6, right: 6, top: 6, bottom: o.legend === false ? 6 : 30, aspectScale: 0.82,
        itemStyle: { areaColor: C.bg_2, borderColor: C.bg_0, borderWidth: 0.5 }, emphasis: { itemStyle: { areaColor: JXC.mix(o.col, '#ffffff', 0.35) }, label: { show: false } }, select: { disabled: true }, label: { show: false }, tooltip: { show: true, formatter: p => E.tt(JXC.cname(p.name), [{ name: o.label, value: 'no figure on file' }]) } },
      series: [
        { type: 'map', geoIndex: 0, data: shaped.map(r => ({ name: r[0], value: lv(r[1]), raw: r[1] })) },
        { type: 'scatter', coordinateSystem: 'geo', z: 4, data: dots.map(r => { const p = JXC.cpos(r[0]); return { name: r[0], iso: r[0], value: [p[1], p[0], r[1]], raw: r[1] }; }), symbolSize: d => 5 + 15 * Math.sqrt(d[2] / max), itemStyle: { color: JXC.ramp(o.col, 0.9), borderColor: C.bg_0, borderWidth: 1 } },
      ],
    };
  }
  const onCountryClick = (box, fn) => { if (box.ch.chart) box.ch.chart.on('click', p => { const iso = (p.data && p.data.iso) || p.name; if (iso && JXC.country(iso)) fn(iso); }); };

  function mapCard(id, title, list, H, keys) {
    JXC.define({
      id, code: 'MAP', title, keys: 'world map choropleth where countries ' + (keys || ''), w: 8, h: 8, minW: 4, minH: 5,
      render(ctx) {
        const ctl = ctlOf(ctx), box = X.chartBox(ctx); let cur = null;
        const avail = () => list.filter(s => has(s.id));
        function draw() {
          const ok = avail(), st = ok.find(s => s.id === H.v.m) || ok[0];
          clear(ctl);
          if (!st) { box.empty('Nothing on file yet', 'These trade figures load with the next daily run.'); cur = null; ctx.tableChanged(); return; }
          const r = read(st, H.v.y);
          ctl.append(lab('Show'), measureSelect(ok, st.id, v => H.set({ m: v, y: null })), yearSelect(r, v => H.set({ y: v })));
          if (!ensureMap()) { box.empty('The map could not be drawn', 'The world outlines did not load. Reload the page.'); return; }
          box.show(mapOpt(r.rows, { col: famCol(st.fam), f: st.f || money, label: st.label + ', ' + r.year, total: r.total, rank: true }));
          cur = { st, r };
          ctx.sub(`${st.label} · ${r.year}${r.partial ? ', still filling' : ''} · ${r.n} countries`);
          ctx.foot(...srcEls(r), r.partial ? h('span', 'Not every country has reported this year yet.') : null, h('span', 'Shading is on a log scale. Places with no outline at this scale, such as Hong Kong and Singapore, are dots. Click a country to see its role along the chain.'));
          ctx.tableChanged();
        }
        draw(); const off = H.on(draw);
        onCountryClick(box, iso => MAIN.set({ iso }));
        return { resize: () => box.ch.resize(), destroy: () => { off(); box.ch.dispose(); },
          table: () => cur ? { cols: [{ t: 'Country', l: 1 }, { t: cur.st.label + ', ' + cur.r.year, f: cur.st.f || money }, { t: 'Share of the total, %', f: v => fmt.n(v, 1) }], sort: 1, rows: cur.r.rows.map(r => [JXC.cname(r[0]), r[1], cur.r.total > 0 ? r[1] / cur.r.total * 100 : null]) } : null };
      },
    });
  }
  function rankCard(id, title, list, H) {
    JXC.define({
      id, code: 'RNK', title, keys: 'ranking largest countries share', w: 4, h: 8, minW: 3, minH: 4,
      render(ctx) {
        const box = h('div.scroll'); ctx.body.append(box); let cur = null;
        function draw() {
          const ok = list.filter(s => has(s.id)), st = ok.find(s => s.id === H.v.m) || ok[0]; clear(box);
          if (!st) { box.append(JXC.empty('Nothing on file yet', 'These figures load with the next daily run.')); cur = null; return; }
          const r = read(st, H.v.y), f = st.f || money, top = r.rows.slice(0, 18);
          box.append(JXC.bars(top.map(x => ({ name: JXC.cname(x[0]), value: x[1], text: f(x[1]), sub: r.total > 0 ? fmt.share(x[1] / r.total * 100) : '', color: famCol(st.fam), sel: x[0] === MAIN.v.iso, onclick: () => MAIN.set({ iso: x[0] }) }))));
          const t3 = r.total > 0 ? sum(r.rows.slice(0, 3).map(x => x[1])) / r.total * 100 : null;
          cur = { st, r };
          ctx.sub(`${st.short} · ${r.year} · total ${f(r.total)}`);
          ctx.foot(...srcEls(r), isNum(t3) ? h('span', `The largest three hold ${fmt.share(t3)} of the total of the ${r.n} countries that reported.`) : null);
          ctx.tableChanged();
        }
        draw(); const off = H.on(draw), off2 = MAIN.on(draw);
        return { destroy: () => { off(); off2(); }, table: () => cur ? { cols: [{ t: 'Country', l: 1 }, { t: cur.st.label, f: cur.st.f || money }, { t: 'Share, %', f: v => fmt.n(v, 1) }], sort: 1, rows: cur.r.rows.map(x => [JXC.cname(x[0]), x[1], cur.r.total > 0 ? x[1] / cur.r.total * 100 : null]) } : null };
      },
    });
  }
  mapCard('atMap', 'World map: where each step of the trade happens', ST, MAIN, 'mining cutting polished lab-grown jewellery exports imports');
  rankCard('atRank', 'Largest countries at this step', ST, MAIN);

  /* ---------- each country's share of every step ---------- */
  function roles() {
    const cols = ROLE.map(id => ST_BY[id]).map(st => ({ st, r: read(st) })).filter(c => c.r && c.r.rows.length && c.r.total > 0);
    const share = new Map();
    cols.forEach((c, j) => { for (const [iso, v] of c.r.rows) { if (!JXC.country(iso)) continue; const a = share.get(iso) || new Array(cols.length).fill(null); a[j] = v / c.r.total * 100; share.set(iso, a); } });
    const ranked = [...share.entries()].map(([iso, a]) => ({ iso, a, s: sum(a), steps: a.filter(v => v >= 1).length })).sort((x, y) => y.s - x.s);
    return { cols, ranked };
  }
  JXC.define({
    id: 'atRoles', code: 'ROL', title: 'Who does what: each country’s share of every step', keys: 'roles matrix heat map share of world each step mining cutting trading jewellery country', w: 7, h: 9, minW: 4, minH: 5,
    render(ctx) {
      const box = X.chartBox(ctx); let cur = null;
      function draw() {
        const b = roles(), rows = b.ranked.slice(0, 24).reverse();
        if (!rows.length) { box.empty('Nothing on file yet', 'Shares appear once trade and production figures are loaded.'); return; }
        const data = []; rows.forEach((r, y) => r.a.forEach((v, x) => { if (v != null && v >= 0.05) data.push([x, y, Math.round(v * 10) / 10]); }));
        const max = Math.min(50, Math.max(10, ...data.map(d => d[2])));
        box.show(E.base({
          grid: { left: 8, right: 10, top: 6, bottom: 6, containLabel: true },
          tooltip: E.itemTip(p => { const [x, y, v] = p.data, c = b.cols[x]; return E.tt(JXC.cname(rows[y].iso), [{ color: famCol(c.st.fam), name: c.st.label + ', ' + c.r.year, value: fmt.share(v) + ' of the total' }]); }),
          xAxis: { type: 'category', position: 'top', data: b.cols.map(c => c.st.short), axisTick: { show: false }, axisLine: { show: false }, splitLine: { show: false }, axisLabel: { ...E.lab, fontSize: 11, interval: 0, rotate: 40, color: (v, i) => famCol(b.cols[i] ? b.cols[i].st.fam : 'jw') } },
          yAxis: { type: 'category', data: rows.map(r => short(r.iso)), axisTick: { show: false }, axisLine: { show: false }, axisLabel: { ...E.lab, interval: 0 } },
          visualMap: { show: false, min: 0, max, dimension: 2, inRange: { color: [JXC.mix(C.bg_1, C.gold, 0.1), JXC.mix(C.bg_1, C.gold, 0.5), C.gold] } },
          series: [{ type: 'heatmap', data, itemStyle: { borderColor: C.bg_1, borderWidth: 2, borderRadius: 3 }, emphasis: { itemStyle: { borderColor: C.ink_1, borderWidth: 1 } },
            label: { show: true, fontSize: 10.5, formatter: p => p.data[2] >= 1 ? (p.data[2] >= max * 0.45 ? '{d|' : '{l|') + Math.round(p.data[2]) + '}' : '', rich: { d: { color: C.cc_black, fontWeight: 600, fontSize: 10.5 }, l: { color: C.ink_2, fontSize: 10.5 } } } }],
        }));
        cur = { b, rows };
        ctx.sub(`${b.cols.length} steps · the ${rows.length} countries with the largest shares · per cent of each step's total`);
        ctx.foot(h('span', 'Sources: '), X.SRC(), h('span', ' and the Kimberley Process '), JXC.kindTag('official'), h('span', 'Each cell is the country’s share of what every reporting country exported, imported or mined in the newest full year of that step (years differ by step; hover for it). A blank cell is under 0.05% or not reported. Click a cell to map that step and compare that country.'));
        ctx.tableChanged();
      }
      draw(); const off = MAIN.on(() => {});
      if (box.ch.chart) box.ch.chart.on('click', p => { if (!cur || !p.data) return; const r = cur.rows[p.data[1]], c = cur.b.cols[p.data[0]]; if (r && c) MAIN.set({ iso: r.iso, m: c.st.id, y: null }); });
      return { resize: () => box.ch.resize(), destroy: () => { off(); box.ch.dispose(); },
        table: () => cur ? { cols: [{ t: 'Country', l: 1 }, ...cur.b.cols.map(c => ({ t: c.st.short + ' ' + c.r.year + ', %', f: v => fmt.n(v, 1) })), { t: 'Steps where it holds 1% or more' }], sort: cur.b.cols.length + 1, rows: cur.b.ranked.map(r => [JXC.cname(r.iso), ...r.a, r.steps]) } : null };
    },
  });

  JXC.define({
    id: 'atRadar', code: 'RAD', title: 'Country roles side by side', keys: 'radar compare countries role along the chain share', w: 5, h: 9, minW: 3, minH: 5,
    render(ctx) {
      const ctl = ctlOf(ctx), box = X.chartBox(ctx); let cur = null;
      const picked = () => [MAIN.v.iso, ...(MAIN.v.cmp || [])].filter((x, i, a) => x && JXC.country(x) && a.indexOf(x) === i).slice(0, 3);
      function draw() {
        const b = roles(), list = picked();
        if (!b.cols.length) { box.empty('Nothing on file yet', 'Shares appear once trade and production figures are loaded.'); return; }
        const opts = b.ranked.slice(0, 60).map(r => r.iso).sort((x, y) => JXC.cname(x).localeCompare(JXC.cname(y)));
        clear(ctl);
        [0, 1, 2].forEach(i => ctl.append(JXC.select([['', i ? 'Add a country' : 'Pick a country'], ...opts.map(o => [o, JXC.cname(o)])], list[i] || '', v => {
          const l = picked(); l[i] = v || null; const c = l.filter(Boolean); if (!c.length) return; MAIN.set({ iso: c[0], cmp: c.slice(1) });
        }, 'Country ' + (i + 1))));
        const pal = [C.s4, C.s7, C.s5];
        const sers = list.map((iso, i) => { const r = b.ranked.find(x => x.iso === iso); return { iso, vals: b.cols.map((c, j) => r && r.a[j] != null ? Math.round(r.a[j] * 10) / 10 : 0), color: JXC.countryColor(iso) || pal[i] }; });
        const top = Math.max(10, Math.ceil(Math.max(0, ...sers.flatMap(s => s.vals)) / 10) * 10);
        box.show(E.base({
          legend: E.legend({ data: sers.map(s => JXC.cname(s.iso)) }),
          tooltip: E.itemTip(p => E.tt(p.name, b.cols.map((c, j) => ({ color: famCol(c.st.fam), name: c.st.short, value: fmt.share(p.value[j]) })))),
          radar: { center: ['50%', '57%'], radius: '62%', indicator: b.cols.map(c => ({ name: c.st.short, max: top })), axisName: { color: C.ink_2, fontSize: 11 }, splitNumber: 4, splitLine: { lineStyle: { color: C.line } }, splitArea: { show: false }, axisLine: { lineStyle: { color: C.line } } },
          series: [{ type: 'radar', symbol: 'circle', symbolSize: 4, data: sers.map(s => ({ name: JXC.cname(s.iso), value: s.vals, lineStyle: { color: s.color, width: 2 }, itemStyle: { color: s.color }, areaStyle: { color: JXC.rgba(s.color, 0.12) } })) }],
        }));
        cur = { b, sers };
        ctx.sub(`${sers.map(s => JXC.cname(s.iso)).join(', ')} · share of each step, per cent · outer ring ${top}%`);
        ctx.foot(h('span', 'Each spoke is one step of the chain; the further out, the larger the country’s share of that step. Same figures as the roles grid.'));
        ctx.tableChanged();
      }
      draw(); const off = MAIN.on(draw);
      return { resize: () => box.ch.resize(), destroy: () => { off(); box.ch.dispose(); },
        table: () => cur ? { cols: [{ t: 'Step', l: 1 }, ...cur.sers.map(s => ({ t: JXC.cname(s.iso) + ', %', f: v => fmt.n(v, 1) }))], rows: cur.b.cols.map((c, j) => [c.st.label + ', ' + c.r.year, ...cur.sers.map(s => s.vals[j])]) } : null };
    },
  });

  JXC.define({
    id: 'atRole', code: 'CTY', title: 'One country along the chain', keys: 'country role rank share every step profile', w: 4, h: 9, minW: 3, minH: 4,
    render(ctx) {
      const head = h('div.at-rh'), box = h('div.scroll'); ctx.body.append(head, box); let cur = null;
      function draw() {
        const iso = MAIN.v.iso; clear(head); clear(box);
        const rows = CHAIN.map(id => ST_BY[id]).map(st => ({ st, r: read(st) })).filter(x => x.r && x.r.rows.length).map(x => { const i = x.r.rows.findIndex(r => r[0] === iso); return { ...x, v: i >= 0 ? x.r.rows[i][1] : null, rank: i >= 0 ? i + 1 : null, sh: i >= 0 && x.r.total > 0 ? x.r.rows[i][1] / x.r.total * 100 : null }; });
        const lead = rows.filter(x => x.rank === 1).map(x => x.st.short.toLowerCase());
        head.append(h('b', JXC.cname(iso)), h('span.muted', lead.length ? 'Largest in the world at: ' + lead.join(', ') : 'Its rank and share at every step, newest full year of each'),
          h('button.btn.sm', { type: 'button', onclick: () => JXC.go({ iso }) }, 'Country profile'));
        box.append(JXC.bars(rows.map(x => ({ name: x.st.short, value: x.sh || 0, text: x.sh != null ? fmt.share(x.sh) : 'not reported', sub: x.rank ? '#' + x.rank : '', color: famCol(x.st.fam), title: x.st.label + ', ' + x.r.year + (x.v != null ? ': ' + (x.st.f || money)(x.v) : ''), onclick: () => MAIN.set({ m: x.st.id, y: null }) })), { rank: false }));
        cur = { iso, rows };
        ctx.sub(`${JXC.cname(iso)} · share of each step and its rank among reporting countries`);
        ctx.foot(h('span', 'Sources: '), X.SRC(), h('span', ' and the Kimberley Process '), JXC.kindTag('official'), h('span', 'Pick a country on the map, the grid or a ranking. Click a step to map it.'));
        ctx.tableChanged();
      }
      draw(); const off = MAIN.on(draw);
      return { destroy: off, table: () => cur ? { cols: [{ t: 'Step', l: 1 }, { t: 'Year', l: 1 }, { t: 'Value' }, { t: 'Share of the total, %', f: v => fmt.n(v, 1) }, { t: 'Rank' }], rows: cur.rows.map(x => [x.st.label, x.r.year, { v: x.v, t: x.v != null ? (x.st.f || money)(x.v) : '–' }, x.sh, x.rank]) } : null };
    },
  });

  /* ---------- how the trade is built ---------- */
  const SUNF = { nat: ['710231', '710239', '710210'], lgd: ['710421', '710491'], jw: ['711319', '711311', '7117'], gem: ['7103', '7101', '7116'], ind: ['710221', '710229', '710510'], pm: ['7108', '7106', '7110', '7112'] };
  const sunCodes = metals => Object.entries(SUNF).filter(([f]) => metals || f !== 'pm');
  JXC.define({
    id: 'atSun', code: 'SUN', title: 'The whole trade by value: family, product, largest exporters', keys: 'sunburst whole trade value products families exporters chapter 71', w: 6, h: 9, minW: 4, minH: 5,
    render(ctx) {
      const ctl = ctlOf(ctx), box = X.chartBox(ctx); let cur = null;
      let metals = store.get('at.sun.metals', false), year = store.get('at.sun.y', null);
      function draw() {
        const fams = sunCodes(metals), codes = fams.flatMap(([, cs]) => cs).filter(c => yearsOf(c, 'X').length);
        const ys = [...new Set(codes.flatMap(c => yearsOf(c, 'X')))].filter(y => +y >= 2022).sort();
        const fine = ys.filter(y => ['710239', '710491', '711319'].every(c => totOf(c, y, 'X') && !partial(c, y, 'X')));
        const y = ys.includes(String(year)) ? String(year) : (fine[fine.length - 1] || ys[ys.length - 1]);
        clear(ctl).append(JXC.seg([[false, 'Gems and jewellery'], [true, 'With gold, silver, platinum']], metals, v => { metals = v === 'true' || v === true; store.set('at.sun.metals', metals); draw(); }, 'What to include'), y ? JXC.select(ys.slice().reverse().map(v => [v, v]), y, v => { year = v; store.set('at.sun.y', v); draw(); }, 'Year') : null);
        if (!y) { box.empty('Nothing on file yet', 'World trade totals load with the daily run.'); return; }
        const leaves = [], data = fams.map(([f, cs]) => {
          const col = famCol(f);
          const kids = cs.map(code => { const t = totOf(code, y, 'X'); if (!t || !(t.w > 0)) return null; const c = comOf(code), top = t.top.slice(0, 5), rest = t.w - sum(top.map(r => r[1]));
            const ch = top.map((r, i) => ({ name: short(r[0]), value: r[1], iso: r[0], itemStyle: { color: JXC.mix(col, C.bg_1, 0.15 + i * 0.1) } }));
            if (rest > 0) ch.push({ name: 'Others', value: rest, itemStyle: { color: JXC.mix(col, C.bg_1, 0.72) } });
            leaves.push({ f, code, t, partial: partial(code, y, 'X') });
            return { name: c ? c.short : code, code, itemStyle: { color: JXC.mix(col, C.bg_1, 0.08) }, children: ch }; }).filter(Boolean);
          return kids.length ? { name: famName(f), itemStyle: { color: col }, children: kids } : null; }).filter(Boolean);
        const all = sum(leaves.map(l => l.t.w));
        box.show({ backgroundColor: 'transparent', animationDuration: 300,
          tooltip: E.itemTip(p => { const v = p.value; return E.tt(p.treePathInfo.slice(1).map(x => x.name).join(' · '), [{ color: p.color, name: 'Exports, ' + y, value: money(v) }, { name: 'Share of everything shown', value: fmt.share(v / all * 100) }]); }),
          series: [{ type: 'sunburst', data, radius: ['10%', '95%'], sort: 'desc', nodeClick: 'rootToNode', itemStyle: { borderColor: C.bg_1, borderWidth: 1.5 }, emphasis: { focus: 'ancestor' },
            label: { color: C.ink_1, fontSize: 11, minAngle: 9, overflow: 'truncate' },
            levels: [{}, { r0: '10%', r: '36%', label: { rotate: 'tangential', fontSize: 11.5, fontWeight: 600 } }, { r0: '36%', r: '64%', label: { rotate: 'radial', fontSize: 11 } }, { r0: '64%', r: '95%', label: { rotate: 'radial', fontSize: 10.5, color: C.ink_2 }, itemStyle: { borderWidth: 1 } }] }] });
        cur = { y, leaves, all };
        const pl = leaves.filter(l => l.partial).map(l => (comOf(l.code) || {}).short);
        ctx.sub(`World exports, ${y} · ${money(all)} across ${leaves.length} products`);
        ctx.foot(...TSRC(), pl.length ? h('span', 'Still filling for ' + y + ': ' + pl.join(', ') + '.') : null, h('span', 'Click a ring to zoom in, the centre to come back. A stone or a bar can be exported several times on its way (rough, then polished, then set), so the sum is trade, not the size of the industry.' + (metals ? ' Gold includes bars traded for investment.' : '')));
        ctx.tableChanged();
      }
      draw();
      if (box.ch.chart) box.ch.chart.on('click', p => { if (p.data && p.data.iso) MAIN.set({ iso: p.data.iso }); });
      return { resize: () => box.ch.resize(), destroy: () => box.ch.dispose(),
        table: () => cur ? { cols: [{ t: 'Family', l: 1 }, { t: 'Product', l: 1 }, { t: 'World exports, US$', f: money }, { t: 'Share, %', f: v => fmt.n(v, 1) }, { t: 'Largest exporter', l: 1 }, { t: 'Its share, %', f: v => fmt.n(v, 1) }, { t: 'Countries reporting' }], sort: 2,
          rows: cur.leaves.map(l => [famName(l.f), (comOf(l.code) || {}).label || l.code, l.t.w, l.t.w / cur.all * 100, l.t.top[0] ? JXC.cname(l.t.top[0][0]) : '–', l.t.top[0] ? l.t.top[0][1] / l.t.w * 100 : null, l.t.n]) } : null };
    },
  });

  JXC.define({
    id: 'atConc', code: 'CON', title: 'How concentrated each step is: share held by the largest countries', keys: 'concentration herfindahl hhi top three dominance each step along the chain', w: 6, h: 9, minW: 4, minH: 5,
    render(ctx) {
      const ctl = ctlOf(ctx), box = X.chartBox(ctx); let cur = null, order = store.get('at.conc', 'chain');
      ctl.append(JXC.seg([['chain', 'Along the chain'], ['conc', 'Most concentrated first']], order, v => { order = v; store.set('at.conc', v); draw(); }, 'Order'));
      function draw() {
        let rows = CHAIN.map(id => ST_BY[id]).map(st => ({ st, r: read(st) })).filter(x => x.r && x.r.rows.length >= 3 && x.r.total > 0).map(x => {
          const sh = x.r.rows.map(r => r[1] / x.r.total * 100); return { ...x, sh, s4: sum(sh.slice(3, 10)), rest: Math.max(0, 100 - sum(sh.slice(0, 10))), hhi: sum(sh.map(v => v * v)), top3: sum(sh.slice(0, 3)) }; });
        if (!rows.length) { box.empty('Nothing on file yet', 'Shares appear once trade figures are loaded.'); return; }
        if (order === 'conc') rows.sort((a, b) => b.hhi - a.hhi);
        const ys = rows.map(x => x.st.short).reverse(), rr = rows.slice().reverse();
        // Each bar takes its step's colour; the legend shows the same steps of tone in neutral ink.
        const seg = (name, fn, colFn) => E.hbar(name, rr.map(x => ({ value: Math.round(fn(x) * 10) / 10, itemStyle: { color: colFn(famCol(x.st.fam)) } })), colFn(C.ink_2), { stack: 'c', barMaxWidth: 15, itemStyle: { borderRadius: 0 } });
        const S = [seg('Largest', x => x.sh[0], c => c), seg('Second', x => x.sh[1] || 0, c => JXC.mix(c, C.bg_1, 0.35)), seg('Third', x => x.sh[2] || 0, c => JXC.mix(c, C.bg_1, 0.55)), seg('Next seven', x => x.s4, () => BG4), seg('All others', x => x.rest, () => C.bg_3)];
        S[0].label = { show: true, position: 'insideLeft', color: C.cc_black, fontSize: 10.5, fontWeight: 600, formatter: p => p.value >= 14 ? short(rr[p.dataIndex].r.rows[0][0]) : '' };
        box.show(E.base({ grid: { left: 10, right: 54, top: 30, bottom: 6, containLabel: true }, legend: E.legend({ data: S.map(s => s.name) }),
          tooltip: E.tip({ trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: ps => { const x = rr[ps[0].dataIndex]; return E.tt(x.st.label + ', ' + x.r.year, [...x.r.rows.slice(0, 3).map((r, i) => ({ color: JXC.mix(famCol(x.st.fam), C.bg_1, [0, 0.35, 0.55][i]), name: '#' + (i + 1) + ' ' + JXC.cname(r[0]), value: fmt.share(x.sh[i]) })), { name: 'Next seven', value: fmt.share(x.s4) }, { name: 'All others', value: fmt.share(x.rest) }, { name: 'Concentration (HHI)', value: fmt.n(x.hhi) }]); } }),
          xAxis: E.val({ max: 100, axisLabel: { formatter: v => v + '%' } }), yAxis: E.cat(ys, { axisLabel: { interval: 0, color: (v, i) => famCol(rr[i] ? rr[i].st.fam : 'jw') } }),
          series: [...S, { type: 'scatter', data: rr.map((x, i) => [100, i]), symbolSize: 0, label: { show: true, position: 'right', color: C.ink_3, fontSize: 10.5, formatter: p => fmt.n(rr[p.dataIndex].hhi) }, tooltip: { show: false }, silent: true }] }));
        cur = rows;
        ctx.sub(`${rows.length} steps · share of each step's total held by the largest countries · HHI at the right`);
        ctx.foot(...TSRC(), h('span', 'HHI (Herfindahl-Hirschman index) is the sum of every country’s squared percentage share: 10,000 means one country holds everything, under 1,500 means the step is spread out. Worked out here from the reported figures; it covers only countries that reported.'));
        ctx.tableChanged();
      }
      draw();
      return { resize: () => box.ch.resize(), destroy: () => box.ch.dispose(),
        table: () => cur ? { cols: [{ t: 'Step', l: 1 }, { t: 'Year', l: 1 }, { t: 'Largest', l: 1 }, { t: 'Its share, %', f: v => fmt.n(v, 1) }, { t: 'Largest three, %', f: v => fmt.n(v, 1) }, { t: 'HHI', f: v => fmt.n(v) }, { t: 'Countries reporting' }], rows: cur.map(x => [x.st.label, x.r.year, JXC.cname(x.r.rows[0][0]), x.sh[0], x.top3, x.hhi, x.r.n]) } : null };
    },
  });

  const NET_CODES = () => (TR.commodities || []).filter(c => (TR.flows || {})[c.code] && Object.keys(TR.flows[c.code]).length);
  JXC.define({
    id: 'atNet', code: 'NET', title: 'The trade as a network: who ships to whom', keys: 'network graph corridors countries nodes links flows chord', w: 7, h: 9, minW: 4, minH: 5,
    render(ctx) {
      const ctl = ctlOf(ctx), box = X.chartBox(ctx); let cur = null;
      const st = Object.assign({ code: '710239', y: null, lay: 'circular' }, store.get('at.net', {}));
      function draw() {
        const codes = NET_CODES(); if (!codes.length) { box.empty('Nothing on file yet', 'Trade by partner loads with the daily run.'); return; }
        if (!codes.some(c => c.code === st.code)) st.code = codes[0].code;
        const ys = Object.keys(TR.flows[st.code]).sort(), y = ys.includes(String(st.y)) ? String(st.y) : ys[ys.length - 1];
        clear(ctl).append(JXC.select(codes.map(c => [c.code, c.label]), st.code, v => { st.code = v; st.y = null; store.set('at.net', st); draw(); }, 'Product'),
          JXC.select(ys.slice().reverse().map(v => [v, v]), y, v => { st.y = v; store.set('at.net', st); draw(); }, 'Year'),
          JXC.seg([['circular', 'Ring'], ['force', 'Clusters']], st.lay, v => { st.lay = v; store.set('at.net', st); draw(); }, 'Layout'));
        const flows = (TR.flows[st.code][y] || []).filter(f => f[0] !== f[1]).slice(0, 70);
        if (!flows.length) { box.empty('No corridors on file', 'No partner detail for this product and year.'); return; }
        const node = new Map(); for (const [a, b, v] of flows) { for (const [k, io] of [[a, 'out'], [b, 'in']]) { const n = node.get(k) || { iso: k, in: 0, out: 0 }; n[io] += v; node.set(k, n); } }
        const nodes = [...node.values()].map(n => Object.assign(n, { t: n.in + n.out })).sort((p, q) => q.t - p.t), maxT = nodes[0].t, maxF = Math.max(...flows.map(f => f[2]));
        const colOf = iso => JXC.countryColor(iso) || C.ink_3;
        box.show({ backgroundColor: 'transparent', animationDuration: 400,
          tooltip: E.itemTip(p => p.dataType === 'edge' ? E.tt(JXC.cname(p.data.source) + ' → ' + JXC.cname(p.data.target), [{ color: colOf(p.data.source), name: 'Shipped, ' + y, value: money(p.data.value) }, p.data.mir ? { name: 'From the importer’s report', value: '' } : null]) : E.tt(JXC.cname(p.name), [{ name: 'Sends (in these corridors)', value: money(p.data.out) }, { name: 'Receives', value: money(p.data.in) }])),
          series: [{ type: 'graph', layout: st.lay, circular: { rotateLabel: true }, force: { repulsion: 260, edgeLength: [40, 160], gravity: 0.12 }, roam: st.lay === 'force', draggable: st.lay === 'force',
            data: nodes.map(n => ({ name: n.iso, value: n.t, in: n.in, out: n.out, symbolSize: 6 + 30 * Math.sqrt(n.t / maxT), itemStyle: { color: colOf(n.iso), borderColor: C.bg_1, borderWidth: 1 }, label: { show: nodes.length <= 32 || n.t >= maxT * 0.03, formatter: short(n.iso), color: C.ink_2, fontSize: 11 } })),
            links: flows.map(f => ({ source: f[0], target: f[1], value: f[2], mir: !!f[4], lineStyle: { width: 0.6 + 7 * Math.sqrt(f[2] / maxF), color: colOf(f[0]), opacity: 0.5, curveness: st.lay === 'circular' ? 0.28 : 0.15 } })),
            edgeSymbol: ['none', 'arrow'], edgeSymbolSize: 6, emphasis: { focus: 'adjacency', lineStyle: { opacity: 0.95 } }, blur: { itemStyle: { opacity: 0.15 }, lineStyle: { opacity: 0.05 } } }] });
        cur = { y, flows, nodes };
        ctx.sub(`${(comOf(st.code) || {}).label || st.code} · ${y} · the ${flows.length} largest corridors between ${nodes.length} countries`);
        ctx.foot(...TSRC(), h('span', 'Each line is one country’s shipments to another; its width follows the value, its colour the sender (the eight main centres keep their colours, the rest are grey). Hover a country to see only its corridors.'));
        ctx.tableChanged();
      }
      draw();
      if (box.ch.chart) box.ch.chart.on('click', p => { if (p.dataType === 'node' && JXC.country(p.name)) MAIN.set({ iso: p.name }); });
      return { resize: () => box.ch.resize(), destroy: () => box.ch.dispose(),
        table: () => cur ? { cols: [{ t: 'From', l: 1 }, { t: 'To', l: 1 }, { t: 'Value, US$', f: money }, { t: 'Reported by', l: 1 }], sort: 2, rows: cur.flows.map(f => [JXC.cname(f[0]), JXC.cname(f[1]), f[2], f[4] ? 'importer' : 'exporter']) } : null };
    },
  });

  const TIMEF = { nat: ['710231', '710239', '710210'], lgd: ['710421', '710491'], jw: ['7113'], gem: ['7103', '7101', '7116'], ind: ['710221', '710229', '710510'], pm: ['7108', '7106', '7110', '7112'] };
  JXC.define({
    id: 'atTime', code: 'TIM', title: 'The trade over time: world exports by family', keys: 'over time years stacked families world exports growth', w: 5, h: 9, minW: 3, minH: 5,
    render(ctx) {
      const ctl = ctlOf(ctx), box = X.chartBox(ctx); let cur = null, metals = store.get('at.time.metals', false), mode = store.get('at.time.mode', 'usd');
      function draw() {
        clear(ctl).append(JXC.seg([['usd', 'US$'], ['pct', 'Share']], mode, v => { mode = v; store.set('at.time.mode', v); draw(); }, 'Show'), JXC.seg([[false, 'Without metals'], [true, 'With metals']], metals, v => { metals = v === 'true' || v === true; store.set('at.time.metals', metals); draw(); }, 'Metals'));
        const fams = Object.entries(TIMEF).filter(([f]) => metals || f !== 'pm');
        const ys = [...new Set(fams.flatMap(([, cs]) => cs.flatMap(c => yearsOf(c, 'X'))))].sort();
        if (!ys.length) { box.empty('Nothing on file yet', 'World trade totals load with the daily run.'); return; }
        const val = (cs, y) => { const v = sum(cs.map(c => (totOf(c, y, 'X') || {}).w)); return v > 0 ? v : null; };
        const tot = ys.map(y => sum(fams.map(([, cs]) => val(cs, y))));
        const part = ys.map(y => partial('7113', y, 'X') || partial('710239', y, 'X'));
        const sers = fams.map(([f, cs]) => ({ f, data: ys.map((y, i) => { const v = val(cs, y); return v == null ? null : mode === 'pct' ? Math.round(v / tot[i] * 1000) / 10 : v; }) }));
        box.show(E.base({ legend: E.legend({ data: sers.map(s => famName(s.f)) }), grid: { top: 34, left: 10, right: 12, bottom: 6 },
          tooltip: E.axisTip((v) => mode === 'pct' ? fmt.share(v) : money(v), p => p.axisValue + (part[p.dataIndex] ? ' (still filling)' : '')),
          xAxis: E.cat(ys.map((y, i) => part[i] ? y + '*' : y)), yAxis: E.val({ max: mode === 'pct' ? 100 : null, axisLabel: { formatter: v => mode === 'pct' ? v + '%' : money(v) } }),
          series: sers.map(s => E.bar(famName(s.f), s.data.map((v, i) => ({ value: v, itemStyle: { opacity: part[i] ? 0.45 : 1 } })), famCol(s.f), { stack: 't', barMaxWidth: 34, itemStyle: { borderRadius: 0 } })) }));
        cur = { ys, sers, tot, part };
        ctx.sub(`World exports by family, ${ys[0]} to ${ys[ys.length - 1]} · ${mode === 'pct' ? 'share of the total' : 'US dollars'}`);
        ctx.foot(...TSRC(), h('span', 'Sum of every reporting country’s exports. Lab-grown diamonds have had their own customs codes only since 2022. Years marked * are still filling, as some large exporters report late.'));
        ctx.tableChanged();
      }
      draw();
      return { resize: () => box.ch.resize(), destroy: () => box.ch.dispose(),
        table: () => cur ? { cols: [{ t: 'Year', l: 1 }, ...cur.sers.map(s => ({ t: famName(s.f) + (mode === 'pct' ? ', %' : ', US$'), f: mode === 'pct' ? (v => fmt.n(v, 1)) : money })), { t: 'Still filling', l: 1 }], rows: cur.ys.map((y, i) => [y, ...cur.sers.map(s => s.data[i]), cur.part[i] ? 'yes' : '']) } : null };
    },
  });

  JXC.define({
    id: 'atCos', code: 'WHO', title: 'Who earns the money: every company on file by part and step', keys: 'companies revenue sunburst who earns stage track sales', w: 12, h: 9, minW: 4, minH: 5,
    render(ctx) {
      const ctl = ctlOf(ctx), box = X.chartBox(ctx); let cur = null, lux = store.get('at.cos.lux', false);
      function draw() {
        clear(ctl).append(JXC.seg([[false, 'Leave out luxury groups'], [true, 'Include luxury groups']], lux, v => { lux = v === 'true' || v === true; store.set('at.cos.lux', lux); draw(); }, 'Luxury groups'));
        const cos = CO.all().filter(c => isNum(c.revUsd) && c.revUsd > 0 && !/bankrupt|closed/.test(c.status) && (lux || c.stage !== 'luxury'));
        if (!cos.length) { box.empty('No sales figures on file', 'Company sales appear as accounts and research are read.'); return; }
        const TRK = [['lab', C.s1], ['nat', C.s2], ['jw', C.s3]];
        const data = TRK.map(([t, col]) => {
          const mine = cos.filter(c => c.track === t); if (!mine.length) return null;
          const stages = [...new Set(mine.map(c => c.stageName))];
          return { name: mine[0].trackName, itemStyle: { color: col }, children: stages.map((sn, si) => {
            const list = mine.filter(c => c.stageName === sn).sort((a, b) => b.revUsd - a.revUsd), top = list.slice(0, 12), rest = list.slice(12);
            const kids = top.map((c, i) => ({ name: c.name, value: c.revUsd, co: c.id, itemStyle: { color: JXC.mix(col, C.bg_1, 0.2 + (i % 4) * 0.09) } }));
            if (rest.length) kids.push({ name: rest.length + ' smaller firms', value: sum(rest.map(c => c.revUsd)), itemStyle: { color: JXC.mix(col, C.bg_1, 0.72) } });
            return { name: sn, itemStyle: { color: JXC.mix(col, C.bg_1, 0.1 + si * 0.06) }, children: kids }; }) };
        }).filter(Boolean);
        const all = sum(cos.map(c => c.revUsd));
        box.show({ backgroundColor: 'transparent', animationDuration: 300,
          tooltip: E.itemTip(p => E.tt(p.treePathInfo.slice(1).map(x => x.name).join(' · '), [{ color: p.color, name: 'Sales, newest year on file', value: money(p.value) }, { name: 'Share of all sales shown', value: fmt.share(p.value / all * 100) }])),
          series: [{ type: 'sunburst', data, radius: ['8%', '96%'], sort: 'desc', nodeClick: 'rootToNode', itemStyle: { borderColor: C.bg_1, borderWidth: 1.5 }, emphasis: { focus: 'ancestor' }, label: { color: C.ink_1, fontSize: 11, minAngle: 7, overflow: 'truncate' },
            levels: [{}, { r0: '8%', r: '30%', label: { rotate: 'tangential', fontWeight: 600 } }, { r0: '30%', r: '52%', label: { rotate: 'radial' } }, { r0: '52%', r: '96%', label: { rotate: 'radial', color: C.ink_2, fontSize: 10.5, align: 'right' } }] }] });
        cur = cos.sort((a, b) => b.revUsd - a.revUsd);
        ctx.sub(`${cos.length} companies with sales on file · ${money(all)} in all${lux ? '' : ' · luxury groups left out'}`);
        ctx.foot(h('span', 'Sales are each company’s newest yearly figure on file: listed companies’ last twelve months from Yahoo Finance, private companies from the research ledger, converted to US dollars at the latest rate. A group’s sales include all its businesses, which is why luxury groups are left out by default. Click a firm in the table for its page.'));
        ctx.tableChanged();
      }
      draw();
      if (box.ch.chart) box.ch.chart.on('click', p => { if (p.data && p.data.co) CO.open(p.data.co); });
      return { resize: () => box.ch.resize(), destroy: () => box.ch.dispose(),
        table: () => cur ? { cols: [{ t: 'Company', l: 1 }, { t: 'Deals in', l: 1 }, { t: 'Step', l: 1 }, { t: 'Based in', l: 1 }, { t: 'Sales, US$', f: money }], sort: 4, rows: cur.map(c => Object.assign([c.name, c.trackName, c.stageName, c.iso ? JXC.cname(c.iso) : '–', c.revUsd], { onclick: () => CO.open(c) })) } : null };
    },
  });

  /* ---------- researched runs and figures, for any slice of the ledger ---------- */
  function serCard(id, title, pred, empty) {
    JXC.define({
      id, code: 'SER', title, keys: 'researched series history runs over time ' + title.toLowerCase(), w: 6, h: 7, minW: 3, minH: 4,
      render(ctx) {
        const runs = SER.all().filter(pred);
        if (!runs.length) { ctx.body.append(JXC.empty('Nothing on file yet', empty)); ctx.sub('nothing on file'); return {}; }
        const ctl = ctlOf(ctx), box = X.chartBox(ctx); let cur = null;
        const groups = [...new Map(runs.map(s => [s.group, s.groupName])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
        const st = Object.assign({ g: groups[0][0], picks: {} }, store.get('at.ser.' + id, {})); if (!groups.some(g => g[0] === st.g)) st.g = groups[0][0];
        function draw() {
          const list = runs.filter(s => s.group === st.g).sort((a, b) => Math.abs(b.points[b.points.length - 1][1]) - Math.abs(a.points[a.points.length - 1][1]));
          let picks = (st.picks[st.g] || []).map(i => list.find(s => s.id === i)).filter(Boolean);
          if (!picks.length) { const fq = list[0].freq; picks = list.filter(s => s.freq === fq && s.unit === list[0].unit).slice(0, 6); }
          const unit = picks[0].unit; picks = picks.filter(s => s.unit === unit);
          const chips = h('div.chips.ser-picks');
          if (list.length > 1) for (const s of list) { const on = picks.includes(s); chips.append(h('button', { type: 'button', 'aria-pressed': String(on), title: s.unit !== unit ? 'Measured in ' + s.unit + ': shown on its own' : s.title, onclick: () => { let ids = picks.map(x => x.id); if (s.unit !== unit) ids = [s.id]; else if (on) ids = ids.filter(x => x !== s.id); else if (ids.length < 8) ids.push(s.id); st.picks[st.g] = ids; store.set('at.ser.' + id, st); draw(); } }, list.filter(x => x.entity === s.entity).length === 1 && s.entity ? s.entity : s.title)); }
          clear(ctl).append(JXC.select(groups.map(g => [g[0], `${g[1]} (${runs.filter(s => s.group === g[0]).length})`]), st.g, v => { st.g = v; store.set('at.ser.' + id, st); draw(); }, 'Which set of figures'), chips);
          const xs = [...new Set(picks.flatMap(s => s.points.map(p => p[0])))].sort((a, b) => CO.pkey(a) - CO.pkey(b) || a.localeCompare(b)), f = v => CO.figValue({ value: v, unit });
          const pal = [C.s4, C.s7, C.s5, C.s8, C.s6, C.s1, C.s2, C.s3], one = picks.length === 1, bars = one && xs.length <= 16 && !/^index/.test(unit);
          const name = s => picks.length > 1 && s.entity && picks.filter(x => x.entity === s.entity).length === 1 ? s.entity : s.title;
          box.show(E.base({ legend: picks.length > 1 ? E.legend() : { show: false }, grid: { top: picks.length > 1 ? 34 : 14, left: 10, right: 16, bottom: 6 }, tooltip: E.axisTip(v => f(v)), xAxis: E.cat(xs, { boundaryGap: bars }), yAxis: E.val({ scale: !bars, axisLabel: { formatter: v => f(v) } }),
            series: picks.map((s, i) => { const m = new Map(s.points); const d = xs.map(x => (m.has(x) ? m.get(x) : null)); return bars ? E.bar(name(s), d, pal[i]) : E.line(name(s), d, pal[i], { showSymbol: xs.length <= 24, connectNulls: false }); }) }));
          cur = { xs, picks, f, name };
          ctx.sub(`${picks.length} ${picks.length === 1 ? 'run' : 'runs'} · ${groups.find(g => g[0] === st.g)[1]}`);
          ctx.foot(h('span', 'Sources: '), ...picks.flatMap((s, i) => [i ? h('span', ', ') : null, JXC.srcLink(s.src || s.entity, s.url), JXC.kindTag(s.kind)]), picks.length === 1 && picks[0].note ? h('span', picks[0].note) : null);
          ctx.tableChanged();
        }
        draw();
        return { resize: () => box.ch.resize(), destroy: () => box.ch.dispose(),
          table: () => cur ? { cols: [{ t: 'Period', l: 1 }, ...cur.picks.map(s => ({ t: cur.name(s) + ' (' + s.unit + ')', f: cur.f })), ...(cur.picks.length === 1 ? [{ t: 'Read from', l: 1 }] : [])], rows: cur.xs.map(x => [x, ...cur.picks.map(s => { const p = s.points.find(q => q[0] === x); return p ? p[1] : null; }), ...(cur.picks.length === 1 ? [(u => ({ v: u || '', el: u ? h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, 'source') : null }))(SER.srcFor(cur.picks[0], x))] : [])]) } : null };
      },
    });
  }
  function recCard(id, title, secs, empty) {
    JXC.define({
      id, code: 'RES', title, kind: 'list', keys: 'research figures ledger ' + title.toLowerCase(), w: 6, h: 7, minW: 3, minH: 4,
      render(ctx) {
        const recs = RECS.filter(r => secs.includes(r.sec)).sort((a, b) => String(b.period || '').localeCompare(String(a.period || '')));
        const box = h('div.scroll.recs'); ctx.body.append(box);
        if (!recs.length) { box.append(JXC.empty('Nothing on file yet', empty)); ctx.sub('nothing on file'); return {}; }
        recs.forEach(r => box.append(JXC.recRow(r)));
        const k = {}; recs.forEach(r => { k[r.kind] = (k[r.kind] || 0) + 1; });
        ctx.sub(`${recs.length} figures · ${Object.entries(k).map(([a, n]) => n + ' ' + ({ official: 'official', 'company-reported': 'company', 'analyst-estimate': 'estimate', 'press-report': 'press' }[a] || a)).join(', ')}`);
        ctx.foot(h('span', 'Each figure links to the page it was read on.'));
        return { table: () => ({ cols: [{ t: 'What', l: 1, wrap: 1 }, { t: 'Where', l: 1 }, { t: 'Value', l: 1 }, { t: 'Period', l: 1 }, { t: 'Kind', l: 1 }, { t: 'Source', l: 1 }], rows: recs.map(r => [(r.entity ? r.entity + ': ' : '') + r.metric, [r.city, r.iso && r.iso !== 'WLD' ? JXC.cname(r.iso) : r.iso === 'WLD' ? 'World' : null].filter(Boolean).join(', '), JXC.recValue(r), r.period || '', r.kind, r.src || '']) }) };
      },
    });
  }
  const fromFile = re => s => re.test(s.from || '');
  serCard('atHubSer', 'Trading centres and producer countries: their own runs', s => fromFile(/^u2_/)(s) || /^(hubs_|dmcc_|sde_|antwerp_trade|botswana_diamond|lesotho_|sdt_|canada_diamond|tanzania_)/.test(s.group), 'Runs of numbers published by trading centres and producer countries appear here as they are read.');
  serCard('atDemSer', 'Jewellery houses and consumer markets: yearly runs', s => fromFile(/^u3_/)(s) || /^(luxury_jewellery_sales|china_jewellery_retail|hk_jewellery_retail|cga_china)/.test(s.group), 'Yearly jewellery sales of the big houses and markets appear here as they are read.');
  serCard('atGemSer', 'Gems, pearls and metals: researched runs', s => fromFile(/^u1_/)(s) || /^(platinum_jewellery|gold_jewellery_demand|coloured_gem|sri_lanka_gem|thai_gem|gjepc_coloured_gemstone|gjepc_silver_jewellery)/.test(s.group), 'Runs on coloured stones, pearls and precious metals appear here as they are read.');
  serCard('atPplSer', 'Workforce and clusters: researched runs', s => fromFile(/^u4_/)(s) || /^(jbt_us_business_counts|bis_hallmarking|surat_bourse)/.test(s.group), 'Runs on the industry’s workforce and clusters appear here as they are read.');
  recCard('atGemRecs', 'Gems, pearls and metals: researched figures', ['gems_pearls', 'precious_metals'], 'Figures on coloured stones, pearls and precious metals appear here as they are read.');
  recCard('atPplRecs', 'Workforce and clusters: researched figures', ['workforce', 'clusters'], 'Workforce and cluster figures appear here as they are read.');
  recCard('atHubRecs', 'Trading centres, auctions and producers: researched figures', ['hubs_trade', 'auctions'], 'Figures from trading centres and auction houses appear here as they are read.');
  recCard('atDemRecs', 'Consumer markets and houses: researched figures', ['consumer_markets', 'luxury'], 'Consumer-market and jewellery-house figures appear here as they are read.');

  /* ---------- gems, pearls and metals ---------- */
  const WLIST = WST.length ? WST : [];
  mapCard('atGMap', 'World map: coloured stones, pearls, industrial diamonds and metals', WLIST, GEM, 'coloured gemstones pearls gold silver platinum scrap industrial');
  rankCard('atGRank', 'Largest countries for this product', WLIST, GEM);
  JXC.define({
    id: 'atGTrend', code: 'TRD', title: 'The largest countries year by year', keys: 'trend years top countries coloured stones pearls metals', w: 7, h: 7, minW: 3, minH: 4,
    render(ctx) {
      const box = X.chartBox(ctx); let cur = null;
      function draw() {
        const st = WLIST.find(s => s.id === GEM.v.m && has(s.id)) || WLIST.find(s => has(s.id));
        if (!st) { box.empty('Nothing on file yet', 'These figures load with the next daily run.'); return; }
        const ys = yearsOf(st.code, st.fl), last = read(st);
        const top = last.rows.slice(0, 6).map(r => r[0]);
        const sers = top.map((iso, i) => ({ iso, data: ys.map(y => { const t = totOf(st.code, y, st.fl); const r = t && t.top.find(x => x[0] === iso); return r ? r[1] : null; }) }));
        const part = ys.map(y => partial(st.code, y, st.fl));
        const sty = palStyles(top);
        box.show(E.base({ legend: E.legend({ data: top.map(short) }), grid: { top: 34, left: 10, right: 16, bottom: 6 }, tooltip: E.axisTip(v => money(v), p => p.axisValue + (part[p.dataIndex] ? ' (still filling)' : '')), xAxis: E.cat(ys.map((y, i) => part[i] ? y + '*' : y), { boundaryGap: false }), yAxis: E.val({ axisLabel: { formatter: v => money(v) } }),
          series: sers.map(s => E.line(short(s.iso), s.data, sty[s.iso].c, { showSymbol: true, lineStyle: { type: sty[s.iso].d }, connectNulls: false })) }));
        cur = { st, ys, sers };
        ctx.sub(`${st.label} · the six largest in ${last.year} · US dollars`);
        ctx.foot(...TSRC(), h('span', 'Years marked * are still filling.'));
        ctx.tableChanged();
      }
      draw(); const off = GEM.on(draw);
      return { resize: () => box.ch.resize(), destroy: () => { off(); box.ch.dispose(); },
        table: () => cur ? { cols: [{ t: 'Year', l: 1 }, ...cur.sers.map(s => ({ t: JXC.cname(s.iso) + ', US$', f: money }))], rows: cur.ys.map((y, i) => [y, ...cur.sers.map(s => s.data[i])]) } : null };
    },
  });
  // World totals of the wider products, as figure tiles.
  function worldTile(id, title, codes, color) {
    T.kpi({ id, title, get() {
      const ok = codes.filter(c => yearsOf(c, 'X').length); if (!ok.length) return { sub: 'loads with the next daily run' };
      const y = ok.map(c => bestYear(c, 'X')).sort()[0], ys = [...new Set(ok.flatMap(c => yearsOf(c, 'X')))].sort();
      const v = sum(ok.map(c => (totOf(c, y, 'X') || {}).w)), pv = sum(ok.map(c => (totOf(c, String(+y - 1), 'X') || {}).w));
      return { value: money(v), unit: y, delta: pv > 0 ? (v / pv - 1) * 100 : undefined, vs: pv > 0 ? 'on ' + (+y - 1) + ' (all reporters)' : '', sub: 'world exports · ' + ok.map(c => (comOf(c) || {}).short).join(' + '),
        series: ys.map(yy => [yy, sum(ok.map(c => (totOf(c, yy, 'X') || {}).w)) || null]).filter(p => p[1]), bars: true, f: money, color, xName: 'Year', yName: 'World exports, US$', src: TSRC() };
    } });
  }
  worldTile('atKGem', 'Coloured stones: world exports', ['7103'], C.s5);
  worldTile('atKPearl', 'Pearls: world exports', ['7101'], C.s5);
  worldTile('atKArt', 'Gem and pearl articles: world exports', ['7116'], C.s5);
  worldTile('atKInd', 'Industrial diamonds: world exports', ['710221', '710229', '710510'], C.s7);
  worldTile('atKScrap', 'Precious-metal scrap: world exports', ['7112'], C.s4);
  worldTile('atKGold', 'Gold (bullion included): world exports', ['7108'], C.s4);
  T.kpi({ id: 'atKRoles', title: 'Countries with a role in the trade', get() {
    const b = roles(), n = b.ranked.filter(r => r.steps > 0).length, many = b.ranked.filter(r => r.steps >= 4).length;
    return { value: fmt.n(n), unit: 'countries', sub: `hold 1% or more of at least one of ${b.cols.length} steps · ${many} hold that at four or more`, series: b.ranked.slice(0, 10).map(r => [short(r.iso), r.steps]), bars: true, f: v => fmt.n(v), color: C.gold, xName: 'Country', yName: 'Steps with 1% or more', src: TSRC() };
  } });

  /* ---------- firms and people: Europe ---------- */
  const EUD = IND.eu || null, EUS = hub('eu', { nace: 'C3212', m: 'emp' });
  const NCOL = { C3212: C.s3, C3213: C.s4, G4648: C.s7, G4777: C.s5 };
  const euBy = (nace, m) => ((((EUD || {}).data || {})[nace] || {})[m]) || {};
  const euF = m => (EUD && EUD.measures[m] && EUD.measures[m].unit === 'EUR millions') ? (v => '€' + fmt.compact(v * 1e6)) : (v => fmt.compact(v));
  function euYear(nace, m) { const cnt = {}; for (const [iso, pts] of Object.entries(euBy(nace, m))) if (iso !== 'EU27') for (const p of pts) cnt[p[0]] = (cnt[p[0]] || 0) + 1; const ys = Object.keys(cnt).sort(), top = Math.max(0, ...Object.values(cnt)); for (let i = ys.length - 1; i >= 0; i--) if (cnt[ys[i]] >= top * 0.7) return ys[i]; return ys[ys.length - 1] || null; }
  const euRows = (nace, m, y) => Object.entries(euBy(nace, m)).filter(([iso]) => iso !== 'EU27' && JXC.country(iso)).map(([iso, pts]) => { const p = pts.find(q => q[0] === y); return p ? [iso, p[1]] : null; }).filter(Boolean).sort((a, b) => b[1] - a[1]);
  const euVal = (nace, m, iso, y) => { const p = (euBy(nace, m)[iso] || []).find(q => q[0] === y); return p ? p[1] : null; };
  const EUSRC = () => EUD ? [h('span', 'Source: '), JXC.srcLink(EUD.source, EUD.url), JXC.kindTag('official')] : [];
  function euCtl(ctl) {
    clear(ctl).append(JXC.select(Object.entries(EUD.nace).map(([k, n]) => [k, n.label]), EUS.v.nace, v => EUS.set({ nace: v }), 'Activity'),
      JXC.select(Object.entries(EUD.measures).map(([k, n]) => [k, n.label]), EUS.v.m, v => EUS.set({ m: v }), 'Measure'));
  }
  JXC.define({
    id: 'atEuMap', code: 'EUM', title: 'Europe: jewellery makers, wholesalers and shops by country', keys: 'europe eurostat map enterprises employment turnover jewellery manufacturing retail', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      if (!EUD) { ctx.body.append(JXC.empty('Not loaded yet', 'Eurostat business statistics load with the next daily run.')); return {}; }
      const ctl = ctlOf(ctx), box = X.chartBox(ctx); let cur = null;
      function draw() {
        euCtl(ctl); const { nace, m } = EUS.v, y = euYear(nace, m), rows = y ? euRows(nace, m, y) : [];
        if (!rows.length || !ensureMap()) { box.empty('Nothing on file', 'Eurostat has no figures for this activity and measure.'); cur = null; ctx.tableChanged(); return; }
        const eu = euVal(nace, m, 'EU27', y);
        box.show(mapOpt(rows, { col: NCOL[nace], f: euF(m), label: EUD.measures[m].label + ', ' + y, total: eu, bounds: [[-24, 71], [45, 34]], rank: true }));
        cur = { nace, m, y, rows, eu };
        ctx.sub(`${EUD.nace[nace].label} · ${EUD.measures[m].label.toLowerCase()} · ${y}${isNum(eu) ? ' · EU total ' + euF(m)(eu) : ''}`);
        ctx.foot(...EUSRC(), h('span', EUD.nace[nace].long + '. Shading on a log scale; share is of the EU total.'));
        ctx.tableChanged();
      }
      draw(); const off = EUS.on(draw);
      return { resize: () => box.ch.resize(), destroy: () => { off(); box.ch.dispose(); },
        table: () => cur ? { cols: [{ t: 'Country', l: 1 }, { t: EUD.measures[cur.m].label + ', ' + cur.y, f: euF(cur.m) }, { t: 'Share of EU total, %', f: v => fmt.n(v, 1) }], sort: 1, rows: cur.rows.map(r => [JXC.cname(r[0]), r[1], isNum(cur.eu) && cur.eu > 0 ? r[1] / cur.eu * 100 : null]) } : null };
    },
  });
  JXC.define({
    id: 'atEuTrend', code: 'EUT', title: 'Europe: the largest countries year by year', keys: 'europe trend years jewellery employment enterprises turnover', w: 6, h: 8, minW: 3, minH: 4,
    render(ctx) {
      if (!EUD) { ctx.body.append(JXC.empty('Not loaded yet', 'Eurostat business statistics load with the next daily run.')); return {}; }
      const box = X.chartBox(ctx); let cur = null;
      function draw() {
        const { nace, m } = EUS.v, y = euYear(nace, m), top = (y ? euRows(nace, m, y) : []).slice(0, 7).map(r => r[0]);
        if (!top.length) { box.empty('Nothing on file', 'Eurostat has no figures for this activity and measure.'); return; }
        const ys = EUD.years, f = euF(m), sty = palStyles(top);
        const sers = top.map(iso => { const mm = new Map(euBy(nace, m)[iso] || []); return { iso, data: ys.map(yy => mm.has(yy) ? mm.get(yy) : null) }; });
        box.show(E.base({ legend: E.legend({ data: top.map(short) }), grid: { top: 34, left: 10, right: 16, bottom: 6 }, tooltip: E.axisTip(v => f(v)), xAxis: E.cat(ys, { boundaryGap: false }), yAxis: E.val({ axisLabel: { formatter: v => f(v) } }),
          series: sers.map((s, i) => E.line(short(s.iso), s.data, sty[s.iso].c, { showSymbol: false, lineStyle: { type: sty[s.iso].d }, connectNulls: false, markLine: i === 0 && ys.includes(EUD.breakYear) ? E.merge(E.ref(null, 'new method'), { data: [{ xAxis: EUD.breakYear }] }) : undefined })) }));
        cur = { ys, sers, f };
        ctx.sub(`${EUD.nace[nace].label} · ${EUD.measures[m].label.toLowerCase()} · the seven largest in ${y}`);
        ctx.foot(...EUSRC(), h('span', EUD.note));
        ctx.tableChanged();
      }
      draw(); const off = EUS.on(draw);
      return { resize: () => box.ch.resize(), destroy: () => { off(); box.ch.dispose(); },
        table: () => cur ? { cols: [{ t: 'Year', l: 1 }, ...cur.sers.map(s => ({ t: JXC.cname(s.iso), f: cur.f }))], rows: cur.ys.map((y, i) => [y, ...cur.sers.map(s => s.data[i])]) } : null };
    },
  });
  JXC.define({
    id: 'atEuVal', code: 'EUV', title: 'Europe: value made per worker against size', keys: 'europe productivity turnover per person value added per worker scatter', w: 6, h: 8, minW: 3, minH: 4,
    render(ctx) {
      if (!EUD) { ctx.body.append(JXC.empty('Not loaded yet', 'Eurostat business statistics load with the next daily run.')); return {}; }
      const ctl = ctlOf(ctx), box = X.chartBox(ctx); let cur = null, per = store.get('at.euv', 'va');
      function draw() {
        const nace = EUS.v.nace, y = euYear(nace, 'emp');
        clear(ctl).append(JXC.select(Object.entries(EUD.nace).map(([k, n]) => [k, n.label]), nace, v => EUS.set({ nace: v }), 'Activity'), JXC.seg([['va', 'Value added a worker'], ['tur', 'Turnover a worker']], per, v => { per = v; store.set('at.euv', v); draw(); }, 'Measure'));
        const pts = (y ? euRows(nace, 'emp', y) : []).map(([iso, emp]) => { const v = euVal(nace, per, iso, y), ent = euVal(nace, 'ent', iso, y); return emp >= 50 && isNum(v) ? { iso, emp, pp: v * 1e6 / emp, ent } : null; }).filter(Boolean);
        if (pts.length < 3) { box.empty('Too few countries', 'Not enough countries publish both figures for this activity.'); cur = null; ctx.tableChanged(); return; }
        const maxE = Math.max(...pts.map(p => p.ent || 1)), col = NCOL[nace];
        box.show(E.base({ grid: { top: 16, left: 12, right: 24, bottom: 26, containLabel: true },
          tooltip: E.itemTip(p => { const d = pts[p.dataIndex]; return E.tt(JXC.cname(d.iso), [{ color: col, name: (per === 'va' ? 'Value added' : 'Turnover') + ' a person employed', value: '€' + fmt.compact(d.pp) }, { name: 'Persons employed', value: fmt.n(d.emp) }, { name: 'Enterprises', value: d.ent != null ? fmt.n(d.ent) : '–' }]); }),
          xAxis: E.val({ type: 'log', name: 'Persons employed (log scale)', nameLocation: 'middle', nameGap: 24, nameTextStyle: { color: C.ink_3 }, axisLabel: { formatter: v => fmt.compact(v) } }), yAxis: E.val({ axisLabel: { formatter: v => '€' + fmt.compact(v) } }),
          series: [{ type: 'scatter', data: pts.map(p => [p.emp, Math.round(p.pp)]), symbolSize: (v, p) => 7 + 26 * Math.sqrt((pts[p.dataIndex].ent || 1) / maxE), itemStyle: { color: JXC.rgba(col, 0.75), borderColor: col },
            label: { show: true, position: 'right', color: C.ink_2, fontSize: 10.5, formatter: p => short(pts[p.dataIndex].iso) } }] }));
        cur = { y, pts, nace };
        ctx.sub(`${EUD.nace[nace].label} · ${y} · bubble size: number of enterprises`);
        ctx.foot(...EUSRC(), h('span', 'Worked out here: Eurostat’s ' + (per === 'va' ? 'value added' : 'turnover') + ' divided by persons employed, same year. Countries with under 50 people employed are left out.'));
        ctx.tableChanged();
      }
      draw(); const off = EUS.on(draw);
      return { resize: () => box.ch.resize(), destroy: () => { off(); box.ch.dispose(); },
        table: () => cur ? { cols: [{ t: 'Country', l: 1 }, { t: 'Persons employed', f: v => fmt.n(v) }, { t: (per === 'va' ? 'Value added' : 'Turnover') + ' a person, €', f: v => fmt.n(v) }, { t: 'Enterprises', f: v => fmt.n(v) }], sort: 2, rows: cur.pts.map(p => [JXC.cname(p.iso), p.emp, p.pp, p.ent]) } : null };
    },
  });
  JXC.define({
    id: 'atEuIdx', code: 'EUP', title: 'Europe: how much jewellery factories make, month by month', keys: 'europe production index jewellery manufacturing monthly italy france germany', w: 6, h: 8, minW: 3, minH: 4,
    render(ctx) {
      const P = IND.euProd; if (!P || !P.months) { ctx.body.append(JXC.empty('Not loaded yet', 'The Eurostat production index loads with the next daily run.')); return {}; }
      const ctl = ctlOf(ctx), box = X.chartBox(ctx); let cur = null, avg = store.get('at.euidx', true);
      ctl.append(JXC.seg([[true, '12-month average'], [false, 'Each month']], avg, v => { avg = v === 'true' || v === true; store.set('at.euidx', avg); draw(); }, 'Smoothing'));
      function draw() {
        const isos = Object.keys(P.series).sort((a, b) => (a === 'EU27' ? -1 : b === 'EU27' ? 1 : 0)), sty = palStyles(isos.filter(i => i !== 'EU27'));
        const roll = arr => arr.map((v, i) => { if (i < 11) return null; const w = arr.slice(i - 11, i + 1); return w.every(isNum) ? Math.round(sum(w) / 12 * 10) / 10 : null; });
        const sers = isos.map(iso => ({ iso, data: avg ? roll(P.series[iso]) : P.series[iso], c: iso === 'EU27' ? C.ink_1 : sty[iso].c, d: iso === 'EU27' ? 'solid' : sty[iso].d }));
        const nm = iso => iso === 'EU27' ? 'EU' : short(iso);
        box.show(E.base({ legend: E.legend({ data: isos.map(nm) }), grid: { top: 34, left: 10, right: 16, bottom: 6 }, tooltip: E.axisTip(v => fmt.n(v, 1)), xAxis: E.cat(P.months.map(m => fmt.monthShort(m)), { boundaryGap: false }), yAxis: E.val({ scale: true }),
          series: sers.map((s, i) => E.line(nm(s.iso), s.data, s.c, { lineStyle: { type: s.d, width: s.iso === 'EU27' ? 2.5 : 1.6 }, markLine: i === 0 ? E.ref(100, '2021 = 100') : undefined })) }));
        cur = { sers, nm };
        const L = P.months[P.months.length - 1];
        ctx.sub(`${isos.length - (isos.includes('EU27') ? 1 : 0)} countries and the EU · ${P.unit} · to ${fmt.month(L)}`);
        ctx.foot(h('span', 'Source: '), JXC.srcLink(P.source, P.url), JXC.kindTag('official'), h('span', P.note));
        ctx.tableChanged();
      }
      draw();
      return { resize: () => box.ch.resize(), destroy: () => box.ch.dispose(),
        table: () => cur ? { cols: [{ t: 'Month', l: 1 }, ...cur.sers.map(s => ({ t: cur.nm(s.iso), f: v => fmt.n(v, 1) }))], rows: P.months.map((m, i) => [m, ...cur.sers.map(s => s.data[i])]).reverse() } : null };
    },
  });

  /* ---------- firms and people: United States (tile map of the states) and Canada ---------- */
  const US = IND.us || null, USS = hub('us', { ind: 'retail', f: 1, y: null });
  const TILE = { AK: [0, 0], ME: [10, 0], WI: [5, 1], VT: [9, 1], NH: [10, 1], WA: [0, 2], ID: [1, 2], MT: [2, 2], ND: [3, 2], MN: [4, 2], IL: [5, 2], MI: [6, 2], NY: [8, 2], MA: [9, 2], OR: [0, 3], NV: [1, 3], WY: [2, 3], SD: [3, 3], IA: [4, 3], IN: [5, 3], OH: [6, 3], PA: [7, 3], NJ: [8, 3], CT: [9, 3], RI: [10, 3], CA: [0, 4], UT: [1, 4], CO: [2, 4], NE: [3, 4], MO: [4, 4], KY: [5, 4], WV: [6, 4], VA: [7, 4], MD: [8, 4], DE: [9, 4], AZ: [1, 5], NM: [2, 5], KS: [3, 5], AR: [4, 5], TN: [5, 5], NC: [6, 5], SC: [7, 5], DC: [8, 5], OK: [3, 6], LA: [4, 6], MS: [5, 6], AL: [6, 6], GA: [7, 6], HI: [0, 7], TX: [3, 7], FL: [8, 7] };
  const SNAME = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', PR: 'Puerto Rico' };
  const UF = [['Establishments', v => fmt.n(v)], ['Jobs', v => fmt.n(v)], ['Total wages', money], ['Average pay a year', v => '$' + fmt.n(v)], ['Concentration of jobs', v => fmt.n(v, 2) + '×']];
  const ICOL = { make: C.s3, wholesale: C.s7, retail: C.s5 };
  const USSRC = () => US ? [h('span', 'Source: '), JXC.srcLink(US.source, US.url), JXC.kindTag('official')] : [];
  JXC.define({
    id: 'atUsMap', code: 'USM', title: 'United States: jewellery firms and jobs by state', keys: 'united states states qcew jobs establishments pay jewelry stores manufacturing wholesale tile map', w: 7, h: 8, minW: 4, minH: 5,
    render(ctx) {
      if (!US) { ctx.body.append(JXC.empty('Not loaded yet', 'US labour statistics load with the next daily run.')); return {}; }
      const ctl = ctlOf(ctx), box = X.chartBox(ctx); let cur = null;
      function draw() {
        const ind = US.states[USS.v.ind] ? USS.v.ind : 'retail', ys = Object.keys(US.states[ind] || {}).filter(y => Object.keys(US.states[ind][y]).length).sort(), y = ys.includes(String(USS.v.y)) ? String(USS.v.y) : ys[ys.length - 1], fi = [1, 0, 3, 4].includes(USS.v.f) ? USS.v.f : 1;
        clear(ctl).append(JXC.select(Object.entries(US.industries).map(([k, d]) => [k, d.label]), ind, v => USS.set({ ind: v }), 'Industry'), JXC.seg([[1, 'Jobs'], [0, 'Establishments'], [3, 'Average pay'], [4, 'Concentration']], fi, v => USS.set({ f: +v }), 'Measure'), y ? JXC.select(ys.slice().reverse().map(v => [v, v]), y, v => USS.set({ y: v }), 'Year') : null);
        const st = (US.states[ind] || {})[y] || {}; if (!Object.keys(st).length) { box.empty('Nothing on file', 'No state figures for this industry and year.'); return; }
        const vals = Object.values(st).map(r => r[fi]).filter(v => v > 0), logS = fi <= 2, f = UF[fi][1];
        const tv = v => logS ? Math.log10(v) : v;
        const data = Object.entries(TILE).map(([s, [x, yy]]) => { const r = st[s]; return { value: [x, yy, r && r[fi] > 0 ? tv(r[fi]) : -999], code: s, raw: r ? r[fi] : null }; });
        const lo = Math.min(...vals.map(tv)), hi = Math.max(...vals.map(tv)), col = ICOL[ind];
        box.show({ backgroundColor: 'transparent', animationDuration: 300,
          tooltip: E.itemTip(p => { const d = p.data, r = st[d.code]; return E.tt(SNAME[d.code] || d.code, r ? UF.map((u, i) => ({ color: i === fi ? col : null, name: u[0], value: u[1](r[i]) })) : [{ name: 'Figures', value: 'kept confidential or none' }]); }),
          grid: { left: 4, right: 4, top: 4, bottom: 34 }, xAxis: { type: 'category', data: [...Array(11).keys()], show: false }, yAxis: { type: 'category', data: [...Array(8).keys()], inverse: true, show: false },
          visualMap: { type: 'continuous', min: lo, max: hi === lo ? lo + 1 : hi, dimension: 2, orient: 'horizontal', left: 'center', bottom: 2, itemWidth: 9, itemHeight: 140, calculable: false, text: [f(logS ? Math.pow(10, hi) : hi), f(logS ? Math.pow(10, lo) : lo)], textStyle: { color: C.ink_3, fontSize: 11 }, inRange: { color: [JXC.ramp(col, 0.08), JXC.ramp(col, 0.55), JXC.ramp(col, 1)] }, outOfRange: { color: C.bg_2 } },
          series: [{ type: 'heatmap', data, itemStyle: { borderColor: C.bg_1, borderWidth: 3, borderRadius: 5 }, emphasis: { itemStyle: { borderColor: C.ink_1, borderWidth: 1 } },
            label: { show: true, formatter: p => { const hiS = p.data.raw != null && tv(p.data.raw) >= lo + (hi - lo) * 0.55; return (hiS ? '{d|' : '{l|') + p.data.code + '}'; }, rich: { d: { color: C.cc_black, fontWeight: 600, fontSize: 11 }, l: { color: C.ink_2, fontSize: 11 } } } }] });
        cur = { ind, y, st, fi };
        const nat = (US.national[ind] || []).find(r => r[0] === y);
        ctx.sub(`${US.industries[ind].label} · ${UF[fi][0].toLowerCase()} · ${y}${nat ? ' · US total ' + fmt.n(nat[fi === 0 ? 1 : 2]) + (fi === 0 ? ' establishments' : ' jobs') : ''}`);
        ctx.foot(...USSRC(), h('span', 'Each square is a state, placed roughly where it sits on the map. Grey: the state kept its figure confidential. ' + (fi === 4 ? 'Concentration (location quotient) compares the state’s share of these jobs with its share of all private jobs: above 1 means more concentrated than the country.' : logS ? 'Shading on a log scale.' : '')));
        ctx.tableChanged();
      }
      draw(); const off = USS.on(draw);
      return { resize: () => box.ch.resize(), destroy: () => { off(); box.ch.dispose(); },
        table: () => cur ? { cols: [{ t: 'State', l: 1 }, ...UF.map(u => ({ t: u[0], f: u[1] }))], sort: 2, rows: Object.entries(cur.st).map(([s, r]) => [SNAME[s] || s, ...r]) } : null };
    },
  });
  JXC.define({
    id: 'atUsTrend', code: 'UST', title: 'United States: makers, wholesalers and retailers since 2014', keys: 'united states trend jobs establishments pay jewellery industry years', w: 5, h: 8, minW: 3, minH: 4,
    render(ctx) {
      if (!US) { ctx.body.append(JXC.empty('Not loaded yet', 'US labour statistics load with the next daily run.')); return {}; }
      const ctl = ctlOf(ctx), box = X.chartBox(ctx); let cur = null, fi = store.get('at.ust', 2), ix = store.get('at.ust.ix', false);
      function draw() {
        clear(ctl).append(JXC.seg([[2, 'Jobs'], [1, 'Establishments'], [4, 'Average pay']], fi, v => { fi = +v; store.set('at.ust', fi); draw(); }, 'Measure'), JXC.seg([[false, 'Level'], [true, 'Index']], ix, v => { ix = v === 'true' || v === true; store.set('at.ust.ix', ix); draw(); }, 'Scale'));
        const inds = Object.keys(US.national).filter(k => US.national[k].length), ys = [...new Set(inds.flatMap(k => US.national[k].map(r => r[0])))].sort();
        const sers = inds.map(k => { const mm = new Map(US.national[k].map(r => [r[0], r[fi]])); const raw = ys.map(y => mm.has(y) ? mm.get(y) : null); return { k, data: ix ? X.index(raw) : raw }; });
        const f = ix ? (v => fmt.n(v, 1)) : fi === 4 ? (v => '$' + fmt.n(v)) : (v => fmt.n(v));
        box.show(E.base({ legend: E.legend({ data: inds.map(k => US.industries[k].label) }), grid: { top: 34, left: 10, right: 16, bottom: 6 }, tooltip: E.axisTip(v => f(v)), xAxis: E.cat(ys, { boundaryGap: false }), yAxis: E.val({ scale: true, axisLabel: { formatter: v => ix ? v : fi === 4 ? '$' + fmt.compact(v) : fmt.compact(v) } }),
          series: sers.map(s => E.line(US.industries[s.k].label, s.data, ICOL[s.k], { showSymbol: true, markLine: ix && s.k === inds[0] ? E.ref(100, ys[0] + ' = 100') : undefined })) }));
        cur = { ys, sers, f, inds };
        ctx.sub(`${['Establishments', 'Establishments', 'Jobs', 'Total wages', 'Average pay'][fi]} · whole country · ${ys[0]} to ${ys[ys.length - 1]}${ix ? ' · ' + ys[0] + ' = 100' : ''}`);
        ctx.foot(...USSRC(), h('span', US.note));
        ctx.tableChanged();
      }
      draw();
      return { resize: () => box.ch.resize(), destroy: () => box.ch.dispose(),
        table: () => cur ? { cols: [{ t: 'Year', l: 1 }, ...cur.inds.map(k => ({ t: US.industries[k].label, f: cur.f }))], rows: cur.ys.map((y, i) => [y, ...cur.sers.map(s => s.data[i])]) } : null };
    },
  });
  JXC.define({
    id: 'atCa', code: 'CAN', title: 'Canada: what jewellery, luggage and leather shops sell each month', keys: 'canada retail sales statistics canada jewellery stores monthly', w: 6, h: 7, minW: 3, minH: 4,
    render(ctx) {
      const K = IND.ca; if (!K || !K.nsa) { ctx.body.append(JXC.empty('Not loaded yet', 'Statistics Canada figures load with the next daily run.')); return {}; }
      const box = X.chartBox(ctx);
      const ms = K.nsa.map(p => p[0]), sa = new Map(K.sa || []), nsa = K.nsa.map(p => p[1]), saV = ms.map(m => sa.has(m) ? sa.get(m) : null);
      const f = v => 'C$' + fmt.compact(v), yoy = X.yoy(nsa);
      box.show(E.base({ legend: E.legend(), grid: { top: 34, left: 10, right: 16, bottom: 6 }, tooltip: E.axisTip((v, p) => p.seriesName === 'Change on a year earlier' ? fmt.pct(v) : f(v)), xAxis: E.cat(ms.map(m => fmt.monthShort(m))),
        yAxis: [E.val({ axisLabel: { formatter: f } }), E.val({ position: 'right', splitLine: { show: false }, axisLabel: { formatter: v => v + '%' } })],
        series: [E.bar('As sold (unadjusted)', nsa, JXC.mix(C.s3, C.bg_1, 0.35), { barMaxWidth: 8 }), E.line('Seasonally adjusted', saV, C.s3), E.line('Change on a year earlier', yoy.map(v => isNum(v) ? Math.round(v * 10) / 10 : null), C.ink_3, { yAxisIndex: 1, lineStyle: { type: [4, 3], width: 1.4 } })] }));
      const L = ms.length - 1, t12 = sum(nsa.slice(-12)), p12 = sum(nsa.slice(-24, -12));
      ctx.sub(`${fmt.month(ms[L])}: ${f(nsa[L])}${isNum(yoy[L]) ? ' (' + fmt.pct(yoy[L]) + ' on a year earlier)' : ''} · last 12 months ${f(t12)}${p12 > 0 ? ', ' + fmt.pct((t12 / p12 - 1) * 100) : ''}`);
      ctx.foot(h('span', 'Source: '), JXC.srcLink(K.source, K.url), JXC.kindTag('official'), h('span', K.note));
      return { resize: () => box.ch.resize(), destroy: () => box.ch.dispose(), table: () => ({ cols: [{ t: 'Month', l: 1 }, { t: 'Unadjusted, C$', f }, { t: 'Seasonally adjusted, C$', f }, { t: 'Change on a year earlier, %', f: v => fmt.n(v, 1) }], rows: ms.map((m, i) => [m, nsa[i], saV[i], yoy[i]]).reverse() }) };
    },
  });
  // Figure tiles for the people screen.
  const euLast = (nace, m) => { const r = (euBy(nace, m).EU27 || []); return r.length ? r : null; };
  function euTile(id, title, nace, m) {
    T.kpi({ id, title, get() {
      const r = euLast(nace, m); if (!r) return { sub: EUD ? 'not published for the EU' : 'loads with the next daily run' };
      const L = r[r.length - 1], P = r[r.length - 2], f = euF(m);
      return { value: f(L[1]), unit: L[0], delta: P && P[1] > 0 ? (L[1] / P[1] - 1) * 100 : undefined, vs: P ? 'on ' + P[0] : '', sub: 'European Union · ' + EUD.nace[nace].label.toLowerCase(), series: r.map(p => [p[0], p[1]]), bars: true, f, color: NCOL[nace], xName: 'Year', yName: EUD.measures[m].label, src: EUSRC() };
    } });
  }
  euTile('atKEuMake', 'EU jewellery makers: people employed', 'C3212', 'emp');
  euTile('atKEuShops', 'EU jewellery and watch shops', 'G4777', 'ent');
  function usTile(id, title, ind, fi) {
    T.kpi({ id, title, get() {
      const r = US && US.national[ind]; if (!r || !r.length) return { sub: 'loads with the next daily run' };
      const L = r[r.length - 1], P = r[r.length - 2], f = UF[fi === 2 ? 1 : fi === 1 ? 0 : 3][1];
      return { value: f(L[fi]), unit: L[0], delta: P && P[fi] > 0 ? (L[fi] / P[fi] - 1) * 100 : undefined, vs: P ? 'on ' + P[0] : '', sub: 'United States · ' + US.industries[ind].label.toLowerCase(), series: r.map(p => [p[0], p[fi]]), bars: true, f, color: ICOL[ind], xName: 'Year', yName: title, src: USSRC() };
    } });
  }
  usTile('atKUsShops', 'US jewellery retailers: establishments', 'retail', 1);
  usTile('atKUsJobs', 'US jewellery retailers: jobs', 'retail', 2);
  T.kpi({ id: 'atKCa', title: 'Canada: jewellery, luggage and leather shops', get() {
    const K = IND.ca; if (!K || !K.nsa) return { sub: 'loads with the next daily run' };
    const v = K.nsa.map(p => p[1]), t12 = sum(v.slice(-12)), p12 = sum(v.slice(-24, -12));
    return { value: 'C$' + fmt.compact(t12), unit: 'last 12 months', delta: p12 > 0 ? (t12 / p12 - 1) * 100 : undefined, vs: 'on the 12 months before', sub: 'store sales to ' + fmt.month(K.nsa[K.nsa.length - 1][0]), series: K.nsa.slice(-36).map(p => [p[0], p[1]]), f: x => 'C$' + fmt.compact(x), color: C.s3, xName: 'Month', yName: 'Sales, C$', src: [h('span', 'Source: '), JXC.srcLink(K.source, K.url), JXC.kindTag('official')] };
  } });
  T.kpi({ id: 'atKEuIdx', title: 'EU jewellery production index', get() {
    const P = IND.euProd, s = P && P.series && P.series.EU27; if (!s) return { sub: 'loads with the next daily run' };
    let i = s.length - 1; while (i >= 0 && !isNum(s[i])) i--; if (i < 0) return { sub: 'no reading' };
    const y = i >= 12 && isNum(s[i - 12]) ? (s[i] / s[i - 12] - 1) * 100 : undefined;
    return { value: fmt.n(s[i], 1), unit: fmt.month(P.months[i]), delta: y, vs: isNum(y) ? 'on a year earlier' : '', sub: 'volume made, 2021 = 100', series: P.months.map((m, k) => [m, s[k]]).filter(p => isNum(p[1])).slice(-36), f: v => fmt.n(v, 1), color: C.s3, xName: 'Month', yName: 'Index, 2021 = 100', src: [h('span', 'Source: '), JXC.srcLink(P.source, P.url), JXC.kindTag('official')] };
  } });

  /* ---------- slicers: the filled tiles that pick what the board shows ---------- */
  function hubSlicer(id, title, H, groupsFn, hgt, sub) {
    JXC.define({
      id, code: 'FLT', title, kind: 'slicer', open: false, keys: 'pick filter ' + title.toLowerCase(), w: 2, h: hgt || 6, minW: 2, minH: 2,
      render(ctx) {
        const box = h('div.sl'); ctx.body.append(box);
        function draw() {
          clear(box); ctx.sub(sub ? sub() : '');
          for (const g of groupsFn()) {
            if (g.head) box.append(h('div.sl-h', g.head));
            const grp = h('div.sl-g' + (g.cols ? '.c' + g.cols : '')); box.append(grp);
            for (const [v, text, tip] of g.options) grp.append(h('button', { type: 'button', 'aria-pressed': String(String(g.value) === String(v)), title: tip || text, onclick: () => g.pick(v) }, text));
          }
        }
        draw(); const off = H.on(draw);
        return { destroy: off };
      },
    });
  }
  hubSlicer('atPickStep', 'Step of the trade', MAIN, () => ['nat', 'lgd', 'gem', 'jw', 'pm'].map(f => ({ head: famName(f), value: MAIN.v.m, options: ST.filter(s => s.fam === f && has(s.id)).map(s => [s.id, s.short, s.label]), pick: v => MAIN.set({ m: v, y: null }) })).filter(g => g.options.length), 10, () => 'the map and ranking follow it');
  hubSlicer('atPickGem', 'Product', GEM, () => {
    const cur = ST_BY[GEM.v.m] || WLIST[0] || {}, codes = (WD.commodities || []).filter(c => yearsOf(c.code).length);
    return [{ value: cur.code, options: codes.map(c => [c.code, c.short, c.label + ' (' + c.hs + ')']), pick: v => GEM.set({ m: 'w' + v + (cur.fl || 'X'), y: null }) },
      { head: 'Direction', cols: 2, value: cur.fl, options: [['X', 'Exports'], ['M', 'Imports']], pick: v => GEM.set({ m: 'w' + cur.code + v, y: null }) }];
  }, 10, () => 'the map, ranking and trend follow it');
  hubSlicer('atPickEu', 'Europe', EUS, () => EUD ? [{ head: 'Activity', value: EUS.v.nace, options: Object.entries(EUD.nace).map(([k, n]) => [k, n.label, n.long]), pick: v => EUS.set({ nace: v }) },
    { head: 'Measure', value: EUS.v.m, options: Object.entries(EUD.measures).map(([k, n]) => [k, n.label]), pick: v => EUS.set({ m: v }) }] : [], 8, () => 'the Europe cards follow it');
  hubSlicer('atPickUs', 'United States', USS, () => US ? [{ head: 'Industry', value: USS.v.ind, options: Object.entries(US.industries).map(([k, d]) => [k, ({ make: 'Makers', wholesale: 'Wholesalers', retail: 'Retailers' })[k] || d.label, d.label + ' (' + d.naics + ')']), pick: v => USS.set({ ind: v }) },
    { head: 'Measure', cols: 2, value: USS.v.f, options: [[1, 'Jobs'], [0, 'Firms'], [3, 'Pay'], [4, 'Concentration']], pick: v => USS.set({ f: +v }) }] : [], 8, () => 'the state map follows it');

  /* ---------- the live business statistics as runs, so the Data library, Compare and the series cards use them too ---------- */
  (function addRuns() {
    const all = SER.all(), have = new Set(all.map(s => s.id));
    const add = s => { const pts = s.points.filter(p => isNum(p[1])); if (pts.length < 2 || have.has(s.id)) return; have.add(s.id); all.push(Object.assign({ track: 'jw', stage: null, kind: 'official', from: 'live', note: '', iso: null, entity: '' }, s, { points: pts })); };
    if (EUD) {
      const G = { C3212: ['eu_jewellery_makers', 'Europe: jewellery makers (Eurostat)'], C3213: ['eu_jewellery_makers', 'Europe: jewellery makers (Eurostat)'], G4648: ['eu_jewellery_wholesale', 'Europe: watch and jewellery wholesalers (Eurostat)'], G4777: ['eu_jewellery_shops', 'Europe: watch and jewellery shops (Eurostat)'] };
      const runOf = (n, m, iso) => { const u = EUD.measures[m].unit, k = u === 'EUR millions' ? 1e6 : 1; return (euBy(n, m)[iso] || []).map(p => [p[0], p[1] * k]); };
      for (const n of Object.keys(EUD.nace)) {
        const [g, gn] = G[n] || ['eu_jewellery_makers', 'Europe (Eurostat)'], top = (euRows(n, 'emp', euYear(n, 'emp') || '') || []).slice(0, 6).map(r => r[0]);
        for (const m of Object.keys(EUD.measures)) {
          const unit = EUD.measures[m].unit === 'EUR millions' ? 'EUR' : 'count';
          add({ id: `live:eu:${n}:${m}:EU27`, group: g, groupName: gn, title: `EU ${EUD.nace[n].label.toLowerCase()}: ${EUD.measures[m].label.toLowerCase()}`, entity: 'European Union', unit, freq: 'year', src: EUD.source, url: EUD.url, note: EUD.nace[n].long + '. ' + EUD.note, points: runOf(n, m, 'EU27') });
          if (m === 'emp' || m === 'tur' || m === 'ent') for (const iso of top) add({ id: `live:eu:${n}:${m}:${iso}`, group: g, groupName: gn, title: `${JXC.cname(iso)} ${EUD.nace[n].label.toLowerCase()}: ${EUD.measures[m].label.toLowerCase()}`, entity: JXC.cname(iso), iso, unit, freq: 'year', src: EUD.source, url: EUD.url, note: EUD.nace[n].long + '. ' + EUD.note, points: runOf(n, m, iso) });
        }
      }
    }
    const P = IND.euProd;
    if (P && P.series) for (const [iso, arr] of Object.entries(P.series)) add({ id: 'live:euidx:' + iso, group: 'eu_jewellery_output_index', groupName: 'Europe: how much jewellery factories make (Eurostat index)', title: (iso === 'EU27' ? 'EU' : JXC.cname(iso)) + ': jewellery factories’ output volume', entity: iso === 'EU27' ? 'European Union' : JXC.cname(iso), iso: iso === 'EU27' ? null : iso, unit: 'points (2021 = 100)', freq: 'month', src: P.source, url: P.url, note: P.note, points: P.months.map((m, i) => [m, arr[i]]) });
    if (US) for (const [k, rows] of Object.entries(US.national)) {
      const g = k === 'retail' ? 'us_jewellery_shops_qcew' : 'us_jewellery_' + (k === 'make' ? 'makers' : 'wholesale') + '_qcew', gn = 'United States: ' + US.industries[k].label.toLowerCase() + ' (QCEW)';
      for (const [fi, word, unit] of [[1, 'establishments', 'count'], [2, 'jobs', 'count'], [4, 'average pay a year', 'USD']]) add({ id: `live:us:${k}:${fi}`, group: g, groupName: gn, title: `US ${US.industries[k].label.toLowerCase()}: ${word}`, entity: 'United States', iso: 'USA', unit, freq: 'year', src: US.source, url: US.url, note: US.note, points: rows.map(r => [r[0], r[fi]]) });
    }
    const K = IND.ca;
    if (K && K.nsa) {
      add({ id: 'live:ca:nsa', group: 'canada_jewellery_luggage_shops', groupName: 'Canada: jewellery, luggage and leather goods retailers (Statistics Canada)', title: 'Canada: sales of jewellery, luggage and leather goods retailers', entity: 'Statistics Canada', iso: 'CAN', unit: 'CAD', freq: 'month', stage: 'retail', src: K.source, url: K.url, note: K.note + ' Unadjusted.', points: K.nsa });
      add({ id: 'live:ca:sa', group: 'canada_jewellery_luggage_shops', groupName: 'Canada: jewellery, luggage and leather goods retailers (Statistics Canada)', title: 'Canada: sales of jewellery, luggage and leather goods retailers, seasonally adjusted', entity: 'Statistics Canada', iso: 'CAN', unit: 'CAD', freq: 'month', stage: 'retail', src: K.source, url: K.url, note: K.note + ' Seasonally adjusted.', points: K.sa || [] });
    }
  })();

  /* ---------- section heading for the Home screen, and the screens ---------- */
  JXC.define({ id: 'hdAtlas', code: 'HDG', title: 'Industry atlas', kind: 'head', open: false, keys: '', w: 12, h: 1, minW: 2, minH: 1,
    render(ctx) { ctx.body.append(h('div.hd', h('span.t', 'Industry atlas'), h('span.x', 'The whole industry through different lenses: where each step happens, how the trade is built, gems and metals, and its firms and people.'), h('button.btn.sm', { type: 'button', onclick: () => JXC.grid.open('atlas') }, 'Open the section →'))); return {}; } });

  JXC.extraScreens.push(
    { id: 'atlas', tab: 'Where it happens', name: 'Industry atlas: where each step happens', section: 'atlas',
      desc: 'Every step of the trade on one map, each country’s share of every step, and countries’ roles side by side. Click a country anywhere on the screen to follow it.',
      bands: [[2, ['kKpWorld', 2], ['kNatExp', 2], ['kLgdExp', 2], ['kJewExp', 2], ['atKGem', 2]], [8, ['atMap', 6], ['atRank', 4]], [9, ['atRoles', 6], ['atRadar', 4]], [8, ['atRole', 4], ['atHubSer', 6]], [7, ['atHubRecs', 10]]],
      side: [['atPickStep', 10], ['atKRoles', 2]], opts: { filters: [] } },
    { id: 'atlasBuild', tab: 'How the trade is built', name: 'Industry atlas: how the trade is built', section: 'atlas',
      desc: 'The whole trade by value, how concentrated each step is, the trade as a network of countries, how it has changed year by year, and which companies earn the money.',
      bands: [[9, ['atSun', 6], ['atConc', 6]], [9, ['atNet', 7], ['atTime', 5]], [9, ['atCos', 12]], [7, ['atDemSer', 7], ['atDemRecs', 5]]], opts: { filters: [] } },
    { id: 'atlasGems', tab: 'Gems, pearls and metals', name: 'Industry atlas: gems, pearls and metals', section: 'atlas',
      desc: 'The trade around diamonds and jewellery: coloured gemstones, pearls, industrial diamonds, gold, silver, platinum and the scrap that is recycled.',
      bands: [[2, ['atKGem', 2], ['atKPearl', 2], ['atKArt', 2], ['atKInd', 2], ['atKScrap', 2]], [8, ['atGMap', 6], ['atGRank', 4]], [7, ['atGTrend', 5], ['atGemRecs', 5]], [7, ['atGemSer', 10]]],
      side: [['atKGold', 2], ['atPickGem', 8]], opts: { filters: [] } },
    { id: 'atlasPeople', tab: 'Firms and people', name: 'Industry atlas: firms and people', section: 'atlas',
      desc: 'How many firms make, wholesale and sell jewellery, how many people they employ and what they earn: Europe country by country, the United States state by state, Canada month by month, and researched workforce figures worldwide.',
      bands: [[2, ['atKEuMake', 2], ['atKEuShops', 2], ['atKEuIdx', 2], ['atKUsShops', 2], ['atKUsJobs', 2]], [8, ['atUsMap', 6], ['atUsTrend', 4]], [8, ['atEuMap', 5], ['atEuTrend', 5]], [8, ['atEuVal', 5], ['atEuIdx', 5]], [7, ['atCa', 5], ['atPplSer', 5]], [7, ['atPplRecs', 10]]],
      side: [['atKCa', 2], ['atPickUs', 8], ['atPickEu', 8]], opts: { filters: [] } },
  );
})();
