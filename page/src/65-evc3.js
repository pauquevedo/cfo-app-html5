// ---------- phase 3: dated research rows, and Entravision's cohort, short interest, debt and compute costs ----------
// Dated research lives in data/analysis.json under "ref": each row has its own date and sources. A row more than 45 days
// old (by the reader's clock) says so.
var COH = { APP: 'AppLovin', META: 'Meta', TTD: 'The Trade Desk', U: 'Unity', CRTO: 'Criteo' };
function refRows(block) { return ANA && ANA.ref && Array.isArray(ANA.ref[block]) ? ANA.ref[block] : []; }
function refRow(block, k) { return refRows(block).filter(function (r) { return r.k === k; })[0] || null; }
// A row is old when neither its own date nor the publication of any of its sources is within 45 days: a quarterly filing
// published last month is the latest there is, even though the quarter it describes ended earlier.
function refOld(row) {
  var ds = [row.date].concat((Array.isArray(row.src) ? row.src : row.src ? [row.src] : []).map(function (s) { return ANA.sources && ANA.sources[s] ? ANA.sources[s].d : null; }))
    .filter(function (d) { return /^\d{4}-\d\d-\d\d$/.test(d || ''); }).sort();
  return !ds.length || (Date.now() - Date.parse(ds[ds.length - 1])) / 864e5 > 45;
}
function refDate(row, month) { var d = row.date; return d ? (month ? ldate(d.slice(0, 7)) : ldate(d)) + (refOld(row) ? ' ' + chip('Over 45 days old', 'warm') : '') : '–'; }
function refTag() { return tag('ref', 'Dated research' + (ANA && ANA.ref && ANA.ref.read ? ', looked up on ' + ldate(ANA.ref.read) : '')); }
function m1(x) { return (x < 0 ? '−' : '') + '$' + fx(x, 1) + 'm'; }

// --- valuation against its own history (Re-entry, valuation toggle)
function valRefBlock() {
  var f = refRow('val', 'fpe'), t = refRow('val', 'tpe'), e = refRow('val', 'erp'), rows = [];
  if (!f && !t && !e) return '<p class="fs">The comparison with history (forward P/E against its 5- and 10-year averages, the premium against its 10-year median) is not available in this snapshot.</p>';
  var h = '';
  if (f && e) h += pq('On FactSet’s count the S&P 500 trades at ' + fx(f.v, 1) + ' times expected earnings, below its 5-year (' + fx(f.avg5, 1) + ') and 10-year (' + fx(f.avg10, 1) + ') averages.',
    'The two measures disagree. Against analysts’ expected earnings the index looks cheaper than usual; on earnings already reported, its premium over the 10-year Treasury was ' + sgn(e.v, 2, ' pt') + ' in ' + ldate(e.to) + (e.v <= e.lo ? ', the lowest of the past ten years' : '') + ', against a median of ' + sgn(e.median, 2, ' pt') + '.');
  if (f) rows.push([f.l, fx(f.v, 1), fx(f.avg5, 1), fx(f.avg10, 1), refDate(f), srcs(f.src)]);
  if (t) rows.push([t.l, fx(t.v, 1), fx(t.avg5, 1), fx(t.avg10, 1), refDate(t), srcs(t.src)]);
  if (e) rows.push(['Earnings-yield premium over the 10-year, reported earnings', sgn(e.v, 2, ' pt'), '–', 'Median ' + sgn(e.median, 2, ' pt') + '<small>Range ' + sgn(e.lo, 2, '') + ' to ' + sgn(e.hi, 2, ' pt') + '</small>', refDate(e, true), srcs(e.src)]);
  return h + '<h4 class="ft">Against history</h4>' + table(['Reading', ['Now', 'r'], ['5-year average', 'r'], ['10-year average or median', 'r'], 'Date', 'Source'], rows, { min: 760, cls: 't-lab' }) +
    '<p class="note">' + (e ? 'The premium on reported earnings uses Robert Shiller’s monthly data: trailing reported earnings over the month’s average price, minus the 10-year Treasury yield (FRED), ' + ldate(e.from) + ' to ' + ldate(e.to) + '. ' +
    'It is the reference the first light compares with: the light counts that leg only when this reading is at or above its median and is dated within the 100 days up to the week’s Friday. The live figure above uses Yahoo’s trailing P/E, which counts earnings differently and has no history to compare with. ' : '') +
    refTag() + '</p>';
}

