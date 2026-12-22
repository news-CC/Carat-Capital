/* Boot: brand lockup, sidebar, toolbar, scoped filters, clocks, freshness, price strip, then the first workspace. */
(function () {
  'use strict';
  const { h, clear, fmt } = JXC, D = JXC.data, S = JXC.state;
  const $ = id => document.getElementById(id);

  /* ---------- brand lockup: the Carat Capital stone as the T of "Terminal" ----------
     The stone is the brand's own symbol file, never redrawn: its table sits on the cap line and its point on the baseline,
     "erminal" follows in the title face, and the brand's red point ends the word. The narrow rail shows the stone alone. */
  JXC.lockup = function () {
    return h('div.lockup', { role: 'img', 'aria-label': 'Carat Capital Terminal' },
      h('img.cc-sym', { src: 'assets/brand/carat-capital-symbol-S-reverse.png', alt: '' }),
      h('span.erm', { 'aria-hidden': 'true' }, 'erminal'), h('span.fs', { 'aria-hidden': 'true' }));
  };
  function brand() {
    clear($('sideBrand')).append(JXC.lockup(), h('div.product-line', 'Jewellery and diamond data'));
  }

  /* ---------- sidebar: the workspaces ---------- */
  // The rail lists the sections; each section's screens are the tabs under the title (see sections.js).
  function tabs() {
    const el = clear($('tabs'));
    (JXC.sections || []).forEach((s, i) => {
      el.append(h('button', { type: 'button', dataset: { sec: s.id }, title: s.name + (i < 9 ? ' (press ' + (i + 1) + ')' : ''), 'aria-keyshortcuts': i < 9 ? String(i + 1) : null,
        onclick: e => { JXC.openSection(s.id); sideOpen(false); if (e.detail) e.currentTarget.blur(); } }, JXC.icon(s.icon), h('span.nm', s.name)));
    });
  }
  // Opening a section always lands on its first screen, so the rail behaves the same every time.
  JXC.openSection = function (id) { const s = (JXC.sections || []).find(x => x.id === id); if (s && s.screens.length) JXC.grid.open(s.screens[0]); };
  function subnav(ws) {
    const el = clear($('subnav')), sec = JXC.sectionOf ? JXC.sectionOf(ws.id) : null;
    document.querySelectorAll('.tabs button').forEach(x => { if (sec && x.dataset.sec === sec.id) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
    document.body.dataset.section = sec ? sec.id : '';
    el.classList.toggle('none', !sec || sec.screens.length < 2);
    if (!sec || sec.screens.length < 2) return;
    el.append(h('span.sec', sec.name));
    // A destination with named groups shows the groups as a first row of choices and only the current group's screens.
    const groups = (sec.groups || [['', sec.screens]]), named = groups.filter(g => g[0]).length > 1, curG = groups.find(g => g[1].includes(ws.id)) || groups[0];
    if (named) el.append(h('span.grps', { role: 'group', 'aria-label': sec.name + ' groups' }, groups.map(g => h('button.gbtn', { type: 'button', 'aria-pressed': String(g === curG), onclick: e => { JXC.grid.open(g[1].includes(ws.id) ? ws.id : g[1][0]); if (e.detail) e.currentTarget.blur(); } }, g[0]))));
    for (const [g, ids] of (named ? [curG] : groups)) { for (const id of ids) { const w = JXC.workspaces.find(x => x.id === id); if (w) el.append(h('button', { type: 'button', 'aria-current': id === ws.id ? 'page' : null, title: w.desc || w.name, onclick: e => { JXC.grid.open(id); if (e.detail) e.currentTarget.blur(); } }, w.tab || w.name)); } }
    const cur = el.querySelector('[aria-current]'); if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function sideOpen(on) {
    document.body.classList.toggle('side-open', on);
    $('sideToggle').setAttribute('aria-expanded', String(on));
    if (on) { const cur = document.querySelector('.tabs button[aria-current="page"]'); if (cur) cur.focus(); }
  }

  /* ---------- menus and popovers ---------- */
  let opener = null;
  function onOutside(e) { if (!e.target.closest('.menu, .popover') && !(opener && opener.contains(e.target))) closeMenus(); }
  function closeMenus(refocus) {
    document.querySelectorAll('.menu, .popover').forEach(x => x.remove());
    document.removeEventListener('pointerdown', onOutside, true);
    if (opener) { opener.setAttribute('aria-expanded', 'false'); if (refocus) opener.focus(); opener = null; }
  }
  JXC.closeMenus = closeMenus;
  function place(m, anchor) {
    document.body.append(m);
    const r = anchor.getBoundingClientRect();
    m.style.top = (r.bottom + 6) + 'px';
    m.style.left = Math.max(8, Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 8)) + 'px';
    m.style.maxHeight = (innerHeight - r.bottom - 20) + 'px';
  }
  function popup(anchor, m) {
    const was = opener === anchor; closeMenus(); if (was) return null;
    opener = anchor; anchor.setAttribute('aria-expanded', 'true'); place(m, anchor);
    m.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); closeMenus(true); }
      const items = [...m.querySelectorAll('button')], i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); (items[i + 1] || items[0]).focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); (items[i - 1] || items[items.length - 1]).focus(); }
    });
    setTimeout(() => document.addEventListener('pointerdown', onOutside, true), 0);
    return m;
  }
  function layoutMenu(anchor) {
    const m = h('div.menu', { role: 'menu', 'aria-label': 'Layout' });
    const item = (ic, text, fn, extra) => h('button', { type: 'button', role: 'menuitem', onclick: () => { closeMenus(); fn(); } }, ic ? JXC.icon(ic) : h('span', { style: { width: '16px', flex: 'none' } }), h('span', text), extra || null);
    const tapeOn = JXC.store.get('tape.on', false);
    m.append(item('reset', 'Reset this layout', () => JXC.grid.reset()), item(tapeOn ? 'check' : null, 'Show the price ticker', () => { JXC.store.set('tape.on', !tapeOn); document.documentElement.classList.toggle('no-tape', tapeOn); }), h('div.sep'), h('div.hdr', 'Add a card to “' + JXC.grid.ws.name + '”'));
    for (const d of Object.values(JXC.defs).sort((a, b) => a.title.localeCompare(b.title)))
      m.append(item(JXC.live[d.id] ? 'check' : null, d.title, () => JXC.grid.add(d.id), JXC.live[d.id] ? h('span.on', 'shown') : null));
    if (popup(anchor, m)) m.querySelector('button').focus();
  }
  function helpPop(anchor) {
    const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    const li = (ic, b, text) => h('li', JXC.icon(ic), h('span', h('b', b), ' ', text));
    const m = h('div.popover', { role: 'dialog', 'aria-label': 'How to use this dashboard', tabindex: '-1' },
      document.documentElement.classList.contains('has-hand') ? h('div.art', { 'aria-hidden': 'true' }) : null,
      h('h3', 'How to use this dashboard'),
      h('ol',
        li('overview', 'Pick a part of the industry.', 'The left edge has one section each for lab-grown, natural diamonds and jewellery, so the three are never mixed. Each follows the chain from rough stone to finished piece; the tabs along the top are its screens.'),
        li('flow', 'Follow the money.', 'Money flow shows the whole trade in one picture: what each step is worth from the mine or the reactor to the shop counter, and where the goods travel.'),
        li('search', 'Search.', `Press / or ${mac ? '⌘K' : 'Ctrl+K'} and type a company, country, product or card name.`),
        li('people', 'Open a company.', 'Click any company name for its own page: what it does, its figures with sources, share price, history and news. The Companies section lists every one.'),
        li('open', 'Open a card.', 'Click any card to open its detail: the full chart with all its options, a summary, the table of numbers and the source. Esc closes it.'),
        li('pointer', 'Filter.', 'The light-coloured cards and the bar at the top pick the product, year and period; click a country or company and the other cards follow.'),
        li('move', 'Arrange.', 'Drag a card by its title and resize it from its lower-right corner. Layout > Reset puts it back.'),
        li('ledger', 'Make your own.', 'Data and tools has a library of every data set, money calculators, a chart builder for any data in the terminal and ready-made reports you can print or save as PDF.'),
        li('sources', 'Check the source.', 'Every figure names its source. Organisations and sources lists every trade body, marketplace and price service, what each one publishes and whether it is free.')),
      h('div.ft', 'Seven destinations on the left: Today, Markets, Trade, Companies, Intelligence, Workspace and Data; press 1 to 7 to jump. Inside each, the first row picks a group and the tabs after it are its screens. Searching a listed company opens its page, with buttons for Issuer and peers and the investment note. Esc closes menus, company pages and opened cards.'));
    if (popup(anchor, m)) m.focus();
  }

  /* ---------- toolbar ---------- */
  function toolbar() {
    $('top').insertBefore($('filters'), $('cmdBox'));   // filters sit in the toolbar; they wrap to a second line on narrow windows
    $('sideToggle').append(JXC.icon('sidebar'));
    $('sideToggle').addEventListener('click', () => sideOpen(!document.body.classList.contains('side-open')));
    $('sideScrim').addEventListener('click', () => sideOpen(false));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('side-open')) sideOpen(false); });
    $('helpBtn').append(JXC.icon('help')); $('helpBtn').addEventListener('click', e => helpPop(e.currentTarget));
    $('moreBtn').append(JXC.icon('layout')); $('moreBtn').addEventListener('click', e => layoutMenu(e.currentTarget));
  }

  /* ---------- filters: built once, shown only where the workspace's cards use them ---------- */
  let groups = {};
  function filters() {
    const el = clear($('filters')), T = D.trade || { commodities: [] };
    const prod = h('select.sel', { 'aria-label': 'Trade product', title: 'Trade product', onchange: () => JXC.set({ commodity: prod.value }) });
    for (const [fam, name] of [['lgd', 'Lab-grown diamonds'], ['nat', 'Natural diamonds'], ['jw', 'Jewellery']]) {
      const g = h('optgroup', { label: name });
      T.commodities.filter(c => c.fam === fam).forEach(c => g.append(h('option', { value: c.code }, c.label)));
      if (g.children.length) prod.append(g);
    }
    prod.value = S.commodity;
    const flow = JXC.seg([['X', 'Exports'], ['M', 'Imports']], S.flow, v => JXC.set({ flow: v }), 'Direction of trade');
    const yearBox = h('span'), pickBox = h('span');
    const drawYear = () => { clear(yearBox); const ys = JXC.tradeYears(S.commodity).slice().reverse(); if (ys.length) { const s = JXC.select(ys.map(y => [y, y]), S.year, v => JXC.set({ year: v }), 'Year'); s.title = 'Year'; yearBox.append(s); } };
    const drawPick = () => { clear(pickBox); if (S.country) pickBox.append(h('span.pick', { title: 'Selected country: the cards follow it' }, JXC.cname(S.country), h('button', { type: 'button', title: 'Clear the selected country', 'aria-label': 'Clear the selected country ' + JXC.cname(S.country), onclick: () => JXC.set({ country: null }) }, '×'))); };
    const perf = JXC.seg(JXC.PERIODS.map(p => [p[0], p[1]]), S.perf, v => JXC.set({ perf: v }), 'Share price change over');
    perf.querySelectorAll('button').forEach(b => { const p = JXC.PERIODS.find(x => x[0] === b.dataset.v); if (p) b.title = 'Change over ' + p[2]; });
    groups = {
      trade: h('div.grp', h('span.lab', 'Trade in'), prod, flow, yearBox, pickBox),
      perf: h('div.grp', h('span.lab', 'Share returns over'), perf),
      pick: h('div.grp'),   // boards whose slicer tiles do the filtering keep only the picked-country capsule here
    };
    groups._pickBox = pickBox;
    drawYear(); drawPick();
    JXC.on((s, keys) => {
      if (keys.includes('commodity')) prod.value = s.commodity;
      if (keys.includes('commodity') || keys.includes('year')) drawYear();
      if (keys.includes('flow')) flow.setValue(s.flow);
      if (keys.includes('country')) drawPick();
      if (keys.includes('perf')) perf.setValue(s.perf);
    });
  }
  // Called by JXC.grid.open: title, description and the filters this workspace uses.
  JXC.onWorkspace = function (ws) {
    $('wsTitle').textContent = ws.name; $('wsDesc').textContent = ws.desc || ''; subnav(ws);
    document.title = ws.name + ' · Carat Capital Terminal';
    if (JXC.hashSet) JXC.hashSet('ws', ws.id);
    const el = clear($('filters')), list = (ws.filters || []).filter(k => groups[k]);
    (list.includes('trade') ? groups.trade : groups.pick).append(groups._pickBox);
    list.forEach((k, i) => { if (i && k !== 'pick') el.append(h('span.vsep', { 'aria-hidden': 'true' })); el.append(groups[k]); });
    el.classList.toggle('none', !list.some(k => k !== 'pick'));
    banner(ws);
    if (JXC.grid.gs) setTimeout(() => window.dispatchEvent(new Event('resize')), 0);
  };

  /* ---------- Overview welcome band: brand photograph under a veil, above the cards, can be hidden ---------- */
  function banner(ws) {
    const old = $('heroBand'); if (old) old.remove();
    return;   // the board has no banner: the name plate tile on the Overview carries the brand
    if (ws.id !== 'overview' || !document.documentElement.classList.contains('has-hand') || JXC.store.get('hideBand', false)) return;
    const band = h('section.hero-band#heroBand', { 'aria-label': 'Welcome' },
      h('div', h('h2', 'The jewellery and diamond industry, in one place'),
        h('p', 'Trade flows, prices, production, listed and private companies, and deals. Every figure names its source.')),
      h('button.ibtn.x-btn', { type: 'button', title: 'Hide this banner', 'aria-label': 'Hide this banner', onclick: () => { JXC.store.set('hideBand', true); band.remove(); window.dispatchEvent(new Event('resize')); JXC.toast('Banner hidden. Reset this layout to show it again.'); } }, JXC.icon('close')));
    $('stage').prepend(band);
  }
  const origReset = JXC.grid.reset;
  JXC.grid.reset = function () { JXC.store.del('hideBand'); origReset(); };

  /* ---------- clocks for the cities the stones pass through, folded away in the sidebar ---------- */
  const CITIES = [['New York', 'America/New_York'], ['Antwerp', 'Europe/Brussels'], ['Dubai', 'Asia/Dubai'], ['Mumbai', 'Asia/Kolkata'], ['Hong Kong', 'Asia/Hong_Kong']];
  function clocks() {
    const el = clear($('clocks'));
    $('clockSum').prepend(JXC.icon('clock'));
    const cells = CITIES.map(([n, tz]) => { const b = h('b'); el.append(h('div', h('span', n), b)); return [b, new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: tz })]; });
    const tick = () => { const now = new Date(); cells.forEach(([b, f]) => { b.textContent = f.format(now); }); };
    tick(); setInterval(tick, 15000);
  }

  /* ---------- how fresh the data is, in words, and a refresh button when the local server is there ---------- */
  let poll = null, refreshBtn = null;
  const setBtn = (busy) => { if (!refreshBtn) return; refreshBtn.disabled = busy; refreshBtn.lastChild.textContent = busy ? 'Refreshing…' : 'Refresh data'; };
  function watchRun() {
    clearInterval(poll); setBtn(true);
    poll = setInterval(async () => {
      try {
        const j = await (await fetch('/api/refresh', { cache: 'no-store' })).json();
        if (!j.running) { clearInterval(poll); if (j.ok === false) JXC.toast('The refresh ended with an error. The Sources workspace shows which feed failed.'); else JXC.toast('Data refreshed. Reloading…'); setTimeout(() => location.reload(), 900); }
      } catch (e) { clearInterval(poll); setBtn(false); }
    }, 2500);
  }
  async function askRefresh() {
    try {
      setBtn(true);
      const j = await (await fetch('/api/refresh', { method: 'POST', headers: { 'X-JXC': '1' } })).json();
      if (j.running) { watchRun(); JXC.toast('Collecting the latest data. This takes a minute or two.'); } else { setBtn(false); JXC.toast('The data was refreshed a moment ago. Try again in two minutes.'); }
    } catch (e) { setBtn(false); JXC.toast('The local server did not answer.'); }
  }
  function when(iso) {
    const d = new Date(iso); if (isNaN(d)) return '';
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate()), now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diff = Math.round((today - day) / 864e5);
    return (diff === 0 ? 'today' : diff === 1 ? 'yesterday' : fmt.day(iso)) + ', ' + fmt.time(iso);
  }
  /* ---------- "Known on": open an earlier data edition (js/editions.js undoes later revisions before the screens are built) ---------- */
  JXC.knownOn = () => (window.JXC_KNOWN_ON || {}).date || null;
  // A half-published set: say so at the top and how to reopen the last complete release.
  function mixedBanner() {
    const S = window.JXC_EDITION_STATE; if (!S || !S.mixed || !S.mixed.length) return;
    const bar = h('div.ko-banner.ko-bad', { role: 'alert' }, h('span', h('b', 'This edition did not finish publishing. '), S.mixed.length + ' data file' + (S.mixed.length > 1 ? 's come' : ' comes') + ' from a different publication (' + S.mixed.slice(0, 4).join(', ') + (S.mixed.length > 4 ? '…' : '') + '). Exports are not certified. To reopen the last complete release run: node collector/restore-edition.mjs --repair --yes'));
    const sg = $('stage'); if (sg) sg.prepend(bar);
  }
  // The clock the page uses for ages and due dates: the end of the chosen day under Known on, otherwise now.
  JXC.now = () => (window.JXC_KNOWN_ON && window.JXC_KNOWN_ON.cut) || Date.now();
  function knownOnControl(host) {
    const E = D.editions; if (!E || !E.editions) return;
    const days = [...new Set(E.editions.map(e => e.at.slice(0, 10)))].sort().reverse();
    const today = E.current.at.slice(0, 10), past = days.filter(d => d < today);
    const cur = JXC.knownOn();
    const go = v => { try { if (v) localStorage.setItem('jxc.knownOn', JSON.stringify(v)); else localStorage.removeItem('jxc.knownOn'); } catch (e) { /* ignore */ } location.hash = location.hash.replace(/[#&]?knownOn=[^&]*/, ''); location.reload(); };
    const sel = h('select.ko-sel', { 'aria-label': 'Known on: show the figures as they stood at the end of an earlier day', title: past.length ? 'Show researched figures, US prices and key trade lines as they stood at the end of an earlier day' : 'Earlier editions appear here after the next data runs: the store of record began on ' + fmt.day(E.first.slice(0, 10)), onchange: e => go(e.target.value || null) },
      h('option', { value: '' }, 'Today'),
      past.map(d => h('option', { value: d, selected: cur === d ? true : null }, fmt.day(d) + ', end of day')));
    if (!past.length) sel.disabled = true;
    // One date selector in the top bar, beside the search (the review's layout).
    const top = $('top'), help = $('helpBtn'); if (top && !top.querySelector('.ko')) top.insertBefore(h('label.ko', { title: sel.title }, h('span', 'Known on'), sel), help || null);
    // The current edition and source health, compactly, beside the date selector.
    if (top && !top.querySelector('.ed-chip')) { const F = JXC.feedHealth(), S = { length: F.total }, bad = F.attention, ES = window.JXC_EDITION_STATE || {};
      top.insertBefore(h('button.ed-chip' + (bad || (ES.mixed && ES.mixed.length) ? '.warn' : ''), { type: 'button', title: 'Edition ' + (E.current ? E.current.id : '') + (E.current && E.current.obsRun ? ' · observation run ' + E.current.obsRun : '') + ' · ' + F.line + ' · open Sources', onclick: () => JXC.grid.open('sources') },
        h('span', 'Edition ' + (E.current ? fmt.stamp(E.current.at) : '–')), h('span.muted', ' · ' + F.healthy.length + '/' + F.total + ' healthy')), help || null); }
    if (cur) {
      const K = window.JXC_KNOWN_ON;
      const bar = h('div.ko-banner', { role: 'status' },
        h('span', h('b', 'Known on ' + fmt.day(cur)), ': researched figures, US price series and the key trade lines as they stood at the end of that day' + (K.edition ? ' (edition ' + K.edition.replace('T', ' ') + ')' : '') + (K.early ? '. The store of record began on ' + fmt.day(E.first.slice(0, 10)) + ', so that is the earliest edition shown' : '') + (K.full ? '. Every data file is that day\u2019s saved edition: brief, filings, accounts, trade, research, sources and quotes. Certified as one edition.' : K.loaded && K.later && K.later.length ? '. Not certified: ' + K.later.join(', ') + ' still come from a later edition.' : '. No complete edition was saved for that day (they are kept for the past 14 days), so most data is today\u2019s. Not certified.')),
        h('button.btn.sm', { type: 'button', onclick: () => go(null) }, 'Back to today'));
      document.body.classList.add('known-on'); const sg = $('stage'); if (sg) sg.prepend(bar); else document.body.prepend(bar);
    }
  }
  if (!JXC.store.get('tape.on', false)) document.documentElement.classList.add('no-tape');
  function fresh() {
    const el = clear($('fresh')), st = D.status || {}, t = Date.parse(st.generatedAt || '');
    const age = (Date.now() - t) / 3600000, failed = (st.sources || []).filter(s => s.ok === false).length, partly = (st.sources || []).filter(s => s.ok !== false && s.state === 'partial').length;
    const level = !isFinite(t) || age > 72 ? 'bad' : (age > 30 || failed || partly) ? 'warn' : '';
    const word = !isFinite(t) ? 'No data yet' : age > 72 ? 'Out of date' : failed ? failed + (failed > 1 ? ' sources failed' : ' source failed') : partly ? partly + (partly > 1 ? ' sources partly failed' : ' source partly failed') : age > 30 ? 'Getting old' : 'Up to date';
    el.append(h('button.chip' + (level ? '.' + level : ''), { type: 'button', title: 'Data ' + word.toLowerCase() + '. Open the list of sources.', 'aria-label': word + (isFinite(t) ? ', updated ' + when(st.generatedAt) : '') + '. Open the sources.', onclick: () => { JXC.grid.open('sources'); sideOpen(false); } },
      h('span.dot'), h('span.cw', h('b', isFinite(t) ? 'Updated ' + when(st.generatedAt) : 'No data yet'), h('span', word))));
    knownOnControl(el); mixedBanner();
    if (JXC.isLocal) {
      refreshBtn = h('button.btn', { type: 'button', title: 'Collect the latest data now' }, JXC.icon('refresh'), h('span', 'Refresh data'));
      refreshBtn.addEventListener('click', askRefresh);
      el.append(refreshBtn);
      fetch('/api/refresh', { cache: 'no-store' }).then(r => r.json()).then(j => { if (j.running) watchRun(); }).catch(() => { refreshBtn.remove(); refreshBtn = null; });
    }
  }
  // If the page is left open, notice when the daily run has written new files.
  function watchNewData() {
    const base = (D.status || {}).generatedAt;
    setInterval(() => {
      if (document.hidden || $('newData')) return;
      const s = document.createElement('script'); s.src = 'data/status.js?ts=' + Date.now();
      s.onload = () => { s.remove(); const now = (JXC.data.status || {}).generatedAt; if (now && now !== base && !$('newData')) $('fresh').prepend(h('button.btn.primary#newData', { type: 'button', onclick: () => location.reload() }, JXC.icon('refresh'), h('span', 'New data: reload'))); };
      s.onerror = () => s.remove();
      document.head.append(s);
    }, 600000);
  }

  /* ---------- price strip: a still row of key prices (no scrolling motion) ---------- */
  function tape() {
    const el = clear($('tape')), M = D.markets; if (!M) return;
    const items = [...(M.metals || []), ...(M.benchmarks || []), ...(M.equities || []).filter(e => !e.stale && JXC.isNum(e.px)).sort((a, b) => (b.mcapUsd || 0) - (a.mcapUsd || 0)).slice(0, 12)];
    const run = h('div.run', { role: 'list' });
    for (const e of items) run.append(h('button.q', { type: 'button', role: 'listitem', title: e.n + ': open the price chart', onclick: () => JXC.go({ sym: e.s }) }, h('b', e.n), h('span.num', fmt.px(e.px)), JXC.delta(e.chg, 2)));
    el.append(h('span.lbl', 'Prices'), run);
  }

  function start() {
    const boot = $('boot'), msg = $('bootMsg');
    try {
      brand(); tabs(); toolbar(); filters(); clocks(); fresh(); tape();
      if (JXC.command) JXC.command.init();
      // A link can name the workspace to open, for example index.html#ws=markets
      // The first visit of the day opens on Home, where the morning screen is; later visits resume where the reader was.
      const today = new Date().toDateString(), newDay = JXC.store.get('lastDay', '') !== today; JXC.store.set('lastDay', today);
      const want = /[#&?]ws=([A-Za-z0-9_-]+)/.exec(location.hash + location.search);
      JXC.grid.open(want && JXC.workspaces.some(w => w.id === want[1]) ? want[1] : newDay ? 'overview' : S.ws);
      // A link can also open one company's page, for example index.html#co=IGI.NS
      const co = /[#&?]co=([^&#]+)/.exec(location.hash + location.search);
      if (co && JXC.co) setTimeout(() => JXC.co.open(decodeURIComponent(co[1])), 60);
    } catch (e) { console.error(e); msg.textContent = 'Something went wrong while opening: ' + (e && e.message || e); return; }
    let first = true; try { first = !sessionStorage.getItem('jxc.seen'); sessionStorage.setItem('jxc.seen', '1'); } catch (e) { /* ignore */ }
    if (/[#&?]noboot\b/.test(location.hash + location.search)) boot.remove(); // for screenshots and tests
    else if (JXC.intro) JXC.intro.ready({ first });   // the start screen plays its opening, then hands over (js/intro.js)
    else setTimeout(() => boot.classList.add('done'), first ? 1500 : 250);
    watchNewData();
  }

  // Optional brand photographs: each is used only once it has loaded, so a missing file changes nothing.
  const probe = (src, cls, fn) => { const i = new Image(); i.onload = () => { document.documentElement.classList.add(cls); if (fn) fn(); }; i.src = src; };
  probe('assets/editorial-garden.jpg', 'has-garden');
  probe('assets/editorial-hand.jpg', 'has-hand', () => { if (JXC.grid.ws) banner(JXC.grid.ws); });
  // The start screen is the lockup on Carat Black; the full opening shows assets/hero.jpg dimmed behind it on wide screens.
  // JXC.intro.play() replays the opening; JXC.intro.ready() is called by start() above.
  JXC.intro = window.JXC_INTRO || null;

  if (!D.markets && !D.trade) $('bootMsg').textContent = 'No data files yet. Run the collector once (node collector/collect.mjs), then reload.';
  else start();
})();
