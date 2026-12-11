# Builds a static, script-free HTML copy of the AI Cycle Monitor for reading by a person or a language model.
# Text and tables are taken from the rendered page with every tab and toggle open (index.html?all=1), quarter to date,
# so the file says what the page says.
# Usage: python3 make_export.py <out.html>      (needs the page served at http://localhost:8770/)
import asyncio, sys, re, json, html, pathlib, datetime as dt
from decimal import Decimal, ROUND_HALF_UP
REPO = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / 'page/tools'))
from shot import open_page, URL
from playwright.async_api import async_playwright
sys.path.insert(0, str(REPO / 'export'))
from static_text import to_static

OUT = pathlib.Path(sys.argv[1])
DATA = REPO / 'page/dist/data'
WINS = [('y', 'Last session'), ('w', '7 days'), ('m', '30 days'), ('m3', '3 months'), ('m6', '6 months'), ('y1', '12 months'), ('q', 'Quarter to date'), ('ytd', 'Year to date'), ('so', 'Since the sell-off began'), ('all22', 'Since Nov 2022')]
LN = {'energy': 'Energy', 'chips': 'Chips', 'infra': 'Infrastructure', 'apps': 'Applications'}
SN = {'mat': 'Raw materials', 'pow': 'Power & cooling', 'eqp': 'Equipment', 'fab': 'Foundry', 'des': 'Design & memory', 'net': 'Network & servers', 'dc': 'Data centres & neoclouds', 'hyp': 'Hyperscalers', 'app': 'Applications'}
RN = {'us': 'United States', 'eu': 'Europe', 'cn': 'China / HK', 'as': 'Asia ex-China'}
MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

