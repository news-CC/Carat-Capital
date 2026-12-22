/* One-topic cards for the lab-grown, natural and jewellery screens, so that a screen about one part of the
   industry shows only that part: figures over time, researched figures, events, headlines, listed companies,
   the rough-to-jewellery chain, section headings, and the directory of sources.
   Every number is read from the data files; where a source publishes nothing the card says so. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, C, E, store } = JXC, T = JXC.tiles, CO = JXC.co;
  const D = JXC.data || {}, TR = D.trade || { commodities: [], totals: {}, flows: {} }, M = D.markets || { equities: [] }, R = D.research || {}, PF = D.profiles || {}, NEWS = D.news || { items: [], tagNames: {} };
  const EQ = (M.equities || []).filter(e => e.kind === 'eq' || e.seg), RECS = R.records || [], IDX = M.indices;
  const TRACK = { lab: 'Lab-grown', nat: 'Natural', jw: 'Jewellery' }, TCOL = { lab: C.s1, nat: C.s2, jw: C.s3 };
  const coOf = e => CO.get(e.s), eqIn = t => EQ.filter(e => { const c = coOf(e); return c && CO.inTrack(c, t); });

  /* ---------- which part of the industry a researched figure belongs to ---------- */
  const LAB = /lab[- ]?grown|synthetic|\bLGD\b|\bCVD\b|\bHPHT\b|laborator/i, NAT = /\bnatural\b|rough diamond|\bmined?\b|\bmines?\b|kimberley|de beers|alrosa|\brapi\b|rapaport|cut and polished diamond|polished diamond|diamond trade|russian diamond|sight/i, JW = /jewell?ery|\bgold\b|silver|platinum|gemstone|holiday|ring spend/i;
  function recTrack(r) {
    if (/^lgd_/.test(r.sec)) return 'lab'; if (/^natural_/.test(r.sec)) return 'nat';
    const t = (r.metric || '') + ' ' + (r.entity || ''), l = LAB.test(t), n = NAT.test(t), j = JW.test(t);
    if (r.sec === 'policy') return l && !n ? 'lab' : n && !l ? 'nat' : 'all';
    if (l && n) return 'both'; if (l) return 'lab'; if (n) return 'nat'; if (j) return 'jw'; return 'all';
  }
  const recIn = (r, t) => { const k = r._tk || (r._tk = recTrack(r)); return !t || k === 'all' || k === t || (k === 'both' && (t === 'lab' || t === 'nat')); };
  JXC.recTrack = recTrack;

  /* ---------- series: every run of numbers over time, from research files and from repeated ledger figures ---------- */
  const PFT = { 'lab-grown': 'lab', natural: 'nat', jewellery: 'jw', both: 'both', all: 'all' };
  const pk = CO.pkey, byP = (a, b) => pk(a[0]) - pk(b[0]) || String(a[0]).localeCompare(String(b[0]));
  const ACR = { kp: 'Kimberley Process', lgd: 'lab-grown', gjepc: 'GJEPC', us: 'US', uk: 'UK', eu: 'EU', uae: 'UAE', igi: 'IGI', gia: 'GIA', rapi: 'RAPI', usd: 'US$', fy: 'financial year', yoy: 'year on year', ipo: 'IPO', hk: 'Hong Kong' };
  const pretty = g => { const s = String(g || 'other').replace(/^rec_/, '').split(/[_\-\s]+/).map(w => ACR[w.toLowerCase()] || w).join(' '); return s.charAt(0).toUpperCase() + s.slice(1); };
  const series = [];
  for (const s of (PF.series || [])) {
    const pts = (s.points || []).filter(p => p && isNum(p[1])).map(p => [String(p[0]), p[1]]).sort(byP); if (pts.length < 2) continue;
    series.push({ id: s.id, group: s.group || 'other', groupName: s.group_name || pretty(s.group), title: s.title || s.id, track: PFT[s.track] || 'all', stage: s.stage || null, entity: s.entity || s.title || '', iso: s.iso3 || null, unit: s.unit || '', freq: s.freq || 'year', kind: s.kind, src: s.source_name, url: s.source_url, note: s.note || '', from: s.from || '', ps: s.ps || null, checked: s.checked || null, restricted: s.restricted || null, points: pts });
  }
  const ptype = p => /^\d{4}$/.test(p) ? 'year' : /^\d{4}-\d{2}$/.test(p) ? 'month' : /^\d{4}-Q[1-4]$/.test(p) ? 'quarter' : /^\d{4}-H[12]$/.test(p) ? 'half' : /^FY\d{4}-\d{2}$/.test(p) ? 'year' : null;
  { const by = new Map();
    for (const r of RECS) { if (!isNum(r.value)) continue; const pt = ptype(String(r.period || '')); if (!pt) continue; const k = [r.sec, r.metric, r.entity || '', r.iso || '', r.unit, pt].join('|'); if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
    for (const [k, rs] of by) { const seen = new Map(); rs.forEach(r => seen.set(String(r.period), r)); if (seen.size < 3) continue; const l = rs[rs.length - 1];
      series.push({ id: 'rec:' + k, group: 'rec_' + l.sec, groupName: ((R.sections || {})[l.sec] || pretty(l.sec)), title: l.metric, track: recTrack(l), stage: null, entity: l.entity || '', iso: l.iso || null, unit: l.unit || '', freq: ptype(String(l.period)), kind: l.kind, src: l.src || l.entity, url: l.url, note: l.note || '', restricted: (rs.find(r => r.restricted) || {}).restricted || null, ps: Object.fromEntries([...seen.values()].filter(r => r.url).map(r => [String(r.period), r.url])), points: [...seen.values()].map(r => [String(r.period), r.value]).sort(byP) }); } }
  const serIn = (s, t) => !t || t === 'all' || s.track === 'all' || s.track === t || (s.track === 'both' && (t === 'lab' || t === 'nat'));
  JXC.series = {
    all: () => series, get: id => series.find(s => s.id === id) || null,
    // Other screens register derived runs (issuer metrics from filings, customs gaps) so rules and the inspector can use them.
    add: s => { if (s && s.id && !series.some(x => x.id === s.id)) series.push(s); return s; },
    list: (group, track) => series.filter(s => (!group || s.group === group) && serIn(s, track)),
    groups(track) { const m = new Map(); for (const s of series) if (serIn(s, track)) { if (!m.has(s.group)) m.set(s.group, { key: s.group, name: s.groupName, n: 0 }); m.get(s.group).n++; } return [...m.values()].sort((a, b) => a.name.localeCompare(b.name)); },
    pretty,
    // The release a reading was read from: its own link where the ledger has one, otherwise the run's main source.
    srcFor: (s, period) => (s && s.ps && s.ps[String(period)]) || (s && s.url) || null,
    // Where a row of one or more runs comes from, for exports: source, link, kind, check state, restriction and IDs.
    lin(list, period) {
      list = (list || []).filter(Boolean); if (!list.length) return null;
      if (list.length === 1) { const s = list[0]; return { src: s.src, url: JXC.series.srcFor(s, period), kind: s.kind, checked: s.checked || null, restricted: s.restricted || null, sid: s.id, oid: s.id + '@' + period }; }
      const uniq = a => [...new Set(a.filter(Boolean))];
      return { src: uniq(list.map(s => s.src)).join('; '), url: null, kind: uniq(list.map(s => s.kind)).join(' / '), checked: null, restricted: (list.find(s => s.restricted) || {}).restricted || null, sid: list.map(s => s.id).join(' + '), oid: '' };
    },
  };
  const unitFmt = u => { const f = v => CO.figValue({ value: v, unit: u }); return f; };
  const last = s => s.points[s.points.length - 1];

  /* ---------- figures over time: pick a set of series and draw them on one scale ---------- */
  function seriesCard(id, title, track, o = {}) {
    JXC.define({
      id, code: 'SER', title, keys: 'series over time history trend chart ' + (track || ''), w: 6, h: 5, minW: 3, minH: 3,
      render(ctx) {
        // A card can be limited to the series of one kind of publisher (o.only) as well as to named sets (o.groups).
        const ok = s => !o.only || o.only(s);
        const groups = (() => { if (!o.only) return JXC.series.groups(track); const m = new Map(); for (const s of JXC.series.list(null, track)) if (ok(s)) { if (!m.has(s.group)) m.set(s.group, { key: s.group, name: s.groupName, n: 0 }); m.get(s.group).n++; } return [...m.values()].sort((a, b) => a.name.localeCompare(b.name)); })().filter(g => !o.groups || o.groups.test(g.key));
        const chartEl = h('div.chart'), ctl = h('div.bar-ctl'), picksEl = h('div.chips.ser-picks');
        if (!groups.length) { ctx.body.append(JXC.empty('No history on file yet', o.empty || 'Runs of figures over time appear here as the research ledger gathers them.')); ctx.sub('nothing on file'); return {}; }
        const st = Object.assign({ group: null, picks: {} }, store.get('ser.' + id, {}));
        if (!groups.some(g => g.key === st.group)) st.group = (o.first && groups.find(g => o.first.test(g.key)) || groups[0]).key;
        const ch = JXC.makeChart(chartEl); let cur = { list: [], xs: [] };
        // A click on a point opens the number inspector for that reading.
        if (ch.chart) ch.chart.on('click', p => { const s = cur.list[p.seriesIndex], x = cur.xs[p.dataIndex]; if (s && x != null && p.value != null && JXC.inspect) JXC.inspect(s.id, x); });
        const gsel = JXC.select(groups.map(g => [g.key, `${g.name} (${g.n})`]), st.group, v => { st.group = v; store.set('ser.' + id, st); draw(); ctx.tableChanged(); }, 'Which set of figures');
        ctl.append(h('span.lab', 'Show'), gsel, picksEl); ctx.body.append(ctl, chartEl);
        function draw() {
          const all = JXC.series.list(st.group, track).filter(ok).sort((a, b) => Math.abs(last(b)[1]) - Math.abs(last(a)[1]));
          let picks = (st.picks[st.group] || []).map(i => all.find(s => s.id === i)).filter(Boolean);
          // Unless lines were picked by hand, yearly and quarterly runs are not drawn on one time axis.
          if (!picks.length) { const n = {}; for (const s of all) n[s.freq] = (n[s.freq] || 0) + 1; const fq = Object.keys(n).sort((a, b) => n[b] - n[a] || (a === all[0].freq ? -1 : 1))[0]; picks = all.filter(s => s.freq === fq).slice(0, o.top || 5); }
          const unit = picks[0].unit; picks = picks.filter(s => s.unit === unit).slice(0, 8);
          clear(picksEl);
          if (all.length > 1) for (const s of all) { const on = picks.includes(s), other = s.unit !== unit;
            picksEl.append(h('button', { type: 'button', 'aria-pressed': String(on), title: other ? 'Measured in ' + s.unit + ': shown on its own, not on the same scale' : s.title, onclick: () => { let ids = picks.map(x => x.id); if (other) ids = [s.id]; else if (on) ids = ids.filter(x => x !== s.id); else if (ids.length < 8) ids.push(s.id); else { JXC.toast('Eight lines is the most one chart can show clearly.'); return; } st.picks[st.group] = ids; store.set('ser.' + id, st); draw(); ctx.tableChanged(); } }, s.entity && all.filter(x => x.entity === s.entity).length === 1 ? s.entity : s.title)); }
          // Every calendar period between the first and last reading, so a missing one is a gap on the chart and in the table.
          const xs = JXC.cal.fill([...new Set(picks.flatMap(s => s.points.map(p => p[0])))].sort((a, b) => pk(a) - pk(b) || a.localeCompare(b))), f = unitFmt(unit);
          const name = s => picks.length > 1 && s.entity && picks.filter(x => x.entity === s.entity).length === 1 ? s.entity : s.title;
          const cols = [C.s1, C.s2, C.s3, C.s4, C.s5, C.s6, C.s7, C.s8], one = picks.length === 1, bars = one && xs.length <= 16;
          const col = (s, i) => one ? (TCOL[s.track] || TCOL[track] || C.s1) : (s.iso && JXC.countryColor && picks.every(x => x.iso) && JXC.countryColor(s.iso)) || cols[i];
          const used = new Set(), colour = picks.map((s, i) => { let c = col(s, i); if (used.has(c)) c = cols.find(x => !used.has(x)) || cols[i]; used.add(c); return c; });
          ch.set(E.base({ legend: picks.length > 1 ? E.legend() : { show: false }, grid: { top: picks.length > 1 ? 34 : 18 }, tooltip: E.axisTip(v => f(v)), xAxis: E.cat(xs, { boundaryGap: bars }), yAxis: E.val({ scale: !bars, axisLabel: { formatter: v => f(v) } }),
            series: picks.map((s, i) => { const m = new Map(s.points); const data = xs.map(x => m.has(x) ? m.get(x) : null); return bars ? E.bar(name(s), data, colour[i]) : E.line(name(s), data, colour[i], { showSymbol: xs.length <= 24, connectNulls: false }); }) }));
          cur = { list: picks, xs, f, name };
          const g = groups.find(x => x.key === st.group);
          ctx.sub(`${g.name} · ${picks.length === 1 ? picks[0].title : picks.length + ' of ' + all.length + ' shown'}`);
          const srcs = new Map(); picks.forEach(s => { if (s.src) srcs.set(s.src, s.url); });
          ctx.foot(h('span', 'Source: ', [...srcs].slice(0, 4).flatMap(([n, u], i) => [i ? ', ' : '', JXC.srcLink(n, u)])), JXC.kindTag(picks[0].kind), picks[0].note ? h('span', picks[0].note) : null, h('span', 'Missing periods are left blank, never filled in.'));
        }
        draw();
        return { resize: () => ch.resize(), destroy: () => ch.dispose(), table: () => cur.list.length ? { cols: [{ t: 'Period', l: 1 }, ...cur.list.map(s => ({ t: cur.name(s), f: cur.f })), ...(cur.list.length === 1 ? [{ t: 'Read from', l: 1 }] : [])], rows: cur.xs.map(x => [x, ...cur.list.map(s => { const p = s.points.find(q => q[0] === x); return p ? p[1] : null; }), ...(cur.list.length === 1 ? [(u => ({ v: u || '', el: u ? h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, 'source') : null }))(JXC.series.srcFor(cur.list[0], x))] : [])]), lin: cur.xs.map(x => JXC.series.lin(cur.list, x)), sort: 0, dir: 1 } : null };
      },
    });
  }
  JXC.seriesCard = seriesCard;
  seriesCard('serLab', 'Lab-grown: figures over time', 'lab');
  seriesCard('serNat', 'Natural diamonds: figures over time', 'nat');
  seriesCard('serJw', 'Jewellery: figures over time', 'jw');
  seriesCard('serAll', 'Every series on file', null);
  seriesCard('serMine', 'Mining: output and sales over time', 'nat', { groups: /kp|kimberley|production|output|mine|rough|de_?beers|alrosa|sight|sales/i, first: /kp.*(prod|vol)|production/i, top: 6 });
  seriesCard('serLgdPrice', 'Lab-grown prices and demand: over time', 'lab', { groups: /price|rec_lgd_prices|index|engagement|lgd_exports|lgd_grower/i, first: /price|engagement_share/i, top: 3 });
  seriesCard('serNatPrice', 'Natural prices and sales: over time', 'nat', { groups: /price|rapi|index|sight|cycle|rec_natural_prices/i, top: 3 });
  seriesCard('serDemand', 'Shoppers and demand: over time', null, { groups: /demand|retail|consumer|spend|rec_demand|rec_stone_sizes|market/i, top: 3 });
  seriesCard('serIndia', 'India exports (GJEPC): over time', null, { groups: /gjepc|india/i, top: 4 });
  seriesCard('serCompany', 'Company figures: over time', null, { groups: /company|revenue|sales|profit|stores|reports/i, top: 5 });

  /* ---------- researched figures for one part of the industry ---------- */
  function figsCard(id, title, track, secs) {
    JXC.define({
      id, code: 'FIG', title, keys: 'research figures estimates numbers ledger ' + (track || ''), w: 6, h: 5, minW: 3, minH: 3,
      render(ctx) {
        const pool = RECS.filter(r => recIn(r, track) && (!secs || secs.includes(r.sec))).sort((a, b) => pk(b.period) - pk(a.period));
        const have = [...new Set(pool.map(r => r.sec))], names = R.sections || {};
        let sec = 'all', q = '';
        const chips = h('div.chips'), box = h('div.scroll');
        const search = h('input.inp', { type: 'search', placeholder: 'Find a figure', 'aria-label': 'Find a figure', oninput: JXC.debounce(() => { q = search.value.trim().toLowerCase(); draw(); }, 120) });
        const paint = () => { clear(chips); const add = (k, label, n) => chips.append(h('button', { type: 'button', 'aria-pressed': String(sec === k), onclick: () => { sec = k; paint(); draw(); ctx.tableChanged(); } }, label, h('small', String(n)))); if (have.length > 1) { add('all', 'All', pool.length); have.forEach(s => add(s, names[s] || s, pool.filter(r => r.sec === s).length)); } };
        ctx.body.append(h('div.bar-ctl', chips, h('span', { style: { flex: 1 } }), search), box);
        const rows = () => pool.filter(r => (sec === 'all' || r.sec === sec) && (!q || ((r.metric || '') + ' ' + (r.entity || '') + ' ' + (r.src || '')).toLowerCase().includes(q)));
        function draw() { const rs = rows(); clear(box); if (!pool.length) { box.append(JXC.empty('No figures on file yet', 'They are part of the research ledger.')); return; } if (!rs.length) { box.append(JXC.empty('No figure matches', 'Try a shorter search.')); return; } rs.slice(0, 120).forEach(r => box.append(JXC.recRow(r))); ctx.sub(`${rs.length} sourced figures · newest first`); }
        paint(); draw();
        ctx.foot(h('span', 'Each figure names who published it and how solid it is: official statistics, a company’s own report, an analyst’s estimate, or a press report.'));
        return { table: () => ({ cols: [{ t: 'What', l: 1, wrap: 1 }, { t: 'Who or where', l: 1 }, { t: 'Figure' }, { t: 'Period', l: 1 }, { t: 'Type', l: 1 }, { t: 'Source', l: 1 }], rows: rows().map(r => [r.metric, r.entity || (r.iso ? JXC.cname(r.iso) : ''), { v: r.value, t: JXC.recValue(r) }, r.period || '', { v: r.kind, el: JXC.kindTag(r.kind) }, { v: r.src, el: r.url ? JXC.srcLink(r.src || 'source', r.url) : null }]), lin: rows().map(r => ({ src: r.src, url: r.url, kind: r.kind, checked: r.checked || null, restricted: r.restricted || null, sid: 'figure', oid: r.id })) }) };
      },
    });
  }
  figsCard('figsLab', 'Lab-grown: researched figures', 'lab');
  figsCard('figsNat', 'Natural diamonds: researched figures', 'nat');
  figsCard('figsJw', 'Jewellery: researched figures', 'jw');
  figsCard('figsLabPrice', 'Lab-grown prices: what has been published', 'lab', ['lgd_prices']);
  figsCard('figsNatPrice', 'Natural prices and rough sales: published figures', 'nat', ['natural_prices']);
  figsCard('figsLabDemand', 'Lab-grown demand: surveys and sales data', 'lab', ['demand', 'market_size', 'stone_sizes']);
  figsCard('figsNatDemand', 'Natural diamond demand: surveys and sales data', 'nat', ['demand', 'market_size', 'stone_sizes']);
  figsCard('figsJwDemand', 'Jewellery demand: market size and spending', 'jw', ['demand', 'market_size']);
  figsCard('figsLabRules', 'Lab-grown: rules and trade policy', 'lab', ['policy']);
  figsCard('figsNatRules', 'Natural diamonds: rules, sanctions and trade policy', 'nat', ['policy']);
  figsCard('figsNatHubs', 'Natural diamonds: trading hubs', 'nat', ['hubs_trade', 'india_exports']);
  figsCard('figsJwIndia', 'Jewellery exports from India (GJEPC)', 'jw', ['india_exports']);

  /* ---------- dated events for one part of the industry ---------- */
  const evTrack = new Map();
  for (const c of CO.all()) for (const ev of CO.events(c)) { if (!evTrack.has(ev)) evTrack.set(ev, new Set()); const s = evTrack.get(ev); if (c.track === 'both') { s.add('lab'); s.add('nat'); } else s.add(c.track); }
  const evIn = (ev, t) => { if (!t) return true; const txt = (ev.title || '') + ' ' + (ev.ents || []).join(' '), s = evTrack.get(ev); if (t === 'lab') return LAB.test(txt) || (!!s && s.has('lab')); if (s && s.size) return s.has(t); return t === 'nat' ? NAT.test(txt) && !LAB.test(txt) : JW.test(txt) && !LAB.test(txt) && !NAT.test(txt); };
  function eventsCard(id, title, track) {
    JXC.define({
      id, code: 'EVT', title, keys: 'events deals funding closures bankruptcies listings policy timeline ' + (track || ''), w: 6, h: 5, minW: 3, minH: 3,
      render(ctx) {
        const pool = (R.events || []).filter(e => e && e.title && evIn(e, track)).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
        let type = 'all'; const chips = h('div.chips'), box = h('div.scroll.rows');
        const types = [...new Set(pool.map(e => e.type).filter(Boolean))].sort();
        const paint = () => { clear(chips); const add = (k, label, n) => chips.append(h('button', { type: 'button', 'aria-pressed': String(type === k), onclick: () => { type = k; paint(); draw(); ctx.tableChanged(); } }, label, h('small', String(n)))); add('all', 'All', pool.length); types.forEach(t => add(t, t, pool.filter(e => e.type === t).length)); };
        ctx.body.append(h('div.bar-ctl', chips), box);
        const rows = () => pool.filter(e => type === 'all' || e.type === type);
        function draw() {
          clear(box); const rs = rows();
          if (!rs.length) { box.append(JXC.empty('No events on file', 'Deals, listings, closures and rule changes appear here as the ledger records them.')); return; }
          for (const e of rs.slice(0, 150)) { const who = (e.ents || []).map(n => [n, CO.get(n)]);
            box.append(h('div.row', h('span.tm', /^\d{4}-\d{2}-\d{2}/.test(e.date || '') ? fmt.day(e.date) : (e.date || '')), h('div.bd', e.url ? h('a.h', { href: e.url, target: '_blank', rel: 'noopener noreferrer' }, e.title) : h('span.h', e.title),
              h('div.m', e.type ? h('span.tag', e.type) : null, isNum(e.valueUsd) ? h('b', { style: { color: C.ink_1 } }, fmt.usd(e.valueUsd)) : null, who.map(([n, c]) => c ? h('button.tag.gold', { type: 'button', style: { cursor: 'pointer' }, title: 'Open ' + c.name, onclick: () => CO.open(c) }, n) : h('span.tag', n)), h('span', e.src || ''))))); }
          ctx.sub(`${rs.length} events · newest first`);
        }
        paint(); draw();
        return { table: () => ({ cols: [{ t: 'Date', l: 1 }, { t: 'Kind', l: 1 }, { t: 'What happened', l: 1, wrap: 1 }, { t: 'Value, US$', f: v => fmt.usd(v) }, { t: 'Source', l: 1 }], sort: 0, rows: rows().map(e => [e.date || '', e.type || '', e.title, e.valueUsd, { v: e.src || '', el: e.url ? JXC.srcLink(e.src || 'source', e.url) : null }]) }) };
      },
    });
  }
  eventsCard('evLab', 'Lab-grown: deals, closures and rule changes', 'lab');
  eventsCard('evNat', 'Natural diamonds: deals, closures and rule changes', 'nat');
  eventsCard('evJw', 'Jewellery: deals, listings and closures', 'jw');
  eventsCard('evAll', 'Every event on file', null);

  /* ---------- headlines for one topic ---------- */
  function newsCard(id, title, tags, not) {
    JXC.define({
      id, code: 'NWS', title, keys: 'headlines news press ' + tags.join(' '), w: 4, h: 5, minW: 3, minH: 3,
      render(ctx) {
        const items = (NEWS.items || []).filter(i => (i.g || []).some(g => tags.includes(g)) && !(not && (i.g || []).some(g => not.includes(g)))), box = h('div.scroll.rows'); ctx.body.append(box);
        if (!items.length) { box.append(JXC.empty('No headlines on file', 'They are collected on every data run.')); return {}; }
        for (const i of items.slice(0, 160)) box.append(h('div.row', h('span.tm', { title: fmt.stamp(i.d) }, fmt.ago(i.d)), h('div.bd', /^https?:\/\//i.test(i.u || '') ? h('a.h', { href: i.u, target: '_blank', rel: 'noopener noreferrer' }, i.t) : h('span.h', i.t),
          h('div.m', h('span', i.s || ''), (i.y || []).map(s => { const c = CO.get(s); return c ? h('button.tag.gold', { type: 'button', style: { cursor: 'pointer' }, onclick: () => CO.open(c) }, c.name) : null; })))));
        ctx.sub(`${items.length} headlines · newest first`);
        ctx.foot(h('span', 'Headlines from trade press and general news feeds. The link opens the publisher’s page.'));
        return { table: () => ({ cols: [{ t: 'When', l: 1 }, { t: 'Headline', l: 1, wrap: 1 }, { t: 'Publisher', l: 1 }], rows: items.map(i => [String(i.d || '').slice(0, 10), { v: i.t, el: h('a', { href: i.u, target: '_blank', rel: 'noopener noreferrer' }, i.t) }, i.s || '']), sort: 0 }) };
      },
    });
  }
  newsCard('newsLab', 'Lab-grown: latest headlines', ['lgd']);
  newsCard('newsNat', 'Natural diamonds and mining: latest headlines', ['natural'], ['lgd']);
  newsCard('newsJw', 'Jewellery retail: latest headlines', ['retail'], ['lgd']);

  /* ---------- listed companies of one part of the industry ---------- */
  function listedCard(id, title, track) {
    JXC.define({
      id, code: 'EQT', title, keys: 'listed companies shares stock market ' + (track || ''), w: 6, h: 5, minW: 3, minH: 3,
      render(ctx) {
        const pool = eqIn(track), box = h('div', { style: { display: 'contents' } }); ctx.body.append(box);
        const cols = () => [{ t: 'Company', l: 1 }, { t: 'Based in', l: 1 }, { t: 'Share price ' + JXC.perfName(JXC.state.perf)[1], f: v => fmt.pct(v, 1) }, { t: 'Market value, US$', f: v => fmt.usd(v) }, { t: 'Sales, US$', f: v => fmt.usd(v) }, { t: 'Operating margin', f: v => fmt.share(v) }, { t: 'P/E', f: v => fmt.x(v) }];
        const rows = () => pool.map(e => Object.assign([{ v: e.n, el: h('span.dir-nm', h('b', e.n), coOf(e) && coOf(e).deep ? h('span.tag.gold', 'Deep dive') : null) }, JXC.cname(e.c), { v: JXC.perfOf(e, JXC.state.perf), el: JXC.delta(JXC.perfOf(e, JXC.state.perf)) }, e.mcapUsd, e.flag ? null : e.revUsd, e.flag ? null : e.om, e.pe], { onclick: () => CO.open(e.s) }));
        const draw = () => { clear(box); if (!pool.length) { box.append(JXC.empty('No listed company on file', 'Most firms in this part of the industry are private: see the full list.')); return; } box.append(JXC.tableView(cols(), rows(), { sort: 3 })); ctx.sub(`${pool.length} listed companies · click one to open its page`); };
        draw(); ctx.on((s, keys) => { if (keys.includes('perf')) { draw(); ctx.tableChanged(); } });
        ctx.foot(...T.MKT_SRC('Sales and margins are the latest reported twelve months.'));
        return { table: () => ({ cols: cols(), rows: pool.map(e => [e.n, JXC.cname(e.c), JXC.perfOf(e, JXC.state.perf), e.mcapUsd, e.flag ? null : e.revUsd, e.flag ? null : e.om, e.pe]), sort: 3 }) };
      },
    });
  }
  listedCard('eqLab', 'Lab-grown: listed companies', 'lab');
  listedCard('eqNat', 'Natural diamonds: listed companies', 'nat');
  listedCard('eqJw', 'Jewellery: listed companies', 'jw');

  /* ---------- tiles: single figures ---------- */
  const rec1 = (re, ok) => RECS.filter(r => isNum(r.value) && re.test(r.metric) && (!ok || ok(r))).sort((a, b) => pk(a.period) - pk(b.period) || String(a.period).localeCompare(String(b.period)));
  function recTile(id, title, re, o = {}) {
    T.kpi({ id, title, get() {
      const all = rec1(re, o.ok); if (!all.length) return { sub: 'no figure on file' };
      // Actuals lead; a forecast is shown only beside them, labelled, or alone and labelled when nothing else is on file.
      const act = all.filter(r => !JXC.isForecast(r)), rs = act.length ? act : all;
      const l = rs[rs.length - 1], p = rs[rs.length - 2], f = o.f || (v => JXC.recValue({ value: v, unit: l.unit })), pc = /percent/i.test(l.unit);
      const lf = JXC.isForecast(l), nf = act.length ? all.filter(r => JXC.isForecast(r) && pk(r.period) > pk(l.period)).pop() : null;
      // A change is shown only between two figures from the same publisher for periods next to each other; estimates
      // by different analysts, or years apart, are not comparable and are left as a plain trail of figures.
      const near = p && (p.src || p.entity) === (l.src || l.entity) && pk(l.period) - pk(p.period) <= (/^\d{4}$/.test(String(l.period)) ? 100 : 12), cmp = !o.noDelta && near;
      return { value: f(l.value), unit: lf ? l.period + ' forecast' : undefined, delta: cmp ? (pc ? l.value - p.value : T.chg(l.value, p.value)) : undefined, du: pc ? ' pts' : '%', vs: (cmp ? 'on ' + p.period : (o.vs || (o.noDelta ? '' : JXC.kindName ? JXC.kindName(l.kind) : ''))) + (lf ? ' · analyst forecast' + (l.sdate ? ', published ' + l.sdate : '') : '') + (nf ? ` · ${nf.period} forecast ${f(nf.value)}` : ''), sub: `${l.entity || l.src || ''} · ${l.period}${lf ? ' forecast' : ''}`, series: rs.map(r => [String(r.period), r.value]), f, bars: o.bars !== false, color: o.color || C.s1, xName: 'Period', yName: o.yName || title,
        src: [h('span', 'Source: ', JXC.srcLink(l.src || l.entity, l.url)), JXC.kindTag(l.kind), o.note ? h('span', o.note) : null] };
    } });
  }
  T.worldKpi('kLgdRough', 'Lab-grown rough exports: world', () => '710421');
  T.worldKpi('kNatRough', 'Natural rough exports: world', () => '710231');
  T.worldKpi('kGoldJw', 'Non-silver precious jewellery exports: world', () => '711319');   // HS 7113.19: gold, platinum, palladium and parts, not gold alone
  T.worldKpi('kSilverJw', 'Silver jewellery exports: world', () => '711311');
  T.worldKpi('kFashionJw', 'Fashion jewellery exports: world', () => '7117');
  T.worldKpi('kJewImp', 'Fine jewellery imports: world', () => '7113', () => 'M');
  T.unitKpi('kNatPrice', 'Natural polished value: per carat', () => '710239');
  T.unitKpi('kNatRoughPrice', 'Natural rough value: per carat', () => '710231');
  T.unitKpi('kLgdRoughPrice', 'Lab-grown rough value: per carat', () => '710421');
  T.leadKpi('kNatLead', 'Largest natural polished exporter: share', () => '710239');
  T.leadKpi('kNatRoughLead', 'Largest natural rough exporter: share', () => '710231');
  T.leadKpi('kLgdRoughLead', 'Largest lab-grown rough exporter: share', () => '710421');
  T.leadKpi('kJwLead', 'Largest fine jewellery exporter: share', () => '7113');
  recTile('kKpWorld', 'Natural rough mined: world', /^World rough diamond production volume \(Kimberley/, { color: C.s2, f: v => fmt.compact(v) + ' ct', yName: 'World rough production, carats' });
  recTile('kKpValue', 'Value of rough mined: world', /^World rough diamond production value/, { color: C.s2, f: v => fmt.usd(v), yName: 'World rough production, US$ at the mine' });
  recTile('kKpPerCt', 'Rough value at the mine: per carat', /^World average rough diamond value per carat/, { color: C.s2, f: v => '$' + fmt.n(v, 0), yName: 'World average, US$ a carat' });
  recTile('kRapi', 'Natural 1 ct polished prices: month', /^RapNet\/Rapaport Trade Diamond Index \(RAPI\) for 1-carat diamonds, % change/, { ok: r => /^\d{4}-\d{2}$/.test(r.period), noDelta: true, vs: 'change in the month', color: C.s2, f: v => fmt.pct(v, 1), yName: 'RAPI 1 carat, change in the month', note: 'Rapaport’s index of asking prices for 1-carat natural diamonds. A negative bar is a fall in that month.' });
  recTile('kLgdSize', 'Lab-grown jewellery sales: world', /^Global lab-grown diamond jewellery (retail )?sales/, { f: v => fmt.usd(v), yName: 'Lab-grown jewellery sales, US$', note: 'Analyst estimates; different analysts in different years.' });
  recTile('kNatSize', 'Natural diamond jewellery sales: world', /^Global natural diamond jewellery sales/, { color: C.s2, f: v => fmt.usd(v) });
  recTile('kJwSize', 'Jewellery market: world', /^Global jewellery market size/, { color: C.s3, f: v => fmt.usd(v) });
  recTile('kGoldSize', 'Gold jewellery bought: world', /^Global gold jewellery consumption \(value\)/, { color: C.s3, f: v => fmt.usd(v) });
  recTile('kLgdProdWorld', 'Lab-grown gems grown: world', /^Global gem-quality lab-grown diamond production/, { f: v => fmt.compact(v) + ' ct', note: 'An analyst estimate. No official count of lab-grown output exists.' });
  recTile('kLgdWholesale', 'Lab-grown wholesale prices: on a year', /^Lab-grown diamond wholesale price change, year on year/, { noDelta: true, vs: 'on a year earlier', f: v => fmt.pct(v, 1) });
  recTile('kLgdRetail', 'Lab-grown 1 ct: US shop price', /^Average US retail price of a 1-carat lab-grown diamond/, { f: v => '$' + fmt.n(v, 0) });
  recTile('kIndiaLgdExp', 'India lab-grown exports: month', /^India polished lab-grown diamond exports$/, { ok: r => /^\d{4}-\d{2}$/.test(r.period), f: v => fmt.usd(v), yName: 'India polished lab-grown exports, US$', note: 'Monthly figures from India’s Gem and Jewellery Export Promotion Council.' });
  recTile('kIndiaNatExp', 'India natural polished exports: month', /^India cut and polished diamond exports$/, { ok: r => /^\d{4}-\d{2}$/.test(r.period), color: C.s2, f: v => fmt.usd(v), yName: 'India cut and polished diamond exports, US$' });
  recTile('kIndiaGoldExp', 'India gold jewellery exports: month', /^India gold jewellery exports \(plain and studded\)$/, { ok: r => /^\d{4}-\d{2}$/.test(r.period), color: C.s3, f: v => fmt.usd(v) });
  recTile('kRingSpend', 'US engagement ring: average spend', /^Average US engagement ring spend/, { color: C.s3, f: v => '$' + fmt.n(v, 0) });
  recTile('kHoliday', 'US holiday jewellery sales: growth', /^US holiday-season jewellery sales growth/, { noDelta: true, vs: 'on the season before', color: C.s3, f: v => fmt.pct(v, 1) });
  recTile('kNatSpend', 'Natural diamond piece: US spend', /^Average US consumer spend per natural diamond jewellery piece/, { color: C.s2, f: v => '$' + fmt.n(v, 0) });
  // Share baskets of the listed companies in one part of the industry.
  function basketTile(id, title, key, color, what) {
    T.kpi({ id, title, keys: ['perf'], get(st) {
      if (!IDX || !IDX.series[key]) return { sub: 'no basket on file' }; const v = IDX.series[key], n = 260, k = Math.max(0, v.length - n);
      return { value: fmt.n(v[v.length - 1], 1), unit: 'index', delta: T.periodChange(v, IDX.days, st.perf), vs: T.perfLabel(st.perf), sub: `${(IDX.counts || {})[key] || ''} ${what}, equal weight`, series: v.slice(k).map((x, i) => [new Date(IDX.days[k + i] * 86400000).toISOString().slice(0, 10), x]).filter(p => isNum(p[1])), f: x => fmt.n(x, 1), color, xName: 'Day', yName: 'Equal-weight basket, start = 100',
        src: T.MKT_SRC(`Every company counts equally; prices converted to ${IDX.basis || 'US dollars'}.`) };
    } });
  }
  basketTile('kBasketLab', 'Lab-grown growers: share basket', 'lgd', C.s1, 'listed growers');
  basketTile('kBasketNat', 'Diamond miners: share basket', 'miners', C.s2, 'listed miners');
  basketTile('kBasketLux', 'Luxury houses: share basket', 'luxury', C.s3, 'luxury houses');
  basketTile('kBasketRetail', 'Western jewellers: share basket', 'retail_west', C.s3, 'jewellers');
  // How many companies are on file for one part of the industry, by step in the chain.
  function countTile(id, title, track) {
    T.kpi({ id, title, get() {
      const pool = CO.all().filter(c => CO.inTrack(c, track)), by = CO.STAGES.map(s => [s[1], pool.filter(c => c.stage === s[0]).length]).filter(x => x[1]);
      return { value: fmt.n(pool.length), unit: 'companies', sub: `${pool.filter(c => c.listed).length} listed · ${pool.filter(c => !c.listed).length} private · ${pool.filter(c => c.deep).length} deep dives`, series: by, bars: true, f: v => fmt.n(v), color: TCOL[track] || C.ink_2, xName: 'Step in the chain', yName: 'Companies on file',
        src: [h('span', 'Listed companies from the market feed; private companies and deep dives from the research ledger.')] };
    } });
  }
  countTile('kCoLab', 'Lab-grown companies: on file', 'lab'); countTile('kCoNat', 'Natural diamond companies: on file', 'nat'); countTile('kCoJw', 'Jewellery companies: on file', 'jw'); countTile('kCoAll', 'Companies: on file', null);

  /* ---------- tiles: short rankings ---------- */
  function traders(id, title, code, flow) {
    T.top5({ id, title, get() {
      const y = JXC.bestYear(code), t = T.tot(code, y, flow); if (!t) return { rows: [], sub: T.comShort(code) };
      return { sub: `${T.comShort(code)} · ${flow === 'M' ? 'imports' : 'exports'} · ${y}`, color: T.comColor(code), src: T.TRADE_SRC(), cols: [{ t: 'Country', l: 1 }, { t: flow === 'M' ? 'Imports, US$' : 'Exports, US$', f: v => fmt.usd(v) }, { t: 'Share of world', f: v => fmt.share(v) }],
        rows: t.top.map(r => ({ name: JXC.cname(r[0]), value: r[1], text: fmt.usd(r[1]), go: { iso: r[0], com: code, flow }, cells: [JXC.cname(r[0]), r[1], t.w > 0 ? r[1] / t.w * 100 : null] })) };
    } });
  }
  traders('tLgdExporters', 'Lab-grown polished: top exporters', '710491', 'X'); traders('tLgdImporters', 'Lab-grown polished: top buyers', '710491', 'M');
  traders('tLgdRoughExporters', 'Lab-grown rough: top exporters', '710421', 'X'); traders('tLgdRoughImporters', 'Lab-grown rough: top buyers', '710421', 'M');
  traders('tNatExporters', 'Natural polished: top exporters', '710239', 'X'); traders('tNatImporters', 'Natural polished: top buyers', '710239', 'M');
  traders('tNatRoughExporters', 'Natural rough: top exporters', '710231', 'X'); traders('tNatRoughImporters', 'Natural rough: top buyers', '710231', 'M');
  traders('tJwExporters', 'Fine jewellery: top exporters', '7113', 'X'); traders('tJwImporters', 'Fine jewellery: top buyers', '7113', 'M');
  const P = v => fmt.pct(v, 1), upDown = v => v >= 0 ? (C.up_fill || C.up) : (C.down_fill || C.down);
  for (const [k, name] of [['lab', 'Lab-grown'], ['nat', 'Natural diamond'], ['jw', 'Jewellery']]) {
    const K = k.charAt(0).toUpperCase() + k.slice(1);
    T.ranked('t' + K + 'Listed', name + ' companies: by market value', { pool: () => eqIn(k), val: e => e.mcapUsd, f: v => fmt.usd(v), col: 'Market value, US$', color: () => TCOL[k] });
    T.ranked('t' + K + 'Perf', name + ' shares: over the period', { keys: ['perf'], n: 6, pool: () => eqIn(k), val: (e, st) => JXC.perfOf(e, st.perf), f: P, col: 'Share price change', sub: st => T.perfLabel(st.perf), color: upDown });
    T.top5({ id: 't' + K + 'Private', title: name + ' private firms: by sales', get() {
      const rows = CO.all().filter(c => !c.listed && CO.inTrack(c, k) && isNum(c.revUsd)).sort((a, b) => b.revUsd - a.revUsd);
      return { sub: `${rows.length} publish their sales`, color: TCOL[k], empty: 'No private company in this part of the industry publishes its sales.', src: [h('span', 'Source: the research ledger; each figure is cited on the company’s page. Converted to US dollars.')],
        cols: [{ t: 'Company', l: 1 }, { t: 'Sales, US$', f: v => fmt.usd(v) }, { t: 'Step in the chain', l: 1 }, { t: 'Based in', l: 1 }], rows: rows.map(c => ({ name: c.name, value: c.revUsd, text: fmt.usd(c.revUsd), go: { co: c.id }, cells: [c.name, c.revUsd, c.stageName, CO.place(c)] })) };
    } });
  }
  T.top5({ id: 'tMines', title: 'Largest mines: carats recovered', get() {
    // One row for each mine or group: its newest full-year figure where there is one, else its newest figure.
    const yr = r => (/^\d{4}$|^FY\s?\d{4}(-\d{2})?$/.test(String(r.period || '').trim()) ? 1 : 0), best = new Map();
    for (const r of RECS) { if (!(r.sec === 'natural_mines' && r.unit === 'carats' && isNum(r.value) && /^(Carats recovered|Run-of-mine carats produced|Carats produced|Rough diamond output)/i.test(r.metric))) continue; const k = String(r.entity || '').split(' (')[0].toLowerCase(), o = best.get(k); if (!o || yr(r) > yr(o) || (yr(r) === yr(o) && pk(r.period) > pk(o.period))) best.set(k, r); }
    const rows = [...best.values()].sort((a, b) => b.value - a.value);
    return { sub: `${rows.length} mines and groups report output`, color: C.s2, src: [h('span', 'Company production reports. Each is on the basis and for the period its owner states; open the detail for periods.')],
      cols: [{ t: 'Mine or group', l: 1 }, { t: 'Carats', f: v => fmt.compact(v) }, { t: 'Period', l: 1 }, { t: 'Country', l: 1 }], rows: rows.map(r => ({ name: String(r.entity || '').split(' (')[0], sub: r.period || '', value: r.value, text: fmt.compact(r.value) + ' ct', cells: [r.entity, r.value, r.period || '', r.iso ? JXC.cname(r.iso) : ''] })) };
  } });
  T.top5({ id: 'tKpCountries', title: 'Mining countries: carats', get() {
    const rows = (JXC.kpRows ? JXC.kpRows() : []).filter(r => isNum(r.value)).sort((a, b) => b.value - a.value);
    return { sub: rows.length ? `Kimberley Process · ${rows[0].period}` : '', color: C.s2, src: [h('span', 'Source: Kimberley Process Certification Scheme, annual statistics reported by governments.')],
      cols: [{ t: 'Country', l: 1 }, { t: 'Carats mined', f: v => fmt.compact(v) }, { t: 'Value at the mine, US$', f: v => fmt.usd(v) }, { t: 'US$ a carat', f: v => fmt.n(v, 0) }], rows: rows.map(r => ({ name: JXC.cname(r.iso), value: r.value, text: fmt.compact(r.value) + ' ct', go: { iso: r.iso, com: '710231' }, cells: [JXC.cname(r.iso), r.value, (r.extra || {}).value_usd, (r.extra || {}).usd_per_carat] })) };
  } });

  /* ---------- the chain: each step from rough to jewellery, with its headline figure, as a way in ---------- */
  const worldFig = (code, flow) => { const y = JXC.bestYear(code), t = T.tot(code, y, flow || 'X'); return t ? { v: fmt.usd(t.w), s: `world ${flow === 'M' ? 'imports' : 'exports'}, ${y}`, src: 'UN Comtrade' } : null; };
  const recFig = (re, f) => { const r = rec1(re).pop(); return r ? { v: f ? f(r.value) : JXC.recValue(r), s: `${r.period} · ${JXC.lc ? '' : ''}${r.src || r.entity || ''}`, kind: r.kind } : null; };
  const nCo = (t, stages) => CO.all().filter(c => CO.inTrack(c, t) && stages.includes(c.stage)).length;
  function chainCard(id, title, steps, lead) {
    JXC.define({
      id, code: 'CHN', title, kind: 'chain', open: false, keys: 'chain pipeline rough polished jewellery steps', w: 6, h: 4, minW: 3, minH: 3,
      render(ctx) {
        const box = h('div.chain'); ctx.body.append(box);
        steps().forEach((s, i) => { if (i) box.append(h('span.arrow', { 'aria-hidden': 'true' }, '→'));
          box.append(h('button.step', { type: 'button', title: 'Open ' + s.to, onclick: () => JXC.grid.open(s.ws) }, h('span.k', s.k), h('b.num', s.fig ? s.fig.v : '–'), h('span.s', s.fig ? s.what + ': ' + s.fig.s : s.what + ': no figure published'), s.n ? h('span.n', s.n + ' companies on file') : null, h('span.go', 'Open →'))); });
        ctx.sub(lead);
        return {};
      },
    });
  }
  chainCard('chainLab', 'Lab-grown: from reactor to ring', () => [
    { k: '1 · Growing', what: 'Rough stones traded', fig: worldFig('710421'), n: nCo('lab', ['growing', 'technology']), ws: 'lgGrow', to: 'Growing and rough' },
    { k: '2 · Cutting and polishing', what: 'Polished stones traded', fig: worldFig('710491'), n: nCo('lab', ['cutting', 'trading', 'grading']), ws: 'lgTrade', to: 'Polished trade' },
    { k: '3 · Jewellery', what: 'Sold to shoppers', fig: recFig(/^Global lab-grown diamond jewellery (retail )?sales/, v => fmt.usd(v)), n: nCo('lab', ['retail', 'luxury']), ws: 'lgPrice', to: 'Prices and demand' }], 'click a step to open its screen');
  chainCard('chainNat', 'Natural: from mine to ring', () => [
    { k: '1 · Mining', what: 'Rough mined', fig: recFig(/^World rough diamond production value/, v => fmt.usd(v)), n: nCo('nat', ['mining']), ws: 'natMine', to: 'Mining and rough' },
    { k: '2 · Cutting and polishing', what: 'Polished stones traded', fig: worldFig('710239'), n: nCo('nat', ['cutting', 'trading', 'grading', 'technology']), ws: 'natCut', to: 'Cutting and polished trade' },
    { k: '3 · Jewellery', what: 'Sold to shoppers', fig: recFig(/^Global natural diamond jewellery sales/, v => fmt.usd(v)), n: nCo('nat', ['retail', 'luxury']), ws: 'natPrice', to: 'Prices and sales' }], 'click a step to open its screen');
  chainCard('chainJw', 'Jewellery: made, traded, sold', () => [
    { k: '1 · Made and exported', what: 'Fine jewellery traded', fig: worldFig('7113'), n: null, ws: 'jw', to: 'Trade' },
    { k: '2 · Sold in shops', what: 'World jewellery market', fig: recFig(/^Global jewellery market size/, v => fmt.usd(v)), n: nCo('jw', ['retail']), ws: 'jwRetail', to: 'Retail and demand' },
    { k: '3 · The companies', what: 'Listed jewellers, market value', fig: (() => { const v = T.sum(eqIn('jw').map(e => e.mcapUsd)); return v ? { v: fmt.usd(v), s: `${eqIn('jw').length} listed companies` } : null; })(), n: nCo('jw', ['retail', 'luxury']), ws: 'jwCo', to: 'Companies' }], 'click a step to open its screen');

  /* ---------- section headings on a board ---------- */
  function heading(id, title, text, ws, label) {
    JXC.define({ id, code: 'HDG', title, kind: 'head', open: false, keys: '', w: 12, h: 1, minW: 2, minH: 1,
      render(ctx) { ctx.body.append(h('div.hd', h('span.t', title), h('span.x', text), ws ? h('button.btn.sm', { type: 'button', onclick: () => JXC.grid.open(ws) }, (label || 'Open the section') + ' →') : null)); return {}; } });
  }
  heading('hdLab', 'Lab-grown diamonds', 'Grown in a reactor or a press, then cut, set and sold.', 'lg');
  heading('hdNat', 'Natural diamonds', 'Mined, sorted, cut and polished, then set and sold.', 'nat');
  heading('hdJw', 'Jewellery', 'Finished pieces: who makes them, who sells them, what shoppers spend.', 'jw');
  heading('hdNow', 'Today', 'The daily brief, the movers and the wire.', 'signals', 'Open the news');
  heading('hdGrowers', 'Who grows', 'Every grower and machine maker on file.', null);
  heading('hdMiners', 'Who mines', 'Every miner on file.', null);

  /* ---------- the directory of sources ---------- */
  JXC.define({
    id: 'srcDir', code: 'SRC', title: 'Source directory: where the industry’s numbers come from', kind: 'list', open: false, keys: 'sources data providers statistics where from directory', w: 12, h: 10, minW: 4, minH: 4,
    render(ctx) {
      let pool = (PF.sources || []).map(s => ({ name: s.name, pub: s.publisher || '', type: s.type || '', track: s.track || 'all', covers: s.covers || '', freq: s.frequency || '', lag: s.lag || '', access: s.access || '', url: s.url, note: s.note || '', n: 0 }));
      const used = new Map(); for (const r of RECS) if (r.url) { let k; try { k = new URL(r.url).hostname.replace(/^www\./, ''); } catch (e) { continue; } used.set(k, (used.get(k) || 0) + 1); }
      const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
      pool.forEach(s => { s.n = used.get(hostOf(s.url)) || 0; });
      const researched = pool.length > 0;
      if (!researched) { const by = new Map(); for (const r of RECS) { const k = r.src || r.entity; if (!k) continue; if (!by.has(k)) by.set(k, { name: k, pub: '', type: ({ official: 'official statistics', 'company-reported': 'company filings', 'analyst-estimate': 'analyst', 'press-report': 'trade press' })[r.kind] || '', track: recTrack(r), covers: (R.sections || {})[r.sec] || r.sec, freq: '', lag: '', access: '', url: r.url, note: '', n: 0, tk: new Set() }); const s = by.get(k); s.n++; s.tk.add(recTrack(r)); } pool = [...by.values()]; pool.forEach(s => { if (s.tk.size > 1) s.track = 'all'; s.track = ({ lab: 'lab-grown', nat: 'natural', jw: 'jewellery' })[s.track] || 'all'; }); }
      const st = { q: '', track: 'all', type: 'all', access: 'all' }, box = h('div.dir-box'), count = h('span.dir-n');
      const uniq = k => [...new Set(pool.map(s => s[k]).filter(Boolean))].sort();
      const search = h('input.inp', { type: 'search', placeholder: 'Find a source or a topic', 'aria-label': 'Find a source', oninput: JXC.debounce(() => { st.q = search.value.trim().toLowerCase(); draw(); }, 120) });
      ctx.body.append(h('div.dir-ctl', search, JXC.seg([['all', 'All'], ['lab-grown', 'Lab-grown', C.s1], ['natural', 'Natural', C.s2], ['jewellery', 'Jewellery', C.s3]], st.track, v => { st.track = v; draw(); }, 'Part of the industry'),
        uniq('type').length > 1 ? JXC.select([['all', 'Every kind of source']].concat(uniq('type').map(x => [x, x.charAt(0).toUpperCase() + x.slice(1)])), st.type, v => { st.type = v; draw(); }, 'Kind of source') : null,
        uniq('access').length > 1 ? JXC.select([['all', 'Free and paid']].concat(uniq('access').map(x => [x, x.charAt(0).toUpperCase() + x.slice(1)])), st.access, v => { st.access = v; draw(); }, 'Access') : null, count), box);
      let shown = pool;
      function draw() {
        shown = pool.filter(s => (st.track === 'all' || s.track === st.track || s.track === 'all') && (st.type === 'all' || s.type === st.type) && (st.access === 'all' || s.access === st.access) && (!st.q || (s.name + ' ' + s.pub + ' ' + s.covers + ' ' + s.type).toLowerCase().includes(st.q)));
        clear(box); count.textContent = `${shown.length} of ${pool.length} sources`;
        if (!shown.length) { box.append(JXC.empty('No source matches', 'Clear the search or widen the filters.')); return; }
        const cap = x => x ? x.charAt(0).toUpperCase() + x.slice(1) : '';
        box.append(JXC.tableView([{ t: 'Source', l: 1 }, { t: 'What it covers', l: 1, wrap: 1 }, { t: 'Kind', l: 1 }, { t: 'For', l: 1 }, { t: 'How often', l: 1 }, { t: 'Access', l: 1 }, { t: 'Figures used here' }],
          shown.map(s => [{ v: s.name, el: h('span.dir-nm', s.url ? h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, h('b', s.name)) : h('b', s.name), s.pub && s.pub !== s.name ? h('span.muted', s.pub) : null) }, { v: s.covers, el: h('span.dir-what', s.covers + (s.lag ? ' Published: ' + s.lag + '.' : '')) }, cap(s.type), cap(s.track === 'all' ? 'every part' : s.track), cap(s.freq), cap(s.access), s.n || null]), { sort: researched ? -1 : 6 }));
      }
      draw();
      ctx.sub(researched ? `${pool.length} sources, with what each covers and how to get it` : `${pool.length} sources cited in the research ledger`);
      ctx.foot(h('span', 'A directory of who publishes what about diamonds and jewellery. “Figures used here” counts the researched figures in this terminal taken from that publisher’s site. The live feeds are listed on the Feeds screen.'));
      return { table: () => ({ cols: [{ t: 'Source', l: 1 }, { t: 'Publisher', l: 1 }, { t: 'What it covers', l: 1, wrap: 1 }, { t: 'Kind', l: 1 }, { t: 'For', l: 1 }, { t: 'How often', l: 1 }, { t: 'Access', l: 1 }, { t: 'Link', l: 1 }], rows: shown.map(s => [s.name, s.pub, s.covers, s.type, s.track, s.freq, s.access, s.url || '']) }) };
    },
  });
})();
