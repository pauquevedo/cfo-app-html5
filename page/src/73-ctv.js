// Connected TV: the dated analysis (analysis.json, "ctv"), one stock (Magnite, the listed CTV sell-side platform, from the
// live price and valuation data) and two CTV headlines (picked from the ad-tech news feed). Nothing here is a sample:
// a block whose data is missing says so and is left out.
var CTV_STOCK = 'MGNI';
var CTV_RE = /\bctv\b|connected tv|streaming tv|streaming ads?|\bavod\b|\broku\b/i;
function ctvA() { return ANA && ANA.ctv ? ANA.ctv : null; }
function ctvSrcs(ids) { return srcs(ids); }

// Two headlines: the best-weighted one about a listed company, and the newest trade-press one about the industry (a picture preferred).
function ctvNews() {
  var all = adNewsItems().filter(function (i) { return (i.topic === 'CTV' || CTV_RE.test(i.title)) && i.w >= 0.9; });
  function byDate(a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }
  var co = all.filter(function (i) { return i.co && !/^(Google|Meta|Amazon)$/.test(i.co); }).sort(function (a, b) { return (b.w - a.w) || byDate(a, b); })[0];
  var ind = all.filter(function (i) { return !i.co && i !== co; }).sort(function (a, b) { return (!!b.img - !!a.img) || byDate(a, b); })[0];
  return [co, ind].filter(Boolean);
}

function ctvKpis(A) {
  return stats((A.kpis || []).map(function (k) {
    var v = k.v;
    if (k.cv != null && k.tot) v = (k.cv / k.tot * 100).toFixed(1) + '%';
    return { l: esc(k.l), v: esc(v), s: esc(k.s) + ctvSrcs(k.src) };
  }));
}

function ctvReading(A) {
  var h = '<div class="reading rd-ad"><div class="rd-top"><h3 class="ft ft-l">What the numbers say, and what we read into them</h3></div><div class="rd-grid">';
  (A.points || []).forEach(function (p) {
    h += '<div class="rd-c"><h4>' + esc(p.h) + '</h4><p>' + esc(p.fact) + ctvSrcs(p.src) + '</p><p class="note"><b>Reading.</b> ' + esc(p.read) + '</p></div>';
  });
  return h + '</div><p class="note">Written by ' + esc(ANA.author) + ' on ' + ldate(A.asof) + ' from the sources linked in each box; the “Reading” lines are interpretation, the rest is reported figures. Not investment advice.</p></div>';
}

// The stock: Magnite against the other listed ad-tech companies and the S&P 500, over the fixed windows of the data file.
var CTV_WIN = [['w', '7 days'], ['m', '30 days'], ['m3', '3 months'], ['ytd', 'Year to date'], ['y1', '1 year']];
function ctvStock(S) {
  var a = asset(CTV_STOCK), sp = asset('SPY');
  if (!a || !a.ch) return '<div class="stack-s"><h3 class="ft ft-l">The stock</h3><p class="fs">Magnite’s prices are not in the data file yet. They arrive with the next daily run.</p></div>';
  var peers = adPeers().filter(function (x) { return x.id !== CTV_STOCK && x.ch; });
  function avgW(k) { var xs = peers.map(function (x) { return x.ch[k]; }).filter(fin); return xs.length ? xs.reduce(function (s, x) { return s + x; }, 0) / xs.length : null; }
  var rows = [[ '<b>Magnite</b>' ].concat(CTV_WIN.map(function (w) { return chgOr(a.ch[w[0]]); })),
    [ 'Other listed ad tech, equal weight (' + peers.length + ')' ].concat(CTV_WIN.map(function (w) { return chgOr(avgW(w[0])); }))];
  if (sp && sp.ch) rows.push([ 'S&P 500' ].concat(CTV_WIN.map(function (w) { return chgOr(sp.ch[w[0]]); })));
  var y1 = a.ch.y1, py = avgW('y1'), sy = sp && sp.ch ? sp.ch.y1 : null;
  var title = fin(y1) && fin(py) ? 'Magnite ' + moved(y1) + ' in a year, against ' + adSg(py) + ' for the other ad-tech stocks' + (fin(sy) ? ' and ' + adSg(sy) + ' for the S&P 500' : '') : 'Magnite against the market';
  var h = '<div class="stack-s"><h3 class="ft ft-l">' + title + '</h3><p class="fs">Magnite (MGNI) is the largest independent sell-side platform for connected TV; more than half of what it keeps from ad sales now comes from CTV. It closed at $' + a.last.toFixed(2) + ' on ' + ldate(a.last_date) + '. ' + tag('live', 'Live: Yahoo Finance') + '</p>' +
    table(['Change over', ['7 days', 'r'], ['30 days', 'r'], ['3 months', 'r'], ['Year to date', 'r'], ['1 year', 'r']], rows, { min: 560, cls: 't-lab' }) +
    '<p class="note">Share price change with dividends, local currency (US dollars). Ad-tech peers are the listed companies on the AdTech tab, Entravision not included.</p></div>';
  return h;
}

