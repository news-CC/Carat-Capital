/* Evidence: one search across everything the terminal can cite. Companies, brands and organisations (with the names each
   source uses for them, which were accepted, which were rejected as a brand of another owner, and which are still
   candidates), countries, product codes, runs of numbers, single figures, publishers and documents, dated events and
   deals, the health of each live feed, and the corrections log with its reasons. Searching "James Allen" returns the
   brand, its profile, the deal and its listed owner as separate hits. */
(function () {
  'use strict';
  const { h, clear, fmt, store } = JXC;
  const D = JXC.data || {}, EN = (D.entities && D.entities.entities) || [], R = D.research || {}, PF = D.profiles || {}, ST = D.status || {};
  const TYPES = [['all', 'All'], ['entity', 'Companies and brands'], ['place', 'Countries'], ['product', 'Product codes'], ['run', 'Runs of numbers'], ['figure', 'Figures'], ['doc', 'Publishers and documents'], ['event', 'Events and deals'], ['feed', 'Feed health'], ['fix', 'Corrections']];
  const LABEL = Object.fromEntries(TYPES);
  const byId = new Map(EN.map(e => [e.id, e]));
  const nameOf = id => (byId.get(id) || {}).name || id;
  const symOf = id => String(id).startsWith('eq:') ? String(id).slice(3) : null;
  const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

  let IDX = null;
  function build() {
    const out = [], add = (type, title, sub, text, run, extra) => out.push(Object.assign({ type, title, sub, key: norm(title + ' ' + (text || '')), tl: norm(title), run }, extra || {}));
    // Companies, brands, organisations: with what they are part of, and the names that were not merged into them.
    for (const e of EN) {
      if (e.type === 'country') { add('place', e.name, 'Country · ' + e.iso, e.iso, () => JXC.go({ iso: e.iso })); continue; }
      if (e.type === 'product') { add('product', 'HS ' + String(e.id).slice(3) + ': ' + e.name, e.note || 'Product code', String(e.id).slice(3), () => JXC.go({ com: String(e.id).slice(3), ws: 'trade' })); continue; }
      const part = (e.rel || []).map(([r, to]) => (r === 'part of' ? 'Part of ' : r === 'same body as' ? 'Same body as ' : r + ' ') + nameOf(to) + (symOf(to) ? ' (' + symOf(to) + ')' : '')).join('; ');
      const uniq = a => [...new Set(a)];
      const rej = uniq((e.aliases || []).filter(a => a[1] === 'rejected').map(a => a[0])), cand = uniq((e.aliases || []).filter(a => a[1] === 'candidate').map(a => a[0]));
      const kind = e.type === 'brand' ? 'Brand or unit' : e.type === 'organisation' ? 'Organisation' : String(e.id).startsWith('eq:') ? 'Listed company · ' + String(e.id).slice(3) : String(e.id).startsWith('pf:') ? 'Company profile' : 'Private company record';
      const sub = [kind, part, rej.length ? 'Owns: ' + rej.join(', ') + ' (kept separate)' : null, cand.length ? 'Unconfirmed name: ' + cand.join(', ') : null].filter(Boolean).join(' · ');
      const open = () => { const sym = symOf(e.id), pid = String(e.id).replace(/^(pf|co):/, ''); if (e.type === 'brand') { const p = (e.rel || []).find(r => r[0] === 'part of'); if (p && JXC.co.open(symOf(p[1]) || p[1])) return; } if (JXC.co && JXC.co.open(sym || pid)) return; JXC.toast('No company page for ' + e.name + '.'); };
      add('entity', e.name, sub, (e.aliases || []).map(a => a[0]).join(' ') + ' ' + (e.note || '') + ' ' + Object.values(e.ids || {}).join(' '), open, { ent: e });
    }
    for (const s of (JXC.series ? JXC.series.all() : [])) {
      const L = s.points[s.points.length - 1];
      add('run', s.title, ['Run', s.points.length + ' readings to ' + L[0], s.src, s.checked ? '✓ re-checked ' + s.checked : 'as the researcher read it', s.restricted ? 'internal use only' : null].filter(Boolean).join(' · '), [s.entity, s.groupName, s.src, s.id].join(' '), () => JXC.inspect(s.id, L[0]));
    }
    for (const r of R.records || []) add('figure', (r.entity && !String(r.metric).includes(r.entity) ? r.entity + ': ' : '') + r.metric, ['Figure', r.period, r.unit === 'text' ? null : JXC.recValue ? JXC.recValue(r) : r.value, r.src, r.checked ? '✓ re-checked ' + r.checked : null].filter(Boolean).join(' · '), [r.note, r.where, r.city, r.country, r.sec].join(' '), () => r.unit !== 'text' && typeof r.value === 'number' ? JXC.inspect('fig:' + r.id) : (r.url ? window.open(r.url, '_blank', 'noopener') : null));
    for (const s of PF.sources || []) add('doc', s.name, ['Source', s.publisher, s.type, s.covers].filter(Boolean).join(' · ').slice(0, 220), [s.publisher, s.covers, s.url, s.track].join(' '), () => s.url && window.open(s.url, '_blank', 'noopener'), { url: s.url });
    for (const e of R.events || []) add('event', e.title, [fmt.day(e.date), e.type, e.valueUsd ? fmt.usd(e.valueUsd) : null, e.src].filter(Boolean).join(' · '), [(e.ents || []).join(' '), e.type, (e.isos || []).join(' ')].join(' '), () => e.url && window.open(e.url, '_blank', 'noopener'), { url: e.url, date: e.date });
    for (const s of ST.sources || []) if (s && s.name && s.kind !== 'error') add('feed', s.name, [s.ok === false || s.state === 'failed' ? 'Last check failed' : s.state === 'partial' ? 'Partly working' : 'Working', s.asOf ? 'data to ' + String(s.asOf).slice(0, 10) : null, s.note].filter(Boolean).join(' · ').slice(0, 240), [s.what, s.id].join(' '), () => JXC.grid.open('sources'));
    for (const c of R.corrections || []) add('fix', 'Correction: ' + c.id, [c.checked ? 'checked ' + c.checked : null, c.acts.join(', '), c.why].filter(Boolean).join(' · ').slice(0, 260), c.why, () => { const s = JXC.series && JXC.series.get(c.id); if (s) JXC.inspect(s.id); else JXC.toast(c.why || c.id); });
    return out;
  }
  function search(q, type) {
    if (!IDX) IDX = build();
    const qq = norm(q).trim(); if (!qq) return [];
    const words = qq.split(/\s+/);
    const res = [];
    for (const it of IDX) {
      if (type !== 'all' && it.type !== type) continue;
      let s = 0;
      if (it.tl === qq) s = 100; else if (it.tl.startsWith(qq)) s = 70; else if (words.every(w => it.tl.includes(w))) s = 50; else if (words.every(w => it.key.includes(w))) s = 20;
      if (s) res.push([s + (it.type === 'entity' ? 6 : it.type === 'run' ? 4 : 0), it]);
    }
    return res.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }

  JXC.define({
    id: 'evSearch', code: 'EVD', title: 'Search all evidence', kind: 'list', keys: 'evidence search companies brands aliases runs figures sources documents corrections feeds', w: 12, h: 12, minW: 4, minH: 5, open: false,
    render(ctx) {
      const st = Object.assign({ q: '', type: 'all' }, store.get('ev.search', {}));
      const input = h('input.ev-q', { type: 'search', value: st.q, placeholder: 'Search a company, brand, country, product code, run, figure, publisher, deal or correction', 'aria-label': 'Search all evidence', autocomplete: 'off', spellcheck: 'false' });
      const chips = h('div.ev-chips', { role: 'group', 'aria-label': 'Kind of evidence' });
      const box = h('div.scroll.ev-res');
      ctx.body.append(h('div.ev-bar', input), chips, box);
      let last = [];
      const draw = () => {
        store.set('ev.search', st);
        const all = search(st.q, 'all'), hits = st.type === 'all' ? all : all.filter(x => x.type === st.type);
        clear(chips).append(...TYPES.map(([k, l]) => { const n = k === 'all' ? all.length : all.filter(x => x.type === k).length; return h('button.ev-chip', { type: 'button', 'aria-pressed': String(st.type === k), disabled: k !== 'all' && !n && st.q ? true : null, onclick: () => { st.type = k; draw(); } }, l, st.q ? h('span', ' ' + n) : null); }));
        clear(box); last = hits;
        if (!st.q.trim()) {
          const c = (D.entities && D.entities.counts) || {};
          box.append(h('div.ev-empty', h('p', 'One search across every source the terminal can cite: ' + (EN.length ? EN.length + ' companies, brands, organisations, countries and product codes, ' : '') + (JXC.series ? JXC.series.all().length : 0) + ' runs of numbers, ' + (R.records || []).length + ' figures, ' + (PF.sources || []).length + ' publishers and documents, ' + (R.events || []).length + ' events and deals, ' + (ST.sources || []).length + ' live feeds and ' + (R.corrections || []).length + ' corrections.'),
            c.r ? h('p.muted', c.r + ' names were not merged into a listed company because they are its brands or units; ' + (c.c || 0) + ' remain unconfirmed and are shown as such.') : null,
            h('div.ev-try', h('span.muted', 'Try: '), ['James Allen', 'Signet', 'Botswana', '7104.91', 'RAPI', 'Kimberley Process', 'GJEPC'].map(t => h('button.linkbtn', { type: 'button', onclick: () => { st.q = t.replace('7104.91', '710491'); input.value = st.q; draw(); } }, t)))));
          ctx.sub('Type to search'); return;
        }
        ctx.sub(all.length + ' hits' + (st.type !== 'all' ? ', ' + hits.length + ' ' + LABEL[st.type].toLowerCase() : ''));
        if (!hits.length) { box.append(JXC.empty('Nothing matches', 'Try fewer words, another spelling, or a ticker or product code.')); return; }
        const groups = new Map(); for (const it of hits.slice(0, 400)) { if (!groups.has(it.type)) groups.set(it.type, []); groups.get(it.type).push(it); }
        for (const [k, items] of groups) {
          box.append(h('h3.ev-h', LABEL[k], h('span.muted', ' ' + items.length)));
          for (const it of items.slice(0, st.type === 'all' ? 8 : 200)) box.append(h('div.ev-it', { tabindex: 0, role: 'button', onclick: ev => { if (!ev.target.closest('a')) it.run && it.run(); }, onkeydown: ev => { if (ev.key === 'Enter') it.run && it.run(); } },
            h('div.ev-t', it.title), h('div.ev-s', it.sub), it.ent && (it.ent.aliases || []).some(a => a[1] !== 'accepted') ? h('div.ev-al', (it.ent.aliases || []).filter((a, i, all) => a[1] !== 'accepted' && all.findIndex(b => b[0] === a[0] && b[1] === a[1]) === i).map(a => h('span.tag' + (a[1] === 'rejected' ? '.br-bg' : '.br-amber'), { title: a[2] }, (a[1] === 'rejected' ? 'Not merged: ' : 'Unconfirmed: ') + a[0]))) : null,
            it.url ? h('div.ev-u', JXC.srcLink(it.url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 80), it.url)) : null));
          if (st.type === 'all' && items.length > 8) box.append(h('button.linkbtn.ev-more', { type: 'button', onclick: () => { st.type = k; draw(); } }, 'All ' + items.length + ' ' + LABEL[k].toLowerCase() + ' →'));
        }
        ctx.tableChanged();
      };
      let t = null; input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { st.q = input.value; draw(); }, 120); });
      draw();
      JXC.evidence = { open(q) { st.q = q; st.type = 'all'; input.value = q; draw(); } };
      ctx.foot(h('span', 'Names: accepted where a source uses the body’s own name; "not merged" where the name is a brand or unit of another owner; "unconfirmed" where a record carries a ticker but the names differ. The rules are in collector/lib/store.mjs.'));
      return { table: () => ({ cols: [{ t: 'Kind', l: 1 }, { t: 'Title', l: 1 }, { t: 'Detail', l: 1 }, { t: 'Link', l: 1 }], rows: last.map(it => [LABEL[it.type], it.title, it.sub, it.url ? { v: it.url, el: JXC.srcLink('source', it.url) } : '']) }) };
    },
  });
  // From the top search: open this screen with the words typed.
  JXC.evidenceSearch = q => { store.set('ev.search', { q, type: 'all' }); if (JXC.grid.ws && JXC.grid.ws.id === 'evidence' && JXC.evidence) JXC.evidence.open(q); else JXC.grid.open('evidence'); };

  JXC.extraScreens.push({ id: 'evidence', tab: 'Search all evidence', name: 'Evidence', section: 'src', before: 'orgs',
    desc: 'One search across every company, brand, country, product code, run, figure, publisher, deal, feed and correction, with the names each source uses and which were merged.',
    bands: [[12, ['evSearch', 12]]], opts: { filters: [] } });
})();
