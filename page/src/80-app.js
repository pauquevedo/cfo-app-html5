// One-page brief, page assembly, render loop and events.
function briefView(S, v, D, X) {
  var L = TEMP.n - 1, t = TEMP.idx[L], z = zoneOf(t), bnd = TEMP.band[L], HT = heroText(S, v, D), R = X.rvc, M = LIVE && LIVE.macro, framed = window.self !== window.top;
  var pts = [], i, i0 = S.start === '2022' ? 0 : tFirst(2025, 0, 1), n = L - i0;
  for (i = i0; i <= L; i += 4) pts.push(((i - i0) / n * 300).toFixed(1) + ',' + (90 - TEMP.idx[i] * 0.9).toFixed(1));
  // live lines first; placeholders are kept apart and each one says it is a sample
  var lines = [], RE = reData(), ev = asset('EVC');
  if (LIVE) lines.push(['Markets', HT.h + '.']);
  if (RE) lines.push(['Re-entry lights', each(RE.signals, function (s, j) { return (j ? '; ' : '') + LIGHT[s.id].short.toLowerCase().replace(/\bai\b/, 'AI') + ' ' + (LT[s.status] || 'no reading').toLowerCase(); }).replace(/^./, function (c) { return c.toUpperCase(); }) + '. ' + dragTxt(RE)]);
  if (ev && hasAssets()) lines.push(['Entravision', 'EVC closed at $' + ev.last.toFixed(2) + ' and ' + moved(aCh(ev, S)) + ' ' + perTxt(S) + '. ' + (fin(ev.worst_med) && ev.worst_n >= 6 ? 'In the AI basket’s ' + nWord(ev.worst_n) + ' worst weeks of two years it fell in ' + nWord(ev.worst_dn) + ', median ' + num(ev.worst_med, 1) + '.' : 'Its correlation with the AI basket over a year is ' + (fin(ev.c52) ? cf(ev.c52) : '–') + '.')]);
  if (hasAssets() && asset('GS') && asset('SPY') && asset('RSP')) lines.push(['Spillover', 'Since the sell-off began on ' + soTxt() + ' the AI basket has lost ' + Math.abs(aiSo()).toFixed(0) + '%; the S&P 500 ' + num(so(asset('SPY')), 1) + ', its equal-weight version ' + num(so(asset('RSP')), 1) + ', Goldman Sachs ' + num(so(asset('GS')), 0) + '.' + (M && M.ccc && M.hy ? ' Credit: CCC spread ' + pc(M.ccc.last, 1) + ', high-yield index ' + pc(M.hy.last) + '.' : '')]);
  if (M && M.sofr && M.estr && M.hicp && M.cpi) lines.push(['Cash', 'Overnight rates: ' + pc(M.sofr.last) + ' in dollars and ' + pc(M.estr.last) + ' in euros, against inflation of ' + M.cpi.last.toFixed(1) + '% and ' + M.hicp.last.toFixed(1) + '%.']);
  if (M && M.fed_upper && M.y10 && M.hy) lines.push(['Macro', 'Fed target ' + M.fed_lower.last.toFixed(2) + '–' + M.fed_upper.last.toFixed(2) + '%, 10-year Treasury at ' + M.y10.last.toFixed(2) + '%, high-yield spread ' + M.hy.last.toFixed(2) + '% (FRED, ' + ldate(M.y10.date) + ').']);
  var samples = [['AI Temperature', Math.round(t) + ' of 100, ' + z.name.toLowerCase() + ', likely range ' + Math.round(t - bnd) + ' to ' + Math.round(t + bnd) + '.'],
    ['Verdict', 'Price momentum carries the market; an orderly correction and continued expansion are the two leading scenarios.'],
    ['Money', 'AI revenue covers 34% of AI capex. Oracle spends 142% of its operating cash flow on capex and Amazon 96%.'],
    ['Credit', 'Private credit holds 27% of data-centre debt. Data-centre bond spreads are wider; high-yield as a whole is calm.'],
    ['This week', 'Fed decision on Wednesday; CPI, Oracle and Broadcom results on Thursday.']];
  var leadTxt = RE ? countsTxt(RE) : LIVE ? HT.h : 'Sample numbers';
  var leadSub = RE ? 'Re-entry lights, week to ' + ldate(RE.week_ending) + (RE.final ? ', final reading' : ', provisional reading') + '. A light describes a condition that is met, not a recommendation.' : '';
  var dates = LIVE ? 'Prices and macro to ' + ldate(pxDate()) + (lagNote() ? '. ' + lagNote() : '') : 'Sample numbers';
  var text = 'Simplemente finanzas, AI one-page brief\n' + dates + '\n\n' + leadTxt + (leadSub ? '\n' + leadSub : '') + '\n\n' +
    lines.map(function (l, q) { return (q + 1) + '. ' + l[0] + ': ' + plain(l[1]); }).join('\n') +
    '\n\nPlaceholders (sample values that show how the view will work; not analysis)\n' + samples.map(function (l) { return '- ' + l[0] + ' (sample): ' + l[1]; }).join('\n') +
    '\n- Scenarios (sample), two models: ' + v.scen.map(function (s) { return s.name + ' ' + s.c + ' / ' + s.g; }).join('; ') + '\n\nInformational only, not investment advice.';
  var h = '<div class="wrap"><div class="briefbar">' + btn(function () { C.setState({ brief: false }); }, 'b', 'Back to the monitor', 'back') + '<span style="display:flex;gap:8px;align-items:center"><span class="note" id="copied" role="status"></span>' +
    btn(function () { var el = document.getElementById('copied'); try { navigator.clipboard.writeText(text).then(function () { el.textContent = 'Copied.'; }, function () { el.textContent = 'Copying was blocked; select the text instead.'; }); } catch (e) { el.textContent = 'Copying was blocked; select the text instead.'; } }, 'b', 'Copy as text', 'copy') +
    (framed ? '' : btn(function () { window.print(); }, 'b b-p', 'Print or save as PDF', 'print')) + '</span></div>';
  h += '<article class="sheet"><div class="sheet-h"><b>Simplemente finanzas, AI one-page brief</b><span>' + esc(dates) + '.</span></div>';
  h += '<div class="sheet-r sheet-l"><div><div class="sheet-v">' + leadTxt + '</div>' + (leadSub ? '<div class="mute" style="font-size:14px">' + leadSub + '</div>' : '') +
    (RE ? '<div class="sheet-ls">' + each(RE.signals, function (s) { return '<span class="sheet-li"><b>' + LIGHT[s.id].short + '</b>' + light(s.status) + '</span>'; }) + '</div>' : '') + '</div></div>';
  h += '<ol>' + each(lines, function (l) { return '<li><span><b>' + l[0] + '.</b> ' + l[1] + '</span></li>'; }) + '</ol>';
  h += '<div class="sheet-s"><h3>Placeholders: sample values that show how these views will work. Not analysis; do not act on them</h3><ul>' + each(samples, function (l) { return '<li><b>' + l[0] + ' (sample).</b> ' + l[1] + '</li>'; }) + '</ul>';
  h += '<div class="b3"><div><h3>AI Temperature since ' + v.startLabel + ' (sample)</h3><svg viewBox="0 0 300 90" width="100%" height="90" preserveAspectRatio="none" role="img" aria-label="Sample index history"><line x1="0" x2="300" y1="36" y2="36" stroke="#dde2ec" vector-effect="non-scaling-stroke"/><polyline points="' + pts.join(' ') + '" fill="none" stroke="#8a94ab" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg><div class="mute" style="font-size:13px">The line marks 60, where “hot” starts.</div></div>';
  h += '<div><h3>Capex as share of operating cash flow (sample)</h3>' + hbars(v.capex.map(function (k) { return { l: k.name, v: parseFloat(k.v), t: txtTone(k.v), c: 'var(--cx)' }; }), { max: 150, mk: 100 }) + '</div>';
  h += '<div><h3>AI revenue as share of AI capex (sample)</h3><div class="cols8 cols8-s">' + each(R.q, function (q, j) { var p = Math.round(R.rv[j] / R.cx[j] * 100); return '<div><span>' + p + '%</span><i style="height:' + (p * 1.7) + 'px"></i></div>'; }) + '</div><div class="mute" style="font-size:13px">' + R.q[0] + ' to ' + R.q[R.q.length - 1] + '</div></div></div>';
  h += '<div class="b2"><div><h3>Scenarios (sample)</h3>' + table(['Scenario', ['Model A', 'r'], ['Model B', 'r']], v.scen.map(function (s) { return [s.name, s.c, s.g]; })) + '</div>';
  h += '</div></div>';
  h += '<p class="fine">Informational only, not investment advice. ' + (LIVE ? 'The lead and the numbered lines come from the data files (Yahoo Finance, FRED, SEC). Everything under “Placeholders” is sample content that no model or person has written as analysis.' : 'Every figure on this sheet is a sample.') + '</p></article></div>';
  return h;
}