// Two years of weekly closes, set to 100: Magnite against the companies it sells next to, and the market.
function ctvLine() {
  var ids = [['MGNI', 'Magnite', '#7a4ce2', 3], ['TTD', 'The Trade Desk', '#00a37a', 1.75], ['APP', 'AppLovin', '#257de0', 1.75], ['PUBM', 'PubMatic', '#e6a100', 1.75], ['SPY', 'S&P 500', null, 1.75]];
  var sel = ids.map(function (r) { var a = asset(r[0]); return a && a.weekly && a.weekly.length > 20 ? { a: a, n: r[1], c: r[2], w: r[3] } : null; }).filter(Boolean);
  if (sel.length < 2 || !asset(CTV_STOCK)) return '';
  var start = sel.map(function (s) { return s.a.weekly[0][0]; }).sort().pop(), cut = new Date(Date.parse(LIVE.asof_utc) - 730 * 864e5).toISOString().slice(0, 10);
  if (cut > start) start = cut;
  var dates = {}; sel.forEach(function (s) { s.a.weekly.forEach(function (w) { if (w[0] >= start) dates[w[0]] = 1; }); });
  var x = Object.keys(dates).sort();
  var ser = sel.map(function (s) {
    var m = {}; s.a.weekly.forEach(function (w) { m[w[0]] = w[1]; });
    var base = null, last = null;
    var data = x.map(function (d) { var v = m[d]; if (v == null) return null; if (base == null) base = v; last = v / base * 100; return +(last).toFixed(1); });
    return { name: s.n, data: data, color: s.c, width: s.w, last: last, end: function (v) { return s.n + ' ' + v.toFixed(0); } };
  });
  var mg = ser[0], tt = ser.filter(function (s) { return s.name === 'The Trade Desk'; })[0];
  var lo = 1e9, hi = -1e9; ser.forEach(function (s) { s.data.forEach(function (v) { if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }); });
  var yr = niceRange(0, Math.max(hi, 100), 0.06); yr[0] = 0;
  var title = tt && fin(tt.last) ? 'Over two years Magnite went from 100 to ' + mg.last.toFixed(0) + ' while The Trade Desk went to ' + tt.last.toFixed(0) : 'Magnite over two years, set to 100';
  return fig('ctvline', title, { hx: 'h3', big: 1, h: 380,
    sub: 'Weekly closes, each set to 100 on ' + ldate(x[0]) + '. Above 100 means up since then. Local currency. ' + tag('live', 'Live: Yahoo Finance'),
    opt: function () { var k = tok(); ser[ser.length - 1].color = k.ink;
      return lineOpt({ x: x.map(function (d) { return MONS[+d.slice(5, 7) - 1] + ' ' + d.slice(2, 4); }), xl: x.map(function (d) { return ldate(d); }), ticks: ticks(x.length, 6), min: yr[0], max: yr[1], step: yr[2], right: 130,
        yfmt: function (y) { return y; }, vfmt: function (v) { return v.toFixed(0); }, refs: [{ y: 100 }], series: ser }); },
    tbl: tblOf('Week', x.map(function (d) { return ldate(d); }), ser.map(function (s) { return { name: s.name, data: s.data }; }), function (v) { return v.toFixed(0); }) });
}