# Runs in the page: turns a part of the rendered page into plain headings, paragraphs, lists and tables.
SER_JS = r"""() => {
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const escA = s => esc(s).replace(/"/g, '&quot;');
  const SKIP = 'script,style,canvas,svg,button:not(.lk),.pills,.filters,.lg,.hl,.seg,.spk,.meter,.ec,.tr,.sep,nav,.hist,.tog-s,details.pq-m>summary';
  const skip = e => e.matches(SKIP) || e.hasAttribute('_echarts_instance_') || e.dataset.x === '1';
  const isNum = s => /^[−+–-]?[$€]?[\d.,]+\s?(%|bp|pt|m|bn|tn|x)?$/.test(s.trim()) || s.trim() === '–' || s.trim() === '—';
  function inlNode(n, sofar) {
    if (n.nodeType === 3) return esc(n.textContent);
    if (n.nodeType !== 1 || skip(n)) return '';
    const t = n.tagName;
    if (t === 'BR') return ' ';
    if (t === 'B' || t === 'STRONG') { const x = inl(n); return x.trim() ? '<b>' + x + '</b>' : ''; }
    if (t === 'A') { const h = n.getAttribute('href') || '', ti = n.getAttribute('title'); return /^https?:\/\//.test(h) ? '<a href="' + escA(h) + '"' + (ti ? ' title="' + escA(ti) + '"' : '') + '>' + inl(n) + '</a>' : inl(n); }
    if (n.classList.contains('tg')) return ' <small>[' + inl(n).trim() + ']</small> ';
    if (n.classList.contains('chip')) return ' [' + inl(n).trim() + '] ';
    if (t === 'SMALL') { const x = inl(n).trim(); if (!x) return ''; return x.replace(/<[^>]+>/g, '').length <= 3 ? ' ' + x : ((sofar || '').replace(/<[^>]+>/g, '').trim() ? '<br>' : '') + '<small>' + x + '</small>'; }
    return inl(n);
  }
  function inl(node) { let s = ''; for (const n of node.childNodes) s += inlNode(n, s); return s; }
  const isBlock = e => { const d = getComputedStyle(e).display; return !(d.startsWith('inline') || d === 'contents'); };
  function cell(el) {
    if (el.tagName === 'UL' || el.tagName === 'OL') return '<ul>' + [...el.children].map(li => '<li>' + cell(li) + '</li>').join('') + '</ul>';
    const kids = [...el.children].filter(c => !skip(c));
    if (!kids.some(c => isBlock(c) || c.tagName === 'UL' || c.tagName === 'OL')) return inl(el).trim();
    const lines = []; let cur = '';
    const flush = () => { if (cur.replace(/<[^>]+>/g, '').trim()) lines.push(cur.trim()); cur = ''; };
    for (const n of el.childNodes) {
      if (n.nodeType === 3) { cur += esc(n.textContent); continue; }
      if (n.nodeType !== 1 || skip(n)) continue;
      if (n.tagName === 'UL' || n.tagName === 'OL') { flush(); lines.push(cell(n)); continue; }
      if (n.classList.contains('gauges')) { flush(); const g = [...n.children].map(x => inl(x).trim()).filter(Boolean).join(' · '); if (g) lines.push(g); continue; }
      if (isBlock(n)) { flush(); let x = cell(n); if (x) { if (/^(H5|H6|DT)$/.test(n.tagName)) x = '<b>' + x + '</b>'; else if (n.tagName === 'SMALL') x = '<small>' + x + '</small>'; lines.push(x); } continue; }
      cur += inlNode(n, cur);
    }
    flush();
    return lines.join('<br>').replace(/<br>(<ul>)/g, '$1').replace(/(<\/ul>)<br>/g, '$1');
  }
  const td = (h, tag) => { const plain = h.replace(/<[^>]+>/g, ''); return '<' + (tag || 'td') + (isNum(plain) && plain.trim() ? ' class="r"' : '') + '>' + h + '</' + (tag || 'td') + '>'; };
  function table(t, cls) {
    const rows = [...t.rows].filter(r => r.dataset.x !== '1'); if (!rows.length) return '';
    const ncol = Math.max(...rows.map(r => [...r.cells].reduce((a, c) => a + c.colSpan, 0)));
    const data = rows.map(r => ({ head: r.parentElement.tagName === 'THEAD', cells: [...r.cells].map(c => ({ tag: c.tagName.toLowerCase(), span: c.colSpan, h: cell(c) })) }));
    const drop = [];
    for (let k = 0; k < ncol; k++) {
      let seen = false, empty = true;
      for (const r of data) { if (r.head || r.cells.length !== ncol) continue; seen = true; if (r.cells[k].h.replace(/<[^>]+>/g, '').trim()) { empty = false; break; } }
      if (seen && empty) drop.push(k);
    }
    let h = '<div class="tw"><table' + (cls ? ' class="' + cls + '"' : '') + '>';
    for (const r of data) {
      let cells = r.cells;
      if (cells.length === ncol) cells = cells.filter((c, k) => !drop.includes(k)); else cells = cells.map(c => c.span === ncol ? Object.assign({}, c, { span: ncol - drop.length }) : c);
      h += '<tr>' + cells.map(c => { const plain = c.h.replace(/<[^>]+>/g, ''); return '<' + c.tag + (c.span > 1 ? ' colspan="' + c.span + '"' : '') + (c.tag === 'td' && isNum(plain) && plain.trim() ? ' class="r"' : '') + '>' + c.h + '</' + c.tag + '>'; }).join('') + '</tr>';
    }
    return h + '</table></div>';
  }
  const isRow = e => e.nodeType === 1 && (e.matches('.hb, .stat, .kpi, .smp, .chn-r, .nm') || (e.tagName === 'DIV' && e.parentElement && e.parentElement.matches('.wk')));
  const kindOf = e => { for (const k of ['hb', 'stat', 'kpi', 'smp', 'chn-r', 'nm']) if (e.classList.contains(k)) return k; return 'wk'; };
  const HEAD = { stat: ['Measure', 'Value', 'Detail'], kpi: ['Measure', 'Value', 'Detail'], smp: ['Layer', 'Stocks', 'Change in the window', 'Breadth'], 'chn-r': ['Channel and who it touches', 'What is known, from dated research', 'Gauges and reading'], nm: ['Date', 'Item', 'Type'] };
  function rowsTable(grp, kind) {
    let rows;
    if (kind === 'hb') {
      rows = grp.map(r => { const lab = r.children[0]; let name = '', det = ''; if (lab) { const c = lab.cloneNode(true); c.querySelectorAll('small').forEach(x => x.remove()); name = inl(c).trim(); det = [...lab.querySelectorAll('small')].map(x => inl(x).trim()).join(' '); } const v = r.querySelector('.v'); return [name, det, v ? inl(v).trim() : '']; });
      const hasDet = rows.some(r => r[1]);
      rows = rows.map(r => hasDet ? r : [r[0], r[2]]);
      return '<div class="tw"><table><tr><th>Name</th>' + (hasDet ? '<th>Detail</th>' : '') + '<th>Value</th></tr>' + rows.map(r => '<tr>' + r.map((x, i) => i === 0 ? '<th>' + x + '</th>' : td(x)).join('') + '</tr>').join('') + '</table></div>';
    }
    rows = grp.map(r => (kind === 'smp' ? [...r.querySelectorAll('.smp-h > *, .smp-v > *')] : [...r.children]).filter(c => !skip(c)).map(c => cell(c)));
    const n = Math.max(...rows.map(r => r.length)), hd = HEAD[kind];
    return '<div class="tw"><table>' + (hd ? '<tr>' + hd.slice(0, n).map(x => '<th>' + x + '</th>').join('') + '</tr>' : '') + rows.map(r => '<tr>' + r.map((x, i) => i === 0 ? '<th>' + x + '</th>' : td(x)).join('') + '</tr>').join('') + '</table></div>';
  }
  function blocks(el) {
    let out = ''; const kids = [...el.childNodes]; let i = 0;
    while (i < kids.length) {
      const n = kids[i];
      if (n.nodeType === 3) { if (n.textContent.trim()) out += '<p>' + esc(n.textContent.trim()) + '</p>'; i++; continue; }
      if (n.nodeType !== 1 || skip(n)) { i++; continue; }
      if (isRow(n)) { const kind = kindOf(n), grp = [n]; let j = i + 1; while (j < kids.length && (kids[j].nodeType !== 1 || (isRow(kids[j]) && kindOf(kids[j]) === kind && !skip(kids[j])))) { if (kids[j].nodeType === 1) grp.push(kids[j]); j++; } out += rowsTable(grp, kind); i = j; continue; }
      out += block(n); i++;
    }
    return out;
  }
  function block(n) {
    const t = n.tagName;
    if (n.dataset.mark) return '<!--' + n.dataset.mark + '-->';
    if (/^H[1-6]$/.test(t)) { const x = inl(n).trim(); return x ? '<' + t.toLowerCase() + '>' + x + '</' + t.toLowerCase() + '>' : ''; }
    if (t === 'P') { const x = inl(n).trim(); return x ? '<p' + (n.matches('.note, .fs, .who, .ex, .tgs') ? ' class="s"' : '') + '>' + x + '</p>' : ''; }
    if (t === 'BLOCKQUOTE') { const x = [...n.children].flatMap(p => p.tagName === 'DETAILS' ? [...p.children] : [p]).filter(p => !skip(p)).map((p, i) => { const y = inl(p).trim(); return y && i === 0 && p.classList.contains('pq-k') ? '<b>' + y + '</b>' : y; }).filter(Boolean).join('<br>'); return x ? '<blockquote>' + x + '</blockquote>' : ''; }
    if (t === 'DETAILS' && n.classList.contains('tog')) { const ti = n.querySelector(':scope > summary .tog-t'), bd = n.querySelector(':scope > .tog-b'); return '<h3>' + (ti ? inl(ti).trim() : '') + '</h3>' + (bd ? blocks(bd) : ''); }
    if (t === 'TABLE') return table(n);
    if (t === 'UL' || t === 'OL') return cell(n);
    if (n.classList.contains('tg')) return '<p class="s">[' + inl(n).trim() + ']</p>';
    if (n.classList.contains('rng')) return '<p class="s">' + inl(n).trim() + '</p>';
    const kids = [...n.children].filter(c => !skip(c));
    if (!kids.some(c => isBlock(c) || isRow(c) || /^(TABLE|UL|OL|DL|BLOCKQUOTE|FIGURE|P|H[1-6])$/.test(c.tagName))) { const x = inl(n).trim(); return x ? '<p>' + x + '</p>' : ''; }
    return blocks(n);
  }
  window.__ser = { blocks, block, table, inl, cell };
  return true; }"""

