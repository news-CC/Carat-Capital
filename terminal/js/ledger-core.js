/* The owner's private stone ledger: logic only (no screen), so it can be tested on its own (tests/ledger.mjs).
   Events are kept separately and never mixed: quote (an offer), purchase (executed), stock, sale, return, cost.
   Rules this file enforces:
   - A quote is one observation of an asking price; it is never compared with an executed trade as if equivalent.
   - Discounts are compared only against the same reference (list and date) and the same terms.
   - Strict matching by default: natural or lab-grown, shape, size band, colour, clarity, cut, fluorescence, grading lab and
     treatment must agree. Any relaxation is deliberate and listed.
   - Currencies are converted only with a dated rate the user or a source supplied; otherwise the comparison is blocked.
   - Landed cost is worked out only when every cost input is present.
   Nothing here is sent anywhere; the screen stores it in this browser only. */
(function (root) {
  'use strict';
  const isNum = v => typeof v === 'number' && isFinite(v);
  const num = v => { if (v === null || v === undefined || v === '') return null; const n = +String(v).replace(/[,\s]/g, ''); return isFinite(n) ? n : null; };
  const TYPES = ['quote', 'purchase', 'stock', 'sale', 'return', 'cost'];
  // The fields of an event. Customer identities are never asked for.
  const FIELDS = ['type', 'date', 'supplier', 'lot', 'stone', 'origin', 'shape', 'carat', 'colour', 'clarity', 'cut', 'fluorescence', 'lab', 'certificate', 'treatment', 'currency', 'price_per_carat', 'total', 'reference_list', 'reference_date', 'reference_ppc', 'discount_pct', 'costs', 'terms', 'fees', 'fx_rate', 'fx_source', 'fx_date', 'units', 'note'];
  const MATCH = ['origin', 'shape', 'sizeBand', 'colour', 'clarity', 'cut', 'fluorescence', 'lab', 'treatment'];
  const LABEL = { origin: 'natural or lab-grown', shape: 'shape', sizeBand: 'size band', colour: 'colour', clarity: 'clarity', cut: 'cut', fluorescence: 'fluorescence', lab: 'grading lab', treatment: 'treatment' };
  const BANDS = [[0.18, 0.229], [0.23, 0.299], [0.30, 0.399], [0.40, 0.499], [0.50, 0.699], [0.70, 0.899], [0.90, 0.999], [1.00, 1.499], [1.50, 1.999], [2.00, 2.999], [3.00, 3.999], [4.00, 4.999], [5.00, 99]];
  const sizeBand = c => { const b = BANDS.find(x => c >= x[0] && c <= x[1]); return b ? b[0].toFixed(2) + '–' + (b[1] >= 99 ? '' : b[1].toFixed(2)) + ' ct' : null; };
  const norm = s => s == null ? null : String(s).trim().toUpperCase() || null;

  function clean(raw) {
    const e = {}; for (const f of FIELDS) e[f] = raw[f] === undefined || raw[f] === '' ? null : raw[f];
    e.type = String(e.type || '').trim().toLowerCase();
    for (const f of ['carat', 'price_per_carat', 'total', 'reference_ppc', 'discount_pct', 'costs', 'fees', 'fx_rate', 'units']) e[f] = num(e[f]);
    for (const f of ['origin', 'shape', 'colour', 'clarity', 'cut', 'fluorescence', 'lab', 'treatment', 'currency', 'terms', 'reference_list']) e[f] = norm(e[f]);
    if (e.origin === 'LAB' || e.origin === 'LAB-GROWN' || e.origin === 'LGD') e.origin = 'LAB'; else if (e.origin === 'NATURAL' || e.origin === 'MINED') e.origin = 'NATURAL';
    // Price per carat and total are kept as given; one is derived from the other only with a weight.
    if (!isNum(e.price_per_carat) && isNum(e.total) && isNum(e.carat) && e.carat > 0) { e.price_per_carat = e.total / e.carat; e.ppc_derived = true; }
    if (!isNum(e.total) && isNum(e.price_per_carat) && isNum(e.carat)) { e.total = e.price_per_carat * e.carat; e.total_derived = true; }
    e.sizeBand = isNum(e.carat) ? sizeBand(e.carat) : null;
    return e;
  }
  function validate(e) {
    const errs = [];
    if (!TYPES.includes(e.type)) errs.push('type must be one of ' + TYPES.join(', '));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(e.date || ''))) errs.push('date must be YYYY-MM-DD');
    if (['quote', 'purchase', 'sale', 'return'].includes(e.type) && !isNum(e.price_per_carat) && !isNum(e.total) && !(isNum(e.reference_ppc) && isNum(e.discount_pct))) errs.push('a price is needed: price per carat, total, or reference and discount');
    if (['quote', 'purchase', 'sale', 'return', 'stock'].includes(e.type) && !e.lot && !e.stone) errs.push('a lot or stone ID is needed to link events');
    if (e.currency && !/^[A-Z]{3}$/.test(e.currency)) errs.push('currency must be a three-letter code');
    if (isNum(e.discount_pct) && (e.discount_pct < -100 || e.discount_pct > 100)) errs.push('discount must be between −100 and 100 per cent');
    return errs;
  }
  // The same event entered twice: same type, date, supplier, lot/stone and price.
  const dupKey = e => [e.type, e.date, (e.supplier || '').toLowerCase(), e.lot || '', e.stone || '', isNum(e.price_per_carat) ? e.price_per_carat.toFixed(4) : '', isNum(e.total) ? e.total.toFixed(2) : '', isNum(e.discount_pct) ? e.discount_pct : ''].join('|');

  /* ---------- the store: events with batches, undo and backup ---------- */
  function Ledger(state) {
    const st = state && state.events ? state : { schema: 1, events: [], batches: [], questions: [] };
    const api = {
      state: () => st,
      // Import a batch: rows already mapped to field names. Returns a preview unless commit is true.
      importRows(rows, opts) {
        const o = Object.assign({ commit: false, source: 'manual' }, opts || {}), seen = new Set(st.events.map(dupKey)), out = { ok: [], errors: [], duplicates: [] };
        rows.forEach((r, i) => { const e = clean(r), errs = validate(e); if (errs.length) { out.errors.push({ row: i + 1, errs }); return; } const k = dupKey(e); if (seen.has(k)) { out.duplicates.push({ row: i + 1, key: k }); return; } seen.add(k); out.ok.push(e); });
        if (o.commit && out.ok.length) {
          const id = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
          out.ok.forEach((e, i) => { e.id = id + '-' + (i + 1); e.batch = id; });
          st.events.push(...out.ok); st.batches.push({ id, at: new Date().toISOString(), source: o.source, rows: rows.length, added: out.ok.length, duplicates: out.duplicates.length, errors: out.errors.length, synthetic: !!o.synthetic });
          out.batch = id;
        }
        return out;
      },
      undo(batchId) { const n = st.events.length; st.events = st.events.filter(e => e.batch !== batchId); const b = st.batches.find(x => x.id === batchId); if (b) b.undone = new Date().toISOString(); return n - st.events.length; },
      events: (type) => st.events.filter(e => !type || e.type === type),
      backup() { const body = JSON.stringify(st); return JSON.stringify({ kind: 'carat-capital-ledger', schema: 1, at: new Date().toISOString(), size: body.length, body: st }); },
      restore(text) {
        let j; try { j = JSON.parse(text); } catch (e) { return { error: 'not JSON' }; }
        if (!j || j.kind !== 'carat-capital-ledger' || !j.body || !Array.isArray(j.body.events)) return { error: 'not a ledger backup' };
        if (JSON.stringify(j.body).length !== j.size) return { error: 'the backup is damaged (size does not match)' };
        const have = new Set(st.events.map(e => e.id)), add = j.body.events.filter(e => !have.has(e.id));
        st.events.push(...add); for (const b of j.body.batches || []) if (!st.batches.some(x => x.id === b.id)) st.batches.push(b);
        for (const q of j.body.questions || []) if (!st.questions.some(x => x.id === q.id)) st.questions.push(q);
        return { added: add.length, skipped: j.body.events.length - add.length };
      },
      ask(q) { const x = Object.assign({ id: 'q' + Date.now().toString(36), at: new Date().toISOString(), reply: null, terms: null, outcome: null }, q); st.questions.push(x); return x; },
      answer(id, patch) { const q = st.questions.find(x => x.id === id); if (q) Object.assign(q, patch, { updated: new Date().toISOString() }); return q; },
    };
    return api;
  }

  /* ---------- pricing a quote: the effective price per carat on stated terms ---------- */
  // effective = reference × (1 − discount) + costs per carat. Only with a reference and discount, or a price per carat.
  function effective(e, fx) {
    const why = [];
    let ppc = isNum(e.reference_ppc) && isNum(e.discount_pct) ? e.reference_ppc * (1 - e.discount_pct / 100) : e.price_per_carat;
    if (!isNum(ppc)) return { ok: false, why: ['no price'] };
    const costs = isNum(e.costs) || isNum(e.fees) ? ((e.costs || 0) + (e.fees || 0)) / (isNum(e.carat) && e.carat > 0 ? e.carat : 1) : 0;
    let v = ppc + costs, ccy = e.currency || 'USD', rate = null;
    if (fx && fx.to && ccy !== fx.to) {
      if (!isNum(e.fx_rate) || !e.fx_date) return { ok: false, why: ['in ' + ccy + ' with no dated exchange rate to ' + fx.to], ppc, costs };
      rate = e.fx_rate; v = v * rate; ccy = fx.to;
    }
    return { ok: true, v, ppc, costs, currency: ccy, rate, basis: isNum(e.reference_ppc) && isNum(e.discount_pct) ? (e.reference_list || 'reference') + ' ' + e.reference_ppc + ' less ' + e.discount_pct + '%' : 'price per carat as quoted' };
  }
  // Rank quotes against each other, strictly: blocked with reasons when they are not comparable.
  function compareQuotes(qs, opts) {
    const o = Object.assign({ relax: [], currency: null }, opts || {}), rows = qs.map(clean);
    const block = [];
    const kinds = new Set(rows.map(r => r.type)); if (kinds.size > 1) block.push('an asking quote cannot be ranked against an executed trade (' + [...kinds].join(' and ') + ')');
    for (const f of MATCH) if (!o.relax.includes(f)) { const vals = new Set(rows.map(r => r[f] == null ? '(missing)' : r[f])); if (vals.size > 1) block.push(LABEL[f] + ' differs: ' + [...vals].join(' vs ')); }
    const refs = new Set(rows.map(r => isNum(r.reference_ppc) ? (r.reference_list || '') + '@' + (r.reference_date || '') + '=' + r.reference_ppc : 'none')); if (refs.size > 1 && rows.some(r => isNum(r.discount_pct))) block.push('the discounts are against different references (' + [...refs].join(' vs ') + ')');
    const terms = new Set(rows.map(r => r.terms || '(missing)')); if (terms.size > 1) block.push('payment terms differ: ' + [...terms].join(' vs '));
    const ccys = new Set(rows.map(r => r.currency || 'USD')); const to = o.currency || (ccys.size === 1 ? [...ccys][0] : null);
    const priced = rows.map(r => Object.assign({ q: r }, effective(r, to ? { to } : null)));
    if (!to) block.push('different currencies and no target currency chosen');
    for (const p of priced) if (!p.ok) block.push((p.q.supplier || p.q.lot || 'a quote') + ': ' + p.why.join('; '));
    if (block.length) return { ok: false, blocked: block, relaxed: o.relax.map(f => LABEL[f]), rows: priced };
    const ranked = priced.slice().sort((a, b) => a.v - b.v), best = ranked[0], next = ranked[1];
    return { ok: true, currency: to, ranked, best, advantage: next ? next.v - best.v : null, relaxed: o.relax.map(f => LABEL[f]), note: rows.length < 2 ? 'A single quote is one observation, not a market.' : null };
  }
  // Comparable executed purchases for a quote, strict by default.
  function comparables(quote, purchases, opts) {
    const o = Object.assign({ relax: [], maxAgeDays: 365, now: Date.now() }, opts || {}), q = clean(quote), out = [];
    for (const p0 of purchases) {
      const p = clean(p0); if (p.type !== 'purchase') continue;
      const mism = MATCH.filter(f => !o.relax.includes(f) && (q[f] || null) !== (p[f] || null));
      const age = Math.round((o.now - Date.parse(p.date)) / 864e5);
      out.push({ p, matched: MATCH.filter(f => (q[f] || null) === (p[f] || null)).map(f => LABEL[f]), mismatched: mism.map(f => LABEL[f] + ' ' + (p[f] || 'missing') + ' vs ' + (q[f] || 'missing')), age, eligible: !mism.length && age <= o.maxAgeDays });
    }
    const ok = out.filter(x => x.eligible), vals = ok.map(x => x.p.price_per_carat).filter(isNum).sort((a, b) => a - b);
    const med = vals.length ? (vals.length % 2 ? vals[(vals.length - 1) / 2] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2) : null;
    const suppliers = new Set(ok.map(x => (x.p.supplier || '').toLowerCase()).filter(Boolean));
    const missing = MATCH.filter(f => q[f] == null).map(f => LABEL[f]);
    return { strict: !o.relax.length, relaxed: o.relax.map(f => LABEL[f]), n: ok.length, suppliers: suppliers.size, median: med, low: vals[0] ?? null, high: vals[vals.length - 1] ?? null, rows: out, request: !ok.length ? 'No comparable purchase on file. To compare, record: ' + (missing.length ? missing.join(', ') + ' for this quote; ' : '') + 'past purchases with the same ' + MATCH.filter(f => !o.relax.includes(f)).map(f => LABEL[f]).join(', ') + '.' : null };
  }
  // Lots: purchases linked to sales and returns by lot ID. Margin and sell-through only where units reconcile.
  function cohorts(events) {
    const by = {}; for (const e0 of events) { const e = clean(e0); const k = e.lot || e.stone; if (!k) continue; (by[k] = by[k] || { lot: k, buy: [], sale: [], ret: [], cost: [] }); ({ purchase: by[k].buy, sale: by[k].sale, return: by[k].ret, cost: by[k].cost })[e.type] && ({ purchase: by[k].buy, sale: by[k].sale, return: by[k].ret, cost: by[k].cost })[e.type].push(e); }
    return Object.values(by).filter(c => c.buy.length).map(c => {
      const u = a => a.reduce((t, e) => t + (isNum(e.units) ? e.units : 1), 0), amt = a => a.reduce((t, e) => t + (isNum(e.total) ? e.total : 0), 0);
      const bought = u(c.buy), sold = u(c.sale), returned = u(c.ret), net = sold - returned, left = bought - net;
      const ccys = new Set([...c.buy, ...c.sale, ...c.ret, ...c.cost].map(e => e.currency || 'USD'));
      const issues = []; if (ccys.size > 1) issues.push('more than one currency');
      if (net > bought) issues.push('more sold than bought');
      if ([...c.buy, ...c.sale].some(e => !isNum(e.total))) issues.push('a purchase or sale has no total');
      const unitCost = bought ? (amt(c.buy) + amt(c.cost)) / bought : null, revenue = amt(c.sale) - amt(c.ret);
      const ok = !issues.length && net > 0;
      const firstBuy = c.buy.map(e => e.date).sort()[0], lastSale = c.sale.map(e => e.date).sort().pop() || null;
      return { lot: c.lot, bought, sold, returned, left, sellThrough: bought ? net / bought * 100 : null, revenue, costOfSold: ok ? unitCost * net : null, margin: ok && revenue ? (revenue - unitCost * net) / revenue * 100 : null, ageDays: left > 0 && firstBuy ? Math.round((Date.now() - Date.parse(firstBuy)) / 864e5) : null, firstBuy, lastSale, issues, method: 'Units: purchases minus sales plus returns. Margin = (sales − returns − cost of the units sold) ÷ (sales − returns), cost per unit = (purchases + recorded costs) ÷ units bought; only when one currency and every total is present.' };
    });
  }
  // A CSV line parser that respects quotes.
  function parseCSV(text) {
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) { const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += c; }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim() !== ''));
  }
  const template = () => FIELDS.join(',') + '\r\n' + 'quote,2026-12-01,Supplier alias,LOT-1,,NATURAL,ROUND,1.01,G,VS1,EX,NONE,GIA,1234567890,NONE,USD,,,"Reference list",2026-11-28,1000,5,40,30 days,,,,,1,"Example row: delete before use"\r\n';
  // Revenue change for a comparable cohort split into volume and average-ticket effects, with the arithmetic shown.
  // volume effect = (units now − units before) × ticket before; ticket effect = (ticket now − ticket before) × units now.
  // Returns are netted first; a changed store panel or a change in mix means the ticket is not a price.
  function bridge(before, now) {
    const net = x => ({ units: (x.units || 0) - (x.returnUnits || 0), value: (x.value || 0) - (x.returnValue || 0), stores: x.stores ?? null, mix: x.mix || null });
    const a = net(before), b = net(now), warn = [];
    if (!(a.units > 0) || !(b.units > 0)) return { ok: false, why: 'units after returns must be above zero in both periods' };
    const t0 = a.value / a.units, t1 = b.value / b.units, vol = (b.units - a.units) * t0, tick = (t1 - t0) * b.units, total = b.value - a.value;
    if (a.stores != null && b.stores != null && a.stores !== b.stores) warn.push('the store panel changed (' + a.stores + ' to ' + b.stores + '): the change mixes new or closed stores with like-for-like');
    if (a.mix && b.mix && a.mix !== b.mix) warn.push('the product mix changed (' + a.mix + ' to ' + b.mix + '): the ticket effect cannot be read as a price change');
    if (before.returnUnits || now.returnUnits) warn.push('returns netted: ' + (before.returnUnits || 0) + ' and ' + (now.returnUnits || 0) + ' units');
    return { ok: true, before: Object.assign(a, { ticket: t0 }), now: Object.assign(b, { ticket: t1 }), volume: vol, ticket: tick, total, check: Math.abs(vol + tick - total) < 1e-6, warn,
      text: 'Revenue ' + a.value + ' → ' + b.value + ' (' + (total >= 0 ? '+' : '') + total + '): units ' + a.units + ' → ' + b.units + ' at the earlier ticket ' + t0.toFixed(2) + ' gives ' + (vol >= 0 ? '+' : '') + vol.toFixed(2) + '; ticket ' + t0.toFixed(2) + ' → ' + t1.toFixed(2) + ' on ' + b.units + ' units gives ' + (tick >= 0 ? '+' : '') + tick.toFixed(2) + '.' };
  }
  const api = { bridge, FIELDS, TYPES, MATCH, LABEL, clean, validate, dupKey, Ledger, effective, compareQuotes, comparables, cohorts, parseCSV, template, sizeBand };
  root.JXC = root.JXC || {}; root.JXC.ledgerCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
