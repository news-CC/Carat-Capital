/* Money flow: the whole trade from rough to finished jewellery.
   Two sources, kept apart on purpose:
   - the published pipeline (what each step of the trade was worth and where it happened), read from research.chain,
     which holds the figures exactly as the report prints them, in US$ billion;
   - customs records (who shipped what to whom), from the trade data.
   Anything worked out here from those figures (a difference, a share) is said to be worked out, on the card.
   Card ids start with "fl". */
(function () {
  'use strict';
  const { h, clear, fmt, C, E, isNum, store } = JXC, D = JXC.data, X = JXC.X, T = JXC.tiles;
  const CH = (D.research || {}).chain || { pipelines: [] }, PL = {};
  for (const p of CH.pipelines || []) PL[p.track] = p;
  const BN = 1e9;
  const TRACKS = [['nat', 'Natural diamonds', C.s2], ['lab', 'Lab-grown diamonds', C.s1]].filter(t => PL[t[0]]);
  const tcol = t => (t === 'lab' ? C.s1 : t === 'jw' ? C.s3 : C.s2);
  const tname = t => (t === 'lab' ? 'Lab-grown' : t === 'jw' ? 'Jewellery' : t === 'all' ? 'All diamonds' : 'Natural');
  const st = (p, id) => (p && p.stages.find(s => s.id === id)) || null;
  const money = v => (isNum(v) ? '$' + fmt.n(v, 2) + 'B' : '–');      // pipeline values keep the two decimals the report prints
  const share = (a, b) => (isNum(a) && isNum(b) && b > 0 ? a / b * 100 : null);
  const note = text => h('span.muted', { style: { fontSize: '12px' } }, text);
  const pipeSrc = p => [JXC.kindTag(p.kind), ' ', JXC.srcLink(p.name, p.url), h('span', ` ${p.publisher}. ${p.where}.`)];
  const none = (ctx, text) => { clear(ctx.body).append(JXC.empty('No stage values on file', text || 'The step-by-step values of the trade have not been loaded. Run the collector.')); return {}; };

  /* ---------- one choice of stone shared by the cards on these screens ---------- */
  let track = store.get('flow.track', 'nat'); if (!PL[track]) track = PL.nat ? 'nat' : 'lab';
  const subs = new Set();
  const setTrack = t => { if (t === track || !PL[t]) return; track = t; store.set('flow.track', t); [...subs].forEach(fn => { try { fn(); } catch (e) { console.error('flow', e); } }); };
  const onTrack = fn => { subs.add(fn); return () => subs.delete(fn); };
  const trackSeg = () => JXC.seg(TRACKS, track, setTrack, 'Which stones');

  /* ======================================================================
     Headline tiles: the three figures that frame each pipeline
     ====================================================================== */
  function tile(id, title, t, stageId) {
    T.kpi({ id, title, get() {
      const p = PL[t], s = st(p, stageId); if (!s) return { sub: 'no figure on file' };
      return { value: money(s.value), unit: String(p.year), sub: 'Tacy pipeline · estimate', series: (s.parts || []).filter(x => x[2] > 0).map(x => [x[1], x[2] * BN]), bars: true, f: v => fmt.usd(v), color: tcol(t), xName: s.by || 'Part', yName: 'US$',
        src: [h('span', `Printed in the report as “${s.printed}”. `), ...pipeSrc(p)] };
    } });
  }
  tile('flK1', 'Natural: rough mined', 'nat', 'mined');
  tile('flK2', 'Natural: polished made', 'nat', 'polished');
  tile('flK3', 'Natural: paid by shoppers', 'nat', 'retail');
  tile('flK4', 'Lab-grown: rough grown', 'lab', 'mined');
  tile('flK5', 'Lab-grown: polished made', 'lab', 'polished');
  tile('flK6', 'Lab-grown: paid by shoppers', 'lab', 'retail');

  /* ======================================================================
     MFL: the whole trade in one picture
     Each column is one step of the report; a band's thickness is its value. Where the report gives a step's split
     by place but not who sold to whom, the bands meet in one bar for that step, so no route is made up.
     ====================================================================== */
  JXC.define({
    id: 'flPipe', code: 'MFL', title: 'The whole trade in one picture: from the ground to the shopper', keys: 'money flow pipeline value chain grand scheme rough polished jewellery where the money goes mine reactor cutting retail shopper diagram', w: 12, h: 10, minW: 4, minH: 6, tall: 11,
    render(ctx) {
      if (!TRACKS.length) return none(ctx);
      let full = store.get('flow.full', false), lastTable = null, wasNarrow = null;
      const seg = trackSeg();
      const fullSeg = JXC.seg([['stones', 'The stones only'], ['full', 'With the full shop price']], full ? 'full' : 'stones', v => { full = v === 'full'; store.set('flow.full', full); draw(); ctx.tableChanged(); }, 'How much of the shop price to show');
      const head = h('div.headline');
      ctx.body.append(h('div.fl-ctl', seg, fullSeg), head);
      const cb = X.chartBox(ctx), alt = h('div.fl-stack.hide'); ctx.body.append(alt);
      const isNarrow = () => (ctx.body.clientWidth || 900) < 700;
      function draw() {
        const p = PL[track], col = tcol(track), S = id => st(p, id);
        const mined = S('mined'), cut = S('cut'), pol = S('polished'), content = S('content'), retail = S('retail'), pool1 = S('sold') || mined, pool2 = S('polsold') || pol;
        clear(head); wasNarrow = isNarrow();
        if (!mined || !cut || !pol || !content || !retail) { cb.empty('This pipeline is incomplete', 'One of its steps is missing from the file.'); lastTable = null; return; }
        const nodes = [], links = [], meta = {};
        const add = (name, depth, label, value, stage, color, extra) => { meta[name] = { label, value, stage, extra }; nodes.push({ name, depth, itemStyle: { color, borderWidth: 0 } }); };
        const pcol = pt => (pt[0] && JXC.countryColor(pt[0])) || C.ink_3;
        const live = s => s.parts.filter(x => x[2] > 0);
        live(mined).forEach(x => { add('a:' + x[1], 0, x[1], x[2], mined, pcol(x), x[3]); links.push({ source: 'a:' + x[1], target: 'P1', value: x[2], what: mined.label }); });
        add('P1', 1, pool1.label, pool1.value, pool1, col);
        live(cut).forEach((x, i) => {
          const y = pol.parts[i];
          add('b:' + x[1], 2, x[1], x[2], cut, pcol(x), x[3]); links.push({ source: 'P1', target: 'b:' + x[1], value: x[2], what: cut.label });
          if (y) { add('c:' + y[1], 3, y[1], y[2], pol, pcol(y), y[3]); links.push({ source: 'b:' + x[1], target: 'c:' + y[1], value: x[2], what: `${cut.label} in ${x[1]}`, grew: y[2] }); links.push({ source: 'c:' + y[1], target: 'P2', value: y[2], what: pol.label }); }
        });
        add('P2', 4, pool2.label, pool2.value, pool2, col);
        live(content).forEach((x, i) => {
          add('d:' + x[1], 5, x[1], x[2], content, pcol(x), x[3]); links.push({ source: 'P2', target: 'd:' + x[1], value: x[2], what: content.label });
          const y = retail.parts[i];
          if (full && y) { add('e:' + y[1], 6, y[1], y[2], retail, pcol(y), y[3]); links.push({ source: 'd:' + x[1], target: 'e:' + y[1], value: x[2], what: `${content.label}, ${x[1]}` }); links.push({ source: 'R', target: 'e:' + y[1], value: Math.round((y[2] - x[2]) * 100) / 100, what: 'The rest of the shop price', rest: true }); }
        });
        if (full) add('R', 5, 'The rest of the shop price: metal, making, the shop’s margin', Math.round((retail.value - content.value) * 100) / 100, { label: 'Worked out here: jewellery value less the diamonds inside it', printed: null }, C.mute);
        const mult = retail.value / mined.value;
        head.append(
          h('span', h('span.cap', track === 'lab' ? 'Growers made rough worth ' : 'Mines produced rough worth '), h('b', money(mined.value))),
          h('span', h('span.cap', 'cutters turned it into polished worth '), h('b', money(pol.value))),
          h('span', h('span.cap', 'shoppers paid '), h('b', money(retail.value)), h('span.cap', ` for the jewellery, ${fmt.x(mult, 1)} the value of the rough`)));
        ctx.sub(`${p.year} · ${tname(track).toLowerCase()} diamonds · US$ billion · ${wasNarrow ? 'each bar is one step, split by place' : 'a band’s thickness is its value'}`);
        alt.classList.toggle('hide', !wasNarrow); head.classList.toggle('hide', wasNarrow);
        if (wasNarrow) {
          // A phone has no room for the bands: the same steps as bars, each split by place, in the order the goods move.
          const steps = [mined, S('sold'), cut, pol, S('polsold'), content].concat(full ? [retail] : []).filter(Boolean), max = Math.max(...steps.map(s => s.value));
          clear(alt); cb.el.classList.add('hide');
          steps.forEach((s, i) => { const ps = s.parts ? live(s).slice().sort((a, b) => b[2] - a[2]) : [];
            if (i) alt.append(h('div.fl-st-a', { 'aria-hidden': 'true' }, '↓'));
            alt.append(h('div.fl-st',
              h('div.fl-st-h', h('span', s.label), h('b.num', money(s.value))),
              h('div.fl-st-bar', { style: { width: Math.max(3, s.value / max * 100).toFixed(1) + '%' } }, ps.length ? ps.map(x => h('i', { title: `${x[1]}: ${money(x[2])}`, style: { flex: `${x[2]} 1 0`, background: pcol(x) } })) : h('i', { style: { flex: '1 1 0', background: col } })),
              ps.length ? h('div.fl-st-s', ps.slice(0, 3).map(x => `${x[1]} ${fmt.share(share(x[2], s.value), 0)}`).join(' · ')) : null)); });
        } else {
        const cols = full ? 7 : 6, narrow = false, wide = (cb.el.clientWidth || 900) >= 1050;
        const titles = [mined.by, '', cut.by, 'Polished made there', '', full ? 'The stones inside' : 'Where the stones were bought'].concat(full ? ['What shoppers paid there'] : []);
        const L = 8, Rm = narrow ? 8 : 190, W = (cb.el.clientWidth || 900) - L - Rm - 10;
        const lab = { color: C.ink_1, fontSize: 12, textBorderColor: 'rgba(13,13,15,.8)', textBorderWidth: 2.5 };
        cb.show(E.base({
          title: wide ? titles.map((t, i) => (t ? X.ttl(t, 0, Math.round(L + i * W / (cols - 1))) : null)).filter(Boolean) : [],
          tooltip: E.itemTip(pm => {
            if (pm.dataType === 'edge') { const a = meta[pm.data.source], b = meta[pm.data.target], l = pm.data;
              return E.tt(`${a.label} → ${b.label}`, [{ color: pm.color, name: l.what, value: money(l.value) }, l.grew ? { name: 'Polished made from it', value: money(l.grew) } : null], l.rest ? 'Worked out here: what shoppers paid less the diamonds inside' : null); }
            const m = meta[pm.name]; if (!m) return '';
            return E.tt(m.label, [{ color: pm.color, name: m.stage.label, value: money(m.value) }, m.stage.value && m.stage.parts ? { name: 'Share of this step', value: fmt.share(share(m.value, m.stage.value), 1) } : null], m.extra || (m.stage.printed ? `Printed as “${m.stage.printed}”` : null));
          }),
          series: [{ type: 'sankey', orient: narrow ? 'vertical' : 'horizontal', left: L, right: Rm, top: narrow ? 8 : wide ? 26 : 8, bottom: narrow ? 26 : 8, nodeWidth: 10, nodeGap: narrow ? 6 : 9, draggable: false, layoutIterations: 0, nodeAlign: 'justify',
            emphasis: { focus: 'adjacency', lineStyle: { opacity: 0.6 } }, lineStyle: { color: 'source', opacity: 0.3, curveness: 0.5 },
            label: narrow ? { show: false } : Object.assign({ width: 178, overflow: 'truncate', formatter: pm => { const m = meta[pm.name]; if (!m) return ''; return /^P\d$|^R$/.test(pm.name) ? `${pm.name === 'R' ? 'The rest of the shop price' : m.label}\n${money(m.value)}` : `${m.label}  ${money(m.value)}`; } }, lab), labelLayout: { hideOverlap: true },
            data: nodes, links }],
        })); }
        const rows = [];
        p.stages.forEach((s, i) => { if (s.parts) s.parts.forEach(x => rows.push([i + 1, s.label, s.by || '', x[1], x[2], share(x[2], s.value), x[3] || ''])); else rows.push([i + 1, s.label, '', 'Whole step', s.value, 100, s.note || '']); });
        lastTable = { cols: [{ t: 'Order', f: v => fmt.n(v) }, { t: 'Step', l: 1 }, { t: 'Split by', l: 1 }, { t: 'Part', l: 1 }, { t: 'US$ billion', f: v => fmt.n(v, 2) }, { t: 'Share of the step', f: v => fmt.share(v, 1) }, { t: 'Note', l: 1, wrap: 1 }], sort: 0, dir: 1, rows };
        ctx.foot(h('span', `Where the report gives a step’s split by place but not who sold to whom, the bands meet in one bar, so no route is made up. ${full ? 'The rest of the shop price is worked out here. ' : ''}`), ...pipeSrc(p), h('span', ' ' + (p.notes || [])[0]));
      }
      draw();
      const off = onTrack(() => { seg.setValue(track); draw(); ctx.tableChanged(); });
      return { resize: () => { if (isNarrow() !== wasNarrow || !wasNarrow) draw(); }, destroy: () => { off(); cb.ch.dispose(); }, table: () => lastTable };
    },
  });

  /* ======================================================================
     VAL: what each step is worth, and who holds it
     ====================================================================== */
  JXC.define({
    id: 'flLadder', code: 'VAL', title: 'What each step is worth, and where it happens', keys: 'value ladder steps stage value added cost of mining rough polished retail who holds each step share by country', w: 8, h: 8, minW: 4, minH: 5, tall: 11,
    render(ctx) {
      if (!TRACKS.length) return none(ctx);
      let sel = store.get('flow.step', 'mined');
      const seg = trackSeg(), list = h('div.fl-steps'), side = h('div.fl-side');
      ctx.body.classList.add('fl-body');
      ctx.body.append(h('div.fl-ctl', seg, note('Click a step to see where it happens.')), h('div.fl-ladder', list, side));
      function draw() {
        const p = PL[track], col = tcol(track), retail = st(p, 'retail');
        clear(list); clear(side);
        if (!p.stages.some(s => s.id === sel)) sel = 'mined';
        const max = Math.max(...p.stages.map(s => s.value));
        let prev = null, n = 0;
        for (const s of p.stages) {
          const main = !s.side; if (main) n++;
          const d = main && prev ? Math.round((s.value - prev.value) * 100) / 100 : null;
          list.append(h('button.fl-step' + (s.side ? '.is-side' : '') + (s.id === sel ? '.is-sel' : ''), { type: 'button', 'aria-pressed': String(s.id === sel), title: `Printed in the report as “${s.printed}”`, onclick: () => { sel = s.id; store.set('flow.step', sel); draw(); ctx.tableChanged(); const box = side.parentNode; if (box.scrollHeight > box.clientHeight + 4) box.scrollTop = side.offsetTop - box.offsetTop - 6; } },
            h('span.k', main ? String(n) : ''), h('span.nm', s.label),
            h('span.bar', h('i', { style: { width: Math.max(0.8, s.value / max * 100).toFixed(2) + '%', background: s.side ? C.ink_3 : col } })),
            h('b.num', money(s.value)),
            h('span.d.num', d == null ? (s.side ? 'for scale' : '') : (d >= 0 ? '+' : '−') + fmt.n(Math.abs(d), 2))));
          if (main) prev = s;
        }
        const s = st(p, sel), ofRetail = retail ? share(s.value, retail.value) : null;
        side.append(h('div.fl-side-h', h('b', s.label), h('span', `${money(s.value)} · ${p.year}`)),
          ofRetail != null && s.id !== 'retail' ? h('p.fl-note', `That is US$${fmt.n(ofRetail, 0)} of every US$100 shoppers paid for the jewellery.`) : null);
        if (s.parts) side.append(h('div.fl-side-by', s.by), JXC.bars(s.parts.map(x => ({ name: x[1], value: x[2], text: money(x[2]), sub: fmt.share(share(x[2], s.value), 0), color: col, title: x[3] || '' })), { rank: false }));
        else side.append(h('p.fl-note', s.note || 'The report prints one figure for this step, with no split by place.'));
        if (s.parts && s.parts.some(x => x[3])) side.append(h('p.fl-note', s.parts.filter(x => x[3]).map(x => `${x[1]}: ${x[3]}`).join(' ')));
        ctx.sub(`${p.year} · ${tname(track).toLowerCase()} diamonds · US$ billion · the last column is the change on the step before`);
        ctx.foot(h('span', 'Step values as printed. The change between steps and the share of what shoppers paid are worked out here. '), ...pipeSrc(p));
      }
      draw();
      const off = onTrack(() => { seg.setValue(track); draw(); ctx.tableChanged(); });
      return { destroy: off, table: () => { const p = PL[track], retail = st(p, 'retail'); let prev = null; return { cols: [{ t: 'Step', l: 1 }, { t: 'US$ billion', f: v => fmt.n(v, 2) }, { t: 'Change on the step before', f: v => fmt.n(v, 2) }, { t: 'Share of what shoppers paid', f: v => fmt.share(v, 1) }, { t: 'Printed as', l: 1 }], sortable: false,
        rows: p.stages.map(s => { const d = !s.side && prev ? Math.round((s.value - prev.value) * 100) / 100 : null; if (!s.side) prev = s; return [s.label, s.value, d, retail ? share(s.value, retail.value) : null, s.printed]; }) }; } };
    },
  });

  /* ======================================================================
     DLR: follow the money in one purchase
     ====================================================================== */
  JXC.define({
    id: 'flDollar', code: 'DLR', title: 'Follow the money in one purchase', keys: 'follow a dollar calculator split of the retail price how much goes to the mine cutter retailer margin share of price', w: 4, h: 8, minW: 3, minH: 5, tall: 9,
    render(ctx) {
      if (!TRACKS.length) return none(ctx);
      let amt = +store.get('flow.amt', 1000) || 1000;
      const seg = trackSeg(), out = h('div.fl-split');
      const inp = h('input.fl-inp', { type: 'number', min: 1, step: 50, value: amt, id: 'fl-amt', inputmode: 'decimal', oninput: () => { const v = +inp.value; if (v > 0) { amt = v; store.set('flow.amt', amt); draw(); ctx.tableChanged(); } } });
      ctx.body.classList.add('fl-body');
      ctx.body.append(h('div.fl-ctl', seg), h('div.fl-form', h('label', { for: 'fl-amt' }, 'Paid in the shop, US$'), inp), out);
      const parts = () => { const p = PL[track], r = st(p, 'retail'); if (!r) return [];
        const row = (id, label) => { const s = st(p, id); return s ? { label, value: amt * s.value / r.value, pct: share(s.value, r.value) } : null; };
        const content = st(p, 'content');
        return [content ? { label: 'Everything else in the price: metal, making, the shop’s margin', value: amt * (1 - content.value / r.value), pct: 100 - share(content.value, r.value), rest: true } : null,
          row('content', 'The diamonds inside the piece'), row('polished', 'The same stones as they left the cutter'), row('cut', 'The rough those stones were cut from'), row('mined', track === 'lab' ? 'That rough as it left the grower' : 'That rough as it left the mine'), row('cost', track === 'lab' ? 'What it cost to grow' : 'What it cost to mine')].filter(Boolean); };
      function draw() {
        const p = PL[track], col = tcol(track), ps = parts(); clear(out);
        if (!ps.length) { out.append(JXC.empty('No pipeline on file', '')); return; }
        out.append(JXC.bars(ps.map(x => ({ name: x.label, value: x.value, text: '$' + fmt.n(x.value, x.value < 100 ? 2 : 0), sub: fmt.share(x.pct, 1), color: x.rest ? C.ink_3 : col })), { rank: false }));
        ctx.sub(`world averages for ${p.year} · ${tname(track).toLowerCase()} diamond jewellery`);
        ctx.foot(h('span', `Each line is that step’s value as a share of what shoppers paid, across the whole world market in ${p.year}. The lines overlap and do not add up: each is the same stones at an earlier step. One piece can differ a great deal. Worked out here from `), JXC.srcLink(p.name, p.url), h('span', '.'));
      }
      draw();
      const off = onTrack(() => { seg.setValue(track); draw(); ctx.tableChanged(); });
      return { destroy: off, table: () => ({ cols: [{ t: 'Where the money sits', l: 1 }, { t: 'US$', f: v => fmt.n(v, 2) }, { t: 'Share of the shop price', f: v => fmt.share(v, 1) }], sortable: false, rows: parts().map(x => [x.label, x.value, x.pct]) }) };
    },
  });

  /* ======================================================================
     RTE: where the goods actually went, from customs records
     ====================================================================== */
  const cor = code => ((X.A || {}).corridors || {})[code] || null;
  const corRows = (code, yr) => { const c = cor(code); if (!c) return []; const k = c.years.indexOf(String(yr)), Y = c.years.length; if (k < 0) return []; return c.rows.map(r => ({ e: r[0], i: r[1], v: r[2 + k] || 0, q: r[2 + Y + k] })).filter(r => r.v > 0 && r.e !== r.i); };
  const MODES = { nat: { name: 'Natural diamonds', rough: '710231', pol: '710239', col: C.s2 }, lab: { name: 'Lab-grown diamonds', rough: '710421', pol: '710491', col: C.s1 }, jw: { name: 'Jewellery', jw: '7113', col: C.s3 } };
  JXC.define({
    id: 'flRoutes', code: 'RTE', title: 'Where the goods actually went: customs records', keys: 'trade routes customs where rough came from trading centres dubai antwerp cutting india polished buyers jewellery shipped from to sankey origin destination', w: 10, h: 10, minW: 4, minH: 6, tall: 11,
    render(ctx) {
      let mode = store.get('flow.routes', 'nat'), yr = null, lastTable = null, wasNarrow = null; if (!MODES[mode]) mode = 'nat';
      const yearsOf = m => { const M = MODES[m]; const a = (cor(M.rough || M.jw) || {}).years || [], b = M.pol ? ((cor(M.pol) || {}).years || []) : a; return a.filter(y => b.includes(y)); };
      const seg = JXC.seg(Object.keys(MODES).map(k => [k, MODES[k].name, MODES[k].col]), mode, v => { mode = v; store.set('flow.routes', v); fillYears(); draw(); ctx.tableChanged(); }, 'Which goods');
      const ySel = h('span');
      const fillYears = () => { const ys = yearsOf(mode); yr = X.pickYear(ys, yr || JXC.state.year); clear(ySel); if (ys.length > 1) ySel.append(JXC.select(ys.map(y => [y, y]), yr, v => { yr = v; draw(); ctx.tableChanged(); }, 'Year')); };
      const head = h('div.headline');
      ctx.body.append(h('div.fl-ctl', seg, ySel), head);
      const cb = X.chartBox(ctx); cb.el.classList.add('no-open');   // a click on the diagram selects a country; the card opens from its heading
      const alt = h('div.fl-split.hide'); ctx.body.append(alt);
      const isNarrow = () => (ctx.body.clientWidth || 900) < 640;
      function draw() {
        const M = MODES[mode]; clear(head); wasNarrow = isNarrow(); lastTable = null;
        if (!yr) { cb.empty('No country-to-country figures on file', 'Run the collector to load them.'); return; }
        const nodes = new Map(), links = [], narrow = wasNarrow, wide = (cb.el.clientWidth || 900) >= 900;
        const WHAT = { o: mode === 'lab' ? 'Sells rough it grew or holds' : 'Sells rough it mined or holds', h: 'Rough passing through', c: 'Rough arriving to be cut', b: 'Polished bought', x: 'Jewellery shipped out', m: 'Jewellery brought in' };
        const DEPTH = { o: 0, h: 1, c: 2, b: 3, x: 0, m: 1 };
        const node = id => { if (!nodes.has(id)) nodes.set(id, { name: id, depth: DEPTH[id[0]], itemStyle: { color: JXC.countryColor(id.slice(2)) || C.ink_3, borderWidth: 0 } }); };
        const link = (s, t, r, stage) => { node(s); node(t); links.push({ source: s, target: t, value: r.v, r, stage }); };
        let titles, footText, hubHub = 0;
        if (M.jw) {
          const J = corRows(M.jw, yr), tot = X.sum(J.map(r => r.v));
          J.sort((a, b) => b.v - a.v).filter(r => r.v >= tot * 0.004).slice(0, 30).forEach(r => link('x:' + r.e, 'm:' + r.i, r, 'Jewellery'));
          const top = J[0];
          if (top) head.append(h('span', h('span.cap', 'Jewellery worth '), h('b', fmt.usd(tot)), h('span.cap', ` crossed a border on the routes on file, ${yr}`)), h('span', h('span.cap', 'the busiest route was '), h('b', `${JXC.cname(top.e)} to ${JXC.cname(top.i)}`), h('span.cap', ' at ' + fmt.usd(top.v))));
          titles = ['Shipped from', 'Shipped to'];
          footText = `Each band is what one country told customs it shipped to another in ${yr}, or the buyer’s figure where the seller did not report. Articles of jewellery of precious metal (HS 7113), all stones and none. The ${links.length} largest routes are drawn. Trading centres such as Hong Kong, Switzerland and Dubai ship on what they bring in, so a piece can be counted more than once. `;
        } else {
          const R = corRows(M.rough, yr), P = corRows(M.pol, yr), rx = {}, rm = {};
          R.forEach(r => { rx[r.e] = (rx[r.e] || 0) + r.v; rm[r.i] = (rm[r.i] || 0) + r.v; });
          const totR = X.sum(R.map(r => r.v));
          const mines = new Set(mode === 'nat' ? JXC.research.filter(r => /^kp-\d+-production-[a-z]{3}$/.test(r.id) && r.value > 0).map(r => r.iso) : []);
          // A trading centre: no mines of its own, and it sells on at least half of the rough it buys.
          const hubs = new Set(Object.keys(rm).filter(i => rm[i] >= totR * 0.015 && (rx[i] || 0) >= 0.5 * rm[i] && !mines.has(i)));
          const isHub = i => hubs.has(i);
          hubHub = X.sum(R.filter(r => isHub(r.e) && isHub(r.i)).map(r => r.v));
          const arrive = R.filter(r => !isHub(r.i)), direct = X.sum(arrive.filter(r => !isHub(r.e)).map(r => r.v)), via = X.sum(arrive.filter(r => isHub(r.e)).map(r => r.v));
          R.filter(r => !(isHub(r.e) && isHub(r.i))).sort((a, b) => b.v - a.v).filter(r => r.v >= totR * 0.004).slice(0, 28).forEach(r => link((isHub(r.e) ? 'h:' : 'o:') + r.e, (isHub(r.i) ? 'h:' : 'c:') + r.i, r, 'Rough'));
          const cutters = new Set([...nodes.keys()].filter(k => k[0] === 'c').map(k => k.slice(2)));
          const PC = P.filter(r => cutters.has(r.e)), totPC = X.sum(PC.map(r => r.v));
          PC.sort((a, b) => b.v - a.v).filter(r => r.v >= totPC * 0.006).slice(0, 24).forEach(r => link('c:' + r.e, 'b:' + r.i, r, 'Polished'));
          const hubNames = [...hubs].sort((a, b) => rm[b] - rm[a]).map(JXC.cname);
          head.append(h('span', h('span.cap', 'Cutting countries took in rough worth '), h('b', fmt.usd(direct + via))),
            h('span', h('b', fmt.usd(via)), h('span.cap', ` of it came through trading centres${hubNames.length ? ' (' + hubNames.slice(0, 4).join(', ') + ')' : ''}`)),
            h('span', h('span.cap', 'and they shipped out polished worth '), h('b', fmt.usd(totPC)), h('span.cap', ', ' + yr)));
          titles = [mode === 'lab' ? 'Where the rough came from' : 'Where the rough came from', 'Traded through', 'Where it went to be cut', 'Who bought the polished'];
          footText = `Each band is what one country told customs it shipped to another in ${yr}, or the buyer’s figure where the seller did not report. Rough (HS ${M.rough.slice(0, 4)}.${M.rough.slice(4)}) then polished (HS ${M.pol.slice(0, 4)}.${M.pol.slice(4)}); the largest routes are drawn. A trading centre here is a country with no mines that sells on at least half the rough it buys. Trade between two trading centres (${fmt.usd(hubHub)}) and polished that trading centres sell on again are left out, so a stone is followed once. `;
        }
        if (!links.length) { cb.empty('No large routes on file', 'Nothing of size was reported for this year.'); return; }
        ctx.sub(`${yr} · ${M.name.toLowerCase()} · US$ · click a country to select it`);
        alt.classList.toggle('hide', !narrow); head.classList.toggle('hide', narrow);
        if (narrow) {
          // A phone has no room for the bands: the same routes, largest first.
          clear(alt); cb.el.classList.add('hide');
          for (const stage of M.jw ? ['Jewellery'] : ['Rough', 'Polished']) { const ls = links.filter(l => l.stage === stage).sort((a, b) => b.value - a.value).slice(0, 12); if (!ls.length) continue;
            alt.append(h('div.fl-side-by', stage === 'Rough' ? 'Rough: the biggest routes' : stage === 'Polished' ? 'Polished: from the cutting countries to the buyers' : 'Jewellery: the biggest routes'),
              JXC.bars(ls.map(l => ({ name: `${JXC.cname(l.r.e)} → ${JXC.cname(l.r.i)}`, value: l.value, text: fmt.usd(l.value), color: M.col, onclick: () => JXC.set({ country: l.r.e }), title: 'Select ' + JXC.cname(l.r.e) })), { rank: false })); }
        } else {
        const cols = titles.length, L = narrow ? 8 : 118, Rm = narrow ? 8 : 118, W = (cb.el.clientWidth || 900) - L - Rm - 10;
        cb.show(E.base({
          title: wide ? titles.map((t, i) => Object.assign(X.ttl(t, 0, i === 0 ? 6 : i === cols - 1 ? null : Math.round(L + i * W / (cols - 1) - 30)), i === cols - 1 ? { right: 6, left: null } : {})) : [],
          tooltip: E.itemTip(pm => {
            if (pm.dataType === 'edge') { const r = pm.data.r, pc = X.perCt(r.v, r.q); return E.tt(`${JXC.cname(r.e)} to ${JXC.cname(r.i)}: ${pm.data.stage.toLowerCase()}`, [{ color: pm.color, name: 'Value', value: fmt.usd(r.v) }, !M.jw && r.q ? { name: 'Carats', value: fmt.compact(r.q) } : null, !M.jw && pc ? { name: 'Per carat', value: '$' + fmt.n(pc, 1) } : null]); }
            return E.tt(JXC.cname(pm.name.slice(2)), [{ color: pm.color, name: WHAT[pm.name[0]], value: fmt.usd(pm.value) }], 'Click to select this country');
          }),
          series: [{ type: 'sankey', orient: narrow ? 'vertical' : 'horizontal', left: L, right: Rm, top: narrow ? 8 : wide ? 26 : 8, bottom: narrow ? 26 : 8, nodeWidth: 10, nodeGap: narrow ? 5 : 10, draggable: false, layoutIterations: 48, nodeAlign: 'left',
            emphasis: { focus: 'adjacency', lineStyle: { opacity: 0.6 } }, lineStyle: { color: 'source', opacity: 0.28, curveness: 0.5 },
            label: narrow ? { show: false } : { color: C.ink_1, fontSize: 12, width: 104, overflow: 'truncate', textBorderColor: 'rgba(13,13,15,.8)', textBorderWidth: 2.5, formatter: pm => JXC.cname(pm.name.slice(2)) }, labelLayout: { hideOverlap: true },
            data: [...nodes.values()].map(n => Object.assign(n, narrow ? {} : { label: n.depth === 0 ? { position: 'left', distance: 6 } : n.depth === cols - 1 ? { position: 'right', distance: 6 } : { position: 'right', distance: 6 } })), links }],
        }));
        if (cb.ch.chart && !cb.bound) { cb.bound = true; cb.ch.chart.on('click', pm => { const iso = pm.dataType === 'node' ? pm.name.slice(2) : null; if (iso && JXC.country(iso)) JXC.set({ country: iso }); }); } }
        lastTable = { cols: [{ t: 'Goods', l: 1 }, { t: 'From', l: 1 }, { t: 'To', l: 1 }, { t: 'Value', f: v => fmt.usd(v) }].concat(M.jw ? [] : [{ t: 'Carats', f: v => fmt.compact(v) }, { t: 'US$ a carat', f: v => fmt.n(v, 1) }]), sort: 3,
          rows: links.map(l => [l.stage, JXC.cname(l.r.e), JXC.cname(l.r.i), l.r.v].concat(M.jw ? [] : [l.r.q, X.perCt(l.r.v, l.r.q)])) };
        ctx.foot(h('span', footText), X.SRC());
      }
      fillYears(); draw();
      return { resize: () => { if (isNarrow() !== wasNarrow || !wasNarrow) draw(); }, destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     STP: money at each step, year by year (one small chart per step, each on its own scale)
     ====================================================================== */
  const STEPS = [['710231', 'Natural rough'], ['710239', 'Natural polished'], ['710421', 'Lab-grown rough'], ['710491', 'Lab-grown polished'], ['7113', 'Jewellery']];
  JXC.define({
    id: 'flStages', code: 'STP', title: 'Money crossing borders at each step, year by year', keys: 'world exports by step by year rough polished lab-grown jewellery trend small multiples growing shrinking', w: 10, h: 6, minW: 4, minH: 4, tall: 11,
    render(ctx) {
      const cb = X.chartBox(ctx); let lastTable = null;
      function draw() {
        const sets = STEPS.map(([code, name]) => {
          // A big exporter that reported before and has not reported this year makes the year look smaller than it was:
          // the bar is drawn paler and the change under the name compares only countries present in both years.
          const seen = {}, pts = [];
          for (const y of T.goodYears(code)) { const t = X.tot(code, y, 'X'); if (!t || !isNum(t.w)) continue;
            const here = new Set(t.top.map(r => r[0]));
            pts.push([y, t.w, t.n, Object.keys(seen).filter(i => seen[i] >= 0.05 && !here.has(i)), t.top]);
            t.top.forEach(r => { seen[r[0]] = r[1] / t.w; }); }
          let like = null;
          if (pts.length >= 2) { const m = new Map(pts[0][4].map(r => [r[0], r[1]])); let a = 0, b = 0; for (const r of pts[pts.length - 1][4]) if (m.has(r[0])) { a += r[1]; b += m.get(r[0]); } like = b > 0 ? (a / b - 1) * 100 : null; }
          return { code, name, pts, like };
        }).filter(s => s.pts.length >= 2);
        if (!sets.length) { cb.empty('No yearly totals on file', 'Run the collector to load them.'); lastTable = null; return; }
        const w = cb.el.clientWidth || 900, hgt = cb.el.clientHeight || 300, cols = w >= 900 ? sets.length : w >= 520 ? 3 : 2, rows = Math.ceil(sets.length / cols), cw = w / cols, chh = hgt / rows;
        const grid = [], xAxis = [], yAxis = [], series = [], title = [];
        sets.forEach((s, i) => { const c = i % cols, r = Math.floor(i / cols), last = s.pts[s.pts.length - 1], first = s.pts[0];
          const tight = cw < 290, x0 = Math.round(c * cw + 12), y0 = Math.round(r * chh), dim = { textStyle: { color: C.ink_3, fontSize: 12, fontWeight: 400 } };
          grid.push({ left: x0, top: y0 + (tight ? 66 : 54), width: Math.round(cw - 30), height: Math.max(36, Math.round(chh - (tight ? 100 : 86))), containLabel: true });
          const likeText = s.like == null ? '' : `same countries: ${fmt.pct(s.like, 0)} on ${first[0]}`;
          if (tight) title.push(X.ttl(s.name, y0 + 2, x0), Object.assign(X.ttl(`${fmt.usd(last[1])} in ${last[0]}`, y0 + 19, x0), dim), Object.assign(X.ttl(likeText, y0 + 35, x0), dim));
          else title.push(X.ttl(`${s.name} · ${fmt.usd(last[1])} in ${last[0]}`, y0 + 2, x0), Object.assign(X.ttl(likeText, y0 + 20, x0), dim));
          xAxis.push(E.cat(s.pts.map(p => p[0]), { gridIndex: i, axisLabel: { interval: 'auto', formatter: v => '’' + String(v).slice(2) } }));
          yAxis.push(E.val({ gridIndex: i, splitNumber: 2, axisLabel: { formatter: v => fmt.usd(v) } }));
          series.push(E.bar(s.name, s.pts.map(p => ({ value: p[1], itemStyle: p[3].length ? { opacity: 0.4 } : {} })), X.pcolor(s.code), { xAxisIndex: i, yAxisIndex: i })); });
        cb.show(E.base({ title, grid, xAxis, yAxis, series, tooltip: E.tip({ axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(255,255,255,.04)' } }, formatter: ps => { const p = [].concat(ps)[0]; if (!p || p.value == null) return ''; const s = sets[p.seriesIndex], pt = s && s.pts[p.dataIndex]; if (!pt) return '';
          return E.tt(`${s.name}, ${pt[0]}`, [{ color: p.color, name: 'World exports as reported', value: fmt.usd(pt[1]) }, { name: 'Countries reporting', value: fmt.n(pt[2]) }], pt[3].length ? 'Not reported yet: ' + pt[3].map(JXC.cname).join(', ') + '. The true total is higher.' : null); } }) }));
        const years = [...new Set(sets.flatMap(s => s.pts.map(p => p[0])))].sort();
        lastTable = { cols: [{ t: 'Year', l: 1 }].concat(sets.map(s => ({ t: s.name + ', US$', f: v => fmt.usd(v) })), [{ t: 'Big exporters not reported yet', l: 1, wrap: 1 }]), sort: 0, dir: 1,
          rows: years.map(y => [y].concat(sets.map(s => { const p = s.pts.find(q => q[0] === y); return p ? p[1] : null; }), [sets.map(s => { const p = s.pts.find(q => q[0] === y); return p && p[3].length ? `${s.name}: ${p[3].map(JXC.cname).join(', ')}` : null; }).filter(Boolean).join('; ')])) };
        const gaps = sets.map(s => { const p = s.pts[s.pts.length - 1]; return p[3].length ? `${s.name.toLowerCase()} (${p[3].map(JXC.cname).join(', ')})` : null; }).filter(Boolean);
        const filling = STEPS.map(([code]) => T.stillFilling(code)).find(Boolean);
        ctx.sub('world exports as reported to customs · each chart has its own scale');
        ctx.foot(h('span', `World exports of each product as the reporting countries declared them. Each small chart has its own scale, so compare the shapes, not the heights. A paler bar is a year a big exporter has not reported yet, so its total is short${gaps.length ? ': in the newest year that is ' + gaps.join('; ') : ''}. The change under each name compares only countries that reported in both years. Lab-grown stones have had their own customs codes only since 2022. ${filling || ''} `), X.SRC());
      }
      draw();
      return { resize: () => draw(), destroy: () => cb.ch.dispose(), table: () => lastTable };
    },
  });

  /* ======================================================================
     PCT: what a carat is worth at each step
     ====================================================================== */
  JXC.define({
    id: 'flPerCt', code: 'PCT', title: 'What a carat is worth at each step', keys: 'price per carat at each step mine rough polished unit value value added per carat', w: 4, h: 6, minW: 3, minH: 4,
    render(ctx) {
      const box = h('div.fl-split'); ctx.body.classList.add('fl-body'); ctx.body.append(box);
      const unit = (code, yr) => { const rs = corRows(code, yr).filter(r => r.q >= X.MINCT); const v = X.sum(rs.map(r => r.v)), q = X.sum(rs.map(r => r.q)); return q > 0 ? { v: v / q, q } : null; };
      const yearOf = code => { const ys = (cor(code) || {}).years || []; return ys[ys.length - 1] || null; };
      const kp = JXC.research.find(r => r.id === 'kp-2025-production-world-usd-per-carat') || JXC.research.find(r => /^kp-\d+-production-world-usd-per-carat$/.test(r.id));
      const rowsOf = () => { const out = [];
        if (kp && isNum(kp.value)) out.push({ t: 'nat', label: 'Natural: as mined, world average', v: kp.value, per: kp.period, src: 'Kimberley Process' });
        [['710231', 'nat', 'Natural: rough crossing a border'], ['710239', 'nat', 'Natural: polished crossing a border'], ['710421', 'lab', 'Lab-grown: rough crossing a border'], ['710491', 'lab', 'Lab-grown: polished crossing a border']].forEach(([code, t, label]) => { const y = yearOf(code), u = y ? unit(code, y) : null; if (u) out.push({ t, label, v: u.v, per: y, src: 'UN Comtrade', q: u.q }); });
        return out; };
      const rs = rowsOf();
      if (!rs.length) { box.append(JXC.empty('No per-carat figures on file', 'Run the collector to load them.')); return {}; }
      for (const t of ['nat', 'lab']) { const g = rs.filter(r => r.t === t); if (!g.length) continue;
        box.append(h('div.fl-side-by', t === 'lab' ? 'Lab-grown diamonds' : 'Natural diamonds'), JXC.bars(g.map(r => ({ name: r.label.replace(/^[^:]+: /, '').replace(/^./, c => c.toUpperCase()), value: r.v, text: '$' + fmt.n(r.v, r.v < 100 ? 1 : 0), sub: String(r.per), color: tcol(t), title: `${r.src}, ${r.per}` })), { rank: false })); }
      ctx.sub('US$ a carat · newest year on file for each step');
      ctx.foot(h('span', 'A carat of rough is not a carat of polished: cutting removes more than half the weight, and the stones that cross a border are not the same mix as the stones that are mined. Border figures are value divided by carats on routes that report both. Sources: '), kp ? JXC.srcLink('Kimberley Process', kp.url) : null, h('span', ' and '), X.SRC());
      return { table: () => ({ cols: [{ t: 'Step', l: 1 }, { t: 'US$ a carat', f: v => fmt.n(v, 1) }, { t: 'Period', l: 1 }, { t: 'Carats behind it', f: v => fmt.compact(v) }, { t: 'Source', l: 1 }], sortable: false, rows: rs.map(r => [r.label, r.v, String(r.per), r.q || null, r.src]) }) };
    },
  });

  /* ======================================================================
     LDG: the ledger: every documented value along the chain
     ====================================================================== */
  const STEP_NAMES = ['', 'Mined or grown', 'Rough sold and traded', 'Cutting and polishing', 'Polished sold and traded', 'Jewellery made and traded', 'Sold to shoppers'];
  const STAGE_STEP = { cost: 1, mined: 1, sold: 2, cut: 3, polished: 3, recycled: 4, polsold: 4, content: 6, retail: 6 };
  const LEDGER_RECS = [['kp-2025-production-world-value', 1, 'nat'], ['lgd-world-rough-value-2025', 1, 'lab'], ['lgd-cutting-cost-2025', 3, 'lab'], ['lgd-global-trade-2024-wazir', 4, 'lab'],
    ['global-diamond-market-size-2025', 6, 'all'], ['natural-diamond-jewellery-sales-2026e', 6, 'nat'], ['lgd-jewellery-retail-sales-2025', 6, 'lab'], ['global-jewellery-market-size-2025', 6, 'jw'], ['gold-jewellery-consumption-value-2025', 6, 'jw']];
  const LEDGER_SERIES = [['debeers-rough-sales-value-annual', 2, 'nat']];
  const LEDGER_TRADE = [['710231', 2, 'nat'], ['710239', 4, 'nat'], ['710421', 2, 'lab'], ['710491', 4, 'lab'], ['7113', 5, 'jw']];
  function ledger() {
    const out = [];
    for (const p of CH.pipelines || []) for (const s of p.stages) out.push({ step: STAGE_STEP[s.id] || 0, t: p.track, what: `${s.label} (printed as “${s.printed}”)`, v: s.value * BN, per: String(p.year), kind: p.kind, src: 'Tacy pipeline', url: p.url });
    for (const [id, step, t] of LEDGER_RECS) { const r = JXC.research.find(x => x.id === id); if (r && isNum(r.value) && /^usd$/i.test(r.unit)) out.push({ step, t, what: r.metric, v: r.value, per: String(r.period), kind: r.kind, src: String(r.src || '').split(/[,(]/)[0].trim(), url: r.url }); }
    for (const [id, step, t] of LEDGER_SERIES) { const s = JXC.series && JXC.series.get(id); const pt = s && s.points[s.points.length - 1]; if (pt && /^usd$/i.test(s.unit)) out.push({ step, t, what: s.title, v: pt[1], per: String(pt[0]), kind: s.kind, src: s.entity || '', url: s.source_url || s.url }); }
    for (const [code, step, t] of LEDGER_TRADE) { const y = JXC.bestYear(code), tt = y && X.tot(code, y, 'X'); if (tt && isNum(tt.w)) out.push({ step, t, what: `World exports of ${X.label(code).toLowerCase()}, as declared by ${tt.n} countries`, v: tt.w, per: String(y), kind: 'official', src: 'UN Comtrade', url: 'https://comtradeplus.un.org/' }); }
    return out.sort((a, b) => a.step - b.step || String(a.t).localeCompare(String(b.t)) || b.v - a.v);
  }
  JXC.define({
    id: 'flLedger', code: 'LDG', title: 'The ledger: every documented value along the chain', kind: 'list', open: false, keys: 'ledger documented value every step source official estimate rough polished jewellery retail market size', w: 12, h: 10, minW: 4, minH: 4,
    render(ctx) {
      const all = ledger(); let f = store.get('flow.ledger', 'all');
      const box = h('div', { style: { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' } });
      const opts = [['all', 'Everything'], ['nat', 'Natural', C.s2], ['lab', 'Lab-grown', C.s1], ['jw', 'Jewellery', C.s3]];
      ctx.body.append(h('div.fl-ctl', JXC.seg(opts, f, v => { f = v; store.set('flow.ledger', v); draw(); ctx.tableChanged(); }, 'Which part of the trade')), box);
      const rows = () => all.filter(r => f === 'all' || r.t === f || (r.t === 'all' && f !== 'jw'));
      const big = v => (isNum(v) && Math.abs(v) >= 1e9 ? '$' + fmt.n(v / 1e9, 2) + 'B' : fmt.usd(v));   // billions keep two decimals, as the pipeline prints them
      const cols = [{ t: 'Step', l: 1 }, { t: 'Stones', l: 1 }, { t: 'What is measured', l: 1, wrap: 1 }, { t: 'Value', f: big }, { t: 'Period', l: 1 }, { t: 'Kind', l: 1 }, { t: 'Source', l: 1 }];
      const cells = r => [{ v: r.step, t: `${r.step} · ${STEP_NAMES[r.step]}` }, tname(r.t), r.what, r.v, r.per, { v: r.kind, el: JXC.kindTag(r.kind) }, { v: r.src, el: JXC.srcLink(r.src || 'source', r.url) }];
      function draw() {
        clear(box); const rs = rows();
        if (!rs.length) { box.append(JXC.empty('Nothing on file for that choice', '')); ctx.sub('nothing on file'); return; }
        box.append(JXC.tableView(cols, rs.map(cells), { sort: 0, dir: 1 }));
        ctx.sub(`${rs.length} figures · in the order the goods move`);
      }
      draw();
      ctx.foot(h('span', 'One line for each value on file, in the order the goods move. Figures from different sources and years measure different things and are not added together here. The kind says whether a number is an official count, a company’s own figure or an analyst’s estimate.'));
      return { table: () => ({ cols: [{ t: 'Step', l: 1 }, { t: 'Stones', l: 1 }, { t: 'What is measured', l: 1, wrap: 1 }, { t: 'Value, US$', f: v => fmt.usd(v) }, { t: 'Period', l: 1 }, { t: 'Kind', l: 1 }, { t: 'Source', l: 1 }, { t: 'Read on', l: 1 }], sort: 0, dir: 1,
        rows: rows().map(r => [`${r.step} · ${STEP_NAMES[r.step]}`, tname(r.t), r.what, r.v, r.per, r.kind, r.src, { v: r.url, el: JXC.srcLink('source', r.url) }]) }) };
    },
  });

  /* ======================================================================
     Home: the chain in money, as a way in
     ====================================================================== */
  JXC.define({
    id: 'flChain', code: 'MFL', title: 'Money flow: what each step of the trade is worth', kind: 'chain', open: false, keys: 'money flow chain value of each step pipeline', w: 12, h: 5, minW: 3, minH: 3, tall: 9,
    render(ctx) {
      if (!TRACKS.length) return none(ctx);
      const seg = trackSeg(), box = h('div.chain');
      ctx.body.append(h('div.fl-ctl', seg, h('button.btn.sm', { type: 'button', onclick: () => JXC.grid.open('flow') }, 'Open the full picture →')), box);
      function draw() {
        const p = PL[track]; clear(box); let n = 0;
        p.stages.filter(s => !s.side).forEach((s, i) => { if (i) box.append(h('span.arrow', { 'aria-hidden': 'true' }, '→')); n++;
          const lead = s.parts ? s.parts.slice().sort((a, b) => b[2] - a[2])[0] : null;
          box.append(h('button.step', { type: 'button', title: 'Open Money flow', onclick: () => { store.set('flow.step', s.id); JXC.grid.open('flow'); } }, h('span.k', `${n} · ${s.label}`), h('b.num', money(s.value)), h('span.s', lead ? `Most of it: ${lead[1]}, ${fmt.share(share(lead[2], s.value), 0)}` : `Printed as “${s.printed}”`), h('span.go', 'Open →'))); });
        ctx.sub(`${p.year} · ${tname(track).toLowerCase()} diamonds · Tacy pipeline, an analyst’s estimate`);
      }
      draw();
      const off = onTrack(() => { seg.setValue(track); draw(); });
      return { destroy: off };
    },
  });
  JXC.define({ id: 'hdFlow', code: 'HDG', title: 'Money flow', kind: 'head', open: false, keys: '', w: 12, h: 1, minW: 2, minH: 1,
    render(ctx) { ctx.body.append(h('div.hd', h('span.t', 'Money flow'), h('span.x', 'What each step of the trade is worth, from the ground to the shopper, and where the goods travel.'), h('button.btn.sm', { type: 'button', onclick: () => JXC.grid.open('flow') }, 'Open the section →'))); return {}; } });

  /* ---------- the screens ---------- */
  JXC.extraScreens = JXC.extraScreens || [];
  JXC.extraScreens.push(
    { id: 'flow', tab: 'The whole trade', name: 'Money flow: the whole trade', section: 'flow',
      desc: 'Follow the money from the mine or the reactor to the shop counter: what each step was worth, where it happened, and how much of the final price each step holds.',
      bands: [[2, ['flK1', 2], ['flK2', 2], ['flK3', 2], ['flK4', 2], ['flK5', 2], ['flK6', 2]], [10, ['flPipe', 12]], [9, ['flLadder', 8], ['flDollar', 4]], [10, ['flLedger', 12]]], opts: { filters: [] } },
    { id: 'flowRoutes', tab: 'Routes and customs records', name: 'Money flow: routes and customs records', section: 'flow',
      desc: 'Where the goods actually travelled, from customs records: where rough came from, which trading centres it passed through, where it was cut, and who bought the polished stones and the jewellery.',
      bands: [[10, ['flRoutes', 10]], [6, ['flStages', 10]], [7, ['globe', 6], ['flPerCt', 4]]], side: [['sProduct', 4], ['sYear', 3], ['tRoutes', 5], ['tExporters', 5], ['tImporters', 6]], opts: { filters: ['pick'] } });
})();
