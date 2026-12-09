// One-page brief, page assembly, render loop and events.
function briefView(S, v, D, X) {
  var L = TEMP.n - 1, t = TEMP.idx[L], z = zoneOf(t), bnd = TEMP.band[L], HT = heroText(S, v, D), R = X.rvc, M = LIVE && LIVE.macro, framed = window.self !== window.top;
  var pts = [], i, i0 = S.start === '2022' ? 0 : tFirst(2025, 0, 1), n = L - i0;
  for (i = i0; i <= L; i += 4) pts.push(((i - i0) / n * 300).toFixed(1) + ',' + (90 - TEMP.idx[i] * 0.9).toFixed(1));
  var lines = [];
  if (LIVE) lines.push(['Markets', HT.h + '.']);
  var ev = asset('EVC');
  if (ev && hasAssets()) lines.push(['Entravision', 'EVC closed at $' + ev.last.toFixed(2) + ' and ' + moved(aCh(ev, S)) + ' ' + perTxt(S) + '. ' + (fin(ev.worst_med) && ev.worst_n >= 6 ? 'In the AI basket’s ' + nWord(ev.worst_n) + ' worst weeks of two years it fell in ' + nWord(ev.worst_dn) + ', median ' + num(ev.worst_med, 1) + '.' : 'Its correlation with the AI basket over a year is ' + (fin(ev.c52) ? cf(ev.c52) : '–') + '.')]);
  if (hasAssets() && asset('GS') && asset('SPY') && asset('RSP')) lines.push(['Spillover', 'Since the sell-off began on ' + soTxt() + ' the AI basket has lost ' + Math.abs(aiSo()).toFixed(0) + '%; the S&P 500 ' + num(so(asset('SPY')), 1) + ', its equal-weight version ' + num(so(asset('RSP')), 1) + ', Goldman Sachs ' + num(so(asset('GS')), 0) + '.' + (M && M.ccc && M.hy ? ' Credit: CCC spread ' + pc(M.ccc.last, 1) + ', high-yield index ' + pc(M.hy.last) + '.' : '')]);
  if (M && M.sofr && M.estr && M.hicp && M.cpi) lines.push(['Cash', 'Overnight rates: ' + pc(M.sofr.last) + ' in dollars and ' + pc(M.estr.last) + ' in euros, against inflation of ' + M.cpi.last.toFixed(1) + '% and ' + M.hicp.last.toFixed(1) + '%.']);
  lines.push(['Verdict', 'Price momentum carries the market. Claude leans to an orderly correction (40%), Gemini to continued expansion (45%). <span class="mute">Sample.</span>']);
  lines.push(['Money', 'AI revenue covers 34% of AI capex. Oracle spends 142% of its operating cash flow on capex and Amazon 96%. <span class="mute">Sample.</span>']);
  lines.push(['Credit', 'Private credit holds 27% of data-centre debt. Data-centre bond spreads are wider; high-yield as a whole is calm. <span class="mute">Sample.</span>']);
  if (M && M.fed_upper && M.y10 && M.hy) lines.push(['Macro', 'Fed target ' + M.fed_lower.last.toFixed(2) + '–' + M.fed_upper.last.toFixed(2) + '%, 10-year Treasury at ' + M.y10.last.toFixed(2) + '%, high-yield spread ' + M.hy.last.toFixed(2) + '% (FRED, ' + ldate(M.y10.date) + ').']);
  lines.push(['This week', 'Fed decision on Wednesday; CPI, Oracle and Broadcom results on Thursday. <span class="mute">Example calendar.</span>']);
  var text = 'AI Cycle Monitor, one-page brief\n' + (LIVE ? 'Prices and macro to ' + ldate(pxDate()) + (lagNote() ? '. ' + lagNote() : '') : 'Sample numbers') + '\n\nAI Temperature (sample): ' + Math.round(t) + ' of 100, ' + z.name.toLowerCase() + ', likely range ' + Math.round(t - bnd) + ' to ' + Math.round(t + bnd) + '\n\n' +
    lines.map(function (l, q) { return (q + 1) + '. ' + l[0] + ': ' + plain(l[1]); }).join('\n') + '\n\nScenarios (sample), Claude / Gemini\n' + v.scen.map(function (s) { return '- ' + s.name + ': ' + s.c + ' / ' + s.g; }).join('\n') + '\n\nInformational only, not investment advice.';
  var h = '<div class="wrap"><div class="briefbar">' + btn(function () { C.setState({ brief: false }); }, 'b', 'Back to the monitor', 'back') + '<span style="display:flex;gap:8px;align-items:center"><span class="note" id="copied" role="status"></span>' +
    btn(function () { var el = document.getElementById('copied'); try { navigator.clipboard.writeText(text).then(function () { el.textContent = 'Copied.'; }, function () { el.textContent = 'Copying was blocked; select the text instead.'; }); } catch (e) { el.textContent = 'Copying was blocked; select the text instead.'; } }, 'b', 'Copy as text', 'copy') +
    (framed ? '' : btn(function () { window.print(); }, 'b b-p', 'Print or save as PDF', 'print')) + '</span></div>';
  h += '<article class="sheet"><div class="sheet-h"><b>AI Cycle Monitor, one-page brief</b><span>' + (LIVE ? 'Prices and macro to ' + ldate(pxDate()) + '. ' + (lagNote() ? esc(lagNote()) + ' ' : '') + 'Analysis is sample text.' : 'Sample numbers') + '</span></div>';
  h += '<div class="sheet-r"><span class="n">' + Math.round(t) + '</span><div><div style="font:700 22px var(--f-display)">' + z.name + ', not extreme</div><div class="mute" style="font-size:14px">AI Temperature out of 100, likely range ' + Math.round(t - bnd) + ' to ' + Math.round(t + bnd) + '. Sample values.</div></div></div>';
  h += '<ol>' + each(lines, function (l) { return '<li><span><b>' + l[0] + '.</b> ' + l[1] + '</span></li>'; }) + '</ol>';
  h += '<div class="b3"><div><h3>AI Temperature since ' + v.startLabel + '</h3><svg viewBox="0 0 300 90" width="100%" height="90" preserveAspectRatio="none" role="img" aria-label="Index history"><line x1="0" x2="300" y1="36" y2="36" stroke="#dde2ec" vector-effect="non-scaling-stroke"/><polyline points="' + pts.join(' ') + '" fill="none" stroke="#f47230" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg><div class="mute" style="font-size:13px">The line marks 60, where “hot” starts.</div></div>';
  h += '<div><h3>Capex as share of operating cash flow</h3>' + hbars(v.capex.map(function (k) { return { l: k.name, v: parseFloat(k.v), t: txtTone(k.v), c: toneVar(k.color === 'cool' ? '' : k.color) }; }), { max: 150, mk: 100 }) + '</div>';
  h += '<div><h3>AI revenue as share of AI capex</h3><div class="cols8">' + each(R.q, function (q, j) { var p = Math.round(R.rv[j] / R.cx[j] * 100); return '<div><span>' + p + '%</span><i style="height:' + (p * 1.7) + 'px"></i></div>'; }) + '</div><div class="mute" style="font-size:13px">' + R.q[0] + ' to ' + R.q[R.q.length - 1] + '</div></div></div>';
  h += '<div class="b2"><div><h3>Scenarios</h3>' + table(['Scenario', ['Claude', 'r'], ['Gemini', 'r']], v.scen.map(function (s) { return [s.name, s.c, s.g]; })) + '</div>';
  h += '<div><h3>What to watch</h3>' + table(['Date', 'Event'], X.week.slice(0, 4).map(function (w) { return ['<span class="wn">' + w.d + '</span>', w.e]; })) + '</div></div>';
  h += '<p class="fine">Analysis written by Claude Fable 5.2 and Gemini, not reviewed by a person. Informational only, not investment advice. ' + (LIVE ? 'The Markets and Macro lines come from the data files; every other figure on this sheet is a sample.' : 'Every figure on this sheet is a sample.') + '</p></article></div>';
  return h;
}
function loadingView() {
  return '<header class="band"><div class="wrap"><div class="mast"><div class="brand">AI Cycle Monitor</div><div class="mast-r"><span role="status">Loading the data files…</span></div></div><div class="hero"><div><h1>Loading prices, macro and news</h1><p class="dek">This takes a moment on a slow connection.</p></div></div></div></header>';
}
function page(v, S) {
  var X = extraData(); liveWeek(X);
  var D = derive(S, v);
  if (S.brief) return briefView(S, v, D, X);
  return bandView(S, v, D) + barView(S, v) + '<main>' + marketsSection(S, v, D) + tempSection(S) + newsSection(S, v, X) + evcSection(S, v, D) + cashSection(S, v, D) + compareSection(S, v, D) + divesSection(S, v, D, X) + macroSection() + '</main>' + footView(D);
}

