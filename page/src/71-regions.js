// Regional markets: EU, Asia-Pacific without China, China, Spain. Read from the `regions` block of latest.json
// (Yahoo closes in local currency, FRED/OECD monthly 10-year yields). The Period menu applies, as on AI Markets.
var REG_TABS = [['eu', 'EU'], ['apac', 'APAC ex CN'], ['cn', 'CN'], ['es', 'España']];
var regionSection = (function () {
  var FULL = { eu: 'European Union', apac: 'Asia-Pacific without China', cn: 'China and Hong Kong', es: 'Spain' };
  var FXK = { eu: 'EURUSD=X', apac: 'JPY=X', cn: 'CNY=X', es: 'EURUSD=X' };
  function R(id) { return LIVE && LIVE.regions && LIVE.regions[id] && LIVE.regions[id].items && LIVE.regions[id].items.length ? LIVE.regions[id] : null; }
  function d1(x) { return x == null ? null : Math.abs(x) >= 100 ? 0 : 1; }
  function pc(x) { return x == null ? '–' : chg(x, d1(x)); }
  function pct(x) { return x == null ? '–' : num(x, d1(x)); }
  // the series the period is read from: daily closes when they reach back far enough, weekly closes otherwise
  function src(x, S) { var st = lStartDate(S); return isDaily(S) && x.daily && x.daily.length && x.daily[0][0] <= st ? x.daily : (x.weekly || x.daily || []); }
  // change over the chosen period; windows the job computes come from the file, the others from the closes
  function pch(x, S) {
    var k = lkey(S);
    if (k !== 'so' && k !== 'cu' && x.ch && x.ch[k] !== undefined) return x.ch[k];
    var s = src(x, S), st = lStartDate(S), b = null;
    for (var i = 0; i < s.length; i++) { if (s[i][0] <= st) b = s[i]; else break; }
    if (!b || !s.length || !b[1]) return null;
    return Math.round((s[s.length - 1][1] / b[1] - 1) * 10000) / 100;
  }
  function path(x, S) { return lSlice(x.daily || [], x.weekly || null, S); }
  function lastDate(G) { return G.items.reduce(function (a, x) { return x.last_date > a ? x.last_date : a; }, ''); }
  function byGrp(G, g) { return G.items.filter(function (x) { return x.grp === g; }); }
  function rank(list, S) { return list.map(function (x) { return { x: x, v: pch(x, S) }; }).filter(function (r) { return r.v != null; }).sort(function (a, b) { return b.v - a.v; }); }
  function bars(rows) { return dbars(rows.map(function (r) { return { l: esc(r.x.name), v: r.v, t: pct(r.v) }; }), { lw: 170, vw: 64 }); }
  function short(n) { return String(n).replace(/\s*\(.*\)$/, ''); }

  // several indexes on one chart: the lead index sets the dates, the others are read on or before each of them; all start at 100
  function idxOpt(list, S) {
    var k = tok(), cols = [k.c1, k.c2, k.c3, k.cx, k.ink3, k.warm, k.neutral];
    var base = path(list[0], S), dates = base.map(function (p) { return p[0]; });
    var series = list.map(function (x, j) {
      var p = path(x, S), out = [], i = 0, cur = null, b = null;
      dates.forEach(function (d) { while (i < p.length && p[i][0] <= d) { cur = p[i][1]; i++; } if (b == null && cur != null) b = cur; out.push(cur == null || !b ? null : +(cur / b * 100).toFixed(2)); });
      return { name: short(x.name), data: out, color: cols[j % cols.length], width: j ? 1.5 : 2.5, dot: !j };
    });
    var lo = 1e9, hi = -1e9; series.forEach(function (r) { r.data.forEach(function (v) { if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }); });
    var yr = niceRange(Math.min(lo, 100), Math.max(hi, 100), 0.06), daily = isDaily(S);
    return lineOpt({ x: dates.map(daily ? dShort : dMon), xl: dates.map(function (d) { return ldate(d); }), ticks: ticks(dates.length, 5), min: yr[0], max: yr[1], step: yr[2],
      yfmt: function (y) { return num(y - 100, 0); }, vfmt: function (y) { return num(y - 100); }, series: series, refs: [{ y: 100 }] });
  }
  function rateOpt(rates) {
    var k = tok(), cols = [k.c1, k.c2, k.c3, k.cx, k.warm], set = {};
    rates.forEach(function (r) { r.monthly.forEach(function (p) { set[p[0]] = 1; }); });
    var months = Object.keys(set).sort();
    var series = rates.map(function (r, j) { var m = {}; r.monthly.forEach(function (p) { m[p[0]] = p[1]; }); return { name: r.name, data: months.map(function (x) { return m[x] == null ? null : m[x]; }), color: cols[j % cols.length], width: j ? 1.5 : 2.25, dot: true }; });
    var lo = 1e9, hi = -1e9; series.forEach(function (r) { r.data.forEach(function (v) { if (v != null) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }); });
    var yr = niceRange(lo, hi, 0.08);
    return lineOpt({ x: months.map(function (m) { return dMon(m + '-01'); }), ticks: ticks(months.length, 5), min: yr[0], max: yr[1], step: yr[2],
      yfmt: function (y) { return y.toFixed(1) + '%'; }, vfmt: function (y) { return y.toFixed(2) + '%'; }, series: series });
  }

  return function (S, v, id) {
    var G = R(id), name = (REG_TABS.filter(function (t) { return t[0] === id; })[0] || [id, id])[1];
    var h = '<section class="sec wrap" id="' + id + '">';
    if (!G) {
      return h + secHead(S, id, name, tag('sample', 'No data yet'), { noToggle: true }) + '<p class="note">The ' + FULL[id] + ' block arrives with the next daily update of the data file (9:00 Berlin, Monday to Saturday). Nothing on this tab is estimated in the meantime.</p></section>';
    }
    var per = perTxt(S), wl = v.winLabel, ld = lastDate(G);
    var idx = byGrp(G, 'idx'), funds = byGrp(G, 'fund'), cos = byGrp(G, 'stock'), fxs = byGrp(G, 'fx');
    var lead = G.items.filter(function (x) { return x.sym === G.lead; })[0] || idx[0] || G.items[0];
    var lc = pch(lead, S), rc = rank(cos, S), ups = rc.filter(function (r) { return r.v > 0; }).length, br = G.breadth || {};
    h += secHead(S, id, name, tag('live', 'Live, closes to ' + ldate(ld)), { rng: v.winRange });
    h += '<div class="stack"><div class="stack-s">';
    h += '<h3 class="ft lead">' + esc(short(lead.name)) + ' ' + (lc == null ? 'has no reading' : (lc >= 0 ? 'up ' : 'down ') + fx(lc, d1(lc)) + '%') + ' ' + per +
      (br.n ? '; ' + br.above + ' of its ' + br.n + ' largest companies trade above their 200-session average' : '') + '</h3>';
    if (rc.length) h += '<p class="fs fs-l">' + ups + ' of ' + rc.length + ' large companies rose ' + per + '. Best: ' + esc(rc[0].x.name) + ' (' + pct(rc[0].v) + '). Worst: ' + esc(rc[rc.length - 1].x.name) + ' (' + pct(rc[rc.length - 1].v) + '). Local currency, dividends included where Yahoo has them.</p>';
    // KPIs
    var K = [];
    K.push({ l: short(lead.name), v: pct(lc), s: wl, sp: path(lead, S).map(function (p) { return p[1]; }) });
    K.push({ l: short(lead.name) + ', year to date', v: pct(lead.ch && lead.ch.ytd), s: 'and ' + pct(lead.ch && lead.ch.y1) + ' in 1 year' });
    K.push({ l: 'From the 52-week high', v: pct(lead.dd), s: lead.hi_date ? 'high on ' + ldate(lead.hi_date) : '' });
    if (br.n) K.push({ l: 'Above 200-session average', v: Math.round(br.above / br.n * 100) + '%', s: br.above + ' of ' + br.n + ' companies', meter: Math.round(br.above / br.n * 100) });
    if (G.pe_median != null) K.push({ l: 'Median P/E, largest companies', v: G.pe_median.toFixed(1) + '×', s: 'trailing earnings, Yahoo' });
    var rt = G.rates || [];
    if (id === 'es' && rt.length >= 2 && rt[0].key === 'es') K.push({ l: 'Spain over Germany, 10 years', v: Math.round((rt[0].last - rt[1].last) * 100) + ' bp', s: 'Spain ' + rt[0].last.toFixed(2) + '%, ' + dMon(rt[0].date + '-01') });
    else if (rt.length) K.push({ l: rt[0].name + ' 10-year yield', v: rt[0].last.toFixed(2) + '%', s: (rt[0].y1 == null ? '' : num(rt[0].y1 * 100, 0, ' bp') + ' in 1 year, ') + dMon(rt[0].date + '-01') });
    var fxr = G.items.filter(function (x) { return x.sym === FXK[id]; })[0];
    if (fxr && K.length < 6) K.push({ l: short(fxr.name), v: fxr.last.toFixed(fxr.last >= 100 ? 1 : 4), s: pct(pch(fxr, S)) + ' ' + per, sp: path(fxr, S).map(function (p) { return p[1]; }) });
    h += '<dl class="kpis kpis-l">' + each(K, function (x) {
      return '<div class="kpi"><dt>' + esc(x.l) + '</dt><dd>' + x.v + '</dd><small>' + (x.s || '&nbsp;') + '</small>' + (x.meter != null ? '<div class="meter"><i style="width:' + x.meter + '%"></i></div>' : x.sp ? spark(x.sp) : '') + '</div>';
    }) + '</dl>';
    h += '<p class="note">The first figure and the currency follow the period; the others show the latest reading. Indexes and companies close on their own exchange calendars.</p></div>';

    // 1. indexes on one chart
    if (idx.length) {
      var ri = rank(idx, S), ttl = ri.length > 1 ? esc(short(ri[0].x.name)) + ' led ' + per + ' (' + pct(ri[0].v) + '); ' + esc(short(ri[ri.length - 1].x.name)) + ' trailed (' + pct(ri[ri.length - 1].v) + ')' : esc(short(idx[0].name)) + ' ' + pct(ri.length ? ri[0].v : null) + ' ' + per;
      var paths = idx.map(function (x) { return { x: x, p: path(x, S) }; }).filter(function (o) { return o.p.length > 1; });
      if (paths.length) {
        var list = [lead].concat(paths.map(function (o) { return o.x; }).filter(function (x) { return x !== lead; }));
        h += fig('rg-' + id + '-idx', ttl, { big: 1, h: 300, sub: 'Main indexes in local currency, rebased to 0% at the start of the period.' + chNote(S), opt: function () { return idxOpt(list, S); }, legend: list.map(function (x, j) { var k = tok(); return [esc(short(x.name)), [k.c1, k.c2, k.c3, k.cx, k.ink3, k.warm, k.neutral][j % 7]]; }),
          tbl: { head: ['Index', [wl, 'r'], ['Year to date', 'r'], ['1 year', 'r']], rows: ri.map(function (r) { return [esc(r.x.name), pc(r.v), pc(r.x.ch.ytd), pc(r.x.ch.y1)]; }) } });
      }
    }
    // 2. companies, best to worst
    if (rc.length) {
      h += '<figure class="fig"><figcaption class="fig-h"><h4 class="ft">' + ups + ' of ' + rc.length + ' large companies rose ' + per + '; ' + esc(rc[0].x.name) + ' led, ' + esc(rc[rc.length - 1].x.name) + ' lagged</h4>' +
        '<p class="fs">Change ' + per + ', local currency.</p></figcaption>' + bars(rc) + '</figure>';
    }
    // 3. sector or country funds
    if (funds.length) {
      var rf = rank(funds, S), what = id === 'eu' ? 'sector' : 'fund';
      if (rf.length > 1) h += '<figure class="fig"><figcaption class="fig-h"><h4 class="ft">' + (id === 'eu' ? 'By sector: ' : 'By fund: ') + esc(short(rf[0].x.name)) + ' did best ' + per + ' (' + pct(rf[0].v) + '), ' + esc(short(rf[rf.length - 1].x.name)) + ' worst (' + pct(rf[rf.length - 1].v) + ')</h4>' +
        '<p class="fs">' + (id === 'eu' ? 'STOXX Europe 600 sector funds (iShares, Xetra), in euros.' : 'Exchange-traded ' + what + 's; those marked USD are in dollars, so they include the currency move.') + '</p></figcaption>' + bars(rf) + '</figure>';
    }
    h += '</div>';

    // the detail, in toggles
    var T = [];
    T.push(tog(S, id + ':cos', 'Largest companies: change, valuation and dividend', cos.length + ' companies; median P/E ' + (G.pe_median == null ? '–' : G.pe_median.toFixed(1) + '×'), function () {
      var rows = cos.slice().sort(function (a, b) { return (b.mcap || 0) - (a.mcap || 0); }).map(function (x) {
        return [esc(x.name), esc(x.sector || ''), pc(pch(x, S)), pc(x.ch.ytd), pc(x.ch.y1), pc(x.ma200), pc(x.dd), x.pe == null ? '–' : x.pe.toFixed(1) + '×', x.fpe == null ? '–' : x.fpe.toFixed(1) + '×', x.dy == null ? '–' : x.dy.toFixed(1) + '%'];
      });
      return table(['Company', 'Sector', [wl, 'r'], ['Year to date', 'r'], ['1 year', 'r'], ['Against 200-session average', 'r'], ['From 52-week high', 'r'], ['P/E', 'r'], ['Forward P/E', 'r'], ['Dividend yield', 'r']], rows, { min: 920 }) +
        '<p class="note">Sorted by market value. P/E, forward P/E and dividend yield as Yahoo Finance reports them on the day of the update; a dash means Yahoo has no figure.</p>';
    }));
    T.push(tog(S, id + ':idx', 'Indexes and funds: every window', (idx.length + funds.length) + ' series', function () {
      var mx = 1, rows = [];
      idx.concat(funds).forEach(function (x) { ['w', 'm', 'ytd', 'y1'].forEach(function (k) { if (x.ch[k] != null) mx = Math.max(mx, Math.abs(x.ch[k])); }); });
      function cell(x) { return x == null ? '<td class="na">–</td>' : '<td style="' + tint(x, mx) + '">' + num(x, d1(x)) + '</td>'; }
      [['Indexes', idx], [id === 'eu' ? 'Sectors' : 'Funds', funds]].forEach(function (g) {
        if (!g[1].length) return;
        rows.push('<tr class="grp"><th colspan="10" scope="colgroup">' + g[0] + '</th></tr>');
        g[1].forEach(function (x) { rows.push('<tr><th class="l" scope="row">' + esc(x.name) + '</th>' + cell(pch(x, S)) + cell(x.ch.w) + cell(x.ch.m) + cell(x.ch.ytd) + cell(x.ch.y1) + '<td>' + pct(x.ma200) + '</td><td>' + pct(x.dd) + '</td><td>' + (x.vol == null ? '–' : x.vol.toFixed(0) + '%') + '</td><td>' + (x.c52 == null ? '–' : x.c52.toFixed(2)) + '</td></tr>'); });
      });
      return '<div class="tw"><table class="heat" style="--min:860px"><thead><tr><th class="l" scope="col">Series</th><th scope="col">' + wl + '</th><th scope="col">7 days</th><th scope="col">30 days</th><th scope="col">Year to date</th><th scope="col">1 year</th><th scope="col">Against 200-session average</th><th scope="col">From 52-week high</th><th scope="col">Volatility, 1 year</th><th scope="col">Correlation with AI basket</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>' +
        '<p class="note">Changes in per cent, local currency. Volatility: weekly changes over 52 weeks, annualised. Correlation: weekly changes against the 84-stock AI basket over 52 weeks.</p>';
    }));
    if (rt.length) {
      var hiR = rt.slice().sort(function (a, b) { return b.last - a.last; });
      T.push(tog(S, id + ':rates', '10-year government yields', hiR[0].name + ' ' + hiR[0].last.toFixed(2) + '%' + (hiR.length > 1 ? ', ' + hiR[hiR.length - 1].name + ' ' + hiR[hiR.length - 1].last.toFixed(2) + '%' : ''), function () {
        var t = hiR.length > 1 ? hiR[0].name + ' pays the most (' + hiR[0].last.toFixed(2) + '%), ' + hiR[hiR.length - 1].name + ' the least (' + hiR[hiR.length - 1].last.toFixed(2) + '%)' : rt[0].name + ' pays ' + rt[0].last.toFixed(2) + '%';
        return fig('rg-' + id + '-rates', t, { h: 240, sub: 'Monthly averages, OECD via FRED. Latest month: ' + dMon(rt[0].date + '-01') + '.', opt: function () { return rateOpt(rt); },
          legend: rt.map(function (r, j) { var k = tok(); return [r.name, [k.c1, k.c2, k.c3, k.cx, k.warm][j % 5]]; }),
          tbl: { head: ['Country', ['Latest', 'r'], ['Change in 1 year', 'r'], ['Month', 'r'], ['FRED series', 'r']], rows: rt.map(function (r) { return [r.name, r.last.toFixed(2) + '%', r.y1 == null ? '–' : num(r.y1 * 100, 0, ' bp'), dMon(r.date + '-01'), r.id]; }) } });
      }));
    }
    if (fxs.length) T.push(tog(S, id + ':fx', 'Exchange rates of the region', fxs.map(function (x) { return short(x.name) + ' ' + pct(pch(x, S)); }).join('; '), function () {
      return table(['Rate', ['Last', 'r'], [wl, 'r'], ['Year to date', 'r'], ['1 year', 'r'], ['Date', 'r']], fxs.map(function (x) {
        return [esc(x.name), x.last.toFixed(x.last >= 100 ? 2 : 4), pct(pch(x, S)), pct(x.ch.ytd), pct(x.ch.y1), ldate(x.last_date)]; })) +
        '<p class="note">A rise means the first currency named buys more of the second: for "yen per dollar", a rise is a weaker yen.</p>';
    }));
    h += togs(T);
    h += '<p class="note">Sources: closes from Yahoo Finance (sessions before the day of the update, local currency, adjusted for dividends where Yahoo has them); 10-year yields from the OECD via FRED, monthly' + (id === 'cn' ? ' (China has no free source the daily job can read, so its yield is left out rather than estimated)' : '') + '; valuation from Yahoo Finance on the day of the update. Data to ' + ldate(ld) + ', file written ' + LIVE.asof_utc.slice(0, 16).replace('T', ' ') + ' UTC. Informational, not investment advice.</p>';
    return h + '</section>';
  };
})();
