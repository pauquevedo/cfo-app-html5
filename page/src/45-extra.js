// Sample figures for the views that have no live feed yet. Every view that uses them is marked "Sample".
function extraData() {
  var X = {}, i;
  X.week = [
    ['Wed 9 Dec', 'Fed decision and projections', 'Hold at 3.25–3.50%', 'The projections move long yields, the cost of AI debt'],
    ['Thu 10 Dec', 'CPI, November', '2.9% y/y', 'A hot print brings rate hikes back into the debate'],
    ['Thu 10 Dec', 'Oracle results', 'Capex and lease guidance', 'The most leveraged of the large builders'],
    ['Thu 10 Dec', 'Broadcom results', 'AI revenue guidance', 'Reads demand for custom chips'],
    ['Fri 11 Dec', 'Consumer sentiment, preliminary', '58.4', 'Household mood ahead of the holidays'],
    ['Wed 16 Dec', 'Micron results', 'Memory pricing', 'First read on 2027 memory supply']
  ].map(function (w) { return { d: w[0], e: w[1], c: w[2], y: w[3] }; });

  // bubble check
  X.bKpis = [{ l: 'AI capex, share of US GDP', v: '1.9%' }, { l: 'Telecom peak, 2000', v: '1.2%' }, { l: 'GDP growth from data centres, 4 quarters', v: '28%' }, { l: 'AI revenue as share of AI capex', v: '34%' }, { l: 'Top 7, weight in the S&P 500', v: '36%' }, { l: 'Top 7, share of S&P earnings', v: '27%' }];
  X.booms = [['Railways, 1870s', 6.0, 0], ['Electrification, 1920s', 2.0, 0], ['AI, last 4 quarters', 1.9, 1], ['Telecom and internet, 2000', 1.2, 0], ['Shale, 2014', 0.9, 0]];
  X.gdp = { q: [], v: [] };
  for (i = 0; i < 20; i++) { X.gdp.q.push('Q' + (i % 4 + 1) + ' ' + (2022 + Math.floor(i / 4))); X.gdp.v.push(+(0.5 + 1.4 * Math.pow(i / 19, 1.6)).toFixed(2)); }
  X.rvc = { q: ['Q1 25', 'Q2 25', 'Q3 25', 'Q4 25', 'Q1 26', 'Q2 26', 'Q3 26', 'Q4 26'], cx: [62, 71, 80, 92, 104, 118, 131, 146], rv: [9, 12, 16, 21, 27, 34, 41, 49] };
  X.conc = [['Weight in the S&P 500', '36%', '64%', 36], ['Share of net income', '27%', '73%', 27], ['Share of capex', '41%', '59%', 41], ['Forward P/E', '29.5', '19.8', 0], ['Earnings growth, next 12 months', '+19%', '+9%', 0], ['Capex growth, year on year', '+48%', '+4%', 0], ['Net debt / EBITDA', 'net cash', '1.6x', 0], ['Return, year to date', '+31%', '+9%', 0]].map(function (c) { return { m: c[0], a: c[1], b: c[2], w: c[3] }; });

  // power
  X.pKpis = [{ l: 'US electricity demand, year on year', v: '+2.8%' }, { l: 'Data centres, share of US load', v: '6.1%' }, { l: 'PJM capacity price, 2027/28', v: '$333', t: 'alarm', s: 'per megawatt-day' }, { l: 'Interconnection queue', v: '2,300 GW' }, { l: 'Median wait to connect', v: '4.8 years', t: 'warm' }, { l: 'Natural gas, Henry Hub', v: '$4.10' }];
  X.cap = { y: ['2023/24', '2024/25', '2025/26', '2026/27', '2027/28'], v: [34, 29, 270, 329, 333] };
  X.load = { y: ['2022', '2023', '2024', '2025', '2026', '2027', '2028', '2029', '2030'], act: [19, 22, 27, 34, 42, null, null, null, null], fc: [null, null, null, null, 42, 52, 63, 74, 85] };
  X.grids = [['PJM, Mid-Atlantic', '31 GW', '14%', '5.5 years', 'Tight', 'alarm'], ['Dominion zone, Northern Virginia', '17 GW', '12%', '6+ years', 'Tight', 'alarm'], ['ERCOT, Texas', '24 GW', '16%', '3.1 years', 'Watch', 'warm'], ['Southeast: Georgia, Carolinas', '14 GW', '18%', '4.2 years', 'Watch', 'warm'], ['MISO, Midwest', '12 GW', '17%', '4.6 years', 'Watch', 'warm'], ['West: Arizona, Nevada', '9 GW', '15%', '5.0 years', 'Tight', 'alarm']].map(function (g) { return { n: g[0], p: g[1], r: g[2], w: g[3], st: g[4], c: g[5] }; });

  // track record
  X.tKpis = [{ l: 'Calls scored since 1 June', v: '142' }, { l: 'Claude, hit rate at 30 days', v: '61%' }, { l: 'Gemini, hit rate at 30 days', v: '57%' }, { l: 'When both agreed', v: '68%' }, { l: 'Error score, Claude and Gemini', v: '0.19, 0.21', s: 'a coin flip scores 0.25' }];
  X.calls2 = [['8 Nov', 'Claude', 'Orderly correction', '40%', '30 days', '+2.1%', 'Miss'], ['8 Nov', 'Gemini', 'Expansion continues', '45%', '30 days', '+2.1%', 'Hit'], ['24 Oct', 'Claude', 'Expansion continues', '45%', '30 days', '+4.8%', 'Hit'], ['24 Oct', 'Gemini', 'Expansion continues', '50%', '30 days', '+4.8%', 'Hit'],
    ['9 Sep', 'Claude', 'Expansion continues', '50%', '90 days', '+11.4%', 'Hit'], ['9 Sep', 'Gemini', 'Orderly correction', '40%', '90 days', '+11.4%', 'Miss'], ['12 Aug', 'Claude', 'Orderly correction', '45%', '90 days', '−7.9%', 'Hit'], ['12 Aug', 'Gemini', 'Expansion continues', '55%', '90 days', '−7.9%', 'Miss']
  ].map(function (c) { return { d: c[0], m: c[1], call: c[2], p: c[3], hz: c[4], out: c[5], res: c[6] }; });
  X.calib = [['10–20%', 15, 14], ['20–30%', 25, 22], ['30–40%', 35, 31], ['40–50%', 45, 43], ['50–60%', 55, 47], ['Above 60%', 65, 52]].map(function (b) { return { b: b[0], said: b[1], hap: b[2] }; });
  X.misses = [['8 Nov, Claude', 'Called a correction on wider data-centre spreads. Spreads narrowed after two bond deals priced well, and the basket rose 2.1%.'], ['12 Aug, Gemini', 'Called expansion on capex guidance. Missed the memory price cut that hit chip names in September.']];
  return X;
}

