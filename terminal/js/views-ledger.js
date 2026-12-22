/* Workspace > My stones and quotes: the owner's private purchase, quote and sales history (logic in ledger-core.js).
   Private by default: kept in this browser only, never in public samples, never in a shared report unless the owner adds
   chosen fields to a supplier brief. The synthetic example is labelled as such and can be undone as one batch. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, store } = JXC;
  const C = JXC.ledgerCore; if (!C) return;
  const KEY = 'ledger.v1';
  const load = () => C.Ledger(store.get(KEY, null));
  const persist = L => { try { store.set(KEY, L.state()); JXC.set({ ledger: Date.now() }); return true; } catch (e) { JXC.toast('Not saved: the browser refused the write. Nothing was changed.'); return false; } };
  JXC.ledger = { load, mergeBackup: body => { const L = load(); L.restore(JSON.stringify({ kind: 'carat-capital-ledger', schema: 1, size: JSON.stringify(body).length, body })); persist(L); } };
  const money = (v, c) => isNum(v) ? (c && c !== 'USD' ? c + ' ' : '$') + v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '–';
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], day = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? +m[3] + ' ' + MON[+m[2] - 1] + ' ' + m[1] : '–'; };
  const on = (ctx, draw) => ctx.on((s, k) => { if (k.includes('ledger')) draw(); });

  // The labelled synthetic example from the release brief, plus two past purchases and a lot that was partly sold.
  const SYNTH = [
    { type: 'quote', date: '2026-12-01', supplier: 'SYNTHETIC supplier A', lot: 'SYN-A', origin: 'natural', shape: 'round', carat: 1.0, colour: 'G', clarity: 'VS1', cut: 'EX', fluorescence: 'NONE', lab: 'GIA', treatment: 'NONE', currency: 'USD', reference_list: 'Synthetic reference', reference_date: '2026-11-28', reference_ppc: 1000, discount_pct: 5, costs: 40, terms: '30 days', note: 'Synthetic example' },
    { type: 'quote', date: '2026-12-01', supplier: 'SYNTHETIC supplier B', lot: 'SYN-B', origin: 'natural', shape: 'round', carat: 1.0, colour: 'G', clarity: 'VS1', cut: 'EX', fluorescence: 'NONE', lab: 'GIA', treatment: 'NONE', currency: 'USD', reference_list: 'Synthetic reference', reference_date: '2026-11-28', reference_ppc: 1000, discount_pct: 3, costs: 5, terms: '30 days', note: 'Synthetic example' },
    { type: 'purchase', date: '2026-06-01', supplier: 'SYNTHETIC supplier C', lot: 'SYN-P1', origin: 'natural', shape: 'round', carat: 1.0, colour: 'G', clarity: 'VS1', cut: 'EX', fluorescence: 'NONE', lab: 'GIA', treatment: 'NONE', currency: 'USD', price_per_carat: 960, total: 960, units: 1, terms: '30 days', note: 'Synthetic example' },
    { type: 'purchase', date: '2026-07-01', supplier: 'SYNTHETIC supplier D', lot: 'SYN-P2', origin: 'natural', shape: 'round', carat: 1.0, colour: 'G', clarity: 'VS1', cut: 'EX', fluorescence: 'NONE', lab: 'GIA', treatment: 'NONE', currency: 'USD', price_per_carat: 990, total: 990, units: 1, terms: '30 days', note: 'Synthetic example' },
    { type: 'sale', date: '2026-08-10', lot: 'SYN-P1', currency: 'USD', total: 1350, units: 1, note: 'Synthetic example' },
  ];

  /* ---------- entry, import, batches, backup ---------- */
  JXC.define({ id: 'lgIn', code: 'LGI', title: 'Record or import', keys: 'ledger import csv template purchase quote sale stock backup private', w: 5, h: 10, minW: 4, minH: 6,
    render(ctx) {
      const box = h('div.scroll.dp-txt'); ctx.body.append(box);
      const draw = () => {
        clear(box); const L = load(), st = L.state();
        box.append(h('p.muted', 'Private: kept only in this browser (' + (location.host || 'local file') + '), never in shared samples. ' + st.events.length + ' events in ' + st.batches.filter(b => !b.undone).length + ' batches.'));
        // Manual entry: every field optional except what each event type needs.
        const inputs = {}, grid = h('div.lg-grid');
        for (const f of C.FIELDS) { const el = f === 'type' ? h('select.rpx-inp', C.TYPES.map(t => h('option', { value: t }, t))) : h('input.rpx-inp', { type: f === 'date' || f === 'reference_date' || f === 'fx_date' ? 'date' : 'text', placeholder: f.replace(/_/g, ' '), 'aria-label': f.replace(/_/g, ' ') }); inputs[f] = el; grid.append(h('label', f.replace(/_/g, ' '), el)); }
        const msg = h('p.muted');
        box.append(h('h4', 'Add one event'), grid, h('button.btn.sm.primary', { type: 'button', onclick: () => { const row = {}; for (const [k, el] of Object.entries(inputs)) row[k] = el.value; const r = L.importRows([row], { commit: true, source: 'manual' }); if (r.errors.length) msg.textContent = 'Not added: ' + r.errors[0].errs.join('; '); else if (r.duplicates.length) msg.textContent = 'Not added: the same event is already recorded.'; else if (persist(L)) draw(); } }, 'Add'), msg);
        // CSV: template, mapping by header, preview, then commit as one batch.
        const file = h('input', { type: 'file', accept: '.csv,text/csv', 'aria-label': 'CSV file to import' }), pv = h('div');
        file.onchange = () => { const f = file.files && file.files[0]; if (!f) return; f.text().then(txt => {
          const rows = C.parseCSV(txt); if (rows.length < 2) { pv.textContent = 'The file has no rows.'; return; }
          const head = rows[0].map(x => x.trim().toLowerCase().replace(/\s+/g, '_')), map = head.map(x => C.FIELDS.includes(x) ? x : null);
          const objs = rows.slice(1).map(r => Object.fromEntries(map.map((k, i) => [k, r[i]]).filter(([k]) => k)));
          const p = L.importRows(objs);
          clear(pv).append(h('p', 'Columns used: ' + map.filter(Boolean).join(', ') + '. Ignored: ' + (head.filter((x, i) => !map[i]).join(', ') || 'none') + '.'), h('p', p.ok.length + ' rows ready, ' + p.duplicates.length + ' already recorded, ' + p.errors.length + ' with errors.'),
            p.errors.length ? h('ul', p.errors.slice(0, 8).map(e => h('li', 'Row ' + e.row + ': ' + e.errs.join('; ')))) : null,
            p.ok.length ? h('button.btn.sm.primary', { type: 'button', onclick: () => { const r = L.importRows(objs, { commit: true, source: f.name }); if (persist(L)) { JXC.toast(r.ok.length + ' events imported as one batch; it can be undone.'); draw(); } } }, 'Import ' + p.ok.length + ' rows as one batch') : null);
        }); };
        box.append(h('h4', 'Import a CSV'), h('div.lg-row', h('button.btn.sm', { type: 'button', onclick: () => JXC.exp.save('carat-capital-ledger-template.csv', '﻿' + C.template(), 'text/csv') }, 'Download the template'), file), pv);
        box.append(h('h4', 'Batches'), st.batches.length ? h('table.t', h('tbody', st.batches.slice().reverse().map(b => h('tr', h('td.l', day(b.at) + ' · ' + b.source + (b.synthetic ? ' (SYNTHETIC)' : '')), h('td.num', b.added + ' added' + (b.duplicates ? ', ' + b.duplicates + ' duplicates skipped' : '')), h('td.l', b.undone ? h('span.muted', 'undone ' + day(b.undone)) : h('button.btn.sm', { type: 'button', onclick: () => { L.undo(b.id); if (persist(L)) draw(); } }, 'Undo')))))) : h('p.muted', 'None yet.'));
        const rfile = h('input', { type: 'file', accept: '.json', 'aria-label': 'Ledger backup to restore' });
        rfile.onchange = () => { const f = rfile.files && rfile.files[0]; if (!f) return; f.text().then(txt => { const r = L.restore(txt); if (r.error) JXC.toast('Not restored: ' + r.error + '.'); else if (persist(L)) { JXC.toast('Restored ' + r.added + ' events; ' + r.skipped + ' were already here.'); draw(); } }); };
        box.append(h('h4', 'Backup'), h('div.lg-row', h('button.btn.sm', { type: 'button', onclick: () => JXC.exp.save('carat-capital-ledger-' + new Date().toISOString().slice(0, 10) + '.json', L.backup(), 'application/json') }, 'Back up the ledger'), h('span.muted', 'Restore:'), rfile),
          h('h4', 'Try it'), h('button.btn.sm', { type: 'button', onclick: () => { const r = L.importRows(SYNTH, { commit: true, source: 'SYNTHETIC example', synthetic: true }); if (persist(L)) JXC.toast(r.ok.length ? 'Loaded ' + r.ok.length + ' SYNTHETIC events as one batch (undo it under Batches).' : 'The synthetic example is already loaded.'); } }, 'Load the labelled synthetic example'));
        ctx.sub('private · ' + st.events.length + ' events');
      };
      draw(); on(ctx, draw); return {};
    } });

  /* ---------- quote check: is the claimed discount real, against what, on which terms ---------- */
  JXC.define({ id: 'lgQuote', code: 'LGQ', title: 'Check a quote', keys: 'quote discount compare comparable purchase supplier strict', w: 7, h: 10, minW: 4, minH: 6,
    render(ctx) {
      const box = h('div.scroll.dp-txt'); ctx.body.append(box);
      const pick = new Set(store.get('lg.pick', [])), relax = new Set(store.get('lg.relax', []));
      const draw = () => {
        clear(box); const L = load(), quotes = L.events('quote'), buys = L.events('purchase');
        if (!quotes.length) { box.append(JXC.empty('No quotes recorded', 'Add a quote, import a CSV, or load the labelled synthetic example in "Record or import".')); ctx.sub(''); return; }
        box.append(h('p.muted', 'Tick two or more quotes to compare them on the same reference and terms. Strict by default; relax a field only on purpose.'),
          h('table.t', h('thead', h('tr', ['', 'Date', 'Supplier', 'Lot', 'Stone', 'Quoted', 'Terms'].map((c, i) => h(i ? 'th.l' : 'th', c)))), h('tbody', quotes.map(q => h('tr', h('td', h('input', { type: 'checkbox', checked: pick.has(q.id) ? true : null, 'aria-label': 'Compare ' + (q.lot || q.id), onchange: e => { e.target.checked ? pick.add(q.id) : pick.delete(q.id); store.set('lg.pick', [...pick]); draw(); } })),
            h('td.l', day(q.date)), h('td.l', q.supplier || '–'), h('td.l', q.lot || q.stone || '–'), h('td.l', [q.origin, q.shape, isNum(q.carat) ? q.carat + ' ct' : null, q.colour, q.clarity, q.lab].filter(Boolean).join(' ')),
            h('td.l', isNum(q.reference_ppc) && isNum(q.discount_pct) ? q.discount_pct + '% off ' + money(q.reference_ppc, q.currency) + ' (' + (q.reference_list || 'reference') + ', ' + day(q.reference_date) + ')' + (isNum(q.costs) ? ' + ' + money(q.costs, q.currency) + ' costs' : '') : money(q.price_per_carat, q.currency) + '/ct'), h('td.l', q.terms || '–'))))));
        box.append(h('div.lg-row', h('span.muted', 'Relax on purpose:'), ...C.MATCH.map(f => h('label.is-chk', h('input', { type: 'checkbox', checked: relax.has(f) ? true : null, onchange: e => { e.target.checked ? relax.add(f) : relax.delete(f); store.set('lg.relax', [...relax]); draw(); } }), ' ' + C.LABEL[f]))));
        const sel = quotes.filter(q => pick.has(q.id));
        if (sel.length >= 1) {
          const r = C.compareQuotes(sel, { relax: [...relax], currency: 'USD' });
          if (!r.ok) box.append(h('div.lg-block', h('b', 'Not comparable as they stand: '), h('ul', r.blocked.map(x => h('li', x))), h('p.muted', 'Fix the inputs, or relax a field on purpose (it will be listed).')));
          else {
            box.append(h('div.lg-ok', h('p', h('b', 'Effective price per carat on stated terms (reference × (1 − discount) + costs per carat):')),
              h('table.t', h('tbody', r.ranked.map(x => h('tr', h('td.l', (x.q.supplier || '') + ' · ' + (x.q.lot || '')), h('td.l', x.basis + (x.costs ? ' + ' + money(x.costs, x.q.currency) + ' costs per carat' : '') + (x.rate ? ' × ' + x.rate + ' (' + (x.q.fx_source || 'rate') + ', ' + day(x.q.fx_date) + ')' : '')), h('td.num', h('b', money(x.v, r.currency))))))),
              r.ranked.length > 1 ? h('p', h('b', (r.best.q.supplier || 'The best quote') + ' is cheaper by ' + money(r.advantage, r.currency) + ' per carat'), ' once costs are included.' + (r.relaxed.length ? ' Relaxed: ' + r.relaxed.join(', ') + '.' : '')) : h('p', r.note)));
          }
          const cmp = C.comparables(sel[0], buys, { relax: [...relax] });
          box.append(h('h4', 'Comparable purchases you made (' + (cmp.strict ? 'strict' : 'relaxed: ' + cmp.relaxed.join(', ')) + ')'),
            cmp.n ? h('p', cmp.n + ' purchase' + (cmp.n === 1 ? '' : 's') + ' from ' + cmp.suppliers + ' supplier' + (cmp.suppliers === 1 ? '' : 's') + ': median ' + money(cmp.median) + '/ct, range ' + money(cmp.low) + '–' + money(cmp.high) + '. Executed prices, not asks: compare with care.' + (cmp.n < 3 ? ' A small sample.' : '')) : h('p', cmp.request),
            h('table.t', h('tbody', cmp.rows.slice(0, 12).map(x => h('tr', h('td.l', day(x.p.date) + ' · ' + (x.p.supplier || '') + ' · ' + (x.p.lot || '')), h('td.num', money(x.p.price_per_carat, x.p.currency) + '/ct'), h('td.l', x.eligible ? 'matches: ' + x.matched.join(', ') : 'not comparable: ' + (x.mismatched.join('; ') || 'older than a year') + ' (' + x.age + ' days old)'))))));
        }
        ctx.sub(sel.length ? sel.length + ' quotes selected' : quotes.length + ' quotes');
      };
      draw(); on(ctx, draw); return {};
    } });

  /* ---------- lots and sales; supplier questions ---------- */
  JXC.define({ id: 'lgLots', code: 'LGL', title: 'Lots, sales and stock age', keys: 'lot cohort sales margin sell-through markdown stock age returns', w: 7, h: 7, minW: 4, minH: 4,
    render(ctx) {
      const box = h('div.scroll.dp-txt'); ctx.body.append(box);
      const draw = () => {
        clear(box); const cs = C.cohorts(load().events());
        if (!cs.length) { box.append(JXC.empty('No purchases recorded', 'Lots appear once a purchase with a lot ID is recorded.')); return; }
        box.append(h('table.t', h('thead', h('tr', ['Lot', 'Bought', 'Net sold', 'Left', 'Sell-through', 'Margin', 'Stock age', 'Note'].map((c, i) => h(i === 0 || i === 7 ? 'th.l' : 'th', c)))),
          h('tbody', cs.map(c => h('tr', h('td.l', c.lot), h('td.num', String(c.bought)), h('td.num', String(c.sold - c.returned)), h('td.num', String(c.left)), h('td.num', isNum(c.sellThrough) ? c.sellThrough.toFixed(0) + '%' : '–'), h('td.num', isNum(c.margin) ? c.margin.toFixed(1) + '%' : '–'), h('td.num', isNum(c.ageDays) ? c.ageDays + ' days' : '–'), h('td.l.muted', c.issues.join('; ') || (c.left ? 'unsold units remain' : '')))))),
          h('p.muted', cs[0].method));
      };
      draw(); on(ctx, draw); return {};
    } });
  JXC.define({ id: 'lgAsk', code: 'LGA', title: 'Questions to suppliers', keys: 'supplier question reply terms outcome follow-up', w: 5, h: 7, minW: 3, minH: 4,
    render(ctx) {
      const box = h('div.scroll.dp-txt'); ctx.body.append(box);
      const draw = () => {
        clear(box); const L = load(), qs = L.state().questions;
        const sup = h('input.rpx-inp', { placeholder: 'Supplier alias', 'aria-label': 'Supplier alias' }), q = h('input.rpx-inp', { placeholder: 'Question', 'aria-label': 'Question' }), due = h('input.rpx-inp', { type: 'date', 'aria-label': 'Follow up by' });
        box.append(h('div.lg-row', sup, q, due, h('button.btn.sm.primary', { type: 'button', onclick: () => { if (!q.value.trim()) return; L.ask({ supplier: sup.value.trim() || null, question: q.value.trim(), due: due.value || null }); if (persist(L)) draw(); } }, 'Add')));
        if (!qs.length) box.append(h('p.muted', 'No open questions. Record what you asked, the reply, the terms agreed and what you decided.'));
        for (const x of qs.slice().reverse()) {
          const rep = h('input.rpx-inp', { value: x.reply || '', placeholder: 'Reply', 'aria-label': 'Reply' }), terms = h('input.rpx-inp', { value: x.terms || '', placeholder: 'Terms agreed (yours, as entered)', 'aria-label': 'Terms agreed' });
          const out = h('select.rpx-inp', [['', 'Outcome…'], ['bought', 'Bought'], ['declined', 'Declined'], ['waiting', 'Waiting']].map(([v, t]) => h('option', { value: v, selected: x.outcome === v ? true : null }, t)));
          box.append(h('div.lg-q', h('b', (x.supplier || 'Supplier') + ': ' + x.question), h('div.muted', 'Asked ' + day(x.at) + (x.due ? ' · follow up by ' + day(x.due) : '')), rep, terms, out, h('button.btn.sm', { type: 'button', onclick: () => { L.answer(x.id, { reply: rep.value || null, terms: terms.value || null, outcome: out.value || null }); if (persist(L)) draw(); } }, 'Save')));
        }
        ctx.sub(qs.filter(x => !x.outcome).length + ' open');
      };
      draw(); on(ctx, draw); return {};
    } });

  JXC.extraScreens.push({ id: 'ledger', tab: 'My stones and quotes', name: 'My stones and quotes (private)', section: 'tools', before: 'theses',
    desc: 'Your own quotes, purchases, stock and sales, kept privately in this browser: check a supplier’s discount on the same reference and terms, find your comparable purchases, follow lots to sale, and log supplier questions.',
    bands: [[10, ['lgQuote', 7], ['lgIn', 5]], [7, ['lgLots', 7], ['lgAsk', 5]]], opts: { filters: [] } });
})();
