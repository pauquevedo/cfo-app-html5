// ---------- phase 2: valuation, capex against cash flow, the Fed's net liquidity and the euro pulse ----------
// Four breakdowns, each inside a named toggle: two on the Re-entry tab (they explain the first light), two on Cash & bonds.
var CO = { MSFT: 'Microsoft', GOOGL: 'Alphabet', AMZN: 'Amazon', META: 'Meta', ORCL: 'Oracle', NVDA: 'Nvidia' };
var FUNDN = { SPY: 'S&P 500', QQQ: 'Nasdaq 100', RSP: 'Equal-weight S&P 500', SMH: 'Chip makers' };
function valData() { return LIVE && LIVE.valuation && LIVE.valuation.stocks ? LIVE.valuation : null; }
function capexData() { return LIVE && LIVE.capex && LIVE.capex.rows && LIVE.capex.rows.length ? LIVE.capex : null; }
function liqData() { return LIVE && LIVE.liquidity && LIVE.liquidity.w && LIVE.liquidity.w.length ? LIVE.liquidity : null; }
function euroData() { return LIVE && LIVE.euro ? LIVE.euro : null; }
function hasTwo(k) { return !!LIVE && k in LIVE; }                 // the snapshot was made by a pipeline that knows this block, even if the source failed today
function nv(x, f) { return x == null ? '–' : f(x); }
function p2(x) { return (x < 0 ? '−' : '') + fx(x, 2) + '%'; }
function p1(x) { return (x < 0 ? '−' : '') + fx(x, 1); }
function bn(x) { return (x < 0 ? '−' : '') + '$' + fx(x, 1) + 'bn'; }
function missing(what) { return '<p class="fs">Not available in this snapshot: ' + what + '</p>'; }

function valTeaser() {
  var E = valData().erp;
  return E && E.erp != null ? 'S&P 500 earnings yield ' + p2(E.ey) + ' against a 10-year at ' + p2(E.y10) + ': ' + sgn(E.erp, 2, ' pt') : 'The premium over the 10-year is not available in this snapshot';
}
function y10Date() { return LIVE.macro && LIVE.macro.y10 ? LIVE.macro.y10.date : null; }
// The first light shows the same premium at the weekly close, but judges its premium leg on the reported-earnings reference (dated research).
function lightErp() {
  var RE = reData(), r = RE && RE.signals[0] && RE.signals[0].r;
  return r && r.erp != null ? 'The first re-entry light shows this premium at the weekly close of ' + ldate(RE.week_ending, false) + ': ' + sgn(r.erp, 2, ' pt') + '. Its premium leg is judged on the premium on reported earnings instead, against that figure’s own 10-year median.' : 'The first re-entry light shows this premium at the weekly close; its premium leg is judged on the premium on reported earnings, against that figure’s own 10-year median.';
}
function valBlock() {
  var V = valData(), E = V.erp, h = '';
  if (E && E.erp != null) {
    h += pq('The S&P 500 fund trades at ' + fx(E.pe_ttm, 1) + ' times trailing earnings: an earnings yield of ' + p2(E.ey) + ', ' + fx(Math.abs(E.erp), 2) + ' points ' + (E.erp < 0 ? 'below' : 'above') + ' the 10-year Treasury at ' + p2(E.y10) + '.',
      (E.erp < 0 ? 'Shares pay less in earnings than a government bond pays in interest. ' : 'Shares pay more in earnings than a government bond pays in interest. ') + lightErp() + (y10Date() ? ' The 10-year yield is the close of ' + dShort(y10Date()) + '.' : ''));
  } else h += missing('the price-earnings ratio of the S&P 500 fund or the 10-year yield could not be read.');
  h += '<h4 class="ft">Four funds on past earnings</h4>' + table(['Fund', ['Trailing P/E', 'r'], ['Earnings yield', 'r']], V.funds.map(function (f) {
    return ['<span class="hi">' + (FUNDN[f.sym] || f.sym) + '</span> <small class="mute" style="display:inline">' + f.sym + '</small>', nv(f.pe_ttm, function (x) { return fx(x, 1); }), nv(f.ey, p2)]; }), { min: 420 });
  h += '<h4 class="ft">Six companies on expected earnings</h4>' + table(['Company', ['Forward P/E', 'r'], ['Trailing P/E', 'r'], ['Price to sales', 'r'], ['Forward earnings yield', 'r'], ['Over the 10-year', 'r']], V.stocks.map(function (s) {
    return ['<span class="hi">' + (CO[s.sym] || s.sym) + '</span>', nv(s.pe_fwd, function (x) { return fx(x, 1); }), nv(s.pe_ttm, function (x) { return fx(x, 1); }), nv(s.ps, function (x) { return fx(x, 1); }), nv(s.ey_fwd, p2),
      s.erp_fwd == null ? '–' : chg(s.erp_fwd, 2, ' pt')]; }), { min: 640 });
  var gone = V.stocks.filter(function (s) { return s.pe_fwd == null; }).length;
  return h + '<p class="note">' + (gone ? 'A dash means the figure is not available in this snapshot. ' : '') + 'Fund figures use past earnings, the last twelve months. Forward figures are analysts’ estimates as Yahoo publishes them, not company guidance, and they refer to each company’s own fiscal year: fiscal years end in different months, so the forward columns are not strictly comparable between companies. A low forward P/E says the estimates are high, not that they will be met. ' +
    'Earnings yield is earnings over price. There is no live forward P/E for the index; the dated one is below. Read on ' + ldate(V.asof) + '. ' + tag('live', 'Live: Yahoo Finance') + ' ' + tag('live', 'Live: FRED') + '</p>' + valRefBlock();
}

