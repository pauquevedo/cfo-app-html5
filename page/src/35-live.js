// Loading of the three data files, basket paths for the charts, and the macro table rows.
var LIVE = null, NEWS = null, ANA = null, READ = null, LIVE_MSG = '', LOADING = true, LIVE_ERR = false;
function loadLive(manual) {
  if (manual) { LIVE_MSG = 'Checking for a newer snapshot…'; draw(); }
  var failed = false;
  function get(u) { return fetch(u + '?ts=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  // The daily job writes latest.json and news.json to the live-data branch; read them from there so the page stays current.
  var LIVE_BASE = 'https://raw.githubusercontent.com/pauquevedo/cfo-app-html5/live-data/live/out/';
  var pn = get(LIVE_BASE + 'news.json').then(function (n) { NEWS = n; }).catch(function () {});
  var pl = get(LIVE_BASE + 'latest.json').then(function (d) { var prev = LIVE && LIVE.asof_utc; LIVE = d; LIVE_ERR = false; return prev; }, function () { failed = true; LIVE_ERR = !LIVE; return null; });
  var pr = get(LIVE_BASE + 'reading.json').then(function (r) { READ = r; }).catch(function () {});
  var pa = get('./data/analysis.json').then(function (a) { ANA = a; }).catch(function () {});
  // All files are awaited so the first full render happens once.
  return Promise.all([pl, pn, pa, pr]).then(function (r) {
    LOADING = false;
    var now = new Date(), t = ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2);      // 24-hour, the reader's own time
    LIVE_MSG = !manual ? '' : failed ? 'The data file could not be reached. Showing the last snapshot.' : r[0] === LIVE.asof_utc ? 'Checked at ' + t + ', your time: no newer snapshot yet.' : 'New snapshot loaded at ' + t + ', your time.';
    draw();
  });
}
function prevDay(iso) { var d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); }
function dShort(iso) { var p = iso.split('-'); return +p[2] + ' ' + MONS[+p[1] - 1]; }
function dMon(iso) { var p = iso.split('-'); return MONS[+p[1] - 1] + ' ' + p[0]; }
// Newest close in the data file, and a plain sentence on the stocks still carrying an older one (the price source had no later close for them).
function pxDate() { return LIVE.companies.reduce(function (a, c) { return c.last_date > a ? c.last_date : a; }, ''); }
function lagNote() {
  var top = pxDate(), lag = LIVE.companies.filter(function (c) { return c.last_date < top; });
  if (!lag.length) return '';
  var dates = lag.map(function (c) { return c.last_date; }).sort(), one = dates[0] === dates[dates.length - 1];
  var names = lag.slice(0, 3).map(function (c) { return c.name; }).join(', ') + (lag.length > 3 ? ' and ' + (lag.length - 3) + ' more' : '');
  return lag.length + ' of ' + LIVE.companies.length + ' stocks (' + names + ') still carry ' + (one ? 'the close of ' + dShort(dates[0]) : 'an older close, from ' + dShort(dates[0]) + ' at the earliest') + ': the price source had no later one.';
}

// The same for the funds and shares outside the basket: the price source delivers European listings a session late.
function assetDate() { return (LIVE.assets || []).reduce(function (a, x) { return x.last_date > a ? x.last_date : a; }, ''); }
function fundLag() {
  if (!LIVE || !LIVE.assets || !LIVE.assets.length) return null;
  var top = assetDate(), lag = LIVE.assets.filter(function (x) { return x.last_date < top; });
  if (!lag.length) return null;
  var dates = lag.map(function (x) { return x.last_date; }).sort(), one = dates[0] === dates[dates.length - 1], eu = lag.every(function (x) { return /\.[A-Z]{1,2}$/.test(x.sym); });
  return { n: lag.length, date: dates[0], txt: lag.length + ' of ' + LIVE.assets.length + ' funds and shares' + (eu ? ', all listed in Europe,' : '') + ' still carry ' +
    (one ? 'the close of ' + dShort(dates[0]) : 'an older close, from ' + dShort(dates[0]) + ' at the earliest') + ': the price source had no later one. For them the last session is that day, not ' + dShort(top) + '.' };
}
function fundLagNote() { var f = fundLag(); return f ? '<p class="note lag">' + f.txt + '</p>' : ''; }

