# Acceptance checks for the static export of the AI Cycle Monitor.
# Usage: python3 check_export.py <export.html>
# Needs the live page served at http://localhost:8770/ (the published build) to compare against.
import asyncio, sys, re, json, pathlib, statistics
import html as H
REPO = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / 'page/tools'))
from shot import open_page, CHROME, URL
sys.path.insert(0, str(REPO / 'export'))
try:
    from static_text import to_static
except ImportError:                       # before the rewording existed
    def to_static(s): return s
from playwright.async_api import async_playwright

EXPORT = pathlib.Path(sys.argv[1])
DATA = REPO / 'page/dist/data'
PERIODS = ('y', 'w', 'm', 'm3', 'm6', 'y1', 'q', 'ytd', 'so', 'all22')
MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
def fmt_d(iso): y, mo, d = iso[:10].split('-'); return f'{int(d)} {MON[int(mo) - 1]} {y}'
res = []
def ok(name, cond, detail=''):
    res.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(detail)[:900] if detail != '' else ''))
# Spacing and the square brackets the export puts round the page's labels are not content.
def squeeze(s): return re.sub(r'[\s\[\]]+', '', s)
# Left out on purpose: the header of a column of small trend charts, and the two source rows that describe sample views.
OMITTED = {'Two years', 'AI Temperature and model analysis', 'Sample values until the daily Claude and Gemini run is connected', 'Company financials, debt, index funds, insiders, power', 'Sample values until SEC filings and the other feeds are connected', 'Sample'}
LINK = re.compile(r'https?://|#[\w-]+$')
TIP = re.compile(r"how to (trade|invest|buy)|price prediction|stock forecast|stocks? (i.d|to) (buy|watch)|i.d (buy|invest in)|could soar|^move over\b|should you buy|\bpicks? for\b|^prediction:|^not \w+\. not \w+\.|stocks? for investors|in these \d+ stocks", re.I)

# What the page shows in the quarter view with every toggle open, read independently of the exporter: every visible text fragment of the live sections.
# Left out on both sides: controls, legends, small charts, the 26-week colour strip (the same weeks are in the table under it),
# the teaser on a toggle row (it repeats a figure from inside) and the "Full reading" label.
PAGE_JS = r"""() => {
  const hide = (sel, root) => (root || document).querySelectorAll(sel).forEach(e => { e.style.display = 'none'; });
  hide('button:not(.lk), .pills, .filters, .lg, .hl, .seg, .spk, .meter, .ec, nav, .hist, .tog-s, details.pq-m > summary');
  document.querySelectorAll('.tg-sample').forEach(t => { const b = t.closest('aside, figure, .stack-s, .read'); if (b) b.style.display = 'none'; else t.style.display = 'none'; });
  hide('#news ol.nl, #evc .enews');
  document.querySelectorAll('#news .nm').forEach(e => { (e.closest('details.tog') || e.parentElement).style.display = 'none'; });
  document.querySelectorAll('.tg').forEach(t => { if (/ ago\b/.test(t.innerText)) t.style.display = 'none'; });
  const roots = { reentry: ['#reentry'], markets: ['#markets'], news: ['#news'], evc: ['#evc'], cash: ['#cash'], compare: ['#compare'], spill: ['#dives .panel'], macro: ['#macro'], footer: ['#app > footer'] };
  const out = {};
  for (const k in roots) out[k] = roots[k].map(s => { const e = document.querySelector(s); return e ? e.innerText : ''; }).join('\n');
  out.status = document.querySelector('header.band .mast') ? document.querySelector('header.band .mast').innerText : '';
  out.tables = document.querySelectorAll('#reentry table, #markets table, #evc table, #cash table, #compare table, #dives .panel table, #macro table').length;
  out.togs = [...document.querySelectorAll('main details.tog')].filter(d => d.style.display !== 'none' && !d.closest('#dives')).map(d => d.querySelector('.tog-t').innerText.trim());
  return out; }"""