// --- euro-area pulse (Cash & bonds, euro toggle)
function euroRefBlock() {
  var pm = refRow('euro', 'pmi'), ec = refRow('euro', 'ecb'), hf = refRow('euro', 'hicp_flash'), co = refRow('euro', 'core'), rows = [];
  if (!pm && !ec && !hf && !co) return '';
  if (pm) rows.push(['Euro-area composite PMI, November, final', fx(pm.v, 1), 'Flash ' + fx(pm.prev, 1) + '; above 50 means business activity grew', refDate(pm), srcs(pm.src)]);
  if (ec) rows.push(['Market pricing for the ECB’s 17 December meeting', fx(ec.v, 1) + '%', 'Odds of a quarter-point rise, to 2.75%; about ' + ec.bp + ' bp of rises priced by ' + esc(ec.by), refDate(ec), srcs(ec.src)]);
  if (hf) rows.push(['Euro-area inflation, November, flash estimate', fx(hf.v, 1) + '%', 'October ' + fx(hf.prev, 1) + '%; the full figure is due on 17 December', refDate(hf), srcs(hf.src)]);
  if (co) rows.push(['Euro-area core inflation, November, flash estimate', fx(co.v, 1) + '%', 'October ' + fx(co.prev, 1) + '%; excludes energy, food, alcohol and tobacco', refDate(co), srcs(co.src)]);
  return '<h4 class="ft">Surveys, flash inflation and market pricing</h4>' + table(['Reading', ['Value', 'r'], 'Note', 'Date', 'Source'], rows, { min: 760 }) +
    '<p class="note">These are not live feeds: each was read from the source named on the date shown. ' + refTag() + '</p>';
}

// --- the mobile user-acquisition and performance ad-tech cohort (inside the peers toggle)
function coName(sym) { return COH[sym] || esc(sym); }
function rdIso() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function coRec(sym) { return sym === 'META' ? (LIVE.companies || []).filter(function (c) { return c.t === 'META'; })[0] : asset(sym); }
function cohortBlock(S, v, evcNext) {
  var C = LIVE && LIVE.evc && LIVE.evc.cohort;
  if (!C || !C.length) return '<div class="stack-s"><h3 class="ft">Mobile user-acquisition and performance ad-tech leaders</h3><p class="fs">Not available in this snapshot: the leaders’ results dates were not read.</p></div>';
  var today = rdIso(), info = (LIVE.evc.profile && LIVE.evc.profile.info) || {}, evcEst = info.isEarningsDateEstimate !== false;
  var rows = C.map(function (c) {
    var r = coRec(c.sym), ch = r ? aCh(r, S) : null, gone = !c.next && !c.last;
    return ['<span class="hi">' + coName(c.sym) + '</span> <small class="mute" style="display:inline">' + esc(c.sym) + '</small>', fin(ch) ? chg(ch, dg(ch)) : '–', r && fin(r.ma200) ? chg(r.ma200) : '–',
      gone ? 'Not available' : c.last ? ldate(c.last) : '–', gone ? 'Not available' : c.next ? ldate(c.next) + ' <small class="mute" style="display:inline">' + (c.est ? 'estimate' : 'confirmed') + '</small>' : 'No date yet'];
  });
  // Only dates still ahead of the reader count, Entravision's included: the snapshot can be read days later.
  var up = C.filter(function (c) { return c.next && c.next >= today; }).sort(function (a, b) { return a.next < b.next ? -1 : a.next > b.next ? 1 : 0; });
  var evcN = evcNext && evcNext >= today ? evcNext : null, tot = C.length, q;
  var nodate = C.filter(function (c) { return !c.next && c.last; }).map(function (c) { return coName(c.sym); }), nodata = C.filter(function (c) { return !c.next && !c.last; }).map(function (c) { return coName(c.sym); });
  if (up.length) {
    var f = up.filter(function (c) { return c.next === up[0].next; }), n = evcN ? up.filter(function (c) { return c.next < evcN; }).length : 0;
    q = pq(andList(f.map(function (c) { return coName(c.sym); })) + (f.length > 1 ? ' report' : ' reports') + ' first, on ' + ldate(up[0].next) +
      (evcN ? '; ' + (n === tot ? 'all ' + nWord(tot) + ' report' : n === 0 ? 'none of the ' + nWord(tot) + ' reports' : nWord(n) + ' of the ' + nWord(tot) + (n === 1 ? ' reports' : ' report')) +
        ' before Entravision’s ' + (evcEst ? 'estimated ' + ldate(evcN) : 'results on ' + ldate(evcN)) : '') + '.',
      'Their results and guidance show where advertising budgets are moving before Entravision reports its own.' + (nodate.length ? ' ' + andList(nodate) + ' ha' + (nodate.length > 1 ? 've' : 's') + ' no date yet.' : '') +
      (nodata.length ? ' Yahoo gave no results dates for ' + andList(nodata) + ' in this snapshot.' : ''));
  } else q = '<p class="fs">' + (nodata.length === tot ? 'Not available: Yahoo gave no results dates for the ' + nWord(tot) + ' leaders in this snapshot.' : 'None of the ' + nWord(tot) + ' has a results date ahead on Yahoo yet.') + '</p>';
  return '<div class="stack-s"><h3 class="ft">Mobile user-acquisition and performance ad-tech leaders</h3>' + q + table(['Company', ['Change, ' + v.winLabel, 'r'], ['Against its 200-session average', 'r'], 'Last results', 'Next results'], rows, { min: 640 }) +
    '<p class="note">Prices and results dates from Yahoo Finance; a date marked estimate is Yahoo’s, not yet confirmed by the company. ' + tag('live', 'Live: Yahoo Finance') + '</p></div>';
}
function cohortTeaser() {
  var t = rdIso(), C = LIVE && LIVE.evc && LIVE.evc.cohort, d = (C || []).filter(function (c) { return c.next && c.next >= t; }).sort(function (a, b) { return a.next < b.next ? -1 : 1; });
  return d.length ? '; ' + coName(d[0].sym) + ' reports first, on ' + ldate(d[0].next, false) : '';
}