// Equal-weight basket paths, rebased to 100 at the start of the window. Each stock is anchored on its own
// window change from the data file, so the last point always equals 100 + the average change shown elsewhere.
function basketPaths(S, cos) {
  var live = cos.filter(function (c) { return c.lv && Number.isFinite(c.chg); });
  if (live.length < 3) return null;
  var daily = isDaily(S), lastDate = live[0].lv.last_date, grid;
  if (daily) {
    var firsts = live.map(function (c) { return lSlice(c.lv.daily, c.lv.weekly, S)[0][0]; }).sort(), g0 = firsts[firsts.length - 1], set = {};
    live.forEach(function (c) { c.lv.daily.forEach(function (p) { if (p[0] >= g0) set[p[0]] = 1; }); });
    grid = Object.keys(set).sort();
  } else {
    var st = lStartDate(S), ref = live.reduce(function (a, c) { return c.lv.weekly.length > a.lv.weekly.length ? c : a; }, live[0]);
    grid = ref.lv.weekly.map(function (p) { return p[0]; }).filter(function (d) { return d >= st; });
  }
  var rows = live.map(function (c) {
    var src = daily ? c.lv.daily : c.lv.weekly, f = (1 + c.chg / 100) / c.lv.last, j = 0;
    return { c: c, x: grid.map(function (d) { while (j < src.length && src[j][0] <= d) j++; return j ? f * src[j - 1][1] : 1; }) };
  });
  function avg(sel) { var rs = rows.filter(function (r) { return sel(r.c); }); return grid.map(function (_, t) { return rs.length ? 100 * rs.reduce(function (a, r) { return a + r.x[t]; }, 0) / rs.length : null; }); }
  var out = { daily: daily, dates: grid.map(function (d) { return d > lastDate ? lastDate : d; }), all: avg(function () { return true; }), by: {} };
  ['energy', 'chips', 'infra', 'apps'].forEach(function (L) { out.by[L] = avg(function (c) { return c.layer === L; }); });
  if (!daily) {
    out.dates.unshift(baseLabel(S));
    out.all.unshift(100); Object.keys(out.by).forEach(function (L) { out.by[L].unshift(100); });
  }
  return out;
}
// One stock's price path over the window, as [dates, values].
function pricePath(lv, S) {
  var s = lSlice(lv.daily, lv.weekly, S);
  return { dates: s.map(function (p) { return p[0] > lv.last_date ? lv.last_date : p[0]; }), vals: s.map(function (p) { return p[1]; }) };
}

