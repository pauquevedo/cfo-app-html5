// The written reading: Claude and Gemini each read the same public figures every morning (live/reading.py on the daily job).
// Every number they write was checked against those figures; a text that failed the check is not shown.
var READ_PARTS = [['ai', 'The AI basket'], ['semis', 'Chips against the S&P 500'], ['vix', 'Volatility (VIX)'], ['hy', 'Credit: high yield and CCC'], ['y10', 'The 10-year yield and the curve'], ['layers', 'Energy, chips, infrastructure, applications'], ['breadth', 'Breadth: how many stocks hold their averages']];
var READ_NAMES = { claude: 'Claude', gemini: 'Gemini' };
function rdTxt(s) { return esc(String(s).replace(/\byesterday\b/gi, 'in the last session').replace(/\b(20|50|200)-day\b/g, '$1-session')); }  // the page's own words for the averages
function readingBlock(S) {
  if (!READ || !READ.models) return '';
  var ks = Object.keys(READ.models).filter(function (k) { var m = READ.models[k]; return m.ok && m.texts && Object.keys(m.texts).length; });
  if (!ks.length) return '';
  var who = ks.indexOf(S.rdr) >= 0 ? S.rdr : ks[0], M = READ.models[who], T = M.texts;
  var h = '<div class="reading"><div class="rd-top"><h3 class="ft ft-l">What today\u2019s moves imply</h3>';
  if (ks.length > 1) h += pills(ks.map(function (k) { return { id: k, label: READ_NAMES[k], on: k === who, pick: function () { C.setState({ rdr: k }); } }; }), 'rdr');
  h += '</div>';
  if (T.lead) h += '<p class="rd-lead">' + rdTxt(T.lead) + '</p>';
  if (T.together) h += '<div class="rd-tog"><h4>Read together</h4><p>' + rdTxt(T.together) + '</p></div>';
  h += '<div class="rd-grid">' + READ_PARTS.filter(function (p) { return T[p[0]]; }).map(function (p) { return '<div class="rd-c"><h4>' + p[1] + '</h4><p>' + rdTxt(T[p[0]]) + '</p></div>'; }).join('') + '</div>';
  h += '<p class="note">Written by ' + READ_NAMES[who] + ' (' + esc(M.model) + ') from this morning\u2019s figures' + (READ.asof_utc ? ', ' + ago(READ.asof_utc, Date.now()) : '') + '. Every number in it was checked against the data file; a paragraph that failed the check is left out. ' +
    (ks.length > 1 ? 'The two models write without seeing each other. ' : '') + 'A reading, not a forecast. Not investment advice.</p></div>';
  return h;
}
// Light or dark: the page always starts light; the switch in the masthead turns dark mode on, and the choice is kept on this device.
function setMode(dark) {
  var r = document.documentElement;
  if (dark) r.setAttribute('data-mode', 'dark'); else r.removeAttribute('data-mode');
  try { localStorage.setItem('acm.mode', dark ? 'dark' : 'light'); } catch (e) {}
}
function MODE_BTN() {
  var d = isDark();
  return '<button type="button" class="b b-mode" data-a="' + act(function () { setMode(!isDark()); }) + '" data-k="mode" aria-pressed="' + d + '"><span class="trk" aria-hidden="true"></span>Dark mode</button>';
}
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
function jumpTo(id) { var el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
function openDive(o) { setView('dives', o); }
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
  var b = D.basket, per = perTxt(S), longw = S.win === 'q' || S.win === 'ytd' || S.win === 'all' || S.win === 'so' || S.win === 'cu', head;
  if (Math.abs(b) < 0.05) head = 'AI stocks are flat ' + per;
  else if (longw) head = 'AI stocks are ' + (b > 0 ? 'up ' : 'down ') + big(b) + '% ' + per;
  else head = 'AI stocks ' + (b > 0 ? 'rose ' : 'fell ') + big(b) + '% ' + per;
  if (D.breadth != null) head += (D.breadth < 30 ? '; only ' + D.above + ' of ' + D.maN + ' still trade' : '; ' + D.above + ' of ' + D.maN + ' trade') + ' above their 200-session average';
  var ly = D.layers.slice().sort(function (a, c) { return c.chg - a.chg; }), rg = D.regions.slice().sort(function (a, c) { return c.chg - a.chg; });
  var RNP = { us: 'the United States', eu: 'Europe', cn: 'China and Hong Kong', as: 'the rest of Asia' };
  // the layers are the first chart under this headline, so the sentence below it speaks of the regions only
  var n1 = function (x) { return num(x, dg(x)); }, dek = 'By region, ' + RNP[rg[0].id] + ' led (' + n1(rg[0].chg) + ') and ' + RNP[rg[rg.length - 1].id] + ' trailed (' + n1(rg[rg.length - 1].chg) + ').';
  var cmed = medianOf(v.cos.map(function (c) { return c.chg; }));
  if (fin(cmed) && Math.abs(b - cmed) > Math.max(10, Math.abs(b) * 0.25)) dek = 'That figure is the average of ' + D.n + ' stocks and a few of them carry it: the median stock is ' + (cmed >= 0 ? 'up ' : 'down ') + Math.abs(cmed).toFixed(dg(cmed)) + '%. ' + dek;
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
  var wn = perWords(S).span;
  var h = '<figure class="strip"><figcaption><span>The index week by week since ChatGPT launched on 30 Nov 2022. Each stripe is one week, coloured by its reading; the line is the daily index.</span><span>Bar under the stripes: ' + wn + '</span></figcaption>';
  h += '<div class="strip-p" id="strip"><svg viewBox="0 0 ' + W.toFixed(2) + ' 100" preserveAspectRatio="none" role="img" aria-label="AI Temperature since November 2022, weekly stripes from cool to hot with the daily index line">' + rects;
  h += th.map(function (t) { return '<line x1="0" x2="' + W.toFixed(2) + '" y1="' + (100 - t[0]) + '" y2="' + (100 - t[0]) + '" stroke="rgba(255,255,255,.3)" stroke-width="1" vector-effect="non-scaling-stroke"/>'; }).join('');
  h += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="rgba(11,31,75,.55)" stroke-width="5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><polyline points="' + pts.join(' ') + '" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>';
  h += th.map(function (t) { return '<span class="th' + (t[0] < 50 ? ' lo' : '') + '" style="top:' + (100 - t[0]) + '%">' + t[1] + '</span>'; }).join('');
  h += '<span class="dot" style="top:' + (100 - TEMP.idx[L]).toFixed(1) + '%"></span><span class="dot-l" style="top:' + (100 - TEMP.idx[L]).toFixed(1) + '%">' + Math.round(TEMP.idx[L]) + '</span><div class="sx" hidden></div><div class="stip" hidden></div></div>';
  h += '<div class="strip-x"><i class="wb" style="left:' + (tBase(S) / L * 100).toFixed(2) + '%"></i>' + yrs + '</div></figure>';
  return h;
}
function tempRead(S) {
  var L = TEMP.n - 1, t = TEMP.idx[L], z = zoneOf(t), dT = t - TEMP.idx[tBase(S)], bnd = TEMP.band[L];
  var h = '<div class="read"><div class="read-h"><span>AI Temperature</span>' + tag('sample', 'Sample values') + '</div>';
  h += '<div class="read-m"><span class="read-n">' + Math.round(t) + '</span><div><div class="read-z"><i style="background:' + heatCss(t) + '"></i>' + z.name + '</div><div class="read-s">out of 100, likely range ' + Math.round(t - bnd) + ' to ' + Math.round(t + bnd) + '</div><div class="read-s">' + dlt(dT, 1, '', true) + ' ' + perWords(S).since + '</div></div></div>';
  h += '<div><div class="scale" style="background:' + heatGradient() + '"><i class="rng" style="left:' + (t - bnd).toFixed(1) + '%;width:' + (2 * bnd).toFixed(1) + '%"></i><i class="mk" style="left:' + t.toFixed(1) + '%"></i></div>';
  h += '<div class="scale-l"><span style="left:0">0</span><span style="left:30%">30</span><span style="left:60%">60</span><span style="left:80%">80</span><span style="left:100%">100</span></div>';
  h += '<div class="scale-l z"><span style="left:15%">Cold</span><span style="left:45%">Neutral</span><span style="left:70%">Hot</span><span style="left:90%">Extreme</span></div></div></div>';
  return h;
}
function kpiRow(S, v, D) {
  var K = [], wl = v.winLabel, G = LIVE && LIVE.gauges, M = LIVE && LIVE.macro, k = LIVE ? lkey(S) : null, I = insData();
  function vals(a) { return a.map(function (p) { return p[1]; }); }
  if (LIVE) {
    K.push({ l: 'AI basket, ' + D.n + ' stocks', v: num(D.basket, Math.abs(D.basket) >= 100 ? 0 : 1), s: wl, sp: D.paths ? D.paths.all : null });
    if (I && I.breadth.all.a50 != null) K.push({ l: 'Above 50-session average', v: Math.round(I.breadth.all.a50) + '%', s: 'above the 200-session: ' + (I.breadth.all.a200 == null ? '–' : Math.round(I.breadth.all.a200) + '%'), meter: I.breadth.all.a50 });
    else if (D.breadth != null) K.push({ l: 'Above 200-session average', v: D.breadth + '%', s: D.above + ' of ' + D.maN + ' stocks', meter: D.breadth });
    if (G.semis_vs_spx) K.push({ l: 'Chips against S&P 500', v: num(G.semis_vs_spx.ch[k]), s: wl, sp: vals(lGauge('semis_vs_spx', S)) });
    if (I && I.term && G.vix) K.push({ l: 'VIX', v: I.term.vix.toFixed(1), s: 'over three-month VIX: ' + I.term.last.toFixed(2), sp: vals(G.vix.daily) });
    else if (M.vix && G.vix) K.push({ l: 'VIX', v: M.vix.last.toFixed(1), s: M.vix.m30 == null ? '' : num(M.vix.last - M.vix.m30, 1, '') + ' in 30 days', sp: vals(G.vix.daily) });
    if (M.hy && G.hy) K.push({ l: 'High-yield spread, ' + dShort(M.hy.date), v: M.hy.last.toFixed(2) + '%', s: M.hy.m30 == null ? '' : num((M.hy.last - M.hy.m30) * 100, 0, ' bp') + ' in 30 days', sp: vals(G.hy.daily) });
    if (M.y10) K.push({ l: '10-year Treasury, ' + dShort(M.y10.date), v: M.y10.last.toFixed(2) + '%', s: M.y10.m30 == null ? '' : num((M.y10.last - M.y10.m30) * 100, 0, ' bp') + ' in 30 days', sp: vals(M.y10.monthly.slice(-13)) });
  } else v.sparks.forEach(function (s) { K.push({ l: s.name, v: s.chg, s: wl }); });
  var h = '<dl class="kpis kpis-l">' + each(K, function (x) {
    return '<div class="kpi"><dt>' + x.l + '</dt><dd>' + x.v + '</dd><small>' + (x.s || '&nbsp;') + '</small>' + (x.meter != null ? '<div class="meter"><i style="width:' + x.meter + '%"></i></div>' : x.sp ? spark(x.sp) : '') + '</div>';
  }) + '</dl>';
  return h;
}
// How many whole days separate the reader's clock from the snapshot. The data arrives twice a day, so two or more days means an update was missed.
function staleDays() { var d = LIVE ? Math.floor((Date.now() - Date.parse(LIVE.asof_utc)) / 86400000) : 0; return d >= 2 ? d : 0; }
// When the data were fetched and how far they reach, in Berlin time. One update a day, Monday to Saturday, ready by 9:00.
function berlinTxt(iso, o) { try { return new Date(iso).toLocaleString('en-GB', Object.assign({ timeZone: 'Europe/Berlin' }, o)).replace(',', ''); } catch (e) { return iso; } }
function berlinNow() { var p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; }); return { d: p.year + '-' + p.month + '-' + p.day, h: +p.hour }; }
function wdName(iso, long) { return new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: long ? 'long' : 'short', timeZone: 'UTC' }); }
function isoAdd(iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function nextUpd() {
  var b = berlinNow(), wd = new Date(b.d + 'T12:00:00Z').getUTCDay();
  if (wd !== 0 && b.h < 9 && LIVE && berlinTxt(LIVE.asof_utc, { year: 'numeric', month: '2-digit', day: '2-digit' }).split('/').reverse().join('-') !== b.d) return 'today at 9:00';
  var n = wd === 6 ? 2 : 1;
  return (n === 1 ? 'tomorrow' : wdName(isoAdd(b.d, n), true)) + ' at 9:00';
}
function updTxt() {
  var px = pxDate();
  return '<b>Updated ' + berlinTxt(LIVE.asof_utc, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }) + ' (Berlin)</b> · Data to the close of ' + wdName(px) + ' ' + ldate(px, false) + ' · Next update ' + nextUpd() + '.';
}
// The real calendar of the next two weeks, from the data file (Fed and ECB calendars, FRED release calendar, Yahoo results dates).
var CAL_WHY = [[/Fed rate/, 'Sets the price of dollar money, and with it the cost of AI debt'], [/ECB rate/, 'Sets euro rates: deposits, mortgages and European borrowing'],
  [/CPI/, 'A hot print pushes rate cuts further away'], [/PCE/, 'The Fed’s preferred inflation gauge'], [/jobs report/, 'Jobs and wages, the other half of the Fed’s mandate'],
  [/GDP/, 'How fast the US economy is growing'], [/sentiment/, 'Household mood, an early read on spending'], [/PPI/, 'Inflation in the pipeline, before it reaches shops'],
  [/retail sales/, 'Consumer spending, two-thirds of the US economy'], [/JOLTS/, 'How many jobs employers want to fill'], [/results$/, 'Results and guidance from a company in this monitor']];
