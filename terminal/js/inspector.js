/* Number inspector: can this number be cited, and can an earlier decision be reconstructed? A drawer on the right for
   one reading: the figure in words, the exact value and unit, subject and place, period, kind of source, whether it was
   re-checked, the page it was read from and where on it; every edition in which it changed; then every reading of the
   run with its own link, gaps named, and actions to copy a citation, export the rows or follow the run.
   Open it with JXC.inspect(seriesId, period) or JXC.inspect('fig:' + recordId). Clicking a point on a run's chart does. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, store } = JXC;
  const D = JXC.data || {}, E = D.editions || null, RECS = (D.research && D.research.records) || [];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const plab = p => { const s = String(p || ''); let m; if ((m = /^(\d{4})-(\d{2})$/.exec(s))) return MON[+m[2] - 1] + ' ' + m[1]; if ((m = /^(\d{4})-Q([1-4])$/.exec(s))) return 'Q' + m[2] + ' ' + m[1]; return s; };
  const exact = v => isNum(v) ? (Math.abs(v) >= 1e15 ? String(v) : v.toLocaleString('en-US', { maximumFractionDigits: 10 })) : '–';
  const show = (v, unit) => { try { return JXC.co && JXC.co.figValue ? JXC.co.figValue({ value: v, unit }) : fmt.n(v, 2) + ' ' + (unit || ''); } catch (e) { return exact(v); } };
  const KIND = { official: 'Official statistics', 'company-reported': 'Company report', 'analyst-estimate': 'Estimate', 'press-report': 'Press report' };
  const follows = () => store.get('follow', []);
  const toggleFollow = id => { const f = follows(), i = f.indexOf(id); if (i >= 0) f.splice(i, 1); else f.push(id); store.set('follow', f); JXC.set({ follows: f.join(',') }); return i < 0; };

  // The periods a run should have between its first and last reading, so a gap can be named rather than skipped over.
  function expected(points, freq) {
    const ks = points.map(p => String(p[0])); if (ks.length < 2) return ks;
    const first = ks[0], last = ks[ks.length - 1], out = [];
    let m;
    if ((m = /^(\d{4})-(\d{2})$/.exec(first)) && /^\d{4}-\d{2}$/.test(last)) { let t = +m[1] * 12 + +m[2] - 1; const end = +last.slice(0, 4) * 12 + +last.slice(5) - 1; while (t <= end && out.length < 600) { out.push(Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0')); t++; } }
    else if ((m = /^(\d{4})-Q([1-4])$/.exec(first)) && /^\d{4}-Q[1-4]$/.test(last)) { let t = +m[1] * 4 + +m[2] - 1; const end = +last.slice(0, 4) * 4 + +last.slice(6) - 1; while (t <= end && out.length < 400) { out.push(Math.floor(t / 4) + '-Q' + (t % 4 + 1)); t++; } }
    else if (/^\d{4}$/.test(first) && /^\d{4}$/.test(last)) for (let y = +first; y <= +last && out.length < 200; y++) out.push(String(y));
    else return ks;
    return out;
  }
  // What the store of record logged for this run (and this period), oldest first.
  const revisionsOf = (id, period) => (E && E.revisions ? E.revisions : []).filter(r => r[2] === id && (period == null || r[3] === String(period)));

  let drawer = null, lastFocus = null;
  function close() { if (!drawer) return; drawer.remove(); drawer = null; document.removeEventListener('keydown', onKey, true); if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); }
  function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }

  function resolve(id, period) {
    if (String(id).startsWith('fig:')) {
      const r = RECS.find(x => x.id === String(id).slice(4)); if (!r) return null;
      const same = RECS.filter(x => x.sec === r.sec && x.metric === r.metric && (x.entity || '') === (r.entity || '') && x.unit === r.unit && isNum(x.value));
      return { id: 'rec:' + r.id, sid: 'fig:' + r.id, title: r.metric, entity: r.entity || (r.iso && JXC.cname ? JXC.cname(r.iso) : ''), unit: r.unit, kind: r.kind, checked: r.checked || null, restricted: r.restricted || null, note: r.note || '', where: r.where || '', released: r.sdate || null, src: r.src, period: r.period, value: r.value,
        url: r.url, freq: null, points: same.map(x => [String(x.period), x.value, x.url]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))), revKey: 'rec:' + r.id };
    }
    const s = JXC.series && JXC.series.get(id); if (!s) return null;
    const p = period != null ? String(period) : s.points[s.points.length - 1][0];
    const pt = s.points.find(x => String(x[0]) === p);
    const rec = String(s.id).startsWith('rec:') ? RECS.find(r => [r.sec, r.metric, r.entity || '', r.iso || '', r.unit].join('|') === String(s.id).slice(4).split('|').slice(0, 5).join('|') && String(r.period) === p) : null;
    return { id: s.id, sid: s.id, title: s.title, entity: s.entity && s.entity !== s.title ? s.entity : (s.iso && JXC.cname ? JXC.cname(s.iso) : ''), unit: s.unit, kind: s.kind, checked: s.checked || (rec && rec.checked) || null, restricted: s.restricted || null, note: s.note || '', where: rec ? rec.where || '' : '', released: rec ? rec.sdate || null : null,
      src: s.src, period: p, value: pt ? pt[1] : null, url: JXC.series.srcFor(s, p), freq: s.freq, points: s.points.map(x => [String(x[0]), x[1], JXC.series.srcFor(s, x[0])]), revKey: rec ? 'rec:' + rec.id : s.id };
  }

  /* ---------- any reference: customs lines, US price points, market quotes, calculations, missing evidence ----------
     Runs and figures open the full inspector below; everything else opens this compact one. Nothing is substituted:
     a reading that is not on file says so, and the nearest periods are offered as buttons the reader chooses. */
  function shell(kicker, title) {
    close(); lastFocus = document.activeElement;
    const body = h('div.insp-b');
    drawer = h('aside.insp', { role: 'dialog', 'aria-modal': 'false', 'aria-label': kicker + ': ' + title },
      h('header.insp-h', h('div', h('div.insp-k', kicker), h('h2', title)), h('button.ibtn', { type: 'button', 'aria-label': 'Close the inspector', title: 'Close (Esc)', onclick: close }, JXC.icon ? JXC.icon('close') : '×')), body);
    document.body.append(drawer); document.addEventListener('keydown', onKey, true);
    setTimeout(() => { const b = drawer && drawer.querySelector('header .ibtn'); if (b) b.focus({ preventScroll: true }); }, 0);
    return body;
  }
  const shownV = x => x.ok ? (x.unit === 'percent' ? fmt.pct(x.value, 2) : x.unit === 'percent share' ? fmt.n(x.value, 2) + '%' : show(x.value, x.unit)) : 'not on file';
  function nearestBtns(x, onPick) {
    const n = x.nearest || {}; const out = [];
    if (n.before) out.push(h('button.btn.sm', { type: 'button', onclick: () => onPick(n.before) }, 'Open the nearest earlier reading, ' + plab(n.before)));
    if (n.after) out.push(h('button.btn.sm', { type: 'button', onclick: () => onPick(n.after) }, 'Open the nearest later reading, ' + plab(n.after)));
    return out.length ? h('div.insp-acts', h('p.muted', 'Your choice: the evidence asked for is not on file, and another period is never used without asking.'), ...out) : null;
  }
  // The five dates of a figure, kept apart: period, publisher release, receipt here, last verification, local publication.
  const dd = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? +m[3] + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m[2] - 1] + ' ' + m[1] : null; };
  function datesBlock(d) {
    if (!d) return null;
    const row = (k, v, how) => [h('dt', k), h('dd', v || h('span.muted', 'not recorded'), how ? h('div.muted.insp-how', how) : null)];
    return h('section.insp-sec.insp-dates', h('h3', 'Dates'), h('dl.insp-dl',
      row('Period', d.period ? plab(d.period) : null, 'what the figure describes'),
      row('Released', d.released ? dd(d.released.d) : null, d.released ? d.released.how : 'the source states no release date'),
      row('Received here', d.received ? dd(d.received.d) : null, d.received ? d.received.how : null),
      row('Last verified', d.verified ? dd(d.verified.d) : null, d.verified ? d.verified.how : null),
      row('Published here', d.published && d.published.id ? fmt.stamp ? fmt.stamp(d.published.id) : d.published.id : null, d.published ? d.published.how : null)));
  }
  const refOf = (id, period, field) => { id = String(id); if (id.startsWith('fig:')) return { k: 'record', id: id.slice(4), field: field || undefined }; if (id.startsWith('rec:')) return { k: 'record', id: id.slice(4) };
    if (id.startsWith('macro:')) return { k: 'macro', id: id.slice(6), p: period }; if (id.startsWith('trade:')) { const [, cmd, flow, iso] = id.split(':'); return { k: 'customs', src: 'comtrade', cmd, flow, iso, p: period }; }
    return { k: 'series', id, p: period }; };
  JXC.inspectDates = (id, period, field) => { try { return JXC.ev.resolve(refOf(id, period, field)).dates; } catch (e) { return null; } };
  function inspectRef(ref) {
    if (!ref) return;
    if (ref.k === 'series' && JXC.series && JXC.series.get(ref.id)) return JXC.inspect(ref.id, ref.p);
    if (ref.k === 'record') return JXC.inspect('fig:' + ref.id, null, ref.field);
    const x = JXC.ev.resolve(ref);
    const body = shell(x.kind === 'derived' ? 'Calculated here' : 'Number inspector', x.label || 'Evidence');
    body.append(h('section.insp-top',
      h('div.insp-v', h('b', shownV(x)), h('span', x.period ? plab(x.period) : '')),
      x.missing ? h('p.insp-warn', x.why || 'Not on file.') : null,
      h('dl.insp-dl',
        x.ok ? [h('dt', 'Exact value'), h('dd', exact(x.value) + (x.unit ? ' ' + x.unit : ''))] : null,
        x.basis ? [h('dt', 'Basis'), h('dd', x.basis)] : null,
        x.publisher ? [h('dt', 'Publisher'), h('dd', x.url ? JXC.srcLink(x.publisher, x.url) : x.publisher)] : null,
        x.kind ? [h('dt', 'Kind'), h('dd', x.kind === 'derived' ? 'Carat Capital calculation' : x.kind === 'market' ? 'Market data' : JXC.kindTag(x.kind))] : null,
        x.check ? [h('dt', 'Verification'), h('dd', x.check)] : null,
        [h('dt', 'Reference'), h('dd', h('code', x.key))],
        x.edition ? [h('dt', 'Edition'), h('dd', x.edition)] : null),
      x.approx ? h('p.insp-note', 'Approximate: ' + x.approx + '.') : null,
      x.restricted ? h('p.insp-warn', x.restricted) : null));
    body.append(datesBlock(x.dates) || h('span'));
    if (x.kind === 'derived') body.append(h('section.insp-sec', h('h3', 'Formula and inputs'), h('p', h('code', x.formula)),
      h('table.t.insp-t', h('thead', h('tr', h('th.l', 'Input'), h('th', 'Period'), h('th', 'Value'))), h('tbody', x.inputs.map(i => h('tr', { onclick: () => inspectRef(i.ref) }, h('td.l', i.label || i.key), h('td.num', i.period ? plab(i.period) : '–'), h('td.num', shownV(i))))))));
    if (x.missing) { const nb = nearestBtns(x, p => inspectRef(Object.assign({}, ref, { p }))); if (nb) body.append(nb); }
    body.append(h('section.insp-acts',
      h('button.btn.sm.primary', { type: 'button', onclick: () => { const hd = JXC.rights && JXC.rights.holdOf({ url: x.url, name: x.url ? null : x.publisher, purpose: 'page' }), c = hd ? JXC.ev.cite(Object.assign({}, x, { ok: false })).replace(' | not on file |', ' | value left out: ' + hd.why + ' |') : JXC.ev.cite(x); try { navigator.clipboard.writeText(c); JXC.toast(hd ? 'Citation copied without the value: ' + hd.why + '.' : 'Citation copied.'); } catch (e) { JXC.toast(c); } } }, 'Copy citation'),
      JXC.thesis && x.ok ? h('button.btn.sm', { type: 'button', onclick: () => JXC.thesis.citeRef(ref) }, 'Save to a thesis') : null));
  }
  // A claim with several parts: a short list, each opening its own observation.
  JXC.inspectParts = function (parts, title) {
    const body = shell('The parts of this claim', title || 'Evidence');
    body.append(h('section.insp-sec', h('p.muted', 'Each part is a separate observation. Open one to see its source, period and editions.'),
      h('table.t.insp-t', h('tbody', parts.map(r => { const x = JXC.ev.resolve(r); return h('tr', { onclick: () => inspectRef(r) }, h('td.l', x.label || x.key, x.subject ? h('div.br-d', x.subject) : null), h('td.num', x.period ? plab(x.period) : ''), h('td.num', shownV(x))); })))));
  };
  JXC.inspectRef = inspectRef;

  JXC.inspect = function (id, period, field) {
    if (id && typeof id === 'object') return inspectRef(id);
    const x = resolve(id, period);
    if (!x) { JXC.toast('This reading is not in the research ledger, so it has no inspector.'); return; }
    close(); lastFocus = document.activeElement;
    const body = h('div.insp-b');
    drawer = h('aside.insp', { role: 'dialog', 'aria-modal': 'false', 'aria-label': 'Number inspector: ' + x.title },
      h('header.insp-h', h('div', h('div.insp-k', 'Number inspector'), h('h2', x.title)), h('button.ibtn', { type: 'button', 'aria-label': 'Close the inspector', title: 'Close (Esc)', onclick: close }, JXC.icon ? JXC.icon('close') : '×')), body);
    document.body.append(drawer); document.addEventListener('keydown', onKey, true);
    const fol = follows().includes(x.sid);

    // A requested period that is not on file is said plainly; the nearest periods are offered, never substituted.
    if (period != null && x.value == null && !String(id).startsWith('fig:')) {
      const ks = x.points.map(p => p[0]).sort(), before = ks.filter(k => k < String(period)).pop(), after = ks.find(k => k > String(period));
      body.append(h('p.insp-warn', plab(period) + ' is not on file for this run.'), nearestBtns({ nearest: { before, after } }, p => JXC.inspect(id, p)) || h('span'));
    }
    if (field === 'yoy') body.append(h('p.insp-note', 'Opened for the change on a year earlier that the publisher printed beside this figure.'));
    // Top: the number and where it comes from.
    const check = x.checked ? h('span.br-ok', '✓ re-checked against the source on ' + fmt.day(x.checked)) : h('span.muted', 'As the researcher read it; not yet re-checked');
    body.append(h('section.insp-top',
      h('div.insp-v', h('b', isNum(x.value) ? show(x.value, x.unit) : '–'), h('span', plab(x.period))),
      h('dl.insp-dl',
        h('dt', 'Exact value'), h('dd', exact(x.value) + (x.unit ? ' ' + x.unit : '')),
        x.entity ? [h('dt', 'Subject or place'), h('dd', x.entity)] : null,
        h('dt', 'Period'), h('dd', plab(x.period) + (x.freq ? ' (' + ({ year: 'yearly', month: 'monthly', quarter: 'quarterly', half: 'half-yearly' }[x.freq] || x.freq) + ' run)' : '')),
        h('dt', 'Kind'), h('dd', JXC.kindTag(x.kind), ' ', KIND[x.kind] || ''),
        h('dt', 'Verification'), h('dd', check),
        h('dt', 'Read from'), h('dd', x.url ? JXC.srcLink(x.src || 'source', x.url) : (x.src || '–'), x.released ? h('span.muted', ' · published ' + fmt.day(x.released)) : null),
        x.where ? [h('dt', 'Where on the source'), h('dd', x.where)] : null),
      x.restricted ? h('p.insp-warn', x.restricted) : null,
      x.note ? h('p.insp-note', x.note) : null));
    body.append(datesBlock(JXC.inspectDates(id, x.period, field)) || h('span'));

    // Middle: every edition in which this reading changed.
    const revs = revisionsOf(x.revKey, x.period), allRevs = revisionsOf(x.revKey);
    const word = { new: 'first appeared', changed: 'changed', removed: 'removed', added: 'run added', 'run-removed': 'run removed' };
    body.append(h('section.insp-sec', h('h3', 'Editions'),
      revs.length ? h('table.t.insp-t', h('thead', h('tr', h('th.l', 'Edition'), h('th.l', 'What happened'), h('th', 'Before'), h('th', 'After'))),
        h('tbody', revs.map(r => h('tr', h('td.l', String(r[0]).replace('T', ' ')), h('td.l', word[r[4]] || r[4]), h('td.num', isNum(r[5]) ? exact(r[5]) : '–'), h('td.num', isNum(r[6]) ? exact(r[6]) : '–')))))
        : h('p.muted', E ? 'No revision to this reading since the store of record began on ' + fmt.day(String(E.first).slice(0, 10)) + ': it has stood unchanged in every edition since.' + (allRevs.length ? ' Other readings of this run changed ' + allRevs.length + (allRevs.length === 1 ? ' time.' : ' times.') : '') : 'The store of record has not run yet.')));

    // Bottom: every reading of the run, gaps named.
    const have = new Map(x.points.map(p => [p[0], p])), want = expected(x.points, x.freq), revSet = new Set(allRevs.map(r => r[3]));
    const rows = want.map(p => have.get(p) || [p, null, null]);
    const missing = rows.filter(r => r[1] == null).length;
    const tb = h('tbody', rows.slice().reverse().map(r => h('tr' + (r[0] === x.period ? '.sel' : '') + (r[1] == null ? '.insp-gap' : ''), { onclick: r[1] != null ? () => JXC.inspect(id.startsWith('fig:') ? id : x.sid, r[0]) : null },
      h('td.l', plab(r[0])), h('td.num', r[1] == null ? 'not on file' : exact(r[1])), h('td.l', r[2] ? JXC.srcLink('source', r[2]) : ''), h('td.l', revSet.has(r[0]) ? h('span.tag.br-amber', 'revised') : ''))));
    body.append(h('section.insp-sec', h('h3', 'All readings', h('span.muted', ' · ' + x.points.length + ' on file' + (missing ? ', ' + missing + ' missing between the first and the last' : ''))),
      h('div.insp-scroll', h('table.t.insp-t', h('thead', h('tr', h('th.l', 'Period'), h('th', 'Value' + (x.unit ? ', ' + x.unit : '')), h('th.l', 'Source'), h('th.l', ''))), tb)),
      missing ? h('p.muted', 'A missing period was not found in any source read so far; it is never filled in or estimated here.') : null));

    // Actions.
    const meta = () => ({ title: x.title + (x.entity && !x.title.includes(x.entity) ? ' (' + x.entity + ')' : ''), screen: 'Number inspector', shows: plab(x.period) + ': ' + exact(x.value) + (x.unit ? ' ' + x.unit : ''), method: x.note,
      sources: [{ name: x.src || 'source', url: x.url, kind: x.kind, check: x.checked ? 're-checked ' + x.checked : 'as the researcher read it', restricted: x.restricted }],
      table: { cols: [{ t: 'Period', l: 1 }, { t: 'Value' }, { t: 'Unit', l: 1 }], rows: x.points.map(p => [p[0], p[1], x.unit || '']), lin: x.points.map(p => ({ src: x.src, url: p[2], kind: x.kind, checked: x.checked, restricted: x.restricted, sid: x.sid, oid: x.sid + '@' + p[0] })) } });
    const followBtn = h('button.btn.sm', { type: 'button', 'aria-pressed': String(fol), title: 'Followed runs are listed first in the brief’s list of new and changed readings', onclick: () => { const on = toggleFollow(x.sid); followBtn.textContent = on ? 'Following ★' : 'Follow this run'; followBtn.setAttribute('aria-pressed', String(on)); } }, fol ? 'Following ★' : 'Follow this run');
    body.append(h('section.insp-acts',
      h('button.btn.sm.primary', { type: 'button', onclick: () => { const c = JXC.exp.citation(meta()); try { navigator.clipboard.writeText(c); JXC.toast('Citation copied.'); } catch (e) { JXC.toast(c); } } }, 'Copy citation'),
      h('button.btn.sm', { type: 'button', onclick: () => JXC.exp.save(JXC.exp.slug(x.title) + '.csv', JXC.exp.csv(meta()), 'text/csv') }, 'Export rows (CSV)'),
      followBtn,
      !String(id).startsWith('fig:') && JXC.thesis ? h('button.btn.sm', { type: 'button', title: 'Add this reading to the open thesis, frozen at today\u2019s value', onclick: () => JXC.thesis.citeRef(String(id).startsWith('fig:') ? { k: 'record', id: String(id).slice(4) } : { k: 'series', id: x.sid, p: x.period }) }, 'Cite in a thesis') : null));
    const firstBtn = drawer.querySelector('header .ibtn'); if (firstBtn) firstBtn.focus({ preventScroll: true });
  };
  JXC.inspect.close = close;
})();