async def main():
    ok('file exists', EXPORT.exists(), EXPORT)
    if not EXPORT.exists(): return
    raw = EXPORT.read_text(encoding='utf-8'); size = len(raw.encode())
    # review of phase 3: the opening list must not call covered figures missing, and must date the rows added by hand
    _nc = re.search(r'<li><b>Not covered[^<]*</b>(.*?)</li>', raw, re.S); _nct = _nc.group(1) if _nc else ''
    ok("the opening list does not call valuation, capex or GPU rents missing, and says which figures are dated research", bool(_nc) and 'capex' not in _nct.lower()
       and 'Forward valuations' not in _nct and 'only valuation here' not in raw and 'dated research' in _nct.lower(), _nct[:400])
    _ana = json.load(open(DATA / 'analysis.json')); _rd = (_ana.get('ref') or {}).get('read')
    ok('the opening list says when the dated rows were looked up', bool(_rd) and ('looked up by Claude on ' + fmt_d(_rd)) in raw.split('How the numbers are built')[0], _rd)
    ok('starts as an HTML5 document', raw.lstrip().lower().startswith('<!doctype html>'))
    ok('size is reasonable (60 KB to 600 KB)', 60_000 < size < 600_000, f'{size} bytes')
    ok('self-contained: no script, no outside stylesheet, image, frame or fetch', not re.search(r'<script|<link\b|<img\b|<iframe|<object|<embed|\bsrc=|@import|url\(|fetch\(', raw, re.I), re.findall(r'<script|<link\b|<img\b|<iframe|\bsrc=|@import|url\(', raw, re.I)[:5])
    hrefs = re.findall(r'href="([^"]*)"', raw)
    ok('links are plain http(s) or in-page anchors', hrefs and all(LINK.match(h) for h in hrefs), f'{len(hrefs)} links; bad: ' + str([h for h in hrefs if not LINK.match(h)][:3]))
    pats = {'email': r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', 'google key': r'AIza[0-9A-Za-z_\-]{20,}', 'secret': r'(?i)(api[_-]?key|secret|token|password|bearer)\s*["\':=]\s*["\']?[A-Za-z0-9_\-]{12,}', 'personal': r'(?i)\b(pau|quevedo|falkensee|vesting|steuer|parqet|portfolio of the reader)\b', 'hex key': r'\b[a-f0-9]{32}\b'}
    hits = {n: len(re.findall(p, raw)) for n, p in pats.items()}
    ok('no keys, e-mail addresses or personal data', not any(hits.values()), hits)
    ok('no relative times', not re.search(r'\b\d+ (min|h) ago\b|\bupdated [^<]{0,20} ago\b', raw), re.findall(r'[^<>]{0,30}\b\d+ (?:min|h) ago\b', raw)[:3])
    ok('no publisher summaries carried over', '"summary"' not in raw)

    news = json.load(open(DATA / 'news.json')); latest = json.load(open(DATA / 'latest.json'))
    async with async_playwright() as p:
        # the export itself, with scripts switched off
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        text = {}
        for w in (390, 1440):
            ctx = await b.new_context(viewport={'width': w, 'height': 900}, java_script_enabled=False); pg = await ctx.new_page(); errs = []; reqs = []
            pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') else None); pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('request', lambda r: reqs.append(r.url) if not r.url.startswith('file:') else None)
            await pg.goto('file://' + str(EXPORT.resolve())); await pg.wait_for_timeout(400)
            m = await pg.evaluate("({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, h2: [...document.querySelectorAll('h2')].map(h => h.innerText.trim()), tables: document.querySelectorAll('table').length, text: document.body.innerText, title: document.title, leak: /<\\/?(td|tr|div|span|table)\\b/.test(document.body.innerText), wide: [...document.querySelectorAll('table')].filter(t => { const r = t.getBoundingClientRect(); const pr = t.parentElement.getBoundingClientRect(); return r.width > pr.width + 2 && getComputedStyle(t.parentElement).overflowX === 'visible'; }).length, small: [...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && e.innerText && e.innerText.trim() && parseFloat(getComputedStyle(e).fontSize) < 11).length })")
            ok(f'opens without scripts at {w}px: no errors, no outside requests', not errs and not reqs, (errs + reqs)[:3])
            ok(f'no sideways overflow at {w}px', m['sw'] <= m['iw'] + 1 and m['wide'] == 0, f"page {m['sw']} vs window {m['iw']}, tables spilling {m['wide']}")
            text[w] = m; await ctx.close()
        m = text[1440]; E = squeeze(m['text'])
        ok('no markup leaking into the text', not m['leak'])
        gone = [x for x in ('Hatched cells', 'grey line', 'four panels', 'This chart', 'Select a ', 'Period menu does not apply', 'Deeper blue', 'dashed lines', 'Above the line', 'the chart starts', 'falling line', 'Tabs, period and toggles') if x in m['text']]
        ok('no sentence points at a chart, a colour or a control that a static file does not have', not gone, gone)
        ok('no text smaller than 11px', m['small'] == 0, m['small'])
        want = ['Read this first', 'Re-entry lights', 'Headline', 'AI stocks by layer and region', 'News', 'Entravision', 'Cash and bonds', 'Side by side', 'Spillover', 'US macro', 'The 84 stocks', 'Sources and method']
        missing = [x for x in want if not any(x.lower() in h.lower() for h in m['h2'])]
        ok('all sections present', not missing, f"missing {missing}; found {m['h2']}")
        for bad in ('AI Temperature', 'Sample values', 'Example calendar', 'likely range', 'What the models say', 'Track record'):
            ok(f'sample content left out: "{bad}"', bad not in m['text'])

        # the live page with every section and toggle open, quarter to date, read independently
        b2, pg, errs = await open_page(p, 1440, 1000, 'light', url=URL + '?all=1')
        await pg.select_option('#period', 'q'); await pg.wait_for_timeout(900)
        for k in await pg.evaluate("[...document.querySelectorAll('[data-k^=\"tv-\"]')].map(x => x.getAttribute('data-k'))"):
            if k != 'tv-tmain': await pg.evaluate("(k) => { const b = document.querySelector('[data-k=\"' + k + '\"]'); if (/^Show table/.test(b.innerText.trim())) b.click(); }", k); await pg.wait_for_timeout(200)
        shown = await pg.evaluate("[...document.querySelectorAll('#news a.hd, #news .nm a')].map(a => a.innerText.trim())")
        shown_evc = await pg.evaluate("[...document.querySelectorAll('#evc .enews a')].map(a => a.innerText.trim())")
        page = await pg.evaluate(PAGE_JS); await b2.close()
        tot = miss_n = 0; miss = []
        for sec, t in page.items():
            if sec in ('tables', 'status', 'togs'): continue
            for f in {x.strip() for x in re.split(r'[\n\t]+', t)}:
                if len(f) < 2 or f in OMITTED: continue
                f = to_static(f).strip()          # the export rewords the few sentences that point at charts and controls
                if len(f) < 2: continue
                tot += 1
                if squeeze(f) not in E: miss_n += 1; miss.append(f'{sec}: {f[:110]}')
        ok('every piece of text the page shows in its live sections, toggles open, is in the export', tot > 1200 and miss_n == 0, f'{tot} fragments, {miss_n} missing: ' + ' || '.join(miss[:12]))
        new = [f for f in {to_static(x.strip()).strip() for sec in ('reentry',) for x in re.split(r'[\n\t]+', page[sec]) if x.strip() not in OMITTED} if len(f) >= 2]
        ok('the Re-entry tab is in the export in full', len(new) > 150 and not [f for f in new if squeeze(f) not in E], f'{len(new)} fragments; missing: ' + ' || '.join([f[:90] for f in new if squeeze(f) not in E][:6]))
        h34 = {x.strip() for x in re.findall(r'<h[34][^>]*>(.*?)</h[34]>', raw, re.S)}
        ok('every toggle of the page is a titled part of the export', page['togs'] and not [t for t in page['togs'] if H.escape(t, quote=False) not in h34 and t not in h34], [t for t in page['togs'] if H.escape(t, quote=False) not in h34 and t not in h34][:5])
        RE = latest.get('reentry') or {}; INS = latest.get('internals') or {}; FX = latest.get('fx') or {}
        names = {'broad': 'Broad market discount', 'credit': 'Credit contagion', 'rates': 'Rates and bond volatility', 'turn': 'Capitulation and technical turn in AI', 'cash': 'Real cash drag and low-correlation funds'}
        lights = re.search(r'<section id="reentry">(.*?)</section>', raw, re.S)
        rows = re.findall(r'<tr>(.*?)</tr>', lights.group(1), re.S) if lights else []
        badl = []
        for s in RE.get('signals', []):
            r = next((x for x in rows if names[s['id']] in x), None)
            word = {'green': 'Green', 'amber': 'Amber', 'red': 'Red'}.get(s['status'], 'No reading')
            if not r or word not in re.sub(r'<[^>]+>', ' ', r): badl.append((s['id'], word))
        ok('the five lights carry the colour word of the data file', len(RE.get('signals', [])) == 5 and not badl, badl)
        # phase 2: valuation, capex, net liquidity and the euro pulse, with the figures of the data file
        from decimal import Decimal, ROUND_HALF_UP
        def hu(x, d=0): return str(abs(Decimal(str(x))).quantize(Decimal(1).scaleb(-d), rounding=ROUND_HALF_UP))
        CX, LQ, EU, VA = latest.get('capex') or {}, latest.get('liquidity'), latest.get('euro') or {}, latest.get('valuation') or {}
        want = [hu(r['ratio']) + '%' for r in CX.get('rows', []) if r.get('ratio') is not None] + ([hu(LQ['net'], 2) + 'trillion'] if LQ else []) + \
               [hu(EU[k], 2) + '%' for k in ('bund2', 'bund10', 'hicp') if EU.get(k) is not None] + [hu(s['pe_fwd'], 1) for s in VA.get('stocks', []) if s.get('pe_fwd') is not None]
        lost = [w for w in want if squeeze(w) not in E]
        ok('valuation, capex, net liquidity and the euro pulse are in the export with the figures of the data file', bool(CX) and bool(VA) and len(want) >= 8 and not lost, (len(want), lost))
        # phase 3: Entravision's cohort, debt, short interest and compute costs, and the dated research rows
        A = json.load(open(DATA / 'analysis.json')); REF = A.get('ref') or {}
        EV = latest.get('evc') or {}
        want3 = [str(r['v']) + '%' if r['k'] in ('core', 'hicp_flash') else str(r['v']) for r in REF.get('euro', []) if r.get('v') is not None and r['k'] in ('pmi', 'core', 'hicp_flash')] + \
                ['$' + format(r['v'], '.2f') for r in REF.get('gpu', []) if r['k'] in ('h100', 'b200')] + \
                [format(r['v'], '.1f') for r in REF.get('val', []) if r['k'] in ('fpe', 'tpe')] + \
                (['$' + format(EV['debt']['debt'], '.1f') + 'm', '$' + format(EV['debt']['net'], '.1f') + 'm'] if EV.get('debt') else []) + \
                ([format(EV['short_hist'][-1]['shares'] / 1e6, '.1f') + 'm'] if EV.get('short_hist') else []) + \
                (['Mobile user-acquisition and performance ad-tech leaders'] if EV.get('cohort') else [])
        lost3 = [w for w in want3 if squeeze(w) not in E]
        ok('the Entravision additions and the dated research rows are in the export with their figures', len(want3) >= 9 and not lost3, (len(want3), lost3))
        ok('the week read and whether it is final are stated', bool(RE) and squeeze('Week to ' + fmt_d(RE['week_ending'])) in E and (('final' in m['text']) if RE.get('final') else ('provisional' in m['text'])), RE.get('week_ending'))
        weeks = [h for h in RE.get('history', [])]
        wk_rows = [r for r in rows if re.search(r'\d{1,2} [A-Z][a-z]{2} 20\d\d', r) and len(re.findall(r'Green|Amber|Red|No reading', r)) >= 5]
        ok('one row per week of light history', len(weeks) > 0 and len(wk_rows) == len(weeks), f'{len(wk_rows)} rows vs {len(weeks)} weeks')
        b0 = (INS.get('breadth') or {}).get('all') or {}
        ok('breadth, volatility structure, relative strength and the dollar effect are in the export with the figures of the data file',
           bool(b0) and all(squeeze(x) in E for x in [f"{b0['a20']:.1f}%", f"{b0['a50']:.1f}%", f"{b0['a200']:.1f}%", f"{b0['low10']:.1f}%", 'VIX over three-month VIX', 'AI basket over consumer staples', 'Chip fund over consumer staples', 'Equal-weight S&P 500 over the S&P 500', f"{FX['eurusd']['last']:.4f}", 'MSCI World, in dollars', 'MSCI World, in euros']),
           [x for x in [f"{b0.get('a50', 0):.1f}%", 'VIX over three-month VIX', 'AI basket over consumer staples', 'MSCI World, in euros'] if squeeze(x) not in E])
        ok('"Not investment advice" is stated', 'Not investment advice' in m['text'])
        st = next((l for l in page['status'].split('\n') if l.startswith('Prices to')), ''); ok('snapshot time stated as on the page', bool(st) and squeeze(st) in E, st)
        ok('at least as many tables as the page has in those sections', m['tables'] >= page['tables'], f"export {m['tables']} vs page {page['tables']}")

        # headlines: same ranked list as the page, with absolute dates, links and no stock pitches
        titles = {i['title'] for i in news['items']} | {i['title'] for i in news['evc']['items']}
        rows = re.findall(r'<tr[^>]*class="nw"[^>]*>(.*?)</tr>', raw, re.S)
        got = [re.sub(r'<[^>]+>', '', re.search(r'<a [^>]*>(.*?)</a>', r, re.S).group(1)) for r in rows if '<a ' in r]
        got = [H.unescape(g).strip() for g in got]
        ok('headlines come from the news file', len(got) >= 40 and all(g in titles for g in got), f'{len(got)} headlines; unknown: ' + str([g for g in got if g not in titles][:2]))
        ok('headlines keep the page ranking', got[:len(shown)] == shown, f'page shows {len(shown)}; first mismatch: ' + str(next(((a, b_) for a, b_ in zip(got, shown) if a != b_), None)))
        ok('Entravision headlines are the ones the page lists', got[len(shown):] == shown_evc, f'{len(got) - len(shown)} vs {len(shown_evc)}')
        ok('no stock-pitch headline', not [g for g in got if TIP.search(g)], [g for g in got if TIP.search(g)][:2])
        ok('every headline row has a full date and a link', all(re.search(r'\d{1,2} [A-Z][a-z]{2} 2026', r) and 'href="http' in r for r in rows), len(rows))

    # the two tables built from the data file
    cs = latest['companies']
    crow = re.findall(r'<tr[^>]*class="co"[^>]*>(.*?)</tr>', raw, re.S)
    ok('one row per stock in the basket', len(crow) == len(cs) == 84, f'{len(crow)} rows, {len(cs)} companies')
    def num(s):
        s = re.sub(r'<[^>]+>', '', s).replace('−', '-').replace('%', '').replace('+', '').replace(',', '').strip()
        try: return float(s)
        except ValueError: return None
    bad = []
    for c in cs:
        r = next((x for x in crow if re.search(r'<t[dh][^>]*>\s*' + re.escape(H.escape(c['name'], quote=False)) + r'\s*<', x)), None)
        if not r: bad.append(c['name'] + ': no row'); continue
        cells = [num(x) for x in re.findall(r'<td[^>]*>(.*?)</td>', r, re.S)]
        vals = [v for v in cells if v is not None]
        for key in ('m3', 'm6', 'y1', 'q', 'ytd', 'all22'):
            v = c['ch'].get(key)
            if v is not None and not any(abs(v - x) <= 0.051 or (abs(v) >= 100 and abs(v - x) <= 0.51) for x in vals): bad.append(f"{c['name']} {key} {v}")
        if c.get('so') is not None and not any(abs(c['so'] - x) <= 0.051 for x in vals): bad.append(f"{c['name']} so {c['so']}")
    ok('stock table matches the data file (3, 6 and 12 months, quarter, year, since Nov 2022, since the sell-off began)', not bad, bad[:5])
    lrow = dict(re.findall(r'<tr[^>]*class="lw" data-l="([a-z]+)"[^>]*>(.*?)</tr>', raw, re.S)); badl = []
    for lay in ('energy', 'chips', 'infra', 'apps'):
        if lay not in lrow: badl.append(lay + ': no row'); continue
        cells = [num(x) for x in re.findall(r'<td[^>]*>(.*?)</td>', lrow[lay], re.S)]
        for i, key in enumerate(PERIODS):
            mean = statistics.mean(c['ch'][key] for c in cs if c['layer'] == lay and c['ch'].get(key) is not None)
            v = cells[i] if i < len(cells) else None
            if v is None or abs(v - mean) > (0.06 if abs(mean) < 100 else 0.6): badl.append(f'{lay} {key}: export {v} vs mean of stocks {mean:.2f}')
    ok('layer-by-period table equals the average of the stocks in the data file, in all ten periods', not badl, badl[:6])
    print(f'RESULT {sum(res)} of {len(res)} checks pass')

asyncio.run(main())