function calLast(e) {
  var M = LIVE && LIVE.macro, m = M && M[e.key];
  if (!m) return '';
  var mo = ldate(m.date).replace(/^\d+ /, '');
  if (e.key === 'fed' && M.fed_upper) return 'Now ' + M.fed_lower.last.toFixed(2) + '–' + M.fed_upper.last.toFixed(2) + '%';
  if (e.key === 'ecb') return 'Deposit rate now ' + m.last.toFixed(2) + '%';
  if (e.key === 'cpi' || e.key === 'pce') return 'Last: ' + m.last.toFixed(1) + '% over 12 months (' + mo + ')';
  if (e.key === 'payrolls') return 'Last: ' + (m.last >= 0 ? '+' : '−') + Math.abs(Math.round(m.last)) + 'k jobs (' + mo + ')';
  if (e.key === 'gdp') return 'Last: ' + m.last.toFixed(1) + '% annualised (' + mo + ')';
  if (e.key === 'sentiment') return 'Last reading: ' + m.last.toFixed(1) + ' (' + mo + ')';
  return '';
}
function calDay(iso) { var t = berlinNow().d; return iso === t ? 'Today' : iso === isoAdd(t, 1) ? 'Tomorrow' : wdName(iso) + ' ' + ldate(iso, false); }
function calEvents() { var C0 = LIVE && LIVE.calendar, t = berlinNow().d; return C0 ? (C0.events || []).filter(function (e) { return e.d >= t; }) : null; }
function weekAhead() {
  var ev = calEvents(), C0 = LIVE && LIVE.calendar, h = '<h3 class="ft ft-l">The week ahead</h3>';
  if (!ev) return h + '<p class="fs">' + tag('sample', 'Not loaded yet') + '</p><p class="fs">The calendar arrives with the next daily update.</p>';
  h += '<p class="fs">' + tag('live', 'Next two weeks, to ' + ldate(C0.to, false)) + '</p>';
  if (!ev.length) h += '<p class="fs">Nothing scheduled in the sources below for the next two weeks.</p>';
  else h += '<div class="wk">' + ev.slice(0, 14).map(function (e) {
    var why = (CAL_WHY.filter(function (w) { return w[0].test(e.title); })[0] || [0, ''])[1], last = calLast(e);
    return '<div><time>' + calDay(e.d) + '</time><b>' + esc(e.title) + '</b>' + (last ? '<p class="ex">' + last + '</p>' : '') +
      '<p>' + why + (e.est ? '. Date not confirmed yet: Yahoo expects ' + ldate(e.d, false) + (e.to && e.to !== e.d ? '–' + ldate(e.to, false) : '') : '') + '</p></div>';
  }).join('') + '</div>' + (ev.length > 14 ? '<p class="fs">' + (ev.length - 14) + ' more later in the fortnight.</p>' : '');
  var S0 = C0.sources || {}, bad = ['fed', 'ecb', 'fred'].filter(function (k) { return S0[k] && !/^ok/.test(S0[k]); });
  return h + '<p class="note">Sources: Federal Reserve and ECB meeting calendars, FRED release calendar, Yahoo Finance results dates. Checked ' +
    berlinTxt(C0.asof_utc, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }) + '.' +
    (bad.length ? ' Not available this time: ' + bad.map(function (k) { return { fed: 'Fed', ecb: 'ECB', fred: 'US data releases' }[k]; }).join(', ') + '.' : '') + '</p>';
}
function calRows() { var ev = calEvents() || []; return ev.slice(0, 6).map(function (e) { return ['<span class="wn">' + calDay(e.d) + '</span>', esc(e.title) + (e.est ? ' (date not confirmed)' : '')]; }); }
function bandView(S, v) {
  var st = LIVE ? updTxt() +
    (staleDays() ? ' <b class="stale">That is ' + staleDays() + ' days old: the daily update has not arrived.</b>' : '') : '', RE = reData();
  var mini = RE ? '<button type="button" class="mini" data-a="' + act(function () { setView('reentry'); }) + '" data-k="mini" aria-label="Re-entry lights, week to ' + ldate(RE.week_ending, false) + ': ' + countsShort(RE) + '. Open the Re-entry tab">' +
    each(RE.signals, function (s) { return '<i class="ld ld-' + (LT[s.status] ? s.status : 'none') + '" title="' + LIGHT[s.id].short + ': ' + (LT[s.status] || 'no reading') + '"></i>'; }) + '<span>Lights, week to ' + ldate(RE.week_ending, false) + '</span></button>' : '';
  return '<header class="band"><div class="wrap"><div class="mast"><div class="mast-l"><div class="brand">Simplemente finanzas</div>' + mini + '</div><div class="mast-r"><span role="status">' + (st + (st && LIVE_MSG ? ' ' : '') + LIVE_MSG) + '</span>' + MODE_BTN() + btn(v.doUpdate, 'b', 'Refresh data', 'refresh') +
    btn(function () { C.setState({ brief: true }); window.scrollTo(0, 0); }, 'b b-p', 'One-page brief', 'brief') + '</div></div></div></header>';
}
function barView(S, v) {
  var pv = perValue(S), last = LIVE ? lastClose() : '2026-12-08';
  var h = '<nav class="bar" aria-label="Sections and period"><div class="wrap"><div class="tabs">' + each(TOP_TABS, function (t) {
    return '<button type="button" class="tab" data-a="' + act(function () { setView(t[0]); }) + '" data-k="tab-' + t[0] + '"' + (inTab(t, S.view) && !S.all ? ' aria-current="page"' : '') + '>' + t[1] + '</button>'; }) + '</div>';
  var off = perUnused(S);
  h += '<div class="per' + (off ? ' per-off' : '') + '"><label class="per-l" for="period">Period</label><select id="period" aria-describedby="per-r">' + each(PER_OPTS, function (o) {
    return '<option value="' + o[0] + '"' + (o[0] === pv ? ' selected' : '') + (perOk(o[0]) ? '' : ' disabled') + '>' + o[1] + '</option>'; }) + '</select>';
  if (S.win === 'cu') h += '<input type="date" id="pfrom" aria-label="Start date of the period" min="2022-11-30" max="' + prevDay(last) + '" value="' + cuFrom(S) + '">';
  return h + '<span class="per-r" id="per-r">' + (off ? 'Not used on this tab' : v.winRange) + '</span></div></div></nav>';
}
// ---------- markets ----------
function layerMiniOpt(P, id, name, yr) {
  var k = tok(), n = P.dates.length;
  function r2(x) { return x == null ? null : +x.toFixed(2); }
  return lineOpt({ x: P.dates.map(P.daily ? dShort : dMon), xl: P.dates.map(function (d) { return ldate(d); }), ticks: [0, n - 1], min: yr[0], max: yr[1], step: yr[2], right: 12, top: 10,
    yfmt: function (y) { return num(y - 100, 0); }, vfmt: function (y) { return num(y - 100); },
    series: [{ name: 'All stocks', data: P.all.map(r2), color: k.cx, width: 1.5 }, { name: name, data: P.by[id].map(r2), color: k.c1, width: 2.25, dot: true }], refs: [{ y: 100 }] });
}
function isDark() { return document.documentElement.getAttribute('data-mode') === 'dark'; }
function tint(x, mx) {
  if (x == null) return '';
  var a = Math.min(1, Math.abs(x) / mx), p = Math.round(10 + a * (isDark() ? 58 : 62));      // capped so the page ink keeps 4.5:1 on the strongest cell
  return 'background:color-mix(in srgb,var(--' + (x >= 0 ? 'cool' : 'alarm') + ') ' + p + '%,var(--paper));color:var(--ink)';
}
function marketsSection(S, v, D) {
  var ly = D.layers.slice().sort(function (a, b) { return b.chg - a.chg; }), best = ly[0], worst = ly[ly.length - 1], per = perTxt(S), I = insData();
  var h = '<section class="sec wrap" id="markets">' + secHead(S, 'markets', 'AI Markets', LIVE ? tag('live', 'Live, closes to ' + ldate(pxDate())) : tag('sample', 'Sample numbers'), { rng: v.winRange }) + '<div class="stack">';
  h += aiPulse(S, v);         // first: the pulse of every layer of the chain
  var HT = heroText(S, v, D);
  h += '<div class="stack-s"><h3 class="ft lead">' + HT.h + '</h3><p class="fs fs-l">' + HT.dek + '</p>' + kpiRow(S, v, D) +
    (LIVE ? '<p class="note">The first and third figures follow the period; the others show the latest reading.' + (lagNote() ? ' ' + esc(lagNote()) : '') + '</p>' : '') + '</div>';
  h += readingBlock(S);
  h += '<div class="stack-s"><h3 class="ft ft-l">' + best.name + ' did best ' + per + ' (' + num(best.chg, dg(best.chg)) + '); ' + worst.name.toLowerCase() + ' did worst (' + num(worst.chg, dg(worst.chg)) + ')</h3>';
  h += '<p class="fs">Equal-weight baskets in local currency, dividends included. Change since the start of the period; the grey line is all ' + D.n + ' stocks. The four panels share one scale.' + chNote(S) + '</p></div>';
  if (D.paths) {
    var P = D.paths, lo = 1e9, hi = -1e9;
    [P.all].concat(Object.keys(P.by).map(function (q) { return P.by[q]; })).forEach(function (a) { a.forEach(function (x) { if (x != null) { lo = Math.min(lo, x); hi = Math.max(hi, x); } }); });
    var yr = niceRange(Math.min(lo, 100), Math.max(hi, 100), 0.06);
    h += '<div class="sm sm4">' + each(D.layers, function (l) {
      return '<div class="smp"><div class="smp-h">' + btn(function () { openDive({ tab: 'layers', layer: l.id }); }, 'lk', l.name, 'ly-' + l.id) + '<span>' + l.n + ' stocks</span></div><div class="smp-v">' + chg(l.chg, Math.abs(l.chg) >= 100 ? 0 : 1) + '<small>' + l.above + ' above their 200-session average</small></div>' +
        mini('ly-' + l.id, 160, function () { return layerMiniOpt(P, l.id, l.name, yr); }, 'layers', l.name + ' basket, change since the start of the period') + '</div>';
    }) + '</div>' + qLayers(S, D, v);
  } else {
    h += stats(D.layers.map(function (l) { return { l: l.name + ', ' + l.n + ' stocks', v: chg(l.chg) }; }));
  }
  if (I) h += breadthFig(S);
  // the breakdown, each part under its own name
  var T = [];
  if (I) {
    T.push(tog(S, 'markets:layers', 'Breadth by layer', weakLayer(), breadthLayers));
    if (I.term) T.push(tog(S, 'markets:term', 'Volatility structure: VIX against three-month VIX', 'Ratio ' + I.term.last.toFixed(2) + '; above 1.00 on ' + I.term.days60 + ' of the last 60 sessions', termBlock));
    if (I.rs && I.rs.length) { var ai = I.rs.filter(function (r) { return r.id === 'ai_xlp'; })[0] || I.rs[0];
      T.push(tog(S, 'markets:rs', 'Risk against defensive stocks: three ratios', RSN[ai.id][1] + ' ' + num(ai.so, 0) + ' since ' + ldate(sellOff(), false) + ', ' + num(ai.w, 1) + ' in 7 days', rsBlock)); }
  }
  var cells = [], mx = 1; D.matrix.forEach(function (r) { r.cells.forEach(function (c) { if (c.v != null) { cells.push(c.v); mx = Math.max(mx, Math.abs(c.v)); } }); mx = Math.max(mx, Math.abs(r.all)); });
  T.push(tog(S, 'markets:heat', 'Where the move came from: layer by region', cells.filter(function (x) { return x < 0; }).length + ' of ' + cells.length + ' layer-and-region cells fell ' + per, function () {
    var regAll = D.regions.map(function (r) { return r.chg; });
    var heat = '<div class="tw"><table class="heat"><thead><tr><th class="l" scope="col">Layer</th>' + each(D.regions, function (r) { return '<th scope="col">' + btn(function () { openDive({ tab: 'regions', region: r.id }); }, 'lk', r.short, 'rg-' + r.id) + '</th>'; }) + '<th scope="col">All regions</th></tr></thead><tbody>';
    heat += each(D.matrix, function (r) {
      return '<tr><th class="l" scope="row">' + btn(function () { openDive({ tab: 'layers', layer: r.id }); }, 'lk', r.name, 'mx-' + r.id) + '</th>' + each(r.cells, function (c) { return c.v == null ? '<td class="na" title="Fewer than three stocks">–</td>' : '<td style="' + tint(c.v, mx) + '">' + num(c.v, Math.abs(c.v) >= 100 ? 0 : 1) + '</td>'; }) + '<td class="tot">' + chg(r.all, Math.abs(r.all) >= 100 ? 0 : 1) + '</td></tr>';
    });
    heat += '<tr><th class="l" scope="row">All layers</th>' + each(regAll, function (x) { return '<td class="tot">' + chg(x, Math.abs(x) >= 100 ? 0 : 1) + '</td>'; }) + '<td class="tot">' + chg(D.basket, Math.abs(D.basket) >= 100 ? 0 : 1) + '</td></tr></tbody></table></div>';
    heat += '<div class="hl"><span>' + num(-mx, 0) + '</span><i style="background:linear-gradient(90deg,var(--alarm),color-mix(in srgb,var(--alarm) 10%,var(--paper)) 49%,color-mix(in srgb,var(--cool) 10%,var(--paper)) 51%,var(--cool))"></i><span>' + num(mx, 0) + '</span></div>';
    return '<div class="g2"><div class="stack-s">' + heat + '<p class="note">Average change of the stocks in each cell. A dash marks cells with fewer than three stocks. Model labs are private and have no price basket. Select a layer or a region to open its deep dive.</p></div>' + qHeat(S, D) + '</div>';
  }));
  T.push(tog(S, 'markets:subs', 'Sub-layers, best to worst', D.subs[0].name + ' ' + num(D.subs[0].chg, dg(D.subs[0].chg)) + ' to ' + D.subs[D.subs.length - 1].name.toLowerCase() + ' ' + num(D.subs[D.subs.length - 1].chg, dg(D.subs[D.subs.length - 1].chg)), function () {
    return '<div class="g2"><div class="stack-s subs-list">' + dbars(D.subs.map(function (s) { return { l: s.name + ' <small class="mute">' + s.n + '</small>', v: s.chg, t: chg(s.chg, Math.abs(s.chg) >= 100 ? 0 : 1) }; }), { lw: 190 }) + '<p class="note">The small number is how many stocks the sub-layer holds.</p></div>' + qSubs(S, v, D) + '</div>';
  }));
  T.push(tog(S, 'markets:movers', 'Biggest moves', esc(D.up[0].name) + ' ' + num(D.up[0].chg, dg(D.up[0].chg)) + '; ' + esc(D.down[0].name) + ' ' + num(D.down[0].chg, dg(D.down[0].chg)), function () {
    var mv = Math.max.apply(null, D.up.concat(D.down).map(function (c) { return Math.abs(c.chg); }));
    function mrow(c, col) { return { l: coBtn(c, false) + '<small class="sm">' + v.LN[c.layer] + ', ' + v.RS[c.reg] + '</small>', v: c.chg, t: chg(c.chg, Math.abs(c.chg) >= 100 ? 0 : 1), c: col }; }
    return '<div class="g2"><div class="stack-s">' + hbars(D.up.map(function (c) { return mrow(c, 'var(--cool)'); }), { max: mv, lw: 190, vw: 62 }) + '<div class="sep"></div>' + hbars(D.down.map(function (c) { return mrow(c, 'var(--alarm)'); }), { max: mv, lw: 190, vw: 62 }) +
      '<p class="note">Five largest rises and falls. Select a company to open its deep dive.</p></div>' + qMovers(S, v, D) + '</div>';
  }));
  return h + togs(T) + '</div></section>';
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
  var k = tok(), i0 = tStart(S), L = TEMP.n - 1, b0 = tBase(S), long = L - i0 > 100;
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
function tempBody(S) {
  var i0 = tStart(S), L = TEMP.n - 1, mx = -1, mn = 101, imx = i0, imn = i0, i, long = L - i0 > 100, b0 = tBase(S);
  for (i = i0; i <= L; i++) { if (TEMP.idx[i] > mx) { mx = TEMP.idx[i]; imx = i; } if (TEMP.idx[i] < mn) { mn = TEMP.idx[i]; imn = i; } }
  var wl = S.win === 'all' ? 'the cycle since ' + tDate(TEMP.dates[i0], 1) : perWords(S).paths;
  var sc = blockScales(S), ds = TEMP.dates.slice(i0);
  var h = '<div class="stack">';
  h += fig('tmain', tempHeadline(S), { hx: 'h3', big: 1, h: 300, q: qTemp(S), opt: function () { return tempMainOpt(S); },
    sub: 'AI Temperature from 0 to 100 over ' + wl + '. High ' + mx.toFixed(1) + ' on ' + tDate(TEMP.dates[imx], 1) + ', low ' + mn.toFixed(1) + ' on ' + tDate(TEMP.dates[imn], 1) + '.' + (long ? ' The grey band is the likely range, P10 to P90.' : ''),
    legend: [['Cold, below 30', 'var(--cool)'], ['Neutral, 30 to 60', 'var(--neutral)'], ['Hot, 60 to 80', 'var(--warm)'], ['Extreme, above 80', 'var(--alarm)'], ['Level at the start of the period', 'var(--ink-3)', 'd']],
    tbl: { head: ['Session', ['Temperature', 'r'], ['Low end', 'r'], ['High end', 'r']].concat(TB.map(function (b) { return [b[0], 'r']; })), rows: ds.map(function (d, j) { var q = i0 + j; return [tDate(d, 1), TEMP.idx[q].toFixed(1), (TEMP.idx[q] - TEMP.band[q]).toFixed(0), (TEMP.idx[q] + TEMP.band[q]).toFixed(0)].concat(TB.map(function (b, m) { return TEMP.blocks[m][q].toFixed(0); })); }).reverse() } });
  h += '<div class="stack-s"><h3 class="ft">The five blocks behind the index</h3><div class="sm sm5">' + each(TB, function (b, q) {
    var a = TEMP.blocks[q], x = a[L], d = x - a[b0];
    return '<div class="smp"><div class="smp-h"><b>' + b[0] + '</b><span>' + Math.round(b[1] * 100) + '% of the index</span></div><div class="smp-v"><i class="zd" style="background:var(--' + zoneOf(x).tone + ')"></i>' + Math.round(x) + '<small>' + dlt(d, 1, '', true) + '</small></div>' +
      mini('tb-' + q, 132, function () { return tempMiniOpt(S, q, sc.r[q]); }, 'blocks', b[0] + ' block over the period') + '</div>';
  }) + '</div><p class="note">Each block is a percentile of its own history, from 0 to 100. ' + (sc.span >= 100 ? 'All five panels run from 0 to 100.' : 'All five panels span ' + sc.span + ' points, so their slopes compare; each is centred on its own level.') + ' The dashed line is the level at the start of the period.</p>' + qBlocks(S) + '</div>';
  return h + '</div>';
}
// ---------- news and the week ahead ----------
function newsSection(S, v, X) {
  var open = '<section class="sec wrap" id="news">';
  if (!NEWS) return open + secHead(S, 'news', 'News', tag('sample', 'Not loaded'), { noToggle: 1 }) + '<p class="fs">The news file could not be loaded. Press “Refresh data” to try again.</p></section>';
  var pool = newsPool(S), ref = Math.max(Date.now(), Date.parse(NEWS.asof_utc)), nl = S.nl || 'all', nr = S.nr || 'all';      // ages are counted from the reader's clock
  function cnt(key, val) { return pool.filter(function (p) { return p.i[key] === val; }).length; }
  var list = pool.filter(function (p) { return (nl === 'all' || p.i.layer === nl) && (nr === 'all' || p.i.region === nr); });
  var okN = NEWS.sources.filter(function (s) { return s.ok && s.n > 0; }).length, rest = list.slice(20, 80);
  var h = open + secHead(S, 'news', 'News', tag('live', 'Live, ' + okN + ' of ' + NEWS.sources.length + ' feeds, updated ' + ago(NEWS.asof_utc, Date.now())), { rng: v.winRange }) + '<div class="stack"><div class="news"><div class="stack-s">';
  h += '<h3 class="ft ft-l">Top developments, ' + v.winLabel + '</h3><p class="fs">' + pool.length + ' articles about the AI value chain in this period, ranked by a rule; no model reads them yet.</p>' + qNews(S, pool);
  h += '<div class="filters">' + pills([{ id: 'all', label: 'All layers', on: nl === 'all', n: pool.length, pick: function () { C.setState({ nl: 'all' }); } }].concat(NL.map(function (l) { return { id: l, label: l, on: nl === l, n: cnt('layer', l), pick: function () { C.setState({ nl: l }); } }; }).filter(function (p) { return p.n; })), 'nl');
  h += pills([{ id: 'all', label: 'All regions', on: nr === 'all', pick: function () { C.setState({ nr: 'all' }); } }].concat(NR.map(function (r) { return { id: r, label: r, on: nr === r, n: cnt('region', r), pick: function () { C.setState({ nr: r }); } }; }).filter(function (p) { return p.n; })), 'nr') + '</div>';
  if (!list.length) h += '<p class="fs">No articles match this filter in this period. Choose a longer period or “All layers”.</p>';
  else h += '<ol class="nl">' + list.slice(0, 20).map(function (p, q) {
    var i = p.i;
    var pic = i.img && /^https:\/\//.test(i.img) ? '<a class="pic" href="' + safeUrl(i.link) + '" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true"><img src="' + esc(i.img) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="var l=this.closest(\'li\');if(l){l.classList.remove(\'has-pic\');var c=l.querySelector(\'.credit\');if(c)c.remove();}this.parentNode.remove()"></a>' : '';
    return '<li' + (pic ? ' class="has-pic"' : '') + '><span class="rk">' + (q + 1) + '</span>' + pic + '<div><a class="hd" href="' + safeUrl(i.link) + '" target="_blank" rel="noopener noreferrer">' + esc(i.title) + '</a>' +
      '<div class="meta"><b>' + esc(i.source) + '</b><span>' + ago(i.date, ref) + '</span><span>' + esc(i.layer) + ', ' + esc(i.region) + '</span>' + (i.fin ? '<span class="flag">Financing or earnings</span>' : '') + '</div>' + (pic ? '<p class="credit">Image: ' + esc(i.source) + ', via the article</p>' : '') + '</div></li>';
  }).join('') + '</ol>';
  h += '</div><aside class="stack-s">' + weekAhead() + '</aside></div>';
  var T = [];
  if (rest.length) T.push(tog(S, 'news:more', 'More articles, in ranked order', rest.length + ' more ' + perWords(S).news + (list.length > 80 ? ', of ' + list.length + ' that match' : ''), function () {
    return '<div class="nmore">' + rest.map(function (p) { var i = p.i; return '<div class="nm"><span>' + ago(i.date, ref) + '</span><a href="' + safeUrl(i.link) + '" target="_blank" rel="noopener noreferrer">' + esc(i.title) + '</a><span>' + esc(i.source) + '</span></div>'; }).join('') + '</div>' +
      '<p class="note">Headlines open the original article in a new tab; those found through Google News pass through its redirect. The filters above apply to this list too.</p>'; }));
  T.push(tog(S, 'news:feeds', 'Where the news comes from, and how it is ranked', okN + ' of ' + NEWS.sources.length + ' feeds answered; ' + pool.length + ' articles in this period', function () {
    return table(['Feed', ['Articles read', 'r'], ['Kept as AI news', 'r'], 'Status'], NEWS.sources.map(function (s) { return [esc(s.source), s.n == null ? '–' : s.n, s.kept == null ? '–' : s.kept, s.ok && s.n > 0 ? chip('Answered', 'cool') : chip('No answer', 'alarm')]; }), { min: 520 }) +
      '<p class="note">Ranked by relevance to the AI value chain, with financing and earnings first, then publisher quality and recency. A rule does the ranking; no model reads the articles yet. Sponsored items and headlines that pitch a stock are left out. The archive started on 8 Dec 2026, so long periods only hold what the feeds still carry.</p>'; }));
  return h + togs(T) + '</div></section>';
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
function macroSection(S) {
  var open = '<section class="sec wrap" id="macro">';
  if (!LIVE) return open + secHead(S, 'macro', 'US macro', tag('sample', 'Not loaded'), { noToggle: 1 }) + '<p class="fs">The macro series come from the data file, which could not be loaded.</p></section>';
  var M = LIVE.macro, from = '2024-01', rows = [], nInd = 0, NW = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
  var h = open + secHead(S, 'macro', 'US macro', tag('live', 'Live from FRED, each figure with its own date'), { fixed: 'Does not change with the period' }) + '<div class="stack">';
  macroRows().forEach(function (g) { rows.push({ grp: g[0] }); g[1].forEach(function (r) { nInd++; rows.push(['<span class="hi">' + r.n + '</span><small>' + r.why + '</small>', '<b>' + r.v + '</b>', r.d, spark(r.vals), '<span class="mute">' + r.asof + '</span>']); }); });
  var fu = mSeries('fed_upper', from), fl = mSeries('fed_lower', from), y10 = mSeries('y10', from), y2 = mSeries('y2', from), un = mSeries('unrate', from), pcs = mSeries('pce', from), c1 = '', c2 = '', c3 = '';
  if (fu.length > 3 && y10.length > 3) {
    var mid = fu.map(function (p, i) { return [p[0], (p[1] + (fl[i] ? fl[i][1] : p[1] - 0.25)) / 2]; }), mv = mid.map(function (p) { return p[1]; });
    var cut = Math.round((Math.max.apply(null, mv) - mv[mv.length - 1]) * 100), n12 = Math.min(12, y10.length - 1), y10c = Math.round((y10[y10.length - 1][1] - y10[y10.length - 1 - n12][1]) * 100), lm = lastMove(M.fed_upper);
    c1 = macroChart('m1', 'The Fed target is ' + cut + ' bp below its peak' + (/^Raised/.test(lm) ? ' after a ' + lm.replace('Raised ', '').replace(',', ' rise in') : '') + '; the 10-year yield moved ' + sgn(y10c, 0, ' bp') + ' since the end of ' + ldate(y10[y10.length - 1 - n12][0]), { n: '10-year Treasury', d: y10 }, { n: 'Fed funds, midpoint', d: mid }, null, null, qRates(mv[mv.length - 1], y10[y10.length - 1][1]));
  }
  if (y2.length > 3 && y10.length > 3) {
    var sp = Math.round((y10[y10.length - 1][1] - y2[y2.length - 1][1]) * 100);
    c2 = macroChart('m2', 'The 10-year yielded ' + Math.abs(sp) + ' bp ' + (sp > 0 ? 'more than the 2-year' : 'less than the 2-year') + ' on ' + dShort(M.y10.date) + (sp > 0 ? ': long money costs more than short' : ': the curve is inverted'), { n: '10-year Treasury', d: y10 }, { n: '2-year Treasury', d: y2 }, null, null, qCurve(sp));
  }
  var u = un.length ? un[un.length - 1][1] : null, p = pcs.length ? pcs[pcs.length - 1][1] : null;
  h += '<div class="stack-s"><h3 class="ft ft-l">' + (M.fed_upper && M.y10 ? 'Fed target ' + M.fed_lower.last.toFixed(2) + '–' + M.fed_upper.last.toFixed(2) + '%, 10-year Treasury ' + M.y10.last.toFixed(2) + '%' + (p != null ? ', core inflation ' + p.toFixed(1) + '%' : '') : 'US rates, inflation and jobs') + '</h3>' + qMacro() + '</div>';
  if (c1 || c2) h += '<div class="g2">' + c1 + c2 + '</div>';
  var T = [];
  T.push(tog(S, 'macro:table', NW[nInd] ? NW[nInd] + ' indicators a US finance chief already watches' : 'The indicators, one by one',
    (M.cpi ? 'CPI ' + M.cpi.last.toFixed(1) + '%' : '') + (u != null ? ', unemployment ' + u.toFixed(1) + '%' : '') + (M.hy ? ', high-yield spread ' + M.hy.last.toFixed(2) + '%' : ''), function () {
      return '<p class="fs">Latest reading, change and a two-year trend for each. Source: FRED, Federal Reserve Bank of St. Louis; the MOVE index of bond volatility comes from Yahoo Finance and shows 90 sessions.</p>' +
        table(['Indicator and why it matters for AI', ['Latest', 'r'], ['Change', 'r'], ['Two years', 'sp'], ['As of', 'r']], rows, { min: 620 }); }));
  if (un.length > 3 && pcs.length > 3) T.push(tog(S, 'macro:jobs', 'Jobs and inflation', 'Unemployment ' + u.toFixed(1) + '%, core PCE ' + p.toFixed(1) + '%', function () {
    return macroChart('m3', 'Unemployment is at ' + u.toFixed(1) + '% and core inflation at ' + p.toFixed(1) + '%, ' + (p > 2.2 ? 'still above the 2% target' : 'close to the 2% target'), { n: 'Unemployment rate', d: un }, { n: 'Core PCE, year on year', d: pcs }, [{ y: 2, label: 'Fed target, 2%', pos: 'insideStartTop' }], 1, qJobs(u, p, un)); }));
  h += togs(T);
  h += '<p class="note">These are facts without a reading. What they mean for the AI cycle will come from the daily Claude and Gemini run, which is not connected yet. ISM manufacturing is not in the free feeds and is left out.</p>';
  return h + '</div></section>';
}
// ---------- footer: sources with the date of each ----------
// What the daily run said went wrong, in plain words.
var FRED_NAMES = { DGS10: 'the 10-year Treasury yield', DGS2: 'the 2-year Treasury yield', DFII10: 'the 10-year real yield', BAMLH0A0HYM2: 'the high-yield spread', BAMLH0A3HYC: 'the CCC spread', SOFR: 'the dollar overnight rate', ECBESTRVOLWGTTRMDMNRT: 'the euro overnight rate', CPIAUCSL: 'US consumer prices' };
function problemTxt(e) {
  var m;
  if ((m = /^fred (\S+):/.exec(e))) return (FRED_NAMES[m[1]] || 'FRED series ' + esc(m[1])) + ' could not be read';
  if (/^SEC_USER_AGENT missing/.test(e)) return 'SEC filings were not read';
  if ((m = /^sec facts (\S+):/.exec(e))) return 'SEC cash-flow figures for ' + (CO[m[1]] || esc(m[1])) + ' could not be read';
  if ((m = /^yahoo (?:cash flow|info) (\S+):/.exec(e))) return 'Yahoo figures for ' + (CO[m[1]] || FUNDN[m[1]] || COH[m[1]] || esc(m[1])) + ' could not be read';
  if (/^liquidity/.test(e)) return 'the Fed’s net liquidity could not be read';
  if (/^sec evc facts/.test(e)) return 'Entravision’s debt and cash from the SEC could not be read';
  if (/^short record/.test(e)) return 'the short-interest record could not be updated';
  if (/^dated research/.test(e)) return 'the dated research file, with the premium reference of the first light, could not be read';
  if (/^bundesbank/.test(e)) return 'German yields from the Bundesbank could not be read';
  if (/^phase-two/.test(e)) return 'valuation, capex, liquidity and the euro pulse could not be computed';
  if (/^sec /.test(e)) return 'some SEC filings could not be read';
  if ((m = /^no prices: (\S+)/.exec(e))) return 'no prices for ' + esc(m[1]);
  if ((m = /^asset (\S+):/.exec(e))) return 'the fund ' + esc(m[1]) + ' could not be worked out';
  if (/^fx check/.test(e)) return 'the world index in dollars and in euros differ by more than the exchange rate explains';
  if (/^re-entry blocks/.test(e)) return 'the re-entry lights, breadth or the dollar effect could not be computed';
  if (/^FRED_API_KEY/.test(e)) return 'rates and macro series were not read';
  return esc(e);
}
function footView(D, S) {
  var rows = [], RE = reData(), FL = fundLag();
  if (LIVE) {
    rows.push(['Share prices', 'Yahoo Finance daily closes for ' + D.n + ' stocks, local currency, adjusted for splits and dividends.' + (lagNote() ? ' ' + esc(lagNote()) : ''), ldate(pxDate())]);
    if (hasAssets()) rows.push(['Funds, sectors, banks and peers', 'Yahoo Finance adjusted closes for ' + LIVE.assets.length + ' funds and stocks; distributions are included.' + (FL ? ' ' + FL.txt : ''), ldate(assetDate())]);
    if (RE) rows.push(['Re-entry lights', 'Five rules read on weekly closes, version ' + RE.rules + ': Yahoo Finance closes and FRED series. Thresholds are untested against history', 'Week to ' + ldate(RE.week_ending) + (RE.final ? '' : ', provisional')]);
    if (insData()) rows.push(['Breadth, volatility structure, risk against defensives, the dollar effect', 'Yahoo Finance closes: VIX, three-month VIX, MOVE, sector and index funds, dollars per euro', ldate(insData().asof)]);
    rows.push(['Entravision filings and insider trades', 'SEC EDGAR: Form 4 and company filings', LIVE.evc && LIVE.evc.sec && LIVE.evc.sec.insider ? 'Read on ' + dShort(LIVE.asof_utc.slice(0, 10)) : 'Not loaded in this snapshot']);
    if (valData()) rows.push(['Valuation: price-earnings ratios', 'Yahoo Finance: trailing figures for four funds, analysts’ forward estimates for six companies', ldate(valData().asof)]);
    if (capexData()) { var cs = capexData().rows.filter(function (r) { return r.src === 'sec'; }).length, cy = capexData().rows.filter(function (r) { return r.src === 'yahoo'; }).length;
      rows.push(['Capex and operating cash flow', 'Company cash flow statements, twelve months: ' + cs + ' from SEC filings, ' + cy + ' from Yahoo Finance, ' + (capexData().rows.length - cs - cy) + ' not available', ldate(capexData().asof)]); }
    if (hasTwo('liquidity')) rows.push(['The Fed’s net liquidity', 'FRED: the Fed’s balance sheet, the Treasury’s account and reverse repo', liqData() ? 'Week to ' + ldate(liqData().date) : 'Not loaded in this snapshot']);
    if (euroData()) rows.push(['German government yields', 'Deutsche Bundesbank, daily estimates', euroData().bund_date ? ldate(euroData().bund_date) : 'Not loaded in this snapshot']);
    rows.push(['US and euro-area rates, spreads and macro', 'FRED, Federal Reserve Bank of St. Louis', LIVE.asof_utc.slice(11, 16) + ' UTC, ' + dShort(LIVE.asof_utc.slice(0, 10))]);
  }
  if (ANA && ANA.ref && ANA.ref.read) rows.push(['Dated research', 'Valuation history, euro-area surveys and flash inflation, ECB market pricing, GPU rents and Entravision’s debt terms: public reports and filings, each with its own date and link', 'Looked up on ' + dShort(ANA.ref.read)]);
    if (LIVE && LIVE.evc && (LIVE.evc.debt || LIVE.evc.short_hist)) rows.push(['Entravision debt, cash and short interest', 'SEC EDGAR company facts from the latest 10-Q or 10-K; Yahoo Finance for short interest, kept as a record of each settlement date', LIVE.evc.debt ? 'Filing of ' + ldate(LIVE.evc.debt.filed) : 'Short interest only']);
  if (ANA) rows.push(['Research figures and readings', 'Public reports, each linked where it is used; readings written by ' + esc(ANA.author), ldate(ANA.asof)]);
  if (NEWS) rows.push(['News', NEWS.sources.length + ' public feeds, ranked by a rule', NEWS.asof_utc.slice(11, 16) + ' UTC, ' + dShort(NEWS.asof_utc.slice(0, 10))]);
  if (LIVE && LIVE.errors && LIVE.errors.length) rows.push(['Problems in the last update', cap(LIVE.errors.map(problemTxt).filter(function (x, i, l) { return l.indexOf(x) === i; }).join('; ')) + '. What depends on them shows the last value on file, or a dash.', dShort(LIVE.asof_utc.slice(0, 10))]);
  rows.push(['AI Temperature and model analysis', 'Sample values until the daily Claude and Gemini run is connected', 'Sample']);
  rows.push(['Company financials, debt, index funds, insiders, power', 'Sample values until SEC filings and the other feeds are connected', 'Sample']);
  var live = rows.filter(function (r) { return r[2] !== 'Sample'; }).length;
  function src() { return '<table><tbody>' + each(rows, function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td></tr>'; }) + '</tbody></table>'; }
  function how() {
    return '<p><b>Live</b> marks figures loaded from the data files. <b>Sample</b> marks placeholders that show how a view will work; do not act on them.</p>' +
    '<p><b>Tabs, period and toggles.</b> Each tab opens with its conclusion and main charts; the named rows below them open the breakdown. The Period menu sets the span for price changes, baskets and news; where a tab does not use it, the menu says so. A custom period that starts more than about three months back begins at the last weekly close before the date.</p>' +
    '<p><b>Re-entry lights.</b> Five rules are read once a week, on the weekly close, and locked; daily updates are for news, macro shocks and Entravision. A green light describes a condition that is met. It is not a recommendation.</p>' +
    '<p>Periods count market sessions for the short spans: 7 days is the last 5 sessions and 30 days the last 21; 3, 6 and 12 months run by the calendar. An average over 50 or 200 sessions is what is often called a 50- or 200-day average. Baskets are equal-weight, in local currency, with dividends included: an average, so a few very large gains can lift it well above the typical stock, and stocks listed after a period began are counted from their first day of trading.</p><p>The AI sell-off is dated from the last day the basket stood within 3% of its high; dates come from a daily equal-weight index, changes from the average of the stocks.</p><p><b>Terms.</b> bp: a hundredth of a percentage point. Spread: the extra yield a borrower pays over government bonds. CCC: the weakest tier of high-yield (junk) bonds. SOFR and €STR: the overnight lending rates in dollars and euros. HICP: the euro area’s consumer price index. MOVE: an index of expected swings in Treasury yields. Backwardation: near-term volatility priced above three-month volatility, a sign of stress now. Beta: how far a share moves for a 1% move in the basket. BDC: a listed US private-credit fund.</p><p>The quotes under the charts are written by a rule from the numbers on screen, so they change with the period. <b>Dated research</b> marks figures and readings taken from public reports on the date shown.</p>';
  }
  return '<footer class="foot"><div class="wrap"><div class="togs">' +
    tog(S, 'foot:sources', 'Sources and dates', live + ' live sources' + (LIVE ? '; prices to ' + ldate(pxDate()) : ''), src) +
    tog(S, 'foot:read', 'How to read this page', 'Live and sample, periods, the five lights, terms', how) +
    '</div><p class="foot-n">An informational tool. Not investment advice.</p></div></footer>';
}

