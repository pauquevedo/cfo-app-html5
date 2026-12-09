// Re-entry lights (latest.json: reentry), market internals (internals) and the dollar effect (fx).
// Five rule-based lights read once a week on the weekly close; the pipeline locks each week when its inputs are in.
var LIGHT = {
  broad: { name: 'Broad market discount', short: 'Broad discount', asset: 'Core global equity', tracks: 'World and US shares against their 52-week highs; rotation to the average stock; earnings yield against the 10-year' },
  credit: { name: 'Credit contagion', short: 'Credit', asset: 'Credit-sensitive equity', tracks: 'US high-yield and CCC spreads against their 90-day peaks' },
  rates: { name: 'Rates and bond volatility', short: 'Rates', asset: 'Medium-duration bonds and long-duration growth stocks', tracks: '10-year Treasury yield, its real yield and the MOVE index' },
  turn: { name: 'Capitulation and technical turn in AI', short: 'AI turn', asset: 'AI and semiconductor stocks, tactical', tracks: 'AI stocks above their 50-session average; AI against consumer staples; VIX against three-month VIX' },
  cash: { name: 'Real cash drag and low-correlation funds', short: 'Cash drag', asset: 'Part of euro cash into low-correlation, income and defensive funds', tracks: 'Euro overnight rate after inflation; six funds that move little with AI' }
};
var PEND = { world_eur: 'MSCI World in euros', spy: 'S&P 500', rsp: 'equal-weight S&P 500', xlp: 'consumer staples', hy: 'high-yield spread', ccc: 'CCC spread', y10: '10-year yield', move: 'MOVE',
  vix: 'VIX', vix3m: 'three-month VIX', estr: 'euro overnight rate', xeon: 'euro cash fund' };
function reData() { return LIVE && LIVE.reentry && LIVE.reentry.signals && LIVE.reentry.signals.length ? LIVE.reentry : null; }
function insData() { return LIVE && LIVE.internals && LIVE.internals.breadth && LIVE.internals.breadth.all ? LIVE.internals : null; }
function fxData() { return LIVE && LIVE.fx && LIVE.fx.eurusd ? LIVE.fx : null; }
function yn(x) { return x == null ? '–' : x ? 'Yes' : 'No'; }
function f1(x) { return x == null ? '–' : (x < 0 ? '−' : '') + fx(x, 1); }
function isAre(n) { return n === 1 ? 'is' : 'are'; }
function fromHigh(dd) { return dd == null ? '–' : Math.abs(dd) < 0.05 ? 'at its 52-week high' : num(dd, 1) + ' from its 52-week high'; }
function weeksTxt(s, RE) { return !s.weeks ? '' : s.weeks >= RE.span ? 'for at least ' + s.weeks + ' weeks' : s.weeks > 1 ? 'for ' + s.weeks + ' weeks' : 'new this week'; }
function fundName(id) { var a = asset(id); return a ? esc(a.name) : id; }
function pendName(k) { return k === 'stocks' ? 'the AI stocks' : k.indexOf('fund:') === 0 ? 'the ' + fundName(k.slice(5)) + ' fund' : (PEND[k] || k); }
// A list in words; items that carry a comma of their own are set apart with semicolons.
function andList(a) { var sep = a.some(function (x) { return x.indexOf(',') >= 0; }) ? '; ' : ', '; return a.length < 2 ? a.join('') : a.slice(0, -1).join(sep) + (sep === '; ' ? '; and ' : ' and ') + a[a.length - 1]; }

