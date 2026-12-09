// Page views: title band with the thermal strip, window bar, markets, temperature, news, macro, footer.
var INTRO = true;
var HEAT = [[0, 51, 140, 237], [30, 62, 100, 178], [46, 44, 60, 108], [58, 160, 96, 58], [68, 232, 119, 42], [80, 236, 92, 74], [90, 239, 61, 143], [100, 255, 118, 180]];
function heatCss(v) {
  v = Math.max(0, Math.min(100, v));
  for (var i = 1; i < HEAT.length; i++) if (v <= HEAT[i][0]) {
    var a = HEAT[i - 1], b = HEAT[i], t = (v - a[0]) / (b[0] - a[0]);
    return 'rgb(' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ',' + Math.round(a[3] + (b[3] - a[3]) * t) + ')';
  }
  return 'rgb(255,118,180)';
}
function heatGradient() { return 'linear-gradient(90deg,' + HEAT.map(function (s) { return 'rgb(' + s[1] + ',' + s[2] + ',' + s[3] + ') ' + s[0] + '%'; }).join(',') + ')'; }
function zoneOf(v) { return v < 30 ? { name: 'Cold', tone: 'cool' } : v < 60 ? { name: 'Neutral', tone: 'neutral' } : v < 80 ? { name: 'Hot', tone: 'warm' } : { name: 'Extreme', tone: 'alarm' }; }
function zoneColor(k, v) { return v < 30 ? k.cool : v < 60 ? k.neutral : v < 80 ? k.warm : k.alarm; }
function zonePieces(k) { return [{ lt: 30, color: k.cool }, { gte: 30, lt: 60, color: k.neutral }, { gte: 60, lt: 80, color: k.warm }, { gte: 80, color: k.alarm }]; }
function fitAxis(lo, hi) {
  var span = hi - lo, st = [1, 2, 5, 10, 20, 25, 50].filter(function (s) { return span / s <= 6; })[0] || 50;
  return [Math.max(0, Math.floor(lo / st) * st), Math.min(100, Math.ceil(hi / st) * st), st];
}
var PER = { y: 'in the last session', w: 'over the past week', m: 'over the past month', q: 'this quarter', ytd: 'this year' };
function perTxt(S) { return S.win === 'all' ? 'since ' + (S.start === '2022' ? 'November 2022' : 'January 2025') : PER[S.win]; }
function jumpTo(id) { var el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
function openDive(o) {
  C.setState(o);
  var el = document.getElementById('dives'); if (!el) return;
  var r = el.getBoundingClientRect(); if (r.top < 0 || r.top > window.innerHeight * 0.6) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function coBtn(c, extra) { return btn(function () { openDive({ co: c.t, tab: 'companies' }); }, 'lk', esc(c.name) + (extra === false ? '' : ' <small>' + esc(extra || c.t) + '</small>'), 'co-' + c.t); }

// ---------- derived numbers for the top of the page ----------
function derive(S, v) {
  var cos = v.cos, mean = v.mean, LY = ['energy', 'chips', 'infra', 'apps'], D = {};
  var ok = cos.filter(function (c) { return Number.isFinite(c.chg); }), ma = cos.filter(function (c) { return Number.isFinite(c.ma); });
  D.n = cos.length; D.basket = mean(cos); D.maN = ma.length; D.above = ma.filter(function (c) { return c.ma > 0; }).length;
  D.breadth = ma.length ? Math.round(D.above / ma.length * 100) : null;
  D.layers = LY.map(function (L) { var xs = cos.filter(function (c) { return c.layer === L; }); return { id: L, name: v.LN[L], chg: mean(xs), n: xs.length, above: xs.filter(function (c) { return c.ma > 0; }).length }; });
  D.regions = v.regs.map(function (R) { var xs = cos.filter(function (c) { return c.reg === R; }); return { id: R, name: v.RN[R], short: v.RS[R], chg: mean(xs), n: xs.length }; });
  D.matrix = LY.map(function (L) {
    return { id: L, name: v.LN[L], all: mean(cos.filter(function (c) { return c.layer === L; })), cells: v.regs.map(function (R) { var xs = ok.filter(function (c) { return c.layer === L && c.reg === R; }); return { n: xs.length, v: xs.length >= 3 ? mean(xs) : null }; }) };
  });
  D.subs = v.subs.map(function (s) { return { name: s.name, chg: s.chg, n: cos.filter(function (c) { return c.sub === s.k; }).length }; }).filter(function (s) { return s.n; });
  D.up = v.sorted.slice(0, 5); D.down = v.sorted.slice(-5).reverse();
  D.paths = LIVE ? basketPaths(S, cos) : null;
  return D;
}
function heroText(S, v, D) {
  if (!LIVE) return { h: v.headline, dek: v.verdict };
  var b = D.basket, per = perTxt(S), longw = S.win === 'q' || S.win === 'ytd' || S.win === 'all', head;
  if (Math.abs(b) < 0.05) head = 'AI stocks are flat ' + per;
  else if (longw) head = 'AI stocks are ' + (b > 0 ? 'up ' : 'down ') + big(b) + '% ' + per;
  else head = 'AI stocks ' + (b > 0 ? 'rose ' : 'fell ') + big(b) + '% ' + per;
  if (D.breadth != null) head += (D.breadth < 30 ? '; only ' + D.above + ' of ' + D.maN + ' still trade' : '; ' + D.above + ' of ' + D.maN + ' trade') + ' above their 200-day average';
  var ly = D.layers.slice().sort(function (a, c) { return c.chg - a.chg; }), rg = D.regions.slice().sort(function (a, c) { return c.chg - a.chg; });
  var RNP = { us: 'the United States', eu: 'Europe', cn: 'China and Hong Kong', as: 'the rest of Asia' }, M = LIVE.macro;
  var n1 = function (x) { return num(x, dg(x)); }, dek = ly[0].name + ' did best (' + n1(ly[0].chg) + ') and ' + ly[ly.length - 1].name.toLowerCase() + ' worst (' + n1(ly[ly.length - 1].chg) + '). By region, ' + RNP[rg[0].id] + ' led (' + n1(rg[0].chg) + ') and ' + RNP[rg[rg.length - 1].id] + ' trailed (' + n1(rg[rg.length - 1].chg) + ').';
  var cmed = medianOf(v.cos.map(function (c) { return c.chg; }));
  if (fin(cmed) && Math.abs(b - cmed) > Math.max(10, Math.abs(b) * 0.25)) dek = 'That figure is the average of ' + D.n + ' stocks and a few of them carry it: the median stock is ' + (cmed >= 0 ? 'up ' : 'down ') + Math.abs(cmed).toFixed(dg(cmed)) + '%. ' + dek;
  if (M.vix && M.hy && M.y10) dek += ' The VIX stands at ' + M.vix.last.toFixed(1) + ', the high-yield spread at ' + M.hy.last.toFixed(2) + '% and the 10-year Treasury yield at ' + M.y10.last.toFixed(2) + '%.';
  return { h: head, dek: dek };
}

// ---------- title band ----------
function thermalStrip(S) {
  var n = TEMP.n, L = n - 1, W = n / 5, i, rects = '', pts = [];
  for (i = 0; i < n; i += 5) { var seg = TEMP.idx.slice(i, i + 5), m = seg.reduce(function (a, b) { return a + b; }, 0) / seg.length; rects += '<rect x="' + (i / 5) + '" y="0" width="1.04" height="100" fill="' + heatCss(m) + '"/>'; }
  for (i = 0; i < n; i += 2) pts.push((i / 5).toFixed(2) + ',' + (100 - TEMP.idx[i]).toFixed(1));
  pts.push((L / 5).toFixed(2) + ',' + (100 - TEMP.idx[L]).toFixed(1));
  var th = [[80, 'Extreme above 80'], [60, 'Hot above 60'], [30, 'Cold below 30']];
  var yrs = [2023, 2024, 2025, 2026].map(function (y) { return '<span style="left:' + (tFirst(y, 0, 1) / L * 100).toFixed(2) + '%">' + y + '</span>'; }).join('');
  var wn = { y: 'the last session', w: 'the last 7 days', m: 'the last 30 days', q: 'the quarter to date', ytd: 'the year to date', all: 'the whole cycle' }[S.win];
  var h = '<figure class="strip"><figcaption><span>The index week by week since ChatGPT launched on 30 Nov 2022. Each stripe is one week, coloured by its reading; the line is the daily index.</span><span>White bar below: ' + wn + '</span></figcaption>';
  h += '<div class="strip-p" id="strip"><svg viewBox="0 0 ' + W.toFixed(2) + ' 100" preserveAspectRatio="none" role="img" aria-label="AI Temperature since November 2022, weekly stripes from cool to hot with the daily index line">' + rects;
  h += th.map(function (t) { return '<line x1="0" x2="' + W.toFixed(2) + '" y1="' + (100 - t[0]) + '" y2="' + (100 - t[0]) + '" stroke="rgba(255,255,255,.3)" stroke-width="1" vector-effect="non-scaling-stroke"/>'; }).join('');
  h += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="rgba(11,31,75,.55)" stroke-width="5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><polyline points="' + pts.join(' ') + '" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>';
  h += th.map(function (t) { return '<span class="th' + (t[0] < 50 ? ' lo' : '') + '" style="top:' + (100 - t[0]) + '%">' + t[1] + '</span>'; }).join('');
  h += '<span class="dot" style="top:' + (100 - TEMP.idx[L]).toFixed(1) + '%"></span><span class="dot-l" style="top:' + (100 - TEMP.idx[L]).toFixed(1) + '%">' + Math.round(TEMP.idx[L]) + '</span><div class="sx" hidden></div><div class="stip" hidden></div></div>';
  h += '<div class="strip-x"><i class="wb" style="left:' + (tBase(S) / L * 100).toFixed(2) + '%"></i>' + yrs + '</div></figure>';
  return h;
}
function kpiRow(S, v, D) {
  var K = [], wl = v.winLabel, G = LIVE && LIVE.gauges, M = LIVE && LIVE.macro, k = LIVE ? lkey(S) : null;
  function vals(a) { return a.map(function (p) { return p[1]; }); }
  if (LIVE) {
    K.push({ l: 'AI basket, ' + D.n + ' stocks', v: num(D.basket, Math.abs(D.basket) >= 100 ? 0 : 1), s: wl, sp: D.paths ? D.paths.all : null });
    if (D.breadth != null) K.push({ l: 'Above 200-day average', v: D.breadth + '%', s: D.above + ' of ' + D.maN + ' stocks', meter: D.breadth });
    if (G.semis_vs_spx) K.push({ l: 'Chips against S&P 500', v: num(G.semis_vs_spx.ch[k]), s: wl, sp: vals(lGauge('semis_vs_spx', S)) });
    if (M.vix && G.vix) K.push({ l: 'VIX', v: M.vix.last.toFixed(1), s: M.vix.m30 == null ? '' : num(M.vix.last - M.vix.m30, 1, '') + ' in 30 days', sp: vals(G.vix.daily) });
    if (M.hy && G.hy) K.push({ l: 'High-yield spread', v: M.hy.last.toFixed(2) + '%', s: M.hy.m30 == null ? '' : num((M.hy.last - M.hy.m30) * 100, 0, ' bp') + ' in 30 days', sp: vals(G.hy.daily) });
    if (M.y10) K.push({ l: '10-year Treasury', v: M.y10.last.toFixed(2) + '%', s: M.y10.m30 == null ? '' : num((M.y10.last - M.y10.m30) * 100, 0, ' bp') + ' in 30 days', sp: vals(M.y10.monthly.slice(-13)) });
  } else v.sparks.forEach(function (s) { K.push({ l: s.name, v: s.chg, s: wl }); });
  var h = '<dl class="kpis">' + each(K, function (x) {
    return '<div class="kpi"><dt>' + x.l + '</dt><dd>' + x.v + '</dd><small>' + (x.s || '&nbsp;') + '</small>' + (x.meter != null ? '<div class="meter"><i style="width:' + x.meter + '%"></i></div>' : x.sp ? spark(x.sp) : '') + '</div>';
  }) + '</dl>';
  return h;
}
function bandView(S, v, D) {
  var L = TEMP.n - 1, t = TEMP.idx[L], z = zoneOf(t), dT = t - TEMP.idx[tBase(S)], HT = heroText(S, v, D), bnd = TEMP.band[L];
  var since = { y: 'since the previous session', w: 'in 7 days', m: 'in 30 days', q: 'this quarter', ytd: 'this year', all: 'since the cycle began' }[S.win];
  var st = LIVE ? 'Prices to ' + ldate(pxDate()) + '. Snapshot taken ' + LIVE.asof_utc.slice(11, 16) + ' UTC on ' + dShort(LIVE.asof_utc.slice(0, 10)) + '.' : '';
  var h = '<header class="band' + (INTRO ? ' intro' : '') + '"><div class="wrap">';
  h += '<div class="mast"><div class="brand">AI Cycle Monitor</div><div class="mast-r"><span role="status">' + (LIVE_MSG || st) + '</span>' + btn(v.doUpdate, 'b', 'Refresh data', 'refresh') + btn(function () { C.setState({ brief: true }); window.scrollTo(0, 0); }, 'b b-p', 'One-page brief', 'brief') + '</div></div>';
  h += '<div class="hero"><div><h1>' + HT.h + '</h1><p class="dek">' + HT.dek + (LIVE && lagNote() ? ' ' + esc(lagNote()) : '') + '</p><p class="tgs">';
  h += LIVE ? tag('live', 'Live: prices of ' + D.n + ' stocks, US macro' + (NEWS ? ', news' : '')) + tag('sample', 'Sample: temperature index, model analysis, company financials')
    : tag('sample', LIVE_ERR ? 'The data file could not be loaded, so every number on this page is a sample' : 'Sample numbers');
  h += '</p></div><div class="read"><div class="read-h"><span>AI Temperature</span>' + tag('sample', 'Sample values') + '</div>';
  h += '<div class="read-m"><span class="read-n">' + Math.round(t) + '</span><div><div class="read-z"><i style="background:' + heatCss(t) + '"></i>' + z.name + '</div><div class="read-s">out of 100, likely range ' + Math.round(t - bnd) + ' to ' + Math.round(t + bnd) + '</div><div class="read-s">' + dlt(dT, 1, '', true) + ' ' + since + '</div></div></div>';
  h += '<div><div class="scale" style="background:' + heatGradient() + '"><i class="rng" style="left:' + (t - bnd).toFixed(1) + '%;width:' + (2 * bnd).toFixed(1) + '%"></i><i class="mk" style="left:' + t.toFixed(1) + '%"></i></div>';
  h += '<div class="scale-l"><span style="left:0">0</span><span style="left:30%">30</span><span style="left:60%">60</span><span style="left:80%">80</span><span style="left:100%">100</span></div>';
  h += '<div class="scale-l z"><span style="left:15%">Cold</span><span style="left:45%">Neutral</span><span style="left:70%">Hot</span><span style="left:90%">Extreme</span></div></div></div></div>';
  h += thermalStrip(S) + kpiRow(S, v, D);
  if (LIVE) h += '<p class="kpi-n">Trend lines: the basket and the chip ratio over the selected window; VIX, spread and yield over the last 12 months.</p>';
  return h + '</div></header>';
}
function barView(S, v) {
  var h = '<nav class="bar" aria-label="Time window and sections"><div class="wrap"><div class="seg" role="group" aria-label="Time window">' + each(v.wins, function (w) { return btn(w.pick, 'sg', w.label, 'win-' + w.id, w.on); }) + '</div>';
  if (S.win === 'all') h += '<label>Cycle starts <select id="start"><option value="2022"' + (S.start === '2022' ? ' selected' : '') + '>30 Nov 2022, ChatGPT launch</option><option value="2025"' + (S.start === '2025' ? ' selected' : '') + '>1 Jan 2025</option></select></label>';
  else h += '<span class="rng">' + v.winRange + '</span>';
  h += btn(function () { C.setState({ nav: !C.state.nav }); }, 'b jmenu', S.nav ? 'Close' : 'Sections', 'secs', !!S.nav);
  h += '<div class="jump' + (S.nav ? ' open' : '') + '">' + each([['markets', 'Markets'], ['temperature', 'Temperature'], ['news', 'News'], ['evc', 'Entravision'], ['cash', 'Cash and bonds'], ['compare', 'Side by side'], ['dives', 'Deep dives'], ['macro', 'US macro']], function (j) {
    return btn(function () { if (C.state.nav) { C.setState({ nav: false }); setTimeout(function () { jumpTo(j[0]); }, 40); } else jumpTo(j[0]); }, 'jp', j[1], 'j-' + j[0]); }) + '</div></div></nav>';
  return h;
}

// ---------- markets ----------
function layerMiniOpt(P, id, name, yr) {
  var k = tok(), n = P.dates.length;
  function r2(x) { return x == null ? null : +x.toFixed(2); }
  return lineOpt({ x: P.dates.map(P.daily ? dShort : dMon), xl: P.dates.map(function (d) { return ldate(d); }), ticks: [0, n - 1], min: yr[0], max: yr[1], step: yr[2], right: 12, top: 10,
    yfmt: function (y) { return num(y - 100, 0); }, vfmt: function (y) { return num(y - 100); },
    series: [{ name: 'All stocks', data: P.all.map(r2), color: k.cx, width: 1.5 }, { name: name, data: P.by[id].map(r2), color: k.c1, width: 2.25, dot: true }], refs: [{ y: 100 }] });
}
function isDark() { var t = document.documentElement.getAttribute('data-theme'); return t ? t === 'dark' : !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); }
function tint(x, mx) {
  if (x == null) return '';
  var a = Math.min(1, Math.abs(x) / mx), dark = isDark(), p = Math.round(10 + a * (dark ? 72 : 62));
  return 'background:color-mix(in srgb,var(--' + (x >= 0 ? 'cool' : 'alarm') + ') ' + p + '%,var(--paper));color:' + (dark && p > 52 ? '#fff' : 'var(--ink)');
}
function marketsSection(S, v, D) {
  var ly = D.layers.slice().sort(function (a, b) { return b.chg - a.chg; }), best = ly[0], worst = ly[ly.length - 1], per = perTxt(S);
  var h = '<section class="sec wrap" id="markets"><div class="sh"><h2>Markets</h2>' + (LIVE ? tag('live', 'Live, closes to ' + ldate(pxDate())) : tag('sample', 'Sample numbers')) + '<span class="rng">' + v.winRange + '</span></div><div class="stack">';
  h += '<div class="stack-s"><h3 class="ft ft-l">' + best.name + ' did best ' + per + ' (' + num(best.chg, dg(best.chg)) + '); ' + worst.name.toLowerCase() + ' did worst (' + num(worst.chg, dg(worst.chg)) + ')</h3>';
  h += '<p class="fs">Equal-weight baskets in local currency, dividends included. Change since the start of the window; the grey line is all ' + D.n + ' stocks. The four panels share one scale.</p></div>';
  if (D.paths) {
    var P = D.paths, lo = 1e9, hi = -1e9;
    [P.all].concat(Object.keys(P.by).map(function (q) { return P.by[q]; })).forEach(function (a) { a.forEach(function (x) { if (x != null) { lo = Math.min(lo, x); hi = Math.max(hi, x); } }); });
    var yr = niceRange(Math.min(lo, 100), Math.max(hi, 100), 0.06);
    h += '<div class="sm sm4">' + each(D.layers, function (l) {
      return '<div class="smp"><div class="smp-h">' + btn(function () { openDive({ tab: 'layers', layer: l.id }); }, 'lk', l.name, 'ly-' + l.id) + '<span>' + l.n + ' stocks</span></div><div class="smp-v">' + chg(l.chg, Math.abs(l.chg) >= 100 ? 0 : 1) + '<small>' + l.above + ' above their 200-day average</small></div>' +
        mini('ly-' + l.id, 160, function () { return layerMiniOpt(P, l.id, l.name, yr); }, 'layers', l.name + ' basket, change since the start of the window') + '</div>';
    }) + '</div>' + qLayers(S, D, v);
  } else {
    h += stats(D.layers.map(function (l) { return { l: l.name + ', ' + l.n + ' stocks', v: chg(l.chg) }; }));
  }
  // heat table, sub-layers, movers
  var mx = 1; D.matrix.forEach(function (r) { r.cells.forEach(function (c) { if (c.v != null) mx = Math.max(mx, Math.abs(c.v)); }); mx = Math.max(mx, Math.abs(r.all)); });
  var regAll = D.regions.map(function (r) { return r.chg; });
  var heat = '<div class="tw"><table class="heat"><thead><tr><th class="l" scope="col">Layer</th>' + each(D.regions, function (r) { return '<th scope="col">' + btn(function () { openDive({ tab: 'regions', region: r.id }); }, 'lk', r.short, 'rg-' + r.id) + '</th>'; }) + '<th scope="col">All regions</th></tr></thead><tbody>';
  heat += each(D.matrix, function (r) {
    return '<tr><th class="l" scope="row">' + btn(function () { openDive({ tab: 'layers', layer: r.id }); }, 'lk', r.name, 'mx-' + r.id) + '</th>' + each(r.cells, function (c) { return c.v == null ? '<td class="na" title="Fewer than three stocks">–</td>' : '<td style="' + tint(c.v, mx) + '">' + num(c.v, Math.abs(c.v) >= 100 ? 0 : 1) + '</td>'; }) + '<td class="tot">' + chg(r.all, Math.abs(r.all) >= 100 ? 0 : 1) + '</td></tr>';
  });
  heat += '<tr><th class="l" scope="row">All layers</th>' + each(regAll, function (x) { return '<td class="tot">' + chg(x, Math.abs(x) >= 100 ? 0 : 1) + '</td>'; }) + '<td class="tot">' + chg(D.basket, Math.abs(D.basket) >= 100 ? 0 : 1) + '</td></tr></tbody></table></div>';
  heat += '<div class="hl"><span>' + num(-mx, 0) + '</span><i style="background:linear-gradient(90deg,var(--alarm),color-mix(in srgb,var(--alarm) 10%,var(--paper)) 49%,color-mix(in srgb,var(--cool) 10%,var(--paper)) 51%,var(--cool))"></i><span>' + num(mx, 0) + '</span></div>';
  var smx = Math.max.apply(null, D.subs.map(function (s) { return Math.abs(s.chg); }).concat([1]));
  var mv = Math.max.apply(null, D.up.concat(D.down).map(function (c) { return Math.abs(c.chg); }));
  function mrow(c, col) { return { l: coBtn(c, false) + '<small class="sm">' + v.LN[c.layer] + ', ' + v.RS[c.reg] + '</small>', v: c.chg, t: chg(c.chg, Math.abs(c.chg) >= 100 ? 0 : 1), c: col }; }
  h += '<div class="g3 mk3"><div class="stack-s"><h3 class="ft">Where the move came from: layer by region</h3>' + heat + '<p class="note">Average change of the stocks in each cell. A dash marks cells with fewer than three stocks. Model labs are private and have no price basket. Select a layer or a region to open its deep dive.</p>' + qHeat(S, D) + '</div>';
  h += '<div class="stack-s"><h3 class="ft">Sub-layers, best to worst</h3>' + dbars(D.subs.map(function (s) { return { l: s.name + ' <small class="mute">' + s.n + '</small>', v: s.chg, t: chg(s.chg, Math.abs(s.chg) >= 100 ? 0 : 1) }; }), { lw: 178 }) + '<p class="note">The small number is how many stocks the sub-layer holds.</p>' + qSubs(S, v, D) + '</div>';
  h += '<div class="stack-s"><h3 class="ft">Biggest moves</h3>' + hbars(D.up.map(function (c) { return mrow(c, 'var(--cool)'); }), { max: mv, lw: 170, vw: 62 }) + '<div class="sep"></div>' + hbars(D.down.map(function (c) { return mrow(c, 'var(--alarm)'); }), { max: mv, lw: 170, vw: 62 }) + '<p class="note">Five largest rises and falls. Select a company to open its deep dive.</p>' + qMovers(S, v, D) + '</div></div>';
  return h + '</div></section>';
}

// ---------- temperature ----------
function blockScales(S) {
  var i0 = tStart(S), rs = TEMP.blocks.map(function (a) { var lo = 1e9, hi = -1e9; for (var i = i0; i < TEMP.n; i++) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); } return [lo, hi]; });
  var span = Math.max.apply(null, rs.map(function (r) { return r[1] - r[0]; })) * 1.3;
  span = Math.max(4, Math.ceil(span / 2) * 2);
  if (span >= 70) return { span: 100, r: rs.map(function () { return [0, 100]; }) };
  return { span: span, r: rs.map(function (r) { var lo = Math.round((r[0] + r[1]) / 2 - span / 2); lo = Math.max(0, Math.min(100 - span, lo)); return [lo, lo + span]; }) };
}
function tempMainOpt(S) {
  var k = tok(), i0 = tStart(S), L = TEMP.n - 1, b0 = tBase(S), long = S.win === 'all' || S.win === 'ytd';
  var idx = TEMP.idx.slice(i0), n = idx.length, lo = idx.map(function (x, j) { return x - TEMP.band[i0 + j]; }), hi = idx.map(function (x, j) { return x + TEMP.band[i0 + j]; });
  var r = long ? tRange([TEMP.idx.map(function (x, i) { return x - TEMP.band[i]; }), TEMP.idx.map(function (x, i) { return x + TEMP.band[i]; })], i0, 2, 12) : tRange([TEMP.idx], i0, 1, 4), ax = fitAxis(r[0], r[1]);
  var yr = L - i0 > 200, ds = TEMP.dates.slice(i0), xl = ds.map(function (d) { return tDate(d, 1); });
  var zones = [[0, 30, 'Cold', k.cool, 0.06], [30, 60, 'Neutral', k.neutral, 0.02], [60, 80, 'Hot', k.warm, 0.055], [80, 100, 'Extreme', k.alarm, 0.07]].filter(function (z) { return z[1] > ax[0] && z[0] < ax[1]; }).map(function (z) {
    var a = Math.max(z[0], ax[0]), b = Math.min(z[1], ax[1]); return { from: a, to: b, label: b - a >= (ax[1] - ax[0]) * 0.14 ? z[2] : '', fill: hexA(z[3], z[4]) }; });
  var ser = [{ name: 'AI Temperature', data: idx.map(function (x) { return +x.toFixed(2); }), color: k.warm, width: 2.5, dot: true, dotColor: zoneColor(k, idx[n - 1]), end: function (x) { return x.toFixed(1); } }];
  if (S.win === 'y') ser.push({ name: 'Last session', data: idx.map(function (x, j) { return j >= n - 2 ? +x.toFixed(2) : null; }), color: k.ink, width: 4.5, hideTip: true });
  var s = { x: ds.map(function (d) { return yr ? MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear() : tDate(d); }), xl: xl, ticks: ticks(n, n < 8 ? n : 5), min: ax[0], max: ax[1], step: ax[2], right: 44, series: ser, pieces: zonePieces(k), zones: zones,
    refs: [{ y: +TEMP.idx[b0].toFixed(2) }],
    tip: function (j) {
      var i = i0 + j, x = TEMP.idx[i];
      return tipHtml(xl[j], [{ c: zoneColor(k, x), n: 'Temperature, ' + zoneOf(x).name.toLowerCase(), v: x.toFixed(1) }].concat(TB.map(function (b, q) { return { c: 'transparent', n: b[0], v: TEMP.blocks[q][i].toFixed(0) }; })), 'Likely range ' + (x - TEMP.band[i]).toFixed(0) + ' to ' + (x + TEMP.band[i]).toFixed(0));
    } };
  if (long) s.band = { lo: lo.map(function (x) { return +x.toFixed(2); }), hi: hi.map(function (x) { return +x.toFixed(2); }), color: k.ink3 };
  return lineOpt(s);
}
function tempMiniOpt(S, q, r) {
  var k = tok(), i0 = tStart(S), b0 = tBase(S), a = TEMP.blocks[q].slice(i0), n = a.length, ds = TEMP.dates.slice(i0), yr = TEMP.n - 1 - i0 > 200;
  return lineOpt({ x: ds.map(function (d) { return yr ? MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear() : tDate(d); }), xl: ds.map(function (d) { return tDate(d, 1); }), ticks: [0, n - 1], min: r[0], max: r[1], step: (r[1] - r[0]) / 2, right: 12, top: 10,
    series: [{ name: TB[q][0], data: a.map(function (x) { return +x.toFixed(1); }), color: k.warm, width: 2, dot: true, dotColor: zoneColor(k, a[n - 1]) }], pieces: zonePieces(k), refs: [{ y: +TEMP.blocks[q][b0].toFixed(1) }], vfmt: function (x) { return x.toFixed(1); } });
}
function tempSection(S) {
  var i0 = tStart(S), L = TEMP.n - 1, mx = -1, mn = 101, imx = i0, imn = i0, i, long = S.win === 'all' || S.win === 'ytd', b0 = tBase(S);
  for (i = i0; i <= L; i++) { if (TEMP.idx[i] > mx) { mx = TEMP.idx[i]; imx = i; } if (TEMP.idx[i] < mn) { mn = TEMP.idx[i]; imn = i; } }
  var wl = { y: 'the last 10 sessions, with the latest one in bold', w: 'the last 5 sessions', m: 'the last 21 sessions', q: 'the quarter to date', ytd: 'the year to date', all: 'the cycle since ' + tDate(TEMP.dates[i0], 1) }[S.win];
  var sc = blockScales(S), ds = TEMP.dates.slice(i0);
  var h = '<section class="sec wrap" id="temperature"><div class="sh"><h2>Temperature</h2>' + tag('sample', 'Sample values until the daily index run is connected') + '</div><div class="stack">';
  h += fig('tmain', tempHeadline(S), { hx: 'h3', big: 1, h: 300, q: qTemp(S), opt: function () { return tempMainOpt(S); },
    sub: 'AI Temperature from 0 to 100 over ' + wl + '. High ' + mx.toFixed(1) + ' on ' + tDate(TEMP.dates[imx], 1) + ', low ' + mn.toFixed(1) + ' on ' + tDate(TEMP.dates[imn], 1) + '.' + (long ? ' The grey band is the likely range, P10 to P90.' : ''),
    legend: [['Cold, below 30', 'var(--cool)'], ['Neutral, 30 to 60', 'var(--neutral)'], ['Hot, 60 to 80', 'var(--warm)'], ['Extreme, above 80', 'var(--alarm)'], ['Level at the start of the window', 'var(--ink-3)', 'd']],
    tbl: { head: ['Session', ['Temperature', 'r'], ['Low end', 'r'], ['High end', 'r']].concat(TB.map(function (b) { return [b[0], 'r']; })), rows: ds.map(function (d, j) { var q = i0 + j; return [tDate(d, 1), TEMP.idx[q].toFixed(1), (TEMP.idx[q] - TEMP.band[q]).toFixed(0), (TEMP.idx[q] + TEMP.band[q]).toFixed(0)].concat(TB.map(function (b, m) { return TEMP.blocks[m][q].toFixed(0); })); }).reverse() } });
  h += '<div class="stack-s"><h3 class="ft">The five blocks behind the index</h3><div class="sm sm5">' + each(TB, function (b, q) {
    var a = TEMP.blocks[q], x = a[L], d = x - a[b0];
    return '<div class="smp"><div class="smp-h"><b>' + b[0] + '</b><span>' + Math.round(b[1] * 100) + '% of the index</span></div><div class="smp-v"><i class="zd" style="background:var(--' + zoneOf(x).tone + ')"></i>' + Math.round(x) + '<small>' + dlt(d, 1, '', true) + '</small></div>' +
      mini('tb-' + q, 132, function () { return tempMiniOpt(S, q, sc.r[q]); }, 'blocks', b[0] + ' block over the window') + '</div>';
  }) + '</div><p class="note">Each block is a percentile of its own history, from 0 to 100. ' + (sc.span >= 100 ? 'All five panels run from 0 to 100.' : 'All five panels span ' + sc.span + ' points, so their slopes compare; each is centred on its own level.') + ' The dashed line is the level at the start of the window.</p>' + qBlocks(S) + '</div>';
  return h + '</div></section>';
}