function macroRows() {
  var M = LIVE.macro;
  function mon(d) { return ldate(d).replace(/^1 /, ''); }
  function sp(k) { return M[k].monthly.slice(-24).map(function (p) { return p[1]; }); }
  function d30(m, mult, dg, unit) { return m.m30 == null ? '' : sgn((m.last - m.m30) * mult, dg, unit) + ' in 30 days'; }
  function pc30(m, dg) { return m.m30 == null ? '' : sgn((m.last / m.m30 - 1) * 100, dg, '%') + ' in 30 days'; }
  function day(m) { return ldate(m.date); }
  function mo(m) { return mon(m.date); }
  function prior(u) { return function (m) { return 'prior ' + m.prev.toFixed(1) + u; }; }
  function row(k, n, v, d, asof, why) { return M[k] ? { n: n, v: v(M[k]), d: d(M[k]), asof: asof(M[k]), why: why, vals: sp(k) } : null; }
  var G = [
    ['Rates', [
      M.fed_upper && M.fed_lower ? { n: 'Fed funds target', v: M.fed_lower.last.toFixed(2) + '–' + M.fed_upper.last.toFixed(2) + '%', d: lastMove(M.fed_upper), asof: ldate(M.fed_upper.date), why: 'Sets the floor for the cost of money', vals: sp('fed_upper') } : null,
      row('y2', '2-year Treasury', function (m) { return m.last.toFixed(2) + '%'; }, function (m) { return d30(m, 100, 0, ' bp'); }, day, 'Where markets see the Fed going'),
      row('y10', '10-year Treasury', function (m) { return m.last.toFixed(2) + '%'; }, function (m) { return d30(m, 100, 0, ' bp'); }, day, 'Discount rate for long-dated AI earnings'),
      row('curve', '10-year minus 2-year', function (m) { return sgn(m.last * 100, 0, ' bp'); }, function (m) { return d30(m, 100, 0, ' bp'); }, day, 'Long yields price data-centre bonds')]],
    ['Inflation and growth', [
      row('cpi', 'CPI, year on year', function (m) { return m.last.toFixed(1) + '%'; }, prior('%'), mo, 'Decides the Fed’s next move'),
      row('pce', 'Core PCE, year on year', function (m) { return m.last.toFixed(1) + '%'; }, prior('%'), mo, 'The measure the Fed targets at 2%'),
      row('gdp', 'Real GDP, annualised quarterly rate', function (m) { return m.last.toFixed(1) + '%'; }, prior('%'), function (m) { var p = m.date.split('-'); return 'Q' + (Math.floor((+p[1] - 1) / 3) + 1) + ' ' + p[0]; }, 'How fast the economy is growing')]],
    ['Jobs', [
      row('unrate', 'Unemployment rate', function (m) { return m.last.toFixed(1) + '%'; }, prior('%'), mo, 'Weak jobs cut enterprise IT budgets'),
      row('payrolls', 'Payrolls, 3-month average', function (m) { var a = m.monthly.slice(-3); return sgn(a.reduce(function (t, p) { return t + p[1]; }, 0) / a.length, 0, 'k'); }, function (m) { return 'latest month ' + sgn(m.last, 0, 'k'); }, mo, 'Trend in hiring'),
      row('claims', 'Jobless claims, 4-week average', function (m) { return Math.round(m.last / 1000) + 'k'; }, function (m) { return d30(m, 0.001, 0, 'k'); }, day, 'The earliest weekly sign of layoffs')]],
    ['Credit and markets', [
      row('nfci', 'Financial conditions (NFCI)', function (m) { return m.last.toFixed(2).replace('-', '−'); }, function (m) { return (m.last < 0 ? 'Loose, ' : 'Tight, ') + d30(m, 1, 2, ''); }, day, 'Below zero means credit is easy'),
      row('hy', 'High-yield spread', function (m) { return m.last.toFixed(2) + '%'; }, function (m) { return d30(m, 100, 0, ' bp'); }, day, 'What risky borrowers pay over Treasuries'),
      row('vix', 'VIX', function (m) { return m.last.toFixed(1); }, function (m) { return d30(m, 1, 1, ''); }, day, 'Expected S&P 500 volatility, 30 days'),
      (function () { var mv = insData() && insData().move; return mv ? { n: 'Bond volatility (MOVE)', v: mv.last.toFixed(1), d: sgn(mv.chg30, 1, '') + ' in 30 days' + (mv.below_sma ? ', below' : ', above') + ' its 20-session average', asof: ldate(mv.date), why: 'Expected swings in Treasury yields; calm bonds help long-dated assets', vals: mv.d.map(function (p) { return p[1]; }) } : null; })(),
      row('dollar', 'Dollar, broad index', function (m) { return m.last.toFixed(1); }, function (m) { return pc30(m, 1); }, day, 'Chip names earn about half abroad')]],
    ['Households', [
      row('mortgage', '30-year mortgage rate', function (m) { return m.last.toFixed(2) + '%'; }, function (m) { return d30(m, 1, 2, ' pt'); }, day, 'Housing and household confidence'),
      row('gas', 'Gasoline, $ per gallon', function (m) { return m.last.toFixed(2); }, function (m) { return pc30(m, 0); }, day, 'The price every voter sees'),
      row('sentiment', 'Consumer sentiment', function (m) { return m.last.toFixed(1); }, prior(''), mo, 'University of Michigan survey')]]
  ];
  return G.map(function (g) { return [g[0], g[1].filter(Boolean)]; }).filter(function (g) { return g[1].length; });
}
function mSeries(k, from) { var m = LIVE && LIVE.macro[k]; return m ? m.monthly.filter(function (p) { return p[0] >= from; }) : []; }
function liveWeek(X) {
  if (!LIVE) return;
  var M = LIVE.macro;
  X.week.forEach(function (w) {
    if (/^Fed decision/.test(w.e) && M.fed_upper) w.c = 'Target now ' + M.fed_lower.last.toFixed(2) + '–' + M.fed_upper.last.toFixed(2) + '%';
    if (/^CPI/.test(w.e) && M.cpi) w.c = 'Latest 12-month rate ' + M.cpi.last.toFixed(1) + '% (' + ldate(M.cpi.date).replace(/^1 /, '') + ')';
    if (/^Consumer sentiment/.test(w.e) && M.sentiment) w.c = 'Last reading ' + M.sentiment.last.toFixed(1);
  });
}
