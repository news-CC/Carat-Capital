/* Carat Capital Terminal: core helpers, shared state, formatting. Plain script, no build step. */
(function () {
  'use strict';
  const D = window.JXC_DATA = window.JXC_DATA || {};
  const JXC = window.JXC = { data: D, defs: {}, live: {} };

  /* ---------- storage (works when opened from disk, from the local server, or as a published page) ---------- */
  const store = {
    get(k, fb) { try { const v = localStorage.getItem('jxc.' + k); return v == null ? fb : JSON.parse(v); } catch (e) { return fb; } },
    set(k, v) { try { localStorage.setItem('jxc.' + k, JSON.stringify(v)); } catch (e) { /* private mode or blocked */ } },
    del(k) { try { localStorage.removeItem('jxc.' + k); } catch (e) { /* ignore */ } },
  };
  JXC.store = store;

  /* ---------- DOM ---------- */
  function h(spec, attrs, ...kids) {
    const m = String(spec).split(/(?=[.#])/); const el = document.createElement(m[0] || 'div');
    for (const p of m.slice(1)) { if (p[0] === '.') el.classList.add(p.slice(1)); else el.id = p.slice(1); }
    if (attrs && (attrs.nodeType || typeof attrs !== 'object' || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className += (el.className ? ' ' : '') + v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    const add = c => { if (c == null || c === false) return; if (Array.isArray(c)) c.forEach(add); else el.append(c.nodeType ? c : document.createTextNode(String(c))); };
    kids.forEach(add);
    return el;
  }
  const clear = el => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function svg(path, vb) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', vb || '0 0 16 16'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.4'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true'); for (const d of [].concat(path)) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); } return s; }
  const ICON = {
    table: ['M2 3.5h12v9H2z', 'M2 6.5h12', 'M2 9.5h12', 'M6 3.5v9'], max: ['M3 6V3h3', 'M10 3h3v3', 'M13 10v3h-3', 'M6 13H3v-3'], close: ['M4 4l8 8', 'M12 4l-8 8'],
    refresh: ['M13 8a5 5 0 1 1-1.5-3.6', 'M13 2.5v3h-3'], plus: ['M8 3v10', 'M3 8h10'], reset: ['M3 8a5 5 0 1 0 1.6-3.7', 'M3 2.5v3h3'], spin: ['M8 2.5a5.5 5.5 0 1 0 5.5 5.5'],
    link: ['M6.5 9.5l3-3', 'M7 4.5l1-1a2.5 2.5 0 0 1 3.5 3.5l-1 1', 'M9 11.5l-1 1A2.5 2.5 0 0 1 4.5 9l1-1'], play: ['M5 3.5l7 4.5-7 4.5z'], pause: ['M5 3.5v9', 'M11 3.5v9'],
    // interface glyphs, drawn on the same 16px grid with round 1.4 strokes (SF Symbols in spirit)
    search: ['M7 2.5a4.5 4.5 0 1 1 0 9a4.5 4.5 0 0 1 0-9z', 'M10.4 10.4L14 14'], help: ['M8 1.75a6.25 6.25 0 1 1 0 12.5a6.25 6.25 0 0 1 0-12.5z', 'M6.2 6.2a1.9 1.9 0 1 1 2.6 1.75c-.5.25-.8.6-.8 1.15v.4', 'M8 11.4v.1'],
    more: ['M3.5 8h.01', 'M8 8h.01', 'M12.5 8h.01', 'M3.5 7.2a.8.8 0 1 1 0 1.6a.8.8 0 0 1 0-1.6z', 'M8 7.2a.8.8 0 1 1 0 1.6a.8.8 0 0 1 0-1.6z', 'M12.5 7.2a.8.8 0 1 1 0 1.6a.8.8 0 0 1 0-1.6z'],
    sidebar: ['M2 3h12v10H2z', 'M6 3v10', 'M3.5 5.5h1', 'M3.5 7.5h1'], clock: ['M8 2a6 6 0 1 1 0 12a6 6 0 0 1 0-12z', 'M8 4.8V8l2.2 1.4'],
    check: ['M3.5 8.5l3 3 6-7'], info: ['M8 2a6 6 0 1 1 0 12a6 6 0 0 1 0-12z', 'M8 7.3v3.7', 'M8 5v.1'], layout: ['M2 2.5h5v5H2z', 'M9 2.5h5v3H9z', 'M9 7.5h5v6H9z', 'M2 9.5h5v4H2z'],
    move: ['M8 1.8v12.4', 'M1.8 8h12.4', 'M6 3.8l2-2 2 2', 'M6 12.2l2 2 2-2', 'M3.8 6l-2 2 2 2', 'M12.2 6l2 2-2 2'], pointer: ['M3.5 2.5l9 4.2-3.9 1.3-1.3 3.9z'],
    inbox: ['M2 9l1.8-5.5h8.4L14 9v3.5H2z', 'M2 9h3.5l1 1.5h3l1-1.5H14'],
    // workspaces
    overview: ['M2.5 2.5h4.5v4.5H2.5z', 'M9 2.5h4.5v4.5H9z', 'M2.5 9h4.5v4.5H2.5z', 'M9 9h4.5v4.5H9z'],
    flow: ['M2 4h2.5c3.5 0 3.5 4 7 4H14', 'M2 12h2.5c3.5 0 3.5-4 7-4', 'M12 6l2 2-2 2', 'M2 8h4'],
    trade: ['M8 1.75a6.25 6.25 0 1 1 0 12.5a6.25 6.25 0 0 1 0-12.5z', 'M1.75 8h12.5', 'M8 1.75c1.7 1.7 2.5 3.8 2.5 6.25S9.7 12.55 8 14.25', 'M8 1.75C6.3 3.45 5.5 5.55 5.5 8S6.3 12.55 8 14.25'],
    markets: ['M2 13.5h12', 'M2.5 10.5l3.2-3.6 2.6 2.2 4.9-5.6', 'M10.5 3.5h2.7v2.7'],
    supply: ['M4.5 2.5h7l2.5 3-6 8-6-8z', 'M2 5.5h12', 'M6.5 2.5L5.8 5.5 8 13.5', 'M9.5 2.5l.7 3L8 13.5'],
    prices: ['M2.5 7.6V2.5h5.1l6 6-5.1 5.1z', 'M5.3 5.3h.01', 'M5.3 4.6a.7.7 0 1 1 0 1.4a.7.7 0 0 1 0-1.4z'],
    deals: ['M2 5h12v8H2z', 'M5.5 5V3.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V5', 'M2 8.5h12'],
    lab: ['M6 2.5h4', 'M6.5 2.5v4L3 12.2a.9.9 0 0 0 .8 1.3h8.4a.9.9 0 0 0 .8-1.3L9.5 6.5v-4', 'M4.7 10h6.6'],
    matrix: ['M2.5 2.5h11v11h-11z', 'M2.5 6.2h11', 'M2.5 9.8h11', 'M6.2 2.5v11', 'M9.8 2.5v11'],
    ledger: ['M3 13.5V8', 'M6.3 13.5V5', 'M9.7 13.5V9.5', 'M13 13.5V2.5', 'M1.8 13.5h12.4'],
    pulse: ['M1.5 8.5h3l1.6-4.5 3 8 1.7-5 1 1.5h2.7'],
    calendar: ['M2.5 3.5h11v10h-11z', 'M2.5 6.5h11', 'M5.3 2v3', 'M10.7 2v3', 'M5.3 9.2h2.2', 'M5.3 11.3h4.4'],
    signal: ['M8 9.2a1.2 1.2 0 1 1 0-2.4a1.2 1.2 0 0 1 0 2.4z', 'M4.9 11.1a4.4 4.4 0 0 1 0-6.2', 'M11.1 4.9a4.4 4.4 0 0 1 0 6.2', 'M2.8 13.2a7.4 7.4 0 0 1 0-10.4', 'M13.2 2.8a7.4 7.4 0 0 1 0 10.4'],
    open: ['M6.5 3.5h6v6', 'M12.5 3.5L4 12'], trash: ['M3 4.5h10', 'M6 4.5V3h4v1.5', 'M4.5 4.5l.6 8.5h5.8l.6-8.5', 'M6.8 7v3.5', 'M9.2 7v3.5'],
    scale: ['M8 2.5v11', 'M4.5 13.5h7', 'M3 5h10', 'M3 5L1.4 9a1.8 1.8 0 0 0 3.2 0z', 'M13 5l-1.6 4a1.8 1.8 0 0 0 3.2 0z'],
    people: ['M6 7.2a2.3 2.3 0 1 1 0-4.6a2.3 2.3 0 0 1 0 4.6z', 'M1.8 13.2c.3-2.3 2-3.6 4.2-3.6s3.9 1.3 4.2 3.6', 'M10.6 7a2 2 0 1 0-.6-3.9', 'M11.6 9.7c1.5.3 2.4 1.5 2.6 3.2'],
    ring: ['M8 6.4a3.8 3.8 0 1 1 0 7.6a3.8 3.8 0 0 1 0-7.6z', 'M6.2 2h3.6l1.2 1.7L8 6.4 5 3.7z', 'M5 3.7h6'],
    sources: ['M3 2.5h7.5L13 5v8.5H3z', 'M10.5 2.5V5H13', 'M5.5 8h5', 'M5.5 10.5h5'],
  };
  JXC.h = h; JXC.clear = clear; JXC.esc = esc; JXC.icon = n => svg(ICON[n]);

  /* ---------- formatting ---------- */
  const nf = {}; const N = d => nf[d] || (nf[d] = new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }));
  const isNum = v => v != null && isFinite(v);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmt = {
    n: (v, d = 0) => isNum(v) ? N(d).format(v) : '–',
    compact(v, d) {
      if (!isNum(v)) return '–'; const a = Math.abs(v);
      const pick = (x, s) => { const dd = d != null ? d : (Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 10 ? 1 : 2); return N(dd).format(x) + s; };
      if (a >= 1e12) return pick(v / 1e12, 'T'); if (a >= 1e9) return pick(v / 1e9, 'B'); if (a >= 1e6) return pick(v / 1e6, 'M'); if (a >= 1e3) return pick(v / 1e3, 'K');
      return N(d != null ? d : (a >= 100 ? 0 : a >= 10 ? 1 : 2)).format(v);
    },
    usd: (v, d) => isNum(v) ? (v < 0 ? '−$' : '$') + fmt.compact(Math.abs(v), d) : '–',
    pct: (v, d = 1) => isNum(v) ? (v > 0 ? '+' : v < 0 ? '−' : '') + N(d).format(Math.abs(v)) + '%' : '–',
    share: (v, d = 1) => isNum(v) ? N(d).format(v) + '%' : '–',
    x: (v, d = 1) => isNum(v) ? N(d).format(v) + '×' : '–',
    px(v) { if (!isNum(v)) return '–'; const a = Math.abs(v); return N(a >= 1000 ? 0 : a >= 100 ? 1 : a >= 1 ? 2 : a >= 0.01 ? 3 : 4).format(v); },
    month(s) { if (!s) return '–'; const [y, m] = String(s).split('-'); return m ? MON[+m - 1] + ' ' + y : y; },
    monthShort(s) { const [y, m] = String(s).split('-'); return m ? MON[+m - 1] + ' ’' + y.slice(2) : y; },
    // A date with no time is a calendar day: it reads the same in every time zone.
    day(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso)), d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(iso); return isNaN(d) ? '–' : d.getDate() + ' ' + MON[d.getMonth()] + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''); },
    dayNum(n) { const d = new Date(n * 86400000); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); },
    time(iso) { const d = new Date(iso); return isNaN(d) ? '' : String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); },
    ago(iso) { const t = typeof iso === 'number' ? iso : Date.parse(iso); if (!isFinite(t)) return ''; const m = Math.max(0, Math.round((Date.now() - t) / 60000)); if (m < 60) return m + 'm'; if (m < 1440) return Math.round(m / 60) + 'h'; return Math.round(m / 1440) + 'd'; },
    stamp(iso) { const d = new Date(iso); return isNaN(d) ? '–' : d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear() + ', ' + fmt.time(iso); },
  };
  JXC.fmt = fmt; JXC.isNum = isNum;
  // A signed change with an arrow, so direction never rests on colour alone.
  JXC.delta = function (v, d = 1, unit = '%') {
    if (!isNum(v)) return h('span.flat', '–');
    const cls = v > 0.0001 ? 'up' : v < -0.0001 ? 'down' : 'flat';
    const arrow = cls === 'up' ? '▲ ' : cls === 'down' ? '▼ ' : '';
    return h('span.num.' + cls, arrow + (v > 0 ? '+' : v < 0 ? '−' : '') + N(d).format(Math.abs(v)) + unit);
  };

  /* ---------- colour ---------- */
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const C = JXC.C = {};
  ['bg-0', 'bg-1', 'bg-2', 'bg-3', 'line', 'line-2', 'ink-1', 'ink-2', 'ink-3', 'gold', 'gold-2', 'gold-dim', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 'mute', 'up', 'down', 'up-fill', 'down-fill', 'good', 'warn', 'serious', 'crit', 'glow', 'cc-pearl', 'cc-black'].forEach(k => { C[k.replace(/-/g, '_')] = css('--' + k); });
  const rgb = hex => { const x = hex.replace('#', ''); return [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16)); };
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const rgba = (hex, a) => { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${a})`; };
  JXC.mix = mix; JXC.rgba = rgba;
  // One-hue ramp for magnitude on a dark surface: near-surface for small, bright for large.
  JXC.ramp = (hue, t) => mix(mix(C.bg_1, hue, 0.16), mix(hue, '#ffffff', 0.22), Math.max(0, Math.min(1, t)));
  // Two poles and a neutral middle for gains and losses.
  JXC.diverge = (v, span) => { const t = Math.max(-1, Math.min(1, v / span)); const mid = C.bg_3 || '#2a2a2f'; return t >= 0 ? mix(mid, C.up_fill, Math.pow(t, 0.7)) : mix(mid, C.down_fill, Math.pow(-t, 0.7)); };
  // Colour follows the entity, never its rank.
  const SEG_ORDER = ['lgd', 'miners', 'retail_west', 'luxury', 'india', 'china', 'asia_me', 'services'];
  JXC.segColor = k => C['s' + (SEG_ORDER.indexOf(k) + 1)] || C.mute;
  JXC.segOrder = SEG_ORDER;
  JXC.famColor = fam => ({ lgd: C.s1, nat: C.s2, jw: C.s3 }[fam] || C.mute);

  /* ---------- data access ---------- */
  const geo = D.geo || { countries: {} };
  JXC.country = iso => geo.countries[iso] || null;
  JXC.cname = iso => (geo.countries[iso] && geo.countries[iso].n) || iso || '–';
  JXC.cpos = iso => { const c = geo.countries[iso]; return c ? (c.hl || c.ll) : null; };
  const M = D.markets || { equities: [], benchmarks: [], metals: [], fxBoard: [], segments: [] };
  const bySym = {}; [...M.equities, ...M.benchmarks, ...M.metals, ...M.fxBoard].forEach(e => { bySym[e.s] = e; });
  JXC.sym = s => bySym[s] || null;
  JXC.segName = (k, short) => { const s = (M.segments || []).find(x => x.key === k); return s ? (short ? s.short : s.label) : k; };
  const T = D.trade || { commodities: [], totals: {}, partners: {}, flows: {}, monthly: {}, months: [] };
  JXC.com = code => (T.commodities || []).find(c => c.code === code) || null;
  JXC.tradeYears = code => Object.keys((T.totals || {})[code] || {}).sort();
  JXC.latestYear = code => { const ys = JXC.tradeYears(code); return ys.length ? ys[ys.length - 1] : null; };
  // Best year: the newest one that already has most reporters in (the newest year fills in slowly).
  JXC.bestYear = code => { const ys = JXC.tradeYears(code); if (!ys.length) return null; const n = y => ((T.totals[code][y].X || {}).n || 0); const top = Math.max(...ys.map(n)); for (let i = ys.length - 1; i >= 0; i--) if (n(ys[i]) >= top * 0.75) return ys[i]; return ys[ys.length - 1]; };

  // Year-on-year change that only counts countries present in both years, so a late reporter cannot fake a fall.
  /* ---------- the calendar of a run: the period before, and every period between two, so a gap stays a gap ---------- */
  JXC.cal = {
    prev(p) { const s = String(p); let m;
      if ((m = /^(\d{4})-(\d{2})$/.exec(s))) { const t = +m[1] * 12 + +m[2] - 2; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); }
      if ((m = /^(\d{4})-Q([1-4])$/.exec(s))) return +m[2] === 1 ? (+m[1] - 1) + '-Q4' : m[1] + '-Q' + (+m[2] - 1);
      if ((m = /^(\d{4})-H([12])$/.exec(s))) return +m[2] === 1 ? (+m[1] - 1) + '-H2' : m[1] + '-H1';
      if ((m = /^(\d{4})$/.exec(s))) return String(+m[1] - 1);
      return null; },
    // Every period from the first key to the last when all keys share one calendar shape; otherwise the keys as given.
    fill(keys) {
      const ks = [...new Set(keys.map(String))]; if (ks.length < 2) return ks;
      const shape = k => /^\d{4}-\d{2}$/.test(k) ? 'm' : /^\d{4}-Q[1-4]$/.test(k) ? 'q' : /^\d{4}-H[12]$/.test(k) ? 'h' : /^\d{4}$/.test(k) ? 'y' : null;
      const sh = shape(ks[0]); if (!sh || ks.some(k => shape(k) !== sh)) return ks;
      const sorted = ks.slice().sort(), out = [sorted[sorted.length - 1]];
      while (out.length < 1200) { const q = JXC.cal.prev(out[out.length - 1]); if (!q || q < sorted[0]) break; out.push(q); }
      return out.reverse();
    },
  };
  JXC.tradeLike = function (code, year, flow) {
    const a = ((T.totals[code] || {})[year] || {})[flow], b = ((T.totals[code] || {})[String(+year - 1)] || {})[flow]; if (!a || !b) return null;
    const pm = new Map(b.top.map(r => [r[0], r[1]])), am = new Set(a.top.map(r => r[0])); let x = 0, y = 0, n = 0;
    for (const r of a.top) if (pm.has(r[0])) { x += r[1]; y += pm.get(r[0]); n++; }
    // Also say what the matched totals are and how many countries reported in only one of the two years.
    return y > 0 && n >= 3 ? { pct: (x / y - 1) * 100, n, now: x, before: y, onlyNow: a.top.length - n, onlyBefore: b.top.filter(r => !am.has(r[0])).length } : null;
  };
  JXC.ui = {};
  // Lower-case the first letter unless the word is an abbreviation (LGD stays LGD).
  JXC.lc = s => String(s || "").replace(/^[A-Z](?=[a-z])/, m => m.toLowerCase());

  const pxWait = {};
  JXC.px = function (sym) {
    const P = window.JXC_PX = window.JXC_PX || {};
    if (P[sym]) return Promise.resolve(P[sym]);
    if (pxWait[sym]) return pxWait[sym];
    const row = bySym[sym]; if (!row) return Promise.reject(new Error('unknown symbol'));
    return pxWait[sym] = new Promise((res, rej) => {
      // Known on: the day's own saved copy of this history (checked by its hash), or nothing if the day kept none.
      const K0 = window.JXC_KNOWN_ON, DP = window.JXC_DAY_PX, ent = K0 && DP ? DP[row.f] : null;
      if (K0 && (!K0.loaded || !DP || !ent)) { rej(new Error(K0.loaded ? 'no price history saved for that day' : 'no saved edition for that day')); return; }
      const s = document.createElement('script'); s.src = ent && ent.f ? 'data/editions/' + ent.f : 'data/px/' + row.f + '.js';
      if (ent && ent.f) s.addEventListener('load', () => { if ((window.JXC_FSHA || {})['px/' + row.f] !== ent.sha) { delete P[sym]; } });
      // With an earlier day open (Known on), the price history stops at that day.
      s.onload = () => { const K = window.JXC_KNOWN_ON, x = P[sym]; if (x && K && K.cutDay && Array.isArray(x.t)) { const n = x.t.filter(t => t <= K.cutDay).length; for (const k of Object.keys(x)) if (Array.isArray(x[k]) && x[k].length === x.t.length) x[k] = x[k].slice(0, n); } x ? res(x) : rej(new Error('no data')); }; s.onerror = () => { delete pxWait[sym]; rej(new Error('load failed')); };
      document.head.append(s);
    });
  };

  /* ---------- shared state ---------- */
  const firstCode = (T.commodities[0] || {}).code || '710491';
  const state = JXC.state = Object.assign({ commodity: firstCode, flow: 'X', year: null, country: null, symbol: (M.equities[0] || {}).s || null, segment: 'all', perf: 'ytd', ws: 'overview', macro: 'cpi_jewelry', rsec: 'market_size', focus: null }, store.get('state', {}));
  state.focus = null;
  if (!JXC.com(state.commodity)) state.commodity = firstCode;
  if (state.symbol && !bySym[state.symbol]) state.symbol = (M.equities[0] || {}).s || null;
  if (state.country && !geo.countries[state.country]) state.country = null;
  const subs = new Set();
  JXC.on = fn => { subs.add(fn); return () => subs.delete(fn); };
  JXC.set = function (patch) {
    const keys = Object.keys(patch).filter(k => state[k] !== patch[k]); if (!keys.length) return;
    Object.assign(state, patch);
    if (keys.includes('commodity')) { const ys = JXC.tradeYears(state.commodity); if (!ys.includes(String(state.year))) { state.year = JXC.bestYear(state.commodity); if (!keys.includes('year')) keys.push('year'); } }
    store.set('state', state);
    subs.forEach(fn => { try { fn(state, keys); } catch (e) { console.error(e); } });
  };
  if (!state.year || !JXC.tradeYears(state.commodity).includes(String(state.year))) state.year = JXC.bestYear(state.commodity);

  /* ---------- small visual pieces ---------- */
  JXC.spark = function (vals, o = {}) {
    const w = o.w || 64, hgt = o.h || 20, v = (vals || []).filter(isNum);
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('width', w); s.setAttribute('height', hgt); s.setAttribute('viewBox', `0 0 ${w} ${hgt}`); s.setAttribute('aria-hidden', 'true'); if (o.cls) s.setAttribute('class', o.cls);
    if (v.length < 2) return s;
    const lo = Math.min(...v), hi = Math.max(...v), sp = hi - lo || 1;
    const pts = v.map((y, i) => [1 + (w - 2) * i / (v.length - 1), 1.5 + (hgt - 3) * (1 - (y - lo) / sp)]);
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', 'M' + pts.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L')); p.setAttribute('fill', 'none'); p.setAttribute('stroke-width', '1.5'); p.setAttribute('stroke-linejoin', 'round'); p.setAttribute('stroke-linecap', 'round');
    p.setAttribute('stroke', o.color || (v[v.length - 1] >= v[0] ? C.up : C.down)); s.append(p);
    return s;
  };
  // Stat tile: label, value, change against a named period, optional trend.
  JXC.tile = function (o) {
    const t = h('div.tile' + (o.onclick ? '.click' : ''), o.onclick ? { onclick: o.onclick, tabindex: 0, role: 'button', onkeydown: e => { if (e.key === 'Enter') o.onclick(); } } : null,
      h('div.l', o.swatch ? h('span.swatch', { style: { background: o.swatch } }) : null, o.label),
      h('div.v', o.value, o.unit ? h('small', o.unit) : null),
      (o.delta !== undefined || o.vs) ? h('div.d', o.delta !== undefined ? JXC.delta(o.delta, o.dd == null ? 1 : o.dd, o.du || '%') : null, o.vs ? h('span.vs', o.vs) : null) : null,
      o.src ? h('div.src', o.src) : null);
    if (o.trend && o.trend.length > 2) t.append(JXC.spark(o.trend, { cls: 'sp', w: 58, h: 20, color: o.trendColor }));
    if (o.title) t.title = o.title;
    return t;
  };
  // One toast at a time, centred above the price strip, for the result of an action.
  JXC.toast = function (msg, ms = 3200) { document.querySelectorAll('.toast').forEach(x => x.remove()); const t = h('div.toast', { role: 'status' }, svg(ICON.check), h('span', msg)); document.body.append(t); setTimeout(() => t.remove(), ms); };
  JXC.kindTag = k => { const m = { official: ['Official', 'k-official'], 'company-reported': ['Company', 'k-company'], 'analyst-estimate': ['Estimate', 'k-estimate'], 'press-report': ['Press', 'k-press'] }[k] || [k || 'Unrated', 'k-press']; return h('span.tag.' + m[1], m[0]); };
  JXC.srcLink = (name, url) => url ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, name || 'source') : h('span', name || '');
  JXC.isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  JXC.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  /* ---------- periods for share-price returns ---------- */
  JXC.PERIODS = [['d1', '1D', 'today'], ['w1', '1W', 'one week'], ['m1', '1M', 'one month'], ['m3', '3M', 'three months'], ['ytd', 'YTD', 'this year'], ['y1', '1Y', 'one year'], ['y3', '3Y', 'three years'], ['y5', '5Y', 'five years']];
  JXC.perfOf = (e, p) => !e ? null : (p === 'd1' ? e.chg : (e.perf ? e.perf[p] : null));
  JXC.perfName = p => (JXC.PERIODS.find(x => x[0] === p) || [0, p, p]);
  if (!JXC.PERIODS.some(x => x[0] === state.perf)) state.perf = 'ytd';

  /* ---------- country colours: fixed for the main hubs, so a country keeps its colour in every chart ---------- */
  const HUB_SLOTS = ['IND', 'USA', 'HKG', 'CHN', 'ARE', 'BEL', 'ISR', 'BWA'];
  JXC.countryColor = iso => { const i = HUB_SLOTS.indexOf(iso); return i >= 0 ? C['s' + (i + 1)] : null; };

  /* ---------- small controls ---------- */
  // Segmented buttons. options: [[value, label, swatchColour?]]
  JXC.seg = function (options, value, onChange, label) {
    const el = h('div.seg', { role: 'group', 'aria-label': label || '' });
    const paint = v => el.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
    for (const [v, text, sw] of options) el.append(h('button', { type: 'button', dataset: { v }, onclick: () => { paint(v); onChange(v); } }, sw ? h('span.sw', { style: { background: sw } }) : null, text));
    paint(value); el.setValue = paint;
    return el;
  };
  JXC.select = function (options, value, onChange, label) {
    const el = h('select.sel', { 'aria-label': label || '', onchange: () => onChange(el.value) });
    for (const [v, text] of options) { const o = h('option', { value: v }, text); if (String(v) === String(value)) o.selected = true; el.append(o); }
    return el;
  };
  // Ranked rows with a bar: [{name, value, text, sub, color, onclick, sel, title}]
  JXC.bars = function (rows, o = {}) {
    const max = Math.max(1e-9, ...rows.map(r => Math.abs(r.value) || 0));
    const wrap = h('div.rank');
    rows.forEach((r, i) => {
      const row = h('div.rk' + (r.onclick ? '.click' : '') + (r.sel ? '.sel' : ''), r.onclick ? { onclick: r.onclick, tabindex: 0, role: 'button', onkeydown: e => { if (e.key === 'Enter') r.onclick(); } } : null,
        o.rank === false ? null : h('span.rk-n', String(i + 1)),
        h('span.rk-name', r.name),
        h('span.rk-bar', h('i', { style: { width: Math.max(0.5, Math.abs(r.value) / max * 100).toFixed(1) + '%', background: r.color || o.color || C.s1 } })),
        h('span.rk-v.num', r.text), r.sub !== undefined ? h('span.rk-s.num', r.sub) : null);
      if (r.title) row.title = r.title;
      wrap.append(row);
    });
    return wrap;
  };

  /* ---------- research records ---------- */
  JXC.recValue = function (r) {
    if (!r || !isNum(r.value)) return r && r.unit === 'text' ? 'see note' : '–';
    const u = String(r.unit || '').toLowerCase(), v = r.value;
    if (u === 'usd') return fmt.usd(v);
    if (u === 'percent') return fmt.n(v, Math.abs(v) < 10 && v % 1 ? 1 : (v % 1 ? 1 : 0)) + '%';
    if (u === 'usd per carat') return '$' + fmt.n(v, v < 100 && v % 1 ? 2 : 0) + ' / ct';
    if (u === 'carats') return fmt.compact(v) + ' ct';
    if (u === 'index points') return fmt.n(v, 1);
    return fmt.compact(v) + (r.unit ? ' ' + r.unit : '');
  };
  JXC.research = (D.research && D.research.records) || [];
  // A forecast, not a published actual: a full year published before that year ended, a period marked 'e', or a figure
  // its source calls a forecast or projection. Forecasts are labelled wherever they appear and are not used as actuals.
  JXC.isForecast = function (r) {
    if (!r) return false;
    const per = String(r.period || ''), sd = String(r.sdate || r.source_date || ''), y = (/^(\d{4})$/.exec(per) || [])[1];
    if (/\d{4}\s*e\b|\bforecast|\bprojected|\bprojection|\boutlook\b/i.test(per + ' ' + (r.metric || r.label || '')) || /-\d{4}e$/.test(String(r.id || ''))) return true;
    // Only a full-year flow (sales, demand, exports...) cannot be known before the year ends; a count or a price stated
    // during the year is a fact as of that date, not a forecast.
    const m = String(r.metric || r.label || '');
    const flow = /\b(sales|demand|exports?|imports?|consumption|revenue|spending|turnover|market size|fabrication)\b/i.test(m) && !/\b(price|share|installed|units|workers|jobs|entities|status|facility|sample|discount|growth|rate)\b/i.test(m);
    if (flow && y && /^\d{4}/.test(sd) && sd.slice(0, 4) <= y && !/^\d{4}-12-3[01]/.test(sd)) return sd.slice(0, 4) < y || (sd.length >= 7 && sd.slice(5, 7) < '12');
    return false;
  };
  // Point the globe at a place and make sure the globe is on screen.
  JXC.focusOn = function (ll, name) { if (!ll) return; JXC.set({ focus: { ll, name: name || '', supply: true } }); if (JXC.grid) { if (JXC.live.globe) JXC.grid.add('globe'); else JXC.grid.peek('globe'); } };
  // One researched figure, with what it is, who said it, how solid it is and where to check it.
  JXC.recRow = function (r, o = {}) {
    const x = r.extra || {};
    const where = [r.city, r.iso && r.iso !== 'WLD' ? JXC.cname(r.iso) : null].filter(Boolean).join(', ');
    const bits = [o.noWhere ? null : where, x.technology ? 'Method: ' + x.technology : null, x.operator ? 'Operator: ' + x.operator : null, x.status ? 'Status: ' + x.status : null].filter(Boolean);
    const prior = isNum(x.prior_value) ? x.prior_value : isNum(x.prior_volume_carats) ? x.prior_volume_carats : null;
    const range = isNum(x.range_low) && isNum(x.range_high) ? `range ${fmt.compact(x.range_low)} to ${fmt.compact(x.range_high)}` : null;
    // Where on the source the figure was read, so anyone can find it again.
    const note = r.note || r.where ? h('details.more', { style: { gridColumn: '1 / -1' } }, h('summary', r.unit === 'text' ? 'What it says' : r.note ? 'Note and where it was read' : 'Where it was read'), r.note ? h('p', r.note) : null, r.where ? h('p.muted', 'Where on the source: ' + r.where) : null) : null;
    if (note && r.unit === 'text') note.open = true;
    return h('div.rec',
      h('div', h('div.m', (r.entity && !o.noEntity ? r.entity + ': ' : '') + r.metric), bits.length ? h('div.e', bits.join(' · ')) : null),
      h('div', h('div.val', r.unit === 'text' ? '' : JXC.recValue(r)), h('div.per', r.period || '')),
      h('div.ft', JXC.kindTag(r.kind), JXC.isForecast(r) ? h('span.tag.k-estimate', 'Forecast') : null, JXC.srcLink(r.src || 'source', r.url), r.sdate ? h('span', 'published ' + r.sdate) : null,
        isNum(r.yoy) ? h('span', JXC.delta(r.yoy), ' on a year earlier') : null,
        prior != null && prior > 0 && isNum(r.value) ? h('span', JXC.delta((r.value / prior - 1) * 100), ` on ${x.prior_period || 'the period before'}`) : null,
        range ? h('span', range) : null,
        r.checked ? h('span.status.ok', { title: 'Read again against the cited page on ' + r.checked }, '✓ re-checked ' + fmt.day(r.checked)) : h('span.muted', { title: 'Read by a researcher on the cited page; not yet read again by a second check' }, 'as the researcher read it'),
        r.ll && o.focus !== false ? h('button.linkbtn', { type: 'button', onclick: () => JXC.focusOn(r.ll, r.entity || r.city) }, 'Show on globe') : null,
        r.unit !== 'text' && isNum(r.value) && JXC.inspect ? h('button.linkbtn', { type: 'button', title: 'Exact value, source, check state, editions and every reading', onclick: () => JXC.inspect('fig:' + r.id) }, 'Inspect') : null),
      note);
  };
  // Keep the address bar in step with what is open, so a reload or a copied link lands on the same screen. Opening another
  // screen or a company's page adds a step to the browser's history, so Back returns to the screen before it. Changes made
  // together are written once; the first screen, and a move made by Back or Forward itself, never add a step.
  let hashNext = null, hashTimer = null, hashLive = false;
  const hashParts = s => String(s || '').replace(/^#/, '').split('&').filter(Boolean), hashGet = (s, k) => { const p = hashParts(s).find(q => q.split('=')[0] === k); return p ? decodeURIComponent(p.slice(k.length + 1)) : ''; };
  JXC.hashSet = function (key, value) {
    let parts = hashParts(hashNext == null ? location.hash : hashNext).filter(p => p.split('=')[0] !== key);
    if (key === 'ws') parts = parts.filter(p => !(/^bset=/.test(p) && value !== 'builder') && !(/^rset=/.test(p) && value !== 'reports'));
    if (value != null && value !== '') parts.push(key + '=' + encodeURIComponent(value));
    parts.sort((a, b) => (/^ws=/.test(b) ? 1 : 0) - (/^ws=/.test(a) ? 1 : 0));
    hashNext = parts.join('&');
    clearTimeout(hashTimer); hashTimer = setTimeout(hashWrite, 0);
  };
  function hashWrite() {
    const next = hashNext; hashNext = null; if (next == null) return;
    const was = location.hash.replace(/^#/, ''); if (next === was && hashLive) return;
    const url = location.pathname + location.search + (next ? '#' + next : ''), ws = hashGet(next, 'ws') !== hashGet(was, 'ws'), co = hashGet(next, 'co');
    try {
      if (!hashLive) { history.replaceState(null, '', url); hashLive = true; }
      else if (!ws && !co && hashGet(was, 'co') && history.state && history.state.co) history.back();   // the company page was opened from this screen: closing it is the same as Back
      else if (ws || (co && !hashGet(was, 'co'))) history.pushState(co && !ws ? { co: 1 } : null, '', url);
      else history.replaceState(history.state, '', url);
    } catch (e) { /* a page opened from a file may refuse; the screen still opens */ }
  }
  const followHash = () => {
    clearTimeout(hashTimer); hashNext = null; if (!hashLive || !JXC.grid) return;
    const ws = hashGet(location.hash, 'ws') || 'overview', co = hashGet(location.hash, 'co');
    if (JXC.unmax) JXC.unmax();
    if (JXC.grid.ws && JXC.grid.ws.id !== ws && JXC.workspaces.some(w => w.id === ws)) JXC.grid.open(ws);
    if (JXC.co) { if (co) JXC.co.open(co); else if (JXC.co.close) JXC.co.close(); }
  };
  window.addEventListener('popstate', followHash);
  JXC.go = function (g) {
    if (!g) return;
    const patch = {};
    if (g.sym) patch.symbol = g.sym;
    if (g.iso) patch.country = g.iso;
    if (g.com) patch.commodity = g.com;
    if (g.flow) patch.flow = g.flow;
    if (g.series) patch.macro = g.series;
    if (g.sec) patch.rsec = g.sec;
    if (g.focus) patch.focus = g.focus;
    JXC.set(patch);
    // Only an explicit screen name changes screen. A company, a country or a card opens on top of where the reader is.
    if (g.ws) JXC.grid.open(g.ws);
    else if (g.co && JXC.co) JXC.co.open(g.co);
    else if (g.panel) JXC.grid.peek(g.panel);
    else if (g.sym) { if (!(JXC.co && JXC.co.open(g.sym))) JXC.grid.peek('chart'); }
    else if (g.iso) JXC.grid.peek('country');
  };
})();
