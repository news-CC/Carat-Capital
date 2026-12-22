/* Data > Editions and storage, and Data > Weekly questions.
   Editions: which past days can be reopened exactly, the gaps, how much is stored, and where saved work and its backup are.
   Weekly questions: the fifteen questions from the outside review, each mapped to the screen that answers it, the source,
   the action to take there, what the terminal can say today and exactly what is still missing. */
(function () {
  'use strict';
  const { h, clear, fmt } = JXC;
  const D = JXC.data || {}, E = D.editions || {};
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '')); return m ? +m[3] + ' ' + MON[+m[2] - 1] + ' ' + m[1] : '–'; };
  const kb = b => b == null ? '–' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB';

  JXC.define({ id: 'edStore', code: 'EDS', title: 'Editions you can reopen, and where your work is kept', keys: 'editions retention archive storage backup known on days gaps', w: 12, h: 8, minW: 6, minH: 4,
    render(ctx) {
      const box = h('div.scroll.dp-txt'); ctx.body.append(box);
      const st = E.storage || {}, days = (E.days || []).map(d => d.day).sort(), now = new Date().toISOString().slice(0, 10);
      const gaps = []; if (days.length) { let d = days[0]; while (d < now) { if (!days.includes(d) && d !== now) gaps.push(d); const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 1); d = t.toISOString().slice(0, 10); } }
      box.append(h('p', h('b', days.length ? 'Complete past days: ' + days.map(day).join(', ') : 'No complete past day is saved yet: every publication so far is from today.'), days.length ? ' Days in that span with no saved edition: ' + (gaps.length ? gaps.map(day).join(', ') : 'none') + '.' : ''),
        h('p', 'Current edition ' + ((E.current || {}).id || '–') + '. ' + (st.policy || '') + ' Shared copies in the page: ' + (st.sharedFiles || 0) + ' files, ' + kb(st.sharedBytes) + '. Store of record: ' + kb(st.dbBytes) + (st.archiveFirst ? ', publications since ' + day(st.archiveFirst) : '') + '.'),
        h('p.muted', 'A date with no saved edition is never shown as complete: Known on then withholds every file it cannot reproduce and says why. Older days can be rebuilt into a folder with "node collector/restore-edition.mjs <id> <empty folder>" while the store of record keeps them (120 days).'));
      const db = JXC.docs ? JXC.docs.all() : [], bk = (() => { try { return (JSON.parse(localStorage.getItem('jxc.docs.v1') || '{}') || {}).backupAt || null; } catch (e) { return null; } })();
      box.append(h('h4', 'Your saved work'), h('p', db.length + ' saved reports and comparisons, ' + db.reduce((t, d) => t + d.versions.length, 0) + ' versions, about ' + kb(JXC.docs ? JXC.docs.bytes() : null) + ', in this browser’s local storage for ' + (location.host || 'the local file') + '. Each version keeps its own full copy of the page and its figures, so it reopens after the editions above expire. Last backup: ' + (bk ? day(bk) : 'never') + '. Back up and restore in Workspace › Library.'));
      ctx.sub(days.length + ' past days · ' + db.length + ' saved'); return {};
    } });

  // The fifteen weekly questions (outside review, section 03), mapped to routes, sources, actions and limits.
  const Q = [
    ['What did De Beers report for rough sales and realised price last quarter?', 'dprices', 'De Beers production and sales reports', 'Inspect a quarter in "Producer prices"', 'Answered: sales value, carats, realised price per carat and both index versions, by quarter.', 'Nothing material.'],
    ['Is De Beers regaining pricing power across comparable goods?', 'dprices', 'De Beers reports; RAPI', 'Compare "Original against restated index" with realised price and mix', 'Partly: like-for-like index, realised price and the volume and price-and-mix split are side by side.', 'Discounts at Sights and a second producer measure are not public.'],
    ['Which natural polished sizes are weakening at wholesale?', 'dprices', 'Rapaport RAPI', 'Pick a size; read 3- and 12-month compounded changes', 'Answered for asking prices by size, with missing months shown.', 'Executed prices and matched stock are not public.'],
    ['What does a comparable 1 ct certified lab-grown round cost this week?', 'ledger', 'Your own quotes; Edahn Golan index', 'Record quotes in My stones and quotes; "Check a quote"', 'Answered from your own quotes on the same reference and terms; the public index is a basket, not a stone price.', 'No public weekly price for a specified stone.'],
    ['Is India building unsold rough or polished inventory?', 'corridor', 'UN Comtrade; GJEPC', 'Read "The question for suppliers"; prepare a Supplier brief', 'Partly: the volume growth gap and its prior windows, with what customs cannot show.', 'Opening stocks, yields, domestic sales and returns are not published.'],
    ['What share of US natural polished import dollars was over half a carat?', 'trade', 'US Census Bureau', 'Compare › US imports by stone size', 'Answered: by month, from the two tariff lines.', 'Nothing material.'],
    ['Are US bridal units and average tickets improving at comparable stores?', 'natlab', 'Company reports; surveys', 'Use the revenue bridge with a comparable-store extract', 'Partly: the bridge works on any comparable cohort you load; public sources give spending and surveys only.', 'Repeat-store bridal units and realised tickets are not public.'],
    ['Are shoppers switching to lab-grown within the same budget and size?', 'natlab', 'US Census; GJEPC; The Knot', 'Read matched shares on one denominator', 'Partly: shares of import and export value on one basis; survey shares kept apart.', 'Matched transactions by size and budget; a share of value cannot show switching.'],
    ['Which holdings have the most earnings at risk from lab-grown deflation?', 'issuer', 'Company documents', 'Documented exposure; Companies with documented exposure', 'Partly: what each of eleven companies discloses, with disclosure, interpretation and the unknown apart.', 'Sales weights, stock age and margin by type are not disclosed; no sensitivity is estimated.'],
    ['Which countries gained India’s polished exports and do partners agree?', 'corridor', 'UN Comtrade', 'Where the polished goods went: reporter against partner', 'Answered for the latest year, with the partner’s own report beside it.', 'The newest months lag by country.'],
    ['Did routes change around sanctions and how much came from Russia?', 'flowRoutes', 'UN Comtrade; policy events', 'Routes and customs records around dated events', 'Partly: timing comparisons around sourced events.', 'Russia’s own series stops in 2021; customs cannot trace origin at stone level.'],
    ['Which tracked shares moved most over the selected period in local currency?', 'markets', 'Yahoo Finance quotes', 'Share prices: choose the period', 'Answered, with dates and currency shown.', 'Nothing material.'],
    ['Which retailer is cheap after adjusting for margins, leases and stock quality?', 'issuer', 'SEC filings; annual reports; Yahoo', 'Peers with basis and membership chosen separately', 'Partly: reported and vendor margins on fixed peer sets, inventory days and cash conversion.', 'Lease-adjusted figures on one policy are not compiled.'],
    ['Which borrower breaches a covenant under a specified markdown shock?', 'issuer', 'Credit agreements (not on file)', 'Covenant check: enter the terms you hold', 'Not answered from public data: the check runs only on terms you enter, and says so.', 'Covenant definitions, test dates and headroom are in private credit agreements.'],
    ['What changed since my last committee note that invalidates my thesis?', 'library', 'Your saved notes', 'Open the note as Latest: Since this decision; record a review', 'Answered for notes saved in this terminal: changes by cause, linked rules, and your review history.', 'Notes written outside the terminal cannot be compared.'],
  ];
  JXC.define({ id: 'wkQ', code: 'WKQ', title: 'Fifteen weekly questions: where each is answered', keys: 'weekly questions review routes answers limits', w: 12, h: 11, minW: 6, minH: 5,
    render(ctx) {
      const box = h('div.scroll'); ctx.body.append(box); let tab = null;
      const names = Object.fromEntries(JXC.workspaces.map(w => [w.id, w.name]));
      box.append(h('table.t.wk-t', h('thead', h('tr', ['#', 'Question', 'Where', 'Source', 'What to do there', 'What it can say', 'Still missing'].map((c, i) => h(i ? 'th.l' : 'th', c)))),
        h('tbody', Q.map((q, i) => h('tr', h('td.num', String(i + 1)), h('td.l.w', q[0]), h('td.l', names[q[1]] ? h('button.linkbtn', { type: 'button', onclick: () => JXC.grid.open(q[1]) }, names[q[1]]) : q[1]), h('td.l.w', q[2]), h('td.l.w', q[3]), h('td.l.w', q[4]), h('td.l.w.muted', q[5]))))));
      tab = { cols: ['#', 'Question', 'Screen', 'Source', 'Action', 'Answer today', 'Missing'].map(t => ({ t, l: 1 })), rows: Q.map((q, i) => [i + 1, q[0], names[q[1]] || q[1], q[2], q[3], q[4], q[5]]) };
      const ans = Q.filter(q => /^Answered/.test(q[4])).length, part = Q.filter(q => /^Partly/.test(q[4])).length;
      ctx.sub(ans + ' answered · ' + part + ' partly · ' + (Q.length - ans - part) + ' not from public data');
      return { table: () => tab };
    } });

  // Sources and rights: every publisher the page cites, what its terms allow, the evidence read, and the owner's decisions.
  JXC.define({ id: 'rtReg', code: 'RTS', title: 'Sources and sharing rights', keys: 'rights licence license terms permission share distribute hold own use copyright', w: 12, h: 12, minW: 6, minH: 6,
    render(ctx) {
      const box = h('div.scroll.dp-txt'); ctx.body.append(box);
      const R = JXC.rights, RD = D.rights || {};
      const draw = () => {
        clear(box);
        if (!R) { box.append(h('p.muted', 'The rights register is not loaded.')); return; }
        const reg = R.register(), n = st => reg.filter(x => x.state === st).length;
        const label = x => x.state === 'blocked' ? 'Never leaves (internal use)' : x.cleared ? 'Cleared by you' : x.rule === 'distribute' ? 'May be shared' : x.rule === 'extracts' ? 'Report extracts only' : x.rule === 'view' ? 'Own use only' : 'On hold: rights unknown';
        box.append(h('p', h('b', n('share') + ' publishers may be shared, ' + n('hold') + ' are held from files for others (' + reg.filter(x => x.state === 'hold' && x.rule === 'extracts').length + ' of them allowed as short extracts in a report) and ' + n('blocked') + (n('blocked') === 1 ? ' never leaves' : ' never leave') + ' the terminal. '),
          'Viewing here is always allowed. Files meant for others leave out figures from publishers on hold and say why; an own-use copy keeps them and is marked as not for distribution. Rights are never inferred from a page being public. Terms read on ' + (RD.checked ? day(RD.checked) : '–') + '.'),
          h('p.muted', 'To clear a publisher, record why sharing is permitted (for example a licence, written permission, or the terms page you read). The decision is dated, shown in every export header, and can be withdrawn.'));
        const tbl = h('table.t.rt-tbl', h('colgroup', h('col', { style: { width: '28%' } }), h('col', { style: { width: '13%' } }), h('col', { style: { width: '7%' } }), h('col', { style: { width: '40%' } }), h('col', { style: { width: '12%' } })), h('thead', h('tr', h('th.l', 'Publisher'), h('th.l', 'State'), h('th', 'Figures'), h('th.l', 'Basis'), h('th.l', ''))), h('tbody'));
        for (const x of reg) {
          const basis = x.cleared ? 'Your decision on ' + day(x.cleared.at) + ': ' + x.cleared.note : x.rule === 'restricted' ? x.why : x.terms_url ? [h('a', { href: x.terms_url, target: '_blank', rel: 'noopener' }, 'Terms read ' + (x.checked ? day(x.checked) : '')), x.evidence ? h('span.muted', ': “' + x.evidence + '”') : null, x.conditions ? h('div.muted', 'Conditions: ' + x.conditions) : null] : 'No terms on file for ' + (x.host || x.publisher) + '.';
          const act = x.rule === 'restricted' ? null : x.cleared ? h('button.btn.sm', { type: 'button', onclick: () => { R.unclear(x.key); draw(); } }, 'Withdraw') : x.state === 'hold' ? h('button.btn.sm', { type: 'button', onclick: () => {
            const inp = h('textarea.th-in', { rows: 3, placeholder: x.rule === 'view' ? 'The licence or written permission you hold' : 'Why sharing is permitted: licence, permission, or the terms you read' });
            JXC.docs.dialog('Clear ' + (x.publisher || x.host) + ' for sharing', h('div', h('p', x.rule === 'view' ? 'The terms on file limit this publisher to personal or internal use. Clear it only if you hold a licence or permission that covers sharing.' : 'No terms permitting redistribution are on file for this publisher.'), inp),
              [['Record decision', () => { if (!R.clear(x.key, inp.value)) { JXC.toast('Write the reason first.'); return false; } draw(); }, true], ['Cancel', () => {}]]); } }, 'Record a decision') : null;
          tbl.querySelector('tbody').append(h('tr', h('td.l', x.terms_url || !x.host ? (x.publisher || x.host) : x.host, x.host && (x.terms_url ? x.publisher !== x.host : true) && x.publisher && x.publisher !== x.host ? h('div.muted', x.terms_url ? x.host : 'e.g. ' + String(x.publisher).slice(0, 90) + (String(x.publisher).length > 90 ? '…' : '')) : null), h('td.l', label(x)), h('td.num', String(x.n)), h('td.l', basis), h('td.l', act)));
        }
        box.append(tbl);
        ctx.sub(n('share') + ' may be shared · ' + n('hold') + ' on hold');
      };
      draw(); return {};
    } });

  JXC.extraScreens.push({ id: 'editionsData', tab: 'Editions and storage', name: 'Editions and storage', section: 'src', desc: 'Which past days reopen exactly, the gaps, storage, and where your saved work and its backup are.', bands: [[8, ['edStore', 12]]], opts: { filters: [] } });
  JXC.extraScreens.push({ id: 'rights', tab: 'Sources and rights', name: 'Sources and sharing rights', section: 'src', desc: 'Every publisher the terminal cites, what its terms allow, the evidence read and your recorded decisions. Held sources stay out of files for others.', bands: [[12, ['rtReg', 12]]], opts: { filters: [] } });
  JXC.extraScreens.push({ id: 'weekly', tab: 'Weekly questions', name: 'Fifteen weekly questions', section: 'src', desc: 'Each question from the outside review, the screen that answers it, the action, the answer available today and what is still missing.', bands: [[11, ['wkQ', 12]]], opts: { filters: [] } });
})();