// What each light reads this week, why it shows its colour, and what would turn it green. Written by a rule from the figures.
function lightText(s, RE) {
  var r = s.r || {}, L = s.legs || {}, st = s.status, reading = '', why = '', trig = '', key = '';
  if (s.id === 'broad') {
    key = 'MSCI World € ' + (r.dd_world == null ? '–' : num(r.dd_world, 1)) + ' from high';
    reading = 'MSCI World in euros ' + fromHigh(r.dd_world) + (r.hi_world && Math.abs(r.dd_world) >= 0.05 ? ' of ' + ldate(r.hi_world, false) : '') + '; S&P 500 ' + fromHigh(r.dd_spx).replace(' its 52-week high', ' its high') + '.' +
      (r.edge != null ? ' Equal-weight S&P 500 ' + (r.edge >= 0 ? 'ahead of' : 'behind') + ' the index by ' + Math.abs(r.edge).toFixed(1) + ' points in 21 sessions, ' + ((r.edge >= 0) === !!r.rsp_above50 ? 'and ' : 'but ') + (r.rsp_above50 ? 'above' : 'below') + ' its 50-session average against it.' : '') +
      (r.erp != null ? ' Earnings yield ' + pc(r.ey) + ' (trailing P/E ' + r.pe.toFixed(1) + ') minus the 10-year yield: ' + sgn(r.erp, 2, ' pt') + '.' : '');
    why = st === 'green' ? (L.discount ? 'The world index is 10% or more below its high.' : 'The earnings-yield premium on reported earnings is back at its 10-year median.')
      : st === 'amber' ? (L.pullback ? 'The world index is between 5% and 10% below its high.' : 'The world index is close to its high, but money is rotating from the largest stocks to the average one.')
      : st === 'red' ? 'The world index is close to its high and there is no rotation to the average stock.' : 'A price series is missing this week.';
    trig = 'MSCI World in euros 10% or more below its 52-week high (now ' + (r.dd_world == null ? '–' : num(r.dd_world, 1)) + '), or the earnings-yield premium on reported earnings at or above its 10-year median' +
      (r.erp_median == null || r.erp_ref_now == null ? ' (no premium reference dated within the 100 days up to that Friday was in place when this week was read, so this leg does not count).'
        : ': ' + sgn(r.erp_ref_now, 2, ' pt') + ' in ' + ldate(r.erp_ref_date.slice(0, 7)) + ' against a median of ' + sgn(r.erp_median, 2, ' pt') + '.');
  } else if (s.id === 'credit') {
    key = 'High yield ' + (r.hy == null ? '–' : pc(r.hy)) + '; CCC ' + (r.ccc_gap == null ? '–' : r.ccc_gap + ' bp') + ' off peak';
    reading = r.hy == null ? 'Credit spreads are not in the data file this week.' : 'High-yield spread ' + pc(r.hy) + ', against a 90-day peak of ' + pc(r.hy_peak) + ' on ' + ldate(r.hy_peak_date, false) + '. CCC spread ' + pc(r.ccc) + ', ' + r.ccc_gap + ' bp under its peak of ' + pc(r.ccc_peak) +
      ' (' + r.ccc_gap_prev + ' bp under it a week earlier).';
    why = st === 'green' ? (L.contained ? 'Stress stayed with the weakest borrowers and is receding: two weekly closes with high yield under 4.5% and CCC 100 bp or more off its peak.' : 'A panic peak above 6% is compressing.')
      : st === 'red' ? 'The high-yield spread is at 5% or more: stress is spreading beyond the weakest borrowers.'
      : st === 'amber' ? (r.hy >= 4.5 ? 'High yield is between 4.5% and 5%: wider, not yet stressed.'
        : r.hy_prev != null && r.hy_prev >= 4.5 ? 'High yield is back under 4.5% this week (' + pc(r.hy_prev) + ' a week earlier); the rule asks for two weekly closes in a row.'
        : r.ccc_gap >= 100 ? 'The weakest tier is ' + r.ccc_gap + ' bp off its peak this week, but was only ' + r.ccc_gap_prev + ' bp off it a week earlier; the rule asks for 100 bp at two weekly closes in a row.'
        : 'High yield is calm, but the weakest tier is only ' + r.ccc_gap + ' bp off its peak; the rule asks for 100 bp at two weekly closes in a row.') : 'A credit series is missing this week.';
    trig = 'Contained: high yield under 4.5% and CCC 100 bp or more below its 90-day peak at two weekly closes in a row. Or capitulation: a high-yield peak of 6% or more, then 50 bp or more below it at two closes.';
  } else if (s.id === 'rates') {
    key = '10-year ' + (r.y10 == null ? '–' : pc(r.y10)) + '; MOVE ' + f1(r.move);
    reading = r.y10 == null ? 'The 10-year yield is not in the data file this week.' : '10-year Treasury ' + pc(r.y10) + ', ' + r.gap + ' bp under its 90-day high of ' + pc(r.peak) + ' (' + ldate(r.peak_date, false) + '). Weekly highs, oldest first: ' +
      r.highs.map(function (x) { return x == null ? '–' : x.toFixed(2); }).join(', ') + '.' + (r.move != null ? ' Bond volatility (MOVE) ' + r.move.toFixed(1) + ' against a 20-session average of ' + f1(r.move_sma20) + '.' : ' No bond-volatility reading.') +
      (r.real10 != null ? ' Real 10-year yield ' + pc(r.real10) + '.' : '');
    var miss = [];
    var hh = r.highs || [];
    if (L.lower_highs === false) miss.push(hh[2] != null && hh[1] != null && !(hh[2] < hh[1]) ? 'the latest weekly high was not below the one before' : 'last week’s high was not below the one before it');
    if (L.below_peak === false) miss.push('the yield is within 15 bp of its 90-day high');
    if (L.calm === false) miss.push('bond volatility is above its 20-session average'); if (L.calm == null) miss.push('there is no bond-volatility reading');
    why = st === 'red' ? (L.new_high ? 'The 10-year yield set a new 90-day high this week.' : 'Bond volatility is above 120 and above its average.')
      : st === 'green' ? 'Yields have made two lower weekly highs in a row and bond volatility is below its average.'
      : st === 'amber' ? 'No new high in yields, but ' + (miss.join(' and ') || 'the turn is not confirmed') + '.' : 'The yield series is missing this week.';
    trig = 'Two lower weekly highs in a row, the yield 15 bp or more under its 90-day high, and MOVE below its 20-session average.';
  } else if (s.id === 'turn') {
    key = f1(r.b50) + '% above 50-session average';
    reading = r.b50 == null ? 'Breadth is not in the data file this week.' : r.above + ' of ' + r.n + ' AI stocks (' + r.b50.toFixed(1) + '%) above their 50-session average. AI basket against consumer staples: ' + num(r.vs20, 1) + ' against its 20-session average and ' +
      num(r.vs50, 1) + ' against its 50-session average' + (r.low60 ? '; it set a 60-session low this week' : '') + '.' +
      (r.term != null ? ' VIX over three-month VIX ' + r.term.toFixed(2) + (r.spike ? '; it reached ' + r.term_max.toFixed(2) + ' on ' + ldate(r.term_max_date, false) + '.' : '; no close above 1.00 in 20 sessions.') : '');
    why = st === 'green' ? 'More than 40% of the basket is back above its average and the basket is gaining on defensive stocks.'
      : st === 'red' ? 'New lows against defensive stocks, thin breadth and no panic spike: the fall has not washed out.'
      : st === 'amber' ? (L.thin && L.spike ? 'Breadth is thin, but a panic spike has already happened' + (L.new_low ? '; the ratio still set a new low this week.' : ' and the ratio set no new low this week.')
        : L.breadth ? 'Breadth has recovered, but the basket is not yet above both of its averages against defensive stocks.' : 'Neither a confirmed turn nor a fresh breakdown.') : 'A volatility or price series is missing this week.';
    trig = 'More than 40% of the ' + (r.n || 84) + ' stocks above their 50-session average (now ' + f1(r.b50) + '%) and the AI-to-staples ratio above its 20- and 50-session averages.';
  } else {
    var ok = (RE.sleeves || []).filter(function (x) { return x.ok; });
    key = 'Euro cash after inflation ' + (r.real == null ? '–' : sgn(r.real, 1, ' pt'));
    reading = r.real == null ? 'The euro overnight rate or the inflation rate is missing this week.' : 'Euro overnight rate (€STR) ' + r.estr.toFixed(3) + '% minus euro-area inflation ' + pc(r.hicp) + ' (' + ldate(r.hicp_month) + ') = ' + sgn(r.real, 2, ' pt') + '. ' +
      (r.n == null ? '' : r.n + ' of ' + r.of + ' low-correlation funds qualify' + (ok.length ? ': ' + andList(ok.map(function (x) { return fundName(x.id); })) : '') + '.');
    why = st === 'green' ? 'Cash loses more than a point a year to inflation while ' + nWord(r.n) + ' funds with little link to AI are rising and ahead of cash.'
      : st === 'red' ? 'No low-correlation fund is both rising and ahead of cash.'
      : st === 'amber' ? (L.drag ? 'Cash loses ' + Math.abs(r.real).toFixed(1) + ' points a year to inflation, but only one fund qualifies; the rule asks for two.'
        : r.real < -0.35 ? 'Cash loses about ' + Math.abs(r.real).toFixed(1) + ' points a year to inflation, less than the 1.0 the rule asks for.'
        : r.real <= 0.35 ? 'Cash roughly keeps its purchasing power (' + sgn(r.real, 1, ' pt') + ' after inflation).' : 'Cash earns ' + r.real.toFixed(1) + ' points more than inflation.') : 'The real cash rate is missing this week.';
    trig = 'Real euro cash rate below −1.0 pt and at least two funds that moved little with AI (correlation under 0.45), trade above their 50-session average and beat the money-market fund over 21 sessions.';
  }
  return { reading: reading, why: why, trig: trig, key: key };
}
function countsTxt(RE) {
  var c = RE.counts, n = c.green + c.amber + c.red + (c.none || 0);
  function part(k, col) { return k === 0 ? 'none is ' + col : nWord(k) + ' ' + isAre(k) + ' ' + col; }
  if (c.green === n && n > 1) return 'All ' + nWord(n) + ' lights are green';
  var lead = c.green === 0 ? 'No light is green' : c.green === 1 ? 'One light is green' : cap(nWord(c.green)) + ' lights are green';
  return lead + ', ' + part(c.amber, 'amber') + ' and ' + part(c.red, 'red') + (c.none ? '; ' + nWord(c.none) + ' ' + (c.none === 1 ? 'has' : 'have') + ' no reading' : '');
}
function countsShort(RE) { var c = RE.counts, w = function (n) { return n ? nWord(n) : 'none'; }; return w(c.green) + ' green, ' + w(c.amber) + ' amber, ' + w(c.red) + ' red' + (c.none ? ', ' + nWord(c.none) + ' without a reading' : ''); }
function dragTxt(RE) {
  var k = RE.cash || {};
  if (k.real == null) return '';
  return k.real < -0.35 ? 'Euro cash earns ' + k.estr.toFixed(1) + '% while euro-area prices rise ' + k.hicp.toFixed(1) + '%: holding it costs about ' + Math.abs(k.real).toFixed(1) + ' points of purchasing power a year.'
    : 'Euro cash earns ' + k.estr.toFixed(1) + '% against inflation of ' + k.hicp.toFixed(1) + '%: it roughly keeps its purchasing power.';
}
function pendTxt(RE) { var k = RE.pending || []; return k.length <= 4 ? andList(k.map(pendName)) : k.length + ' of the inputs'; }
// A week is provisional until each input has its closing value of that week. Before Tuesday a holiday Friday cannot be told
// from late data, so the sentence makes no claim about Friday.
function finalTxt(RE) {
  if (RE.final) return RE.pending && RE.pending.length ? 'Locked without ' + pendTxt(RE) + ', which never arrived for that week.' : '';
  return 'This reading is provisional: the week’s closing values of ' + pendTxt(RE) + ' are not confirmed yet. Credit spreads and yields arrive a business day late, so a week is final from Tuesday.';
}
function shortTxt(RE) {
  var k = Object.keys(RE.short || {}); if (!k.length) return '';
  return 'Friday was a market holiday for ' + (k.length <= 3 ? andList(k.map(pendName)) : k.length + ' of the inputs') + ': ' + (k.length === 1 ? 'it was read at its' : 'they were read at their') + ' last session of the week.';
}
function rebuiltTxt(RE) { return RE.rebuilt_on ? 'from the data of ' + ldate(RE.rebuilt_on) + ', when the lights were introduced' : 'afterwards, when the lights were introduced'; }

