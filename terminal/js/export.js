/* One way out for every export. A card's table, the Chart builder and My report all leave through here, so every file
   carries its evidence: what it shows, the data edition it was taken from, the view settings, the method, each source
   with its kind and check state, each row's own source link where the table has one, what was left out and why, and a
   citation. Figures whose publisher allows internal use only are left out of every file, and the file says so.
   Formats: CSV (exact values, lineage columns, evidence header), citation (text), PNG (16:9, with period, method and
   source on the picture), SVG (the same, as vector), HTML (one frozen page: chart, data, notes, sources) and print. */
(function () {
  'use strict';
  const { h, fmt } = JXC;
  const D = JXC.data || {};
  const RESTRICT = ((D.research || {}).restricted || []).map(x => ({ re: new RegExp(x.match, 'i'), name: x.name, why: x.why }));
  const restrictedIn = (...t) => { const s = t.flat().filter(Boolean).join(' '); return RESTRICT.find(x => x.re.test(s)) || null; };

  /* ---------- cells ---------- */
  const isObj = c => c && typeof c === 'object' && !c.nodeType;
  const cellVal = c => isObj(c) ? c.v : c;
  const cellText = (c, col) => c == null ? '' : isObj(c) ? (c.t != null ? String(c.t) : c.v == null ? '' : String(c.v)) : c.nodeType ? c.textContent : (col && col.f && typeof c === 'number' ? String(col.f(c)) : String(c));
  const cellLink = c => { const el = isObj(c) ? c.el : c && c.nodeType ? c : null; if (!el || !el.nodeType) return null; const a = el.tagName === 'A' ? el : el.querySelector && el.querySelector('a[href]'); return a && /^https?:/i.test(a.href) ? a.href : null; };
  const q = x => { const s = String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const slug = s => String(s || 'export').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'export';
  const KIND = { official: 'official', 'company-reported': 'company', 'analyst-estimate': 'estimate', 'press-report': 'press', market: 'market data', derived: 'calculated here' };
  const kindName = k => KIND[k] || k || 'kind not stated';

  /* ---------- the data edition: which data run the figures come from, and the "known on" date if an earlier one is open ---------- */
  function edition() {
    const E = D.editions, g = D.status && D.status.generatedAt;
    const cur = E && E.current ? E.current : g ? { id: g.slice(0, 16).replace('T', ' ') + ' UTC', at: g } : { id: 'unknown', at: null };
    const ko = JXC.knownOn ? JXC.knownOn() : null, K = window.JXC_KNOWN_ON, S = window.JXC_EDITION_STATE || {};
    // Certified only when the loaded set is one complete publication and, under Known on, the full saved day was loaded.
    const certified = !(S.mixed && S.mixed.length) && !(ko && !(K && K.full));
    const why = S.mixed && S.mixed.length ? 'mixed publication: ' + S.mixed.join(', ') : ko && K && K.later && K.later.length ? 'Known on ' + ko + ': withheld, ' + Object.entries(Object.entries(K.withheld || {}).reduce((g, [k, r]) => ((g[r] = g[r] || []).push(k), g), {})).map(([r, ks]) => ks.join(', ') + ' (' + r + ')').join('; ') : ko && !(K && K.full) ? 'Known on ' + ko + ' without a saved day: most data is today\u2019s' : null;
    // With an earlier day open, the edition is the one in force at the end of that day.
    if (ko && K && K.edition) { const e = (E.editions || []).find(x => x.id === K.edition); return { id: K.edition, at: e ? e.at : null, knownOn: ko, obsRun: e && e.obsRun, certified, why }; }
    return { id: cur.id, at: cur.at, knownOn: ko, obsRun: cur.obsRun || null, certified, why };
  }
  function viewSettings() {
    const ws = JXC.grid && JXC.grid.ws, st = JXC.state || {}, f = (ws && ws.filters) || [], out = [];
    if (f.includes('pick') || f.includes('trade')) {
      const c = JXC.com ? JXC.com(st.commodity) : null;
      if (st.commodity) out.push(['Product', (c ? c.short || c.name : '') + ' (HS ' + st.commodity + ')']);
      if (st.year) out.push(['Year', String(st.year)]);
      if (st.flow) out.push(['Direction', st.flow === 'M' ? 'imports' : 'exports']);
    }
    if (st.country && f.length) out.push(['Country', JXC.cname ? JXC.cname(st.country) : st.country]);
    if (f.includes('perf') && st.perf) out.push(['Share returns over', (JXC.perfName ? JXC.perfName(st.perf)[2] : st.perf)]);
    return out;
  }

  /* ---------- reading the evidence off a card ---------- */
  // Sources in screen order: a link starts a source, a kind tag or a check note right after it belongs to it.
  function sourcesIn(root, cap) {
    const out = [], seen = new Set(); if (!root) return out;
    let last = null;
    root.querySelectorAll('a[href], .tag, .br-ok, .muted').forEach(el => {
      if (el.tagName === 'A') { if (!/^https?:/i.test(el.href)) return; if (seen.has(el.href)) { last = null; return; } if (out.length >= (cap || 40)) return; seen.add(el.href); last = { name: el.textContent.trim() || el.hostname, url: el.href }; out.push(last); return; }
      if (!last) return;
      const k = [...el.classList].find(c => /^k-/.test(c));
      if (k && !last.kind) last.kind = { 'k-official': 'official', 'k-company': 'company-reported', 'k-estimate': 'analyst-estimate', 'k-press': /market/i.test(el.textContent) ? 'market' : 'press-report' }[k];
      else if (/re-checked|as the researcher read it|live feed/i.test(el.textContent) && !last.check) last.check = el.textContent.trim();
    });
    return out;
  }
  // Everything an export needs from a mounted card: title, screen, what it shows, notes, sources, table and chart.
  function fromCard(def, parts, t, ev) {
    ev = ev || {};
    const ws = JXC.grid && JXC.grid.ws;
    let sources = ev.sources || sourcesIn(parts.foot);
    if (!sources.length) sources = sourcesIn(parts.body, 30);
    const chartEl = parts.body && parts.body.querySelector('[_echarts_instance_]');
    const chart = chartEl && window.echarts ? window.echarts.getInstanceByDom(chartEl) : null;
    // The card's notes without the source links and tags (those are listed as sources), with spaces kept between parts.
    let notes = '';
    if (parts.foot) { const c = parts.foot.cloneNode(true); c.querySelectorAll('a, .tag, .br-ok, button').forEach(n => n.remove()); c.querySelectorAll('*').forEach(n => n.append(' ')); notes = c.textContent.replace(/\s+/g, ' ').replace(/\bSources?:\s*(?:(?:,|and|\.)\s*)*/gi, '').replace(/\s+([.,;])/g, '$1').trim(); }
    return { title: ev.title || def.title, screen: ws ? (ws.long || ws.name) : '', card: def.id, shows: ev.shows || (parts.sub ? parts.sub.textContent : ''), method: ev.method || notes, period: ev.period || '', sources, table: t, chart, notes: ev.notes || [] };
  }

  /* ---------- the one serializer ---------- */
  function prepare(m) {
    const ed = m.edition || edition(), t = m.table || { cols: [], rows: [] }, cols = t.cols || [], rows = t.rows || [], lin = t.lin || null;
    // Sharing rights: "restricted" never leaves; "held" (unknown or view-only terms) is left out of files for others, and
    // kept, with the page marked, only in an own-use copy (m.ownUse). See js/rights.js.
    const own = !!m.ownUse, RG = JXC.rights || null, holdOf = (url, name) => RG ? RG.holdOf({ url, name }) : null;
    const srcBlock = (m.sources || []).map(s => Object.assign({}, s, { restricted: restrictedIn(s.url, s.name) || (s.restricted ? { why: s.restricted, name: s.name } : null), held: holdOf(s.url, s.name) }));
    // Link columns: a column whose cells carry a link gets a second column with the address.
    const linkCols = cols.map((c, i) => rows.some(r => { const l = cellLink(r[i]); return l && l !== cellText(r[i], c); }) ? i : -1).filter(i => i >= 0);
    const left = new Map(), held = new Map(); const keep = [];
    const cardRestricted = srcBlock.find(s => s.restricted);
    let blocked = null;
    rows.forEach((r, i) => {
      const l = lin && lin[i];
      const hit = l ? (l.restricted ? { why: l.restricted, name: l.src } : restrictedIn(l.url, l.src)) : restrictedIn(linkCols.map(j => cellLink(r[j])), r.map((c, j) => cellText(c, cols[j])));
      if (hit) { const k = hit.why; left.set(k, { why: hit.why, name: hit.name, n: ((left.get(k) || {}).n || 0) + 1 }); return; }
      const hd = l ? holdOf(l.url, l.src) : (RG ? RG.holdOf(linkCols.map(j => ({ url: cellLink(r[j]) })).filter(x => x.url)) : null);
      if (hd) { held.set(hd.why, { why: hd.why, name: hd.name, n: ((held.get(hd.why) || {}).n || 0) + 1 }); if (!own) { left.set(hd.why, { why: hd.why, name: hd.name, n: ((left.get(hd.why) || {}).n || 0) + 1, hold: true }); return; } }
      keep.push(i);
    });
    // A card drawn from an internal-use source with no row-by-row lineage cannot be split safely: nothing leaves.
    if (cardRestricted && !lin) { blocked = cardRestricted.restricted.why; keep.length = 0; left.set(blocked, { why: blocked, name: cardRestricted.name, n: rows.length }); }
    // A card whose only source is held, with no row-by-row lineage, cannot be split: in a file for others nothing leaves.
    const cardHeld = srcBlock.length && !lin && srcBlock.every(x => x.held || x.restricted) ? srcBlock.find(x => x.held) : null;
    if (cardHeld && !blocked) { held.set(cardHeld.held.why, { why: cardHeld.held.why, name: cardHeld.held.name, n: rows.length }); if (!own) { blocked = cardHeld.held.why; keep.length = 0; left.set(blocked, { why: blocked, name: cardHeld.held.name, n: rows.length, hold: true }); } }
    const heldList = [...held.values(), ...srcBlock.filter(x => x.held && ![...held.values()].some(y => y.name === x.held.name)).map(x => ({ why: x.held.why, name: x.held.name, n: 0 }))];
    const leftOut = [...left.values()];
    const head = [
      ['Exported from', 'Carat Capital Terminal'], ['Title', m.title], m.screen ? ['Screen', m.screen] : null, m.shows ? ['Shows', m.shows] : null, m.period ? ['Period', m.period] : null,
      ['Data edition', ed.id + (ed.at ? ' (published ' + fmt.stamp(ed.at) + ')' : '') + (ed.obsRun ? '; observation run ' + ed.obsRun : '')], ['Edition status', ed.certified ? 'complete publication' : 'NOT CERTIFIED: ' + ed.why], ed.knownOn ? ['Known on', ed.knownOn + ': an earlier edition was open; values are as they stood that day'] : null,
      ...viewSettings().map(([k, v]) => ['Screen setting: ' + k, v]),
      m.method ? ['Method and notes', m.method] : null,
      ...srcBlock.map((s, i) => ['Source ' + (i + 1), [s.name, kindName(s.kind), s.check || '', s.url || ''].filter(Boolean).join(' | ')]),
      ...leftOut.map(x => ['Left out', x.n + (x.n === 1 ? ' row' : ' rows') + ': ' + x.why]),
      own && heldList.length ? ['Use', 'FOR THE OWNER\u2019S OWN USE. NOT FOR DISTRIBUTION: contains figures from ' + [...new Set(heldList.map(x => x.name))].join(', ') + ', whose sharing rights are not established or are limited to personal or internal use.'] : null,
      ...(RG ? Object.entries(RG.cleared()).filter(([k]) => srcBlock.some(x => x.url && RG.status(x.url, x.name).key === k) || (lin || []).some(l => l && l.url && RG.status(l.url, l.src).key === k)).map(([k, c]) => ['Sharing decision', k + ': recorded by the owner on ' + String(c.at).slice(0, 10) + ' (' + c.note + ')']) : []),
      ['Exported', new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC'],
    ].filter(Boolean);
    return { ed, cols, rows, lin, linkCols, keep, leftOut, head, srcBlock, blocked, picBlocked: leftOut.length ? leftOut[0].why : null, held: heldList, own };
  }
  function citation(m, P) {
    P = P || prepare(m); const ed = P.ed;
    const src = P.srcBlock.filter(s => !s.restricted).map(s => s.name + (s.kind ? ' (' + kindName(s.kind) + ')' : '') + (s.url ? ', ' + s.url : ''));
    return m.title + (m.shows ? '. ' + m.shows : '') + '. Carat Capital Terminal, data edition ' + ed.id + (ed.knownOn ? ', as known on ' + ed.knownOn : '') + '. ' +
      (src.length ? 'Sources: ' + src.join('; ') + '. ' : '') + 'Exported ' + new Date().toISOString().slice(0, 10) + '.';
  }
  // A lineage row's dates: carried on the row, or looked up from its observation ID (series@period).
  function linDates(l) {
    let d = l && l.dates; if (!d && l && l.oid && JXC.inspectDates) { const i = l.oid.lastIndexOf('@'); if (i > 0) d = JXC.inspectDates(l.oid.slice(0, i), l.oid.slice(i + 1)); }
    if (!d) return ['', '', ''];
    const f = x => x && x.d ? x.d + (x.since ? ' (held since the store began)' : '') : '';
    return [f(d.released), f(d.received), f(d.verified)];
  }
  function csv(m) {
    const P = prepare(m);
    const lines = P.head.map(([k, v]) => q('# ' + k) + ',' + q(v));
    lines.push(q('# Citation') + ',' + q(citation(m, P)), '');
    if (!P.keep.length) { lines.push(q(P.blocked ? 'No rows: ' + P.blocked : 'No rows.')); return '﻿' + lines.join('\r\n'); }
    const linHead = P.lin ? ['Source', 'Source link', 'Kind', 'Check', 'Series ID', 'Observation ID', 'Released', 'Received here', 'Last verified'] : [];
    lines.push([...P.cols.flatMap((c, i) => P.linkCols.includes(i) ? [c.t, c.t + ' (link)'] : [c.t]), ...linHead].map(q).join(','));
    for (const i of P.keep) {
      const r = P.rows[i], l = P.lin && P.lin[i];
      const cells = P.cols.flatMap((c, j) => { const v = cellVal(r[j]); const out = typeof v === 'number' ? v : cellText(r[j], c); return P.linkCols.includes(j) ? [out, cellLink(r[j]) || ''] : [out]; });
      if (P.lin) cells.push(l ? l.src || '' : '', l ? l.url || '' : '', l ? kindName(l.kind) : '', l ? (l.checked ? 're-checked ' + l.checked : l.live ? 'live feed' : 'as the researcher read it') : '', l ? l.sid || '' : '', l ? l.oid || '' : '', ...linDates(l));
      lines.push(cells.map(q).join(','));
    }
    return '﻿' + lines.join('\r\n');
  }

  /* ---------- pictures ---------- */
  const FONT = '"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
  function wrap(g, text, maxW, maxLines) {
    const words = String(text || '').split(/\s+/), lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur);
    if (maxLines && lines.length > maxLines) { const l = lines.slice(0, maxLines); l[maxLines - 1] = l[maxLines - 1].replace(/\s*\S*$/, '') + ' …'; return l; }
    return lines;
  }
  const shortSources = P => P.srcBlock.filter(s => !s.restricted).slice(0, 4).map(s => s.name + (s.kind ? ' (' + kindName(s.kind) + ')' : '')).join('; ') + (P.srcBlock.length > 4 ? '; and ' + (P.srcBlock.length - 4) + ' more' : '');
  const footLine = P => 'Carat Capital Terminal · data edition ' + P.ed.id + (P.ed.knownOn ? ' · known on ' + P.ed.knownOn : '') + ' · exported ' + fmt.day(new Date().toISOString().slice(0, 10));
  // The chart drawn again off screen at the size the picture needs, so it fills the frame instead of keeping the card's shape.
  function redraw(chart, w, hh, renderer) {
    const tmp = h('div', { style: { position: 'fixed', left: '-20000px', top: '0', width: w + 'px', height: hh + 'px' } }); document.body.append(tmp);
    try {
      const c2 = window.echarts.init(tmp, null, { renderer: renderer || 'canvas', width: w, height: hh });
      const opt = chart.getOption(); opt.animation = false; c2.setOption(opt);
      const url = renderer === 'svg' ? c2.getDataURL({ type: 'svg' }) : c2.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#0e0e11' });
      c2.dispose(); return url;
    } finally { tmp.remove(); }
  }
  // A 16:9 picture: headline, what it shows, the chart, then method, source and edition, so it stands on its own.
  function png(m, done) {
    const P = prepare(m);
    if (P.picBlocked) return fail(P.picBlocked);
    if (!m.chart) return fail('This card has no chart to save as a picture. Save the data instead.');
    const W = 1920, H = 1080, pad = 72, cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.width = W; cv.height = H; g.fillStyle = '#0e0e11'; g.fillRect(0, 0, W, H); g.textBaseline = 'top';
    let y = pad;
    g.font = '600 46px ' + FONT; g.fillStyle = '#F3F1EC'; wrap(g, m.title, W - pad * 2, 2).forEach(l => { g.fillText(l, pad, y); y += 56; });
    if (m.shows || m.period) { g.font = '28px ' + FONT; g.fillStyle = '#BCB8AF'; wrap(g, [m.shows, m.period].filter(Boolean).join(' · '), W - pad * 2, 2).forEach(l => { g.fillText(l, pad, y); y += 38; }); }
    y += 16;
    g.font = '24px ' + FONT;
    const meth = m.method ? wrap(g, 'Method: ' + m.method, W - pad * 2, 3) : [], src = wrap(g, 'Source: ' + (shortSources(P) || 'see the data file'), W - pad * 2, 2);
    const footH = (meth.length + src.length + 1) * 34 + 24, chartH = H - y - footH - pad;
    let url = null;
    try { url = redraw(m.chart, Math.round((W - pad * 2) / 2), Math.round(chartH / 2)); } catch (e) { try { url = m.chart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#0e0e11' }); } catch (e2) { return fail('The chart could not be drawn as a picture here.'); } }
    const img = new Image();
    img.onload = () => {
      const s = Math.min((W - pad * 2) / img.width, chartH / img.height), w = img.width * s, hh = img.height * s;
      g.drawImage(img, pad, y, w, hh); y += chartH + 24;
      g.font = '24px ' + FONT; g.fillStyle = '#BCB8AF'; meth.forEach(l => { g.fillText(l, pad, y); y += 34; });
      g.fillStyle = '#94918A'; src.forEach(l => { g.fillText(l, pad, y); y += 34; }); g.fillText(footLine(P), pad, y);
      cv.toBlob(b => { if (!b) return fail('The picture could not be made here.'); if (done) done(b, cv.toDataURL('image/png')); else save(slug(m.title) + '.png', b); }, 'image/png');
    };
    img.onerror = () => fail('The picture could not be made here.');
    img.src = url;
  }
  function svg(m) {
    const P = prepare(m);
    if (P.picBlocked) return fail(P.picBlocked);
    if (!m.chart || !window.echarts) return fail('This card has no chart to save as a vector drawing. Save the data instead.');
    const w = 1100, hh = 520;
    let inner = '';
    try { inner = decodeURIComponent(redraw(m.chart, w, hh, 'svg').replace(/^data:image\/svg\+xml;charset=UTF-8,/i, '')).replace(/^<\?xml[^>]*>/, ''); }
    catch (e) { return fail('The chart could not be drawn as a vector here.'); }
    const pad = 32, top = 96, W = w + pad * 2, foot = 92, H = top + hh + foot;
    const t = (x, y, s, size, col, wgt) => `<text x="${x}" y="${y}" font-family='IBM Plex Sans, Segoe UI, sans-serif' font-size="${size}" fill="${col}"${wgt ? ' font-weight="600"' : ''}>${esc(s)}</text>`;
    const out = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%" fill="#0e0e11"/>` +
      t(pad, 44, m.title, 24, '#F3F1EC', 1) + t(pad, 74, [m.shows, m.period].filter(Boolean).join(' · ').slice(0, 160), 14, '#BCB8AF') +
      `<g transform="translate(${pad},${top})">${inner.replace(/^<svg/, '<svg x="0" y="0"')}</g>` +
      t(pad, top + hh + 30, ('Source: ' + (shortSources(P) || 'see the data file')).slice(0, 220), 13, '#94918A') +
      t(pad, top + hh + 52, (m.method ? 'Method: ' + m.method : '').slice(0, 220), 13, '#94918A') + t(pad, top + hh + 74, footLine(P), 13, '#94918A') + '</svg>';
    save(slug(m.title) + '.svg', new Blob([out], { type: 'image/svg+xml' }));
  }
  // One frozen page: the chart as a picture, the data with exact values, notes, sources with their kinds and checks, what was left out, the citation.
  function html(m, cb) {
    const P = prepare(m);
    const build = img => {
      const tbl = P.keep.length ? '<table><thead><tr>' + P.cols.map(c => '<th>' + esc(c.t) + '</th>').join('') + (P.lin ? '<th>Source</th><th>Check</th>' : '') + '</tr></thead><tbody>' +
        P.keep.map(i => { const r = P.rows[i], l = P.lin && P.lin[i]; return '<tr>' + P.cols.map((c, j) => { const v = cellVal(r[j]), lk = cellLink(r[j]); const txt = typeof v === 'number' && c.f ? c.f(v) : cellText(r[j], c); return '<td' + (typeof v === 'number' ? ' class="n" title="' + esc(v) + '"' : '') + '>' + (lk ? '<a href="' + esc(lk) + '">' + esc(txt || 'source') + '</a>' : esc(txt)) + '</td>'; }).join('') +
          (P.lin ? '<td>' + (l && l.url ? '<a href="' + esc(l.url) + '">' + esc(l.src || 'source') + '</a>' : esc(l ? l.src : '')) + ' <span class="k">' + esc(l ? kindName(l.kind) : '') + '</span></td><td>' + esc(l ? (l.checked ? 're-checked ' + l.checked : l.live ? 'live feed' : 'as the researcher read it') : '') + (l ? (ds => ds.some(Boolean) ? '<div class="muted">' + esc(['released ' + (ds[0] || 'not stated'), 'received ' + (ds[1] || 'not recorded'), 'verified ' + (ds[2] || 'not since read')].join(' · ')) + '</div>' : '')(linDates(l)) : '') + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table>'
        : '<p class="muted">' + esc(P.blocked ? 'No rows: ' + P.blocked : 'No rows.') + '</p>';
      const meta = P.head.filter(([k]) => !/^Source \d|^Title$|^Exported from$/.test(k)).map(([k, v]) => '<tr><th>' + esc(k) + '</th><td>' + esc(v) + '</td></tr>').join('');
      const srcs = P.srcBlock.map(s => '<li>' + (s.url ? '<a href="' + esc(s.url) + '">' + esc(s.name) + '</a>' : esc(s.name)) + ' <span class="k">' + esc(kindName(s.kind)) + '</span>' + (s.check ? ' <span class="muted">' + esc(s.check) + '</span>' : '') + (s.restricted ? ' <b>Left out: internal use only</b>' : '') + '</li>').join('');
      return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>' + esc(m.title) + '</title><style>' +
        'body{margin:0;background:#f1efea;color:#16161a;font:15px/1.5 "IBM Plex Sans",system-ui,"Segoe UI",sans-serif}main{max-width:1100px;margin:32px auto;background:#fff;padding:40px 48px;box-shadow:0 8px 30px rgba(0,0,0,.08)}' +
        'h1{font-size:28px;line-height:1.2;margin:0 0 6px}p.sub{color:#3d3c42;margin:0 0 18px}img{max-width:100%;display:block;margin:12px 0 18px;border-radius:6px}h2{font-size:17px;margin:28px 0 8px}' +
        'table{border-collapse:collapse;width:100%;font-size:13px;font-variant-numeric:tabular-nums}th,td{border-bottom:1px solid #e8e6e0;padding:6px 8px;text-align:left;vertical-align:top}td.n{text-align:right}thead th{background:#f6f5f1}' +
        'table.meta th{width:200px;color:#5f5e66;font-weight:500;background:none}.k{font-size:12px;background:#eef3f8;border-radius:10px;padding:1px 7px;color:#2b4a6b}.muted{color:#5f5e66}a{color:#1d5fae}ul{padding-left:18px}.cite{background:#f6f5f1;padding:12px 14px;border-radius:6px;font-size:13px}' +
        '@media print{body{background:#fff}main{box-shadow:none;margin:0;max-width:none;padding:0}}</style></head><body><main>' +
        (P.own && P.held.length ? '<p style="border:2px solid #9b2c2c;color:#9b2c2c;padding:8px 12px;border-radius:6px;font-weight:600">For the owner\u2019s own use. Not for distribution: contains figures from ' + esc([...new Set(P.held.map(x => x.name))].join(', ')) + ' whose sharing rights are not established or are limited to personal or internal use.</p>' : '') +
        '<h1>' + esc(m.title) + '</h1>' + (m.shows || m.period ? '<p class="sub">' + esc([m.shows, m.period].filter(Boolean).join(' · ')) + '</p>' : '') +
        (img ? '<img alt="' + esc(m.title) + '" src="' + img + '">' : '') +
        '<h2>Data</h2>' + tbl + '<h2>About these figures</h2><table class="meta">' + meta + '</table>' + (srcs ? '<h2>Sources</h2><ul>' + srcs + '</ul>' : '') +
        '<h2>Citation</h2><p class="cite">' + esc(citation(m, P)) + '</p><p class="muted">This page is frozen: it keeps the figures as they stood in data edition ' + esc(P.ed.id) + ' and does not change when the data is revised.</p></main></body></html>';
    };
    if (m.chart && !P.picBlocked) png(m, (b, dataUrl) => cb(build(dataUrl))); else cb(build(null));
  }
  function printIt(m) {
    html(m, page => {
      const fr = h('iframe', { style: { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' }, 'aria-hidden': 'true' }); document.body.append(fr);
      const d = fr.contentWindow.document; d.open(); d.write(page); d.close();
      setTimeout(() => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { JXC.toast('The print window could not be opened here.'); } setTimeout(() => fr.remove(), 60000); }, 400);
    });
  }

  /* ---------- saving ---------- */
  function save(name, data, type) {
    try {
      const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'text/plain' });
      const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    } catch (e) { JXC.toast('The file could not be saved here.'); }
  }
  function fail(msg) { JXC.toast(msg); return false; }

  // The export buttons, for any place that can describe what it shows. getMeta is called at the moment of export.
  function buttons(getMeta, opts) {
    opts = opts || {};
    const run = fn => () => { let m = null; try { m = getMeta(); } catch (e) { console.error(e); } if (!m) return JXC.toast('Nothing to export yet.'); fn(m); };
    const b = (label, title, fn, cls) => h('button.btn.sm' + (cls || ''), { type: 'button', title, onclick: run(fn) }, label);
    const m0 = (() => { try { return getMeta(); } catch (e) { return null; } })();
    const P0 = m0 ? prepare(m0) : null;
    const hasChart = !!(m0 && m0.chart);
    const box = h('div.xp-bar',
      b('Data and sources (CSV)', 'Exact values, a source link on each row where there is one, and a header with the edition, view settings, method and sources', m => { const n = slug(m.title); save(n + '.csv', csv(m), 'text/csv'); }, '.primary'),
      b('Citation', 'A text file citing this export; the citation is also copied', m => { const c = citation(m); save(slug(m.title) + '-citation.txt', c + '\r\n', 'text/plain'); try { navigator.clipboard && navigator.clipboard.writeText(c); } catch (e) { /* ignore */ } JXC.toast('Citation saved and copied.'); }),
      hasChart || opts.chart ? b('Picture (PNG)', '16:9, with the period, method and source on the picture', m => png(m)) : null,
      hasChart || opts.chart ? b('Vector (SVG)', 'The same picture as a vector drawing', m => svg(m)) : null,
      b('One page (HTML)', 'A single frozen page with the chart, the data, the notes and the sources', m => html(m, page => save(slug(m.title) + '.html', page, 'text/html'))),
      b('Print', 'Print or save as PDF: the same frozen page', m => printIt(m)));
    if (P0 && P0.leftOut.length) box.append(h('div.xp-note', P0.leftOut.map(x => x.n + (x.n === 1 ? ' row' : ' rows') + ' left out of files for others: ' + x.why).join(' ')));
    if (P0 && P0.held && P0.held.length) box.append(h('div.xp-note',
      b('Own-use copy (CSV)', 'Every row, the file marked "for the owner\u2019s own use, not for distribution"', m => save(slug(m.title) + '-own-use.csv', csv(Object.assign({}, m, { ownUse: true })), 'text/csv')),
      b('Own-use page (HTML)', 'The full page, marked as not for distribution', m => html(Object.assign({}, m, { ownUse: true }), page => save(slug(m.title) + '-own-use.html', page, 'text/html'))),
      h('button.btn.sm', { type: 'button', onclick: () => JXC.grid && JXC.grid.open('rights') }, 'Review sharing rights')));
    return box;
  }

  JXC.exp = { prepare, csv, citation, png, svg, html, print: printIt, save, buttons, fromCard, edition, restrictedIn, slug, sourcesIn };
})();
