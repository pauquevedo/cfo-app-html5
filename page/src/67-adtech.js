// Ad-tech peers: Entravision against each listed ad-tech company, with switches to show or hide each one,
// and the AdTech tab (the sector as a group). Equal-weight, local currency, dividends included, over the chosen period.
var AD_DEFAULT = ['APP', 'APPS', 'TTD', 'MGNI', 'PUBM', 'U'];
function adOn(S, key, list) {
  var on = S[key];
  if (!on) on = key === 'adtab' ? list.map(function (a) { return a.id; }) : AD_DEFAULT.filter(function (id) { return list.some(function (a) { return a.id === id; }); });
  return on;
}
function adPicker(S, key, list) {
  var on = adOn(S, key, list);
  function flip(id) { var cur = adOn(C.state, key, list), nx = cur.indexOf(id) >= 0 ? cur.filter(function (x) { return x !== id; }) : cur.concat([id]); var o = {}; o[key] = nx; C.setState(o); }
  var all = list.map(function (a) { return a.id; });
  return '<div class="adpick">' + pills(list.map(function (a) { return { id: a.id, label: esc(a.name), on: on.indexOf(a.id) >= 0, pick: function () { flip(a.id); } }; }), key) +
    '<div class="pills">' + btn(function () { var o = {}; o[key] = all; C.setState(o); }, 'pill', 'Show all', key + '-all', false) + btn(function () { var o = {}; o[key] = []; C.setState(o); }, 'pill', 'Hide all', key + '-none', false) + '</div></div>';
}
function adBars(S, key, list, withEvc) {
  var on = adOn(S, key, list), sel = list.filter(function (a) { return on.indexOf(a.id) >= 0 && fin(aCh(a, S)); });
  var rows = sel.map(function (a) { return { l: esc(a.name), v: aCh(a, S) }; });
  var avg = sel.length ? sel.reduce(function (s, a) { return s + aCh(a, S); }, 0) / sel.length : null;
  var ev = withEvc ? asset('EVC') : null;
  if (ev && fin(aCh(ev, S))) rows.push({ l: '<b>Entravision</b>', v: aCh(ev, S) });
  if (fin(avg) && sel.length > 1) rows.push({ l: '<i>Average of those shown</i>', v: avg });
  var sp = asset('SPY'); if (sp && fin(aCh(sp, S))) rows.push({ l: 'S&P 500', v: aCh(sp, S) });
  rows.sort(function (a, b) { return b.v - a.v; });
  return { html: rows.length ? dbars(rows.map(function (r) { return { l: r.l, v: r.v, t: chg(r.v, dg(r.v)) }; }), { lw: 170, vw: 66 }) : '<p class="fs">Choose at least one company above.</p>', sel: sel, avg: avg, ev: ev };
}
function adRead(S, R, v) {
  if (!R.sel.length) return '';
  var best = R.sel.slice().sort(function (a, b) { return aCh(b, S) - aCh(a, S); }), hi = best[0], lo = best[best.length - 1], e = R.ev ? aCh(R.ev, S) : null;
  var t = cap(perTxt(S)) + ', the ' + nWord(R.sel.length) + ' companies shown moved ' + num(R.avg, dg(R.avg)) + ' on average, from ' + esc(hi.name) + ' ' + num(aCh(hi, S), dg(aCh(hi, S))) + ' to ' + esc(lo.name) + ' ' + num(aCh(lo, S), dg(aCh(lo, S))) + '.';
  var gap = aCh(hi, S) - aCh(lo, S);
  var wide = ({ y: 6, w: 10, m: 15, m3: 25 })[lkey(S)] || 30;
  t += gap > wide ? ' A gap that wide says investors are picking winners inside ad tech, not trading the sector as one block.' : ' The moves are close together, so the sector is trading as one block on market mood more than on each company’s news.';
  if (fin(e)) t += ' Entravision ' + (e > R.avg ? 'did better than' : 'did worse than') + ' that average (' + num(e, dg(e)) + ').';
  return '<p class="fs fs-l">' + t + '</p>';
}
function evcPeersBlock(S, v) {
  var list = aGroup('adtech'); if (!list.length) return '';
  var R = adBars(S, 'evcpeers', list, true);
  return '<div class="stack-s"><h3 class="ft ft-l">Entravision against each ad-tech company, ' + v.winLabel + '</h3>' + adRead(S, R, v) +
    '<p class="fs">Tap a name to show or hide it. Change since the start of the period, local currency, dividends included.</p>' + adPicker(S, 'evcpeers', list) + R.html + '</div>';
}
function adtechSection(S, v) {
  var list = aGroup('adtech');
  var h = '<section class="sec wrap" id="adtech">' + secHead(S, 'adtech', 'AdTech', LIVE ? tag('live', 'Live, closes to ' + ldate(pxDate())) : tag('sample', 'Not loaded'), { rng: v.winRange, noToggle: 1 }) + '<div class="stack">';
  if (!list.length) return h + '<p class="fs">The data file carries no ad-tech prices yet.</p></div></section>';
  var R = adBars(S, 'adtab', list, false);
  h += '<div class="stack-s"><h3 class="ft lead">Listed ad tech, ' + v.winLabel + '</h3>' + adRead(S, R, v) +
    '<p class="fs">DSPs, SSPs, mobile ad networks and SDKs listed in the US and Israel. Google and Meta are left out: their size would drown the rest. Tap a name to show or hide it.</p>' +
    adPicker(S, 'adtab', list) + R.html + '<p class="note">Equal-weight average of the companies shown. Yahoo Finance closes. Not investment advice.</p></div>';
  return h + '</div></section>';
}