// ---------- news and the week ahead ----------
function newsSection(S, v, X) {
  var h = '<section class="sec wrap" id="news"><div class="sh"><h2>News</h2>';
  if (!NEWS) return h + tag('sample', 'Not loaded') + '</div><p class="fs">The news file could not be loaded. Press “Refresh data” to try again.</p></section>';
  var pool = newsPool(S), ref = Date.parse(NEWS.asof_utc), nl = S.nl || 'all', nr = S.nr || 'all';
  function cnt(key, val) { return pool.filter(function (p) { return p.i[key] === val; }).length; }
  var list = pool.filter(function (p) { return (nl === 'all' || p.i.layer === nl) && (nr === 'all' || p.i.region === nr); });
  var okN = NEWS.sources.filter(function (s) { return s.ok && s.n > 0; }).length;
  h += tag('live', 'Live, ' + okN + ' of ' + NEWS.sources.length + ' feeds, updated ' + ago(NEWS.asof_utc, Date.now())) + '</div><div class="news"><div class="stack-s">';
  h += '<h3 class="ft ft-l">Top developments, ' + v.winLabel + '</h3><p class="fs">' + pool.length + ' articles about the AI value chain in this window. Ranked by relevance, with financing and earnings first, then publisher quality and recency. A rule does the ranking; no model reads them yet. Sponsored items and headlines that pitch a stock are left out.</p>' + qNews(S, pool);
  h += '<div class="filters">' + pills([{ id: 'all', label: 'All layers', on: nl === 'all', n: pool.length, pick: function () { C.setState({ nl: 'all', more: false }); } }].concat(NL.map(function (l) { return { id: l, label: l, on: nl === l, n: cnt('layer', l), pick: function () { C.setState({ nl: l, more: false }); } }; }).filter(function (p) { return p.n; })), 'nl');
  h += pills([{ id: 'all', label: 'All regions', on: nr === 'all', pick: function () { C.setState({ nr: 'all', more: false }); } }].concat(NR.map(function (r) { return { id: r, label: r, on: nr === r, n: cnt('region', r), pick: function () { C.setState({ nr: r, more: false }); } }; }).filter(function (p) { return p.n; })), 'nr') + '</div>';
  if (!list.length) h += '<p class="fs">No articles match this filter in this window. Choose a longer window or “All layers”.</p>';
  else {
    var top = list.slice(0, 5), rest = list.slice(5, S.more ? 60 : 13);
    h += '<ol class="nl">' + top.map(function (p, q) {
      var i = p.i;
      return '<li><span class="rk">' + (q + 1) + '</span><div><a class="hd" href="' + safeUrl(i.link) + '" target="_blank" rel="noopener noreferrer">' + esc(i.title) + '</a>' +
        '<div class="meta"><b>' + esc(i.source) + '</b><span>' + ago(i.date, ref) + '</span><span>' + esc(i.layer) + ', ' + esc(i.region) + '</span>' + (i.fin ? '<span class="flag">Financing or earnings</span>' : '') + '</div></div></li>';
    }).join('') + '</ol>';
    if (rest.length) h += '<div>' + rest.map(function (p) { var i = p.i; return '<div class="nm"><span>' + ago(i.date, ref) + '</span><a href="' + safeUrl(i.link) + '" target="_blank" rel="noopener noreferrer">' + esc(i.title) + '</a><span>' + esc(i.source) + '</span></div>'; }).join('') + '</div>';
    if (list.length > 13) h += '<div>' + btn(function () { C.setState({ more: !S.more }); }, 'b', S.more ? 'Show fewer articles' : 'Show ' + (Math.min(list.length, 60) - 13) + ' more articles', 'more') + '</div>';
    h += '<p class="note">Headlines open the original article in a new tab; those found through Google News pass through its redirect. The archive started on 8 Dec 2026, so long windows only hold what the feeds still carry.</p>';
  }
  h += '</div><aside class="stack-s"><h3 class="ft ft-l">The week ahead</h3><p class="fs">' + tag('sample', 'Example calendar') + '</p><div class="wk">' + each(X.week, function (w) {
    return '<div><time>' + w.d + '</time><b>' + w.e + '</b><p class="ex">' + w.c + '</p><p>' + w.y + '</p></div>';
  }) + '</div></aside></div></section>';
  return h;
}

