/* Command bar: one box to reach any company, country, product, gauge or panel. Keyboard shortcuts live here too. */
(function () {
  'use strict';
  const { h, clear } = JXC, D = JXC.data;
  // Cards keep their old three-letter codes in the search index (type "GP" or "EQS"), but the codes are never shown.
  let index = null, shown = [], sel = 0, input, listEl, box;

  function build() {
    const out = [];
    JXC.workspaces.forEach((w, i) => { const sec = JXC.sectionOf ? JXC.sectionOf(w.id) : null; out.push({ k: 'Screen', t: w.name, d: sec && sec.name !== w.name ? sec.name : (w.desc || 'screen'), key: (w.long || '') + ' ' + w.name + ' ' + (w.tab || '') + ' ' + (sec ? sec.name : '') + ' ' + w.id, w: 1e15 - i, run: () => JXC.grid.open(w.id) }); });
    Object.values(JXC.defs).forEach(p => out.push({ k: 'Card', t: p.title, d: 'card', key: p.code + ' ' + p.title + ' ' + (p.keys || ''), w: 1e14, run: () => JXC.grid.show(p.id) }));
    const M = D.markets || {};
    const cos = JXC.co ? JXC.co.all() : [];
    cos.forEach(c => out.push({ k: 'Company', t: c.name, d: [c.trackName, c.stageName, c.listed ? c.ticker : 'private'].filter(Boolean).join(' · '), key: c.names.join(' ') + ' ' + (c.ticker || '') + ' ' + c.what + ' ' + JXC.co.place(c) + ' ' + c.stageName + ' ' + c.trackName, w: (c.deep ? 1e12 : 1) * Math.max(1, c.size || 1), run: () => JXC.co.open(c) }));
    if (!cos.length) (M.equities || []).forEach(e => out.push({ k: 'Company', t: e.n, d: e.s + ' · ' + JXC.cname(e.c), key: e.n + ' ' + e.s + ' ' + (e.note || '') + ' ' + JXC.cname(e.c), w: e.mcapUsd || 1, run: () => JXC.go({ sym: e.s }) }));
    [...(M.metals || []), ...(M.benchmarks || []), ...(M.fxBoard || [])].forEach(e => out.push({ k: 'Price', t: e.n, d: e.pair || e.s, key: e.n + ' ' + e.s + ' ' + (e.pair || ''), w: 1e12, run: () => JXC.go({ sym: e.s }) }));
    ((D.trade || {}).commodities || []).forEach(c => out.push({ k: 'Product', t: c.label, d: c.hs, key: c.label + ' ' + c.short + ' ' + c.hs + ' ' + c.code, w: 1e13, run: () => { JXC.set({ commodity: c.code }); JXC.grid.show('tradeRank', 'trade'); } }));
    const tot = ((D.trade || {}).totals || {})['7113'] || {};
    const yr = Object.keys(tot).sort().pop(); const size = {};
    if (yr) for (const f of ['X', 'M']) for (const [iso, v] of ((tot[yr][f] || {}).top || [])) size[iso] = (size[iso] || 0) + v;
    for (const [iso, c] of Object.entries((D.geo || {}).countries || {})) out.push({ k: 'Country', t: c.n, d: (c.hub ? c.hub + ' · ' : '') + iso, key: c.n + ' ' + iso + ' ' + (c.hub || ''), w: size[iso] || 1, run: () => JXC.go({ iso }) });
    for (const [key, s] of Object.entries((D.macro || {}).series || {})) out.push({ k: 'Gauge', t: s.title, d: s.src, key: s.title + ' ' + key, w: 1e11, run: () => JXC.go({ panel: 'macro', series: key }) });
    if (!cos.length) for (const c of ((D.research || {}).companies || [])) if (!c.sym) out.push({ k: 'Private', t: c.name, d: [c.city, c.iso].filter(Boolean).join(', '), key: c.name + ' ' + (c.what || ''), w: c.revUsd || 1, run: () => { JXC.set({ pvt: c.id }); JXC.grid.show('private'); } });
    // Plain questions with fixed, local meanings (no model, no network): each goes straight to its evidence.
    const ctD = (((D.trade || {}).months || []).slice(-1)[0]) || '', cen = (D.census || {}).months ? D.census.months.slice(-1)[0] : '', rapi = JXC.series && JXC.series.get('rapi-100-monthly-change'), rD = rapi ? rapi.points[rapi.points.length - 1][0] : '';
    const A = (t, d, key, run) => out.push({ k: 'Answer', t, d, key, w: 1e16, run });
    A('India polished exports', 'Trade › Country trade · India · customs to ' + ctD, 'india polished exports india exports polished india', () => { JXC.mkSet && JXC.mkSet({ iso: 'IND', track: 'nat' }); JXC.grid.open('corridor'); });
    A('India rough imports against polished exports', 'Trade › Country trade · India · growth gap · customs to ' + ctD, 'india rough imports gap inventory india stock', () => { JXC.mkSet && JXC.mkSet({ iso: 'IND', track: 'nat' }); JXC.grid.open('corridor'); });
    A('Natural polished asking prices by size', 'Markets › Diamond prices · RAPI to ' + rD, 'diamond prices rapi asking prices polished prices sizes 1 carat', () => JXC.grid.open('dprices'));
    A('Lab-grown share against natural', 'Markets › Natural against lab-grown · US customs to ' + cen, 'lab-grown share natural vs lab natural against lab switching substitution', () => JXC.grid.open('natlab'));
    A('My open supplier questions', 'Workspace › My stones and quotes (private)', 'my open supplier questions supplier questions follow up', () => JXC.grid.open('ledger'));
    A('Check a supplier quote', 'Workspace › My stones and quotes (private)', 'check quote supplier discount compare quotes my quotes', () => JXC.grid.open('ledger'));
    A('My saved notes and decisions', 'Workspace › Library', 'my saved notes decisions reviews due library my reports', () => JXC.grid.open('library'));
    A('Prepare a supplier brief', 'Workspace › Reports', 'supplier brief call brief prepare', () => JXC.report.open('supplier', {}));
    A('Which past days can I reopen?', 'Data › Editions and storage', 'editions known on history past days archive backup', () => JXC.grid.open('editionsData'));
    A('Trace the pipeline from rough to retail', 'Trade › Country trade · the pipeline, link by link', 'pipeline trace rough to retail chain supply processing', () => { JXC.grid.open('corridor'); setTimeout(() => { const el = [...document.querySelectorAll('.grid-stack-item')].find(x => x.gridstackNode && x.gridstackNode.id === 'pipeTrace'); if (el) el.scrollIntoView({ block: 'start' }); }, 400); });
    A('Weekly questions', 'Data › Weekly questions', 'weekly questions what can the terminal answer', () => JXC.grid.open('weekly'));
    // Saved reports, by title, subject or ID.
    if (JXC.docs) for (const d of JXC.docs.all()) out.push({ k: 'Saved', t: d.title, d: (JXC.docs.TYPES[d.type] || d.type) + ' · ' + (d.subject || '') + ' · ' + d.versions.length + ' version(s) · ' + (JXC.docs.STATUS[d.status] || d.status), key: d.title + ' ' + (d.subject || '') + ' ' + d.id + ' saved report note brief', w: 1e15, run: () => JXC.docs.open(d.id, null, 'latest') });
    out.forEach(it => { it.key = it.key.toLowerCase(); it.tl = it.t.toLowerCase(); it.kl = it.k.toLowerCase(); });
    return out;
  }

  // "<company> charges / margin / peers / note / exposure / covenant": straight to that part of Issuer and peers.
  const TOPIC = { charges: 'the two-year bridge of reported and company-adjusted operating income', margin: 'earnings quality', peers: 'peers', note: 'the investment note', exposure: 'documented exposure', covenant: 'the covenant check', earnings: 'earnings quality', inventory: 'earnings quality' };
  function issuerQuery(q) {
    const m = /^(.+?)\s+(charges|margin|peers|note|exposure|covenant|earnings|inventory)$/.exec(q); if (!m) return null;
    const f = (D.fundamentals || {}).companies || {}, eqs = ((D.markets || {}).equities || []).filter(e => f[e.s]);
    const n = m[1].trim(), e = eqs.find(x => x.s.toLowerCase() === n) || eqs.find(x => x.n.toLowerCase().startsWith(n)) || eqs.find(x => x.n.toLowerCase().includes(n)); if (!e) return null;
    const card = { charges: 'isRecon', margin: 'isTop', earnings: 'isTop', inventory: 'isTop', peers: 'isPeers', exposure: 'isExp', covenant: 'isCov' }[m[2]];
    return { k: 'Answer', t: e.n + ': ' + TOPIC[m[2]], d: 'Companies › Issuer and peers · ' + e.s + ' · price ' + (e.ts ? new Date(e.ts * 1000).toISOString().slice(0, 10) : '–'), tl: '', kl: 'answer', key: '', w: 1e17, run: () => { JXC.set({ symbol: e.s }); if (m[2] === 'note') JXC.report.open('note', { id: e.s, sel: JXC.issuer && JXC.issuer.selectionNow ? JXC.issuer.selectionNow(e.s) : undefined }); else { JXC.grid.open('issuer'); setTimeout(() => { const el = [...document.querySelectorAll('.grid-stack-item')].find(x => x.gridstackNode && x.gridstackNode.id === card); if (el) el.scrollIntoView({ block: 'start' }); }, 400); } } };
  }
  function search(q) {
    q = q.trim().toLowerCase();
    const iq = q ? issuerQuery(q) : null;
    if (!q) return index.filter(it => it.k === 'Screen');
    const words = q.split(/\s+/);
    const res = [];
    for (const it of index) {
      let s = 0;
      if (it.tl === q || it.kl === q) s = 100;
      else if (it.tl.startsWith(q)) s = 70;
      else if (it.tl.split(/[\s,(]+/).some(w => w.startsWith(words[0])) && words.every(w => it.key.includes(w))) s = 50;
      else if (words.every(w => it.key.includes(w))) s = 25;
      if (s) res.push([s + Math.min(9.9, Math.log10(Math.max(1, it.w)) / 1.6), it]);
    }
    const top = res.sort((a, b) => b[0] - a[0]).slice(0, 13).map(x => x[1]);
    if (iq) top.unshift(iq);
    // Always offer the full evidence search for the words typed: runs, figures, brands, deals, sources and corrections.
    if (JXC.evidenceSearch) top.push({ k: 'Evidence', t: 'Search all evidence for \u201c' + q + '\u201d', run: () => JXC.evidenceSearch(q) });
    return top;
  }

  function draw() {
    clear(listEl);
    if (!shown.length) listEl.append(h('div.none', 'Nothing matches. Try a company, a country, a product or a card name.'));
    else if (!input.value.trim()) listEl.append(h('div.hdr', 'Go to a screen'));
    shown.forEach((it, i) => listEl.append(h('div.it', { role: 'option', id: 'cmd-it-' + i, 'aria-selected': String(i === sel), onmousedown: e => { e.preventDefault(); pick(i); } }, h('span.k', it.k), h('span.t', it.t), h('span.d', it.d || ''))));
    listEl.classList.remove('hide'); input.setAttribute('aria-expanded', 'true'); input.setAttribute('aria-activedescendant', shown.length ? 'cmd-it-' + sel : '');
    const cur = listEl.querySelector('[aria-selected="true"]'); if (cur) cur.scrollIntoView({ block: 'nearest' });
  }
  function close() { listEl.classList.add('hide'); input.setAttribute('aria-expanded', 'false'); box.classList.remove('open'); }
  function pick(i) { const it = shown[i]; if (!it) return; input.value = ''; close(); input.blur(); try { it.run(); } catch (e) { console.error(e); } }
  function update() { if (!index) index = build(); shown = search(input.value); sel = 0; draw(); }

  function init() {
    input = document.getElementById('cmd'); listEl = document.getElementById('cmdList'); box = document.getElementById('cmdBox');
    const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    document.getElementById('cmdGlyph').append(JXC.icon('search'));
    document.getElementById('cmdKey').append(h('kbd', mac ? '⌘' : 'Ctrl'), h('kbd', 'K'));
    input.title = 'Search (press / or ' + (mac ? '⌘K' : 'Ctrl+K') + ')';
    input.addEventListener('focus', () => { box.classList.add('open'); update(); });
    input.addEventListener('input', update);
    input.addEventListener('blur', () => setTimeout(close, 120));
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(shown.length - 1, sel + 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); draw(); }
      else if (e.key === 'Enter') { e.preventDefault(); pick(sel); }
      else if (e.key === 'Escape') { input.value = ''; close(); input.blur(); }
    });
    document.addEventListener('keydown', e => {
      const typing = /^(INPUT|SELECT|TEXTAREA)$/.test((e.target.tagName || '')) || e.target.isContentEditable;
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); input.focus(); input.select(); return; }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') { e.preventDefault(); input.focus(); }
      else if (/^[0-9]$/.test(e.key) && JXC.sections && JXC.sections[(+e.key || 10) - 1]) { JXC.unmax(); JXC.openSection(JXC.sections[(+e.key || 10) - 1].id); }
      else if (e.key === 'Escape') { JXC.closeMenus(); JXC.unmax(); }
    });
  }
  JXC.command = { init, rebuild: () => { index = null; } };
  if (JXC.on) JXC.on((st, keys) => { if (keys && (keys.includes('docs') || keys.includes('ledger'))) index = null; });
})();
