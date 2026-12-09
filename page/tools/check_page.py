"""Behaviour checks for the built page. Needs it served at http://localhost:8770/ with its three data files.

Usage: python3 page/tools/check_page.py [older latest.json without the re-entry blocks]
Each line is PASS or FAIL; the exit code is the number of failures.
"""
import asyncio, json, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from shot import open_page, ROOT, URL
from playwright.async_api import async_playwright

DATA = json.load(open(ROOT / 'dist/data/latest.json'))
OLD = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
TABS = [('reentry', 'Re-entry'), ('markets', 'Markets'), ('evc', 'Entravision'), ('cash', 'Cash & bonds'), ('compare', 'Side by side'), ('dives', 'Deep dives'), ('macro', 'US macro'), ('news', 'News')]
PERIODS = ['y', 'w', 'm', 'm3', 'm6', 'y1', 'q', 'ytd', 'so', 'all25', 'all22', 'cu']
BAD = re.compile(r'undefined|NaN|\bnull\b|\[object|Infinity')
res = []


def ok(name, cond, detail=''):
    res.append(bool(cond))
    print(('PASS ' if cond else 'FAIL ') + name + ((' | ' + str(detail)[:700]) if detail != '' and not cond else ''))


async def tab(pg, view):
    await pg.evaluate("(v) => document.querySelector('[data-k=\"tab-' + v + '\"]').click()", view)
    await pg.wait_for_timeout(350)


async def period(pg, value, date=None):
    await pg.select_option('#period', value)
    await pg.wait_for_timeout(350)
    if date:
        await pg.fill('#pfrom', date)
        await pg.dispatch_event('#pfrom', 'change')
        await pg.wait_for_timeout(350)


