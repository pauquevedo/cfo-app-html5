// Live data adapters (prices from Yahoo closes, macro from FRED; both read from ./data/latest.json).
var MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
var MONS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function ldate(s, yr) { var p = s.split('-'); return (p[2] ? +p[2] + ' ' : '') + MONS[+p[1] - 1] + (yr === false ? '' : ' ' + p[0]); }
function lkey(S) { return S.win === 'all' ? (S.start === '2022' ? 'all22' : 'all25') : S.win; }
function lSlice(daily, weekly, S) {
  var n = { y: 10, w: 6, m: 22 }[S.win];
  if (n) return daily.slice(-n);
  if (S.win === 'q') { var d0 = LIVE.quarter_start, q = daily.filter(function (p) { return p[0] >= d0; }); return daily.slice(-(q.length + 1)); }
  var st = lStartDate(S);
  if (isDaily(S) && daily.length && daily[0][0] <= st) { var i = 0; while (i + 1 < daily.length && daily[i + 1][0] <= st) i++; return daily.slice(i); }   // from the base close on
  var src = weekly || daily, out = src.filter(function (p) { return p[0] >= st; });
  return out.length > 1 ? out : src;
}
function lPts(arr, w, h) { var v = arr.map(function (p) { return p[1]; }).filter(function (x) { return x != null; }); return v.length > 1 ? C.pts(v, w, h) : ''; }
function lRange(S) {
  var ref = LIVE.companies.find(function (c) { return c.t === 'MSFT'; }) || LIVE.companies[0], d = ref.daily, last = d[d.length - 1][0];
  var from = S.win === 'y' ? d[d.length - 2][0] : S.win === 'w' ? d[d.length - 6][0] : S.win === 'm' ? d[d.length - 22][0] : S.win === 'all' ? (S.start === '2022' ? '2022-11-30' : '2025-01-01') : lStartDate(S);
  return (S.win === 'y' ? '' : ldate(from, from.slice(0, 4) !== last.slice(0, 4)) + ' – ') + ldate(last);
}
function lCos() { return LIVE.companies.map(function (c) { return [c.name, c.t, c.layer, c.sub, c.reg, c]; }); }
function lGauge(key, S) { var g = LIVE.gauges[key]; return g ? lSlice(g.daily, null, S) : []; }
function lSparks(S, pct) {
  var out = [], g = LIVE.gauges, k = lkey(S);
  if (g.nfci) out.push({ name: 'Credit stress (NFCI)', pts: lPts(lGauge('nfci', S).length > 3 ? lGauge('nfci', S) : g.nfci.daily.slice(-12), 160, 32), chg: g.nfci.last.toFixed(2).replace('-', '−'), color: '#4C9BE8' });
  if (g.semis_vs_spx) out.push({ name: 'Semis vs S&P 500', pts: lPts(lGauge('semis_vs_spx', S), 160, 32), chg: g.semis_vs_spx.ch[k] == null ? '—' : pct(g.semis_vs_spx.ch[k]), color: '#E8A33D' });
  if (g.vix) out.push({ name: 'VIX', pts: lPts(lGauge('vix', S), 160, 32), chg: g.vix.last.toFixed(1), color: '#B8C1CC' });
  if (g.hy) out.push({ name: 'High-yield spread', pts: lPts(lGauge('hy', S), 160, 32), chg: g.hy.last.toFixed(2) + '%', color: '#C2C9D3' });
  return out;
}
function mget(k) { return LIVE && LIVE.macro[k]; }
function sgn(x, d, unit) { return (Math.abs(x) < Math.pow(10, -d) / 2 ? '0' : (x > 0 ? '+' : '−') + fx(x, d)) + unit; }
function lastMove(up) {
  var m = up.monthly; for (var i = m.length - 1; i > 0; i--) if (m[i][1] !== m[i - 1][1]) { var dbp = Math.round((m[i][1] - m[i - 1][1]) * 100); return (dbp < 0 ? 'Cut ' : 'Raised ') + Math.abs(dbp) + ' bp, ' + ldate(m[i][0]); }
  return 'No change since ' + ldate(m[0][0]);
}