function capexRows() { return capexData().rows.filter(function (r) { return r.ratio != null; }).sort(function (a, b) { return b.ratio - a.ratio; }); }
function pct0(x) { return fx(x, 0) + '%'; }
function capexOdd() { return capexData().rows.filter(function (r) { return r.nm; }); }
function oddTxt(r) { return r.nm === 'negative' ? CO[r.sym] + '’s operating cash flow is negative (' + bn(r.ocf) + ') against ' + bn(r.capex) + ' of capex' : CO[r.sym] + '’s operating cash flow (' + bn(r.ocf) + ') is too small to set ' + bn(r.capex) + ' of capex against'; }
function capexTeaser() {
  var R = capexRows(), all = capexData().rows.length, odd = capexOdd();
  if (odd.length) return oddTxt(odd[0]) + '; ratios for ' + R.length + ' of ' + all + ' companies';
  return R.length ? CO[R[0].sym] + ' spends ' + pct0(R[0].ratio) + ' of its operating cash flow on capex; figures for ' + R.length + ' of ' + all + ' companies' : 'Not available in this snapshot';
}
function srcName(r) { return r.src === 'sec' ? 'SEC filings' : r.src === 'yahoo' ? 'Yahoo' : '–'; }
function capexBlock() {
  var C = capexData(), R = capexRows(), odd = capexOdd(), h = '';
  if (R.length || odd.length) {
    var over = R.filter(function (r) { return r.ratio > 100; });
    var lead = (odd.length ? odd.map(oddTxt).join('; ') + '. ' : '') + (R.length ? (odd.length ? 'Of the rest, ' : '') + CO[R[0].sym] + ' spent ' + pct0(R[0].ratio) + ' of its operating cash flow on capex in its latest twelve months reported' +
      (R.length > 1 ? '; ' + R.slice(1).map(function (r) { return CO[r.sym] + ' ' + pct0(r.ratio); }).join(', ') : '') + '.' : '');
    h += pq(lead, over.length || odd.length ? 'Above 100% the build-out costs more than the business brings in: the difference has to come from elsewhere, such as debt, cash already held, new shares or asset sales.' : 'All of them still pay for the build-out out of the cash the business brings in.');
    if (R.length) h += hbars(R.map(function (r) { return { l: CO[r.sym], v: Math.min(r.ratio, 200), t: pct0(r.ratio), c: r.ratio > 100 ? 'var(--alarm)' : '' }; }), { max: Math.min(200, Math.max(120, R[0].ratio)), mk: 100, lw: 110 });
    h += '<p class="fs">Capex as a share of operating cash flow, twelve months. The mark is 100%: beyond it capex exceeds the cash the business generates.</p>';
  } else h += missing('no source gave four consecutive quarters of cash flow for any of the companies.');
  h += table(['Company', ['Operating cash flow', 'r'], ['Capex', 'r'], ['Capex over cash flow', 'r'], ['Free cash flow', 'r'], ['Free cash flow over market value', 'r'], 'Twelve months to', 'Source'], C.rows.map(function (r) {
    if (r.nm) return ['<span class="hi">' + CO[r.sym] + '</span>', r.ocf < 0 ? '<span class="neg">' + bn(r.ocf) + '</span>' : bn(r.ocf), bn(r.capex), r.nm === 'negative' ? 'No ratio: cash flow negative' : 'No ratio: cash flow too small',
      '<span class="neg">' + bn(r.fcf) + '</span>', nv(r.fcf_yield, function (x) { return p1(x) + '%'; }), ldate(r.period), srcName(r)];
    if (!r.src) return ['<span class="hi">' + CO[r.sym] + '</span>', '–', '–', 'Not available', '–', '–', '–', '–'];
    return ['<span class="hi">' + CO[r.sym] + '</span>', bn(r.ocf), bn(r.capex), nv(r.ratio, pct0), r.fcf < 0 ? '<span class="neg">' + bn(r.fcf) + '</span>' : bn(r.fcf), nv(r.fcf_yield, function (x) { return p1(x) + '%'; }), ldate(r.period),
      srcName(r) + (r.warn ? ' <small class="mute">SEC and Yahoo differ by ' + fx(r.check_pct, 1) + '%</small>' : r.check_pct != null ? ' <small class="mute">Yahoo within ' + fx(r.check_pct, 1) + '%</small>' : r.src === 'sec' ? ' <small class="mute">Not cross-checked</small>' : '')]; }), { min: 860 });
  var none = C.rows.filter(function (r) { return !r.src; }).map(function (r) { return CO[r.sym]; });
  return h + '<p class="note">' + (none.length ? andList(none) + ': not available, because no source has four consecutive quarters. ' : '') + 'Capex is purchases of property and equipment as each company reports it; assets taken on finance leases are not in it, so the true spend is higher. ' +
    'Twelve months to each company’s latest reported quarter. Figures as filed with the SEC where the row says so, cross-checked against Yahoo when Yahoo has the same four quarters; Yahoo alone otherwise. Operating cash flow, capex and free cash flow are each rounded on their own, so a difference can be $0.1bn off. ' + tag('live', 'Live: SEC') + ' ' + tag('live', 'Live: Yahoo Finance') + '</p>';
}

