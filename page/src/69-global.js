// Global markets: everything outside AI, next to the AI basket (regions, styles, sectors and themes, havens, what each asset pays, sovereign debt).
// STATUS: layout and example texts only. Every number and every reading below is an EXAMPLE until the daily job feeds it (see the data plan in
// docs/superpowers/specs/2026-12-10-global-markets-tab.md). The tab says so in its header and on a banner; do not remove either before the data is live.
// Wrapped in a function so its helper names cannot clash with the page's own.
var globalSection = (function () {
  var cv = function (n) { return getComputedStyle(document.documentElement).getPropertyValue('--' + n).trim(); };
  function sg(x, d) { d = d == null ? 1 : d; return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(d); }
  function pc(x, d) { return x == null ? '–' : sg(x, d) + '%'; }
  function gmTint(x, mx) {
    if (x == null) return '';
    var a = Math.min(1, Math.abs(x) / mx), p = Math.round(10 + a * (isDark() ? 58 : 62));
    return 'background:color-mix(in srgb,var(--' + (x >= 0 ? 'cool' : 'alarm') + ') ' + p + '%,var(--paper));color:var(--ink)';
  }
  // deterministic series so the example charts look the same on every load
  var seed = 7;
  function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
  function walk(n, start, drift, vol) { var a = [start]; for (var i = 1; i < n; i++) a.push(a[i - 1] * (1 + drift + (rnd() - 0.5) * vol)); return a; }
  function path(pts, n) { var a = []; for (var i = 0; i < n; i++) { var k = Math.min(pts.length - 2, Math.floor(i / (n - 1) * (pts.length - 1))), t = i / (n - 1) * (pts.length - 1) - k; a.push(+((pts[k] + (pts[k + 1] - pts[k]) * t) * (1 + (rnd() - 0.5) * 0.03)).toFixed(1)); } a[0] = pts[0]; return a; }
  function ratio(n, peakAt, peakVal, endVal) { var a = []; for (var i = 0; i < n; i++) { var t = i / (n - 1), v = t < peakAt ? 100 + (peakVal - 100) * Math.pow(t / peakAt, 1.2) : peakVal + (endVal - peakVal) * (t - peakAt) / (1 - peakAt); a.push(+(v * (1 + (rnd() - 0.5) * 0.025)).toFixed(2)); } a[0] = 100; return a; }
  function weekly(y, m, d, n) { var a = []; for (var i = 0; i < n; i++) a.push(new Date(Date.UTC(y, m, d + 7 * i)).toISOString().slice(0, 10)); return a; }
  function monthly(y, n) { var a = []; for (var i = 0; i < n; i++) a.push(new Date(Date.UTC(y, i, 15)).toISOString().slice(0, 10)); return a; }
  function gmKpi(dt, dd, sm, drift) { return '<div class="kpi"><dt>' + dt + '</dt><dd>' + dd + '</dd><small>' + sm + '</small>' + spark(walk(40, 100, drift || 0, 0.03)) + '</div>'; }

  // ---- example readings under each chart: one from Claude, one from Gemini. Texts are examples; the live ones come from the daily job.
  var Q = {
    lb: ['The quarter rewarded what AI starved: gold, defence and European banks. That is a rotation, not a crash. Money stayed in stocks; it changed address.',
      'Gold on top is the warning. When the best asset of the quarter pays no yield at all, investors are buying insurance, not growth.'],
    regions: ['Europe and Japan are up and still trade near their own averages; the US is down and still trades 19% above its. The cheap markets are the ones moving.',
      'Korea and Taiwan sit near the bottom because they are AI supply chains with a flag. Read them as chip stocks, not as Asia.'],
    styles: ['Value against growth has recovered about a third of what it lost since 2022. If the AI premium keeps unwinding, this line has room to run.',
      'Ratios turn fast and then stall. Two quarters of value leadership have happened before, in 2016 and in 2022, and both faded within a year.'],
    styletbl: ['Equal weight beating the index means the average stock is fine; the giants are the problem. That is healthier than the reverse.',
      'Momentum is the worst style of the quarter: the trades that worked all year are being unwound together. That tends to come in waves, not once.'],
    themes: ['Defence and gold miners are the only themes up in every window. Both are paid by governments and central banks, not by consumers, so they hold up when growth slows.',
      'European defence at 27.5 times earnings is no longer a value trade. Order books justify the trend; the price already assumes the budgets get spent.'],
    def: ['A correlation of 0.18 with AI makes defence a genuine diversifier this year, which is rare. Most alternatives fell with tech.',
      'The defence line is steep and smooth, which is what crowded trades look like. A ceasefire headline could take a fifth off it in weeks.'],
    gold: ['Gold rising with real yields above 2% breaks the old rule. The buyer is central banks diversifying away from the dollar, and they are not price-sensitive.',
      'If central-bank buying slows, the old link with real yields comes back. At 2.3% real, that link says gold is expensive.'],
    pay: ['US stocks earn 4.5% against a 5.0% Treasury: no reward for the risk. European stocks earn 7.2% against a 2.8% Bund. The math favours Europe.',
      'Cash at 1.9% in euros barely beats inflation. The real choice for a euro investor is bonds versus stocks, not cash versus stocks.'],
    debt: ['France and the UK sit above the line: markets are pricing politics, not just debt. Italy sits below it, rewarded for a stable budget.',
      'Japan breaks the chart: 237% debt and a 1.7% yield, because its central bank still owns half of it. As the BoJ steps back, that dot will move up.'],
    spr: ['France paying more than Spain is a role reversal no one expected in 2022. The spread tracks French politics, so the January budget vote is the date to watch.',
      'Tight Italian spreads leave no margin for a shock. At 91 bp, a downturn in Europe would widen it faster than France.']
  };
  // The reading under a chart, with a Claude | Gemini switch. The choice is kept in the app state, so it survives every redraw.
  function gq(S, id) {
    var G = S.gm || {}, who = (G.q && G.q[id]) || 0;
    function pick(i) { return function () { var q = Object.assign({}, (C.state.gm || {}).q); q[id] = i; C.setState({ gm: Object.assign({}, C.state.gm, { q: q }) }); }; }
    return '<figure class="qx"><figcaption class="qx-h"><span class="qx-on">↑ Reading of this chart</span><span class="seg qx-seg">' +
      btn(pick(0), '', 'Claude', 'gq-' + id + '-c', who === 0) + btn(pick(1), '', 'Gemini', 'gq-' + id + '-g', who === 1) +
      '</span></figcaption><blockquote class="qx-b"><p>' + Q[id][who] + '</p></blockquote><p class="qx-f">' + (who ? 'Gemini' : 'Claude') + ', example text. Written without seeing the other model.</p></figure>';
  }

  // ---- example data
  var LB = [['Gold', 11.4, 'h'], ['Europe defence', 9.8, 's'], ['Euro banks', 8.1, 's'], ['Japan, Topix', 6.9, 'r'], ['India, Nifty 50', 5.2, 'r'], ['Euro dividend', 5.0, 'y'], ['Stoxx 600', 4.6, 'r'], ['US value', 3.9, 'y'],
    ['Health care, world', 3.4, 's'], ['Spain, Ibex 35', 3.3, 'r'], ['Utilities, world', 2.9, 's'], ['US equal weight', 2.2, 'y'], ['UK, FTSE 100', 2.0, 'r'], ['Euro govt bonds 7-10y', 1.1, 'b'], ['Euro cash', 0.4, 'b'],
    ['MSCI World', 1.2, 'r'], ['Korea, Kospi', 0.9, 'r'], ['US Treasuries 7-10y', -0.6, 'b'], ['Germany, DAX', 0.3, 'r'], ['S&P 500', -2.4, 'r'], ['Energy, world', -3.1, 's'], ['US growth', -7.8, 'y'],
    ['Small caps, Russell 2000', -5.6, 'y'], ['China, CSI 300', -6.1, 'r'], ['Nasdaq 100', -9.4, 'r'], ['AI basket, 84 stocks', -23.3, 'ai']].sort(function (a, b) { return a[1] - b[1]; });
  var LBF = [['all', 'All', null], ['r', 'Markets', ['r']], ['y', 'Styles', ['y']], ['s', 'Sectors', ['s']], ['h', 'Havens and bonds', ['h', 'b']]];
  var W = ['Last session', '7 days', '30 days', 'QTD', 'YTD', '1 year'];
  var REG = [
    { grp: 'Americas' }, ['United States', [0.3, -1.1, -2.8, -2.4, 6.1, 9.8], ['22.1×', '<span class="neg">+19%</span>', '31%']], ['Canada', [0.2, 0.6, 1.4, 2.6, 11.2, 14.0], ['15.4×', '+4%', '58%']], ['Brazil', [-0.4, -1.8, -3.0, 1.1, 18.3, 12.7], ['8.1×', '−12%', '44%']],
    { grp: 'Europe' }, ['Euro area, Euro Stoxx 50', [0.5, 1.2, 2.9, 4.1, 16.8, 19.2], ['13.9×', '+2%', '67%']], ['Germany, DAX', [0.1, -0.4, 0.7, 0.3, 14.1, 17.5], ['14.6×', '+6%', '49%']], ['France, CAC 40', [0.4, 0.8, 1.5, 2.2, 7.4, 6.1], ['13.2×', '−4%', '52%']],
    ['Spain, Ibex 35', [0.6, 1.5, 2.4, 3.3, 24.6, 28.9], ['11.8×', '+3%', '71%']], ['Italy, FTSE MIB', [0.7, 1.9, 3.8, 5.0, 22.0, 25.4], ['10.9×', '+5%', '74%']], ['United Kingdom, FTSE 100', [0.2, 0.5, 1.2, 2.0, 12.3, 13.1], ['12.4×', '−2%', '63%']], ['Switzerland, SMI', [0.0, 0.9, 2.1, 3.0, 8.8, 7.0], ['17.0×', '+3%', '55%']],
    { grp: 'Asia' }, ['Japan, Topix', [0.8, 2.3, 4.0, 6.9, 19.4, 21.0], ['14.8×', '+1%', '69%']], ['China, CSI 300', [-0.9, -2.2, -4.4, -6.1, 4.2, 8.8], ['12.0×', '−9%', '28%']], ['Hong Kong, Hang Seng', [-1.1, -2.9, -5.0, -7.4, 9.1, 15.3], ['9.6×', '−8%', '25%']],
    ['India, Nifty 50', [0.4, 1.0, 2.8, 5.2, 9.9, 7.4], ['21.3×', '+12%', '61%']], ['Korea, Kospi', [-0.6, -3.4, -6.2, 0.9, 31.5, 38.2], ['10.2×', '+8%', '22%']], ['Taiwan, Taiex', [-0.8, -4.1, -8.3, -4.6, 18.0, 24.1], ['16.9×', '+21%', '18%']]];
  var FXSHIFT = function (n) { return /United States|Canada|Brazil/.test(n) ? -3.8 : /Japan/.test(n) ? 0.5 : /China|Hong|India|Korea|Taiwan/.test(n) ? -2.6 : /Kingdom|Switz/.test(n) ? 1.2 : 0; };
  var TH = [
    { grp: 'Defence and security' }, ['Defence, Europe', [0.9, 3.1, 6.0, 9.8, 61.4, 78.0], ['Yes', '27.5×']], ['Aerospace and defence, US', [0.2, 0.4, 1.3, 2.1, 14.7, 18.2], ['Yes', '24.0×']], ['Cybersecurity', [-0.5, -2.0, -4.1, -6.8, 3.0, 9.5], ['No', '41.2×']],
    { grp: 'Cyclicals' }, ['Banks, Europe', [0.6, 2.2, 5.1, 8.1, 38.9, 46.0], ['Yes', '9.1×']], ['Banks, US', [0.1, -0.3, 1.0, 1.9, 16.4, 21.7], ['Yes', '12.8×']], ['Industrials, world', [0.2, -0.2, 0.4, 0.6, 12.2, 14.1], ['Yes', '20.3×']],
    ['Energy, world', [-0.7, -1.5, -2.6, -3.1, -1.8, -4.0], ['No', '11.6×']], ['Luxury', [-0.3, -0.9, -1.1, -2.4, -9.6, -12.5], ['No', '24.8×']],
    { grp: 'Defensives' }, ['Health care, world', [0.4, 1.4, 2.2, 3.4, 5.7, 2.1], ['Yes', '17.1×']], ['Utilities, world', [0.3, 0.9, 1.8, 2.9, 17.3, 20.4], ['Yes', '16.4×']], ['Consumer staples, world', [0.2, 0.7, 1.6, 2.5, 4.1, 3.0], ['Yes', '19.2×']], ['Telecoms, world', [0.1, 0.5, 1.3, 1.8, 9.8, 11.4], ['Yes', '14.7×']],
    { grp: 'Real assets and commodities' }, ['Gold miners', [1.6, 4.0, 9.7, 18.5, 72.3, 88.1], ['Yes', '13.4×']], ['Uranium', [-1.2, -3.0, -4.9, -2.8, 22.6, 31.0], ['No', '–']], ['Listed infrastructure', [0.2, 0.6, 1.9, 2.7, 11.5, 12.8], ['Yes', '18.9×']], ['Real estate, world', [-0.1, 0.3, 0.8, -0.9, 2.4, 0.6], ['No', '16.2×']]];
  var PAY = [['Euro cash, €STR', 1.90, 'cash'], ['US cash, SOFR', 3.62, 'cash'], ['US T-bill, 3 months', 3.71, 'cash'], ['Germany 10y', 2.78, 'gov'], ['Spain 10y', 3.31, 'gov'], ['France 10y', 3.62, 'gov'], ['Italy 10y', 3.69, 'gov'], ['UK 10y', 4.71, 'gov'], ['US 10y', 5.01, 'gov'], ['Japan 10y', 1.74, 'gov'], ['China 10y', 1.62, 'gov'],
    ['Europe stocks, Stoxx 600', 7.2, 'eq', 3.4], ['Spain stocks, Ibex 35', 8.5, 'eq', 4.1], ['UK stocks, FTSE 100', 8.1, 'eq', 3.8], ['Japan stocks, Topix', 6.8, 'eq', 2.3], ['Emerging stocks', 8.6, 'eq', 2.9], ['US stocks, S&P 500', 4.5, 'eq', 1.3], ['AI basket', 2.9, 'eq', 0.4]].reverse();
  var SOV = [['Japan', 237, 1.74], ['Italy', 137, 3.69], ['United States', 124, 5.01], ['France', 116, 3.62], ['Spain', 101, 3.31], ['United Kingdom', 103, 4.71], ['Canada', 106, 3.55], ['China', 96, 1.62], ['Germany', 64, 2.78], ['Netherlands', 45, 2.95], ['Switzerland', 37, 0.62], ['Australia', 50, 4.38]];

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
  function barSet(rows, colOf, fmt, extra) {
    return function () {
      var k = tok(), op = ecBase(k);
      op.tooltip.axisPointer = { type: 'shadow', label: { show: false } };
      op.grid = { left: 190, right: 60, top: 8, bottom: 24 };
      op.xAxis = { type: 'value', axisLabel: { formatter: fmt.axis, color: k.ink3, fontSize: 12, fontFamily: FONT }, splitLine: { lineStyle: { color: k.grid } } };
      op.yAxis = { type: 'category', data: rows.map(function (r) { return r[0]; }), axisLabel: { color: k.ink, fontSize: 12.5, fontFamily: FONT }, axisTick: { show: false }, axisLine: { lineStyle: { color: k.rule } } };
      op.series = [{ type: 'bar', barWidth: 13, name: 'Value', data: rows.map(function (r) { return { value: r[1], itemStyle: { color: colOf(r), borderRadius: 3 } }; }),
        label: { show: true, position: 'right', formatter: function (p) { return fmt.label(p.value); }, color: k.ink2, fontSize: 11.5, fontFamily: FONT } }].concat(extra ? extra(k) : []);
      op.tooltip.formatter = function (ps) { return tipHtml(ps[0].name, [{ c: ps[0].color, n: 'Value', v: fmt.label(ps[0].value) }]); };
      return op;
    };
  }
  function debtOpt() {
    var k = tok(), op = ecBase(k);
    op.tooltip = Object.assign({}, op.tooltip, { trigger: 'item', formatter: function (p) { return tipHtml(p.data.value[2], [{ c: p.color, n: 'Debt, % of GDP', v: p.data.value[0] + '%' }, { c: p.color, n: '10-year yield', v: p.data.value[1].toFixed(2) + '%' }]); } });
    op.grid = { left: 44, right: 24, top: 14, bottom: 36 };
    op.xAxis = { type: 'value', name: 'Debt, % of GDP', nameLocation: 'middle', nameGap: 24, nameTextStyle: { color: k.ink3, fontFamily: FONT }, min: 0, max: 260, axisLabel: { color: k.ink3, fontFamily: FONT }, splitLine: { lineStyle: { color: k.grid } } };
    op.yAxis = { type: 'value', name: '10y yield, %', nameTextStyle: { color: k.ink3, fontFamily: FONT }, min: 0, max: 6, axisLabel: { color: k.ink3, fontFamily: FONT }, splitLine: { lineStyle: { color: k.grid } } };
    op.series = [{ type: 'scatter', symbolSize: 11,
      data: SOV.map(function (s) { return { value: [s[1], s[2], s[0]], label: { position: /France|Netherlands/.test(s[0]) ? 'top' : 'right' } }; }),
      itemStyle: { color: function (p) { return /France|United Kingdom|United States/.test(p.data.value[2]) ? k.c1 : k.c2; } },
      label: { show: true, formatter: function (p) { return p.data.value[2]; }, color: k.ink2, fontSize: 11.5, fontFamily: FONT },
      markLine: { silent: true, symbol: 'none', animation: false, lineStyle: { color: k.ink3, type: 'dashed' }, label: { show: false }, data: [[{ coord: [30, 1.6] }, { coord: [240, 4.6] }]] } }];
    return op;
  }

  // ---- heat table, in the page's own table markup
  function heat(head, rows, mx, extraHead, ccy) {
    var n = head.length + 1 + (extraHead ? extraHead.length : 0);
    var h = '<div class="tw"><table class="heat gheat"><thead><tr><th class="l"></th>' + head.map(function (c) { return '<th>' + c + '</th>'; }).join('') + (extraHead || []).map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      if (r.grp) { h += '<tr class="grp"><th class="l" colspan="' + n + '">' + r.grp + '</th></tr>'; return; }
      var vals = ccy ? r[1].map(function (v, i) { return +(v + FXSHIFT(r[0]) * [0.05, 0.2, 0.5, 1, 1.4, 1.6][i]).toFixed(1); }) : r[1];
      h += '<tr><th class="l">' + r[0] + '</th>' + vals.map(function (v) { return '<td style="' + gmTint(v, mx) + '">' + pc(v) + '</td>'; }).join('') + (r[2] || []).map(function (v) { return '<td class="x">' + v + '</td>'; }).join('') + '</tr>';
    });
    return h + '</tbody></table></div>';
  }
  function card(inner) { return '<div class="gcard">' + inner + '</div>'; }

  // ---- the section
  return function (S) {
    var G = S.gm || {}, f = G.lb || 'all', ccy = G.ccy || 0;
    var ky = tok(), GC = { r: ky.cx, y: ky.c3, s: ky.c2, h: '#b8962e', b: ky.neutral, ai: ky.c1 };
    var h = '<section class="sec wrap gm" id="global">' +
      secHead(S, 'global', 'Global markets', tag('sample', 'Example numbers, not live data'), { fixed: 'Example period: quarter to date; the Period menu does not apply' });
    h += '<p class="gm-ban"><b>Preview of this tab.</b> Every number and every reading on it is an example, so the layout can be reviewed before the data feed exists. Nothing here is a market price.</p><div class="stack">';

    // verdict and KPIs
    h += '<div class="stack-s"><h3 class="ft lead">Money is leaving US growth for value, dividends, Europe and gold; the world outside AI is up this quarter</h3>' +
      '<p class="fs fs-l">World stocks without AI rose 3.1% while the AI basket fell 23.3%. Gold led every asset class (+11.4%). Euro cash still pays 1.9%, so a stock has to beat that to be worth the risk.</p>' +
      '<dl class="kpis">' + gmKpi('MSCI World', '+1.2%', 'quarter to date', 0.002) + gmKpi('World ex-AI', '+3.1%', 'AI basket −23.3%', 0.004) + gmKpi('S&amp;P 500', '−2.4%', 'Stoxx 600 +4.6%', -0.002) + gmKpi('MSCI Emerging', '+0.8%', 'China −6.1%, India +5.2%', 0.001) + gmKpi('Gold, $/oz', '+11.4%', 'record on 4 Dec', 0.008) + gmKpi('Euro cash (€STR)', '1.90%', 'US cash (SOFR) 3.62%', 0) + '</dl>' +
      '<p class="note">Price changes follow the period, in local currency. Rates show the latest reading.</p></div>';

    // six readings
    var reg = [['Risk appetite', 'Mixed', 'hold', 'Stocks up outside AI, VIX 20.7'], ['Breadth', 'Broadening', 'go', 'Equal weight beats cap weight'], ['Rates', 'Restrictive', 'hold', 'US 10y 5.01%, real 2.3%'], ['Credit', 'Calm', 'go', 'Euro high-yield +12 bp'], ['Havens', 'In demand', 'stop', 'Gold, franc and yen all up'], ['Dollar', 'Weakening', 'hold', 'DXY −3.8% this quarter']];
    h += '<div class="regime"><div class="rg-h"><h3 class="ft">The world in six readings</h3>' + tag('sample', 'Rule-based, example') + '</div><div class="rg">' +
      each(reg, function (r) { return '<div class="rg-c"><span class="rg-l">' + r[0] + '</span>' + '<span class="lt lt-' + ({ go: 'green', hold: 'amber', stop: 'red' })[r[2]] + '">' + r[1] + '</span><small>' + r[3] + '</small></div>'; }) + '</div></div>';

    // leaderboard, with working filter
    var rows = LB.filter(function (r) { var sel = LBF.filter(function (x) { return x[0] === f; })[0][2]; return !sel || r[2] === 'ai' || sel.indexOf(r[2]) >= 0; });
    var lbPills = '<div class="pills">' + LBF.map(function (x) { return btn(function () { C.setState({ gm: Object.assign({}, C.state.gm, { lb: x[0] }) }); }, 'pill', x[1], 'gm-lb-' + x[0], f === x[0]); }).join('') + '</div>';
    h += card('<div class="fig"><div class="fig-t"><h3 class="ft ft-l">Gold, European defence and banks led the quarter; AI, small caps and China tech trailed</h3>' + lbPills + '</div>' +
      '<p class="fs">Change over the period, local currency, dividends included. Markets, styles, sectors, havens and bonds on one scale. The AI basket stays on every filter so you can see where it sits in the world.</p>' +
      mini('gm-lb', Math.max(160, rows.length * 24 + 40), barSet(rows, function (r) { return GC[r[2]]; }, { axis: function (v) { return sg(v, 0) + '%'; }, label: function (v) { return pc(v); } }), null, 'Change over the period, by asset') +
      legend([['Markets', GC.r, 'q'], ['Styles', GC.y, 'q'], ['Sectors and themes', GC.s, 'q'], ['Gold', GC.h, 'q'], ['Bonds and cash', GC.b, 'q'], ['AI basket', GC.ai, 'q']]) + gq(S, 'lb') + '</div>');

    // regions
    var ccys = ['Local currency', 'In euros', 'In dollars'];
    h += card('<div class="fig"><div class="fig-t"><h3 class="ft ft-l">Europe and Japan beat the US this quarter, and look cheaper against their own history</h3><div class="seg">' +
      ccys.map(function (n, i) { return btn(function () { C.setState({ gm: Object.assign({}, C.state.gm, { ccy: i }) }); }, '', n, 'gm-ccy-' + i, ccy === i); }).join('') + '</div></div>' +
      '<p class="fs">Blue is a gain, red a loss; the stronger the colour, the bigger the move. Valuation is the forward P/E against its own 10-year average. The euro and dollar views are a rough example.</p>' +
      heat(W, REG, 12, ['Fwd P/E', 'vs own 10y avg', 'Above 200-session avg'], ccy) + gq(S, 'regions') + '</div>');

    // styles
    var ST = [{ name: 'Value ÷ growth, US', c: ky.c1 }, { name: 'Dividend ÷ world', c: ky.c2 }, { name: 'Equal weight ÷ S&P 500', c: ky.c3 }, { name: 'World ex-AI ÷ AI basket', c: ky.cx }];
    var N = 210, dts = weekly(2022, 10, 25, N); ST[0].data = ratio(N, 0.82, 64, 74); ST[1].data = ratio(N, 0.80, 78, 90); ST[2].data = ratio(N, 0.84, 80, 86); ST[3].data = ratio(N, 0.83, 38, 56);
    h += '<div class="g2">' + card('<div class="fig"><div class="fig-t"><h3 class="ft">Value and dividends have outrun growth since June: the AI premium is unwinding</h3></div>' +
      '<p class="fs">Ratio of one style to the other, rebased to 100 on 30 Nov 2022, the start of the AI rally. Above 100 means the first one has done better since then.</p>' +
      mini('gm-styles', 330, lineSet(dts, ST, { ticks: [0, 52, 104, 156, 209], ref: 100 }), null, 'Style ratios since November 2022') + legend(ST.map(function (s) { return [s.name, s.c]; })) + gq(S, 'styles') + '</div>') +
      card('<div class="fig"><div class="fig-t"><h3 class="ft">Equal weight beat the index for the first time in three years: leadership is broadening</h3></div><p class="fs">Style returns over the period, US and Europe side by side.</p>' +
        table([['Style', ''], ['US', 'r'], ['Europe', 'r'], ['Gap to index, US', 'r']], [['<span class="hi">Value</span>', '+3.9%', '+6.2%', '+6.3 pt'], ['<span class="hi">Growth</span>', '−7.8%', '−1.4%', '−5.4 pt'], ['<span class="hi">High dividend</span>', '+4.4%', '+5.0%', '+6.8 pt'], ['<span class="hi">Equal weight</span>', '+2.2%', '+4.9%', '+4.6 pt'], ['<span class="hi">Quality</span>', '−1.0%', '+3.1%', '+1.4 pt'], ['<span class="hi">Minimum volatility</span>', '+2.8%', '+3.6%', '+5.2 pt'], ['<span class="hi">Small caps</span>', '−5.6%', '+1.9%', '−3.2 pt'], ['<span class="hi">Momentum</span>', '−11.2%', '−2.3%', '−8.8 pt']]) + gq(S, 'styletbl') + '</div>') + '</div>';

    // themes
    h += card('<div class="fig"><div class="fig-t"><h3 class="ft ft-l">Defence is the strongest theme of the year; Europe’s defence stocks doubled while US ones lagged</h3></div>' +
      '<p class="fs">Sector and theme funds, change over each window. The last two columns say whether the trend holds and how expensive it is.</p>' + heat(W, TH, 15, ['Above 200-session avg?', 'Fwd P/E']) + gq(S, 'themes') + '</div>');

    // defence and gold
    var DEF = [{ name: 'Defence, Europe', data: path([100, 150, 175, 190, 205, 228], 100), c: ky.c1, w: 2.25 }, { name: 'AI basket', data: path([100, 92, 120, 158, 171, 124], 100), c: ky.c2 }, { name: 'MSCI World', data: path([100, 96, 106, 114, 118, 117], 100), c: ky.cx, w: 1.5 }];
    var gm36 = monthly(2022, 60);
    var gold = path([1800, 1700, 1950, 2050, 2600, 3300, 3900, 4300, 4600], 60), real = path([-1.0, 1.3, 1.9, 2.1, 1.8, 2.1, 2.2, 2.3, 2.3], 60);
    var yG = [yVal(ky, { fmt: function (v) { return '$' + (v / 1000).toFixed(1) + 'k'; } }), Object.assign(yVal(ky, { fmt: '{value}%' }), { inverse: true, splitLine: { show: false } })];
    h += '<div class="g2">' + card('<div class="fig"><div class="fig-t"><h3 class="ft">Defence has risen with budgets, not with AI: the two lines barely move together</h3></div>' +
      '<p class="fs">Rebased to 100 on 1 Jan 2025. Correlation of weekly returns with the AI basket: 0.18 for European defence, 0.71 for world tech.</p>' +
      mini('gm-def', 300, lineSet(weekly(2025, 0, 3, 100), DEF, { ticks: [0, 33, 66, 99], ref: 100 }), null, 'European defence against the AI basket and the world') + legend(DEF.map(function (s) { return [s.name, s.c]; })) + gq(S, 'def') + '</div>') +
      card('<div class="fig"><div class="fig-t"><h3 class="ft">Gold has climbed even with real yields high: central banks, not rates, are driving it</h3></div>' +
        '<p class="fs">Gold in dollars per ounce (left) and the 10-year real Treasury yield, inverted (right). For two decades they moved together; since 2022 they split.</p>' +
        mini('gm-gold', 300, lineSet(gm36, [{ name: 'Gold, $/oz', data: gold, c: ky.c1, w: 2.25 }, { name: '10-year real yield (inverted)', data: real, c: ky.c2, x: { yAxisIndex: 1 } }], { ticks: [0, 12, 24, 36, 48, 59], right: 58, y: yG, xf: function (v) { return v.slice(0, 4); } }), null, 'Gold against the real yield') +
        legend([['Gold, dollars per ounce', ky.c1], ['10-year real yield, inverted', ky.c2]]) + gq(S, 'gold') + '</div>') + '</div>';

    // havens strip
    h += '<div class="stack-s"><h3 class="ft ft-l">Havens and raw materials</h3><dl class="kpis">' + gmKpi('Silver', '+8.9%', 'quarter to date', 0.006) + gmKpi('Copper', '−4.2%', 'China demand soft', -0.003) + gmKpi('Brent, $/bbl', '68.4', '−6.8% this quarter', -0.004) + gmKpi('Swiss franc vs €', '+2.1%', 'haven bid', 0.002) + gmKpi('Yen vs $', '+4.4%', 'BoJ hike priced', 0.003) + gmKpi('Bitcoin', '−18.6%', 'risk appetite gauge', -0.008) + '</dl></div>';

    // what each asset pays
    var PC = { cash: ky.cool, gov: ky.warm, eq: ky.cx };
    h += card('<div class="fig"><div class="fig-t"><h3 class="ft ft-l">Euro cash pays 1.9%; European stocks earn three times that, US stocks barely beat a Treasury</h3><div class="pills"><span class="chip chip-cool">Cash</span><span class="chip chip-warm">Government 10-year</span><span class="chip chip-mute">Stocks: earnings yield</span></div></div>' +
      '<p class="fs">What each asset pays per year at today’s price. For stocks, the earnings yield is one over the forward P/E; the dividend yield is the small mark. The gap between a stock market and its own 10-year bond is the premium for taking equity risk.</p>' +
      mini('gm-pay', 520, barSet(PAY, function (r) { return PC[r[2]]; }, { axis: function (v) { return v + '%'; }, label: function (v) { return v.toFixed(2) + '%'; } }, function (k) {
        return [{ type: 'scatter', name: 'Dividend yield', symbol: 'rect', symbolSize: [3, 16], itemStyle: { color: k.ink }, silent: true, data: PAY.map(function (r) { return r[3] == null ? null : r[3]; }) }]; }), null, 'What each asset pays per year') +
      '<p class="note">Money-market funds, T-bills and corporate bonds in detail stay in the Cash &amp; bonds tab; this view only puts them next to stocks.</p>' + gq(S, 'pay') + '</div>');

    // sovereign debt
    var M2 = monthly(2023, 48), SPR = [{ name: 'Italy', data: path([190, 170, 140, 120, 100, 91], 48), c: ky.c1 }, { name: 'France', data: path([55, 52, 78, 82, 86, 84], 48), c: ky.c2 }, { name: 'Spain', data: path([105, 98, 82, 70, 60, 53], 48), c: ky.c3 }];
    h += '<div class="g2">' + card('<div class="fig"><div class="fig-t"><h3 class="ft">The market charges France and the UK more than their debt alone explains</h3></div>' +
      '<p class="fs">Government debt as a share of GDP (IMF, 2026 estimate) against the 10-year yield. Above the line: the market is asking for more than the debt level suggests.</p>' +
      mini('gm-debt', 360, debtOpt, null, 'Debt against the 10-year yield, by country') + gq(S, 'debt') + '</div>') +
      card('<div class="fig"><div class="fig-t"><h3 class="ft">France now pays more than Spain over Germany; Italy’s premium is the lowest since 2010</h3></div><p class="fs">10-year yield over the German Bund, in basis points, monthly.</p>' +
        mini('gm-spr', 360, lineSet(M2, SPR, { ticks: [0, 12, 24, 36, 47], xf: function (v) { return v.slice(0, 4); } }), null, 'Spreads over the Bund') + legend(SPR.map(function (s) { return [s.name, s.c]; })) + gq(S, 'spr') + '</div>') + '</div>';
    h += table([['Country', ''], ['10y yield', 'r'], ['Change, quarter', 'r'], ['Over Bund', 'r'], ['Debt, % GDP', 'r'], ['Deficit, % GDP', 'r'], ['Rating, S&P', 'c'], ['Next big refinancing', '']], [
      ['<span class="hi">United States</span>', '5.01%', '+38 bp', '+223 bp', '124%', '−6.4%', 'AA+', '$9.2 tn due in 2027'], ['<span class="hi">Germany</span>', '2.78%', '+14 bp', '–', '64%', '−2.9%', 'AAA', 'Defence fund drawdowns'],
      ['<span class="hi">France</span>', '3.62%', '+22 bp', '+84 bp', '116%', '−5.4%', 'A+', 'Budget vote, Q1 2027'], ['<span class="hi">Italy</span>', '3.69%', '+6 bp', '+91 bp', '137%', '−3.3%', 'BBB+', '€380 bn in 2027'], ['<span class="hi">Spain</span>', '3.31%', '+9 bp', '+53 bp', '101%', '−2.8%', 'A', '€260 bn in 2027'],
      ['<span class="hi">United Kingdom</span>', '4.71%', '+27 bp', '+193 bp', '103%', '−4.8%', 'AA', 'Gilt auctions, spring budget'], ['<span class="hi">Japan</span>', '1.74%', '+31 bp', '−104 bp', '237%', '−3.1%', 'A+', 'BoJ taper plan, June'], ['<span class="hi">China</span>', '1.62%', '−12 bp', '−116 bp', '96%', '−8.2%', 'A+', 'Local-government swap programme']]);

    // toggles
    h += togs([
      tog(S, 'global:fx', 'Currencies against the euro', 'Dollar −3.8% this quarter; yen and Swiss franc up as havens', function () { return heat(W, [['US dollar', [-0.2, -0.8, -1.9, -3.8, -6.1, -7.4]], ['British pound', [0.1, 0.3, 0.6, 1.2, -0.4, -1.0]], ['Swiss franc', [0.2, 0.7, 1.3, 2.1, 1.5, 2.6]], ['Japanese yen', [0.3, 1.1, 2.4, 0.5, -2.9, -1.8]], ['Chinese yuan', [-0.1, -0.5, -1.4, -2.6, -4.0, -5.2]], ['Gold, in euros', [0.4, 1.9, 4.8, 7.2, 38.4, 44.0]]], 8); }),
      tog(S, 'global:conc', 'Index concentration: how much the top 10 weigh', 'Top 10 are 38% of the S&amp;P 500, 21% of MSCI World ex-US', function () { return table([['Index', ''], ['Top 10 weight', 'r'], ['10 years ago', 'r'], ['AI-linked weight', 'r']], [['S&amp;P 500', '38%', '19%', '41%'], ['MSCI World', '27%', '10%', '30%'], ['MSCI World ex-US', '21%', '12%', '15%'], ['Stoxx 600', '19%', '16%', '9%'], ['MSCI Emerging', '29%', '18%', '27%']]); }),
      tog(S, 'global:flows', 'Where the money is flowing', 'Money-market funds hold a record $7.9 trillion; inflows to Europe ETFs for the 9th week', function () { return table([['Flow', ''], ['Latest', 'r'], ['4-week change', 'r'], ['Reading', '']], [['US money-market funds, assets', '$7.9 tn', '+$112 bn', 'Record: cash is waiting on the side'], ['ETF flows into Europe equity', '+$4.1 bn', '9th week in', 'Rotation out of the US is real money, not just prices'], ['ETF flows into US tech', '−$6.8 bn', '5th week out', 'Selling, not panic'], ['Gold ETF holdings', '3,620 t', '+84 t', 'Highest since 2020'], ['Central-bank gold purchases', '312 t', 'Q3 2026', 'Steady buyer under the price']]); })]);

    // watch list
    h += '<div class="stack-s"><h3 class="ft ft-l">What to watch in the next 3 to 6 months</h3>' + table([['When', ''], ['What', ''], ['Why it matters for the world outside AI', '']], [['<span class="wn">16–17 Dec</span>', 'Fed decision', 'A cut would weaken the dollar again and help Europe and emerging markets'], ['<span class="wn">18 Dec</span>', 'ECB decision', 'Euro cash yield sets the bar every stock is compared against'], ['<span class="wn">19 Dec</span>', 'BoJ decision', 'A hike lifts the yen and can force carry-trade selling worldwide'], ['<span class="wn">Jan 2027</span>', 'French budget vote', 'France is the weak link in euro sovereign spreads'], ['<span class="wn">Q1 2027</span>', 'NATO and EU defence spending plans', 'Sets the order books behind the defence rally'], ['<span class="wn">Mar 2027</span>', 'China National People’s Congress', 'Stimulus size decides copper, China stocks and luxury']]) + '</div>';

    return h + '</div><p class="note" style="margin-top:28px">Informational tool. Not investment advice. Layout preview: no figure on this tab is real data yet.</p></section>';
  };
})();