// --- debt and cash (Entravision tab)
function evcDebtData() { return LIVE && LIVE.evc && LIVE.evc.debt && LIVE.evc.debt.debt != null ? LIVE.evc.debt : null; }
function debtTeaser() {
  var D = evcDebtData(), fl = refRow('evc_debt', 'float');
  return D ? 'Net debt ' + (D.net == null ? '–' : m1(D.net)) + ' at ' + ldate(D.period, false) + (fl ? '; ' + fx(fl.v, 0) + '% at a floating rate' : '') : fl ? fx(fl.v, 0) + '% of the debt at a floating rate' : 'Not available in this snapshot';
}
function debtBlock() {
  var D = evcDebtData(), fl = refRow('evc_debt', 'float'), rt = refRow('evc_debt', 'rate'), se = refRow('evc_debt', 'sens'), wf = refRow('evc_debt', 'wftt'), h = '';
  if (D) {
    h += pq('Entravision owed ' + m1(D.debt) + ' at ' + ldate(D.period) + (D.cash != null ? ' against ' + m1(D.cash) + ' of cash: net debt of ' + m1(D.net) : '') + '.' +
      (D.repaid_q != null ? ' It repaid ' + m1(D.repaid_q) + ' in the quarter' + (D.repaid_ytd != null ? ' (' + m1(D.repaid_ytd) + ' in the year to date)' : '') + '.' : ''),
      (fl && rt ? 'All of the bank debt pays a floating rate, ' + fx(rt.v, 2) + '% at ' + ldate(rt.date) + (se ? ': a one-point move in SOFR changes interest by about ' + m1(se.v) + ' a year, the company says' : '') + '. ' : '') +
      (wf ? 'The agreed sale of WFTT-TV is due to bring in ' + m1(wf.v) + ' in cash.' : ''));
    var rows = [['Total debt', m1(D.debt), 'Current and long-term parts of the credit facility, net of issuance costs'],
      ['Cash and cash equivalents', D.cash == null ? '–' : m1(D.cash), D.securities != null ? 'Marketable securities of ' + m1(D.securities) + ' are not counted' : ''],
      ['Net debt', D.net == null ? '–' : '<b>' + m1(D.net) + '</b>', 'Total debt minus cash'],
      ['Repaid in the quarter', D.repaid_q == null ? '–' : m1(D.repaid_q), D.repaid_ytd == null ? '' : m1(D.repaid_ytd) + ' in the year to date'],
      ['Interest expense in the quarter', D.interest_q == null ? '–' : m1(D.interest_q), D.interest_ytd == null ? '' : m1(D.interest_ytd) + ' in the year to date']];
    h += '<h4 class="ft">From the ' + esc(D.form || 'latest filing') + ' for ' + ldate(D.period) + '</h4>' + table(['Reading', ['Value', 'r'], 'Note'], rows, { min: 560 }) +
      '<p class="note">As filed with the SEC on ' + ldate(D.filed) + ', in millions of dollars. ' + tag('live', 'Live: SEC EDGAR') + '</p>';
  } else h += '<p class="fs">Not available in this snapshot: the debt and cash figures from the SEC could not be read.</p>';
  var rr = [];
  if (fl) rr.push(['Debt at a floating rate', fx(fl.v, 0) + '%', m1(fl.amt) + ' under the credit facility, at Term SOFR plus 2.50% to 3.00%; no interest-rate hedge disclosed', refDate(fl), srcs(fl.src)]);
  if (rt) rr.push(['Interest rate on the term loan and the drawn revolver', fx(rt.v, 2) + '%', '', refDate(rt), srcs(rt.src)]);
  if (se) rr.push(['Effect of a one-point move in SOFR', '±' + m1(se.v) + ' a year', 'Interest expense, on the term-loan balance, as the company states it', refDate(se), srcs(se.src)]);
  if (wf) rr.push(['Agreed sale of WFTT-TV, Tampa', m1(wf.v) + ' in cash', 'Closing expected in the fourth quarter of 2026 or the first of 2027, subject to approval', refDate(wf), srcs(wf.src)]);
  if (rr.length) h += '<h4 class="ft">Terms of the debt, from the filings</h4>' + table(['Reading', ['Value', 'r'], 'Note', 'Date', 'Source'], rr, { min: 760 }) + '<p class="note">' + refTag() + '</p>';
  return h;
}

