/* Theses: what would change the view, and what goes into the next meeting. Each thesis holds one claim, the readings
   it cites (frozen at the value they had when cited, shown beside today's value so a revision is never adopted silently),
   the contrary evidence, an open question, alert rules on any run of numbers, dated notes and the reason it was closed.
   Kept in this browser and, as the portable record, in a notebook file you download and import (JSON).
   Rules are checked against the data each time the page opens: triggered, quiet, acknowledged, or blocked when an
   input is missing. Nothing is sent anywhere. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, store } = JXC;
  const SER = () => JXC.series;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const plab = p => { const s = String(p || ''); let m; if ((m = /^(\d{4})-(\d{2})$/.exec(s))) return MON[+m[2] - 1] + ' ' + m[1]; if ((m = /^(\d{4})-Q([1-4])$/.exec(s))) return 'Q' + m[2] + ' ' + m[1]; return s; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const today = () => new Date().toISOString().slice(0, 10);
  const val = (v, unit) => { if (!isNum(v)) return '–'; try { return JXC.co.figValue({ value: v, unit }); } catch (e) { return fmt.n(v, 2); } };

  /* ---------- the notebook ---------- */
  const load = () => store.get('theses', { list: [], sel: null });
  const save = nb => { store.set('theses', nb); JXC.set({ theses: Date.now() }); };
  const current = () => { const nb = load(); return nb.list.find(t => t.id === nb.sel) || nb.list[0] || null; };
  const blank = () => ({ id: uid(), title: 'Untitled thesis', subject: '', owner: '', decided: today(), horizon: '', review: '', claim: '', contrary: '', question: '', confidence: 'medium', status: 'open', invalidation: '', cites: [], rules: [], join: 'all', notes: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
  function update(id, fn) { const nb = load(), t = nb.list.find(x => x.id === id); if (!t) return; fn(t); t.updatedAt = new Date().toISOString(); save(nb); }

  /* ---------- readings and rules ---------- */
  const pts = s => s ? s.points.slice() : [];
  // Calendar steps, so a missing period is never stepped over: August's period before is July, whether or not July is on
  // file. Periods with no calendar (sales cycles) fall back to the order on file.
  const prevP = p => { const s = String(p); let m;
    if ((m = /^(\d{4})-(\d{2})$/.exec(s))) { const t = +m[1] * 12 + +m[2] - 2; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); }
    if ((m = /^(\d{4})-Q([1-4])$/.exec(s))) return +m[2] === 1 ? (+m[1] - 1) + '-Q4' : m[1] + '-Q' + (+m[2] - 1);
    if ((m = /^(\d{4})-H([12])$/.exec(s))) return +m[2] === 1 ? (+m[1] - 1) + '-H2' : m[1] + '-H1';
    if ((m = /^(\d{4})$/.exec(s))) return String(+m[1] - 1);
    if ((m = /^FY(\d{4})-(\d{2})$/.exec(s))) return 'FY' + (+m[1] - 1) + '-' + String((+m[2] + 99) % 100).padStart(2, '0');
    return null; };
  const yearBack = p => { const s = String(p); let m; if ((m = /^FY(\d{4})-(\d{2})$/.exec(s))) return 'FY' + (+m[1] - 1) + '-' + String((+m[2] + 99) % 100).padStart(2, '0'); m = /^(\d{4})(-.*)?$/.exec(s); return m ? (+m[1] - 1) + (m[2] || '') : null; };
  const isPct = s => /^percent/i.test(s && s.unit || '');
  const CMP = { prev: 'on the period before', year: 'on a year earlier', level: 'level' };
  const OP = { up: 'rises by more than', down: 'falls by more than', above: 'is above', below: 'is below' };
  // The measured quantity for a rule in period p: a level, or a change (in % for amounts, in points for percentages).
  function measure(s, rule, p, before) {
    const M = new Map(pts(s).map(x => [String(x[0]), x[1]]));
    if (!M.has(p) || !isNum(M.get(p))) return { missing: p, p };
    const cur = M.get(p);
    if (rule.cmp === 'level') return { v: cur, p };
    const bp = rule.cmp === 'prev' ? (prevP(p) || before) : yearBack(p);
    if (bp == null || !M.has(bp) || !isNum(M.get(bp))) return { missing: bp || ('the period before ' + p), p };
    const b = M.get(bp);
    // Percentages change in points (0% to 2% is +2 points). Amounts change in per cent, which is undefined from zero.
    if (!isPct(s) && b === 0) return { missing: bp, undefinedBase: true, p };
    return { v: isPct(s) ? cur - b : (cur / b - 1) * 100, p, from: bp };
  }
  // Freshness of the data behind a rule: a feed that failed or was skipped, or a latest reading older than its cadence.
  const ageNote = (s) => { if (typeof JXC === 'undefined' || !s || !s.points || !s.points.length) return null;
    const L = String(s.points[s.points.length - 1][0]); let end = null, m;
    if ((m = /^(\d{4})-(\d{2})$/.exec(L))) end = Date.UTC(+m[1], +m[2], 0); else if ((m = /^(\d{4})-Q([1-4])$/.exec(L))) end = Date.UTC(+m[1], +m[2] * 3, 0); else if ((m = /^(\d{4})$/.exec(L))) end = Date.UTC(+m[1], 12, 0);
    if (!end) return null; const now = (JXC.knownOn && JXC.knownOn()) ? Date.parse(JXC.knownOn() + 'T23:59:59Z') : Date.now(), days = (now - end) / 864e5;
    const lim = /^\d{4}-\d{2}$/.test(L) ? 75 : /Q/.test(L) ? 150 : 520; return days > lim ? 'stale: latest reading ' + plab(L) + ', ' + Math.round(days) + ' days after it ended' : null; };
  function evalRule(rule) {
    const s = SER() && SER().get(rule.sid);
    if (!s) return { state: 'blocked', missing: rule.sid, why: 'The run ' + rule.sid + ' is not on file.' };
    const P = pts(s), n = Math.max(1, rule.n || 1), th = +rule.th || 0;
    if (!P.length) return { state: 'blocked', missing: rule.sid, why: 'No readings on file for this rule.', s };
    // The last n periods on the calendar, ending at the latest reading. A gap blocks the rule; it is never skipped.
    const keys = P.map(x => String(x[0])), periods = [keys[keys.length - 1]];
    for (let k = 1; k < n; k++) { const q = prevP(periods[k - 1]); periods.push(q != null ? q : keys[keys.length - 1 - k]); }
    const hits = [];
    for (let k = 0; k < n; k++) {
      const p = periods[k];
      if (p == null) return { state: 'blocked', missing: 'earlier readings', why: 'Too few readings on file for this rule.', s };
      const m = measure(s, rule, p, keys[keys.indexOf(p) - 1]);
      if (m && m.undefinedBase) return { state: 'blocked', missing: 'a non-zero base', why: 'Undefined base: the value for ' + plab(m.missing) + ' is zero, so a change in per cent cannot be worked out.', s };
      if (!m || m.missing) return { state: 'blocked', missing: m && m.missing, why: plab(m && m.missing) + ' missing: the rule needs ' + (n > 1 ? n + ' periods in a row' : rule.cmp === 'prev' ? 'the period before' : 'that period') + ', so it is not checked.', s };
      const ok = rule.op === 'up' ? m.v > th : rule.op === 'down' ? m.v < -th : rule.op === 'above' ? m.v > th : m.v < th;
      hits.push(Object.assign(m, { ok }));
    }
    const last = hits[0], unitWord = rule.cmp === 'level' ? '' : isPct(s) ? ' pts' : '%';
    const shown = rule.cmp === 'level' ? val(last.v, s.unit) : (last.v > 0 ? '+' : last.v < 0 ? '−' : '') + Math.abs(last.v).toFixed(1) + unitWord;
    const all = hits.every(x => x.ok), calc = all ? 'triggered' : 'quiet';
    // Acknowledgement records the period, the measured value and the outcome seen. Only the same period with the same
    // value stays acknowledged; a revision to that period is shown again with the old and new values.
    const ak = rule.ack, out = { state: calc, calc, latest: last.p, shown, value: last.v, s, stale: ageNote(s) };
    if (ak && ak.period === last.p) {
      const revised = isNum(ak.v) && Math.abs(ak.v - last.v) > 1e-9;
      if (revised) out.revised = { old: ak.v, now: last.v, oldState: ak.state || 'triggered' };
      if (calc === 'triggered' && !(revised && (ak.state || 'triggered') !== calc)) out.state = revised ? 'triggered' : 'acknowledged';
    }
    return out;
  }
  const sentence = (rule, s) => `${s ? s.title : rule.sid} ${rule.cmp === 'level' ? '' : CMP[rule.cmp] + ', '}${OP[rule.op]} ${rule.cmp === 'level' ? val(+rule.th, s && s.unit) : (+rule.th || 0) + (isPct(s) ? ' pts' : '%')}${(rule.n || 1) > 1 ? ' for ' + rule.n + ' periods in a row' : ''}`;
  // Three-valued: each rule is true, false or unknown (blocked). "Any" fires on one true rule even if another is unknown;
  // "all" stays quiet on one false rule even if another is unknown. Either way the missing input is named.
  function thesisState(t) {
    if (!t.rules.length) return { state: 'none', label: 'No rules', r: [] };
    const r = t.rules.map(evalRule);
    const T = r.filter(x => x.calc === 'triggered'), F = r.filter(x => x.calc === 'quiet'), U = r.filter(x => x.state === 'blocked');
    const incomplete = U.map(x => x.why);
    const warn = incomplete.length ? ' (incomplete: ' + U.length + ' input' + (U.length > 1 ? 's' : '') + ' missing)' : '';
    let state;
    if (t.join === 'any') state = T.length ? 'triggered' : U.length ? 'blocked' : 'quiet';
    else state = F.length ? 'quiet' : U.length ? 'blocked' : 'triggered';
    if (state === 'triggered' && T.every(x => x.state === 'acknowledged') && !T.some(x => x.revised)) state = 'acknowledged';
    const label = state === 'blocked' ? 'Blocked: ' + U.map(x => x.missing ? plab(x.missing) + ' missing' : 'input missing').join(', ') : (state[0].toUpperCase() + state.slice(1)) + warn;
    return { state, label, r, incomplete, revised: r.filter(x => x.revised).length, stale: r.filter(x => x.stale).map(x => x.stale) };
  }
  const STATE_TAG = { triggered: 'tag.br-rose', blocked: 'tag.br-amber', quiet: 'tag', acknowledged: 'tag.br-bg', none: 'tag.br-bg' };
  // A cited reading frozen at save, beside its value today.
  function citeNow(c) {
    if (c.ref && c.ref.k !== 'series') { const y = JXC.ev.resolve(c.ref); const notes = []; if (!y.ok) notes.push('no longer on file'); else if (Math.abs(y.value - c.value) > Math.abs(c.value) * 1e-9) notes.push('revised since cited'); return { now: y.ok ? y.value : null, note: notes.join('; ') || 'unchanged', s: null }; }
    const s = SER() && SER().get(c.sid); if (!s) return { now: null, note: 'run no longer on file' };
    const p = s.points.find(x => String(x[0]) === String(c.period)), L = s.points[s.points.length - 1];
    const now = p ? p[1] : null;
    const notes = [];
    if (!p) notes.push('period no longer on file');
    else if (Math.abs(now - c.value) > Math.abs(c.value) * 1e-9) notes.push('revised since cited');
    if (L && String(L[0]) !== String(c.period) && (p ? s.points.indexOf(L) > s.points.indexOf(p) : true)) notes.push('newer reading: ' + plab(L[0]) + ' ' + val(L[1], s.unit));
    return { now, note: notes.join('; ') || 'unchanged', s };
  }

  /* ---------- citing from elsewhere: the number inspector and the brief call this ---------- */
  // Event history: one entry each time a rule's outcome changes (or its value is revised), kept across reloads,
  // acknowledgement, recovery and re-trigger. Today counts events after the last review as new; conditions still
  // active stay visible without being counted again.
  const EV = 'alert.events';
  function logEvents() {
    const log = store.get(EV, []) || [], last = {}; for (const e of log) last[e.rule] = e;
    const ed = JXC.exp && JXC.exp.edition ? JXC.exp.edition().id : null; let added = 0;
    for (const t of load().list.filter(x => x.status === 'open')) for (const r of t.rules) {
      const e = evalRule(r), st = e.calc || e.state, prev = last[r.id];
      const same = prev && prev.state === st && prev.period === (e.latest || null) && ((isNum(prev.value) && isNum(e.value)) ? Math.abs(prev.value - e.value) < 1e-9 : prev.value === (isNum(e.value) ? e.value : null));
      if (same) continue;
      log.push({ id: uid(), rule: r.id, thesis: t.id, at: new Date().toISOString(), state: st, period: e.latest || null, value: isNum(e.value) ? e.value : null, edition: ed, was: prev ? prev.state : null, why: e.why || null }); added++;
    }
    if (added) store.set(EV, log.slice(-2000));
    return log;
  }
  JXC.thesis = {
    events: logEvents,
    // Preview a rule without saving it: the engine's own outcome, inputs and reason.
    preview(rule) { return evalRule(Object.assign({ id: 'preview', n: 1, th: 0, cmp: 'prev', op: 'down' }, rule)); },
    sentence: (rule) => sentence(rule, SER() && SER().get(rule.sid)),
    // A rule created from a note, linked by IDs (document, subject, thesis, rule); never by matching text.
    createLinked(o) {
      const nb = load(); let t = o.thesisId ? nb.list.find(x => x.id === o.thesisId) : nb.list.find(x => x.links && x.links.doc === o.docId);
      if (!t) { t = blank(); t.title = o.title || 'Monitoring'; t.subject = o.subject || ''; t.links = { doc: o.docId || null, subject: o.subjectId || null }; t.claim = o.claim || ''; nb.list.unshift(t); }
      const rule = { id: uid(), sid: o.sid, cmp: o.cmp, op: o.op, th: +o.th || 0, n: Math.max(1, +o.n || 1), freshDays: o.freshDays || null, created: new Date().toISOString(), doc: o.docId || null };
      t.rules.push(rule); if (o.join) t.join = o.join; t.updatedAt = new Date().toISOString(); nb.sel = t.id; save(nb);
      return { thesisId: t.id, ruleId: rule.id };
    },
    ruleState(thesisId, ruleId) {
      const t = load().list.find(x => x.id === thesisId), r = t && t.rules.find(x => x.id === ruleId); if (!r) return null;
      const e = evalRule(r), s = SER() && SER().get(r.sid);
      return { thesis: t, rule: r, eval: e, text: sentence(r, s), url: s ? SER().srcFor(s, e.latest) : null, src: s ? s.src : null };
    },
    // Rules that cannot be evaluated, with what is missing, for the brief's follow-up.
    blocked() { const out = []; for (const t of load().list.filter(x => x.status === 'open')) for (const r of t.rules) { const e = evalRule(r); if (e.state === 'blocked') out.push({ title: t.title, why: e.why }); } return out; },
    // Open theses whose rules have fired and are not yet acknowledged, for the brief.
    alerts() { return load().list.filter(t => t.status === 'open').map(t => ({ t, st: thesisState(t) })).filter(x => x.st.state === 'triggered').map(x => Object.assign(x, { fired: (x.st.r || []).filter(e => e.state === 'triggered').map(e => e.s ? e.s.title + ' ' + e.shown : '').filter(Boolean).slice(0, 2).join('; ') })); },
    cite(sid, period) { return JXC.thesis.citeRef({ k: 'series', id: sid, p: period }); },
    // "Set alert" from a story: a rule on this run in the open thesis (a new one if none), then open Theses to adjust it.
    addRule(sid) {
      const s0 = SER() && SER().get(sid); if (!s0) return JXC.toast('Alerts can be set on runs in the research ledger.');
      const nb = load(); let t = nb.list.find(x => x.id === nb.sel && x.status === 'open') || nb.list.find(x => x.status === 'open');
      if (!t) { t = blank(); t.title = 'Watching ' + s0.title; nb.list.unshift(t); }
      if (!t.rules.some(r => r.sid === sid)) t.rules.push({ id: uid(), sid, cmp: 'prev', op: 'down', th: 0, n: 1 });
      nb.sel = t.id; t.updatedAt = new Date().toISOString(); save(nb); JXC.toast('Alert added to “' + t.title + '”: ' + s0.title + ' falls on the period before. Adjust it in Theses.'); JXC.grid.open('theses');
    },
    // Choose the thesis and see exactly what will be saved: the observation, its period, value, source, check and edition.
    citeRef(ref, opts) {
      const x = JXC.ev.resolve(ref), nb = load(), open = nb.list.filter(t => t.status === 'open');
      const dlg = h('dialog.th-dlg', { 'aria-label': 'Save to a thesis' });
      const sel = h('select', { 'aria-label': 'Thesis' }, open.map(t => h('option', { value: t.id, selected: t.id === nb.sel ? true : null }, t.title)), h('option', { value: '__new' }, 'A new thesis'));
      const done = () => { dlg.close(); dlg.remove(); };
      const body = h('div.th-pv');
      const paint = (r, y) => { clear(body).append(...[
        h('dl.insp-dl', h('dt', 'Observation'), h('dd', y.label || y.key), y.subject ? [h('dt', 'Subject'), h('dd', y.subject)] : null, h('dt', 'Period'), h('dd', y.period ? plab(y.period) : '–'),
          h('dt', 'Value'), h('dd', y.ok ? String(y.value) + (y.unit ? ' ' + y.unit : '') : 'not on file'), h('dt', 'Source'), h('dd', y.url ? JXC.srcLink(y.publisher || 'source', y.url) : (y.publisher || '–')),
          h('dt', 'Verification'), h('dd', y.check || '–'), h('dt', 'Edition'), h('dd', y.edition || '–'), h('dt', 'Reference'), h('dd', h('code', y.key))),
        !y.ok ? h('p.insp-warn', (y.why || 'Not on file.') + ' Nothing is saved unless you choose another period.') : null,
        !y.ok && y.nearest ? h('div.th-add', ...['before', 'after'].filter(k => y.nearest[k]).map(k => h('button.btn.sm', { type: 'button', onclick: () => { const r2 = Object.assign({}, r, { p: y.nearest[k] }); cur = r2; paint(r2, JXC.ev.resolve(r2)); } }, 'Use ' + plab(y.nearest[k]) + ' instead'))) : null].filter(Boolean)); saveBtn.disabled = !y.ok; };
      let cur = ref;
      const saveBtn = h('button.btn.sm.primary', { type: 'button', onclick: () => {
        const y = JXC.ev.resolve(cur); if (!y.ok) return;
        const n2 = load(); let t = n2.list.find(z => z.id === sel.value);
        if (!t) { t = blank(); n2.list.unshift(t); }
        if (!t.cites.some(c => c.key === y.key)) t.cites.push({ ref: cur, key: y.key, sid: cur.k === 'series' ? cur.id : null, period: y.period, value: y.value, unit: y.unit, title: y.label, subject: y.subject || null, src: y.publisher, url: y.url, kind: y.kind, check: y.check, edition: y.edition, restricted: y.restricted ? (typeof y.restricted === 'string' ? y.restricted : y.restricted.why || 'restricted source') : null, note: (opts && opts.note) || null, savedAt: new Date().toISOString() });
        n2.sel = t.id; t.updatedAt = new Date().toISOString(); save(n2); done(); JXC.toast('Saved to “' + t.title + '”.'); } }, 'Save');
      dlg.append(h('h3', 'Save to a thesis'), h('label.th-f', h('span', 'Thesis'), sel), body, h('div.th-add', saveBtn, h('button.btn.sm', { type: 'button', onclick: done }, 'Cancel')));
      document.body.append(dlg); paint(ref, x); dlg.showModal();
    },
  };

  /* ---------- the example: De Beers' Q2 to Q3 2026 bridge, as Astra's review used it ---------- */
  function example() {
    const t = blank();
    Object.assign(t, { title: 'Example: De Beers sells more carats for less per carat', subject: 'De Beers (Anglo American)', horizon: 'Next two quarterly reports', review: '2027-01-31',
      claim: 'Example to edit or delete. De Beers is moving more rough at lower realised prices, and part of the fall is in like-for-like prices, not only the mix sold.',
      contrary: 'Quarterly totals depend on how many Sights fall in a quarter; the realised price mixes sizes and qualities; the index was restated in 2026.',
      question: 'Does the like-for-like index steady while carats sold hold up in Q4 2026?', confidence: 'medium', join: 'all',
      rules: [
        { id: uid(), sid: 'debeers-sales-volume-quarterly', cmp: 'prev', op: 'up', th: 0, n: 1 },
        { id: uid(), sid: 'debeers-avg-price-quarterly', cmp: 'prev', op: 'down', th: 0, n: 1 },
        { id: uid(), sid: 'debeers-price-index-quarterly-restated', cmp: 'prev', op: 'down', th: 0, n: 1 },
      ] });
    for (const sid of ['debeers-sales-value-quarterly', 'debeers-sales-volume-quarterly', 'debeers-avg-price-quarterly', 'debeers-price-index-quarterly-restated']) {
      const s = SER() && SER().get(sid); if (!s) continue; const p = s.points[s.points.length - 1];
      t.cites.push({ sid, period: String(p[0]), value: p[1], unit: s.unit, title: s.title, src: s.src, url: SER().srcFor(s, p[0]), kind: s.kind, savedAt: new Date().toISOString() });
    }
    t.notes.push({ at: new Date().toISOString(), text: 'Example created from the Q3 2026 Anglo American production report figures on file.' });
    return t;
  }

  /* ---------- notebook file ---------- */
  // One permission check per observation before anything leaves the terminal: a citation flagged restricted (or whose
  // source matches the restricted list) keeps its reference and title but loses its value, with the reason stated.
  function permitCite(c, rIn) {
    const r = c && (c.restricted || (rIn && rIn(c.url, c.src, c.publisher)) || (JXC.rights && (c.url || c.src) ? JXC.rights.holdOf({ url: c.url, name: c.url ? null : c.src }) : null));
    const ins = c && Array.isArray(c.inputs) ? c.inputs.map(x => permitCite(x, rIn)) : null;
    if (!r && !(ins && ins.some(x => x.withheld))) return ins ? Object.assign({}, c, { inputs: ins }) : c;
    const why = r ? (typeof r === 'string' ? r : r.why || 'restricted source') : 'calculated from a restricted input';
    return { ref: c.ref || null, key: c.key || null, sid: c.sid || null, period: c.period || null, title: c.title || null, src: c.src || null, withheld: 'Value left out: ' + why, restricted: why, inputs: ins };
  }
  JXC.permitCite = permitCite;
  function exportNotebook() {
    const nb = load(), ed = JXC.exp.edition(), rIn = JXC.exp.restrictedIn || null; let held = 0;
    // The same check as permitCite, kept inside so this writer stands alone.
    const permit = c => { const r = c && (c.restricted || (rIn && rIn(c.url, c.src, c.publisher)) || (JXC.rights && (c.url || c.src) ? JXC.rights.holdOf({ url: c.url, name: c.url ? null : c.src }) : null)), ins = c && Array.isArray(c.inputs) ? c.inputs.map(permit) : null;
      if (!r && !(ins && ins.some(x => x.withheld))) return ins ? Object.assign({}, c, { inputs: ins }) : c;
      const why = r ? (typeof r === 'string' ? r : r.why || 'restricted source') : 'calculated from a restricted input';
      return { ref: c.ref || null, key: c.key || null, sid: c.sid || null, period: c.period || null, title: c.title || null, src: c.src || null, withheld: 'Value left out: ' + why, restricted: why, inputs: ins }; };
    const theses = (nb.list || []).map(t => Object.assign({}, t, { cites: (t.cites || []).map(c => { const x = permit(c); if (x.withheld) held++; return x; }) }));
    JXC.exp.save('carat-capital-notebook-' + today() + '.json', JSON.stringify({ kind: 'carat-capital-notebook', version: 2, exportedAt: new Date().toISOString(), dataEdition: ed.id, certified: ed.certified !== false, withheld: held, theses }, null, 2), 'application/json');
    if (held && JXC.toast) JXC.toast(held + (held === 1 ? ' value was' : ' values were') + ' left out of the file (restricted, or sharing rights not established); their references are kept.');
  }
  function importNotebook() {
    const inp = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } });
    inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; f.text().then(txt => {
      let j; try { j = JSON.parse(txt); } catch (e) { return JXC.toast('That file is not a notebook.'); }
      if (!j || j.kind !== 'carat-capital-notebook' || !Array.isArray(j.theses)) return JXC.toast('That file is not a Carat Capital notebook.');
      const nb = load(); let added = 0, newer = 0;
      for (const t of j.theses) { if (!t || !t.id) continue; t.cites = (t.cites || []).map(c => { const sv = c.sid && SER() && SER().get(c.sid), r = sv && sv.restricted; return r && !c.restricted ? permitCite(Object.assign({}, c, { restricted: typeof r === 'string' ? r : 'restricted source' }), JXC.exp.restrictedIn) : c; }); const i = nb.list.findIndex(x => x.id === t.id); if (i < 0) { nb.list.push(t); added++; } else if ((t.updatedAt || '') > (nb.list[i].updatedAt || '')) { nb.list[i] = t; newer++; } }
      save(nb); JXC.toast(`Notebook read: ${added} added, ${newer} updated from the file.`);
    }); inp.remove(); };
    document.body.append(inp); inp.click();
  }

  /* ---------- THL: the list ---------- */
  JXC.define({
    id: 'thList', code: 'THL', title: 'Theses', kind: 'list', keys: 'thesis theses notebook alerts rules research claims', w: 4, h: 12, minW: 3, minH: 4, open: false,
    render(ctx) {
      const box = h('div.scroll');
      const bar = h('div.th-bar',
        h('button.btn.sm.primary', { type: 'button', onclick: () => { const nb = load(), t = blank(); nb.list.unshift(t); nb.sel = t.id; save(nb); } }, 'New thesis'),
        h('button.btn.sm', { type: 'button', title: 'A worked example on De Beers, with three rules', onclick: () => { const nb = load(), have = nb.list.find(x => /^Example: De Beers/.test(x.title || '')); if (have) { nb.sel = have.id; save(nb); JXC.toast && JXC.toast('The example is already in your list; it is now open.'); return; } const t = example(); nb.list.unshift(t); nb.sel = t.id; save(nb); } }, 'Add the example'),
        h('button.btn.sm', { type: 'button', title: 'Download every thesis as one notebook file: the portable record', onclick: exportNotebook }, 'Save notebook'),
        h('button.btn.sm', { type: 'button', title: 'Read a notebook file saved here or on another computer', onclick: importNotebook }, 'Open notebook'));
      ctx.body.append(bar, box);
      const draw = () => {
        clear(box); const nb = load();
        const list = nb.list.slice().sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1) || ({ triggered: 0, blocked: 1, acknowledged: 2, quiet: 3, none: 4 }[thesisState(a).state] - { triggered: 0, blocked: 1, acknowledged: 2, quiet: 3, none: 4 }[thesisState(b).state]) || String(a.review || '9').localeCompare(String(b.review || '9')));
        ctx.sub(nb.list.length ? nb.list.filter(t => t.status === 'open').length + ' open, ' + nb.list.filter(t => thesisState(t).state === 'triggered').length + ' with a triggered rule' : 'None yet');
        if (!list.length) { box.append(JXC.empty('No theses yet', 'Start one, or add the worked example. Cite readings from the number inspector (click any point on a run’s chart).')); return; }
        for (const t of list) {
          const st = thesisState(t), changed = t.cites.filter(c => citeNow(c).note !== 'unchanged').length, overdue = t.review && t.review < today() && t.status === 'open';
          box.append(h('div.th-li' + (t.id === (current() || {}).id ? '.on' : ''), { tabindex: 0, role: 'button', onclick: () => { const nb2 = load(); nb2.sel = t.id; save(nb2); }, onkeydown: e => { if (e.key === 'Enter') { const nb2 = load(); nb2.sel = t.id; save(nb2); } } },
            h('div.th-lt', t.title || 'Untitled thesis'),
            h('div.th-lm', t.subject ? h('span', t.subject) : null, h('span.' + STATE_TAG[st.state], st.label), t.status !== 'open' ? h('span.tag.br-bg', 'Closed') : null,
              changed ? h('span.tag.br-amber', changed + ' cited reading' + (changed > 1 ? 's' : '') + ' moved') : null,
              t.review ? h('span' + (overdue ? '.br-rose' : '.muted'), (overdue ? 'Review overdue: ' : 'Review ') + fmt.day(t.review)) : null)));
        }
      };
      draw(); ctx.on((s, keys) => { if (keys.includes('theses')) draw(); });
      ctx.foot(h('span', 'Kept in this browser. Save the notebook to keep a copy or move it to another computer; nothing is sent anywhere.'));
      return {};
    },
  });

  /* ---------- THM: one thesis ---------- */
  JXC.define({
    id: 'thMain', code: 'THM', title: 'Thesis', keys: 'thesis claim evidence rules alerts notes', w: 8, h: 12, minW: 4, minH: 5,
    render(ctx) {
      const box = h('div.scroll.th-main'); ctx.body.append(box);
      let shown = null;
      const field = (t, k, label, type, opts) => {
        const set = v => update(t.id, x => { x[k] = v; });
        if (type === 'area') return h('label.th-f.wide', h('span', label), h('textarea', { rows: 3, onchange: e => set(e.target.value) }, t[k] || ''));
        if (type === 'select') return h('label.th-f', h('span', label), h('select', { onchange: e => set(e.target.value) }, opts.map(([v, l]) => h('option', { value: v, selected: t[k] === v ? true : null }, l))));
        return h('label.th-f' + (k === 'title' ? '.wide' : ''), h('span', label), h('input', { type: type || 'text', value: t[k] || '', onchange: e => set(e.target.value) }));
      };
      const draw = () => {
        clear(box); const t = current(); shown = t;
        if (!t) { ctx.sub(''); box.append(JXC.empty('No thesis open', 'Start one in the list, or add the worked example.')); return; }
        const st = thesisState(t);
        ctx.sub((t.subject ? t.subject + ' · ' : '') + st.label + (t.review ? ' · review ' + fmt.day(t.review) : ''));
        // Header and claim.
        box.append(h('section.th-sec', h('div.th-grid',
          field(t, 'title', 'Title'), field(t, 'subject', 'Company, country or product'), field(t, 'owner', 'Owner'),
          field(t, 'decided', 'Decision date', 'date'), field(t, 'horizon', 'Horizon'), field(t, 'review', 'Next review', 'date'),
          field(t, 'confidence', 'Confidence', 'select', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']]), field(t, 'status', 'Status', 'select', [['open', 'Open'], ['closed', 'Closed']]),
          field(t, 'claim', 'The claim', 'area'), field(t, 'contrary', 'Strongest contrary evidence', 'area'), field(t, 'question', 'Open question', 'area'),
          t.status === 'closed' ? field(t, 'invalidation', 'Why it was closed or invalidated', 'area') : null)));
        // Cited readings, frozen beside today.
        box.append(h('section.th-sec', h('h3', 'Cited readings', h('span.muted', ' · frozen at the value they had when cited')),
          t.cites.length ? h('table.t.th-t', h('thead', h('tr', h('th.l', 'Reading'), h('th', 'Period'), h('th', 'When cited'), h('th', 'Today'), h('th.l', 'Since then'), h('th.l', ''))),
            h('tbody', t.cites.map((c, i) => { const n = citeNow(c); return h('tr',
              h('td.l', c.title, h('div.br-d', c.url ? JXC.srcLink(c.src || 'source', c.url) : (c.src || ''), ' · cited ' + fmt.day(String(c.savedAt).slice(0, 10)))),
              h('td.num', plab(c.period)), h('td.num', val(c.value, c.unit)), h('td.num.br-now', n.now == null ? '–' : val(n.now, c.unit)),
              h('td.l', h('span' + (n.note === 'unchanged' ? '.muted' : '.br-amber'), n.note)),
              h('td.l.br-acts', h('button.linkbtn', { type: 'button', onclick: () => JXC.inspect(c.sid, c.period) }, 'Inspect'), ' ', h('button.linkbtn', { type: 'button', onclick: () => update(t.id, x => { x.cites.splice(i, 1); }) }, 'Remove'))); })))
            : h('p.muted', 'None yet. Open a run’s chart, click a point, and press “Cite in a thesis” in the number inspector.')));
        // Rules.
        const sers = (SER() ? SER().all() : []).filter(s => s.points.length >= 2);
        const dl = h('datalist#th-sers', sers.slice(0, 1500).map(s => h('option', { value: s.title + ' [' + s.id + ']' })));
        const sIn = h('input', { list: 'th-sers', placeholder: 'Run of numbers (type to search)', 'aria-label': 'Run of numbers for the rule' });
        const cmp = h('select', { 'aria-label': 'Compared with' }, Object.entries(CMP).map(([v, l]) => h('option', { value: v }, l === 'level' ? 'its level' : l)));
        const op = h('select', { 'aria-label': 'Condition' }, Object.entries(OP).map(([v, l]) => h('option', { value: v }, l)));
        const th = h('input', { type: 'number', step: 'any', value: '0', 'aria-label': 'Threshold', style: { width: '90px' } });
        const nIn = h('input', { type: 'number', min: 1, max: 12, value: '1', 'aria-label': 'Periods in a row', style: { width: '60px' } });
        const add = h('button.btn.sm', { type: 'button', onclick: () => { const m = /\[([^\]]+)\]\s*$/.exec(sIn.value); if (!m || !SER().get(m[1])) return JXC.toast('Pick a run from the list.'); update(t.id, x => { x.rules.push({ id: uid(), sid: m[1], cmp: cmp.value, op: op.value, th: +th.value || 0, n: Math.max(1, +nIn.value || 1) }); }); } }, 'Add rule');
        const joinSel = h('select', { 'aria-label': 'How the rules combine', onchange: e => update(t.id, x => { x.join = e.target.value; }) }, h('option', { value: 'all', selected: t.join === 'all' ? true : null }, 'all rules hold'), h('option', { value: 'any', selected: t.join === 'any' ? true : null }, 'any rule holds'));
        box.append(h('section.th-sec', h('h3', 'Alert rules', h('span.muted', ' · checked against the data each time the page opens')),
          t.rules.length ? h('div.th-rules', t.rules.map((r, i) => { const e = evalRule(r); return h('div.th-rule',
            h('span.' + STATE_TAG[e.state], e.state[0].toUpperCase() + e.state.slice(1)),
            h('div.th-rs', h('div', sentence(r, e.s)), h('div.br-d', e.state === 'blocked' ? e.why : 'Latest: ' + plab(e.latest) + ', ' + e.shown), e.revised ? h('div.br-d.br-amber', 'Revised after you acknowledged it: ' + fmt.n(e.revised.old, 2) + ' → ' + fmt.n(e.revised.now, 2) + (e.revised.oldState !== e.calc ? ' (outcome changed)' : '')) : null, e.stale ? h('div.br-d.br-amber', e.stale) : null),
            e.state === 'triggered' ? h('button.btn.sm', { type: 'button', title: 'Mark as seen until a newer reading arrives', onclick: () => update(t.id, x => { x.rules[i].ack = { period: e.latest, v: e.value, state: e.calc, at: new Date().toISOString() }; }) }, 'Acknowledge') : null,
            h('button.linkbtn', { type: 'button', onclick: () => update(t.id, x => { x.rules.splice(i, 1); }) }, 'Remove')); })) : h('p.muted', 'No rules yet.'),
          h('div.th-add', dl, sIn, cmp, op, th, h('span.muted', 'for'), nIn, h('span.muted', 'periods'), add),
          h('div.th-join', h('span.muted', 'The thesis is triggered when'), joinSel, h('span.' + STATE_TAG[st.state], st.label)),
          st.incomplete && st.incomplete.length ? h('p.br-d.br-amber', 'Incomplete: ' + st.incomplete.join(' ')) : null));
        // Notes.
        const noteIn = h('textarea', { rows: 2, placeholder: 'A dated note: what you saw, what you decided' });
        box.append(h('section.th-sec', h('h3', 'Notes', h('span.muted', ' · each one dated, none overwritten')),
          t.notes.length ? h('ol.th-notes', t.notes.slice().reverse().map(n => h('li', h('span.br-d', fmt.stamp(n.at)), h('p', n.text)))) : null,
          h('div.th-add', noteIn, h('button.btn.sm', { type: 'button', onclick: () => { if (!noteIn.value.trim()) return; update(t.id, x => { x.notes.push({ at: new Date().toISOString(), text: noteIn.value.trim() }); }); } }, 'Add note'))));
        box.append(h('section.th-sec.th-danger', h('button.linkbtn', { type: 'button', onclick: () => { if (!confirm('Delete “' + t.title + '” from this browser? A saved notebook file keeps its copy.')) return; const nb = load(); nb.list = nb.list.filter(x => x.id !== t.id); nb.sel = nb.list[0] ? nb.list[0].id : null; save(nb); } }, 'Delete this thesis')));
        ctx.tableChanged();
      };
      draw(); ctx.on((s, keys) => { if (keys.includes('theses')) draw(); });
      return {
        table: () => shown ? { cols: [{ t: 'Reading', l: 1 }, { t: 'Period', l: 1 }, { t: 'Value when cited' }, { t: 'Value today' }, { t: 'Since then', l: 1 }],
          rows: shown.cites.map(c => { const n = citeNow(c); return [c.title, c.period, c.value, isNum(n.now) ? n.now : '', n.note]; }),
          lin: shown.cites.map(c => { const s = c.sid && SER() && SER().get(c.sid); return { src: c.src, url: c.url, kind: c.kind, checked: s && s.checked, restricted: s && s.restricted, sid: c.sid || (c.ref && (c.ref.id || c.ref.sym)) || '', oid: c.key || (c.sid + '@' + c.period) }; }) } : null,
        evidence: () => shown ? { title: shown.title, shows: shown.claim, period: 'Decision ' + (shown.decided || '–') + (shown.review ? ', review ' + shown.review : ''),
          method: ['Rules (' + (shown.join === 'any' ? 'any' : 'all') + '): ' + (shown.rules.map(r => sentence(r, SER() && SER().get(r.sid)) + ' [' + evalRule(r).state + ']').join('; ') || 'none'), 'Contrary evidence: ' + (shown.contrary || '–'), 'Open question: ' + (shown.question || '–'), 'Confidence: ' + shown.confidence].join(' · '),
          sources: shown.cites.map(c => ({ name: c.src || 'source', url: c.url, kind: c.kind })) } : null,
      };
    },
  });

  JXC.extraScreens.push({ id: 'theses', tab: 'Theses', name: 'Theses and alerts', section: 'tools',
    desc: 'Your claims, the readings they rest on (frozen when cited, shown beside today), the case against, alert rules on any run of numbers, and dated notes. Kept in this browser and in a notebook file you can save.',
    bands: [[12, ['thList', 4], ['thMain', 8]]], opts: { filters: [] } });
})();
