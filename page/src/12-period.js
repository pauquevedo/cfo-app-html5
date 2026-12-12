// Periods and tabs: one place for every label, range and base date the page needs.
// S.win holds the period: y, w, m, m3, m6, y1, q, ytd, so (since the sell-off began), all (with S.start 2022 or 2025) and cu (from the date in S.from).
var PER_OPTS = [['y', 'Last session'], ['w', '7 days'], ['m', '30 days'], ['m3', '3 months'], ['m6', '6 months'], ['y1', '1 year'], ['q', 'Quarter to date'], ['ytd', 'Year to date'],
  ['so', 'Since the sell-off began'], ['all25', 'Since Jan 2025'], ['all22', 'Since Nov 2022'], ['cu', 'Custom start date']];
// The tab bar: AI Markets holds three views (Markets, Re-entry, Spillover) as sub-tabs; every other tab is one view.
var AI_SUB = [['markets', 'Overview'], ['reentry', 'Re-entry'], ['spill', 'Spillover']];
var TOP_TABS = [['news', 'News'], ['markets', 'AI Markets', AI_SUB], ['global', 'Global markets'], ['macro', 'US macro'], ['eu', 'EU'], ['apac', 'APAC ex CN'], ['cn', 'CN'], ['es', 'España'],
  ['adtech', 'AdTech'], ['adnews', 'AdTech news'], ['evc', 'Entravision'], ['cash', 'Cash & bonds'], ['compare', 'Side by side'], ['dives', 'Deep dives']];
