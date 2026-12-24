/* The morning screen: the first minute of the day on Home. Metal prices by the gram, the biggest share moves, five headlines,
   what is due next, and today's stories from the paper. Everything is worked out here from the data files the daily run
   writes; the paper's stories are read from the site's own feed when the page opens. */
(function () {
  'use strict';
  const { h, clear, fmt, isNum, store } = JXC;
  const D = JXC.data || {}, M = D.markets || { equities: [], metals: [], fxBoard: [] }, HOUR = 3600000, DAY = 24 * HOUR;
  const nowT = () => (JXC.now ? JXC.now() : Date.now());
  const ny = t => { try { return new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' }).format(new Date(t)); } catch (e) { return fmt.stamp(t); } };
  // These cards do not open, so their source line stays on the board.
  const foot = (ctx, ...x) => ctx.body.append(h('div.mo-foot', x));
  const more = (label, run) => h('button.linkbtn', { type: 'button', onclick: run }, label);

  /* ---------- MOP: metal prices ---------- */
  const OZ = 31.1034768, KARATS = [24, 22, 18, 14, 10];
  // Units of each currency for one US dollar, from the same exchange-rate board the Terminal shows elsewhere.
  const fx = s => { const e = JXC.sym(s); return e && isNum(e.px) ? e.px : null; };
  const CCY = [['USD', 'US$', () => 1], ['INR', '₹', () => fx('INR=X')], ['AED', 'AED', () => fx('AED=X')], ['HKD', 'HK$', () => fx('HKD=X')], ['EUR', '€', () => fx('EURUSD=X') && 1 / fx('EURUSD=X')], ['GBP', '£', () => fx('GBPUSD=X') && 1 / fx('GBPUSD=X')]];
  const RATE = { USD: ['INR=X', 'US dollar in rupees', '₹'], INR: ['INR=X', 'US dollar in rupees', '₹'], AED: ['AED=X', 'US dollar in dirhams', 'AED '], HKD: ['HKD=X', 'US dollar in HK dollars', 'HK$'], EUR: ['EURUSD=X', 'Euro in US dollars', '$'], GBP: ['GBPUSD=X', 'Pound in US dollars', '$'] };
  JXC.define({
    id: 'moPrices', code: 'MOP', title: 'Metal prices', kind: 'morning', keys: 'gold silver platinum gram karat 22k 18k 14k rupee morning price', w: 12, h: 3, minW: 6, minH: 3, tall: 9, six: 5, open: false,
    render(ctx) {
      const box = h('div.mo-prices'); ctx.body.append(box);
      const draw = () => {
        clear(box); const g = JXC.sym('GC=F'); if (!g || !isNum(g.px)) { box.append(JXC.empty('No gold price on file', 'The next data run will try again.')); return; }
        const id = store.get('morning.ccy', 'USD'), c = CCY.find(x => x[0] === id && x[2]()) || CCY[0], sign = c[0] === 'USD' ? '$' : c[0] === 'AED' ? 'AED ' : c[1], rate = c[2]();
        ctx.sub('as of ' + ny(g.ts * 1000) + ', New York time');
        const cell = (label, value, chg, dp, run, cls) => h('button.mo-c' + (cls || ''), { type: 'button', onclick: run, title: label + ': open the price chart' }, h('span.l', label), h('span.v.num', value), h('span.d', JXC.delta(chg, dp)));
        const sym = s => () => JXC.go({ sym: s });
        const per = k => { const v = g.px / OZ * k / 24 * rate; return sign + fmt.n(v, v >= 1000 ? 0 : 2); };
        box.append(h('div.mo-g', h('div.mo-gh', h('span', 'Gold content, per gram'), JXC.seg(CCY.filter(x => x[2]()).map(x => [x[0], x[1]]), c[0], v => { store.set('morning.ccy', v); draw(); }, 'Currency for the gram prices')),
          h('div.mo-row.k5', KARATS.map(k => cell(k + 'K', per(k), g.chg, 2, sym('GC=F'))))));
        const m = s => JXC.sym(s), r = RATE[c[0]], re = m(r[0]), out = [];
        for (const [s, n, dp] of [['GC=F', 'Gold', 0], ['SI=F', 'Silver', 2], ['PL=F', 'Platinum', 0]]) { const e = m(s); if (e && isNum(e.px)) out.push(cell(n, '$' + fmt.n(e.px, dp), e.chg, 2, sym(s))); }
        if (re && isNum(re.px)) out.push(cell(r[1], r[2] + fmt.n(re.px, re.px > 20 ? 2 : 4), re.chg, 2, sym(r[0])));
        box.append(h('div.mo-g', h('div.mo-gh', h('span', 'US$ an ounce, and the currency')), h('div.mo-row.k4', out)));
      };
      draw();
      foot(ctx, h('span', 'Gold content is the COMEX futures price times the karat share, before duty, tax and making charges. Changes are on the day.'));
      return { table: () => null };
    },
  });

  /* ---------- the headline rule ----------
     Every headline from the past two days is scored: who printed it, whether it reports an event (a deal, a tariff, results,
     output, a departure), whether it carries a figure, how many outlets ran it, and its age. Price-ticker pages, shopping
     lists and celebrity items are left out. The same story from several outlets is counted once. */
  const DROP = /share price|stock price|stock (chart|quote|news)|price today|rates? today|(gold|silver) (rate|price)s?\b.*\b(today|tomorrow|check|24k|22k|per (10 )?gram|december|january)|market tracker|check (24|22|18)k|market cap\b|open interest|strike price|calls on|52-week|seasonal returns|promo code|coupon|\d+% off|on sale\b|biggest sale|\bgifts?\b|^the best|\bbest\b.*(watches|places|brands|jewell?ery|rings)|judge the jewels|red carpet|favou?rite|horoscope|shop (it|now)|where to shop|to shop|wedding look|hailey|meghan|taylor swift|flight numbers|jobs?\b.*hiring|delivering the news|jewell?ers? near|investment idea|should you (buy|bet)|stocks to|valuation view|share-?holding|#\w+/i;
  const SOFT = /\?|^(why|how|what|which|who)\b|tips|guide|explained|\bcampaign\b|collection|ambassador|face of|masterclass|awards?\b|honou?r|gem award|podcast|webinar|celebrat|style|trend|inbox|festive|holiday (gift|look)|opens? .*store|new store|storyt?|says it all|spotlights|reminis|decades of|history|museum|jewels (from|of)/i;
  const NOSRC = /facebook|instagram|youtube|reddit|pinterest|tiktok|quora|magzter|dailyhunt|stock ?titan|marketsmojo|tradingview|simply wall|yahoo! finance|promo/i;
  const TOP = /rapaport|reuters|bloomberg|financial times|\bidex\b|national ?jeweler|\bjck|mining\.com|world gold council|wall street journal|associated press|the wire/i;
  const GOOD = /gjepc|economic times|business standard|businessline|mint\b|cnbc|kitco|\bwwd\b|instore|retail jeweller|jeweller magazine|professional jeweller|jewellery focus|something about rocks|centurion|financial express|moneycontrol|ndtv profit|times of india|south china morning|nikkei|jewelry wire|indian jeweller|watchpro|business today|the hindu|fashionnetwork|business of fashion|jewellerynet|jna\b|miningmx|mining weekly|business of/i;
  const EVENTS = [/acqui|merger|takeover|\bstake\b|\bbuys\b|\bsells\b|for sale|\bipo\b|\braises?\b|funding|infusion|refinanc|\blease\b|invest/i, /tariff|\bdut(y|ies)\b|trade (deal|pact|agreement)|\bfta\b|sanction|\bban(s|ned)?\b|hallmark|\bgst\b|\bexports?\b|\bimports?\b/i, /revenue|profit|\bsales\b|results|guidance|\bquarter|\bq[1-4]\b|\bfy ?\d\d|forecast/i, /production|output|\bmines?\b|\brough\b|price (cut|index|drop|fall|rise)|prices? (fall|rise|drop|climb|slip|gain)|reserves/i, /\bceo\b|\bcfo\b|\bchief\b|chair(man|woman)?\b|resign|steps down|to (exit|depart|leave)|appoint/i, /bankrupt|insolven|liquidat|\bcloses?\b|closing|layoff|fraud|charged|lawsuit/i];
  const FIG = /[$₹€£¥]\s?\d|\d(\.\d+)?\s?(%|million|billion|crore|cr\b|bn\b|mn\b|m\b|tonnes?|carats?|ct\b)/i, OURS = /jewel|diamond|\bgold\b|\bgem|gemstone|emerald|ruby|sapphire|watch|platinum|silver|pearl|\brough\b|luxury|bullion|de beers|alrosa|signet|pandora|tiffany|cartier|richemont|tanishq|titan/i;
  const STOP = new Set('the a an and or of to in on for with as at by from is are was its it this that after over amid into new says say will be has have how why what more up down out than your you vs via india indian jewellery jewelry jeweller jewellers jeweler jewelers diamond diamonds gold gem gems'.split(' '));
  const words = t => new Set(String(t).toLowerCase().replace(/[’']s\b/g, '').replace(/\b(pact|agreement|fta)\b/g, 'deal').replace(/(\d)\s?(bn|billion|mn|million|cr|crore)\b/g, '$1').replace(/[^\p{L}\p{N}.%₹$€£]+/gu, ' ').split(' ').map(w => w.replace(/^[.$₹€£]+|[.]+$/g, '').replace(/(ing|ed|es|s)$/, '')).filter(w => (w.length > 2 || /^\d\d$/.test(w)) && !STOP.has(w)));
  const alike = (a, b, share) => { let n = 0; for (const w of a) if (b.has(w)) n++; return n >= 3 && n / Math.min(a.size, b.size) >= share; };
  const NAMES = { 'nationaljeweler.com': 'National Jeweler', 'instoremag.com': 'Instore', 'jckonline.com': 'JCK', 'Bloomberg.com': 'Bloomberg', 'IDEX Online Diamond Index': 'IDEX Online', 'rajasthan.economictimes.indiatimes.com': 'The Economic Times' };
  const outlet = s => NAMES[s] || String(s || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
  const clean = x => { let t = String(x.t || '').trim(); const s = outlet(x.s); for (const tail of [x.s, s, 'News and Statistics']) if (tail && t.toLowerCase().endsWith(' - ' + String(tail).toLowerCase())) t = t.slice(0, -(String(tail).length + 3)); return t.replace(/\s*\.\.$/, '…'); };
  const skip = x => DROP.test(x.t) || NOSRC.test(x.s) || (!OURS.test(x.t) && !(x.y || []).length);
  function score(x, now) {
    const ev = EVENTS.reduce((n, r) => n + (r.test(x.t) ? 1 : 0), 0);
    return (TOP.test(x.s) ? 4 : GOOD.test(x.s) ? 2.5 : 0) + Math.min(2, ev) * 1.6 + (FIG.test(x.t) ? 1 : 0) - (SOFT.test(x.t) ? 3 : 0) - (ev ? 0 : 1) - Math.max(0, now - Date.parse(x.d)) / DAY * 1.6;
  }
  function pick(items, now, n) {
    let pool = []; for (const span of [2, 4, 8]) { pool = items.filter(x => { const t = Date.parse(x.d); return t <= now + HOUR && t > now - span * DAY && !skip(x); }); if (pool.length >= 25) break; }
    const groups = [];
    for (const x of pool.map(x => ({ x, w: words(x.t), s: score(x, now) })).sort((a, b) => b.s - a.s)) {
      const g = groups.find(q => alike(q.lead.w, x.w, 0.5)); if (g) g.all.push(x); else groups.push({ lead: x, all: [x] });
    }
    for (const g of groups) { g.outlets = [...new Set(g.all.map(q => outlet(q.x.s)))]; g.s = g.lead.s + Math.min(2.4, 0.8 * (g.outlets.length - 1)); }
    groups.sort((a, b) => b.s - a.s);
    const out = [], co = {};
    for (const g of groups) { if (out.length >= n) break; if (out.some(o => alike(o.lead.w, g.lead.w, 0.34))) continue; const y = (g.lead.x.y || [])[0]; if (y) { if (co[y]) continue; co[y] = 1; } out.push(g); }
    return out.map(g => ({ t: clean(g.lead.x), u: g.lead.x.u, d: g.lead.x.d, s: outlet(g.lead.x.s), others: g.outlets.length - 1, score: +g.s.toFixed(1) }));
  }
  const items = (D.news || {}).items || [];
  const newsFor = sym => { const now = nowT(); return items.filter(x => (x.y || []).includes(sym) && Date.parse(x.d) > now - 3 * DAY && !skip(x)).map(x => ({ x, s: score(x, now) })).sort((a, b) => b.s - a.s).filter(q => q.s >= 2).map(q => q.x)[0] || null; };
  JXC.morning = { pick, clean, outlet, newsFor };

  JXC.define({
    id: 'moNews', code: 'MON', title: 'Five headlines', kind: 'morning', keys: 'news headlines morning top stories', w: 5, h: 7, minW: 4, minH: 5, tall: 9, six: 6, open: false,
    render(ctx) {
      const list = pick(items, nowT(), 5); ctx.sub('past two days, trade press first');
      const box = h('div.mo-list.scroll'); ctx.body.append(box);
      if (!list.length) box.append(JXC.empty('No headlines on file', 'The next data run will try again.'));
      for (const x of list) box.append(h('a.mo-n', { href: x.u, target: '_blank', rel: 'noopener noreferrer' }, h('span.t', x.t), h('span.m', x.s, ' · ', fmt.ago(x.d) + ' ago', x.others ? ' · also in ' + x.others + ' other' + (x.others === 1 ? ' outlet' : ' outlets') : '')));
      foot(ctx, more('All headlines', () => JXC.grid.peek('news')), h('span', 'Chosen by rule, not by hand.'));
      return {};
    },
  });

  /* ---------- MOM: biggest share moves ---------- */
  const FLOOR = 1e8;
  JXC.define({
    id: 'moMoves', code: 'MOM', title: 'Biggest share moves', kind: 'morning', keys: 'shares stocks movers up down morning', w: 4, h: 7, minW: 3, minH: 5, tall: 9, open: false,
    render(ctx) {
      const live = (M.equities || []).filter(e => !e.stale && !e.coarse && isNum(e.chg) && (e.mcapUsd || 0) >= FLOOR);
      const up = live.filter(e => e.chg > 0).sort((a, b) => b.chg - a.chg).slice(0, 4), dn = live.filter(e => e.chg < 0).sort((a, b) => a.chg - b.chg).slice(0, 4);
      ctx.sub('each exchange’s latest session');
      const row = e => { const n = newsFor(e.s); return h('div.mo-m', h('button.mo-mb', { type: 'button', onclick: () => JXC.go({ sym: e.s }), title: e.n + ': open the company' }, h('span.n', e.n), h('span.c', JXC.cname(e.c)), JXC.delta(e.chg, 1)), n ? h('a.w', { href: n.u, target: '_blank', rel: 'noopener noreferrer', title: 'In the news: ' + clean(n) }, clean(n)) : null); };
      const box = h('div.mo-list.scroll'); ctx.body.append(box);
      if (up.length) box.append(h('div.mo-h', 'Up'), ...up.map(row)); if (dn.length) box.append(h('div.mo-h', 'Down'), ...dn.map(row));
      if (!up.length && !dn.length) box.append(JXC.empty('No share prices on file', 'The next data run will try again.'));
      foot(ctx, more('All companies', () => JXC.grid.peek('screen')), h('span', 'Companies worth US$100 million or more.'));
      return {};
    },
  });

  /* ---------- MOD: what is due next ---------- */
  JXC.define({
    id: 'moDue', code: 'MOD', title: 'Due next', kind: 'morning', keys: 'calendar releases results due week morning', w: 3, h: 7, minW: 3, minH: 5, tall: 8, open: false,
    render(ctx) {
      const today = new Date(nowT()).toISOString().slice(0, 10), rows = [];
      for (const d of (D.brief || {}).due || []) if (d.expected && d.expected >= today) rows.push({ d: d.expected, t: d.what, s: d.who, est: true });
      for (const x of JXC.earnings ? JXC.earnings.next() : []) if (x.date) rows.push({ d: x.date, t: x.n + (x.kind === 'sales' ? ' sales' : ' results'), s: JXC.earnings.trust(x), est: x.status === 'estimate', sym: x.s });
      rows.sort((a, b) => a.d.localeCompare(b.d));
      const week = rows.filter(r => Date.parse(r.d) - Date.parse(today) <= 7 * DAY), list = rows.slice(0, 6);
      ctx.sub(week.length ? week.length + ' in the next seven days' : 'nothing in the next seven days');
      const box = h('div.mo-list.scroll'); ctx.body.append(box);
      for (const r of list) box.append(h(r.sym ? 'button.mo-d' : 'div.mo-d', r.sym ? { type: 'button', onclick: () => JXC.go({ sym: r.sym }) } : null, h('span.w', (r.est ? '~' : '') + fmt.day(r.d).replace(/ \d{4}$/, '')), h('span.b', h('span.t', r.t), h('span.m', r.s))));
      if (!list.length) box.append(JXC.empty('Nothing on file', ''));
      foot(ctx, more('All results dates', () => JXC.grid.open('earnings')), h('span', '~ marks an estimated date.'));
      return {};
    },
  });

  /* ---------- MOC: today's stories from the paper ---------- */
  JXC.define({
    id: 'moPaper', code: 'MOC', title: 'Today in Carat Capital', kind: 'morning', keys: 'carat capital paper stories edition articles', w: 12, h: 3, minW: 6, minH: 3, tall: 7, open: false,
    render(ctx) {
      const box = h('div.mo-paper', h('div.muted', 'Reading today’s stories…')); ctx.body.append(box);
      const quiet = () => { clear(box).append(h('div.muted', 'The stories did not load. ', h('a', { href: 'https://caratcapital.org/', target: '_blank', rel: 'noopener' }, 'Open the paper'), '.')); };
      const ok = u => /^https:\/\/caratcapital\.org\//.test(u);
      fetch('/feed.xml', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).then(x => {
        const xml = new DOMParser().parseFromString(x, 'text/xml'), g = (el, n) => { const q = el.querySelector(n); return q ? q.textContent.trim() : ''; };
        const all = [...xml.querySelectorAll('item')].map(el => ({ t: g(el, 'title'), u: g(el, 'link'), d: Date.parse(g(el, 'pubDate')), k: g(el, 'category'), b: g(el, 'description') })).filter(s => s.t && ok(s.u) && isFinite(s.d)).slice(0, 4);
        if (!all.length) return quiet();
        ctx.sub('edition of ' + new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long' }).format(new Date(all[0].d)));
        clear(box).append(...all.map(s => h('a.mo-s', { href: s.u, target: '_blank', rel: 'noopener', title: s.b }, h('span.k', s.k), h('span.t', s.t))));
      }).catch(quiet);
      foot(ctx, h('a', { href: 'https://caratcapital.org/', target: '_blank', rel: 'noopener' }, 'Read the paper'));
      return {};
    },
  });
})();