def fmt_pct(v, dec=1):
    # the data file carries two decimals; round them as written (6.55 reads 6.6), the way the page does
    if v is None: return '–'
    q = Decimal(str(abs(v))).quantize(Decimal(1) if abs(v) >= 100 else Decimal(10) ** -dec, rounding=ROUND_HALF_UP)
    if abs(v) >= 100: s = f'{q:,.0f}'
    else: s = f'{q:.{dec}f}'
    if float(s.replace(',', '')) == 0: return '0.0%'
    return ('−' if v < 0 else '+') + s + '%'
def fmt_when(iso):
    m = re.match(r'(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?', iso)
    y, mo, d, hh, mm = m.groups()
    return f'{int(d)} {MON[int(mo) - 1]} {y}' + (f', {hh}:{mm} UTC' if hh else '')
E = lambda s: html.escape(s, quote=False)

async def click(pg, k, wait=350):
    await pg.evaluate("(k) => document.querySelector('[data-k=\"' + k + '\"]').click()", k); await pg.wait_for_timeout(wait)
async def open_tables(pg):
    for k in await pg.evaluate("[...document.querySelectorAll('[data-k^=\"tv-\"]')].map(x => x.getAttribute('data-k'))"):
        if k != 'tv-tmain': await pg.evaluate("(k) => { const b = document.querySelector('[data-k=\"' + k + '\"]'); if (/^Show table/.test(b.innerText.trim())) b.click(); }", k); await pg.wait_for_timeout(150)

async def period(pg, value, wait=600):
    await pg.select_option('#period', value); await pg.wait_for_timeout(wait)