// Four tabs stay on the bar; everything else sits under "More", grouped.
var MAIN_TABS = ['news', 'markets', 'global', 'macro'];
var MORE_GROUPS = [['Regions', ['eu', 'apac', 'cn', 'es']], ['Ad-tech', ['adtech', 'adnews', 'evc']], ['Analysis', ['cash', 'compare', 'dives']]];
function tabById(id) { return TOP_TABS.filter(function (t) { return t[0] === id; })[0]; }
function inTab(t, view) { return t[2] ? t[2].some(function (s) { return s[0] === view; }) : t[0] === view; }
var VIEWS = [['news', 'News'], ['global', 'Global markets'], ['macro', 'US macro'], ['markets', 'Markets'], ['reentry', 'Re-entry'], ['spill', 'Spillover'], ['eu', 'EU'], ['apac', 'APAC ex CN'], ['cn', 'CN'], ['es', 'España'], ['adtech', 'AdTech'], ['adnews', 'AdTech news'], ['evc', 'Entravision'], ['cash', 'Cash & bonds'], ['compare', 'Side by side'], ['dives', 'Deep dives']];
function perValue(S) { return S.win === 'all' ? (S.start === '2022' ? 'all22' : 'all25') : S.win; }
// The chosen period is kept in this browser, so a reload does not undo it. Storage can be missing or refuse: then nothing is kept.
function keepPeriod(S) { try { localStorage.setItem('acm.period', JSON.stringify({ v: perValue(S), from: S.from || '' })); } catch (e) {} }
function keptPeriod() {
  try { var k = JSON.parse(localStorage.getItem('acm.period') || 'null'); return k && PER_OPTS.some(function (o) { return o[0] === k.v; }) ? k : null; } catch (e) { return null; }
}
// In the last-session view the charts keep ten sessions on screen, so that one day can be read in context.
function chNote(S) { return LIVE && S.win === 'y' ? ' The chart shows the last ten sessions; changes are measured from the close before the last one.' : ''; }
// Tabs whose content is read on its own dates and does not follow the Period menu.
function perUnused(S) { return !S.all && (S.view === 'reentry' || S.view === 'macro'); }
function perState(v) { return v === 'all22' ? { win: 'all', start: '2022' } : v === 'all25' ? { win: 'all', start: '2025' } : { win: v }; }
function isoShift(iso, months) {
  var d = new Date(iso + 'T00:00:00Z'), day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - months);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.toISOString().slice(0, 10);
}
function lastClose() { return LIVE ? pxDate() : '2026-12-08'; }
function sellOff() { return LIVE && LIVE.ai && (LIVE.ai.start || LIVE.ai.peak) ? (LIVE.ai.start || LIVE.ai.peak) : '2026-10-06'; }
function cuFrom(S) { return S.from || isoShift(lastClose(), 2); }
// Which periods the loaded data file can serve: files written before 9 Dec 2026 lack the longer ones.
function perOk(id) {
  if (!LIVE) return id !== 'cu';
  var c = LIVE.companies[0], a = LIVE.assets && LIVE.assets.filter(function (x) { return x.grp === 'bank'; })[0];
  if (id === 'm3' || id === 'm6' || id === 'y1') return !!c && c.ch[id] !== undefined;
  if (id === 'so') return !!c && c.ch.so !== undefined;
  if (id === 'cu') return !!a && !!a.weekly;
  return true;
}
// The first day a period covers: the change is measured from the last close on or before it.
function lStartDate(S) {
  var w = S.win;
  return w === 'q' ? LIVE.quarter_start : w === 'ytd' ? LIVE.year_start : w === 'so' ? sellOff() : w === 'cu' ? cuFrom(S)
    : w === 'm3' ? isoShift(lastClose(), 3) : w === 'm6' ? isoShift(lastClose(), 6) : w === 'y1' ? isoShift(lastClose(), 12) : S.start === '2022' ? '2022-11-30' : '2024-12-31';
}
// Daily closes are kept for 70 sessions; a period that starts earlier is drawn from weekly closes.
var DAILY_AT = null, DAILY_FROM = '';
function dailyFrom() {
  if (DAILY_AT !== LIVE.asof_utc) { DAILY_FROM = LIVE.companies.reduce(function (a, c) { return c.daily.length && c.daily[0][0] > a ? c.daily[0][0] : a; }, ''); DAILY_AT = LIVE.asof_utc; }
  return DAILY_FROM;
}
function isDaily(S) {
  var w = S.win;
  if (w === 'y' || w === 'w' || w === 'm' || w === 'q') return true;
  if (w === 'm3' || w === 'so' || w === 'cu') return dailyFrom() <= lStartDate(S);
  return false;
}
// The date shown as the start of a weekly path (the point that reads 100).
function baseLabel(S) { return S.win === 'ytd' ? prevDay(LIVE.year_start) : S.win === 'all' ? (S.start === '2022' ? '2022-11-30' : '2024-12-31') : lStartDate(S); }
function perWords(S) {
  var so = ldate(sellOff(), false), cu = ldate(cuFrom(S)), st = S.start === '2022';
  var T = {
    y: { per: 'in the last session', lab: 'last session', span: 'the last session', since: 'since the previous session', tin: 'in the last session', news: 'in the last day', paths: 'the last 10 sessions, with the latest one in bold' },
    w: { per: 'over the past week', lab: 'last 7 days', span: 'the last 7 days', since: 'in 7 days', tin: 'in 7 days', news: 'in the last week', paths: 'the last 5 sessions' },
    m: { per: 'over the past month', lab: 'last 30 days', span: 'the last 30 days', since: 'in 30 days', tin: 'in 30 days', news: 'in the last month', paths: 'the last 21 sessions' },
    m3: { per: 'over the past three months', lab: 'last 3 months', span: 'the last 3 months', since: 'in 3 months', tin: 'in 3 months', news: 'in the last three months', paths: 'the last 3 months' },
    m6: { per: 'over the past six months', lab: 'last 6 months', span: 'the last 6 months', since: 'in 6 months', tin: 'in 6 months', news: 'in the last six months', paths: 'the last 6 months' },
    y1: { per: 'over the past year', lab: 'last 12 months', span: 'the last 12 months', since: 'in 12 months', tin: 'in 12 months', news: 'in the last year', paths: 'the last 12 months' },
    q: { per: 'this quarter', lab: 'quarter to date', span: 'the quarter to date', since: 'this quarter', tin: 'this quarter', news: 'this quarter', paths: 'the quarter to date' },
    ytd: { per: 'this year', lab: 'year to date', span: 'the year to date', since: 'this year', tin: 'this year', news: 'this year', paths: 'the year to date' },
    so: { per: 'since the sell-off began on ' + so, lab: 'since the sell-off began on ' + so, span: 'the sell-off since ' + so, since: 'since the sell-off began', tin: 'since the sell-off began', news: 'since the sell-off began', paths: 'the sell-off since ' + so },
    all: { per: 'since ' + (st ? 'November 2022' : 'January 2025'), lab: 'since ' + (st ? '30 Nov 2022' : '1 Jan 2025'), span: 'the whole cycle', since: 'since the cycle began', tin: 'since the cycle began', news: 'in the archive', paths: 'the cycle' },
    cu: { per: 'since ' + cu, lab: 'since ' + cu, span: 'the period since ' + cu, since: 'since ' + cu, tin: 'since ' + cu, news: 'since ' + cu, paths: 'the period since ' + cu }
  };
  return T[S.win] || T.y;
}
function perTxt(S) { return perWords(S).per; }
// The sample views have figures for six periods only; a longer or custom one borrows the nearest.
function sampleKey(w) { return { m3: 'q', so: 'q', m6: 'ytd', y1: 'ytd', cu: 'ytd' }[w] || w; }