// --- short interest over time (Entravision tab)
function shortData() { var H = LIVE && LIVE.evc && LIVE.evc.short_hist; return Array.isArray(H) && H.length ? H : null; }
function sh(x) { return fx(x / 1e6, 1) + 'm'; }
function evcFloat() { var i = LIVE && LIVE.evc && LIVE.evc.profile && LIVE.evc.profile.info; return i && i.floatShares ? i.floatShares : null; }
function shPct(r) { var f = evcFloat(); return f ? r.shares / f * 100 : r.pct_float; }
function shortTeaser() { var H = shortData(), L = H[H.length - 1]; return sh(L.shares) + ' shares short' + (shPct(L) != null ? ' (' + fx(shPct(L), 1) + '% of the free float)' : '') + ' on ' + ldate(L.date, false); }
function shortBlock() {
  var H = shortData(), L = H[H.length - 1], P = H.length > 1 ? H[H.length - 2] : null, h = '';
  h += pq(sh(L.shares) + ' Entravision shares were sold short on ' + ldate(L.date) + (shPct(L) != null ? ': ' + fx(shPct(L), 1) + '% of the free float' : '') + (L.days != null ? ', ' + fx(L.days, 1) + ' days of average trading to buy back' : '') + '.',
    (P ? (L.shares < P.shares ? 'Down' : L.shares > P.shares ? 'Up' : 'Unchanged') + ' from ' + sh(P.shares) + ' on ' + ldate(P.date) + '. ' : '') + 'A high or rising short interest means more investors are betting on a fall; it also means more buying if they close their bets.');
  if (H.length >= 3) {
    var n = H.length, vals = H.map(function (r) { return +(r.shares / 1e6).toFixed(3); }), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    h += fig('evcshort', 'Shares sold short, ' + ldate(H[0].date, false) + ' to ' + ldate(L.date, false), { h: 220, sub: 'Millions of shares, at each settlement date. ' + tag('live', 'Live: Yahoo Finance'), legend: [['Shares sold short, millions', 'var(--c1)']],
      opt: function () { var k = tok(), yr = niceRange(lo, hi, 0.1); return lineOpt({ x: H.map(function (r) { return dShort(r.date); }), xl: H.map(function (r) { return ldate(r.date); }), ticks: ticks(n, Math.min(n, 5)), min: yr[0], max: yr[1], step: yr[2], right: 46,
        yfmt: function (y) { return y.toFixed(1); }, vfmt: function (x) { return x.toFixed(2) + 'm shares'; }, series: [{ name: 'Shares sold short', data: vals, color: k.c1, width: 2.25, dot: true, end: function (x) { return x.toFixed(1) + 'm'; } }] }); },
      tbl: tblOf('Settlement date', H.map(function (r) { return ldate(r.date); }), [{ name: 'Shares sold short, millions', data: vals }], function (x) { return x.toFixed(2); }) });
  }
  h += table(['Settlement date', ['Shares sold short', 'r'], ['Share of the free float', 'r'], ['Days to cover', 'r']], H.slice().reverse().map(function (r) {
    var x = shPct(r); return [ldate(r.date), sh(r.shares), x == null ? '–' : fx(x, 1) + '%', r.days == null ? '–' : fx(r.days, 1)]; }), { min: 520 });
  return h + '<p class="note">' + (H.length < 3 ? 'The record keeps one row per settlement date and grows twice a month, as exchanges publish short interest; the chart appears from the third reading. ' : '') +
    (evcFloat() ? 'The share of the free float divides each reading by the ' + fx(evcFloat() / 1e6, 1) + 'm free-float shares Yahoo lists today, as the figure at the top of the tab does' +
      (L.pct_float != null && Math.abs(L.pct_float - shPct(L)) >= 0.1 ? '; Yahoo’s own percentage, ' + fx(L.pct_float, 1) + '% on ' + ldate(L.date) + ', uses a smaller float from another data provider' : '') + '. ' : '') +
    'Days to cover is shares sold short over average daily volume. A dash means Yahoo did not give that figure for that date. ' + tag('live', 'Live: Yahoo Finance') + '</p>';
}

