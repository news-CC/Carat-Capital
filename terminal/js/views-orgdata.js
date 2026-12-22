/* Data boards and money tools: the library of every run of numbers on file, working calculators, what shoppers
   spend country by country, the official numbers producer countries publish, and every price tracker on file.
   Every figure is read from the data files or typed by the reader. Nothing here is estimated or written in. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, C, E, store } = JXC, CO = JXC.co, T = JXC.tiles, OR = JXC.orgs || {}, SER = JXC.series;
  JXC.extraScreens = JXC.extraScreens || [];
  if (!CO || !SER || !T) return;
  const D = JXC.data || {}, M = D.markets || {}, MAC = (D.macro || {}).series || {}, PF = D.profiles || {}, R = D.research || {}, RECS = R.records || [];
  const FX = (M.fx || {}).rates || {}, FXDAY = (M.fx || {}).date || null;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const pk = CO.pkey, mons = p => { const k = pk(p); return Math.floor(k / 100) * 12 + (k % 100); };
  const shape = p => String(p).replace(/\d/g, '9');
  const last = s => s.points[s.points.length - 1];
  const dayY = iso => { const t = String(iso || ''); let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t); if (m) return (+m[3]) + ' ' + MON[+m[2] - 1] + ' ' + m[1]; m = /^(\d{4})-(\d{2})$/.exec(t); return m ? MON[+m[2] - 1] + ' ' + m[1] : (t || 'date not stated'); };
  // A period the way a reader says it: "Nov 2026", "Q3 2026", "Jan to Sep 2024".
  const per = p => { const s = String(p == null ? '' : p); let m;
    if ((m = /^(\d{4})-(\d{2})$/.exec(s))) return MON[+m[2] - 1] + ' ' + m[1];
    if ((m = /^(\d{4})-Q([1-4])$/.exec(s))) return 'Q' + m[2] + ' ' + m[1];
    if ((m = /^(\d{4})-H([12])$/.exec(s))) return 'H' + m[2] + ' ' + m[1];
    if ((m = /^(\d{4})-C(\d+)$/.exec(s))) return 'Cycle ' + m[2] + ', ' + m[1];
    if ((m = /^(\d{4})-9M$/.exec(s))) return 'Jan to Sep ' + m[1];
    return s; };
  // The same period one year earlier, written the way the run writes it.
  const back1 = p => { const s = String(p); let m = /^FY(\d{4})-(\d{2})$/.exec(s); if (m) return 'FY' + (m[1] - 1) + '-' + String((+m[2] + 99) % 100).padStart(2, '0'); m = /^(\d{4})(.*)$/.exec(s); return m ? (m[1] - 1) + m[2] : null; };
  const num = v => { const x = parseFloat(String(v == null ? '' : v).replace(/[,\s]/g, '')); return isFinite(x) ? x : null; };
  const money = (v, d) => isNum(v) ? fmt.n(v, d != null ? d : Math.abs(v) >= 1e6 ? 0 : 2) : '–';
  // A number written into a form field: grouped, at most two decimals. Fields read it back with or without the commas.
  const inF = v => isNum(v) ? v.toLocaleString('en-GB', { maximumFractionDigits: 2 }) : '';

  /* ---------- names for what a run is ---------- */
  const KIND = { official: 'Official', 'company-reported': 'Company', 'analyst-estimate': 'Analyst', 'press-report': 'Press' };
  const FREQ = { year: 'Yearly', quarter: 'Quarterly', month: 'Monthly', half: 'Half-yearly', cycle: 'Each sales cycle' };
  const TRK = { lab: ['Lab-grown', C.s1], nat: ['Natural', C.s2], jw: ['Jewellery', C.s3], both: ['Natural and lab-grown', C.ink_3], all: ['Whole industry', C.ink_3] };
  const CCYN = { USD: 'US dollar', EUR: 'euro', GBP: 'British pound', INR: 'Indian rupee', CNY: 'Chinese yuan', HKD: 'Hong Kong dollar', JPY: 'Japanese yen', CHF: 'Swiss franc', CAD: 'Canadian dollar', AUD: 'Australian dollar', NZD: 'New Zealand dollar', BWP: 'Botswana pula', ZAR: 'South African rand', AED: 'UAE dirham', ILS: 'Israeli shekel', THB: 'Thai baht', RUB: 'Russian rouble', LSL: 'Lesotho loti', SGD: 'Singapore dollar', KRW: 'South Korean won', SEK: 'Swedish krona', NOK: 'Norwegian krone', DKK: 'Danish krone', PLN: 'Polish zloty', CZK: 'Czech koruna', HUF: 'Hungarian forint', RON: 'Romanian leu', TRY: 'Turkish lira', BRL: 'Brazilian real', MXN: 'Mexican peso', IDR: 'Indonesian rupiah', MYR: 'Malaysian ringgit', PHP: 'Philippine peso', VND: 'Vietnamese dong', ISK: 'Icelandic krona', SAR: 'Saudi riyal', QAR: 'Qatari riyal', BHD: 'Bahraini dinar', OMR: 'Omani rial', NAD: 'Namibian dollar', LKR: 'Sri Lankan rupee' };
  const isCcy = u => /^[A-Z]{3}$/.test(u || '');
  const ccyName = c => CCYN[c] ? CCYN[c].charAt(0).toUpperCase() + CCYN[c].slice(1) + ' (' + c + ')' : c;
  const UNIT = { carats: 'Carats', 'USD per carat': 'US$ a carat', percent: 'Per cent', count: 'Count', 'index points': 'Index', index: 'Index', reports: 'Reports issued', marriages: 'Marriages', tonnes: 'Tonnes', ounces: 'Ounces' };
  const unitName = u => UNIT[u] || (isCcy(u) ? ccyName(u) : u || 'Not stated');
  const isRate = s => /^(percent|%)/i.test(s.unit || '');
  const isChange = s => isRate(s) && /change|growth/i.test(s.title || '');
  const val = (v, u) => CO.figValue({ value: v, unit: u });
  const where = s => s.iso && s.iso !== 'WLD' ? JXC.cname(s.iso) : (s.iso === 'WLD' || /^world/i.test(s.entity || '')) ? 'World' : /european union/i.test(s.entity || '') ? 'European Union' : 'Not stated';
  const placeKey = s => s.iso || (/^world/i.test(s.entity || '') ? 'WLD' : /european union/i.test(s.entity || '') ? 'EUU' : 'NA');
  const chEl = (v, rate) => isNum(v) ? JXC.delta(v, 1, rate ? ' pts' : '%') : h('span.muted', '–');
  const ext = (text, url) => url ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', onclick: ev => ev.stopPropagation() }, text) : h('span', text);
  const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, '').split('.').slice(-2).join('.'); } catch (e) { return ''; } };
  const key = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const kindRank = k => ({ official: 0, 'company-reported': 1, 'analyst-estimate': 2, 'press-report': 3 }[k] ?? 4);
  const freqRank = f => ({ month: 0, quarter: 1, cycle: 2, half: 3, year: 4 }[f] ?? 5);

  /* ---------- the step in the chain a run belongs to ---------- */
  const STEPS = [['mine', 'Mining and growing'], ['rough', 'Rough sales and trade'], ['cut', 'Cutting and polished trade'], ['price', 'Prices'], ['jwmake', 'Jewellery making and trade'], ['retail', 'Retail and demand'], ['co', 'Companies']];
  const stepName = k => (STEPS.find(x => x[0] === k) || [0, k])[1];
  function stepOf(s) {
    const g = s.group || '', t = s.title || '', u = s.unit || '';
    // A price is a price per carat, a price index or a run its title calls a price. "Current prices" is a basis, not a
    // price; an output or volume index, exports and value added are not prices, even when IDEX reported them.
    const t2 = t.replace(/\b(current|constant) prices\b/ig, '');
    const priceish = /^USD per carat$|^index/i.test(u) || /\bprices?\b|\brapi\b|average value of|per carat|a carat/i.test(t2) || (/\bidex\b/i.test(t2) && /index|price/i.test(t2));
    const notPrice = /production, average value/i.test(t) || (/output|production|value added|exports?|imports?|volume/i.test(t2) && !/\bprices?\b|per carat|a carat|price index/i.test(t2));
    if (priceish && !notPrice) return 'price';
    // Producer countries' and hubs' own runs added in December 2026.
    if (/namibia_diamond_mining_gdp|drc_diamond_production|zimbabwe_diamond_production/.test(g)) return 'mine';
    if (/namibia_diamond_exports|drc_diamond_exports|angola_diamond_sales/.test(g)) return 'rough';
    if (/israel_diamond_trade|angola_polished_exports/.test(g)) return 'cut';
    if (/^(company_revenue|company_kpi|igi_financials|igi_revenue_mix|sarine|listed_|lgd_grower|luxury_jewellery|coloured_gem_auction)/.test(g) || (/revenue|ebitda|net profit|profit after|capital expenditure|order value|net sales/i.test(t) && !/tenoris/.test(g))) return 'co';
    if (/kp_production|natural_mine|world_production|canada_diamond_production|botswana_diamond_production|tanzania|lgd_production|debeers_country_production|company_production/.test(g) || /production|recovered|carats inspected/i.test(t)) return 'mine';
    if (/dmcc|hubs_|sde_|surat/.test(g)) return 'cut';
    if (/kp_world_trade|kp_rough|gjepc_rough|debeers_cycle|botswana_diamond_trade|lesotho|sdt_trading|company_sales_volume/.test(g) || /\brough\b|\bsights?\b|sales volume/i.test(t)) return 'rough';
    if (/cpd|lgd_exports|antwerp|midstream|igi_volumes|india_cpd|b2b_platform/.test(g) || /polished|lab-grown diamond exports|certification reports|bank credit/i.test(t)) return 'cut';
    if (/jewellery_exports|gemstone|swiss_watch|germany_jewellery|turkey|hallmark|bis_|platinum_jewellery|thai_gem|sri_lanka|gjepc_total|gjepc_fy_trade|^(eu|us)_jewellery_(makers|wholesale)|jewellery_output_index/.test(g) || /jewellery exports|watch exports|hallmark/i.test(t)) return 'jwmake';
    if (/retail|demand|spend|engagement|weddings|holiday|occasion|consumption|jbt_|jsa_|tenoris|store_sales|stone_sizes|cga_/.test(g)) return 'retail';
    return ({ mining: 'mine', growing: 'mine', cutting: 'cut', trading: 'cut', grading: 'cut', technology: 'co', retail: 'retail', luxury: 'retail', association: 'jwmake' })[s.stage] || 'retail';
  }
  const inTrack = (s, t) => !t || t === 'all' || s.track === 'all' || s.track === t || (s.track === 'both' && (t === 'lab' || t === 'nat'));

  /* ---------- who publishes a run ---------- */
  const pubMemo = new Map();
  function pubOf(s) {
    if (pubMemo.has(s.id)) return pubMemo.get(s.id);
    let c = null;
    try {
      // A run named after a place (a country's Kimberley Process line, India's export council figures) belongs to whoever released it.
      const placeLike = !s.entity || s.entity === where(s) || /^(world|india|united states|china|hong kong|antwerp|dubai)$/i.test(s.entity);
      const bySrc = () => { const n = String(s.src || '').split(/[(,;]/)[0].trim(); return n.length > 3 ? (CO.get(n) || (OR.ownerOf && OR.ownerOf({ entity: n })) || null) : null; };
      c = placeLike ? bySrc() : ((OR.ownerOf && OR.ownerOf(s)) || CO.get(s.entity) || bySrc());
    } catch (e) { c = null; }
    pubMemo.set(s.id, c || null); return c || null;
  }
  const pubName = s => { const c = pubOf(s); return c ? c.name.replace(/\s*\((?!.*\().*\)$/, '') : (String(s.src || s.entity || 'Not stated').split(/[;]/)[0]); };
  const pubBtn = s => { const c = pubOf(s); return c ? h('button.tag.gold', { type: 'button', title: 'Open the page of ' + c.name, onclick: ev => { ev.stopPropagation(); CO.open(c); } }, pubName(s)) : h('span', pubName(s)); };

  /* ---------- what a run says: latest, changes, growth per year, high and low ---------- */
  const statMemo = new Map();
  function stats(s) {
    if (statMemo.has(s.id)) return statMemo.get(s.id);
    // The period before is the calendar's: if it is not on file there is no change on the period before, and the gap is named.
    const P = s.points, n = P.length, L = P[n - 1], pk = JXC.cal.prev(L[0]), Pr = pk ? (P.find(p => p[0] === pk) || null) : (P[n - 2] || null), gap = pk && !Pr ? pk : null, F = P[0], rate = isRate(s);
    const ch = (a, b) => !a || !b || shape(a[0]) !== shape(b[0]) ? null : rate ? a[1] - b[1] : (b[1] > 0 && a[1] >= 0 ? (a[1] / b[1] - 1) * 100 : null);
    const yk = back1(L[0]), Y = yk ? P.find(p => p[0] === yk) || null : null;
    const yrs = (mons(L[0]) - mons(F[0])) / 12;
    const cagr = !rate && shape(F[0]) === shape(L[0]) && yrs >= 1 && F[1] > 0 && L[1] > 0 ? (Math.pow(L[1] / F[1], 1 / yrs) - 1) * 100 : null;
    let hi = P[0], lo = P[0]; for (const p of P) { if (p[1] > hi[1]) hi = p; if (p[1] < lo[1]) lo = p; }
    const o = { L, Pr, Y, F, hi, lo, rate, yrs, gap, chPrev: ch(L, Pr), chYear: ch(L, Y), cagr };
    statMemo.set(s.id, o); return o;
  }
  let META = null;
  function metas() {
    if (META) return META;
    const order = STEPS.map(x => x[0]);
    META = SER.all().map(s => ({ s, step: stepOf(s), where: where(s), place: placeKey(s), pub: pubName(s) }))
      .sort((a, b) => order.indexOf(a.step) - order.indexOf(b.step) || String(a.s.groupName).localeCompare(String(b.s.groupName)) || a.s.title.localeCompare(b.s.title));
    return META;
  }
  JXC.odata = { stepOf, stats, pubOf, metas, per };

  /* ---------- charts ---------- */
  const PAL = () => [C.s1, C.s2, C.s3, C.s4, C.s5, C.s6, C.s7, C.s8];
  // Colours for runs that are not one part of the industry, so blue, orange and green keep meaning lab-grown, natural and jewellery.
  const NEU = () => [C.s4, C.s7, C.s5, C.s8, C.s6, C.ink_2];
  function lineOpt(xs, sers, f, o = {}) {
    const bars = !!o.bars;
    return E.base({
      legend: sers.length > 1 ? E.legend() : { show: false }, grid: { top: sers.length > 1 ? 34 : 14, bottom: 6, left: 10, right: 16 },
      tooltip: E.axisTip((v, p) => f(v, p)), xAxis: E.cat(xs.map(per), { boundaryGap: bars }),
      yAxis: E.val({ scale: !bars && !o.zero, min: o.min, max: o.max, axisLabel: { formatter: v => (o.ax || f)(v) } }),
      series: sers.map(x => bars ? E.bar(x.name, x.data, x.color) : E.line(x.name, x.data, x.color, { showSymbol: xs.length <= 24, connectNulls: false })),
    });
  }
  // Every calendar period between the first and last reading is on the axis, so a missing one shows as a gap.
  const runOpt = (s, color, o = {}) => { const xs = JXC.cal.fill(s.points.map(p => p[0])), m = new Map(s.points.map(p => [String(p[0]), p[1]])); return lineOpt(xs, [{ name: o.name || s.title, data: xs.map(x => m.has(x) ? m.get(x) : null), color }], v => val(v, s.unit), { bars: isChange(s) || (xs.length <= 16 && !/^index/.test(s.unit)) }); };
  const trackColor = s => (TRK[s.track] || TRK.all)[1];
  const stat = (k, v, sub) => h('div.od-st', h('div.k', k), h('div.v.num', v), h('div.s', sub || ''));
  function runFacts(s) {
    const x = stats(s), rate = x.rate;
    return h('div.od-stats',
      stat('Latest', val(x.L[1], s.unit), per(x.L[0])),
      stat('Change on the period before', chEl(x.chPrev, rate), x.gap ? per(x.gap) + ' not on file' : x.Pr ? (x.chPrev == null && shape(x.Pr[0]) !== shape(x.L[0]) ? 'periods of different length' : 'on ' + per(x.Pr[0])) : 'no earlier period'),
      stat('Change on a year earlier', chEl(x.chYear, rate), x.Y ? 'on ' + per(x.Y[0]) : 'no reading a year earlier'),
      stat('Growth per year, whole run', isNum(x.cagr) ? fmt.pct(x.cagr) : '–', isNum(x.cagr) ? per(x.F[0]) + ' to ' + per(x.L[0]) : rate ? 'not used for a rate' : 'needs a year or more of positive values'),
      stat('Highest', val(x.hi[1], s.unit), per(x.hi[0])),
      stat('Lowest', val(x.lo[1], s.unit), per(x.lo[0])));
  }
  // A run picker grouped by step in the chain (rates left out where a calculation needs levels).
  function runSelect(list, value, onChange, label) {
    const el = h('select.sel.od-sel', { 'aria-label': label, onchange: () => onChange(el.value) });
    for (const [k, name] of STEPS) {
      const rs = list.filter(m => m.step === k); if (!rs.length) continue;
      const g = h('optgroup', { label: name });
      for (const m of rs) { const o = h('option', { value: m.s.id }, m.s.title + ' (' + per(m.s.points[0][0]) + ' to ' + per(last(m.s)[0]) + ')'); if (m.s.id === value) o.selected = true; g.append(o); }
      el.append(g);
    }
    return el;
  }
  const levelRuns = () => metas().filter(m => !isRate(m.s) && m.s.points.length >= 2);
  const hd = (id, title, text) => JXC.define({ id, code: 'HDG', title, kind: 'head', open: false, keys: '', w: 12, h: 1, minW: 2, minH: 1, render(ctx) { ctx.body.append(h('div.hd', h('span.t', title), text ? h('span.x', text) : null)); return {}; } });

  /* ====================================================================== */
  /* 1. Data library                                                        */
  /* ====================================================================== */
  const bus = { cmp: store.get('od.cmp', []).filter(id => SER.get(id)).slice(0, 4), subs: new Set() };
  const setCmp = ids => { bus.cmp = ids; store.set('od.cmp', ids); bus.subs.forEach(f => { try { f(); } catch (e) { console.error(e); } }); };
  const libSrc = () => [h('span', 'Every run is read from the publisher’s own release, filing or statistics page; each one links to its source.')];

  T.kpi({ id: 'odLibRuns', title: 'Runs of numbers: on file', get() {
    const ms = metas();
    return { value: fmt.n(ms.length), unit: 'runs', sub: `in ${new Set(ms.map(m => m.step)).size} steps of the chain · ${new Set(ms.map(m => m.s.group)).size} sets`, series: STEPS.map(([k, n]) => [n, ms.filter(m => m.step === k).length]).filter(x => x[1]), bars: true, f: v => fmt.n(v), color: C.s4, xName: 'Step in the chain', yName: 'Runs', src: libSrc() };
  } });
  T.kpi({ id: 'odLibReads', title: 'Dated readings: in those runs', get() {
    const ms = metas(), n = ms.reduce((a, m) => a + m.s.points.length, 0), ys = ms.flatMap(m => [pk(m.s.points[0][0]), pk(last(m.s)[0])]).filter(Boolean);
    return { value: fmt.n(n), unit: 'readings', sub: ys.length ? `from ${Math.floor(Math.min(...ys) / 100)} to ${Math.floor(Math.max(...ys) / 100)}` : '', series: Object.keys(KIND).map(k => [KIND[k], ms.filter(m => m.s.kind === k).reduce((a, m) => a + m.s.points.length, 0)]).filter(x => x[1]), bars: true, f: v => fmt.n(v), color: C.s4, xName: 'Kind of source', yName: 'Readings', src: libSrc() };
  } });
  T.kpi({ id: 'odLibPubs', title: 'Publishers: behind the runs', get() {
    const ms = metas(), by = new Map(); ms.forEach(m => { if (!by.has(m.pub)) by.set(m.pub, m.s.kind); });
    return { value: fmt.n(by.size), unit: 'publishers', sub: `${[...by.values()].filter(k => k === 'official').length} official bodies`, series: Object.keys(KIND).map(k => [KIND[k], [...by.values()].filter(x => x === k).length]).filter(x => x[1]), bars: true, f: v => fmt.n(v), color: C.s4, xName: 'Kind of source', yName: 'Publishers', src: libSrc() };
  } });
  T.kpi({ id: 'odLibNew', title: 'Newest reading: on file', get() {
    const m = metas().slice().sort((a, b) => pk(last(b.s)[0]) - pk(last(a.s)[0]) || kindRank(a.s.kind) - kindRank(b.s.kind) || b.s.points.length - a.s.points.length)[0];
    if (!m) return { sub: 'nothing on file' };
    const s = m.s, x = stats(s);
    return { value: val(x.L[1], s.unit), unit: per(x.L[0]), delta: isNum(x.chPrev) ? x.chPrev : undefined, du: x.rate ? ' pts' : '%', vs: x.Pr ? 'on ' + per(x.Pr[0]) : '', sub: s.title, series: s.points.map(p => [per(p[0]), p[1]]), f: v => val(v, s.unit), color: trackColor(s), xName: 'Period', yName: s.title,
      src: [h('span', 'Source: ', JXC.srcLink(s.src || pubName(s), s.url)), JXC.kindTag(s.kind)] };
  } });

  JXC.define({
    id: 'odLib', code: 'LIB', title: 'Data library: every run of numbers, by step in the chain', kind: 'list', keys: 'data library series runs numbers over time search compare dataset', w: 12, h: 12, minW: 4, minH: 6,
    render(ctx) {
      const all = metas();
      if (!all.length) { ctx.body.append(JXC.empty('No runs of numbers on file', 'Runs appear here as the research files are read.')); return {}; }
      const st = Object.assign({ step: 'all', track: 'all', place: 'all', freq: 'all', unit: 'all', kind: 'all' }, store.get('od.lib', {})); st.q = '';
      const save = () => store.set('od.lib', { step: st.step, track: st.track, place: st.place, freq: st.freq, unit: st.unit, kind: st.kind });
      let open = store.get('od.lib.open', null), openCh = null, shown = all;
      const cnt = (f) => { const m = new Map(); all.forEach(x => { const k = f(x); m.set(k, (m.get(k) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1]); };
      const places = cnt(m => m.place), units = cnt(m => m.s.unit || ''), freqs = cnt(m => m.s.freq), kinds = cnt(m => m.s.kind);
      const placeName = k => ({ WLD: 'World', EUU: 'European Union', NA: 'Not stated' }[k] || JXC.cname(k));
      for (const [k, list] of [['place', places], ['unit', units], ['freq', freqs], ['kind', kinds]]) if (st[k] !== 'all' && !list.some(x => x[0] === st[k])) st[k] = 'all';
      const search = h('input.inp', { type: 'search', placeholder: 'Find a run, a publisher or a country', 'aria-label': 'Find a run of numbers', oninput: JXC.debounce(() => { st.q = search.value.trim().toLowerCase(); draw(); }, 140) });
      const steps = h('div.chips.od-steps', { role: 'group', 'aria-label': 'Step in the chain' }), count = h('span.dir-n'), list = h('div.scroll.od-lib');
      const sel = (k, opts, first, label) => JXC.select([['all', first]].concat(opts), st[k], v => { st[k] = v; save(); draw(); }, label);
      ctx.body.append(h('div.dir-ctl.od-ctl', search,
        JXC.seg([['all', 'All'], ['lab', 'Lab-grown', C.s1], ['nat', 'Natural', C.s2], ['jw', 'Jewellery', C.s3]], st.track, v => { st.track = v; save(); draw(); }, 'Part of the industry'),
        sel('place', places.map(([k, n]) => [k, placeName(k) + ' (' + n + ')']), 'Every country or region', 'Country or region'),
        sel('freq', freqs.map(([k, n]) => [k, (FREQ[k] || k) + ' (' + n + ')']), 'Any frequency', 'How often it is published'),
        sel('unit', units.map(([k, n]) => [k, unitName(k) + ' (' + n + ')']), 'Any unit', 'Unit'),
        sel('kind', kinds.map(([k, n]) => [k, (KIND[k] || k) + ' (' + n + ')']), 'Any kind of source', 'Kind of source'), count), steps, list);
      const ok = (m, skipStep) => (skipStep || st.step === 'all' || m.step === st.step) && inTrack(m.s, st.track) && (st.place === 'all' || m.place === st.place) && (st.freq === 'all' || m.s.freq === st.freq) && (st.unit === 'all' || (m.s.unit || '') === st.unit) && (st.kind === 'all' || m.s.kind === st.kind)
        && (!st.q || (m.s.title + ' ' + m.pub + ' ' + m.where + ' ' + m.s.groupName + ' ' + (m.s.entity || '') + ' ' + unitName(m.s.unit)).toLowerCase().includes(st.q));
      function paintSteps() {
        clear(steps); const base = all.filter(m => ok(m, true));
        const add = (k, label, n) => steps.append(h('button', { type: 'button', 'aria-pressed': String(st.step === k), onclick: () => { st.step = k; save(); draw(); } }, label, h('small', String(n))));
        add('all', 'Every step', base.length); for (const [k, n] of STEPS) add(k, n, base.filter(m => m.step === k).length);
      }
      function detail(m) {
        const s = m.s, el = h('div.od-och'), ticked = bus.cmp.includes(s.id);
        const box = h('div.od-open.no-open', { id: 'od-open-' + s.id.replace(/[^\w-]/g, '_') }, el, runFacts(s),
          h('div.od-meta', h('span', 'Published by '), pubBtn(s), JXC.kindTag(s.kind), h('span', [m.where, unitName(s.unit), FREQ[s.freq] || s.freq, s.points.length + ' readings'].join(' · '))),
          s.note ? h('p.od-note', s.note) : null,
          h('p.od-note', s.from === 'live' ? 'Collected automatically from the publisher’s own data service at each daily run.' : s.checked ? h('span', h('span.status.ok', '✓ Re-checked'), ' against its source on ' + dayY(s.checked) + '.') : 'As the researcher read it from the source; not yet read again by a second check.'),
          // Every reading with the release it was read from, so each point can be checked on its own.
          h('details.od-reads', h('summary', `Every reading and the release it was read from (${s.points.length})`),
            JXC.tableView([{ t: 'Period', l: 1 }, { t: 'Reading' }, { t: 'Read from', l: 1 }], s.points.slice().reverse().map(p => { const u = SER.srcFor(s, p[0]); return [per(p[0]), { v: p[1], t: val(p[1], s.unit) }, { v: u || '', el: u ? ext(s.ps && s.ps[p[0]] ? hostOf(u) || 'source' : (s.src || 'main source'), u) : h('span.muted', 'no link') }]; }), { sortable: false })),
          h('div.od-meta', s.url ? ext('Open the source: ' + (s.src || 'publisher’s page'), s.url) : h('span.muted', 'No link on file for this run.'),
            h('button.btn.sm', { type: 'button', onclick: () => tick(s.id, !ticked) }, ticked ? 'Take out of the comparison' : 'Add to the comparison')));
        openCh = JXC.makeChart(el, runOpt(s, trackColor(s)));
        return box;
      }
      function tick(id, on) {
        let ids = bus.cmp.filter(x => x !== id);
        if (on) { if (ids.length >= 4) { JXC.toast('Four runs is the most the comparison shows. Untick one first.'); draw(); return; } ids.push(id); }
        setCmp(ids);
      }
      function draw() {
        if (openCh) { openCh.dispose(); openCh = null; }
        paintSteps(); shown = all.filter(m => ok(m)); clear(list);
        count.textContent = `${shown.length} of ${all.length} runs · ${fmt.n(shown.reduce((a, m) => a + m.s.points.length, 0))} readings`;
        if (!shown.length) { list.append(JXC.empty('No run matches', 'Clear the search or widen the filters above.')); ctx.sub('nothing matches'); return; }
        let openEl = null;
        for (const [k, name] of STEPS) {
          const rs = shown.filter(m => m.step === k); if (!rs.length) continue;
          list.append(h('div.od-grp', h('b', name), h('span', rs.length + (rs.length === 1 ? ' run' : ' runs'))));
          for (const m of rs) {
            const s = m.s, x = stats(s), on = open === s.id;
            list.append(h('div.od-row' + (on ? '.on' : ''),
              h('input.od-ck', { type: 'checkbox', checked: bus.cmp.includes(s.id), title: 'Tick to compare (up to four)', 'aria-label': 'Compare: ' + s.title, onchange: ev => tick(s.id, ev.target.checked) }),
              h('button.od-main', { type: 'button', 'aria-expanded': String(on), onclick: () => { open = on ? null : s.id; store.set('od.lib.open', open); draw(); } },
                h('span.od-t', s.title), h('span.od-m', [m.pub, m.where, FREQ[s.freq] || s.freq, per(s.points[0][0]) + ' to ' + per(x.L[0])].join(' · '))),
              h('span.od-v', h('b.num', val(x.L[1], s.unit)), h('small', per(x.L[0]))),
              h('span.od-sp', JXC.spark(s.points.map(p => p[1]), { w: 64, h: 20, color: trackColor(s) })), h('span.od-k', JXC.kindTag(s.kind))));
            if (on) { openEl = detail(m); list.append(openEl); }
          }
        }
        ctx.sub(`${shown.length} runs · click one to open it here, tick up to four to compare`);
        ctx.tableChanged();
        if (openEl) requestAnimationFrame(() => { try { openEl.scrollIntoView({ block: 'nearest' }); } catch (e) { /* ignore */ } });
      }
      draw();
      const unsub = () => bus.subs.delete(redrawTicks); function redrawTicks() { list.querySelectorAll('input.od-ck').forEach(c => { const t = c.getAttribute('aria-label').replace(/^Compare: /, ''); const m = shown.find(z => z.s.title === t); if (m) c.checked = bus.cmp.includes(m.s.id); }); }
      bus.subs.add(redrawTicks);
      ctx.foot(h('span', 'Each run is one statistic over several periods, read from its publisher. Changes compare like with like: a period of a different length is never set against a full one. Growth per year is the steady yearly rate that links the first reading to the newest.'));
      return {
        resize: () => openCh && openCh.resize(), destroy: () => { unsub(); if (openCh) openCh.dispose(); },
        table: () => ({ cols: [{ t: 'Step', l: 1 }, { t: 'Run', l: 1, wrap: 1 }, { t: 'Publisher', l: 1 }, { t: 'Country or region', l: 1 }, { t: 'Unit', l: 1 }, { t: 'How often', l: 1 }, { t: 'Kind', l: 1 }, { t: 'From', l: 1 }, { t: 'To', l: 1 }, { t: 'Readings' }, { t: 'Latest' }, { t: 'Change on the period before, %' , f: v => fmt.n(v, 1) }, { t: 'Change on a year earlier, %', f: v => fmt.n(v, 1) }, { t: 'Growth per year, %', f: v => fmt.n(v, 1) }, { t: 'Source', l: 1 }],
          rows: shown.map(m => { const s = m.s, x = stats(s); return [stepName(m.step), s.title, m.pub, m.where, unitName(s.unit), FREQ[s.freq] || s.freq, KIND[s.kind] || s.kind || '', per(x.F[0]), per(x.L[0]), s.points.length, { v: x.L[1], t: val(x.L[1], s.unit) }, x.rate ? null : x.chPrev, x.rate ? null : x.chYear, x.cagr, { v: s.url || '', el: s.url ? ext('source', s.url) : null }]; }) }),
      };
    },
  });

  // Up to four ticked runs: same unit on one axis; different units indexed to 100 at the first period they share.
  JXC.define({
    id: 'odLibCmp', code: 'CMP', title: 'Compare runs: up to four from the library', keys: 'compare series index rebase', w: 12, h: 7, minW: 4, minH: 4,
    render(ctx) {
      const chips = h('div.od-chips.no-open'), note = h('p.od-src'); ctx.body.append(chips, note);
      const box = JXC.X.chartBox(ctx); let cur = null;
      function draw() {
        clear(chips); clear(note); cur = null;
        const list = bus.cmp.map(id => SER.get(id)).filter(Boolean);
        list.forEach((s, i) => chips.append(h('button.od-chip', { type: 'button', title: 'Take this run out of the comparison', onclick: () => setCmp(bus.cmp.filter(x => x !== s.id)) }, h('i', { style: { background: NEU()[i] } }), s.title, h('span', { 'aria-hidden': 'true' }, ' ×'))));
        if (!list.length) { box.empty('Nothing ticked yet', 'Tick up to four runs in the library above and they are drawn here together.'); ctx.sub('tick runs in the library'); ctx.tableChanged(); return; }
        const fq = list[0].freq, same = list.filter(s => s.freq === fq), off = list.filter(s => s.freq !== fq);
        const units = new Set(same.map(s => s.unit)), one = units.size === 1;
        let use = same, xs, sers, f, mode, dropped = [];
        if (one) {
          xs = [...new Set(use.flatMap(s => s.points.map(p => p[0])))].sort((a, b) => pk(a) - pk(b) || a.localeCompare(b));
          sers = use.map(s => { const m = new Map(s.points); return { s, data: xs.map(x => m.has(x) ? m.get(x) : null) }; }); f = v => val(v, use[0].unit); mode = 'same';
        } else {
          dropped = use.filter(isRate); use = use.filter(s => !isRate(s));
          const shared = use.length ? use[0].points.map(p => p[0]).filter(p => use.every(s => s.points.some(q => q[0] === p && q[1] > 0))).sort((a, b) => pk(a) - pk(b)) : [];
          if (use.length < 2 || !shared.length) {
            box.empty('These runs cannot be drawn together', use.length < 2 ? 'Runs measured in different units are indexed to 100 to compare them, and a rate such as a percentage change cannot be indexed. Tick another run in the same unit or one that is a level.' : 'They share no period with a reading above zero, so there is no common starting point to index them from. Fiscal and calendar years are different periods.');
            ctx.sub(list.length + ' ticked'); ctx.tableChanged(); return;
          }
          const base = shared[0]; xs = [...new Set(use.flatMap(s => s.points.map(p => p[0])))].filter(p => pk(p) >= pk(base)).sort((a, b) => pk(a) - pk(b) || a.localeCompare(b));
          sers = use.map(s => { const m = new Map(s.points), b = m.get(base); return { s, data: xs.map(x => m.has(x) ? Math.round(m.get(x) / b * 1000) / 10 : null), raw: xs.map(x => m.has(x) ? m.get(x) : null) }; });
          f = v => fmt.n(v, 1); mode = 'index'; cur = { base };
        }
        const colOf = s => NEU()[list.indexOf(s)];
        box.show(lineOpt(xs, sers.map(x => ({ name: x.s.title, data: x.data, color: colOf(x.s) })), f, {}));
        const notes = [];
        if (mode === 'index') notes.push(`Measured in different units, so each run is set to 100 at ${per(cur.base)}, the first period all of them report, and drawn on one scale from there.`);
        else notes.push('All in ' + (isCcy(use[0].unit) ? ccyName(use[0].unit) : unitName(use[0].unit).replace(/^(Carats|Per cent|Count|Index|Tonnes|Ounces)/, m => m.toLowerCase())) + ', drawn on one scale.');
        if (off.length) notes.push(`Not drawn: ${off.map(s => s.title).join('; ')}. ${off.length === 1 ? 'It is' : 'They are'} published ${off.map(s => (FREQ[s.freq] || s.freq).toLowerCase()).join(', ')}, and only runs of the same frequency as the first one ticked are compared.`);
        if (dropped.length) notes.push(`Not drawn: ${dropped.map(s => s.title).join('; ')}, a rate that cannot be indexed.`);
        note.append(notes.join(' '));
        cur = Object.assign(cur || {}, { xs, sers, mode });
        ctx.sub(`${sers.length} of ${list.length} ticked drawn · ${mode === 'index' ? 'indexed to 100' : 'same unit'}`);
        ctx.foot(h('span', 'Sources: ', sers.flatMap((x, i) => [i ? ', ' : '', JXC.srcLink(x.s.src || pubName(x.s), x.s.url)])), h('span', 'Missing periods are left blank, never filled in.'));
        ctx.tableChanged();
      }
      bus.subs.add(draw); draw();
      return { resize: () => box.ch.resize(), destroy: () => { bus.subs.delete(draw); box.ch.dispose(); },
        table: () => cur && cur.sers ? { cols: [{ t: 'Period', l: 1 }, ...cur.sers.flatMap(x => cur.mode === 'index' ? [{ t: x.s.title + ' (' + unitName(x.s.unit) + ')', f: v => val(v, x.s.unit) }, { t: x.s.title + ', indexed', f: v => fmt.n(v, 1) }] : [{ t: x.s.title, f: v => val(v, x.s.unit) }])],
          rows: cur.xs.map((p, i) => [per(p), ...cur.sers.flatMap(x => cur.mode === 'index' ? [x.raw[i], x.data[i]] : [x.data[i]])]), lin: cur.xs.map(p => SER.lin(cur.sers.map(x => SER.get(String(x.s.id).replace(/:usd$/, '')) || x.s), p)) } : null };
    },
  });

  JXC.extraScreens.push({ id: 'datalib', tab: 'Data library', name: 'Data library', section: 'tools', before: 'builder',
    desc: 'Every run of numbers on file in one place, grouped by step in the chain from the mine to the shop. Filter, search, open any run in place, and tick up to four to compare.',
    bands: [[2, ['odLibRuns', 3], ['odLibReads', 3], ['odLibPubs', 3], ['odLibNew', 3]], [12, ['odLib', 12]], [7, ['odLibCmp', 12]]], opts: { filters: [] } });

  /* ====================================================================== */
  /* 2. Money tools                                                         */
  /* ====================================================================== */
  const inp = (value, label, on, o = {}) => h('input.od-in', { type: 'text', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', value: value == null ? '' : String(value), 'aria-label': label, placeholder: o.ph || '', oninput: on });
  const fld = (label, el, hint) => h('label.od-f', h('span.od-l', label), el, hint ? h('span.od-h', hint) : null);
  const out = () => h('div.od-out', { 'aria-live': 'polite' });
  const outSet = (el, big, ...lines) => { clear(el).append(h('div.od-big.num', big), ...lines.filter(Boolean).map(l => h('div.od-line', l))); };
  const FX_LINK = () => JXC.srcLink('Frankfurter (European Central Bank reference rates)', 'https://frankfurter.dev/');
  const ccys = () => Object.keys(FX).filter(c => isNum(FX[c]) && FX[c] > 0).sort((a, b) => (a === 'USD' ? -1 : b === 'USD' ? 1 : ccyName(a).localeCompare(ccyName(b))));
  const ccySel = (value, on, label) => JXC.select(ccys().map(c => [c, c + ': ' + ccyName(c).replace(/ \([A-Z]{3}\)$/, '')]), value, on, label);
  const conv = (v, a, b) => isNum(v) && FX[a] > 0 && FX[b] > 0 ? v / FX[a] * FX[b] : null;
  const fxNote = () => h('p.od-src', 'Rates: the terminal’s daily table of rates against the US dollar, dated ', h('b', dayY(FXDAY)), '. ', FX_LINK(), '.');
  function tool(id, title, keys, w, hh, build, o = {}) {
    JXC.define({ id, code: 'CAL', title, kind: 'list', open: !!o.open, keys: 'calculator tool ' + keys, w, h: hh, minW: 3, minH: 4,
      render(ctx) { const box = h('div.od-tool.no-open'); ctx.body.append(box); return build(ctx, box) || {}; } });
  }
  const remember = (k, dflt) => { const v = Object.assign({}, dflt, store.get('od.t.' + k, {})); return [v, () => store.set('od.t.' + k, v)]; };

  // Currency converter.
  tool('odFx', 'Currency converter: any two currencies on file', 'currency exchange rate fx convert', 4, 7, (ctx, box) => {
    if (!ccys().length) { box.append(JXC.empty('No exchange rates on file', 'The daily rate table is empty, so nothing can be converted.')); return {}; }
    const [st, save] = remember('fx', { amt: '1,000', from: 'USD', to: FX.INR ? 'INR' : 'EUR' });
    if (!FX[st.from]) st.from = 'USD'; if (!FX[st.to]) st.to = 'USD';
    const res = out(), others = h('div.od-list');
    const a = inp(st.amt, 'Amount', () => { st.amt = a.value; save(); calc(); });
    let fromSel = ccySel(st.from, v => { st.from = v; save(); calc(); }, 'From currency'), toSel = ccySel(st.to, v => { st.to = v; save(); calc(); }, 'To currency');
    const swap = h('button.btn.sm', { type: 'button', title: 'Swap the two currencies', onclick: () => { [st.from, st.to] = [st.to, st.from]; fromSel.value = st.from; toSel.value = st.to; save(); calc(); } }, 'Swap');
    box.append(h('div.od-form', fld('Amount', a), fld('From', fromSel), fld('To', toSel), h('div.od-f.od-end', swap)), res, others, fxNote());
    function calc() {
      const v = num(st.amt); if (v == null) { outSet(res, '–', 'Type an amount to convert.'); clear(others); return; }
      const r = conv(v, st.from, st.to), one = conv(1, st.from, st.to);
      outSet(res, money(r) + ' ' + st.to, `${money(v)} ${st.from} at 1 ${st.from} = ${fmt.n(one, one < 1 ? 6 : 4)} ${st.to}`, `1 ${st.to} = ${fmt.n(1 / one, 1 / one < 1 ? 6 : 4)} ${st.from}`);
      clear(others).append(h('div.od-lh', 'The same amount in the trade’s main currencies'), ...['USD', 'EUR', 'GBP', 'INR', 'CNY', 'HKD', 'AED', 'ILS', 'BWP', 'ZAR', 'THB', 'CHF', 'JPY'].filter(c => FX[c] && c !== st.from && c !== st.to).map(c => h('div.od-kv', h('span', ccyName(c)), h('b.num', money(conv(v, st.from, c)) + ' ' + c))));
    }
    calc();
    ctx.sub('rates dated ' + dayY(FXDAY));
    ctx.foot(h('span', 'Rates against the US dollar from the terminal’s daily table, dated ' + dayY(FXDAY) + ': '), FX_LINK(), h('span', 'Cross rates go through the dollar. The table also carries currencies the European Central Bank does not publish, such as the pula.'));
    return {};
  });

  // Growth calculator.
  tool('odGrowth', 'Growth calculator: growth per year', 'growth rate per year compound cagr', 4, 7, (ctx, box) => {
    const runs = levelRuns(), dflt = SER.get('kp-production-value-wld') || (runs[0] && runs[0].s);
    const d0 = dflt ? dflt.points[0] : null, d1 = dflt ? last(dflt) : null;
    const [st, save] = remember('growth', { mode: 'own', a: d0 ? inF(d0[1]) : '', b: d1 ? inF(d1[1]) : '', yrs: d0 ? String(Math.round((mons(d1[0]) - mons(d0[0])) / 12 * 100) / 100) : '', run: dflt ? dflt.id : '', p0: d0 ? d0[0] : '', p1: d1 ? d1[0] : '' });
    const res = out(), form = h('div.od-form'), src = h('p.od-src');
    box.append(h('div.od-seg', JXC.seg([['own', 'My own numbers'], ['run', 'A run from the library']], st.mode, v => { st.mode = v; save(); paint(); }, 'Work from')), form, res, src);
    function result(a, b, yrs, lbl) {
      if (!(a > 0) || !(b >= 0) || !(yrs > 0)) { outSet(res, '–', 'Needs a start above zero, an end of zero or more, and a number of years above zero.'); return; }
      const g = (Math.pow(b / a, 1 / yrs) - 1) * 100, tot = (b / a - 1) * 100;
      outSet(res, fmt.pct(g, 2) + ' a year', `${fmt.pct(tot, 1)} in all over ${fmt.n(yrs, yrs % 1 ? 2 : 0)} years`, lbl);
    }
    function paint() {
      clear(form); clear(src);
      if (st.mode === 'own') {
        const a = inp(st.a, 'Start value', () => { st.a = a.value; save(); calc(); }), b = inp(st.b, 'End value', () => { st.b = b.value; save(); calc(); }), y = inp(st.yrs, 'Years between them', () => { st.yrs = y.value; save(); calc(); });
        form.append(fld('Start value', a), fld('End value', b), fld('Years between them', y));
        if (dflt) src.append('Starts with ', h('b', dflt.title), `: ${val(d0[1], dflt.unit)} in ${per(d0[0])} and ${val(d1[1], dflt.unit)} in ${per(d1[0])}. Type over it with your own numbers. `, JXC.srcLink(dflt.src || 'source', dflt.url));
      } else {
        if (!runs.length) { form.append(h('p.od-src', 'No run of levels is on file to work from.')); clear(res); return; }
        if (!SER.get(st.run)) st.run = runs[0].s.id;
        const s = SER.get(st.run), ps = s.points.map(p => p[0]);
        if (!ps.includes(st.p0)) st.p0 = ps[0]; if (!ps.includes(st.p1)) st.p1 = ps[ps.length - 1];
        const opt = v => ps.map(p => [p, per(p)]);
        form.append(fld('Run', runSelect(runs, st.run, v => { st.run = v; const r = SER.get(v); st.p0 = r.points[0][0]; st.p1 = last(r)[0]; save(); paint(); }, 'Run of numbers')),
          fld('From', JXC.select(opt(), st.p0, v => { st.p0 = v; save(); calc(); }, 'From period')), fld('To', JXC.select(opt(), st.p1, v => { st.p1 = v; save(); calc(); }, 'To period')));
        src.append('Source: ', JXC.srcLink(s.src || pubName(s), s.url), ' · ', KIND[s.kind] || '', s.note ? '. ' + s.note : '');
      }
      calc();
    }
    function calc() {
      if (st.mode === 'own') { result(num(st.a), num(st.b), num(st.yrs), null); return; }
      const s = SER.get(st.run); if (!s) return; const m = new Map(s.points), a = m.get(st.p0), b = m.get(st.p1), yrs = (mons(st.p1) - mons(st.p0)) / 12;
      if (shape(st.p0) !== shape(st.p1)) { outSet(res, '–', `${per(st.p0)} and ${per(st.p1)} are periods of different length, so growth between them would mislead. Pick two periods of the same kind.`); return; }
      if (yrs <= 0) { outSet(res, '–', 'Pick a “to” period after the “from” period.'); return; }
      result(a, b, yrs, `${val(a, s.unit)} in ${per(st.p0)} to ${val(b, s.unit)} in ${per(st.p1)}`);
    }
    paint();
    ctx.sub('start, end and years, or any run on file');
    ctx.foot(h('span', 'Growth per year is the steady yearly rate that turns the start into the end over the years between them (compound growth). Runs come from the data library, each from its own publisher.'));
    return {};
  });

  // Price per carat.
  tool('odPerCt', 'Price per carat: value, carats and US$ a carat', 'price per carat value carats', 4, 7, (ctx, box) => {
    const V = SER.get('kp-production-value-wld'), Q = SER.get('kp-production-volume-wld'), lv = V && last(V), lq = Q && last(Q);
    const PPC = SER.get('kp-production-usd-per-carat-wld'), lpp = PPC && last(PPC);
    const sameP = lv && lq && lv[0] === lq[0];
    const [st, save] = remember('perct', { mode: 'ppc', v: sameP ? inF(Math.round(lv[1])) : '', ct: sameP ? inF(Math.round(lq[1])) : '', ppc: lpp && sameP && lpp[0] === lv[0] ? inF(lpp[1]) : '' });
    const res = out(), form = h('div.od-form');
    const fields = { v: ['Total value, US$', 'value'], ct: ['Carats', 'carats'], ppc: ['US$ a carat', 'price a carat'] };
    box.append(h('div.od-seg', JXC.seg([['ppc', 'Price a carat'], ['v', 'Total value'], ['ct', 'Carats']], st.mode, v => { st.mode = v; save(); paint(); }, 'Work out')), form, res,
      sameP ? h('p.od-src', 'Starts with the Kimberley Process figures for world rough production in ', per(lv[0]), ': ', val(lv[1], 'USD'), ' for ', val(lq[1], 'carats'), lpp && lpp[0] === lv[0] ? ', published as ' + val(lpp[1], 'USD per carat') : '', '. Type over them. ', JXC.srcLink(V.src || 'Kimberley Process', V.url)) : null);
    function paint() {
      clear(form);
      for (const k of ['v', 'ct', 'ppc']) { if (k === st.mode) continue; const el = inp(st[k], fields[k][0], () => { st[k] = el.value; save(); calc(); }); form.append(fld(fields[k][0], el)); }
      calc();
    }
    function calc() {
      const v = num(st.v), ct = num(st.ct), p = num(st.ppc);
      if (st.mode === 'ppc') { if (v != null && ct > 0) outSet(res, '$' + money(v / ct) + ' a carat', `$${money(v, 0)} for ${fmt.n(ct, ct % 1 ? 2 : 0)} carats`); else outSet(res, '–', 'Type a value and a number of carats above zero.'); }
      else if (st.mode === 'v') { if (p != null && ct != null) outSet(res, '$' + money(p * ct), `${fmt.n(ct, ct % 1 ? 2 : 0)} carats at $${money(p)} a carat`); else outSet(res, '–', 'Type a price a carat and a number of carats.'); }
      else { if (v != null && p > 0) outSet(res, fmt.n(v / p, 2) + ' carats', `$${money(v, 0)} at $${money(p)} a carat`); else outSet(res, '–', 'Type a value and a price a carat above zero.'); }
    }
    paint();
    ctx.sub('fill in two, read the third');
    ctx.foot(h('span', 'Plain arithmetic on the numbers typed. The starting numbers are the Kimberley Process world totals for mined rough, a declared value, not a market price.'));
    return {};
  });

  // Margin and markup: fill any two.
  tool('odMargin', 'Margin and markup: fill any two', 'margin markup cost price gross', 4, 7, (ctx, box) => {
    const F = (JXC.CC && JXC.CC.F && JXC.CC.F.companies) || {};
    const pick = ['SIG', 'PNDORA.CO', 'BRLT', 'TITAN.NS'].concat(Object.keys(F)).find(k => { const a = (F[k] || {}).a; if (!a || !a.rev || !a.cogs) return false; for (let i = a.rev.length - 1; i >= 0; i--) if (isNum(a.rev[i]) && isNum(a.cogs[i])) return true; return false; });
    let dflt = null;
    if (pick) { const a = F[pick].a; for (let i = a.rev.length - 1; i >= 0; i--) if (isNum(a.rev[i]) && isNum(a.cogs[i])) { dflt = { sym: pick, name: (JXC.sym(pick) || {}).n || pick, ccy: F[pick].ccy || '', rev: a.rev[i], cogs: a.cogs[i], d: a.d[i] }; break; } }
    const [st, save] = remember('margin', { cost: dflt ? inF(dflt.cogs) : '', price: dflt ? inF(dflt.rev) : '', margin: '', markup: '', order: ['price', 'cost', 'margin', 'markup'] });
    const lab = { cost: 'Cost', price: 'Selling price', margin: 'Margin, % of price', markup: 'Markup, % of cost' };
    const els = {}, res = out();
    for (const k of ['cost', 'price', 'margin', 'markup']) els[k] = inp(st[k], lab[k], () => { st[k] = els[k].value; st.order = [k].concat(st.order.filter(x => x !== k)); save(); calc(); });
    box.append(h('div.od-form.od-two', ...['cost', 'price', 'margin', 'markup'].map(k => fld(lab[k], els[k]))), res,
      dflt ? h('p.od-src', 'Starts with ', h('b', dflt.name), ` for the year to ${dayY(dflt.d)}: sales ${val(dflt.rev, dflt.ccy)} and cost of sales ${val(dflt.cogs, dflt.ccy)}. Type over them; any currency works. `, JXC.srcLink('Yahoo Finance fundamentals', 'https://finance.yahoo.com/')) : null);
    function calc() {
      const pctK = k => k === 'margin' || k === 'markup';
      let [a, b] = st.order.filter(k => num(st[k]) != null).slice(0, 2);
      if (a && b && pctK(a) && pctK(b)) b = st.order.find(k => !pctK(k) && num(st[k]) != null);
      for (const k of Object.keys(els)) els[k].classList.remove('od-calc');
      if (!a || !b) { outSet(res, '–', 'Type any two of the four: cost, price, margin or markup.'); return; }
      const g = new Set([a, b]); let c = num(st.cost), p = num(st.price), m = num(st.margin), k = num(st.markup);
      if (g.has('cost') && g.has('price')) { m = p ? (p - c) / p * 100 : null; k = c ? (p - c) / c * 100 : null; }
      else if (g.has('cost') && g.has('margin')) { p = m < 100 ? c / (1 - m / 100) : null; k = c ? (p - c) / c * 100 : null; }
      else if (g.has('cost') && g.has('markup')) { p = c * (1 + k / 100); m = p ? (p - c) / p * 100 : null; }
      else if (g.has('price') && g.has('margin')) { c = p * (1 - m / 100); k = c ? (p - c) / c * 100 : null; }
      else if (g.has('price') && g.has('markup')) { c = k > -100 ? p / (1 + k / 100) : null; m = p ? (p - c) / p * 100 : null; }
      const vals = { cost: c, price: p, margin: m, markup: k };
      for (const x of Object.keys(els)) if (!g.has(x)) { els[x].value = isNum(vals[x]) ? inF(vals[x]) : ''; els[x].classList.add('od-calc'); st[x] = els[x].value; }
      if (![c, p, m, k].every(isNum)) { outSet(res, '–', 'Those two numbers do not give an answer (a margin of 100% or more has no cost behind it).'); return; }
      outSet(res, fmt.n(m, 1) + '% margin', `Markup ${fmt.n(k, 1)}% on cost`, `Gross profit ${money(p - c)} on a price of ${money(p)}`);
    }
    calc();
    ctx.sub('the two you typed last are kept; the others are worked out');
    ctx.foot(h('span', 'Margin is profit as a share of the selling price; markup is profit as a share of the cost. The two figures you typed most recently are kept and the other two are worked out from them.'));
    return {};
  });

  // Metal value of a piece.
  tool('odMetal', 'Metal value of a piece: gold, silver, platinum', 'metal value gold silver platinum karat fineness grams', 4, 7, (ctx, box) => {
    const OZ = 31.1034768;   // grams in one troy ounce, by definition
    const mets = (M.metals || []).filter(m => isNum(m.px) && /troy ounce/i.test(m.u || ''));
    if (!mets.length) { box.append(JXC.empty('No metal prices on file', 'The gold, silver and platinum prices have not been read yet.')); return {}; }
    const PUR = { Gold: [['24k', '24 carat (pure)'], ['22k', '22 carat'], ['18k', '18 carat'], ['14k', '14 carat'], ['10k', '10 carat'], ['9k', '9 carat']], Silver: [['f999', '999 fine'], ['f925', '925 (sterling)'], ['f800', '800 fine']], Platinum: [['f950', '950 fine'], ['f900', '900 fine']], Palladium: [['f950', '950 fine'], ['f500', '500 fine']] };
    const [st, save] = remember('metal', { metal: mets[0].n, g: '10', pur: '18k', fine: '', ccy: FX.INR ? 'INR' : 'USD' });
    if (!mets.some(m => m.n === st.metal)) st.metal = mets[0].n;
    const res = out(), form = h('div.od-form'), src = h('p.od-src');
    box.append(form, res, src);
    const frac = () => { if (st.pur === 'own') { const f = num(st.fine); return f > 0 && f <= 1000 ? f / 1000 : null; } const m = /^(\d+)k$/.exec(st.pur); if (m) return +m[1] / 24; const f = /^f(\d+)$/.exec(st.pur); return f ? +f[1] / 1000 : null; };
    function paint() {
      clear(form);
      const opts = (PUR[st.metal] || []).concat([['own', 'Type the fineness']]);
      if (!opts.some(o => o[0] === st.pur)) st.pur = opts[0][0];
      const g = inp(st.g, 'Weight in grams', () => { st.g = g.value; save(); calc(); });
      form.append(fld('Metal', JXC.select(mets.map(m => [m.n, m.n]), st.metal, v => { st.metal = v; save(); paint(); }, 'Metal')), fld('Weight, grams', g),
        fld('Purity', JXC.select(opts, st.pur, v => { st.pur = v; save(); paint(); }, 'Purity')));
      if (st.pur === 'own') { const f = inp(st.fine, 'Fineness in parts per thousand', () => { st.fine = f.value; save(); calc(); }, { ph: 'for example 750' }); form.append(fld('Fineness, parts per 1,000', f)); }
      form.append(fld('Also show in', ccySel(st.ccy, v => { st.ccy = v; save(); calc(); }, 'Currency')));
      calc();
    }
    function calc() {
      const m = mets.find(x => x.n === st.metal), g = num(st.g), fr = frac(), when = m.ts ? new Date(m.ts * 1000).toISOString().slice(0, 10) : null;
      clear(src).append(`${m.n}: $${fmt.n(m.px, 2)} a troy ounce, ${m.exch || 'exchange'} futures price on file, ${dayY(when)}. `, JXC.srcLink('Yahoo Finance public quotes', 'https://finance.yahoo.com/'), '. A dealer buys below this and a shop sells above it.');
      if (!(g > 0) || fr == null) { outSet(res, '–', 'Type a weight above zero and pick a purity.'); return; }
      const pure = g * fr, usd = pure / OZ * m.px, other = st.ccy !== 'USD' ? conv(usd, 'USD', st.ccy) : null;
      outSet(res, '$' + money(usd), `${fmt.n(pure, 3)} g of pure ${m.n.toLowerCase()} (${fmt.n(fr * 100, 1)}% of ${fmt.n(g, 2)} g), ${fmt.n(pure / OZ, 4)} troy ounces`, other != null ? `${money(other)} ${st.ccy} at the rate of ${dayY(FXDAY)}` : null);
    }
    paint();
    ctx.sub('metal content at the price on file');
    ctx.foot(h('span', 'Metal prices from the Yahoo Finance public quote feed (COMEX futures). A carat of purity is one twenty-fourth; fineness is parts per thousand. Stones, labour and design are not counted.'));
    return {};
  });

  // Landed cost.
  tool('odLanded', 'Landed cost: price, freight, insurance and duty', 'landed cost import duty freight insurance customs', 4, 7, (ctx, box) => {
    const P = SER.get('debeers-avg-realised-price-annual'), lp = P && last(P);
    const [st, save] = remember('landed', { ccy: 'USD', price: lp ? inF(lp[1]) : '', freight: '', ins: '', duty: '', other: '', base: 'cif' });
    const res = out(), lines = h('div.od-list');
    const f = {}; for (const [k, l] of [['price', 'Price of the goods'], ['freight', 'Freight'], ['ins', 'Insurance'], ['duty', 'Duty rate, %'], ['other', 'Other charges (fees, brokerage)']]) f[k] = inp(st[k], l, () => { st[k] = f[k].value; save(); calc(); }, k === 'duty' ? { ph: 'type the rate' } : { ph: '0' });
    box.append(h('div.od-form.od-two', fld('Currency', ccySel(st.ccy, v => { st.ccy = v; save(); calc(); }, 'Currency')), fld('Price of the goods', f.price), fld('Freight', f.freight), fld('Insurance', f.ins), fld('Duty rate, %', f.duty, 'No rate is filled in: it depends on the product, where it comes from and where it goes.'), fld('Other charges', f.other)),
      h('div.od-seg', h('span.od-l', 'Duty is charged on'), JXC.seg([['cif', 'Price, freight and insurance'], ['fob', 'Price only']], st.base, v => { st.base = v; save(); calc(); }, 'Duty is charged on')), res, lines,
      lp ? h('p.od-src', 'Starts with one carat at De Beers’ average realised rough price for ', per(lp[0]), ' (', val(lp[1], 'USD per carat'), '). Type over it. ', JXC.srcLink(P.src || 'De Beers', P.url)) : null);
    function calc() {
      const p = num(st.price), fr = num(st.freight) || 0, ins = num(st.ins) || 0, d = num(st.duty), ot = num(st.other) || 0, c = st.ccy;
      clear(lines);
      if (p == null) { outSet(res, '–', 'Type the price of the goods.'); return; }
      const cif = p + fr + ins, base = st.base === 'cif' ? cif : p, duty = d != null ? base * d / 100 : null, total = cif + (duty || 0) + ot;
      const row = (k, v) => lines.append(h('div.od-kv', h('span', k), h('b.num', v)));
      row('Goods, freight and insurance', money(cif) + ' ' + c); row('Duty', duty != null ? money(duty) + ' ' + c + ` (${fmt.n(d, 2)}% of ${money(base)})` : 'type a rate'); row('Other charges', money(ot) + ' ' + c);
      if (c !== 'USD') row('Landed cost in US dollars', money(conv(total, c, 'USD')) + ' USD at the rate of ' + dayY(FXDAY));
      outSet(res, money(total) + ' ' + c, d == null ? 'Without duty: add the duty rate for your product to finish the sum.' : 'Landed cost: what the goods cost once they are in.');
    }
    calc();
    ctx.sub('duty rate typed by you, never filled in');
    ctx.foot(h('span', 'Plain arithmetic on the numbers typed. Some countries charge duty on the price alone, others on price plus freight and insurance: pick which above. Check the rate with the customs authority of the importing country.'));
    return {};
  });

  // Rebase and ratio.
  tool('odRebase', 'Rebase and ratio: two runs set to 100, and one divided by the other', 'rebase index ratio divide two series', 12, 8, (ctx, box) => {
    const runs = levelRuns();
    if (runs.length < 2) { box.append(JXC.empty('Not enough runs on file', 'Two runs of levels are needed.')); return {}; }
    const has = id => runs.some(m => m.s.id === id);
    const [st, save] = remember('rebase', { a: has('kp-production-value-wld') ? 'kp-production-value-wld' : runs[0].s.id, b: has('kp-production-volume-wld') ? 'kp-production-volume-wld' : runs[1].s.id });
    if (!has(st.a)) st.a = runs[0].s.id; if (!has(st.b)) st.b = runs[1].s.id;
    const form = h('div.od-form.od-wide'), msg = h('p.od-src'), c1 = h('div.od-ch'), c2 = h('div.od-ch');
    box.append(form, msg, h('div.od-pair', h('div', h('div.od-lh', 'Both runs, set to 100 at the first period they share'), c1), h('div', h('div.od-lh', 'First run divided by the second'), c2)));
    const ch1 = JXC.makeChart(c1), ch2 = JXC.makeChart(c2); let cur = null;
    form.append(fld('First run', runSelect(runs, st.a, v => { st.a = v; save(); calc(); }, 'First run')), fld('Second run', runSelect(runs, st.b, v => { st.b = v; save(); calc(); }, 'Second run')));
    function calc() {
      const A = SER.get(st.a), B = SER.get(st.b), ma = new Map(A.points), mb = new Map(B.points);
      const xs = A.points.map(p => p[0]).filter(p => mb.has(p)).sort((a, b) => pk(a) - pk(b) || a.localeCompare(b));
      const base = xs.find(p => ma.get(p) > 0 && mb.get(p) > 0);
      clear(msg); cur = null;
      if (!base) { msg.append('These two runs share no period with readings above zero, so they cannot be set to a common start or divided. Fiscal and calendar years are different periods.'); ch1.set({ series: [] }, true); ch2.set({ series: [] }, true); ctx.tableChanged(); return; }
      const use = xs.filter(p => pk(p) >= pk(base)), ia = use.map(p => Math.round(ma.get(p) / ma.get(base) * 1000) / 10), ib = use.map(p => Math.round(mb.get(p) / mb.get(base) * 1000) / 10);
      const ratio = use.map(p => mb.get(p) ? ma.get(p) / mb.get(p) : null), ru = isCcy(A.unit) && B.unit === 'carats' ? (A.unit === 'USD' ? 'US$' : A.unit) + ' a carat' : unitName(A.unit).toLowerCase() + ' for each ' + unitName(B.unit).toLowerCase().replace(/s$/, '');
      const rf = v => (A.unit === 'USD' && B.unit === 'carats') ? '$' + fmt.n(v, v < 100 ? 2 : 0) : fmt.compact(v);
      ch1.set(lineOpt(use, [{ name: A.title, data: ia, color: C.s4 }, { name: B.title, data: ib, color: C.s7 }], v => fmt.n(v, 1), {}));
      ch2.set(lineOpt(use, [{ name: 'Ratio', data: ratio, color: C.ink_2 }], v => rf(v), {}));
      msg.append(`${use.length} shared periods from ${per(base)}. The ratio is ${ru}. Sources: `, JXC.srcLink(A.src || pubName(A), A.url), ', ', JXC.srcLink(B.src || pubName(B), B.url), '.');
      cur = { A, B, use, ia, ib, ratio, ma, mb, ru };
      ctx.sub(`${A.title} against ${B.title}`); ctx.tableChanged();
    }
    calc();
    ctx.foot(h('span', 'Only periods both runs report are used, so like is compared with like. Each line is divided by its own value in the first shared period and multiplied by 100.'));
    return { resize: () => { ch1.resize(); ch2.resize(); }, destroy: () => { ch1.dispose(); ch2.dispose(); },
      table: () => cur ? { cols: [{ t: 'Period', l: 1 }, { t: cur.A.title, f: v => val(v, cur.A.unit) }, { t: cur.B.title, f: v => val(v, cur.B.unit) }, { t: 'First, indexed', f: v => fmt.n(v, 1) }, { t: 'Second, indexed', f: v => fmt.n(v, 1) }, { t: 'Ratio, ' + cur.ru, f: v => fmt.n(v, 4) }],
        rows: cur.use.map((p, i) => [per(p), cur.ma.get(p), cur.mb.get(p), cur.ia[i], cur.ib[i], cur.ratio[i]]) } : null };
  }, { open: true });

  JXC.extraScreens.push({ id: 'moneytools', tab: 'Money tools', name: 'Money tools', section: 'tools', before: 'builder',
    desc: 'Working calculators for the trade: currencies, growth, price per carat, margin and markup, the metal in a piece, landed cost, and any two runs set side by side. Each says where its starting numbers come from.',
    bands: [[7, ['odFx', 4], ['odPerCt', 4], ['odMargin', 4]], [7, ['odMetal', 4], ['odLanded', 4], ['odGrowth', 4]], [8, ['odRebase', 12]]], opts: { filters: [] } });

  /* ====================================================================== */
  /* 3. Retail pulse: what shoppers spend, country by country (jewellery)   */
  /* ====================================================================== */
  const PULSE_G = /retail|spending|store_sales|jewellery_demand|cga_china|engagement_ring_spend|holiday_jewellery|occasion_jewellery|tenoris|platinum_jewellery/;
  let PULSE = null;
  const pulse = () => PULSE || (PULSE = SER.all().filter(s => s.track === 'jw' && PULSE_G.test(s.group) && !/\btotal\b|bar and coin|recycl|centre stone/i.test(s.title)));
  const PU_ORDER = ['USA', 'CHN', 'HKG', 'IND', 'WLD'], PU_GAPS = ['DEU', 'JPN'];
  const puName = k => k === 'WLD' ? 'World' : JXC.cname(k);
  const puCol = (k, i) => JXC.countryColor(k) || (k === 'WLD' ? C.ink_2 : NEU()[(i || 0) % 6]);
  const byQuality = (a, b) => (mons(last(b)[0]) - mons(last(a)[0]) > 6 ? 1 : mons(last(a)[0]) - mons(last(b)[0]) > 6 ? -1 : 0) || kindRank(a.kind) - kindRank(b.kind) || freqRank(a.freq) - freqRank(b.freq) || b.points.length - a.points.length;
  const puRuns = k => pulse().filter(s => placeKey(s) === k);
  const headline = k => puRuns(k).filter(s => !isRate(s) && !/occasion|engagement_ring/.test(s.group)).sort((a, b) => kindRank(a.kind) - kindRank(b.kind) || Math.floor(mons(last(b)[0]) / 12) - Math.floor(mons(last(a)[0]) / 12) || freqRank(a.freq) - freqRank(b.freq))[0] || puRuns(k).filter(s => !isRate(s)).sort(byQuality)[0] || null;
  // Change on a year earlier for one country at one frequency: the publisher's own figure where there is one, otherwise worked out from its levels.
  function yoyFor(k, fq) {
    const cands = [];
    for (const s of puRuns(k).filter(x => x.freq === fq)) {
      if (isRate(s)) { if (/year earlier|year on year|growth|change/i.test(s.title) && !/year to date/i.test(s.title)) cands.push({ s, pts: s.points, pub: true }); continue; }
      const m = new Map(s.points), pts = s.points.map(([p, v]) => { const b = m.get(back1(p)); return b > 0 && isNum(v) ? [p, (v / b - 1) * 100] : null; }).filter(Boolean);
      if (pts.length) cands.push({ s, pts, pub: false });
    }
    cands.sort((a, b) => Math.floor(mons(b.pts[b.pts.length - 1][0]) / 12) - Math.floor(mons(a.pts[a.pts.length - 1][0]) / 12) || kindRank(a.s.kind) - kindRank(b.s.kind) || (b.pub - a.pub));
    return cands[0] || null;
  }
  const puSrc = () => [h('span', 'Official statistics bureaus, the World Gold Council and trade researchers, each run linked to its release.')];
  for (const k of PU_ORDER) T.kpi({ id: 'odPu' + k, title: puName(k) + ': shoppers’ spending', get() {
    const s = headline(k); if (!s) return { sub: 'nothing on file' };
    const x = stats(s), y = yoyFor(k, s.freq), yl = y && y.pts.find(p => p[0] === x.L[0]);
    const d = yl ? yl[1] : x.chYear;
    return { value: val(x.L[1], s.unit), unit: per(x.L[0]), delta: isNum(d) ? d : undefined, vs: isNum(d) ? 'on a year earlier' : '', sub: s.title, series: s.points.map(p => [per(p[0]), p[1]]), f: v => val(v, s.unit), color: C.s3, xName: 'Period', yName: s.title,
      src: [h('span', 'Source: ', JXC.srcLink(s.src || pubName(s), s.url)), JXC.kindTag(s.kind), yl && y.pub ? h('span', 'Change on a year earlier as published.') : null] };
  } });
  T.kpi({ id: 'odPuRuns', title: 'Spending runs: on this screen', get() {
    const p = pulse(); return { value: fmt.n(p.length), unit: 'runs', sub: `${fmt.n(p.reduce((a, s) => a + s.points.length, 0))} readings · ${new Set(p.map(placeKey)).size} countries and the world`, series: PU_ORDER.map(k => [puName(k), puRuns(k).length]).filter(x => x[1]), bars: true, f: v => fmt.n(v), color: C.s3, xName: 'Country', yName: 'Runs', src: puSrc() };
  } });

  JXC.define({
    id: 'odPuYoy', code: 'YOY', title: 'Shoppers’ spending: change on a year earlier, by country', keys: 'retail sales jewellery change year earlier country', w: 7, h: 6, minW: 3, minH: 4,
    render(ctx) {
      let fq = store.get('od.pu.fq', 'month'); const box = JXC.X.chartBox(ctx); let cur = null;
      ctx.body.insertBefore(h('div.bar-ctl', JXC.seg([['month', 'Monthly'], ['quarter', 'Quarterly'], ['year', 'Yearly']], fq, v => { fq = v; store.set('od.pu.fq', v); draw(); }, 'Periods')), ctx.body.firstChild);
      function draw() {
        const rows = [...PU_ORDER, ...new Set(pulse().map(placeKey))].filter((k, i, a) => a.indexOf(k) === i).map(k => ({ k, y: yoyFor(k, fq) })).filter(x => x.y);
        if (!rows.length) { box.empty('No change on a year earlier at this frequency', 'Pick another frequency above: no country publishes, or has enough readings for, this one.'); cur = null; ctx.sub('nothing at this frequency'); ctx.tableChanged(); return; }
        const xsAll = [...new Set(rows.flatMap(r => r.y.pts.map(p => p[0])))].sort((a, b) => pk(a) - pk(b)), lastM = mons(xsAll[xsAll.length - 1]);
        const xs = xsAll.filter(p => lastM - mons(p) < 120), cut = xs.length < xsAll.length;
        const sers = rows.map((r, i) => { const m = new Map(r.y.pts); return { name: puName(r.k), data: xs.map(x => m.has(x) ? Math.round(m.get(x) * 10) / 10 : null), color: puCol(r.k, i), r }; });
        // Shops closed in the 2020 lockdowns, so the reopening months show swings of several hundred per cent that would
        // flatten every other line. The scale is cut at a range that holds nearly all readings; hovering shows every value.
        const all = sers.flatMap(s => s.data).filter(isNum).sort((a, b) => a - b), q = p => all[Math.min(all.length - 1, Math.max(0, Math.round(p * (all.length - 1))))];
        let lo, hi; if (all.length >= 20) { const a = q(0.02), b = q(0.98), pad = Math.max(5, (b - a) * 0.15); if (all[0] < a - 3 * pad || all[all.length - 1] > b + 3 * pad) { lo = Math.floor((a - pad) / 10) * 10; hi = Math.ceil((b + pad) / 10) * 10; } }
        const clipped = isNum(lo) ? all.filter(v => v < lo || v > hi).length : 0;
        box.show(lineOpt(xs, sers, v => fmt.pct(v), { zero: true, ax: v => v + '%', min: lo, max: hi }));
        cur = { xs, sers };
        ctx.sub(`${rows.length} ${rows.length === 1 ? 'country' : 'countries'} · ${FREQ[fq].toLowerCase()} · per cent, one scale${cut ? ' · last ten years' : ''}${clipped ? ' · scale cut at ' + lo + '% to ' + hi + '%' : ''}`);
        ctx.foot(h('span', rows.map(r => `${puName(r.k)}: ${r.y.s.title}${r.y.pub ? ' (as published)' : ' (worked out from its levels)'}`).join('. ') + '. '), h('span', 'Each country measures something a little different, so read the levels as each country’s own trend.'),
          clipped ? h('span', `${clipped} ${clipped === 1 ? 'reading lies' : 'readings lie'} outside the scale (mostly the months shops reopened after the 2020 lockdowns); they run off the edge of the chart, and the table and hover show their values.`) : null);
        ctx.tableChanged();
      }
      draw();
      return { resize: () => box.ch.resize(), destroy: () => box.ch.dispose(),
        table: () => cur ? { cols: [{ t: 'Period', l: 1 }, ...cur.sers.map(s => ({ t: s.name + ', %', f: v => fmt.n(v, 1) }))], rows: cur.xs.map((x, i) => [per(x), ...cur.sers.map(s => s.data[i])]) } : null };
    },
  });

  JXC.define({
    id: 'odPuOcc', code: 'OCC', title: 'United States: rings and gift occasions', keys: 'engagement ring spend valentine mother day holiday jewellery', w: 5, h: 6, minW: 3, minH: 4,
    render(ctx) {
      const all = pulse().filter(s => placeKey(s) === 'USA' && /occasion|engagement_ring_spend/.test(s.group) && s.unit === 'USD');
      const box = JXC.X.chartBox(ctx); let cur = null;
      if (!all.length) { box.empty('Nothing on file', 'No ring or occasion spending figures for the United States have been read yet.'); return {}; }
      // An average ring price and a national total are different measures, so they are never on one scale.
      const isRing = s => /ring/i.test(s.title);
      let m = store.get('od.pu.occ', all.some(isRing) ? 'ring' : 'occ');
      ctx.body.insertBefore(h('div.bar-ctl', JXC.seg([['ring', 'Average engagement ring'], ['occ', 'Gift occasions, all shoppers']], m, v => { m = v; store.set('od.pu.occ', v); draw(); }, 'Measure')), ctx.body.firstChild);
      function draw() {
        const runs = all.filter(s => (m === 'ring') === isRing(s));
        if (!runs.length) { box.empty('Nothing on file', 'No figures of this kind have been read yet.'); cur = null; ctx.tableChanged(); return; }
        const xs = [...new Set(runs.flatMap(s => s.points.map(p => p[0])))].sort((a, b) => pk(a) - pk(b));
        const sers = runs.map((s, i) => { const mm = new Map(s.points); return { name: s.title, data: xs.map(x => mm.has(x) ? mm.get(x) : null), color: NEU()[i % 6], s }; });
        box.show(lineOpt(xs, sers, v => val(v, 'USD'), {}));
        cur = { xs, sers };
        ctx.sub(`${runs.length} ${runs.length === 1 ? 'run' : 'runs'} in US dollars · yearly`);
        ctx.foot(h('span', 'Sources: ', runs.flatMap((s, i) => [i ? ', ' : '', JXC.srcLink(pubName(s), s.url)])), h('span', m === 'ring' ? 'What couples said they spent on the engagement ring, from yearly surveys. Two lines come from two different survey series and are kept apart.' : 'Planned spending is what shoppers said they would spend on jewellery for the occasion, from a survey before it, not what was spent.'));
        ctx.tableChanged();
      }
      draw();
      return { resize: () => box.ch.resize(), destroy: () => box.ch.dispose(), table: () => cur ? { cols: [{ t: 'Year', l: 1 }, ...cur.sers.map(s => ({ t: s.name, f: v => val(v, 'USD') }))], rows: cur.xs.map((x, i) => [x, ...cur.sers.map(s => s.data[i])]) } : null };
    },
  });

  // Small multiples: each country's own level in its own currency or unit.
  JXC.define({
    id: 'odPuMulti', code: 'SMM', title: 'Each country’s own level: in its own currency', keys: 'retail sales level country currency small multiples', w: 12, h: 7, minW: 4, minH: 5,
    render(ctx) {
      const grid = h('div.od-multi'); ctx.body.append(grid); const charts = [];
      const keys = [...PU_ORDER, ...new Set(pulse().map(placeKey))].filter((k, i, a) => a.indexOf(k) === i && k !== 'NA');
      for (const k of keys) {
        const s = headline(k); if (!s) continue; const x = stats(s), el = h('div.od-mch');
        grid.append(h('div.od-cell', h('div.od-ct', h('b', puName(k)), h('span', s.title)), h('div.od-cv', h('b.num', val(x.L[1], s.unit)), h('span', per(x.L[0])), chEl(x.chYear, false), x.Y ? h('span.muted', 'on ' + per(x.Y[0])) : null), el, h('div.od-cs', JXC.kindTag(s.kind), JXC.srcLink(pubName(s), s.url))));
        charts.push(JXC.makeChart(el, runOpt(s, C.s3)));
      }
      // Countries asked about but with no spending run on file say so, with whatever their bodies have published.
      for (const k of PU_GAPS) {
        const bodies = CO.all().filter(c => c.pf && c.iso === k && (c.pf.publishes || []).some(p => p.latest && /market|retail|sales|jewel/i.test(p.name + ' ' + (p.what || ''))));
        const said = bodies.flatMap(c => (c.pf.publishes || []).filter(p => p.latest && /market|retail|sales|spend|consumer|demand/i.test(p.latest) && !/export|import/i.test(p.latest)).map(p => ({ c, p }))).slice(0, 2);
        grid.append(h('div.od-cell.od-gap', h('div.od-ct', h('b', JXC.cname(k)), h('span', 'No run of shop sales on file')),
          h('p', `No monthly or yearly run of what shoppers in ${JXC.cname(k)} spend on jewellery is on file.` + (said.length ? ' What its bodies have published most recently:' : '')),
          ...said.map(({ c, p }) => h('p.od-said', h('button.tag.gold', { type: 'button', onclick: () => CO.open(c) }, c.name.replace(/\s*\(.*\)$/, '')), ' ', p.latest, ' ', p.latest_url ? ext('source', p.latest_url) : null))));
      }
      ctx.sub(`${charts.length} countries with a run · each on its own scale`);
      ctx.foot(h('span', 'Each panel is the country’s main run of shoppers’ spending in the unit its publisher uses (gold jewellery demand is in tonnes). Scales differ panel to panel; compare the shape, not the height.'));
      return { resize: () => charts.forEach(c => c.resize()), destroy: () => charts.forEach(c => c.dispose()),
        table: () => ({ cols: [{ t: 'Country', l: 1 }, { t: 'Run', l: 1, wrap: 1 }, { t: 'Latest' }, { t: 'Period', l: 1 }, { t: 'Change on a year earlier, %', f: v => fmt.n(v, 1) }], rows: keys.map(k => headline(k)).filter(Boolean).map(s => { const x = stats(s); return [where(s), s.title, { v: x.L[1], t: val(x.L[1], s.unit) }, per(x.L[0]), x.chYear]; }) }) };
    },
  });

  JXC.define({
    id: 'odPuTable', code: 'TBL', title: 'Every reading: shoppers’ spending, country by country', kind: 'list', keys: 'retail readings table every country', w: 12, h: 8, minW: 4, minH: 5,
    render(ctx) {
      const rows = pulse().flatMap(s => s.points.map(p => ({ s, p }))).sort((a, b) => pk(b.p[0]) - pk(a.p[0]));
      if (!rows.length) { ctx.body.append(JXC.empty('Nothing on file', 'Shoppers’ spending figures appear here as releases are read.')); return {}; }
      const cols = [{ t: 'Country', l: 1 }, { t: 'What', l: 1, wrap: 1 }, { t: 'Period', l: 1 }, { t: 'Reading' }, { t: 'Unit', l: 1 }, { t: 'Kind', l: 1 }, { t: 'Source', l: 1 }];
      const mk = () => rows.map(({ s, p }) => [where(s), s.title, { v: pk(p[0]), t: per(p[0]) }, { v: p[1], t: val(p[1], s.unit) }, unitName(s.unit), { v: s.kind, el: JXC.kindTag(s.kind) }, { v: pubName(s), el: s.url ? ext(pubName(s), s.url) : h('span', pubName(s)) }]);
      ctx.body.append(h('div.dir-box', JXC.tableView(cols, mk(), { sort: 2 })));
      ctx.sub(`${rows.length} readings from ${pulse().length} runs · newest first`);
      ctx.foot(h('span', 'Every reading behind this screen, with the release it was read from.'));
      return { table: () => ({ cols: cols.map(c => ({ t: c.t, l: c.l, wrap: c.wrap })), rows: mk() }) };
    },
  });

  JXC.extraScreens.push({ id: 'pulse', tab: 'Retail pulse', name: 'Retail pulse: what shoppers spend', section: 'jw',
    desc: 'Jewellery only. What shoppers spend, country by country, from statistics bureaus and trade researchers: the newest reading, the change on a year earlier, and each country’s own trend.',
    bands: [[2, ['odPuUSA', 2], ['odPuCHN', 2], ['odPuHKG', 2], ['odPuIND', 2], ['odPuWLD', 2], ['odPuRuns', 2]], [6, ['odPuYoy', 7], ['odPuOcc', 5]], [9, ['odPuMulti', 12]], [8, ['odPuTable', 12]]], opts: { filters: [] } });

  /* ====================================================================== */
  /* 4. Producer countries: their own official numbers (natural only)       */
  /* ====================================================================== */
  const PRODUCERS = ['BWA', 'ZAF', 'CAN', 'LSO', 'TZA', 'RUS', 'AGO', 'NAM'];
  const ownRuns = k => SER.all().filter(s => s.iso === k && s.stage === 'association' && s.track === 'nat');
  const KP = RECS.filter(r => /^kp-2025-production-/.test(r.id));
  const kpOf = k => KP.find(r => r.iso === k) || null, kpWorld = w => KP.find(r => r.id === 'kp-2025-production-world-' + w) || null;
  const prMode = { v: store.get('od.prccy', 'local'), subs: new Set() };
  const setPrMode = v => { prMode.v = v; store.set('od.prccy', v); prMode.subs.forEach(f => { try { f(); } catch (e) { console.error(e); } }); };
  // A run in the reader's chosen money: local by default, US dollars at the latest rate on request.
  function inMoney(s) {
    if (prMode.v !== 'usd' || !isCcy(s.unit) || s.unit === 'USD') return { s, note: null };
    if (!(FX[s.unit] > 0)) return { s, note: `No US dollar rate for the ${CCYN[s.unit] || s.unit} is on file, so this run stays in ${s.unit}.` };
    return { s: Object.assign({}, s, { id: s.id + ':usd', unit: 'USD', points: s.points.map(p => [p[0], p[1] / FX[s.unit]]) }), note: `Converted from ${s.unit} at the latest rate on file (${dayY(FXDAY)}), not the rate of each period.` };
  }
  const isBody = c => !!c.pf && (/regulator|government|statistic/i.test((OR.typeOf && OR.typeOf(c)) || c.pf.org_type || '') || /statistic|central bank|bank of |ministry|state diamond|okavango|sodiam|endiama|gokhran|namdia|minfin|natural resources|mirempet|sadpmr/i.test(c.name || ''));
  const bodiesSaid = k => CO.all().filter(c => c.iso === k && isBody(c)).flatMap(c => (c.pf.publishes || []).filter(p => p.latest).map(p => ({ c, p }))).sort((a, b) => String(b.p.latest_date || '').localeCompare(String(a.p.latest_date || '')));
  const kpSrc = () => { const r = KP[0]; return r ? JXC.srcLink(r.src || 'Kimberley Process', r.url) : h('span', 'Kimberley Process'); };
  const kpLine = r => r ? h('div.od-kp', h('span.muted', 'Kimberley Process, ' + r.period + ':'), h('b.num', val(r.value, 'carats')), r.extra && isNum(r.extra.value_usd) ? h('span', val(r.extra.value_usd, 'USD')) : null, r.extra && isNum(r.extra.usd_per_carat) ? h('span', '$' + fmt.n(r.extra.usd_per_carat, 2) + ' a carat') : null, r.extra && r.extra.prior_volume_carats > 0 ? chEl((r.value / r.extra.prior_volume_carats - 1) * 100) : null, r.extra && r.extra.prior_period ? h('span.muted', 'carats on ' + r.extra.prior_period) : null) : null;

  function kpTile(id, title, w, f) {
    T.kpi({ id, title, get() {
      const r = kpWorld(w), sid = { volume: 'kp-production-volume-wld', value: 'kp-production-value-wld', 'usd-per-carat': 'kp-production-usd-per-carat-wld' }[w], s = SER.get(sid);
      if (!r) return { sub: 'nothing on file' };
      const pr = r.extra && r.extra.prior_value;
      return { value: f(r.value), unit: r.period, delta: pr > 0 ? (r.value / pr - 1) * 100 : undefined, vs: pr > 0 ? 'on ' + r.extra.prior_period : '', sub: 'world rough production, Kimberley Process', series: s ? s.points.map(p => [p[0], p[1]]) : [], bars: true, f, color: C.s2, xName: 'Year', yName: title,
        src: [h('span', 'Source: '), kpSrc(), JXC.kindTag('official')] };
    } });
  }
  kpTile('odPrKpVol', 'World rough production: carats', 'volume', v => val(v, 'carats'));
  kpTile('odPrKpVal', 'World rough production: value', 'value', v => val(v, 'USD'));
  kpTile('odPrKpCt', 'World rough production: value a carat', 'usd-per-carat', v => '$' + fmt.n(v, 2));
  T.kpi({ id: 'odPrOwn', title: 'Producer countries: with their own statistics on file', get() {
    const have = PRODUCERS.filter(k => ownRuns(k).length);
    return { value: have.length + ' of ' + PRODUCERS.length, unit: 'countries', sub: have.map(k => JXC.cname(k)).join(', '), series: PRODUCERS.map(k => [JXC.cname(k), ownRuns(k).length]), bars: true, f: v => fmt.n(v), color: C.s2, xName: 'Country', yName: 'Official runs on file',
      src: [h('span', 'Statistics offices, central banks, mines ministries and state diamond traders of each country, read from their own releases.')] };
  } });

  JXC.define({
    id: 'odPrMoney', code: 'CCY', title: 'Money on this screen: local currency or US dollars', open: false, keys: 'currency local us dollars convert', w: 4, h: 2, minW: 2, minH: 2,
    render(ctx) {
      const note = h('p.od-src');
      const paint = () => { clear(note).append(prMode.v === 'usd' ? `US dollars at the latest rate on file (${dayY(FXDAY)}), not the rate of each period. A run in a currency with no rate on file stays in its own currency.` : 'Each country’s own currency, as its statistics office publishes it.'); };
      ctx.body.append(h('div.od-tool.no-open', h('div.od-seg', JXC.seg([['local', 'Local currency'], ['usd', 'US dollars']], prMode.v, v => { setPrMode(v); paint(); }, 'Show money in')), note));
      paint(); return {};
    },
  });

  JXC.define({
    id: 'odPrKp', code: 'KP', title: 'Rough production by country: Kimberley Process, newest year', keys: 'kimberley process production country carats value', w: 7, h: 7, minW: 3, minH: 4,
    render(ctx) {
      let m = store.get('od.pr.kp', 'ct'); const box = JXC.X.chartBox(ctx); let rows = [];
      ctx.body.insertBefore(h('div.bar-ctl', JXC.seg([['ct', 'Carats'], ['usd', 'Value, US$'], ['ppc', 'US$ a carat']], m, v => { m = v; store.set('od.pr.kp', v); draw(); }, 'Measure')), ctx.body.firstChild);
      const pick = (r) => m === 'ct' ? r.value : m === 'usd' ? (r.extra || {}).value_usd : (r.extra || {}).usd_per_carat;
      const prior = (r) => { const x = r.extra || {}; return m === 'ct' ? x.prior_volume_carats : m === 'usd' ? x.prior_value_usd : x.prior_usd_per_carat; };
      const f = v => m === 'ct' ? val(v, 'carats') : m === 'usd' ? val(v, 'USD') : '$' + fmt.n(v, 2);
      function draw() {
        rows = KP.filter(r => r.iso && isNum(pick(r)) && pick(r) > 0).sort((a, b) => pick(b) - pick(a));
        if (!rows.length) { box.empty('Nothing on file', 'The Kimberley Process production table has not been read yet.'); ctx.tableChanged(); return; }
        const rs = rows.slice().reverse();
        box.show(E.base({ grid: { left: 10, right: 24, top: 8, bottom: 6 }, tooltip: E.axisTip(v => f(v)), xAxis: E.val({ axisLabel: { formatter: v => f(v) } }), yAxis: E.cat(rs.map(r => r.country || JXC.cname(r.iso)), { axisLabel: { interval: 0 } }), series: [E.hbar(f === null ? '' : ({ ct: 'Carats', usd: 'Value, US$', ppc: 'US$ a carat' })[m], rs.map(r => pick(r)), C.s2)] }));
        ctx.sub(`${rows.length} producing countries · ${rows[0].period} · ${({ ct: 'carats', usd: 'value in US dollars', ppc: 'value a carat' })[m]}`);
        ctx.tableChanged();
      }
      draw();
      ctx.foot(h('span', 'Source: '), kpSrc(), JXC.kindTag('official'), h('span', 'Each country’s own declaration to the Kimberley Process. Value is the declared value of the rough at the mine, not a sale price.'));
      return { resize: () => box.ch.resize(), destroy: () => box.ch.dispose(),
        table: () => ({ cols: [{ t: 'Country', l: 1 }, { t: 'Carats', f: v => val(v, 'carats') }, { t: 'Value, US$', f: v => val(v, 'USD') }, { t: 'US$ a carat', f: v => fmt.n(v, 2) }, { t: 'Change in carats on the year before, %', f: v => fmt.n(v, 1) }, { t: 'Year', l: 1 }],
          sort: 1, rows: KP.filter(r => r.iso).map(r => { const x = r.extra || {}; return [r.country || JXC.cname(r.iso), r.value, x.value_usd, x.usd_per_carat, x.prior_volume_carats > 0 ? (r.value / x.prior_volume_carats - 1) * 100 : null, r.period]; }) }) };
    },
  });

  JXC.define({
    id: 'odPrLatest', code: 'NOW', title: 'What their official bodies said most recently', keys: 'latest statement ministry central bank statistics producer', w: 5, h: 7, minW: 3, minH: 4,
    render(ctx) {
      const rows = PRODUCERS.flatMap(k => bodiesSaid(k).map(x => Object.assign({ k }, x))).sort((a, b) => String(b.p.latest_date || '').localeCompare(String(a.p.latest_date || '')));
      const box = h('div.scroll.rows'); ctx.body.append(box);
      if (!rows.length) box.append(JXC.empty('Nothing read yet', 'The newest statements of producer countries’ statistics offices and ministries appear here as they are read.'));
      for (const { k, c, p } of rows) box.append(h('div.row', h('span.tm', p.latest_date ? dayY(p.latest_date) : ''), h('div.bd', p.latest_url ? ext(p.latest, p.latest_url) : h('span.h', p.latest),
        h('div.m', h('span.tag', JXC.cname(k)), h('button.tag.gold', { type: 'button', onclick: () => CO.open(c) }, c.name.replace(/\s*\(.*\)$/, '')), h('span.tag', p.name)))));
      ctx.sub(`${rows.length} statements · newest first`);
      ctx.foot(h('span', 'The newest headline each body published, read on the page each line links to. Click a body for its page.'));
      return { table: () => ({ cols: [{ t: 'Date', l: 1 }, { t: 'Country', l: 1 }, { t: 'Body', l: 1 }, { t: 'Data set', l: 1 }, { t: 'What it says', l: 1, wrap: 1 }, { t: 'Read on', l: 1 }], sort: 0, rows: rows.map(({ k, c, p }) => [p.latest_date || '', JXC.cname(k), c.name, p.name, p.latest, { v: p.latest_url || '', el: p.latest_url ? ext('source', p.latest_url) : null }]) }) };
    },
  });

  function prCard(k) {
    const name = JXC.cname(k), cap = t => t.charAt(0).toUpperCase() + t.slice(1);
    const short = t => cap(t.replace(new RegExp('^' + name + '(\\s+|$)'), '').trim() || t);
    JXC.define({
      id: 'odPr' + k, code: k, title: name + ': its own diamond numbers', keys: 'producer official statistics ' + name, w: 6, h: 6, minW: 3, minH: 4,
      render(ctx) {
        const runs = ownRuns(k).sort((a, b) => freqRank(a.freq) - freqRank(b.freq) || stepOf(a).localeCompare(stepOf(b)) || a.title.localeCompare(b.title));
        let pick = store.get('od.pr.' + k, null); if (!runs.some(s => s.id === pick)) pick = runs[0] ? runs[0].id : null;
        const chips = h('div.od-chips.od-x.no-open'), head = h('div.od-head'), el = h('div.chart'), notes = h('div.od-notes'); let ch = null, cur = null;
        const kp = kpOf(k), said = bodiesSaid(k).slice(0, 2);
        const saidEls = () => said.map(({ c, p }) => h('p.od-said', h('button.tag.gold', { type: 'button', onclick: () => CO.open(c) }, c.name.replace(/\s*\(.*\)$/, '')), ' ', p.latest, p.latest_date ? h('span.muted', ' (' + dayY(p.latest_date) + ')') : null, ' ', p.latest_url ? ext('source', p.latest_url) : null));
        if (!runs.length) {
          ctx.body.append(h('div.od-none', h('p', h('b', `No run of ${name}’s own diamond statistics is on file.`), ' ' + (said.length ? 'Its official bodies have published figures in reports and statements, read below, but no series of them has been gathered yet.' : 'Nothing from its statistics office, central bank or mines ministry has been read yet.')),
            kpLine(kp), ...saidEls()));
          ctx.sub(kp ? 'Kimberley Process figure only' : 'nothing on file');
          ctx.foot(h('span', 'The Kimberley Process figure is the country’s own declaration. Source: '), kpSrc());
          return { table: () => kp ? { cols: [{ t: 'What', l: 1 }, { t: 'Reading' }, { t: 'Year', l: 1 }], rows: [['Rough production, carats', { v: kp.value, t: val(kp.value, 'carats') }, kp.period], ['Rough production, US$', { v: (kp.extra || {}).value_usd, t: val((kp.extra || {}).value_usd, 'USD') }, kp.period]] } : null };
        }
        ctx.body.append(chips, head, el, notes);
        ch = JXC.makeChart(el);
        // A click on a point opens the number inspector for that reading.
        if (ch.chart) ch.chart.on('click', p => { if (!cur || !JXC.inspect) return; const id = String(cur.id).replace(/:usd$/, ''), pt = (cur.points || []).find(q => per(q[0]) === p.name) || (cur.points || [])[p.dataIndex]; if (pt) JXC.inspect(id, pt[0]); });
        function draw() {
          clear(chips); clear(head); clear(notes);
          if (runs.length > 1) for (const s of runs) chips.append(h('button.od-chip' + (s.id === pick ? '.on' : ''), { type: 'button', 'aria-pressed': String(s.id === pick), onclick: () => { pick = s.id; store.set('od.pr.' + k, pick); draw(); } }, short(s.title)));
          const raw = SER.get(pick), mm = inMoney(raw), s = mm.s, x = stats(s);
          head.append(h('b.num', val(x.L[1], s.unit)), h('span', per(x.L[0])), x.Y ? h('span', chEl(x.chYear, x.rate), h('span.muted', ' on ' + per(x.Y[0]))) : x.Pr ? h('span', chEl(x.chPrev, x.rate), h('span.muted', ' on ' + per(x.Pr[0]))) : null, h('span.od-pub', pubBtn(raw), JXC.kindTag(raw.kind)));
          ch.set(runOpt(s, C.s2), true);
          if (mm.note) notes.append(h('p.od-src', mm.note));
          if (kp) notes.append(kpLine(kp));
          notes.append(...saidEls());
          cur = s;
          ctx.sub(`${runs.length} ${runs.every(r => r.kind === 'official') ? 'official ' : ''}${runs.length === 1 ? 'run' : 'runs'} · ${s.title}`);
          ctx.foot(h('span', 'Source: ', JXC.srcLink(raw.src || pubName(raw), raw.url)), raw.note ? h('span', raw.note) : null, h('span', mm.note || 'Shown as published.'));
          ctx.tableChanged();
        }
        draw(); prMode.subs.add(draw);
        return { resize: () => ch.resize(), destroy: () => { prMode.subs.delete(draw); ch.dispose(); },
          table: () => cur ? { cols: [{ t: 'Period', l: 1 }, { t: cur.title + ' (' + unitName(cur.unit) + ')', f: v => val(v, cur.unit) }, { t: 'Read from', l: 1 }], rows: JXC.cal.fill(cur.points.map(p => p[0])).map(k => { const p = cur.points.find(q => String(q[0]) === k); return p ? [per(p[0]), p[1], (u => ({ v: u || '', el: u ? ext('source', u) : null }))(SER.srcFor(SER.get(String(cur.id).replace(/:usd$/, '')) || cur, p[0]))] : [per(k), null, 'not on file']; }), lin: JXC.cal.fill(cur.points.map(p => p[0])).map(k => cur.points.some(q => String(q[0]) === k) ? SER.lin([SER.get(String(cur.id).replace(/:usd$/, '')) || cur], k) : null) } : null };
      },
    });
  }
  PRODUCERS.forEach(prCard);

  JXC.define({
    id: 'odPrTable', code: 'TBL', title: 'Every official reading from the producer countries', kind: 'list', keys: 'producer official readings table', w: 12, h: 8, minW: 4, minH: 5,
    render(ctx) {
      const box = h('div.dir-box'); ctx.body.append(box); let rows = [];
      const cols = [{ t: 'Country', l: 1 }, { t: 'What', l: 1, wrap: 1 }, { t: 'Period', l: 1 }, { t: 'Reading' }, { t: 'Unit', l: 1 }, { t: 'Publisher', l: 1 }, { t: 'Kind', l: 1 }];
      function draw() {
        rows = PRODUCERS.flatMap(k => ownRuns(k).map(raw => ({ raw, s: inMoney(raw).s }))).flatMap(({ raw, s }) => s.points.map(p => [JXC.cname(raw.iso), raw.title, { v: pk(p[0]), t: per(p[0]) }, { v: p[1], t: val(p[1], s.unit) }, unitName(s.unit), { v: pubName(raw), el: raw.url ? ext(pubName(raw), raw.url) : h('span', pubName(raw)) }, { v: raw.kind, el: JXC.kindTag(raw.kind) }]));
        clear(box).append(rows.length ? JXC.tableView(cols, rows, { sort: 2 }) : JXC.empty('Nothing on file', 'Producer countries’ own statistics appear here as they are read.'));
        ctx.sub(`${rows.length} readings · ${prMode.v === 'usd' ? 'money in US dollars at the latest rate' : 'money in local currency'}`); ctx.tableChanged();
      }
      draw(); prMode.subs.add(draw);
      ctx.foot(h('span', 'Every reading from the producer countries’ own statistics, linked to the release it was read from. Switch the money at the top of the screen.'));
      return { destroy: () => prMode.subs.delete(draw), table: () => ({ cols, rows }) };
    },
  });

  JXC.extraScreens.push({ id: 'producers', tab: 'Producer countries', name: 'Producer countries: their own numbers', section: 'nat', before: 'natCut',
    desc: 'Natural diamonds only. The official figures that producing countries publish themselves, beside each country’s Kimberley Process declaration. Money in local currency, or in US dollars at the latest rate on file.',
    bands: [[2, ['odPrMoney', 4], ['odPrKpVol', 2], ['odPrKpVal', 2], ['odPrKpCt', 2], ['odPrOwn', 2]], [7, ['odPrKp', 7], ['odPrLatest', 5]], [7, ['odPrBWA', 6], ['odPrZAF', 6]], [7, ['odPrCAN', 6], ['odPrLSO', 6]], [7, ['odPrTZA', 6], ['odPrRUS', 6]], [7, ['odPrAGO', 6], ['odPrNAM', 6]], [8, ['odPrTable', 12]]], opts: { filters: [] } });

  /* ====================================================================== */
  /* 5. Price trackers                                                      */
  /* ====================================================================== */
  // Price measures from the official US price programmes in macro.js, in the same shape as the library's runs.
  const MAC_BAND = { imp_diamonds: 'nat', imp_gem_diamonds: 'mixed', cpi_jewelry: 'jw', cpi_jw_watches: 'jw', ppi_jewelry_mfg: 'jw', ppi_jewelry_products: 'jw', ppi_gold_jewelry: 'jw', ppi_jewelry_retail: 'jw', imp_ch71: 'jw', imp_gold: 'jw' };
  let TRK_RUNS = null;
  function trkRuns() {
    if (TRK_RUNS) return TRK_RUNS;
    const out = [];
    for (const m of metas()) {
      const s = m.s; if (!(m.step === 'price' || s.id === 'kp-production-usd-per-carat-wld')) continue;
      const band = s.track === 'lab' ? 'lab' : s.track === 'nat' ? 'nat' : s.track === 'jw' ? 'jw' : 'mixed';
      out.push({ s, band });
    }
    for (const [k, band] of Object.entries(MAC_BAND)) {
      const x = MAC[k]; if (!x || !(x.pts || []).length) continue;
      const s = { id: 'macro:' + k, title: x.title, unit: 'index', freq: x.freq === 'A' ? 'year' : 'month', kind: 'official', src: x.src, url: x.url, note: x.what || '', entity: x.src, iso: 'USA', track: band, points: x.pts.filter(p => isNum(p[1])).map(p => [String(p[0]), p[1]]) };
      if (s.points.length >= 2) out.push({ s, band });
    }
    return (TRK_RUNS = out);
  }
  // Whether the reading behind a run is free or paid, from what its publisher lists.
  const STOP = new Set(['diamond', 'diamonds', 'price', 'prices', 'index', 'monthly', 'change', 'level', 'average', 'quarter', 'year', 'carat', 'with', 'from', 'by', 'the', 'and']);
  const accMemo = new Map();
  function accessOf(s) {
    if (accMemo.has(s.id)) return accMemo.get(s.id);
    const host = hostOf(s.url), c = pubOf(s), pubs = c ? ((OR.pubsFor && OR.pubsFor(c)) || (c.pf && c.pf.publishes) || []) : [];
    const words = key(s.title).split(' ').filter(w => w.length > 2 && !STOP.has(w));
    let best = null, bs = 0;
    for (const p of pubs) { const kk = key(p.name + ' ' + (p.what || '')); const sc = words.filter(w => kk.includes(w)).length + (host && hostOf(p.url) === host ? 2 : 0) + (/price|index|rapi/i.test(p.name) ? 1 : 0); if (sc > bs) { bs = sc; best = p; } }
    let r = best && bs >= 2 ? { access: best.access, name: best.name } : null;
    if (!r) { const src = (PF.sources || []).find(x => host && hostOf(x.url) === host); if (src) r = { access: src.access, name: src.name }; }
    accMemo.set(s.id, r); return r;
  }
  const accTag = a => !a ? h('span.tag', 'Access not stated') : h('span.tag.' + (a === 'free' ? 'k-official' : /^free/.test(a) ? 'k-company' : 'k-estimate'), a === 'members' ? 'Members only' : a.charAt(0).toUpperCase() + a.slice(1));
  // Price lists and indexes their publishers list, with what they say now.
  let LISTS = null;
  function lists() {
    if (LISTS) return LISTS;
    const out = [], seen = new Set();
    for (const c of CO.all()) {
      if (!c.pf) continue;
      const pubs = (OR.pubsFor && OR.pubsFor(c)) || c.pf.publishes || [];
      for (const p of pubs) {
        const n = p.name || ''; if (/news|announcement|results|statement/i.test(n) || !(/price|\brates?\b/i.test(n) || (/\bindex\b|\bindexes\b/i.test(n) && !/volume|production|investment/i.test(n)))) continue;
        const k = c.id + '|' + key(n); if (seen.has(k)) continue; seen.add(k);
        const t = n + ' ' + (p.what || '');
        const band = /lab[- ]?grown|\blgd\b|laboratory/i.test(t) && !/natural/i.test(t) ? 'lab' : c.pf.track === 'lab-grown' ? 'lab' : c.pf.track === 'natural' ? 'nat' : c.pf.track === 'jewellery' ? 'jw' : /natural/i.test(t) && !/lab/i.test(t) ? 'nat' : 'mixed';
        out.push({ c, p, band });
      }
    }
    return (LISTS = out);
  }
  const BANDS = { nat: ['Natural diamonds', C.s2], lab: ['Lab-grown diamonds', C.s1], mixed: ['Both kinds, or not split', C.ink_2], jw: ['Jewellery and metal', C.s3] };
  const trkSrc = () => [h('span', 'Price indexes and trackers from their publishers, each linked to its release; paid price lists show no reading.')];
  T.kpi({ id: 'odTrkRuns', title: 'Price runs: on file', get() {
    const r = trkRuns(); return { value: fmt.n(r.length), unit: 'runs', sub: Object.keys(BANDS).map(b => `${r.filter(x => x.band === b).length} ${BANDS[b][0].toLowerCase()}`).join(' · '), series: Object.keys(BANDS).map(b => [BANDS[b][0], r.filter(x => x.band === b).length]), bars: true, f: v => fmt.n(v), color: C.s4, xName: 'Band', yName: 'Runs', src: trkSrc() };
  } });
  T.kpi({ id: 'odTrkLists', title: 'Price lists and indexes: listed', get() {
    const l = lists(), fr = l.filter(x => x.p.access === 'free').length, part = l.filter(x => /^free./.test(x.p.access || '')).length;
    return { value: fmt.n(l.length), unit: 'listed', sub: `${fr} free · ${part} part free · ${l.length - fr - part} paid or members only`, series: Object.keys(BANDS).map(b => [BANDS[b][0], l.filter(x => x.band === b).length]), bars: true, f: v => fmt.n(v), color: C.s4, xName: 'Band', yName: 'Price lists and indexes', src: trkSrc() };
  } });
  // Both lead tiles show the same measure, the change on a year earlier, so natural and lab-grown are read side by side
  // and a price level is never set against a growth rate: as published where the publisher states it, otherwise worked
  // out from a price index's levels. Average realised prices per carat move with the mix of goods sold, so they do not lead.
  const isYoyRun = s => isChange(s) && /year earlier|year on year|year over year|\byoy\b|calendar year|full-year/i.test(s.title || '');
  const isIndexRun = s => !isRate(s) && (/^index/i.test(s.unit || '') || /price index/i.test(s.title || ''));
  function yoyOf(s) {
    if (isYoyRun(s)) { const L = last(s); return { v: L[1], p: L[0], how: 'as published' }; }
    if (isIndexRun(s)) { const x = stats(s); return isNum(x.chYear) && x.Y ? { v: x.chYear, p: x.L[0], how: 'worked out from the index levels, ' + per(x.L[0]) + ' against ' + per(x.Y[0]) } : null; }
    return null;
  }
  function yoyTile(id, title, band) {
    T.kpi({ id, title, get() {
      const c = trkRuns().filter(x => x.band === band).map(x => ({ s: x.s, y: yoyOf(x.s) })).filter(x => x.y).sort((a, b) => pk(b.y.p) - pk(a.y.p) || kindRank(a.s.kind) - kindRank(b.s.kind))[0];
      if (!c) return { sub: 'no price index or published yearly change on file' };
      const s = c.s, m = new Map(s.points);
      const series = isYoyRun(s) ? s.points.map(p => [per(p[0]), p[1]]) : s.points.map(p => { const b = m.get(back1(p[0])); return b > 0 ? [per(p[0]), Math.round((p[1] / b - 1) * 1000) / 10] : null; }).filter(Boolean);
      return { value: fmt.pct(c.y.v), unit: per(c.y.p), vs: 'on a year earlier, ' + c.y.how, sub: s.title, series, bars: true, f: v => fmt.pct(v), color: BANDS[band][1], xName: 'Period', yName: 'Change on a year earlier, %',
        src: [h('span', 'Source: ', JXC.srcLink(s.src || pubName(s), SER.srcFor(s, c.y.p) || s.url)), JXC.kindTag(s.kind), h('span', 'Both lead tiles show the change on a year earlier so natural and lab-grown can be read side by side. They measure different baskets: this one is ' + s.title + '.')] };
    } });
  }
  yoyTile('odTrkNatNow', 'Natural prices: change on a year earlier', 'nat');
  yoyTile('odTrkLabNow', 'Lab-grown prices: change on a year earlier', 'lab');

  // A band of price runs: the chosen one charted on top, every run listed below with its latest reading and access.
  function trkBoard(id, title, band, hh) {
    JXC.define({
      id, code: 'PRC', title, kind: 'list', keys: 'price index tracker ' + BANDS[band][0], w: 7, h: hh || 7, minW: 3, minH: 5,
      render(ctx) {
        const rs = trkRuns().filter(x => x.band === band).map(x => x.s).sort((a, b) => kindRank(a.kind) - kindRank(b.kind) || pk(last(b)[0]) - pk(last(a)[0]));
        if (!rs.length) { ctx.body.append(JXC.empty('No price run on file', band === 'lab' ? 'No free, regularly published run of lab-grown prices has been gathered yet. The price lists that exist are listed beside this card.' : 'Nothing in this band has been gathered yet.')); ctx.sub('nothing on file'); return {}; }
        let pick = store.get('od.trk.' + id, null); if (!rs.some(s => s.id === pick)) pick = rs[0].id;
        const el = h('div.chart.od-tch'), cap = h('div.od-head'), list = h('div.scroll.od-trk'); ctx.body.append(cap, el, list);
        const ch = JXC.makeChart(el);
        function draw() {
          const s = rs.find(x => x.id === pick), x = stats(s); clear(cap); clear(list);
          cap.append(h('span.od-capt', s.title), h('span.od-pub', pubBtn(s), accTag((accessOf(s) || {}).access)));
          ch.set(runOpt(s, BANDS[band][1]), true);
          for (const r of rs) {
            const y = stats(r), a = accessOf(r), chg = isChange(r);
            list.append(h('button.od-trow' + (r.id === pick ? '.on' : ''), { type: 'button', 'aria-pressed': String(r.id === pick), onclick: () => { pick = r.id; store.set('od.trk.' + id, pick); draw(); } },
              h('span.od-t', r.title, h('small', pubName(r) + ' · ' + (FREQ[r.freq] || r.freq))),
              h('span.od-v', h('b.num', val(y.L[1], r.unit)), h('small', per(y.L[0]))),
              h('span.od-c', chg ? h('small', 'the change itself') : [chEl(isNum(y.chYear) ? y.chYear : y.chPrev, y.rate), h('small', isNum(y.chYear) ? 'on a year earlier' : y.Pr ? 'on ' + per(y.Pr[0]) : '')]),
              h('span.od-sp', JXC.spark(r.points.map(p => p[1]), { w: 56, h: 18, color: BANDS[band][1] })), h('span.od-k', accTag((a || {}).access))));
          }
          ctx.sub(`${rs.length} ${rs.length === 1 ? 'run' : 'runs'} · ${s.title}`);
          ctx.foot(h('span', 'Source: ', JXC.srcLink(s.src || pubName(s), s.url)), JXC.kindTag(s.kind), s.note ? h('span', s.note) : null, h('span', 'Access is what the publisher lists for this data set.'));
          ctx.tableChanged();
        }
        draw();
        return { resize: () => ch.resize(), destroy: () => ch.dispose(),
          table: () => ({ cols: [{ t: 'Run', l: 1, wrap: 1 }, { t: 'Publisher', l: 1 }, { t: 'How often', l: 1 }, { t: 'Latest' }, { t: 'Period', l: 1 }, { t: 'Change on the period before', f: v => fmt.n(v, 1) }, { t: 'Change on a year earlier', f: v => fmt.n(v, 1) }, { t: 'Access', l: 1 }, { t: 'Source', l: 1 }],
            rows: rs.map(r => { const y = stats(r), a = accessOf(r); return [r.title, pubName(r), FREQ[r.freq] || r.freq, { v: y.L[1], t: val(y.L[1], r.unit) }, per(y.L[0]), isChange(r) ? null : y.chPrev, isChange(r) ? null : y.chYear, a ? a.access : 'not stated', { v: r.url || '', el: r.url ? ext('source', r.url) : null }]; }) }) };
      },
    });
  }
  function listCard(id, title, band, w, hh) {
    JXC.define({
      id, code: 'LST', title, kind: 'list', keys: 'price list index access free paid ' + BANDS[band][0], w: w || 5, h: hh || 7, minW: 3, minH: 4,
      render(ctx) {
        const ls = lists().filter(x => x.band === band).sort((a, b) => (b.p.latest ? 1 : 0) - (a.p.latest ? 1 : 0) || String(b.p.latest_date || '').localeCompare(String(a.p.latest_date || '')));
        if (!ls.length) { ctx.body.append(JXC.empty('No price list on file', 'No publisher of this kind of price list has been researched yet.')); ctx.sub('nothing on file'); return {}; }
        const box = h('div.scroll.rows'); ctx.body.append(box);
        for (const { c, p } of ls) box.append(h('div.row', h('div.bd', p.url ? ext(p.name, p.url) : h('span.h', p.name),
          p.latest ? h('div.od-said', p.latest, p.latest_date ? h('span.muted', ' (' + dayY(p.latest_date) + ')') : null, p.latest_url ? [' ', ext('source', p.latest_url)] : null) : h('div.od-said.muted', /^free/.test(p.access || '') ? 'No reading read yet.' : 'Behind a paywall or login: no reading shown.'),
          h('div.m', h('button.tag.gold', { type: 'button', onclick: () => CO.open(c) }, c.name.replace(/\s*\(.*\)$/, '')), accTag(p.access), p.frequency ? h('span.tag', p.frequency) : null))));
        ctx.sub(`${ls.length} listed · ${ls.filter(x => x.p.latest).length} with a current reading`);
        ctx.foot(h('span', 'What each publisher lists: how often, whether it is free, and the newest headline number read on the page each line links to.'));
        return { table: () => ({ cols: [{ t: 'Price list or index', l: 1 }, { t: 'Publisher', l: 1 }, { t: 'How often', l: 1 }, { t: 'Access', l: 1 }, { t: 'What it says now', l: 1, wrap: 1 }, { t: 'As of', l: 1 }, { t: 'Link', l: 1 }],
          rows: ls.map(({ c, p }) => [p.name, c.name, p.frequency || '', p.access || '', p.latest || '', p.latest_date || '', { v: p.url || '', el: p.url ? ext('page', p.url) : null }]) }) };
      },
    });
  }
  hd('odHdNat', 'Natural diamonds', 'Price indexes and trackers for natural stones only.');
  trkBoard('odTrkNat', 'Natural diamond prices: every run on file', 'nat', 8);
  listCard('odTrkNatList', 'Natural price lists and indexes: who publishes them', 'nat', 5, 8);
  hd('odHdLab', 'Lab-grown diamonds', 'Price indexes and trackers for lab-grown stones only.');
  trkBoard('odTrkLab', 'Lab-grown diamond prices: every run on file', 'lab', 6);
  listCard('odTrkLabList', 'Lab-grown price lists and indexes: who publishes them', 'lab', 5, 6);
  hd('odHdMixed', 'Services that price both, and measures that do not split them', 'Each service keeps its natural and lab-grown lists apart; nothing here is drawn on one chart.');
  trkBoard('odTrkMixed', 'Diamond price measures that do not split natural from lab-grown', 'mixed', 6);
  listCard('odTrkBoth', 'Price services that cover both kinds', 'mixed', 7, 6);
  hd('odHdJw', 'Jewellery and metal', 'What shoppers, makers and importers pay: official US price indexes and the metal rate lists.');
  trkBoard('odTrkJw', 'Jewellery prices: official price indexes', 'jw', 7);
  listCard('odTrkJwList', 'Metal and jewellery rate lists: who publishes them', 'jw', 5, 7);

  JXC.extraScreens.push({ id: 'trackers', tab: 'Price trackers', name: 'Price trackers', section: 'news',
    desc: 'Every price index and price tracker on file, natural and lab-grown in separate bands: the newest reading, the change, the run charted, who publishes it and whether it is free.',
    bands: [[2, ['odTrkRuns', 3], ['odTrkLists', 3], ['odTrkNatNow', 3], ['odTrkLabNow', 3]], [1, ['odHdNat', 12]], [8, ['odTrkNat', 7], ['odTrkNatList', 5]], [1, ['odHdLab', 12]], [6, ['odTrkLab', 7], ['odTrkLabList', 5]], [1, ['odHdMixed', 12]], [6, ['odTrkMixed', 5], ['odTrkBoth', 7]], [1, ['odHdJw', 12]], [7, ['odTrkJw', 7], ['odTrkJwList', 5]]], opts: { filters: [] } });
})();
