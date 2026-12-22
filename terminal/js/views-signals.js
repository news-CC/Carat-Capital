/* News and signals workspace (what the headlines are about, who is named, what is unusual, notable moves across every feed),
   plus two cards added to "Prices and demand": which prices move together, and jewellery prices after inflation. */
(function () {
  'use strict';
  const { h, clear, fmt, C, E, store, isNum } = JXC, D = JXC.data, X = JXC.X;
  if (!X) return;
  const NEWS = D.news || { items: [], flow: {}, tagNames: {} };
  const A = X.A;
  // Topic colours are fixed: each topic keeps its colour whatever is shown. China and company results fold into Other.
  const TAGS = ['lgd', 'natural', 'retail', 'gold', 'policy', 'india', 'prices', 'deals'];
  const tagCol = t => (TAGS.includes(t) ? C['s' + (TAGS.indexOf(t) + 1)] : C.mute);
  const tagName = t => (NEWS.tagNames || {})[t] || (t === 'other' ? 'Other topics' : t);
  const NEWS_SRC = () => h('span', 'Headlines from public news feeds (', String((NEWS.items || []).length), ' collected)');
  const day = iso => String(iso || '').slice(0, 10);
  const days = () => Object.keys(NEWS.flow || {}).sort();
  const noNews = ctx => ctx.body.append(JXC.empty('No headlines yet', 'They are collected on the next data run.'));

  /* ======================================================================
     SVL: what the news is about, day by day
     ====================================================================== */
  JXC.define({
    id: 'sgVolume', code: 'SVL', title: 'News topics, day by day', keys: 'what the news is about day by day news volume topics headlines per day stacked lab grown natural retail gold policy', w: 7, h: 8, minW: 4, minH: 5,
    render(ctx) {
      if (!(NEWS.items || []).length) { noNews(ctx); return {}; }
      let mode = store.get('svl.mode', 'n'), lastTable = null;
      const head = h('div.headline');
      ctx.body.append(X.ctl(JXC.seg([['n', 'Headlines'], ['pct', 'Share of the day']], mode, v => { mode = v; store.set('svl.mode', v); draw(); ctx.tableChanged(); }, 'Show')), head);
      const cb = X.chartBox(ctx);
      function draw() {
        const ds = days(), F = NEWS.flow;
        const other = ds.map(d => { const o = F[d] || {}; return Object.keys(o).filter(k => k !== 'all' && !TAGS.includes(k)).reduce((s, k) => s + o[k], 0); });
        const ser = TAGS.map(t => ({ t, data: ds.map(d => (F[d] || {})[t] || 0) })).filter(s => X.sum(s.data) > 0);
        if (X.sum(other) > 0) ser.push({ t: 'other', data: other });
        const all = ds.map(d => (F[d] || {}).all || 0);
        const val = (s, i) => (mode === 'pct' ? (all[i] ? Math.round(s.data[i] / all[i] * 1000) / 10 : 0) : s.data[i]);
        const tot = X.sum(all), top = ser.slice().sort((a, b) => X.sum(b.data) - X.sum(a.data))[0];
        ctx.sub(`${ds.length} days · ${tot} headlines · a headline with two topics counts in both`);
        clear(head).append(h('span', h('span.big', fmt.n(tot / Math.max(1, ds.length), 1)), h('span.cap', ' headlines a day on average')));
        if (top) head.append(h('span', h('span.swatch', { style: { background: tagCol(top.t) } }), h('span.cap', 'most covered: '), h('b', tagName(top.t))));
        cb.show(E.base({
          legend: E.legend(), grid: { top: 34, right: 18 },
          tooltip: E.tip({ formatter: ps => { ps = [].concat(ps).filter(p => p.value > 0).sort((a, b) => b.value - a.value); const i = ps.length ? ps[0].dataIndex : 0; return E.tt(fmt.day ? fmt.day(ds[i]) : ds[i], ps.map(p => ({ color: p.color, name: p.seriesName, value: mode === 'pct' ? fmt.share(p.value) : String(p.value) })), `${all[i]} headlines that day`); } }),
          xAxis: E.cat(ds.map(d => d.slice(5)), { boundaryGap: false }), yAxis: E.val({ min: 0, axisLabel: { formatter: mode === 'pct' ? X.pctAx : (v => v) } }),
          series: ser.map(s => E.line(tagName(s.t), ds.map((d, i) => val(s, i)), tagCol(s.t), { stack: mode === 'pct' ? undefined : 'n', areaStyle: mode === 'pct' ? undefined : { color: JXC.rgba(tagCol(s.t), 0.28) }, lineStyle: { width: mode === 'pct' ? 2 : 1 } })),
        }));
        lastTable = { cols: [{ t: 'Day', l: 1 }, { t: 'All' }, ...ser.map(s => ({ t: tagName(s.t) }))], sort: 0, rows: ds.map((d, i) => [d, all[i], ...ser.map(s => s.data[i])]) };
        ctx.foot(mode === 'pct' ? 'Share of the day: headlines with that topic ÷ all headlines that day (lines, not stacked, as topics overlap). ' : 'Stacked counts of headlines by topic. Topics are tagged by keywords in the headline. ', NEWS_SRC());
      }
      draw();
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     SSH: lab-grown's share of the coverage
     ====================================================================== */
  JXC.define({
    id: 'sgShare', code: 'SSH', title: 'Lab-grown share of the news', keys: 'how much of the news is about lab-grown news share coverage lab grown natural attention seven day', w: 5, h: 8, minW: 4, minH: 5,
    render(ctx) {
      if (!(NEWS.items || []).length) { noNews(ctx); return {}; }
      let lastTable = null;
      const head = h('div.headline'); ctx.body.append(head);
      const cb = X.chartBox(ctx);
      const ds = days(), F = NEWS.flow, all = ds.map(d => (F[d] || {}).all || 0);
      const r7 = t => { const a = X.roll(ds.map(d => (F[d] || {})[t] || 0), 7), b = X.roll(all, 7); return a.map((v, i) => (isNum(v) && b[i] >= 30 ? Math.round(v / b[i] * 1000) / 10 : null)); };
      const L = r7('lgd'), N = r7('natural');
      const n = X.lastIdx(L);
      ctx.sub('share of headlines in the seven days to each date');
      if (n >= 0) { head.append(h('span', h('span.swatch', { style: { background: C.s1 } }), h('span.big', fmt.share(L[n], 0)), h('span.cap', ' lab-grown')), h('span', h('span.swatch', { style: { background: C.s2 } }), h('span.big', fmt.share(N[n], 0)), h('span.cap', ' natural and mining'))); const fi = L.findIndex(isNum); if (fi < n) head.append(h('span.cap', 'lab-grown ', JXC.delta(L[n] - L[fi], 1, ' pts'), ' since ' + ds[fi].slice(5))); }
      if (n < 0) cb.empty('Not enough days yet', 'A seven-day share needs a week of headlines with at least thirty in total.');
      else cb.show(E.base({
        legend: E.legend(), grid: { top: 34, right: 18 },
        tooltip: E.tip({ formatter: ps => { const i = [].concat(ps)[0].dataIndex; return E.tt('Seven days to ' + ds[i], [{ color: C.s1, name: 'Lab-grown', value: fmt.share(L[i]) }, { color: C.s2, name: 'Natural and mining', value: fmt.share(N[i]) }]); } }),
        xAxis: E.cat(ds.map(d => d.slice(5)), { boundaryGap: false }), yAxis: E.val({ min: 0, axisLabel: { formatter: X.pctAx } }),
        series: [E.line('Lab-grown', L, C.s1, { connectNulls: false }), E.line('Natural and mining', N, C.s2, { connectNulls: false })],
      }));
      lastTable = { cols: [{ t: 'Seven days to', l: 1 }, { t: 'Lab-grown share', f: v => fmt.share(v) }, { t: 'Natural share', f: v => fmt.share(v) }], sort: 0, rows: ds.map((d, i) => [d, L[i], N[i]]) };
      ctx.foot('Headlines tagged with each topic ÷ all headlines, seven-day sums (at least thirty headlines). A headline can carry both tags. ', NEWS_SRC());
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ---------- names in headlines ---------- */
  const NAME_ISOS = ['IND', 'USA', 'CHN', 'HKG', 'ARE', 'BEL', 'ISR', 'BWA', 'ZAF', 'RUS', 'CAN', 'AUS', 'GBR', 'CHE', 'NAM', 'AGO', 'COD', 'SGP', 'THA', 'JPN', 'ITA', 'FRA', 'LSO', 'SLE', 'ZWE', 'TZA'];
  const ALIASES = { USA: ['United States', 'U.S.', 'US ', 'America'], GBR: ['United Kingdom', 'UK ', 'Britain', 'British'], ARE: ['UAE', 'Dubai', 'Emirates'], HKG: ['Hong Kong'], COD: ['Congo'], RUS: ['Russia', 'Alrosa'], IND: ['India', 'Surat', 'Mumbai'], BEL: ['Belgium', 'Antwerp'], CHN: ['China', 'Chinese'], ZAF: ['South Africa'] };
  const isoPatterns = () => NAME_ISOS.map(iso => { const n = JXC.cname(iso); const words = [...new Set([n, ...(ALIASES[iso] || [])])].map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ $/, '\\b')); return [iso, new RegExp('\\b(' + words.join('|') + ')', 'i')]; });
  function nameCounts(kind, since) {
    const items = (NEWS.items || []).filter(i => !since || day(i.d) >= since), m = new Map();
    if (kind === 'co') { for (const i of items) for (const y of (i.y || [])) { const o = m.get(y) || { k: y, n: 0, items: [] }; o.n++; o.items.push(i); m.set(y, o); } }
    else { const pats = isoPatterns(); for (const i of items) for (const [iso, re] of pats) if (re.test(i.t)) { const o = m.get(iso) || { k: iso, n: 0, items: [] }; o.n++; o.items.push(i); m.set(iso, o); } }
    return [...m.values()].sort((a, b) => b.n - a.n);
  }

  /* ======================================================================
     SNM: most-named companies and countries
     ====================================================================== */
  JXC.define({
    id: 'sgNames', code: 'SNM', title: 'Who is in the headlines', keys: 'most named companies countries mentions news tickers', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      if (!(NEWS.items || []).length) { noNews(ctx); return {}; }
      let kind = store.get('snm.kind', 'co'), lastTable = null;
      const head = h('div.headline'), list = h('div.scroll');
      ctx.body.append(X.ctl(JXC.seg([['co', 'Listed companies'], ['geo', 'Countries']], kind, v => { kind = v; store.set('snm.kind', v); draw(); ctx.tableChanged(); }, 'Show')), head, list);
      function draw() {
        const R = nameCounts(kind).slice(0, 18), tot = (NEWS.items || []).length;
        clear(head); clear(list);
        ctx.sub(`${tot} headlines · ${kind === 'co' ? 'companies tracked in this terminal' : 'countries named in the headline'} · click to select`);
        if (!R.length) { list.append(JXC.empty('Nobody named yet', '')); lastTable = null; return; }
        const nm = r => (kind === 'co' ? ((JXC.sym(r.k) || {}).n || r.k) : JXC.cname(r.k));
        head.append(h('span', h('b', nm(R[0])), h('span.cap', ` leads with ${R[0].n} headlines (${fmt.share(R[0].n / tot * 100, 0)} of all)`)));
        list.append(JXC.bars(R.map(r => ({ name: nm(r), value: r.n, text: String(r.n), color: kind === 'geo' ? (JXC.countryColor(r.k) || C.ink_3) : C.ink_3, sel: kind === 'geo' ? JXC.state.country === r.k : JXC.state.symbol === r.k, title: r.items.slice(0, 4).map(i => '• ' + i.t).join('\n'), onclick: () => (kind === 'co' ? JXC.set({ symbol: r.k }) : JXC.set({ country: JXC.state.country === r.k ? null : r.k })) }))));
        lastTable = { cols: [{ t: kind === 'co' ? 'Company' : 'Country', l: 1 }, { t: 'Headlines' }, { t: 'Latest headline', l: 1, wrap: 1 }], sort: 1, rows: R.map(r => { const last = r.items.slice().sort((a, b) => String(b.d).localeCompare(String(a.d)))[0]; return [nm(r), r.n, { v: last.t, el: JXC.srcLink(last.t, last.u) }]; }) };
      }
      draw();
      ctx.foot('Companies: matched to the listed companies this terminal follows. Countries: the country’s name or main city in the headline text. ', NEWS_SRC());
      ctx.on((s, keys) => { if (keys.includes('country') || keys.includes('symbol')) draw(); });
      return { table: () => lastTable };
    },
  });

  /* ======================================================================
     SSR: the busiest sources
     ====================================================================== */
  JXC.define({
    id: 'sgSources', code: 'SSR', title: 'Where the headlines come from', keys: 'news sources publishers busiest rapaport jck national jeweler economic times', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      if (!(NEWS.items || []).length) { noNews(ctx); return {}; }
      const m = new Map();
      for (const i of NEWS.items) { const o = m.get(i.s) || { s: i.s, n: 0, lgd: 0, nat: 0, last: '' }; o.n++; if ((i.g || []).includes('lgd')) o.lgd++; if ((i.g || []).includes('natural')) o.nat++; if (i.d > o.last) o.last = i.d; m.set(i.s, o); }
      const R = [...m.values()].sort((a, b) => b.n - a.n), tot = NEWS.items.length, top5 = X.sum(R.slice(0, 5).map(r => r.n));
      ctx.sub(`${R.length} publishers · ${tot} headlines`);
      ctx.body.append(h('div.headline', h('span', h('span.big', fmt.share(top5 / tot * 100, 0)), h('span.cap', ' of headlines come from the five busiest publishers'))));
      ctx.body.append(h('div.scroll', JXC.bars(R.slice(0, 20).map(r => ({ name: r.s, value: r.n, text: String(r.n), color: C.ink_3, title: `${r.s}: ${r.n} headlines, ${r.lgd} about lab-grown, ${r.nat} about natural; latest ${day(r.last)}` })))));
      ctx.foot('Count of collected headlines per publisher. Hover a row, or open the table, for how many were about lab-grown and natural diamonds. ', NEWS_SRC());
      return { table: () => ({ cols: [{ t: 'Publisher', l: 1 }, { t: 'Headlines' }, { t: 'Lab-grown' }, { t: 'Natural' }, { t: 'Lab-grown share', f: v => fmt.share(v) }, { t: 'Latest', l: 1 }], sort: 1, rows: R.map(r => [r.s, r.n, r.lgd, r.nat, r.lgd / r.n * 100, day(r.last)]) }) };
    },
  });

  /* ======================================================================
     SLT: the latest lab-grown headlines
     ====================================================================== */
  JXC.define({
    id: 'sgLatest', code: 'SLT', title: 'Latest lab-grown headlines', keys: 'latest news lab grown headlines recent stories', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      if (!(NEWS.items || []).length) { noNews(ctx); return {}; }
      let tag = store.get('slt.tag', 'lgd');
      const list = h('div.scroll');
      ctx.body.append(X.ctl(JXC.seg([['lgd', 'Lab-grown', tagCol('lgd')], ['natural', 'Natural', tagCol('natural')], ['policy', 'Policy', tagCol('policy')]], tag, v => { tag = v; store.set('slt.tag', v); draw(); ctx.tableChanged(); }, 'Topic')), list);
      const pick = () => NEWS.items.filter(i => (i.g || []).includes(tag)).sort((a, b) => String(b.d).localeCompare(String(a.d)));
      function draw() {
        const R = pick(); clear(list);
        ctx.sub(`${R.length} headlines tagged ${tagName(tag).toLowerCase()} · newest first`);
        if (!R.length) { list.append(JXC.empty('No headlines on this topic yet', '')); return; }
        for (const i of R.slice(0, 40)) list.append(h('div.rec', h('div', h('div.m', /^https?:\/\//.test(i.u || '') ? h('a', { href: i.u, target: '_blank', rel: 'noopener noreferrer' }, i.t) : i.t), h('div.e', i.s + ' · ' + day(i.d) + ((i.g || []).length > 1 ? ' · also ' + i.g.filter(t => t !== tag).map(tagName).join(', ') : '')))));
      }
      draw();
      ctx.foot('Headlines tagged by keywords in the title; a headline can carry several topics. Links open the publisher’s page. ', NEWS_SRC());
      return { table: () => ({ cols: [{ t: 'Date', l: 1 }, { t: 'Headline', l: 1, wrap: 1 }, { t: 'Publisher', l: 1 }], sort: 0, rows: pick().map(i => [day(i.d), { v: i.t, el: JXC.srcLink(i.t, i.u) }, i.s]) }) };
    },
  });

  /* ======================================================================
     SUN: what is unusual this week
     ====================================================================== */
  JXC.define({
    id: 'sgUnusual', code: 'SUN', title: 'What is unusual this week', keys: 'unusual spike this week attention topics names news anomaly', w: 6, h: 8, minW: 4, minH: 5,
    render(ctx) {
      if (!(NEWS.items || []).length) { noNews(ctx); return {}; }
      const ds = days(), F = NEWS.flow;
      if (ds.length < 14) { ctx.body.append(JXC.empty('Not enough history yet', 'This compares the last seven days with the weeks before, so it needs at least two weeks of headlines.')); return {}; }
      const cut = ds[ds.length - 7], wk = ds.slice(-7), prior = ds.slice(0, -7), weeks = prior.length / 7;
      const cnt = (t, list) => X.sum(list.map(d => (F[d] || {})[t] || 0));
      const allW = cnt('all', wk), allP = cnt('all', prior) / weeks;
      const tags = Object.keys(NEWS.tagNames || {}).map(t => { const a = cnt(t, wk), b = cnt(t, prior) / weeks, shareA = allW ? a / allW * 100 : null, shareB = allP ? b / allP * 100 : null; return { k: 't:' + t, name: tagName(t), color: tagCol(t), a, b, chg: shareA != null && shareB != null ? shareA - shareB : null, kind: 'Topic' }; }).filter(r => r.a + r.b >= 3);
      const nw = new Map(nameCounts('co', cut).map(r => [r.k, r.n])), np = new Map(nameCounts('co').map(r => [r.k, r.n]));
      // Companies are compared by share of all headlines too, because the number of headlines collected per week has grown.
      const names = [...nw.entries()].map(([k, a]) => { const b = ((np.get(k) || 0) - a) / weeks, sA = allW ? a / allW * 100 : 0, sB = allP ? b / allP * 100 : 0; return { k: 'c:' + k, sym: k, name: (JXC.sym(k) || {}).n || k, color: C.ink_3, a, b, chg: sA - sB, kind: 'Company' }; }).filter(r => r.a >= 3 && r.chg >= 2);
      const R = [...tags.filter(r => Math.abs(r.chg) >= 3), ...names].sort((x, y) => Math.abs(y.chg) - Math.abs(x.chg));
      ctx.sub(`the seven days from ${cut} against the average week since ${ds[0]}, as shares of all headlines`);
      ctx.body.append(h('div.headline', h('span', h('span.big', String(allW)), h('span.cap', ' headlines this week, against '), h('b', fmt.n(allP, 0)), h('span.cap', ' in an average week before. Fewer were collected in early weeks, so everything below compares shares of coverage, not counts.'))));
      const list = h('div.scroll'); ctx.body.append(list);
      if (!R.length) list.append(JXC.empty('Nothing stands out', 'No topic moved three points or more and no company gained two points of coverage.'));
      else for (const r of R) list.append(h('div.rec', h('div', h('div.m', h('span.swatch', { style: { background: r.color } }), r.name), h('div.e', `${r.kind} · ${r.a} headlines this week, ${fmt.n(r.b, 1)} in an average week before`)),
        h('div', h('div.val', JXC.delta(r.chg, 1, ' pts')), h('div.per', 'share of coverage')),
        r.sym ? h('div.ft', h('button.linkbtn', { type: 'button', onclick: () => JXC.set({ symbol: r.sym }) }, 'Select this company')) : null));
      ctx.foot('Change in share of all headlines, in percentage points: topics that moved 3 points or more, companies named at least three times that gained 2 points or more. ', NEWS_SRC());
      return { table: () => ({ cols: [{ t: 'What', l: 1 }, { t: 'Type', l: 1 }, { t: 'This week' }, { t: 'Average week before', f: v => fmt.n(v, 1) }, { t: 'Change in share, points', f: v => fmt.n(v, 1) }], sort: 2, rows: [...tags, ...names].map(r => [r.name, r.kind, r.a, r.b, r.chg]) }) };
    },
  });

  /* ======================================================================
     SMV: notable moves across every feed
     ====================================================================== */
  const MOVE_KIND = { trade: 'Trade', eu: 'EU trade', macro: 'US statistics', metal: 'Metal price', basket: 'Share basket', research: 'New research', event: 'Event' };
  JXC.define({
    id: 'sgMoves', code: 'SMV', title: 'Notable moves across every feed', keys: 'notable moves biggest changes signals trade prices baskets metals statistics events ranked', w: 12, h: 9, minW: 5, minH: 5,
    render(ctx) {
      ctx.body.classList.add('xlg');
      const M = A.moves || [];
      if (!M.length) { ctx.body.append(JXC.empty('No notable moves', 'They are worked out on each data run.')); return {}; }
      let k = store.get('smv.k', 'all');
      const list = h('div.scroll');
      const kinds = [...new Set(M.map(m => m.k))];
      if (k !== 'all' && !kinds.includes(k)) k = 'all';
      ctx.body.append(X.ctl(JXC.seg([['all', 'All'], ...kinds.map(x => [x, MOVE_KIND[x] || x])], k, v => { k = v; store.set('smv.k', v); draw(); ctx.tableChanged(); }, 'Feed')), list);
      const cname = t => t.replace(/ reported by ([A-Z]{3})$/, (m, iso) => ' reported by ' + JXC.cname(iso));
      const val = m => (m.k === 'trade' ? fmt.usd(m.v) + ' (was ' + fmt.usd(m.prev) + ')' : m.k === 'eu' ? '€' + fmt.compact(m.v) + ' (was €' + fmt.compact(m.prev) + ')' : m.k === 'macro' ? fmt.n(m.v, 1) + ' ' + (m.unit || '') : m.k === 'metal' ? '$' + fmt.n(m.v, 2) : m.k === 'research' ? (m.per || '') : m.k === 'event' ? (m.type || '') : '');
      const when = m => (m.k === 'trade' || m.k === 'eu' || m.k === 'macro' ? (m.d ? 'on a year earlier, ' + fmt.month(m.d) : '') : m.k === 'metal' ? 'one month' : m.k === 'basket' ? 'about one month' : m.d || '');
      const act = m => (m.k === 'trade' ? () => JXC.set({ commodity: m.code, flow: m.flow, country: m.iso }) : m.k === 'macro' ? () => JXC.set({ macro: m.key }) : m.k === 'metal' ? () => JXC.set({ symbol: m.sym }) : m.k === 'basket' ? () => JXC.set({ segment: m.seg }) : m.k === 'research' ? () => JXC.set({ rsec: (JXC.research.find(r => r.id === m.id) || {}).sec || JXC.state.rsec }) : m.k === 'eu' ? () => JXC.set({ commodity: m.code, flow: m.flow }) : null);
      function draw() {
        const R = M.filter(m => k === 'all' || m.k === k);
        ctx.sub(`${R.length} of ${M.length} moves, largest first · click one to point the other cards at it`);
        clear(list);
        for (const m of R) {
          const go = act(m), row = h('div.rec' + (go ? '.click' : ''), go ? { onclick: go, tabindex: 0, role: 'button', onkeydown: e => { if (e.key === 'Enter') go(); } } : null,
            h('div', h('div.m', cname(m.t)), h('div.e', MOVE_KIND[m.k] || m.k, ' · ', when(m))),
            h('div', h('div.val', isNum(m.pc) ? JXC.delta(m.pc) : (m.k === 'event' && m.url ? JXC.srcLink(m.src || 'source', m.url) : '')), h('div.per', val(m))));
          list.append(row);
        }
      }
      draw();
      ctx.foot('Ranked by size: trade changes of US$20 million and 15% or more on the same month a year earlier (last five months); US statistics up or down 4% on a year; metals 4% and share baskets 5% in a month; EU trade 15%; research and events from the last few weeks. ', X.SRC());
      return { table: () => ({ cols: [{ t: 'What', l: 1, wrap: 1 }, { t: 'Feed', l: 1 }, { t: 'Change' }, { t: 'Level', l: 1 }, { t: 'Period', l: 1 }], sort: -1, rows: M.filter(m => k === 'all' || m.k === k).map(m => [cname(m.t), MOVE_KIND[m.k] || m.k, { v: m.pc, el: JXC.delta(m.pc) }, val(m), when(m)]) }) };
    },
  });

  /* ======================================================================
     PCR: which prices move together (correlation matrix and lead/lag)
     ====================================================================== */
  JXC.define({
    id: 'pxCorr', code: 'PCR', title: 'Which prices move together', keys: 'correlation matrix lead lag gold rupee cpi jewellery diamonds baskets price per carat relationship', w: 7, h: 9, minW: 5, minH: 6,
    render(ctx) {
      const K = A.corr;
      if (!K || !K.series || !K.series.length) { ctx.body.append(JXC.empty('No correlations yet', 'They are worked out on each data run.')); return {}; }
      let view = store.get('pcr.view', 'mx'), base = store.get('pcr.base', Object.keys(K.lags || {})[0]), other = store.get('pcr.other', null), lastTable = null;
      const head = h('div.headline'), pick = h('span');
      ctx.body.append(X.ctl(JXC.seg([['mx', 'All pairs'], ['lag', 'Who moves first']], view, v => { view = v; store.set('pcr.view', v); draw(); ctx.tableChanged(); }, 'View'), pick), head);
      const cb = X.chartBox(ctx);
      const S = K.series, name = key => (S.find(s => s.key === key) || { name: key }).name;
      const short = s => s.name.replace(/^US (consumer prices|import prices|producer prices): ?/i, 'US ').replace(/\(.*?\)/g, '').trim();
      function draw() {
        clear(pick); clear(head);
        if (view === 'mx') {
          const n = S.length, data = [];
          for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const r = K.r[i][j], c = K.n[i][j]; if (i !== j && isNum(r)) data.push({ value: [j, i, r], c, sig: Math.abs(r) >= 2 / Math.sqrt(c) }); }
          const best = data.filter(d => d.value[0] > d.value[1] && d.sig && Math.abs(d.value[2]) < 0.95).sort((a, b) => Math.abs(b.value[2]) - Math.abs(a.value[2]))[0];
          ctx.sub(`${n} monthly series · ${K.from} to ${K.to}`);
          if (best) head.append(h('span.cap', 'Strongest clear link between different measures: '), h('b', `${short(S[best.value[1]])} and ${short(S[best.value[0]])}`), h('span.cap', `, r = ${fmt.n(best.value[2], 2)} over ${best.c} months`));
          cb.show(E.base({
            grid: { top: 8, right: 12, bottom: 46, left: 8 },
            tooltip: E.itemTip(p => { const d = p.data; return E.tt(`${S[d.value[1]].name} and ${S[d.value[0]].name}`, [{ name: 'Correlation of monthly changes', value: fmt.n(d.value[2], 2) }, { name: 'Months compared', value: String(d.c) }, { name: 'Noise level for this many months', value: '±' + fmt.n(2 / Math.sqrt(d.c), 2) }], d.sig ? 'Beyond the noise level' : 'Within the noise level: could be chance'); }),
            xAxis: E.cat(S.map(short), { position: 'top', axisLabel: { rotate: 45, width: 90, overflow: 'truncate', interval: 0, fontSize: 11 } }), yAxis: E.cat(S.map(short), { inverse: true, axisLabel: { width: 120, overflow: 'truncate', interval: 0, fontSize: 11 } }),
            visualMap: { min: -1, max: 1, calculable: false, orient: 'horizontal', left: 'center', bottom: 0, itemWidth: 10, itemHeight: 140, dimension: 2, text: ['+1 move together', '−1 opposite'], textStyle: { color: C.ink_3, fontSize: 11.5 }, inRange: { color: [C.down_fill, JXC.mix(C.down_fill, C.bg_3, 0.6), C.bg_3, JXC.mix(C.up_fill, C.bg_3, 0.6), C.up_fill] } },
            series: [{ type: 'heatmap', data: data.map(d => Object.assign(d, { itemStyle: d.sig ? undefined : { opacity: 0.35 } })), itemStyle: { borderColor: C.bg_1, borderWidth: 2, borderRadius: 3 }, label: { show: n <= 12, color: C.ink_1, fontSize: 10.5, formatter: p => fmt.n(p.value[2], 1) } }],
          }));
          lastTable = { cols: [{ t: 'Series', l: 1 }, { t: 'With', l: 1 }, { t: 'Correlation', f: v => fmt.n(v, 2) }, { t: 'Months' }, { t: 'Beyond noise', l: 1 }], sort: 2, rows: data.filter(d => d.value[0] > d.value[1]).map(d => [S[d.value[1]].name, S[d.value[0]].name, d.value[2], d.c, d.sig ? 'yes' : 'no']) };
          ctx.foot(h('span', 'Pearson correlation of month-on-month changes, over the months both series have; faded cells are within ±2/√months and could be chance. Sources: ', S.map(s => s.src).filter((v, i, a) => a.indexOf(v) === i).join(', '), '. Correlation is not cause.'));
        } else {
          const bases = Object.keys(K.lags || {});
          if (!bases.includes(base)) base = bases[0];
          const L = (K.lags[base] || []).filter(x => x.n >= 18);
          if (!L.length) { cb.empty('Not enough overlapping months', ''); lastTable = null; return; }
          if (!L.some(x => x.key === other)) other = L.slice().sort((a, b) => Math.max(...b.r.map(Math.abs)) - Math.max(...a.r.map(Math.abs)))[0].key;
          pick.append(JXC.select(bases.map(b => [b, name(b)]), base, v => { base = v; store.set('pcr.base', v); draw(); ctx.tableChanged(); }, 'Series'), h('span.lab', 'against'), JXC.select(L.map(x => [x.key, name(x.key)]), other, v => { other = v; store.set('pcr.other', v); draw(); ctx.tableChanged(); }, 'Against'));
          const row = L.find(x => x.key === other), lags = row.r.map((r, i) => i - 6), noise = 2 / Math.sqrt(row.n);
          const bi = row.r.reduce((b, r, i) => (isNum(r) && Math.abs(r) > Math.abs(row.r[b] || 0) ? i : b), 6), bl = lags[bi];
          ctx.sub(`${name(base)} against ${name(other)} · ${row.n} months`);
          head.append(h('span.cap', Math.abs(row.r[bi]) < noise ? 'No lag stands out from the noise.' : bl === 0 ? 'They move in the same month.' : bl > 0 ? `${name(other)} tends to move ${bl} month${bl > 1 ? 's' : ''} before ${name(base)}` : `${name(base)} tends to move ${-bl} month${bl < -1 ? 's' : ''} before ${name(other)}`), h('span.cap', ` (r = ${fmt.n(row.r[bi], 2)}, noise ±${fmt.n(noise, 2)})`));
          cb.show(E.base({
            grid: { top: 18, right: 18, bottom: 26 },
            tooltip: E.tip({ axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,.04)' } }, formatter: ps => { const i = [].concat(ps)[0].dataIndex, l = lags[i]; return E.tt(l === 0 ? 'Same month' : l > 0 ? `${name(other)} ${l} month${l > 1 ? 's' : ''} earlier` : `${name(other)} ${-l} month${l < -1 ? 's' : ''} later`, [{ name: 'Correlation', value: fmt.n(row.r[i], 2) }, { name: 'Noise level', value: '±' + fmt.n(noise, 2) }]); } }),
            xAxis: E.cat(lags.map(l => (l > 0 ? '+' + l : String(l))), { name: 'months the second series leads', nameLocation: 'middle', nameGap: 24, nameTextStyle: { color: C.ink_3 } }), yAxis: E.val({ min: -1, max: 1 }),
            series: [E.bar('Correlation', row.r.map(r => ({ value: r, itemStyle: { color: isNum(r) && Math.abs(r) >= noise ? JXC.diverge(r, 0.6) : C.bg_3, borderRadius: r >= 0 ? [4, 4, 0, 0] : [0, 0, 4, 4] } })), C.ink_3, { barMaxWidth: 22, markLine: { silent: true, symbol: 'none', lineStyle: { color: C.ink_3, type: [6, 4], width: 1.2 }, label: { color: C.ink_3, fontSize: 11, formatter: 'noise' }, data: [{ yAxis: noise }, { yAxis: -noise }] } })],
          }));
          lastTable = { cols: [{ t: 'Lag (months the second leads)', l: 1 }, { t: 'Correlation', f: v => fmt.n(v, 2) }], sort: -1, rows: lags.map((l, i) => [String(l), row.r[i]]) };
          ctx.foot('Correlation of month-on-month changes with the second series shifted by up to six months either way; bars inside the dashed lines (±2/√months) could be chance. India’s per-carat prices are export value ÷ carats from UN Comtrade. ');
        }
      }
      draw();
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     PRL: jewellery prices after inflation; against gold; against diamond import prices
     ====================================================================== */
  JXC.define({
    id: 'pxReal', code: 'PRL', title: 'Prices after inflation', keys: 'jewellery prices after inflation real prices inflation adjusted jewellery cpi gold diamonds import prices deflated', w: 5, h: 9, minW: 4, minH: 6,
    render(ctx) {
      const MS = (D.macro || {}).series || {};
      let view = store.get('prl.view', 'real'), lastTable = null;
      const head = h('div.headline');
      ctx.body.append(X.ctl(JXC.seg([['real', 'After inflation'], ['gold', 'Against gold'], ['dia', 'Against diamonds']], view, v => { view = v; store.set('prl.view', v); draw(); ctx.tableChanged(); }, 'View')), head);
      const cb = X.chartBox(ctx);
      let gold = null;
      JXC.px('GC=F').then(p => { gold = p; if (view === 'gold') { draw(); ctx.tableChanged(); } }).catch(() => {});
      const goldMonthly = () => { if (!gold) return null; const out = {}; gold.t.forEach((d, i) => { const ym = new Date(d * 864e5).toISOString().slice(0, 7); if (isNum(gold.c[i])) out[ym] = gold.c[i]; }); return out; };
      const toMap = s => (s ? Object.fromEntries(s.pts) : null);
      function draw() {
        clear(head);
        const jw = toMap(MS.cpi_jewelry), all = toMap(MS.cpi_all);
        if (!jw) { cb.empty('No jewellery price figures yet', ''); lastTable = null; return; }
        let lines, srcNote;
        if (view === 'real') {
          if (!all) { cb.empty('No overall inflation figures yet', 'They are collected on the next data run.'); lastTable = null; return; }
          const ms = Object.keys(jw).filter(m => all[m]).sort(), real = ms.map(m => jw[m] / all[m]);
          lines = [{ n: 'Jewellery prices after inflation', c: C.s3, m: ms, v: X.index(real) }, { n: 'Jewellery prices as charged', c: C.ink_3, m: ms, v: X.index(ms.map(m => jw[m])), dash: true }];
          srcNote = 'US consumer prices for jewellery ÷ all items (both from the Bureau of Labor Statistics, not seasonally adjusted), set to 100 in the first month. ';
        } else if (view === 'gold') {
          const g = goldMonthly();
          if (!g) { cb.empty('Loading gold prices', 'The gold price history loads on demand.'); return; }
          const ms = Object.keys(jw).filter(m => g[m]).sort();
          lines = [{ n: 'Gold, month-end', c: C.s4, m: ms, v: X.index(ms.map(m => g[m])) }, { n: 'US jewellery prices', c: C.s3, m: ms, v: X.index(ms.map(m => jw[m])) }];
          srcNote = 'Gold futures, last close of each month, and US consumer prices for jewellery, both set to 100 in the first shared month. ';
        } else {
          const di = toMap(MS.imp_diamonds) || toMap(MS.imp_gem_diamonds);
          if (!di) { cb.empty('No diamond import price figures yet', ''); lastTable = null; return; }
          const ms = Object.keys(jw).filter(m => di[m]).sort();
          lines = [{ n: (MS.imp_diamonds || MS.imp_gem_diamonds).title.replace(/^US /, 'US '), c: C.s2, m: ms, v: X.index(ms.map(m => di[m])) }, { n: 'US jewellery prices', c: C.s3, m: ms, v: X.index(ms.map(m => jw[m])) }];
          srcNote = 'US import price index for diamonds and US consumer prices for jewellery (Bureau of Labor Statistics), set to 100 in the first shared month. ';
        }
        const ms = lines[0].m;
        if (ms.length < 3) { cb.empty('Not enough shared months', ''); lastTable = null; return; }
        const n = ms.length - 1;
        ctx.sub(`${fmt.month(ms[0])} = 100 · to ${fmt.month(ms[n])}`);
        lines.forEach(l => head.append(h('span', h('span.swatch', { style: { background: l.c } }), h('span.cap', l.n + ' '), JXC.delta(l.v[n] - 100, 0))));
        if (view === 'real') head.append(h('span.cap', lines[0].v[n] < 100 ? 'jewellery has become cheaper than other things people buy' : 'jewellery has risen faster than other prices'));
        cb.show(E.base({
          legend: E.legend(), grid: { top: 34, right: 18 },
          tooltip: E.tip({ formatter: ps => { const i = [].concat(ps)[0].dataIndex; return E.tt(fmt.month(ms[i]), lines.map(l => ({ color: l.c, name: l.n, value: fmt.n(l.v[i], 1) }))); } }),
          xAxis: E.cat(ms.map(X.mShort), { boundaryGap: false }), yAxis: E.val({ scale: true }),
          series: lines.map((l, k) => E.line(l.n, l.v, l.c, { lineStyle: l.dash ? { type: [6, 4] } : {}, markLine: k === 0 ? E.ref(100, 'start = 100') : undefined })),
        }));
        lastTable = { cols: [{ t: 'Month', l: 1 }, ...lines.map(l => ({ t: l.n, f: v => fmt.n(v, 1) }))], sort: 0, rows: ms.map((m, i) => [{ v: m, t: fmt.month(m) }, ...lines.map(l => l.v[i])]) };
        ctx.foot(srcNote, JXC.srcLink('US Bureau of Labor Statistics', (MS.cpi_jewelry || {}).url));
      }
      draw();
      return { resize: () => cb.ch.resize(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ---------- workspaces ---------- */
  JXC.addWorkspace({
    id: 'signals', name: 'News and signals', icon: 'signal', filters: [],
    desc: 'What the headlines are about, who is named, what is unusual this week, and the largest moves across every feed.',
    layout: [
      ['sgMoves', 0, 0, 12, 9],
      ['sgVolume', 0, 9, 7, 8], ['sgShare', 7, 9, 5, 8],
      ['sgUnusual', 0, 17, 6, 8], ['sgNames', 6, 17, 6, 8],
      ['sgSources', 0, 25, 6, 8], ['sgLatest', 6, 25, 6, 8],
    ],
  }, 'sources');
  const pw = (JXC.workspaces || []).find(w => w.id === 'prices');
  if (pw && !pw.layout.some(l => l[0] === 'pxCorr')) { const y = Math.max(...pw.layout.map(l => l[2] + l[4])); pw.layout.push(['pxCorr', 0, y, 7, 9], ['pxReal', 7, y, 5, 9]); }
})();
