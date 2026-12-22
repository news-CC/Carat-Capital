/* Saved work: one versioned document model for supplier briefs, investment notes and named comparisons.
   - A document has a stable ID (never its title), a type, a subject, a status and versions. A version is immutable: the
     whole page as written (narrative, tables, chart pictures, sources), its data tables at full precision, every figure
     with its references, the selection (filters, membership, exclusions), the edition and its certification. Saving
     again adds a version; nothing is overwritten.
   - Reviews record kept / revised / rejected / unresolved with a dated explanation and the evidence available then.
   - Supplier-brief additions belong to one document; sharing with another is explicit. Additions saved by earlier
     builds (no report attached) are recovered into a private review list, never dropped.
   - Backup: a versioned JSON file with a checksum; restore shows a preview and handles conflicting IDs.
   Everything lives in this browser's local storage for this page's address; nothing is sent anywhere. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, store } = JXC;
  const KEY = 'docs.v1', SCHEMA = 1;
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const nowIso = () => new Date().toISOString();
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? +m[3] + ' ' + MON[+m[2] - 1] + ' ' + m[1] : '–'; };
  const TYPES = { supplier: 'Supplier brief', note: 'Investment note', comparison: 'Comparison', market: 'Market comparison' };
  const STATUS = { open: 'Open', kept: 'Kept', revised: 'Revised', rejected: 'Rejected', unresolved: 'Unresolved', archived: 'Archived' };

  const blank = () => ({ schema: SCHEMA, docs: {}, unassigned: [], backupAt: null });
  const load = () => { const x = store.get(KEY, null); return x && x.docs ? x : blank(); };
  // A failed write (storage full, private mode) leaves the previous state untouched and says so.
  function save(db) {
    try { store.set(KEY, db); if (JXC.set) JXC.set({ docs: Date.now() }); return true; }
    catch (e) { if (JXC.toast) JXC.toast('Not saved: this browser refused the write (' + (e && e.name || 'error') + '). Your previous version is unchanged; free space or make a backup.'); return false; }
  }
  const bytes = () => { try { return (localStorage.getItem('jxc.' + KEY) || JSON.stringify(load())).length * 2; } catch (e) { return null; } };

  /* ---------- migration from earlier builds: honest, and the old data kept ---------- */
  function migrate() {
    if (store.get('docs.migrated.v1', false)) return;
    const db = load(); let n = 0;
    const old = store.get('notes.saved', {}) || {};
    for (const [key, s] of Object.entries(old)) {
      if (!s || !Array.isArray(s.figs)) continue;
      const type = /^supplier:/.test(key) ? 'supplier' : 'note', id = uid('d');
      const subject = key.split(':').slice(1).join(':');
      db.docs[id] = { id, type, title: (TYPES[type] + ': ' + subject + ' (saved before versions)'), subject, created: s.at, status: 'open', review: null, versions: [{ v: 1, at: s.at, edition: { id: s.edition, certified: null }, params: s.params || null, html: null, data: [], figs: s.figs.map(f => [f[0], f[1], f[2], null]), legacy: 'Saved by an earlier build: only the figures were kept, not the page. Opening it shows those figures; Latest rebuilds the page.' }], dispositions: [], additions: [], rules: [] }; n++;
    }
    for (const c of store.get('cmp.saved', []) || []) {
      if (!c || !c.name) continue; const id = uid('d');
      db.docs[id] = { id, type: 'comparison', title: c.name, subject: c.sym, created: c.at, status: 'open', review: null, versions: [{ v: 1, at: c.at, edition: { id: c.edition, certified: null }, params: Object.assign({}, c.opts, { ids: c.ids, sym: c.sym }), html: null, data: [], figs: Object.entries(c.values || {}).map(([s, v]) => [v.n + ' operating margin', v.rep && isNum(v.rep.om) ? v.rep.om.toFixed(1) + '%' : v.ven && isNum(v.ven.om) ? v.ven.om.toFixed(1) + '%' : '–', (v.rep || v.ven || {}).om ?? null, { member: s, def: v.rep ? v.rep.def : 'Yahoo' }]), members: c.ids, values: c.values }], dispositions: [], additions: [], rules: [] }; n++;
    }
    // Supplier additions from earlier builds: one global list (sb.items) and a per-country list (sb.items2). Neither knew
    // which meeting they belonged to, so all go to the review list, where each can be assigned or discarded.
    for (const x of (store.get('sb.items', []) || []).concat(store.get('sb.items2', []) || [])) {
      if (!x || !(x.text || x.title)) continue;
      db.unassigned.push({ id: uid('a'), text: x.text || [x.title, x.lede].filter(Boolean).join('. '), src: x.src || null, iso: x.iso || null, track: x.track || null, period: x.period || null, edition: x.edition || null, at: x.at || null, from: x.iso ? 'country list (sb.items2)' : 'global list (sb.items)' });
      n++;
    }
    if (save(db)) store.set('docs.migrated.v1', { at: nowIso(), moved: n });
  }

  /* ---------- the model ---------- */
  const D = {
    TYPES, STATUS,
    all: () => Object.values(load().docs),
    get: id => load().docs[id] || null,
    latest: id => { const d = D.get(id); return d && d.versions.length ? d.versions[d.versions.length - 1] : null; },
    version: (id, v) => { const d = D.get(id); return d ? (d.versions.find(x => x.v === +v) || null) : null; },
    create(type, title, subject, params) {
      const db = load(), id = uid('d');
      db.docs[id] = { id, type, title: title || TYPES[type], subject: subject || null, created: nowIso(), status: 'open', review: null, params: params || null, versions: [], dispositions: [], additions: [], rules: [] };
      return save(db) ? id : null;
    },
    update(id, fn) { const db = load(), d = db.docs[id]; if (!d) return false; fn(d, db); d.updated = nowIso(); return save(db); },
    // A new immutable version. Returns its number, or null when the browser refused the write.
    addVersion(id, ver) {
      let n = null;
      const ok = D.update(id, d => { n = (d.versions.length ? d.versions[d.versions.length - 1].v : 0) + 1; d.versions.push(Object.assign({ v: n, at: nowIso() }, ver)); d.params = ver.params || d.params; });
      return ok ? n : null;
    },
    unassigned: () => load().unassigned || [],
    addAddition(id, a) { return D.update(id, d => { d.additions.push(Object.assign({ id: uid('a'), at: nowIso(), wording: null, shared: false }, a)); }); },
    additionsFor(doc, scope) {
      const own = (doc && doc.additions) || [];
      const shared = D.all().filter(x => x.type === 'supplier' && (!doc || x.id !== doc.id)).flatMap(x => (x.additions || []).filter(a => a.shared).map(a => Object.assign({}, a, { fromDoc: x.id, fromTitle: x.title })));
      return own.concat(shared.filter(a => !scope || !a.scope || a.scope.track === scope.track));
    },
    assign(addId, docId) {
      const db = load(), i = (db.unassigned || []).findIndex(x => x.id === addId), d = db.docs[docId]; if (i < 0 || !d) return false;
      const a = db.unassigned.splice(i, 1)[0]; d.additions.push({ id: a.id, at: a.at || nowIso(), citation: { text: a.text, src: a.src, period: a.period, edition: a.edition }, wording: null, shared: false, scope: { iso: a.iso, track: a.track }, recovered: a.from });
      return save(db);
    },
    discard(addId) { const db = load(); db.unassigned = (db.unassigned || []).filter(x => x.id !== addId); return save(db); },
    review(id, outcome, text) {
      return D.update(id, d => { const L = d.versions[d.versions.length - 1]; d.dispositions.push({ at: nowIso(), outcome, text, version: L ? L.v : null, edition: JXC.exp ? JXC.exp.edition().id : null }); d.status = outcome; });
    },
    bytes,
  };
  JXC.docs = D;

  /* ---------- "Since this decision": what changed, by cause ---------- */
  // figs: [label, shown, raw, meta]; meta may carry period, url, def, members, kind ('user' for the owner's words).
  D.diff = (oldFigs, newFigs) => {
    const was = new Map((oldFigs || []).map(f => [f[0], f])), out = { observation: [], revision: [], sourceOnly: [], definition: [], membership: [], user: [], added: [], removed: [], unchanged: [] };
    for (const f of newFigs || []) {
      const o = was.get(f[0]); if (!o) { (f[3] && f[3].kind === 'user' ? out.user : out.added).push({ label: f[0], was: null, now: f[1], why: f[3] && f[3].kind === 'user' ? 'added by you' : '' }); continue; }
      const om = o[3] || {}, nm = f[3] || {}, sameVal = (isNum(o[2]) && isNum(f[2])) ? Math.abs(o[2] - f[2]) <= Math.max(1e-9, Math.abs(o[2]) * 1e-12) : String(o[2]) === String(f[2]);
      const row = { label: f[0], was: o[1], now: f[1], wasRaw: o[2], nowRaw: f[2], why: '' };
      if (nm.kind === 'user' || om.kind === 'user') { if (!sameVal) out.user.push(row); else out.unchanged.push(row); continue; }
      if (JSON.stringify(om.members || null) !== JSON.stringify(nm.members || null)) { row.why = 'membership: ' + memberChange(om.members, nm.members); out.membership.push(row); continue; }
      if ((om.def || null) !== (nm.def || null)) { row.why = 'definition: ' + (om.def || 'as reported') + ' → ' + (nm.def || 'as reported'); out.definition.push(row); continue; }
      if (!sameVal && om.period && nm.period && om.period !== nm.period) { row.why = 'a newer period: ' + om.period + ' → ' + nm.period; out.observation.push(row); continue; }
      if (!sameVal) { row.why = 'the same period revised by the provider' + (o[1] === f[1] ? ' (rounds to the same display)' : ''); out.revision.push(row); continue; }
      if ((om.url || null) !== (nm.url || null) && om.url && nm.url) { row.why = 'source link changed: ' + om.url + ' → ' + nm.url; out.sourceOnly.push(row); continue; }
      const ov = om.dates && om.dates.verified && om.dates.verified.d, nv = nm.dates && nm.dates.verified && nm.dates.verified.d;
      if (ov !== nv && nv) row.reverified = nv;
      out.unchanged.push(row);
    }
    for (const f of oldFigs || []) if (!(newFigs || []).some(x => x[0] === f[0])) out.removed.push({ label: f[0], was: f[1] });
    return out;
  };
  const memberChange = (a, b) => { a = a || []; b = b || []; const add = b.filter(x => !a.includes(x)), rem = a.filter(x => !b.includes(x)); return [add.length ? 'added ' + add.join(', ') : '', rem.length ? 'removed ' + rem.join(', ') : ''].filter(Boolean).join('; ') || 'reordered'; };
  // The block shown on a report opened as Latest.
  D.sinceBlock = (doc, ver, newFigs) => {
    const d = D.diff(ver.figs, newFigs), box = h('section.rpx-block.dc-since');
    const groups = [['observation', 'Fresh observations'], ['revision', 'Provider revisions'], ['sourceOnly', 'Source-only revisions (value unchanged)'], ['definition', 'Definition changes'], ['membership', 'Membership changes'], ['user', 'Your edits'], ['added', 'New in this version'], ['removed', 'No longer in the report']];
    box.append(h('h3.rpx-h3', 'Since this decision: version ' + ver.v + ', saved ' + day(ver.at) + ' on edition ' + ((ver.edition || {}).id || '–')));
    const any = groups.some(([k]) => d[k].length);
    if (!any) box.append(h('p.rpx-p', 'Nothing in this report has changed: every figure, source link, definition and member is as saved (' + d.unchanged.length + ' figures checked at full precision).'));
    for (const [k, name] of groups) if (d[k].length) box.append(h('p.rpx-p', h('b', name + ': '), d[k].map(r => r.label + (r.was != null && r.now != null ? ' ' + r.was + ' → ' + r.now : r.was != null ? ' (was ' + r.was + ')' : ' ' + (r.now || r[1] || '')) + (r.why ? ' (' + r.why + ')' : '')).join('; ') + '.'));
    const rv = d.unchanged.filter(r => r.reverified); if (rv.length) box.append(h('p.rpx-p', h('b', 'Re-verified, value unchanged: '), rv.map(r => r.label + ' (verified ' + day(r.reverified) + ')').join('; ') + '.'));
    box.append(h('p.rpx-note', 'Unchanged: ' + d.unchanged.length + ' figures. Exchange rates: figures stay in each company’s or source’s own currency, so no change here comes from currency conversion.' + (ver.legacy ? ' ' + ver.legacy : '')));
    return { el: box, diff: d };
  };

  /* ---------- capture a version from the rendered report ---------- */
  D.capture = (paperEl, data, figs, params, extra) => {
    const ed = JXC.exp ? JXC.exp.edition() : { id: null };
    const cp = JXC.report && JXC.report.paperCopy ? JXC.report.paperCopy() : null;
    if (cp) { cp.querySelectorAll('.rpx-noprint,.dc-bar,.dc-since').forEach(n => n.remove()); }
    return Object.assign({ edition: { id: ed.id, at: ed.at || null, certified: ed.certified !== false, why: ed.why || null, knownOn: ed.knownOn || null }, params, html: cp ? cp.innerHTML : null,
      data: (data || []).filter(x => x && x.t && x.t.rows && x.t.rows.length).map(x => ({ title: x.title || '', note: x.note || '', srcs: (x.srcs || []).map(s => ({ name: s.name || String(s), url: s.url || null })), t: { cols: x.t.cols.map(c => ({ t: c.t, l: c.l ? 1 : 0 })), rows: x.t.rows.map(r => r.map(c => c && typeof c === 'object' && !c.nodeType ? (c.v !== undefined ? c.v : c.t) : c)), lin: x.t.lin || null } })),
      figs: (figs || []).map(f => { const m = f[3]; if (!m || !m.sid || !m.period || m.dates || !JXC.inspectDates) return f; const dts = JXC.inspectDates(m.sid, m.period); return dts ? [f[0], f[1], f[2], Object.assign({}, m, { dates: dts })] : f; }) }, extra || {});
  };

  /* ---------- a small dialog helper ---------- */
  D.dialog = (title, body, actions) => {
    const back = h('div.th-scrim'), box = h('div.th-dlg', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('h3', title), body, h('div.th-acts', actions.map(([t, fn, primary]) => h('button.btn' + (primary ? '.primary' : ''), { type: 'button', onclick: () => { if (fn() !== false) close(); } }, t)), h('button.btn', { type: 'button', onclick: () => close() }, 'Cancel')));
    const close = () => { back.remove(); box.remove(); document.removeEventListener('keydown', esc); };
    const esc = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc); document.body.append(back, box); const f = box.querySelector('input,select,textarea,button'); if (f) f.focus();
    return close;
  };
  // Review: kept / revised / rejected / unresolved, with a dated explanation and the evidence then available.
  D.reviewDialog = id => {
    const d = D.get(id); if (!d) return;
    const sel = JXC.select([['kept', 'Kept: the view held'], ['revised', 'Revised: the view changed'], ['rejected', 'Rejected: the view was wrong'], ['unresolved', 'Still unresolved']], 'unresolved', () => {}, 'Outcome');
    const ta = h('textarea.rpx-inp.nt-ta', { rows: 4, placeholder: 'What you concluded and why, with the evidence you used.' });
    const L = D.latest(id);
    D.dialog('Review: ' + d.title, h('div', h('p.muted', 'Decision saved ' + day(d.created) + (L ? '; latest version ' + L.v + ' on edition ' + ((L.edition || {}).id || '–') : '') + '. Elapsed: ' + Math.max(0, Math.round((Date.now() - Date.parse(d.created)) / 864e5)) + ' days. The original version is not changed by a review.'), sel, ta,
      d.dispositions.length ? h('div', h('h4', 'Earlier reviews'), ...d.dispositions.map(x => h('p.muted', day(x.at) + ' · ' + STATUS[x.outcome] + ': ' + (x.text || '–')))) : null),
      [['Record review', () => { const v = sel.value || (sel.querySelector && sel.querySelector('select') ? sel.querySelector('select').value : 'unresolved'); if (!ta.value.trim()) { ta.focus(); return false; } D.review(id, v, ta.value.trim()); JXC.toast && JXC.toast('Review recorded.'); }, true]]);
  };

  /* ---------- backup and restore ---------- */
  const checksum = s => { let a = 0, b = 0; for (let i = 0; i < s.length; i++) { a = (a + s.charCodeAt(i)) % 65521; b = (b + a) % 65521; } return (b * 65536 + a).toString(16); };
  D.backup = () => {
    const db = load(), body = JSON.stringify({ docs: db.docs, unassigned: db.unassigned, theses: store.get('theses', null), ledger: store.get('ledger.v1', null) });
    const file = JSON.stringify({ kind: 'carat-capital-backup', schema: SCHEMA, at: nowIso(), use: 'The owner\u2019s own backup, not for distribution: saved pages keep figures from publishers whose sharing rights are not cleared (Data \u203a Sources and rights).', checksum: checksum(body), body: JSON.parse(body) }, null, 1);
    JXC.exp.save('carat-capital-backup-' + nowIso().slice(0, 10) + '.json', file, 'application/json');
    D.update(Object.keys(db.docs)[0] || '', () => {}); const db2 = load(); db2.backupAt = nowIso(); save(db2);
  };
  // Validate, preview, then merge: a document with the same ID and different content is kept as a copy, never overwritten.
  D.planRestore = text => {
    let j; try { j = JSON.parse(text); } catch (e) { return { error: 'That file is not JSON.' }; }
    if (!j || j.kind !== 'carat-capital-backup' || !j.body) return { error: 'That file is not a Carat Capital backup.' };
    if (j.schema > SCHEMA) return { error: 'The backup was written by a newer version (schema ' + j.schema + ').' };
    if (checksum(JSON.stringify(j.body)) !== j.checksum) return { error: 'The backup is damaged: its checksum does not match.' };
    const db = load(), plan = { add: [], same: [], conflict: [], unassigned: (j.body.unassigned || []).filter(a => !(db.unassigned || []).some(x => x.id === a.id)), at: j.at, body: j.body };
    for (const [id, d] of Object.entries(j.body.docs || {})) { const cur = db.docs[id]; if (!cur) plan.add.push(d); else if (JSON.stringify(cur.versions) === JSON.stringify(d.versions) && JSON.stringify(cur.dispositions) === JSON.stringify(d.dispositions)) plan.same.push(d); else plan.conflict.push(d); }
    return plan;
  };
  D.applyRestore = plan => {
    const db = load();
    for (const d of plan.add) db.docs[d.id] = d;
    for (const d of plan.conflict) { const id = uid('d'); db.docs[id] = Object.assign({}, d, { id, title: d.title + ' (from backup ' + day(plan.at) + ')' }); }
    db.unassigned = (db.unassigned || []).concat(plan.unassigned);
    const ok = save(db);
    if (ok && plan.body.ledger && JXC.ledger && JXC.ledger.mergeBackup) JXC.ledger.mergeBackup(plan.body.ledger);
    return ok;
  };

  /* ---------- Workspace > Library ---------- */
  JXC.define({ id: 'dcLib', code: 'LIB', title: 'Saved reports and decisions', keys: 'library saved notes briefs comparisons decisions review backup', w: 12, h: 12, minW: 6, minH: 6,
    render(ctx) {
      const bar = h('div.th-bar.dc-bar2'), box = h('div.scroll'); ctx.body.append(bar, box);
      let q = '', type = 'all', status = 'all';
      const draw = () => {
        clear(bar); clear(box); migrate();
        const docs = D.all().filter(d => (type === 'all' || d.type === type) && (status === 'all' || d.status === status) && (!q || (d.title + ' ' + (d.subject || '')).toLowerCase().includes(q.toLowerCase())))
          .sort((a, b) => String(b.updated || b.created).localeCompare(String(a.updated || a.created)));
        const inp = h('input.is-name', { type: 'search', placeholder: 'Title, issuer or market', value: q, 'aria-label': 'Search saved reports', oninput: () => { q = inp.value; draw(); setTimeout(() => { const i = bar.querySelector('input'); if (i) { i.focus(); i.setSelectionRange(q.length, q.length); } }, 0); } });
        bar.append(inp, JXC.select([['all', 'All types'], ...Object.entries(TYPES)], type, v => { type = v; draw(); }, 'Type'), JXC.select([['all', 'Any status'], ...Object.entries(STATUS)], status, v => { status = v; draw(); }, 'Status'),
          h('button.btn.sm', { type: 'button', onclick: () => D.backup() }, 'Back up'),
          h('button.btn.sm', { type: 'button', onclick: () => restore() }, 'Restore from backup'));
        const db = load(), due = D.all().filter(d => d.status === 'open' && d.review && d.review <= new Date().toISOString().slice(0, 10));
        box.append(h('p.dp-txt.muted', 'Stored in this browser’s local storage for this page’s address (' + location.protocol + '//' + (location.host || 'local file') + '), about ' + Math.round((D.bytes() || 0) / 1024) + ' KB. Last backup: ' + (db.backupAt ? day(db.backupAt) : 'never') + '. Nothing here is sent anywhere.' + (due.length ? ' Reviews due: ' + due.length + '.' : '')));
        if (!docs.length) box.append(JXC.empty('Nothing saved yet', 'Open a Supplier brief or an Investment note in Reports and press "Save version". Saved comparisons from Issuer and peers appear here too.'));
        else box.append(h('table.t.dc-t', h('thead', h('tr', ['Title', 'Type', 'Subject', 'Decided', 'Versions', 'Status', 'Next review', ''].map((c, i) => h(i < 3 || i === 5 ? 'th.l' : 'th', c)))),
          h('tbody', docs.map(d => { const L = d.versions[d.versions.length - 1]; return h('tr', h('td.l', h('b', d.title), h('div.muted', d.id)), h('td.l', TYPES[d.type] || d.type), h('td.l', d.subject || '–'), h('td.num', day(d.created)), h('td.num', String(d.versions.length)), h('td.l', STATUS[d.status] || d.status), h('td.num', d.review ? day(d.review) : '–'),
            h('td.l.dc-acts', L ? h('button.btn.sm', { type: 'button', onclick: () => D.open(d.id, L.v, 'original') }, 'Original') : null, h('button.btn.sm', { type: 'button', onclick: () => D.open(d.id, L ? L.v : null, 'latest') }, 'Latest'), h('button.btn.sm', { type: 'button', onclick: () => D.reviewDialog(d.id) }, 'Review'))); }))));
        const un = D.unassigned();
        if (un.length) {
          const sups = D.all().filter(d => d.type === 'supplier');
          box.append(h('h4.dc-h', 'Additions recovered from earlier builds (' + un.length + '): private, not in any report until you assign them'),
            h('table.t', h('tbody', un.map(a => h('tr', h('td.l', a.text, a.src && a.src.name ? h('div.muted', a.src.name + (a.src.url ? ' · ' + a.src.url : '')) : null, h('div.muted', 'From the ' + a.from + (a.iso ? ', ' + JXC.cname(a.iso) : '') + (a.at ? ', added ' + day(a.at) : ''))),
              h('td.l', sups.length ? JXC.select([['', 'Assign to…'], ...sups.map(d => [d.id, d.title])], '', v => { if (v && D.assign(a.id, v)) draw(); }, 'Assign to a supplier brief') : h('span.muted', 'Save a supplier brief to assign this')),
              h('td.l', h('button.btn.sm', { type: 'button', onclick: () => { if (D.discard(a.id)) draw(); } }, 'Discard')))))));
        }
        ctx.sub(docs.length + ' saved · ' + un.length + ' to review');
      };
      const restore = () => {
        const inp = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' } });
        inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; f.text().then(txt => {
          const plan = D.planRestore(txt);
          if (plan.error) { JXC.toast(plan.error); return; }
          D.dialog('Restore from backup of ' + day(plan.at), h('div', h('p', plan.add.length + ' new document(s) will be added; ' + plan.same.length + ' are already here unchanged; ' + plan.conflict.length + ' have the same ID but different content and will be added as copies, so nothing here is overwritten.'), plan.unassigned.length ? h('p', plan.unassigned.length + ' recovered addition(s) will be added to the review list.') : null, h('ul', [...plan.add, ...plan.conflict].slice(0, 12).map(d => h('li', d.title + ' (' + (TYPES[d.type] || d.type) + ', ' + d.versions.length + ' version' + (d.versions.length === 1 ? '' : 's') + ')')))),
            [['Restore', () => { if (D.applyRestore(plan)) { JXC.toast('Restored.'); draw(); } }, true]]);
        }); inp.remove(); };
        document.body.append(inp); inp.click();
      };
      draw(); ctx.on((s, keys) => { if (keys.includes('docs')) draw(); });
      return {};
    } });
  JXC.extraScreens.push({ id: 'library', tab: 'Library', name: 'Library of saved work', section: 'tools', before: 'theses', desc: 'Every saved supplier brief, investment note and comparison: open the original or the latest, record a review, back up and restore.',
    bands: [[12, ['dcLib', 12]]], opts: { filters: [] } });

  // Open a saved document in Reports, as its original version or as the latest evidence for the same question.
  D.open = (id, v, mode) => {
    const d = D.get(id); if (!d) return;
    const tpl = d.type === 'comparison' ? 'note' : d.type === 'market' ? 'market' : d.type;
    JXC.report.open(tpl, Object.assign({}, d.params || {}, { doc: id, v: v || null, mode: mode || 'latest' }));
  };

  // The toolbar on a report that belongs to a document: version, Original/Latest, save, rule, review. Never printed.
  D.bar = (opts) => {
    const { doc, mode, v, onSave, onRule, onMembership } = opts;
    const el = h('div.rpx-noprint.dc-bar');
    if (!doc) { el.append(...[h('span.muted', 'Not saved yet. '), h('button.btn.sm.primary', { type: 'button', onclick: () => onSave(true) }, 'Save as a new decision'), onRule ? h('button.btn.sm', { type: 'button', onclick: onRule }, 'Create or link rule') : null].filter(Boolean)); return el; }
    const L = doc.versions[doc.versions.length - 1], cur = v ? doc.versions.find(x => x.v === +v) : L;
    el.append(...[h('span', h('b', doc.title), ' · ', h('span.muted', doc.id), ' · version ' + (cur ? cur.v : '–') + ' of ' + doc.versions.length + (cur ? ', saved ' + day(cur.at) : '')),
      JXC.seg([['original', 'Original'], ['latest', 'Latest']], mode, m => D.open(doc.id, cur ? cur.v : null, m), 'Original or latest'),
      doc.versions.length > 1 ? JXC.select(doc.versions.map(x => [String(x.v), 'Version ' + x.v + ' · ' + day(x.at)]), String(cur ? cur.v : ''), x => D.open(doc.id, x, mode), 'Version') : null,
      mode === 'latest' ? h('button.btn.sm.primary', { type: 'button', onclick: () => onSave(false) }, 'Save as version ' + ((L ? L.v : 0) + 1)) : null,
      mode === 'latest' && onMembership ? h('button.btn.sm', { type: 'button', onclick: onMembership }, 'Refresh membership…') : null,
      onRule ? h('button.btn.sm', { type: 'button', onclick: onRule }, 'Create or link rule') : null,
      h('button.btn.sm', { type: 'button', onclick: () => D.reviewDialog(doc.id) }, 'Review'),
      h('label.dc-rev', 'Next review ', h('input.is-name', { type: 'date', value: doc.review || '', onchange: e => D.update(doc.id, d => { d.review = e.target.value || null; }) })),
      h('button.btn.sm', { type: 'button', title: 'Rename this decision (its ID stays the same)', onclick: () => { const t = window.prompt('New title', doc.title); if (t && t.trim()) { D.update(doc.id, d => { d.title = t.trim(); }); D.open(doc.id, cur ? cur.v : null, mode); } } }, 'Rename')].filter(Boolean));
    return el;
  };

  migrate();
})();
