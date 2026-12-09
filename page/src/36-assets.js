// Assets next to the AI basket (latest.json: assets, ai, evc) and the dated analysis file (analysis.json).
var AMAP = null, AMAP_AT = null;
function hasAssets() { return !!(LIVE && LIVE.assets && LIVE.assets.length && LIVE.ai && LIVE.ai.peak); }
function asset(id) {
  if (!LIVE || !LIVE.assets) return null;
  if (AMAP_AT !== LIVE.asof_utc) { AMAP = {}; LIVE.assets.forEach(function (a) { AMAP[a.id] = a; }); AMAP_AT = LIVE.asof_utc; }
  return AMAP[id] || null;
}
function aGroup(g) { return LIVE && LIVE.assets ? LIVE.assets.filter(function (a) { return a.grp === g; }) : []; }
function aCh(a, S) { return a && a.ch ? a.ch[lkey(S)] : null; }
function avgOf(list, f) { var v = list.map(f).filter(function (x) { return x != null && isFinite(x); }); return v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null; }
function aiCh(k) { return LIVE ? avgOf(LIVE.companies, function (c) { return c.ch[k]; }) : null; }
function cur(a) { return a.ccy === 'EUR' ? '€' : '$'; }
function mem(a, S) { return { lv: a, chg: aCh(a, S) }; }
function fin(x) { return x != null && isFinite(x); }
function medianOf(list) { var s = list.filter(function (x) { return x != null && isFinite(x); }).sort(function (a, b) { return a - b; }); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; }
function dg(x) { return Math.abs(x) >= 100 ? 0 : 1; }
function pc(x, d) { return x.toFixed(d == null ? 2 : d) + '%'; }
function usd(x) { return x >= 1e9 ? '$' + (x / 1e9).toFixed(2) + 'bn' : x >= 1e6 ? '$' + (x / 1e6).toFixed(x >= 1e8 ? 0 : 1) + 'm' : '$' + Math.round(x).toLocaleString('en-US'); }
function tsDate(sec) { return new Date(sec * 1000).toISOString().slice(0, 10); }
function sdate(d) { return !d ? 'undated' : d.length === 4 ? d : /^\d{4}-\d\d(-\d\d)?$/.test(d) ? ldate(d) : d; }
function moved(x, d) { return Math.abs(x) < 0.05 ? 'was flat' : (x > 0 ? 'rose ' : 'fell ') + Math.abs(x).toFixed(d == null ? dg(x) : d) + '%'; }
function gained(x, d, plural) { return Math.abs(x) < (d === 2 ? 0.005 : 0.05) ? (plural ? 'were flat' : 'was flat') : (x > 0 ? 'gained ' : 'lost ') + Math.abs(x).toFixed(d == null ? dg(x) : d) + '%'; }
function usdM(x) { return '$' + (x / 1e6).toFixed(2) + 'm'; }
function cf(x) { return x.toFixed(2).replace('-', '−'); }
function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
function nWord(n) { return ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] || String(n); }
function peakTxt() { return ldate(LIVE.ai.peak); }
// the fall being measured starts on the last day the basket stood near its high (the pipeline finds it); older files only know the peak
function soDate() { return LIVE.ai.start || LIVE.ai.peak; }
function soTxt(yr) { return ldate(soDate(), yr); }
function so(a) { return a ? (fin(a.so) ? a.so : a.pk) : null; }
function aiSo() { return fin(LIVE.ai.since_start) ? LIVE.ai.since_start : LIVE.ai.since_peak; }
function twoPeaks() { return !!(LIVE.ai.start && LIVE.ai.start !== LIVE.ai.peak); }
function runTxt() {
  var A = LIVE.ai, spy = asset('SPY'), qqq = asset('QQQ');
  if (!twoPeaks()) return 'The equal-weight basket set its high on ' + peakTxt() + '; the fall is measured from that day.';
  return 'The equal-weight basket set its high on ' + peakTxt() + (A.dip && fin(A.dip.chg) ? ', fell ' + Math.abs(A.dip.chg).toFixed(0) + '% by ' + ldate(A.dip.date, false) : '') + ' and was back within ' + Math.max(1, Math.ceil(Math.abs(A.gap || 0))) + '% of that high on ' + ldate(A.start, false) +
    (spy && qqq && spy.hi_date === A.start && qqq.hi_date === A.start ? ', the day the S&P 500 and the Nasdaq 100 set their own highs' : '') + '. The sell-off is measured from that second high, so that the summer fall is not counted twice.';
}
// a macro series on a given day: from the daily tail when it reaches that far, else the month-end value
function mAt(k, day) {
  var m = LIVE.macro[k]; if (!m) return null;
  var d = (m.d || []), first = d.length ? d[0][0] : null;
  if (first && first <= day) { var hit = d.filter(function (p) { return p[0] >= day; })[0]; if (hit) return hit[1]; }
  var mm = (m.monthly || []).filter(function (p) { return p[0] === day.slice(0, 7); })[0]; return mm ? mm[1] : null;
}
function mRange(k, months) {   // range of the last `months` month-end values, and the highest day in the recent daily tail
  var m = LIVE.macro[k]; if (!m) return null;
  var v = (m.monthly || []).slice(-months).map(function (p) { return p[1]; }); if (!v.length) return null;
  var top = null; (m.d || []).forEach(function (p) { if (!top || p[1] > top[1]) top = p; });
  return { lo: Math.min.apply(null, v), hi: Math.max.apply(null, v), dayHi: top ? top[1] : null, dayHiDate: top ? top[0] : null };
}
var GLAB = { URTH: 'MSCI World, in dollars', WLD: 'MSCI World, in euros' };
function gName(a) { return esc(a.name) + (a.ccy === 'EUR' ? ' <small class="mute">€</small>' : ''); }
function wst(a) { return a && fin(a.worst_med) ? a.worst_med : a ? a.worst : null; }
function aiWst() { return fin(LIVE.ai.worst_med) ? LIVE.ai.worst_med : LIVE.ai.worst_avg; }
function wstWord() { return fin(LIVE.ai.worst_med) ? 'median' : 'average'; }