function loadingView() {
  return '<header class="band"><div class="wrap"><div class="mast"><div class="mast-l"><div class="brand">Simplemente finanzas</div></div><div class="mast-r"><span role="status">Loading the data files…</span></div></div><div class="hero"><div><h1>Loading prices, macro and news</h1><p class="dek">This takes a moment on a slow connection.</p></div></div></div></header>';
}
// The sub-tabs of AI Markets, at the top of the tab they belong to.
function subTabs(S) {
  var t = TOP_TABS.filter(function (x) { return x[2] && inTab(x, S.view); })[0];
  if (!t) return '';
  return '<div class="wrap"><div class="subtabs" role="group" aria-label="' + t[1] + '">' + each(t[2], function (s) {
    return '<button type="button" class="stab" data-a="' + act(function () { setView(s[0]); }) + '" data-k="stab-' + s[0] + '"' + (S.view === s[0] ? ' aria-current="page"' : '') + '>' + s[1] + '</button>'; }) + '</div></div>';
}
function page(v, S) {
  var X = extraData(); liveWeek(X);
  var D = derive(S, v);
  if (S.brief) return briefView(S, v, D, X);
  var SEC = { reentry: function () { return reentrySection(S); }, markets: function () { return marketsSection(S, v, D); }, evc: function () { return evcSection(S, v, D); }, cash: function () { return cashSection(S, v, D); },
    compare: function () { return compareSection(S, v, D); }, dives: function () { return divesSection(S, v, D, X); }, macro: function () { return macroSection(S); }, news: function () { return newsSection(S, v, X); },
    global: function () { return globalSection(S); },
    adtech: function () { return adtechSection(S, v); },
    adnews: function () { return adnewsSection(S, v); },
    spill: function () { return '<section class="sec wrap" id="spill">' + DIVE.spill(S, v, D) + '</section>'; },
    eu: function () { return regionSection(S, v, 'eu'); }, apac: function () { return regionSection(S, v, 'apac'); },
    cn: function () { return regionSection(S, v, 'cn'); }, es: function () { return regionSection(S, v, 'es'); } };
  // one tab at a time; with ?all=1 every section is written out with its toggles open (the static export and printing read that)
  var body = S.all ? VIEWS.map(function (t) { return SEC[t[0]](); }).join('') : (SEC[S.view] || SEC.reentry)();
  return bandView(S, v) + barView(S, v) + '<main>' + (S.all ? '' : subTabs(S)) + body + '</main>' + footView(D, S);
}
var C = new Component({}), APP = document.getElementById('app');
if (/[?&]all=1/.test(location.search)) C.state.all = true;
if (viewOfHash()) C.state.view = viewOfHash();
(function () { var k = keptPeriod(); if (k) { Object.assign(C.state, perState(k.v)); if (k.from) C.state.from = k.from; } })();
window.addEventListener('hashchange', function () {
  var v = viewOfHash() || 'news';
  if (!C.state.all && v !== C.state.view) C.setState({ view: v, nav: false, brief: false });
});
// The page is redrawn whole, so the tab strip would jump back to its start: keep its place and bring the open tab into view, with a neighbour peeking.
function tabInView(sl) {
  var ts = APP.querySelector('.tabs'); if (!ts) return;
  ts.scrollLeft = sl;
  var cur = ts.querySelector('[aria-current="page"]'); if (!cur) return;
  var a = ts.getBoundingClientRect(), r = cur.getBoundingClientRect(), pad = Math.min(28, Math.max(0, (a.width - r.width) / 2));
  if (r.left < a.left + pad) ts.scrollLeft += r.left - a.left - pad;
  else if (r.right > a.right - pad) ts.scrollLeft += r.right - a.right + pad;
  tabEdges(ts);
}
// A strip that continues past the screen fades at that edge.
function tabEdges(ts) {
  ts.classList.toggle('more-l', ts.scrollLeft > 2);
  ts.classList.toggle('more-r', ts.scrollLeft + ts.clientWidth < ts.scrollWidth - 2);
}
document.addEventListener('scroll', function (e) { var t = e.target; if (t && t.classList && t.classList.contains('tabs')) tabEdges(t); }, true);
window.addEventListener('resize', function () { var ts = APP && APP.querySelector('.tabs'); if (ts) tabEdges(ts); });
// Paper has no toggles: print the open tab with its breakdowns open, then put the page back as it was.
var PRINT_THEME;
window.addEventListener('beforeprint', function () {
  var r = document.documentElement; PRINT_THEME = r.getAttribute('data-mode');
  if (isDark()) r.removeAttribute('data-mode');
  if (LOADING || C.state.brief || PRINTING) return; PRINTING = true; draw(); });
