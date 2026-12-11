// AI chain pulse: one card per layer of the value chain (raw materials to applications) with its week and month,
// a three-month line and a one-word reading; then week against month for every layer, and every window in one table.
// Equal-weight averages of the stocks in the basket, local currency, dividends included (the same rule as the rest of AI Markets).
var AI_CHAIN = [['mat', 'Raw materials'], ['pow', 'Power & cooling'], ['eqp', 'Chip equipment'], ['fab', 'Foundry'], ['des', 'Chip design & memory'],
  ['net', 'Network & servers'], ['dc', 'Data centres & neoclouds'], ['hyp', 'Hyperscalers'], ['app', 'Applications']];
var aiPulse = (function () {
  // the four readings: what the week does to the month
  var PULSE = { up: ['Rising', 'cool', 'up over the week and the month'], cool: ['Cooling', 'warm', 'up over the month, down this week'],
    reb: ['Rebounding', 'mute', 'down over the month, up this week'], down: ['Falling', 'alarm', 'down over the week and the month'] };
  function mean(a) { a = a.filter(function (x) { return x != null && isFinite(x); }); return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : null; }
  function d1(x) { return Math.abs(x) >= 100 ? 0 : 1; }
  function pc(x) { return x == null ? '–' : num(x, d1(x)); }
  // a stock's change over the chosen period: from the file when the job computes that window, otherwise from its closes
  function per(c, S) {
    var k = lkey(S);
    if (c.ch && c.ch[k] !== undefined && c.ch[k] !== null) return c.ch[k];
    var src = isDaily(S) && c.daily.length && c.daily[0][0] <= lStartDate(S) ? c.daily : c.weekly, st = lStartDate(S), b = null;
    for (var i = 0; i < src.length; i++) { if (src[i][0] <= st) b = src[i][1]; else break; }
    return b ? (c.last / b - 1) * 100 : null;
  }
  // equal-weight line over the daily closes the file keeps (about three months): each stock rebased to 100 on the first common date
  function line(cos) {
    var g0 = cos.map(function (c) { return c.daily.length ? c.daily[0][0] : '9999'; }).sort().pop(), set = {};
    cos.forEach(function (c) { c.daily.forEach(function (p) { if (p[0] >= g0) set[p[0]] = 1; }); });
    var grid = Object.keys(set).sort();
    var rows = cos.map(function (c) {
      var j = 0, b = null, cur = null;
      return grid.map(function (d) { while (j < c.daily.length && c.daily[j][0] <= d) { cur = c.daily[j][1]; j++; } if (b == null) b = cur; return cur && b ? cur / b * 100 : null; });
    });
    return grid.map(function (_, t) { return mean(rows.map(function (r) { return r[t]; })); });
  }
  function layers(S) {
    return AI_CHAIN.map(function (L) {
      var cos = LIVE.companies.filter(function (c) { return c.sub === L[0]; });
      if (!cos.length) return null;
      function w(k) { return mean(cos.map(function (c) { return c.ch[k]; })); }
      var r = { id: L[0], name: L[1], n: cos.length, d: w('y'), w: w('w'), m: w('m'), m3: w('m3'), m6: w('m6'), ytd: w('ytd'), y1: w('y1'), all22: w('all22'),
        p: mean(cos.map(function (c) { return per(c, S); })), above: cos.filter(function (c) { return c.ma200 != null && c.ma200 > 0; }).length,
        maN: cos.filter(function (c) { return c.ma200 != null; }).length, line: line(cos) };
      r.pulse = r.w == null || r.m == null ? null : r.m >= 0 ? (r.w >= 0 ? 'up' : 'cool') : (r.w >= 0 ? 'reb' : 'down');
      return r;
    }).filter(Boolean);
  }
  function barsOpt(Ls) {
    var k = tok();
    return colOpt({ x: Ls.map(function (l) { return l.name.replace('Data centres & neoclouds', 'Data centres').replace('Chip design & memory', 'Design & memory'); }),
      series: [{ name: '1 week', data: Ls.map(function (l) { return l.w == null ? null : +l.w.toFixed(2); }), color: k.c1 }, { name: '1 month', data: Ls.map(function (l) { return l.m == null ? null : +l.m.toFixed(2); }), color: k.cx }],
      yfmt: function (y) { return num(y, 0); }, vfmt: function (y) { return y == null ? '–' : num(y, 1); }, refs: [{ y: 0, solid: true }] });
  }

  return function (S, v) {
    if (!LIVE || !LIVE.companies || !LIVE.companies.length || !LIVE.companies[0].daily) return '';
    var Ls = layers(S); if (!Ls.length) return '';
    var cnt = { up: 0, cool: 0, reb: 0, down: 0 }; Ls.forEach(function (l) { if (l.pulse) cnt[l.pulse]++; });
    var byM = Ls.filter(function (l) { return l.m != null; }).sort(function (a, b) { return b.m - a.m; }), wDown = Ls.filter(function (l) { return l.w != null && l.w < 0; }).length;
    var h = '<div class="stack-s pulse-w"><h3 class="ft ft-l">AI chain pulse: ' + wDown + ' of ' + Ls.length + ' layers fell over the week; ' + esc(byM[0].name.toLowerCase()) + ' leads the month (' + pc(byM[0].m) + '), ' +
      esc(byM[byM.length - 1].name.toLowerCase()) + ' trails (' + pc(byM[byM.length - 1].m) + ')</h3>';
    h += '<p class="fs">Each layer of the value chain, from raw materials to applications: equal-weight average of its stocks in the basket, local currency, dividends included. ' +
      'The reading compares the week with the month: ' + each(['up', 'cool', 'reb', 'down'], function (p, i) { return (i ? ', ' : '') + '<b>' + PULSE[p][0].toLowerCase() + '</b> ' + PULSE[p][2] + ' (' + cnt[p] + ')'; }) + '. The line is the last three months of daily closes.</p></div>';
    h += '<div class="pulse">' + each(Ls, function (l) {
      var P = l.pulse ? PULSE[l.pulse] : null;
      return '<div class="pc"><div class="pc-h">' + btn(function () { openDive({ tab: 'layers', layer: { mat: 'energy', pow: 'energy', eqp: 'chips', fab: 'chips', des: 'chips', net: 'infra', dc: 'infra', hyp: 'infra', app: 'apps' }[l.id] }); }, 'lk', esc(l.name), 'pc-' + l.id) +
        '<span>' + l.n + ' stocks</span></div>' +
        '<div class="pc-v"><div><small>Week</small><b>' + pc(l.w) + '</b></div><div><small>Month</small><b>' + pc(l.m) + '</b></div><div><small>3 months</small><b>' + pc(l.m3) + '</b></div><div><small>Year to date</small><b>' + pc(l.ytd) + '</b></div></div>' +
        spark(l.line) +
        '<div class="pc-f">' + (P ? chip(P[0], P[1]) : '') + '<span>' + l.above + ' of ' + l.maN + ' above 200-session average</span></div></div>';
    }) + '</div>';
    h += '<p class="note">Foundation-model companies (the labs that train the models) are private, so they have no daily prices and are not in the basket; their rounds and revenue are in the dated research of Deep dives.</p>';
    // week against month, every layer
    var byW = Ls.filter(function (l) { return l.w != null; }).sort(function (a, b) { return b.w - a.w; });
    h += fig('pulse-wm', 'Week against month: ' + esc(byW[0].name) + ' did best this week (' + pc(byW[0].w) + '), ' + esc(byW[byW.length - 1].name) + ' worst (' + pc(byW[byW.length - 1].w) + ')',
      { h: 280, sub: 'Change in per cent over the last 7 days and the last 30 days, equal weight, local currency. Layers in the order of the chain.',
        legend: [['1 week', tok().c1], ['1 month', tok().cx]], opt: function () { return barsOpt(Ls); },
        tbl: { head: ['Layer', ['1 week', 'r'], ['1 month', 'r']], rows: Ls.map(function (l) { return [esc(l.name), pc(l.w), pc(l.m)]; }) } });
    // every window in one table
    var dup = { y: 1, w: 1, m: 1, m3: 1, m6: 1, ytd: 1, y1: 1, all22: 1 }[lkey(S)];      // the period is already one of the fixed columns
    var W = (dup ? [] : [['p', v.winLabel.charAt(0).toUpperCase() + v.winLabel.slice(1)]]).concat([['d', 'Last session'], ['w', '1 week'], ['m', '1 month'], ['m3', '3 months'], ['m6', '6 months'], ['ytd', 'Year to date'], ['y1', '1 year'], ['all22', 'Since Nov 2022']]);
    var mx = 1; Ls.forEach(function (l) { ['w', 'm', 'm3', 'ytd'].forEach(function (k) { if (l[k] != null) mx = Math.max(mx, Math.abs(l[k])); }); });
    h += '<figure class="fig"><figcaption class="fig-h"><h4 class="ft">Every window at once: how each layer has moved</h4><p class="fs">Equal-weight change in per cent; ' + (dup ? 'the Period menu (' + esc(v.winRange) + ') is one of these columns.' : 'the first column follows the Period menu (' + esc(v.winRange) + ').') + '</p></figcaption>' +
      '<div class="tw"><table class="heat pls" style="--min:860px"><thead><tr><th class="l" scope="col">Layer</th>' + each(W, function (w) { return '<th scope="col">' + w[1] + '</th>'; }) + '</tr></thead><tbody>' +
      each(Ls, function (l) { return '<tr><th class="l" scope="row">' + esc(l.name) + '</th>' + each(W, function (w) { var x = l[w[0]]; return x == null ? '<td class="na">–</td>' : '<td style="' + tint(x, w[0] === 'all22' || w[0] === 'y1' ? Math.max(mx, 100) : mx) + '">' + num(x, d1(x)) + '</td>'; }) + '</tr>'; }) +
      '</tbody></table></div></figure>';
    return h;
  };
})();
