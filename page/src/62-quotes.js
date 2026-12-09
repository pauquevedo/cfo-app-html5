// Pull quotes for the charts and fixed tables of the main page. Each is written by a rule from the numbers on screen,
// so it follows the selected window and every data refresh: first what the chart says, then how to read it.
var RADJ = { us: 'US', eu: 'European', cn: 'Chinese', as: 'Asian' }, RNOUN = { us: 'the United States', eu: 'Europe', cn: 'China and Hong Kong', as: 'the rest of Asia' };
var NPER = { y: 'in the last day', w: 'in the last week', m: 'in the last month', q: 'this quarter', ytd: 'this year', all: 'in the archive' };
function qLayers(S, D, v) {
  var ly = D.layers.filter(function (l) { return fin(l.chg); }).sort(function (a, b) { return b.chg - a.chg; });
  if (ly.length < 2) return '';
  var n = ly.length, best = ly[0], worst = ly[n - 1], gap = best.chg - worst.chg, per = perTxt(S);
  var down = ly.filter(function (l) { return l.chg < -0.05; }).length, up = ly.filter(function (l) { return l.chg > 0.05; }).length, a, b;
  if (down === n) a = 'All ' + nWord(n) + ' layers fell ' + per + ', from ' + best.name.toLowerCase() + ' (' + num(best.chg, dg(best.chg)) + ') to ' + worst.name.toLowerCase() + ' (' + num(worst.chg, dg(worst.chg)) + ').';
  else if (up === n) a = 'All ' + nWord(n) + ' layers rose ' + per + ', from ' + worst.name.toLowerCase() + ' (' + num(worst.chg, dg(worst.chg)) + ') to ' + best.name.toLowerCase() + ' (' + num(best.chg, dg(best.chg)) + ').';
  else a = cap(nWord(up)) + ' of ' + nWord(n) + ' layers rose ' + per + ' and ' + nWord(down) + ' fell: ' + best.name.toLowerCase() + ' led (' + num(best.chg, dg(best.chg)) + ') and ' + worst.name.toLowerCase() + ' trailed (' + num(worst.chg, dg(worst.chg)) + ').';
  if (down === n || up === n) b = gap < Math.abs(D.basket) * 0.3
    ? 'Every layer moved the same way and by a similar amount, which is what a repricing of the whole AI trade looks like.'
    : 'The direction is shared but the size is not: ' + gap.toFixed(gap >= 100 ? 0 : 1) + ' points separate the best layer from the worst, so the layers are not being priced as one.';
  else b = 'A split like this means the layers are being priced differently: ' + best.name.toLowerCase() + ' and ' + worst.name.toLowerCase() + ' are ' + gap.toFixed(gap >= 100 ? 0 : 1) + ' points apart.';
  if (v && v.cos) { var bm = medianOf(v.cos.filter(function (c) { return c.layer === best.id; }).map(function (c) { return c.chg; }));
    if (fin(bm) && Math.abs(best.chg - bm) > Math.max(10, Math.abs(best.chg) * 0.5)) b += ' ' + best.name + ' ' + (/s$/.test(best.name) ? 'lead' : 'leads') + ' on the average because of a few stocks: the median stock in that layer ' + moved(bm) + '.'; }
  return pq(a, b);
}
function qHeat(S, D) {
  var cells = [], per = perTxt(S);
  D.matrix.forEach(function (r) { r.cells.forEach(function (c, j) { if (c.v != null) cells.push({ L: r.name.toLowerCase(), R: D.regions[j].id, v: c.v }); }); });
  if (cells.length < 4) return '';
  cells.sort(function (a, b) { return a.v - b.v; });
  var lo = cells[0], hi = cells[cells.length - 1], neg = cells.filter(function (c) { return c.v < -0.05; }).length, n = cells.length;
  var rg = D.regions.filter(function (r) { return fin(r.chg); }).sort(function (a, b) { return b.chg - a.chg; }), a, b;
  function nm(c) { return RADJ[c.R] + ' ' + c.L; }
  if (neg >= n - 1 && lo.v < 0) a = (neg === n ? 'Every one of the ' + n : neg + ' of the ' + n) + ' layer-and-region cells fell ' + per + '. ' + nm(lo) + ' lost most (' + num(lo.v, dg(lo.v)) + '); ' + nm(hi) + ' ' + (hi.v > 0.05 ? 'rose ' + num(hi.v, dg(hi.v)) : 'held up best (' + num(hi.v, dg(hi.v)) + ')') + '.';
  else if (neg <= 1) a = (neg ? n - neg + ' of the ' + n : 'Every one of the ' + n) + ' layer-and-region cells rose ' + per + '. ' + nm(hi) + ' gained most (' + num(hi.v, dg(hi.v)) + '); ' + nm(lo) + ' ' + (lo.v < -0.05 ? 'fell ' + num(lo.v, dg(lo.v)) : 'gained least (' + num(lo.v, dg(lo.v)) + ')') + '.';
  else a = neg + ' of the ' + n + ' layer-and-region cells fell ' + per + ' and ' + (n - neg) + ' did not. ' + cap(nm(lo)) + ' ' + (/s$/.test(lo.L) ? 'were' : 'was') + ' weakest (' + num(lo.v, dg(lo.v)) + ') and ' + nm(hi) + ' strongest (' + num(hi.v, dg(hi.v)) + ').';
  if (neg >= n * 0.8) b = 'A fall this broad across regions is a global repricing of AI, not a local shock' + (rg.length > 1 ? '; ' + RNOUN[rg[0].id] + ' gave up least (' + num(rg[0].chg, dg(rg[0].chg)) + ').' : '.');
  else if (neg <= n * 0.2) b = 'A rise this broad says the buying is global' + (rg.length > 1 ? '; ' + RNOUN[rg[0].id] + ' leads (' + num(rg[0].chg, dg(rg[0].chg)) + ').' : '.');
  else b = rg.length > 1 ? 'The regions are not moving as one: ' + RNOUN[rg[0].id] + ' (' + num(rg[0].chg, dg(rg[0].chg)) + ') and ' + RNOUN[rg[rg.length - 1].id] + ' (' + num(rg[rg.length - 1].chg, dg(rg[rg.length - 1].chg)) + ') are trading on different stories.' : '';
  return pq(a, b);
}
var SUB_DOWN = { dc: 'Data-centre operators and neoclouds rely most on borrowed money, which makes them the part of the chain most sensitive to funding costs.',
  net: 'Network and server makers sell into the build-out, so their shares are sensitive to any sign that orders will slow.',
  eqp: 'Chip-equipment makers live off chip makers’ capital spending, so their shares are sensitive to any sign of smaller orders.',
  fab: 'Foundries carry the heaviest fixed costs in the chain, so their profits are the most sensitive to volumes.',
  des: 'Chip designers hold the largest gains of the cycle, which leaves them the most to give back.',
  hyp: 'The hyperscalers are the spenders: their shares are where doubts about the spending show first.',
  app: 'Applications are where AI has to earn its revenue, so their shares are sensitive to doubts about monetisation.',
  pow: 'Power and cooling suppliers depend on how many data centres get built.',
  mat: 'Raw materials follow the physical build-out and the wider economy.' };