window.addEventListener('afterprint', function () {
  var r = document.documentElement;
  if (PRINT_THEME === undefined) { /* no print in progress */ } else if (PRINT_THEME === null) r.removeAttribute('data-mode'); else r.setAttribute('data-mode', PRINT_THEME);
  PRINT_THEME = undefined;
  if (!PRINTING) return; PRINTING = false; draw(); });
function draw() {
  var ae = document.activeElement, key = ae && ae.getAttribute ? ae.getAttribute('data-k') : null, fid = ae && ae.id;
  if (LIVE && !perOk(perValue(C.state))) C.state.win = 'y';                                  // a period the loaded file cannot serve
  applyCustom(C.state);
  var ts = APP.querySelector('.tabs'), sl = ts ? ts.scrollLeft : 0;
  disposeCharts(); ACTIONS = []; CH = [];
  APP.innerHTML = LOADING ? loadingView() : page(C.renderVals(), C.state);
  tabInView(sl);
  mountCharts(); markWide();
  if (!LOADING) INTRO = false;
  var el = key ? APP.querySelector('[data-k="' + key + '"]') : fid ? document.getElementById(fid) : null;
  if (el && el.focus) el.focus({ preventScroll: true });
}
document.addEventListener('click', function (e) {
  var t = e.target.closest && e.target.closest('summary[data-tog]');
  if (t) { e.preventDefault(); flipTog(t.getAttribute('data-tog')); return; }     // the state lives in the app, so a toggle survives every redraw
  var b = e.target.closest && e.target.closest('[data-a]'); if (b) { var f = ACTIONS[+b.getAttribute('data-a')]; if (f) f(); }
});
document.addEventListener('input', function (e) {
  var k = e.target.getAttribute && e.target.getAttribute('data-st'); if (!k) return;
  C.state.st[k] = +e.target.value;
  document.getElementById('stv-' + k).textContent = stLabel(k, C.state.st[k]);
  document.getElementById('stressOut').innerHTML = stressOutHtml(C.state.st);
});
document.addEventListener('change', function (e) {
  if (e.target.id === 'period') { var pv = e.target.value; C.setState(Object.assign(perState(pv), pv === 'cu' && !C.state.from ? { from: cuFrom(C.state) } : {})); keepPeriod(C.state); }
  else if (e.target.id === 'pfrom') { var d = e.target.value, last = lastClose(); if (/^\d{4}-\d\d-\d\d$/.test(d)) { C.setState({ from: d < '2022-11-30' ? '2022-11-30' : d >= last ? prevDay(last) : d }); keepPeriod(C.state); } }
  else if (e.target.id === 'cosel') C.setState({ co: e.target.value });
  else if (e.target.getAttribute && e.target.getAttribute('data-st')) draw();
});
// reading on the thermal strip
document.addEventListener('mousemove', function (e) {
  var p = e.target.closest && e.target.closest('#strip'); if (!p) return;
  var r = p.getBoundingClientRect(), L = TEMP.n - 1, f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), i = Math.round(f * L), x = i / L * r.width, sx = p.querySelector('.sx'), tp = p.querySelector('.stip'), val = TEMP.idx[i];
  sx.hidden = false; sx.style.left = x + 'px';
  tp.hidden = false; tp.innerHTML = '<b>' + val.toFixed(1) + ', ' + zoneOf(val).name.toLowerCase() + '</b>' + tDate(TEMP.dates[i], 1);
  tp.style.left = (x > r.width - 170 ? x - 158 : x + 12) + 'px';
});
document.addEventListener('mouseout', function (e) {
  var p = e.target.closest && e.target.closest('#strip');
  if (p && !p.contains(e.relatedTarget)) { p.querySelector('.sx').hidden = true; p.querySelector('.stip').hidden = true; }
});
// redraw when the reader switches light or dark (charts read their colours when drawn), and once the web fonts are in
new MutationObserver(function () { if (!LOADING) draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (EC.length) { disposeCharts(); mountCharts(); } });
window.__ecLate = function () { if (!LOADING) { disposeCharts(); mountCharts(); } };
draw();
loadLive();

document.addEventListener('click', function (e) { if (C.state.more && !(e.target.closest && e.target.closest('.more'))) C.setState({ more: false }); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && C.state.more) C.setState({ more: false }); });
