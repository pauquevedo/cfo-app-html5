// Deep dive: how the AI cycle reaches industries and investors outside AI. Live scoreboard from fund and share prices,
// live credit gauges from FRED, and a dated map of the channels with sourced figures.
var SP_FIN = ['GS', 'MS', 'C', 'BAC', 'JPM', 'WFC', 'KBE', 'KRE', 'EUBK', 'XLF', 'KIE', 'OWL', 'APO', 'ARES', 'KKR', 'BX', 'OBDC', 'BIZD'];
var SP_ECO = ['XLK', 'XLI', 'PAVE', 'CPER', 'XLB', 'XLE', 'XLU', 'EUUT', 'XLRE', 'XLY', 'XLC', 'IGV', 'XLP', 'XLV', 'SPY', 'RSP'];
var SP_SAFE = ['XEON', 'SGOV', 'SHY', 'EGOVS', 'VHYL', 'TDIV', 'EUDV', 'SCHD', 'XLP', 'XLV'];
function spName(a) { return /^(US |S&P|MSCI|STOXX|Nasdaq|Entravision|European|Blue Owl|Apollo|Ares|KKR|Blackstone|JPMorgan|Bank of|Citigroup|Wells|Goldman|Morgan|World |Global )/.test(a.name) ? a.name.replace(/^(World|Global) /, function (m) { return m.toLowerCase(); }) : a.name.charAt(0).toLowerCase() + a.name.slice(1); }
function spList(ids) { return ids.map(asset).filter(Boolean); }
function gaugeTxt(a, x) { return (GLAB[a.id] ? esc(GLAB[a.id]) : gName(a)) + ' ' + chg(x, dg(x)); }
function qLabel(d) { return 'Q' + (Math.floor((+d.slice(5, 7) - 1) / 3) + 1) + ' ' + d.slice(0, 4); }
function macroTxt(k) {
  var m = LIVE.macro[k]; if (!m) return '';
  if (k === 'ndfi') return 'Bank loans to non-bank lenders: $' + (m.last / 1000).toFixed(2) + 'tn';
  if (k === 'ndfi_yoy') { var ya = (m.monthly || []).filter(function (p) { return p[0] === (+m.date.slice(0, 4) - 1) + m.date.slice(4, 7); })[0];
    return 'growing ' + m.last.toFixed(0) + '% a year (' + ldate(m.date) + ')' + (ya ? ', against ' + ya[1].toFixed(0) + '% a year earlier' : ''); }
  if (k === 'sloos') return 'Banks tightening business-loan standards: net ' + m.last.toFixed(1) + '% (' + ldate(m.date).replace(/^\d+ /, '') + ')';
  if (k === 'elec') return 'Electricity in the US price index: ' + num(m.last, 1) + ' on the year (' + ldate(m.date).replace(/^\d+ /, '') + ')';
  if (k === 'gdp') return 'US growth: ' + m.last.toFixed(1) + '% annualised (' + qLabel(m.date) + ', latest estimate)';
  if (k === 'sentiment') return 'Consumer sentiment: ' + m.last.toFixed(1) + ' (' + ldate(m.date).replace(/^\d+ /, '') + ')';
  var nm = { ig: 'Investment-grade spread', bbb: 'BBB spread', hy: 'High-yield spread', ccc: 'CCC spread', eu_hy: 'Euro high-yield spread' }[k];
  if (!nm) return '';
  var s0 = mAt(k, soDate());
  return nm + ': ' + pc(m.last) + (s0 != null ? ', ' + sgn((m.last - s0) * 100, 0, ' bp') + ' since ' + soTxt(false) : m.m30 == null ? '' : ', ' + sgn((m.last - m.m30) * 100, 0, ' bp') + ' in 30 days');
}
DIVE.spill = function (S, v, D) {
  if (!hasAssets()) return ph('Spillover to other industries', 'This view needs fund and share prices from the data file, which does not carry them yet.', tag('sample', 'Not loaded'));
  var AI = LIVE.ai, M = LIVE.macro, X = ANA && ANA.spill, two = twoPeaks(), per = perTxt(S);
  var fr = S.sp || 'so'; if (fr === 'pk' && !two) fr = 'so';
  function val(a) { return fr === 'so' ? so(a) : fr === 'pk' ? a.pk : aCh(a, S); }
  var aiV = fr === 'so' ? aiSo() : fr === 'pk' ? AI.since_peak : D.basket;
  var frTxt = fr === 'so' ? 'since ' + soTxt() : fr === 'pk' ? 'since ' + peakTxt() : per;
  var fins = spList(SP_FIN).filter(function (a) { return fin(val(a)); }), eco = spList(SP_ECO).filter(function (a) { return fin(val(a)); }), all = fins.concat(eco);
  var fell = all.filter(function (a) { return val(a) < -0.05; }), srt = all.slice().sort(function (a, b) { return val(a) - val(b); }), w3 = srt.slice(0, 3), b3 = srt.slice(-3).reverse();
  var h = ph('Spillover: who is hit outside AI', 'The five layers above are the AI trade itself. This view follows the fall into the rest of the market and the economy: who lends to the build-out, who supplies it, who holds it without choosing to, and what has stayed out of the way.',
    tag('live', 'Live: ' + all.length + ' funds and shares, credit spreads') + (X ? tag('ref', 'Dated research, read by ' + esc(ANA.author) + ' on ' + ldate(ANA.asof)) : '')) + fundLagNote();

  // --- the scoreboard
  function lst(a3) { return a3.map(function (a) { return spName(a) + ' (' + num(val(a), dg(val(a))) + ')'; }).join(', ').replace(/, ([^,]*)$/, ' and $1'); }
  var lead = fr === 'win' ? 'The AI basket ' + gained(aiV) + ' ' + per
    : 'The AI basket has ' + (aiV < 0 ? 'lost ' : 'gained ') + Math.abs(aiV).toFixed(0) + '% ' + (fr === 'so' ? (two ? 'since the sell-off began on ' : 'since its high on ') + soTxt() : 'since its high on ' + peakTxt());
  var hd = lead + '. ' + cap(lst(w3)) + ' ' + (val(w3[0]) < 0 ? 'fell furthest outside it' : 'did worst outside it') + '; ' + lst(b3) + ' did best.';
  var seg = [btn(function () { C.setState({ sp: 'so' }); }, 'sg', two ? 'Since the sell-off began' : 'Since the high', 'sp-so', fr === 'so')];
  if (two) seg.push(btn(function () { C.setState({ sp: 'pk' }); }, 'sg', 'Since the high of ' + ldate(AI.peak, false), 'sp-pk', fr === 'pk'));
  seg.push(btn(function () { C.setState({ sp: 'win' }); }, 'sg', cap(v.winLabel), 'sp-win', fr === 'win'));
  h += '<div class="stack-s"><h4 class="ft ft-l">' + hd + '</h4><p class="fs">' + runTxt() + '</p><div class="lead-row"><p class="fs">' + fell.length + ' of ' + all.length + ' funds and shares outside the AI basket are down ' + frTxt + '. Total return, each in its own currency (€ marks a fund quoted in euros). The first row of each list is the AI basket, for scale.</p>' +
    '<div class="seg" role="group" aria-label="Period">' + seg.join('') + '</div></div></div>';
  var gLo = Math.min.apply(null, all.map(val).concat([aiV, 0])), gHi = Math.max.apply(null, all.map(val).concat([aiV, 0]));
  function board(list) {
    var rows = [{ l: '<b>AI basket</b>', v: aiV, t: chg(aiV, dg(aiV)) }].concat(list.slice().sort(function (a, b) { return val(a) - val(b); }).map(function (a) {
      return { l: gName(a) + '<small class="sm">with AI ' + (fin(a.c52) ? cf(a.c52) : '–') + ', worst weeks ' + (fin(wst(a)) ? num(wst(a), 1) : '–') + '</small>', v: val(a), t: chg(val(a), dg(val(a))) }; }));
    return dbars(rows, { lw: 196, vw: 60, lo: gLo, hi: gHi });
  }
  h += '<div class="g2"><div class="stack-s"><h4 class="ft">Banks, lenders and insurers</h4>' + board(fins) + '</div><div class="stack-s"><h4 class="ft">The rest of the economy</h4>' + board(eco) + '</div></div>';
  h += '<p class="note">Under each name: “with AI” is the correlation of weekly returns with the AI basket over 52 weeks, and “worst weeks” the ' + wstWord() + ' return in the basket’s ten largest weekly falls of the past two years (' + num(aiWst()) + ' for the basket itself). The two lists share one scale.</p>';

  // the reading of the scoreboard, for the period on screen
  var gs = asset('GS'), ms = asset('MS'), cp = asset('CPER'), spy = asset('SPY'), rsp = asset('RSP'), xlp = asset('XLP'), xlv = asset('XLV');
  if (spy && rsp && fin(val(spy)) && fin(val(rsp))) {
    var what = cap(fr === 'so' ? (two ? 'since the sell-off began on ' : 'since the high of ') + soTxt() : fr === 'pk' ? 'since the high of ' + peakTxt() : per) + ', the S&P 500 ' + moved(val(spy)) + ' and its equal-weight version ' + moved(val(rsp)) + '; ' + fell.length + ' of the ' + all.length + ' funds and shares here are down.';
    var rd = [], gapIdx = val(rsp) - val(spy);
    if (fr === 'pk' && two) rd.push('This period mixes two falls, the one of the summer and the one that began on ' + soTxt(false) + ', so a fall shown here need not belong to the AI sell-off.');
    if (fr !== 'win') {
      if (gapIdx > 3) rd.push('The ' + gapIdx.toFixed(0) + '-point gap between the two indexes comes from the largest companies, where the AI names sit.');
      if (gs && ms && fin(val(gs)) && fin(val(ms)) && aiV < -5) { var bAvg = (val(gs) + val(ms)) / 2, bTxt = 'The dealmaking banks (Goldman Sachs ' + num(val(gs), 0) + ', Morgan Stanley ' + num(val(ms), 0) + ') ';
        rd.push(bTxt + (bAvg <= aiV * 0.75 ? 'fell almost as much as AI stocks.' : bAvg < val(spy) - 1 ? 'fell more than the index and ' + (bAvg > aiV / 2 ? 'less than half as much as' : 'less than') + ' AI stocks.' : 'held up at least as well as the index.')); }
      if (cp && fin(val(cp)) && val(cp) < -8) rd.push('Copper, the metal of the build-out, ' + moved(val(cp), 0) + '.');
      if (xlp && xlv && val(xlp) > 0 && val(xlv) > 0 && aiV < -5) rd.push('Defensive sectors rose (consumer staples ' + num(val(xlp), 0) + ', health care ' + num(val(xlv), 0) + ')' + (val(rsp) > 0 ? ' and so did the average S&P 500 stock: this has been a fall in AI and what is tied to it, not in shares in general.' : '.'));
    }
    h += pq(what, rd.join(' '));
  }

  // --- the channels
  if (X) {
    h += '<div class="stack-s"><h4 class="ft ft-l">' + cap(nWord(X.channels.length)) + ' ways the AI cycle reaches everyone else</h4><p class="fs">' + esc(X.trigger) + srcs(X.triggerSrc) + ' Each row gives who carries the risk, what is known with its source, the live gauge ' + frTxt + ' and a reading.' + (fr === 'so' ? '' : ' The readings were written for the sell-off since ' + soTxt(false) + '.') + '</p><div class="chn">' +
      each(X.channels, function (c) {
        var live = (c.live || []).map(asset).filter(Boolean).filter(function (a) { return fin(val(a)); }).map(function (a) { return '<span>' + gaugeTxt(a, val(a)) + '</span>'; });
        if (c.group) { var g = aGroup(c.group), gv = g.map(val).filter(fin).sort(function (x, y) { return x - y; }); if (gv.length) { var gm = gv.length % 2 ? gv[(gv.length - 1) / 2] : (gv[gv.length / 2 - 1] + gv[gv.length / 2]) / 2; live.unshift('<span>Ad-tech peers, median of ' + gv.length + ' ' + chg(gm, dg(gm)) + '</span>'); } }
        var mac = (c.macro || []).map(macroTxt).filter(Boolean), more = '';
        if (c.ytd) { var yl = c.ytd.map(asset).filter(Boolean).filter(function (a) { return fin(a.ch.ytd); }); if (yl.length) more += '<p class="mac">This year: ' + yl.map(function (a) { return gaugeTxt(a, a.ch.ytd); }).join(', ') + '.</p>'; }
        if (c.since_peak && two && fr !== 'pk') { var pl = c.since_peak.map(asset).filter(Boolean).filter(function (a) { return fin(a.pk); }); if (pl.length) more += '<p class="mac">Since the high of ' + ldate(AI.peak, false) + ': ' + pl.map(function (a) { return gaugeTxt(a, a.pk); }).join(', ') + '.</p>'; }
        return '<div class="chn-r"><div><h5>' + esc(c.ch) + '</h5><p class="who">' + esc(c.who) + '</p>' + chip({ alarm: 'Already moving', warm: 'Under watch', mute: 'Slow or small', cool: 'Calm' }[c.tone] || 'Under watch', c.tone) + '</div>' +
          '<ul>' + each(c.facts, function (f) { return '<li>' + esc(f[0]) + srcs(f.slice(1)) + '</li>'; }) + '</ul>' +
          '<div><div class="gauges">' + live.join('') + '</div>' + more + (mac.length ? '<p class="mac">' + mac.join('; ') + '.</p>' : '') + '<p class="rd">' + esc(c.read) + '</p></div></div>';
      }) + '</div></div>';
  }

  // --- credit: where the stress is
  var cs = [], day0 = soDate();
  [['ig', 'Investment grade'], ['bbb', 'BBB'], ['hy', 'High yield'], ['ccc', 'CCC and below'], ['eu_hy', 'Euro high yield']].forEach(function (g) { var m = M[g[0]]; if (!m) return; var s0 = mAt(g[0], day0);
    cs.push({ l: g[1] + ' spread', v: pc(m.last), s: s0 != null ? sgn((m.last - s0) * 100, 0, ' bp') + ' since ' + soTxt(false) : m.m30 == null ? '' : sgn((m.last - m.m30) * 100, 0, ' bp') + ' in 30 days' }); });
  if (M.ndfi && M.ndfi_yoy) cs.push({ l: 'Bank loans to non-bank lenders', v: '$' + (M.ndfi.last / 1000).toFixed(2) + 'tn', s: num(M.ndfi_yoy.last, 0) + ' on the year, ' + ldate(M.ndfi.date) });
  if (cs.length && M.hy && M.ig) {
    var hyN = M.hy.last, igN = M.ig.last, cccN = M.ccc ? M.ccc.last : null, c0 = mAt('ccc', day0), h0 = mAt('hy', day0), i0 = mAt('ig', day0);
    var cR = mRange('ccc', 36), hR = mRange('hy', 36), refM = AI.peak.slice(0, 7), cRef = two ? mAt('ccc', AI.peak) : null, hRef = two ? mAt('hy', AI.peak) : null, refLab = 'the end of ' + MONS_LONG[+refM.slice(5, 7) - 1];
    var cccUp = cccN != null && c0 != null ? (cccN - c0) * 100 : null, broad = hyN >= 5, weak = !broad && cccN != null && ((cccUp != null && cccUp >= 100) || (cR && cccN >= cR.hi * 0.92));   // 100 bp wider since the fall began, or at the top of its three-year range
    var ttl = broad ? 'Credit stress has reached the whole high-yield market: the index pays ' + pc(hyN) + ' over Treasuries'
      : weak ? 'Credit stress sits in the weakest tier: CCC borrowers pay ' + pc(cccN, 1) + ' over Treasuries, the high-yield index ' + pc(hyN, 1)
      : 'Credit spreads are calm: high yield pays ' + pc(hyN) + ' over Treasuries and investment grade ' + pc(igN);
    h += '<div class="stack-s"><h4 class="ft ft-l">' + ttl + '</h4>' + stats(cs) + '</div>';
    var from = '2023-12', hy = mSeries('hy', from), ig = mSeries('ig', from), cc = mSeries('ccc', from), n = Math.min(hy.length, ig.length, cc.length || 1e9);
    if (n > 6) {
      var lab = hy.slice(-n).map(function (p) { return p[0]; }), H = hy.slice(-n).map(function (p) { return p[1]; }), G = ig.slice(-n).map(function (p) { return p[1]; }), Cc = cc.length ? cc.slice(-n).map(function (p) { return p[1]; }) : null;
      var top = Math.max.apply(null, (Cc || H).concat([cccN || hyN])), yr = niceRange(0, top, 0.04);
      var ct = Cc && cRef != null && hRef != null ? 'Since ' + refLab + ' the CCC spread has gone from ' + pc(cRef, 1) + ' to ' + pc(cccN, 1) + ' and the high-yield index from ' + pc(hRef) + ' to ' + pc(hyN)
        : 'The high-yield index pays ' + pc(hyN) + ' over Treasuries' + (cccN != null ? ' and CCC borrowers ' + pc(cccN, 1) : '');
      var chgs = [cccUp != null ? 'the CCC spread has widened by ' + Math.round(cccUp) + ' bp' : null, h0 != null ? 'the high-yield index by ' + Math.round((hyN - h0) * 100) + ' bp' : null, i0 != null ? 'investment grade by ' + Math.round((igN - i0) * 100) + ' bp' : null].filter(Boolean);
      var cWhat = (chgs.length ? 'Since ' + soTxt(false) + ' ' + chgs.join(', ').replace(/, ([^,]*)$/, ' and $1') + '.' : 'Junk-rated companies pay ' + pc(hyN) + ' over Treasuries and investment-grade ones ' + pc(igN) + '.') +
        (cR && cccN != null ? ' CCC, at ' + pc(cccN) + ', is ' + (cccN >= cR.hi * 0.92 ? 'at the top of' : 'inside') + ' its range of month-end values over three years (' + pc(cR.lo) + ' to ' + pc(cR.hi) + ')' + (cR.dayHi != null && cR.dayHi > cR.hi ? ' and touched ' + pc(cR.dayHi) + ' on ' + ldate(cR.dayHiDate) : '') + (hR ? '; the high-yield index (' + pc(hyN) + ') is ' + (hyN <= hR.hi && hyN >= hR.lo ? 'inside' : 'outside') + ' its own (' + pc(hR.lo) + ' to ' + pc(hR.hi) + ')' : '') + '.' : '');
      var early = cRef != null && c0 != null && (c0 - cRef) > (cccN - c0) && (c0 - cRef) * 100 >= 50;
      var cRead = broad ? 'Spreads at this level mean the sell-off has reached funding markets: companies that have nothing to do with AI now pay more to borrow.'
        : weak ? 'Lenders already charge the weakest borrowers much more' + (early ? ', and more of that rise came between ' + refLab + ' and ' + soTxt(false) + ' than since' : '') + '. The rest of the market for company debt still works on normal terms. If the stress climbs from CCC to the whole high-yield index, the sell-off will have become a funding problem for companies that have nothing to do with AI.'
        : 'A sell-off that stays in shares is a loss of wealth; one that reaches credit is a loss of funding, and that is when it spreads to companies that have nothing to do with AI. Spreads do not show that.';
      var ser = function (k) { var s = []; if (Cc) s.push({ name: 'CCC and below', data: Cc, color: k.c3, dot: true, end: function (x) { return x.toFixed(1) + '%'; } });
        s.push({ name: 'High yield', data: H, color: k.c1, dot: true, end: function (x) { return x.toFixed(2) + '%'; } }); s.push({ name: 'Investment grade', data: G, color: k.c2, dot: true, end: function (x) { return x.toFixed(2) + '%'; } }); return s; };
      h += fig('spcr', ct, { h: 280, q: pq(cWhat, cRead), sub: 'ICE BofA option-adjusted spreads over Treasuries, month-end values and the latest day, per cent. CCC is the weakest tier of the high-yield index. This chart does not change with the period.',
        legend: (Cc ? [['CCC and below', 'var(--c3)']] : []).concat([['High yield', 'var(--c1)'], ['Investment grade', 'var(--c2)']]),
        opt: function () { var k = tok(); return lineOpt({ x: lab.map(function (d) { return ldate(d); }), ticks: ticks(n, 5), min: 0, max: yr[1], step: yr[2], right: 58, yfmt: function (y) { return +y.toFixed(2) + '%'; }, vfmt: function (x) { return x.toFixed(2) + '%'; }, series: ser(k) }); },
        tbl: tblOf('Month', lab.map(function (d) { return ldate(d); }), ser({}).map(function (s) { return { name: s.name, data: s.data }; }), function (x) { return x.toFixed(2) + '%'; }) });
    }
  }

  // --- what has stayed out of the way, what officials say, what to watch
  var safe = spList(SP_SAFE).filter(function (a) { return fin(so(a)); }).sort(function (a, b) { return so(b) - so(a); });
  var cols = '<div class="stack"><div class="stack-s"><h4 class="ft">What has stayed out of the way since ' + soTxt() + '</h4>' + dbars(safe.map(function (a) { return { l: gName(a), v: so(a), t: chg(so(a), Math.abs(so(a)) < 10 ? 1 : 0) }; }), { lw: 220, vw: 60 }) +
    '<p class="note">Cash, short government bonds, dividend funds and the two defensive sectors, each in its own currency. ' + btn(function () { jumpTo('compare'); }, 'lk', 'Every asset side by side', 'tocmp') + '</p></div>' +
    (X ? '<div class="stack-s"><h4 class="ft">What the central banks say</h4>' + each(X.official, function (o) { return '<p class="read-b">' + esc(o[0]) + srcs(o.slice(1)) + '</p>'; }) + '</div>' : '') + '</div>';
  if (X) {
    cols += '<div class="stack-s"><h4 class="ft">Signals for the next three to six months</h4><div class="wk">' + each(X.watch, function (w) {
      var m = w.macro && M[w.macro], al = w.also && M[w.also], now = '';
      if (m && w.macro === 'ndfi_yoy') { var ya = (m.monthly || []).filter(function (p) { return p[0] === (+m.date.slice(0, 4) - 1) + m.date.slice(4, 7); })[0]; now = ' <b>Now ' + num(m.last, 0) + ' a year' + (ya ? '; ' + num(ya[1], 0) + ' a year earlier' : '') + '.</b>'; }
      else if (m) now = ' <b>Now ' + pc(m.last) + (al ? '; ' + { ccc: 'CCC' }[w.also] + ' ' + pc(al.last) : '') + '.</b>';
      return '<div><time>' + esc(w.d) + '</time><p class="ex">' + esc(w.t) + now + srcs(w.src) + '</p></div>'; }) + '</div></div>';
  }
  h += '<div class="g2">' + cols + '</div>';
  h += '<p class="note">' + (X ? esc(ANA.method) : 'The analysis file could not be loaded, so the channel map and its sources are missing.') + '</p>';
  return h;
};
