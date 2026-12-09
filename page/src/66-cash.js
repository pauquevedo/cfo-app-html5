// Cash and bonds (money markets in dollars and euros, government and corporate bonds) and the side-by-side view of
// everything a diversified investor holds next to AI: broad indexes, dividend and value funds, bonds, cash and gold.
function lm(m) { var s = m ? lastMove(m) : ''; return /^No change/.test(s) ? '' : s; }
function cashSection(S, v, D) {
  var open = '<section class="sec wrap" id="cash">', T = [];
  if (!hasAssets() || !LIVE.macro.sofr || !LIVE.macro.estr) return open + secHead(S, 'cash', 'Cash and bonds', tag('sample', 'Not loaded'), { noToggle: 1 }) + '<p class="fs">Rates and fund prices come from the data file, which does not carry them yet. Press “Refresh data” to try again.</p></section>';
  var M = LIVE.macro, per = perTxt(S), xe = asset('XEON'), sg = asset('SGOV'), AI = LIVE.ai;
  var h = open + secHead(S, 'cash', 'Cash and bonds', tag('live', 'Live: FRED rates to ' + ldate(M.sofr.date) + ', fund prices to ' + ldate(sg.last_date)), { rng: v.winRange }) + fundLagNote() + '<div class="stack">';

  // --- what cash pays, in dollars and in euros
  var us = M.sofr.last, eu = M.estr.last, cpi = M.cpi ? M.cpi.last : null, hicp = M.hicp ? M.hicp.last : null, rus = cpi == null ? null : us - cpi, reu = hicp == null ? null : eu - hicp;
  function real(x) { return x == null ? '–' : '<span' + (x < -0.05 ? ' class="neg"' : '') + '>' + sgn(x, 1, ' pt') + '</span>'; }
  function mo(m) { return ldate(m.date).replace(/^\d+ /, ''); }
  function rw(label, why, a, an, b, bn) { return ['<span class="hi">' + label + '</span>' + (why ? '<small>' + why + '</small>' : ''), a == null ? '–' : '<b>' + a + '</b>' + (an ? '<small>' + an + '</small>' : ''), b == null ? '–' : '<b>' + b + '</b>' + (bn ? '<small>' + bn + '</small>' : '')]; }
  var rows = [
    rw('Central bank rate', 'The anchor for every cash yield', M.fed_lower.last.toFixed(2) + '–' + M.fed_upper.last.toFixed(2) + '%', lm(M.fed_upper) || 'Federal Reserve target', M.ecb ? pc(M.ecb.last) : null, M.ecb ? (lm(M.ecb) || 'ECB deposit rate') : ''),
    rw('Overnight market rate', 'What a money-market fund earns before fees', pc(us), 'SOFR, ' + ldate(M.sofr.date), pc(eu), '€STR, ' + ldate(M.estr.date)),
    rw('Inflation, year on year', 'What cash has to beat', cpi == null ? null : pc(cpi, 1), cpi == null ? '' : 'CPI, ' + mo(M.cpi) + (M.cpi.level_date ? ', latest 12-month rate' : ''), hicp == null ? null : pc(hicp, 1), hicp == null ? '' : 'Euro-area HICP, ' + mo(M.hicp)),
    ['<span class="hi">Overnight rate after inflation</span><small>The real return on cash</small>', '<b>' + real(rus) + '</b>', '<b>' + real(reu) + '</b>'],
    rw('Cash fund, ' + v.winLabel, 'A Treasury-bill fund in dollars, an overnight-rate fund in euros', num(aCh(sg, S), 2), 'this year ' + num(sg.ch.ytd, 2), num(aCh(xe, S), 2), 'this year ' + num(xe.ch.ytd, 2)),
    rw('10-year government yield', 'The alternative to cash for patient money', M.y10 ? pc(M.y10.last) : null, M.y10 ? 'Treasury, ' + ldate(M.y10.date) : '', M.bund10 ? pc(M.bund10.last) : null, M.bund10 ? 'German Bund, ' + mo(M.bund10) + ' average' : ''),
    rw('High-yield spread', 'What risky borrowers pay over governments', M.hy ? pc(M.hy.last) : null, M.hy ? ldate(M.hy.date) : '', M.eu_hy ? pc(M.eu_hy.last) : null, M.eu_hy ? ldate(M.eu_hy.date) : '')
  ];
  function side(x, name, r, infl) { return r == null ? name + ' cash pays ' + x.toFixed(1) + '%' : name + ' cash pays ' + x.toFixed(1) + '% and ' + (Math.abs(r) < 0.35 ? 'about matches inflation' : r > 0 ? 'beats inflation by ' + r.toFixed(1) + ' points' : 'loses ' + Math.abs(r).toFixed(1) + ' points to inflation'); }
  var ct = side(us, 'Dollar', rus) + '; ' + side(eu, 'euro', reu).replace(/^e/, 'e');
  var cq = pq('A euro money-market fund earns about ' + eu.toFixed(1) + '% a year' + (hicp == null ? '.' : ' while euro-area prices rise ' + hicp.toFixed(1) + '%; a dollar fund earns ' + us.toFixed(1) + '% against inflation of ' + cpi.toFixed(1) + '%.'),
    reu != null && reu < -0.35 ? 'Cash has protected against the fall in AI stocks. At these rates it does not protect against inflation in euros: the number is safe, the purchasing power is not.'
      : 'Cash has protected against the fall in AI stocks and, at these rates, roughly keeps its purchasing power.');
  var two = '<div class="stack-s"><h3 class="ft ft-l">' + ct + '</h3><p class="fs">Money markets in the two currencies, side by side. Rates are annual.</p>' +
    table(['', ['In dollars', 'r'], ['In euros', 'r']], rows, { cls: 't-two', min: 520 }) + cq +
    (M.cpi && M.cpi.level_date ? '<p class="note">US inflation stops at ' + mo(M.cpi) + ': the index for ' + ldate(M.cpi.level_date).replace(/^\d+ /, '') + ' is out, but the same month a year earlier was never published, so no 12-month rate exists for it. The real return on dollar cash uses the ' + mo(M.cpi) + ' rate.</p>' : '') +
    (ANA ? '<p class="note"><b>' + esc(ANA.cash.mmf.v) + '</b> ' + esc(ANA.cash.mmf.s) + '.' + srcs(ANA.cash.mmf.src) + ' ' + esc(ANA.cash.fed) + srcs(ANA.cash.fedSrc) + '</p>' : '') + '</div>';

  // --- cash against the AI basket over the window
  var P = groupPaths(S, { ai: v.cos, xe: [mem(xe, S)], sg: [mem(sg, S)] }), b = D.basket, cx = aCh(xe, S), cs = aCh(sg, S), line = '';
  if (P) {
    var ln = function (k) { return [{ k: 'ai', name: 'AI basket', color: k.c1, width: 2.25, end: true }, { k: 'sg', name: 'US Treasury bills', color: k.c3, end: true }, { k: 'xe', name: 'Euro overnight fund', color: k.c2, end: true }]; };
    var dC = Math.max(Math.abs(cx), Math.abs(cs)) < 2 ? 2 : 1;
    line = fig('cashline', 'Euro cash returned ' + num(cx, dC) + ' and dollar cash ' + num(cs, dC) + ' ' + per + '; the AI basket ' + gained(b), { h: 280,
      sub: 'Change since the start of the period. Each fund in its own currency.' + chNote(S), legend: [['AI basket, ' + D.n + ' stocks', 'var(--c1)'], ['US Treasury bills, dollar cash', 'var(--c3)'], ['Euro overnight fund, euro cash', 'var(--c2)']],
      opt: function () { return pathsOpt(P, ln(tok()), { right: 70 }); }, tbl: pathsTbl(P, ln({})),
      q: pq('While the AI basket ' + moved(b) + ' ' + per + ', cash returned ' + num(cx, Math.max(Math.abs(cx), Math.abs(cs)) < 2 ? 2 : 1) + ' in euros and ' + num(cs, Math.max(Math.abs(cx), Math.abs(cs)) < 2 ? 2 : 1) + ' in dollars.', 'The cash lines hardly move from one day to the next, and that steadiness is the product. Cash has no link to the AI cycle; its return is set by the central bank.') });
  }
  // --- policy rates and inflation since the cycle began
  var fu = mSeries('fed_upper', '2022-11'), ec = mSeries('ecb', '2022-11'), cp = mSeries('cpi', '2022-11'), hc = mSeries('hicp', '2022-11'), polFn = null;
  if (fu.length > 6 && ec.length > 6) {
    var lab = fu.map(function (p) { return p[0]; }), idx = function (arr) { var m = {}; arr.forEach(function (p) { m[p[0]] = p[1]; }); return lab.map(function (d) { return m[d] == null ? null : m[d]; }); };
    var fm = fu.map(function (p) { return p[1]; }), e2 = idx(ec), c2 = idx(cp), h2 = idx(hc), n = lab.length;
    var all = fm.concat(e2, c2, h2).filter(function (x) { return x != null; }), top = Math.ceil(Math.max.apply(null, all) / 2.5) * 2.5;
    var mvF = fedMove(), se = M.ecb ? lastMove(M.ecb) : '', me = /^(Raised|Cut) (\d+) bp, (.+)$/.exec(se);
    var pt = 'The Fed’s target is ' + M.fed_lower.last.toFixed(2) + '–' + M.fed_upper.last.toFixed(2) + '% and the ECB’s deposit rate ' + pc(M.ecb.last) + (mvF && me ? (mvF.up && me[1] === 'Raised' ? '; the last move of both was up' : !mvF.up && me[1] === 'Cut' ? '; the last move of both was down' : '; they last moved in opposite directions') : '');
    var eWhen = me ? me[3].replace(/^1 /, '') : '', together = mvF && me && mvF.up === (me[1] === 'Raised') && String(mvF.bp) === me[2] && mvF.when === eWhen;
    var bondsYtd = aGroup('bond').map(function (x) { return x.ch.ytd; }).filter(fin), bondsDown = bondsYtd.filter(function (x) { return x < 0; }).length;
    var pqt = pq((together ? 'The Fed and the ECB both last ' + (mvF.up ? 'raised' : 'cut') + ' rates by ' + mvF.bp + ' bp, in ' + mvF.when
      : (mvF ? 'The Fed last ' + (mvF.up ? 'raised' : 'cut') + ' by ' + mvF.bp + ' bp in ' + mvF.when : 'The Fed is on hold') + (me ? ' and the ECB last ' + (me[1] === 'Raised' ? 'raised' : 'cut') + ' by ' + me[2] + ' bp in ' + eWhen : '')) + '. Inflation runs at ' + (cpi == null ? '–' : cpi.toFixed(1) + '%') + ' in the United States and ' + (hicp == null ? '–' : hicp.toFixed(1) + '%') + ' in the euro area.',
      (mvF && mvF.up) || (me && me[1] === 'Raised') ? 'Rising policy rates lift what cash pays and push bond prices down' + (bondsYtd.length && bondsDown * 2 > bondsYtd.length ? ': ' + bondsDown + ' of the ' + bondsYtd.length + ' bond funds below are down this year. Government and investment-grade bonds show no link to AI stocks, so rates explain those losses better than the AI sell-off does.' : '.') : 'Falling policy rates cut what cash pays and lift bond prices.');
    polFn = function () { return fig('policy', pt, { h: 280, q: pqt, sub: 'Monthly since November 2022, per cent. Solid lines are policy rates, dashed lines inflation. This chart does not change with the period.',
      legend: [['Fed funds, upper bound', 'var(--c1)'], ['US inflation (CPI)', 'var(--c1)', 'd'], ['ECB deposit rate', 'var(--c2)'], ['Euro-area inflation (HICP)', 'var(--c2)', 'd']],
      opt: function () { var k = tok(); return lineOpt({ x: lab.map(function (d) { return ldate(d); }), ticks: ticks(n, 5), min: 0, max: top, step: 2.5, right: 58, yfmt: function (y) { return +y.toFixed(1) + '%'; }, vfmt: function (x) { return x.toFixed(2) + '%'; },
        series: [{ name: 'US inflation (CPI)', data: c2, color: k.c1, width: 1.5, dash: true }, { name: 'Euro-area inflation (HICP)', data: h2, color: k.c2, width: 1.5, dash: true },
          { name: 'ECB deposit rate', data: e2, color: k.c2, width: 2.25, dot: true, end: function (x) { return x.toFixed(2) + '%'; } }, { name: 'Fed funds, upper bound', data: fm, color: k.c1, width: 2.25, dot: true, end: function (x) { return x.toFixed(2) + '%'; } }] }); },
      tbl: tblOf('Month', lab.map(function (d) { return ldate(d); }), [{ name: 'Fed funds, upper bound', data: fm }, { name: 'ECB deposit rate', data: e2 }, { name: 'US CPI', data: c2 }, { name: 'Euro-area HICP', data: h2 }], function (x) { return x.toFixed(2) + '%'; }) }); };
  }
  h += '<div class="g2">' + two + '<div class="stack">' + line + '</div></div>';
  var F = fxData();
  if (F) T.push(tog(S, 'cash:fx', 'The dollar effect: a world index in dollars and in euros', (fin(F.world.usd.q) ? 'This quarter ' + num(F.world.usd.q, 1) + ' in dollars and ' + num(F.world.eur.q, 1) + ' in euros; ' : '') + '$' + F.eurusd.last.toFixed(4) + ' per euro', fxBlock));
  if (hasTwo('liquidity')) T.push(tog(S, 'cash:liq', 'The Fed’s net liquidity', liqTeaser(), liqBlock));
  if (euroData()) T.push(tog(S, 'cash:euro', 'The euro pulse: inflation, rates, Bund yields and the two-year gap', euroTeaser(), euroBlock));
  if (polFn) T.push(tog(S, 'cash:policy', 'Policy rates and inflation since 2022', 'Fed ' + M.fed_lower.last.toFixed(2) + '–' + M.fed_upper.last.toFixed(2) + '%, ECB ' + pc(M.ecb.last) + (cpi != null && hicp != null ? '; inflation ' + cpi.toFixed(1) + '% and ' + hicp.toFixed(1) + '%' : ''), polFn));

  // --- bonds and cash, ranked for the window, and what bonds pay now
  var ids = ['SGOV', 'XEON', 'SHY', 'EGOVS', 'IEF', 'TLT', 'AGG', 'GAGG', 'EGOV', 'LQD', 'ECRP', 'HYG', 'EHY'], list = ids.map(asset).filter(function (x) { return x && fin(aCh(x, S)); });
  list.sort(function (x, y) { return aCh(y, S) - aCh(x, S); });
  var bonds = list.filter(function (x) { return x.grp === 'bond'; }), safeB = bonds.filter(function (x) { return !/high-yield/.test(x.name); }), cr = safeB.filter(function (x) { return fin(x.c52); }).map(function (x) { return x.c52; });
  if (bonds.length > 3) {
    var bw = bonds.map(function (x) { return aCh(x, S); }), loB = Math.min.apply(null, bw), hiB = Math.max.apply(null, bw), hy = asset('HYG'), dB = Math.max(Math.abs(loB), Math.abs(hiB)) < 2 ? 2 : 1;
    var bt = 'Bond funds returned between ' + num(loB, dB) + ' and ' + num(hiB, dB) + ' ' + per + '; the AI basket ' + gained(D.basket);
    var sv = safeB.map(so).filter(fin), sLo = Math.min.apply(null, sv), sHi = Math.max.apply(null, sv), y0 = twoPeaks() ? mAt('y10', AI.peak) : null, y1 = mAt('y10', soDate()), yN = M.y10 ? M.y10.last : null;
    var bondsYtdDown = bonds.filter(function (x) { return fin(x.ch.ytd) && x.ch.ytd < 0; }).length;
    var bq = pq('Since the sell-off began on ' + soTxt() + ', government and investment-grade bond funds have returned between ' + num(sLo, 1) + ' and ' + num(sHi, 1) + ' while the AI basket lost ' + Math.abs(aiSo()).toFixed(0) + '%. Their weekly returns show no link to AI stocks (correlation ' + cf(Math.min.apply(null, cr)) + ' to ' + cf(Math.max.apply(null, cr)) + ').',
      (sLo > 0 ? 'These funds rose while AI stocks fell: in this sell-off bonds have cushioned a portfolio. ' : sHi < 0 ? 'These funds fell together with AI stocks in this sell-off. ' : '') +
      (bondsYtdDown * 2 > bonds.length && y0 != null && y1 != null && y1 - y0 > 0.3 ? 'Their losses this year came earlier: the 10-year Treasury yield went from ' + pc(y0) + ' at the end of ' + MONS_LONG[+AI.peak.slice(5, 7) - 1] + ' to ' + pc(y1) + ' on ' + soTxt(false) + (yN != null ? ' and is ' + pc(yN) + ' now' : '') + '. ' : '') +
      (hy && fin(hy.c52) ? 'High-yield bonds are the exception: they move with shares (correlation ' + cf(hy.c52) + ').' : ''));
    var pays = [];
    var py = function (k, name, note) { var m = M[k]; if (m) pays.push([name + (note ? '<small>' + note + '</small>' : ''), '<b>' + pc(m.last) + '</b>', m.m30 == null || /-\d\d-01$/.test(m.date) ? '<span class="mute">' + ldate(m.date).replace(/^1 /, '') + '</span>' : sgn((m.last - m.m30) * 100, 0, ' bp') + ' in 30 days']); };
    py('tb3m', 'US Treasury bill, 3 months'); py('y2', 'US Treasury, 2 years'); py('y10', 'US Treasury, 10 years'); py('tips10', 'US Treasury, 10 years, after inflation', 'Yield of inflation-protected bonds'); py('bund10', 'German Bund, 10 years', 'Monthly average');
    py('ig', 'US investment-grade spread', 'Extra yield over Treasuries'); py('hy', 'US high-yield spread'); py('eu_hy', 'Euro high-yield spread');
    var bondsHtml = '<div class="g21"><div class="stack-s"><h3 class="ft ft-l">' + bt + '</h3><p class="fs">Total return ' + per + ', best to worst, each fund in its own currency; the two cash funds are in bold for reference. Under each name: the return since the sell-off began on ' + soTxt(false) + ' and the distributions paid over 12 months.</p>' +
      dbars(list.map(function (x) { return { l: (x.grp === 'cash' ? '<b>' + esc(x.name) + '</b>' : esc(x.name)) + '<small class="sm">' + cur(x) + ' · since ' + soTxt(false) + ' ' + num(so(x), 1) + (x.yld ? ' · pays ' + x.yld.toFixed(1) + '%' : ' · accumulating') + '</small>', v: aCh(x, S), t: chg(aCh(x, S), 2) }; }), { lw: 290, vw: 62 }) + bq + '</div>' +
      '<div class="stack-s"><h3 class="ft">What bonds pay now</h3>' + table(['Yield or spread', ['Now', 'r'], ['Change', 'r']], pays) +
      '<p class="note">' + (list.some(function (x) { return x.est_div; }) ? 'For funds that pay monthly, the latest distribution is estimated from the one before until Yahoo records it. ' : '') + (ANA ? each(ANA.cash.notes, function (n) { return esc(n) + ' '; }) : '') + '</p></div></div>';
    T.push(tog(S, 'cash:bonds', 'Bond funds ranked, and what bonds pay now', bonds.length + ' bond funds: from ' + num(loB, dB) + ' to ' + num(hiB, dB) + ' ' + per + (M.y10 ? '; 10-year Treasury ' + pc(M.y10.last) : ''), function () { return bondsHtml; }));
  }
  return h + togs(T) + '</div></section>';
}

