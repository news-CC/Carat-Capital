/* World atlas: a globe with a colour map by country, trade corridors, and points for companies, mines, growers and clusters. */
(function () {
  'use strict';
  const { h, clear, fmt, C, store, isNum, esc } = JXC, D = JXC.data;
  const T = D.trade || { totals: {}, flows: {}, partners: {} }, G = D.geo || { countries: {} }, M = D.markets || { equities: [] };
  // Neutral land on a neutral sea; the highlight is the interface's warm pearl; the atmosphere is a soft pearl.
  const GOLD = C.gold, LAND = '#232327', EDGE = 'rgba(243,241,236,.16)';

  let features = null;
  function feats() {
    if (features) return features;
    if (!window.topojson || !G.topo) return (features = []);
    const byId = {}; for (const [iso, c] of Object.entries(G.countries)) if (c.id) byId[String(c.id).padStart(3, '0')] = iso;
    features = topojson.feature(G.topo, G.topo.objects.countries).features.map(f => { f.iso = byId[String(f.id).padStart(3, '0')] || null; f.nm = (f.iso && G.countries[f.iso].n) || (f.properties && f.properties.name) || 'Unnamed'; return f; });
    return features;
  }
  const webgl = () => { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } };
  const nice = x => { const p = Math.pow(10, Math.floor(Math.log10(x))), f = x / p; return (f >= 5 ? 5 : f >= 2 ? 2 : 1) * p; };
  const makeBins = values => { const max = Math.max(0, ...Object.values(values)); return max > 0 ? [0.0005, 0.005, 0.03, 0.12, 0.4].map(f => nice(max * f)).filter((v, i, a) => a.indexOf(v) === i) : []; };
  const binOf = (v, bs) => { let k = -1; for (let i = 0; i < bs.length; i++) if (v >= bs[i]) k = i; return k; };

  // Kimberley Process rows from the research ledger: carats by producing country.
  const kpRows = () => JXC.research.filter(r => r.sec === 'natural_production_country' && r.iso && r.iso !== 'WLD' && /^Rough diamond production volume/i.test(r.metric) && isNum(r.value));
  JXC.kpRows = kpRows;
  const KIND = { mine: ['Natural diamond mine', C.s2], grower: ['Lab-grown grower', C.s1], cluster: ['Cutting, trading or jewellery cluster', C.s3] };
  function supplyPoints() {
    const groups = {};
    for (const r of JXC.research) {
      const kind = r.sec === 'natural_mines' ? 'mine' : r.sec === 'lgd_producers' ? 'grower' : r.sec === 'clusters' ? 'cluster' : null;
      if (!kind || !r.ll) continue;
      const key = r.ll.join(',');
      const g = groups[key] || (groups[key] = { ll: r.ll, kinds: {}, recs: [], names: new Set(), iso: r.iso });
      g.kinds[kind] = 1; g.recs.push(r); g.names.add(kind === 'cluster' ? (r.city || r.entity) : (r.entity || r.city));
    }
    return Object.values(groups).map(g => { const kind = g.kinds.cluster ? 'cluster' : g.kinds.mine ? 'mine' : 'grower'; const city = (g.recs.find(r => r.city) || {}).city; return { type: 'supply', kind, ll: g.ll, iso: g.iso, name: kind === 'cluster' ? (city || [...g.names][0]) : [...g.names].filter(Boolean).slice(0, 3).join(', '), recs: g.recs }; });
  }
  function companyPoints() {
    const groups = {};
    for (const e of M.equities) { if (!e.ll || !isNum(e.mcapUsd)) continue; const key = e.ll.map(x => Math.round(x)).join(','); const g = groups[key] || (groups[key] = { type: 'co', ll: e.ll, list: [], mcap: 0, city: e.city }); g.list.push(e); g.mcap += e.mcapUsd; }
    return Object.values(groups).map(g => { g.list.sort((a, b) => b.mcapUsd - a.mcapUsd); g.name = g.list.length === 1 ? g.list[0].n : `${g.city || 'Several'}: ${g.list.length} companies`; return g; });
  }

  JXC.define({
    id: 'globe', code: 'GLB', title: 'World atlas', keys: 'globe map earth trade flows arcs countries mines clusters', w: 6, h: 8, minW: 3, minH: 4,
    render(ctx) {
      const wrap = h('div.globe-wrap'), holder = h('div.globe-el');
      wrap.append(holder); ctx.body.append(wrap);
      if (!window.Globe || !webgl() || !feats().length) {
        wrap.append(JXC.empty('The globe cannot be drawn here', !window.Globe ? 'The 3D library did not load.' : !webgl() ? 'This browser has 3D graphics switched off. Every other panel still works.' : 'Country outlines are missing. Run the collector once.'));
        return {};
      }
      const wsKey = 'globe.' + (JXC.state.ws === 'supply' ? 'supply' : 'main');
      const cfg = Object.assign(JXC.state.ws === 'supply' ? { map: 'supply', flows: false, points: 'supply', n: 30, spin: true } : { map: 'trade', flows: true, points: 'none', n: 30, spin: true }, store.get(wsKey, {}));
      const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) cfg.spin = false;
      const save = () => store.set(wsKey, cfg);
      let hoverIso = null, values = {}, bins = [], hue = C.s1, pinned = null;

      const g = new Globe(holder, { animateIn: !reduce, rendererConfig: { antialias: true, alpha: true, powerPreference: 'high-performance' } })
        .backgroundColor('rgba(0,0,0,0)').showAtmosphere(true).atmosphereColor(C.glow || '#CFC8B8').atmosphereAltitude(0.15)
        .polygonsTransitionDuration(250).polygonCapCurvatureResolution(6)
        .polygonSideColor(() => 'rgba(0,0,0,0)').polygonStrokeColor(f => f.iso && f.iso === JXC.state.country ? GOLD : EDGE)
        .polygonAltitude(f => f.iso && f.iso === JXC.state.country ? 0.028 : f.iso && f.iso === hoverIso ? 0.018 : 0.006)
        .polygonCapColor(f => capColor(f))
        .polygonLabel(f => `<div class="gt"><b>${esc(f.nm)}</b>${tipLine(f.iso)}</div>`)
        .onPolygonHover(f => { hoverIso = f ? f.iso : null; g.polygonAltitude(g.polygonAltitude()); readout(); })
        .onPolygonClick(f => { if (f && f.iso) { pinned = null; JXC.set({ country: JXC.state.country === f.iso ? null : f.iso }); } })
        .arcStartLat(d => d.a[0]).arcStartLng(d => d.a[1]).arcEndLat(d => d.b[0]).arcEndLng(d => d.b[1])
        .arcColor(d => [JXC.rgba(hue, 0.12), JXC.rgba(JXC.mix(hue, '#ffffff', 0.25), 0.95)]).arcStroke(d => 0.22 + d.w * 1.05).arcAltitudeAutoScale(0.34)
        .arcDashLength(reduce ? 1 : 0.55).arcDashGap(reduce ? 0 : 0.22).arcDashAnimateTime(d => reduce ? 0 : 5200 - d.w * 2200).arcsTransitionDuration(300)
        .arcLabel(d => `<div class="gt"><b>${esc(JXC.cname(d.from))} to ${esc(JXC.cname(d.to))}</b><br>${fmt.usd(d.v)}${isNum(d.ct) && d.ct ? ` <span>· ${fmt.compact(d.ct)} ct · $${fmt.n(d.v / d.ct, 0)} a carat</span>` : ''}${d.mir ? '<br><span>from the importer’s records</span>' : ''}</div>`)
        .onArcClick(d => JXC.set({ country: d.from }))
        .pointsMerge(false).pointsTransitionDuration(300).pointLat(d => d.ll[0]).pointLng(d => d.ll[1])
        .pointColor(d => d.type === 'co' ? GOLD : KIND[d.kind][1]).pointRadius(d => d.type === 'co' ? 0.34 : 0.4).pointAltitude(d => d.type === 'co' ? d.alt : 0.03)
        .pointLabel(d => pointTip(d)).onPointClick(d => pointClick(d))
        .labelLat(d => d.ll[0]).labelLng(d => d.ll[1]).labelText(d => d.name).labelSize(0.58).labelDotRadius(0.2).labelAltitude(0.012).labelResolution(2).labelColor(() => 'rgba(243,241,236,.86)')
        .ringLat(d => d[0]).ringLng(d => d[1]).ringColor(() => t => JXC.rgba(GOLD, Math.max(0, 1 - t))).ringMaxRadius(5).ringPropagationSpeed(2.2).ringRepeatPeriod(reduce ? 0 : 1300);
      const mat = g.globeMaterial(); mat.color.set(C.bg_0 || '#0D0D0F'); mat.emissive.set('#16181a'); mat.emissiveIntensity = 0.6; mat.shininess = 4;
      const ctl = g.controls(); ctl.autoRotate = !!cfg.spin; ctl.autoRotateSpeed = 0.35; ctl.enableDamping = true; ctl.minDistance = 140; ctl.maxDistance = 520;
      g.pointOfView({ lat: 22, lng: 60, altitude: 2.1 }, 0);
      g.polygonsData(feats());

      function capColor(f) {
        const v = f.iso ? values[f.iso] : null;
        if (cfg.map === 'off' || !isNum(v) || v <= 0) return LAND;
        return JXC.ramp(hue, (binOf(v, bins) + 1.3) / (bins.length + 0.3));
      }
      const tot = (iso, flow) => { const t = ((T.totals[JXC.state.commodity] || {})[JXC.state.year] || {})[flow]; const r = t && t.top.find(x => x[0] === iso); return r ? r[1] : null; };
      function tipLine(iso) {
        if (!iso) return '';
        if (cfg.map === 'supply') { const r = kpRows().find(x => x.iso === iso); return r ? `<br><span>Natural output</span> ${fmt.compact(r.value)} ct` : '<br><span>No reported natural output</span>'; }
        const x = tot(iso, 'X'), m = tot(iso, 'M');
        return (isNum(x) ? `<br><span>Exports</span> ${fmt.usd(x)}` : '') + (isNum(m) ? `<br><span>Imports</span> ${fmt.usd(m)}` : '') + (!isNum(x) && !isNum(m) ? '<br><span>No reported trade in this product</span>' : '');
      }
      function pointTip(d) {
        if (d.type === 'co') return `<div class="gt"><b>${esc(d.name)}</b><br><span>Market value</span> ${fmt.usd(d.mcap)}${d.list.length > 1 ? '<br><span>' + esc(d.list.slice(0, 4).map(e => e.n).join(', ')) + (d.list.length > 4 ? ' and more' : '') + '</span>' : ''}</div>`;
        const lines = d.recs.filter(r => isNum(r.value)).slice(0, 3).map(r => `<br><span>${esc(r.metric.length > 58 ? r.metric.slice(0, 56) + '…' : r.metric)}</span> ${esc(JXC.recValue(r))}`).join('');
        return `<div class="gt"><b>${esc(d.name || 'Site')}</b><br><span>${esc(KIND[d.kind][0])}, ${esc(JXC.cname(d.iso))}</span>${lines}</div>`;
      }
      function pointClick(d) {
        if (d.type === 'co' && d.list.length === 1) { JXC.go({ sym: d.list[0].s }); return; }
        pinned = d; g.ringsData([d.ll]); fly(d.ll, 1.1); readout();
      }
      function fly(ll, alt) { if (!ll) return; ctl.autoRotate = false; spinBtn.setAttribute('aria-pressed', 'false'); g.pointOfView({ lat: ll[0], lng: ll[1], altitude: alt || 1.6 }, reduce ? 0 : 900); }

      /* ----- controls, legend, read-out ----- */
      const ui = h('div.globe-ui'), legend = h('div.globe-legend'), read = h('div.globe-read');
      const toggle = (label, on, fn, title) => { const b = h('button', { type: 'button', 'aria-pressed': String(!!on), title: title || '', onclick: () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); fn(v); } }, h('i'), label); return b; };
      const mapSel = JXC.select([['trade', 'Colour: trade value'], ['supply', 'Colour: natural diamond output'], ['off', 'Colour: off']], cfg.map, v => { cfg.map = v; save(); refresh(); }, 'What the country colours show');
      const ptSel = JXC.select([['none', 'Points: none'], ['co', 'Points: listed companies'], ['supply', 'Points: mines, growers, clusters']], cfg.points, v => { cfg.points = v; pinned = null; save(); refresh(); }, 'Which points to show');
      const nSel = JXC.select([[12, '12 corridors'], [30, '30 corridors'], [60, '60 corridors']], cfg.n, v => { cfg.n = +v; save(); refresh(); }, 'How many trade corridors to draw');
      const flowBtn = toggle('Trade corridors', cfg.flows, v => { cfg.flows = v; save(); refresh(); }, 'Show or hide the arcs between countries');
      const spinBtn = toggle('Spin', cfg.spin, v => { cfg.spin = v; ctl.autoRotate = v; save(); }, 'Turn the slow rotation on or off');
      const homeBtn = h('button', { type: 'button', title: 'Back to the whole world', 'aria-label': 'Back to the whole world', onclick: () => { pinned = null; g.ringsData(JXC.state.country && JXC.cpos(JXC.state.country) ? [JXC.cpos(JXC.state.country)] : []); g.pointOfView({ lat: 22, lng: 60, altitude: 2.1 }, reduce ? 0 : 800); readout(); } }, 'Whole world');
            ui.append(h('div.layers', mapSel, ptSel), h('div.layers', flowBtn, nSel, spinBtn, homeBtn));
      wrap.append(ui, legend, read);
      ctl.addEventListener('start', () => { if (ctl.autoRotate) { ctl.autoRotate = false; spinBtn.setAttribute('aria-pressed', 'false'); } });

      function drawLegend(arcCount) {
        clear(legend);
        const s = JXC.state, com = JXC.com(s.commodity);
        if (cfg.map !== 'off' && bins.length) {
          legend.append(h('div', h('b', cfg.map === 'supply' ? 'Natural rough output, carats' : `${s.flow === 'X' ? 'Exports' : 'Imports'}: ${com ? JXC.lc(com.short) : ''}, ${s.year}`)));
          const row = h('div.legend-row', { style: { marginTop: '4px', gap: '8px' } });
          bins.forEach((b, i) => row.append(h('span', h('i', { style: { background: JXC.ramp(hue, (i + 1.3) / (bins.length + 0.3)) } }), '≥ ' + (cfg.map === 'supply' ? fmt.compact(b) : fmt.usd(b)))));
          row.append(h('span', h('i', { style: { background: LAND, border: '1px solid ' + C.line_2 } }), 'none reported'));
          legend.append(row);
        }
        if (cfg.flows && arcCount) legend.append(h('div', { style: { marginTop: '5px' } }, `Arcs: the ${arcCount} largest corridors${s.country ? ' touching ' + JXC.cname(s.country) : ''}. Thicker means more value; the bright end is the buyer.`));
        else if (cfg.flows) legend.append(h('div', { style: { marginTop: '5px' } }, 'Country-to-country detail is collected for diamonds and fine jewellery only.'));
        if (cfg.points === 'co') legend.append(h('div.legend-row', { style: { marginTop: '5px' } }, h('span', h('i', { style: { background: GOLD } }), 'Listed company head office; taller means larger market value')));
        if (cfg.points === 'supply') legend.append(h('div.legend-row', { style: { marginTop: '5px' } }, Object.values(KIND).map(([n, c]) => h('span', h('i', { style: { background: c } }), n))));
        legend.append(h('div.muted', { style: { marginTop: '5px' } }, cfg.map === 'supply' ? 'Source: Kimberley Process annual statistics.' : 'Source: UN Comtrade customs statistics.'));
      }
      function readout() {
        clear(read);
        if (pinned) {
          read.append(h('h4', pinned.name || 'Site'));
          if (pinned.type === 'co') pinned.list.slice(0, 8).forEach(e => read.append(h('div.rk.click', { style: { padding: '3px 0' }, onclick: () => JXC.go({ sym: e.s }) }, h('span.rk-name', { style: { width: 'auto', flex: 1, maxWidth: 'none' } }, e.n), h('span.rk-v.num', fmt.usd(e.mcapUsd)))));
          else { read.append(h('div.muted', KIND[pinned.kind][0] + ', ' + JXC.cname(pinned.iso))); pinned.recs.slice(0, 6).forEach(r => read.append(h('div', { style: { marginTop: '6px' } }, h('div.note', r.metric), h('div', h('b', JXC.recValue(r)), h('span.muted', '  ' + (r.period || '')), ' ', JXC.kindTag(r.kind)), r.url ? h('div', JXC.srcLink(r.src || 'source', r.url)) : null))); }
          return;
        }
        const iso = hoverIso || JXC.state.country, s = JXC.state, com = JXC.com(s.commodity);
        if (!iso) {
          const t = ((T.totals[s.commodity] || {})[s.year] || {})[s.flow];
          read.append(h('h4', 'World'));
          if (cfg.map === 'supply') { const w = JXC.research.find(r => /^World rough diamond production volume/i.test(r.metric)); if (w) read.append(h('div.lead', JXC.recValue(w), h('small', 'natural rough, ' + w.period))); }
          else if (t) read.append(h('div.lead', fmt.usd(t.w), h('small', `${s.flow === 'X' ? 'exports' : 'imports'} reported by ${t.n} countries`)), h('div.muted', (com ? com.label : '') + ', ' + s.year));
          read.append(h('div.muted', { style: { marginTop: '6px' } }, 'Drag to turn, scroll to zoom, click a country to select it.'));
          return;
        }
        const c = JXC.country(iso);
        read.append(h('h4', c ? c.n : iso));
        if (cfg.map === 'supply') {
          const r = kpRows().find(x => x.iso === iso);
          if (r) { const x = r.extra || {}; read.append(h('dl.kv', h('dt', 'Natural output ' + r.period), h('dd', fmt.compact(r.value) + ' ct'), isNum(x.value_usd) ? [h('dt', 'Value at the mine'), h('dd', fmt.usd(x.value_usd))] : null, isNum(x.usd_per_carat) ? [h('dt', 'Average per carat'), h('dd', '$' + fmt.n(x.usd_per_carat, 0))] : null, isNum(x.prior_volume_carats) && x.prior_volume_carats ? [h('dt', 'Change on ' + (x.prior_period || 'prior year')), h('dd', JXC.delta((r.value / x.prior_volume_carats - 1) * 100))] : null)); }
          else read.append(h('div.muted', 'No natural diamond output reported to the Kimberley Process.'));
        } else {
          const x = tot(iso, 'X'), m = tot(iso, 'M');
          read.append(h('dl.kv', h('dt', 'Exports'), h('dd', fmt.usd(x)), h('dt', 'Imports'), h('dd', fmt.usd(m)), isNum(x) && isNum(m) ? [h('dt', 'Balance'), h('dd', fmt.usd(x - m))] : null));
          const p = (((T.partners[s.commodity] || {})[s.year] || {})[iso] || {})[s.flow];
          if (p && p.top.length) { read.append(h('div.h2', s.flow === 'X' ? 'Sells most to' : 'Buys most from')); p.top.slice(0, 4).forEach(r => read.append(h('div.rk', { style: { padding: '2px 0', border: 0 } }, h('span.rk-name', { style: { width: 'auto', flex: 1, maxWidth: 'none' } }, JXC.cname(r[0])), h('span.rk-v.num', fmt.usd(r[1]))))); }
          read.append(h('div.muted', { style: { marginTop: '4px' } }, (com ? com.short : '') + ', ' + s.year));
        }
        if (iso === JXC.state.country) read.append(h('button.btn.sm', { type: 'button', style: { marginTop: '8px' }, onclick: () => JXC.grid.show('country', 'trade') }, 'Open country profile'));
      }

      function refresh() {
        const s = JXC.state, com = JXC.com(s.commodity);
        hue = cfg.map === 'supply' ? C.s2 : JXC.famColor(com ? com.fam : 'lgd');
        values = {};
        if (cfg.map === 'supply') for (const r of kpRows()) values[r.iso] = r.value;
        else if (cfg.map === 'trade') { const t = ((T.totals[s.commodity] || {})[s.year] || {})[s.flow]; if (t) for (const r of t.top) values[r[0]] = r[1]; }
        bins = makeBins(values);
        g.polygonCapColor(f => capColor(f)).polygonStrokeColor(g.polygonStrokeColor()).polygonAltitude(g.polygonAltitude());
        let list = [];
        if (cfg.flows) {
          const all = ((T.flows[s.commodity] || {})[s.year]) || [];
          list = (s.country ? all.filter(f => f[0] === s.country || f[1] === s.country) : all).slice().sort((a, b) => b[2] - a[2]).slice(0, cfg.n);
          const max = Math.max(1, ...list.map(f => f[2]));
          list = list.map(f => { const a = JXC.cpos(f[0]), b = JXC.cpos(f[1]); return a && b ? { from: f[0], to: f[1], v: f[2], ct: f[3], mir: f[4], a, b, w: Math.sqrt(f[2] / max) } : null; }).filter(Boolean);
        }
        const arcHue = JXC.famColor(com ? com.fam : 'lgd');
        g.arcColor(() => [JXC.rgba(arcHue, 0.12), JXC.rgba(JXC.mix(arcHue, '#ffffff', 0.25), 0.95)]).arcsData(list);
        const size = {}; list.forEach(a => { size[a.from] = (size[a.from] || 0) + a.v; size[a.to] = (size[a.to] || 0) + a.v; });
        g.labelsData(Object.entries(size).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([iso]) => ({ ll: JXC.cpos(iso), name: JXC.cname(iso) })).filter(d => d.ll));
        let pts = [];
        if (cfg.points === 'co') { pts = companyPoints(); const mx = Math.max(1, ...pts.map(p => p.mcap)); pts.forEach(p => { p.alt = 0.012 + 0.3 * Math.sqrt(p.mcap / mx); }); }
        else if (cfg.points === 'supply') pts = supplyPoints();
        g.pointsData(pts);
        const sel = s.focus && s.focus.ll ? s.focus.ll : (s.country ? JXC.cpos(s.country) : null);
        g.ringsData(pinned ? [pinned.ll] : sel ? [sel] : []);
        drawLegend(list.length); readout();
        ctx.sub(cfg.map === 'supply' ? 'natural diamond output and sites' : `${com ? com.short : ''} · ${s.flow === 'X' ? 'exports' : 'imports'} · ${s.year}`);
      }
      refresh();
      ctx.on((s, keys) => {
        if (keys.includes('focus') && s.focus && s.focus.ll) { if (cfg.points !== 'supply' && s.focus.supply) { cfg.points = 'supply'; ptSel.value = 'supply'; } pinned = null; refresh(); fly(s.focus.ll, 0.9); return; }
        if (keys.some(k => ['commodity', 'flow', 'year', 'country'].includes(k))) { if (keys.includes('country')) pinned = null; refresh(); if (keys.includes('country') && s.country) fly(JXC.cpos(s.country), 1.7); }
      });

      const fit = () => { const w = holder.clientWidth, ht = holder.clientHeight; if (w > 10 && ht > 10) { g.width(w).height(ht); g.resumeAnimation(); } else g.pauseAnimation(); };
      const ro = new ResizeObserver(JXC.debounce(fit, 50)); ro.observe(holder); fit();
      const vis = () => { if (document.hidden) g.pauseAnimation(); else fit(); };
      document.addEventListener('visibilitychange', vis);
      ctx.foot('Outlines: Natural Earth. Hong Kong, Singapore and other small territories appear as labelled points.');
      return {
        resize: fit,
        destroy() { ro.disconnect(); document.removeEventListener('visibilitychange', vis); try { g.pauseAnimation(); const r = g.renderer(); g._destructor && g._destructor(); r.dispose(); r.forceContextLoss && r.forceContextLoss(); } catch (e) { /* ignore */ } },
        table() {
          if (cfg.map === 'supply') return { cols: [{ t: 'Country', l: 1 }, { t: 'Carats', f: v => fmt.compact(v) }, { t: 'Value', f: v => fmt.usd(v) }, { t: 'US$ a carat', f: v => fmt.n(v, 0) }], sort: 1, rows: kpRows().map(r => Object.assign([JXC.cname(r.iso), r.value, (r.extra || {}).value_usd, (r.extra || {}).usd_per_carat], { onclick: () => JXC.set({ country: r.iso }) })) };
          const s = JXC.state, t = (T.totals[s.commodity] || {})[s.year] || {}, m = {};
          for (const f of ['X', 'M']) for (const r of ((t[f] || {}).top || [])) (m[r[0]] = m[r[0]] || {})[f] = r[1];
          return { cols: [{ t: 'Country', l: 1 }, { t: 'Exports', f: v => fmt.usd(v) }, { t: 'Imports', f: v => fmt.usd(v) }], sort: s.flow === 'X' ? 1 : 2, rows: Object.entries(m).map(([iso, v]) => Object.assign([JXC.cname(iso), v.X, v.M], { onclick: () => JXC.set({ country: iso }) })) };
        },
      };
    },
  });
})();
