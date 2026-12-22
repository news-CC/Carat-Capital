/* Supply panels: diamond production (natural by country and by mine, lab-grown estimates), clusters, lab-grown producers. */
(function () {
  'use strict';
  const { h, clear, fmt, C, store, isNum } = JXC, D = JXC.data;
  const R = D.research || { records: [], notes: [] };
  const sec = k => JXC.research.filter(r => r.sec === k);
  const world = re => JXC.research.find(r => r.sec === 'natural_production_country' && re.test(r.metric)) || null;
  const INDUSTRIAL = /industrial|micro-powder|all products|all grades|bort|grit/i;
  const caution = text => h('div', { style: { display: 'flex', gap: '8px', padding: '7px 10px', borderBottom: '1px solid ' + C.line, fontSize: '12px', color: C.ink_2, background: 'rgba(251,179,21,.05)' } }, h('span.status.warn', { style: { flex: 'none' } }, '⚠ Caution'), h('span', text));
  const notesLike = re => (R.notes || []).filter(n => re.test(n.text)).map(n => n.text);
  const src = r => (r && r.url ? JXC.srcLink(r.src || 'source', r.url) : null);

  /* ---------- SUP: production ---------- */
  const supplyCard = (id, title, fixed) => JXC.define({
    id, code: 'SUP', title, keys: 'production output mines carats kimberley process lab grown growers supply', w: 7, h: 7, minW: 4, minH: 3,
    render(ctx) {
      let view = fixed || store.get('sup.view', 'country'), by = store.get('sup.by', 'ct');
      if (!['country', 'mine', 'lgd'].includes(view)) view = 'country';
      const bySeg = JXC.seg([['ct', 'Carats'], ['usd', 'Value'], ['pc', 'US$ a carat']], by, v => { by = v; store.set('sup.by', v); draw(); }, 'Rank by');
      const head = h('div.headline'), body = h('div.scroll');
      ctx.body.append(h('div.bar-ctl', fixed ? null : JXC.seg([['country', 'Natural, by country'], ['mine', 'Natural, by mine'], ['lgd', 'Lab-grown']], view, v => { view = v; store.set('sup.view', v); draw(); ctx.tableChanged(); }, 'Which production'), bySeg), head, body);
      const kp = () => (JXC.kpRows ? JXC.kpRows() : []);
      const mineRows = () => sec('natural_mines').map(r => { const x = r.extra || {}; const out = /^(Carats recovered|Run-of-mine carats produced|Carats produced|Rough diamond output)/i.test(r.metric) && r.unit === 'carats' && isNum(r.value); return { r, x, out, measure: r.metric.split(',')[0] }; });
      function draw() {
        clear(head); clear(body); bySeg.classList.toggle('hide', view !== 'country'); head.classList.remove('hide');
        if (view === 'country') {
          const rows = kp(), wv = world(/^World rough diamond production volume/i), wu = world(/^World rough diamond production value/i), wp = world(/^World average rough diamond value per carat/i);
          if (!rows.length) { head.classList.add('hide'); body.append(JXC.empty('No production figures yet', 'They are part of the research ledger.')); return; }
          const tile = (r, label) => { if (!r) return null; const pv = (r.extra || {}).prior_value; return h('span', h('span.big', JXC.recValue(r)), h('span.cap', ' ' + label + ' '), isNum(pv) && pv ? JXC.delta((r.value / pv - 1) * 100) : null); };
          head.append(tile(wv, 'mined worldwide in ' + (wv ? wv.period : '')), tile(wu, 'value at the mine'), tile(wp, 'average'));
          const val = r => (by === 'ct' ? r.value : by === 'usd' ? (r.extra || {}).value_usd : (r.extra || {}).usd_per_carat);
          const total = by === 'ct' ? (wv ? wv.value : null) : by === 'usd' ? (wu ? wu.value : null) : null;
          const list = rows.filter(r => isNum(val(r))).sort((a, b) => val(b) - val(a));
          body.append(JXC.bars(list.map(r => { const x = r.extra || {}, v = val(r), pv = isNum(x.prior_volume_carats) && x.prior_volume_carats ? (r.value / x.prior_volume_carats - 1) * 100 : null; return { name: JXC.cname(r.iso), value: v, text: by === 'ct' ? fmt.compact(v) + ' ct' : by === 'usd' ? fmt.usd(v) : '$' + fmt.n(v, 0), sub: total ? fmt.share(v / total * 100) : (by === 'pc' ? fmt.compact(r.value) + ' ct' : ''), sel: r.iso === JXC.state.country, onclick: () => JXC.set({ country: JXC.state.country === r.iso ? null : r.iso }), title: `${JXC.cname(r.iso)}, ${r.period}: ${fmt.compact(r.value)} carats, ${fmt.usd(x.value_usd)}, $${fmt.n(x.usd_per_carat, 0)} a carat` + (pv != null ? `; carats ${fmt.pct(pv)} on ${x.prior_period || 'the year before'}` : '') }; }), { color: C.s2 }));
          const lso = notesLike(/Lesotho/i)[0]; if (lso) body.append(caution(lso));
          ctx.sub(`natural rough, ${rows[0].period} · ${rows.length} producing countries`);
          ctx.foot('Source: Kimberley Process Certification Scheme, annual statistics reported by governments. ', src(wv || rows[0]));
        } else if (view === 'mine') {
          head.classList.add('hide');
          const rows = mineRows();
          if (!rows.length) { body.append(JXC.empty('No mine figures yet', 'They are part of the research ledger.')); return; }
          rows.sort((a, b) => (b.out ? b.r.value : -1) - (a.out ? a.r.value : -1));
          const short = s => (s ? String(s).split(' (')[0] : '');
          body.append(h('table.t', h('thead', h('tr', h('th.l', 'Mine'), h('th.l', 'Country'), h('th', 'Figure'), h('th.l', 'What it measures'), h('th.l', 'Period'), h('th.l', 'Operator'), h('th.l', 'Status'), h('th.l', 'Type'), h('th.l', 'Source'))),
            h('tbody', rows.map(({ r, x, measure }) => h('tr' + (r.ll ? '.click' : ''), { title: r.note || '', onclick: r.ll ? () => JXC.focusOn(r.ll, r.entity) : null }, h('td.l', h('span.nm', { style: { fontWeight: 500 } }, short(r.entity))), h('td.l', r.iso ? JXC.cname(r.iso) : '–'), h('td', r.unit === 'text' ? '–' : JXC.recValue(r)), h('td.l', measure.length > 44 ? measure.slice(0, 42) + '…' : measure), h('td.l', (r.period || '').length > 22 ? r.period.slice(0, 20) + '…' : r.period || ''), h('td.l', { title: x.operator || '' }, short(x.operator).slice(0, 34) || '–'), h('td.l', { title: x.status || '' }, short(x.status).slice(0, 30) || '–'), h('td.l', JXC.kindTag(r.kind)), h('td.l', src(r)))))));
          notesLike(/^Karowe|^Conflict - natural production/i).forEach(t => body.append(caution(t)));
          ctx.sub(`${new Set(rows.map(x => x.r.entity)).size} mines and groups · click a row to find it on the globe`);
          ctx.foot('Company production reports and trade press. Hover a row for the full note. Figures are on the basis each company states.');
        } else {
          head.classList.add('hide');
          const rows = sec('lgd_production_country');
          if (!rows.length) { body.append(JXC.empty('No lab-grown production figures yet', 'They are part of the research ledger.')); return; }
          notesLike(/^Conflict - world lab-grown output|^Conflict - China|^Liliang/i).forEach(t => body.append(caution(t)));
          rows.forEach(r => { const row = JXC.recRow(r); if (INDUSTRIAL.test(r.metric)) row.querySelector('.ft').prepend(h('span.status.warn', '⚠ includes industrial grades')); body.append(row); });
          ctx.sub(`${rows.length} published estimates, shown side by side`);
          ctx.foot('No official count of lab-grown output exists. These are analyst, trade-body and company figures, and they disagree.');
        }
      }
      draw();
      ctx.on((s, keys) => { if (keys.includes('country') && view === 'country') draw(); });
      return {
        table() {
          if (view === 'country') return { cols: [{ t: 'Country', l: 1 }, { t: 'Carats', f: v => fmt.compact(v) }, { t: 'Carats, year before', f: v => fmt.compact(v) }, { t: 'Change' }, { t: 'Value', f: v => fmt.usd(v) }, { t: 'US$ a carat', f: v => fmt.n(v, 2) }], sort: 1, rows: kp().map(r => { const x = r.extra || {}, ch = isNum(x.prior_volume_carats) && x.prior_volume_carats ? (r.value / x.prior_volume_carats - 1) * 100 : null; return Object.assign([JXC.cname(r.iso), r.value, x.prior_volume_carats, { v: ch, el: JXC.delta(ch) }, x.value_usd, x.usd_per_carat], { onclick: () => JXC.set({ country: r.iso }) }); }) };
          const rows = view === 'mine' ? sec('natural_mines') : sec('lgd_production_country');
          return { cols: [{ t: 'Who or where', l: 1 }, { t: 'What', l: 1, wrap: 1 }, { t: 'Figure' }, { t: 'Period', l: 1 }, { t: 'Type', l: 1 }, { t: 'Source', l: 1 }], rows: rows.map(r => [r.entity || (r.iso ? JXC.cname(r.iso) : 'World'), r.metric, { v: r.value, t: r.unit === 'text' ? 'see note' : JXC.recValue(r) }, r.period || '', { v: r.kind, el: JXC.kindTag(r.kind) }, { v: r.src, el: src(r) }]) };
        },
      };
    },
  });

  supplyCard('supply', 'Diamond production');
  supplyCard('natProd', 'Natural diamonds mined: by country', 'country');
  supplyCard('natMines', 'Natural diamond mines', 'mine');
  supplyCard('lgdProd', 'Lab-grown output: published estimates', 'lgd');

  /* ---------- CLU: clusters ---------- */
  const LABISH = /lab[- ]?grown|synthetic|\bCVD\b|\bHPHT\b|press(es)?\b/i, JWISH = /jewell?ery|\bgold\b/i;
  const clusterCard = (id, title, keep, lead) => JXC.define({
    id, code: 'CLU', title, keys: 'clusters cities surat mumbai antwerp dubai henan factories workers hubs', w: 5, h: 5, minW: 3, minH: 3,
    render(ctx) {
      const sec = k => JXC.research.filter(r => r.sec === k && (!keep || keep(r)));
      let q = '';
      const search = h('input.inp', { type: 'search', placeholder: 'Find a city or country', 'aria-label': 'Find a city or country', oninput: JXC.debounce(() => { q = search.value.trim().toLowerCase(); draw(); }, 120) });
      const box = h('div.scroll'); ctx.body.append(h('div.bar-ctl', h('span.muted', { style: { fontSize: '12px', flex: 1 } }, lead || 'Where stones are grown, cut, traded and set. Click a card to find it on the globe.'), search), box);
      function groups() {
        const by = new Map();
        for (const r of sec('clusters')) { const key = r.city || ('c:' + r.iso); if (!by.has(key)) by.set(key, { city: r.city, iso: r.iso, ll: r.ll, recs: [] }); const g = by.get(key); g.recs.push(r); if (!g.ll && r.ll) g.ll = r.ll; }
        return [...by.values()];
      }
      function draw() {
        const gs = groups().filter(g => !q || ((g.city || '') + ' ' + JXC.cname(g.iso) + ' ' + g.recs.map(r => r.metric).join(' ')).toLowerCase().includes(q));
        clear(box);
        if (!gs.length) { box.append(JXC.empty(sec('clusters').length ? 'No centre matches' : 'No cluster figures yet', sec('clusters').length ? 'Try a shorter search.' : 'They are part of the research ledger.')); return; }
        const cards = h('div.cards', { style: { gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' } });
        for (const g of gs) {
          cards.append(h('div.card' + (g.ll ? '.click' : ''), g.ll ? { onclick: ev => { if (!ev.target.closest('a')) JXC.focusOn(g.ll, g.city || JXC.cname(g.iso)); } } : null,
            h('h4', g.city || JXC.cname(g.iso) + ', country-wide', h('span', g.city ? JXC.cname(g.iso) : '')),
            h('ul', g.recs.map(r => h('li', { title: r.note || '' }, h('span', r.metric, h('span.muted', { style: { fontSize: '12px' } }, '  ' + (r.period || '') + '  '), JXC.kindTag(r.kind), ' ', src(r), INDUSTRIAL.test(r.metric) ? h('span.status.warn', { style: { fontSize: '12px', marginLeft: '6px' } }, '⚠ industrial grades') : null), h('b', JXC.recValue(r)))))));
        }
        box.append(cards);
        ctx.sub(`${gs.length} centres · ${gs.reduce((a, g) => a + g.recs.length, 0)} sourced figures`);
      }
      draw();
      ctx.foot('No official city-level factory output is published. These are trade-body, government and press figures; hover a line for its note.');
      return { table: () => ({ cols: [{ t: 'Centre', l: 1 }, { t: 'Country', l: 1 }, { t: 'What', l: 1, wrap: 1 }, { t: 'Figure' }, { t: 'Period', l: 1 }, { t: 'Type', l: 1 }, { t: 'Source', l: 1 }], rows: sec('clusters').map(r => [r.city || 'Country-wide', JXC.cname(r.iso), r.metric, { v: r.value, t: JXC.recValue(r) }, r.period || '', { v: r.kind, el: JXC.kindTag(r.kind) }, { v: r.src, el: src(r) }]) }) };
    },
  });
  clusterCard('clusters', 'Manufacturing and trading centres');
  clusterCard('lgCenters', 'Lab-grown centres: where stones are grown and cut', r => LABISH.test(r.metric), 'Cities and regions with a sourced lab-grown figure. Click a card to find it on the globe.');
  clusterCard('natCenters', 'Natural diamond centres: cutting and trading', r => !LABISH.test(r.metric) && !JWISH.test(r.metric), 'Cutting and trading centres for natural diamonds. Click a card to find it on the globe.');
  clusterCard('jwCenters', 'Jewellery-making centres', r => JWISH.test(r.metric) && !LABISH.test(r.metric), 'Cities and districts known for making or exporting jewellery. Click a card to find it on the globe.');

  /* ---------- PRD: lab-grown producers ---------- */
  JXC.define({
    id: 'producers', code: 'PRD', title: 'Lab-grown producers', keys: 'growers factories cvd hpht reactors capacity producers kira greenlab henan', w: 7, h: 5, minW: 4, minH: 3,
    render(ctx) {
      let where = store.get('prd.where', 'all'), method = store.get('prd.method', 'all');
      const all = sec('lgd_producers');
      const isoOf = r => (['IND', 'CHN', 'USA'].includes(r.iso) ? r.iso : 'other');
      const meth = r => { const t = String((r.extra || {}).technology || ''); return /CVD|plasma/i.test(t) ? 'cvd' : /HPHT/i.test(t) ? 'hpht' : 'unknown'; };
      const box = h('div.scroll');
      const chipRow = (opts, cur, set) => { const c = h('div.chips'); for (const [k, label, n] of opts) c.append(h('button', { type: 'button', 'aria-pressed': String(cur() === k), dataset: { k }, onclick: () => { set(k); c.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === k))); draw(); } }, label, h('small', String(n)))); return c; };
      const cnt = f => all.filter(f).length;
      ctx.body.append(h('div.bar-ctl', h('span.lab', 'Based in'), chipRow([['all', 'Anywhere', all.length], ['IND', 'India', cnt(r => r.iso === 'IND')], ['CHN', 'China', cnt(r => r.iso === 'CHN')], ['USA', 'United States', cnt(r => r.iso === 'USA')], ['other', 'Elsewhere', cnt(r => isoOf(r) === 'other')]], () => where, v => { where = v; store.set('prd.where', v); }),
        h('span.lab', { style: { marginLeft: '8px' } }, 'Method'), chipRow([['all', 'Any', all.length], ['cvd', 'CVD', cnt(r => meth(r) === 'cvd')], ['hpht', 'HPHT', cnt(r => meth(r) === 'hpht')]], () => method, v => { method = v; store.set('prd.method', v); })), box);
      function draw() {
        const rows = all.filter(r => (where === 'all' || isoOf(r) === where) && (method === 'all' || meth(r) === method));
        clear(box);
        if (!all.length) { box.append(JXC.empty('No producer figures yet', 'They are part of the research ledger.')); return; }
        if (!rows.length) { box.append(JXC.empty('No producer matches', 'Widen the filters above.')); return; }
        const n = notesLike(/^Liliang/i)[0]; if (n && rows.some(r => INDUSTRIAL.test(r.metric))) box.append(caution(n));
        rows.forEach(r => { const row = JXC.recRow(r); if (INDUSTRIAL.test(r.metric)) row.querySelector('.ft').prepend(h('span.status.warn', '⚠ includes industrial grades')); box.append(row); });
        ctx.sub(`${new Set(rows.map(r => r.entity)).size} producers · ${rows.length} sourced figures`);
      }
      draw();
      ctx.foot('CVD grows a stone from gas in a reactor; HPHT uses a press at high pressure and heat. Most growers are private and publish little.');
      return { table: () => ({ cols: [{ t: 'Producer', l: 1 }, { t: 'Based in', l: 1 }, { t: 'What', l: 1, wrap: 1 }, { t: 'Figure' }, { t: 'Period', l: 1 }, { t: 'Method', l: 1 }, { t: 'Status', l: 1 }, { t: 'Source', l: 1 }], rows: all.map(r => [r.entity || '', [r.city, JXC.cname(r.iso)].filter(Boolean).join(', '), r.metric, { v: r.value, t: r.unit === 'text' ? 'see note' : JXC.recValue(r) }, r.period || '', String((r.extra || {}).technology || '').slice(0, 18), String((r.extra || {}).status || '').slice(0, 34), { v: r.src, el: src(r) }]) }) };
    },
  });
})();