// ---------- everything side by side ----------
var CMP = [['The AI trade', ['AI', 'QQQ']], ['Broad indexes', ['SPY', 'RSP', 'WLD', 'SXXP']], ['Dividend and value', ['VHYL', 'TDIV', 'EUDV', 'EMDV', 'SCHD', 'VTV', 'WVAL', 'EVAL']],
  ['Bonds', ['IEF', 'AGG', 'LQD', 'HYG', 'EGOV', 'ECRP', 'EHY', 'GAGG']], ['Cash', ['XEON', 'SGOV']], ['Other', ['GLD', 'EVC']]];
function aiRow(D) {
  var ch = {}; ['y', 'w', 'm', 'm3', 'm6', 'y1', 'q', 'ytd', 'all22', 'all25', 'so', 'cu'].forEach(function (k) { ch[k] = aiCh(k); });
  return { id: 'AI', name: 'AI basket, ' + D.n + ' stocks', ccy: 'local', ch: ch, pk: LIVE.ai.since_peak, so: aiSo(), c52: 1, worst: LIVE.ai.worst_avg, worst_med: LIVE.ai.worst_med, vol: LIVE.ai.vol, isAi: 1 };
}
function compareSection(S, v, D) {
  var open = '<section class="sec wrap" id="compare">';
  if (!hasAssets()) return open + secHead(S, 'compare', 'Side by side', tag('sample', 'Not loaded'), { noToggle: 1 }) + '<p class="fs">The comparison needs fund prices from the data file, which does not carry them yet.</p></section>';
  var AIr = aiRow(D), k = lkey(S), per = perTxt(S), rows = [], flat = [];
  CMP.forEach(function (g) { rows.push({ hdr: g[0] }); g[1].forEach(function (id) { var x = id === 'AI' ? AIr : asset(id); if (x && fin(x.ch[k])) { rows.push(x); flat.push({ a: x, g: g[0] }); } }); });
  var h = open + secHead(S, 'compare', 'Side by side', tag('live', 'Live, closes to ' + ldate(asset('SPY').last_date)), { rng: v.winRange }) + fundLagNote() + '<div class="stack">';
  var rk = flat.slice().sort(function (x, y) { return y.a.ch[k] - x.a.ch[k]; }), best = rk[0].a, worst = rk[rk.length - 1].a, xe = asset('XEON'), cashR = xe.ch[k];
  var sgc = asset('SGOV'), cashD = sgc ? sgc.ch[k] : cashR, others = flat.filter(function (x) { return x.g !== 'Cash' && !x.a.isAi; });
  var beat = others.filter(function (x) { return x.a.ch[k] > (x.a.ccy === 'EUR' ? cashR : cashD); }).length, nonCash = others.length;
  function nm(x) { return x.isAi ? 'the AI basket' : spName(x); }
  function pl(x) { return !x.isAi && /s$/.test(spName(x).split(',')[0]) && !/S&P|Entravision/.test(spName(x)); }
  var t1 = cap(nm(worst)) + (pl(worst) ? ' are' : ' is') + ' the weakest of ' + flat.length + ' assets ' + per + ' (' + num(worst.ch[k], dg(worst.ch[k])) + ') and ' + nm(best) + ' the strongest (' + num(best.ch[k], dg(best.ch[k])) + ')';
  var dv = flat.filter(function (x) { return x.g === 'Dividend and value'; }), dvAvg = avgOf(dv, function (x) { return x.a.ch[k]; }), spy = asset('SPY');
  function crng(ids) { var c = ids.map(asset).filter(Boolean).map(function (x) { return x.c52; }).filter(fin); return c.length ? cf(Math.min.apply(null, c)) + ' to ' + cf(Math.max.apply(null, c)) : '–'; }
  var dvE = dv.filter(function (x) { return x.a.ccy === 'EUR'; }), dvU = dv.filter(function (x) { return x.a.ccy !== 'EUR'; }), aE = avgOf(dvE, function (x) { return x.a.ch[k]; }), aU = avgOf(dvU, function (x) { return x.a.ch[k]; });
  var dCash = Math.max(Math.abs(cashR), Math.abs(cashD)) < 2 ? 2 : 1;
  var q1 = pq('Euro dividend and value funds averaged ' + num(aE, 1) + ' ' + per + (dvU.length ? ' and dollar ones ' + num(aU, 1) : '') + '; the AI basket returned ' + num(AIr.ch[k], dg(AIr.ch[k])) + '.',
    'That is the average of ' + nWord(dvE.length) + ' funds quoted in euros' + (dvU.length ? ' and ' + nWord(dvU.length) + ' quoted in dollars' : '') + '. ' + beat + ' of the ' + nonCash + ' funds and shares outside cash did better than cash in their own currency (euro cash ' + num(cashR, dCash) + ', dollar cash ' + num(cashD, dCash) + '). ' +
    'Over the past year dividend funds have moved with AI only loosely (correlation ' + crng(['VHYL', 'TDIV', 'EUDV', 'EMDV', 'SCHD']) + ') and value funds somewhat more (' + crng(['VTV', 'WVAL', 'EVAL']) + '). The broad indexes carry the AI trade inside them: the S&P 500’s weekly returns correlate ' + cf(spy.c52) + ' with the basket.');
  var bars = '<div class="stack-s"><h3 class="ft ft-l">' + t1 + '</h3><p class="fs">Total return ' + per + ', best to worst, each in its own currency (€ or $). The AI basket is the equal-weight average of ' + D.n + ' stocks in local currency.</p>' +
    dbars(rk.map(function (x) { var a = x.a; return { l: (a.isAi || a.id === 'XEON' || a.id === 'SGOV' ? '<b>' + esc(a.name) + '</b>' : esc(a.name)) + (a.isAi ? '' : ' <small class="mute">' + cur(a) + '</small>'), v: a.ch[k], t: chg(a.ch[k], Math.abs(a.ch[k]) < 10 ? 2 : dg(a.ch[k])) }; }), { lw: 236, vw: 66 }) + q1 + '</div>';

  // five lines: AI, world, dividend, bonds, cash
  var wl = asset('WLD'), vh = asset('VHYL'), eg = asset('EGOV'), P = groupPaths(S, { ai: v.cos, wl: [mem(wl, S)], vh: [mem(vh, S)], eg: [mem(eg, S)], xe: [mem(xe, S)] }), line = '';
  if (P) {
    var ln = function (c) { return [{ k: 'xe', name: 'Euro cash', color: c.cx, width: 2, dash: true, end: true }, { k: 'eg', name: 'Euro government bonds', color: c.c3, end: true }, { k: 'vh', name: 'Global high dividend', color: c.c2, end: true }, { k: 'wl', name: 'MSCI World', color: c.ink, end: true }, { k: 'ai', name: 'AI basket', color: c.c1, width: 2.5, end: true }]; };
    var t2 = 'MSCI World ' + gained(aCh(wl, S)) + ' ' + per + ', global dividend stocks ' + gained(aCh(vh, S)) + ' and euro government bonds ' + gained(aCh(eg, S));
    line = fig('cmpline', t2, { h: 320, sub: 'Change since the start of the period, distributions included. The four funds are quoted in euros; the AI basket in local currencies.' + chNote(S),
      legend: [['AI basket', 'var(--c1)'], ['MSCI World', 'var(--ink)'], ['Global high dividend', 'var(--c2)'], ['Euro government bonds', 'var(--c3)'], ['Euro cash', 'var(--cx)', 'd']],
      opt: function () { return pathsOpt(P, ln(tok()), { right: 70 }); }, tbl: pathsTbl(P, ln({}).reverse()),
      q: pq('Nine companies, most of them AI names, make up about 28% of the MSCI World. Over the past year the index has moved with the AI basket at ' + (fin(wl.c52) ? cf(wl.c52) : '–') + ' and the dividend fund at ' + (fin(vh.c52) ? cf(vh.c52) : '–') + '.', 'An index fund holds the AI trade whether its owner chose it or not. The dividend line is what the same market looks like with most of that weight taken out.' + (ANA ? srcs('msci-top10') : '')) });
  }
  h += '<div class="g2">' + bars + '<div class="stack">' + line + '</div></div>';

  // the matrix: every asset, every window
  var cols = [['y', 'Last session'], ['w', '7 days'], ['m', '30 days']].concat(perOk('m3') ? [['m3', '3 months'], ['m6', '6 months'], ['y1', '1 year']] : [])
    .concat([['q', 'Quarter'], ['ytd', 'Year'], [S.start === '2022' ? 'all22' : 'all25', S.start === '2022' ? 'Since Nov 2022' : 'Since Jan 2025']]).concat(S.win === 'cu' ? [['cu', 'Since ' + ldate(cuFrom(S), false)]] : []);
  var scaled = flat.filter(function (x) { return x.a.id !== 'EVC'; }), mx = {};   // one small company would flatten every other shade
  cols.forEach(function (c) { mx[c[0]] = Math.max.apply(null, scaled.map(function (x) { return Math.abs(x.a.ch[c[0]] || 0); }).concat([0.5])); });
  var mpk = Math.max.apply(null, scaled.map(function (x) { return Math.abs(so(x.a) || 0); })), mw = Math.max.apply(null, scaled.map(function (x) { return Math.abs(wst(x.a) || 0); }));
  var th = '<tr><th class="l" scope="col">Asset</th>' + each(cols, function (c) { return '<th scope="col"' + (c[0] === k ? ' class="on"' : '') + '>' + c[1] + '</th>'; }) + '<th scope="col" class="gap' + (k === 'so' ? ' on' : '') + '">Since the sell-off began, ' + soTxt(false) + '</th><th scope="col">Typical week of AI’s ten worst</th><th scope="col">Moves with AI</th></tr>';
  var tb = each(rows, function (x) {
    if (x.hdr) return '<tr class="grp"><th class="l" colspan="' + (cols.length + 4) + '" scope="colgroup">' + x.hdr + '</th></tr>';
    return '<tr><th class="l" scope="row">' + (x.isAi ? '<b>' + esc(x.name) + '</b>' : esc(x.name) + ' <small class="mute">' + cur(x) + '</small>') + '</th>' + each(cols, function (c) { return tcell(x.ch[c[0]], mx[c[0]], Math.abs(x.ch[c[0]] || 0) < 10 ? 2 : null); }) +
      tcell(so(x), mpk, Math.abs(so(x) || 0) < 10 ? 1 : null).replace('<td', '<td class="gap"').replace('class="gap" class="na"', 'class="gap na"') + tcell(wst(x), mw, 1) +
      '<td class="pl">' + (x.isAi ? '1.00' : !fin(x.c52) || (x.vol != null && x.vol < 1) ? '<span class="mute" title="Too steady to measure">–</span>' : cf(x.c52)) + '</td></tr>';
  });
  var matrix = function () { return '<div class="stack-s"><p class="fs">Total return in per cent. Each column is shaded against its own largest move, so compare colours down a column, not across; Entravision is left out of that scale because it would flatten every other shade. The selected period is underlined.</p>' +
    '<div class="tw"><table class="heat mxt" style="min-width:' + (540 + cols.length * 78) + 'px"><thead>' + th + '</thead><tbody>' + tb + '</tbody></table></div>' +
    '<p class="note">“Moves with AI” is the correlation of weekly returns with the AI basket over 52 weeks: near 1 moves with it, near 0 is independent, below 0 tends to move the other way. The worst weeks are the basket’s ten largest weekly falls in two years; the column gives each asset’s ' + wstWord() + ' return in them (' + num(aiWst()) + ' for the basket). Returns in dollars and in euros are not directly comparable: the euro ' + moved(aCh(asset('EURUSD'), S), 1) + ' against the dollar ' + per + (fin(so(asset('EURUSD'))) ? ' and ' + moved(so(asset('EURUSD')), 1) + ' since ' + soTxt(false) : '') + '. ' + runTxt() + '</p></div>'; };
  h += togs([tog(S, 'compare:matrix', 'Every asset in every period', flat.length + ' assets over ' + (cols.length + 1) + ' periods, with their link to AI and their typical week in a sell-off', matrix)]);
  h += '<div>' + btn(function () { openDive({ tab: 'spill' }); }, 'b b-wrap', 'See how the fall spreads to banks, credit and the economy', 'tospill') + '</div>';
  return h + '</div></section>';
}
