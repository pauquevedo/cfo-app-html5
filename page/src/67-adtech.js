// Ad tech: the listed ad-tech companies, Entravision among them. Each company keeps one colour everywhere; a switch per
// company shows or hides it in the bars and in the two-year chart. The written reading and the headlines come from the
// daily job (reading.json and news.json on the live-data branch).
var AD_DEFAULT = ['EVC', 'APP', 'APPS', 'TTD', 'MGNI', 'PUBM', 'CRTO', 'U'];
var AD_COL = { EVC: '#0b1f4b', APP: '#257de0', TTD: '#00a37a', MGNI: '#7a4ce2', PUBM: '#e6a100', CRTO: '#f47230', APPS: '#0fa3b1', U: '#8a94ab',
  DSP: '#b04fc4', PERI: '#8a6d3b', NEXN: '#5b8c2a', ZETA: '#c23b7a', TBLA: '#4a90a4', MNTN: '#9aa0b4' };
function adList() {
  var l = aGroup('adtech').slice(), e = asset('EVC');
  if (e && !l.some(function (a) { return a.id === 'EVC'; })) l.unshift(e);
  return l;
}
// Entravision, the readers' own company, is drawn in the page's ink: near black on the light page, near white on the dark one
function adCol(a) { return a.id === 'EVC' ? (isDark() ? '#edefec' : '#1e272d') : AD_COL[a.id] || 'var(--c1)'; }
function adName(a) { return a.id === 'EVC' ? 'Entravision' : a.name; }
function adOn(S, key, list) {
  var on = S[key];
  if (!on) on = AD_DEFAULT.filter(function (id) { return list.some(function (a) { return a.id === id; }); });
  return on;
}
function adPicker(S, key, list) {
  var on = adOn(S, key, list);
  function flip(id) { var cur = adOn(C.state, key, list), nx = cur.indexOf(id) >= 0 ? cur.filter(function (x) { return x !== id; }) : cur.concat([id]); var o = {}; o[key] = nx; C.setState(o); }
  var all = list.map(function (a) { return a.id; });
  return '<div class="adpick"><div class="pills">' + list.map(function (a) {
    var o = on.indexOf(a.id) >= 0;
    return btn(function () { flip(a.id); }, 'pill adp' + (o ? ' on' : ''), '<i style="background:' + adCol(a) + '"></i>' + esc(adName(a)), key + '-' + a.id, o);
  }).join('') + '</div><div class="pills">' + btn(function () { var o = {}; o[key] = all; C.setState(o); }, 'pill', 'Show all', key + '-all', false) +
    btn(function () { var o = {}; o[key] = AD_DEFAULT.slice(); C.setState(o); }, 'pill', 'Main eight', key + '-main', false) +
    btn(function () { var o = {}; o[key] = []; C.setState(o); }, 'pill', 'Hide all', key + '-none', false) + '</div></div>';
}
function adSel(S, key, list) { var on = adOn(S, key, list); return list.filter(function (a) { return on.indexOf(a.id) >= 0; }); }
function adBars(S, key, list) {
  var sel = adSel(S, key, list).filter(function (a) { return fin(aCh(a, S)); });
  var rows = sel.map(function (a) { return { l: (a.id === 'EVC' ? '<b>' + adName(a) + '</b>' : esc(adName(a))), v: aCh(a, S), c: adCol(a) }; });
  var peers = sel.filter(function (a) { return a.id !== 'EVC'; });
  var avg = peers.length ? peers.reduce(function (s, a) { return s + aCh(a, S); }, 0) / peers.length : null;
  if (fin(avg) && peers.length > 1) rows.push({ l: '<i>Average, peers shown</i>', v: avg, c: 'var(--ink-3)' });
  var sp = asset('SPY'); if (sp && fin(aCh(sp, S))) rows.push({ l: 'S&P 500', v: aCh(sp, S), c: 'var(--cx)' });
  rows.sort(function (a, b) { return b.v - a.v; });
  return { html: rows.length ? dbars(rows.map(function (r) { return { l: r.l, v: r.v, t: chg(r.v, dg(r.v)), c: r.c }; }), { lw: 170, vw: 66 }) : '<p class="fs">Choose at least one company above.</p>',
    sel: sel, peers: peers, avg: avg, ev: sel.filter(function (a) { return a.id === 'EVC'; })[0] };
}
function adRead(S, R) {
  if (!R.peers.length) return '';
  var srt = R.peers.slice().sort(function (a, b) { return aCh(b, S) - aCh(a, S); }), hi = srt[0], lo = srt[srt.length - 1], e = R.ev ? aCh(R.ev, S) : null;
  var t = cap(perTxt(S)) + ', the ' + nWord(R.peers.length) + ' peers shown moved ' + num(R.avg, dg(R.avg)) + ' on average, from ' + esc(adName(hi)) + ' ' + num(aCh(hi, S), dg(aCh(hi, S))) + ' to ' + esc(adName(lo)) + ' ' + num(aCh(lo, S), dg(aCh(lo, S))) + '.';
  var gap = aCh(hi, S) - aCh(lo, S), wide = ({ y: 6, w: 10, m: 15, m3: 25 })[lkey(S)] || 30;
  t += gap > wide ? ' A gap that wide says investors are picking winners inside ad tech, not trading the sector as one block.' : ' The moves are close together: the sector is trading as one block on market mood more than on each company’s news.';
  if (fin(e)) t += ' Entravision ' + (e > R.avg ? 'did better than' : 'did worse than') + ' that average (' + num(e, dg(e)) + ').';
  return '<p class="fs fs-l">' + t + '</p>';
}
// Two years of weekly closes, each company set to 100 at the first common week: who has compounded, who has not.
function adLine(S, key, list) {
  var sel = adSel(S, key, list).filter(function (a) { return a.weekly && a.weekly.length > 20; });
  if (!sel.length) return '<p class="fs">Choose at least one company above.</p>';
  var start = sel.map(function (a) { return a.weekly[0][0]; }).sort().pop(), cut = new Date(Date.parse(LIVE.asof_utc) - 730 * 864e5).toISOString().slice(0, 10);
  if (cut > start) start = cut;
  var dates = {}; sel.forEach(function (a) { a.weekly.forEach(function (w) { if (w[0] >= start) dates[w[0]] = 1; }); });
  var x = Object.keys(dates).sort();
  var ser = sel.map(function (a) {
    var m = {}; a.weekly.forEach(function (w) { m[w[0]] = w[1]; });
    var base = null, last = null;
    var data = x.map(function (d) { var v = m[d]; if (v == null) return null; if (base == null) base = v; last = v / base * 100; return +(v / base * 100).toFixed(1); });
    return { name: adName(a), data: data, color: adCol(a), width: a.id === 'EVC' ? 3 : 1.75, end: function (v) { return adName(a) + ' ' + v.toFixed(0); }, last: last };
  });
  var lo = 1e9, hi = -1e9; ser.forEach(function (s) { s.data.forEach(function (v) { if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }); });
  var yr = niceRange(0, Math.max(hi, 100), 0.06); yr[0] = 0, best = ser.slice().sort(function (a, b) { return b.last - a.last; })[0];
  var title = best.name + ' has compounded most over two years: 100 became ' + best.last.toFixed(0);
  return fig('adline', title, { hx: 'h3', big: 1, h: 380,
    sub: 'Weekly closes, each company set to 100 on ' + ldate(x[0]) + ' (or its first week after that). Above 100 means up since then. Local currency. ' + tag('live', 'Live: Yahoo Finance'),
    opt: function () { var k = tok(); return lineOpt({ x: x.map(function (d) { return MONS[+d.slice(5, 7) - 1] + ' ' + d.slice(2, 4); }), xl: x.map(function (d) { return ldate(d); }), ticks: ticks(x.length, 6), min: yr[0], max: yr[1], step: yr[2], right: 130,
      yfmt: function (y) { return y; }, vfmt: function (v) { return v.toFixed(0); }, refs: [{ y: 100 }], series: ser }); },
    tbl: tblOf('Week', x.map(function (d) { return ldate(d); }), ser.map(function (s) { return { name: s.name, data: s.data }; }), function (v) { return v.toFixed(0); }) });
}
function adKpis(S, list) {
  var peers = list.filter(function (a) { return a.id !== 'EVC'; });
  function avgOf(k) { var xs = peers.map(function (a) { return a.ch && a.ch[k]; }).filter(fin); return xs.length ? xs.reduce(function (s, x) { return s + x; }, 0) / xs.length : null; }
  var y1 = avgOf('y1'), ytd = avgOf('ytd'), e = asset('EVC'), sp = asset('SPY');
  var srt = peers.filter(function (a) { return a.ch && fin(a.ch.y1); }).sort(function (a, b) { return b.ch.y1 - a.ch.y1; });
  var items = [];
  if (fin(y1)) items.push({ l: 'Ad-tech peers, one year', v: chg(y1, dg(y1)), s: 'Equal-weight, ' + peers.length + ' companies' });
  if (sp && sp.ch && fin(sp.ch.y1)) items.push({ l: 'S&P 500, one year', v: chg(sp.ch.y1, dg(sp.ch.y1)), s: 'For comparison' });
  if (e && e.ch && fin(e.ch.y1)) items.push({ l: 'Entravision, one year', v: chg(e.ch.y1, dg(e.ch.y1)), s: fin(y1) ? (e.ch.y1 > y1 ? 'Ahead of' : 'Behind') + ' the peers' : '' });
  if (srt.length) items.push({ l: 'Best over a year', v: esc(adName(srt[0])), s: chg(srt[0].ch.y1, dg(srt[0].ch.y1)) });
  if (srt.length > 1) items.push({ l: 'Worst over a year', v: esc(adName(srt[srt.length - 1])), s: chg(srt[srt.length - 1].ch.y1, dg(srt[srt.length - 1].ch.y1)) });
  if (fin(ytd)) items.push({ l: 'Peers, year to date', v: chg(ytd, dg(ytd)), s: 'Equal-weight' });
  return stats(items);
}
// The written reading for ad tech: Claude and Gemini each read the prices and the headlines.
var AD_PARTS = [['leaders', 'Who the market rewards'], ['laggards', 'Who it punishes'], ['themes', 'Themes in the headlines'], ['entravision', 'Where Entravision sits'], ['watch', 'What to watch']];
function adReading(S) {
  var M = READ && READ.adtech; if (!M) return '';
  var ks = Object.keys(M).filter(function (k) { return M[k].ok && M[k].texts && Object.keys(M[k].texts).length; });
  if (!ks.length) return '';
  var who = ks.indexOf(S.rdr) >= 0 ? S.rdr : ks[0], T = M[who].texts;
  var h = '<div class="reading rd-ad"><div class="rd-top"><h3 class="ft ft-l">Where ad tech is heading, as the models read it</h3>';
  if (ks.length > 1) h += pills(ks.map(function (k) { return { id: k, label: READ_NAMES[k], on: k === who, pick: function () { C.setState({ rdr: k }); } }; }), 'rdra');
  h += '</div>' + (T.lead ? '<p class="rd-lead">' + rdTxt(T.lead) + '</p>' : '') +
    '<div class="rd-grid">' + AD_PARTS.filter(function (p) { return T[p[0]]; }).map(function (p) { return '<div class="rd-c"><h4>' + p[1] + '</h4><p>' + rdTxt(T[p[0]]) + '</p></div>'; }).join('') + '</div>' +
    '<p class="note">Written by ' + READ_NAMES[who] + ' (' + esc(M[who].model) + ') from this morning’s prices and ad-tech headlines' + (READ.asof_utc ? ', ' + ago(READ.asof_utc, Date.now()) : '') +
    '. Every number was checked against the data; a paragraph that failed is left out. ' + (ks.length > 1 ? 'Switch above to compare the two readings. ' : '') + 'Not investment advice.</p></div>';
  return h;
}
function adNewsItems() { return NEWS && NEWS.adtech && NEWS.adtech.items ? NEWS.adtech.items : []; }
function adNewsList(items, ref, big) {
  return '<ol class="nl adn">' + items.map(function (i) {
    var pic = i.img && /^https:\/\//.test(i.img) ? '<a class="pic" href="' + safeUrl(i.link) + '" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true"><img src="' + esc(i.img) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="var l=this.closest(\'li\');if(l){l.classList.remove(\'has-pic\');var c=l.querySelector(\'.credit\');if(c)c.remove();}this.parentNode.remove()"></a>' : '';
    return '<li' + (pic ? ' class="has-pic"' : '') + '><span class="rk"></span>' + pic + '<div><a class="hd" href="' + safeUrl(i.link) + '" target="_blank" rel="noopener noreferrer">' + esc(i.title) + '</a>' +
      '<div class="meta"><b>' + esc(i.source) + '</b><span>' + ago(i.date, ref) + '</span><span class="flag">' + esc(i.topic) + '</span>' + (i.co ? '<span>' + esc(i.co) + '</span>' : '') + '</div>' +
      (pic ? '<p class="credit">Image: ' + esc(i.source) + ', via the article</p>' : '') + '</div></li>';
  }).join('') + '</ol>';
}
function evcPeersBlock(S, v) {
  var list = adList(); if (list.length < 2) return '';
  var R = adBars(S, 'adsel', list);
  return '<div class="stack-s"><h3 class="ft ft-l">Entravision against each ad-tech company, ' + v.winLabel + '</h3>' + adRead(S, R) +
    '<p class="fs">Tap a name to show or hide it; the choice is shared with the AdTech tab. Change since the start of the period, local currency, dividends included.</p>' + adPicker(S, 'adsel', list) + R.html + '</div>';
}
// ---------- AdTech: the sector against the market and the other sectors ----------
var AD_SECT = [['XLK', 'Technology'], ['IGV', 'Software'], ['XLC', 'Communication services'], ['XLY', 'Consumer discretionary'], ['XLF', 'Financials'], ['XLV', 'Health care'], ['XLI', 'Industrials'], ['XLE', 'Energy'], ['XLP', 'Consumer staples'], ['XLU', 'Utilities']];
function adPeers() { return aGroup('adtech'); }
function adAvg(list, S) { return avgOf(list, function (a) { return aCh(a, S); }); }
function adCompare(S, v) {
  var ad = adPeers(), tv = aGroup('media'), aiC = avgOf(v.cos, function (m) { return m.chg; });
  var rows = [{ id: 'ad', l: '<b>Ad tech, equal weight</b>', v: adAvg(ad, S), c: 'var(--c1)' }, { id: 'ai', l: 'AI basket', v: aiC, c: 'var(--c2)' }, { id: 'tv', l: 'Broadcast and radio', v: adAvg(tv, S), c: 'var(--c3)' }];
  [['SPY', 'S&P 500'], ['RSP', 'S&P 500, equal weight'], ['QQQ', 'Nasdaq 100']].forEach(function (x) { var a = asset(x[0]); if (a) rows.push({ id: x[0], l: x[1], v: aCh(a, S), c: 'var(--ink-2)' }); });
  AD_SECT.forEach(function (x) { var a = asset(x[0]); if (a) rows.push({ id: x[0], l: x[1], v: aCh(a, S), c: 'var(--cx)', sect: 1 }); });
  rows = rows.filter(function (r) { return fin(r.v); }).sort(function (a, b) { return b.v - a.v; });
  var adR = rows.filter(function (r) { return r.id === 'ad'; })[0], sects = rows.filter(function (r) { return r.sect || r.id === 'ad'; }), rank = sects.indexOf(adR) + 1, sp = rows.filter(function (r) { return r.id === 'SPY'; })[0];
  return { rows: rows, ad: adR, rank: rank, n: sects.length, sp: sp };
}
function adCompareBlock(S, v, C0) {
  if (!C0.ad) return '';
  var t = 'Ad tech ranks ' + C0.rank + ' of ' + C0.n + ' against the US sectors ' + perTxt(S);
  var gap = C0.sp ? C0.ad.v - C0.sp.v : null;
  var p = 'The ' + adPeers().length + ' listed ad-tech companies, equal weight, ' + moved(C0.ad.v) + (C0.sp ? '; the S&P 500 ' + moved(C0.sp.v) + ', a gap of ' + (gap > 0 ? '+' : gap < 0 ? '−' : '') + Math.abs(gap).toFixed(1) + ' percentage points' : '') + '. Sectors are the SPDR sector funds; software is iShares IGV.';
  return '<div class="stack-s"><h3 class="ft ft-l">' + t + '</h3><p class="fs">' + p + '</p>' +
    dbars(C0.rows.map(function (r) { return { l: r.l, v: r.v, t: chg(r.v, dg(r.v)), c: r.c }; }), { lw: 210, vw: 66 }) +
    '<p class="note">Change since the start of the period, dividends included, follows the Period menu. Ad tech in the accent colour; the AI basket and Entravision’s broadcast peers for reference; market indices in dark grey; sectors in light grey.</p></div>';
}
function adPathsBlock(S, v) {
  var ad = adPeers(), tv = aGroup('media'), g = { ad: ad.map(function (m) { return mem(m, S); }), ai: v.cos, spx: [mem(asset('SPY'), S)], sw: [mem(asset('IGV'), S)], tv: tv.map(function (m) { return mem(m, S); }) };
  if (Object.keys(g).some(function (k) { return !g[k].length || !g[k][0] || !g[k][0].lv; })) return '';
  var P = groupPaths(S, g); if (!P) return '';
  var lines = function (k) { return [{ k: 'sw', name: 'Software', color: k.cx, width: 1.5, dash: true }, { k: 'tv', name: 'Broadcast and radio', color: k.c3, width: 1.5 }, { k: 'spx', name: 'S&P 500', color: k.ink, width: 1.75, end: true }, { k: 'ai', name: 'AI basket', color: k.c2, width: 2, end: true }, { k: 'ad', name: 'Ad tech', color: k.c1, width: 3, end: true }]; };
  var last = function (k) { var a = P.by[k]; for (var i = a.length - 1; i >= 0; i--) if (a[i] != null) return a[i] - 100; return null; }, ae = last('ad'), se = last('spx');
  var title = fin(ae) && fin(se) ? (ae > se ? 'Ad tech has run ahead of the S&P 500 ' : 'Ad tech has fallen behind the S&P 500 ') + perTxt(S) + ': ' + adSg(ae) + ' against ' + adSg(se) : 'Ad tech against the market ' + perTxt(S);
  return fig('adpaths', title, { hx: 'h3', big: 1, h: 360, sub: 'Each line starts at 0 at the start of the period; equal-weight baskets; software dashed. ' + tag('live', 'Live: Yahoo Finance'),
    opt: function () { return pathsOpt(P, lines(tok()), { right: 70 }); }, tbl: pathsTbl(P, lines({}).reverse()) });
}
// How rough the ride is: volatility, distance from the peak and the share of companies above their 200-session average.
function adRiskBlock() {
  var ad = adPeers(), tv = aGroup('media');
  function grpRow(name, list) {
    return [name, chgOr(avgOf(list, function (a) { return a.ch && a.ch.y1; })), pctOr(medianOf(list.map(function (a) { return a.vol; }))), chgOr(medianOf(list.map(function (a) { return a.dd; }))),
      list.length ? Math.round(list.filter(function (a) { return fin(a.ma200) && a.ma200 > 0; }).length / list.length * 100) + '% of ' + list.length : '–'];
  }
  function oneRow(id, name) { var a = asset(id); return a ? [name, chgOr(a.ch && a.ch.y1), pctOr(a.vol), chgOr(a.dd), fin(a.ma200) ? (a.ma200 > 0 ? 'Above' : 'Below') + ' (' + num(a.ma200, 1) + ')' : '–'] : null; }
  var rows = [grpRow('<b>Ad tech</b> (median of ' + ad.length + ')', ad), grpRow('Broadcast and radio (median of ' + tv.length + ')', tv)];
  [['SPY', 'S&P 500'], ['QQQ', 'Nasdaq 100']].concat(AD_SECT).forEach(function (x) { var r = oneRow(x[0], x[1]); if (r) rows.push(r); });
  var adVol = medianOf(ad.map(function (a) { return a.vol; })), sp = asset('SPY'), k = sp && fin(sp.vol) && fin(adVol) ? adVol / sp.vol : null;
  var t = fin(k) ? 'A typical ad-tech stock swings ' + k.toFixed(1) + ' times as much as the S&P 500' : 'How rough the ride is';
  return '<div class="stack-s"><h3 class="ft ft-l">' + t + '</h3><p class="fs">One year of daily moves. For ad tech and broadcast, the middle company of the group, so one outlier does not set the number.</p>' +
    table(['Group', ['One year', 'r'], ['Volatility, a year', 'r'], ['From its peak', 'r'], ['Above its 200-session average', 'r']], rows, { min: 640, cls: 't-lab' }) +
    '<p class="note">Volatility: the annualised standard deviation of daily returns. From its peak: the fall from the highest close in the data. For ad tech and broadcast, the last column counts the companies above their 200-session average; for a fund, it shows the fund’s own distance from it, in percent.</p></div>';
}
function adSg(x) { return (x > 0.05 ? '+' : x < -0.05 ? '−' : '') + Math.abs(x).toFixed(1) + '%'; }
function chgOr(x) { return fin(x) ? chg(x, dg(x)) : '–'; }
function pctOr(x) { return fin(x) ? x.toFixed(0) + '%' : '–'; }
// Valuation, growth and margins, company by company, against the market's and the sectors' P/E.
function adValBlock() {
  var V = LIVE && LIVE.adtech_val;
  if (!V || !V.stocks || !V.stocks.length) return '<div class="stack-s"><h3 class="ft ft-l">Valuation, growth and margins</h3><p class="fs">The company figures are not in the data file yet. They arrive with the next daily run.</p></div>';
  var byId = {}; adList().forEach(function (a) { byId[a.id] = a; });
  var rows = V.stocks.slice().sort(function (a, b) { return (b.mcap || 0) - (a.mcap || 0); });
  function x(v, d) { return fin(v) ? v.toFixed(d == null ? 1 : d) + '×' : '–'; }
  function p(v) { return fin(v) ? chg(v, 0) : '–'; }
  var peers = rows.filter(function (r) { return r.sym !== 'EVC'; });
  function med(f) { return medianOf(peers.map(f)); }
  var r40 = function (r) { return fin(r.rev_g) && fin(r.fcf_m) ? r.rev_g + r.fcf_m : null; };
  var body = rows.map(function (r) {
    var a = byId[r.sym], nm = a ? adName(a) : r.sym;
    return [(r.sym === 'EVC' ? '<b>' + esc(nm) + '</b>' : esc(nm)), fin(r.mcap) ? '$' + (r.mcap >= 10 ? r.mcap.toFixed(0) : r.mcap.toFixed(1)) + 'bn' : '–', x(r.pe_fwd), x(r.ev_rev), x(r.ev_ebitda), p(r.rev_g), p(r.om), p(r.fcf_m), p(r40(r)), a && a.ch ? chgOr(a.ch.y1) : '–'];
  });
  body.push({ grp: 'Middle company of the ' + peers.length + ' peers, Entravision not included' });
  body.push(['Median', '–', x(med(function (r) { return r.pe_fwd; })), x(med(function (r) { return r.ev_rev; })), x(med(function (r) { return r.ev_ebitda; })), p(med(function (r) { return r.rev_g; })), p(med(function (r) { return r.om; })), p(med(function (r) { return r.fcf_m; })), p(med(r40)), chgOr(medianOf(peers.map(function (r) { return byId[r.sym] && byId[r.sym].ch && byId[r.sym].ch.y1; })))]);
  var mPe = med(function (r) { return r.pe_fwd; }), spF = (V.funds || []).filter(function (f) { return f.sym === 'SPY'; })[0];
  var t = fin(mPe) && spF && fin(spF.pe_ttm) ? 'The middle ad-tech company trades at ' + mPe.toFixed(1) + '× next year’s earnings; the S&P 500 at ' + spF.pe_ttm.toFixed(1) + '× the last twelve months' : 'Valuation, growth and margins';
  var names = { SPY: 'S&P 500', QQQ: 'Nasdaq 100' }; AD_SECT.forEach(function (s) { names[s[0]] = s[1]; });
  var fr = (V.funds || []).filter(function (f) { return fin(f.pe_ttm); }).sort(function (a, b) { return b.pe_ttm - a.pe_ttm; });
  var mx = Math.max.apply(null, fr.map(function (f) { return f.pe_ttm; }).concat([1]));
  return '<div class="stack-s"><h3 class="ft ft-l">' + t + '</h3><p class="fs">Company figures from Yahoo Finance, last twelve months unless the column says otherwise. “Growth + FCF margin” adds revenue growth and free-cash-flow margin: above 40 is the usual bar for a healthy software business.</p>' +
    table(['Company', ['Market value', 'r'], ['P/E, next year', 'r'], ['EV / sales', 'r'], ['EV / EBITDA', 'r'], ['Revenue growth', 'r'], ['Operating margin', 'r'], ['FCF margin', 'r'], ['Growth + FCF margin', 'r'], ['Share price, one year', 'r']], body, { min: 980, cls: 't-lab' }) +
    (fr.length ? '<h4 class="ft">Price to the last twelve months’ earnings, the market and the sectors</h4>' + hbars(fr.map(function (f) { return { l: esc(names[f.sym] || f.sym), v: f.pe_ttm, t: f.pe_ttm.toFixed(1) + '×', c: f.sym === 'SPY' || f.sym === 'QQQ' ? 'var(--ink-2)' : 'var(--cx)' }; }), { lw: 210, vw: 60, max: mx }) + '<p class="note">Trailing P/E of each fund as Yahoo Finance reports it, ' + sdate(V.asof) + '. A dash means Yahoo has no figure (no earnings, or not reported).</p>' : '') + '</div>';
}
function adtechSection(S, v) {
  var list = adList();
  var h = '<section class="sec wrap" id="adtech">' + secHead(S, 'adtech', 'AdTech', LIVE ? tag('live', 'Live, closes to ' + ldate(pxDate())) : tag('sample', 'Not loaded'), { rng: v.winRange, noToggle: 1 }) + '<div class="stack">';
  if (list.length < 2) return h + '<p class="fs">The data file carries no ad-tech prices yet.</p></div></section>';
  var C0 = adCompare(S, v), R = adBars(S, 'adsel', list);
  var lead = C0.ad ? 'Ad tech ' + moved(C0.ad.v) + ' ' + perTxt(S) + (C0.sp ? ', against ' + adSg(C0.sp.v) + ' for the S&P 500' : '') : 'Listed ad tech, ' + v.winLabel;
  h += '<div class="stack-s"><h3 class="ft lead">' + lead + '</h3><p class="fs fs-l">DSPs, SSPs, mobile ad networks and SDKs, measured against the market, the US sectors and the AI basket. Google and Meta are left out: their size would drown the rest.</p>' + adKpis(S, list) + '</div>';
  h += '<div class="g21"><div>' + adPathsBlock(S, v) + '</div>' + adCompareBlock(S, v, C0) + '</div>';
  h += adRiskBlock();
  h += adValBlock();
  h += adReading(S);
  h += '<div class="stack-s"><h3 class="ft ft-l">Company by company</h3>' + adRead(S, R) + '<p class="fs">Tap a name to show or hide it in both charts below; each company keeps its colour. The choice is kept while you move between tabs.</p>' + adPicker(S, 'adsel', list) + '</div>';
  h += '<div class="g21"><div>' + adLine(S, 'adsel', list) + '</div><div class="stack-s"><h3 class="ft">Change ' + perTxt(S) + '</h3>' + R.html + '<p class="note">Follows the Period menu. Equal-weight average of the peers shown, Entravision not included in it.</p></div></div>';
  h += '<p class="note">Prices: Yahoo Finance daily closes. Company figures: Yahoo Finance. The headlines are on the AdTech news tab. Not investment advice.</p>';
  return h + '</div></section>';
}
function adnewsSection(S, v) {
  var all = adNewsItems(), h = '<section class="sec wrap" id="adnews">' + secHead(S, 'adnews', 'AdTech news', NEWS && NEWS.adtech ? tag('live', 'Live, ' + NEWS.adtech.sources.filter(function (s) { return s.ok; }).length + ' of ' + NEWS.adtech.sources.length + ' feeds, updated ' + ago(NEWS.asof_utc, Date.now())) : tag('sample', 'Not loaded'), { noToggle: 1 }) + '<div class="stack">';
  if (!all.length) return h + '<p class="fs">The ad-tech news is not in the data file yet. It arrives with the next daily run.</p></div></section>';
  var tp = S.adt || 'all', co = S.adc || 'all', sr = S.ads || 'all';
  function cnt(f) { return all.filter(f).length; }
  var topics = []; all.forEach(function (i) { if (topics.indexOf(i.topic) < 0) topics.push(i.topic); });
  var cos = []; all.forEach(function (i) { if (i.co && cos.indexOf(i.co) < 0) cos.push(i.co); });
  cos.sort(function (a, b) { return cnt(function (i) { return i.co === b; }) - cnt(function (i) { return i.co === a; }); });
  var srcs = []; all.forEach(function (i) { if (srcs.indexOf(i.source) < 0) srcs.push(i.source); });
  srcs.sort(function (a, b) { return cnt(function (i) { return i.source === b; }) - cnt(function (i) { return i.source === a; }); });
  var list = all.filter(function (i) { return (tp === 'all' || i.topic === tp) && (co === 'all' || i.co === co) && (sr === 'all' || i.source === sr); });
  var byT = topics.map(function (t) { return [t, cnt(function (i) { return i.topic === t; })]; }).sort(function (a, b) { return b[1] - a[1]; });
  h += '<div class="stack-s"><h3 class="ft lead">' + all.length + ' ad-tech headlines in the last 60 days; the most covered company is ' + esc(cos[0] || '–') + '</h3><p class="fs fs-l">' +
    byT.slice(0, 3).map(function (t) { return esc(t[0]) + ' ' + t[1]; }).join(', ') + ' are the largest themes. Headlines are tagged by a rule on their words, not read by a model.</p>' +
    '<div class="filters">' + pills([{ id: 'all', label: 'All themes', on: tp === 'all', n: all.length, pick: function () { C.setState({ adt: 'all' }); } }].concat(byT.map(function (t) { return { id: t[0], label: esc(t[0]), on: tp === t[0], n: t[1], pick: function () { C.setState({ adt: t[0] }); } }; })), 'adt') +
    pills([{ id: 'all', label: 'All companies', on: co === 'all', pick: function () { C.setState({ adc: 'all' }); } }].concat(cos.slice(0, 12).map(function (c) { return { id: c, label: esc(c), on: co === c, n: cnt(function (i) { return i.co === c; }), pick: function () { C.setState({ adc: c }); } }; })), 'adc') +
    pills([{ id: 'all', label: 'All sources', on: sr === 'all', pick: function () { C.setState({ ads: 'all' }); } }].concat(srcs.slice(0, 12).map(function (c) { return { id: c, label: esc(c), on: sr === c, n: cnt(function (i) { return i.source === c; }), pick: function () { C.setState({ ads: c }); } }; })), 'ads') + '</div></div>';
  h += list.length ? adNewsList(list.slice(0, 60), Date.now()) : '<p class="fs">No headlines match this filter.</p>';
  var fs = NEWS.adtech.sources, okA = fs.filter(function (s) { return s.ok && s.n > 0; }).length;
  h += '<div class="togs">' + tog(S, 'adnews:feeds', 'Where the ad-tech news comes from', okA + ' of ' + fs.length + ' feeds answered; ' + all.length + ' headlines kept', function () {
    return table(['Feed', ['Articles read', 'r'], ['Kept as ad-tech news', 'r'], 'Status'], fs.map(function (s) { return [esc(s.source), s.n == null ? '–' : s.n, s.kept == null ? '–' : s.kept, s.ok && s.n > 0 ? chip('Answered', 'cool') : chip('No answer', 'alarm')]; }), { min: 520 }) +
      '<p class="note">Trade press for programmatic, connected TV and mobile apps, plus Google News searches for the listed companies and for mobile user acquisition. A headline is kept when it names one of the companies or uses ad-tech words; a rule tags its theme and company. Headlines open the original article; those found through Google News pass through its redirect.</p>'; }) + '</div>';
  return h + '</div></section>';
}
