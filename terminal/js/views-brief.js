/* Morning brief: the top of Home. Which dated changes are worth reading first, each with its evidence and the case against;
   the names on the watch list and why each is there; the releases due next; and every reading that is new, changed or
   removed since the previous data run. The numbers and the reading notes are written by the collector
   (collector/lib/brief-morning.mjs) from the data files; this file lays them out and ranks them for the chosen view.
   Investor view puts changes that move listed companies first; Merchant view puts prices, stock flows and trade routes first. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, store } = JXC;
  const D = JXC.data || {}, B = D.brief || {}, M = D.markets || { equities: [] }, ST = D.status || {};
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const plab = p => { const s = String(p || ''); let m; if ((m = /^(\d{4})-(\d{2})$/.exec(s))) return MON[+m[2] - 1] + ' ' + m[1]; if ((m = /^(\d{4})-Q([1-4])$/.exec(s))) return 'Q' + m[2] + ' ' + m[1]; if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return fmt.day(s); return s; };
  const DAY = 86400000;
  const pts = v => !isNum(v) ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + ' pts';

  /* ---------- the view and the ranking ---------- */
  const VIEWS = [['inv', 'Investor'], ['mer', 'Merchant']];
  const VIEW_NOTE = { inv: 'Investor view: changes that move listed producers, retailers and gold come first.', mer: 'Merchant view: prices, stock flows and trade routes come first.' };
  const view = () => JXC.state.briefView || store.get('brief.view', 'inv');
  const weight = (x, v) => x.score * (x.recency || 1) * ((x.aud || {})[v] || 1) * (x.fresh ? 1.4 : 1);
  const ranked = () => { const v = view(); return (B.signals || []).slice().sort((a, b) => weight(b, v) - weight(a, v)); };
  const setView = v => { store.set('brief.view', v); JXC.set({ briefView: v }); };

  /* ---------- trust on sight: kind, check state, freshness ---------- */
  const kindTag = k => k === 'market' ? h('span.tag.k-press', 'Market data') : JXC.kindTag(k);
  const checkEl = s => s.checked ? h('span.br-ok', { title: 'Re-read against the source on this date' }, '✓ re-checked ' + fmt.day(s.checked))
    : s.live ? h('span.muted', { title: 'Read by the daily data run from the publisher' }, 'live feed')
      : h('span.muted', { title: 'Read once from the release by a researcher; not yet re-checked' }, 'as the researcher read it');
  const freshTag = x => x.fresh ? h('span.tag.br-new', { title: 'A reading in this change arrived in the past seven days' }, 'New this week')
    : isNum(x.ageDays) && x.ageDays > 75 ? h('span.tag.br-bg', { title: 'Nothing newer from this source is on file yet' }, 'Background: period ended ' + x.ageDays + ' days ago')
      : h('span.tag', { title: 'The newest reading on file; it did not arrive this week' }, 'Latest on file');
  const srcLine = s => h('div.br-src', h('span', 'Source:'), JXC.srcLink(s.name, s.url), kindTag(s.kind), checkEl(s), s.released ? h('span.muted', 'released ' + fmt.day(s.released)) : null);

  // A change's figures as a table. Columns with nothing in them are left out.
  function figTable(x) {
    const keep = [0, 1, 2, 3].filter(j => j === 0 || j === 2 || x.rows.some(r => (j === 1 ? r.pT : r.cT)));
    // Every figure in the table opens its own observation: the row's size, month or line, never the story's first series.
    const open = ref => ref ? { tabindex: 0, role: 'button', title: 'Open this figure in the number inspector', onclick: ev => { ev.stopPropagation(); JXC.inspect(ref); }, onkeydown: ev => { if (ev.key === 'Enter') JXC.inspect(ref); } } : null;
    const R = (r, k) => r.refs && r.refs[k];
    const cell = (r, j) => j === 0 ? h('td.l', r.l) : j === 1 ? h('td.num' + (R(r, 'p') ? '.br-cell' : ''), open(R(r, 'p')), r.pT || '') : j === 2 ? h('td.num.br-now' + (R(r, 'n') ? '.br-cell' : ''), open(R(r, 'n')), r.nT) : h('td.num' + (R(r, 'c') ? '.br-cell' : ''), open(R(r, 'c')), r.cT || '');
    return h('table.t.br-t', h('thead', h('tr', keep.map(j => h(j ? 'th' : 'th.l', x.head[j] || '')))), h('tbody', x.rows.map(r => h('tr', keep.map(j => cell(r, j))))));
  }
  const tableOf = x => x ? ({ cols: [{ t: 'Figure', l: 1 }, { t: x.head[1] || 'Before' }, { t: x.head[2] || 'Latest' }, { t: x.head[3] || 'Change' }, { t: 'Unit', l: 1 }],
    rows: x.rows.map(r => [r.l, isNum(r.p) ? r.p : '', isNum(r.n) ? r.n : '', isNum(r.c) ? r.c : (r.cT || ''), r.unit || '']),
    lin: x.rows.map(r => { const ref = r.refs && r.refs.n, y = ref && JXC.ev ? JXC.ev.resolve(ref) : null; return y ? { src: y.publisher, url: y.url, kind: y.kind, dates: y.dates, checked: /^re-checked/.test(y.check || '') ? y.check.slice(12) : null, live: /live/.test(y.check || ''), restricted: y.restricted, sid: y.ref.id || y.ref.sym || y.key, oid: y.key } : { src: x.src.name, url: x.src.url, kind: x.src.kind, checked: x.src.checked || null, sid: x.id, oid: x.id + '@' + x.period + ':' + r.l }; }) }) : null;

  /* ---------- the comparison window and the reader's review progress ----------
     Since I last reviewed (per reader and role, set only by pressing "Mark reviewed"), the last successful refresh, or
     the past seven days. Opening the page never marks anything read. */
  const C0 = B.changes || {}, LR = C0.lastRun && C0.lastRun.run_id;
  const WINS = [['review', 'Since I last reviewed'], ['refresh', 'Last successful refresh'], ['week', 'Past seven days']];
  const win = () => JXC.state.briefWin || store.get('brief.window', 'review');
  const reviewed = () => store.get('review.' + view(), null);
  const nowT = () => (JXC.now ? JXC.now() : Date.now());
  function winInfo() {
    const w = win(), rv = reviewed();
    if (w === 'week') return { w, label: 'past seven days', test: x => Date.parse(x.at || x.d) > nowT() - 7 * DAY };
    if (w === 'review' && rv) return { w, label: 'your review on ' + fmt.stamp(rv.at), test: x => Date.parse(x.at || x.d) > Date.parse(rv.at) };
    return { w: 'refresh', label: (w === 'review' ? 'the last successful refresh (no review marked yet)' : 'the last successful refresh') + (C0.lastRun ? ', ' + fmt.stamp(C0.lastRun.started_utc) : ''), test: x => x.run === LR };
  }
  const inWin = () => { const W = winInfo(); return (C0.items || []).filter(x => x.run !== 'imported from brief-state' && W.test(x)); };
  const srcState = () => {
    // The same breakdown as the top bar and the ledger (JXC.feedHealth in evidence.js).
    const F = JXC.feedHealth(), src = F.healthy.concat(F.partial, F.failed, F.unchecked);
    return { src, failed: F.failed, part: F.partial, checked: F.recent, attention: F.attention, F };
  };

  /* ---------- BRH: Today ---------- */
  JXC.define({
    id: 'brHead', code: 'BRH', title: 'Today', kind: 'head', open: false, keys: 'brief today morning window review investor merchant', w: 12, h: 1, minW: 2, minH: 1,
    render(ctx) {
      const box = h('div.hd.br-hd'); ctx.body.append(box);
      const draw = () => {
        clear(box); const W = winInfo(), items = inWin(), S = srcState(), al = JXC.thesis && JXC.thesis.alerts ? JXC.thesis.alerts() : [];
        const fresh = items.filter(x => x.kind === 'new' || x.kind === 'added'), obsN = new Set(fresh.map(x => x.id)).size, rel = new Set(fresh.map(x => (x.src || '') + '|' + (x.url || x.period || x.d || ''))).size, rev = items.filter(x => x.kind === 'changed' || x.kind === 'removed').length;
        const seg = JXC.seg(VIEWS, view(), v => setView(v), 'Rank the brief for'); seg.title = VIEW_NOTE[view()];
        const wsel = JXC.select(WINS, win(), v => { store.set('brief.window', v); JXC.set({ briefWin: v }); }, 'Compare with');
        box.append(h('span.t', 'New in the data'), seg, wsel,
          h('span.br-hl', h('span', { title: obsN + ' observation' + (obsN === 1 ? '' : 's') + ' new to the database, from ' + rel + ' publication' + (rel === 1 ? '' : 's') }, h('b', String(rel)), ' publication' + (rel === 1 ? '' : 's') + (obsN !== rel ? ' (' + obsN + ' new observations)' : '')), h('span', h('b', String(rev)), ' revision' + (rev === 1 ? '' : 's')), (() => { const AS = alertSplit(); return h('span' + (AS.fresh.length ? '.br-rose' : ''), { title: AS.fresh.length + ' new since your review; ' + AS.active.length + ' still active from before' }, h('b', String(AS.fresh.length)), ' new alert' + (AS.fresh.length === 1 ? '' : 's') + (AS.active.length ? ' · ' + AS.active.length + ' still active' : '')); })(),
            h('button.br-src-btn', { type: 'button', title: 'Open Sources', onclick: () => JXC.grid.open('sources') }, h('b', String(S.checked.length)), ' of ' + S.src.length + ' sources checked', S.attention ? h('span.br-amber', ' · ' + S.attention + ' need attention') : null)),
          h('span.br-vw', h('button.btn.sm', { type: 'button', title: 'Record that you have read up to now, for the ' + (view() === 'mer' ? 'merchant' : 'investor') + ' view. Nothing is marked read until you press this.', onclick: () => { store.set('review.' + view(), { at: new Date(nowT()).toISOString(), pub: D.editions && D.editions.current && D.editions.current.id }); JXC.set({ briefReviewed: Date.now() }); JXC.toast('Marked reviewed.'); } }, 'Mark reviewed')));
        box.title = 'Compared with ' + W.label;
      };
      draw(); ctx.on((st, keys) => { if (keys.some(k => ['briefView', 'briefWin', 'briefReviewed', 'theses', 'briefPins'].includes(k))) draw(); });
      return {};
    },
  });

  /* ---------- BRN and BRS: what deserves attention, and the story opened ----------
     Order: alerts from your theses that fired; companies you watch that moved; revisions; new releases. Each line says
     why it is here. Fewer than three is fine. On a quiet day one sentence says so and the next release takes the space.
     Background stories are not headlines: they are listed below, labelled as such. */
  // Alerts: new since your last review (counted) versus still active (shown, not counted again). Uses the stable event log.
  function alertSplit() {
    const al = JXC.thesis && JXC.thesis.alerts ? JXC.thesis.alerts() : [], log = JXC.thesis && JXC.thesis.events ? JXC.thesis.events() : [], rv = reviewed(), since = rv ? Date.parse(rv.at) : 0;
    const fresh = [], active = [];
    for (const a of al) { const ids = new Set(a.t.rules.map(r => r.id)); const last = log.filter(e => ids.has(e.rule) && e.state === 'triggered').map(e => Date.parse(e.at)).sort().pop() || 0; (last > since ? fresh : active).push(a); }
    return { fresh, active };
  }
  // Saved decisions whose inputs changed in the window: the report, and which of its figures to look at.
  function affectedDecisions(items) {
    if (!JXC.docs) return [];
    const changed = new Map(); for (const x of items) changed.set(x.id, x);
    const out = [];
    for (const d of JXC.docs.all().filter(x => x.status === 'open' || x.status === 'unresolved')) {
      const L = d.versions[d.versions.length - 1]; if (!L) continue;
      const hits = (L.figs || []).filter(f => f[3] && f[3].sid && (changed.has(f[3].sid) || changed.has('rec:' + f[3].sid)));
      const ruleHit = (d.rules || []).some(r => { const st = JXC.thesis && JXC.thesis.ruleState ? JXC.thesis.ruleState(r.thesisId, r.ruleId) : null; return st && changed.has(st.rule.sid); });
      if (hits.length || ruleHit) out.push({ d, hits });
    }
    return out;
  }
  function headlines() {
    const out = [], sigs = ranked(), bySeries = new Map(), W = winInfo();
    for (const x of sigs) for (const id of x.series || []) bySeries.set(id, x);
    for (const x of sigs) for (const r of x.rows || []) for (const k of ['n', 'p']) { const ref = r.refs && r.refs[k]; if (ref && ref.k === 'record') bySeries.set('rec:' + ref.id, x); }
    // 1. Alerts.
    const AS = alertSplit();
    for (const a of AS.fresh) out.push({ key: 'th:' + a.t.id, kind: 'alert', tag: 'New alert', text: a.t.title + (a.fired ? ': ' + a.fired : ''), why: 'An alert you set has fired' + (a.st.incomplete && a.st.incomplete.length ? ' (some inputs missing)' : ''), thesis: a });
    // 1b. Your saved decisions that new evidence touches.
    for (const x of affectedDecisions(inWin())) out.push({ key: 'doc:' + x.d.id, kind: 'decision', tag: 'Your decision', text: x.d.title + ': ' + (x.hits.length ? x.hits.length + ' input' + (x.hits.length === 1 ? '' : 's') + ' changed (' + x.hits.slice(0, 2).map(f => f[0]).join('; ') + ')' : 'a linked rule\u2019s data changed') + '. Open it to see the affected figures and record a review.', why: 'Inputs of a saved decision changed since ' + winInfo().label, doc: x.d.id });
    // 2. Companies you watch that moved.
    for (const sym of pins()) { const e = (M.equities || []).find(q => q.s === sym); if (!e || e.stale || !isNum(e.chg) || Math.abs(e.chg) < 3) continue; out.push({ key: 'eq:' + sym, kind: 'watch', tag: 'Watched', text: e.n + ' ' + (e.chg > 0 ? 'up ' : 'down ') + Math.abs(e.chg).toFixed(1) + '% on ' + (e.ts ? fmt.day(new Date(e.ts * 1000).toISOString().slice(0, 10)) : 'the day'), why: 'A company you watch moved by 3% or more in a session', sym }); }
    // 3 and 4. Revisions, then releases, in the window. A release that carries a brief story leads with the story.
    const items = inWin(), seenSig = new Set(), groups = new Map();
    for (const x of items.filter(y => y.kind === 'changed' || y.kind === 'removed')) out.push({ key: 'chg:' + x.id + '|' + x.period, kind: 'revised', tag: x.kind === 'removed' ? 'Removed' : 'Revised', text: x.title + (x.period ? ', ' + plab(x.period) : '') + (x.kind === 'changed' ? ': ' + x.beforeT + ' → ' + x.nowT : ''), why: 'The value on file for that period changed since ' + W.label.replace(/,.*$/, ''), chg: x });
    for (const x of items.filter(y => y.kind === 'new' || y.kind === 'added')) {
      const sg = bySeries.get(x.id);
      if (sg) { if (seenSig.has(sg.id)) continue; seenSig.add(sg.id); out.push({ key: 'sig:' + sg.id, kind: 'new', tag: 'New release', text: sg.subject + ': ' + sg.title + ' (' + plab(sg.period) + (sg.prevPeriod ? ' against ' + plab(sg.prevPeriod) : '') + ')', why: 'A release received since ' + W.label.replace(/,.*$/, '') + ' carries this change', sig: sg }); continue; }
      const g = x.src || 'other'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(x);
    }
    for (const [g, xs] of groups) out.push(xs.length === 1 ? { key: 'chg:' + xs[0].id + '|' + xs[0].period, kind: 'new', tag: 'New reading', text: xs[0].title + (xs[0].period ? ', ' + plab(xs[0].period) : '') + ': ' + xs[0].nowT, why: 'Received since ' + W.label.replace(/,.*$/, ''), chg: xs[0] }
      : { key: 'grp:' + g, kind: 'new', tag: xs.length + ' new readings', text: g + ': ' + xs.slice(0, 3).map(x => x.title.replace(/\s*\(.*\)$/, '') + (x.period ? ' ' + plab(x.period) : '')).join('; ') + (xs.length > 3 ? '; …' : ''), why: 'Received since ' + W.label.replace(/,.*$/, '') + ', grouped by publisher', chg: xs[0], group: xs });
    const material = out.length;
    // Conditions still active from before your review: visible, not counted as new.
    for (const a of AS.active) out.push({ key: 'th:' + a.t.id, kind: 'active', tag: 'Still active', text: a.t.title + (a.fired ? ': ' + a.fired : ''), why: 'Triggered before your last review and still true' });
    if (!out.length) {
      const S = srcState(), due = (B.due || []).slice().sort((a, b) => String(a.expected).localeCompare(String(b.expected)))[0];
      out.push({ key: 'none', kind: 'none', tag: 'No new releases', text: 'No trade or price releases, revisions or alerts since ' + W.label + '.' + (S.attention ? ' Coverage: ' + S.attention + ' of ' + S.src.length + ' sources need attention, so this is not a complete check.' : ' ' + S.checked.length + ' of ' + S.src.length + ' sources were checked.') });
      const dueDocs = JXC.docs ? JXC.docs.all().filter(d => (d.status === 'open' || d.status === 'unresolved') && d.review && d.review <= new Date().toISOString().slice(0, 10)) : [];
      if (dueDocs.length) out.push({ key: 'due-docs', kind: 'decision', tag: 'Review due', text: dueDocs.length + ' saved decision' + (dueDocs.length === 1 ? '' : 's') + ' due for review: ' + dueDocs.slice(0, 2).map(d => d.title).join('; '), why: 'Review dates you set', doc: dueDocs[0].id });
      else if (JXC.docs && JXC.docs.all().some(d => d.status === 'open')) out.push({ key: 'open-docs', kind: 'next', tag: 'Open', text: JXC.docs.all().filter(d => d.status === 'open').length + ' open decisions in Workspace › Library; none due today', why: 'Your saved work' });
      if (due) out.push({ key: 'next', kind: 'next', tag: 'Next', text: due.what + ' for ' + plab(due.next) + ' from ' + due.who + ', usually out around ' + fmt.day(due.expected) + ' (an estimate)', why: 'The next scheduled release' });
    }
    return { list: out.slice(0, 3), material, rest: sigs.filter(sg => !out.slice(0, 3).some(o => o.sig && o.sig.id === sg.id)) };
  }
  const pickKey = () => JXC.state.briefPick || null;
  const TAGC = { decision: 'tag.br-rose', active: 'tag.br-bg', alert: 'tag.br-rose', watch: 'tag.br-amber', new: 'tag.br-new', revised: 'tag.br-amber', none: 'tag', next: 'tag.br-bg', background: 'tag.br-bg' };
  const partial = () => window.JXC_KNOWN_ON && !window.JXC_KNOWN_ON.full;
  const partialNote = () => JXC.empty('Not available for this date', 'The brief for ' + fmt.day(window.JXC_KNOWN_ON.date) + ' was not saved as a complete edition, so it is not shown rather than mixing days. Complete editions are kept for the past 14 days.');

  JXC.define({
    id: 'brNow', code: 'BRN', title: 'What deserves attention', keys: 'brief headlines new releases revisions alerts', w: 12, h: 3, minW: 4, minH: 2, open: false,
    render(ctx) {
      const box = h('div.br-hlns'); ctx.body.append(box);
      const draw = () => {
        clear(box);
        if (partial()) { box.append(partialNote()); ctx.sub(''); return; }
        const H = headlines(), cur = pickKey() || ((H.list.find(x => x.sig || x.chg || x.thesis) || {}).key);
        ctx.sub(H.material ? H.material + ' item' + (H.material === 1 ? '' : 's') + ' since ' + winInfo().label.replace(/,.*$/, '') : 'nothing new since ' + winInfo().label.replace(/,.*$/, ''));
        for (const it of H.list) box.append(h('button.br-hl1' + (it.key === cur ? '.on' : ''), { type: 'button', disabled: it.kind === 'none' || it.kind === 'next' ? true : null, 'aria-pressed': String(it.key === cur), title: it.why || '', onclick: () => it.doc && JXC.docs ? JXC.docs.open(it.doc, null, 'latest') : it.sym ? JXC.go({ sym: it.sym }) : JXC.set({ briefPick: it.key }) },
          h('span.' + TAGC[it.kind], it.tag), h('span.br-hlt', it.text), it.why ? h('span.br-why2', it.why) : null));
      };
      draw(); ctx.on((st, keys) => { if (keys.some(k => ['briefPick', 'briefView', 'briefWin', 'briefReviewed', 'theses', 'briefPins'].includes(k))) draw(); });
      return {};
    },
  });

  JXC.define({
    id: 'brStory', code: 'BRS', title: 'The story', keys: 'brief story evidence implication next check', w: 12, h: 7, minW: 4, minH: 4,
    render(ctx) {
      let shownSig = null;
      const draw = () => {
        clear(ctx.body); shownSig = null;
        if (partial()) { ctx.body.append(partialNote()); ctx.sub(''); return; }
        const H = headlines(), pk = pickKey(), bg = pk && /^sig:/.test(pk) ? ranked().find(z => 'sig:' + z.id === pk) : null;
        const it = H.list.find(o => o.key === pk && (o.sig || o.chg || o.thesis)) || (bg ? { key: pk, kind: 'background', tag: 'Background', sig: bg } : null) || H.list.find(o => o.sig || o.chg || o.thesis) || (ranked()[0] ? { key: 'sig:' + ranked()[0].id, kind: 'background', tag: 'Background', sig: ranked()[0] } : null);
        if (!it) { ctx.sub(''); ctx.body.append(JXC.empty('Nothing to open', '')); return; }
        const blk = (t, txt) => txt ? h('div.br-blk', h('div.br-bt', t), h('p', txt)) : null;
        if (it.thesis) {
          const r = it.thesis;
          ctx.sub('Alert · ' + r.t.title);
          ctx.body.append(h('div.br-story', h('div.br-ev', h('div.br-kick', h('span.' + TAGC.alert, 'Alert')), h('h3.br-ttl', r.t.title), h('p.br-lede', r.t.claim || ''), h('ul.br-rl', (r.st.r || []).map((e, i) => h('li', h('b', e.state + ': '), (r.t.rules[i] && e.s ? e.s.title : ''), e.shown ? ' · latest ' + plab(e.latest) + ', ' + e.shown : '', e.why ? ' · ' + e.why : ''))),
            h('div.br-acts2', h('button.btn.sm', { type: 'button', onclick: () => JXC.grid.open('theses') }, 'Open the thesis →'))),
            h('div.br-int', blk('Strongest contrary evidence', r.t.contrary), blk('Open question', r.t.question), blk('Next review', r.t.review ? fmt.day(r.t.review) : 'not set'))));
          return;
        }
        if (it.chg) {
          const c = it.chg, cref = /^rec:/.test(c.id) ? { k: 'record', id: c.id.slice(4) } : /^macro:/.test(c.id) ? { k: 'macro', id: c.id.slice(6), p: c.period } : { k: 'series', id: c.id, p: c.period }, ok = JXC.ev && JXC.ev.resolve(cref).ok;
          ctx.sub(it.tag + ' · ' + c.title);
          const list = it.group || [c];
          ctx.body.append(h('div.br-story', h('div.br-ev', h('div.br-kick', h('span.' + TAGC[it.kind], it.tag), h('span', 'received ' + fmt.stamp(c.at || c.d))), h('h3.br-ttl', it.group ? it.text : c.title + (c.period ? ', ' + plab(c.period) : '')),
            h('table.t.br-t', h('thead', h('tr', h('th.l', 'Reading'), h('th', 'Period'), h('th', 'Before'), h('th', 'Now'))), h('tbody', list.slice(0, 6).map(y => { const r = /^rec:/.test(y.id) ? { k: 'record', id: y.id.slice(4) } : { k: 'series', id: y.id, p: y.period }; return h('tr', h('td.l', y.title), h('td.num', y.period ? plab(y.period) : '–'), h('td.num', y.beforeT || '–'), h('td.num.br-now.br-cell', { tabindex: 0, onclick: () => JXC.inspect(r) }, y.nowT || '–')); }))),
            h('div.br-src', h('span', 'Source:'), c.url ? JXC.srcLink(c.src || 'source', c.url) : h('span', c.src || ''), kindTag(c.srcKind)),
            h('div.br-acts2', ok ? h('button.btn.sm', { type: 'button', onclick: () => JXC.inspect(cref) }, 'Inspect') : h('span.muted', 'No longer on file.'), ok && JXC.thesis ? h('button.btn.sm', { type: 'button', onclick: () => JXC.thesis.citeRef(cref) }, 'Save to thesis') : null)),
            h('div.br-int', blk('Why it is here', it.why), blk('Check next', 'Open the reading to see every edition of it and the release it came from.'))));
          return;
        }
        const x = it.sig; shownSig = x;
        ctx.sub((it.kind === 'background' ? 'Background · ' : it.tag + ' · ') + x.subject + ' · ' + plab(x.period));
        const pid = x.primary && x.primary.k === 'series' ? x.primary.id : null;
        ctx.body.append(h('div.br-story', h('div.br-ev',
          h('div.br-kick', it.kind === 'background' ? freshTag(x) : h('span.' + TAGC[it.kind], it.tag), x.prevPeriod ? h('span', plab(x.period) + ' against ' + plab(x.prevPeriod)) : h('span', plab(x.period))),
          h('h3.br-ttl', x.title), h('p.br-lede', x.lede), figTable(x),
          srcLine(x.src || {}),
          h('div.br-acts2',
            x.primary || (x.parts || []).length ? h('button.btn.sm', { type: 'button', title: x.primary ? 'Open the observation behind the headline' : 'This claim has several parts: open the list', onclick: () => x.primary ? JXC.inspect(x.primary) : JXC.inspectParts(x.parts, x.subject + ': ' + x.title) }, x.primary ? 'Inspect' : 'Inspect the ' + x.parts.length + ' parts') : null,
            JXC.thesis && x.primary ? h('button.btn.sm', { type: 'button', onclick: () => JXC.thesis.citeRef(x.primary) }, 'Save to thesis') : JXC.thesis && (x.parts || []).length ? h('button.btn.sm', { type: 'button', onclick: () => JXC.inspectParts(x.parts, 'Choose the part to save') }, 'Save a part') : null,
            JXC.thesis && JXC.thesis.addRule && (pid || ((x.parts || [])[0] || {}).k === 'series') ? h('button.btn.sm', { type: 'button', title: 'Add an alert rule on this run to your open thesis', onclick: () => JXC.thesis.addRule(pid || x.parts[0].id) }, 'Set alert') : null,
            JXC.report && JXC.report.supplier && (x.track === 'nat' || x.track === 'lab' || x.track === 'all') ? h('button.btn.sm', { type: 'button', onclick: () => JXC.report.supplier(x) }, 'Add to supplier brief') : null,
            x.go ? h('button.btn.sm', { type: 'button', onclick: () => JXC.go(x.go) }, 'Evidence screen →') : null)),
          h('div.br-int', blk('What it could mean', x.means), blk('What argues against it', x.against), blk('What would change the view', x.would), blk('Next release', x.next))));
        ctx.tableChanged();
      };
      draw(); ctx.on((st, keys) => { if (keys.some(k => ['briefPick', 'briefView', 'briefWin', 'briefReviewed', 'theses'].includes(k))) draw(); });
      return { table: () => tableOf(shownSig), evidence: () => shownSig ? { title: shownSig.subject + ': ' + shownSig.title, shows: shownSig.lede, period: plab(shownSig.period) + (shownSig.prevPeriod ? ' against ' + plab(shownSig.prevPeriod) : ''), method: [shownSig.means, 'Against: ' + shownSig.against].join(' '), sources: [{ name: shownSig.src.name, url: shownSig.src.url, kind: shownSig.src.kind, check: shownSig.src.checked ? 're-checked ' + shownSig.src.checked : shownSig.src.live ? 'live feed' : 'as the researcher read it' }] } : null };
    },
  });

  /* ---------- the reference section: the standing figures, one line each, collapsed into one card ---------- */
  JXC.define({
    id: 'brRef', code: 'BRR', title: 'Reference: the industry at a glance', keys: 'reference standing figures markets trade one line', w: 12, h: 6, minW: 4, minH: 3,
    render(ctx) {
      const box = h('div.scroll'); ctx.body.append(box);
      const rich = text => String(text).split('*').map((part, i) => i % 2 ? h('b', part) : part);
      for (const it of B.items || []) box.append(h('div.br-mi' + (it.go ? '.click' : ''), it.go ? { tabindex: 0, role: 'button', onclick: () => JXC.go(it.go), onkeydown: e => { if (e.key === 'Enter') JXC.go(it.go); } } : null, h('div.br-mt', rich(it.text))));
      ctx.sub('Background, not new: the latest level of each measure. The full dashboards are in their sections.');
      ctx.foot(h('span', 'Computed from the data files at the last refresh. Click a line for its screen.'));
      return {};
    },
  });

  /* ---------- BRW: watch list ---------- */
  const pins = () => store.get('brief.watch', []);
  const togglePin = s => { const p = pins(), i = p.indexOf(s); if (i >= 0) p.splice(i, 1); else p.push(s); store.set('brief.watch', p); JXC.set({ briefPins: p.join(',') }); };
  const segM1 = k => {
    const I = M.indices && M.indices.series && M.indices.series[k], n = M.indices && M.indices.days ? M.indices.days.length - 1 : -1;
    if (!I || n < 0 || ((M.indices.counts || {})[k] || 0) < 5) return null; const a = I[n], b = I[Math.max(0, n - 21)]; return isNum(a) && isNum(b) && b ? (a / b - 1) * 100 : null;
  };
  function watchRows() {
    const P = new Set(pins()), now = JXC.now ? JXC.now() : Date.now(), out = [];
    for (const e of M.equities || []) {
      if (e.stale || !isNum(e.px)) continue;
      const gm = segM1(e.seg), rel = e.perf && isNum(e.perf.m1) && isNum(gm) ? e.perf.m1 - gm : null;
      const et = e.earn ? Date.parse(e.earn) : NaN, soon = isFinite(et) && et >= now - DAY && et - now < 21 * DAY;
      const hi = isNum(e.hi52) && e.px >= e.hi52 * 0.99, lo = isNum(e.lo52) && e.px <= e.lo52 * 1.01;
      const why = [];
      if (isNum(e.chg) && Math.abs(e.chg) >= 3) why.push((e.chg > 0 ? 'Up ' : 'Down ') + Math.abs(e.chg).toFixed(1) + '% in a day');
      if (isNum(rel) && Math.abs(rel) >= 15) why.push((rel > 0 ? 'Ahead of' : 'Behind') + ' its group by ' + Math.abs(rel).toFixed(0) + ' pts over a month');
      if (hi) why.push('Within 1% of its 52-week high'); if (lo) why.push('Within 1% of its 52-week low');
      if (soon) why.push('Results ' + (et - now < DAY ? 'due now' : 'in ' + Math.ceil((et - now) / DAY) + ' days') + (e.earnEst ? ' (tentative date)' : ''));
      const pinned = P.has(e.s);
      if (!pinned && !why.length) continue;
      out.push({ e, gm, rel, why, pinned, score: (pinned ? 1e4 : 0) + Math.abs(e.chg || 0) + Math.abs(rel || 0) * 0.3 + (soon ? 6 : 0) + (hi || lo ? 3 : 0) });
    }
    return out.sort((a, b) => b.score - a.score);
  }
  JXC.define({
    id: 'brWatch', code: 'BRW', title: 'Watch list', keys: 'watch list watched names companies exceptions triggers results', w: 7, h: 7, minW: 4, minH: 3,
    render(ctx) {
      let rows = [];
      const list = h('datalist#br-eq', (M.equities || []).filter(e => !e.stale).map(e => h('option', { value: e.n + ' (' + e.s + ')' })));
      const add = h('input.br-add', { type: 'text', list: 'br-eq', placeholder: 'Add a company to watch', 'aria-label': 'Add a company to the watch list',
        onchange: ev => { const m = /\(([^()]+)\)\s*$/.exec(ev.target.value); if (m && (M.equities || []).some(e => e.s === m[1]) && !pins().includes(m[1])) togglePin(m[1]); ev.target.value = ''; } });
      const box = h('div.scroll'); ctx.body.append(h('div.br-wbar', add, list), box);
      const draw = () => {
        rows = watchRows(); clear(box);
        const n = pins().length;
        ctx.sub(n ? n + ' watched, then notable moves' : 'Notable moves; star a name to keep it here');
        if (!rows.length) { box.append(JXC.empty('Nothing to flag', 'No watched name and no listed company moved enough to list.')); return; }
        const tr = r => {
          const e = r.e, d = e.ts ? new Date(e.ts * 1000).toISOString().slice(0, 10) : null;
          return h('tr.click', { onclick: ev => { if (!ev.target.closest('button')) JXC.go({ sym: e.s }); } },
            h('td.l.br-star', h('button.br-pin' + (r.pinned ? '.on' : ''), { type: 'button', 'aria-pressed': String(r.pinned), title: r.pinned ? 'Stop watching' : 'Watch this company', onclick: () => togglePin(e.s) }, r.pinned ? '★' : '☆')),
            h('td.l', h('span.nm', e.n), h('span.sy', e.s)),
            h('td.num', { title: 'Close in ' + e.ccy + (d ? ' on ' + d : '') }, fmt.px(e.px) + ' ' + (e.ccy || ''), d ? h('div.br-d', fmt.day(d)) : null),
            h('td.num', JXC.delta(e.chg)),
            h('td.num', { title: isNum(r.rel) ? 'Share ' + fmt.pct(e.perf.m1) + ', its group (' + e.seg + ', equal weight) ' + fmt.pct(r.gm) : '' }, pts(r.rel)),
            h('td.num', e.earn ? fmt.day(e.earn) + (e.earnEst ? ' ?' : '') : '–'),
            h('td.l.br-why', r.why.join('; ') || 'Watched'));
        };
        box.append(h('table.t.br-wt', h('thead', h('tr', h('th.l', ''), h('th.l', 'Company'), h('th', 'Close'), h('th', 'Day, local'), h('th', { title: 'One-month change minus its group\'s, in percentage points' }, 'Month against group'), h('th', 'Next results'), h('th.l', 'Why it is here'))),
          h('tbody', rows.slice(0, 18).map(tr))), ...(rows.length > 18 ? [h('div.br-more.muted', 'and ' + (rows.length - 18) + ' more in the table behind this card')] : []));
        ctx.tableChanged();
      };
      draw();
      ctx.on((s, keys) => { if (keys.includes('briefPins')) draw(); });
      ctx.foot(h('span', 'Source: Yahoo Finance closes in local currency. A group is the equal-weight basket of its peers on file. "?" marks a results date the provider estimated.'));
      return { table: () => ({ cols: [{ t: 'Company', l: 1 }, { t: 'Ticker', l: 1 }, { t: 'Currency', l: 1 }, { t: 'Close' }, { t: 'Day %' }, { t: 'Month %' }, { t: 'Group month %' }, { t: 'Next results', l: 1 }, { t: 'Why', l: 1 }],
        rows: rows.map(r => [r.e.n, r.e.s, r.e.ccy, r.e.px, r.e.chg, r.e.perf ? r.e.perf.m1 : '', isNum(r.gm) ? r.gm : '', r.e.earn ? r.e.earn + (r.e.earnEst ? ' (tentative)' : '') : '', r.why.join('; ')]) }) };
    },
  });

  /* ---------- BRD: releases due ---------- */
  const DUE_TAG = { expected: ['Not yet due', 'tag'], 'due now': ['Due now', 'tag.br-amber'], 'later than usual': ['Later than usual', 'tag.br-rose'] };
  const feedText = d => !d.check ? 'read by hand from each release' : !d.check.ok ? 'last check failed' : d.check.state === 'partial' ? 'feed partly working' : 'live feed working';
  JXC.define({
    id: 'brDue', code: 'BRD', title: 'Releases due', keys: 'releases due calendar expected next publication late', w: 5, h: 7, minW: 3, minH: 3,
    render(ctx) {
      const due = B.due || [];
      if (!due.length) { ctx.body.append(JXC.empty('No release dates yet', 'They are worked out at the end of each data run.')); return {}; }
      ctx.sub(due.filter(d => d.state !== 'expected').length + ' due now or late, ' + due.length + ' sources');
      ctx.body.append(h('div.scroll', h('table.t.br-dt', h('thead', h('tr', h('th.l', 'Release'), h('th', 'On file'), h('th', 'Next'), h('th', 'Usually out'), h('th.l', 'State'))),
        h('tbody', due.map(d => { const t = DUE_TAG[d.state] || DUE_TAG.expected; return h('tr',
          h('td.l', h('div', d.what), h('div.br-d', d.who + ' · ', h('span' + (d.check && !d.check.ok ? '.br-rose' : d.check && d.check.state === 'partial' ? '.br-amber' : ''), feedText(d)))),
          h('td.num', plab(d.last)), h('td.num', plab(d.next)), h('td.num', { title: 'An estimate: the end of the period plus the publisher’s usual delay' }, '~' + fmt.day(d.expected)),
          h('td.l', h('span.' + t[1], t[0]))); })))));
      // Blocked checks: alert rules that cannot be evaluated, with what is missing.
      const blocked = []; if (JXC.thesis && JXC.thesis.blocked) for (const b of JXC.thesis.blocked()) blocked.push(b);
      if (blocked.length) ctx.body.append(h('div.dp-txt', h('h4', 'Blocked checks (' + blocked.length + ')'), ...blocked.slice(0, 6).map(b => h('p', h('b', b.title + ': '), b.why))));
      ctx.foot(h('span', 'Expected dates are estimates: the period’s end plus each publisher’s usual delay. Publishers can move them. "Later than usual" means nothing newer was found at the last run.'));
      return { table: () => ({ cols: [{ t: 'Release', l: 1 }, { t: 'Publisher', l: 1 }, { t: 'Last period on file', l: 1 }, { t: 'Next period', l: 1 }, { t: 'Usually out (estimate)', l: 1 }, { t: 'State', l: 1 }, { t: 'Feed', l: 1 }],
        rows: due.map(d => [d.what, d.who, d.last, d.next, d.expected, d.state, feedText(d)]) }) };
    },
  });

  /* ---------- BRC: what changed on file since the last data run ---------- */
  const KIND = { new: 'New reading', changed: 'Changed on file', removed: 'Removed', added: 'New run' };
  const snoozeKey = x => [x.id, x.period, x.kind, x.d].join('|');
  const snoozed = () => { const s = store.get('brief.snooze', {}), now = Date.now(); let dirty = false; for (const k of Object.keys(s)) if (s[k] < now) { delete s[k]; dirty = true; } if (dirty) store.set('brief.snooze', s); return s; };
  JXC.define({
    id: 'brChanges', code: 'BRC', title: 'New, changed and removed readings', keys: 'changes revisions new readings removed withdrawn since last run', w: 7, h: 7, minW: 4, minH: 3,
    render(ctx) {
      const C = B.changes || { items: [], newest: [] };
      const box = h('div.scroll'); ctx.body.append(box);
      let shown = [], showAll = false;
      const draw = () => {
        clear(box); const sz = snoozed();
        // Runs followed from the number inspector come first, starred.
        const fol = new Set(store.get('follow', []));
        const W = winInfo(), inw = new Set(inWin().map(x => snoozeKey(x)));
        const items = (C.items || []).filter(x => showAll || !sz[snoozeKey(x)]).sort((a, b) => (fol.has(b.id) ? 1 : 0) - (fol.has(a.id) ? 1 : 0) || (inw.has(snoozeKey(b)) ? 1 : 0) - (inw.has(snoozeKey(a)) ? 1 : 0));
        const hidden = (C.items || []).length - items.length;
        if (C.baseline || !(C.items || []).length) {
          box.append(h('div.br-note', C.baseline ? 'This is the first data run with the brief, so there is nothing to compare yet. From the next run (the daily run is at 07:30) every reading that is new, changed or removed is listed here. Below, as background, are the newest readings on file.'
            : 'No reading is new, changed or removed since ' + fmt.day(C.since) + '. Below, as background, are the newest readings on file.'));
          shown = (C.newest || []).map(x => Object.assign({ kind: 'background' }, x));
          box.append(h('table.t.br-ct', h('thead', h('tr', h('th.l', 'Reading'), h('th', 'Period'), h('th', 'Value'), h('th.l', 'Source'))),
            h('tbody', shown.map(x => h('tr', h('td.l', x.title), h('td.num', plab(x.period)), h('td.num', x.nowT), h('td.l', JXC.srcLink(x.src || 'source', x.url), ' ', kindTag(x.srcKind)))))));
          ctx.sub('Background: newest readings on file');
        } else {
          shown = items;
          ctx.sub(inw.size + ' since ' + W.label.replace(/,.*$/, '') + ' · ' + (C.items || []).length + ' in 60 days' + (hidden ? ', ' + hidden + ' snoozed' : ''));
          box.append(h('table.t.br-ct', h('thead', h('tr', h('th.l', 'Seen'), h('th.l', 'Reading'), h('th', 'Period'), h('th', 'Before'), h('th', 'Now'), h('th.l', 'What happened'), h('th.l', ''))),
            h('tbody', items.map(x => h('tr' + (sz[snoozeKey(x)] ? '.br-snz' : ''),
              h('td.l.br-d', { title: 'Received by Carat Capital ' + (x.at ? fmt.stamp(x.at) : fmt.day(x.d)) + (inw.has(snoozeKey(x)) ? ' (in your comparison window)' : '') }, (inw.has(snoozeKey(x)) ? '● ' : '') + fmt.day(x.d)), h('td.l', fol.has(x.id) ? h('span', { title: 'A run you follow' }, '★ ') : null, x.title, h('div.br-d', x.src || '')), h('td.num', x.period ? plab(x.period) : '–'),
              h('td.num', x.beforeT || ''), h('td.num.br-now', x.nowT || ''),
              h('td.l', h('span.tag' + (x.kind === 'removed' ? '.br-rose' : x.kind === 'changed' ? '.br-amber' : '.br-new'), (x.kind === 'removed' && !x.period ? 'Run removed' : KIND[x.kind]) + (x.kind === 'added' && x.n ? ', ' + x.n + ' readings' : '')), ' ', kindTag(x.srcKind)),
              h('td.l.br-acts', x.url ? JXC.srcLink('Open evidence', x.url) : null,
                x.period && JXC.series && JXC.series.get(x.id) ? h('button.linkbtn', { type: 'button', title: 'Open the number inspector', onclick: () => JXC.inspect(x.id, x.period) }, 'Inspect') : null,
                x.period && JXC.thesis && JXC.series && JXC.series.get(x.id) ? h('button.linkbtn', { type: 'button', title: 'Save to the open thesis', onclick: () => JXC.thesis.cite(x.id, x.period) }, 'Save to thesis') : null,
                h('button.btn.sm', { type: 'button', title: 'Hide this line for seven days', onclick: () => { const s = snoozed(), k = snoozeKey(x); if (s[k]) delete s[k]; else s[k] = Date.now() + 7 * DAY; store.set('brief.snooze', s); draw(); } }, sz[snoozeKey(x)] ? 'Unsnooze' : 'Snooze')))))));
          if (hidden && !showAll) box.append(h('button.btn.sm.br-more', { type: 'button', onclick: () => { showAll = true; draw(); } }, 'Show ' + hidden + ' snoozed'));
        }
        ctx.tableChanged();
      };
      draw();
      ctx.on((st, keys) => { if (keys.some(k => ['follows', 'briefWin', 'briefReviewed', 'briefView'].includes(k))) draw(); });
      ctx.foot(h('span', '"Changed on file" means the value stored for that period differs from the last run: a publisher revision or a correction here. '), h('button.btn.sm', { type: 'button', onclick: () => JXC.grid.open('signals') }, 'Show news coverage →'));
      return { table: () => ({ cols: [{ t: 'Seen', l: 1 }, { t: 'Reading', l: 1 }, { t: 'Period', l: 1 }, { t: 'Before' }, { t: 'Now' }, { t: 'Unit', l: 1 }, { t: 'What happened', l: 1 }, { t: 'Source', l: 1 }, { t: 'Link', l: 1 }],
        rows: shown.map(x => [x.d || '', x.title, x.period || '', isNum(x.before) ? x.before : '', isNum(x.now) ? x.now : '', x.unit || '', KIND[x.kind] || 'Background', x.src || '', x.url || '']) }) };
    },
  });

  /* ---------- BRM: the other dated changes, ranked ---------- */
  JXC.define({
    id: 'brMore', code: 'BRM', title: 'Background: latest on file', keys: 'brief more changes ranked', w: 5, h: 7, minW: 3, minH: 3,
    render(ctx) {
      const box = h('div.scroll'); ctx.body.append(box);
      let rest = [];
      const draw = () => {
        clear(box); rest = headlines().rest;
        ctx.sub(rest.length ? 'Not new since the last run · ranked for the ' + (view() === 'mer' ? 'merchant' : 'investor') + ' view' : '');
        if (!rest.length) { box.append(JXC.empty('Nothing more', 'Every dated change is in the lead cards.')); return; }
        rest.forEach(x => box.append(h('div.br-mi.click', { tabindex: 0, role: 'button', title: 'Open this story above', onclick: ev => { if (!ev.target.closest('a')) JXC.set({ briefPick: 'sig:' + x.id }); }, onkeydown: ev => { if (ev.key === 'Enter') JXC.set({ briefPick: 'sig:' + x.id }); } },
          h('div.br-kick', h('span', x.subject), h('span.br-dot', '·'), h('span', plab(x.period)), freshTag(x)),
          h('div.br-mt', x.title),
          h('div.br-src', JXC.srcLink(x.src.name, x.src.url), kindTag(x.src.kind), checkEl(x.src)))));
        ctx.tableChanged();
      };
      draw();
      ctx.on((s, keys) => { if (keys.includes('briefView') || keys.includes('theses')) draw(); });
      ctx.foot(h('span', 'Order: how much the change matters to the view, how recent its period is, and whether a reading arrived this week. The rules are in collector/lib/brief-morning.mjs.'));
      return { table: () => ({ cols: [{ t: 'Subject', l: 1 }, { t: 'Period', l: 1 }, { t: 'Change', l: 1 }, { t: 'Source', l: 1 }, { t: 'Kind', l: 1 }], rows: rest.map(x => [x.subject, x.period, x.title, x.src.name, x.src.kind]) }) };
    },
  });

  /* ---------- the heading over the standing figures ---------- */
  JXC.define({ id: 'hdBack', code: 'HDG', title: 'Background', kind: 'head', open: false, keys: '', w: 12, h: 1, minW: 2, minH: 1,
    render(ctx) { ctx.body.append(h('div.hd', h('span.t', 'Reference'), h('span.x', 'Background, not new: standing figures for each part of the chain. The brief above is what changed.'))); return {}; } });
})();
