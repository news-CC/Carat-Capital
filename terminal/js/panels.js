/* Panels: a registry of views, the card around each one, and the movable grid that holds them. */
(function () {
  'use strict';
  const { h, clear, store, icon } = JXC;

  JXC.define = def => { JXC.defs[def.id] = def; };

  // The core workspaces (extension files add more). Layouts are [panel, x, y, w, h] on a 12-column grid of rows about 64px tall; the page scrolls below the fold.
  // filters: which shared controls the workspace's cards actually use ('trade' = product, direction, year; 'perf' = share-return period).
  JXC.workspaces = [
    { id: 'overview', name: 'Overview', icon: 'overview', filters: ['trade', 'perf'],
      desc: 'The industry at a glance: trade, share prices, today’s brief and the news.',
      layout: [['globe', 0, 0, 7, 8], ['kpis', 7, 0, 5, 8], ['brief', 0, 8, 4, 7], ['movers', 4, 8, 4, 7], ['news', 8, 8, 4, 7], ['baskets', 0, 15, 12, 6]] },
    { id: 'trade', name: 'Trade flows', icon: 'trade', filters: ['trade'],
      desc: 'Who sells diamonds and jewellery to whom, how much, and at what price per carat.',
      layout: [['globe', 0, 0, 7, 8], ['tradeRank', 7, 0, 5, 8], ['tradeFlow', 0, 8, 6, 7], ['tradeTrend', 6, 8, 6, 7], ['country', 0, 15, 6, 7], ['unitValue', 6, 15, 6, 7]] },
    { id: 'markets', name: 'Markets', icon: 'markets', filters: ['perf'],
      desc: 'How the listed jewellery and diamond companies are trading, and how they compare.',
      layout: [['screen', 0, 0, 12, 8], ['chart', 0, 8, 7, 7], ['company', 7, 8, 5, 7], ['heat', 0, 15, 6, 7], ['valuation', 6, 15, 6, 7]] },
    { id: 'supply', name: 'Supply', icon: 'supply', filters: ['trade'],
      desc: 'Where diamonds are mined, grown, cut and traded, and how much is produced.',
      layout: [['globe', 0, 0, 6, 8], ['supply', 6, 0, 6, 8], ['producers', 0, 8, 7, 7], ['clusters', 7, 8, 5, 7]] },
    { id: 'prices', name: 'Prices and demand', icon: 'prices', filters: ['trade'],
      desc: 'What shoppers pay and spend, metal and currency prices, and researched market figures.',
      layout: [['macro', 0, 0, 7, 8], ['unitValue', 7, 0, 5, 8], ['metals', 0, 8, 12, 9], ['insight', 0, 17, 12, 8]] },
    { id: 'deals', name: 'Companies and deals', icon: 'deals', filters: [],
      desc: 'Private companies and brands, deals, and upcoming results dates.',
      layout: [['private', 0, 0, 12, 10], ['events', 0, 10, 6, 9], ['news', 6, 10, 6, 9]] },
    { id: 'sources', name: 'Sources', icon: 'sources', filters: [],
      desc: 'Where every figure comes from, how solid it is, and how fresh each feed is.',
      layout: [['sources', 0, 0, 5, 12], ['ledger', 5, 0, 7, 12]] },
  ];
  JXC.workspaces.forEach(w => { w.long = w.name; });
  // Extension files add their own workspaces (placed before the named one, or before Sources) and may extend the layouts above.
  JXC.addWorkspace = function (ws, before) {
    ws.long = ws.name; ws.filters = ws.filters || []; ws.layout = ws.layout || [];
    const old = JXC.workspaces.findIndex(w => w.id === ws.id); if (old >= 0) JXC.workspaces.splice(old, 1);
    let i = JXC.workspaces.findIndex(w => w.id === (before || 'sources')); if (i < 0) i = JXC.workspaces.length;
    JXC.workspaces.splice(i, 0, ws); return ws;
  };

  /* ---------- tiles and the detail view ----------
     On the board a card is a compact tile: title, headline figure and chart; its controls and source line are tucked away.
     Clicking a tile opens its detail view: the same card at full size with every control, a summary of the numbers, the full table and the source. */
  let maxed = null;
  JXC.unmax = function () { if (maxed) maxed(); };
  const cellVal = c => (c && typeof c === 'object' && !c.nodeType) ? c.v : c;
  const cellText = (c, col) => c == null ? '' : (typeof c === 'object' && !c.nodeType) ? (c.t != null ? String(c.t) : c.el ? c.el.textContent : c.v == null ? '' : String(c.v)) : c.nodeType ? c.textContent : (col && col.f && typeof c === 'number' ? String(col.f(c)) : String(c));
  const isPeriod = v => (typeof v === 'number' && v >= 1900 && v <= 2100 && v % 1 === 0) || (typeof v === 'string' && /^(FY)?\d{4}([-\/]\d{2}){0,2}$/.test(v));
  // Title in two tones: the subject in full ink, the qualifier ("by year", "against return") in the quiet ink.
  function titleNodes(t) {
    const m = /^(.+?)(:\s+| (?:by|against|vs|over|around|through|per) )(.+)$/.exec(t);
    if (!m || m[1].length < 4) return [t];
    return m[2].trim() === ':' ? [m[1] + ': ', h('span.q', m[3])] : [m[1] + ' ', h('span.q', m[2].trim() + ' ' + m[3])];
  }
  // A short read-out of one numeric column of a card's table: latest or highest, lowest, and the middle.
  function summarise(t, ci) {
    const col = t.cols[ci], li = Math.max(0, t.cols.findIndex(c => c.l));
    const rows = t.rows.filter(r => typeof cellVal(r[ci]) === 'number' && isFinite(cellVal(r[ci])));
    if (rows.length < 2) return null;
    const sample = cellText(rows[0][ci], col);
    const f = x => col.f ? col.f(x) : /%/.test(sample) ? JXC.fmt.n(x, 1) + '%' : (/^[-+]?\$/.test(sample) ? '$' : '') + JXC.fmt.n(x, Math.abs(x) < 10 ? 2 : Math.abs(x) < 1000 ? 1 : 0);
    const name = r => cellText(r[li], t.cols[li]) || '–', v = r => cellVal(r[ci]);
    const hi = rows.reduce((a, r) => v(r) > v(a) ? r : a), lo = rows.reduce((a, r) => v(r) < v(a) ? r : a);
    const sorted = rows.map(v).sort((a, b) => a - b), mid = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
    const avg = sorted.reduce((a, b) => a + b, 0) / sorted.length;
    const out = [];
    if (li !== ci && rows.every(r => isPeriod(cellVal(r[li])))) {
      const ts = rows.slice().sort((a, b) => String(cellVal(a[li])).localeCompare(String(cellVal(b[li])))), last = ts[ts.length - 1], prev = ts[ts.length - 2];
      const ch = v(prev) > 0 && v(last) >= 0 ? (v(last) / v(prev) - 1) * 100 : null;
      out.push({ k: 'Latest', v: f(v(last)), s: name(last), d: ch, ds: 'on ' + name(prev) });
      out.push({ k: 'Highest', v: f(v(hi)), s: name(hi) }, { k: 'Lowest', v: f(v(lo)), s: name(lo) }, { k: 'Average', v: f(avg), s: rows.length + ' periods' });
    } else {
      out.push({ k: 'Highest', v: f(v(hi)), s: name(hi) }, { k: 'Lowest', v: f(v(lo)), s: name(lo) }, { k: 'Middle value', v: f(mid), s: 'half are above, half below' }, { k: 'Average', v: f(avg), s: rows.length + ' rows' });
    }
    return out;
  }

  function mount(def, host, gridItem) {
    const subs = []; let api = null, sumCol = null, down = null;
    const canOpen = def.open !== false;
    const sub = h('span.pn-sub'), foot = h('div.pn-foot.hide'), main = h('div.pn-body'), dive = h('aside.pn-dive', { 'aria-label': 'The numbers behind this card' }), acts = h('div.pn-acts');
    const titleId = 'pn-t-' + def.id;
    const pn = h('section.pn' + (def.kind ? '.pn--' + def.kind : '') + (canOpen ? '' : '.pn--static'), { 'aria-labelledby': titleId }, h('header.pn-head', { title: canOpen ? 'Click to open the detail; drag to move' : 'Drag to move this card' }, h('div.pn-tt', h('h2.pn-title', { id: titleId, style: { margin: 0 } }, titleNodes(def.title)), sub), acts), main, dive, foot);
    const isOpen = () => gridItem.classList.contains('is-max');
    const ctx = {
      body: main, state: JXC.state, set: JXC.set,
      sub: t => { sub.textContent = t ? t.charAt(0).toUpperCase() + t.slice(1) : ''; sub.title = sub.textContent; },
      foot: (...nodes) => { clear(foot); const real = nodes.filter(n => n != null); foot.classList.toggle('hide', !real.length); real.forEach(n => foot.append(n)); },
      on: fn => subs.push(JXC.on(fn)),
      tableChanged: () => { if (isOpen()) drawDive(); },
      isOpen,
    };
    function drawDive() {
      clear(dive);
      let t = null; try { t = api && api.table && api.table(); } catch (e) { console.error('table ' + def.id, e); }
      const has = !!(t && t.cols && t.rows && t.rows.length);
      pn.classList.toggle('no-dive', !has);
      if (!has) return;
      const nums = t.cols.map((c, i) => i).filter(i => !t.cols[i].l && t.rows.filter(r => typeof cellVal(r[i]) === 'number').length >= Math.max(2, t.rows.length * 0.5));
      if (nums.length) {
        if (sumCol == null || !nums.includes(sumCol)) sumCol = nums.includes(t.sort) ? t.sort : nums[0];
        const stats = summarise(t, sumCol);
        if (stats) {
          const pick = nums.length > 1 ? JXC.select(nums.map(i => [i, t.cols[i].t]), sumCol, v => { sumCol = +v; drawDive(); }, 'Column to summarise') : h('span.dv-col', t.cols[sumCol].t);
          dive.append(h('div.dv-h', h('span', 'At a glance'), pick),
            h('div.dv-stats', stats.map(s => h('div.dv-stat', h('div.k', s.k), h('div.v.num', s.v), h('div.s', s.d != null ? [JXC.delta(s.d), ' ', s.ds] : s.s), s.d != null ? h('div.s', s.s) : null))));
        }
      }
      const twin = !!main.querySelector('table.t') && !main.querySelector('canvas');   // the card is already a table: offer the file, do not repeat it
      dive.classList.toggle('dv-short', twin);
      dive.append(h('div.dv-h', h('span', twin ? 'Take it with you' : 'The numbers'), h('span.dv-col', t.rows.length + (t.rows.length === 1 ? ' row' : ' rows') + (twin ? ' in this table' : ' · click a heading to sort')),
      ),
        // Every export leaves through js/export.js, so each file carries its sources, edition, view settings and citation.
        JXC.exp ? JXC.exp.buttons(() => JXC.exp.fromCard(def, { body: main, foot, sub }, api.table && api.table(), api.evidence && api.evidence())) : null,
        twin ? null : JXC.tableView(t.cols, t.rows, { sort: t.sort, dir: t.dir }));
    }
    const btn = (name, label, fn, cls) => { const b = h('button' + (cls || ''), { type: 'button', title: label, 'aria-label': label + ': ' + def.title, onclick: e => { e.stopPropagation(); fn(b); } }, icon(name)); return b; };
    host.append(pn);
    try { api = def.render(ctx) || {}; }
    catch (e) { console.error('panel ' + def.id, e); clear(main).append(JXC.empty('This card could not be drawn', String(e && e.message || e), { label: 'Reset layout', icon: 'reset', run: () => JXC.grid.reset() })); api = {}; }
    const resize = () => { try { api.resize && api.resize(); } catch (e) { /* ignore */ } };
    let openBtn = null;
    function open() {
      if (!canOpen || isOpen()) return;
      if (maxed) maxed();
      JXC.closeMenus && JXC.closeMenus();
      gridItem.classList.add('is-max'); pn.setAttribute('role', 'dialog'); pn.setAttribute('aria-modal', 'true'); document.body.classList.add('dive-open');
      try { G.gs.movable(gridItem, false); G.gs.resizable(gridItem, false); } catch (e) { /* ignore */ }
      const scrim = h('div.max-scrim', { onclick: () => maxed && maxed() }); document.body.append(scrim);
      drawDive();
      maxed = () => {
        gridItem.classList.remove('is-max'); pn.removeAttribute('role'); pn.removeAttribute('aria-modal'); document.body.classList.remove('dive-open'); scrim.remove(); maxed = null; clear(dive);
        try { if (!G.narrow) { G.gs.movable(gridItem, true); G.gs.resizable(gridItem, true); } } catch (e) { /* ignore */ }
        setTimeout(resize, 30); setTimeout(resize, 260);
        if (openBtn && document.activeElement === document.body) openBtn.focus({ preventScroll: true });
      };
      setTimeout(resize, 30); setTimeout(resize, 260);
      const x = acts.querySelector('.x-close'); if (x) x.focus({ preventScroll: true });
    }
    if (canOpen) {
      openBtn = btn('open', 'Open the detail', open, '.x-open'); acts.append(openBtn);
      acts.append(btn('trash', 'Remove this card from the board', () => { if (maxed) maxed(); JXC.grid.remove(def.id); JXC.toast('“' + def.title + '” removed. Add it back from the Layout menu.'); }, '.x-remove'));
      acts.append(btn('close', 'Close the detail', () => maxed && maxed(), '.x-close'));
      // A plain click anywhere on the tile opens it; controls, links, rows that act on their own and drags do not.
      pn.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
      pn.addEventListener('click', e => {
        if (isOpen() || e.defaultPrevented) return;
        if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
        if (e.target.closest('button, a, select, input, textarea, label, summary, details, th, [role="button"], .click, .globe-el, .globe-ui, .no-open')) return;
        if (String(getSelection && getSelection()) !== '') return;
        open();
      });
    }
    return { def, open, destroy() { subs.forEach(u => u()); try { api.destroy && api.destroy(); } catch (e) { /* ignore */ } }, resize };
  }

  const G = JXC.grid = { gs: null, ws: null };
  const gridEl = () => document.getElementById('grid');
  // Twelve rows fill the window: three rows of tiles (four rows each) or a strip of figures and two rows of charts.
  const fixedCell = +((/[#&?]cell=(\d+)/.exec(location.hash + location.search) || [])[1] || 0);
  const cellH = () => { if (fixedCell) return fixedCell; const st = document.querySelector('.stage'); const hgt = st ? st.clientHeight : 760; return Math.round(Math.max(52, Math.min(78, (hgt - 10) / 12))); };
  const KEY = id => 'layout.' + id + (id === 'overview' ? '.v16' : '.v15');   // Home was laid out again in December 2026

  function teardown() {
    if (maxed) maxed();
    for (const k of Object.keys(JXC.live)) { JXC.live[k].destroy(); delete JXC.live[k]; }
    if (G.gs) { G.gs.destroy(false); G.gs = null; }
    clear(gridEl());
  }
  function save() {
    if (!G.gs || !G.ws || G.gs.getColumn() !== 12) return;
    const items = G.gs.getGridItems().map(el => { const n = el.gridstackNode; return [n.id, n.x, n.y, n.w, n.h]; });
    store.set(KEY(G.ws.id), items);
  }
  function addItem(it) {
    const def = JXC.defs[it[0]]; if (!def || JXC.live[it[0]]) return;
    const opt = { id: it[0], w: it[3] || def.w || 4, h: it[4] || def.h || 5, minW: G.narrow ? 1 : Math.min(def.minW || 2, 2), minH: def.minH === 1 ? 1 : 2 };
    if (it[1] != null) { opt.x = it[1]; opt.y = it[2]; } else opt.autoPosition = true;
    const el = G.gs.addWidget(opt);
    const content = el.querySelector('.grid-stack-item-content');
    JXC.live[it[0]] = mount(def, content, el);
    return el;
  }
  G.open = function (id) {
    let ws = JXC.workspaces.find(w => w.id === id);
    // An unknown screen never dumps the reader on Home: stay where they are (Home only when nothing is open yet).
    if (!ws) { if (G.ws) { JXC.toast('That screen is not available.'); return; } ws = JXC.workspaces[0]; }
    teardown(); G.ws = ws; JXC.state.ws = ws.id; store.set('state', JXC.state);
    // A screen about one part of the industry keeps the trade cards on its own products.
    if (ws.scope && ws.scope.coms && !ws.scope.coms.includes(JXC.state.commodity)) JXC.set({ commodity: ws.scope.com || ws.scope.coms[0] });
    if (JXC.onWorkspace) JXC.onWorkspace(ws);
    if (!window.GridStack) { gridEl().append(JXC.empty('The layout library did not load', 'Reload the page.')); return; }
    const saved = store.get(KEY(ws.id), null);
    let items = ((saved && saved.length) ? saved : ws.layout).filter(it => JXC.defs[it[0]]);
    // Wide windows use the designed 12-column board. Medium ones repack it on 6 columns and phones on 2, in reading order
    // (top to bottom, then left to right): figures stay small and sit side by side, charts take the full width.
    G.cols = colsNow(); G.narrow = G.cols !== 12;
    if (G.narrow) {
      const six = G.cols === 6;
      items = items.slice().sort((a, b) => (a[2] - b[2]) || (a[1] - b[1])).map(it => {
        const def = JXC.defs[it[0]], w = it[3] || def.w || 4, hh = it[4] || def.h || 5, small = w <= 2 && hh <= 3;
        const fig = def.kind === 'kpi' || def.kind === 'brand', sl = String(def.kind || '').indexOf('slicer') === 0;
        if (def.kind === 'head') return [it[0], null, null, G.cols, 1];
        if (def.tall) return [it[0], null, null, G.cols, six ? +def.six || hh : +def.tall || hh];   // a card that needs its room on a phone says how many rows
        if (def.kind === 'list') return [it[0], null, null, G.cols, Math.max(7, hh)];
        return [it[0], null, null, six ? (fig ? 2 : w <= 4 ? 3 : 6) : (def.kind === 'kpi' ? 1 : 2), fig ? 2 : sl ? Math.max(3, hh) : six ? hh : Math.max(4, Math.min(hh, 6))];
      });
    }
    G.gs = GridStack.init({ column: G.cols, staticGrid: G.narrow, cellHeight: cellH(), margin: 0, float: false, animate: !matchMedia('(prefers-reduced-motion: reduce)').matches, handle: '.pn-head', draggable: { handle: '.pn-head', cancel: '.pn-acts, button, select, input, .is-max' }, resizable: { handles: 'se' } }, gridEl());
    G.gs.batchUpdate(); items.forEach(addItem); G.gs.batchUpdate(false);
    G.gs.on('change', save);
    G.gs.on('resizestop', (e, el) => { const n = el.gridstackNode; if (n && JXC.live[n.id]) JXC.live[n.id].resize(); });
    document.querySelector('.stage').scrollTop = 0;
  };
  G.remove = function (id) {
    const el = G.gs && G.gs.getGridItems().find(e => e.gridstackNode && e.gridstackNode.id === id); if (!el) return;
    if (JXC.live[id]) { JXC.live[id].destroy(); delete JXC.live[id]; }
    G.gs.removeWidget(el); save();
  };
  const flash = el => { const p = el.querySelector('.pn'); if (p && p.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) p.animate([{ boxShadow: '0 0 0 2px ' + (JXC.C.glow || '#CFC8B8') }, { boxShadow: '0 0 0 0 transparent' }], { duration: 900, easing: 'ease-out' }); };
  G.add = function (id) {
    const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    if (JXC.live[id]) { const el = G.gs.getGridItems().find(e => e.gridstackNode.id === id); if (el) { el.scrollIntoView({ behavior: smooth, block: 'nearest' }); flash(el); } return; }
    const el = addItem([id]); save(); if (el) { el.scrollIntoView({ behavior: smooth, block: 'nearest' }); flash(el); }
  };
  G.reset = function () { if (!G.ws) return; store.del(KEY(G.ws.id)); G.open(G.ws.id); JXC.toast('Layout of “' + G.ws.name + '” restored.'); };
  // Show a card's detail without leaving the screen the reader is on. If the card is on this board it opens there;
  // otherwise it opens on top as a visitor and is put away again when closed. Nothing here ever switches screens.
  let peekHost = null;
  G.peek = function (panelId) {
    const def = JXC.defs[panelId]; if (!def) return false;
    const liveNow = JXC.live[panelId];
    if (liveNow) { if (def.open === false) { G.add(panelId); return true; } liveNow.open(); return true; }
    if (def.open === false) { G.add(panelId); return true; }
    if (maxed) maxed();
    if (!peekHost) { peekHost = h('div.peek-host'); document.body.append(peekHost); }
    const item = h('div.grid-stack-item.peek'), content = h('div.grid-stack-item-content'); item.append(content); peekHost.append(item);
    const m = mount(def, content, item); m.open();
    const close = maxed;
    maxed = () => { if (close) close(); try { m.destroy(); } catch (e) { /* ignore */ } item.remove(); };
    return true;
  };
  G.dive = function (panelId) { return G.peek(panelId); };
  G.show = function (panelId) { return G.peek(panelId); };
  function colsNow() { const st = document.querySelector('.stage'); const w = st ? st.clientWidth : innerWidth; return w >= 1000 ? 12 : w >= 600 ? 6 : 2; }
  window.addEventListener('resize', JXC.debounce(() => { if (!G.gs) return; if (colsNow() !== G.cols) { G.open(G.ws.id); return; } G.gs.cellHeight(cellH()); }, 150));
})();
