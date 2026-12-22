/* "Known on": show the researched figures as they stood on an earlier day. Runs before any screen is built: if a past
   date is chosen (address #knownOn=2026-12-20, or the picker in the top bar), every revision the store of record logged
   after that day is undone in the loaded data, newest first, so every card, chart and export sees that edition.
   Covered: researched runs and figures, the US price series and the four key trade lines the store watches; headlines
   after the day are hidden and index and price histories stop at the day. For the past 14 days the day's complete
   brief, feed status and market quotes are loaded too. Other trade lines stay as today's, and the banner says so. */
(function () {
  'use strict';
  const D = window.JXC_DATA || {}, E = D.editions;
  // Is the loaded set one publication? Each data file names the publication that wrote it; the editions file lists
  // which publication each file should come from. Any difference means a publication was interrupted.
  (function () {
    const files = (E && E.current && E.current.files) || null, st = window.JXC_PUB || {};
    const mixed = files ? Object.keys(files).filter(k => { const want = /^unstamped/.test(files[k]) ? undefined : files[k]; return st['pub:' + k] !== want; }) : [];
    window.JXC_EDITION_STATE = { id: E && E.current ? E.current.id : null, obsRun: E && E.current ? E.current.obsRun : null, mixed, complete: !!files && !mixed.length };
  })();
  let want = null;
  try { const m = /[#&?]knownOn=(\d{4}-\d{2}-\d{2})/.exec(location.href); want = m ? m[1] : JSON.parse(localStorage.getItem('jxc.knownOn') || 'null'); } catch (e) { want = null; }
  window.JXC_KNOWN_ON = null;
  if (!E || !want || !/^\d{4}-\d{2}-\d{2}$/.test(want)) return;
  const cut = Date.parse(want + 'T23:59:59.999Z');
  if (!isFinite(cut) || cut >= Date.parse(E.current.at)) return;          // today or later: nothing to undo
  const early = cut < Date.parse(E.first);                                 // before the store began: the first edition is the earliest known
  const inForce = (E.editions || []).filter(e => Date.parse(e.at) <= cut).pop() || (E.editions || [])[0] || null;

  // Where each kind of series lives in the loaded data.
  const PF = (D.profiles && D.profiles.series) || [], RECS = (D.research && D.research.records) || [], MAC = (D.macro && D.macro.series) || {}, T = D.trade || {};
  const byId = new Map(PF.map(s => [s.id, s])), recById = new Map(RECS.map(r => [r.id, r]));
  const setPoint = (pts, p, v) => { const i = pts.findIndex(x => String(x[0]) === String(p)); if (v == null) { if (i >= 0) pts.splice(i, 1); } else if (i >= 0) pts[i][1] = v; else pts.push([p, v]); };
  function apply(id, p, v, wholeGone) {
    if (id.startsWith('rec:')) { const r = recById.get(id.slice(4)); if (!r) return false; if (wholeGone) { r.value = null; r.knownOnHidden = true; } else r.value = v; return true; }
    if (id.startsWith('macro:')) { const s = MAC[id.slice(6)]; if (!s || !s.pts) return false; if (wholeGone) s.pts.length = 0; else setPoint(s.pts, p, v); return true; }
    if (id.startsWith('trade:')) { const [, cmd, flow, iso] = id.split(':'); const m = (((T.monthly || {})[cmd] || {})[flow] || {})[iso]; const i = (T.months || []).indexOf(p); if (!m || i < 0) return false; m.v[i] = v == null ? null : v; return true; }
    const s = byId.get(id); if (!s) return false;
    if (wholeGone) { s.points = []; s.knownOnHidden = true; } else setPoint(s.points, p, v);
    return true;
  }
  let undone = 0, missed = 0;
  const later = (E.revisions || []).filter(r => Date.parse(r[1]) > cut).sort((a, b) => b[1].localeCompare(a[1]));
  for (const [, , id, p, change, oldV] of later) {
    let done = false;
    if (change === 'new') done = apply(id, p, null);                       // not published yet on that day
    else if (change === 'changed') done = apply(id, p, oldV);              // the value as it then stood
    else if (change === 'removed' || change === 'run-removed') done = oldV != null ? apply(id, p, oldV) : false;   // back as it was
    else if (change === 'added') done = apply(id, p, null, true);          // the whole run arrived later
    if (done) undone++; else missed++;
  }
  // Keep the US price series' own summaries in step with the points now shown.
  for (const s of Object.values(MAC)) {
    if (!s || !s.pts || !s.pts.length) continue;
    s.pts.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
    const L = s.pts[s.pts.length - 1]; s.last = { d: L[0], v: L[1] };
    const y = String(+String(L[0]).slice(0, 4) - 1) + String(L[0]).slice(4), Y = s.pts.find(x => x[0] === y);
    s.yoy = Y && Y[1] ? (L[1] / Y[1] - 1) * 100 : null;
  }
  window.JXC_KNOWN_ON = { date: want, edition: inForce ? inForce.id : null, early, undone, missed, cut, cutDay: Math.floor(cut / 864e5), full: false, loaded: false, later: [] };

  // Headlines published after the day are not shown; the daily index history stops at the day.
  if (D.news && D.news.items) D.news.items = D.news.items.filter(i => !i.d || Date.parse(i.d) <= cut);
  const ix = D.markets && D.markets.indices;
  if (ix && ix.days) { const k = ix.days.filter(d => d <= window.JXC_KNOWN_ON.cutDay).length; ix.days = ix.days.slice(0, k); for (const key of Object.keys(ix.series || {})) if (Array.isArray(ix.series[key])) ix.series[key] = ix.series[key].slice(0, k); }

  // A complete edition for the day (data/editions/day-YYYY-MM-DD.js, written by the collector): every page file as it stood
  // at the end of that day. Files that differ from today's are loaded from shared copies (data/editions/f-<hash>.js) before
  // any screen is built, so filings, accounts, trade, research, sources, the brief and quotes all come from that edition.
  // Afterwards every page file is checked: if any still comes from a later publication, the view is not certified and the
  // banner and exports name the files.
  const atOf = id => { if (!id) return null; const e = (E.editions || []).find(x => x.id === id); return e ? e.at : /^\d{4}-\d{2}-\d{2}T/.test(id) ? id : null; };
  // A file that cannot be shown as it stood that day is blanked, not left at its later value: numbers become empty, text
  // (links included) becomes empty, lists become empty. Screens then show "not on file", and nothing later can leak.
  const blank = v => Array.isArray(v) ? [] : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).map(k => [k, blank(v[k])])) : typeof v === 'string' ? '' : typeof v === 'number' ? null : v;
  // Without a saved day, only research figures rebuilt from the revision log are reproducible; everything else is withheld.
  const REBUILT = new Set(['profiles', 'research', 'macro']);
  const CURRENT_TERMS = new Set(['rights']);
  // dayFiles: the page files the saved day lists. A file the day does not list at all did not exist then (added in a later
  // release): it is left empty, which is exactly how that day looked, and named as absent rather than as a failure.
  function verify(problems, dayFiles) {
    const K = window.JXC_KNOWN_ON, pubs = window.JXC_PUB || {}, keys = Object.keys((E.current && E.current.files) || {}), chosen = atOf(K.edition);
    const why = Object.assign({}, problems || {}), absent = {};
    for (const k of keys) {
      if (why[k]) continue;
      if (CURRENT_TERMS.has(k)) continue;   // sharing rights: today's terms always apply, also to an earlier day
      if (K.loaded && dayFiles && !(k in dayFiles)) { absent[k] = 'did not exist on that day'; continue; }
      if (!K.loaded) { if (!(REBUILT.has(k) && !K.early)) why[k] = 'no saved edition for that day'; continue; }
      const a = atOf(pubs['pub:' + k]); if (!chosen || (a && a > chosen)) why[k] = 'comes from a later edition';
    }
    for (const k of [...Object.keys(why), ...Object.keys(absent)]) if (D[k] !== undefined) D[k] = blank(D[k]);
    K.withheld = why; K.later = Object.keys(why); K.absent = absent;
    K.full = !!K.loaded && !K.later.length;
  }
  window.JXC_APPLY_EDITION = function () {
    const ed = (window.JXC_EDITIONS || {})[want], K = window.JXC_KNOWN_ON, problems = {};
    if (ed) {
      // Older day files carried only the brief, feed status and quotes.
      if (ed.brief) D.brief = ed.brief;
      if (ed.status) D.status = ed.status;
      if (ed.markets) { const keep = D.markets && D.markets.indices; D.markets = Object.assign({}, ed.markets, { indices: keep }); }
      // A saved copy counts only if it ran (it replaced the data object) and its own hash is the one the day lists.
      const before = window.JXC_DAY_BEFORE || {}, fsha = window.JXC_FSHA || {};
      for (const [k, x] of Object.entries(ed.files || {})) {
        if (!x || !x.f) continue;
        const ran = (k in before) && window.JXC_DATA && window.JXC_DATA[k] !== before[k];
        if (!ran) { problems[k] = 'the saved copy is missing or could not be read'; continue; }
        if (x.sha && fsha[k] !== x.sha) { problems[k] = 'the saved copy does not match that day\u2019s edition'; continue; }
        if (x.pub) (window.JXC_PUB = window.JXC_PUB || {})['pub:' + k] = x.pub;
      }
      window.JXC_DAY_PX = ed.px || null;
      K.edition = ed.run || K.edition; K.loaded = true;
    }
    verify(problems, ed && ed.files);
  };
  const day = (E.days || []).find(d => d.day === want);
  if (day) {
    window.JXC_LOAD_DAY = function () {
      const ed = (window.JXC_EDITIONS || {})[want]; if (!ed || !ed.files) return;
      const list = Object.entries(ed.files).filter(([, x]) => x && x.f); window.JXC_DAY_BEFORE = Object.fromEntries(list.map(([k]) => [k, (window.JXC_DATA || {})[k]]));
      const tags = list.map(([, x]) => '<script src="data/editions/' + x.f + '"><\/script>').join('');
      if (tags) document.write(tags);
    };
    document.write('<script src="data/editions/day-' + want + '.js"><\/script><script>window.JXC_LOAD_DAY && window.JXC_LOAD_DAY();<\/script><script>window.JXC_APPLY_EDITION && window.JXC_APPLY_EDITION();<\/script>');
  } else verify();
})();