async def capture():
    cap = {}
    async with async_playwright() as p:
        b, pg, errs = await open_page(p, 1440, 1000, 'light', url=URL + '?all=1')      # every tab on one page, every toggle open
        # every period: headline, layer-by-region table and sub-layers
        cap['win'] = {}
        for w, _ in WINS:
            await period(pg, w)
            cap['win'][w] = await pg.evaluate(r"""() => ({
              h1: document.querySelector('#markets .lead').innerText.trim(),
              rng: (document.querySelector('#markets .rng') || { innerText: '' }).innerText.trim().replace(/^Period:\s*/, ''),
              heat: [...document.querySelector('#markets table.heat:not(.brl):not(.pls)').rows].map(r => [...r.cells].map(c => c.innerText.trim())),
              subs: [...document.querySelectorAll('#markets .subs-list .hb')].map(r => { const lab = r.children[0].cloneNode(true); const sm = lab.querySelector('small'); const n = sm ? sm.textContent.trim() : ''; if (sm) sm.remove(); return [lab.textContent.trim(), n, r.querySelector('.v').innerText.trim()]; }) })""")
        # this year, week by week: the tables behind three charts
        await period(pg, 'ytd'); await open_tables(pg); await pg.evaluate(SER_JS)
        cap['ytd'] = await pg.evaluate(r"""() => { const o = {}; for (const k of ['tv-cmpline', 'tv-evcline', 'tv-cashline']) { const f = document.querySelector('[data-k="' + k + '"]').closest('figure'); o[k] = window.__ser.table(f.querySelector('.tv table')); } return o; }""")
        # the main view: quarter to date
        await period(pg, 'q', 700); await open_tables(pg); await pg.evaluate(SER_JS)
        cap['news_order'] = await pg.evaluate("[...document.querySelectorAll('#news a.hd, #news .nm a')].map(a => a.innerText.trim())")
        cap['evc_order'] = await pg.evaluate("[...document.querySelectorAll('#evc .enews a')].map(a => a.innerText.trim())")
        cap['main'] = await pg.evaluate(r"""() => {
          // leave out sample blocks; mark where the two headline lists go
          document.querySelectorAll('.tg-sample').forEach(t => { const b = t.closest('aside, figure, .stack-s, .read'); if (b) b.dataset.x = '1'; else t.dataset.x = '1'; });
          document.querySelectorAll('#app > footer table tr').forEach(r => { if (r.cells.length && r.cells[r.cells.length - 1].innerText.trim() === 'Sample') r.dataset.x = '1'; });
          const nl = document.querySelector('#news ol.nl'); if (nl) nl.dataset.mark = 'NEWS';
          document.querySelectorAll('#news .nm').forEach(e => { (e.closest('details.tog') || e.parentElement).dataset.x = '1'; });
          const en = document.querySelector('#evc .enews'); if (en) en.dataset.mark = 'EVCNEWS';
          const S = window.__ser, q = s => document.querySelector(s), o = {};
          o.h1 = q('#markets .lead').innerText.trim(); o.dek = S.inl(q('#markets .fs-l')).trim();
          o.status = [...q('header.band .mast').querySelectorAll('span, p, small, div')].map(e => e.children.length ? '' : e.innerText.trim()).filter(x => /Prices to|Snapshot/.test(x))[0] || '';
          const kn = q('#markets .kpis + .note');
          o.kpis = S.blocks(q('#markets .kpis')) + (kn ? S.block(kn) : '');
          q('#markets .kpis').parentElement.dataset.x = '1';        // the headline block goes to its own section of the export
          o.verdict = q('#reentry h1').innerText.trim();
          for (const id of ['reentry', 'markets', 'news', 'evc', 'cash', 'compare', 'macro']) o[id] = S.blocks(q('#' + id));
          o.spill = S.blocks(q('#spill'));
          o.regions = {}; for (const id of ['eu', 'apac', 'cn', 'es']) if (q('#' + id)) o.regions[id] = S.blocks(q('#' + id));
          o.adfeeds = q('#adnews .togs') ? S.blocks(q('#adnews .togs')) : '';
          o.footer = S.blocks(q('#app > footer'));
          o.titles = [...document.querySelectorAll('#reentry .ft, #markets .ft-l, #evc .ft-l, #cash .ft-l, #compare .ft-l, #macro .ft-l, #spill .ft-l')].filter(e => !e.closest('[data-x="1"]')).map(e => [e.closest('section').id, e.innerText.trim()]);
          return o; }""")
        cap['errs'] = errs
        await b.close()
    return cap