// Change since a date, from the closes the data file carries: daily ones when they reach that far, else the weekly close before the date.
function chSince(lv, from) {
  var d = lv.daily, w = lv.weekly, base = null, last = null, i;
  if (d && d.length && d[0][0] <= from) { for (i = 0; i < d.length && d[i][0] <= from; i++) base = d[i][1]; last = d[d.length - 1][1]; }
  else if (w && w.length) { for (i = 0; i < w.length && w[i][0] <= from; i++) base = w[i][1]; if (base == null) base = w[0][1]; last = w[w.length - 1][1]; }
  return base && last ? +((last / base - 1) * 100).toFixed(2) : null;
}
function applyCustom(S) {
  if (!LIVE || S.win !== 'cu') return;
  var from = cuFrom(S);
  if (LIVE._cu === from) return;
  LIVE.companies.forEach(function (c) { c.ch.cu = chSince(c, from); });
  (LIVE.assets || []).forEach(function (a) { a.ch.cu = chSince(a, from); });
  var g = LIVE.gauges && LIVE.gauges.semis_vs_spx; if (g) g.ch.cu = chSince({ daily: g.daily }, from);
  LIVE._cu = from;
}

// ---------- tabs and toggles ----------
// Each tab has its own address (…#us-macro), so a reload, a bookmark and the Back button keep the reader's place.
// The names differ from the ids of the sections on purpose: the browser must not scroll to them by itself.
var HASH = { global: 'global-markets', adnews: 'adtech-news', adtech: 'adtech', spill: 'spillover', reentry: 're-entry', markets: 'ai-markets', evc: 'entravision', cash: 'cash-bonds', compare: 'side-by-side', dives: 'deep-dives', macro: 'us-macro', news: 'ai-news', eu: 'eu-markets', apac: 'apac-ex-cn', cn: 'china', es: 'espana' };
function viewOfHash() { var h = '', k; try { h = (location.hash || '').replace(/^#/, ''); } catch (e) {} for (k in HASH) if (HASH[k] === h) return k; return null; }
function setHash(v) { try { if (viewOfHash() !== v) location.hash = HASH[v]; } catch (e) {} }
function setView(v, extra) {
  var all = C.state.all;
  C.setState(Object.assign({ view: v, nav: false }, extra || {}));
  if (all) { jumpTo(v); return; }
  setHash(v);
  var band = document.querySelector('header.band'), top = band ? band.offsetHeight : 0;
  if (window.scrollY > top) window.scrollTo(0, top);      // the bar is stuck: start the new tab from its top
}
var PRINTING = false;      // while the browser prints, every toggle of the open tab is open
function togOpen(S, id) { return !!S.all || PRINTING || (S.open[id] !== undefined ? !!S.open[id] : !!S.oa[id.split(':')[0]]); }
// A named toggle: the row says what is inside and shows one figure from it; the body is built only when it is open.
function tog(S, id, title, teaser, body) {
  var open = togOpen(S, id);
  return '<details class="tog"' + (open ? ' open' : '') + '><summary data-tog="' + id + '" data-k="tog-' + id + '"><span class="tog-t">' + title + '</span>' + (teaser ? '<span class="tog-s">' + teaser + '</span>' : '') + '</summary>' +
    (open ? '<div class="tog-b">' + body() + '</div>' : '') + '</details>';
}
function togs(list) { return '<div class="togs">' + list.join('') + '</div>'; }
function flipTog(id) { var o = Object.assign({}, C.state.open); o[id] = !togOpen(C.state, id); C.setState({ open: o }); }
function openAllBtn(S, view) {
  if (S.all) return '';
  var on = !!S.oa[view];
  return btn(function () { var oa = Object.assign({}, C.state.oa), o = {}; oa[view] = !on; Object.keys(C.state.open).forEach(function (k) { if (k.split(':')[0] !== view) o[k] = C.state.open[k]; }); C.setState({ oa: oa, open: o }); }, 'b b-s oa', on ? 'Close all' : 'Open all', 'openall', on);
}
// Section heading: title, provenance tags, and on the right what the period does here and the open-all button.
function secHead(S, view, title, tags, o) {
  o = o || {};
  var note = o.fixed ? '<span class="rng">' + o.fixed + '</span>' : o.rng ? '<span class="rng">Period: ' + o.rng + '</span>' : '';
  return '<div class="sh"><h2>' + title + '</h2>' + (tags || '') + '<span class="sh-r">' + note + (o.noToggle ? '' : openAllBtn(S, view)) + '</span></div>';
}