// Stress test: linear sample sensitivities per 100 bp of rates, 10% of capex and 100 bp of spreads.
var ST_L = [['Energy', -4, -6, -3], ['Chips', -7, -11, -3], ['Infrastructure', -6, -5, -6], ['Applications', -9, -1, -2]];
function stressCalc(st) {
  var k = [st.r / 100, st.c / 10, st.s / 100], bk = [-6.5, -6.5, -3.8], sx = [-3.2, -2.0, -1.8];
  function imp(a) { return Math.max(-80, a[0] * k[0] + a[1] * k[1] + a[2] * k[2]); }
  var parts = [bk[0] * k[0], bk[1] * k[1], bk[2] * k[2]], dom = 0;
  parts.forEach(function (p, i) { if (p < parts[dom]) dom = i; });
  return { tot: imp(bk), spx: imp(sx), parts: parts, dom: dom, layers: ST_L.map(function (l) { return { n: l[0], v: imp([l[1], l[2], l[3]]) }; }),
    names: [['Palantir', 'ServiceNow', 'Arm'], ['NVIDIA', 'Vertiv', 'Arista'], ['CoreWeave', 'Oracle', 'Nebius']][dom], drv: ['higher rates', 'the capex cut', 'wider credit spreads'][dom] };
}
function stLabel(key, v) { return key === 'c' ? (v ? '−' + v + '%' : '0%') : (v ? '+' + v + ' bp' : '0 bp'); }
function fmtNeg(v) { return Math.abs(v) < 0.05 ? '0.0%' : '−' + Math.abs(v).toFixed(1) + '%'; }