function liqTeaser() {
  var L = liqData();
  return L ? '$' + fx(L.net, 2) + ' trillion on ' + ldate(L.date, false) + (L.d4w != null ? '; ' + (L.d4w < 0 ? 'down' : 'up') + ' $' + fx(Math.abs(L.d4w), 1) + ' billion in four weeks' : '') : 'Not available in this snapshot';
}
function liqBlock() {
  var L = liqData();
  if (!L) return missing('the Fed’s balance-sheet series could not be read, or failed the unit check.');
  var d = L.w, n = d.length, vals = d.map(function (p) { return p[1]; }), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
  function mv(x) { return (x < 0 ? '−' : '+') + '$' + fx(Math.abs(x), 1) + ' billion'; }
  var h = fig('liq', 'Fed net liquidity is $' + fx(L.net, 2) + ' trillion' + (L.d4w != null ? ', ' + (Math.abs(L.d4w) < 0.05 ? 'unchanged' : (L.d4w < 0 ? 'down' : 'up') + ' $' + fx(Math.abs(L.d4w), 1) + ' billion') + ' in four weeks' : ''), { h: 250,
    sub: 'Weekly, Wednesday levels, ' + n + ' weeks to ' + ldate(L.date) + ', in trillions of dollars. This chart does not change with the period. ' + tag('live', 'Live: FRED'),
    q: pq('The Fed’s balance sheet is $' + fx(L.walcl, 2) + ' trillion; less the Treasury’s account ($' + fx(L.tga, 2) + ' trillion) and reverse repo ($' + fx(L.rrp * 1000, 0) + ' billion), $' + fx(L.net, 2) + ' trillion remains.',
      'It is a commonly watched gauge of dollar liquidity, wider than bank reserves: it also holds notes in circulation. Change over four weeks: ' + (L.d4w == null ? 'not available' : mv(L.d4w)) + '; over thirteen weeks: ' + (L.d13w == null ? 'not available' : mv(L.d13w)) + '. Risk assets tend to do better when it rises than when it falls; it is one factor among several.'),
    legend: [['Net liquidity, $ trillion', 'var(--c1)']],
    opt: function () { var k = tok(), yr = niceRange(lo, hi, 0.04); return lineOpt({ x: d.map(function (p) { return dShort(p[0]); }), xl: d.map(function (p) { return ldate(p[0]); }), ticks: ticks(n, 5), min: yr[0], max: yr[1], step: yr[2], right: 56,
      yfmt: function (y) { return y.toFixed(2); }, vfmt: function (x) { return '$' + x.toFixed(3) + ' trillion'; },
      series: [{ name: 'Net liquidity', data: vals, color: k.c1, width: 2.25, dot: true, end: function (x) { return '$' + x.toFixed(2) + 'tn'; } }] }); },
    tbl: tblOf('Week to', d.map(function (p) { return ldate(p[0]); }), [{ name: 'Net liquidity, $ trillion', data: vals }], function (x) { return x.toFixed(3); }) });
  return h + '<p class="note">Net liquidity is the Fed’s total assets minus the Treasury’s account at the Fed minus overnight reverse repo, the first two read on the same Wednesday and reverse repo on that day or the last session before it. It is a rough gauge, not an official statistic.</p>';
}

