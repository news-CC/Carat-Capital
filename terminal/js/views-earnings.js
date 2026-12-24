/* Earnings: who reported what, and who reports next. Everything comes from data/earnings.js, which the collector writes on every
   run (collector/lib/earnings.mjs). This file also gives the rest of the Terminal the same dates, so a company never shows one
   results date here and another on its own page. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, store } = JXC;
  const D = JXC.data || {}, E = D.earnings || {}, M = D.markets || { equities: [] }, DAY = 86400000;
  const RES = E.results || [], NEXT = E.next || [], LAW = E.law || [], NONE = E.none || [], LATE = E.late || [];
  const today = () => new Date(JXC.now ? JXC.now() : Date.now()).toISOString().slice(0, 10);
  const inDays = d => Math.round((Date.parse(d) - Date.parse(today())) / DAY);
  const next = () => { const t = today(); return NEXT.filter(x => (x.date ? x.date >= t : x.month >= t.slice(0, 7))); };
  const trust = x => (x.status === 'estimate' ? 'Expected, per ' + x.by : 'Date from ' + (x.status === 'company' ? 'the company' : x.status === 'exchange' ? 'the ' + (x.by === 'cninfo' ? 'exchange' : x.by) : x.by));
  if (E.results) { const t = today(); for (const e of M.equities || []) { const x = NEXT.find(q => q.s === e.s && q.kind === 'results' && q.date && q.date >= t); e.earn = x ? x.date : null; e.earnEst = !!x && x.status === 'estimate'; } }
  JXC.earnings = { next, trust };

  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const dm = d => +d.slice(8, 10) + ' ' + MO[+d.slice(5, 7) - 1].slice(0, 3), wd = d => WD[new Date(d + 'T00:00:00Z').getUTCDay()], my = m => MO[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
  const ahead = d => { const n = inDays(d); return n <= 0 ? 'today' : n === 1 ? 'tomorrow' : 'in ' + n + ' days'; };
  const open = s => () => JXC.go({ sym: s }), out = (url, label, title) => h('a.er-src', { href: url, target: '_blank', rel: 'noopener noreferrer', title: title || null }, label);
  const none = () => JXC.empty('No results on file', 'The next data run will try again.');
  const foot = (ctx, ...x) => ctx.body.append(h('div.mo-foot', x));

  /* ---------- the four facts at the top ---------- */
  JXC.define({
    id: 'erHead', code: 'ERH', title: 'At a glance', kind: 'earnings', keys: 'earnings results next report', w: 12, h: 2, minW: 6, minH: 2, tall: 3, open: false,
    render(ctx) {
      const N = next(), first = N.find(x => x.date), soon = N.filter(x => x.date && inDays(x.date) <= 30), last = RES.find(r => r.rep), g = RES.filter(r => isNum(r.revG)), up = g.filter(r => r.revG > 0).length;
      const fact = (label, value, sub, run) => h(run ? 'button.er-f' : 'div.er-f', run ? { type: 'button', onclick: run } : null, h('span.l', label), h('span.v', value), h('span.s', sub));
      if (!RES.length) { ctx.body.append(none()); return {}; }
      ctx.body.append(h('div.er-facts',
        first ? fact('Reports next', first.n, dm(first.date) + ', ' + ahead(first.date), open(first.s)) : fact('Reports next', 'No date yet', ''),
        fact('In the next 30 days', soon.length + (soon.length === 1 ? ' report' : ' reports'), soon.length ? 'to ' + dm(soon[soon.length - 1].date) : 'none dated'),
        last ? fact('Latest in', last.n, last.period + ', reported ' + dm(last.rep), open(last.s)) : null,
        fact('Sales higher than a year before', up + ' of ' + g.length, 'companies, latest results')));
      return {};
    },
  });

  /* ---------- who reports next ---------- */
  JXC.define({
    id: 'erNext', code: 'ERN', title: 'Coming reports', kind: 'earnings', keys: 'earnings calendar upcoming results dates next', w: 4, h: 14, minW: 3, minH: 6, tall: 13, open: false,
    render(ctx) {
      const t = today(), rows = next().map(x => ({ k: x.date || x.month + '-32', m: x.month, x }));
      for (const l of LAW) if (l.by >= t) rows.push({ k: l.by, m: l.by.slice(0, 7), l });
      rows.sort((a, b) => a.k.localeCompare(b.k) || (a.l ? 1 : 0) - (b.l ? 1 : 0));
      ctx.sub('company and exchange dates first');
      const box = h('div.mo-list.scroll'); ctx.body.append(box); let m = null;
      for (const r of rows) {
        if (r.m !== m) { m = r.m; box.append(h('div.er-m', my(m))); }
        if (r.l) { box.append(h('div.er-n.law', h('span.d', h('b', dm(r.l.by)), h('small', 'at latest')), h('span.b', h('span.t', r.l.list.length + ' ' + (r.l.place === 'India' ? 'Indian' : r.l.place === 'China' ? 'Chinese' : r.l.place) + (r.l.list.length === 1 ? ' company' : ' companies')), h('span.w', r.l.what), h('span.w', 'Legal deadline')))); continue; }
        const x = r.x, est = x.status === 'estimate';
        box.append(h('div.er-n', h('span.d', h('b', x.date ? (est ? '~' : '') + dm(x.date) : my(x.month).slice(0, 3)), h('small', x.date ? wd(x.date) : 'no day yet')),
          h('span.b', h('button.t', { type: 'button', onclick: open(x.s), title: x.n + ': open the company' }, x.n), h('span.w', x.what + (x.when ? ', ' + x.when : '')), h('span.w', out(x.url, trust(x), 'Source: ' + x.by)))));
      }
      if (!rows.length) box.append(JXC.empty('No dates on file', 'The next data run will try again.'));
      foot(ctx, h('span', '~ marks a date the company has not confirmed.'));
      return { table: () => null };
    },
  });

  /* ---------- the latest results ---------- */
  const money = v => { const a = Math.abs(v), [d, u] = a >= 1e12 ? [1e12, 'tn'] : a >= 1e9 ? [1e9, 'bn'] : [1e6, 'm'], x = a / d; return fmt.n(x, x >= 100 ? 0 : x >= 10 ? 1 : 2) + u; };
  const SORTS = [['new', 'Newest first'], ['big', 'Largest sales first'], ['up', 'Fastest sales growth'], ['down', 'Steepest sales fall']];
  JXC.define({
    id: 'erLast', code: 'ERL', title: 'Latest results', kind: 'earnings', keys: 'earnings results sales profit revenue latest quarter half year reported', w: 8, h: 14, minW: 5, minH: 6, tall: 14, open: false,
    render(ctx) {
      const bar = h('div.er-bar'), box = h('div.er-wrap.scroll'); ctx.body.append(bar, box);
      const segs = (M.segments || []).filter(s => RES.some(r => r.seg === s.key));
      const draw = () => {
        const g = segs.some(s => s.key === store.get('earn.seg', 'all')) ? store.get('earn.seg', 'all') : 'all', by = (SORTS.find(s => s[0] === store.get('earn.sort', 'new')) || SORTS[0])[0];
        clear(bar).append(JXC.select([['all', 'All companies'], ...segs.map(s => [s.key, s.label])], g, v => { store.set('earn.seg', v); draw(); }, 'Group'), JXC.select(SORTS, by, v => { store.set('earn.sort', v); draw(); }, 'Order'));
        let L = RES.filter(r => g === 'all' || r.seg === g); const low = -Infinity;
        if (by === 'big') L = L.slice().sort((a, b) => (b.usd || low) - (a.usd || low));
        if (by === 'up') L = L.filter(r => isNum(r.revG)).sort((a, b) => b.revG - a.revG);
        if (by === 'down') L = L.filter(r => isNum(r.revG)).sort((a, b) => a.revG - b.revG);
        ctx.sub(L.length + (L.length === 1 ? ' company' : ' companies'));
        const profit = r => {
          if (!isNum(r.ni)) return [h('span.v.muted', '–'), isNum(r.niG) ? JXC.delta(r.niG, 1) : null];
          const was = r.niPrev, sub = r.ni < 0 ? (isNum(was) ? (was < 0 ? 'loss was ' + money(was) : 'from a profit') : null) : isNum(was) && was <= 0 ? 'from a loss' : null;
          return [h('span.v', (r.ni < 0 ? 'Loss ' : '') + money(r.ni)), sub ? h('span.s', sub) : isNum(r.niG) ? JXC.delta(r.niG, 1) : null];
        };
        const row = r => h('tr', h('td.l.co', h('button.t', { type: 'button', onclick: open(r.s), title: r.n + ': open the company' }, r.n), h('span.s', r.period), r.rep ? h('span.s.only-s', 'Reported ' + dm(r.rep)) : null, r.note ? h('span.s', r.note) : null),
          h('td.l.rp', r.rep ? h('span.v', dm(r.rep)) : h('span.v.muted', '–'), r.url ? h('span.s', out(r.url, r.from === 'company' ? 'Release' : 'Filings', r.from === 'company' ? 'The company’s own announcement' : 'The company’s filings on cninfo')) : null),
          h('td', h('span.v' + (isNum(r.rev) ? '' : '.muted'), isNum(r.rev) ? r.ccy + ' ' + money(r.rev) : '–'), isNum(r.revG) ? JXC.delta(r.revG, 1) : null),
          h('td', profit(r)), h('td.mv', isNum(r.move) ? JXC.delta(r.move, 1) : h('span.muted', '–')));
        const body = h('tbody'); let m = null;
        for (const r of L) { if (by === 'new') { const k = r.rep ? my(r.rep) : 'Report day not given by the feed'; if (k !== m) { m = k; body.append(h('tr.gr', h('th.l', { colspan: 5, scope: 'colgroup' }, k))); } } body.append(row(r)); }
        clear(box); if (!L.length) { box.append(none()); return; }
        box.append(h('table.t.er-t', h('thead', h('tr', h('th.l', { scope: 'col' }, 'Company'), h('th.l.rp', { scope: 'col' }, 'Reported'), h('th', { scope: 'col' }, 'Sales'), h('th', { scope: 'col' }, 'Net profit'), h('th.mv', { scope: 'col', title: 'From the last close before the report to the first close after the report day' }, 'Shares after'))), body)); box.scrollTop = 0;
      };
      draw();
      foot(ctx, h('span', 'Changes are against the same period a year before. Shares: last close before the report day to the first close after it. A dash means the source does not give the figure.'));
      return { table: () => null };
    },
  });

  /* ---------- legal deadlines, late accounts, no date ---------- */
  JXC.define({
    id: 'erLaw', code: 'ERD', title: 'No date set yet', kind: 'earnings', keys: 'earnings legal deadline late accounts overdue', w: 12, h: 7, minW: 6, minH: 4, tall: 14, open: false,
    render(ctx) {
      const t = today(), box = h('div.er-law'); ctx.body.append(h('div.er-wrap.scroll', box));
      const names = list => h('p.n', list.slice().sort((a, b) => a.n.localeCompare(b.n)).flatMap((x, i, a) => [i ? ' ' : null, h('span.nw', h('button.t', { type: 'button', onclick: open(x.s) }, x.n), i < a.length - 1 ? ',' : '')]));
      if (LATE.length) box.append(h('section', h('h3', 'Late'), LATE.map(x => h('div', h('p.n', h('button.t', { type: 'button', onclick: open(x.s) }, x.n), '. ' + x.what + '.'), h('p.s', x.text + ' ', out(x.url, 'Notice'))))));
      const by = {}; for (const l of LAW) if (l.by >= t) (by[l.place] = by[l.place] || []).push(l);
      for (const [p, L] of Object.entries(by)) box.append(h('section', h('h3', p), h('p.s', L[0].text + ' ', out(L[0].url, 'Rule', L[0].who)), L.map(l => h('div', h('h4', l.what + ': by ' + fmt.day(l.by)), names(l.list)))));
      if (NONE.length) box.append(h('section', h('h3', 'No date and no deadline on file'), names(NONE)));
      if (!box.firstChild) box.append(JXC.empty('Every company has a date', ''));
      return {};
    },
  });
})();
