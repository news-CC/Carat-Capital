/* Sharing rights (brief §3.5): permission to view here is separate from permission to distribute.
   Every publisher has one of four states, from data/rights.js (built from collector/config/rights.json, each rule with the
   terms page read, a short quote and the date checked):
     distribute  the publisher's terms permit reuse and redistribution (conditions such as attribution are shown)
     extracts    the terms allow short attributed figures in a report page (print, PDF, HTML report, a citation) but
                 not data files (CSV, notebook files, data pages): held there
     view        the terms limit use to personal, non-commercial or internal use, or forbid redistribution
     restricted  the owner's internal-use list (research.restricted): never leaves the terminal, as before
     unknown     no terms found, or silent: ON HOLD. Rights are never inferred from public visibility.
   Viewing on screen is always allowed. Files meant for others (CSV, HTML, print/PDF, pictures, notebook files, copied
   citations with values) leave out held figures and say why. The owner may (a) record a decision for an unknown or
   view-only publisher (dated, with the reason, e.g. a licence or permission received) or (b) make an "own use" copy,
   marked on every page as not for distribution. Rights are checked at the moment of export, so reopened material is
   rechecked against today's rules. Calculations and the owner's own entries carry no outside rights. */
(function () {
  'use strict';
  const JXC = window.JXC = window.JXC || {};
  const D = () => JXC.data || window.JXC_DATA || {};
  const store = () => JXC.store;
  const KEY = 'rights.cleared';
  const hostOf = u => { try { return new URL(String(u)).hostname.toLowerCase().replace(/^www\d?\./, ''); } catch (e) { return null; } };
  const OWN = /^(calculated|carat capital|your |you entered|my |the owner|own calculation|derived)/i;
  let restrictCache = null;
  const restricted = () => restrictCache || (restrictCache = (((D().research || {}).restricted) || []).map(x => ({ re: new RegExp(x.match, 'i'), name: x.name, why: x.why })));
  const rules = () => ((D().rights || {}).rules) || [];
  const cleared = () => (store() && store().get(KEY, {})) || {};

  // The rule for one host or publisher name. Host rules match the host and its subdomains.
  function ruleOf(url, name) {
    const s = [url, name].filter(Boolean).join(' ');
    const r = restricted().find(x => x.re.test(s));
    if (r) return { rule: 'restricted', publisher: r.name, why: r.why, key: 'restricted' };
    const host = url ? hostOf(url) : null;
    if (host) {
      const hit = rules().find(x => (x.hosts || []).some(h => host === h || host.endsWith('.' + h)));
      if (hit) return Object.assign({ key: hit.hosts[0], host }, hit);
      return { rule: 'unknown', publisher: name || host, host, key: host };
    }
    if (name) {
      if (OWN.test(String(name).trim())) return { rule: 'own', publisher: name, key: null };
      const hit = rules().find(x => (x.names || []).some(n => String(name).toLowerCase().includes(String(n).toLowerCase())));
      if (hit) return Object.assign({ key: hit.hosts[0] }, hit);
      return { rule: 'unknown', publisher: name, key: 'name:' + String(name).toLowerCase().slice(0, 80) };
    }
    return { rule: 'own', publisher: null, key: null };
  }
  // What may happen to a figure from this source in a file meant for others.
  // purpose: 'data' (CSV, notebook, data pages; the default) or 'page' (a report page or a citation).
  function status(url, name, purpose) {
    const r = ruleOf(url, name), c = r.key ? cleared()[r.key] : null;
    if (r.rule === 'restricted') return Object.assign(r, { state: 'blocked' });
    if (r.rule === 'distribute' || r.rule === 'own') return Object.assign(r, { state: 'share' });
    if (r.rule === 'extracts' && purpose === 'page') return Object.assign(r, { state: 'share', extract: true });
    if (r.rule === 'extracts' && !c) return Object.assign(r, { state: 'hold', why: (r.publisher || r.host) + '\u2019s terms allow short attributed figures in a report, not data files' });
    if (c) return Object.assign(r, { state: 'share', cleared: c });
    return Object.assign(r, { state: 'hold', why: r.rule === 'view'
      ? (r.publisher || r.host) + '’s terms limit use to personal or internal use; not cleared for sharing'
      : 'sharing rights not established for ' + (r.publisher || r.host) + '; held until you record a decision in Data › Sources and rights' });
  }
  // The first held source among {url, name} pairs, or null.
  const holdOf = (...pairs) => { for (const p of pairs.flat()) { if (!p) continue; const s = status(p.url, p.name, p.purpose); if (s.state === 'hold') return { name: s.publisher || s.host, why: s.why, key: s.key, rule: s.rule, hold: true }; } return null; };
  function clear(key, note) {
    if (!key || !note || !String(note).trim()) return false;
    const all = cleared(); all[key] = { at: new Date().toISOString(), note: String(note).trim(), by: 'owner' }; store().set(KEY, all); return true;
  }
  function unclear(key) { const all = cleared(); delete all[key]; store().set(KEY, all); }
  // Every publisher the page cites, with its state and how many figures it supplies (for the rights register).
  function register() {
    const d = D(), seen = new Map();
    const add = (url, name, n) => { const r = status(url, name); const k = r.key || ('own:' + (name || '')); if (r.rule === 'own') return; const e = seen.get(k) || Object.assign({ n: 0, example: url || null }, r); e.n += n || 1; seen.set(k, e); };
    for (const s of ((d.profiles || {}).series || [])) add(s.source_url, s.source_name, (s.points || []).length);
    for (const r of ((d.research || {}).records || [])) add(r.url, r.src, 1);
    for (const s of Object.values((d.macro || {}).series || {})) add(s.url, s.src, (s.pts || []).length);
    if (d.census && d.census.url) add(d.census.url, d.census.src, Object.keys(d.census.world || {}).length);
    if (d.trade) add(d.trade.sourceUrl || 'https://comtradeplus.un.org/', 'UN Comtrade', 1);
    add('https://finance.yahoo.com/', 'Yahoo Finance', ((d.markets || {}).equities || []).length);
    for (const [, c] of Object.entries((d.accounts || {}).companies || {})) for (const y of (c.years || c.rows || [])) add(y.doc_url || y.link, c.issuer, 1);
    return [...seen.values()].sort((a, b) => ({ blocked: 0, hold: 1, share: 2 }[a.state] - { blocked: 0, hold: 1, share: 2 }[b.state]) || b.n - a.n);
  }
  JXC.rights = { hostOf, ruleOf, status, holdOf, clear, unclear, cleared, register, KEY };
})();