// source links from the analysis file
function srcLink(id) {
  var s = ANA && ANA.sources[id]; if (!s) return '';
  return '<a class="src" href="' + safeUrl(s.u) + '" target="_blank" rel="noopener noreferrer" title="' + esc(s.t) + '">' + esc(s.p.split(',')[0].replace(/ via .*/, '')) + ', ' + sdate(s.d) + '</a>';
}
function srcs(ids) { ids = Array.isArray(ids) ? ids : ids ? [ids] : []; var l = ids.map(srcLink).filter(Boolean); return l.length ? ' <span class="srcs">(' + l.join('; ') + ')</span>' : ''; }

// Sentences of a passage. Markup is left whole: a passage is only split before its first tag.
function sentences(s) {
  var cut = s.indexOf('<'), text = cut < 0 ? s : s.slice(0, cut), tail = cut < 0 ? '' : s.slice(cut), out = [], re = /[.!?](?=\s+[A-Z“"(])/g, m, from = 0;
  while ((m = re.exec(text))) {
    var word = text.slice(from, m.index + 1).trim();
    if (/(^|[\s.(])[A-Z]\.$/.test(word) || word.length < 24) continue;   // an initial, or too short to stand alone
    out.push(word); from = m.index + 1;
  }
  var rest = (text.slice(from) + tail).trim(); if (rest) out.push(rest);
  return out;
}
// A pull quote in a box: one short sentence that says what the figures show, in large type; then the reading.
// A long reading keeps its first sentences in view and folds the rest under "Full reading". o.tag adds a marker line.
var QOPEN = {};
function pq(what, read, o) {
  if (!what) return '';
  var ws = sentences(what), lead = ws[0], more = (ws.slice(1).join(' ') + (read ? ' ' + read : '')).trim(), rs = more ? sentences(more) : [], keep = [], n = 0, i = 0;
  while (i < rs.length && (i === 0 || n + plain(rs[i]).length <= 300)) { keep.push(rs[i]); n += plain(rs[i]).length; i++; }
  var rest = rs.slice(i).join(' '), key = 'q' + Math.round(C.hsh(plain(lead)) * 1e4);
  return '<blockquote class="pq"><p class="pq-k">' + lead + '</p>' + (keep.length ? '<p class="pq-r">' + keep.join(' ') + '</p>' : '') +
    (rest ? '<details class="pq-m" data-q="' + key + '"' + (C.state.all || PRINTING || QOPEN[key] ? ' open' : '') + '><summary>Full reading</summary><p class="pq-r">' + rest + '</p></details>' : '') +
    (o && o.tag ? '<footer>' + o.tag + '</footer>' : '') + '</blockquote>';
}

// Rebased paths (100 at the start of the window) for several groups on one date grid.
// A member is {lv: {daily, weekly, last, last_date}, chg}; a group's line is the equal-weight average of its members.
function groupPaths(S, groups) {
  var keys = Object.keys(groups), all = [], G = {};
  keys.forEach(function (k) { G[k] = groups[k].filter(function (m) { return m && m.lv && m.lv.daily && m.lv.weekly && Number.isFinite(m.chg); }); all = all.concat(G[k]); });
  if (!all.length || keys.some(function (k) { return !G[k].length; })) return null;
  var daily = isDaily(S), lastDate = all.reduce(function (a, m) { return m.lv.last_date > a ? m.lv.last_date : a; }, ''), grid;
  if (daily) {
    var firsts = all.map(function (m) { return lSlice(m.lv.daily, m.lv.weekly, S)[0][0]; }).sort(), g0 = firsts[firsts.length - 1], set = {};
    all.forEach(function (m) { m.lv.daily.forEach(function (p) { if (p[0] >= g0) set[p[0]] = 1; }); });
    grid = Object.keys(set).sort();
  } else {
    var st = lStartDate(S), ref = all.reduce(function (a, m) { return m.lv.weekly.length > a.lv.weekly.length ? m : a; }, all[0]);
    grid = ref.lv.weekly.map(function (p) { return p[0]; }).filter(function (d) { return d >= st; });
  }
  function row(m) { var s = daily ? m.lv.daily : m.lv.weekly, f = (1 + m.chg / 100) / m.lv.last, j = 0; return grid.map(function (d) { while (j < s.length && s[j][0] <= d) j++; return j ? f * s[j - 1][1] : 1; }); }
  var out = { daily: daily, dates: grid.map(function (d) { return d > lastDate ? lastDate : d; }), by: {} };
  keys.forEach(function (k) { var rs = G[k].map(row); out.by[k] = grid.map(function (_, t) { return 100 * rs.reduce(function (a, r) { return a + r[t]; }, 0) / rs.length; }); });
  if (!daily) { out.dates.unshift(baseLabel(S)); keys.forEach(function (k) { out.by[k].unshift(100); }); }
  return out;
}
// Line chart of rebased paths. lines: [{k, name, color, width, dash, end}]
function pathsOpt(P, lines, o) {
  o = o || {};
  var n = P.dates.length, lo = 1e9, hi = -1e9;
  lines.forEach(function (l) { P.by[l.k].forEach(function (x) { if (x != null) { lo = Math.min(lo, x); hi = Math.max(hi, x); } }); });
  var yr = niceRange(Math.min(lo, 100), Math.max(hi, 100), 0.06);
  function r2(x) { return x == null ? null : +x.toFixed(2); }
  return lineOpt({ x: P.dates.map(P.daily ? dShort : dMon), xl: P.dates.map(function (d) { return ldate(d); }), ticks: ticks(n, window.innerWidth < 520 ? Math.min(n, 3) : n < 8 ? n : 5), min: yr[0], max: yr[1], step: yr[2], right: o.right == null ? 64 : o.right,
    yfmt: function (y) { return num(y - 100, 0); }, vfmt: function (y) { return num(y - 100, Math.abs(y - 100) >= 100 ? 0 : 2); }, refs: [{ y: 100 }],
    series: lines.map(function (l) { return { name: l.name, data: P.by[l.k].map(r2), color: l.color, width: l.width || 2, dash: l.dash, dot: l.end, end: l.end ? function (y) { return num(y - 100, Math.abs(y - 100) >= 100 ? 0 : 1); } : null }; }) });
}
function pathsTbl(P, lines) {
  return tblOf('Date', P.dates.map(function (d) { return ldate(d); }), lines.map(function (l) { return { name: l.name, data: P.by[l.k] }; }), function (y) { return num(y - 100, Math.abs(y - 100) >= 100 ? 0 : 2); });
}
// A table cell tinted by its value against the column's largest move.
function tcell(x, mx, d) { return x == null || !isFinite(x) ? '<td class="na">–</td>' : '<td style="' + tint(x, mx) + '">' + num(x, d == null ? dg(x) : d) + '</td>'; }
