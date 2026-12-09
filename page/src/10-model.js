// Data model: state, the company universe, window logic and the sample figures behind each deep dive.
class DCLogic { constructor(props) { this.props = props || {}; } setState(o) { Object.assign(this.state, o); draw(); } }

class Component extends DCLogic {
  constructor(p){ super(p); this.state = { win: 'y', tab: 'spill', region: 'us', layer: 'chips', co: 'MSFT', more: false, start: '2022', st: { r: 100, c: 20, s: 150 }, brief: false, nl: 'all', nr: 'all', tv: {} }; }
  hsh(s){ let x = 2166136261; for (let i = 0; i < s.length; i++){ x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return ((x >>> 0) % 10000) / 10000; }
  pts(arr, w, h){ const mn = Math.min(...arr), mx = Math.max(...arr), r = (mx - mn) || 1;
    return arr.map((v, i) => (i * w / (arr.length - 1)).toFixed(1) + ',' + (h - 3 - (v - mn) / r * (h - 6)).toFixed(1)).join(' '); }
  series(n, seed, drift, amp){ const a = []; let v = 50; for (let i = 0; i < n; i++){ v += drift + Math.sin(i * 0.37 + seed) * amp + Math.cos(i * 0.11 + seed * 2) * amp * 0.6; a.push(v); } return a; }
  renderVals(){
    const S = this.state, W = S.win, go = (o) => () => this.setState(o);
    const pct = (v) => (Math.abs(v) < 0.05 ? '' : v > 0 ? '+' : '−') + Math.abs(v).toFixed(1) + '%';
    const arrow = (v) => (Math.abs(v) < 0.05 ? '' : v > 0 ? '▲ +' : '▼ −') + Math.abs(v).toFixed(1) + '%';
    const startTxt = S.start === '2022' ? '30 Nov 2022' : '1 Jan 2025';
    const winDefs = [['y','Yesterday'],['w','7 days'],['m','30 days'],['q','Quarter'],['ytd','Year'],['all','Since ' + (S.start === '2022' ? 'Nov 2022' : 'Jan 2025')]];
    const winLabel = { y: 'yesterday', w: 'last 7 days', m: 'last 30 days', q: 'quarter to date', ytd: 'year to date', all: 'since ' + startTxt }[W];
    const ranges = { y: '8 Dec 2026', w: '1 Dec – 8 Dec 2026', m: '7 Nov – 8 Dec 2026', q: '1 Oct – 8 Dec 2026', ytd: '2 Jan – 8 Dec 2026', all: startTxt + ' – 8 Dec 2026' };
    const sc = { y: 2.2, w: 5, m: 9, q: 13, ytd: 26, all: S.start === '2022' ? 150 : 55 }[W];
    const dr = { y: 0.1, w: 0.6, m: 1.4, q: 3, ytd: 9, all: S.start === '2022' ? 110 : 32 }[W];
    const RN = { us: 'United States', eu: 'Europe', cn: 'China / HK', as: 'Asia ex-China' };
    const RS = { us: 'US', eu: 'Europe', cn: 'China/HK', as: 'Asia ex-CN' };
    const LN = { energy: 'Energy', chips: 'Chips', infra: 'Infrastructure', models: 'Models', apps: 'Applications' };
    const SN = { mat: 'Raw materials', pow: 'Power & cooling', eqp: 'Equipment', fab: 'Foundry', des: 'Design & memory', net: 'Network & servers', dc: 'Data centres & neoclouds', hyp: 'Hyperscalers', app: 'Applications' };
    const LB = { energy: 0.35, chips: 0.6, infra: 0.15, apps: -0.55 };
    const RB = { us: 0.05, eu: -0.1, cn: 0.2, as: 0.35 };
    const U = [
      ['Constellation','CEG','energy','pow','us'],['Vistra','VST','energy','pow','us'],['GE Vernova','GEV','energy','pow','us'],['Vertiv','VRT','energy','pow','us'],['Eaton','ETN','energy','pow','us'],['Freeport-McMoRan','FCX','energy','mat','us'],['MP Materials','MP','energy','mat','us'],
      ['Siemens Energy','ENR','energy','pow','eu'],['Schneider Electric','SU','energy','pow','eu'],['ABB','ABBN','energy','pow','eu'],['Prysmian','PRY','energy','pow','eu'],
      ['Delta Electronics','2308','energy','pow','as'],['HD Hyundai Electric','267260','energy','pow','as'],['Hitachi','6501','energy','pow','as'],
      ['NVIDIA','NVDA','chips','des','us'],['AMD','AMD','chips','des','us'],['Broadcom','AVGO','chips','des','us'],['Marvell','MRVL','chips','des','us'],['Micron','MU','chips','des','us'],['Applied Materials','AMAT','chips','eqp','us'],['Lam Research','LRCX','chips','eqp','us'],['KLA','KLAC','chips','eqp','us'],['Intel','INTC','chips','fab','us'],
      ['ASML','ASML','chips','eqp','eu'],['ASM International','ASM','chips','eqp','eu'],['BE Semiconductor','BESI','chips','eqp','eu'],['Infineon','IFX','chips','des','eu'],['STMicroelectronics','STM','chips','des','eu'],['Arm','ARM','chips','des','eu'],
      ['SMIC','0981','chips','fab','cn'],['Hua Hong','1347','chips','fab','cn'],['NAURA','002371','chips','eqp','cn'],['Cambricon','688256','chips','des','cn'],
      ['TSMC','2330','chips','fab','as'],['MediaTek','2454','chips','des','as'],['SK Hynix','000660','chips','des','as'],['Samsung Electronics','005930','chips','des','as'],['Tokyo Electron','8035','chips','eqp','as'],['Advantest','6857','chips','eqp','as'],['Disco','6146','chips','eqp','as'],
      ['Microsoft','MSFT','infra','hyp','us'],['Amazon','AMZN','infra','hyp','us'],['Alphabet','GOOGL','infra','hyp','us'],['Meta','META','infra','hyp','us'],['Oracle','ORCL','infra','dc','us'],['CoreWeave','CRWV','infra','dc','us'],['Equinix','EQIX','infra','dc','us'],['Digital Realty','DLR','infra','dc','us'],['Arista','ANET','infra','net','us'],['Cisco','CSCO','infra','net','us'],['Dell','DELL','infra','net','us'],['Supermicro','SMCI','infra','net','us'],['Coherent','COHR','infra','net','us'],
      ['Nebius','NBIS','infra','dc','eu'],['Nokia','NOKIA','infra','net','eu'],['OVHcloud','OVH','infra','dc','eu'],
      ['Alibaba','9988','infra','hyp','cn'],['Tencent','0700','infra','hyp','cn'],['Baidu','9888','infra','hyp','cn'],['Lenovo','0992','infra','net','cn'],['Innolight','300308','infra','net','cn'],['GDS','9698','infra','dc','cn'],
      ['Hon Hai','2317','infra','net','as'],['Quanta','2382','infra','net','as'],['Wiwynn','6669','infra','net','as'],['SoftBank Group','9984','infra','dc','as'],['Fujikura','5803','infra','net','as'],
      ['Palantir','PLTR','apps','app','us'],['ServiceNow','NOW','apps','app','us'],['Salesforce','CRM','apps','app','us'],['Adobe','ADBE','apps','app','us'],['SAP','SAP','apps','app','eu']];
    const bigW = ['MSFT','NVDA','GOOGL','AMZN','META','AVGO','2330'];
    const SRC = LIVE ? lCos() : U, LK = LIVE ? lkey(S) : null, fin = (x) => x == null ? NaN : x, sk = (c) => Number.isFinite(c.chg) ? c.chg : -1e9;
    const cos = SRC.map(([name, t, layer, sub, reg, lv]) => {
      const r = this.hsh(t + W + S.start), chg = lv ? fin(lv.ch[LK]) : (r - 0.47) * sc + dr * (1 + LB[layer] + RB[reg]);
      const ma = lv ? fin(lv.ma200) : (this.hsh(t + 'ma') - 0.4) * 30 + LB[layer] * 10;
      const w = lv ? (100 / SRC.length).toFixed(2) + '%' : (this.hsh(t + 'w') * (bigW.includes(t) ? 4 : 0.25)).toFixed(2) + '%';
      return { name, t, layer, sub, reg, lv, chg, chgTxt: Number.isFinite(chg) ? pct(chg) : '—', ma, maTxt: Number.isFinite(ma) ? pct(ma) : '—', wTxt: w, subName: SN[sub], regName: RN[reg],
        pick: () => this.setState({ co: t, tab: 'companies' }) };
    });
    cos.forEach((c) => { const h = (k) => this.hsh(c.t + k), big = bigW.includes(c.t);
      const mc = big ? 1200 + h('mc') * 3000 : 15 + Math.pow(h('mc'), 2) * 450, rev = mc * (0.04 + h('rv') * 0.14), em = c.layer === 'apps' ? 18 + h('em') * 22 : 12 + h('em') * 45;
      const lev = c.sub === 'dc' ? 2 + h('lv') * 4.5 : -0.8 + h('lv') * 2.8;
      c.mcap = mc; c.regShort = RS[c.reg];
      c.f = { mc: Math.round(mc).toLocaleString('en-US'), rev: rev.toFixed(1), g: pct(-5 + h('g') * 60), eb: (rev * em / 100).toFixed(1), em: em.toFixed(0) + '%',
        lev: lev < 0 ? 'net cash' : lev.toFixed(1) + 'x', levC: lev > 4 ? 'alarm' : lev > 2.5 ? 'warm' : '', fcf: pct(-8 + h('fc') * 35), pe: (14 + h('pe') * 40).toFixed(1),
        call: ['22 Oct','29 Oct','30 Oct','5 Nov','19 Nov','20 Nov'][Math.floor(h('cl') * 6)] }; });
    const mean = (a) => { const f = a.filter((c) => Number.isFinite(c.chg)); return f.length ? f.reduce((s, c) => s + c.chg, 0) / f.length : 0; };
    const shadeMax = { y: 3, w: 7, m: 12, q: 18, ytd: 35, all: S.start === '2022' ? 200 : 70 }[W];
    const shade = () => '';
    const thin = '';
    const dated = '';
    const regs = ['us','eu','cn','as'], layers = ['energy','chips','infra','models','apps'];
    const matrix = layers.map((L) => ({ layer: LN[L], pick: go({ tab: 'layers', layer: L }), cells: regs.map((R) => {
      if (L === 'models') return R === 'as' ? { v: 'thin', style: thin } : { v: { us: 'Rd 2 Dec', eu: 'Rd 21 Nov', cn: 'Rd 28 Nov' }[R], style: dated };
      const xs = cos.filter((c) => c.layer === L && c.reg === R);
      return xs.length < 3 ? { v: 'thin', style: thin } : { v: arrow(mean(xs)), style: shade(mean(xs)) };
    }) }));
    const subs = Object.keys(SN).map((k) => ({ k, name: SN[k], chg: mean(cos.filter((c) => c.sub === k)) })).sort((a, b) => sk(b) - sk(a));
    const sorted = cos.filter((c) => Number.isFinite(c.chg)).sort((a, b) => sk(b) - sk(a));
    const movers = [sorted[0], sorted[1], sorted[sorted.length - 2], sorted[sorted.length - 1]].map((c) => ({ name: c.name, tag: LN[c.layer] + ' · ' + RS[c.reg], chgTxt: c.chgTxt, pick: c.pick }));
    const up = 'alarm', down = 'cool', neu = 'mute';
    const D = [
      ['Example: a leading foundry reports monthly revenue well above last year','Supports the chip capex cycle; watch whether orders hold into Q1.','Chips','Asia ex-CN','Risk down',down,'Both models','Company release','8 Dec'],
      ['Example: data-centre developer prices a large bond at a wider spread','Financing gets dearer at the margin; first test of appetite for neocloud debt.','Infrastructure','US','Risk up',up,'Both models','SEC 8-K','8 Dec'],
      ['Example: new export licence rule for advanced accelerators','Narrows China revenue for US chip designers; local suppliers gain share.','Chips','China/HK','Risk up',up,'Gemini ranked higher','Official notice','7 Dec'],
      ['Example: hyperscaler lifts next-year capex guidance','Demand signal for the whole stack; free cash flow narrows further.','Infrastructure','US','Neutral',neu,'Both models','Earnings call','4 Dec'],
      ['Example: memory contract prices rise for a third quarter','HBM stays tight; Korean exports confirm the trend.','Chips','Asia ex-CN','Risk down',down,'Claude ranked higher','Industry release','3 Dec'],
      ['Example: utility files for a large data-centre grid connection','','Energy','US','','','','Utility filing','2 Dec'],
      ['Example: European grid-equipment maker reports record orders','','Energy','Europe','','','','Company release','1 Dec'],
      ['Example: business development company marks down a GPU loan','','Infrastructure','US','','','','SEC 10-Q','28 Nov'],
      ['Example: chip supplier takes a stake in an AI lab customer','','Models','US','','','','Press release','27 Nov'],
      ['Example: Korean chip exports up sharply in the first 20 days','','Chips','Asia ex-CN','','','','Customs data','21 Nov'],
      ['Example: central bank flags concentration in AI-linked credit','','Infrastructure','Europe','','','','Stability report','20 Nov'],
      ['Example: software company cuts its AI revenue outlook','','Applications','US','','','','Earnings call','19 Nov'],
      ['Example: Chinese cloud provider launches an in-house accelerator','','Chips','China/HK','','','','Company release','18 Nov'],
      ['Example: GPU rental prices fall for the fourth week','','Infrastructure','US','','','','Price index','14 Nov'],
      ['Example: rating agency puts a neocloud on negative watch','','Infrastructure','US','','','','Rating action','12 Nov'],
      ['Example: Japanese equipment maker raises its full-year forecast','','Chips','Asia ex-CN','','','','Company release','10 Nov'],
      ['Example: model lab closes a new funding round','','Models','US','','','','Press release','7 Nov'],
      ['Example: power-price spike in a data-centre hub','','Energy','Europe','','','','Market data','5 Nov']];
    const top = W === 'y' ? 3 : 5, moreN = W === 'y' ? 8 : W === 'w' ? 10 : 13;
    const mk = (d, i) => ({ rank: i + 1, headline: d[0], why: d[1] || 'Why it matters, in one line.', layer: d[2], region: d[3], risk: d[4] || 'Neutral', riskColor: d[5] || neu, agreed: d[6] || 'Both models', source: d[7], date: d[8] });
    const devs = D.slice(0, top).map(mk), moreDevs = D.slice(top, top + moreN).map((d, i) => mk(d, i + top));
    const tabDefs = [['global','Global AI'],['regions','Regions'],['layers','Layers'],['companies','Companies'],['calls','Earnings calls'],['debt','Debt & spillovers'],['etf','ETF AI exposure'],['insiders','Insider trading'],['big','Big 5 listed'],['bubble','Bubble check'],['power','Power'],['stress','Stress test'],['track','Track record'],['method','Method']];
    const R = S.region, rc = cos.filter((c) => c.reg === R).sort((a, b) => sk(b) - sk(a));
    const rLayers = ['energy','chips','infra','apps'].map((L) => { const xs = rc.filter((c) => c.layer === L);
      return xs.length ? { name: LN[L], chg: pct(mean(xs)), n: xs.length, best: xs[0].name, worst: xs[xs.length - 1].name } : { name: LN[L], chg: '—', n: 0, best: '—', worst: '—' }; });
    const leads = { us: [['Hyperscaler capex, next-12-month guidance','$612bn','quarterly'],['NFCI credit sub-index','−0.41','weekly'],['GPU rental, H100 per hour','$1.92','weekly']],
      eu: [['ECB 10-year yield','2.41%','daily'],['Power price, German baseload','€94/MWh','daily'],['Grid-equipment order backlog','+18% y/y','quarterly']],
      cn: [['USD/CNY','7.12','daily'],['China internet ETF (KWEB) vs S&P','−4.1%','daily'],['Local accelerator shipments','[curated]','quarterly']],
      as: [['TSMC monthly revenue','+38% y/y','monthly'],['Korea chip exports, days 1–20','+29% y/y','3 a month'],['DRAM contract price direction','up','quarterly']] }[R];
    const L = S.layer, lc = cos.filter((c) => c.layer === L).sort((a, b) => sk(b) - sk(a));
    const lSubs = Object.keys(SN).filter((k) => lc.some((c) => c.sub === k)).map((k) => { const xs = lc.filter((c) => c.sub === k);
      return { name: SN[k], chg: pct(mean(xs)), n: xs.length, br: Math.round(xs.filter((c) => c.ma > 0).length / xs.length * 100) + '%' }; });
    const co = cos.find((c) => c.t === S.co) || cos[40];
    const base = 10 + this.hsh(co.t + 'b') * 30, qs = ['Q2 25','Q3 25','Q4 25','Q1 26','Q2 26','Q3 26'];
    const qv = qs.map((l, i) => ({ l, cx: base * (1 + i * 0.13) * (0.9 + this.hsh(co.t + i) * 0.2), op: base * 1.25 * (1 + i * 0.05) * (0.92 + this.hsh(co.t + 'o' + i) * 0.16) }));
    const qmax = Math.max(...qv.map((q) => Math.max(q.cx, q.op)));
    const coQ = qv.map((q) => ({ hc: Math.round(q.cx / qmax * 130) + 'px', ho: Math.round(q.op / qmax * 130) + 'px', ratio: Math.round(q.cx / q.op * 100) + '%', lab: q.l + '\n$' + q.cx.toFixed(1) + ' / ' + q.op.toFixed(1) + 'bn' }));
    const lastR = qv[5].cx / qv[5].op;
    const gds = [['Raised','cool'],['Kept','mute'],['Cut','alarm']];
    const notes = ['Example: AI demand ahead of supply; capex plan kept', 'Example: margins up on mix; cautious on China', 'Example: raised data-centre capex for next year', 'Example: inventory build at customers flagged', 'Example: new long-term supply contracts signed', 'Example: lease commitments rise faster than revenue'];
    const revQ = co.mcap * (0.012 + this.hsh(co.t + 'rq') * 0.03);
    const coReg = qs.slice().reverse().map((q, i) => { const h = this.hsh(co.t + q), rv = revQ * (1 - i * 0.04), m = parseFloat(co.f.em) + (h - 0.5) * 6, gd = gds[h > 0.7 ? 0 : h > 0.2 ? 1 : 2];
      return { q, rev: rv.toFixed(1), g: pct(-5 + h * 50), eb: (rv * m / 100).toFixed(1), m: m.toFixed(0) + '%', cx: (qv[5 - i].cx * 0.3).toFixed(1), lev: co.f.lev, gd: gd[0], gc: gd[1], note: notes[Math.floor(h * notes.length)] }; });
    const callCos = ['NVDA','MSFT','GOOGL','AMZN','META','ORCL','AVGO','2330','000660','ASML','CRWV','PLTR'].map((t) => cos.find((c) => c.t === t));
    const calls = callCos.map((c) => { const h = this.hsh(c.t + 'call'), gd = gds[h > 0.6 ? 0 : h > 0.15 ? 1 : 2];
      return { name: c.name, pick: c.pick, d: c.f.call, g: c.f.g, m: (h > 0.5 ? '+' : '−') + (Math.abs(h - 0.5) * 6).toFixed(1) + ' pp', gd: gd[0], gc: gd[1], note: notes[Math.floor(h * notes.length)] }; });
    const lTop = lc.slice().sort((a, b) => b.mcap - a.mcap).slice(0, 10);
    const coKpis = [{ l: 'Price, ' + winLabel, v: co.chgTxt, c: '' }, { l: 'vs 200-day average', v: co.maTxt, c: '' },
      { l: 'Capex / op. cash flow, last Q', v: Math.round(lastR * 100) + '%', c: lastR > 1 ? 'alarm' : lastR > 0.85 ? 'warm' : 'cool' },
      { l: 'Forward P/E vs 5-yr avg', v: (20 + this.hsh(co.t + 'pe') * 25).toFixed(1) + ' / ' + (18 + this.hsh(co.t + 'p5') * 15).toFixed(1), c: '' },
      { l: 'Insider net, 90 days', v: '−$' + Math.round(this.hsh(co.t + 'i') * 900) + 'm', c: '' }, { l: LIVE ? 'Weight in AI basket (equal)' : 'Weight in MSCI World', v: co.wTxt, c: '' }];
    const featured = ['MSFT','NVDA','GOOGL','AMZN','META','ORCL','CRWV','AVGO','2330','000660','ASML','PLTR'];
    const coPills = featured.map((t) => { const c = cos.find((x) => x.t === t); return { id: t, label: c.name, on: S.co === t, pick: go({ co: t }) }; });
    const spill = [
      ['Banks','Loans to data-centre builders vs tier-1 capital, largest US and EU banks','4.8%','+0.3 pp','Watch','warm'],
      ['Private credit','Discount of listed BDCs to net asset value (BIZD)','−7.2%','−2.1 pp','Watch','warm'],
      ['Bond market','Fed credit-stress indices (NFCI credit, CMDI)','−0.41 / 0.22','+0.04','Calm','cool'],
      ['Data-centre ABS and CMBS','Spread of data-centre securitisations over Treasuries','[curated]','—','Calm','cool'],
      ['Neocloud borrowers','Bond and loan prices of GPU-backed borrowers','91.5','−3.0','Stress','alarm'],
      ['Vendor financing','Chip suppliers’ stakes and guarantees in their own customers','$58bn','+$6bn','Watch','warm'],
      ['Utilities and power','Capex of utilities serving data centres; power prices in hubs','+22% y/y','+3 pp','Watch','warm'],
      ['Insurers and pensions','Holdings of private AI-infrastructure debt, from filings','[curated]','—','Calm','cool']].map((s) => ({ ch: s[0], g: s[1], lv: s[2], d: s[3], st: s[4], c: s[5] }));
    const etfs = [
      ['iShares Core MSCI World','IWDA','24.8%','+0.6 pp','+3.9 pp','26.1%','+$1.9bn','Weight rising','warm'],
      ['Vanguard FTSE All-World','VWRL','22.9%','+0.5 pp','+3.4 pp','23.7%','+$0.8bn','Weight rising','warm'],
      ['iShares MSCI ACWI','SSAC','23.1%','+0.5 pp','+3.5 pp','24.0%','+$0.3bn','Weight rising','warm'],
      ['SPDR S&P 500','SPY','33.6%','+0.8 pp','+4.8 pp','39.2%','−$4.2bn','Weight up, money out','alarm'],
      ['Invesco QQQ','QQQ','51.2%','+1.1 pp','+6.0 pp','52.8%','+$2.6bn','Weight rising','warm'],
      ['iShares Core MSCI EM','EIMI','21.4%','+0.9 pp','+5.2 pp','27.5%','+$0.6bn','Weight rising','warm'],
      ['iShares STOXX Europe 600','EXSA','7.9%','+0.1 pp','+0.7 pp','15.8%','−$0.2bn','Stable','mute']].map((e) => ({ n: e[0], t: e[1], w: e[2], d30: e[3], d1y: e[4], top: e[5], fl: e[6], r: e[7], c: e[8] }));
    const line = (a) => a.map((v, i) => (i * 600 / (a.length - 1)).toFixed(1) + ',' + (180 - v / 60 * 180).toFixed(1)).join(' ');
    const gr = (b, s) => Array.from({ length: 24 }, (_, i) => b + i * s + Math.sin(i * 0.7) * 0.8);
    const flowVals = [3, -1, 4, 2, -3, 5, 1, -2, 6, 2, -4, 3];
    const insVals = [420, 380, 610, 290, 840, 520, 460, 700, 980, 610, 540, 760], insMax = Math.max(...insVals);
    const ins = ['NVIDIA','Microsoft','Alphabet','Amazon','Meta','Broadcom','Oracle','Palantir','AMD','CoreWeave'].map((n) => { const c = cos.find((x) => x.name === n); const hv = this.hsh(n + 'ins' + W);
      return { name: n, pick: c.pick, s: Math.round(50 + hv * 1200).toLocaleString('en-US'), b: hv > 0.8 ? '1.2' : '0', u: Math.round(hv * 15) + '%', f: 4 + Math.round(hv * 30), vs: (hv > 0.5 ? '+' : '−') + Math.round(Math.abs(hv - 0.5) * 140) + '%', c: hv > 0.75 ? 'alarm' : '' }; });
    const bigNotes = { NVDA: 'Supplier to everyone above it; its guidance sets the tone for the chip layer.', MSFT: 'Large disclosed AI revenue; capex now close to operating cash flow.', GOOGL: 'Own chips and models; the most self-financed of the hyperscalers.', AMZN: 'Biggest capex budget; cloud growth is the test of the spending.', META: 'Spends without selling cloud capacity; uses off-balance-sheet vehicles.' };
    const big = ['NVDA','MSFT','GOOGL','AMZN','META'].map((t) => { const c = cos.find((x) => x.t === t); const hv = this.hsh(t + 'big');
      return { name: c.name, t, chgTxt: c.chgTxt, pts: c.lv ? lPts(lSlice(c.lv.daily, c.lv.weekly, S), 200, 40) : this.pts(this.series(40, hv * 6 + sc, 0.2, 1.2), 200, 40), pe: (24 + hv * 14).toFixed(1) + ' / ' + (22 + hv * 6).toFixed(1),
        cx: Math.round(60 + hv * 50) + '%', ai: t === 'META' ? 'not split out' : '$' + Math.round(20 + hv * 60) + 'bn run-rate', ins: '−$' + Math.round(hv * 900) + 'm', w: c.wTxt, note: bigNotes[t], pick: c.pick }; });
    const i00 = S.start === '2022' ? 0 : tFirst(2025, 0, 1), idx = Array.from({ length: 120 }, (_, k) => TEMP.idx[Math.round(i00 + (TEMP.n - 1 - i00) * k / 119)]);
    const toY = (v) => (220 - v / 100 * 220).toFixed(1);
    const idxPts = idx.map((v, i) => (i * 800 / 119).toFixed(1) + ',' + toY(v)).join(' ');
    const bandPts = idx.map((v, i) => (i * 800 / 119).toFixed(1) + ',' + toY(v + 6)).concat(idx.slice().reverse().map((v, i) => ((119 - i) * 800 / 119).toFixed(1) + ',' + toY(v - 6))).join(' ');
    const sp = (name, seed, d, a, chg, color) => ({ name, pts: this.pts(this.series(60, seed + sc, d, a), 160, 32), chg, color });
    const hl = { y: 'Chips lead again while financing costs edge up for data-centre debt', w: 'A strong week for memory and Asia; private credit softens',
      m: 'A month of rotation: chips and power up, applications down', q: 'The quarter so far belongs to Asian chips; US software lags',
      ytd: 'A year of record capex, carried by chips and power', all: 'Since the cycle began, chips have done most of the work' }[W];
    return {
      cos, sorted, subs, mean, pct, arrow, LN, RN, RS, SN, regs, layers, qv, lastR, W,
      updMsg: LIVE_MSG, doUpdate: () => loadLive(true),
      wins: winDefs.map(([id, label]) => ({ id, label, on: W === id, pick: go({ win: id }) })),
      pickStart: (e) => this.setState({ start: e.target.value }), winRange: LIVE ? lRange(S) : ranges[W], winLabel, startLabel: startTxt,
      idxDelta: tDelta(TEMP.idx, S) + ' ' + { y: 'vs previous session', w: 'vs 7 days ago', m: 'vs 30 days ago', q: 'since 1 Oct', ytd: 'since 2 Jan', all: 'since ' + startTxt }[W],
      blocks: TB.map((b, k) => { const val = TEMP.blocks[k][TEMP.n - 1]; return { name: k === 4 ? 'Geopol.' : b[0], v: Math.round(val), d: tDelta(TEMP.blocks[k], S), color: val >= 80 ? 'alarm' : val >= 60 ? 'warm' : 'mute' }; }),
      headline: hl, verdict: 'Both models read a hot but not extreme market. They agree price momentum carries the index; they split on whether wider data-centre bond spreads are noise or the start of a credit turn.',
      breadth: LIVE ? Math.round(cos.filter((c) => c.ma > 0).length / cos.filter((c) => Number.isFinite(c.ma)).length * 100) : null,
      sparks: LIVE ? lSparks(S, pct) : [sp('Credit stress (NFCI)', 0.4, -0.05, 0.9, '−0.01', 'cool'), sp('Semis vs S&P 500', 2.1, 0.12, 1.4, pct(sc * 0.4), 'warm'), sp('VIX', 4.2, 0, 1.8, '16.4', 'mute'), sp('AI weight, MSCI World', 3.3, 0.08, 0.6, '24.8%', 'mute')],
      movers, devs, moreDevs, showMore: S.more, toggleMore: go({ more: !S.more }),
      moreLabel: S.more ? 'Show fewer articles' : 'More articles (' + moreDevs.length + ')',
      regionHeads: regs.map((r) => ({ label: RS[r], pick: go({ tab: 'regions', region: r }) })), matrix,
      best: subs[0].name + ' · ' + pct(subs[0].chg), worst: subs[subs.length - 1].name + ' · ' + pct(subs[subs.length - 1].chg),
      tabs: tabDefs.map(([id, label]) => ({ id, label, on: S.tab === id, pick: go({ tab: id }) })),
      tGlobal: S.tab === 'global', tRegions: S.tab === 'regions', tLayers: S.tab === 'layers', tCompanies: S.tab === 'companies', tDebt: S.tab === 'debt', tEtf: S.tab === 'etf', tIns: S.tab === 'insiders', tBig: S.tab === 'big', tMethod: S.tab === 'method',
      idxPts, bandPts,
      scen: [{ name: 'Expansion continues', c: '35%', g: '45%' }, { name: 'Orderly correction', c: '40%', g: '35%' }, { name: 'Deleveraging', c: '15%', g: '10%' }, { name: 'Geopolitical shock', c: '10%', g: '10%' }],
      regionPills: regs.map((r) => ({ id: r, label: RN[r], on: R === r, pick: go({ region: r }) })), rName: RN[R],
      rKpis: [{ l: 'Basket, ' + winLabel, v: pct(mean(rc)) }, { l: 'Names tracked', v: rc.length }, { l: 'Breadth (above 200-day)', v: Math.round(rc.filter((c) => c.ma > 0).length / rc.length * 100) + '%' },
        { l: 'Best', v: rc[0].t + ' ' + rc[0].chgTxt }, { l: 'Worst', v: rc[rc.length - 1].t + ' ' + rc[rc.length - 1].chgTxt }],
      rLayers, rLeads: leads.map((x) => ({ n: x[0], v: x[1], f: x[2] })), rCos: rc,
      layerPills: layers.map((x) => ({ id: x, label: LN[x], on: L === x, pick: go({ layer: x }) })), lName: LN[L].toLowerCase(),
      isModels: L === 'models', notModels: L !== 'models', lSubs, lCos: lc,
      labs: [['OpenAI','Microsoft (stake)'],['Anthropic','Amazon, Alphabet (stakes)'],['xAI','none'],['Mistral','none'],['DeepSeek','none']].map((x) => ({ n: x[0], p: x[1] })),
      lTop, coReg, calls, tCalls: S.tab === 'calls',
      seasonKpis: [{ l: 'Calls reviewed, Q3 2026', v: '68 / 70' }, { l: 'Guidance raised', v: '29' }, { l: 'Guidance cut', v: '7' }, { l: 'Median revenue growth', v: '+21%' }, { l: 'Median net debt / EBITDA', v: '0.6x' }],
      nextCalls: [['20 Jan','ASML','Chips'],['21 Jan','TSMC','Chips'],['28 Jan','Microsoft','Infrastructure'],['28 Jan','Meta','Infrastructure'],['4 Feb','Alphabet','Infrastructure'],['25 Feb','NVIDIA','Chips']].map((x) => ({ d: x[0], name: x[1], l: x[2] })),
      coPills, co, coKpis, coQ, coPts: co.lv ? lPts(lSlice(co.lv.daily, co.lv.weekly, S), 400, 110) : this.pts(this.series(50, this.hsh(co.t) * 7 + sc, co.chg / 40, 1.3), 400, 110),
      coRead: lastR > 1 ? 'Capex now exceeds operating cash flow; the gap is funded with debt and leases. Claude flags it; Gemini sees it as temporary.' : 'Capex is high but covered by operating cash flow. Both models see no funding stress here.',
      spill, capex: [{ name: 'Microsoft', v: '78%', w: '52%', color: 'cool' }, { name: 'Alphabet', v: '71%', w: '47%', color: 'cool' }, { name: 'Amazon', v: '96%', w: '64%', color: 'warm' }, { name: 'Meta', v: '88%', w: '59%', color: 'warm' }, { name: 'Oracle', v: '142%', w: '95%', color: 'alarm' }],
      fin: [['8 Dec','Example: data-centre developer bond, 7-year','Bond'],['3 Dec','Example: private-credit facility for a GPU cluster','Private credit'],['27 Nov','Example: off-balance-sheet vehicle for a campus build','SPV'],['19 Nov','Example: chip supplier takes a stake in a customer lab','Circular'],['12 Nov','Example: GPU-backed loan refinanced at a higher rate','Private credit'],['5 Nov','Example: hyperscaler term loan for a new region','Bank loan']].map((f) => ({ date: f[0], text: f[1], type: f[2] })),
      etfs, etfL1: line(gr(42, 0.4)), etfL2: line(gr(28, 0.25)), etfL3: line(gr(20, 0.2)),
      flowBars: flowVals.map((v) => ({ up: (v > 0 ? v * 11 : 0) + 'px', dn: (v < 0 ? -v * 11 : 0) + 'px' })),
      ins, insBars: insVals.map((v, i) => ({ h: Math.round(v / insMax * 140) + 'px', c: i === 8 ? 'alarm' : 'mute' })),
      big
    };
  }
}