// ---------- the five lights in the title band ----------
function heroLights() {
  var RE = reData();
  var h = '<div class="lights"><div class="lights-h"><span>The five lights</span><span>Week to ' + ldate(RE.week_ending, false) + (RE.final ? ', final' : ', provisional') + '</span></div><ol>';
  h += each(RE.signals, function (s) { return '<li data-status="' + (s.status || 'none') + '"><b>' + LIGHT[s.id].short + '</b><span>' + lightText(s, RE).key + '</span>' + light(s.status) + '</li>'; });
  return h + '</ol></div>';
}

// ---------- the Re-entry tab ----------
function histStrip(RE) {
  var H = RE.history, n = H.length, CL = { g: 'green', a: 'amber', r: 'red', '': 'none' }, ids = ['broad', 'credit', 'rates', 'turn', 'cash'];
  var h = '<div class="hist" style="--n:' + n + '" role="img" aria-label="Status of each light at each weekly close, ' + n + ' weeks">';
  ids.forEach(function (id, j) {
    h += '<div class="hrow"><span class="hlab">' + LIGHT[id].short + '</span><div class="hcs">' + each(H, function (w) {
      var st = CL[w[3 + j] || ''];
      return '<i class="hc hc-' + st + (w[2] ? ' hc-rb' : '') + (w[1] ? '' : ' hc-pv') + '" title="Week to ' + ldate(w[0]) + ': ' + (st === 'none' ? 'no reading' : st) + (w[2] ? ', rebuilt' : w[1] ? '' : ', provisional') + '"></i>'; }) + '</div></div>';
  });
  var marks = '', lastM = '';
  H.forEach(function (w, i) { var m = w[0].slice(0, 7); if (m !== lastM && +w[0].slice(8, 10) <= 7) { marks += '<span style="left:' + ((i + 0.5) / n * 100).toFixed(2) + '%">' + MONS[+w[0].slice(5, 7) - 1] + '</span>'; } lastM = m; });
  return h + '<div class="hrow hx"><span class="hlab"></span><div class="hxs">' + marks + '</div></div></div>';
}
function histTitle(RE) {
  var H = RE.history, n = H.length, lastRed = -1, i, j, best = null;
  for (i = 0; i < n; i++) for (j = 3; j < 8; j++) if (H[i][j] === 'r') lastRed = i;
  var a = lastRed === n - 1 ? cap(nWord(RE.counts.red)) + ' light' + (RE.counts.red === 1 ? ' is' : 's are') + ' red this week' : lastRed < 0 ? 'No light has been red in the ' + n + ' weeks on file' : 'No light has been red since the week to ' + ldate(H[lastRed][0], false);
  RE.signals.forEach(function (s) { if (s.status === 'green' && (!best || s.weeks > best.weeks)) best = s; });
  return a + (best ? '; ' + LIGHT[best.id].short.toLowerCase() + ' has been green ' + (weeksTxt(best, RE) === 'new this week' ? 'since this week' : weeksTxt(best, RE)) : '; none is green');
}
function reReadings(RE) { return table(['Reading', ['Value', 'r'], 'Note'], reRows(RE), { min: 560 }); }
function reRows(RE) {
  var rows = [], yh = tag('live', 'Live: Yahoo Finance'), fr = tag('live', 'Live: FRED');
  function grp(id, src) { rows.push({ grp: LIGHT[id].name + ' ' + src }); }
  function row(l, v, note) { rows.push([l, '<b>' + v + '</b>', '<span class="mute">' + (note || '') + '</span>']); }
  var S = {}; RE.signals.forEach(function (s) { S[s.id] = s.r || {}; });
  var b = S.broad, c = S.credit, r = S.rates, t = S.turn, k = S.cash;
  grp('broad', yh);
  row('MSCI World in euros, against its 52-week high', b.dd_world == null ? '–' : num(b.dd_world, 2), b.hi_world ? 'High on ' + ldate(b.hi_world) : '');
  row('S&P 500, against its 52-week high', b.dd_spx == null ? '–' : num(b.dd_spx, 2), b.hi_spx ? 'High on ' + ldate(b.hi_spx) : '');
  row('Equal-weight S&P 500, 21 sessions', b.rsp30 == null ? '–' : num(b.rsp30, 2), 'The average stock');
  row('S&P 500, 21 sessions', b.spy30 == null ? '–' : num(b.spy30, 2), 'Weighted by size');
  row('Equal-weight against the index: above its 50-session average', yn(b.rsp_above50), 'Rotation needs this and a lead over 21 sessions');
  row('S&P 500 trailing P/E at the weekly close', b.pe == null ? '–' : b.pe.toFixed(1), 'Past earnings, not forecasts');
  row('Earnings yield minus the 10-year Treasury yield', b.erp == null ? '–' : sgn(b.erp, 2, ' pt'), b.ey == null ? '' : pc(b.ey) + ' minus ' + (r.y10 == null ? '–' : pc(r.y10)));
  row('The same premium on reported earnings, monthly', b.erp_ref_now == null ? '–' : sgn(b.erp_ref_now, 2, ' pt'), b.erp_ref_now == null ? 'No reference dated within the 100 days up to that Friday when this week was read' : ldate(b.erp_ref_date.slice(0, 7)) + '; 10-year median ' + sgn(b.erp_median, 2, ' pt') + ', dated research');
  grp('credit', fr);
  row('US high-yield spread, weekly close', c.hy == null ? '–' : pc(c.hy), c.hy_prev == null ? '' : pc(c.hy_prev) + ' a week earlier');
  row('High-yield 90-day peak', c.hy_peak == null ? '–' : pc(c.hy_peak), c.hy_peak_date ? ldate(c.hy_peak_date) + '; now ' + c.hy_gap + ' bp below it' : '');
  row('CCC spread, weekly close', c.ccc == null ? '–' : pc(c.ccc), c.ccc_prev == null ? '' : pc(c.ccc_prev) + ' a week earlier');
  row('CCC 90-day peak', c.ccc_peak == null ? '–' : pc(c.ccc_peak), c.ccc_peak_date ? ldate(c.ccc_peak_date) : '');
  row('CCC below its peak', c.ccc_gap == null ? '–' : c.ccc_gap + ' bp', c.ccc_gap_prev == null ? '' : c.ccc_gap_prev + ' bp a week earlier; the rule asks for 100 bp at both closes');
  grp('rates', fr + ' ' + yh);
  row('10-year Treasury yield, weekly close', r.y10 == null ? '–' : pc(r.y10), '');
  row('10-year 90-day high', r.peak == null ? '–' : pc(r.peak), r.peak_date ? ldate(r.peak_date) + '; now ' + r.gap + ' bp below it' : '');
  row('Weekly highs of the last three weeks', (r.highs || []).map(function (x) { return x == null ? '–' : x.toFixed(2); }).join(' · '), 'Oldest first; green needs each one below the one before');
  row('New 90-day high set this week', yn(r.new_high), '');
  row('MOVE index, weekly close', r.move == null ? '–' : r.move.toFixed(1), r.move_sma20 == null ? '' : '20-session average ' + r.move_sma20.toFixed(1));
  row('10-year yield after inflation (TIPS)', r.real10 == null ? '–' : pc(r.real10), 'Context; no rule uses it');
  grp('turn', yh);
  row('AI stocks above their 50-session average', t.b50 == null ? '–' : t.b50.toFixed(1) + '%', t.above == null ? '' : t.above + ' of ' + t.n + '; red below 25%, green above 40%');
  row('AI basket over consumer staples, against its 20-session average', t.vs20 == null ? '–' : num(t.vs20, 2), 'On US sessions');
  row('The same ratio against its 50-session average', t.vs50 == null ? '–' : num(t.vs50, 2), '');
  row('Ratio set a 60-session low this week', yn(t.low60), '');
  row('VIX over three-month VIX, weekly close', t.term == null ? '–' : t.term.toFixed(2), t.term_max == null ? '' : '20-session high ' + t.term_max.toFixed(2) + ' on ' + ldate(t.term_max_date));
  grp('cash', fr + ' ' + yh);
  row('Euro overnight rate (€STR)', k.estr == null ? '–' : k.estr.toFixed(3) + '%', '');
  row('Euro-area inflation (HICP), year on year', k.hicp == null ? '–' : pc(k.hicp), k.hicp_month ? ldate(k.hicp_month) + ', the latest month FRED carries' : '');
  row('Overnight rate after inflation', k.real == null ? '–' : sgn(k.real, 2, ' pt'), 'The rule asks for less than −1.0 pt');
  row('Low-correlation funds that qualify', k.n == null ? '–' : k.n + ' of ' + k.of, 'The rule asks for two');
  return rows;
}
function reSleeves(RE) {
  return table(['Fund', 'Qualifies', ['Moves with AI, 52 weeks', 'r'], ['Above its 50-session average', 'r'], ['21 sessions', 'r'], ['Against euro cash', 'r']], (RE.sleeves || []).map(function (x) {
    var a = asset(x.id);
    return ['<span class="hi">' + fundName(x.id) + '</span>' + (a ? ' <small class="mute" style="display:inline">' + cur(a) + '</small>' : ''), x.ok ? chip('Yes', 'cool') : chip('No', 'mute'),
      x.c52 == null ? '–' : cf(x.c52), yn(x.above50), x.r30 == null ? '–' : chg(x.r30, 2), x.edge == null ? '–' : chg(x.edge, 2, ' pt')];
  }), { min: 640 }) + '<p class="note">A fund qualifies when its weekly returns have moved little with the AI basket over 52 weeks (correlation under 0.45), it trades above its 50-session average, and it has returned more than the euro money-market fund over 21 sessions (' +
    ((RE.sleeves || [])[0] && (RE.sleeves[0].cash30 != null) ? num(RE.sleeves[0].cash30, 2) : '–') + '). Each fund in its own currency, distributions included. ' + tag('live', 'Live: Yahoo Finance') + '</p>';
}
function reRules(RE) {
  var R = [
    ['Broad market discount', 'MSCI World in euros 10% or more below its 52-week high, or the earnings-yield premium on reported earnings at or above its own 10-year median (Shiller’s monthly data; only when that reference is dated within the 100 days up to the week’s Friday, and never in a rebuilt week)', '5% to 10% below the high, or rotation: the equal-weight S&P 500 above its 50-session average against the index and ahead of it over 21 sessions', 'Neither'],
    ['Credit contagion', 'Contained: high yield under 4.5% and CCC 100 bp or more under its 90-day peak at the last two weekly closes. Or capitulation: a 90-day high-yield peak of 6% or more, and the spread 50 bp or more under it at both closes', 'The rest', 'High yield at 5% or more, unless the capitulation case holds'],
    ['Rates and bond volatility', 'Each of the last two weekly highs of the 10-year yield below the one before, the yield 15 bp or more under its 90-day high, and MOVE below its 20-session average', 'The rest', 'A new 90-day high in the week, or MOVE above 120 and above its 20-session average'],
    ['Capitulation and technical turn in AI', 'More than 40% of the basket above its 50-session average, and the AI-to-staples ratio above its 20- and 50-session averages', 'The rest', 'The ratio at a 60-session low in the week, fewer than 25% above their average, and no close of VIX over three-month VIX above 1.00 in 20 sessions'],
    ['Real cash drag and low-correlation funds', 'Euro overnight rate minus inflation below −1.0 pt, and at least two funds qualify', 'The rest', 'No fund qualifies']];
  return table(['Light', 'Green', 'Amber', 'Red'], R.map(function (x) { return ['<span class="hi">' + x[0] + '</span>', x[1], x[2], x[3]]; }), { min: 760, cls: 't-rules' }) +
    '<ul class="plain"><li><b>Weekly closes.</b> The week read is the last one that ended before the snapshot. Daily updates are for news, macro shocks and Entravision; the lights do not change between two weekly closes.</li>' +
    '<li><b>Final or provisional.</b> A week is final when every input has its closing value of that week: the twelve daily series, the five European funds of the last light, and fresh closes for nine in ten of the stocks. Credit spreads and yields arrive a business day late, so that is Tuesday. ' +
    'When a Friday is a holiday for a market, its inputs are read at their last session of the week; that too can only be told from Tuesday. After six days a week is locked with what is in. A final week is never recalculated.</li>' +
    '<li><b>Rebuilt weeks.</b> The weeks before the lights were introduced were rebuilt once ' + (RE.rebuilt_on ? 'from the data of ' + ldate(RE.rebuilt_on) : 'from the data of that day') + '; for them inflation is taken as published on the 20th of the following month.</li>' +
    '<li><b>Rounding and spans.</b> Rules are applied to the figures as shown here. “21 sessions” is about 30 days; 90 days and 52 weeks are calendar spans.</li>' +
    '<li><b>What a light is.</b> Rules version 1. The thresholds are judgment calls from the specification this page was built to and have not been tested against history. A green light describes a condition that is met; it does not say what will happen next. Not investment advice.</li></ul>';
}
function reWeeks(RE) {
  var CL = { g: 'green', a: 'amber', r: 'red' }, ids = ['broad', 'credit', 'rates', 'turn', 'cash'];
  var SH = { broad: 'Broad', credit: 'Credit', rates: 'Rates', turn: 'AI', cash: 'Cash' };
  return table(['Week to'].concat(ids.map(function (id) { return '<span class="h-l">' + LIGHT[id].short + '</span><span class="h-s" aria-hidden="true">' + SH[id] + '</span>'; })).concat(['']), RE.history.slice().reverse().map(function (w) {
    return ['<span class="wn hi"><span class="h-l">' + ldate(w[0]) + '</span><span class="h-s" aria-hidden="true">' + dShort(w[0]) + '</span></span>'].concat(ids.map(function (id, j) { return light(CL[w[3 + j]]); }))
      .concat(['<span class="mute"><span class="h-l">' + (w[2] ? 'Rebuilt' : w[1] ? 'Read at the close' : 'Provisional') + '</span><span class="h-s" aria-hidden="true">' + (w[2] ? 'Rebuilt' : w[1] ? 'At close' : 'Prov.') + '</span></span>']);
  }), { min: 640, cls: 't-weeks' });
}
function reentrySection(S) {
  var RE = reData();
  if (!RE) return '<section class="sec wrap" id="reentry">' + secHead(S, 'reentry', 'Re-entry', tag('sample', 'Not loaded'), { noToggle: 1 }) + '<p class="fs">The re-entry lights are not in the data file yet: they come with the next daily run of the pipeline. Press “Refresh data” to try again.</p></section>';
  var h = '<section class="sec" id="reentry"><div class="band rehero"><div class="wrap"><div class="hero"><div><h1>' + countsTxt(RE) + ' in the week to ' + ldate(RE.week_ending, false) + '</h1>' +
    '<p class="dek">' + dragTxt(RE) + ' ' + (RE.final ? 'This reading is final' + (RE.pending && RE.pending.length ? ', locked without ' + pendTxt(RE) : '') + '. ' + (shortTxt(RE) ? shortTxt(RE) + ' ' : '') : finalTxt(RE) + ' ') +
    'The lights are read once a week, on the weekly close; daily updates are for news, macro shocks and Entravision.</p><p class="tgs">' + tag('live', 'Live: Yahoo Finance') + tag('live', 'Live: FRED') + '<span class="tg tg-none">Not investment advice</span></p></div>' + heroLights() + '</div></div></div>';
  h += '<div class="wrap">' + secHead(S, 'reentry', 'Light by light', '', { fixed: 'Read on weekly closes; the Period menu does not apply here' }) + '<div class="stack">';
  // the five lights
  h += '<div class="tw"><table class="t lights"><thead><tr><th scope="col">Signal</th><th scope="col">Current reading, weekly close</th><th scope="col">Status</th><th scope="col">What would turn it green</th><th scope="col">Asset type the rule refers to</th></tr></thead><tbody>';
  h += each(RE.signals, function (s, i) {
    var T = lightText(s, RE), wt = weeksTxt(s, RE);
    return '<tr data-light="' + s.id + '"><td><span class="ln"><b>' + (i + 1) + '</b>' + LIGHT[s.id].name + '</span><small>' + LIGHT[s.id].tracks + '</small></td><td data-th="Current reading, weekly close">' + T.reading + '</td><td>' + light(s.status) + (wt ? '<small class="lw">' + wt + '</small>' : '') +
      '<small>' + T.why + '</small></td><td data-th="What would turn it green">' + T.trig + '</td><td data-th="Asset type the rule refers to">' + LIGHT[s.id].asset + '</td></tr>'; });
  h += '</tbody></table></div><p class="note">The last column names the kind of asset each rule looks at; it is not an order and carries no amounts. A green light describes a condition that is met, nothing more. Thresholds are untested against history. Not investment advice.</p>';
  // the strip of weeks
  h += '<figure class="fig"><figcaption class="fig-h"><h3 class="ft">' + histTitle(RE) + '</h3><p class="fs">One cell for each light at each of the last ' + RE.history.length + ' weekly closes' + (RE.span > RE.history.length ? ' (' + RE.span + ' are on file)' : '') + ', oldest on the left. Hatched cells were rebuilt ' + rebuiltTxt(RE) + '; plain ones were read at their own close and locked.</p></figcaption>' +
    '<div class="fig-t"><div class="lg lg-lt"><span>' + light('green') + '</span><span>' + light('amber') + '</span><span>' + light('red') + '</span><span><i class="hc hc-none hc-k"></i>No reading</span><span><i class="hc hc-amber hc-rb hc-k"></i>Rebuilt</span></div></div>' + histStrip(RE) + '</figure>';
  var ok = (RE.sleeves || []).filter(function (x) { return x.ok; }).length, cash = RE.cash || {};
  h += togs([
    tog(S, 'reentry:readings', 'Every reading behind the lights', reRows(RE).filter(function (x) { return !x.grp; }).length + ' figures; high yield ' + (RE.signals[1].r.hy == null ? '–' : pc(RE.signals[1].r.hy)) + ', 10-year ' + (RE.signals[2].r.y10 == null ? '–' : pc(RE.signals[2].r.y10)), function () { return reReadings(RE); }),
    tog(S, 'reentry:funds', 'Low-correlation funds, one by one', ok + ' of ' + (RE.sleeves || []).length + ' qualify; euro cash after inflation ' + (cash.real == null ? '–' : sgn(cash.real, 2, ' pt')), function () { return reSleeves(RE); }),
    valData() ? tog(S, 'reentry:val', 'Valuation: price-earnings and the earnings yield against the 10-year', valTeaser(), valBlock) : '',
    capexData() ? tog(S, 'reentry:capex', 'Capex against operating cash flow, company by company', capexTeaser(), capexBlock) : '',
    tog(S, 'reentry:weeks', 'The lights week by week', RE.history.length + (RE.span > RE.history.length ? ' of ' + RE.span : '') + ' weeks on file, newest first', function () { return reWeeks(RE); }),
    tog(S, 'reentry:rules', 'The rules in full', 'Rules version ' + RE.rules + '; 5 lights, 3 colours each', function () { return reRules(RE); })
  ]);
  return h + '</div></div></section>';
}

