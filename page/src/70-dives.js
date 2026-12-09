// Deep dives: a left rail and one panel per view.
var RAIL = [
  ['Beyond AI', [['spill', 'Spillover to other industries']]],
  ['Analysis', [['temp', 'AI Temperature'], ['global', 'Model analysis'], ['track', 'Track record']]],
  ['Markets', [['regions', 'Regions'], ['layers', 'Layers'], ['companies', 'Companies'], ['big', 'Big 5 listed']]],
  ['Money', [['calls', 'Earnings calls'], ['debt', 'AI debt'], ['bubble', 'Bubble check']]],
  ['Positioning', [['etf', 'Index funds'], ['insiders', 'Insider trading']]],
  ['Constraints', [['power', 'Power']]],
  ['Tools', [['stress', 'Stress test'], ['method', 'Method']]]
];
function ph(title, text, tg) { return '<header class="ph"><div class="ph-t"><h3>' + title + '</h3>' + (tg || '') + '</div>' + (text ? '<p>' + text + '</p>' : '') + '</header>'; }
function toneVar(t) { return t === 'alarm' ? 'var(--alarm)' : t === 'warm' ? 'var(--warm)' : t === 'mute' ? 'var(--cx)' : 'var(--c1)'; }
function fix1(x) { return Math.abs(x) >= 100 ? 0 : 1; }
function coTable(list, S, withReg) {
  var head = ['Company', 'Sub-layer'].concat(withReg ? ['Region'] : []).concat([['Change', 'r'], ['Trend', 'sp'], ['Against its 200-session average', 'r']]);
  return table(head, list.map(function (c) {
    return [coBtn(c), '<span class="mute">' + c.subName + '</span>'].concat(withReg ? ['<span class="mute">' + c.regName + '</span>'] : [])
      .concat([Number.isFinite(c.chg) ? chg(c.chg, fix1(c.chg)) : '–', c.lv ? spark(pricePath(c.lv, S).vals) : '', Number.isFinite(c.ma) ? chg(c.ma) : '–']);
  }), { min: 600 });
}
function gdChip(word, tone) { return chip(word, tone === 'cool' ? 'cool' : tone === 'alarm' ? 'alarm' : 'mute'); }