async def main():
    async with async_playwright() as p:
        b, pg, errs = await open_page(p, 1440, 1000)
        # ---------- tabs
        labels = await pg.evaluate("[...document.querySelectorAll('nav.bar [data-k^=\"tab-\"]')].map(x => x.innerText.trim())")
        ok('eight tabs, in order', labels == [t[1] for t in TABS], labels)
        ok('the page opens on Re-entry, one section at a time', await pg.evaluate("[...document.querySelectorAll('main > section')].map(s => s.id)") == ['reentry'])
        ok('the open tab is marked', await pg.evaluate("[...document.querySelectorAll('nav.bar [aria-current=\"page\"]')].map(x => x.innerText.trim())") == ['Re-entry'])
        st = await pg.evaluate("""() => { const t = [...document.querySelectorAll('nav.bar [data-k^="tab-"]')].map(x => { const c = getComputedStyle(x); return { h: x.getBoundingClientRect().height, fs: parseFloat(c.fontSize), fw: +c.fontWeight, col: c.color, cur: x.getAttribute('aria-current') }; });
            return { t, ink: getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() }; }""") if labels else {'t': []}
        ok('tabs are large: at least 44 px high, 15 px type, weight 600', bool(st['t']) and all(x['h'] >= 44 and x['fs'] >= 15 and x['fw'] >= 600 for x in st['t']), st['t'][:2])
        ok('inactive tabs are written in full white on the dark bar, not grey', bool(st['t']) and all(x['col'] == 'rgb(255, 255, 255)' for x in st['t'] if not x['cur']), [x['col'] for x in st['t']][:3])
        ok('the tab bar is on the first screen, right under the title row', await pg.evaluate("(() => { const n = document.querySelector('nav.bar'); return !!n && n.getBoundingClientRect().top + window.scrollY < 120; })()"))
        for view, _ in TABS:
            if labels:
                await tab(pg, view)
            shown = await pg.evaluate("[...document.querySelectorAll('main > section')].map(s => s.id)")
            ok(f'tab {view} shows only its own section', shown == [view], shown)
        if labels:
            await tab(pg, 'markets')
        await pg.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)"); await pg.wait_for_timeout(250)
        top = await pg.evaluate("(() => { const n = document.querySelector('nav.bar'); return n ? n.getBoundingClientRect().top : -1; })()")
        ok('the tab bar stays at the top while scrolling', top == 0, top)
        # ---------- period
        ok('one Period select and no row of date buttons', await pg.evaluate("document.querySelectorAll('select#period').length === 1 && document.querySelectorAll('.seg').length === 0"))
        opts = await pg.evaluate("[...document.querySelectorAll('#period option')].map(o => o.value)")
        ok('the Period options', opts == PERIODS, opts)
        seen = {}
        if opts == PERIODS:
            for v in PERIODS:
                await period(pg, v, '2026-08-14' if v == 'cu' else None)
                seen[v] = await pg.evaluate("({ r: (document.querySelector('.per-r') || {}).innerText || '', h: document.querySelector('#markets .lead').innerText })")
            ok('the chosen range is written next to the select', all(re.search(r'\d{1,2} \w{3}', x['r']) for x in seen.values()), {k: x['r'] for k, x in seen.items()})
            ok('each period has its own range', len({x['r'] for x in seen.values()}) >= 10, {k: x['r'] for k, x in seen.items()})
            ok('the headline follows the period', len({x['h'] for x in seen.values()}) >= 10)
            ok('a custom start date is shown in the range and the headline', '14 Aug' in seen['cu']['r'] and '14 Aug' in seen['cu']['h'], seen['cu'])
            await period(pg, 'q')
        # ---------- every tab in every period: no broken text, no dead chart, no error
        broken, dead = [], []
        if labels and opts == PERIODS:
            for v in PERIODS:
                await period(pg, v, '2026-08-14' if v == 'cu' else None)
                for view, _ in TABS:
                    await tab(pg, view)
                    txt = await pg.evaluate("document.getElementById('app').innerText")
                    m = BAD.search(txt)
                    if m:
                        broken.append((v, view, txt[max(0, m.start() - 60):m.end() + 30].replace('\n', ' ')))
                    if await pg.evaluate("document.querySelectorAll('.ec-off').length"):
                        dead.append((v, view))
            await period(pg, 'q')
        ok('no "undefined", "NaN" or "null" in any tab in any period', labels and not broken, broken[:4])
        ok('every chart draws in every tab and period', labels and not dead, dead[:6])
        # ---------- toggles
        tg = {}
        for view, _ in TABS:
            if labels:
                await tab(pg, view)
            tg[view] = await pg.evaluate("[...document.querySelectorAll('main details.tog')].map(d => ({ open: d.open, t: (d.querySelector('summary .tog-t') || {}).innerText || '', s: (d.querySelector('summary .tog-s') || {}).innerText || '' }))")
        ok('every tab but Deep dives has named toggles', all(len(tg[v]) >= 1 for v, _ in TABS if v != 'dives'), {v: len(x) for v, x in tg.items()})
        ok('toggles are closed when the page opens', all(not d['open'] for x in tg.values() for d in x) and any(tg.values()))
        ok('each toggle says what is inside, with a figure from it', all(len(d['t']) >= 12 and not re.match(r'(see|show|view|read) more|more$|details$', d['t'], re.I) and re.search(r'\d', d['s']) for x in tg.values() for d in x) and any(tg.values()),
           [d for x in tg.values() for d in x if not re.search(r'\d', d['s'])][:3])
        if tg.get('markets'):
            await tab(pg, 'markets')
            await pg.focus('main details.tog summary'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
            first = await pg.evaluate("(() => { const d = document.querySelector('main details.tog'); return { open: d.open, body: d.querySelector('.tog-b') ? d.querySelector('.tog-b').innerText.length : 0, focus: document.activeElement && document.activeElement.tagName }; })()")
            ok('a toggle opens from the keyboard and keeps the focus', first['open'] and first['body'] > 40 and first['focus'] == 'SUMMARY', first)
            await period(pg, 'm')
            ok('an open toggle stays open when the period changes', await pg.evaluate("document.querySelector('main details.tog').open"))
            await pg.evaluate("document.querySelector('[data-k=\"openall\"]').click()"); await pg.wait_for_timeout(700)
            oa = await pg.evaluate("({ all: [...document.querySelectorAll('main details.tog')].every(d => d.open), n: document.querySelectorAll('main details.tog').length, ec: document.querySelectorAll('main details.tog canvas').length, off: document.querySelectorAll('.ec-off').length })")
            ok('"Open all" opens every toggle of the tab and their charts draw', oa['all'] and oa['n'] >= 3 and oa['ec'] >= 2 and oa['off'] == 0, oa)
            await pg.evaluate("document.querySelector('[data-k=\"openall\"]').click()"); await pg.wait_for_timeout(500)
            ok('the same button closes them again', await pg.evaluate("[...document.querySelectorAll('main details.tog')].every(d => !d.open)"))
            await period(pg, 'q')
        else:
            for n in ('a toggle opens from the keyboard and keeps the focus', 'an open toggle stays open when the period changes', '"Open all" opens every toggle of the tab and their charts draw', 'the same button closes them again'):
                ok(n, False)
        # ---------- quotes
        if labels:
            await tab(pg, 'markets')
        q = await pg.evaluate("""[...document.querySelectorAll('main .pq')].map(e => { const k = e.querySelector('.pq-k'), c = getComputedStyle(e); return { k: k ? k.innerText.trim() : '', fs: k ? parseFloat(getComputedStyle(k).fontSize) : 0, bg: c.backgroundColor, pad: parseFloat(c.paddingLeft) }; })""")
        ok('quotes sit in a box and lead with one short sentence in larger type', bool(q) and all(x['k'] and x['fs'] >= 19 and x['bg'] not in ('rgba(0, 0, 0, 0)', 'transparent') and x['pad'] >= 14 and len(x['k']) <= 230 for x in q), q[:2])
        # ---------- the re-entry tab against the data file
        RE = DATA.get('reentry') or {}
        if labels:
            await tab(pg, 'reentry')
        rows = await pg.evaluate("[...document.querySelectorAll('#reentry table.lights tbody tr')].map(r => ({ id: r.dataset.light, status: (r.querySelector('.lt') || {}).innerText || '', cells: r.cells.length }))")
        want = [(s['id'], (s['status'] or 'no reading').upper()) for s in RE.get('signals', [])]
        ok('five lights, each with its status in words, as in the data file', [(r['id'], r['status'].strip().upper()) for r in rows] == want and len(want) == 5, rows)
        ok('the table has the five columns of the specification', bool(rows) and all(r['cells'] == 5 for r in rows), rows[:1])
        txt = await pg.evaluate("(document.getElementById('reentry') || document.body).innerText")
        c = RE.get('counts', {})
        words = ['(?:no|none)', 'one', 'two', 'three', 'four', 'five']
        ok('the summary counts the lights as the data file does', bool(c) and all(re.search(rf"\b{words[c[k]]}\b[^.]*\b{k}\b", txt, re.I) for k in ('green', 'amber', 'red')), txt[:300])
        ok('the week it reads and whether it is final', ('Week to' in txt) and (('final' in txt.lower()) if RE.get('final') else ('provisional' in txt.lower())) and '4 Dec' in txt if RE.get('week') == '2026-12-04' else ('Week to' in txt))
        ok('the weekly-close rule, the provenance tags and the caveat', all(s in txt for s in ('weekly close', 'Live: Yahoo Finance', 'Live: FRED', 'Not investment advice')), [s for s in ('weekly close', 'Live: Yahoo Finance', 'Live: FRED', 'Not investment advice') if s not in txt])
        cash = RE.get('cash', {})
        ok('the real cost of euro cash, as in the data file', bool(cash) and f"{abs(cash['real']):.2f}" in txt and f"{cash['estr']:.3f}".rstrip('0') in txt, cash)
        hist = await pg.evaluate("document.querySelectorAll('#reentry .hist .hc').length")
        ok('a strip with one cell per light and week', hist == 5 * len(RE.get('history', [])) and hist > 0, hist)
        hero = await pg.evaluate("[...document.querySelectorAll('#reentry .band .lights li')].map(li => li.dataset.status)")
        ok('the tab opens with the five lights in the dark band', hero == [s['status'] or 'none' for s in RE.get('signals', [])] and len(hero) == 5, hero)
        mini = await pg.evaluate("[...document.querySelectorAll('header.band .mini .ld')].map(i => i.className.replace('ld ld-', ''))")
        ok('a small copy of the lights sits in the title row on every tab', mini == [s['status'] or 'none' for s in RE.get('signals', [])], mini)
        ok('the sample temperature is out of the top of the page', await pg.evaluate("!document.querySelector('.band .strip') && !document.querySelector('.band .read')"))
        # ---------- internals and the dollar effect against the data file
        INS, FX = DATA.get('internals') or {}, DATA.get('fx') or {}
        if labels:
            await tab(pg, 'markets')
        mt = await pg.evaluate("(document.getElementById('markets') || document.body).innerText")
        ball = (INS.get('breadth') or {}).get('all', {})
        ok('fast breadth on the Markets tab, as in the data file', bool(ball) and all(f"{ball[k]:.1f}%" in mt for k in ('a20', 'a50', 'a200', 'low10')), ball)
        if tg.get('markets'):
            await pg.evaluate("document.querySelector('[data-k=\"openall\"]').click()"); await pg.wait_for_timeout(700)
            mt = await pg.evaluate("document.getElementById('markets').innerText")
            term = INS.get('term') or {}
            ok('volatility structure and the three ratios inside their toggles', bool(term) and f"{term['last']:.2f}" in mt and 'VIX3M' in mt.replace(' ', '').upper().replace('THREE-MONTHVIX', 'VIX3M') and all(s in mt for s in ('consumer staples', 'equal-weight')), mt[-400:])
            ok('breadth by layer names the four layers', all(s in mt for s in ('Energy', 'Chips', 'Infrastructure', 'Applications')) and '52-week low' in mt)
            await pg.evaluate("document.querySelector('[data-k=\"openall\"]').click()"); await pg.wait_for_timeout(400)
        else:
            ok('volatility structure and the three ratios inside their toggles', False); ok('breadth by layer names the four layers', False)
        if labels:
            await tab(pg, 'cash')
            if tg.get('cash'):
                await pg.evaluate("document.querySelector('[data-k=\"openall\"]').click()"); await pg.wait_for_timeout(700)
        ct = await pg.evaluate("(document.getElementById('cash') || document.body).innerText")
        w = (FX.get('world') or {})
        ok('the dollar effect on the Cash & bonds tab, as in the data file', bool(w) and f"{abs(w['usd']['q']):.1f}%" in ct and f"{abs(w['eur']['q']):.1f}%" in ct and f"{FX['eurusd']['last']:.4f}" in ct, w)
        # ---------- printing the live page: the open tab prints with its breakdowns open
        if labels:
            await tab(pg, 'reentry')
        await pg.evaluate("window.dispatchEvent(new Event('beforeprint'))"); await pg.wait_for_timeout(500)
        pr = await pg.evaluate("({ open: [...document.querySelectorAll('main details.tog')].map(d => d.open), body: document.querySelectorAll('main details.tog .tog-b').length })")
        await pg.evaluate("window.dispatchEvent(new Event('afterprint'))"); await pg.wait_for_timeout(500)
        po = await pg.evaluate("[...document.querySelectorAll('main details.tog')].map(d => d.open)")
        ok('printing opens every toggle of the tab and closes them again afterwards', bool(pr['open']) and all(pr['open']) and pr['body'] == len(pr['open']) and not any(po), (pr, po))
        ok('no page errors so far', not errs, errs[:4])
        await b.close()

        # ---------- each tab has its own address, so a reload, a bookmark and the Back button keep the reader's place
        b, pg, errs = await open_page(p, 1440, 1000, url=URL + '#us-macro')
        ok('a link to a tab opens that tab', await pg.evaluate("[...document.querySelectorAll('main > section')].map(s => s.id)") == ['macro'])
        if labels:
            await tab(pg, 'news')
        h1 = await pg.evaluate("({ hash: location.hash, y: window.scrollY, top: document.querySelector('nav.bar').getBoundingClientRect().top })")
        ok('opening a tab writes its name in the address and does not move the page', h1['hash'] == '#ai-news' and h1['y'] == 0 and h1['top'] > 0, h1)
        if labels:
            await tab(pg, 'cash')
        try:
            await pg.go_back(); await pg.wait_for_timeout(500)
            back = await pg.evaluate("[...document.querySelectorAll('main > section')].map(s => s.id)")
        except Exception as e:
            back = 'left the page: ' + str(e)[:80]
        ok('the Back button returns to the tab before', back == ['news'], back)
        try:
            await pg.evaluate("location.hash = '#no-such-tab'"); await pg.wait_for_timeout(400)
            unk = await pg.evaluate("[...document.querySelectorAll('main > section')].map(s => s.id)")
        except Exception as e:
            unk = 'left the page: ' + str(e)[:80]
        ok('an unknown address opens the first tab', unk == ['reentry'], unk)
        ok('no page errors while moving by address', not errs, errs[:3])
        await b.close()
        # ---------- everything open at once (the export reads this), dark mode, a phone, and an older data file
        b, pg, errs = await open_page(p, 1440, 1000, url=URL + '?all=1')
        allm = await pg.evaluate("({ secs: [...document.querySelectorAll('main > section')].map(s => s.id), togs: [...document.querySelectorAll('main details.tog')].map(d => d.open), off: document.querySelectorAll('.ec-off').length })")
        ok('with ?all=1 every section is on the page and every toggle is open', allm['secs'] == [t[0] for t in TABS] and allm['togs'] and all(allm['togs']) and allm['off'] == 0, allm['secs'])
        ok('no page errors with everything open', not errs, errs[:4])
        await b.close()
        b, pg, errs = await open_page(p, 1440, 1000, scheme='dark')
        for view, _ in TABS:
            if labels:
                await tab(pg, view)
        ok('dark mode: every tab draws without errors', not errs and labels, errs[:3])
        await b.close()
        b, pg, errs = await open_page(p, 390, 844)
        wide = []
        for view, _ in TABS:
            if labels:
                await tab(pg, view)
            m = await pg.evaluate("({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })")
            if m['sw'] > m['iw'] + 1:
                wide.append((view, m))
        ok('on a 390 px phone no tab is wider than the screen', labels and not wide, wide)
        ok('on a phone the tabs can be reached (the bar scrolls sideways)', await pg.evaluate("(() => { const t = document.querySelector('nav.bar .tabs'); return !!t && t.scrollWidth >= t.clientWidth && getComputedStyle(t).overflowX !== 'visible'; })()"))
        seen = {}
        for view in ('macro', 'news', 'reentry'):
            if labels:
                await tab(pg, view)
            seen[view] = await pg.evaluate("(() => { const s = document.querySelector('nav.bar .tabs'), t = document.querySelector('nav.bar .tab[aria-current=\"page\"]'); if (!s || !t) return null; const a = s.getBoundingClientRect(), r = t.getBoundingClientRect(); return { in: r.left >= a.left - 1 && r.right <= a.right + 1, y: window.scrollY }; })()")
        ok('on a phone the open tab is always in view in the tab strip', all(v and v['in'] for v in seen.values()), seen)
        await pg.evaluate("window.scrollTo(0, 900)"); await pg.wait_for_timeout(200)
        if labels:
            await pg.select_option('#period', 'm'); await pg.wait_for_timeout(400)
        ok('changing the period does not move the reader', abs(await pg.evaluate("window.scrollY") - 900) < 4, await pg.evaluate("window.scrollY"))
        ok('on a phone the tab strip shows that it continues (its far edge fades)', await pg.evaluate("(() => { const t = document.querySelector('nav.bar .tabs'); t.scrollLeft = 0; t.dispatchEvent(new Event('scroll')); return t.classList.contains('more-r') && !t.classList.contains('more-l'); })()"))
        ok('no page errors on a phone', not errs, errs[:3])
        await b.close()
        b, pg, errs = await open_page(p, 820, 1180)
        fit = await pg.evaluate("(() => { const t = document.querySelector('nav.bar .tabs'); return { sw: t.scrollWidth, cw: t.clientWidth, h: Math.min(...[...t.children].map(x => x.getBoundingClientRect().height)), fs: parseFloat(getComputedStyle(t.children[0]).fontSize) }; })()") if labels else {'sw': 1, 'cw': 0, 'h': 0, 'fs': 0}
        ok('on an iPad held upright (820 px) all eight tabs fit without scrolling, still 44 px high', fit['sw'] <= fit['cw'] and fit['h'] >= 44 and fit['fs'] >= 15, fit)
        await b.close()
        if OLD:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
            from shot import setup
            ctx = await b.new_context(viewport={'width': 1440, 'height': 1000}); await setup(ctx)
            async def old(route): await route.fulfill(path=str(OLD), content_type='application/json')
            await ctx.route('**/data/latest.json*', old)
            pg = await ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
            await pg.goto(URL); await pg.wait_for_timeout(1800)
            t0 = await pg.evaluate("document.getElementById('app').innerText")
            bad = []
            for view, _ in TABS:
                if labels:
                    await tab(pg, view)
                tt = await pg.evaluate("document.getElementById('app').innerText")
                if BAD.search(tt):
                    bad.append(view)
            dis = await pg.evaluate("[...document.querySelectorAll('#period option')].filter(o => o.disabled).map(o => o.value)")
            ok('with a data file from before this change the page still works and says what is missing', not errs and not bad and 'not in the data file yet' in t0, (errs[:2], bad, t0[:200]))
            ok('periods the older file cannot serve are switched off', set(dis) >= {'m3', 'm6', 'y1'}, dis)
            await b.close()
    print(f"\n{sum(res)} of {len(res)} checks pass")
    sys.exit(len(res) - sum(res))

asyncio.run(main())