// ---------- market internals, shown on the Markets tab ----------
function breadthFig(S) {
  var I = insData(); if (!I) return '';
  var B = I.breadth.all, W = (I.breadth_w || []).slice(), wk = W.length;
  var live = wk && I.asof > W[wk - 1][0] && B.a50 != null && B.a200 != null;      // the chart ends on the latest close, so its last point is the figure in the title
  if (live) W.push([I.asof, B.a50, B.a200]);
  var lab = W.map(function (w) { return w[0]; }), a50 = W.map(function (w) { return w[1]; }), a200 = W.map(function (w) { return w[2]; }), n = W.length;
  function when(d, i) { return live && i === n - 1 ? 'Latest close, ' + ldate(d) : 'Week to ' + ldate(d); }
  var title = (B.a50 < 25 ? 'Only ' : '') + Math.round(B.a50) + '% of the ' + B.n + ' AI stocks trade above their 50-session average; ' + Math.round(B.low10) + '% sit within 10% of their 52-week low';
  var w50 = a50.slice(0, wk), lo = wk ? Math.min.apply(null, w50.filter(fin)) : null, loAt = wk ? lab[w50.indexOf(lo)] : null;
  var q = pq('Of the ' + B.n + ' AI stocks, ' + f1(B.a20) + '% are above their 20-session average, ' + f1(B.a50) + '% above the 50-session and ' + f1(B.a200) + '% above the 200-session.',
    'Breadth is the share of stocks holding above their own average price. ' + (B.a20 > B.a50 + 10 ? 'The fast measure is well ahead of the slow ones: many stocks have bounced in the last month without yet repairing the longer trend. ' : B.a20 < B.a50 - 10 ? 'The fast measure is behind the slow ones: the latest weeks have been weaker than the months before. ' : '') +
    (lo != null ? 'At weekly closes over the past year the 50-session share bottomed at ' + lo.toFixed(1) + '% in the week to ' + ldate(loAt, false) + '.' : '') + ' The re-entry light for AI asks for more than 40%.');
  var meters = hbars([{ l: 'Above 20-session average', v: B.a20, t: f1(B.a20) + '%' }, { l: 'Above 50-session average', v: B.a50, t: f1(B.a50) + '%' }, { l: 'Above 200-session average', v: B.a200, t: f1(B.a200) + '%' },
    { l: 'Within 10% of 52-week low', v: B.low10, t: f1(B.low10) + '%', c: 'var(--alarm)' }], { max: 100, lw: 200, vw: 56 });
  var chart = n > 3 ? fig('brw', title, { hx: 'h3', big: 1, h: 250, q: q, sub: 'Share of the ' + B.n + ' stocks above their 50- and 200-session averages at each weekly close, 52 weeks' + (live ? ', then at the latest close (' + ldate(I.asof, false) + ')' : '') + '. This chart does not change with the period. ' + tag('live', 'Live: Yahoo Finance'),
    legend: [['Above 50-session average', 'var(--c1)'], ['Above 200-session average', 'var(--ink)'], ['AI light: green needs more than 40%, red less than 25%', 'var(--ink-3)', 'd']],
    opt: function () { var k = tok(); return lineOpt({ x: lab.map(function (d) { return dShort(d); }), xl: lab.map(when), ticks: ticks(n, 6), min: 0, max: 100, step: 25, right: 52, yfmt: function (y) { return y + '%'; }, vfmt: function (x) { return x.toFixed(1) + '%'; },
      refs: [{ y: 40 }, { y: 25 }],
      series: [{ name: 'Above 200-session average', data: a200, color: k.ink, width: 1.75, dot: true, end: function (x) { return x.toFixed(0) + '%'; } }, { name: 'Above 50-session average', data: a50, color: k.c1, width: 2.5, dot: true, end: function (x) { return x.toFixed(0) + '%'; } }] }); },
    tbl: tblOf('Close', lab.map(when), [{ name: 'Above 50-session average', data: a50 }, { name: 'Above 200-session average', data: a200 }], function (x) { return x.toFixed(1) + '%'; }) }) : '<h3 class="ft ft-l">' + title + '</h3>' + q;
  return '<div class="g21 brd">' + chart + '<div class="stack-s"><h3 class="ft">Breadth at the last close, ' + ldate(I.asof, false) + '</h3>' + meters + brKey(B) + '<p class="note">Each stock at its own last close. The lights use the weekly close instead (' +
    (reData() && reData().signals[3].r.b50 != null ? reData().signals[3].r.b50.toFixed(1) + '% above the 50-session average on ' + ldate(reData().week_ending, false) : 'not loaded') + ').</p></div></div>';
}
function breadthLayers() {
  var I = insData(), LN = { all: 'All AI stocks', energy: 'Energy', chips: 'Chips', infra: 'Infrastructure', apps: 'Applications' };
  function cell(x, bad) { return x == null ? '<td class="na">–</td>' : '<td style="background:color-mix(in srgb,var(--' + (bad ? 'alarm' : 'cool') + ') ' + Math.round(6 + x * 0.5) + '%,var(--paper))">' + x.toFixed(1) + '%</td>'; }
  var h = '<div class="tw"><table class="heat brl"><thead><tr><th class="l" scope="col">Layer</th><th scope="col">Stocks</th><th scope="col">Above 20-session average</th><th scope="col">Above 50-session average</th><th scope="col">Above 200-session average</th><th scope="col" class="gap">Within 10% of 52-week low</th></tr></thead><tbody>';
  ['energy', 'chips', 'infra', 'apps', 'all'].forEach(function (k) { var b = I.breadth[k]; if (!b) return;
    h += '<tr><th class="l" scope="row">' + (k === 'all' ? '<b>' + LN[k] + '</b>' : LN[k]) + '</th><td class="na">' + b.n + '</td>' + cell(b.a20) + cell(b.a50) + cell(b.a200) + cell(b.low10, 1).replace('<td', '<td class="gap"') + '</tr>'; });
  h += '</tbody></table></div>' + brLayerRead(I);
  return h + '<p class="note">Share of each layer’s stocks, at the close of ' + ldate(I.asof) + '. A stock too young to have an average is left out of that column. Deeper blue means more stocks above their average; deeper ruby means more stocks near their low. ' + tag('live', 'Live: Yahoo Finance') + '</p>';
}
function weakLayer() {
  var I = insData(), LN = { energy: 'Energy', chips: 'Chips', infra: 'Infrastructure', apps: 'Applications' }, ks = Object.keys(LN).filter(function (k) { return I.breadth[k] && I.breadth[k].a50 != null; });
  ks.sort(function (a, b) { return I.breadth[a].a50 - I.breadth[b].a50; });
  return ks.length ? LN[ks[0]] + ' weakest (' + I.breadth[ks[0]].a50.toFixed(1) + '% above the 50-session average), ' + LN[ks[ks.length - 1]].toLowerCase() + ' strongest (' + I.breadth[ks[ks.length - 1]].a50.toFixed(1) + '%)' : '';
}
function termBlock() {
  var T = insData().term, d = T.d, n = d.length, vals = d.map(function (p) { return p[1]; }), hi = Math.max.apply(null, vals.concat([1.05])), lo = Math.min.apply(null, vals.concat([0.85]));
  var what = T.backwardation ? 'Near-term volatility is priced above three-month volatility: the ratio closed at ' + T.last.toFixed(2) + ' on ' + ldate(T.date, false) + '.'
    : T.days60 ? 'The ratio closed above 1.00 on ' + T.days60 + ' of the last 60 sessions' + (T.max20 > 1 ? ', most recently at ' + T.max20.toFixed(2) + ' on ' + ldate(T.max20_date, false) : '') + ', and is back at ' + T.last.toFixed(2) + '.'
    : 'The ratio has not closed above 1.00 in 60 sessions; it stands at ' + T.last.toFixed(2) + '.';
  var read = T.backwardation ? 'Above 1.00 the market pays more for protection now than for later. That is what forced selling looks like, and it is also what the end of a sell-off often looks like.'
    : T.days60 ? 'A reading above 1.00 means investors paid more for protection now than for later: a sign of forced selling. That spike has passed for now. The AI light counts a spike in the last 20 sessions as capitulation already seen.'
    : 'The fall has been orderly so far: nobody has been forced to pay up for immediate protection.';
  return fig('term', 'VIX over three-month VIX is at ' + T.last.toFixed(2) + (T.backwardation ? ': backwardation' : T.days60 ? '; it was above 1.00 on ' + T.days60 + ' of the last 60 sessions' : ': no panic in 60 sessions'), { h: 250, q: pq(what, read),
    sub: 'Daily closes, 90 sessions. VIX ' + T.vix.toFixed(1) + ', three-month VIX (VIX3M) ' + T.vix3m.toFixed(1) + ' on ' + ldate(T.date) + '. Above the line near-term fear exceeds longer-term fear. This chart does not change with the period. ' + tag('live', 'Live: Yahoo Finance'),
    legend: [['VIX over three-month VIX', 'var(--c1)'], ['1.00: above it, near-term fear is the higher of the two (backwardation)', 'var(--ink-3)', 'd']],
    opt: function () { var k = tok(), yr = niceRange(lo, hi, 0.06); return lineOpt({ x: d.map(function (p) { return dShort(p[0]); }), xl: d.map(function (p) { return ldate(p[0]); }), ticks: ticks(n, 5), min: yr[0], max: yr[1], step: yr[2], right: 46, yfmt: function (y) { return y.toFixed(2); },
      vfmt: function (x) { return x.toFixed(2); }, refs: [{ y: 1 }], pieces: [{ gt: 0, lte: 1, color: k.c1 }, { gt: 1, lte: 50, color: k.alarm }],     // both ends finite: ECharts cannot draw a line coloured by two open-ended pieces
      series: [{ name: 'VIX over three-month VIX', data: vals, color: k.c1, width: 2.25, dot: true, dotColor: T.backwardation ? k.alarm : k.c1, end: function (x) { return x.toFixed(2); } }] }); },
    tbl: tblOf('Session', d.map(function (p) { return ldate(p[0]); }), [{ name: 'VIX over three-month VIX', data: vals }], function (x) { return x.toFixed(2); }) });
}
var RSN = { ai_xlp: ['AI basket over consumer staples', 'AI against consumer staples'], smh_xlp: ['Chip fund over consumer staples', 'Chips against consumer staples'], rsp_spy: ['Equal-weight S&P 500 over the S&P 500', 'The average stock against the index'] };
function rsBlock() {
  var I = insData(), R = I.rs, so = sellOff(), by = {};
  R.forEach(function (r) { by[r.id] = r; });
  var grid = R[0].d.map(function (p) { return p[0]; }).filter(function (d) { return d >= isoShift(so, 1); }), n = grid.length;
  function path(r) { var m = {}, base = null; r.d.forEach(function (p) { m[p[0]] = p[1]; if (p[0] <= so) base = p[1]; }); if (base == null) base = r.d[0][1]; return grid.map(function (d) { return m[d] == null ? null : +(m[d] / base * 100).toFixed(2); }); }
  var ai = by.ai_xlp, smh = by.smh_xlp, rsp = by.rsp_spy, cols = { ai_xlp: 'c1', smh_xlp: 'c3', rsp_spy: 'c2' };
  var what = 'Since ' + ldate(so, false) + (ai && fin(ai.so) ? ', AI stocks have ' + (ai.so < 0 ? 'lost ' : 'gained ') + Math.abs(ai.so).toFixed(0) + '% against consumer staples' : '') + (smh && fin(smh.so) ? ' and chips ' + Math.abs(smh.so).toFixed(0) + '%' : '') +
    (rsp && fin(rsp.so) ? '; the average stock has ' + (rsp.so >= 0 ? 'gained ' : 'lost ') + Math.abs(rsp.so).toFixed(0) + '% on the index' : '') + '.';
  var read = (ai ? (ai.above50 ? 'AI is gaining on defensive stocks again: its ratio is back above its 50-session average. ' : 'AI is still losing ground to defensive stocks: its ratio is ' + Math.abs(ai.vs50).toFixed(0) + '% below its 50-session average. ') : '') +
    (rsp ? (rsp.above50 && rsp.so > 0 ? 'The average stock beating the index says money is moving within the market, out of its largest names, more than leaving it.' : 'The average stock is not beating the index: this is not a rotation.') : '');
  var series = function (k) { return R.map(function (r) { return { name: RSN[r.id][1], data: path(r), color: k[cols[r.id]], width: r.id === 'ai_xlp' ? 2.5 : 2, dot: true, end: function (y) { return num(y - 100, 0); } }; }); };
  var tbl = table(['Ratio', ['7 days', 'r'], ['30 days', 'r'], ['Since ' + ldate(so, false), 'r'], ['Against its 50-session average', 'r'], 'Trend'], R.map(function (r) {
    return ['<span class="hi">' + RSN[r.id][0] + '</span>', chg(r.w, 1), chg(r.m, 1), chg(r.so, 1), chg(r.vs50, 1), r.above50 ? chip('Above', 'cool') : chip('Below', 'alarm')]; }), { min: 600 });
  return '<div class="stack-s">' + fig('rs', (ai && fin(ai.so) ? 'AI stocks have ' + (ai.so < 0 ? 'lost ' : 'gained ') + Math.abs(ai.so).toFixed(0) + '% against consumer staples since ' + ldate(so, false) : 'Risk against defensive stocks') + (rsp && fin(rsp.so) ? '; the average stock is ' + (rsp.so >= 0 ? 'ahead of' : 'behind') + ' the index by ' + Math.abs(rsp.so).toFixed(0) + '%' : ''),
    { h: 280, q: pq(what, read), sub: 'Each ratio set to 100 on ' + ldate(so) + ', the day the sell-off began; the chart starts a month earlier. A falling line means the first asset is losing to the second. This chart does not change with the period. ' + tag('live', 'Live: Yahoo Finance'),
      legend: R.map(function (r) { return [RSN[r.id][1], 'var(--' + cols[r.id] + ')']; }),
      opt: function () { var k = tok(), all = [], lo, hi; series(k).forEach(function (s) { s.data.forEach(function (x) { if (x != null) all.push(x); }); }); lo = Math.min.apply(null, all.concat([100])); hi = Math.max.apply(null, all.concat([100]));
        var yr = niceRange(lo, hi, 0.06); return lineOpt({ x: grid.map(dShort), xl: grid.map(function (d) { return ldate(d); }), ticks: ticks(n, 5), min: yr[0], max: yr[1], step: yr[2], right: 58, yfmt: function (y) { return num(y - 100, 0); }, vfmt: function (y) { return num(y - 100, 1); },
          refs: [{ y: 100 }], series: series(k) }); },
      tbl: tblOf('Session', grid.map(function (d) { return ldate(d); }), R.map(function (r) { return { name: RSN[r.id][1], data: path(r) }; }), function (y) { return num(y - 100, 1); }) }) +
    tbl + '<p class="note">7 days is 5 sessions and 30 days is 21. The AI basket is the equal-weight index of the 84 stocks, rebalanced daily; consumer staples is the XLP fund, chips the SMH fund, the average stock the RSP fund. Ratios are taken on US sessions.</p></div>';
}

