// Global markets: the world outside AI next to the AI basket. EVERY number on this tab is read from latest.json (Yahoo closes, FRED, the job's
// valuation block). Nothing here is typed by hand and nothing is an example: a block with no data behind it is not drawn.
// Wrapped in a function so its helper names cannot clash with the page's own.
var globalSection = (function () {
  var WIN = [['y', 'Last session'], ['w', '7 days'], ['m', '30 days'], ['q', 'QTD'], ['ytd', 'YTD'], ['y1', '1 year']];
  var CATS = { mk: 'Markets', st: 'Styles', sc: 'Sectors', hv: 'Gold and metals', bd: 'Bonds', ca: 'Cash', ai: 'AI basket' };
  var STYLE_IDS = { VHYL: 1, TDIV: 1, EUDV: 1, EMDV: 1, SCHD: 1, VTV: 1, WVAL: 1, EVAL: 1 };
  var SKIP = { WLD: 1, GLDE: 1, EURUSD: 1 };            // duplicates of another row, or a currency pair
  var SEC_GROUPS = [['Technology and communication', ['XLK', 'IGV', 'XLC']], ['Cyclicals', ['XLY', 'XLI', 'XLB', 'XLE', 'PAVE']],
    ['Financials', ['XLF', 'KBE', 'KRE', 'KIE', 'EUBK', 'BIZD']], ['Defensives and real assets', ['XLP', 'XLV', 'XLU', 'XLRE', 'EUUT']]];

  function sg(x, d) { d = d == null ? 1 : d; return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(d); }
  function pc(x, d) { return x == null ? '–' : sg(x, d) + '%'; }
  function gmTint(x, mx) {
    if (x == null) return '';
    var a = Math.min(1, Math.abs(x) / mx), p = Math.round(10 + a * (isDark() ? 58 : 62));
    return 'background:color-mix(in srgb,var(--' + (x >= 0 ? 'cool' : 'alarm') + ') ' + p + '%,var(--paper));color:var(--ink)';
  }
  var cv = function (id) { return (LIVE.assets || []).filter(function (a) { return a.id === id; })[0] || null; };
  // change of one asset over a window the job computes; the 'since the sell-off' and custom windows are not asked for here
  function chv(x, k) { return x && x.ch && x.ch[k] != null && k !== 'so' && k !== 'cu' ? x.ch[k] : null; }
  function aiAvg(k) {
    var v = (LIVE.companies || []).map(function (c) { return c.ch && c.ch[k]; }).filter(function (x) { return x != null && isFinite(x); });
    return v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null;
  }
  function catOf(a) {
    if (a.grp === 'equity') return 'mk'; if (STYLE_IDS[a.id]) return 'st'; if (a.grp === 'dividend') return 'st'; if (a.grp === 'sector') return 'sc';
    if (a.grp === 'other') return 'hv'; if (a.grp === 'bond') return 'bd'; if (a.grp === 'cash') return 'ca'; return null;
  }
  function weekMap(a) { var m = {}; (a && a.weekly || []).forEach(function (p) { m[p[0]] = p[1]; }); return m; }
  function ratioSeries(num, den) {
    var A = cv(num), B = cv(den); if (!A || !B) return null;
    var mb = weekMap(B), dts = [], v = [];
    A.weekly.forEach(function (p) { if (mb[p[0]]) { dts.push(p[0]); v.push(p[1] / mb[p[0]]); } });
    if (v.length < 20) return null;
    return { dates: dts, data: v.map(function (x) { return +(x / v[0] * 100).toFixed(2); }) };
  }

  // ---- chart options (functions, so the colours follow light and dark mode every time the page is redrawn)
  function lineSet(x, ser, o) {
    o = o || {}; var k = tok();
    return function () {
      var op = ecBase(tok());
      op.grid = { left: 44, right: o.right || 16, top: 12, bottom: 28 };
      op.xAxis = xCat(k, x, o.ticks, false);
      op.xAxis.axisLabel.formatter = o.xf || function (v) { return new Date(v).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }); };
      op.yAxis = o.y || yVal(k, {});
      op.series = ser.map(function (s) { return Object.assign({ type: 'line', name: s.name, data: s.data, showSymbol: false, lineStyle: { width: s.w || 2, color: s.c }, itemStyle: { color: s.c } }, s.x || {}); });
      if (o.ref != null) op.series[0].markLine = { silent: true, symbol: 'none', animation: false, label: { show: false }, lineStyle: { color: k.ink3, type: 'dashed', width: 1 }, data: [{ yAxis: o.ref }] };
      return op;
    };
  }
  function barSet(rows, colOf, fmt, left) {
    return function () {
      var k = tok(), op = ecBase(k);
      op.tooltip.axisPointer = { type: 'shadow', label: { show: false } };
      op.grid = { left: left || 210, right: 60, top: 8, bottom: 24 };
      op.xAxis = { type: 'value', axisLabel: { formatter: fmt.axis, color: k.ink3, fontSize: 12, fontFamily: FONT }, splitLine: { lineStyle: { color: k.grid } } };
      op.yAxis = { type: 'category', data: rows.map(function (r) { return r[0]; }), axisLabel: { color: k.ink, fontSize: 12.5, fontFamily: FONT }, axisTick: { show: false }, axisLine: { lineStyle: { color: k.rule } } };
      op.series = [{ type: 'bar', barWidth: 13, name: 'Value', data: rows.map(function (r) { return { value: r[1], itemStyle: { color: colOf(r), borderRadius: 3 } }; }),
        label: { show: true, position: 'right', formatter: function (p) { return fmt.label(p.value); }, color: k.ink2, fontSize: 11.5, fontFamily: FONT } }];
      op.tooltip.formatter = function (ps) { return tipHtml(ps[0].name, [{ c: ps[0].color, n: 'Value', v: fmt.label(ps[0].value) }]); };
      return op;
    };
  }

  // ---- heat table, in the page's own table markup. rows: {grp} or [label, [values for the six windows], [extra cells]]
  function heat(rows, mx, extraHead) {
    var n = WIN.length + 1 + (extraHead ? extraHead.length : 0);
    var h = '<div class="tw"><table class="heat gheat"><thead><tr><th class="l"></th>' + WIN.map(function (w) { return '<th>' + w[1] + '</th>'; }).join('') + (extraHead || []).map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      if (r.grp) { h += '<tr class="grp"><th class="l" colspan="' + n + '">' + r.grp + '</th></tr>'; return; }
      h += '<tr><th class="l">' + r[0] + '</th>' + r[1].map(function (v) { return '<td style="' + gmTint(v, mx) + '">' + pc(v) + '</td>'; }).join('') + (r[2] || []).map(function (v) { return '<td class="x">' + v + '</td>'; }).join('') + '</tr>';
    });
    return h + '</tbody></table></div>';
  }
  function winVals(a) { return WIN.map(function (w) { return chv(a, w[0]); }); }
  function vs200(a) { return a && a.ma200 != null ? '<span class="' + (a.ma200 >= 0 ? 'pos' : 'neg') + '">' + pc(a.ma200, 1) + '</span>' : '–'; }
  function fromHigh(a) { return a && a.dd != null ? pc(a.dd, 1) : '–'; }
  function card(inner) { return '<div class="gcard">' + inner + '</div>'; }
  function kpi(dt, dd, sm, vals) { return '<div class="kpi"><dt>' + dt + '</dt><dd>' + dd + '</dd><small>' + sm + '</small>' + spark(vals) + '</div>'; }
  function tail(a, n) { var s = a && a.daily && a.daily.length > 20 ? a.daily : (a && a.weekly) || []; return s.slice(-(n || 60)).map(function (p) { return p[1]; }); }
  // a short line the data itself supports, shown under a chart. Rule-based, never a model's opinion.
  function rd(txt) { return '<p class="qx-f">' + txt + '</p>'; }

  // ---- the section
  return function (S) {
    if (!LIVE) return '<section class="sec wrap gm" id="global">' + secHead(S, 'global', 'Global markets', tag('sample', 'No live data'), { noToggle: true }) +
      '<p class="gm-ban">The live data file did not load, so this tab shows nothing rather than numbers that are not real. Use Refresh data.</p></section>';
    var G = S.gm || {}, f = G.lb || 'all', K = lkey(S), ky = tok(), fb = K === 'so' || K === 'cu';
    if (fb) K = 'q';
    var PW = fb ? { per: 'quarter to date', lab: 'quarter to date' } : perWords(S), RNG = fb ? 'Quarter to date (this tab has no custom or since-sell-off window)' : lRange(S);
    var GC = { mk: '#2f6fb0', st: '#17907c', sc: '#7b6fb5', hv: '#b8962e', bd: '#8e9aa8', ca: '#6fb3d1', ai: ky.c1 };
    var h = '<section class="sec wrap gm" id="global">' + secHead(S, 'global', 'Global markets', tag('live', 'Live, closes to ' + ldate(pxDate())), { rng: RNG, noToggle: true }) + '<div class="stack">';

    // ---- the ranking: every asset with a real change over the chosen period
    var rows = [];
    (LIVE.assets || []).forEach(function (a) {
      var c = catOf(a), v = chv(a, K); if (!c || SKIP[a.id] || v == null) return;
      rows.push([a.name + (a.ccy === 'EUR' ? ' (€)' : ''), v, c, a.id]);
    });
    var ai = aiAvg(K); if (ai != null) rows.push(['AI basket, ' + LIVE.companies.length + ' stocks', ai, 'ai', 'AI']);
    rows.sort(function (a, b) { return a[1] - b[1]; });
    var best = rows.slice().sort(function (a, b) { return b[1] - a[1]; }), wld = cv('URTH'), spx = cv('SPY');
    var eq = best.filter(function (r) { return r[2] !== 'bd' && r[2] !== 'ca' && r[2] !== 'ai'; });
    var lead = eq.length ? eq[0][0] + ' led ' + PW.per + ' (' + pc(eq[0][1]) + ') and ' + eq[eq.length - 1][0] + ' trailed (' + pc(eq[eq.length - 1][1]) + ')' : 'Global markets';
    var wv = chv(wld, K);
    h += '<div class="stack-s"><h3 class="ft lead">' + esc(lead) + (ai != null && wv != null ? '. AI basket ' + pc(ai) + ', world stocks ' + pc(wv) : '') + '</h3>' +
      '<p class="fs fs-l">Price changes in each fund’s own currency. Every figure comes from the daily file; nothing on this tab is typed by hand.</p>';
    var y10 = LIVE.macro && LIVE.macro.y10, estr = LIVE.macro && LIVE.macro.estr, gld = cv('GLD'), sxx = cv('SXXP');
    h += '<dl class="kpis">' +
      (wld ? kpi('MSCI World', pc(chv(wld, K)), 'URTH, dollars', tail(wld)) : '') +
      (spx ? kpi('S&amp;P 500', pc(chv(spx, K)), 'RSP equal weight ' + pc(chv(cv('RSP'), K)), tail(spx)) : '') +
      (sxx ? kpi('Stoxx 600', pc(chv(sxx, K)), 'euros', tail(sxx)) : '') +
      (gld ? kpi('Gold', pc(chv(gld, K)), 'GLD, dollars', tail(gld)) : '') +
      (ai != null ? kpi('AI basket', pc(ai), 'average of ' + LIVE.companies.length + ' stocks', []) : '') +
      (y10 ? kpi('US 10-year yield', y10.last.toFixed(2) + '%', 'euro cash ' + (estr ? estr.last.toFixed(2) + '%' : '–'), (y10.d || []).slice(-60).map(function (p) { return p[1]; })) : '') + '</dl></div>';

    // ---- six rule-based readings, each from a number in the file
    var rg = [], vix = LIVE.gauges && LIVE.gauges.vix, hy = LIVE.gauges && LIVE.gauges.hy, rsp = cv('RSP');
    if (vix) rg.push(['Fear gauge', 'VIX ' + vix.last.toFixed(1), vix.last >= 30 ? 'stop' : vix.last >= 20 ? 'hold' : 'go', vix.last >= 30 ? 'Stress' : vix.last >= 20 ? 'Elevated' : 'Calm']);
    if (hy) rg.push(['Credit', hy.last.toFixed(2) + '% spread', hy.last >= 5 ? 'stop' : hy.last >= 3.5 ? 'hold' : 'go', 'US high yield over Treasuries']);
    if (rsp && spx && chv(rsp, K) != null && chv(spx, K) != null) { var gap = chv(rsp, K) - chv(spx, K); rg.push(['Breadth', gap >= 0 ? 'Broadening' : 'Narrowing', gap >= 0 ? 'go' : 'hold', 'Equal weight ' + sg(gap) + ' pt against the index']); }
    if (y10 && LIVE.macro.tips10) rg.push(['Rates', y10.last.toFixed(2) + '%', y10.last >= 4.5 ? 'hold' : 'go', 'US 10-year; real yield ' + LIVE.macro.tips10.last.toFixed(2) + '%']);
    if (LIVE.fx && LIVE.fx.eurusd) rg.push(['Euro', LIVE.fx.eurusd.last.toFixed(4), 'go', 'Dollars per euro; ' + sg(LIVE.fx.eurusd.vs200) + '% against its 200-session average']);
    if (ai != null && wv != null) rg.push(['AI against world', sg(ai - wv) + ' pt', ai - wv >= 0 ? 'go' : 'hold', PW.lab]);
    if (rg.length) h += '<div class="regime"><div class="rg-h"><h3 class="ft">The world in six readings</h3>' + tag('live', 'Rule-based') + '</div><div class="rg">' +
      each(rg, function (r) { return '<div class="rg-c"><span class="rg-l">' + r[0] + '</span><span class="lt lt-' + ({ go: 'green', hold: 'amber', stop: 'red' })[r[2]] + '">' + r[1] + '</span><small>' + r[3] + '</small></div>'; }) + '</div></div>';

    // ---- leaderboard with a working filter
    var FL = [['all', 'All'], ['mk', 'Markets'], ['st', 'Styles'], ['sc', 'Sectors'], ['hv', 'Gold and metals'], ['bd', 'Bonds and cash']];
    var shown = rows.filter(function (r) { return f === 'all' || r[2] === 'ai' || r[2] === f || (f === 'bd' && r[2] === 'ca'); });
    var lbPills = '<div class="pills">' + FL.map(function (x) { return btn(function () { C.setState({ gm: Object.assign({}, C.state.gm, { lb: x[0] }) }); }, 'pill', x[1], 'gm-lb-' + x[0], f === x[0]); }).join('') + '</div>';
    var below = rows.filter(function (r) { return ai != null && r[1] < ai && r[2] !== 'ai'; }).length;
    h += card('<div class="fig"><div class="fig-t"><h3 class="ft ft-l">' + (ai != null ? 'The AI basket ' + (ai < 0 ? 'lost ' : 'gained ') + Math.abs(ai).toFixed(1) + '% ' + PW.per + '; ' + below + ' of ' + (rows.length - 1) + ' other assets did worse' : 'Change by asset') + '</h3>' + lbPills + '</div>' +
      '<p class="fs">Change ' + PW.per + ', ' + RNG + '. Markets, styles, sectors, gold, bonds and cash on one scale. The AI basket stays on every filter so you can see where it sits in the world.</p>' +
      mini('gm-lb', Math.max(160, shown.length * 24 + 40), barSet(shown, function (r) { return GC[r[2]]; }, { axis: function (v) { return sg(v, 0) + '%'; }, label: function (v) { return pc(v); } }, 240), null, 'Change over the period, by asset') +
      legend([['Markets', GC.mk, 'q'], ['Styles', GC.st, 'q'], ['Sectors', GC.sc, 'q'], ['Gold and metals', GC.hv, 'q'], ['Bonds', GC.bd, 'q'], ['Cash', GC.ca, 'q'], ['AI basket', GC.ai, 'q']]) + '</div>');

    // ---- regions: every index the regional tabs already read, grouped, six fixed windows
    var RG = [['Americas', null], ['Europe', 'eu'], ['Asia-Pacific', 'apac'], ['China and Hong Kong', 'cn']], rrows = [];
    var us = ['SPY', 'QQQ', 'RSP'].map(cv).filter(Boolean);
    if (us.length) { rrows.push({ grp: 'United States' }); us.forEach(function (a) { rrows.push([esc(a.name), winVals(a), [vs200(a), fromHigh(a)]]); }); }
    RG.slice(1).forEach(function (g) {
      var R = LIVE.regions && LIVE.regions[g[1]]; if (!R) return;
      var ix = (R.items || []).filter(function (x) { return x.grp === 'idx'; }); if (!ix.length) return;
      rrows.push({ grp: g[0] });
      ix.forEach(function (x) { rrows.push([esc(x.name), winVals(x), [vs200(x), fromHigh(x)]]); });
    });
    if (rrows.length > 1) h += card('<div class="fig"><div class="fig-t"><h3 class="ft ft-l">Regions: main stock indexes over six windows, each in its own currency</h3></div>' +
      '<p class="fs">Blue is a gain, red a loss; the stronger the colour, the bigger the move. The last two columns say where each index stands against its 200-session average and against its highest close of the data window. Local currency, not converted.</p>' +
      heat(rrows, 12, ['vs 200-session avg', 'From high']) + '</div>');

    // ---- style ratios, from weekly closes of ETFs already in the file
    var SR = [['Equal weight ÷ S&P 500', 'RSP', 'SPY', ky.c3], ['US value ÷ S&P 500', 'VTV', 'SPY', ky.c2], ['US dividend ÷ S&P 500', 'SCHD', 'SPY', ky.cx], ['Nasdaq 100 ÷ S&P 500', 'QQQ', 'SPY', ky.c1]], ser = [], dts = null;
    SR.forEach(function (s) { var r = ratioSeries(s[1], s[2]); if (r) { if (!dts || r.dates.length > dts.length) dts = r.dates; ser.push({ name: s[0], data: r.data, c: s[3], dates: r.dates }); } });
    if (ser.length) {
      var n0 = Math.min.apply(null, ser.map(function (s) { return s.data.length; }));
      ser.forEach(function (s) { s.data = s.data.slice(s.data.length - n0); }); dts = ser[0].dates.slice(ser[0].dates.length - n0);
      var last = ser.map(function (s) { return s.name.split(' ÷')[0] + ' ' + sg(s.data[s.data.length - 1] - 100, 1) + '%'; }).join(', ');
      h += card('<div class="fig"><div class="fig-t"><h3 class="ft">Where leadership sits: each style against the S&amp;P 500, since ' + ldate(dts[0]) + '</h3></div>' +
        '<p class="fs">Ratio of one fund to the S&amp;P 500, rebased to 100 on the first date. Above 100 means the first one has done better since then. Weekly closes.</p>' +
        mini('gm-styles', 330, lineSet(dts, ser, { ticks: [0, Math.floor(n0 / 4), Math.floor(n0 / 2), Math.floor(3 * n0 / 4), n0 - 1], ref: 100 }), null, 'Style ratios against the S&P 500') +
        legend(ser.map(function (s) { return [s.name, s.c]; })) + rd('Latest against the start: ' + last + '.') + '</div>');
    }

    // ---- sectors: the sector funds the file holds, six fixed windows
    var srows = [];
    SEC_GROUPS.forEach(function (g) {
      var list = g[1].map(cv).filter(Boolean); if (!list.length) return;
      srows.push({ grp: g[0] }); list.forEach(function (a) { srows.push([esc(a.name) + (a.ccy === 'EUR' ? ' (€)' : ''), winVals(a), [vs200(a), fromHigh(a)]]); });
    });
    if (srows.length) h += card('<div class="fig"><div class="fig-t"><h3 class="ft ft-l">Sectors: technology and financials against the defensive sectors</h3></div>' +
      '<p class="fs">US sector funds plus European banks and utilities, six windows. Where the money goes when it leaves AI is visible here before it is in the index.</p>' + heat(srows, 12, ['vs 200-session avg', 'From high']) + '</div>');

    // ---- gold against the real yield, both real series, monthly
    var tp = LIVE.macro && LIVE.macro.tips10, g1 = cv('GLD');
    if (tp && tp.monthly && g1 && g1.weekly) {
      var gm = {}; g1.weekly.forEach(function (p) { gm[p[0].slice(0, 7)] = p[1]; });
      var mm = tp.monthly.filter(function (p) { return gm[p[0]] != null; });
      if (mm.length > 12) h += card('<div class="fig"><div class="fig-t"><h3 class="ft">Gold against the 10-year real yield: ' + (g1.last > 0 ? 'the fund is at $' + g1.last.toFixed(0) + ' while real yields sit at ' + tp.last.toFixed(2) + '%' : '') + '</h3></div>' +
        '<p class="fs">Gold fund price in dollars (left) and the 10-year real Treasury yield, inverted (right, FRED). Month-end closes of the fund against the monthly average yield.</p>' +
        mini('gm-gold', 300, lineSet(mm.map(function (p) { return p[0] + '-15'; }), [{ name: 'Gold fund, $', data: mm.map(function (p) { return +gm[p[0]].toFixed(1); }), c: ky.c1, w: 2.25 }, { name: '10-year real yield (inverted)', data: mm.map(function (p) { return p[1]; }), c: ky.c2, x: { yAxisIndex: 1 } }],
          { ticks: [0, Math.floor(mm.length / 3), Math.floor(2 * mm.length / 3), mm.length - 1], right: 58, y: [yVal(ky, { fmt: function (v) { return '$' + v.toFixed(0); } }), Object.assign(yVal(ky, { fmt: '{value}%' }), { inverse: true, splitLine: { show: false } })], xf: function (v) { return v.slice(0, 7); } }), null, 'Gold against the real yield') +
        legend([['Gold fund, dollars', ky.c1], ['10-year real yield, inverted', ky.c2]]) + '</div>');
    }

    // ---- what each asset pays, all from the file
    var PR = [], mc = LIVE.macro || {}, va = LIVE.valuation && LIVE.valuation.erp;
    function pay(label, v, kind) { if (v != null && isFinite(v)) PR.push([label, +v, kind]); }
    pay('Euro cash, €STR', mc.estr && mc.estr.last, 'ca'); pay('US cash, SOFR', mc.sofr && mc.sofr.last, 'ca'); pay('US T-bill, 3 months', mc.tb3m && mc.tb3m.last, 'ca');
    pay('Germany 10-year (' + (mc.bund10 ? mc.bund10.date.slice(0, 7) : '') + ')', mc.bund10 && mc.bund10.last, 'gv'); pay('US 10-year', mc.y10 && mc.y10.last, 'gv');
    [['LQD', 'US investment-grade bond fund'], ['HYG', 'US high-yield bond fund'], ['ECRP', 'Euro investment-grade bond fund'], ['EHY', 'Euro high-yield bond fund']].forEach(function (x) { var a = cv(x[0]); if (a && a.yld) pay(x[1], a.yld, 'bd'); });
    pay('US stocks, earnings yield (S&P 500, trailing)', va && va.ey, 'eq');
    [['SPY', 'S&P 500, dividend yield'], ['SXXP', 'Stoxx 600, dividend yield'], ['SCHD', 'US dividend fund, yield'], ['VHYL', 'Global high-dividend fund, yield'], ['EMDV', 'Emerging dividend fund, yield']].forEach(function (x) { var a = cv(x[0]); if (a && a.yld) pay(x[1], a.yld, 'eq'); });
    PR.sort(function (a, b) { return a[1] - b[1]; });
    if (PR.length > 3) {
      var PC = { ca: '#6fb3d1', gv: ky.c1, bd: '#8e9aa8', eq: '#2f6fb0' };
      h += card('<div class="fig"><div class="fig-t"><h3 class="ft ft-l">' + (va ? 'US stocks earn ' + va.ey.toFixed(2) + '% on trailing profits against a ' + va.y10.toFixed(2) + '% Treasury: an equity risk premium of ' + sg(va.erp, 2) + ' points' : 'What each asset pays a year') + '</h3>' +
        '</div>' +
        '<p class="fs">Yield per year at today’s price, in each asset’s own currency. The earnings yield is one over the trailing P/E; dividend yields are what the funds pay out. Dates differ: the Bund series is monthly (FRED), the rest are the latest close.</p>' +
        mini('gm-pay', Math.max(260, PR.length * 26 + 50), barSet(PR, function (r) { return PC[r[2]]; }, { axis: function (v) { return v + '%'; }, label: function (v) { return v.toFixed(2) + '%'; } }, 270), null, 'What each asset pays') +
        legend([['Cash', PC.ca, 'q'], ['Government bonds', PC.gv, 'q'], ['Bond funds', PC.bd, 'q'], ['Stocks', PC.eq, 'q']]) + '<p class="note">Money-market funds, T-bills and corporate bonds in detail stay in the Cash &amp; bonds tab; this view only puts them next to stocks.</p></div>');
    }

    h += '<p class="note">Not drawn on purpose: sovereign debt against GDP, forward P/E by country, defence and other themes, ETF flows and the earnings calendar. None of them has a free source in the daily file yet, and this tab shows only what the file holds. Claude and Gemini readings for this tab arrive when the daily job writes them for these charts.</p>';
    return h + '</div></section>';
  };
})();