// --- cloud and GPU rental prices (Entravision tab)
function computeTeaser() { var a = refRow('gpu', 'h100'), y = refRow('gpu', 'h100y'); return a ? 'H100 rent $' + fx(a.v, 2) + ' an hour on ' + ldate(a.date, false) + (y ? '; ' + fx((y.v / y.prev - 1) * 100, 0) + '% above a year earlier on ' + ldate(y.date, false) : '') : 'Not available in this snapshot'; }
function computeBlock() {
  var a = refRow('gpu', 'h100'), y = refRow('gpu', 'h100y'), b = refRow('gpu', 'b200'), m = refRow('gpu', 'multi'), e = refRow('gpu', 'evc_cloud'), h = '', rows = [];
  if (a) h += pq('Renting an Nvidia H100 costs $' + fx(a.v, 2) + ' an hour on Silicon Data’s index (' + ldate(a.date) + ')' + (y ? '; at $' + fx(y.v, 2) + ' on ' + ldate(y.date) + ' it was ' + fx((y.v / y.prev - 1) * 100, 0) + '% above a year earlier' : '') +
    (b ? ', and the B200 index rose ' + fx((b.v / b.prev - 1) * 100, 0) + '% to $' + fx(b.v, 2) : '') + '.',
    'Two links. A glut of AI capacity would show first as falling rents: the broad indices are still rising' + (m ? ', and the first cuts reported are in some multiyear Blackwell contracts (' + m.lo + '% to ' + m.hi + '%, ' + ldate(m.date) + ')' : '') + '. ' +
    (e ? 'For Entravision, compute is a growing cost: its ad-tech cloud infrastructure costs rose ' + m1(e.v) + ' in the first nine months of 2026 from a year earlier (' + m1(e.q) + ' in the third quarter), as the segment grew; the filings do not split that rise into price and volume.' : ''));
  if (a) rows.push(['Nvidia H100 rental index, neo-clouds (Silicon Data)', '$' + fx(a.v, 2) + ' an hour', a.w7 != null ? sgn(a.w7, 1, '%') + ' in seven days' : '', refDate(a), srcs(a.src)]);
  if (y) rows.push(['The same index on ' + ldate(y.date, false), '$' + fx(y.v, 2) + ' an hour', sgn((y.v / y.prev - 1) * 100, 0, '%') + ' from $' + fx(y.prev, 2) + ' on ' + ldate(y.prev_date), refDate(y), srcs(y.src)]);
  if (b) rows.push(['Nvidia B200 rental index (Silicon Data)', '$' + fx(b.v, 2) + ' an hour', '$' + fx(b.prev, 2) + ' on ' + ldate(b.prev_date), refDate(b), srcs(b.src)]);
  if (m) rows.push(['Multiyear rental offers for Blackwell chips', m.lo + '% to ' + m.hi + '% lower', 'In some offers, according to one inference-provider executive quoted by The Information', refDate(m), srcs(m.src)]);
  if (e) rows.push(['Entravision ad-tech cloud infrastructure costs', '+' + m1(e.v), 'First nine months of 2026 against a year earlier; +' + m1(e.q) + ' in the third quarter', refDate(e), srcs(e.src)]);
  return h + table(['Reading', ['Value', 'r'], 'Note', 'Date', 'Source'], rows, { min: 760 }) + '<p class="note">Rental indices are published daily by Silicon Data; these are readings on the dates shown, not a live feed. ' + refTag() + '</p>';
}
