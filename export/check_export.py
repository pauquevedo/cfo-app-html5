# Acceptance checks for the static export of the AI Cycle Monitor.
# Usage: python3 check_export.py <export.html>
# Needs the live page served at http://localhost:8770/ (the published build) to compare against.
import asyncio, sys, re, json, pathlib, statistics
REPO = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / 'page/tools'))
from shot import open_page, CHROME
from playwright.async_api import async_playwright

EXPORT = pathlib.Path(sys.argv[1])
DATA = REPO / 'page/dist/data'
res = []
def ok(name, cond, detail=''):
    res.append(bool(cond)); print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(detail)[:900] if detail != '' else ''))
# Spacing and the square brackets the export puts round the page's labels are not content.
def squeeze(s): return re.sub(r'[\s\[\]]+', '', s)
# Left out on purpose: the header of a column of small trend charts, and the two source rows that describe sample views.
OMITTED = {'Two years', 'AI Temperature and model analysis', 'Sample values until the daily Claude and Gemini run is connected', 'Company financials, debt, index funds, insiders, power', 'Sample values until SEC filings and the other feeds are connected', 'Sample'}
LINK = re.compile(r'https?://|#[\w-]+$')
TIP = re.compile(r"how to (trade|invest|buy)|price prediction|stock forecast|stocks? (i.d|to) (buy|watch)|i.d (buy|invest in)|could soar|^move over\b|should you buy|\bpicks? for\b|^prediction:|^not \w+\. not \w+\.|stocks? for investors|in these \d+ stocks", re.I)

# What the page shows in the quarter view, read independently of the exporter: every visible text fragment of the live sections.
PAGE_JS = r"""() => {
  const hide = (sel, root) => (root || document).querySelectorAll(sel).forEach(e => { e.style.display = 'none'; });
  hide('button:not(.lk), .pills, .filters, .lg, .hl, .seg, .spk, .meter, .ec, nav');
  document.querySelectorAll('.tg-sample').forEach(t => { const b = t.closest('aside, figure, .stack-s, .read'); if (b) b.style.display = 'none'; else t.style.display = 'none'; });
  hide('#news ol.nl, #news .nm, #evc .enews');
  document.querySelectorAll('.tg').forEach(t => { if (/ ago\b/.test(t.innerText)) t.style.display = 'none'; });
  const roots = { hero: ['header.band h1', 'header.band .dek', 'header.band .kpis'], markets: ['#markets'], news: ['#news'], evc: ['#evc'], cash: ['#cash'], compare: ['#compare'], spill: ['#dives .panel'], macro: ['#macro'], footer: ['#app > footer'] };
  const out = {};
  for (const k in roots) out[k] = roots[k].map(s => { const e = document.querySelector(s); return e ? e.innerText : ''; }).join('\n');
  out.status = document.querySelector('header.band .mast') ? document.querySelector('header.band .mast').innerText : '';
  out.tables = document.querySelectorAll('#markets table, #evc table, #cash table, #compare table, #dives .panel table, #macro table').length;
  return out; }"""

