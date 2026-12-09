// AI Temperature: sample series by block and the window helpers.
var TB = [['Price', 0.25, 34, 84, 9, 1.1], ['Valuation', 0.20, 42, 79, 6, 2.3], ['Credit', 0.25, 47, 64, 7, 3.7], ['Stress', 0.15, 55, 55, 9, 4.9], ['Geopolitics', 0.15, 38, 72, 8, 6.1]];
var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
var TEMP = (function () {
  var d = new Date(Date.UTC(2022, 10, 30)), end = Date.UTC(2026, 11, 8), dates = [];
  while (d.getTime() <= end) { var wd = d.getUTCDay(); if (wd && wd < 6) dates.push(new Date(d.getTime())); d.setUTCDate(d.getUTCDate() + 1); }
  var n = dates.length, T = n - 1;
  function noise(i, s, a) { return a * (Math.sin(i * 0.031 + s) * 0.55 + Math.sin(i * 0.087 + s * 2.1) * 0.3 + Math.sin(i * 0.23 + s * 3.3) * 0.15 + Math.sin(i * 0.61 + s * 5.7) * 0.08); }
  var blocks = TB.map(function (b) {
    var ar = [], x = 0, seed = b[5] * 1000;
    for (var j = 0; j < n; j++) { var u = Math.sin((j + seed) * 12.9898) * 43758.5453; u = (u - Math.floor(u)) * 2 - 1; x = 0.9 * x + u * b[4] * 0.2; ar.push(x); }
    var arr = [], n0 = noise(0, b[5], b[4]) + ar[0], nT = noise(T, b[5], b[4]) + ar[T];
    for (var i = 0; i < n; i++) { var t = i / T, trend = b[2] + (b[3] - b[2]) * (t * t * (3 - 2 * t));
      arr.push(Math.max(2, Math.min(98, trend + noise(i, b[5], b[4]) + ar[i] - n0 * (1 - t) - nT * t))); }
    arr[T] = b[3]; return arr;
  });
  var idx = [], band = [];
  for (var i = 0; i < n; i++) { var v = 0; blocks.forEach(function (a, k) { v += a[i] * TB[k][1]; }); idx.push(v); band.push(5 + 1.5 * Math.abs(Math.sin(i * 0.05)) * (i === T ? 0 : 1)); }
  band[T] = 6;
  return { dates: dates, blocks: blocks, idx: idx, band: band, n: n };
})();
function tDate(d, yr) { return d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + (yr ? ' ' + d.getUTCFullYear() : ''); }
function tFirst(y, m, dd) { var t = Date.UTC(y, m, dd); for (var i = 0; i < TEMP.n; i++) if (TEMP.dates[i].getTime() >= t) return i; return 0; }
function tStart(S) {
  var L = TEMP.n - 1;
  function at(iso) { var p = iso.split('-'); return tFirst(+p[0], +p[1] - 1, +p[2]); }
  var i = { y: L - 9, w: L - 5, m: L - 21, m3: L - 63, m6: L - 126, y1: L - 252, q: tFirst(2026, 9, 1), ytd: tFirst(2026, 0, 2), all: S.start === '2022' ? 0 : tFirst(2025, 0, 1) }[S.win];
  if (S.win === 'so') i = at(sellOff()); else if (S.win === 'cu') i = at(cuFrom(S));
  return Math.max(0, Math.min(L - 1, i == null ? L - 9 : i));
}
function tBase(S) { var L = TEMP.n - 1; return S.win === 'y' ? L - 1 : tStart(S); }
function tDelta(a, S) { var x = a[TEMP.n - 1] - a[tBase(S)]; return (Math.abs(x) < 0.05 ? '0.0' : (x > 0 ? '▲ +' : '▼ −') + Math.abs(x).toFixed(1)); }
function niceTicks(lo, hi) { var span = hi - lo, st = span > 40 ? 20 : span > 16 ? 5 : span > 8 ? 2 : 1, t = [], v = Math.ceil(lo / st) * st; for (; v <= hi + 1e-9; v += st) t.push(v); return t; }
function tRange(arrs, i0, pad, minSpan) {
  var lo = 1e9, hi = -1e9; arrs.forEach(function (a) { for (var i = i0; i < TEMP.n; i++) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]); } });
  lo -= pad; hi += pad; if (hi - lo < minSpan) { var c = (hi + lo) / 2; lo = c - minSpan / 2; hi = c + minSpan / 2; }
  return [Math.max(0, Math.floor(lo)), Math.min(100, Math.ceil(hi))];
}
function tXlabels(i0) {
  var L = TEMP.n - 1, k = 5, out = [], span = L - i0, yr = span > 200;
  for (var j = 0; j < k; j++) { var i = Math.round(i0 + span * j / (k - 1)); out.push(yr ? MON[TEMP.dates[i].getUTCMonth()] + ' ' + TEMP.dates[i].getUTCFullYear() : tDate(TEMP.dates[i])); }
  return out;
}
function tempHeadline(S) {
  var L = TEMP.n - 1, b0 = tBase(S), dI = TEMP.idx[L] - TEMP.idx[b0], best = 0, bv = -1e9;
  TEMP.blocks.forEach(function (a, k) { var c = (a[L] - a[b0]) * TB[k][1]; if (Math.abs(c) > bv) { bv = Math.abs(c); best = k; } });
  var dir = Math.abs(dI) < 0.5 ? 'Temperature flat' : dI > 0 ? 'Temperature up ' + dI.toFixed(1) + ' points' : 'Temperature down ' + Math.abs(dI).toFixed(1) + ' points';
  var blk = TEMP.blocks[best][L] - TEMP.blocks[best][b0];
  return dir + ' ' + perWords(S).tin + '; ' + TB[best][0].toLowerCase() + ' moved it most (' + (blk >= 0 ? '+' : '−') + Math.abs(blk).toFixed(1) + ')';
}