// ---------- US macro ----------
function macroChart(id, title, a, b, refs, dg, q) {
  var n = Math.min(a.d.length, b.d.length), lab = a.d.slice(-n).map(function (p) { return p[0]; });
  var A = a.d.slice(-n).map(function (p) { return a.f ? a.f(p) : p[1]; }), B = b.d.slice(-n).map(function (p) { return p[1]; });
  var all = A.concat(B).concat((refs || []).map(function (r) { return r.y; })), yr = niceRange(Math.min.apply(null, all), Math.max.apply(null, all), 0.1);
  var S1 = { name: a.n, data: A.map(function (x) { return +x.toFixed(2); }) }, S2 = { name: b.n, data: B.map(function (x) { return +x.toFixed(2); }) };
  function pc(x) { return x.toFixed(dg == null ? 2 : dg) + '%'; }
  return fig(id, title, { h: 230, q: q, legend: [[a.n, 'var(--c1)'], [b.n, 'var(--c2)']], sub: 'Monthly, per cent.',
    opt: function () { var k = tok(); return lineOpt({ x: lab.map(function (d) { return ldate(d); }), ticks: ticks(n, 4), min: yr[0], max: yr[1], step: yr[2], right: 58, yfmt: function (y) { return +y.toFixed(2) + '%'; }, vfmt: pc, refs: refs,
      series: [{ name: a.n, data: S1.data, color: k.c1, dot: true, end: pc }, { name: b.n, data: S2.data, color: k.c2, dot: true, end: pc }] }); },
    tbl: tblOf('Month', lab.map(function (d) { return ldate(d); }), [S1, S2], pc) });
}
function macroSection() {
  var h = '<section class="sec wrap" id="macro"><div class="sh"><h2>US macro</h2>';
  if (!LIVE) return h + tag('sample', 'Not loaded') + '</div><p class="fs">The macro series come from the data file, which could not be loaded.</p></section>';
  var M = LIVE.macro, from = '2024-01', rows = [];
  h += tag('live', 'Live from FRED, each row shows its own date') + '</div>';
  macroRows().forEach(function (g) { rows.push({ grp: g[0] }); g[1].forEach(function (r) { rows.push(['<span class="hi">' + r.n + '</span><small>' + r.why + '</small>', '<b>' + r.v + '</b>', r.d, spark(r.vals), '<span class="mute">' + r.asof + '</span>']); }); });
  var tbl = '<div class="stack-s"><h3 class="ft ft-l">Seventeen indicators a US finance chief already watches</h3><p class="fs">Latest reading, change and a two-year trend for each. Source: FRED, Federal Reserve Bank of St. Louis.</p>' + table(['Indicator and why it matters for AI', ['Latest', 'r'], ['Change', 'r'], ['Two years', 'sp'], ['As of', 'r']], rows, { min: 620 }) + qMacro() + '</div>';
  var fu = mSeries('fed_upper', from), fl = mSeries('fed_lower', from), y10 = mSeries('y10', from), y2 = mSeries('y2', from), un = mSeries('unrate', from), pc = mSeries('pce', from), ch = '';
  if (fu.length > 3 && y10.length > 3) {
    var mid = fu.map(function (p, i) { return [p[0], (p[1] + (fl[i] ? fl[i][1] : p[1] - 0.25)) / 2]; }), mv = mid.map(function (p) { return p[1]; });
    var cut = Math.round((Math.max.apply(null, mv) - mv[mv.length - 1]) * 100), n12 = Math.min(12, y10.length - 1), y10c = Math.round((y10[y10.length - 1][1] - y10[y10.length - 1 - n12][1]) * 100), lm = lastMove(M.fed_upper);
    ch += macroChart('m1', 'The Fed target is ' + cut + ' bp below its peak' + (/^Raised/.test(lm) ? ' after a ' + lm.replace('Raised ', '').replace(',', ' rise in') : '') + '; the 10-year yield moved ' + sgn(y10c, 0, ' bp') + ' since the end of ' + ldate(y10[y10.length - 1 - n12][0]), { n: '10-year Treasury', d: y10 }, { n: 'Fed funds, midpoint', d: mid }, null, null, qRates(mv[mv.length - 1], y10[y10.length - 1][1]));
  }
  if (y2.length > 3 && y10.length > 3) {
    var sp = Math.round((y10[y10.length - 1][1] - y2[y2.length - 1][1]) * 100);
    ch += macroChart('m2', 'The 10-year yields ' + Math.abs(sp) + ' bp ' + (sp > 0 ? 'more than the 2-year: long money costs more than short' : 'less than the 2-year: the curve is inverted'), { n: '10-year Treasury', d: y10 }, { n: '2-year Treasury', d: y2 }, null, null, qCurve(sp));
  }
  if (un.length > 3 && pc.length > 3) {
    var u = un[un.length - 1][1], p = pc[pc.length - 1][1];
    ch += macroChart('m3', 'Unemployment is at ' + u.toFixed(1) + '% and core inflation at ' + p.toFixed(1) + '%, ' + (p > 2.2 ? 'still above the 2% target' : 'close to the 2% target'), { n: 'Unemployment rate', d: un }, { n: 'Core PCE, year on year', d: pc }, [{ y: 2, label: 'Fed target, 2%', pos: 'insideStartTop' }], 1, qJobs(u, p, un));
  }
  h += '<div class="g-macro">' + tbl + '<div class="stack">' + ch + '</div></div>';
  h += '<p class="note" style="margin-top:24px">These are facts without a reading. What they mean for the AI cycle will come from the daily Claude and Gemini run, which is not connected yet. ISM manufacturing is not in the free feeds and is left out.</p></section>';
  return h;
}

