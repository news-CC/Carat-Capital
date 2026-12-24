/* Sections: how the terminal is organised. The left rail lists the sections; each section has its own screens,
   shown as a row of tabs under the title. Lab-grown, natural and jewellery each get their own section, laid out
   along the chain from rough to finished pieces, so a screen about one of them shows nothing about the others.
   The few cards that set them side by side on purpose live in the Compare section.
   A layout is a list of bands; a band is [height, [card, width], ...] and the widths add up to 12 (or to 10 when a
   right-hand column of narrow tiles runs beside it). */
(function () {
  'use strict';
  const LAB = { coms: ['710491', '710421'], com: '710491' }, NAT = { coms: ['710239', '710231'], com: '710239' }, JW = { coms: ['7113', '711319', '711311', '7117'], com: '7113' };
  const one = code => ({ coms: [code], com: code });
  // Bands stacked from the top; `side` is a column of two-wide tiles on the right edge, as [card, height].
  function lay(bands, side) {
    const out = []; let y = 0;
    for (const [hgt, ...cells] of bands) { let x = 0; for (const [id, w, hh] of cells) { out.push([id, x, y, w, hh || hgt]); x += w; } y += hgt; }
    let sy = 0; for (const [id, hh] of (side || [])) { out.push([id, 10, sy, 2, hh]); sy += hh; }
    return out;
  }
  const S = [];
  const screen = (id, tab, name, desc, layout, extra) => S.push(Object.assign({ id, tab, name, desc, layout, icon: 'overview', filters: ['pick'] }, extra || {}));

  /* ---------- Home ---------- */
  // Home opens with the morning screen: prices, headlines, share moves, what is due and the paper's stories (js/views-morning.js).
  // The morning brief follows: the dated changes worth reading first with their evidence, the watch list, the releases due
  // and every reading that changed since the last run (js/views-brief.js). The standing figures follow as background.
  const home = lay([
    [3, ['moPrices', 12]],
    [7, ['moNews', 5], ['moMoves', 4], ['moDue', 3]],
    [3, ['moPaper', 12]],
    [1, ['brHead', 12]],
    [3, ['brNow', 12]],
    [7, ['brStory', 12]],
    [6, ['brWatch', 7], ['brDue', 5]],
    [6, ['brChanges', 7], ['brMore', 5]],
    [1, ['hdBack', 12]],
    [6, ['brRef', 12]],
  ]);
  screen('overview', 'Home', 'Home', 'Prices, headlines, share moves and what is due.', home, { filters: [] });

  /* ---------- Lab-grown ---------- */
  screen('lg', 'Overview', 'Lab-grown: overview', 'Lab-grown diamonds only, from the reactor to the ring. Pick polished or rough on the right.', lay([
    [2, ['kLgdExp', 2], ['kLgdRough', 2], ['kLgdPrice', 2], ['kLgdSize', 2], ['kRings', 2]],
    [5, ['chainLab', 4], ['tExporters', 3], ['tImporters', 3]],
    [5, ['globe', 6], ['rLgd', 4]],
    [5, ['coDeepLab', 6], ['newsLab', 3], ['evLab', 3]],
    [5, ['serLab', 6], ['figsLab', 6]],
  ], [['sProduct', 3], ['sYear', 3], ['kBasketLab', 3], ['kCoLab', 3]]), { scope: LAB, filters: ['pick', 'perf'] });
  screen('lgGrow', 'Growing and rough', 'Lab-grown: growing and rough', 'Who grows lab-grown diamonds, how much, and where the rough stones go.', lay([
    [2, ['kLgdRough', 2], ['kLgdRoughPrice', 2], ['kLgdRoughLead', 2], ['kLgdProdWorld', 2], ['kBasketLab', 2]],
    [5, ['lgdProd', 5], ['producers', 5]],
    [5, ['tradeRank', 5], ['lgdPipe', 5]],
    [5, ['globe', 5], ['lgCenters', 4], ['tRoutes', 3]],
    [5, ['tradeTrend', 4], ['unitValue', 4], ['tImporters', 4]],
    [1, ['hdGrowers', 12]],
    [9, ['coDirGrow', 12]],
  ], [['sYear', 3], ['tGrowers', 4], ['kCoLab', 3], ['kLgdWholesale', 2]]), { scope: one('710421'), filters: ['pick', 'perf'] });
  screen('lgTrade', 'Polished trade', 'Lab-grown: polished trade', 'Cut and polished lab-grown stones: who sells them, who buys them, and at what price per carat.', lay([
    [2, ['kLgdExp', 2], ['kLgdPrice', 2], ['kIndiaShare', 2], ['kLgdShare', 2], ['kIndiaLgdExp', 2]],
    [5, ['tradeRank', 5], ['globe', 5]],
    [5, ['lgdWho', 5], ['lgdPV', 5]],
    [5, ['tradeFlow', 4], ['tradeTrend', 4], ['tImporters', 4]],
    [5, ['lgdDep', 4], ['tlSeason', 4], ['tlMovers', 4]],
    [5, ['country', 6], ['tlMirror', 6]],
  ], [['sYear', 3], ['tRoutes', 4], ['hMonthly', 5]]), { scope: one('710491') });
  screen('lgPrice', 'Prices and demand', 'Lab-grown: prices and demand', 'What lab-grown stones cost at each step, how big the market is, and what shoppers are buying.', lay([
    [2, ['kLgdPrice', 2], ['kLgdRoughPrice', 2], ['kLgdWholesale', 2], ['kLgdRetail', 2], ['kRings', 2], ['kLgdSize', 2]],
    [5, ['lgdPoints', 6], ['serLgdPrice', 6]],
    [5, ['lgdMarket', 4], ['figsLabPrice', 4], ['figsLabDemand', 4]],
    [5, ['lgdCalc', 5], ['rLgd', 3], ['kAppraised', 2], ['kStoneLgd', 2]],
    [5, ['lgdTimeline', 6], ['figsLabRules', 6]],
  ]), { scope: LAB });
  screen('lgCo', 'Companies', 'Lab-grown: companies', 'Every lab-grown grower, brand and seller on file, with deep dives on the big names.', lay([
    [4, ['kCoLab', 2], ['kBasketLab', 2], ['tLabListed', 3], ['tLabPrivate', 3], ['tLabPerf', 2]],
    [5, ['coDeepLab', 7], ['eqLab', 5]],
    [10, ['coDirLab', 12]],
    [5, ['evLab', 6], ['newsLab', 6]],
  ]), { scope: LAB, filters: ['perf'] });

  /* ---------- Natural ---------- */
  screen('nat', 'Overview', 'Natural diamonds: overview', 'Natural diamonds only, from the mine to the ring. Pick polished or rough on the right.', lay([
    [2, ['kNatExp', 2], ['kNatRough', 2], ['kNatPrice', 2], ['kKpWorld', 2], ['kDeBeers', 2]],
    [5, ['chainNat', 4], ['tExporters', 3], ['tImporters', 3]],
    [5, ['globe', 6], ['tlNatural', 4]],
    [5, ['coDeepNat', 6], ['newsNat', 3], ['evNat', 3]],
    [5, ['serNat', 6], ['figsNat', 6]],
  ], [['sProduct', 3], ['sYear', 3], ['kBasketNat', 3], ['kCoNat', 3]]), { scope: NAT, filters: ['pick', 'perf'] });
  screen('natMine', 'Mining and rough', 'Natural: mining and rough', 'Where diamonds are mined, how much each country and mine produces, and where the rough is sold.', lay([
    [2, ['kKpWorld', 2], ['kKpValue', 2], ['kKpPerCt', 2], ['kNatRough', 2], ['kNatRoughPrice', 2]],
    [5, ['natProd', 5], ['natMines', 5]],
    [5, ['tradeRank', 5], ['serMine', 5]],
    [5, ['globe', 5], ['tMines', 3], ['tImporters', 4]],
    [5, ['tradeFlow', 4], ['tradeTrend', 4], ['unitValue', 4]],
    [1, ['hdMiners', 12]],
    [9, ['coDirMine', 12]],
  ], [['sYear', 3], ['tKpCountries', 5], ['kDeBeers', 2], ['kBasketNat', 2]]), { scope: one('710231'), filters: ['pick', 'perf'] });
  screen('natCut', 'Cutting and polished trade', 'Natural: cutting and polished trade', 'Where natural diamonds are cut and traded, who sells the polished stones and who buys them.', lay([
    [2, ['kNatExp', 2], ['kNatPrice', 2], ['kNatLead', 2], ['kIndiaNatExp', 2], ['kRapi', 2]],
    [5, ['tradeRank', 5], ['globe', 5]],
    [5, ['natCenters', 5], ['tlHubs', 5]],
    [5, ['tradeFlow', 4], ['tradeTrend', 4], ['tImporters', 4]],
    [5, ['usSizes', 4], ['tlSeason', 4], ['tlMovers', 4]],
    [5, ['country', 6], ['figsNatHubs', 6]],
    [9, ['coDirCut', 12]],
  ], [['sYear', 3], ['tRoutes', 4], ['hMonthly', 5]]), { scope: one('710239') });
  screen('natPrice', 'Prices and sales', 'Natural: prices and sales', 'Polished price indices, rough sales by the big miners, and what shoppers spend on natural diamonds.', lay([
    [2, ['kRapi', 2], ['kNatPrice', 2], ['kNatRoughPrice', 2], ['kKpPerCt', 2], ['kDeBeers', 2], ['kNatSize', 2]],
    [5, ['serNatPrice', 6], ['figsNatPrice', 6]],
    [5, ['figsNatDemand', 5], ['figsNatRules', 5], ['kNatSpend', 2]],
    [5, ['newsNat', 6], ['evNat', 6]],
  ]), { scope: NAT });
  screen('natCo', 'Companies', 'Natural diamonds: companies', 'Every miner, cutter, trader and lab on file, with deep dives on the big names.', lay([
    [4, ['kCoNat', 2], ['kBasketNat', 2], ['tNatListed', 3], ['tNatPrivate', 3], ['tNatPerf', 2]],
    [5, ['coDeepNat', 7], ['eqNat', 5]],
    [10, ['coDirNat', 12]],
    [5, ['evNat', 6], ['newsNat', 6]],
  ]), { scope: NAT, filters: ['perf'] });

  /* ---------- Jewellery ---------- */
  screen('jw', 'Overview and trade', 'Jewellery: overview and trade', 'Finished jewellery only: who makes and exports it, and who buys it. Pick the kind of jewellery on the right.', lay([
    [2, ['kJewExp', 2], ['kGoldJw', 2], ['kSilverJw', 2], ['kFashionJw', 2], ['kJwLead', 2]],
    [5, ['chainJw', 4], ['tExporters', 3], ['tImporters', 3]],
    [5, ['globe', 5], ['tradeRank', 5]],
    [5, ['tradeFlow', 4], ['tradeTrend', 4], ['tRoutes', 4]],
    [5, ['jwCenters', 4], ['tlForm', 4], ['figsJwIndia', 4]],
    [5, ['country', 6], ['tlSeason', 6]],
  ], [['sProduct', 4], ['sYear', 3], ['kJewImp', 2], ['kIndiaGoldExp', 3]]), { scope: JW });
  screen('jwRetail', 'Retail and demand', 'Jewellery: retail and demand', 'What shoppers pay and spend, how big the market is, and the price of the metals that go into it.', lay([
    [2, ['kJwSize', 2], ['kGoldSize', 2], ['kCpi', 2], ['kSpend', 2], ['kRingSpend', 2], ['kHoliday', 2]],
    [5, ['macro', 6], ['serDemand', 6]],
    [5, ['figsJwDemand', 6], ['metals', 6]],
    [5, ['newsJw', 6], ['evJw', 6]],
  ]), { scope: JW });
  screen('jwCo', 'Companies', 'Jewellery: companies', 'Every jeweller and luxury house on file, with deep dives on the big names.', lay([
    [4, ['kCoJw', 2], ['kBasketLux', 2], ['kBasketRetail', 2], ['tJwListed', 3], ['tJwPrivate', 3]],
    [5, ['coDeepJw', 7], ['eqJw', 5]],
    [10, ['coDirJw', 12]],
    [5, ['tJwPerf', 4], ['evJw', 4], ['newsJw', 4]],
  ]), { scope: JW, filters: ['perf'] });

  /* ---------- Compare: the cards that set lab-grown and natural side by side on purpose ---------- */
  screen('lgd', 'Lab-grown against natural', 'Lab-grown against natural', 'The two side by side: share of trade, price per carat, and how far one is replacing the other.', lay([
    [2, ['kLgdShare', 2], ['kLgdExp', 2], ['kNatExp', 2], ['kLgdPrice', 2], ['kNatPrice', 2], ['kRings', 2]],
    [5, ['lgdShare', 6], ['lgdPrice', 6]],
    [5, ['lgdSubst', 4], ['lgdSpread', 4], ['lgdVsNat', 4]],
    [5, ['lgdEU', 4], ['lgdSizes', 4], ['usSizes', 4]],
    [5, ['tlMix', 6], ['tlConc', 6]],
    [5, ['tlIndia', 6], ['tlForm', 6]],
  ]));

  /* ---------- Earnings: the latest results and what is due (js/views-earnings.js) ---------- */
  screen('earnings', 'Earnings', 'Earnings', 'Latest results, and who reports next.', lay([
    [2, ['erHead', 12]],
    [14, ['erNext', 4], ['erLast', 8]],
    [7, ['erLaw', 12]],
  ]), { filters: [] });

  /* ---------- Companies ---------- */
  screen('dir', 'Directory', 'Company directory', 'Every company in the terminal, what it does and where it sits in the chain. Click one for its full page.', lay([
    [2, ['kCoAll', 2], ['kCoLab', 2], ['kCoNat', 2], ['kCoJw', 2], ['kMcap', 2], ['kPrivate', 2]],
    [5, ['coDeep', 12]],
    [11, ['coDir', 12]],
    [5, ['evAll', 6], ['serCompany', 6]],
  ]), { filters: [] });

  /* ---------- Organisations, marketplaces and sources ---------- */
  screen('orgs', 'Organisations', 'Organisations and the data they publish', 'Every trade body, bourse, export council, regulator and bureau on file: who they are, what each one publishes, how often, whether it is free, and what it says now.', lay([
    [2, ['kOrgs', 3], ['kOrgPubs', 3], ['kOrgLatest', 3], ['kOrgSeries', 3]],
    [6, ['orgLatest', 5], ['serOrgs', 7]],
    [10, ['orgPubs', 12]],
    [10, ['orgDir', 12]],
  ]), { filters: [] });
  screen('mkts', 'Marketplaces and prices', 'Marketplaces, price lists and data services', 'Every trading platform, price list, index, data service and tender or auction house on file: what each one publishes and what it says now.', lay([
    [2, ['kMkts', 3], ['kMktPubs', 3], ['kMktLatest', 3], ['kMktSeries', 3]],
    [6, ['mktLatest', 5], ['serMkts', 7]],
    [10, ['mktPubs', 12]],
    [10, ['mktDir', 12]],
  ]), { filters: [] });
  screen('srcdir', 'Source directory', 'Source directory', 'Who publishes what about diamonds and jewellery, how often, and how to get it.', lay([[12, ['srcDir', 12]], [5, ['serAll', 12]]]), { filters: [] });

  // Screens that a view file defines for itself: { id, tab, name, desc, bands, side, opts, section, before }.
  const extra = JXC.extraScreens || [];
  for (const x of extra) screen(x.id, x.tab, x.name, x.desc, lay(x.bands, x.side), x.opts);

  const mine = new Set(S.map(s => s.id));
  for (const s of S) JXC.addWorkspace(s);
  // The old mixed Supply screen is gone: its cards now live on the lab-grown and natural screens.
  const gone = JXC.workspaces.findIndex(w => w.id === 'supply'); if (gone >= 0) JXC.workspaces.splice(gone, 1);
  const rename = (id, tab, name, desc) => { const w = JXC.workspaces.find(x => x.id === id); if (w) { w.tab = tab; if (name) w.name = w.long = name; if (desc) w.desc = desc; } };
  rename('overview', 'Today', 'Today');
  rename('lgCo', 'Lab-grown'); rename('natCo', 'Natural'); rename('jwCo', 'Jewellery');
  rename('tradelab', 'Trade analytics', 'Trade analytics', 'Tools that work on any product: who gained, seasons, hubs, and whether both sides report the same.');
  rename('trade', 'Trade explorer', 'Trade explorer', 'Any product, any country, any year: who sells to whom, how much, and at what price per carat.');
  rename('markets', 'Share prices'); rename('valuation', 'Valuation'); rename('fin', 'Accounts'); rename('risk', 'Risk');
  rename('deals', 'Private firms and deals'); rename('pvtcap', 'Deal analysis');
  rename('builder', 'Chart builder'); rename('reports', 'Reports');
  rename('signals', 'News signals'); rename('prices', 'Metals and prices', 'Metals, prices and currencies', 'Gold, silver and platinum, what shoppers pay, and the currencies that move the trade.');
  rename('sources', 'Feeds and ledger', 'Feeds and research ledger', 'How fresh each live feed is, and every researched figure with its source.');

  // Seven destinations (third outside review). Each groups its screens under short headings; every old screen keeps its
  // id, so saved layouts, links (#ws=...) and notebooks still open. Old section to new destination, for the change log:
  JXC.navMap = { home: 'today', mk: 'markets / trade', flow: 'trade', atlas: 'trade (atlas) and companies (firms and people)', lab: 'markets, trade and companies by step', nat: 'markets, trade and companies by step', jw: 'markets and companies', cmp: 'markets (lab-grown against natural) and trade (explorer, analytics)', co: 'companies', tools: 'workspace (theses, reports, chart builder, money tools) and data (data library)', news: 'intelligence (signals) and markets (metals, trackers)', src: 'intelligence (evidence, organisations, marketplaces) and data (sources, feeds)' };
  JXC.sections = [
    { id: 'today', name: 'Today', icon: 'overview', groups: [['', ['overview']]] },
    { id: 'earnings', name: 'Earnings', icon: 'calendar', groups: [['', ['earnings']]] },
    { id: 'markets', name: 'Markets', icon: 'prices', groups: [['Prices', ['dprices', 'prices', 'trackers', 'pulse']], ['Lab-grown', ['lg', 'lgGrow', 'lgPrice']], ['Natural', ['nat', 'natMine', 'natPrice', 'producers']], ['Jewellery', ['jw', 'jwRetail']], ['Compare', ['natlab', 'lgd']]] },
    { id: 'trade', name: 'Trade', icon: 'trade', groups: [['Countries', ['corridor', 'natCut', 'lgTrade']], ['Flows', ['flow', 'flowRoutes']], ['Explore', ['trade', 'tradelab']], ['Atlas', ['atlas', 'atlasBuild', 'atlasGems']]] },
    { id: 'companies', name: 'Companies', icon: 'people', groups: [['Issuers', ['issuer', 'dir', 'fin', 'valuation', 'markets', 'risk']], ['By step', ['lgCo', 'natCo', 'jwCo']], ['Private', ['deals', 'pvtcap', 'atlasPeople']]] },
    { id: 'intel', name: 'Intelligence', icon: 'signal', groups: [['', ['signals', 'evidence', 'orgs', 'mkts']]] },
    { id: 'workspace', name: 'Workspace', icon: 'scale', groups: [['', ['library', 'reports', 'theses', 'ledger', 'builder', 'moneytools']]] },
    { id: 'data', name: 'Data', icon: 'ledger', groups: [['', ['weekly', 'coverage', 'editionsData', 'rights', 'sources', 'datalib', 'srcdir']]] },
  ];
  const OLD = { home: 'today', mk: 'trade', flow: 'trade', atlas: 'trade', lab: 'markets', nat: 'markets', jw: 'markets', cmp: 'markets', co: 'companies', tools: 'workspace', news: 'intel', src: 'data' };
  for (const s of JXC.sections) s.screens = s.groups.flatMap(g => g[1]);
  for (const x of extra) { const s = JXC.sections.find(q => q.screens.includes(x.id)) ? null : JXC.sections.find(q => q.id === (OLD[x.section] || x.section)); if (s && !s.groups.some(g => g[1].includes(x.id))) s.groups[s.groups.length - 1][1].push(x.id); if (!s || s.screens.includes(x.id)) continue; const i = x.before ? s.screens.indexOf(x.before) : -1; if (i >= 0) s.screens.splice(i, 0, x.id); else s.screens.push(x.id); }
  // A screen nobody listed still has to be reachable.
  const listed = new Set(JXC.sections.flatMap(s => s.screens));
  for (const w of JXC.workspaces) if (!listed.has(w.id)) { const d = JXC.sections.find(q => q.id === 'data'); d.groups[d.groups.length - 1][1].push(w.id); d.screens.push(w.id); }
  for (const s of JXC.sections) { s.groups = s.groups.map(g => [g[0], g[1].filter(id => JXC.workspaces.some(w => w.id === id))]).filter(g => g[1].length); s.screens = s.groups.flatMap(g => g[1]); }
  JXC.sections = JXC.sections.filter(s => s.screens.length);
  JXC.sectionOf = id => JXC.sections.find(s => s.screens.includes(id)) || JXC.sections[0];
  // The list of screens in the order the rail and its tabs show them (search and number keys use it).
  JXC.workspaces.sort((a, b) => { const o = id => { const i = JXC.sections.findIndex(s => s.screens.includes(id)); return i * 100 + JXC.sections[i].screens.indexOf(id); }; return o(a.id) - o(b.id); });
  for (const w of JXC.workspaces) {
    w.tab = w.tab || w.name; w.section = JXC.sectionOf(w.id).id;
    if (!mine.has(w.id)) continue;
    const missing = w.layout.filter(it => !JXC.defs[it[0]]).map(it => it[0]); if (missing.length) console.warn('Screen ' + w.id + ' names cards that do not exist: ' + missing.join(', '));
    w.layout = w.layout.filter(it => JXC.defs[it[0]]);
  }
})();
