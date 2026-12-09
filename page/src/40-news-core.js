// News feed helpers (./data/news.json).
function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function safeUrl(u) { return /^https?:\/\//i.test(u || '') ? esc(u) : '#'; }
function pdt(iso) { return Date.parse(/T\d\d:\d\dZ$/.test(iso) ? iso.replace('Z', ':00Z') : iso); }
function ago(iso, ref) {
  var t = pdt(iso), h = Math.max(0, (ref - t) / 3600000);
  if (h < 1) return Math.max(1, Math.round(h * 60)) + ' min ago';
  if (h < 36) return Math.round(h) + ' h ago';
  var d = new Date(t); return d.getUTCDate() + ' ' + MONS[d.getUTCMonth()] + (d.getUTCFullYear() !== new Date(ref).getUTCFullYear() ? ' ' + d.getUTCFullYear() : '');
}
var NL = ['Chips', 'Infrastructure', 'Energy', 'Models', 'Applications', 'Macro'], NR = ['US', 'Europe', 'China/HK', 'Asia ex-CN'];
// Headlines that pitch a stock (what to buy, how to trade, price predictions) are not shown: this page is analysis, not advice.
var TIP = /how to (trade|invest|buy)|price prediction|stock forecast|stocks? (i.d|to) (buy|watch)|i.d (buy|invest in)|could soar|^move over\b|should you buy|\bpicks? for\b|^prediction:|^not \w+\. not \w+\.|stocks? for investors|in these \d+ stocks/i;
function tipLike(t) { return TIP.test(t || ''); }
function newsPool(S) {
  var ref = Date.parse(NEWS.asof_utc), day = 86400000, from = {
    y: ref - 1.5 * day, w: ref - 7 * day, m: ref - 30 * day, m3: ref - 91 * day, m6: ref - 182 * day, y1: ref - 365 * day,
    q: Date.parse((LIVE ? LIVE.quarter_start : '2026-10-01') + 'T00:00Z'), ytd: Date.parse((LIVE ? LIVE.year_start : '2026-01-01') + 'T00:00Z'),
    so: Date.parse(sellOff() + 'T00:00Z'), cu: Date.parse(cuFrom(S) + 'T00:00Z'),
    all: Date.parse((S.start === '2022' ? '2022-11-30' : '2025-01-01') + 'T00:00Z') }[S.win];
  var hl = { y: 1, w: 6, m: 20, m3: 40, m6: 60, y1: 90, q: 40, ytd: 90, so: 40, cu: 60, all: 180 }[S.win];
  return NEWS.items.filter(function (i) { return !/^sponsored\b/i.test(i.title) && !tipLike(i.title) && pdt(i.date) >= from; }).map(function (i) {
    var age = (ref - pdt(i.date)) / day;
    return { i: i, s: i.rel * (0.4 + 0.6 * Math.exp(-age / hl)) * (i.tier === 3 ? 0.5 : 1) * (i.fin ? 1.25 : 1) };
  }).sort(function (a, b) { return b.s - a.s; });
}