CSS = """:root{color-scheme:light dark;--ink:#14213d;--mut:#566079;--line:#d7dce7;--bg:#fff;--soft:#f3f5fa;--acc:#1746c7}
@media(prefers-color-scheme:dark){:root{--ink:#e8ecf4;--mut:#a7b0c4;--line:#2c3550;--bg:#0f1526;--soft:#18203a;--acc:#8fb5ff}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;overflow-wrap:anywhere}
header,main,footer{max-width:1120px;margin:0 auto;padding:0 20px}
h1{font-size:1.8rem;line-height:1.2;margin:28px 0 6px}
h2{font-size:1.45rem;line-height:1.25;margin:48px 0 8px;padding-top:14px;border-top:2px solid var(--ink)}
h3{font-size:1.15rem;line-height:1.3;margin:30px 0 6px}
h4{font-size:1rem;line-height:1.35;margin:24px 0 6px}
p{margin:8px 0;max-width:80ch}
p.s,small{color:var(--mut);font-size:.84rem}
p.lead{font-size:1.3rem;line-height:1.3;font-weight:650;max-width:44ch;margin:10px 0}
blockquote{margin:12px 0;padding:8px 14px;border-left:3px solid var(--acc);background:var(--soft);max-width:80ch}
.tw{overflow-x:auto;margin:10px 0}
table{border-collapse:collapse;font-size:.9rem}
th,td{border-bottom:1px solid var(--line);padding:5px 12px 5px 0;text-align:left;vertical-align:top;font-weight:400}
tr:first-child>th{font-weight:650;border-bottom:1px solid var(--ink);vertical-align:bottom}
td.r{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
td,th{overflow-wrap:break-word}
tr>th:first-child{min-width:9em}
table.w1{min-width:720px}
table.w2{min-width:1040px}
td ul{margin:0;padding-left:18px}
a{color:var(--acc)}
ul{margin:6px 0;padding-left:20px;max-width:80ch}
nav{margin:14px 0 0;font-size:.95rem}
nav{line-height:1.9;color:var(--mut)}
nav a{white-space:nowrap}
footer{margin-top:48px;padding-bottom:40px}"""