// ---------- footer: sources with the date of each ----------
function footView(D) {
  var rows = [];
  if (LIVE) {
    rows.push(['Share prices', 'Yahoo Finance daily closes for ' + D.n + ' stocks, local currency, adjusted for splits and dividends', ldate(pxDate()) + (lagNote() ? '. ' + esc(lagNote()) : '')]);
    if (hasAssets()) rows.push(['Funds, sectors, banks and peers', 'Yahoo Finance adjusted closes for ' + LIVE.assets.length + ' funds and stocks; distributions are included', ldate(asset('SPY') ? asset('SPY').last_date : pxDate())]);
    if (LIVE.evc && LIVE.evc.sec && LIVE.evc.sec.insider) rows.push(['Entravision filings and insider trades', 'SEC EDGAR: Form 4 and company filings', dShort(LIVE.asof_utc.slice(0, 10))]);
    rows.push(['US and euro-area rates, spreads and macro', 'FRED, Federal Reserve Bank of St. Louis', LIVE.asof_utc.slice(11, 16) + ' UTC, ' + dShort(LIVE.asof_utc.slice(0, 10))]);
  }
  if (ANA) rows.push(['Research figures and readings', 'Public reports, each linked where it is used; readings written by ' + esc(ANA.author), ldate(ANA.asof)]);
  if (NEWS) rows.push(['News', NEWS.sources.length + ' public feeds, ranked by a rule', NEWS.asof_utc.slice(11, 16) + ' UTC, ' + dShort(NEWS.asof_utc.slice(0, 10))]);
  rows.push(['AI Temperature and model analysis', 'Sample values until the daily Claude and Gemini run is connected', 'Sample']);
  rows.push(['Company financials, debt, index funds, insiders, power', 'Sample values until SEC filings and the other feeds are connected', 'Sample']);
  return '<footer class="foot"><div class="wrap"><div><h2>Sources and dates</h2><table><tbody>' + each(rows, function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td></tr>'; }) + '</tbody></table></div>' +
    '<div><h2>How to read this page</h2><p><b>Live</b> marks figures loaded from the data files. <b>Sample</b> marks placeholders that show how a view will work; do not act on them.</p><p>Windows count market sessions: 7 days is the last 5 sessions and 30 days the last 21. Baskets are equal-weight, in local currency, with dividends included: an average, so a few very large gains can lift it well above the typical stock, and stocks listed after a window began are counted from their first day of trading.</p><p>The AI sell-off is dated from the last day the basket stood within 3% of its high; dates come from a daily equal-weight index, changes from the average of the stocks.</p><p><b>Terms.</b> bp: a hundredth of a percentage point. Spread: the extra yield a borrower pays over government bonds. CCC: the weakest tier of high-yield (junk) bonds. SOFR and €STR: the overnight lending rates in dollars and euros. HICP: the euro area’s consumer price index. Beta: how far a share moves for a 1% move in the basket. BDC: a listed US private-credit fund.</p><p>The quotes under the charts are written by a rule from the numbers on screen, so they change with the window. <b>Dated research</b> marks figures and readings taken from public reports on the date shown.</p><p>An informational tool. Not investment advice.</p></div></div></footer>';
}
