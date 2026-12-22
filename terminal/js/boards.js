/* The boards: how each screen's tiles are packed on the 12-column grid.
   Twelve rows fill a window. A screen opens with a strip of figures (2 rows), then rows of chart tiles (5 rows each);
   filled slicer tiles sit on the right edge. Everything below the first twelve rows is reached by scrolling.
   Layout rows are [card, column, row, width, height]. */
(function () {
  'use strict';
  const strip = (ids, y = 0) => ids.map((id, i) => [id, i * 2, y, 2, 2]);
  // Rows of equal-height tiles: each entry is [card, width]; a row must add up to 12.
  const rows = (y, hgt, list) => { const out = []; for (const r of list) { let x = 0; for (const [id, w] of r) { out.push([id, x, y, w, hgt]); x += w; } y += hgt; } return out; };
  const B = {
    overview: [
      ['brand', 0, 0, 2, 2], ['kLgdExp', 0, 2, 2, 2], ['kLgdShare', 0, 4, 2, 2], ['kLgdPrice', 0, 6, 2, 2], ['kGold', 0, 8, 2, 2], ['kBasket', 0, 10, 2, 2],
      ['globe', 2, 0, 5, 7], ['baskets', 2, 7, 5, 5],
      ['tExporters', 7, 0, 3, 4], ['rLgd', 7, 4, 3, 4], ['hMonthly', 7, 8, 3, 4],
      ['sProduct', 10, 0, 2, 5], ['sYear', 10, 5, 2, 3], ['sPeriod', 10, 8, 2, 2], ['kRings', 10, 10, 2, 2],
      ...rows(12, 4, [[['tCompanies', 3], ['tSegments', 3], ['tImporters', 3], ['hGold', 3]]]),
      ...rows(16, 6, [[['brief', 4], ['movers', 4], ['news', 4]], [['kpis', 12]]]),
    ],
    lgd: [
      ...strip(['kLgdExp', 'kLgdShare', 'kLgdPrice', 'kIndiaShare', 'kRings']), ['sProduct', 10, 0, 2, 5],
      ['lgdShare', 0, 2, 4, 5], ['lgdPrice', 4, 2, 3, 5], ['lgdPV', 7, 2, 3, 5], ['sYear', 10, 5, 2, 3],
      ['lgdWho', 0, 7, 3, 5], ['lgdTimeline', 3, 7, 4, 5], ['lgdPipe', 7, 7, 3, 5], ['tGrowers', 10, 8, 2, 4],
      ...rows(12, 5, [[['lgdDep', 4], ['lgdSubst', 4], ['lgdSpread', 4]], [['lgdEU', 4], ['lgdPoints', 4], ['lgdMarket', 4]], [['lgdCalc', 4], ['lgdSizes', 4], ['usSizes', 4]], [['rLgd', 3], ['kAppraised', 3], ['kStoneLgd', 3], ['hMonthly', 3]]]),
    ],
    trade: [
      ...strip(['kWorld', 'kTopShare', 'kUnitSel', 'kLgdShare', 'kJewExp']), ['sProduct', 10, 0, 2, 5],
      ['globe', 0, 2, 5, 6], ['tradeRank', 5, 2, 5, 6], ['sYear', 10, 5, 2, 3], ['kNatExp', 10, 8, 2, 2], ['kLgdExp', 10, 10, 2, 2],
      ['tradeFlow', 0, 8, 4, 4], ['tradeTrend', 4, 8, 3, 4], ['tRoutes', 7, 8, 3, 4],
      ...rows(12, 5, [[['country', 5], ['unitValue', 4], ['tImporters', 3]]]),
    ],
    tradelab: [
      ...strip(['kWorld', 'kTopShare', 'kUnitSel', 'kNatExp', 'kJewExp']), ['sProduct', 10, 0, 2, 5],
      ['tlMatrix', 0, 2, 5, 5], ['tlMovers', 5, 2, 5, 5], ['sYear', 10, 5, 2, 3],
      ['tlScreen', 0, 7, 5, 5], ['tlSeason', 5, 7, 5, 5], ['tRoutes', 10, 8, 2, 4],
      ...rows(12, 5, [[['tlHubs', 4], ['tlMirror', 4], ['tlMix', 4]], [['tlConc', 4], ['tlNatural', 4], ['tlIndia', 4]], [['tlForm', 6], ['tImporters', 3], ['tExporters', 3]]]),
    ],
    supply: [
      ...strip(['kNatExp', 'kLgdExp', 'kLgdShare', 'kIndiaShare', 'kDeBeers']), ['sProduct', 10, 0, 2, 5],
      ['globe', 0, 2, 5, 6], ['supply', 5, 2, 5, 6], ['sYear', 10, 5, 2, 3], ['kUnitSel', 10, 8, 2, 2], ['kWorld', 10, 10, 2, 2],
      ['producers', 0, 8, 6, 4], ['clusters', 6, 8, 4, 4],
      ...rows(12, 4, [[['tExporters', 3], ['tImporters', 3], ['tRoutes', 3], ['hMonthly', 3]]]),
    ],
    markets: [
      ...strip(['kBasket', 'kMcap', 'kUp', 'kGold', 'kInr', 'sPeriod']),
      ...rows(2, 5, [[['screen', 6], ['tGainers', 3], ['tLosers', 3]], [['chart', 5], ['company', 3], ['heat', 4]], [['breadth', 4], ['technicals', 5], ['tSegments', 3]]]),
    ],
    valuation: [
      ...strip(['kMcap', 'kPE', 'kFpe', 'kEvEbitda', 'kPb', 'kDivY']),
      ...rows(2, 5, [[['mcapTree', 5], ['segMultiples', 4], ['tCompanies', 3]], [['valuation', 4], ['valFit', 4], ['premium', 4]], [['analysts', 4], ['dividends', 4], ['earnWeeks', 4]]]),
      ...rows(17, 4, [[['tYield', 3]]]),
    ],
    fin: [
      ...strip(['kRev', 'kGm', 'kOm', 'kPm', 'kRoe']), ['sSegment', 10, 0, 2, 5],
      ['finOne', 0, 2, 4, 5], ['invTrend', 4, 2, 3, 5], ['tRevenue', 7, 2, 3, 5], ['kRevG', 10, 5, 2, 2],
      ...rows(7, 5, [[['invRank', 4], ['balance', 4], ['cashQuality', 4]], [['peers', 6], ['dupont', 3], ['tMargin', 3]], [['leaders', 5], ['segAgg', 4], ['revEmp', 3]]]),
    ],
    risk: [
      ...strip(['kVol', 'kDd', 'kBeta', 'kBasket', 'kGold', 'sPeriod']),
      ...rows(2, 5, [[['riskReturn', 5], ['goldBeta', 4], ['tVol', 3]], [['corrMatrix', 5], ['lgdVsNat', 4], ['tDrawdown', 3]], [['drawdown', 4], ['rollCorr', 4], ['monthCal', 4]], [['returnDist', 4], ['relStrength', 4], ['eventStudy', 4]], [['fxEffect', 12]]]),
    ],
    deals: [
      ...strip(['kPrivate', 'kDeals', 'kDealValue', 'kClosures', 'kNews', 'kLgdNews']),
      ...rows(2, 5, [[['private', 9], ['tDealTypes', 3]], [['events', 5], ['news', 4], ['tPrivateRev', 3]]]),
    ],
    pvtcap: [
      ...strip(['kPrivate', 'kDeals', 'kDealValue', 'kClosures', 'kMcap', 'kLgdNews']),
      ...rows(2, 5, [[['dealsYear', 5], ['dealSize', 4], ['tDealTypes', 3]], [['pvtMatrix', 5], ['pvtStatus', 4], ['tPrivateRev', 3]], [['pvtLeague', 4], ['dealNames', 4], ['closures', 4]], [['lgdMix', 4], ['private', 8]]]),
    ],
    prices: [
      ...strip(['kGold', 'kSilver', 'kPlat', 'kCpi', 'kImpDia', 'kInr']),
      ...rows(2, 5, [[['macro', 5], ['unitValue', 4], ['hGold', 3]], [['metals', 6], ['insight', 6]], [['pxCorr', 5], ['pxReal', 4], ['kSpend', 3]]]),
    ],
    signals: [
      ...strip(['kNews', 'kLgdNews', 'kDeals', 'kClosures', 'kUp', 'sPeriod']),
      ...rows(2, 5, [[['sgMoves', 6], ['sgVolume', 3], ['tNewsTags', 3]], [['sgShare', 4], ['sgUnusual', 4], ['sgNames', 4]], [['sgSources', 4], ['sgLatest', 5], ['tNewsSources', 3]]]),
    ],
    sources: [
      ...strip(['kSources', 'kRecords', 'kLedger', 'kPrivate', 'kNews', 'kMcap']),
      ['sources', 0, 2, 5, 10], ['ledger', 5, 2, 7, 10],
    ],
  };
  JXC.addWorkspace({ id: 'builder', name: 'Chart builder', icon: 'markets', filters: [], desc: 'Make your own chart from any data in the terminal.', layout: [['builder', 0, 0, 12, 12]] });
  JXC.addWorkspace({ id: 'reports', name: 'Reports', icon: 'sources', filters: [], desc: 'Ready-made reports you can print or save.', layout: [['reports', 0, 0, 12, 12]] });
  for (const ws of JXC.workspaces) {
    const lay = B[ws.id]; if (!lay) continue;
    const known = lay.filter(it => JXC.defs[it[0]]);
    // A card a screen used to show and this board forgot goes to the end rather than disappearing.
    const have = new Set(known.map(it => it[0])); let y = Math.max(0, ...known.map(it => it[2] + it[4]));
    for (const it of ws.layout || []) if (!have.has(it[0]) && JXC.defs[it[0]]) { known.push([it[0], 0, y, 6, 5]); y += 5; }
    ws.layout = known;
    // Where slicer tiles do the filtering, the toolbar does not repeat them (it keeps the picked-country capsule).
    const on = id => known.some(it => it[0] === id);
    ws.filters = (ws.filters || []).map(f => f === 'trade' && on('sProduct') && on('sYear') ? 'pick' : f).filter(f => !(f === 'perf' && on('sPeriod')));
  }
})();