// ---------- the dollar effect, shown on the Cash & bonds tab ----------
function fxTitle() {
  var F = fxData(), w = F.world, c = w.cushion_q;
  if (!fin(w.usd.q) || !fin(w.eur.q)) return 'The euro stands at $' + F.eurusd.last.toFixed(4);
  var q = fin(w.fx_q) ? w.fx_q : F.eurusd.q;
  return 'This quarter MSCI World ' + both(w.usd.q, w.eur.q) + '; the euro ' + (q < 0 ? 'fell ' : 'rose ') + fx(q, 1) + '% against the dollar';
}
// "lost 4.2% in dollars and 1.2% in euros", or each with its own verb when the signs differ
function both(u, e) { return (u < 0) === (e < 0) ? gained(u) + ' in dollars and ' + fx(e, 1) + '% in euros' : gained(u) + ' in dollars and ' + gained(e) + ' in euros'; }
function fxBlock() {
  var F = fxData(), e = F.eurusd, w = F.world, c = w.cushion_q;
  var st = stats([{ l: 'Dollars per euro', v: e.last.toFixed(4), s: ldate(e.date) }, { l: '30 days', v: chg(e.m, 1) }, { l: 'This quarter', v: chg(e.q, 1) }, { l: 'Against its 200-session average', v: fin(e.vs200) ? chg(e.vs200, 1) : '–' }]);
  var fq = fin(w.fx_q) ? w.fx_q : e.q, day = w.date || e.date;
  var bars = dbars([{ l: 'MSCI World, in dollars', v: w.usd.q, t: chg(w.usd.q, 1) }, { l: 'MSCI World, in euros', v: w.eur.q, t: chg(w.eur.q, 1) }, { l: 'Euro against the dollar', v: fq, t: chg(fq, 1) }], { lw: 190, vw: 62 });
  var what = 'The euro has ' + (e.q < 0 ? 'fallen ' : 'risen ') + Math.abs(e.q).toFixed(1) + '% against the dollar this quarter' + (fin(e.vs200) ? ' and stands ' + Math.abs(e.vs200).toFixed(1) + '% ' + (e.vs200 < 0 ? 'below' : 'above') + ' its 200-session average' : '') + '.';
  var read = (c >= 0.3 ? 'For an investor who counts in euros the stronger dollar hid part of the fall in world shares: the same index ' + both(w.usd.q, w.eur.q) + '. '
    : c <= -0.3 ? 'For an investor who counts in euros the weaker dollar took something off the return on world shares: the same index ' + both(w.usd.q, w.eur.q) + '. ' : 'The exchange rate made little difference to a euro investor this quarter. ') +
    (fin(w.usd.dd) && fin(w.eur.dd) ? 'From its 52-week high the index is ' + num(w.usd.dd, 1) + ' in dollars and ' + num(w.eur.dd, 1) + ' in euros. ' : '') +
    (c >= 0.3 ? 'It cuts both ways: dollar assets bought unhedged at this exchange rate would give that cushion back if the euro recovered.' : '');
  return '<div class="g2"><div class="stack-s"><h3 class="ft ft-l">' + fxTitle() + '</h3><p class="fs">Quarter to ' + ldate(day) + ', the last close the two funds and the exchange rate share, whatever the period selected: the same world index held through a dollar fund and through a euro fund. ' + tag('live', 'Live: Yahoo Finance') + '</p>' + bars + pq(what, read) + '</div>' +
    '<div class="stack-s"><h3 class="ft">The euro against the dollar</h3>' + st + '<p class="note">30 days is 21 sessions. A weaker euro lifts what dollar assets are worth in euros. The two funds close at different hours (Frankfurt at 17:30, New York at 22:00, Central European Time), so the gap between them (' +
    (fin(c) ? Math.abs(c).toFixed(1) + ' points' : 'not available') + ') is not the currency move (' + fx(fq, 1) + '%) to the decimal: read it as approximate. The US-to-German two-year yield gap comes with the next phase of this page.</p></div></div>';
}