var SUB_UP = { dc: 'Operators and neoclouds are the most indebted part of the chain, so they gain most when funding worries ease.',
  net: 'Network and server makers are among the first to book orders when the build-out speeds up.',
  eqp: 'Equipment makers benefit when chip makers add capacity.',
  fab: 'Foundries benefit when volumes are being committed.',
  des: 'Chip designers sell the scarce part of the chain.',
  hyp: 'A rise in the hyperscalers means their spending is not being punished.',
  app: 'Applications are where AI revenue has to show up.',
  pow: 'Power and cooling are a bottleneck of the build-out.',
  mat: 'Raw materials follow the physical build-out and the wider economy.' };
function qSubs(S, v, D) {
  var names = {}; D.subs.forEach(function (s) { names[s.name] = 1; });
  var ss = v.subs.filter(function (s) { return names[s.name] && fin(s.chg); }).slice().sort(function (a, b) { return b.chg - a.chg; });
  if (ss.length < 3) return '';
  var best = ss[0], worst = ss[ss.length - 1], per = perTxt(S), allDown = best.chg < -0.05, allUp = worst.chg > 0.05, a;
  if (allDown) a = 'Every sub-layer fell ' + per + '. ' + worst.name + ' lost most (' + num(worst.chg, dg(worst.chg)) + ') and ' + best.name.toLowerCase() + ' least (' + num(best.chg, dg(best.chg)) + ').';
  else if (allUp) a = 'Every sub-layer rose ' + per + '. ' + best.name + ' gained most (' + num(best.chg, dg(best.chg)) + ') and ' + worst.name.toLowerCase() + ' least (' + num(worst.chg, dg(worst.chg)) + ').';
  else a = best.name + ' ' + moved(best.chg) + ' ' + per + ' while ' + worst.name.toLowerCase() + ' ' + moved(worst.chg) + '.';
  return pq(a, D.basket < 0 ? SUB_DOWN[worst.k] : SUB_UP[best.k]);
}
function qMovers(S, v, D) {
  if (D.up.length < 5 || D.down.length < 5) return '';
  var m = function (l) { return l.reduce(function (a, c) { return a + c.chg; }, 0) / l.length; }, u = m(D.up), d = m(D.down), per = perTxt(S), a, b;
  function conc(list) { var k = {}, top = null; list.forEach(function (c) { k[c.layer] = (k[c.layer] || 0) + 1; }); Object.keys(k).forEach(function (L) { if (!top || k[L] > k[top]) top = L; }); return k[top] >= 3 ? [k[top], v.LN[top].toLowerCase()] : null; }
  if (u < -0.05) a = 'No stock escaped ' + per + ': even the five best performers lost ' + Math.abs(u).toFixed(dg(u)) + '% on average, and the five worst lost ' + Math.abs(d).toFixed(dg(d)) + '%.';
  else if (d > 0.05) a = 'Every stock rose ' + per + ': the five weakest still gained ' + d.toFixed(dg(d)) + '% on average and the five strongest ' + u.toFixed(dg(u)) + '%.';
  else a = 'The five biggest falls average ' + num(d, dg(d)) + ' and the five biggest rises ' + num(u, dg(u)) + ' ' + per + '.';
  var cd = conc(D.down), cu = conc(D.up);
  if (cd && D.basket < 0) a += ' ' + (cd[0] === 5 ? 'All five' : cap(nWord(cd[0])) + ' of the five') + ' biggest falls are ' + cd[1] + ' stocks.';
  else if (cu && D.basket >= 0) a += ' ' + (cu[0] === 5 ? 'All five' : cap(nWord(cu[0])) + ' of the five') + ' biggest rises are ' + cu[1] + ' stocks.';
  var all = v.cos.filter(function (c) { return fin(c.chg); }), nDown = all.filter(function (c) { return c.chg < 0; }).length, shareDown = all.length ? nDown / all.length : 0;
  b = nDown + ' of the ' + all.length + ' stocks fell ' + per + '. ' + (shareDown >= 0.8 ? 'A fall this broad is selling of the whole group, not of single names.' : shareDown <= 0.2 ? 'A rise this broad is buying of the whole group, not of single names.' : 'The group is split, so the moves at the extremes are about single companies.');
  return pq(a, b);
}
function qTemp(S) {
  var i0 = tStart(S), L = TEMP.n - 1, b0 = tBase(S), t = TEMP.idx[L], d = t - TEMP.idx[b0], hot = 0, i;
  for (i = i0; i <= L; i++) if (TEMP.idx[i] >= 60) hot++;
  var share = Math.round(hot / (L - i0 + 1) * 100);
  var a = 'The index reads ' + Math.round(t) + ', ' + zoneOf(t).name.toLowerCase() + ', ' + (Math.abs(d) < 0.5 ? 'about where it started the window' : Math.abs(d).toFixed(1) + ' points ' + (d > 0 ? 'above' : 'below') + ' where it started the window') + (L - i0 > 15 ? '; it spent ' + share + '% of that time at 60 or higher.' : '.');
  return pq(a, 'A high reading says how exposed the market is to a shock, not when the shock comes.', { tag: tag('sample', 'Written from the sample series above') });
}
function qBlocks(S) {
  var L = TEMP.n - 1, b0 = tBase(S), vals = TB.map(function (b, q) { var x = TEMP.blocks[q][L]; return { n: b[0], x: x, d: x - TEMP.blocks[q][b0] }; });
  var hi = vals.slice().sort(function (a, b) { return b.x - a.x; })[0], lo = vals.slice().sort(function (a, b) { return a.x - b.x; })[0], mv = vals.slice().sort(function (a, b) { return Math.abs(b.d) - Math.abs(a.d); })[0];
  var a = hi.n + ' is the hottest block at ' + Math.round(hi.x) + ' and ' + lo.n.toLowerCase() + ' the coolest at ' + Math.round(lo.x) + '.' + (Math.abs(mv.d) >= 1 ? ' ' + mv.n + ' moved most over the window (' + sgn(mv.d, 1, ' points') + ').' : '');
  var b = hi.x - lo.x > 25 ? 'A wide gap between blocks means the heat is not general: it comes from ' + hi.n.toLowerCase() + ', not from the whole market.' : 'The blocks sit close together, so the reading is broad and not driven by one measure.';
  return pq(a, b, { tag: tag('sample', 'Written from the sample series above') });
}
function qNews(S, pool) {
  var top = pool.slice(0, 20); if (top.length < 5) return '';
  var finN = top.filter(function (p) { return p.i.fin; }).length, k = {}, lead = null;
  top.forEach(function (p) { k[p.i.layer] = (k[p.i.layer] || 0) + 1; });
  Object.keys(k).forEach(function (L) { if (!lead || k[L] > k[lead]) lead = L; });
  var a = cap(nWord(finN)) + ' of the ' + top.length + ' highest-ranked stories ' + NPER[S.win] + ' are about financing or earnings; ' + lead.toLowerCase() + ' has the most coverage (' + k[lead] + ').';
  var b = finN >= top.length * 0.5 ? 'When money stories crowd the top of the list, the market is asking who pays for the build-out, not who builds it.' : 'Most of the flow is about products and capacity; financing is not the dominant story in this window.';
  return pq(a, b);
}
function fedMove() { var M = LIVE.macro, s = M.fed_upper ? lastMove(M.fed_upper) : '', m = /^(Raised|Cut) (\d+) bp, (.+)$/.exec(s); return m ? { up: m[1] === 'Raised', bp: +m[2], when: m[3].replace(/^1 /, '') } : null; }
function qMacro() {
  var M = LIVE.macro; if (!M.fed_upper || !M.y10 || !M.pce || !M.unrate) return '';
  var mv = fedMove(), rng = M.fed_lower.last.toFixed(2) + '–' + M.fed_upper.last.toFixed(2) + '%', p = M.pce.last, u = M.unrate.last, a, b;
  a = 'The Fed target is ' + rng + (mv ? ' after a ' + mv.bp + ' bp ' + (mv.up ? 'rise' : 'cut') + ' in ' + mv.when : '') + '; the 10-year Treasury yields ' + M.y10.last.toFixed(2) + '%, core inflation runs at ' + p.toFixed(1) + '% and unemployment is ' + u.toFixed(1) + '%.';
  if (mv && mv.up && p > 2.5) b = 'Policy is tightening with inflation still above target: money is getting dearer for every borrower in the AI chain, and cash yields rise with it.';
  else if (mv && !mv.up && p > 2.5) b = 'The Fed is easing with inflation still above target, which leaves long yields, not the Fed, in charge of the cost of AI debt.';
  else if (mv && !mv.up) b = 'Policy is easing with inflation near target: the macro backdrop is not what stands in the way of the AI trade.';
  else b = 'Policy is on hold; the next move in long yields will come from inflation and from the supply of bonds.';
  return pq(a, b);
}
function qRates(mid, y10) {
  var gap = Math.round((y10 - mid) * 100);
  return pq('The 10-year yield sits ' + Math.abs(gap) + ' bp ' + (gap >= 0 ? 'above' : 'below') + ' the Fed’s midpoint.', gap >= 0
    ? 'Long borrowing costs are set by the bond market, not by the Fed, and they are what a twenty-year data-centre bond pays.'
    : 'The bond market expects the Fed to cut: long money is cheaper than overnight money, which flatters long-dated AI debt for now.');
}
function qCurve(sp) {
  return pq('Ten-year money costs ' + Math.abs(sp) + ' bp ' + (sp > 0 ? 'more' : 'less') + ' than two-year money.', sp > 0
    ? 'A positive slope makes long debt dearer than short debt, which raises the hurdle for long-dated projects such as data centres.'
    : 'An inverted curve is the bond market betting on lower rates ahead, usually because it expects weaker growth.');
}
function qJobs(u, p, un) {
  var n = Math.min(12, un.length - 1), du = u - un[un.length - 1 - n][1];
  return pq('Unemployment is ' + (Math.abs(du) < 0.05 ? 'unchanged' : (du > 0 ? 'up ' : 'down ') + Math.abs(du).toFixed(1) + ' points') + ' over twelve months, at ' + u.toFixed(1) + '%; core inflation is ' + (p - 2).toFixed(1) + ' points above the 2% target.',
    p > 2.5 ? 'Inflation this far above target leaves the Fed little room to cut if growth weakens, which removes a cushion the AI trade had in earlier wobbles.' : 'With inflation close to target the Fed has room to respond if growth weakens.');
}