def build(cap):
    latest = json.load(open(DATA / 'latest.json')); news = json.load(open(DATA / 'news.json'))
    m = cap['main']; out = []
    news_asof = fmt_when(news['asof_utc']); snap = fmt_when(latest['asof_utc'])
    ana = json.load(open(DATA / 'analysis.json')); ref_read = (ana.get('ref') or {}).get('read')
    ref_read = f"{int(ref_read[8:10])} {dt.date.fromisoformat(ref_read):%b %Y}" if ref_read else 'a date not recorded'
    last_close = fmt_when(max(c['last_date'] for c in latest['companies']))
    fix = lambda h: re.sub(r',? updated [^\]<]*? ago', f', as of {news_asof}', h)
    def strip_h2(h):  # the page's own section heading is replaced by ours; its tags and window are kept
        return re.sub(r'^<h2>.*?</h2>', '', h, count=1, flags=re.S)

    # headline lists with full dates
    by_title = {}
    for i in news['items']: by_title.setdefault(i['title'], i)
    def news_table(order):
        rows = []
        for n, t in enumerate(order, 1):
            i = by_title[t]
            rows.append(f'<tr class="nw"><td class="r">{n}</td><td>{fmt_when(i["date"])}</td><td><a href="{html.escape(i["link"])}">{E(t)}</a></td><td>{E(i["source"])}</td><td>{E(i["layer"])}, {E(i["region"])}</td><td>{"Financing or earnings" if i["fin"] else ""}</td></tr>')
        return '<div class="tw"><table><tr><th>Rank</th><th>Published</th><th>Headline</th><th>Publisher</th><th>Layer, region</th><th>Flag</th></tr>' + ''.join(rows) + '</table></div>'
    evc_by = {}
    for i in news['evc']['items']: evc_by.setdefault(i['title'], i)
    def evc_table(order):
        rows = [f'<tr class="nw"><td>{fmt_when(evc_by[t]["date"])}</td><td><a href="{html.escape(evc_by[t]["link"])}">{E(t)}</a></td><td>{E(evc_by[t]["source"])}</td><td>{E(evc_by[t].get("kind", ""))}</td></tr>' for t in order]
        return '<div class="tw"><table><tr><th>Published</th><th>Headline</th><th>Publisher</th><th>Kind</th></tr>' + ''.join(rows) + '</table></div>'

    # tables across the six windows, read from the page in each window
    W = cap['win']; heads = ''.join(f'<th>{lab}</th>' for _, lab in WINS)
    def heat_col(w, row_name, col_name):
        t = W[w]['heat']; ci = t[0].index(col_name); r = next(x for x in t if x[0] == row_name); return r[ci]
    lay_rows = ''
    for code, name in [('energy', 'Energy'), ('chips', 'Chips'), ('infra', 'Infrastructure'), ('apps', 'Applications')]:
        lay_rows += f'<tr class="lw" data-l="{code}"><th>{name}</th>' + ''.join(f'<td class="r">{heat_col(w, name, "All regions")}</td>' for w, _ in WINS) + '</tr>'
    lay_rows += '<tr><th>All layers, 84 stocks</th>' + ''.join(f'<td class="r">{heat_col(w, "All layers", "All regions")}</td>' for w, _ in WINS) + '</tr>'
    regs = [c for c in W['q']['heat'][0][1:] if c != 'All regions']
    reg_rows = ''.join(f'<tr><th>{E(rn)}</th>' + ''.join(f'<td class="r">{heat_col(w, "All layers", rn)}</td>' for w, _ in WINS) + '</tr>' for rn in regs)
    sub_names = [s[0] for s in W['q']['subs']]
    sub_rows = ''
    for sn in sub_names:
        n = next(s[1] for s in W['q']['subs'] if s[0] == sn)
        sub_rows += f'<tr><th>{E(sn)}</th><td class="r">{n}</td>' + ''.join('<td class="r">' + next((s[2] for s in W[w]['subs'] if s[0] == sn), '–') + '</td>' for w, _ in WINS) + '</tr>'
    multi = (f'<h3>The same baskets in every period</h3><p class="s">Read from the page in each of {len(WINS)} periods. Equal-weight averages in local currency, dividends included. The short periods count market sessions: 7 days is the last 5 sessions and 30 days the last 21. 3, 6 and 12 months run by the calendar.</p>'
             f'<h4>By layer</h4><div class="tw"><table><tr><th>Layer</th>{heads}</tr>{lay_rows}</table></div>'
             f'<h4>By region, all layers</h4><div class="tw"><table><tr><th>Region</th>{heads}</tr>{reg_rows}</table></div>'
             f'<h4>By sub-layer</h4><div class="tw"><table><tr><th>Sub-layer</th><th>Stocks</th>{heads}</tr>{sub_rows}</table></div>')
    head_rows = ''.join(f'<tr><th>{lab}</th><td>{E(W[w]["rng"])}</td><td>{E(W[w]["h1"])}</td></tr>' for w, lab in WINS)

    # the 84 stocks, straight from the data file
    cs = sorted(latest['companies'], key=lambda c: (list(LN).index(c['layer']), list(SN).index(c['sub']), c['name']))
    so_day = fmt_when(latest['ai']['start'])
    RE = latest.get('reentry') or {}
    week_end = fmt_when(RE['week_ending']) if RE else 'not loaded'
    week_state = '' if not RE else (', a final reading' if RE.get('final') else ', still provisional')
    n_weeks = len(RE.get('history', []))
    n_reb = sum(1 for h in RE.get('history', []) if h[2])
    rebuilt_note = f', and {n_reb} of the {n_weeks} weeks were rebuilt afterwards from the data of {fmt_when(latest["asof_utc"][:10])} instead of being read at their own close' if n_reb else ''
    co_rows = ''
    for c in cs:
        ch = c['ch']; late = c['first_date'] > '2022-12-01'
        co_rows += (f'<tr class="co"><th>{E(c["name"])}</th><td>{E(c["t"])}</td><td>{LN[c["layer"]]}</td><td>{E(SN[c["sub"]])}</td><td>{RN[c["reg"]]}</td>'
                    + ''.join(f'<td class="r">{fmt_pct(ch.get(k) if k != "so" else c.get("so"))}</td>' for k, _ in WINS)
                    + f'<td class="r">{fmt_pct(c.get("ma200"))}</td><td>{("first traded " + fmt_when(c["first_date"])) if late else ""}</td></tr>')
    stocks = ('<p class="s">Total return in local currency, from the data file behind the page. “Against 200-day average” is how far the last close stands above or below the average of the last 200 closes. '
              f'Stocks that began trading after November 2022 are counted from their first day. Last close: {last_close}. '
              f'The sell-off began on {so_day}.</p>'
              f'<div class="tw"><table><tr><th>Company</th><th>Ticker</th><th>Layer</th><th>Sub-layer</th><th>Region</th>{heads}<th>Against 200-day average</th><th>Note</th></tr>{co_rows}</table></div>')

    keys = ''.join(f'<li><a href="#{ "spill" if sid == "dives" else sid }">{E(t)}</a></li>' for sid, t in m['titles'] if re.search(r'\d', t) and not re.match(r'(Ten|Seven|Top) ', t))
    toc = [('read-first', 'Read this first'), ('reentry', 'Re-entry lights'), ('headline', 'Headline'), ('markets', 'Layers and regions'), ('news', 'News'), ('evc', 'Entravision'), ('adnews', 'Ad-tech news sources'), ('cash', 'Cash and bonds'), ('compare', 'Side by side'), ('spill', 'Spillover'), ('macro', 'US macro'), ('stocks', 'The 84 stocks'), ('paths', 'Paths this year'), ('sources', 'Sources and method')]

    out.append(f'<header><h1>AI Cycle Monitor: static export</h1><p>{E(m["status"])} News as of {news_asof}. Main view: quarter to date, {E(W["q"]["rng"])}.</p>'
               '<nav>' + ' · '.join(f'<a href="#{i}">{t}</a>' for i, t in toc) + '</nav></header><main>')
    out.append(f"""<section id="read-first"><h2>Read this first</h2>
<p>This is a static copy of the AI Cycle Monitor, a page that follows AI-related shares and what their rise or fall does to other markets. It holds text and tables only: no charts and no scripts. On the interactive page the content sits in eight tabs, with the detail in rows that open; here every row is open and everything is in one column. A few notes below still mention the page’s controls, such as the Period menu.</p>
<ul>
<li><b>Dates.</b> Prices are daily closes to {last_close}. The snapshot was taken on {snap}; the news list on {news_asof}. A date written without a year is in 2026.</li>
<li><b>Re-entry lights.</b> Five rules, each green, amber or red, read once a week on the weekly close: here the week to {week_end}{week_state}. They do not move between weekly closes. The rules, every figure behind them and {n_weeks} weeks of history are in the next section. A green light says that a condition is met; it is not a recommendation. The thresholds have not been tested against history{rebuilt_note}.</li>
<li><b>Main view.</b> Titles, quoted sentences and bar lists are for the quarter to date ({E(W["q"]["rng"])}). Other horizons are in the tables: last session, 7 days, 30 days, 3, 6 and 12 months, year to date, since the sell-off began on {so_day}, and since November 2022. Some parts do not change with the period and say so: the lights, breadth, the volatility structure, the three ratios, the dollar effect and US macro.</li>
<li><b>Three kinds of content.</b> Live figures are computed from Yahoo Finance closes, FRED series and SEC filings. Dated research is taken from public reports, each linked with its date; the readings attached to it were written by an AI model (Claude Fable 5.2) on 8 Dec 2026 and were not reviewed by a person. The dated rows in tables (valuation against history, euro-area surveys, GPU rents, Entravision’s debt terms) were looked up by Claude on {ref_read}, each with its source and date. Titles and the quoted sentences under them are written by a rule from the numbers shown.</li>
<li><b>Left out.</b> The page also carries placeholder views with made-up values, to show how they will work: a temperature index for the AI cycle, model analysis, company financials, sector debt, index-fund holdings, sector insider trades, power and a stress test, plus an example calendar and a one-page brief that leads with that index. None of that is in this file.</li>
<li><b>Not covered.</b> Volumes of bond issuance and off-balance-sheet financing, margin debt, ETF flows and positioning, and EV to sales. Some figures are dated research, not live: the S&amp;P 500’s forward and trailing P/E against their history (FactSet), the premium on reported earnings that the first light compares with its own median (Robert Shiller’s data), euro-area surveys, flash inflation and market pricing for the ECB, GPU rental prices and the terms of Entravision’s debt. They are updated by hand.</li>
<li><b>How the numbers are built.</b> The AI basket is 84 stocks, equal weight, in local currency, dividends included: an average, so a few very large gains can lift it well above the typical stock. Funds are total return in their own currency, euros or dollars, as marked. The sell-off is dated from the last day the basket stood within 3% of its high. “Moves with AI” is the correlation of weekly returns with the basket over 52 weeks.</li>
<li><b>About the reader.</b> Nothing here describes the person reading it: no holdings, amounts, time horizon, home currency or tax position. Any conclusion about what someone should do depends on those.</li>
</ul>
<p>Analysis for information. Not investment advice.</p></section>""")
    lights = re.sub(r'<h1>(.*?)</h1>', r'<p class="lead">\1</p>', m['reentry'], count=1, flags=re.S)
    lights = re.sub(r'<(/?)h2>', r'<\1h3>', lights)
    out.append(f'<section id="reentry"><h2>Re-entry lights, week to {week_end}</h2>' + lights + '</section>')
    out.append(f'<section id="headline"><h2>Headline and key figures, quarter to date</h2><p class="lead">{E(m["h1"])}</p><p>{m["dek"]}</p>{m["kpis"]}'
               f'<h3>Main readings</h3><p class="s">Titles of the page’s main charts and tables, each linked to its section. Those that follow the period are for the quarter to date.</p><ul>{keys}</ul>'
               f'<h3>The headline in each period</h3><div class="tw"><table><tr><th>Period</th><th>Dates</th><th>Headline</th></tr>{head_rows}</table></div></section>')
    out.append('<section id="markets"><h2>AI stocks by layer and region (AI Markets)</h2>' + strip_h2(m['markets']) + multi + '</section>')
    out.append('<section id="news"><h2>News</h2>' + strip_h2(m['news']).replace('<!--NEWS-->', f'<p class="s">The {len(cap["news_order"])} highest-ranked articles of the quarter view, in the page’s order. Times are publication times in UTC. Only the headline, the publisher and the link are kept.</p>' + news_table(cap['news_order'])) + '</section>')
    out.append('<section id="evc"><h2>Entravision (NYSE: EVC)</h2>' + strip_h2(m['evc']).replace('<!--EVCNEWS-->', evc_table(cap['evc_order'])) + '</section>')
    if m.get('adfeeds'): out.append('<section id="adnews"><h2>Ad-tech news: sources</h2><p class="s">The ad-tech headlines themselves change every day and stay on the live page; this is where they come from.</p>' + m['adfeeds'] + '</section>')
    out.append('<section id="cash"><h2>Cash and bonds</h2>' + strip_h2(m['cash']) + '</section>')
    out.append('<section id="compare"><h2>Side by side: every asset in one place</h2>' + strip_h2(m['compare']) + '</section>')
    out.append('<section id="spill"><h2>Spillover beyond AI</h2><p class="s">From the page’s Spillover tab, shown in its default frame, since the sell-off began. The deep dives hold sample values and are left out.</p>' + m['spill'] + '</section>')
    for rid, rname in (('eu', 'EU'), ('apac', 'APAC ex CN'), ('cn', 'CN'), ('es', 'España')):
        if m.get('regions', {}).get(rid): out.append(f'<section id="{rid}"><h2>Regional markets: {rname}</h2><p class="s">From the page’s {rname} tab, quarter to date: indexes, sectors or funds, the largest companies, 10-year yields and currencies, in local currency.</p>' + strip_h2(m['regions'][rid]) + '</section>')
    out.append('<section id="macro"><h2>US macro</h2>' + strip_h2(m['macro']) + '</section>')
    out.append('<section id="stocks"><h2>The 84 stocks in the AI basket</h2>' + stocks + '</section>')
    out.append('<section id="paths"><h2>Paths this year, week by week</h2><p class="s">The tables behind three of the page’s charts in its year-to-date window: change since 31 Dec 2025, with dividends and distributions included. They show the high of 22 Jun, the summer fall and the second high of 6 Oct.</p>'
               '<p class="s">These paths average each stock’s change since 31 Dec 2025, as if the basket had been bought that day and left alone, so the stocks that rose most weigh more as the year goes on. The dates of the two highs, and the statement that the basket was back within 4% of its June high on 6 Oct, come from an index that is re-weighted equally every day. The two measures differ: on weekly closes the paths below put early October about 9% below the June high, the re-weighted index about 4% below.</p>'
               '<h3>AI basket against a world index fund, dividend stocks, bonds and cash</h3>' + cap['ytd']['tv-cmpline']
               + '<h3>Entravision against the AI basket and its peers</h3>' + cap['ytd']['tv-evcline']
               + '<h3>AI basket against cash in dollars and euros</h3>' + cap['ytd']['tv-cashline'] + '</section>')
    out.append('<section id="sources"><h2>Sources and method</h2>' + m['footer'] + '</section></main>')
    out.append(f'<footer><p class="s">Static export made on {dt.datetime.now(dt.timezone.utc).day} {dt.datetime.now(dt.timezone.utc):%b %Y} from the snapshot of {snap}. Analysis for information. Not investment advice.</p></footer>')
    body = to_static(fix('\n'.join(out)))          # reword the sentences that point at charts, colours and controls
    def widen(mm):  # tables with long text scroll sideways on a small screen instead of squeezing their columns
        cells = [len(re.sub(r'<[^>]+>', '', c)) for c in re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>', mm.group(0), re.S)]
        longest = max(cells or [0]); cls = 'w2' if longest > 220 else 'w1' if longest > 60 else ''
        return mm.group(0).replace('<table>', f'<table class="{cls}">', 1) if cls else mm.group(0)
    body = re.sub(r'<table>.*?</table>', widen, body, flags=re.S)
    body = re.sub(r'<(p|li|td|th|blockquote|h[1-6])( [^>]*)?>\s+', lambda mm: '<' + mm.group(1) + (mm.group(2) or '') + '>', body)
    # one row or block per line, so the source reads well as plain text too
    body = re.sub(r'(</tr>|</p>|</h[1-6]>|</blockquote>|</ul>|</section>|</nav>|<table[^>]*>|<section[^>]*>|<ul>)(?!\n)', r'\1\n', body)
    doc = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n'
           f'<title>AI Cycle Monitor: static export, prices to {last_close}</title>\n<style>\n{CSS}\n</style>\n</head>\n<body>\n{body}\n</body>\n</html>\n')
    return doc

async def main():
    cap = await capture()
    if cap['errs']: print('page errors while capturing:', cap['errs'])
    doc = build(cap); OUT.write_text(doc, encoding='utf-8')
    print('wrote', OUT, len(doc.encode()), 'bytes;', len(cap['news_order']), 'headlines,', len(cap['evc_order']), 'company headlines;', doc.count('<table'), 'tables')

asyncio.run(main())
