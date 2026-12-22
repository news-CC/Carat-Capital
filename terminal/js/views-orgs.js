/* Organisations, marketplaces and price services: who they are, what each one publishes, how often, whether it
   is free, what it says now, and their numbers over time. Everything is read from the researched profiles in
   profiles.js; a body with nothing researched yet says so instead of showing a guess. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, C, store } = JXC, T = JXC.tiles, CO = JXC.co;
  const cap = x => x ? x.charAt(0).toUpperCase() + x.slice(1) : '';
  const SIDES = {
    org: { many: 'organisations', one: 'organisation', types: ['trade association', 'export council', 'diamond bourse', 'regulator or government body', 'standards and responsible sourcing body', 'promotion and marketing body', 'credit, risk and security bureau', 'education and research institute', 'grading lab', 'trade show organiser', 'insurer'] },
    mkt: { many: 'marketplaces and services', one: 'marketplace or service', types: ['b2b marketplace', 'consumer marketplace', 'price list or index', 'data and research provider', 'tender and auction house', 'resale platform'] },
  };
  const TYPE_NAME = { 'b2b marketplace': 'Trade marketplace', 'consumer marketplace': 'Shopper marketplace', 'credit, risk and security bureau': 'Credit, risk and security bureau' };
  const typeName = t => TYPE_NAME[t] || cap(t);
  // A body researched before organisations had their own field is sorted by what it is called.
  const GUESS = [[/kimberley|federal trade|\bftc\b|g7 |bureau of indian|regulator|controller|ministry/i, 'regulator or government body'], [/responsible jewellery|cibjo|world diamond council/i, 'standards and responsible sourcing body'], [/natural diamond council/i, 'promotion and marketing body'], [/export promotion/i, 'export council'],
    [/rapaport|rapnet|\bidex\b|nivoda|\bvdb\b|virtual diamond|get-?diamonds|liquid diamonds|uni diamonds|bluedax/i, 'b2b marketplace'], [/diamond standard|stonealgo|pricescope/i, 'price list or index'], [/bourse|diamond exchange|dmcc|diamond federation/i, 'diamond bourse']];
  function typeOf(c) {
    const f = c.pf; if (!f) return null; if (f.org_type) return f.org_type;
    for (const [re, t] of GUESS) if (re.test(f.name)) return t;
    return f.stage === 'association' ? 'trade association' : f.stage === 'grading' ? 'grading lab' : null;
  }
  const sideOf = t => SIDES.mkt.types.includes(t) ? 'mkt' : 'org';
  // A data source already in the source directory belongs to its publisher's list too, unless the profile names it itself.
  const PF = (JXC.data || {}).profiles || {}, key = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), fromDir = new Map();
  for (const s of (PF.sources || [])) { const c = CO.get(s.publisher) || CO.get(s.name); if (!c || !s.url) continue; if (!fromDir.has(c)) fromDir.set(c, []); fromDir.get(c).push({ name: s.name, what: s.covers || '', frequency: s.frequency || null, access: String(s.access || '').toLowerCase() || null, url: s.url, latest: null, latest_date: null, latest_url: null }); }
  const pools = {};
  function pool(side) {
    if (pools[side]) return pools[side];
    const out = [];
    for (const c of CO.all()) { const t = typeOf(c); if (!t || sideOf(t) !== side) continue; const f = c.pf, pubs = (f.publishes || []).slice(), have = new Set(pubs.map(p => key(p.name)));
      for (const p of (fromDir.get(c) || [])) if (!have.has(key(p.name)) && !pubs.some(q => q.url && q.url === p.url)) pubs.push(p);
      out.push({ c, f, type: t, pubs, figs: (f.figures || []).length, members: f.members || '' }); }
    // Whoever publishes the most comes first: data sets, then those with a current reading, then figures on file.
    const now = b => b.pubs.filter(p => p.latest).length;
    out.sort((a, b) => b.pubs.length - a.pubs.length || now(b) - now(a) || b.figs - a.figs || a.c.name.localeCompare(b.c.name));
    return (pools[side] = out);
  }
  const pubsOf = side => pool(side).flatMap(b => b.pubs.map(p => ({ b, p })));
  const isFree = a => /^free/.test(String(a || '')), accName = a => !a ? '' : a === 'members' ? 'Members only' : cap(a);
  const accTag = a => a ? h('span.tag.' + (a === 'free' ? 'k-official' : isFree(a) ? 'k-company' : 'k-estimate'), accName(a)) : null;
  // How often, in one word, whatever way the publisher words it.
  const FREQ = [['live', /live|real[- ]?time|continuous/], ['daily', /dai|every day/], ['weekly', /week/], ['monthly', /month/], ['quarterly', /quarter/], ['twice a year', /half|twice a year|semi/], ['yearly', /year|annual/], ['occasional', /occasion|irregular|ad hoc|when/]];
  const bucket = f => { const s = String(f || '').toLowerCase(); if (!s) return ''; for (const [k, re] of FREQ) if (re.test(s)) return k; return 'other'; };
  const dayOf = d => /^\d{4}-\d{2}-\d{2}/.test(d || '') ? fmt.day(d) : (d || '');
  const ext = (text, url, cls) => h('a' + (cls || ''), { href: url, target: '_blank', rel: 'noopener noreferrer', onclick: ev => ev.stopPropagation() }, text);
  // Which runs of numbers over time come from these bodies.
  const ORG_G = /^(kp_|gjepc|antwerp|hubs_|gold_jewellery_demand|igi_volumes|midstream_bank)/, MKT_G = /rapi|idex|price_index|stonealgo|marketplace|auction|tender|fcrf|tenoris|spendingpulse|pricescope/i;
  // A run sits with whoever publishes it: on the side its publisher is listed on, when the publisher is on file.
  const sideMemo = new Map(), ownMemo = new Map();
  // Who publishes a run: the body it names, or the one whose full name starts with that name ("Bureau of Indian Standards" for its hallmarking scheme).
  const ownerOf = s => { const e = s.entity || ''; if (!e) return null; if (ownMemo.has(e)) return ownMemo.get(e);
    let c = CO.get(e); if (!c) { const k = key(e); if (k.length > 8) for (const side of ['org', 'mkt']) { const b = pool(side).find(x => key(x.c.name).startsWith(k) || key(x.f.name).startsWith(k)); if (b) { c = b.c; break; } } }
    ownMemo.set(e, c || null); return c || null; };
  const serSide = s => {
    if (sideMemo.has(s.id)) return sideMemo.get(s.id);
    const mk = /^t3/.test(s.from || '') || MKT_G.test(s.group), og = /^t[12]/.test(s.from || '') || ORG_G.test(s.group) || s.stage === 'association';
    let side = null; if (mk || og) { const c = ownerOf(s), t = c ? typeOf(c) : null; side = t ? sideOf(t) : mk ? 'mkt' : 'org'; }
    sideMemo.set(s.id, side); return side;
  };
  const pubsFor = c => { for (const side of ['org', 'mkt']) { const b = pool(side).find(x => x.c === c); if (b) return b.pubs; } return (c.pf && c.pf.publishes) || []; };
  JXC.orgs = { pool, pubsOf, pubsFor, typeOf, sideOf, typeName, serSide, ownerOf };

  /* ---------- headline tiles ---------- */
  function tiles(side, ids, titles) {
    const S = SIDES[side], col = side === 'org' ? C.s4 : C.s7;
    T.kpi({ id: ids[0], title: titles[0], get() {
      const p = pool(side), by = S.types.map(t => [typeName(t), p.filter(b => b.type === t).length]).filter(x => x[1]);
      return { value: fmt.n(p.length), unit: 'on file', sub: `${p.filter(b => b.c.deep).length} deep dives · ${new Set(p.map(b => b.c.iso).filter(Boolean)).size} countries`, series: by, bars: true, f: v => fmt.n(v), color: col, xName: 'Kind', yName: 'On file',
        src: [h('span', 'Researched from each body’s own site, filings and the trade press; every figure on its page names its source.')] };
    } });
    T.kpi({ id: ids[1], title: titles[1], get() {
      const ps = pubsOf(side), free = ps.filter(x => x.p.access === 'free').length, part = ps.filter(x => x.p.access !== 'free' && isFree(x.p.access)).length, paid = ps.filter(x => x.p.access && !isFree(x.p.access)).length;
      const by = FREQ.map(([k]) => [cap(k), ps.filter(x => bucket(x.p.frequency) === k).length]).filter(x => x[1]);
      return { value: ps.length ? fmt.n(ps.length) : '–', unit: ps.length ? 'data sets' : '', sub: ps.length ? `${free} free · ${part} part free · ${paid} paid or members only` : 'none listed yet', series: by, bars: true, f: v => fmt.n(v), color: col, xName: 'How often', yName: 'Data sets',
        src: [h('span', 'Every index, report, statistic and price list these bodies put out, with how often it appears and whether it is free.')] };
    } });
    T.kpi({ id: ids[2], title: titles[2], get() {
      const ps = pubsOf(side).filter(x => x.p.latest), newest = ps.map(x => x.p.latest_date || '').sort().pop();
      return { value: ps.length ? fmt.n(ps.length) : '–', unit: ps.length ? 'readings' : '', sub: ps.length ? `newest dated ${dayOf(newest) || 'not stated'}` : 'none read yet', src: [h('span', 'The newest headline numbers of each data set, read on the page each row links to. A data set behind a paywall has no reading here.')] };
    } });
    T.kpi({ id: ids[3], title: titles[3], get() {
      const ss = JXC.series.all().filter(s => serSide(s) === side), pts = ss.reduce((n, s) => n + s.points.length, 0), by = new Map();
      ss.forEach(s => by.set(s.groupName, (by.get(s.groupName) || 0) + 1));
      return { value: ss.length ? fmt.n(ss.length) : '–', unit: ss.length ? 'series' : '', sub: ss.length ? `${fmt.n(pts)} dated readings in ${by.size} sets` : 'none on file yet', src: [h('span', 'Runs of the same statistic over several periods, each point taken from the publisher’s own release.')] };
    } });
  }
  tiles('org', ['kOrgs', 'kOrgPubs', 'kOrgLatest', 'kOrgSeries'], ['Organisations: on file', 'Their data sets: listed', 'Data sets: with a current reading', 'Their numbers: over time']);
  tiles('mkt', ['kMkts', 'kMktPubs', 'kMktLatest', 'kMktSeries'], ['Marketplaces and price services: on file', 'Their data sets: listed', 'Data sets: with a current reading', 'Their numbers: over time']);

  /* ---------- what they said most recently ---------- */
  function latestCard(id, title, side) {
    JXC.define({
      id, code: 'NOW', title, keys: 'latest newest reading published statistics ' + SIDES[side].many, w: 5, h: 6, minW: 3, minH: 3,
      render(ctx) {
        // Newest first; readings of the same date take turns by publisher, so one body with many data sets does not fill the list.
        const all = (() => { const byDate = new Map(); for (const x of pubsOf(side)) { if (!x.p.latest) continue; const d = String(x.p.latest_date || ''); if (!byDate.has(d)) byDate.set(d, new Map()); const m = byDate.get(d); if (!m.has(x.b)) m.set(x.b, []); m.get(x.b).push(x); }
          const out = []; for (const d of [...byDate.keys()].sort().reverse()) { const qs = [...byDate.get(d).values()]; for (let i = 0; qs.some(q => q.length > i); i++) for (const q of qs) if (q[i]) out.push(q[i]); } return out; })();
        let acc = 'all'; const box = h('div.scroll.rows');
        ctx.body.append(h('div.bar-ctl', JXC.seg([['all', 'All'], ['free', 'Free to read'], ['paid', 'Paid or members']], acc, v => { acc = v; draw(); ctx.tableChanged(); }, 'Access')), box);
        const rows = () => all.filter(x => acc === 'all' || (acc === 'free') === isFree(x.p.access));
        function draw() {
          clear(box); const rs = rows();
          if (!rs.length) { box.append(JXC.empty('No current reading on file', all.length ? 'Nothing matches that choice.' : 'The newest numbers each body has published appear here as they are read from its pages.')); ctx.sub('nothing on file'); return; }
          for (const { b, p } of rs.slice(0, 200)) box.append(h('div.row', h('span.tm', dayOf(p.latest_date)), h('div.bd', ext(p.latest, p.latest_url, '.h'),
            h('div.m', h('button.tag.gold', { type: 'button', style: { cursor: 'pointer' }, title: 'Open ' + b.c.name, onclick: () => CO.open(b.c) }, b.c.name.replace(/\s*\(.*\)$/, '')), h('span.tag', p.name), accTag(p.access)))));
          ctx.sub(`${rs.length} readings · newest first`);
        }
        draw();
        ctx.foot(h('span', 'Each line is the newest headline number of one data set, read on the page it links to. Click a name to open that body’s page.'));
        return { table: () => ({ cols: [{ t: 'Date', l: 1 }, { t: 'Publisher', l: 1 }, { t: 'Data set', l: 1 }, { t: 'What it says', l: 1, wrap: 1 }, { t: 'Access', l: 1 }, { t: 'Read on', l: 1 }], sort: 0, rows: rows().map(({ b, p }) => [p.latest_date || '', b.c.name, p.name, p.latest, accName(p.access), { v: p.latest_url, el: ext('source', p.latest_url) }]) }) };
      },
    });
  }
  latestCard('orgLatest', 'Organisations: what they reported most recently', 'org');
  latestCard('mktLatest', 'Marketplaces and price services: latest readings', 'mkt');

  /* ---------- every data set they publish ---------- */
  function pubsCard(id, title, side) {
    JXC.define({
      id, code: 'PUB', title, kind: 'list', open: false, keys: 'publishes data sets statistics index report price list frequency free paid ' + SIDES[side].many, w: 12, h: 10, minW: 4, minH: 4,
      render(ctx) {
        const all = pubsOf(side), st = Object.assign({ acc: 'all', freq: 'all', type: 'all', now: false }, store.get('pubs.' + id, {})); st.q = '';
        const save = () => store.set('pubs.' + id, { acc: st.acc, freq: st.freq, type: st.type, now: st.now });
        if (!all.length) { ctx.body.append(JXC.empty('No data sets listed yet', 'What each ' + SIDES[side].one + ' publishes appears here once its pages have been read.')); ctx.sub('nothing on file'); return {}; }
        const search = h('input.inp', { type: 'search', placeholder: 'Find a data set, an index or a publisher', 'aria-label': 'Find a data set', oninput: JXC.debounce(() => { st.q = search.value.trim().toLowerCase(); draw(); }, 120) });
        const freqs = FREQ.map(x => x[0]).filter(k => all.some(x => bucket(x.p.frequency) === k)), types = SIDES[side].types.filter(t => all.some(x => x.b.type === t));
        if (!freqs.includes(st.freq)) st.freq = 'all'; if (!types.includes(st.type)) st.type = 'all';
        const count = h('span.dir-n'), box = h('div.dir-box');
        ctx.body.append(h('div.dir-ctl', search, JXC.seg([['all', 'All'], ['free', 'Free'], ['paid', 'Paid or members']], st.acc, v => { st.acc = v; save(); draw(); }, 'Access'),
          types.length > 1 ? JXC.select([['all', 'Every kind of publisher']].concat(types.map(t => [t, typeName(t)])), st.type, v => { st.type = v; save(); draw(); }, 'Kind of publisher') : null,
          freqs.length > 1 ? JXC.select([['all', 'Any frequency']].concat(freqs.map(f => [f, cap(f)])), st.freq, v => { st.freq = v; save(); draw(); }, 'How often') : null,
          h('button.chipbtn', { type: 'button', 'aria-pressed': String(!!st.now), title: 'Show only data sets whose newest numbers are on file', onclick: ev => { st.now = !st.now; ev.currentTarget.setAttribute('aria-pressed', String(st.now)); save(); draw(); } }, 'With a current reading'), count), box);
        let shown = all;
        const cols = [{ t: 'Data set', l: 1, wrap: 1 }, { t: 'What it measures', l: 1, wrap: 1 }, { t: 'How often', l: 1, wrap: 1 }, { t: 'Access', l: 1 }, { t: 'What it says now', l: 1, wrap: 1 }, { t: 'As of', l: 1 }];
        function draw() {
          shown = all.filter(({ b, p }) => (st.acc === 'all' || (st.acc === 'free') === isFree(p.access)) && (st.type === 'all' || b.type === st.type) && (st.freq === 'all' || bucket(p.frequency) === st.freq) && (!st.now || p.latest)
            && (!st.q || (p.name + ' ' + (p.what || '') + ' ' + b.c.name + ' ' + (b.f.aka || []).join(' ') + ' ' + (p.latest || '')).toLowerCase().includes(st.q)));
          clear(box); count.textContent = `${shown.length} of ${all.length} data sets · ${new Set(shown.map(x => x.b.c.id)).size} publishers`;
          if (!shown.length) { box.append(JXC.empty('No data set matches', 'Clear the search or widen the filters.')); return; }
          box.append(JXC.tableView(cols, shown.map(({ b, p }) => Object.assign([
            { v: p.name, el: h('span.pub-nm', p.url ? ext(h('b', p.name), p.url) : h('b', p.name), h('span.muted', b.c.name.replace(/\s*\(.*\)$/, ''))) },
            { v: p.what || '', el: h('span.dir-what', p.what || '') }, { v: p.frequency || '', el: h('span.pub-fq', { title: p.frequency || '' }, cap(p.frequency || '')) }, { v: p.access || '', el: accTag(p.access) },
            { v: p.latest || '', el: p.latest ? h('span.pub-now', p.latest) : h('span.muted', isFree(p.access) ? 'Not read yet' : 'Behind a paywall or login') },
            { v: p.latest_date || '', el: p.latest_url ? ext(dayOf(p.latest_date) || 'source', p.latest_url) : null }], { onclick: () => CO.open(b.c) })), { sort: -1 }));
        }
        draw();
        ctx.sub(`${all.length} data sets from ${new Set(all.map(x => x.b.c.id)).size} publishers · click a row for the publisher’s page`);
        ctx.foot(h('span', 'One row for every index, report, statistic or price list. “What it says now” is the newest headline number, read on the page the date links to; paid data sets show no reading. Asking prices and listed stock are not the same as sale prices and sold stock: each publisher’s page says which it is.'));
        return { table: () => ({ cols: [{ t: 'Publisher', l: 1 }, { t: 'Kind', l: 1 }, { t: 'Data set', l: 1 }, { t: 'What it measures', l: 1, wrap: 1 }, { t: 'How often', l: 1 }, { t: 'Access', l: 1 }, { t: 'What it says now', l: 1, wrap: 1 }, { t: 'As of', l: 1 }, { t: 'Link', l: 1 }],
          rows: shown.map(({ b, p }) => [b.c.name, typeName(b.type), p.name, p.what || '', p.frequency || '', accName(p.access), p.latest || '', p.latest_date || '', p.url || '']) }) };
      },
    });
  }
  pubsCard('orgPubs', 'Every data set the organisations publish', 'org');
  pubsCard('mktPubs', 'Every price list, index and data set from marketplaces and services', 'mkt');

  /* ---------- the directory of bodies ---------- */
  function bodyDir(id, title, side) {
    JXC.define({
      id, code: 'DIR', title, kind: 'list', open: false, keys: 'directory list ' + SIDES[side].many + ' ' + SIDES[side].types.join(' '), w: 12, h: 10, minW: 4, minH: 4,
      render(ctx) {
        const all = pool(side), st = Object.assign({ type: 'all', iso: 'all', track: 'all', data: false }, store.get('bodies.' + id, {})); st.q = '';
        const save = () => store.set('bodies.' + id, { type: st.type, iso: st.iso, track: st.track, data: st.data });
        if (!all.length) { ctx.body.append(JXC.empty('Nothing on file yet', 'Each ' + SIDES[side].one + ' appears here once it has been researched.')); ctx.sub('nothing on file'); return {}; }
        const types = SIDES[side].types.filter(t => all.some(b => b.type === t)), isos = [...new Set(all.map(b => b.c.iso).filter(Boolean))].map(i => [i, JXC.cname(i), all.filter(b => b.c.iso === i).length]).sort((a, b) => b[2] - a[2]);
        if (!types.includes(st.type)) st.type = 'all'; if (!isos.some(x => x[0] === st.iso)) st.iso = 'all';
        const search = h('input.inp', { type: 'search', placeholder: 'Find a name, a city or what it does', 'aria-label': 'Find one', oninput: JXC.debounce(() => { st.q = search.value.trim().toLowerCase(); draw(); }, 120) });
        const count = h('span.dir-n'), box = h('div.dir-box');
        ctx.body.append(h('div.dir-ctl', search, JXC.seg([['all', 'All'], ['lab', 'Lab-grown', C.s1], ['nat', 'Natural', C.s2], ['jw', 'Jewellery', C.s3]], st.track, v => { st.track = v; save(); draw(); }, 'Part of the industry'),
          types.length > 1 ? JXC.select([['all', 'Every kind']].concat(types.map(t => [t, typeName(t) + ' (' + all.filter(b => b.type === t).length + ')'])), st.type, v => { st.type = v; save(); draw(); }, 'Kind') : null,
          isos.length > 1 ? JXC.select([['all', 'Every country']].concat(isos.map(s => [s[0], s[1] + ' (' + s[2] + ')'])), st.iso, v => { st.iso = v; save(); draw(); }, 'Country') : null,
          h('button.chipbtn', { type: 'button', 'aria-pressed': String(!!st.data), title: 'Show only those with a list of what they publish', onclick: ev => { st.data = !st.data; ev.currentTarget.setAttribute('aria-pressed', String(st.data)); save(); draw(); } }, 'Publishes data'), count), box);
        let shown = all;
        const cols = [{ t: 'Name', l: 1 }, { t: 'What it is', l: 1, wrap: 1 }, { t: 'Kind', l: 1 }, { t: 'Based in', l: 1 }, { t: 'Members or users', l: 1, wrap: 1 }, { t: 'Data sets' }, { t: 'Figures on file' }];
        function draw() {
          shown = all.filter(b => (st.type === 'all' || b.type === st.type) && (st.iso === 'all' || b.c.iso === st.iso) && (st.track === 'all' || CO.inTrack(b.c, st.track) || b.c.track === 'both') && (!st.data || b.pubs.length)
            && (!st.q || (b.c.name + ' ' + (b.c.names || []).join(' ') + ' ' + (b.f.summary || '') + ' ' + (CO.place(b.c) || '') + ' ' + b.type + ' ' + b.pubs.map(p => p.name).join(' ')).toLowerCase().includes(st.q)));
          clear(box); count.textContent = `${shown.length} of ${all.length} · ${shown.filter(b => b.pubs.length).length} with their data sets listed`;
          if (!shown.length) { box.append(JXC.empty('Nothing matches', 'Clear the search or widen the filters above.')); return; }
          box.append(JXC.tableView(cols, shown.map(b => Object.assign([
            { v: b.c.name, el: h('span.dir-nm.org-nm', h('b', b.c.name), b.c.deep ? h('span.tag.gold', 'Deep dive') : null) }, { v: b.c.what, el: h('span.dir-what', b.c.what || '') }, typeName(b.type), CO.place(b.c) || '',
            { v: b.members, el: h('span.dir-what', b.members || '') }, b.pubs.length || null, b.figs || null], { onclick: () => CO.open(b.c) })), { sort: -1 }));
        }
        draw();
        ctx.sub(`${all.length} on file · click one to open its page`);
        ctx.foot(h('span', 'Researched from each body’s own site and the trade press. Its page lists what it does, who belongs to it, every data set it publishes and the figures on file, each with its source. A blank means nothing is published or nothing has been read yet.'));
        return { table: () => ({ cols: [{ t: 'Name', l: 1 }, { t: 'What it is', l: 1, wrap: 1 }, { t: 'Kind', l: 1 }, { t: 'Based in', l: 1 }, { t: 'Members or users', l: 1, wrap: 1 }, { t: 'Data sets' }, { t: 'Figures on file' }, { t: 'Website', l: 1 }], rows: shown.map(b => [b.c.name, b.c.what, typeName(b.type), CO.place(b.c) || '', b.members, b.pubs.length, b.figs, b.f.website || '']) }) };
      },
    });
  }
  bodyDir('orgDir', 'Organisations: trade bodies, bourses, councils, regulators and bureaus', 'org');
  bodyDir('mktDir', 'Marketplaces, price lists, data services, tender and auction houses', 'mkt');

  /* ---------- the band on Home that leads here ---------- */
  JXC.define({ id: 'hdOrgs', code: 'HDG', title: 'Organisations and marketplaces', kind: 'head', open: false, keys: '', w: 12, h: 1, minW: 2, minH: 1,
    render(ctx) { ctx.body.append(h('div.hd', h('span.t', 'Organisations and marketplaces'), h('span.x', 'Who runs the trade, who lists the stones, and the numbers each one publishes.'), h('button.btn.sm', { type: 'button', onclick: () => JXC.grid.open('orgs') }, 'Open the section →'))); return {}; } });

  /* ---------- their numbers over time ---------- */
  if (JXC.seriesCard) {
    JXC.seriesCard('serOrgs', 'Organisations: their numbers over time', null, { only: s => serSide(s) === 'org', first: /^jbt_us_business_counts/, top: 4, empty: 'Runs of the statistics these bodies publish appear here as their releases are read.' });
    JXC.seriesCard('serMkts', 'Marketplaces and price services: their numbers over time', null, { only: s => serSide(s) === 'mkt', first: /^rapi_monthly/, top: 4, empty: 'Price indexes and listing counts over time appear here as the monthly releases are read.' });
  }
})();
