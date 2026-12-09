// Entravision (NYSE: EVC), the company this page's readers work for, set against the AI trend. Public sources only:
// Yahoo prices and profile, SEC EDGAR filings, company releases and press coverage.
function evcInsiders(E) {
  var rows = (E.sec && E.sec.insider) || [], om = rows.filter(function (r) { return (r.code === 'S' || r.code === 'P') && r.value; }), g = {}, order = [];
  om.forEach(function (r) {
    var k = r.who + '|' + r.date.slice(0, 7) + '|' + r.code;
    if (!g[k]) { g[k] = { who: r.who.replace(/ Of /g, ' of '), role: r.role, m: r.date.slice(0, 7), code: r.code, sh: 0, val: 0, n: 0, plan: true, last: r.date, url: r.url }; order.push(k); }
    var x = g[k]; x.sh += r.shares; x.val += r.value; x.n++; x.plan = x.plan && r.plan;
    if (r.date >= x.last) { x.last = r.date; x.url = r.url; }
  });
  function sum(l, f) { return l.reduce(function (a, r) { return a + (r[f] || 0); }, 0); }
  var sold = om.filter(function (r) { return r.code === 'S'; }), bought = om.filter(function (r) { return r.code === 'P'; }), by = {};
  sold.forEach(function (r) { by[r.who] = (by[r.who] || 0) + r.value; });
  var top = Object.keys(by).sort(function (a, b) { return by[b] - by[a]; })[0], other = { A: 0, M: 0, F: 0 }, fval = 0;
  rows.forEach(function (r) { if (other[r.code] != null) other[r.code]++; if (r.code === 'F') fval += r.value || 0; });
  return { any: rows.length > 0, list: order.map(function (k) { return g[k]; }).sort(function (a, b) { return a.last < b.last ? 1 : -1; }),
    soldVal: sum(sold, 'value'), soldSh: sum(sold, 'shares'), boughtVal: sum(bought, 'value'), nBuy: bought.length, sellers: Object.keys(by).length,
    top: top ? top.replace(/ Of /g, ' of ') : '', topVal: top ? by[top] : 0, other: other, fval: fval,
    lastSale: sold.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; })[0], since: E.sec && E.sec.since, f144: E.sec && E.sec.form144 };
}
function evcSection(S, v, D) {
  var a = asset('EVC'), E = LIVE && LIVE.evc, AI = LIVE && LIVE.ai, T = [];
  if (!a || !E || !E.hi52 || !AI) return '<section class="sec wrap" id="evc">' + secHead(S, 'evc', 'Entravision', tag('sample', 'Not loaded'), { noToggle: 1 }) + '<p class="fs">Entravision prices come from the data file, which does not carry them yet. Press “Refresh data” to try again.</p></section>';
  var info = (E.profile && E.profile.info) || {}, cal = (E.profile && E.profile.calendar) || {}, X = ANA && ANA.evc, per = perTxt(S), e = aCh(a, S), b = D.basket;
  var h = '<section class="sec wrap" id="evc">' + secHead(S, 'evc', 'Entravision', tag('live', 'Live: NYSE: EVC, close of ' + ldate(a.last_date)) + (X ? tag('ref', 'Company figures as reported on ' + sdate(X.report.date)) : ''), { rng: v.winRange }) + '<div class="stack">';

  // --- EVC against the AI trend
  var ad = aGroup('adtech'), tv = aGroup('media'), spy = asset('SPY');
  var P = groupPaths(S, { evc: [mem(a, S)], ai: v.cos, ad: ad.map(function (m) { return mem(m, S); }), tv: tv.map(function (m) { return mem(m, S); }), spx: [mem(spy, S)] });
  var opp = e * b < 0 && Math.abs(e) > 0.05 && Math.abs(b) > 0.05;
  var title = 'Entravision ' + moved(e) + ' ' + per + (opp ? ' while the AI basket ' : '; the AI basket ') + moved(b);
  var c52 = a.c52, link = c52 == null ? '' : c52 < 0.2 ? 'have barely moved together' : c52 < 0.5 ? 'have moved together only loosely' : 'have moved together';
  // the ten worst weeks of the basket: the median and the count of falls say what usually happened; the average is carried by one or two weeks
  var ww = (E.worst_weeks || []).filter(function (r) { return fin(r[2]); }), dn = a.worst_dn, nW = a.worst_n, med = a.worst_med;
  var hasW = fin(med) && nW >= 6 && fin(AI.worst_med), share = hasW ? dn / nW : 0, sellRisk = hasW && share >= 0.6 && med < 0;
  var rep = X && X.report && X.report.date, big = ww.filter(function (r) { return r[2] >= 15; }).sort(function (x, y) { return y[2] - x[2]; }).slice(0, 2);
  function wkTxt(r) { var gap = rep ? (Date.parse(r[0]) - Date.parse(rep)) / 864e5 : -1; return num(r[2], 1) + ' in the week to ' + ldate(r[0]) + (gap >= 0 && gap < 7 ? ', when ' + X.report.period.replace(/ \d+$/, '') + ' results came out' : ''); }
  var exc = big.length ? ' The exception' + (big.length > 1 ? 's were ' : ' was ') + big.map(wkTxt).join(big.length > 1 && /came out$/.test(wkTxt(big[0])) ? ', and ' : ' and ') + (fin(a.worst) && a.worst > 0 && med < 0 ? '; they are why the plain average of those weeks is positive (' + num(a.worst, 1) + ')' : '') + '.' : '';
  var what = c52 == null ? '' : 'Week to week over the past year, Entravision and the AI basket ' + link + ' (correlation ' + cf(c52) + ').' +
    (hasW ? ' In the basket’s ' + nWord(nW) + ' worst weeks of the past two years the share fell in ' + nWord(dn) + ', with a median move of ' + num(med, 1) + ' against ' + num(AI.worst_med, 1) + ' for the basket.' : '');
  var read = c52 == null ? '' : sellRisk ? 'Most weeks the share follows its own news (results, the ad tech segment, the future of the TV business). In a sharp AI sell-off it has usually fallen with the market' + (fin(spy.worst_med) && med < spy.worst_med ? ', and by more than the S&P 500 (median ' + num(spy.worst_med, 1) + ')' : '') + '.' + exc
    : hasW && share <= 0.4 ? 'The share follows its own news (results, the ad tech segment, the future of the TV business) and has mostly held up in the weeks when AI stocks fell hardest.' + exc
    : hasW ? 'The record in sharp AI sell-offs is split, so the share’s own news (results, the ad tech segment, the future of the TV business) decides more than the AI tape.' + exc
    : c52 < 0.3 ? 'The share trades mostly on its own news (results, the ad tech segment, the future of the TV business).' : 'The share is trading as part of the AI complex: a further fall in AI stocks would be expected to pull it down too.';
  var lines = function (k) { return [{ k: 'spx', name: 'S&P 500', color: k.cx, width: 1.5 }, { k: 'tv', name: 'Broadcast peers', color: k.c3 }, { k: 'ad', name: 'Ad-tech peers', color: k.c2 }, { k: 'ai', name: 'AI basket', color: k.c1, width: 2.25, end: true }, { k: 'evc', name: 'Entravision', color: k.ink, width: 3, end: true }]; };
  if (P) h += fig('evcline', title, { hx: 'h3', big: 1, h: 320, q: pq(what, read),
    sub: 'Change since the start of the period, dividends included, in dollars. Peers are equal-weight averages of ' + ad.length + ' ad-tech and ' + tv.length + ' broadcast companies.' + chNote(S),
    legend: [['Entravision', 'var(--ink)'], ['AI basket, ' + D.n + ' stocks', 'var(--c1)'], ['Ad-tech peers', 'var(--c2)'], ['Broadcast peers', 'var(--c3)'], ['S&P 500', 'var(--cx)']],
    opt: function () { return pathsOpt(P, lines(tok()), { right: 70 }); }, tbl: pathsTbl(P, lines({}).reverse()) });

  // --- the share in numbers
  var st = [{ l: 'Last close', v: '$' + a.last.toFixed(2), s: ldate(a.last_date) }, { l: 'Change, ' + v.winLabel, v: chg(e, dg(e)) },
    { l: 'Against its 200-session average', v: fin(a.ma200) ? chg(a.ma200) : '–' },
    { l: 'From its 52-week high', v: chg(E.from_hi), s: 'High $' + E.hi52.toFixed(2) + ' on ' + ldate(E.hi52_date) + '; low $' + E.lo52.toFixed(2) + (E.lo52_date ? ' on ' + ldate(E.lo52_date) : '') }];
  if (E.mcap && E.mcap.value) st.push({ l: 'Market value', v: usd(E.mcap.value), s: (E.mcap.shares / 1e6).toFixed(1) + 'm shares, all classes, at the last close' });
  else if (info.marketCap) st.push({ l: 'Market value', v: usd(info.marketCap), s: 'Yahoo Finance, at the live price' });
  st.push({ l: 'Dividend yield', v: a.yld.toFixed(1) + '%', s: '$' + (E.divs.slice(-4).reduce(function (t, d) { return t + d[1]; }, 0)).toFixed(2) + ' paid in 12 months' });
  if (info.sharesShort && info.floatShares) st.push({ l: 'Sold short', v: (info.sharesShort / info.floatShares * 100).toFixed(1) + '%', s: (info.sharesShort / 1e6).toFixed(1) + 'm shares, against a free float of ' + (info.floatShares / 1e6).toFixed(1) + 'm; Yahoo Finance' + (info.dateShortInterest ? ', ' + ldate(tsDate(info.dateShortInterest)) : '') });
  else if (info.shortPercentOfFloat) st.push({ l: 'Sold short', v: (info.shortPercentOfFloat * 100).toFixed(1) + '%', s: 'of the float, as Yahoo Finance reports it' + (info.dateShortInterest ? ', ' + ldate(tsDate(info.dateShortInterest)) : '') });
  var ed = cal['Earnings Date'] && cal['Earnings Date'][0];
  if (ed) st.push({ l: 'Next results', v: ldate(ed, false), s: ed.slice(0, 4) + (info.isEarningsDateEstimate === false ? ', confirmed' : '; Yahoo estimate, not yet announced') });
  h += stats(st);

  // --- how an AI correction would reach the company, and what the tape says
  var adAvg = avgOf(ad, function (m) { return aCh(m, S); }), tvAvg = avgOf(tv, function (m) { return aCh(m, S); }), sp = aCh(spy, S);
  function medOf(list) { var s = list.map(function (m) { return aCh(m, S); }).filter(fin).sort(function (x, y) { return x - y; }); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; }
  function ends(list) { var s = list.filter(function (m) { return fin(aCh(m, S)); }).sort(function (x, y) { return aCh(y, S) - aCh(x, S); }); return s.length ? s[0].name + ' ' + num(aCh(s[0], S), dg(aCh(s[0], S))) + ' to ' + s[s.length - 1].name + ' ' + num(aCh(s[s.length - 1], S), dg(aCh(s[s.length - 1], S))) : ''; }
  var bars = [['<b>Entravision</b>', e], ['Ad-tech peers <small class="mute">' + ad.length + '</small>', adAvg], ['Broadcast peers <small class="mute">' + tv.length + '</small>', tvAvg], ['AI basket <small class="mute">' + D.n + '</small>', b], ['S&P 500', sp]]
    .filter(function (r) { return fin(r[1]); }).map(function (r) { return { l: r[0], v: r[1], t: chg(r[1], dg(r[1])) }; });
  var beh = [];
  if (fin(a.c52)) beh.push(['Correlation with the AI basket, 52 weeks', cf(a.c52), fin(spy.c52) ? cf(spy.c52) : '–']);
  if (fin(a.c104)) beh.push(['Correlation with the AI basket, 2 years', cf(a.c104), fin(spy.c104) ? cf(spy.c104) : '–']);
  if (fin(a.b52)) beh.push(['Move for each 1% move in the basket (beta)', cf(a.b52) + '%', fin(spy.b52) ? cf(spy.b52) + '%' : '–']);
  if (hasW) {
    beh.push(['Median move in the basket’s ' + nWord(nW) + ' worst weeks', chg(med), fin(spy.worst_med) ? chg(spy.worst_med) : '–']);
    beh.push(['Weeks down, of those ' + nWord(nW), dn + ' of ' + nW, fin(spy.worst_dn) ? spy.worst_dn + ' of ' + spy.worst_n : '–']);
  }
  if (fin(a.worst)) beh.push(['Average of those weeks', chg(a.worst), fin(spy.worst) ? chg(spy.worst) : '–']);
  if (fin(so(a))) beh.push(['Since the sell-off began on ' + soTxt(), chg(so(a), dg(so(a))), fin(so(spy)) ? chg(so(spy), dg(so(spy))) : '–']);
  if (twoPeaks() && fin(a.pk)) beh.push(['Since the basket’s high on ' + peakTxt(), chg(a.pk, dg(a.pk)), fin(spy.pk) ? chg(spy.pk, dg(spy.pk)) : '–']);
  if (fin(a.vol)) beh.push(['Volatility, annualised', a.vol.toFixed(0) + '%', fin(spy.vol) ? spy.vol.toFixed(0) + '%' : '–']);
  var chn = '';
  if (X) {
    var first = fin(a.c52) ? [{ ch: 'The share price itself', how: 'In an AI rout investors sell risky shares whatever their own news, and small, volatile ones tend to fall more.', ev: 'Correlation with the AI basket is ' + cf(a.c52) + ' over 52 weeks. Since the sell-off began on ' + soTxt() + ' the share ' + moved(so(a)) + ' against ' + num(aiSo()) + ' for the basket' + (rep && rep > soDate() ? '; its ' + X.report.period.replace(/ \d+$/, '') + ' results came out on ' + ldate(rep, false) : '') + '.' + (hasW ? ' In the basket’s ' + nWord(nW) + ' worst weeks it fell in ' + nWord(dn) + ', median ' + num(med, 1) + '.' : ''),
      dir: sellRisk ? 'Risk in sell-offs' : a.c52 < 0.3 ? 'Weak link' : 'Linked', tone: sellRisk ? 'warm' : a.c52 < 0.3 ? 'cool' : 'alarm', size: sellRisk ? 'Medium' : a.c52 < 0.3 ? 'Low' : 'High', live: 1 }] : [];
    chn = '<div class="stack-s"><h3 class="ft ft-l">How an AI correction would reach Entravision</h3><p class="fs">' + cap(nWord(first.length + X.channels.length)) + ' channels, with what is known about each and how much of the business it touches. ' + tag('ref', 'Reading by ' + esc(ANA.author) + ', ' + ldate(ANA.asof)) + '</p>' +
      table(['Channel and how it works', 'What we know', 'Direction', ['Weight', 'r']], first.concat(X.channels).map(function (c) {
        return ['<span class="hi">' + esc(c.ch) + '</span><small>' + esc(c.how) + '</small>', esc(c.ev) + (c.live ? ' <span class="srcs">live data</span>' : srcs(c.src)), chip(esc(c.dir), c.tone), '<span class="mute">' + esc(c.size) + '</span>'];
      }), { min: 640, cls: 't-chn' }) + '</div>';
  }
  var right = cohortBlock(S, v, ed) + '<div class="g3"><div class="stack-s"><h3 class="ft">Against its peers, ' + v.winLabel + '</h3>' + dbars(bars, { lw: 150, vw: 62 }) +
    '<p class="note">Peer figures are equal-weight averages. Ad tech: median ' + num(medOf(ad), 1) + ', from ' + ends(ad) + '. Broadcast: median ' + num(medOf(tv), 1) + ', from ' + ends(tv) + '.</p></div>' +
    '<div class="stack-s"><h3 class="ft">How the share behaves against the AI basket</h3>' + table(['Measure', ['Entravision', 'r'], ['S&P 500', 'r']], beh) + '<p class="note">Weekly returns, dividends included. The worst weeks are the ten largest weekly falls of the basket in the past two years; a stock whose market was closed all week is left out of that week’s basket average.' + (hasW && fin(a.worst) && a.worst * med < 0 ? ' The median and the average disagree because one or two weeks of company news outweigh the rest.' : '') + '</p></div>' +
    (ww.length ? '<div class="stack-s"><h3 class="ft">The basket’s worst weeks, one by one</h3>' + table(['Week to', ['AI basket', 'r'], ['Entravision', 'r']], ww.slice().sort(function (x, y) { return x[0] < y[0] ? 1 : -1; }).map(function (r) { return [ldate(r[0]), chg(r[1], 1), chg(r[2], 1)]; })) + '<p class="note">Newest first. Entravision fell in ' + ww.filter(function (r) { return r[2] < 0; }).length + ' of ' + ww.length + '.</p></div>' : '') + '</div>';
  if (chn) T.push(tog(S, 'evc:channels', 'How an AI correction would reach Entravision', (first.length + X.channels.length) + ' channels, with what is known about each and how much of the business it touches', function () { return chn; }));
  T.push(tog(S, 'evc:peers', 'Against its peers, the ad-tech leaders and the AI basket’s worst weeks', 'Entravision ' + num(e, dg(e)) + (fin(adAvg) ? ', ad-tech peers ' + num(adAvg, 1) : '') + (fin(tvAvg) ? ', broadcast peers ' + num(tvAvg, 1) : '') + ' ' + per + cohortTeaser(), function () { return right; }));

  // --- the business as last reported, and the dates ahead
  if (X) {
    var Q = X.quarters, L = Q[Q.length - 1], Pq = Q[Q.length - 2], Y = Q[0], share = L.ats / (L.ats + L.media), qoq = (L.ats / Pq.ats - 1) * 100, yoy = (L.ats / Y.ats - 1) * 100;
    var mm = Q.map(function (q) { return q.media; }), rt = 'Ad tech is ' + Math.round(share * 100) + '% of revenue: it ' + (yoy >= 100 ? 'more than doubled' : 'grew ' + yoy.toFixed(0) + '%') + ' in a year and ' + (qoq < 0 ? 'slipped ' + Math.abs(qoq).toFixed(0) + '% from the quarter before' : 'grew ' + qoq.toFixed(0) + '% on the quarter before');
    var rq = pq('Ad tech revenue went from $' + Y.ats.toFixed(1) + 'm to $' + L.ats.toFixed(1) + 'm a quarter in a year, while Media stayed between $' + Math.min.apply(null, mm).toFixed(0) + 'm and $' + Math.max.apply(null, mm).toFixed(0) + 'm.',
      esc(X.guidance) + ' With most of the revenue in one segment, its path from quarter to quarter is the number the share price follows.');
    var revFig = function () { return fig('evcrev', rt, { h: 250, q: rq, sub: 'Revenue by segment, millions of dollars, as reported.' + srcs(X.report.src), legend: [['Advertising technology and services', 'var(--c1)', 'q'], ['Media', 'var(--c2)', 'q']],
      opt: function () { var k = tok(); return colOpt({ x: Q.map(function (q) { return q.q; }), yfmt: function (y) { return '$' + y; }, vfmt: function (x) { return '$' + x.toFixed(1) + 'm'; },
        series: [{ name: 'Advertising technology and services', data: Q.map(function (q) { return q.ats; }), color: k.c1, label: function (i) { return '$' + Q[i].ats.toFixed(0) + 'm'; } }, { name: 'Media', data: Q.map(function (q) { return q.media; }), color: k.c2 }] }); },
      tbl: { head: ['Quarter', ['Ad tech, $m', 'r'], ['Media, $m', 'r'], ['Total, $m', 'r'], ['Ad tech operating profit, $m', 'r']], rows: Q.map(function (q) { return [q.q + (q.note ? '<small>' + esc(q.note) + '</small>' : ''), q.ats.toFixed(1), q.media.toFixed(1), (q.ats + q.media).toFixed(1), q.atsOp == null ? '–' : q.atsOp.toFixed(1)]; }).reverse() } }); };
    var dates = X.dates.slice();
    if (ed) dates.push({ d: ed, e: 'Q4 2026 results' + (info.isEarningsDateEstimate === false ? '' : ' (estimated date)'), n: X.lastCall, live: 1 });
    dates.sort(function (x, y) { var ax = /^\d{4}-/.test(x.d) ? x.d : x.d === 'pending' ? '9999' : '2027-02-01', ay = /^\d{4}-/.test(y.d) ? y.d : y.d === 'pending' ? '9999' : '2027-02-01'; return ax < ay ? -1 : ax > ay ? 1 : 0; });
    var side = '<div class="stack-s"><h3 class="ft">As reported for ' + esc(X.report.period) + '</h3>' + table(['Measure', ['Value', 'r'], ''], X.kpis.map(function (k) { return [esc(k.l), '<b>' + esc(k.v) + '</b>', '<span class="mute">' + esc(k.s) + '</span>']; })) +
      '<p class="note">Company release of ' + sdate(X.report.date) + '.' + srcs([X.report.src, 'evc-call']) + '</p></div>';
    T.push(tog(S, 'evc:business', 'The business as last reported, and the dates ahead', 'Ad tech is ' + Math.round(share * 100) + '% of revenue' + (ed ? '; next results ' + ldate(ed, false) : ''), function () {
      return '<div class="stack"><div class="g21">' + revFig() + side + '</div><div class="stack-s"><h3 class="ft">Dates and decisions ahead</h3><div class="wk wk3">' + each(dates, function (d) {
        return '<div><time>' + (/^\d{4}-/.test(d.d) ? ldate(d.d) : cap(d.d)) + '</time><b>' + esc(d.e) + '</b>' + (d.n ? '<p>' + esc(d.n) + (d.live ? ' <span class="srcs">(Yahoo Finance)</span>' : srcs(d.src)) + '</p>' : '') + '</div>';
      }) + '</div></div></div>'; }));
  }

  // --- debt and cash, short interest over time, and what compute costs
  if (evcDebtData() || refRows('evc_debt').length) T.push(tog(S, 'evc:debt', 'Debt and cash, from the latest filings', debtTeaser(), debtBlock));
  if (shortData()) T.push(tog(S, 'evc:short', 'Short interest over time', shortTeaser(), shortBlock));
  if (refRow('gpu', 'h100')) T.push(tog(S, 'evc:compute', 'Cloud and GPU rental prices', computeTeaser(), computeBlock));

  // --- insiders, holders, filings
  var I = evcInsiders(E), left = '', hold = E.profile && E.profile.holders, fl = E.sec && E.sec.filings;
  if (I.any) {
    var it = I.nBuy ? 'Insiders sold ' + usd(I.soldVal) + ' of shares in the open market since ' + ldate(I.since) + ' and bought ' + usd(I.boughtVal) : 'Insiders sold ' + usd(I.soldVal) + ' of shares in the open market since ' + ldate(I.since) + ' and bought none';
    var iq = pq((I.top ? cap(nWord(I.sellers)) + ' insider' + (I.sellers === 1 ? '' : 's') + ' sold; ' + Math.round(I.topVal / I.soldVal * 100) + '% of the value came from ' + esc(I.top.split(' / ').pop()) + '.' : '') +
      (I.lastSale ? ' The latest sale was on ' + ldate(I.lastSale.date) + ' at $' + I.lastSale.price.toFixed(2) + '; the share closed at $' + a.last.toFixed(2) + '.' : ''),
      (fin(a.ch.ytd) && a.ch.ytd >= 50 ? 'Sales by large holders after a rise like this year’s (' + num(a.ch.ytd, 0) + ') are common and say little by themselves.' : 'Sales by large holders say little by themselves.') + (I.nBuy ? '' : ' What the filings do not show is any insider buying at these prices.'));
    left = '<div class="stack-s"><h3 class="ft ft-l">' + it + '</h3><p class="fs">Open-market trades from SEC Form 4 filings, grouped by month. ' + tag('live', 'SEC EDGAR') + '</p>' +
      table(['Month', 'Reporting person, as filed', 'Role', ['Shares', 'r'], ['Average price', 'r'], ['Value', 'r'], 'Plan'], I.list.map(function (r) {
        return ['<span class="wn hi">' + ldate(r.m) + '</span>', '<a href="' + safeUrl(r.url) + '" target="_blank" rel="noopener noreferrer">' + esc(r.who) + '</a>', '<span class="mute">' + esc(r.role) + '</span>', (r.code === 'S' ? '−' : '+') + Math.round(r.sh).toLocaleString('en-US'), '$' + (r.val / r.sh).toFixed(2), usdM(r.val), r.plan ? '<span class="mute">Pre-arranged</span>' : '<span class="mute">Not stated</span>'];
      }), { min: 640 }) +
      '<p class="note">Also filed in the period: ' + I.other.A + ' share awards, ' + I.other.M + ' option exercises or vestings and ' + I.other.F + ' lines of shares withheld for tax (' + usd(I.fval) + '). ' + (I.f144 && I.f144.n ? I.f144.n + ' notices of proposed sale (Form 144), the latest on ' + ldate(I.f144.last) + '. ' : '') + '“Pre-arranged” means the filing states a Rule 10b5-1 plan.</p>' + iq + '</div>';
  }
  var rgt = '';
  if (hold && hold.length) rgt += '<div class="stack-s"><h3 class="ft">Largest institutional holders</h3>' + table(['Holder', ['Share of the company', 'r'], ['Reported', 'r']], hold.slice(0, 7).map(function (x) { var sh = E.mcap && E.mcap.shares && x.shares ? x.shares / E.mcap.shares * 100 : x.pct; return [esc(x.name), sh == null ? '–' : sh.toFixed(1) + '%', '<span class="mute">' + (x.date ? ldate(x.date) : '') + '</span>']; })) +
    '<p class="note">Shares held, from 13F filings as listed by Yahoo Finance' + (E.mcap && E.mcap.shares ? ', as a share of all ' + (E.mcap.shares / 1e6).toFixed(1) + 'm shares of both classes' : '') + '.</p></div>';
  var filings = fl && fl.length ? '<div class="stack-s"><h3 class="ft">Latest SEC filings</h3><div class="efil">' + each(fl.slice(0, 9), function (f) { return '<div class="nm"><span>' + ldate(f.date, false) + '</span><a href="' + safeUrl(f.url) + '" target="_blank" rel="noopener noreferrer">' + esc(f.desc) + '</a><span>' + esc(f.form.replace('SCHEDULE ', '')) + '</span></div>'; }) + '</div><p class="note">SEC EDGAR. 13G forms are reports by holders of more than 5%.</p></div>' : '';
  if (left || rgt || filings) T.push(tog(S, 'evc:insiders', 'Insiders, holders and filings', I.any ? 'Insiders sold ' + usd(I.soldVal) + ' in the open market since ' + ldate(I.since, false) + (I.nBuy ? ' and bought ' + usd(I.boughtVal) : ' and bought none') : (fl ? fl.length : 0) + ' recent filings', function () {
    return '<div class="g21">' + (left || '<p class="fs">Insider filings were not loaded in this snapshot.</p>') + '<div class="stack">' + rgt + filings + '</div></div>'; }));

  // --- news
  var nw = NEWS && NEWS.evc && NEWS.evc.items ? NEWS.evc.items.filter(function (i) { return i.tier < 3 && !tipLike(i.title); }) : [];
  if (nw.length) T.push(tog(S, 'evc:news', 'Entravision in the news', nw.length + ' articles in the last 45 days, newest first', function () {
    var ref = Math.max(Date.now(), Date.parse(NEWS.asof_utc));
    return '<div class="stack-s"><p class="fs">Articles that name Entravision, Smadex or Adwake; stock-alert sites are left out. ' + tag('live', 'Live, updated ' + ago(NEWS.asof_utc, Date.now())) + '</p><div class="enews">' +
      each(nw.slice(0, 30), function (i) { return '<div class="nm"><span>' + ago(i.date, ref) + '</span><a href="' + safeUrl(i.link) + '" target="_blank" rel="noopener noreferrer">' + esc(i.title) + '</a><span>' + esc(i.source) + '</span></div>'; }) + '</div></div>'; }));
  h += evcPeersBlock(S, v);
  h += togs(T) + '<p class="note">Public sources only: Yahoo Finance prices, SEC EDGAR filings, company releases and press coverage. Nothing here comes from inside the company.</p>';
  return h + '</div></section>';
}
