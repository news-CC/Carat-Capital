/* Two research outputs from the same evidence the screens use:
   - Supplier brief (Merchant): one printable page on a sourcing country: three dated findings, prices by size, a monthly
     chart, the matched customs comparison, the growth gap, questions, limits, the next checks and the user's own note.
     Stories added from Today belong to one brief (country and stone type); they carry their source and can be edited,
     removed or explicitly shared with other countries' briefs.
   - Investment note (Investor): one issuer, from the exact peer selection on Issuer and peers (group, basis, membership,
     issuer inclusion and member list are passed in and frozen), with each peer's profit definition on its row.
   Both carry the edition and say which figures are reported, calculated, approximate or entered by the user. "Save this
   note" keeps every figure at full precision with the edition; reopening it lists what changed. */
(function () {
  'use strict';
  const { h, fmt, isNum, store } = JXC;
  if (!JXC.report || !JXC.report.add) return;
  const D = JXC.data || {};
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const plab = p => { const m = /^(\d{4})-(\d{2})$/.exec(String(p || '')); return m ? MON[+m[2] - 1] + ' ' + m[1] : String(p || ''); };
  const fullDay = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? +m[3] + ' ' + MON[+m[2] - 1] + ' ' + m[1] : String(d || ''); };
  const addM = (p, k) => { const t = +p.slice(0, 4) * 12 + (+p.slice(5, 7) - 1) + k; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
  const pc = v => isNum(v) ? fmt.pct(v) : '–';
  const pts = v => isNum(v) ? (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1) + ' pts' : '–';
  const S = id => JXC.series && JXC.series.get(id);
  const ed = () => (JXC.exp && JXC.exp.edition ? JXC.exp.edition() : { id: 'unknown', certified: false });
  const edLine = () => { const e = ed(); return 'Edition ' + e.id + (e.knownOn ? ' (as known on ' + e.knownOn + ')' : '') + (e.certified ? ' · one complete publication' : ' · not certified: ' + (e.why || 'unknown')); };
  const FOOT = 'Figure types: reported (as the publisher or company printed it, with its source), calculated here (named as a Carat Capital calculation, with the method beside it), approximate (marked ≈ or "approximate") and your own notes (marked as yours). Customs figures are as the reporting country declared them.';

  /* ---------- saved documents (js/docs.js): Original, Latest, versions, rules ---------- */
  const DOCS = () => (JXC.docs && h ? JXC.docs : null);
  const today = () => new Date().toISOString().slice(0, 10);
  // Original: the whole saved version exactly as written (page, tables, chart pictures, sources). Nothing is recomputed.
  function originalDoc(p) {
    const Dm = DOCS(), doc = Dm.get(p.doc), ver = doc && ((p.v && doc.versions.find(x => x.v === +p.v)) || doc.versions[doc.versions.length - 1]);
    const d = JXC.report.newDoc(doc ? doc.title : 'Saved report', ''); d.bare = true; d.compact = true;
    if (!doc || !ver) { d.add({ k: 'node', make: () => h('p.rpx-p', doc ? 'This decision has no saved version yet. Open Latest and press Save.' : 'That saved report is not in this browser.') }); return d; }
    d.edition = { id: (ver.edition || {}).id, at: (ver.edition || {}).at || null, certified: (ver.edition || {}).certified, why: (ver.edition || {}).why || null, obsRun: null };
    d.add({ k: 'node', make: () => Dm.bar({ doc, mode: 'original', v: ver.v }) });
    if (ver.html) d.add({ k: 'saved', html: ver.html, data: ver.data || [] });
    else d.add({ k: 'node', make: () => h('section.rpx-block', h('p.rpx-p', ver.legacy || 'Only the figures were kept for this version.'), h('table.rpx-t', h('tbody', (ver.figs || []).map(f => h('tr', h('td.l', f[0]), h('td', String(f[1]))))))) });
    return d;
  }
  // Rules are created on a saved decision and linked to it by ID (document, thesis, rule): never by matching names.
  function ruleDialog(doc, targets) {
    const Dm = DOCS(); if (!Dm || !JXC.thesis || !JXC.thesis.createLinked) return;
    const list = (targets || []).filter(t => JXC.series && JXC.series.get(t.sid)); if (!list.length) { JXC.toast('No monitorable series behind this report.'); return; }
    const tSel = h('select.rpx-inp', list.map(t => h('option', { value: t.sid }, t.label)));
    const cSel = h('select.rpx-inp', [['prev', 'Change on the period before'], ['year', 'Change on a year earlier'], ['level', 'Level']].map(([v, t]) => h('option', { value: v }, t)));
    const oSel = h('select.rpx-inp', [['down', 'falls by more than'], ['up', 'rises by more than'], ['below', 'is below'], ['above', 'is above']].map(([v, t]) => h('option', { value: v }, t)));
    const th = h('input.rpx-inp', { type: 'number', step: 'any', value: '0', 'aria-label': 'Threshold' }), n = h('input.rpx-inp', { type: 'number', min: 1, max: 6, value: '1', 'aria-label': 'Periods in a row' });
    const pv = h('div.dc-pv.muted', 'Press Preview to see the outcome on the current evidence.');
    const rule = () => ({ sid: tSel.value, cmp: cSel.value, op: oSel.value, th: +th.value || 0, n: Math.max(1, +n.value || 1) });
    const show = () => { const r = rule(), e = JXC.thesis.preview(r), s = JXC.series.get(r.sid); pv.textContent = JXC.thesis.sentence(r) + ' → ' + (e.state === 'blocked' ? 'cannot tell: ' + e.why : e.state + ', latest ' + (e.latest || '–') + ' ' + (e.shown || '')) + (e.stale ? ' · ' + e.stale : '') + (s ? ' · source: ' + (s.src || '') : ''); };
    Dm.dialog('Create a rule linked to "' + doc.title + '"', h('div.dc-form', h('label', 'Series or metric', tSel), h('label', 'Measure', cSel), h('label', 'Condition', oSel), h('label', 'Threshold (per cent for amounts, points for percentages)', th), h('label', 'Periods in a row', n),
      h('p.muted', 'Missing data: a missing period or a zero base makes the rule "cannot tell" (blocked), never quiet; with several rules, true OR missing fires with a warning and false AND missing stays quiet with a warning.'), pv),
      [['Preview', () => { show(); return false; }], ['Create rule', () => { const r = rule(); const ids = JXC.thesis.createLinked(Object.assign({ docId: doc.id, title: 'Monitoring: ' + doc.title, subject: doc.subject || '', subjectId: doc.subject || null }, r)); Dm.update(doc.id, x => { x.rules.push(ids); }); JXC.toast('Rule created and linked (thesis ' + ids.thesisId + ', rule ' + ids.ruleId + '). It is also in Workspace › Theses and alerts.'); Dm.open(doc.id, null, 'latest'); }, true]]);
  }
  // The rules linked to a decision, by ID: last evaluated inputs, outcome, next event and a direct source.
  function monitoring(d, doc) {
    const rules = (doc && doc.rules || []).map(x => JXC.thesis && JXC.thesis.ruleState ? JXC.thesis.ruleState(x.thesisId, x.ruleId) : null);
    if (!doc) { d.note('Monitoring: save this report to link a rule to it (Create or link rule).'); return; }
    if (!rules.length) { d.note('Monitoring: no rule is linked to this decision yet. Use "Create or link rule" above.'); return; }
    d.add({ k: 'p', label: 'Monitoring (rules linked to this decision)', t: rules.map((r, i) => !r ? 'Rule ' + (i + 1) + ': no longer in Theses and alerts.' : r.text + ': ' + (r.eval.state === 'blocked' ? 'cannot tell (' + r.eval.why + ')' : r.eval.state + ', latest ' + (r.eval.latest || '–') + ' ' + (r.eval.shown || '')) + (r.eval.stale ? '; ' + r.eval.stale : '') + '. Next: ' + nextEvent(r.rule.sid, r.eval.latest) + (r.url ? '. Source: ' + r.url : '')).join(' ') });
  }
  // The next event for a run. Annual filings have no announced date here, so the window is disclosed as an estimate.
  function nextEvent(sid, latest) {
    if (/^fin:/.test(sid)) return 'the next annual report; an expected window, not an announced date: roughly 45–110 days after the next fiscal year end (after ' + (latest ? (+latest + 1) : 'next year') + ')';
    const m = /^(\d{4})-(\d{2})$/.exec(String(latest || '')); if (m) return 'the ' + plab(addM(latest, 1)) + ' reading, expected after that month ends (release date not announced here)';
    const q = /^(\d{4})-Q([1-4])$/.exec(String(latest || '')); if (q) return 'the next quarterly reading';
    return 'the next release';
  }
  function finishDoc(d, type, figs, params, p, targets, subject) {
    d.figs = figs; d.params = params;
    const Dm = DOCS(); if (!Dm) return d;
    const doc = p.doc ? Dm.get(p.doc) : null, ver = doc && doc.versions.length ? ((p.v && doc.versions.find(x => x.v === +p.v)) || doc.versions[doc.versions.length - 1]) : null;
    const onSave = () => {
      let id = doc && doc.id;
      if (!id) { id = Dm.create(type, d.title + ' · ' + today(), subject, params); if (!id) return; for (const a of (p.pending || [])) Dm.addAddition(id, a); }
      const cur = JXC.report.current ? JXC.report.current() : null;
      const v = Dm.capture(cur && cur.paper, cur && cur.rendered && cur.rendered.data, figs, params, { inputs: figs.map(f => f[3] && (f[3].sid || f[3].member)).filter(Boolean) });
      const n = Dm.addVersion(id, v); if (n == null) return;
      JXC.toast('Saved as version ' + n + ' with edition ' + ((v.edition || {}).id || '–') + '.'); Dm.open(id, n, 'latest');
    };
    const top = [{ k: 'node', make: () => Dm.bar({ doc, mode: 'latest', v: ver && ver.v, onSave, onRule: () => doc ? ruleDialog(doc, targets) : JXC.toast('Save the report first: a rule is linked to a saved decision by its ID.'), onMembership: p.onMembership }) }];
    if (ver) top.push({ k: 'node', make: () => Dm.sinceBlock(doc, ver, figs).el });
    d.blocks.unshift(...top);
    return d;
  }
  JXC.report.finishDoc = finishDoc; JXC.report.originalDoc = originalDoc; JXC.report.monitoring = monitoring; JXC.report.FOOT = FOOT;
  // The Comtrade query behind a matched comparison, so a reader can reproduce each row.
  const comtradeQuery = (iso, tr, mt) => { const C = JXC.corridor, c = ((JXC.data.geo || {}).countries || {})[iso] || {}, per = [mt.fromY, mt.toY, mt.from, mt.to].filter(Boolean), months = [];
    const span = (a, b) => { const out = []; let x = a; for (let k = 0; k < 13 && x <= b; k++) { out.push(x.replace('-', '')); x = addM(x, 1); } return out; };
    months.push(...span(mt.fromY, mt.toY), ...span(mt.from, mt.to));
    return 'https://comtradeapi.un.org/public/v1/preview/C/M/HS?reporterCode=' + (c.id || '') + '&partnerCode=0&period=' + months.join(',') + '&cmdCode=' + C.PAIRS[tr].rough + ',' + C.PAIRS[tr].pol + '&flowCode=M,X'; };
  // Series a supplier rule can watch: the RAPI sizes, the lab-grown index and this country's customs gap (calculated).
  function supplierTargets(iso, tr) {
    const C = JXC.corridor, out = SIZES.map(([id, n]) => ({ sid: id, label: 'RAPI asking prices, ' + n + ' (monthly change, %)' }));
    out.push({ sid: 'golan-lgd-wholesale-price-change', label: 'Lab-grown wholesale prices, Edahn Golan (change on a year earlier, %)' });
    if (C && C.matched && JXC.series && JXC.series.add) {
      const sid = 'calc:gap:' + iso + ':' + tr, pts = [];
      for (let k = 11; k >= 0; k--) { const g = C.gapOf(C.matched(iso, tr, k)); const mt = C.matched(iso, tr, k); if (g && mt) pts.push([mt.to, +g.gap.toFixed(6)]); }
      if (pts.length) { JXC.series.add({ id: sid, title: JXC.cname(iso) + ' growth gap, rough imports vs polished exports by volume (calculated)', unit: 'percentage points', points: pts, src: 'Carat Capital calculation from UN Comtrade', url: 'https://comtradeplus.un.org/', kind: 'calculated', group: 'calc', groupName: 'Calculated', track: tr }); out.push({ sid, label: JXC.cname(iso) + ' growth gap (calculated, points)' }); }
    }
    return out;
  }
  // A two-year chart drawn as plain SVG, so it prints and exports exactly as shown.
  function twoYearChart(B, labels) {
    const W = 300, H = 120, vals = [B.repP, B.adjP, B.repL, B.adjL], mx = Math.max(...vals.map(v => Math.abs(v || 0)), 1), bw = 28;
    const x0 = [30, 64, 160, 194], col = ['#5b6b7f', '#c9a227', '#5b6b7f', '#c9a227'];
    const bars = vals.map((v, i) => { const hh = Math.abs(v || 0) / mx * 80; return '<rect x="' + x0[i] + '" y="' + (95 - hh) + '" width="' + bw + '" height="' + hh + '" fill="' + col[i] + '"/><text x="' + (x0[i] + bw / 2) + '" y="' + (91 - hh) + '" font-size="8" text-anchor="middle">' + (isNum(v) ? (v / 1e6).toFixed(1) : '–') + '</text>'; }).join('');
    const svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="300" height="120" role="img" aria-label="Reported and company-adjusted operating income, both years, ' + (B.ccy || '') + ' millions" xmlns="http://www.w3.org/2000/svg" font-family="sans-serif">' + bars + '<line x1="20" y1="95" x2="240" y2="95" stroke="#999" stroke-width="0.5"/><text x="61" y="108" font-size="8" text-anchor="middle">' + labels[0] + '</text><text x="191" y="108" font-size="8" text-anchor="middle">' + labels[1] + '</text><rect x="246" y="30" width="7" height="7" fill="#5b6b7f"/><text x="256" y="36" font-size="8">Reported</text><rect x="246" y="44" width="7" height="7" fill="#c9a227"/><text x="256" y="50" font-size="8">Company-adjusted</text><text x="20" y="10" font-size="8">' + (B.ccy || '') + ' millions</text></svg>';
    const box = h('figure.rpx-figure.rpx-half.nt-svg'); box.innerHTML = svg; return box;
  }

  /* ---------- saved snapshots and the reopen difference ---------- */
  const SAVED = 'notes.saved';
  JXC.report.snap = b => {
    const all = store.get(SAVED, {}) || {}, prev = all[b.key], box = h('section.rpx-block.nt-snap');
    if (prev) {
      const was = new Map(prev.figs.map(f => [f[0], f])), now = new Map(b.figs.map(f => [f[0], f]));
      const changes = b.figs.filter(f => was.has(f[0]) && (was.get(f[0])[2] !== f[2] || was.get(f[0])[1] !== f[1])), added = b.figs.filter(f => !was.has(f[0])), gone = prev.figs.filter(f => !now.has(f[0]));
      box.append(h('h3.rpx-h3', 'Since you saved this note on ' + fullDay(prev.at) + ' (edition ' + prev.edition + ')'),
        changes.length || added.length || gone.length ? h('ul.rpx-list', ...changes.map(f => h('li', h('span.t', f[0] + ': ' + was.get(f[0])[1] + ' → ' + f[1]))), ...added.map(f => h('li', h('span.t', f[0] + ': new, ' + f[1]))), ...gone.map(f => h('li', h('span.t', f[0] + ': no longer shown (was ' + f[1] + ')'))))
          : h('p.rpx-p', 'No figure in this note has changed, to full precision.' + (prev.edition !== ed().id ? ' The edition is newer.' : '')));
    }
    const st = h('span.muted');
    box.append(h('div.rpx-noprint.nt-save', h('button.btn.sm', { type: 'button', onclick: () => { const a = store.get(SAVED, {}) || {}; a[b.key] = { at: new Date().toISOString(), edition: ed().id, figs: b.figs, params: b.params || null }; store.set(SAVED, a); st.textContent = ' Saved with edition ' + ed().id + '. Reopen it later to see what changed.'; } }, prev ? 'Save again with today’s figures' : 'Save this note'), st));
    return box;
  };
  // [label, as shown, full-precision value]
  const snap = (d, key, figs, params) => d.add({ k: 'snap', key, params, figs: figs.filter(f => f && f[1] != null).map(f => [f[0], String(f[1]), isNum(f[2]) ? f[2] : String(f[1])]) });

  // The user's own note on a report: kept with the report key, printed as "Your note".
  function userNote(d, key, figs) {
    const k = 'notes.user.' + key, txt = store.get(k, '') || '';
    if (figs && txt) figs.push(['Your note', txt, txt, { kind: 'user' }]);
    d.add({ k: 'node', make: () => {
      const shown = h('p.rpx-p.nt-mine', txt), box = h('section.rpx-block', h('h3.rpx-h3', 'Your note'), shown);
      const ta = h('textarea.rpx-inp.rpx-noprint.nt-ta', { rows: 3, placeholder: 'Your own note for this report. It is saved on this computer and printed as yours.', oninput: () => { store.set(k, ta.value); shown.textContent = ta.value; box.classList.toggle('nt-empty', !ta.value); } });
      ta.value = txt; box.classList.toggle('nt-empty', !txt); box.append(ta); return box; } });
  }

  /* ---------- supplier brief ---------- */
  const SIZES = [['rapi-030-monthly-change', '0.30 carat'], ['rapi-050-monthly-change', '0.50 carat'], ['rapi-100-monthly-change', '1 carat'], ['rapi-300-monthly-change', '3 carats']];
  const SB = 'sb.items2';
  const sbItems = () => (store.get(SB, []) || []).filter(x => x && x.id);
  const sbFor = (iso, tr) => sbItems().filter(x => x.ctx || (x.iso === iso && x.track === tr));
  function supplierBrief(p) {
    if (p.doc && p.mode === 'original' && DOCS()) return originalDoc(p);
    const docRec = p.doc && DOCS() ? DOCS().get(p.doc) : null;
    const sel = JXC.mkSel ? JXC.mkSel() : { iso: 'IND', track: 'nat', size: 'rapi-100-monthly-change', months: 24 };
    const iso = p.iso || sel.iso, tr = p.track || sel.track, size = p.size || sel.size || 'rapi-100-monthly-change', months = +(p.months || sel.months || 24), C = JXC.corridor;
    const d = JXC.report.newDoc('Supplier brief: ' + JXC.cname(iso) + ', ' + (tr === 'lab' ? 'lab-grown' : 'natural') + ' diamonds', edLine());
    d.footer = FOOT; d.compact = true;
    const figs = [], findings = [], next = [];
    const mt = C && C.matched ? C.matched(iso, tr) : null, g = mt && C.gapOf(mt);
    const ctSrc = { name: 'UN Comtrade, ' + JXC.cname(iso) + ' as reporter, partner World, monthly, HS ' + (C && C.PAIRS ? C.PAIRS[tr].rough + ' and ' + C.PAIRS[tr].pol : '') + (mt ? ', ' + plab(mt.fromY) + '–' + plab(mt.toY) + ' and ' + plab(mt.from) + '–' + plab(mt.to) : ''), url: mt ? comtradeQuery(iso, tr, mt) : 'https://comtradeplus.un.org/' };
    // Prices
    let priceRows = null, one = null, L = null, lab = null;
    if (tr === 'lab') {
      const s = S('golan-lgd-wholesale-price-change'), q = s && s.points[s.points.length - 1];
      if (q) { lab = { s, q }; findings.push({ d: q[0], t: 'Lab-grown wholesale prices (Edahn Golan basket) ' + pc(q[1]) + ' on a year earlier.', src: { name: 'Edahn Golan', url: JXC.series.srcFor(s, q[0]) } }); figs.push(['Lab-grown wholesale, ' + q[0], pc(q[1]), q[1]]); next.push('Edahn Golan’s next quarterly lab-grown price reading'); }
    } else if ((one = S('rapi-100-monthly-change'))) {
      L = one.points[one.points.length - 1][0];
      priceRows = SIZES.map(([id, n]) => { const m = new Map((S(id) || { points: [] }).points), c3 = JXC.mkCompound(m, L, 3), c12 = JXC.mkCompound(m, L, 12); return { id, n, now: m.get(L), c3, c12 }; });
      const me = priceRows.find(r => r.id === size) || priceRows[2];
      findings.push({ d: L, t: 'RapNet asking prices for ' + me.n + ' stones ' + pc(me.now) + ' in the month' + (isNum(me.c3.v) ? ', ' + pc(me.c3.v) + ' over three months (compounded, approximate)' : '') + '.', src: { name: 'Rapaport RAPI, ' + plab(L), url: JXC.series.srcFor(one, L) } });
      priceRows.forEach(r => figs.push(['RAPI ' + r.n + ', latest month', isNum(r.now) ? pc(r.now) : 'not on file', isNum(r.now) ? r.now : null, { sid: r.id, period: L, url: JXC.series.srcFor(S(r.id), L) }]));
      next.push('Rapaport’s RAPI for ' + plab(addM(L, 1)));
    }
    if (g) findings.push({ d: mt.to, t: 'Rough imports by volume ' + pc(g.ri.chg) + ' against polished exports ' + pc(g.px.chg) + ' (three months against a year earlier): a growth gap of ' + pts(g.gap) + ' (calculated here).', src: ctSrc });
    const pol = mt && mt.rows.find(r => r.name === 'Polished exports, US$');
    if (pol && isNum(pol.chg)) findings.push({ d: mt.to, t: 'Polished exports by value ' + pc(pol.chg) + ' over the same three months.', src: ctSrc });
    if (mt) next.push(JXC.cname(iso) + '’s customs figures for ' + plab(addM(mt.to, 1)));
    if (iso === 'IND') next.push('GJEPC’s next monthly export report (India’s trade body publishes before customs)');
    d.h2('Findings');
    d.list('', findings.slice(0, 3).map(f => ({ d: /^\d{4}-\d{2}$/.test(String(f.d)) ? plab(f.d) : f.d, t: f.t, src: f.src })), [], 'No findings: the data for this country are not on file.');
    // Prices in full
    d.h2('Prices');
    if (lab) d.p('A wholesale basket index for IGI-certified loose stones, not the price of any one stone; the size chosen elsewhere does not apply.', 'Lab-grown', [{ name: 'Edahn Golan', url: JXC.series.srcFor(lab.s, lab.q[0]) }]);
    else if (priceRows) {
      const f1 = v => isNum(v) ? fmt.pct(v) : '–';
      d.table('RapNet asking prices (RAPI), change in ' + plab(L) + (size ? '; your size: ' + (SIZES.find(z => z[0] === size) || [0, '1 carat'])[1] : ''), { cols: [{ t: 'Size', l: 1 }, { t: plab(L) + ', %', f: f1 }, { t: '3 months compounded, %', f: f1 }, { t: '12 months compounded, %', f: f1 }],
        rows: priceRows.map(r => [r.id === size ? { t: r.n + ' (selected)', v: r.n } : r.n, isNum(r.now) ? r.now : 'not on file', isNum(r.c3.v) ? r.c3.v : plab(r.c3.gap) + ' missing', isNum(r.c12.v) ? r.c12.v : plab(r.c12.gap) + ' missing']) },
        [{ name: 'Rapaport RAPI, ' + plab(L), url: JXC.series.srcFor(one, L) }], 'Asking prices for round D–H, IF–VS2 stones, not transaction prices. Compounded here from monthly changes published to 0.1 point, so approximate.', 'rpx-half');
    } else d.note('No price index on file.');
    // Trade
    if (mt && JXC.report.make) d.chart('Polished exports by month, ' + JXC.cname(iso) + ' (US$)', JXC.report.make('tt', { code: C.PAIRS[tr].pol, flow: 'X', isos: [iso], freq: 'M', m: 'w', last: months }, { type: 'line' }), { type: 'line' }, [ctSrc], 'rpx-half');
    d.h2('Trade: ' + JXC.cname(iso) + ' customs');
    if (!mt) d.note('Fewer than fifteen months where rough imports and polished exports are both on file for ' + JXC.cname(iso) + '; no comparison is made.');
    else {
      const fv = r => v => !isNum(v) ? 'not reported' : r.k === 'v' ? fmt.usd(v) : fmt.compact(v) + ' ct';
      // Raw values go to the table and its CSV; each cell carries its own display text.
      const flows = ['Rough imports', 'Rough exports', 'Polished imports', 'Polished exports'].map(n => ({ n, v: mt.rows.find(r => r.name === n + ', US$'), c: mt.rows.find(r => r.name === n + ', carats') })).filter(f => f.v);
      const cv = (r, k) => r && isNum(r[k]) ? { t: r.k === 'v' ? fmt.usd(r[k]) : fmt.compact(r[k]) + ' ct', v: r[k] } : 'not reported';
      d.table('Three months to ' + plab(mt.to) + ' (' + plab(mt.from) + '–' + plab(mt.to) + ') against ' + plab(mt.fromY) + '–' + plab(mt.toY), { cols: [{ t: 'Flow (HS)', l: 1 }, { t: 'US$, year earlier' }, { t: 'US$, latest' }, { t: 'Change, %', f: v => fmt.pct(v) }, { t: 'Carats, year earlier' }, { t: 'Carats, latest' }, { t: 'Change, %', f: v => fmt.pct(v) }],
        rows: flows.map(f => [f.n + ' (' + f.v.cmd + ')', cv(f.v, 'then'), cv(f.v, 'now'), isNum(f.v.chg) ? f.v.chg : '', cv(f.c, 'then'), cv(f.c, 'now'), f.c && isNum(f.c.chg) ? f.c.chg : '']) },
        [ctSrc], 'As ' + JXC.cname(iso) + ' reports it, partner World: exports FOB, imports CIF; carats as reported. Ends at the latest month both rough imports and polished exports have. Changes calculated here.');
      if (g) {
        const w1 = C.gapOf(C.matched(iso, tr, 1)), w2 = C.gapOf(C.matched(iso, tr, 2));
        d.p('Rough imports by volume ' + pc(g.ri.chg) + ', polished exports by volume ' + pc(g.px.chg) + ': a growth gap of ' + pts(g.gap) + ' (Carat Capital calculation). ' + (g.gap > 0 ? 'Rough is coming in faster than polished goes out.' : 'Polished is going out at least as fast as rough comes in.') + ' The two previous three-month windows, each overlapping this one: ' + [w1, w2].map(w => w ? pts(w.gap) : 'not on file').join(' and ') + '. A single window is a reason to ask, not a trend.', 'Growth gap (calculated)');
        figs.push(['Rough imports by volume, latest three months', pc(g.ri.chg), g.ri.chg, { period: mt.to, url: ctSrc.url }], ['Polished exports by volume, latest three months', pc(g.px.chg), g.px.chg, { period: mt.to, url: ctSrc.url }], ['Growth gap, latest three months', pts(g.gap), g.gap, { period: mt.to, url: ctSrc.url, sid: 'calc:gap:' + iso + ':' + tr }]);
      }
      mt.rows.forEach(r => figs.push([r.name + ', latest three months', isNum(r.now) ? String(r.now) : 'not reported', isNum(r.now) ? r.now : null, { period: mt.to, url: ctSrc.url }]));
    }
    // What the user added from Today
    // Additions belong to this report (or are shared explicitly from another); before the first save they wait as pending.
    const pins = docRec ? DOCS().additionsFor(docRec, { track: tr }).map(a => ({ text: a.wording || (a.citation || {}).text, src: (a.citation || {}).src, period: (a.citation || {}).period, at: a.at, ctx: !!a.fromDoc, from: a.fromTitle }))
      : (p.pending || []).map(a => ({ text: a.wording || a.citation.text, src: a.citation.src, period: a.citation.period, at: a.at })).concat(sbFor(iso, tr));
    if (pins.length) d.list('Added by you', pins.map(x => ({ d: x.period || (x.at ? String(x.at).slice(0, 10) : ''), t: x.text + (x.ctx ? ' (shared from ' + (x.from || 'another report') + ')' : '') + (x.src && x.src.name ? ' · ' + x.src.name : ''), src: x.src && x.src.name ? x.src : null })));
    pins.forEach((x, i) => figs.push(['Your addition ' + (i + 1), x.text, x.text, { kind: 'user' }]));
    if (h) d.add({ k: 'node', make: () => docRec ? docEditor(docRec, iso, tr) : editor(iso, tr) });
    d.h2('Questions, limits and next checks');
    d.p('If the gap persists: how old is the polished stock you are offering, and in which sizes is it building? Have orders been delayed or cancelled? What discount to the asking price are you giving now' + (mt ? ', and has it widened since ' + plab(mt.from) : '') + '?');
    d.p('Customs flows do not measure inventory: the yield from rough to polished, the time between import and export, domestic sales and goods returned unsold all sit between them. Asking prices are not what changes hands.', 'What these figures cannot show');
    d.p(next.length ? next.join('; ') + '.' : 'The next customs release for ' + JXC.cname(iso) + '.', 'Next checks');
    d.p((g ? 'A gap that closes or turns negative in the next customs month, ' : '') + (priceRows ? 'asking prices for your size rising for two months in a row, ' : lab ? 'the lab-grown index turning up, ' : '') + 'or a supplier showing stock no older than a quarter would weaken the case for pressing on price; a wider gap and falling asks would strengthen it.', 'What would change the view');
    userNote(d, docRec ? 'doc:' + docRec.id : 'supplier:' + iso + ':' + tr, figs);
    monitoring(d, docRec);
    return finishDoc(d, 'supplier', figs, { iso, track: tr, size, months }, p, supplierTargets(iso, tr), JXC.cname(iso) + ', ' + (tr === 'lab' ? 'lab-grown' : 'natural'));
  }
  // Preview, edit, remove and share the stories added to this brief (screen only, never printed).
  function editor(iso, tr) {
    const box = h('section.rpx-block.rpx-noprint.nt-ed');
    const draw = () => {
      box.textContent = '';
      const mine = sbItems().filter(x => x.ctx || (x.iso === iso && x.track === tr));
      box.append(h('h3.rpx-h3', 'Stories added from Today (' + mine.length + ')'));
      if (!mine.length) { box.append(h('p.rpx-note', 'None. On Today, "Add to supplier brief" adds a story to the brief for the country and stone type selected in Markets.')); return; }
      for (const x of mine) {
        const ta = h('input.rpx-inp', { type: 'text', value: x.text, 'aria-label': 'Wording of this item', onchange: () => upd(x.id, { text: ta.value }) });
        box.append(h('div.nt-item', ta, h('label.is-chk', h('input', { type: 'checkbox', checked: x.ctx ? true : null, onchange: e => upd(x.id, { ctx: e.target.checked }) }), ' show in other countries’ briefs as context'),
          h('button.btn.sm', { type: 'button', onclick: () => { store.set(SB, sbItems().filter(y => y.id !== x.id)); JXC.report.open('supplier', { iso, track: tr }); } }, 'Remove')));
      }
    };
    const upd = (id, patch) => { store.set(SB, sbItems().map(y => y.id === id ? Object.assign({}, y, patch) : y)); };
    draw(); return box;
  }
  // Additions on a saved brief: the citation is kept as captured; your wording is edited separately; sharing is explicit.
  function docEditor(doc, iso, tr) {
    const Dm = DOCS(), box = h('section.rpx-block.rpx-noprint.nt-ed');
    box.append(h('h3.rpx-h3', 'Your additions to this report (' + (doc.additions || []).length + ')'));
    if (!(doc.additions || []).length) box.append(h('p.rpx-note', 'None. On Today, "Add to supplier brief" lets you choose this report, preview the item and its source, then add it.'));
    for (const a of doc.additions || []) {
      const c = a.citation || {}, inp = h('input.rpx-inp', { type: 'text', value: a.wording || '', placeholder: 'Your wording (the citation below is kept as it was)', 'aria-label': 'Your wording', onchange: () => Dm.update(doc.id, x => { const y = x.additions.find(z => z.id === a.id); if (y) y.wording = inp.value || null; }) });
      box.append(h('div.nt-item2', h('div.muted', 'Citation: ' + (c.text || '') + (c.src && c.src.name ? ' · ' + c.src.name : '') + (c.src && c.src.url ? ' · ' + c.src.url : '') + (c.period ? ' · ' + c.period : '') + (c.edition ? ' · edition ' + c.edition : '') + (a.recovered ? ' · recovered from an earlier build' : '')), inp,
        h('label.is-chk', h('input', { type: 'checkbox', checked: a.shared ? true : null, onchange: e => Dm.update(doc.id, x => { const y = x.additions.find(z => z.id === a.id); if (y) y.shared = e.target.checked; }) }), ' share with my other supplier briefs (shown there as shared)'),
        h('button.btn.sm', { type: 'button', onclick: () => { Dm.update(doc.id, x => { x.additions = x.additions.filter(z => z.id !== a.id); }); Dm.open(doc.id, null, 'latest'); } }, 'Remove')));
    }
    return box;
  }
  JXC.report.add({ id: 'supplier', name: 'Supplier brief', desc: 'Merchant: one page on a sourcing country before a supplier meeting.', make: supplierBrief,
    paramCtl: (p, set) => { const sel = JXC.mkSel ? JXC.mkSel() : { iso: 'IND', track: 'nat' }; const isos = ['IND', 'BEL', 'ARE', 'ISR', 'HKG', 'USA', 'THA', 'CHN'].filter(c => JXC.cname(c)); return h('div.cbx-f', h('label', 'Country'), JXC.select(isos.map(c => [c, JXC.cname(c)]), p.iso || sel.iso, v => set(Object.assign({}, p, { iso: v })), 'Country'), h('label', 'Stone type'), JXC.seg([['nat', 'Natural'], ['lab', 'Lab-grown']], p.track || sel.track, v => set(Object.assign({}, p, { track: v })), 'Stone type')); } });
  // From Today: a structured item for the brief of the selected country and stone type (or the story's own country).
  JXC.report.supplier = x => {
    const sel = JXC.mkSel ? JXC.mkSel() : { iso: 'IND', track: 'nat' };
    const Dm = DOCS();
    if (x && (x.title || x.head) && Dm) {
      const title = typeof x.title === 'string' ? x.title : '', text = [[x.subject, title].filter(Boolean).join(': '), x.lede].filter(Boolean).join('. ');
      const src = x.src && typeof x.src === 'object' ? { name: x.src.name || 'source', url: x.src.url || x.url || null } : x.url ? { name: x.publisher || 'source', url: x.url } : null;
      const iso = x.iso || sel.iso, track = x.track === 'lab' || x.track === 'nat' ? x.track : sel.track;
      const add = { citation: { text, src, period: x.period || null, edition: ed().id }, scope: { iso, track, size: sel.size || null, months: sel.months || null } };
      const sups = Dm.all().filter(d => d.type === 'supplier' && d.status !== 'archived');
      const pick = h('select.rpx-inp', [h('option', { value: '' }, 'A new brief: ' + JXC.cname(iso) + ', ' + (track === 'lab' ? 'lab-grown' : 'natural') + ' (saved when you press Save)')].concat(sups.map(d => h('option', { value: d.id }, d.title))));
      Dm.dialog('Add to a supplier brief', h('div.dc-form', h('label', 'Which report', pick), h('div.dc-pv', h('b', 'Preview: '), text, src ? h('div.muted', 'Source: ' + src.name + (src.url ? ' · ' + src.url : '')) : h('div.muted', 'No source link on this item.'), h('div.muted', 'Period ' + (x.period || '–') + ' · edition ' + ed().id))),
        [['Add', () => { const id = pick.value; if (id) { Dm.addAddition(id, add); Dm.open(id, null, 'latest'); } else JXC.report.open('supplier', { iso, track, pending: [Object.assign({ at: new Date().toISOString() }, add)] }); JXC.toast('Added. Your wording can be edited on the report; the citation stays as captured.'); }, true]]);
      return;
    }
    if (x && (x.title || x.head)) {
      const title = typeof x.title === 'string' ? x.title : Array.isArray(x.head) ? '' : String(x.head || '');
      const text = [[x.subject, title].filter(Boolean).join(': '), x.lede].filter(Boolean).join('. ');
      const src = x.src && typeof x.src === 'object' ? { name: x.src.name || x.publisher || 'source', url: x.src.url || x.url || null } : x.url ? { name: x.publisher || x.src || 'source', url: x.url } : null;
      const item = { id: 'sb' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), iso: x.iso || sel.iso, track: x.track === 'lab' || x.track === 'nat' ? x.track : sel.track, text, src, period: x.period || null, edition: ed().id, at: new Date().toISOString(), ctx: false };
      const a = sbItems(); if (!a.some(y => y.text === text && y.iso === item.iso && y.track === item.track)) a.push(item); store.set(SB, a);
      if (JXC.toast) JXC.toast('Added to the ' + JXC.cname(item.iso) + ' ' + (item.track === 'lab' ? 'lab-grown' : 'natural') + ' supplier brief.');
      JXC.report.open('supplier', { iso: item.iso, track: item.track });
      return;
    }
    JXC.report.open('supplier', {});
  };

  /* ---------- investment note ---------- */
  // The selection is passed in from Issuer and peers and frozen: group, basis, membership, issuer inclusion, member list.
  const SEL_KEYS = ['group', 'withIssuer', 'basis', 'members', 'ids', 'name', 'frozenAt'];
  function selectionOf(p, s) {
    const given = Object.assign({}, p.sel || {}); for (const k of SEL_KEYS) if (p[k] != null && given[k] == null) given[k] = p[k];
    const base = { group: 'econ', withIssuer: false, basis: (D.filings && D.filings.companies && D.filings.companies[s]) || (D.accounts && D.accounts.companies && D.accounts.companies[s]) ? 'reported' : 'vendor', members: 'same' };
    return Object.assign(base, store.get('is.peers', {}) || {}, given);
  }
  function investmentNote(p) {
    let appendixRows = null;
    if (p.doc && p.mode === 'original' && DOCS()) return originalDoc(p);
    const docRec = p.doc && DOCS() ? DOCS().get(p.doc) : null;
    const I = JXC.issuer, s = p.id && D.fundamentals && D.fundamentals.companies[p.id] ? p.id : (JXC.state.symbol || 'SIG'), e = JXC.sym(s) || {}, x = I.summary(s), r = I.reconOf(s);
    const R = x && x.R, name = (R && R.name) || e.n || s, o = selectionOf(p, s);
    const d = JXC.report.newDoc('Investment note: ' + name, s + (e.exch ? ' on ' + e.exch : '') + ' · ' + I.econ(e) + ' · reports in ' + ((R && R.ccy) || ((D.fundamentals.companies[s] || {}).ccy) || '–') + ' · ' + edLine());
    d.footer = FOOT; d.compact = true;
    const figs = [];
    if (!x) { d.note('Fewer than two fiscal years are on file for ' + name + '; no note can be written.'); return d; }
    const src = R ? { name: R.src === 'SEC' ? 'SEC EDGAR, ' + (x.L.form || '') + ' filed ' + fullDay(x.L.filed) : name + ' annual report, published ' + fullDay(x.L.filed), url: x.L.link } : { name: 'Yahoo Finance (standardised)', url: 'https://finance.yahoo.com/quote/' + s };
    const marginLabel = R ? 'Reported operating margin' : 'Operating margin, Yahoo standardised';
    d.h2('Earnings quality');
    d.p(x.lead + ' Counterpoint: ' + x.counter, 'View and counterpoint', [src]);
    if (x.bridge && h) d.add({ k: 'node', make: () => twoYearChart(x.bridge, ['Year to ' + plab(String(x.P.d).slice(0, 7)), 'Year to ' + plab(String(x.L.d).slice(0, 7))]) });
    if (x.bridge) {
      const B = x.bridge, m = v => isNum(v) ? (v < 0 ? '−' : '') + (B.ccy === 'USD' ? 'US$' : B.ccy + ' ') + (Math.abs(v) / 1e6).toFixed(1) + 'm' : '–';
      const fy = d0 => 'Year to ' + plab(String(d0).slice(0, 7)), dm = v => isNum(v) && v > 0 ? '+' + m(v) : m(v);
      d.table('Both years: reported against company-adjusted', { cols: [{ t: 'Line', l: 1 }, { t: fy(x.P.d), l: 1 }, { t: fy(x.L.d), l: 1 }, { t: 'Change', l: 1 }],
        rows: [['Reported operating income', { t: m(B.repP), v: B.repP }, { t: m(B.repL), v: B.repL }, { t: dm(B.repL - B.repP), v: B.repL - B.repP }], ['Company-adjusted operating income', { t: m(B.adjP), v: B.adjP }, { t: m(B.adjL), v: B.adjL }, { t: dm(B.adjL - B.adjP), v: B.adjL - B.adjP }], ['Charges between the two', { t: m(B.gapP), v: B.gapP }, { t: m(B.gapL), v: B.gapL }, { t: dm(B.gapL - B.gapP), v: B.gapL - B.gapP }],
          ['Reported operating margin', B.omP.toFixed(2) + '%', B.omL.toFixed(2) + '%', (B.omL - B.omP >= 0 ? '+' : '\u2212') + Math.abs(B.omL - B.omP).toFixed(2) + ' pts'], ['Company-adjusted operating margin', B.aomP.toFixed(2) + '%', B.aomL.toFixed(2) + '%', (B.aomL - B.aomP >= 0 ? '+' : '\u2212') + Math.abs(B.aomL - B.aomP).toFixed(2) + ' pts']] },
        B.srcs, 'Charges = company-adjusted minus reported; the share of the gain from smaller charges is calculated here.', 'rpx-half');
      const question = 'Question for management: ' + 'How much of the remaining ' + m(B.adjL - B.adjP) + ' change in company-adjusted income is volume, price, mix or cost, and will the ' + m(B.gapL) + ' of charges this year recur?';
      if (B.itemsP && B.itemsP.length) d.table('The charges, by year (company reconciliation)', { cols: [{ t: 'Item', l: 1 }, { t: fy(x.P.d), l: 1 }, { t: fy(x.L.d), l: 1 }], rows: B.itemNames.map(n => [n, m((B.itemsP.find(i => i[0] === n) || [])[1]), m((B.itemsL.find(i => i[0] === n) || [])[1])]) }, B.srcs, question, 'rpx-half');
      else d.note(question);
      figs.push(['Share of reported gain from smaller charges', isNum(B.share) ? B.share.toFixed(0) + '%' : '–', B.share], ['Company-adjusted operating income, latest year', m(B.adjL), B.adjL]);
    }
    const lines = [['Sales growth', pc(x.sales), x.sales], [marginLabel, isNum(x.om) ? x.om.toFixed(1) + '%' : '–', x.om], ['Change in ' + marginLabel.charAt(0).toLowerCase() + marginLabel.slice(1), isNum(x.dm) ? pts(x.dm) : '–', x.dm], ['Inventory growth', pc(x.inv), x.inv], ['Inventory days (calculated)', isNum(x.invDays) ? x.invDays.toFixed(0) : '–', x.invDays], ['Cash conversion (operating cash flow ÷ net income, calculated)', isNum(x.conv) ? x.conv.toFixed(2) + '×' : 'NM', x.conv]];
    d.table('Year to ' + fullDay(x.L.d) + ' against year to ' + fullDay(x.P.d) + ' (' + x.basis + ')', { cols: [{ t: 'Line', l: 1 }, { t: 'Value', l: 1 }], rows: lines.map(l => [l[0], { t: l[1], v: isNum(l[2]) ? l[2] : l[1] }]) }, [src], null, 'rpx-half');
    lines.forEach(l => figs.push([l[0] + ', year to ' + fullDay(x.L.d), l[1], l[2]]));
    if (r) {
      const m = v => isNum(v) ? (v < 0 ? '−' : '') + r.R.ccy + ' ' + Math.round(Math.abs(v)).toLocaleString('en-US') : 'not on file';
      const rows = [['Reported (' + (r.R.src === 'SEC' ? (r.L.form || 'filing') : 'annual report') + ')', { t: m(r.L.op), v: r.L.op }], ...(r.L.adj || []).map(a => ['+ ' + a.label, { t: m(a.addBack), v: a.addBack }]), ['Company-adjusted', r.ca ? { t: m(r.ca.v), v: r.ca.v } : 'not on file'], ['Vendor (Yahoo)', r.V && r.sameCcy ? { t: m(r.V.op), v: r.V.op } : 'not comparable']];
      d.table('Operating income, year to ' + plab(String(r.L.d).slice(0, 7)) + ': three figures', { cols: [{ t: 'Line', l: 1 }, { t: 'Amount', l: 1 }], rows }, [src].concat(r.ca && r.ca.url ? [{ name: r.ca.src || 'company release', url: r.ca.url }] : []), 'Filed items match the vendor gap numerically; that is not proof of the vendor’s method.', 'rpx-half');
      figs.push(['Reported operating income', m(r.L.op), r.L.op]); if (r.ca) figs.push(['Company-adjusted operating income', m(r.ca.v), r.ca.v]); if (r.V && r.sameCcy) figs.push(['Vendor operating income', m(r.V.op), r.V.op]);
    }
    // Peers: exactly the selection passed in.
    const P = I.peerRows(s, o), cc = JXC.CC, med = (rows, f) => cc && cc.median ? cc.median(rows.map(f).filter(isNum)) : null;
    const pool = o.members === 'same' ? P.same : P.all.filter(q => o.basis === 'reported' ? q.rep : q.ven);
    let rows = pool, gone = [];
    // A frozen member list is honoured exactly, even when empty: no silent repopulation from today's pool.
    if (Array.isArray(o.ids)) { rows = pool.filter(q => o.ids.includes(q.e.s)); gone = o.ids.filter(id => !pool.some(q => q.e.s === id)); }
    rows = rows.slice().sort((a, b) => (b.e.mcapUsd || 0) - (a.e.mcapUsd || 0));   // the page's order
    const grpName = o.group === 'seg' ? (JXC.segName ? JXC.segName(e.seg) : 'Market segment') : I.econ(e), basisName = o.basis === 'reported' ? 'reported' : 'Yahoo standardised';
    d.h2('Peers: ' + grpName);
    const selText = ('Group: ' + (o.group === 'seg' ? 'market segment' : 'economic') + ' (' + grpName + '). Basis: ' + basisName + '. Companies: ' + (o.members === 'same' ? 'the same companies on both bases' : 'all available on this basis') + '. ' + name + (o.withIssuer ? ' included' : ' left out') + '. ' + rows.length + ' compared' + (o.name ? ', from the saved comparison "' + o.name + '"' : '') + (o.frozenAt ? ', member list frozen ' + fullDay(o.frozenAt) : '') + '.' + (gone.length ? ' No longer available on this basis: ' + gone.join(', ') + '.' : ''));
    if (rows.length) {
      const val = q => o.basis === 'reported' ? q.rep : q.ven, def = q => o.basis === 'reported' ? (q.rep.def || 'as reported') : 'Yahoo';
      const strict = o.basis === 'reported' ? rows.filter(q => !q.rep.def) : rows, a = med(strict, q => val(q).om), b = med(rows, q => val(q).om);
      d.add({ k: 'p', label: 'Selection and median (calculated)', t: selText + ' Median operating margin: ' + (isNum(a) ? a.toFixed(1) + '%' : '–') + ' for the ' + strict.length + ' of ' + rows.length + ' with an equivalent definition' + (o.basis === 'reported' && strict.length !== rows.length ? '; ' + (isNum(b) ? b.toFixed(1) + '%' : '–') + ' including company or segment measures, for context only' : '') + '.' + (o.basis === 'vendor' ? ' Every margin is Yahoo\u2019s standardised figure.' : '') + (rows.length < 3 ? ' A small sample: treat the median as a pointer only.' : '') });
      // Long lists print as two halves side by side, so the note keeps to one page.
      const pcols = [{ t: 'Company', l: 1 }, { t: 'Year to', l: 1 }].concat(o.basis === 'reported' ? [{ t: 'Measure', l: 1 }] : []).concat([{ t: 'Margin, %', f: v => v.toFixed(1) }]).concat(o.basis === 'vendor' ? [{ t: 'P/E', f: v => v.toFixed(1) }] : []);
      const prow = q => [q.e.n + (q.issuer ? ' (issuer)' : ''), plab(String(val(q).end).slice(0, 7))].concat(o.basis === 'reported' ? [def(q)] : []).concat([isNum(val(q).om) ? val(q).om : '–']).concat(o.basis === 'vendor' ? [isNum(q.ven.pe) ? q.ven.pe : 'NM'] : []);
      const psrc = o.basis === 'reported' ? [{ name: 'SEC EDGAR filings and company annual reports' }] : [{ name: 'Yahoo Finance (standardised)' }];
      const halves = rows.length > 8 ? [rows.slice(0, Math.ceil(rows.length / 2)), rows.slice(Math.ceil(rows.length / 2))] : [rows];
      // The reader chooses (Appendix option); above 10 companies the list moves to a labelled appendix page by default.
      const toAppendix = p.appendix === true || (p.appendix !== false && rows.length > 10);
      if (toAppendix) { d.p('The ' + rows.length + ' companies, their year ends, measures and values are in the appendix on the next page.', 'Peer list'); appendixRows = { halves, pcols, prow, psrc, n: rows.length }; }
      else halves.forEach((part, k) => d.table(rows.length + ' compan' + (rows.length === 1 ? 'y' : 'ies') + (halves.length > 1 ? (k ? ', continued' : ', by market value') : ''), { cols: pcols, rows: part.map(prow) }, psrc, null, 'rpx-half'));
      if (isNum(a)) figs.push(['Peer median operating margin, ' + basisName + ' (' + strict.length + ')', a.toFixed(1) + '%', a]);
      figs.push(['Peer members', rows.map(q => q.e.s).join(', '), rows.map(q => q.e.s).join(',')]);
    } else d.p(selText + ' No company in this selection has figures on this basis, so no median is given.', 'Selection');
    const cv = I.coverage(s);
    const chg = [];
    if (isNum(x.inv) && isNum(x.sales)) chg.push(x.inv > x.sales ? 'Inventory growing no faster than sales next year would remove a counterpoint.' : 'Inventory growing faster than sales would weaken the view.');
    if (isNum(x.conv)) chg.push(x.conv < 0.8 ? 'Operating cash flow catching up with net income.' : 'Cash conversion falling below 0.8×.');
    if (x.bridge) chg.push('Charges returning towards last year’s level.');
    chg.push('The next annual ' + (R && R.src === 'SEC' ? 'filing' : 'report') + ', and any restatement of the year to ' + fullDay(x.L.d) + '.');
    d.p(chg.join(' ') + ' Research coverage: ' + cv.cls + (cv.profile ? ' (' + cv.profile.name + (cv.scope ? ', a unit of the group' : '') + ')' : '') + '.', 'What would change the view');
    // A live rule, if one is set for this issuer in Theses and alerts.
    monitoring(d, docRec);
    d.note('Not known from public sources and not estimated: comparable-store units, realised ticket, markdowns, stock age by diamond type, sensitivity to lab-grown prices.');
    userNote(d, docRec ? 'doc:' + docRec.id : 'note:' + s, figs);
    if (appendixRows) { d.add({ k: 'node', make: () => h('div.rpx-appendix', h('h2.rpx-h2', 'Appendix: the ' + appendixRows.n + ' peer companies')) }); appendixRows.halves.forEach((part, k) => d.table(appendixRows.n + ' companies' + (appendixRows.halves.length > 1 ? (k ? ', continued' : ', by market value') : ''), { cols: appendixRows.pcols, rows: part.map(appendixRows.prow) }, appendixRows.psrc, null, 'rpx-half')); }
    // Latest keeps the saved membership; refreshing it is a separate, previewed action.
    p.onMembership = () => { const pool2 = (o.members === 'same' ? P.same : P.all.filter(q => o.basis === 'reported' ? q.rep : q.ven)).map(q => q.e.s), cur = Array.isArray(o.ids) ? o.ids : [], add = pool2.filter(x => !cur.includes(x)), rem = cur.filter(x => !pool2.includes(x));
      DOCS().dialog('Refresh membership', h('div', h('p', 'Today\u2019s pool for this selection has ' + pool2.length + ' companies. Would add: ' + (add.join(', ') || 'none') + '. Would remove: ' + (rem.join(', ') || 'none') + '.'), h('p.muted', 'Nothing is saved until you press Save as a new version.')),
        [['Use today\u2019s membership', () => JXC.report.open('note', Object.assign({}, p, { onMembership: undefined, sel: Object.assign({}, o, { ids: pool2, frozenAt: today() }) })), true]]); };
    const fins = JXC.issuer && JXC.issuer.registerSeries ? JXC.issuer.registerSeries(s) : [];
    return finishDoc(d, docRec && docRec.type === 'comparison' ? 'comparison' : 'note', figs, { id: s, sel: o }, p, fins, s);
    return d;
  }
  JXC.report.add({ id: 'note', name: 'Investment note', desc: 'Investor: one issuer, earnings quality, reconciliation and peers.', make: investmentNote,
    paramCtl: (p, set) => { const eqs = (JXC.CC ? JXC.CC.live() : []).filter(e => (D.fundamentals.companies || {})[e.s]).sort((a, b) => a.n.localeCompare(b.n)); return h('div.cbx-f', h('label', 'Company'), JXC.select(eqs.map(e => [e.s, e.n + ' (' + e.s + ')']), p.id && D.fundamentals.companies[p.id] ? p.id : (JXC.state.symbol || 'SIG'), v => set({ id: v }), 'Company'), h('label.is-chk', h('input', { type: 'checkbox', checked: p.appendix ? true : null, onchange: e => set(Object.assign({}, p, { appendix: e.target.checked })) }), ' put the peer list in an appendix page'), p.sel || p.ids ? h('p.cbx-hint', 'Peers: the selection passed from Issuer and peers. Choosing another company uses the saved peer settings.') : null); } });
})();