async def main():
    ok('file exists', EXPORT.exists(), EXPORT)
    if not EXPORT.exists(): return
    raw = EXPORT.read_text(encoding='utf-8'); size = len(raw.encode())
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
        ok('no text smaller than 11px', m['small'] == 0, m['small'])
        want = ['Read this first', 'Headline', 'AI stocks by layer and region', 'News', 'Entravision', 'Cash and bonds', 'Side by side', 'Spillover', 'US macro', 'The 84 stocks', 'Sources and method']
        missing = [x for x in want if not any(x.lower() in h.lower() for h in m['h2'])]
        ok('all sections present', not missing, f"missing {missing}; found {m['h2']}")
        for bad in ('AI Temperature', 'Sample values', 'Example calendar', 'likely range', 'What the models say', 'Track record'):
            ok(f'sample content left out: "{bad}"', bad not in m['text'])

        # the live page, quarter view, read independently
        b2, pg, errs = await open_page(p, 1440, 1000, 'light')
        await pg.evaluate("document.querySelector('[data-k=\"win-q\"]').click()"); await pg.wait_for_timeout(900)
        for k in await pg.evaluate("[...document.querySelectorAll('[data-k^=\"tv-\"]')].map(x => x.getAttribute('data-k'))"):
            if k != 'tv-tmain': await pg.evaluate("(k) => { const b = document.querySelector('[data-k=\"' + k + '\"]'); if (/^Show/.test(b.innerText.trim())) b.click(); }", k); await pg.wait_for_timeout(200)
        await pg.evaluate("(() => { const b = document.querySelector('[data-k=\"more\"]'); if (b && /^Show \\d+ more/.test(b.innerText.trim())) b.click(); })()"); await pg.wait_for_timeout(300)
        await pg.evaluate("(() => { const b = document.querySelector('[data-k=\"enmore\"]'); if (b && /^Show \\d+ more/.test(b.innerText.trim())) b.click(); })()"); await pg.wait_for_timeout(300)
        shown = await pg.evaluate("[...document.querySelectorAll('#news a.hd, #news .nm a')].map(a => a.innerText.trim())")
        shown_evc = await pg.evaluate("[...document.querySelectorAll('#evc .enews a')].map(a => a.innerText.trim())")
        page = await pg.evaluate(PAGE_JS); await b2.close()
        tot = miss_n = 0; miss = []
        for sec, t in page.items():
            if sec in ('tables', 'status'): continue
            for f in {x.strip() for x in re.split(r'[\n\t]+', t)}:
                if len(f) < 2 or f in OMITTED: continue
                tot += 1
                if squeeze(f) not in E: miss_n += 1; miss.append(f'{sec}: {f[:110]}')
        ok('every piece of text the page shows in its live sections is in the export', tot > 900 and miss_n == 0, f'{tot} fragments, {miss_n} missing: ' + ' || '.join(miss[:12]))
        st = next((l for l in page['status'].split('\n') if l.startswith('Prices to')), ''); ok('snapshot time stated as on the page', bool(st) and squeeze(st) in E, st)
        ok('at least as many tables as the page has in those sections', m['tables'] >= page['tables'], f"export {m['tables']} vs page {page['tables']}")

        # headlines: same ranked list as the page, with absolute dates, links and no stock pitches
        titles = {i['title'] for i in news['items']} | {i['title'] for i in news['evc']['items']}
        rows = re.findall(r'<tr[^>]*class="nw"[^>]*>(.*?)</tr>', raw, re.S)
        got = [re.sub(r'<[^>]+>', '', re.search(r'<a [^>]*>(.*?)</a>', r, re.S).group(1)) for r in rows if '<a ' in r]
        import html as H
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
        for key in ('q', 'ytd', 'all22'):
            v = c['ch'].get(key)
            if v is not None and not any(abs(v - x) <= 0.051 or (abs(v) >= 100 and abs(v - x) <= 0.51) for x in vals): bad.append(f"{c['name']} {key} {v}")
        if c.get('so') is not None and not any(abs(c['so'] - x) <= 0.051 for x in vals): bad.append(f"{c['name']} so {c['so']}")
    ok('stock table matches the data file (quarter, year, since Nov 2022, since 6 Oct)', not bad, bad[:5])
    lrow = dict(re.findall(r'<tr[^>]*class="lw" data-l="([a-z]+)"[^>]*>(.*?)</tr>', raw, re.S)); badl = []
    for lay in ('energy', 'chips', 'infra', 'apps'):
        if lay not in lrow: badl.append(lay + ': no row'); continue
        cells = [num(x) for x in re.findall(r'<td[^>]*>(.*?)</td>', lrow[lay], re.S)]
        for i, key in enumerate(('y', 'w', 'm', 'q', 'ytd', 'all22')):
            mean = statistics.mean(c['ch'][key] for c in cs if c['layer'] == lay and c['ch'].get(key) is not None)
            if cells[i] is None or abs(cells[i] - mean) > (0.06 if abs(mean) < 100 else 0.6): badl.append(f'{lay} {key}: export {cells[i]} vs mean of stocks {mean:.2f}')
    ok('layer-by-window table equals the average of the stocks in the data file', not badl, badl[:6])
    print(f'RESULT {sum(res)} of {len(res)} checks pass')

asyncio.run(main())