var C = new Component({}), APP = document.getElementById('app');
function draw() {
  var ae = document.activeElement, key = ae && ae.getAttribute ? ae.getAttribute('data-k') : null, fid = ae && ae.id;
  disposeCharts(); ACTIONS = []; CH = [];
  APP.innerHTML = LOADING ? loadingView() : page(C.renderVals(), C.state);
  mountCharts(); markWide();
  if (!LOADING) INTRO = false;
  var el = key ? APP.querySelector('[data-k="' + key + '"]') : fid ? document.getElementById(fid) : null;
  if (el && el.focus) el.focus({ preventScroll: true });
}
document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-a]'); if (b) { var f = ACTIONS[+b.getAttribute('data-a')]; if (f) f(); } });
document.addEventListener('input', function (e) {
  var k = e.target.getAttribute && e.target.getAttribute('data-st'); if (!k) return;
  C.state.st[k] = +e.target.value;
  document.getElementById('stv-' + k).textContent = stLabel(k, C.state.st[k]);
  document.getElementById('stressOut').innerHTML = stressOutHtml(C.state.st);
});
document.addEventListener('change', function (e) {
  if (e.target.id === 'start') C.setState({ start: e.target.value });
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
// follow the viewer's theme, and redraw charts once the web fonts are in
new MutationObserver(function () { if (!LOADING) draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
if (window.matchMedia) { var mq = window.matchMedia('(prefers-color-scheme: dark)'), onMq = function () { if (!LOADING) draw(); }; if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq); }
if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (EC.length) { disposeCharts(); mountCharts(); } });
window.__ecLate = function () { if (!LOADING) { disposeCharts(); mountCharts(); } };
draw();
loadLive();
