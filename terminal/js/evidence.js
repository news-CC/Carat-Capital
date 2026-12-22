/* Evidence references: one way to name an observation and one way to look it up, used by the brief, the number
   inspector, theses and every export, so a headline, a saved citation and an exported row always identify the same thing.
   A reference is a small object:
     { k: 'series', id, p }                 a reading of a run in the research ledger (profiles.series)
     { k: 'record', id, field? }            a researched figure (research.records); field 'yoy' is its published change
     { k: 'macro', id, p }                  a US price series point (macro.series)
     { k: 'customs', src: 'census', line, p } or { k: 'customs', src: 'comtrade', cmd, flow, iso, p }
     { k: 'quote', sym, field }             a market quote field, e.g. GC=F perf.m1
     { k: 'derived', f, inputs, approx? }   a calculation: its formula and every input
     { k: 'missing', id, p, why }           evidence that is not on file, said plainly
   resolve() never substitutes another date or size: a reading that is not on file comes back missing, with the nearest
   periods offered separately for the reader to choose. Pure functions over the loaded data; also run by tests in Node. */
(function (root) {
  'use strict';
  const num = v => typeof v === 'number' && isFinite(v);
  const get = (o, path) => String(path || '').split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const key = r => !r ? '' : r.k === 'series' || r.k === 'macro' ? r.k + ':' + r.id + '@' + r.p : r.k === 'record' ? 'record:' + r.id + (r.field ? '#' + r.field : '') :
    r.k === 'customs' ? 'customs:' + r.src + ':' + (r.line || [r.cmd, r.flow, r.iso].join('/')) + '@' + r.p : r.k === 'quote' ? 'quote:' + r.sym + '#' + r.field :
      r.k === 'missing' ? 'missing:' + (r.id || '') + '@' + (r.p || '') : 'derived:' + (r.f || '') + '(' + (r.inputs || []).map(key).join(',') + ')';
  const checkOf = (checked, live) => checked ? 're-checked ' + checked : live ? 'live feed' : 'as the researcher read it';
  function nearest(points, p) { const ks = points.map(x => String(x[0])).sort(); const before = ks.filter(k => k < p).pop() || null, after = ks.find(k => k > p) || null; return { before, after }; }

  // The five dates of a figure, kept apart (brief §3.1): period, publisher release, receipt here, last verification
  // against the publisher, and the local publication. A date that is not recorded says so; none is invented.
  const DAY = t => t ? String(t).slice(0, 10) : null;
  const PUBFILE = { series: 'profiles', record: 'research', macro: 'macro', census: 'census', trade: 'trade', quote: 'markets' };
  function datesOf(ref, x, D) {
    const O = D.obsdates || null, pubs = (root.JXC_PUB || {}), runAt = i => O && O.runs[i] ? O.runs[i][1] : null;
    const began = O && O.storeBegan ? DAY(O.storeBegan) : null;
    const obs = (sid, p) => { const e = O && O.s && O.s[sid]; if (!e) return null; const ex = e[2] && e[2][String(p)]; const f = ex ? ex[0] : e[0], l = ex ? ex[1] : e[1]; return { f: runAt(f), l: runAt(l), fid: O.runs[f] && O.runs[f][0], first: O.runs[f] && O.runs[f][0] === O.firstRun, feed: (O.feeds || []).includes(sid) }; };
    const file = ref.k === 'customs' ? (ref.src === 'census' ? 'census' : 'trade') : PUBFILE[ref.k];
    const fmap = (D.editions && D.editions.current && D.editions.current.files) || {}, stamp = file ? (pubs['pub:' + file] || fmap[file] || null) : null;
    const published = !file ? null : stamp && /^\d{4}-/.test(stamp) ? { id: stamp, file: file + '.js', how: 'the local publication that last wrote ' + file + '.js' } : { id: null, file: file + '.js', how: file + '.js was written before publications were stamped; it is carried unchanged in edition ' + (x.edition || 'now open') };
    const out = { period: x.period || null, released: null, received: null, verified: null, published };
    if (ref.k === 'derived') {
      const ins = (x.inputs || []).map(i => i.dates).filter(Boolean);
      const rec = ins.map(d => d.received && d.received.d).filter(Boolean).sort(), ver = ins.map(d => d.verified && d.verified.d);
      out.received = rec.length ? { d: rec[rec.length - 1], how: 'the latest receipt among ' + ins.length + ' input' + (ins.length === 1 ? '' : 's') } : { d: null, how: 'not recorded for the inputs' };
      out.verified = ver.length && ver.every(Boolean) ? { d: ver.slice().sort()[0], how: 'the oldest verification among the inputs' } : { d: null, how: 'not every input has been verified against its publisher' };
      return out;
    }
    if (ref.k === 'record' && x.released) out.released = { d: x.released, how: 'release date stated by the source' };
    const sid = ref.k === 'series' ? ref.id : ref.k === 'record' ? 'rec:' + ref.id : ref.k === 'macro' ? 'macro:' + ref.id : ref.k === 'customs' && ref.src !== 'census' ? ['trade', ref.cmd, ref.flow, ref.iso].join(':') : null;
    const o = sid ? obs(sid, ref.k === 'record' ? (x.period || '') : ref.p) : null;
    const acc = O && O.accessed && x.url ? O.accessed[x.url] : null;
    if (acc) out.received = { d: acc, how: 'the day a researcher read the source' };
    else if (o && o.first) out.received = { d: began, how: 'held since the store began on ' + began + '; an earlier receipt was not recorded', since: true };
    else if (o) out.received = { d: DAY(o.f), how: 'first held in observation run ' + o.fid };
    else if (ref.k === 'quote') { const M = D.markets || {}; out.received = { d: DAY(M.asOf), how: 'fetched with the latest market prices' }; }
    else out.received = { d: null, how: 'not recorded for this figure' };
    const chk = ref.k === 'series' ? (((D.profiles && D.profiles.series) || []).find(s => s.id === ref.id) || {}).checked : ref.k === 'record' ? (((D.research && D.research.records) || []).find(r => r.id === ref.id) || {}).checked : null;
    if (chk) out.verified = { d: DAY(chk), how: 're-checked against the source by a researcher' };
    else if (o && o.feed) {
      // A feed value is verified by the last successful download that still returned it: the feed's last download, when
      // an observation run after it saw the same value; otherwise the last run that saw it.
      const fid = sid.startsWith('trade:') ? 'comtrade' : (/FRED|St\. ?Louis/i.test(x.publisher || '') ? 'fred' : 'bls'), st = ((D.status || {}).sources || []).find(s => s && s.id === fid);
      const dl = st && st.ok !== false ? st.checkedAt : null;
      out.verified = dl && o.l && o.l >= dl ? { d: DAY(dl), how: 'the publisher returned the same value in the feed\u2019s last successful download' } : { d: DAY(o.l), how: 'last seen in observation run ' + (O.runs.find(r => r[1] === o.l) || [o.l])[0] };
    }
    else if (ref.k === 'macro' || ref.k === 'customs' || ref.k === 'quote') {
      const feedId = ref.k === 'quote' ? 'yahoo' : ref.k === 'macro' ? (/FRED|St\. ?Louis/i.test(x.publisher || '') ? 'fred' : 'bls') : ref.src === 'census' ? 'census' : 'comtrade', st = ((D.status || {}).sources || []).find(s => s && s.id === feedId);
      out.verified = st && st.checkedAt && st.ok !== false ? { d: DAY(st.checkedAt), how: 'the feed\u2019s last successful download (not per figure)' } : { d: null, how: 'the feed has not downloaded successfully' };
    } else out.verified = { d: null, how: 'not re-verified against the publisher since it was read' };
    return out;
  }

  function resolve(ref, D) {
    D = D || (root.JXC && root.JXC.data) || {};
    const x = resolveCore(ref, D);
    if (ref && ref.k && ref.k !== 'missing') { try { x.dates = datesOf(ref, x, D); } catch (e) { x.dates = null; } }
    return x;
  }
  function resolveCore(ref, D) {
    const edition = D.editions && D.editions.current ? D.editions.current.id : null;
    const base = { ref, key: key(ref), edition };
    if (!ref || !ref.k) return Object.assign(base, { ok: false, missing: true, why: 'No reference.' });
    if (ref.k === 'missing') return Object.assign(base, { ok: false, missing: true, why: ref.why || 'Not on file.', period: ref.p, id: ref.id });
    if (ref.k === 'series') {
      const s = ((D.profiles && D.profiles.series) || []).find(x => x.id === ref.id);
      if (!s) return Object.assign(base, { ok: false, missing: true, why: 'The run ' + ref.id + ' is not on file.' });
      const pt = s.points.find(x => String(x[0]) === String(ref.p));
      const common = { label: s.title, subject: s.entity || null, unit: s.unit, period: String(ref.p), publisher: s.source_name, kind: s.kind, check: checkOf(s.checked), restricted: s.restricted || null, note: s.note || null, basis: s.group_name || null, freq: s.freq };
      if (!pt || !num(pt[1])) return Object.assign(base, common, { ok: false, missing: true, why: ref.p + ' is not on file for this run.', nearest: nearest(s.points, String(ref.p)), url: s.source_url });
      return Object.assign(base, common, { ok: true, value: pt[1], url: (s.ps && s.ps[String(ref.p)]) || s.source_url });
    }
    if (ref.k === 'record') {
      const r = ((D.research && D.research.records) || []).find(x => x.id === ref.id);
      if (!r) return Object.assign(base, { ok: false, missing: true, why: 'The figure ' + ref.id + ' is not on file.' });
      const field = ref.field === 'yoy';
      const v = field ? r.yoy : r.value;
      return Object.assign(base, { ok: num(v), missing: !num(v), why: num(v) ? null : 'Not stated in the source.', label: r.metric + (field ? ': change on a year earlier, as published' : ''), subject: r.entity || r.country || null,
        value: v, unit: field ? 'percent' : r.unit, period: r.period, publisher: r.src, url: r.url, where: r.where || null, released: r.sdate || null, kind: r.kind, check: checkOf(r.checked), restricted: r.restricted || null, note: r.note || null });
    }
    if (ref.k === 'macro') {
      const s = (D.macro && D.macro.series || {})[ref.id];
      if (!s) return Object.assign(base, { ok: false, missing: true, why: 'The series ' + ref.id + ' is not on file.' });
      const pt = (s.pts || []).find(x => String(x[0]) === String(ref.p));
      const common = { label: s.title, unit: s.unit, period: String(ref.p), publisher: s.src, url: s.url, kind: 'official', check: checkOf(null, true), note: s.what || null };
      return pt ? Object.assign(base, common, { ok: true, value: pt[1] }) : Object.assign(base, common, { ok: false, missing: true, why: ref.p + ' is not on file for this series.', nearest: nearest(s.pts || [], String(ref.p)) });
    }
    if (ref.k === 'customs') {
      if (ref.src === 'census') {
        const C = D.census || {}, line = (C.world || {})[ref.line], i = (C.months || []).indexOf(String(ref.p)), lab = (C.lines || {})[ref.line];
        const v = line && i >= 0 ? line.v[i] : null;
        return Object.assign(base, { ok: num(v), missing: !num(v), why: num(v) ? null : ref.p + ' is not on file for line ' + ref.line + '.', label: 'US imports, ' + (lab ? lab.label : 'line ' + ref.line) + ' (HTS ' + ref.line + ')', value: v, unit: 'USD', period: String(ref.p), publisher: C.src || 'US Census Bureau', url: C.url, kind: 'official', check: checkOf(null, true), basis: 'customs value, imports for consumption' });
      }
      const T = D.trade || {}, m = (((T.monthly || {})[ref.cmd] || {})[ref.flow] || {})[ref.iso], i = (T.months || []).indexOf(String(ref.p)), v = m && i >= 0 ? m.v[i] : null;
      return Object.assign(base, { ok: num(v), missing: !num(v), why: num(v) ? null : 'Not reported for ' + ref.p + '.', label: (ref.flow === 'M' ? 'Imports' : 'Exports') + ' of HS ' + ref.cmd + ' reported by ' + ref.iso, value: v, unit: 'USD', period: String(ref.p), publisher: 'UN Comtrade', url: T.sourceUrl || 'https://comtradeplus.un.org/', kind: 'official', check: checkOf(null, true), basis: ref.flow === 'M' ? 'imports, CIF' : 'exports, FOB' });
    }
    if (ref.k === 'quote') {
      const M = D.markets || {}, q = [...(M.metals || []), ...(M.equities || []), ...(M.fxBoard || [])].find(x => x.s === ref.sym);
      const v = q ? get(q, ref.field) : null;
      return Object.assign(base, { ok: num(v), missing: !num(v), label: (q ? q.n || ref.sym : ref.sym) + ': ' + ({ chg: 'change on the day', 'perf.m1': 'change over a month', 'perf.ytd': 'change this year', 'perf.y1': 'change over a year', px: 'close' }[ref.field] || ref.field), value: v, unit: ref.field === 'px' ? (q && q.ccy) : 'percent',
        period: q && q.ts ? new Date(q.ts * 1000).toISOString().slice(0, 10) : null, publisher: 'Yahoo Finance (' + ref.sym + ')', url: 'https://finance.yahoo.com/quote/' + encodeURIComponent(ref.sym), kind: 'market', check: checkOf(null, true) });
    }
    if (ref.k === 'derived') {
      const ins = (ref.inputs || []).map(r => resolve(r, D)), vals = ins.map(x => x.value), all = ins.length && ins.every(x => x.ok);
      let v = null; const f = String(ref.f || '');
      if (all) {
        if (/^\(later ÷ earlier/.test(f) && ins.length === 2) v = vals[0] ? (vals[1] / vals[0] - 1) * 100 : null;
        else if (/^sum of/.test(f)) v = vals.reduce((a, b) => a + b, 0);
        else if (/^\(1 \+ m1/.test(f)) v = (vals.reduce((a, x) => a * (1 + x / 100), 1) - 1) * 100;
        else if (/^lab-grown ÷/.test(f) && ins.length === 2) v = ins[0].value + ins[1].value ? ins[0].value / (ins[0].value + ins[1].value) * 100 : null;
        else if (/^value ÷ \(1 \+/.test(f) && ins.length === 2) v = ref.v != null ? ref.v : vals[0] / (1 + vals[1] / 100);
      }
      const missingIn = ins.filter(x => !x.ok);
      return Object.assign(base, { ok: num(v), missing: !num(v), why: missingIn.length ? missingIn.length + ' input' + (missingIn.length > 1 ? 's' : '') + ' not on file' : null, label: 'Calculated here: ' + f, formula: f, value: v, unit: /share|÷ \(lab/.test(f) ? 'percent share' : /later|1 \+ m1/.test(f) ? 'percent' : (ins[0] && ins[0].unit) || null,
        approx: ref.approx || null, inputs: ins, kind: 'derived', check: 'calculated from ' + ins.length + ' input' + (ins.length === 1 ? '' : 's'), restricted: (ins.find(x => x.restricted) || {}).restricted || null, period: ins.length ? ins[ins.length - 1].period : null });
    }
    return Object.assign(base, { ok: false, missing: true, why: 'Unknown kind of reference: ' + ref.k });
  }
  // One line naming the observation, for exports and saved citations.
  const dateLine = d => !d ? null : ['released ' + (d.released && d.released.d || 'not stated'), 'received ' + (d.received && d.received.d ? d.received.d + (d.received.since ? ' (held since the store began)' : '') : 'not recorded'), 'verified ' + (d.verified && d.verified.d || 'not since read')].join(', ');
  const cite = x => [x.label, x.subject && !String(x.label).includes(x.subject) ? x.subject : null, x.period, x.ok ? String(x.value) + (x.unit ? ' ' + x.unit : '') : 'not on file', x.publisher, x.url, x.check, dateLine(x.dates), x.edition ? 'edition ' + x.edition : null].filter(Boolean).join(' | ');
  const api = { resolve, key, cite, nearest, dateLine };
  root.JXC_EV = api; if (root.JXC) root.JXC.ev = api;
})(typeof window !== 'undefined' ? window : globalThis);

/* One breakdown of source health for every view (Today, the top bar and the ledger): healthy, partly working, failed and
   not checked, counted over the same list of feeds; checks made within 18 hours of the publication counted apart; step
   errors listed separately, with a plain consequence. A step error is cleared by the collector when the step next succeeds. */
(function () {
  'use strict';
  const JXC = window.JXC = window.JXC || {};
  JXC.feedHealth = function () {
    const D = (JXC.data || window.JXC_DATA || {}), st = D.status || {}, all = (st.sources || []).filter(Boolean);
    const pub = D.editions && D.editions.current ? Date.parse(D.editions.current.at) : Date.parse(st.generatedAt || '') || Date.now();
    const feeds = all.filter(x => x.kind !== 'error'), steps = all.filter(x => x.kind === 'error');
    const cls = x => x.ok === false || x.state === 'failed' ? 'failed' : x.state === 'partial' ? 'partial' : x.ok === true || x.state === 'current' ? 'healthy' : 'unchecked';
    const by = { healthy: [], partial: [], failed: [], unchecked: [] }; for (const x of feeds) by[cls(x)].push(x);
    const recent = feeds.filter(x => x.checkedAt && pub - Date.parse(x.checkedAt) < 18 * 3600e3);
    const errors = steps.map(x => ({ name: x.name, at: x.checkedAt || null, consequence: 'The ' + x.name + ' step failed' + (x.checkedAt ? ' at ' + x.checkedAt.slice(11, 16) + ' UTC' : '') + '; its data shown are from its last successful run.', detail: x.note || '' }));
    const total = feeds.length, attention = by.failed.length + by.partial.length;
    const line = by.healthy.length + ' healthy, ' + by.partial.length + ' partly working, ' + by.failed.length + ' failed' + (by.unchecked.length ? ', ' + by.unchecked.length + ' not checked' : '') + ' of ' + total + ' sources';
    return { total, healthy: by.healthy, partial: by.partial, failed: by.failed, unchecked: by.unchecked, recent, attention, errors, line };
  };
})();
