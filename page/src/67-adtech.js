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
function adtechSection(S, v) {
  var list = adList();
  var h = '<section class="sec wrap" id="adtech">' + secHead(S, 'adtech', 'AdTech', LIVE ? tag('live', 'Live, closes to ' + ldate(pxDate())) : tag('sample', 'Not loaded'), { rng: v.winRange, noToggle: 1 }) + '<div class="stack">';
  if (list.length < 2) return h + '<p class="fs">The data file carries no ad-tech prices yet.</p></div></section>';
  var R = adBars(S, 'adsel', list);
  h += '<div class="stack-s"><h3 class="ft lead">Listed ad tech, ' + v.winLabel + '</h3>' + adRead(S, R) +
    '<p class="fs">DSPs, SSPs, mobile ad networks and SDKs, with Entravision. Google and Meta are left out: their size would drown the rest.</p>' + adKpis(S, list) + '</div>';
  h += adReading(S);
  h += '<div class="stack-s"><h3 class="ft ft-l">Pick the companies</h3><p class="fs">Each company keeps its colour in both charts below. The choice is kept while you move between tabs.</p>' + adPicker(S, 'adsel', list) + '</div>';
  h += '<div class="g21"><div>' + adLine(S, 'adsel', list) + '</div><div class="stack-s"><h3 class="ft">Change ' + perTxt(S) + '</h3>' + R.html + '<p class="note">Follows the Period menu. Equal-weight average of the peers shown, Entravision not included in it.</p></div></div>';
  var items = adNewsItems();
  if (items.length) h += '<div class="stack-s"><div class="rd-top"><h3 class="ft ft-l">Latest in ad tech</h3>' + btn(function () { setView('adnews'); }, 'b b-s', 'All ad-tech news', 'go-adnews', false) + '</div>' + adNewsList(items.slice(0, 5), Date.now()) + '</div>';
  h += '<p class="note">Yahoo Finance closes; headlines from AdExchanger, Digiday, Adweek and Google News. Not investment advice.</p>';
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