// Valuation and growth: Magnite next to the middle ad-tech company and The Trade Desk, the other large DSP/SSP name.
function ctvVal() {
  var V = LIVE && LIVE.adtech_val; if (!V || !V.stocks) return '';
  var m = V.stocks.filter(function (r) { return r.sym === CTV_STOCK; })[0]; if (!m) return '';
  var peers = V.stocks.filter(function (r) { return r.sym !== CTV_STOCK && r.sym !== 'EVC'; }), td = V.stocks.filter(function (r) { return r.sym === 'TTD'; })[0];
  function x(v) { return fin(v) ? v.toFixed(1) + '×' : '–'; }
  function p(v) { return fin(v) ? chg(v, 0) : '–'; }
  function med(f) { return medianOf(peers.map(f).filter(fin)); }
  var r40 = function (r) { return fin(r.rev_g) && fin(r.fcf_m) ? r.rev_g + r.fcf_m : null; };
  function row(n, r) { return [n, fin(r.mcap) ? '$' + r.mcap.toFixed(1) + 'bn' : '–', x(r.pe_fwd), x(r.ev_rev), x(r.ev_ebitda), p(r.rev_g), p(r.fcf_m), p(r40(r))]; }
  var body = [row('<b>Magnite</b>', m)];
  if (td) body.push(row('The Trade Desk', td));
  body.push(['Median of the other ' + peers.length + ' listed ad-tech companies', '–', x(med(function (r) { return r.pe_fwd; })), x(med(function (r) { return r.ev_rev; })), x(med(function (r) { return r.ev_ebitda; })), p(med(function (r) { return r.rev_g; })), p(med(function (r) { return r.fcf_m; })), p(med(r40))]);
  var mp = med(function (r) { return r.pe_fwd; });
  var title = fin(m.pe_fwd) && fin(mp) ? 'The market pays ' + m.pe_fwd.toFixed(1) + '× next year’s earnings for Magnite, against ' + mp.toFixed(1) + '× for the middle ad-tech company' : 'Magnite’s valuation and growth';
  return '<div class="stack-s"><h3 class="ft ft-l">' + title + '</h3><p class="fs">Company figures from Yahoo Finance, ' + sdate(V.asof) + '; last twelve months unless the column says otherwise. Revenue growth plus free-cash-flow margin above 40 is the usual bar for a healthy software business.</p>' +
    table(['Company', ['Market value', 'r'], ['P/E, next year', 'r'], ['EV / sales', 'r'], ['EV / EBITDA', 'r'], ['Revenue growth', 'r'], ['FCF margin', 'r'], ['Growth + FCF margin', 'r']], body, { min: 760, cls: 't-lab' }) + '</div>';
}

function ctvWatch(A) {
  if (!A.watch || !A.watch.length) return '';
  return '<div class="stack-s"><h3 class="ft ft-l">What to watch in the next three to six months</h3><ol class="plain">' + A.watch.map(function (w) { return '<li>' + esc(w.t) + ctvSrcs(w.src) + '</li>'; }).join('') + '</ol></div>';
}

function ctvSection(S, v) {
  var A = ctvA(), h = '<section class="sec wrap" id="ctv">' + secHead(S, 'ctv', 'Connected TV', (LIVE ? tag('live', 'Live, closes to ' + ldate(pxDate())) : tag('sample', 'Not loaded')) + (A ? tag('ref', 'Dated research, ' + ldate(A.asof)) : ''), { fixed: 'Fixed windows; the Period menu does not apply', noToggle: 1 }) + '<div class="stack">';
  if (!A) h += '<p class="fs">The connected-TV analysis could not be loaded.</p>';
  else h += '<div class="stack-s"><h3 class="ft lead">' + esc(A.lead) + '</h3><p class="fs fs-l">' + esc(A.sub) + '</p>' + ctvKpis(A) + '</div>' + ctvReading(A);
  if (LIVE && hasAssets()) h += ctvStock(S) + ctvLine() + ctvVal();
  var news = ctvNews();
  h += '<div class="stack-s"><h3 class="ft ft-l">' + (news.length ? 'Two CTV headlines' : 'CTV headlines') + '</h3>' + (news.length ? adNewsList(news, Date.now()) : '<p class="fs">No connected-TV headline from the ad-tech feeds yet. They arrive with the next daily run.</p>') +
    '<p class="note">Picked from the AdTech news feeds: the best-weighted CTV headline about a listed company, and the newest trade-press CTV headline about the industry. All headlines are on the AdTech news tab.</p></div>';
  if (A) h += ctvWatch(A);
  h += '<p class="note">Prices and company figures: Yahoo Finance. Market sizes, results and deals: the sources linked in each box, with their dates. Not investment advice.</p>';
  return h + '</div></section>';
}