// What each breadth line means, in one short line each, and what today's figures imply.
function brKey(B) {
  var imp;
  if (B.a200 < 20 && B.a20 > B.a50 + 10) imp = 'Most AI stocks are still in long downtrends, but a short-term bounce has started. A bounce becomes a turn only when the 50-session share climbs back above 40%.';
  else if (B.a200 < 20) imp = 'Most AI stocks are in long downtrends and no bounce is visible yet. That is what a washed-out market looks like; it can also last.';
  else if (B.a50 > 60 && B.a200 > 60) imp = 'Most stocks are in healthy trends: the rise is broad, not carried by a few names.';
  else if (B.a50 < 40 && B.a200 > 50) imp = 'The long trend still holds for most stocks, but the last months have been weak: a correction inside an uptrend.';
  else imp = 'Mixed: neither a broad rise nor a washout.';
  if (B.low10 > 30) imp += ' With ' + f1(B.low10) + '% of stocks within 10% of their 52-week low, selling is still wide.';
  return '<dl class="brkey"><div><dt>20-session</dt><dd>About a month. Moves first; a rise from very low levels is often the first sign of a bounce.</dd></div>' +
    '<div><dt>50-session</dt><dd>About a quarter. The medium trend; the AI light needs more than 40%.</dd></div>' +
    '<div><dt>200-session</dt><dd>About a year. The long trend; below 20% means most stocks are in downtrends.</dd></div>' +
    '<div><dt>Near the low</dt><dd>Within 10% of the 52-week low. High means selling is wide; falling means it is easing.</dd></div></dl>' +
    '<p class="fs brimp"><b>What it implies.</b> ' + imp + '</p>';
}
function brLayerRead(I) {
  var LN = { energy: 'Energy', chips: 'Chips', infra: 'Infrastructure', apps: 'Applications' };
  var ks = Object.keys(LN).filter(function (k) { return I.breadth[k] && I.breadth[k].a50 != null && I.breadth[k].a200 != null; });
  if (ks.length < 2) return '';
  ks.sort(function (a, b) { return I.breadth[b].a200 - I.breadth[a].a200; });
  var top = ks[0], bot = ks[ks.length - 1], T = I.breadth[top], Bt = I.breadth[bot];
  var t = LN[top] + ' holds its long trend best (' + T.a200.toFixed(1) + '% above the 200-session average); ' + LN[bot].toLowerCase() + ' the worst (' + Bt.a200.toFixed(1) + '%). ';
  t += (bot === 'chips' || bot === 'infra') ? 'The damage sits in the hardware of the build-out, which is where spending cuts would land first. ' : 'The weakness is not concentrated in the hardware layers. ';
  var fast = ks.slice().sort(function (a, b) { return (I.breadth[b].a20 - I.breadth[b].a50) - (I.breadth[a].a20 - I.breadth[a].a50); })[0], F = I.breadth[fast];
  if (F.a20 - F.a50 > 15) t += LN[fast] + ' shows the clearest short-term bounce (' + F.a20.toFixed(1) + '% above the 20-session against ' + F.a50.toFixed(1) + '% above the 50-session).';
  return '<p class="fs fs-l brimp">' + t + '</p>';
}
