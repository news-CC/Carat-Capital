/* Companies: one list of every company the terminal knows (listed, private, and researched profiles), the directory
   cards built on that list, and the company page that opens on top of any screen when a company is clicked.
   Nothing here is estimated: a field with no source on file is left empty and the page says so. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, C, E, store } = JXC;
  const D = JXC.data || {}, M = D.markets || { equities: [] }, R = D.research || {}, PF = D.profiles || {}, NEWS = D.news || { items: [] };
  const EQ = (M.equities || []).filter(e => e.kind === 'eq' || e.seg), PV = R.companies || [], PROFILES = PF.profiles || [];
  if (D.research && !D.research.series) D.research.series = PF.series || [];   // one place to read research series from

  /* ---------- the two ways every company is sorted: which diamonds it deals in, and its step in the chain ---------- */
  const TRACKS = { lab: { name: 'Lab-grown', color: C.s1 }, nat: { name: 'Natural', color: C.s2 }, jw: { name: 'Jewellery', color: C.s3 }, both: { name: 'Natural and lab-grown', color: C.ink_3 } };
  const STAGES = [['mining', 'Mining'], ['growing', 'Growing'], ['cutting', 'Cutting and polishing'], ['grading', 'Grading and services'], ['trading', 'Trading'], ['technology', 'Machines and technology'], ['retail', 'Brands and retail'], ['luxury', 'Luxury houses'], ['association', 'Trade bodies and exchanges'], ['finance', 'Investors and lenders']];
  const stageName = k => (STAGES.find(s => s[0] === k) || [0, k || ''])[1];
  const trackName = k => (TRACKS[k] || { name: k || '' }).name;
  const SEG_MAP = { 'Mining': ['nat', 'mining'], 'Cutting and polishing': ['nat', 'cutting'], 'Lab-grown grower': ['lab', 'growing'], 'Lab-grown brand or retailer': ['lab', 'retail'], 'Jewellery retailer': ['jw', 'retail'], 'Luxury house': ['jw', 'luxury'], 'Grading and services': ['both', 'grading'], 'Trading platform': ['both', 'trading'], 'Technology and equipment': ['both', 'technology'], 'Trade body or regulator': ['both', 'association'], 'Investor or financier': ['both', 'finance'] };
  const EQ_MAP = { miners: ['nat', 'mining'], lgd: ['lab', 'growing'], services: ['both', 'grading'], luxury: ['jw', 'luxury'] };
  const PF_TRACK = { 'lab-grown': 'lab', natural: 'nat', jewellery: 'jw', both: 'both' };
  const norm = s => String(s || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/&/g, ' and ').replace(/\b(ltd|limited|inc|corp|corporation|plc|co|company|group|holdings?|sa|ag|nv|pvt|private|llc|llp|the)\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
  const first = s => { const m = /^(.+?[.!?])(\s|$)/.exec(String(s || '')); return m ? m[1] : String(s || ''); };

  const list = [], byKey = new Map();
  const put = (c, ...keys) => keys.forEach(k => { if (k && !byKey.has(k)) byKey.set(k, c); });
  for (const e of EQ) { const c = { id: e.s, sym: e.s, eq: e }; list.push(c); put(c, 's:' + e.s.toLowerCase(), 'i:' + e.s.toLowerCase(), 'n:' + norm(e.n), ...(e.alias || []).map(a => 'n:' + norm(a))); }
  // A shared ticker joins a record to the listed company only when the names agree. A brand, mine or acquisition filed
  // under its owner's ticker (James Allen and Blue Nile under Signet, Harry Winston under Swatch, CaratLane under Titan)
  // stays its own entry, linked to the owner, so it never lends the owner its purchase price, status or figures.
  // A division or business line named after the company (Titan's jewellery division, Richemont's jewellery maisons) joins.
  const normAll = s => norm(String(s || '').replace(/[()]/g, ' '));
  // A listed company's aliases mix its own names with its brands' names (kept for matching news): only its own names
  // count here. An own name is part of the company name ('Signet', 'De Beers') or its initials ('IGI').
  const ownNames = e => { const base = normAll(e.n), ini = base.split(' ').filter(Boolean).map(w => w[0]).join('');
    return [e.n, ...(e.alias || []).filter(a => { const k = norm(a); return !!k && (base.includes(k) || k.includes(norm(e.n)) || (/^[A-Z]{2,6}$/.test(String(a).trim()) && ini.startsWith(k))); })]; };
  const sameAs = (e, ...names) => {
    const keys = ownNames(e).flatMap(n => [norm(n), normAll(n)]).filter(k => k.length >= 3);
    // The owner named in brackets ("Blue Nile (Signet Jewelers)") does not make the brand the owner, and a body named
    // after the company ("De Beers Institute of Diamonds") is a separate organisation, not a division.
    const body = /\b(institute|foundation|academy|school|council|exchange|bourse|trust|centre|center|association|laboratory|lab)\b/;
    return names.filter(Boolean).some(n => { const a = norm(n), b = normAll(n);
      return keys.some(k => a === k || b === k || (a.length >= 3 && a.startsWith(k + ' ') && !body.test(a.slice(k.length))) || (a.length >= 3 && k.startsWith(a + ' ')) || (a.length >= 6 && k.includes(a))); });
  };
  // Strictly the listed company itself, not a part of it: only then may a researched record set its status.
  const strictlySame = (e, n) => !!n && norm(n) === norm(e.n) && !/\(/.test(String(n));
  for (const p of PV) {
    let c = (p.sym && byKey.get('s:' + String(p.sym).toLowerCase())) || null, owner = null;
    if (c && c.eq && !sameAs(c.eq, p.name)) { owner = c.eq.s; c = null; }
    if (!c) { c = { id: p.id || norm(p.name).replace(/ /g, '-') }; if (owner) { c.ownerSym = owner; byKey.set('n:' + norm(p.name), c); } list.push(c); }
    c.pv = p; put(c, 'i:' + String(p.id || '').toLowerCase(), 'n:' + norm(p.name));
  }
  const tick = t => String(t || '').toLowerCase();
  for (const f of PROFILES) {
    const t = f.sym || (f.listed && f.listed.ticker);
    let cs = (t && byKey.get('s:' + tick(t))) || null, owner = null;
    if (cs && cs.eq && !sameAs(cs.eq, f.name, ...(f.aka || []))) { owner = cs.eq.s; cs = null; }
    // A name can point at a listed owner through one of its brand aliases: such a match only counts if the names agree.
    const fits = x => !!x && !(x.eq && !sameAs(x.eq, f.name, ...(f.aka || [])));
    const cp = [f.pv && byKey.get('i:' + tick(f.pv)), byKey.get('i:' + tick(f.id)), byKey.get('n:' + norm(f.name)), ...(f.aka || []).filter(a => norm(a).length >= 5).map(a => byKey.get('n:' + norm(a)))].find(fits) || null;
    let c = cs || cp;
    // The same firm on file twice (once from its listing, once from the ledger) becomes one entry.
    // A brand or part of the group linked from the listed company's profile (Blue Nile from Signet's, Tiffany from LVMH's)
    // stays its own entry: only a record whose names agree with the listing is folded in.
    if (cs && cp && cs !== cp) {
      const other = [cp.pv && cp.pv.name, cp.pf && cp.pf.name].filter(Boolean);
      if (!cs.eq || !other.length || sameAs(cs.eq, ...other)) { if (!cs.pv && cp.pv) cs.pv = cp.pv; if (!cs.pf && cp.pf) cs.pf = cp.pf; for (const [k, v] of byKey) if (v === cp) byKey.set(k, cs); const i = list.indexOf(cp); if (i >= 0) list.splice(i, 1); }
      c = cs;
    }
    if (!c) { c = { id: f.id || norm(f.name).replace(/ /g, '-') }; if (owner) { c.ownerSym = owner; byKey.set('n:' + norm(f.name), c); } list.push(c); }
    const rank = x => (x.depth === 'deep' ? 1000 : 0) + (x.figures || []).length + (x.history || []).length;
    if (!c.pf || rank(f) > rank(c.pf)) c.pf = f;
    put(c, 'i:' + tick(f.id), 'n:' + norm(f.name), ...(f.aka || []).map(a => 'n:' + norm(a)));
  }
  for (const c of list) {
    const e = c.eq, p = c.pv, f = c.pf;
    let ts = (p && SEG_MAP[p.seg]) || (e && (EQ_MAP[e.seg] || ['jw', 'retail'])) || ['jw', 'retail'];
    // A firm that only does lab-grown is a lab-grown firm whatever it is filed under. A natural-diamond firm with a
    // lab-grown arm stays a natural firm (the arm, where it has its own profile, is listed under lab-grown).
    if (p && !f && p.lgd === 'pure-play' && ts[0] !== 'lab') ts = ['lab', ts[1]];
    c.alsoLab = !!(p && (p.lgd === 'significant' || p.lgd === 'small') && ts[0] !== 'lab');
    c.track = (f && PF_TRACK[f.track]) || ts[0]; c.stage = (f && f.stage && stageName(f.stage) !== f.stage ? f.stage : null) || ts[1];
    // A shop or a luxury house that sells both kinds of stone is a jewellery business, not a diamond-trade one.
    // A lab-grown brand stays under lab-grown; every other shop or house is jewellery, whichever stones it favours.
    if (c.track !== 'lab' && (c.stage === 'retail' || c.stage === 'luxury')) c.track = 'jw';
    c.name = (e && e.n) || (f && f.name) || (p && p.name) || c.id;
    c.trackName = trackName(c.track); c.stageName = stageName(c.stage); c.also = (f && f.also) || [];
    c.iso = (f && f.hq_iso3) || (p && p.iso) || (e && e.c) || null; c.city = (f && f.hq_city) || (p && p.city) || (e && e.city) || null;
    c.ll = (f && isNum(f.lat) && isNum(f.lon) ? [f.lat, f.lon] : null) || (p && p.ll) || (e && e.ll) || null;
    // A part of a listed group (a brand, mine or acquisition filed under the owner's ticker) is not itself listed.
    c.listed = !!e || (!c.ownerSym && !!(f && f.listed && f.listed.ticker)); c.ticker = (e && e.s) || (c.listed && f && f.listed && f.listed.ticker) || null;
    // A listed company's status comes from a record only when that record is the company itself: a closed mine or a
    // business up for sale does not make the listed group closed or for sale.
    c.status = String((e ? ((f && strictlySame(e, f.name) && f.status) || (p && strictlySame(e, p.name) && p.status)) : ((f && f.status) || (p && p.status))) || 'operating').toLowerCase();
    c.revUsd = e && isNum(e.revUsd) ? e.revUsd : p && isNum(p.revUsd) ? p.revUsd : null; c.mcapUsd = e && isNum(e.mcapUsd) ? e.mcapUsd : null; c.valUsd = p && isNum(p.valUsd) ? p.valUsd : null;
    c.emp = (e && e.employees) || (p && p.emp) || null;
    c.what = (f && first(f.summary)) || (p && p.what) || (e && e.note) || '';
    c.seg = (p && p.seg) || (e && JXC.segName ? JXC.segName(e.seg, true) : '') || '';
    c.deep = !!(f && f.depth === 'deep'); c.depth = c.deep ? 2 : f ? 1 : 0;
    c.size = Math.max(c.revUsd || 0, c.mcapUsd || 0, c.valUsd || 0);
    const names = [c.name, f && f.name, p && p.name, ...((f && f.aka) || []), ...((e && e.alias) || [])].filter(Boolean).map(n => String(n).replace(/\(.*?\)/g, ' ').trim()).filter(n => n.length >= 3);
    c.names = [...new Set(names)];
  }
  const inTrack = (c, t) => !t || t === 'all' || c.track === t || (c.track === 'both' && (t === 'lab' || t === 'nat'));
  const get = key => { if (!key) return null; if (typeof key === 'object') return key; const k = String(key).toLowerCase(); return byKey.get('i:' + k) || byKey.get('s:' + k) || byKey.get('n:' + norm(key)) || null; };

  /* ---------- formatting a sourced figure ---------- */
  const CCY = { USD: '$', INR: '₹', EUR: '€', GBP: '£', HKD: 'HK$', CNY: 'CN¥', JPY: '¥', CAD: 'C$', AUD: 'A$', SGD: 'S$', ILS: '₪', RUB: '₽', THB: '฿', BWP: 'BWP ', ZAR: 'R ', CHF: 'CHF ', AED: 'AED ', DKK: 'DKK ', SEK: 'SEK ', NOK: 'NOK ', KRW: '₩', MYR: 'RM ', SAR: 'SAR ', TRY: '₺', PLN: 'PLN ', BRL: 'R$', NAD: 'N$', ANG: 'ANG ', LKR: 'LKR ', IDR: 'Rp ', PHP: '₱', VND: '₫' };
  const figValue = f => {
    if (!f || !isNum(f.value)) return f && f.text ? f.text : '–';
    const u = String(f.unit || '').trim(), v = f.value, cc = u.toUpperCase();
    const cq = /^([A-Z]{3})\s*\((.+)\)$/.exec(u);
    if (cq) return (CCY[cq[1]] || cq[1] + ' ') + fmt.compact(Math.abs(v)) + ' (' + cq[2] + ')';
    if (CCY[cc]) return (v < 0 ? '−' : '') + CCY[cc] + fmt.compact(Math.abs(v));
    if (/^[A-Z]{3}$/.test(u)) return u + ' ' + fmt.compact(v);
    const per = /^([A-Z]{3}) per (.+)$/.exec(u); if (per && !/carat/i.test(per[2])) return (CCY[per[1]] || per[1] + ' ') + (Math.abs(v) >= 1e5 ? fmt.compact(v) : fmt.n(v, v % 1 ? 2 : 0)) + ' per ' + per[2];
    if (/^(times|x)$/i.test(u)) return fmt.n(v, v % 1 ? 2 : 0) + ' times';
    if (/^(percent|%|pct)$/i.test(u)) return fmt.n(v, v % 1 ? 1 : 0) + '%';
    if (/per carat/i.test(u)) { const m = /^([A-Za-z]{3})/.exec(u); return (m && CCY[m[1].toUpperCase()] || '$') + fmt.n(v, v < 100 && v % 1 ? 2 : 0) + ' a carat'; }
    if (/^carats?$/i.test(u)) return fmt.compact(v) + ' ct';
    // A plain count needs no unit word after it.
    return (Math.abs(v) >= 10000 ? fmt.compact(v) : fmt.n(v, v % 1 ? 1 : 0)) + (u && !/^(count|number|units?)$/i.test(u) ? ' ' + u : '');
  };
  // A sortable number for a period written the way sources write it ("FY2025-26", "Q3 2026", "2026-11", "H1 2026").
  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const pkey = p => {
    const s = String(p || ''), y = /(\d{4})/.exec(s); if (!y) return 0;
    const dm = /(?:to|ended|ending|at|as of|as at)?\s*(?:\d{1,2}\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{4})/i.exec(s);
    const fy2 = /FY\s?(\d{4})-(\d{2})/i.exec(s), fy1 = /FY\s?(\d{4})/i.exec(s), q = /Q([1-4])/i.exec(s), hh = /(?:^|[^A-Z])H([12])/i.exec(s), mo = /(\d{4})-(\d{2})(?!\d)/.exec(s), cyc = /-C(\d+)/.exec(s), nm = /(\d{4})-(\d)M/.exec(s);
    const add = (yy, m) => (yy + Math.floor((m - 1) / 12)) * 100 + ((m - 1) % 12) + 1;
    if (fy2 || (fy1 && (q || hh))) { const y0 = fy2 ? +fy2[1] : +fy1[1] - 1; if (q) return add(y0, 3 + q[1] * 3); if (hh) return add(y0, 3 + hh[1] * 6); if (dm && !q && !hh) return +dm[2] * 100 + MON[dm[1].toLowerCase()]; return add(y0, 15); }
    if (dm && !q && !hh) return +dm[2] * 100 + MON[dm[1].toLowerCase()];
    if (fy1) return +fy1[1] * 100 + 3;
    const k = +y[1] * 100;
    if (q) return k + q[1] * 3; if (hh) return k + hh[1] * 6; if (cyc) return k + Math.min(12, +cyc[1]); if (nm) return k + +nm[2]; if (mo) return k + +mo[2];
    return k + 12;
  };
  const shortP = p => String(p == null ? '' : p).replace(/\s*\(.*\)\s*$/, '');
  // How long a period a figure covers, so a half-year is never drawn beside full years.
  const plen = p => { const s = String(p || ''); return /Q[1-4]|quarter/i.test(s) ? 'Q' : /(?:^|[^A-Z])H[12]|half|6 months/i.test(s) ? 'H' : /9M|9 months|nine months|Jan-Sep/i.test(s) ? '9M' : /^\d{4}-\d{2}-\d{2}|^\d{1,2} [A-Za-z]{3,9} \d{4}$|^(as |at |by |effective)/i.test(s) ? 'D' : /^\d{4}-\d{2}$|^[A-Za-z]{3,9} \d{4}/.test(s) ? 'M' : /FY|CY|^\d{4}\b|year/i.test(s) ? 'Y' : 'O'; };
  const PLEN = { Y: 'full years', H: 'half years', Q: 'quarters', '9M': 'nine-month periods', M: 'months', D: 'on the dates shown', O: '' };
  // Sales in US dollars from a profile's own latest full-year figure, where neither the price feed nor the ledger has one.
  for (const c of list) { const f = c.pf; if (c.revUsd != null || !f) continue;
    { const rv = (f.figures || []).filter(x => /^(revenue|sales|turnover|net sales|total income|operating income|group operating income|revenue from operations)\b/i.test(x.label || '') && !/growth|share|per |margin|segment|from |\bof\b/i.test(x.label) && isNum(x.value) && /^[A-Z]{3}$/.test(x.unit || '') && !/Q[1-4]|H[12]|month|quarter|half/i.test(x.period || '')).map(x => [pkey(x.period), x.unit === 'USD' ? x.value : x.usd]).filter(x => isNum(x[1])).sort((a, b) => b[0] - a[0])[0]; if (rv) { c.revUsd = rv[1]; c.revFromProfile = true; c.size = Math.max(c.size, c.revUsd); } }
  }
  // Every sourced figure about a company, whichever file it came from.
  function figures(c) {
    c = get(c); if (!c) return [];
    const out = [], e = c.eq, p = c.pv, f = c.pf;
    for (const x of ((f && f.figures) || [])) if (x && (isNum(x.value) || x.text)) out.push({ label: x.label, value: x.value, unit: x.unit, period: x.period, kind: x.kind, src: x.source_name, url: x.source_url, sdate: x.source_date, note: x.note, usd: x.usd });
    if (p) {
      if (isNum(p.rev)) out.push({ label: 'Sales', value: p.rev, unit: p.revCcy || 'USD', period: p.revPeriod, kind: 'company-reported', src: 'Research ledger', url: p.revUrl || p.url, note: null });
      if (isNum(p.val)) out.push({ label: 'Valuation', value: p.val, unit: p.valCcy || 'USD', period: p.valDate, kind: 'press-report', src: 'Research ledger', url: p.valUrl || p.url, note: p.valNote });
      if (isNum(p.emp)) out.push({ label: 'Employees', value: p.emp, unit: 'people', period: null, kind: 'company-reported', src: 'Research ledger', url: p.url, note: null });
    }
    if (e) {
      const y = 'https://finance.yahoo.com/quote/' + encodeURIComponent(e.s), add = (label, value, unit, period) => { if (isNum(value)) out.push({ label, value, unit, period, kind: 'official', src: 'Yahoo Finance', url: y, note: null, market: true }); };
      add('Market value', e.mcapUsd, 'USD', 'latest'); add('Sales, last 12 months', e.revUsd, 'USD', 'last 12 months'); add('EBITDA, last 12 months', e.ebitdaUsd, 'USD', 'last 12 months');
      add('Gross margin', e.gm, 'percent', 'last 12 months'); add('Operating margin', e.om, 'percent', 'last 12 months'); add('Net margin', e.pm, 'percent', 'last 12 months');
      add('Sales growth', e.revG, 'percent', 'on a year earlier'); add('Price to earnings', e.pe, 'times', 'latest'); add('Employees', e.employees, 'people', 'latest');
    }
    return out;
  }
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matcher = c => { const res = c.names.filter(n => n.length >= 4 || /^[A-Z0-9]{3,}$/.test(n)).map(n => new RegExp('(^|[^A-Za-z0-9])' + esc(n) + '($|[^A-Za-z0-9])', /^[A-Z0-9]{3,5}$/.test(n) ? '' : 'i')); return s => res.some(r => r.test(s)); };
  function eventsOf(c) { const ns = c.names.map(norm).filter(n => n.length >= 4); return (R.events || []).filter(ev => (ev.ents || []).some(x => { const n = norm(x); return n.length >= 3 && ns.some(m => m === n || (n.length >= 5 && m.includes(n)) || (m.length >= 5 && n.includes(m))); })).sort((a, b) => String(b.date).localeCompare(String(a.date))); }
  function newsOf(c) { const hit = matcher(c); return (NEWS.items || []).filter(i => (c.sym && (i.y || []).includes(c.sym)) || hit(i.t || '')).slice(0, 14); }
  function peers(c, n = 10) { return list.filter(x => x !== c && x.stage === c.stage && (x.track === c.track || x.track === 'both' || c.track === 'both')).sort((a, b) => b.size - a.size).slice(0, n); }

  /* ---------- small pieces shared by the cards and the page ---------- */
  const trackTag = c => h('span.tk', h('i', { style: { background: TRACKS[c.track].color } }), c.trackName);
  const place = c => [c.city, c.iso ? JXC.cname(c.iso) : null].filter(Boolean).join(', ');
  const deepTag = c => c.deep ? h('span.tag.gold', { title: 'A researched deep dive is on file for this company' }, 'Deep dive') : null;
  // The listed group a brand, mine or acquisition belongs to, when it is on file.
  const ownerOf = c => (c && c.ownerSym && !c.eq ? (byKey.get('s:' + String(c.ownerSym).toLowerCase()) || null) : null);
  const statusTag = c => c.status && c.status !== 'operating' ? h('span.tag.st-' + c.status.replace(/[^a-z]/g, ''), c.status.charAt(0).toUpperCase() + c.status.slice(1)) : null;
  const link = (text, url) => url ? h('a.src', { href: url, target: '_blank', rel: 'noopener noreferrer' }, text) : h('span', text);
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return 'source'; } };
  const srcOf = (name, url) => url ? link(name || host(url), url) : (name ? h('span', name) : null);

  /* ---------- the company page ---------- */
  let sheet = null;
  function closeSheet() {
    if (!sheet) return; const s = sheet; sheet = null;
    s.charts.forEach(ch => { try { ch.dispose(); } catch (e) { /* ignore */ } });
    s.el.remove(); s.scrim.remove(); document.body.classList.remove('sheet-open'); if (JXC.hashSet) JXC.hashSet('co', null);
    if (s.back && document.body.contains(s.back)) { try { s.back.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
  }
  const baseUnmax = JXC.unmax;
  JXC.unmax = function () { if (sheet) closeSheet(); else baseUnmax(); };   // Esc closes the page first, then any open card

  function open(key) {
    const c = get(key); if (!c) return false;
    const back = document.activeElement;
    closeSheet(); if (JXC.closeMenus) JXC.closeMenus(); if (JXC.hashSet) JXC.hashSet('co', c.id);
    const e = c.eq, p = c.pv, f = c.pf, charts = [], nav = h('nav.cs-nav', { 'aria-label': 'Parts of this page' }), body = h('div.cs-body');
    const figs = figures(c), own = figs.filter(x => !x.market);
    const sec = (id, title, ...kids) => { const real = kids.flat().filter(Boolean); if (!real.length) return; const s = h('section.cs-sec', { id: 'cs-' + id }, h('h3', title), real); body.append(s); nav.append(h('button', { type: 'button', onclick: () => s.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }) }, title)); };
    const chart = (cls, option) => { const el = h('div.chart' + (cls || '')); const ch = JXC.makeChart(el); charts.push(ch); setTimeout(() => { ch.set(option); ch.resize(); }, 40); return el; };

    /* about */
    const summary = (f && f.summary) || (p && p.what) || (e && e.note) || '';
    const fact = (k, v) => v == null || v === '' ? null : [h('dt', k), h('dd', v)];
    const lst = f && f.listed;
    const facts = h('dl.cs-facts',
      fact('Kind of body', f && f.org_type ? (JXC.orgs ? JXC.orgs.typeName(f.org_type) : f.org_type.charAt(0).toUpperCase() + f.org_type.slice(1)) : null), fact('Members or users', f && f.members),
      fact('Part of the industry', trackTag(c)), fact('Step in the chain', [c.stageName, ...c.also.map(stageName)].filter(Boolean).join(', ')),
      fact('Based in', place(c) || null), fact('Founded', f && f.founded), fact('Ownership', (f && f.ownership) || (p && p.own) || (e ? 'Listed company' : null)), ownerOf(c) ? fact('Part of', h('button.linkbtn', { type: 'button', onclick: () => open(ownerOf(c)) }, ownerOf(c).name + (ownerOf(c).ticker ? ' (' + ownerOf(c).ticker + ')' : ''))) : null,
      fact('Listed', e ? [e.s, e.exch].filter(Boolean).join(' · ') : lst && lst.ticker ? [lst.ticker, lst.exchange, lst.since ? 'since ' + lst.since : null].filter(Boolean).join(' · ') : 'No'),
      fact('Employees', isNum(c.emp) ? fmt.n(c.emp) : null), fact('Status', c.status.charAt(0).toUpperCase() + c.status.slice(1)),
      fact('Website', (f && f.website) || (e && e.site) ? link(host((f && f.website) || e.site), (f && f.website) || e.site) : null));
    sec('about', 'About', summary ? h('p.cs-sum', summary) : null,
      f && f.does && f.does.length ? [h('h4', 'What it does'), h('ul.cs-list', f.does.map(x => h('li', x)))] : null, facts,
      !f ? h('p.cs-note', e ? 'No researched deep dive is on file for this company yet. What is shown comes from its stock-market listing and Yahoo Finance’s standardised accounts.' : 'No researched deep dive is on file for this company yet. What is shown comes from the research ledger.') : null);

    /* what it publishes: every data set, index or report, how to get it and what it says now */
    const pubs = JXC.orgs ? JXC.orgs.pubsFor(c) : (f && f.publishes) || [];
    if (pubs.length) {
      const capw = x => x ? x.charAt(0).toUpperCase() + x.slice(1) : '', free = a => /^free/.test(a || '');
      sec('publishes', 'What it publishes',
        h('p.cs-note', `${pubs.length} data ${pubs.length === 1 ? 'set' : 'sets'}: ${pubs.filter(x => x.access === 'free').length} free, ${pubs.filter(x => x.access && x.access !== 'free').length} paid, part paid or for members. “What it says now” is the newest headline number, read on the page its date links to.`),
        // One block per data set, so it reads the same on a phone as on a wide screen.
        h('ul.cs-pubs', pubs.map(x => h('li',
          h('div.hd', x.url ? link(x.name, x.url) : h('b', x.name), x.frequency ? h('span.tag', capw(x.frequency)) : null, x.access ? h('span.tag.' + (x.access === 'free' ? 'k-official' : free(x.access) ? 'k-company' : 'k-estimate'), x.access === 'members' ? 'Members only' : capw(x.access)) : null),
          x.what ? h('p.what', x.what) : null,
          x.latest ? h('p.now', h('span.k', 'Now'), h('span', x.latest, ' ', link(/^\d{4}-\d{2}-\d{2}/.test(x.latest_date || '') ? fmt.day(x.latest_date) : (x.latest_date || 'source'), x.latest_url))) : h('p.now.none', free(x.access) ? 'Its newest numbers have not been read yet.' : 'Behind a paywall or login, so no reading is shown.')))));
    }

    /* its own numbers over time: the runs of figures this body publishes, one chart per set */
    const mine = JXC.series && JXC.orgs ? JXC.series.all().filter(s => s.entity && JXC.orgs.serSide(s) && JXC.orgs.ownerOf(s) === c) : [];
    if (mine.length) {
      const byG = new Map(); for (const s of mine) { if (!byG.has(s.group)) byG.set(s.group, []); byG.get(s.group).push(s); }
      const sets = [...byG.values()].sort((a, b) => b.length - a.length), cols = [C.s1, C.s2, C.s3, C.s4, C.s5], endOf = s => Math.abs(s.points[s.points.length - 1][1]);
      const blocks = sets.slice(0, 4).map(list => {
        // Yearly and quarterly runs, or runs in different units, are not drawn on one scale: the commonest kind in the set is shown.
        const n = {}, kd = s => s.freq + '|' + s.unit; for (const s of list) n[kd(s)] = (n[kd(s)] || 0) + 1;
        const k = Object.keys(n).sort((a, b) => n[b] - n[a])[0], picks = list.filter(s => kd(s) === k).sort((a, b) => endOf(b) - endOf(a)).slice(0, 5);
        const xs = [...new Set(picks.flatMap(s => s.points.map(p => p[0])))].sort((a, b) => pkey(a) - pkey(b) || a.localeCompare(b)), fv = v => figValue({ value: v, unit: picks[0].unit }), one = picks.length === 1, bars = one && xs.length <= 16;
        const tc = TRACKS[picks[0].track] && TRACKS[picks[0].track].color !== C.ink_3 ? TRACKS[picks[0].track].color : C.s1;
        return h('div', h('div.k', { title: list[0].groupName }, list[0].groupName + (list.length > picks.length ? ' · ' + picks.length + ' of ' + list.length + ' shown' : '')),
          chart('.cs-run', E.base({ legend: one ? { show: false } : E.legend(), grid: { top: one ? 18 : 34 }, tooltip: E.axisTip(fv), xAxis: E.cat(xs, { boundaryGap: bars }), yAxis: E.val({ scale: !bars, axisLabel: { formatter: fv } }),
            series: picks.map((s, i) => { const m = new Map(s.points), data = xs.map(x => m.has(x) ? m.get(x) : null); return bars ? E.bar(s.title, data, tc) : E.line(s.title, data, one ? tc : cols[i], { showSymbol: xs.length <= 24, connectNulls: false }); }) })),
          h('p.cs-src', one ? picks[0].title + ' · ' : '', 'Source: ', link(picks[0].src || 'source', picks[0].url), picks[0].note ? ' · ' + picks[0].note : ''));
      });
      sec('runs', 'Its numbers over time',
        h('p.cs-note', mine.length + (mine.length === 1 ? ' run' : ' runs') + ' of figures on file from what this body publishes' + (sets.length > 4 ? ', in ' + sets.length + ' sets; the four largest are drawn here' : '') + '. Missing periods are left blank, never filled in. Every run, with its table, is in Organisations and sources.'),
        h('div.cs-runs', blocks));
    }

    /* key figures: the newest value of the measures that matter most, each with its source */
    const want = [/^(revenue|sales|turnover|net sales|total income)/i, /(net profit|profit after tax|net income|^pat\b)/i, /ebitda/i, /(production|carats (produced|recovered|sold)|output|capacity)/i, /(stores|outlets|showrooms|boutiques|points of sale)/i, /(reports|stones graded|certif)/i, /(valuation|market cap|funding|raised)/i, /(employees|staff|workforce|workers)/i];
    const latestOf = re => own.filter(x => re.test(x.label || '') && isNum(x.value)).sort((a, b) => pkey(b.period) - pkey(a.period))[0];
    const keyTiles = [];
    if (e) { if (isNum(e.mcapUsd)) keyTiles.push({ label: 'Market value', value: e.mcapUsd, unit: 'USD', period: 'latest', src: 'Yahoo Finance' }); if (isNum(e.revUsd)) keyTiles.push({ label: 'Sales', value: e.revUsd, unit: 'USD', period: 'last 12 months', src: 'Yahoo Finance' }); if (isNum(e.om)) keyTiles.push({ label: 'Operating margin', value: e.om, unit: 'percent', period: 'last 12 months', src: 'Yahoo Finance' }); }
    for (const re of want) { const x = latestOf(re); if (x && !keyTiles.includes(x) && keyTiles.length < 8) keyTiles.push(x); }
    for (const x of own) if (keyTiles.length < 6 && !keyTiles.includes(x) && isNum(x.value) && !keyTiles.some(k => k.label === x.label)) keyTiles.push(x);
    sec('key', 'Key figures', keyTiles.length ? h('div.cs-kpis', keyTiles.map(x => h('div.cs-kpi', { title: x.note || '' }, h('div.k', { title: x.label }, x.label), (() => { const t = figValue(x), m = /^(\S*\d[\d.,]*[KMBT]?%?)\s+(\D.*)$/.exec(t); return m ? h('div.v.num', m[1], h('small', ' ' + m[2])) : h('div.v.num', t); })(), h('div.s', { title: [x.period, x.src].filter(Boolean).join(' · ') }, [isNum(x.usd) ? 'about ' + fmt.usd(x.usd) : null, shortP(x.period), x.src].filter(Boolean).join(' · '))))) : null);

    /* share price */
    if (e) {
      let per = 'y1'; const head = h('div.cs-px'), el = h('div.chart.cs-chart'), ch = JXC.makeChart(el); charts.push(ch);
      const spans = [['m1', '1M', 22], ['m3', '3M', 66], ['m6', '6M', 130], ['y1', '1Y', 260], ['y3', '3Y', 780], ['y5', '5Y', 1300]];
      const draw = P => { const n = (spans.find(s => s[0] === per) || spans[3])[2], k = Math.max(0, P.t.length - n), xs = P.t.slice(k).map(t => new Date(t * 86400000).toISOString().slice(0, 10)), ys = P.c.slice(k);
        const a = ys.find(isNum), b = ys[ys.length - 1]; clear(head).append(h('span.big.num', fmt.px(e.px)), h('span.cap', ' ' + (e.ccy || '') + ' a share · '), JXC.delta(isNum(a) && a ? (b / a - 1) * 100 : null), h('span.cap', ' over the period shown'));
        ch.set(E.base({ tooltip: E.axisTip(v => fmt.px(v)), xAxis: E.cat(xs, { boundaryGap: false }), yAxis: E.val({ scale: true, axisLabel: { formatter: v => fmt.px(v) } }), series: [E.line(e.n, ys, TRACKS[c.track].color === C.ink_3 ? C.s1 : TRACKS[c.track].color, { areaStyle: { color: JXC.rgba(TRACKS[c.track].color === C.ink_3 ? C.s1 : TRACKS[c.track].color, 0.12) } })] })); };
      const load = () => JXC.px(e.s).then(P => { if (sheet && sheet.c === c) draw(P); }).catch(() => { clear(head).append(h('span.cap', 'No price history is on file for this share.')); });
      const stat = (k, v) => v == null ? null : h('div', h('span', k), h('b.num', v));
      const pf = k => isNum((e.perf || {})[k]) ? JXC.delta(e.perf[k]) : null;
      sec('price', 'Share price', h('div.cs-row', head, JXC.seg(spans.map(s => [s[0], s[1]]), per, v => { per = v; load(); }, 'Period')), el,
        h('div.cs-stats', stat('Today', JXC.delta(e.chg, 2)), stat('One month', pf('m1')), stat('This year', pf('ytd')), stat('One year', pf('y1')), stat('Three years', pf('y3')),
          stat('52-week range', isNum(e.lo52) && isNum(e.hi52) ? fmt.px(e.lo52) + ' to ' + fmt.px(e.hi52) : null), stat('Price swings, 30 days', isNum(e.vol30) ? fmt.share(e.vol30) : null), stat('Below one-year high', isNum(e.dd1y) ? fmt.share(Math.abs(e.dd1y)) : null),
          stat('Price to earnings', isNum(e.pe) ? fmt.x(e.pe) : null), stat('EV to EBITDA', isNum(e.evEbitda) ? fmt.x(e.evEbitda) : null), stat('Price to book', isNum(e.pb) ? fmt.x(e.pb) : null), stat('Dividend yield', isNum(e.divY) ? fmt.share(e.divY) : null),
          stat('Analyst target', isNum(e.target) ? fmt.px(e.target) + (e.analysts ? ' (' + e.analysts + ' analysts)' : '') : null)),
        h('p.cs-src', 'Source: ', link('Yahoo Finance public quotes', 'https://finance.yahoo.com/quote/' + encodeURIComponent(e.s)), '. Prices in ' + (e.ccy || 'the listing currency') + '.'));
      setTimeout(load, 40);
    }

    /* filed accounts */
    const fin = e && ((D.fundamentals || {}).companies || {})[e.s], A = fin && fin.a;
    if (A && A.d && A.d.length) {
      const idx = A.d.map((d, i) => i).filter(i => isNum((A.rev || [])[i]) || isNum((A.ni || [])[i])), ccy = A.ccy || fin.ccy || '', money = v => (CCY[ccy] || ccy + ' ') + fmt.compact(v);
      if (idx.length) {
        const yrs = idx.map(i => 'Year to ' + fmt.month(String(A.d[i]).slice(0, 7))), col = k => idx.map(i => (A[k] || [])[i]);
        // The company's own reported profit figures from the research ledger, shown beside Yahoo's standardised ones.
        const own2 = (f && f.figures || []).filter(x => isNum(x.value) && /^[A-Z]{3}$/.test(x.unit || '') && /(operating (income|profit)|net (income|profit)|profit after tax|ebitda)/i.test(x.label || '') && !/margin|growth|share|per /i.test(x.label || '') && (x.kind === 'company-reported' || x.kind === 'official')).sort((x, y) => pkey(y.period) - pkey(x.period)).slice(0, 6);
        sec('accounts', 'Accounts: Yahoo Finance standardised figures',
          idx.length >= 2 ? chart('.cs-chart', E.base({ legend: E.legend(), grid: { top: 34 }, tooltip: E.axisTip(v => money(v)), xAxis: E.cat(yrs), yAxis: E.val({ axisLabel: { formatter: v => money(v) } }), series: [E.bar('Sales', col('rev'), C.s1), E.bar('Net profit', col('ni'), C.s3)] })) : null,
          JXC.tableView([{ t: 'Year', l: 1 }, { t: 'Sales', f: money }, { t: 'Gross profit', f: money }, { t: 'Operating profit', f: money }, { t: 'EBITDA', f: money }, { t: 'Net profit', f: money }, { t: 'Inventory', f: money }, { t: 'Total assets', f: money }],
            idx.map(i => [yrs[idx.indexOf(i)], (A.rev || [])[i], (A.gp || [])[i], (A.op || [])[i], (A.ebitda || [])[i], (A.ni || [])[i], (A.inv || [])[i], (A.ta || [])[i]]), { sortable: false }),
          h('p.cs-src', 'Source: ', link('Yahoo Finance fundamentals', 'https://finance.yahoo.com/quote/' + encodeURIComponent(e.s) + '/financials'), ', in ' + (ccy || 'the reporting currency') + '. These are Yahoo’s standardised figures, not the filing itself: operating profit and EBITDA can leave out one-off items such as impairments, so they can differ from what the company reported.'),
          own2.length ? h('div.cs-own', h('p.cs-src', h('b', 'What the company itself reported'), ' (from its results releases and filings, read for the research ledger):'),
            JXC.tableView([{ t: 'Measure', l: 1 }, { t: 'Period', l: 1 }, { t: 'Value' }, { t: 'Note', l: 1, wrap: 1 }, { t: 'Source', l: 1 }],
              own2.map(x => [x.label, x.period || '', { v: x.value, t: figValue(x) }, x.note || '', { v: x.source_name || '', el: link(x.source_name || 'source', x.source_url) }]), { sortable: false })) : null);
      }
    }

    /* researched figures, and the ones with enough history drawn as small charts */
    if (own.length) {
      const groups = new Map();
      for (const x of own) if (isNum(x.value) && pkey(x.period)) { const k = (x.label || '') + '|' + (x.unit || '') + '|' + plen(x.period); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); }
      const runs = [...groups.values()].map(g => { const seen = new Map(); g.forEach(x => seen.set(pkey(x.period), x)); return [...seen.values()].sort((a, b) => pkey(a.period) - pkey(b.period)); }).filter(g => g.length >= 3).slice(0, 6);
      const tone = TRACKS[c.track].color === C.ink_3 ? C.s1 : TRACKS[c.track].color;
      sec('figures', 'Figures with their sources',
        runs.length ? h('div.cs-multi', runs.map(g => h('div', h('div.k', { title: g[0].label }, g[0].label + (g[0].unit ? ', ' + g[0].unit : '') + (PLEN[plen(g[0].period)] ? ' · ' + PLEN[plen(g[0].period)] : '')), chart('.cs-mini', E.base({ tooltip: E.axisTip(v => figValue({ value: v, unit: g[0].unit })), xAxis: E.cat(g.map(x => shortP(x.period))), yAxis: E.val({ axisLabel: { formatter: v => fmt.compact(v) } }), series: [E.bar(g[0].label, g.map(x => x.value), tone)] }))))) : null,
        JXC.tableView([{ t: 'Figure', l: 1, wrap: 1 }, { t: 'Value' }, { t: 'Period', l: 1 }, { t: 'Type', l: 1 }, { t: 'Source', l: 1 }, { t: 'Note', l: 1, wrap: 1 }],
          own.slice().sort((a, b) => String(a.label).localeCompare(String(b.label)) || pkey(b.period) - pkey(a.period)).map(x => [x.label || '', { v: x.value, t: figValue(x) + (isNum(x.usd) ? ' (about ' + fmt.usd(x.usd) + ')' : '') }, x.period || '', { v: x.kind, el: JXC.kindTag(x.kind) }, { v: x.src || '', el: srcOf(x.src, x.url) }, x.note || '']), { sortable: false }));
    }

    if (f && f.segments && f.segments.length) {
      // Shares are drawn for one period only (the newest with at least two parts); earlier periods are listed below it.
      const withPct = f.segments.filter(s => isNum(s.share_pct)), byP = new Map(); withPct.forEach(s => { const k = s.period || ''; if (!byP.has(k)) byP.set(k, []); byP.get(k).push(s); });
      const bestP = [...byP.entries()].filter(e2 => e2[1].length >= 2).sort((a, b) => pkey(b[0]) - pkey(a[0]))[0] || [...byP.entries()].sort((a, b) => pkey(b[0]) - pkey(a[0]))[0];
      const sg = bestP ? bestP[1] : [], older = withPct.filter(s => sg.indexOf(s) < 0);
      sec('segments', 'Where its business comes from', sg.length ? JXC.bars(sg.sort((a, b) => b.share_pct - a.share_pct).map(s => ({ name: s.name, value: s.share_pct, text: fmt.share(s.share_pct, s.share_pct % 1 ? 1 : 0), sub: s.period || '', title: s.note || '' })), { rank: false, color: TRACKS[c.track].color === C.ink_3 ? C.s1 : TRACKS[c.track].color }) : null,
        sg.length && bestP[0] ? h('p.cs-src', 'Shares for ' + bestP[0] + '.') : null,
        older.length ? JXC.tableView([{ t: 'Earlier periods', l: 1, wrap: 1 }, { t: 'Share' }, { t: 'Period', l: 1 }], older.sort((a, b) => pkey(b.period) - pkey(a.period) || b.share_pct - a.share_pct).map(s => [s.name, { v: s.share_pct, t: fmt.share(s.share_pct, s.share_pct % 1 ? 1 : 0) }, s.period || '']), { sortable: false }) : null,
        h('ul.cs-list', f.segments.filter(s => !isNum(s.share_pct) || s.note).map(s => h('li', h('b', s.name + ': '), s.note || '', ' ', s.source_url ? link('source', s.source_url) : null))),
        sg[0] && sg[0].source_url ? h('p.cs-src', 'Source: ', link(host(sg[0].source_url), sg[0].source_url), sg[0].note ? '. ' + sg[0].note : '') : null);
    }
    const para = (title, o) => o && o.text ? [h('h4', title), h('p', o.text, ' ', o.source_url ? link('source', o.source_url) : null)] : null;
    if (f) {
      sec('position', 'Position and risks', para(c.track === 'lab' ? 'Where it stands on natural diamonds' : 'Where it stands on lab-grown', f.lab_grown_position), para('Customers and how it sells', f.customers),
        f.risks && f.risks.length ? [h('h4', 'Risks and problems'), h('ul.cs-list', f.risks.map(r => h('li', r.text, ' ', r.source_url ? link('source', r.source_url) : null)))] : null);
      if (f.sites && f.sites.length) sec('sites', 'Sites', JXC.tableView([{ t: 'Site', l: 1 }, { t: 'Where', l: 1 }, { t: 'What it is', l: 1, wrap: 1 }, { t: 'Source', l: 1 }], f.sites.map(s => Object.assign([s.name || '', [s.city, s.iso3 ? JXC.cname(s.iso3) : null].filter(Boolean).join(', '), s.what || '', { v: '', el: s.source_url ? link(host(s.source_url), s.source_url) : null }], isNum(s.lat) && isNum(s.lon) ? { onclick: ev => { if (ev.target.closest('a')) return; closeSheet(); JXC.focusOn([s.lat, s.lon], s.name || c.name); } } : {})), { sortable: false }),
        f.sites.some(s => isNum(s.lat)) ? h('p.cs-src', 'Click a site to find it on the globe.') : null);
      if (f.people && f.people.length) sec('people', 'People', h('ul.cs-list.cs-people', f.people.map(x => h('li', h('b', x.name), h('span', ' ' + (x.role || '')), ' ', x.source_url ? link('source', x.source_url) : null))));
    }
    /* what happened: the researched timeline, dated events from the ledger, and headlines */
    const tl = [];
    for (const x of ((f && f.latest) || [])) tl.push({ d: x.date, t: x.text, u: x.source_url, k: 'Latest' });
    for (const x of ((f && f.history) || [])) tl.push({ d: x.date, t: x.text, u: x.source_url, k: 'History' });
    for (const x of eventsOf(c)) tl.push({ d: x.date, t: x.title, u: x.url, k: x.type || 'Event', v: x.valueUsd });
    const seen = new Set(), tls = tl.filter(x => x.t && !seen.has(x.t) && seen.add(x.t)).sort((a, b) => String(b.d || '').localeCompare(String(a.d || '')));
    sec('timeline', 'What has happened', tls.length ? h('ol.cs-tl', tls.map(x => h('li', h('time', x.d || ''), h('div', h('span.tag', x.k), ' ', x.t, isNum(x.v) ? h('b.num', ' ' + fmt.usd(x.v)) : null, ' ', x.u ? link(host(x.u), x.u) : null)))) : null);
    const nw = newsOf(c);
    sec('news', 'In the news', nw.length ? h('ul.cs-news', nw.map(i => h('li', h('time', i.d ? fmt.day(i.d) : ''), h('a', { href: i.u, target: '_blank', rel: 'noopener noreferrer' }, i.t), h('span', i.s || '')))) : null);
    const pr = peers(c);
    sec('peers', 'Companies like it', pr.length ? JXC.tableView([{ t: 'Company', l: 1 }, { t: 'Based in', l: 1 }, { t: 'Sales, US$', f: v => fmt.usd(v) }, { t: 'Market value, US$', f: v => fmt.usd(v) }, { t: '', l: 1 }],
      pr.map(x => Object.assign([x.name, place(x), x.revUsd, x.mcapUsd, { v: x.depth, el: deepTag(x) }], { onclick: () => open(x) })), { sort: 2 }) : null);
    const srcs = new Map(); for (const s of ((f && f.sources) || [])) if (s.url) srcs.set(s.url, s.name || host(s.url)); for (const x of own) if (x.url && !srcs.has(x.url)) srcs.set(x.url, x.src || host(x.url)); if (p && p.url && !srcs.has(p.url)) srcs.set(p.url, host(p.url)); if (e) srcs.set('https://finance.yahoo.com/quote/' + encodeURIComponent(e.s), 'Yahoo Finance: ' + e.s);
    sec('sources', 'Sources', srcs.size ? h('ul.cs-list.cs-srcs', [...srcs].map(([u, n]) => h('li', link(n, u), h('span.muted', ' ' + host(u))))) : null);

    const scrim = h('div.cs-scrim', { onclick: closeSheet });
    const el = h('section.cs', { role: 'dialog', 'aria-modal': 'true', 'aria-label': c.name },
      h('header.cs-head', h('div.cs-id', h('div.cs-eyebrow', c.deep ? 'Company deep dive' : 'Company page'), h('h2', c.name),
        h('div.cs-tags', trackTag(c), h('span.tag', c.stageName), place(c) ? h('span.tag', place(c)) : null, c.listed ? h('span.tag', 'Listed: ' + c.ticker) : ownerOf(c) ? h('span.tag', 'Part of ' + ownerOf(c).name) : h('span.tag', 'Private'), statusTag(c), deepTag(c))),
        h('div.cs-acts', JXC.report && JXC.report.open ? h('button.btn.sm', { type: 'button', title: 'Make a printable report on this company', onclick: () => { closeSheet(); baseUnmax(); JXC.report.open('company', { id: c.id }); } }, 'Company report') : null,
          c.listed && c.sym && (D.fundamentals && D.fundamentals.companies || {})[c.sym] ? h('button.btn.sm.primary', { type: 'button', title: 'Earnings quality, reconciliation and peers for this listing', onclick: () => { closeSheet(); baseUnmax(); JXC.set({ symbol: c.sym }); JXC.grid.open('issuer'); } }, 'Issuer and peers') : null,
          c.listed && c.sym && (D.fundamentals && D.fundamentals.companies || {})[c.sym] && JXC.report && JXC.report.open ? h('button.btn.sm', { type: 'button', title: 'The investment note with the peer settings saved on Issuer and peers', onclick: () => { closeSheet(); baseUnmax(); JXC.set({ symbol: c.sym }); JXC.report.open('note', { id: c.sym, sel: JXC.issuer && JXC.issuer.selectionNow ? JXC.issuer.selectionNow(c.sym) : undefined }); } }, 'Investment note') : null,
          c.ll ? h('button.btn.sm', { type: 'button', onclick: () => { closeSheet(); JXC.focusOn(c.ll, c.name); } }, 'Show on globe') : null,
          h('button.ibtn.cs-x', { type: 'button', title: 'Close (Esc)', 'aria-label': 'Close the company page', onclick: closeSheet }, JXC.icon('close')))),
      nav, body);
    document.body.append(scrim, el); document.body.classList.add('sheet-open');
    sheet = { el, scrim, charts, c, back };
    el.querySelector('.cs-x').focus({ preventScroll: true });
    return true;
  }

  JXC.co = { all: () => list, get, open, close: closeSheet, figures, events: eventsOf, news: newsOf, peers, inTrack, TRACKS, STAGES, trackName, stageName, figValue, pkey, shortP, place, isOpen: () => !!sheet };

  /* ---------- the directory: every company, searchable, one click from its page ---------- */
  function directory(id, title, o = {}) {
    JXC.define({
      id, code: 'DIR', title, kind: 'list', open: false, keys: 'companies directory list every company who is who ' + (o.track || ''), w: 12, h: 10, minW: 4, minH: 4,
      render(ctx) {
        const pool = list.filter(c => inTrack(c, o.track) && (!o.stages || o.stages.includes(c.stage)));
        const st = Object.assign({ q: '', track: 'all', stage: 'all', iso: 'all', kind: 'all', deep: false }, store.get('dir.' + id, {})); st.q = '';
        const save = () => store.set('dir.' + id, st);
        const search = h('input.inp', { type: 'search', placeholder: 'Find a company, a city or what it does', 'aria-label': 'Find a company', oninput: JXC.debounce(() => { st.q = search.value.trim().toLowerCase(); draw(); }, 120) });
        const count = h('span.dir-n'), box = h('div.dir-box');
        const stages = STAGES.filter(s => pool.some(c => c.stage === s[0])), isos = [...new Set(pool.map(c => c.iso).filter(Boolean))].map(i => [i, JXC.cname(i), pool.filter(c => c.iso === i).length]).sort((a, b) => b[2] - a[2]);
        if (!stages.some(s => s[0] === st.stage)) st.stage = 'all'; if (!isos.some(s => s[0] === st.iso)) st.iso = 'all';
        const ctl = h('div.dir-ctl', search,
          o.track ? null : JXC.seg([['all', 'All'], ['lab', 'Lab-grown', C.s1], ['nat', 'Natural', C.s2], ['jw', 'Jewellery', C.s3]], st.track, v => { st.track = v; save(); draw(); }, 'Part of the industry'),
          stages.length > 1 ? JXC.select([['all', 'Every step in the chain']].concat(stages.map(s => [s[0], s[1]])), st.stage, v => { st.stage = v; save(); draw(); }, 'Step in the chain') : null,
          JXC.select([['all', 'Every country']].concat(isos.map(s => [s[0], s[1] + ' (' + s[2] + ')'])), st.iso, v => { st.iso = v; save(); draw(); }, 'Country'),
          JXC.seg([['all', 'All'], ['listed', 'Listed'], ['private', 'Private']], st.kind, v => { st.kind = v; save(); draw(); }, 'Listed or private'),
          h('button.chipbtn', { type: 'button', 'aria-pressed': String(!!st.deep), title: 'Show only companies with a researched deep dive', onclick: ev => { st.deep = !st.deep; ev.currentTarget.setAttribute('aria-pressed', String(st.deep)); save(); draw(); } }, 'Deep dives only'), count);
        ctx.body.append(ctl, box);
        let shown = [];
        function draw() {
          shown = pool.filter(c => (o.track || st.track === 'all' || inTrack(c, st.track)) && (st.stage === 'all' || c.stage === st.stage) && (st.iso === 'all' || c.iso === st.iso) && (st.kind === 'all' || (st.kind === 'listed') === c.listed) && (!st.deep || c.deep)
            && (!st.q || (c.name + ' ' + c.names.join(' ') + ' ' + c.what + ' ' + place(c) + ' ' + c.stageName + ' ' + c.trackName + ' ' + (c.ticker || '')).toLowerCase().includes(st.q)));
          clear(box);
          count.textContent = `${fmt.n(shown.length)} of ${fmt.n(pool.length)} companies · ${shown.filter(c => c.deep).length} with a deep dive`;
          ctx.sub(`${fmt.n(pool.length)} companies · click one to open its page`);
          if (!shown.length) { box.append(JXC.empty('No company matches', 'Clear the search or widen the filters above.')); return; }
          box.append(JXC.tableView([{ t: 'Company', l: 1 }, { t: 'What it does', l: 1, wrap: 1 }, { t: 'Deals in', l: 1 }, { t: 'Step in the chain', l: 1 }, { t: 'Based in', l: 1 }, { t: 'Listed', l: 1 }, { t: 'Sales, US$', f: v => fmt.usd(v) }, { t: 'Market value, US$', f: v => fmt.usd(v) }],
            shown.map(c => Object.assign([{ v: c.name, el: h('span.dir-nm', h('b', c.name), deepTag(c), statusTag(c)) }, { v: c.what, el: h('span.dir-what', c.what || '') }, { v: c.trackName, el: trackTag(c) }, c.stageName, place(c), c.listed ? c.ticker : 'Private', c.revUsd, c.mcapUsd], { onclick: () => open(c) })), { sort: st.sortI == null ? -1 : st.sortI }));
        }
        shown = pool; pool.sort((a, b) => (b.depth - a.depth) || (b.size - a.size) || a.name.localeCompare(b.name)); draw();
        ctx.foot(h('span', 'Listed companies: Yahoo Finance. Private companies and deep dives: the research ledger, each figure with its own source on the company page. Sales are converted to US dollars at the rate on the day of collection; a blank means nothing is published.'));
        return { table: () => ({ cols: [{ t: 'Company', l: 1 }, { t: 'What it does', l: 1, wrap: 1 }, { t: 'Deals in', l: 1 }, { t: 'Step in the chain', l: 1 }, { t: 'Based in', l: 1 }, { t: 'Listed', l: 1 }, { t: 'Sales, US$', f: v => fmt.usd(v) }, { t: 'Market value, US$', f: v => fmt.usd(v) }], rows: shown.map(c => [c.name, c.what, c.trackName, c.stageName, place(c), c.listed ? c.ticker : 'Private', c.revUsd, c.mcapUsd]) }) };
      },
    });
  }
  directory('coDir', 'Company directory: everyone in the industry');
  directory('coDirLab', 'Lab-grown companies: the full list', { track: 'lab' });
  directory('coDirNat', 'Natural diamond companies: the full list', { track: 'nat' });
  directory('coDirJw', 'Jewellery companies: the full list', { track: 'jw' });
  directory('coDirGrow', 'Lab-grown growers and machine makers', { track: 'lab', stages: ['growing', 'technology'] });
  directory('coDirMine', 'Diamond miners', { track: 'nat', stages: ['mining'] });
  directory('coDirCut', 'Cutters, polishers, traders and labs', { track: 'nat', stages: ['cutting', 'trading', 'grading', 'technology', 'association'] });

  /* ---------- deep dives: the big names of one part of the industry, as cards ---------- */
  function deepCards(id, title, track) {
    JXC.define({
      id, code: 'DEEP', title, kind: 'list', open: false, keys: 'deep dive big companies profiles ' + (track || ''), w: 6, h: 5, minW: 3, minH: 3,
      render(ctx) {
        const pool = list.filter(c => inTrack(c, track));
        const deep = pool.filter(c => c.deep).sort((a, b) => b.size - a.size || a.name.localeCompare(b.name));
        const rest = pool.filter(c => !c.deep && c.size > 0).sort((a, b) => b.size - a.size).slice(0, Math.max(0, 12 - deep.length));
        const box = h('div.deep-grid'); ctx.body.append(box);
        for (const c of deep.concat(rest)) box.append(h('button.deep-card', { type: 'button', title: 'Open ' + c.name, onclick: () => open(c) },
          h('span.nm', c.name), h('span.wh', [c.stageName, place(c)].filter(Boolean).join(' · ')), c.what ? h('span.ds', c.what) : null,
          h('span.ft', trackTag(c), c.size ? h('b.num', (c.mcapUsd ? 'Value ' + fmt.usd(c.mcapUsd) : c.revUsd ? 'Sales ' + fmt.usd(c.revUsd) : 'Valued ' + fmt.usd(c.valUsd))) : null, deepTag(c))));
        if (!box.children.length) box.append(JXC.empty('No companies on file', 'They are part of the research ledger.'));
        ctx.sub(deep.length ? `${deep.length} deep dives${rest.length ? ' and the ' + rest.length + ' next largest' : ''} · click one to open it` : `the ${rest.length} largest on file · click one to open its page`);
        return {};
      },
    });
  }
  deepCards('coDeep', 'Deep dives: the big names');
  deepCards('coDeepLab', 'Deep dives: lab-grown companies', 'lab');
  deepCards('coDeepNat', 'Deep dives: natural diamond companies', 'nat');
  deepCards('coDeepJw', 'Deep dives: jewellery companies', 'jw');
})();