function euroTeaser() {
  var E = euroData(), R = LIVE.rates;
  return (E.bund10 != null ? '10-year Bund ' + p2(E.bund10) : 'Bund yields not available') + (E.real != null ? '; euro cash after inflation ' + sgn(E.real, 2, ' pt') : '') + (R ? '; US two-year ' + fx(R.gap, 2) + ' pt over Germany’s' : '');
}
function euroBlock() {
  var E = euroData(), R = LIVE.rates, rows = [];
  rows.push(['Euro-area inflation, 12 months', nv(E.hicp, p2), E.hicp_month ? ldate(E.hicp_month) : '–', 'FRED']);
  rows.push(['ECB deposit rate', nv(E.dfr, p2), E.dfr_date ? ldate(E.dfr_date) : '–', 'FRED']);
  rows.push(['Euro overnight rate (€STR)', E.estr == null ? '–' : fx(E.estr, 3) + '%', E.estr_date ? ldate(E.estr_date) : '–', 'FRED']);
  rows.push(['Euro cash after inflation', E.real == null ? '–' : chg(E.real, 2, ' pt'), '–', 'Overnight rate minus inflation']);
  rows.push(['German two-year yield', nv(E.bund2, p2), E.bund_date ? ldate(E.bund_date) : '–', 'Bundesbank']);
  rows.push(['German 10-year yield', nv(E.bund10, p2), E.bund_date ? ldate(E.bund_date) : '–', 'Bundesbank']);
  rows.push(['10-year over two-year, Germany', E.slope == null ? '–' : sgn(E.slope, 2, ' pt'), '–', 'Difference']);
  if (R) { rows.push(['US two-year yield', p2(R.us2), ldate(R.date), 'FRED']); rows.push(['German two-year yield that day', p2(R.de2), ldate(R.date), 'Bundesbank']); rows.push(['US two-year over Germany’s', sgn(R.gap, 2, ' pt'), ldate(R.date), 'Last day both have']); }
  var h = E.real != null ? pq('Euro cash earns ' + fx(E.estr, 2) + '% overnight while prices rise ' + p2(E.hicp) + ': ' + fx(Math.abs(E.real), 2) + ' points ' + (E.real < 0 ? 'lost' : 'gained') + ' a year after inflation.' + (E.bund10 != null ? ' A 10-year Bund pays ' + p2(E.bund10) + '.' : ''),
    (R ? 'Two-year money pays ' + fx(R.gap, 2) + ' points more in dollars than in euros; a wider gap tends to favour the dollar, among other factors. ' : '') + (E.hicp_month ? 'The inflation figure is FRED’s for ' + ldate(E.hicp_month) : 'The inflation figure is FRED’s latest') + ' and lags by a month or more' + (refRow('euro', 'hicp_flash') ? '; a newer flash estimate is in the table below.' : '.')) : '';
  if (E.bund2 == null && E.bund10 == null) h += missing('the Bundesbank’s daily Bund yields could not be read.');
  if (!R) h += missing('the two-year gap between the United States and Germany.');
  return h + table(['Reading', ['Value', 'r'], 'Date', 'Source'], rows, { min: 560 }) + '<p class="note">German yields are the Bundesbank’s daily estimates from listed federal securities. ' +
    tag('live', 'Live: Bundesbank') + ' ' + tag('live', 'Live: FRED') + '</p>' + euroRefBlock();
}