var DIVE = {};
// The sample AI Temperature: its reading, the thermal strip of the cycle, the chart and the five blocks behind it.
DIVE.temp = function (S) {
  return ph('AI Temperature', 'One number from 0 to 100 for how hot the AI cycle runs, built from five blocks of indicators. The daily index run is not connected yet, so every value in this view is a sample.', tag('sample', 'Sample values')) +
    '<div class="tband">' + tempRead(S) + thermalStrip(S) + '</div>' + tempBody(S);
};
DIVE.global = function (S, v) {
  var h = ph('What the models say', 'Each morning Claude and Gemini read the same data without seeing each other’s scores. This view shows where they agree, where they split and what each expects next.', tag('sample', 'Sample text and probabilities'));
  h += '<div class="g21"><div class="stack-s"><h4 class="ft ft-l">' + v.headline + '</h4><p class="read-b">' + v.verdict + '</p>';
  h += stats([{ l: 'Claude Fable 5.2, most likely', v: 'Orderly correction', s: '40% probability' }, { l: 'Gemini 4 Carbon, most likely', v: 'Expansion continues', s: '45% probability' }]);
  h += '<p class="note">Analysis written by AI models and not reviewed by a person. Not investment advice.</p></div>';
  h += '<div class="stack-s"><h4 class="ft">The models split on the base case</h4>' + legend([['Claude', 'var(--c1)', 'q'], ['Gemini', 'var(--c2)', 'q']]) + '<div>' + each(v.scen, function (s) {
    var c = parseFloat(s.c), g = parseFloat(s.g);
    return '<div class="pb"><span>' + s.name + '</span><div><div class="pbr"><i style="width:' + c * 2 + '%;background:var(--c1)"></i><b>' + s.c + '</b></div><div class="pbr"><i style="width:' + g * 2 + '%;background:var(--c2)"></i><b>' + s.g + '</b></div></div></div>';
  }) + '</div><p class="note"><b>Where they disagree.</b> Claude weights refinancing risk in private credit; Gemini weights hyperscaler capex guidance.</p></div></div>';
  h += '<p class="read-b"><b>Dot-com analogy.</b> This is day 1,470 of the rally. The Nasdaq 100 peaked on day 1,330 of its own. An analogy is not a forecast.</p>';
  return h;
};
DIVE.track = function (S, v, D, X) {
  var h = ph('Track record', 'Every daily call is scored 30 and 90 days later against what the AI basket did. Misses stay on the page.', tag('sample'));
  h += stats(X.tKpis);
  h += '<div class="g21"><div class="stack-s"><h4 class="ft">Calls that came due this month</h4>' + table(['Called', 'Model', 'Top scenario', ['Probability', 'r'], ['Horizon', 'r'], ['AI basket', 'r'], ['Result', 'r']], X.calls2.map(function (c) {
    return ['<span class="wn">' + c.d + '</span>', c.m, c.call, c.p, c.hz, txtTone(c.out), chip(c.res, c.res === 'Hit' ? 'cool' : 'alarm')];
  }), { min: 580 }) + '<p class="note">Expansion means the basket rose. An orderly correction is a fall of less than 15%. Deleveraging is a fall of more than 15% with wider credit spreads.</p></div>';
  h += '<div class="stack">' + fig('calib', 'Both models are overconfident when they say more than 50%', { h: 250, sub: 'Across: the probability the models gave. Up: how often it then happened. On the dashed line they would be perfectly calibrated.',
    opt: function () {
      var k = tok(), o = ecBase(k);
      o.grid = { left: 2, right: 18, top: 14, bottom: 2, containLabel: true };
      o.xAxis = { type: 'value', min: 0, max: 80, interval: 20, axisLine: { lineStyle: { color: k.rule } }, axisTick: { show: false }, splitLine: { show: false }, axisLabel: { color: k.ink2, fontSize: 13, fontFamily: FONT, formatter: '{value}%' } };
      o.yAxis = yVal(k, { min: 0, max: 80, interval: 20, scale: false, fmt: function (y) { return y + '%'; } });
      o.tooltip = Object.assign(o.tooltip, { trigger: 'item', formatter: function (p) { if (p.seriesIndex !== 1) return ''; var b = X.calib[p.dataIndex]; return tipHtml('When they said ' + b.b, [{ c: k.c1, n: 'It happened', v: b.hap + '%' }, { c: 'transparent', n: 'Gap', v: num(b.hap - b.said, 0, ' pt') }]); } });
      o.series = [{ type: 'line', data: [[0, 0], [80, 80]], symbol: 'none', silent: true, lineStyle: { color: k.ink3, width: 1, type: [4, 4] }, emphasis: { disabled: true } },
        { type: 'line', data: X.calib.map(function (b) { return [b.said, b.hap]; }), symbol: 'circle', symbolSize: 10, lineStyle: { color: k.c1, width: 2 }, itemStyle: { color: k.c1, borderColor: k.paper, borderWidth: 2 }, emphasis: { disabled: true } }];
      return o;
    },
    tbl: { head: ['They said', ['Midpoint', 'r'], ['Happened', 'r'], ['Gap', 'r']], rows: X.calib.map(function (b) { return [b.b, b.said + '%', b.hap + '%', chg(b.hap - b.said, 0, ' pt')]; }) } });
  h += '<div class="stack-s"><h4 class="ft">Biggest misses</h4>' + each(X.misses, function (m) { return '<p class="read-b"><b>' + m[0] + '.</b> ' + m[1] + '</p>'; }) + '</div></div></div>';
  return h;
};
DIVE.regions = function (S, v) {
  var rc = v.rCos, okc = rc.filter(function (c) { return Number.isFinite(c.chg); }), ab = rc.filter(function (c) { return c.ma > 0; }).length;
  var h = ph(v.rName, 'AI stocks listed in this region, ' + v.winLabel + ': by layer and by company.', LIVE ? tag('live', 'Live prices') : tag('sample')) + pills(v.regionPills, 'reg');
  h += stats([{ l: 'Basket, ' + v.winLabel, v: chg(v.mean(rc), fix1(v.mean(rc))) }, { l: 'Stocks tracked', v: rc.length }, { l: 'Above their 200-session average', v: ab + ' of ' + rc.length }]
    .concat(okc.length ? [{ l: 'Best', v: esc(okc[0].name), s: chg(okc[0].chg, fix1(okc[0].chg)) }, { l: 'Worst', v: esc(okc[okc.length - 1].name), s: chg(okc[okc.length - 1].chg, fix1(okc[okc.length - 1].chg)) }] : []));
  h += '<div class="g12"><div class="stack"><div class="stack-s"><h4 class="ft">' + v.rName + ' by layer</h4>' + table(['Layer', ['Change', 'r'], ['Stocks', 'r'], 'Best', 'Worst'], v.rLayers.map(function (x) { return ['<span class="hi">' + x.name + '</span>', txtTone(x.chg), x.n, esc(x.best), esc(x.worst)]; })) + '</div>';
  h += '<div class="stack-s"><h4 class="ft">Lead indicators</h4><p class="fs">' + tag('sample') + '</p>' + table(['Indicator', ['Latest', 'r'], ['Frequency', 'r']], v.rLeads.map(function (l) { return [l.n, /^\[/.test(l.v) ? '<span class="mute">to be added</span>' : txtTone(l.v), '<span class="mute">' + l.f + '</span>']; })) + '</div></div>';
  h += '<div class="stack-s"><h4 class="ft">Companies in ' + v.rName + ', best to worst</h4>' + coTable(rc, S, false) + '</div></div>';
  return h;
};
DIVE.layers = function (S, v) {
  var h = ph('Layers', 'The value chain from energy and chips to infrastructure, models and applications. Choose a layer to see its sub-layers and companies.', LIVE ? tag('live', 'Live prices') + tag('sample', 'Sample financials') : tag('sample')) + pills(v.layerPills, 'lay');
  if (v.isModels) {
    h += '<p class="read-b">Most model labs are private, so this layer has no price basket. It will list dated entries (funding rounds, reported revenue, cash burn), each with a link to its source.</p>';
    h += table(['Lab', 'Last round', 'Run-rate revenue', 'Listed exposure'], v.labs.map(function (b) { return ['<span class="hi">' + b.n + '</span>', '<span class="mute">to be added</span>', '<span class="mute">to be added</span>', b.p]; }));
    return h;
  }
  h += stats(v.lSubs.map(function (s) { return { l: s.name, v: txtTone(s.chg), s: s.n + ' stocks, ' + s.br + ' above their 200-session average' }; }));
  h += '<div class="stack-s"><h4 class="ft">Top 10 ' + v.lName + ' companies by market value</h4><p class="fs">Financials for the last 12 months, updated after each earnings call. ' + tag('sample', 'Sample financials') + '</p>';
  h += table(['Company', ['Market value, $bn', 'r'], ['Revenue, $bn', 'r'], ['Revenue growth', 'r'], ['EBITDA, $bn', 'r'], ['EBITDA margin', 'r'], ['Net debt / EBITDA', 'r'], ['Free cash flow margin', 'r'], ['Forward P/E', 'r'], ['Last call', 'r']],
    v.lTop.map(function (c) { var f = c.f; return [coBtn(c, c.regShort), f.mc, f.rev, txtTone(f.g), f.eb, f.em, f.levC ? chip(f.lev, f.levC) : f.lev, txtTone(f.fcf), f.pe, '<span class="mute">' + f.call + '</span>']; }), { min: 900 });
  h += '<p class="note">Net debt / EBITDA is flagged above 2.5x and again above 4x. In production: SEC EDGAR filings, and interim reports for companies outside the US.</p></div>';
  h += '<div class="stack-s"><h4 class="ft">All ' + v.lName + ' companies, best to worst</h4>' + coTable(v.lCos, S, true) + '</div>';
  return h;
};
DIVE.companies = function (S, v) {
  var co = v.co, per = perTxt(S), qv = v.qv, lastPct = Math.round(v.lastR * 100), groups = {};
  v.cos.forEach(function (c) { (groups[c.layer] = groups[c.layer] || []).push(c); });
  var sel = '<label class="cosel">All companies <select id="cosel">' + each(['energy', 'chips', 'infra', 'apps'], function (L) { return groups[L] ? '<optgroup label="' + v.LN[L] + '">' + each(groups[L].slice().sort(function (a, b) { return a.name.localeCompare(b.name); }), function (c) { return '<option value="' + esc(c.t) + '"' + (c.t === co.t ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }) + '</optgroup>' : ''; }) + '</select></label>';
  var h = ph('Companies', 'One company at a time: price, how its spending compares with the cash it generates, and what it said on its last calls.', LIVE ? tag('live', 'Live price') + tag('sample', 'Sample financials and calls') : tag('sample'));
  h += '<div class="stack-s">' + pills(v.coPills, 'cop') + sel + '</div>';
  h += '<div class="cohead"><h4>' + esc(co.name) + '</h4><span class="mute">' + esc(co.t) + ', ' + co.subName + ', ' + co.regName + '</span></div>';
  var kp = v.coKpis;
  h += stats([{ l: 'Price, ' + v.winLabel, v: Number.isFinite(co.chg) ? chg(co.chg, fix1(co.chg)) : '–' }, { l: 'Against its 200-session average', v: Number.isFinite(co.ma) ? chg(co.ma) : '–' },
    { l: 'Capex as share of operating cash flow', v: kp[2].v, t: kp[2].c === 'alarm' ? 'alarm' : '', s: 'last quarter, sample', chip: kp[2].c === 'alarm' ? ['Above cash flow', 'alarm'] : kp[2].c === 'warm' ? ['Close to cash flow', 'warm'] : null },
    { l: 'Forward P/E and 5-year average', v: kp[3].v.replace(' / ', ', '), s: 'sample' }, { l: 'Insider net, 90 days', v: kp[4].v, s: 'sample' }]);
  var price = '';
  if (co.lv) {
    var pp = pricePath(co.lv, S), n = pp.vals.length, yr = niceRange(Math.min.apply(null, pp.vals), Math.max.apply(null, pp.vals), 0.08), dg = pp.vals[n - 1] >= 1000 ? 0 : 2;
    var pf = function (x) { return x.toLocaleString('en-US', { minimumFractionDigits: dg, maximumFractionDigits: dg }); };
    price = fig('coP', esc(co.name) + (Math.abs(co.chg) < 0.05 ? ' was flat ' : co.chg > 0 ? ' rose ' + big(co.chg) + '% ' : ' fell ' + big(co.chg) + '% ') + per, { h: 250, sub: (!isDaily(S) ? 'Weekly' : 'Daily') + ' closes in local currency, dividends included.' + (S.win === 'y' ? ' The last 10 sessions are shown.' : ''),
      opt: function () { var k = tok(); return lineOpt({ x: pp.dates.map(!isDaily(S) ? dMon : dShort), xl: pp.dates.map(function (d) { return ldate(d); }), ticks: ticks(n, n < 8 ? n : 4), min: yr[0], max: yr[1], step: yr[2], right: 64, yfmt: function (y) { return y.toLocaleString('en-US'); }, vfmt: pf,
        series: [{ name: co.name, data: pp.vals, color: k.c1, area: true, dot: true, end: pf }] }); },
      tbl: tblOf('Date', pp.dates.map(function (d) { return ldate(d); }), [{ name: 'Close', data: pp.vals }], pf) });
  }
  var capex = fig('coQ', 'Capex took ' + lastPct + '% of operating cash flow last quarter', { h: 250, sub: 'Billions of dollars by quarter. The label is capex as a share of operating cash flow. ' + tag('sample'), legend: [['Capex', 'var(--c1)', 'q'], ['Operating cash flow', 'var(--c2)', 'q']],
    opt: function () { var k = tok(); return colOpt({ x: qv.map(function (q) { return q.l; }), yfmt: function (y) { return '$' + y; }, vfmt: function (x) { return '$' + x.toFixed(1) + 'bn'; },
      series: [{ name: 'Capex', data: qv.map(function (q) { return +q.cx.toFixed(1); }), color: k.c1, label: function (i) { return Math.round(qv[i].cx / qv[i].op * 100) + '%'; } }, { name: 'Operating cash flow', data: qv.map(function (q) { return +q.op.toFixed(1); }), color: k.c2 }] }); },
    tbl: { head: ['Quarter', ['Capex, $bn', 'r'], ['Operating cash flow, $bn', 'r'], ['Share', 'r']], rows: qv.map(function (q) { return [q.l, q.cx.toFixed(1), q.op.toFixed(1), Math.round(q.cx / q.op * 100) + '%']; }).reverse() } });
  h += '<div class="g2 fx">' + (price || '<p class="fs">The price chart needs the data file.</p>') + capex + '</div>';
  h += '<p class="read-b"><b>The models’ read.</b> ' + v.coRead + ' <span class="mute">(sample)</span></p>';
  h += '<div class="stack-s"><h4 class="ft">Quarterly register, reviewed after each earnings call</h4><p class="fs">' + tag('sample') + '</p>' + table(['Quarter', ['Revenue, $bn', 'r'], ['Growth', 'r'], ['EBITDA, $bn', 'r'], ['Margin', 'r'], ['Capex, $bn', 'r'], ['Net debt / EBITDA', 'r'], 'Guidance', 'Call takeaway, Claude and Gemini'],
    v.coReg.map(function (r) { return ['<span class="wn hi">' + r.q + '</span>', r.rev, txtTone(r.g), r.eb, r.m, r.cx, r.lev, gdChip(r.gd, r.gc), '<span class="mute">' + r.note + '</span>']; }), { min: 940 }) + '</div>';
  return h;
};
DIVE.big = function (S, v) {
  var h = ph('Big 5 listed', 'The five listed companies that weigh most on the AI trade. OpenAI and Anthropic are private as far as known, so they sit in the Models layer.', LIVE ? tag('live', 'Live prices') + tag('sample', 'Sample fundamentals') : tag('sample'));
  h += table(['Company', ['Change, ' + v.winLabel, 'r'], ['Trend', 'sp'], ['Forward P/E, 5-year average', 'r'], ['Capex / operating cash flow', 'r'], ['AI revenue disclosed', 'r'], ['Insider net, 90 days', 'r']], v.big.map(function (g) {
    var c = v.cos.filter(function (x) { return x.t === g.t; })[0];
    return [coBtn(c) + '<small>' + g.note + '</small>', Number.isFinite(c.chg) ? chg(c.chg, fix1(c.chg)) : '–', c.lv ? spark(pricePath(c.lv, S).vals) : '', g.pe.replace(' / ', ', '), g.cx, g.ai, g.ins];
  }), { min: 860 });
  h += '<p class="note">Select a company to open its deep dive.</p>';
  return h;
};
DIVE.calls = function (S, v) {
  var h = ph('Earnings calls', 'Every company in the universe is reviewed after its earnings call, at least once a quarter: revenue, EBITDA, leverage, capex, guidance and a short reading of the call by both models.', tag('sample'));
  h += stats(v.seasonKpis.map(function (k) { return { l: k.l, v: String(k.v).replace(' / ', ' of ') }; }));
  h += '<div class="g21"><div class="stack-s"><h4 class="ft">Latest calls reviewed, Q3 2026 season</h4>' + table(['Company', 'Date', ['Revenue growth', 'r'], ['Margin change', 'r'], 'Guidance', 'Takeaway'], v.calls.map(function (c) {
    var co = v.cos.filter(function (x) { return x.name === c.name; })[0];
    return [co ? coBtn(co, false) : esc(c.name), '<span class="wn mute">' + c.d + '</span>', txtTone(c.g), txtTone(c.m), gdChip(c.gd, c.gc), '<span class="mute">' + c.note + '</span>'];
  }), { min: 700 }) + '</div>';
  h += '<div class="stack-s"><h4 class="ft">Coming up</h4>' + table(['Date', 'Company', 'Layer'], v.nextCalls.map(function (n) { return ['<span class="wn hi">' + n.d + '</span>', n.name, '<span class="mute">' + n.l + '</span>']; })) + '</div></div>';
  return h;
};
DIVE.debt = function (S, v) {
  var h = ph('Debt and spillovers', 'Who finances the build-out, how stretched the builders are, and where data-centre debt could hit the rest of the financial system.', tag('sample'));
  h += '<div class="stack-s"><h4 class="ft ft-l">Neocloud borrowers show stress; banks, private credit and vendors are on watch</h4>' + table(['Channel', 'Gauge', ['Level', 'r'], ['Change', 'r'], 'Status'], v.spill.map(function (s) {
    return ['<span class="hi">' + s.ch + '</span>', '<span class="mute">' + s.g + '</span>', /^\[/.test(s.lv) ? '<span class="mute">to be added</span>' : s.lv, s.d === '—' ? '–' : s.d, chip(s.st, s.c)];
  }), { min: 720 }) + '</div>';
  var hold = [['Banks', 34, 'var(--c1)', '#fff'], ['Private credit', 27, 'var(--c2)', '#fff'], ['Bond market', 24, 'var(--c3)', '#fff'], ['Off-balance-sheet vehicles', 15, 'var(--cx)', 'var(--ink)']];
  h += '<div class="g2"><div class="stack"><div class="stack-s"><h4 class="ft">Banks hold a third of data-centre and AI debt; private credit more than a quarter</h4><div class="segbar">' + each(hold, function (p) { return '<div style="width:' + p[1] + '%;background:' + p[2] + ';color:' + p[3] + '">' + p[1] + '%</div>'; }) + '</div>' + legend(hold.map(function (p) { return [p[0], p[2], 'q']; })) + '</div>';
  h += '<div class="stack-s"><h4 class="ft">Oracle spends more on capex than it earns in operating cash</h4><p class="fs">Capex as a share of operating cash flow, last quarter. The line marks 100%.</p>' + hbars(v.capex.map(function (k) { return { l: k.name, v: parseFloat(k.v), t: txtTone(k.v), c: toneVar(k.color === 'cool' ? '' : k.color) }; }), { max: 150, mk: 100, lw: 110, vw: 56 }) + '</div></div>';
  h += '<div class="stack-s"><h4 class="ft">Financing log</h4>' + table(['Date', 'Deal', 'Type'], v.fin.map(function (f) { return ['<span class="wn hi">' + f.date + '</span>', f.text, '<span class="mute wn">' + f.type + '</span>']; })) + '</div></div>';
  return h;
};
DIVE.bubble = function (S, v, D, X) {
  var h = ph('Bubble check', 'Three tests of scale: the spending against the economy and past booms, the revenue against the spending, and how much of the market rests on a few names.', tag('sample', 'Sample values; history to be verified'));
  h += stats(X.bKpis);
  var bmx = 6;
  h += '<div class="g2"><div class="stack-s"><h4 class="ft">AI investment already exceeds the telecom build-out at its peak, as a share of GDP</h4><p class="fs">Peak annual investment as a share of GDP.</p>' + hbars(X.booms.map(function (b) { return { l: b[0], v: b[1], t: b[1].toFixed(1) + '%', c: b[2] ? 'var(--c1)' : 'var(--cx)' }; }), { max: bmx, lw: 200, vw: 50 }) + '<p class="note">The historical figures are placeholders, to be checked against published studies before launch.</p></div>';
  h += fig('gdp', 'AI capex has almost quadrupled as a share of GDP since 2022', { h: 240, sub: 'AI capex as a share of US GDP, quarterly.',
    opt: function () { var k = tok(); return lineOpt({ x: X.gdp.q.map(function (q) { return q.slice(3); }), xl: X.gdp.q, ticks: [0, 4, 8, 12, 16], min: 0, max: 2.5, step: 0.5, right: 56, yfmt: function (y) { return y + '%'; }, vfmt: function (x) { return x.toFixed(2) + '%'; },
      series: [{ name: 'AI capex, share of GDP', data: X.gdp.v, color: k.c1, area: true, dot: true, end: function (x) { return x.toFixed(1) + '%'; } }], refs: [{ y: 1.2, label: 'Telecom peak in 2000, 1.2%', pos: 'insideStartTop' }] }); },
    tbl: tblOf('Quarter', X.gdp.q, [{ name: 'Share of GDP', data: X.gdp.v }], function (x) { return x.toFixed(2) + '%'; }) }) + '</div>';
  var R = X.rvc;
  h += '<div class="g2">' + fig('rvc', 'AI revenue now covers 34% of AI capex, up from 15% two years ago', { h: 260, sub: 'Hyperscalers and neoclouds, billions of dollars a quarter. The label is revenue as a share of capex.', legend: [['AI capex', 'var(--c1)', 'q'], ['AI revenue', 'var(--c2)', 'q']],
    opt: function () { var k = tok(); return colOpt({ x: R.q, yfmt: function (y) { return '$' + y; }, vfmt: function (x) { return '$' + x + 'bn'; },
      series: [{ name: 'AI capex', data: R.cx, color: k.c1, label: function (i) { return Math.round(R.rv[i] / R.cx[i] * 100) + '%'; } }, { name: 'AI revenue', data: R.rv, color: k.c2 }] }); },
    tbl: { head: ['Quarter', ['AI capex, $bn', 'r'], ['AI revenue, $bn', 'r'], ['Share', 'r']], rows: R.q.map(function (q, i) { return [q, R.cx[i], R.rv[i], Math.round(R.rv[i] / R.cx[i] * 100) + '%']; }).reverse() } });
  h += '<div class="stack-s"><h4 class="ft">Seven companies are 36% of the index but 27% of its earnings</h4>' + table(['Measure', ['Top 7', 'r'], ['Other 493', 'r'], ''], X.conc.map(function (c) {
    return [c.m, '<b>' + c.a + '</b>', c.b, c.w ? '<div class="thin"><i style="width:' + c.w + '%"></i><i style="width:' + (100 - c.w) + '%"></i></div>' : ''];
  })) + '</div></div>';
  return h;
};
DIVE.etf = function (S, v) {
  var mo = [], i, q = [], sp = [], iw = [];
  for (i = 0; i < 24; i++) { mo.push(MONS[i % 12] + ' ' + (2025 + Math.floor(i / 12))); q.push(+(42 + i * 0.4 + Math.sin(i * 0.7) * 0.8).toFixed(1)); sp.push(+(28 + i * 0.25 + Math.sin(i * 0.7) * 0.8).toFixed(1)); iw.push(+(20 + i * 0.2 + Math.sin(i * 0.7) * 0.8).toFixed(1)); }
  var fl = [3, -1, 4, 2, -3, 5, 1, -2, 6, 2, -4, 3], pcf = function (x) { return x.toFixed(1) + '%'; };
  var h = ph('Index funds', 'How much of the best-known index funds sits in AI names. An index fund does not choose: its AI weight rises and falls with AI prices. Investors buying or selling shows in the flows, so both are tracked.', tag('sample'));
  h += table(['Fund', ['AI weight', 'r'], ['Change, 30 days', 'r'], ['Change, 1 year', 'r'], ['Top-10 share', 'r'], ['Flows, 30 days', 'r'], 'Reading'], v.etfs.map(function (e) {
    return ['<span class="hi">' + e.n + '</span> <span class="mute">' + e.t + '</span>', '<b>' + e.w + '</b>', e.d30, e.d1y, e.top, txtTone(e.fl), chip(e.r, e.c === 'alarm' ? 'alarm' : e.c === 'warm' ? 'warm' : 'mute')];
  }), { min: 820 });
  h += '<div class="g21 fx">' + fig('etfw', 'Half of the Nasdaq 100 fund is now AI names; the S&P 500 fund is a third', { h: 260, sub: 'AI weight by fund, last 24 months, per cent.', legend: [['Nasdaq 100 (QQQ)', 'var(--c1)'], ['S&P 500 (SPY)', 'var(--c2)'], ['MSCI World (IWDA)', 'var(--c3)']],
    opt: function () { var k = tok(); return lineOpt({ x: mo, ticks: [0, 6, 12, 18, 23], min: 0, max: 60, step: 20, right: 60, yfmt: function (y) { return y + '%'; }, vfmt: pcf,
      series: [{ name: 'Nasdaq 100 (QQQ)', data: q, color: k.c1, dot: true, end: pcf }, { name: 'S&P 500 (SPY)', data: sp, color: k.c2, dot: true, end: pcf }, { name: 'MSCI World (IWDA)', data: iw, color: k.c3, dot: true, end: pcf }] }); },
    tbl: tblOf('Month', mo, [{ name: 'QQQ', data: q }, { name: 'SPY', data: sp }, { name: 'IWDA', data: iw }], pcf) });
  h += fig('etff', 'Money came in during 8 of the last 12 months', { h: 260, sub: 'Net flows into AI-heavy funds, billions of dollars a month, 2026. In production: issuers’ daily holdings files and ICI weekly flows.',
    opt: function () { var k = tok(); return colOpt({ x: MONS, yfmt: function (y) { return (y < 0 ? '−' : '') + '$' + Math.abs(y); }, vfmt: function (x) { return (x < 0 ? '−$' : '+$') + Math.abs(x) + 'bn'; }, top: 14,
      series: [{ name: 'Net flow', data: fl, colors: fl.map(function (x) { return x < 0 ? k.alarm : k.cool; }) }], refs: [{ y: 0, solid: 1, color: k.ink3 }] }); },
    tbl: { head: ['Month', ['Net flow, $bn', 'r']], rows: MONS.map(function (m, j) { return [m + ' 2026', chg(fl[j], 0, '')]; }) } }) + '</div>';
  return h;
};
DIVE.insiders = function (S, v) {
  var iv = [420, 380, 610, 290, 840, 520, 460, 700, 980, 610, 540, 760];
  var h = ph('Insider trading', 'Insider trades from SEC Form 4 filings, ' + v.winLabel + '. Most executive sales are planned months ahead under 10b5-1 plans, so open-market buys and unplanned sales are split out: they are the stronger signal.', tag('sample'));
  h += '<div class="g21"><div class="stack-s"><h4 class="ft">Insider sales by company</h4>' + table(['Company', ['Sold, $m', 'r'], ['Bought, $m', 'r'], ['Unplanned share of sales', 'r'], ['Filings', 'r'], ['Against 1-year average', 'r']], v.ins.map(function (i) {
    var c = v.cos.filter(function (x) { return x.name === i.name; })[0];
    return [c ? coBtn(c, false) : esc(i.name), i.s, i.b, i.u, i.f, i.c === 'alarm' ? chip(i.vs, 'alarm') : i.vs];
  }), { min: 600 }) + '</div>';
  h += '<div class="stack">' + fig('ins', 'Net insider selling peaked in September at $980m', { h: 240, sub: 'Net selling in the top AI names, millions of dollars a month, 2026.',
    opt: function () { var k = tok(); return colOpt({ x: MONS, yfmt: function (y) { return '$' + y; }, vfmt: function (x) { return '$' + x + 'm'; }, top: 14, series: [{ name: 'Net selling', data: iv, colors: iv.map(function (x, j) { return j === 8 ? k.c1 : k.cx; }) }] }); },
    tbl: { head: ['Month', ['Net selling, $m', 'r']], rows: MONS.map(function (m, j) { return [m + ' 2026', iv[j]]; }) } });
  h += '<p class="read-b"><b>Reading.</b> Selling runs above its 1-year average, but almost all of it is planned. There is no cluster of open-market buys.</p></div></div>';
  return h;
};
DIVE.power = function (S, v, D, X) {
  var h = ph('Power', 'Chips can be ordered; grid connections cannot. This view follows the physical limit on the build-out: how much power data centres need, what it costs and how long it takes to connect.', tag('sample'));
  h += stats(X.pKpis);
  h += '<div class="g2 fx">' + fig('cap', 'Capacity prices in the largest US grid rose about ninefold in one auction and have stayed there', { h: 240, sub: 'PJM capacity auction, dollars per megawatt-day, by delivery year.',
    opt: function () { var k = tok(); return colOpt({ x: X.cap.y, yfmt: function (y) { return '$' + y; }, vfmt: function (x) { return '$' + x; }, series: [{ name: 'Capacity price', data: X.cap.v, colors: X.cap.v.map(function (x, j) { return j > 1 ? k.c1 : k.cx; }), label: function (i) { return '$' + X.cap.v[i]; } }] }); },
    tbl: { head: ['Delivery year', ['$ per megawatt-day', 'r']], rows: X.cap.y.map(function (y, j) { return [y, '$' + X.cap.v[j]]; }) } });
  h += fig('load', 'Data-centre load has doubled since 2022 and is forecast to double again by 2030', { h: 240, sub: 'US data-centre load, gigawatts.', legend: [['Actual', 'var(--c1)'], ['Forecast', 'var(--c1)', 'd']],
    opt: function () { var k = tok(); return lineOpt({ x: X.load.y, ticks: [0, 2, 4, 6, 8], min: 0, max: 100, step: 25, right: 56, vfmt: function (x) { return x + ' GW'; },
      series: [{ name: 'Actual', data: X.load.act, color: k.c1, dot: true, area: true }, { name: 'Forecast', data: X.load.fc, color: k.c1, dash: true, end: function (x) { return x + ' GW'; } }] }); },
    tbl: { head: ['Year', ['Gigawatts', 'r'], ''], rows: X.load.y.map(function (y, j) { return [y, X.load.act[j] != null ? X.load.act[j] : X.load.fc[j], '<span class="mute">' + (X.load.act[j] != null ? 'actual' : 'forecast') + '</span>']; }) } }) + '</div>';
  h += '<div class="stack-s"><h4 class="ft">Where the grid is tightest</h4>' + table(['Grid', ['Data-centre pipeline', 'r'], ['Reserve margin', 'r'], ['Wait to connect', 'r'], 'Status'], X.grids.map(function (g) { return ['<span class="hi">' + g.n + '</span>', g.p, g.r, g.w, chip(g.st, g.c)]; }), { min: 620 }) + '</div>';
  h += '<p class="read-b"><b>Reading.</b> Power, not chips, is the binding limit in three of six grids. It supports the Energy layer and delays revenue for data-centre builders that have already raised the debt.</p>';
  return h;
};
function stressOutHtml(st) {
  var r = stressCalc(st), tot = Math.abs(r.parts[0]) + Math.abs(r.parts[1]) + Math.abs(r.parts[2]), h;
  h = stats([{ l: 'AI basket, estimated', v: fmtNeg(r.tot), t: r.tot < -0.05 ? 'alarm' : '' }, { l: 'S&P 500, estimated', v: fmtNeg(r.spx), t: r.spx < -0.05 ? 'alarm' : '' }, { l: 'Most exposed' + (r.tot < -0.05 ? ', through ' + r.drv : ''), v: r.tot < -0.05 ? r.names.join(', ') : 'Move a lever' }]);
  if (tot > 0.05) {
    var parts = [['Rates', r.parts[0], 'var(--c1)'], ['Capex', r.parts[1], 'var(--c2)'], ['Credit', r.parts[2], 'var(--c3)']].filter(function (p) { return Math.abs(p[1]) > 0.05; });
    h += '<div class="stack-s" style="margin-top:26px"><h4 class="ft">Where the fall comes from</h4><div class="segbar">' + each(parts, function (p) { return '<div style="width:' + (Math.abs(p[1]) / tot * 100).toFixed(1) + '%;background:' + p[2] + '">' + fmtNeg(p[1]) + '</div>'; }) + '</div>' + legend(parts.map(function (p) { return [p[0], p[2], 'q']; })) + '</div>';
  }
  h += '<div class="stack-s" style="margin-top:26px"><h4 class="ft">Estimated fall by layer</h4>' + hbars(r.layers.map(function (l) { return { l: l.n, v: l.v, t: txtTone(fmtNeg(l.v)), c: l.v < -20 ? 'var(--alarm)' : 'var(--warm)' }; }), { max: 60, lw: 130, vw: 64 }) + '<p class="note">Bars turn from orange to ruby below −20%.</p></div>';
  return h;
}
DIVE.stress = function (S) {
  var st = S.st;
  function sl(key, label, max, step) { return '<div class="sl"><div class="sl-h"><label for="st-' + key + '">' + label + '</label><output id="stv-' + key + '" for="st-' + key + '">' + stLabel(key, st[key]) + '</output></div><input type="range" id="st-' + key + '" data-st="' + key + '" min="0" max="' + max + '" step="' + step + '" value="' + st[key] + '"></div>'; }
  function pre(id, label, o) { return btn(function () { C.setState({ st: o }); }, 'pill', label, 'pre-' + id, st.r === o.r && st.c === o.c && st.s === o.s); }
  var h = ph('Stress test', 'Move the three levers to see what a shock would do to the AI basket. Use it to answer “what if” questions in a meeting.', tag('sample', 'Sample sensitivities'));
  h += '<div class="g12"><div class="stack"><div class="sliders">' + sl('r', '10-year yield rises by', 200, 25) + sl('c', 'Hyperscalers cut capex by', 40, 5) + sl('s', 'High-yield spreads widen by', 400, 25) + '</div>';
  h += '<div class="stack-s"><h4 class="ft">Ready-made shocks</h4><div class="pills">' + pre('rate', '2022-style rate shock', { r: 200, c: 0, s: 150 }) + pre('capex', 'Capex pause', { r: 0, c: 30, s: 100 }) + pre('credit', 'Credit event', { r: 0, c: 15, s: 350 }) + pre('reset', 'Reset', { r: 0, c: 0, s: 0 }) + '</div></div>';
  h += '<p class="note">The sensitivities are linear and illustrative. In production they are estimated from each basket’s own history and shown with their error range.</p></div>';
  h += '<div id="stressOut" aria-live="polite">' + stressOutHtml(st) + '</div></div>';
  return h;
};
DIVE.method = function () {
  var h = ph('Method', '');
  h += '<div class="prose"><h4>The index</h4><p>The AI Temperature turns each metric into a percentile of its own history and averages five blocks: price 25%, valuation 20%, credit 25%, stress 15% and geopolitics 15%. The likely range comes from 1,000 Monte Carlo runs.</p>';
  h += '<h4>Windows</h4><p>Yesterday covers the sessions dated the previous day in every region. 7 days and 30 days are the last 5 and 21 sessions. Quarter and Year start at the first session of each. Since start runs from the cycle start you choose.</p>';
  h += '<h4>Baskets</h4><p>Baskets are equal-weight, in local currency, with dividends included (Yahoo adjusted closes). A cell with fewer than three stocks is not shown as a basket.</p>';
  h += '<h4>Analysis</h4><p>Claude Fable 5.2 and Gemini 4 Carbon each write their analysis without seeing the other’s scores. A model never writes a link or a number that is not in its input. Every call is scored 30 and 90 days later and misses stay published.</p>';
  h += '<h4>Stress test and macro</h4><p>Stress-test sensitivities are estimated from each basket’s history. US macro uses official series from FRED, BLS and BEA.</p><p class="note">An informational tool. Not investment advice.</p></div>';
  return h;
};
function divesSection(S, v, D, X) {
  var h = '<section class="sec wrap" id="dives">' + secHead(S, 'dives', 'Deep dives', '', { rng: v.winRange, noToggle: 1 }) + '<div class="dives"><nav class="rail" aria-label="Deep dives">';
  h += each(RAIL, function (g) { return '<div><h3>' + g[0] + '</h3>' + each(g[1], function (t) { return '<button type="button" data-a="' + act(function () { openDive({ tab: t[0] }); }) + '" data-k="dive-' + t[0] + '"' + (S.tab === t[0] ? ' aria-current="true"' : '') + '>' + t[1] + '</button>'; }) + '</div>'; });
  h += '</nav><div class="panel">' + (DIVE[S.tab] || DIVE.global)(S, v, D, X) + '</div></div></section>';
  return h;
}
