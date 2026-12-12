"""Behaviour checks for the built page. Needs it served at http://localhost:8770/ with its three data files.

Usage: python3 page/tools/check_page.py [older latest.json without the re-entry blocks]
Each line is PASS or FAIL; the exit code is the number of failures.
"""
import asyncio, copy, json, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from shot import open_page, setup, CHROME, ROOT, URL
from playwright.async_api import async_playwright

DATA = json.load(open(ROOT / 'dist/data/latest.json'))
OLD = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
TABS = [('news', 'News'), ('global', 'Global markets'), ('macro', 'US macro'), ('markets', 'Markets'), ('reentry', 'Re-entry'), ('spill', 'Spillover'), ('eu', 'EU'), ('apac', 'APAC ex CN'), ('cn', 'CN'), ('es', 'España'), ('adtech', 'AdTech'), ('adnews', 'AdTech news'), ('evc', 'Entravision'), ('cash', 'Cash & bonds'), ('compare', 'Side by side'), ('dives', 'Deep dives')]
# the tab bar: AI Markets holds Markets (Overview), Re-entry and Spillover as sub-tabs
BAR = ['News', 'AI Markets', 'Global markets', 'US macro', 'More', 'EU', 'APAC ex CN', 'CN', 'España', 'AdTech', 'AdTech news', 'Entravision', 'Cash & bonds', 'Side by side', 'Deep dives']  # four tabs and More; the other ten sit in the More menu
SUB = {'markets': 'Overview', 'reentry': 'Re-entry', 'spill': 'Spillover'}
PERIODS = ['y', 'w', 'm', 'm3', 'm6', 'y1', 'q', 'ytd', 'so', 'all25', 'all22', 'cu']
BAD = re.compile(r'undefined|NaN|\bnull\b|\[object|Infinity')
res = []


def ok(name, cond, detail=''):
    res.append(bool(cond))
    print(('PASS ' if cond else 'FAIL ') + name + ((' | ' + str(detail)[:700]) if detail != '' and not cond else ''))


async def tab(pg, view):
    if view in SUB and view != 'markets':      # a sub-tab of AI Markets: open AI Markets, then the sub-tab
        if not await pg.evaluate("(v) => !!document.querySelector('[data-k=\"stab-' + v + '\"]')", view):
            await pg.evaluate("document.querySelector('[data-k=\"tab-markets\"]').click()")
            await pg.wait_for_timeout(350)
        await pg.evaluate("(v) => document.querySelector('[data-k=\"stab-' + v + '\"]').click()", view)
    else:
        await pg.evaluate("(v) => document.querySelector('[data-k=\"tab-' + v + '\"]').click()", view)
    await pg.wait_for_timeout(350)


async def period(pg, value, date=None):
    await pg.select_option('#period', value)
    await pg.wait_for_timeout(350)
    if date:
        await pg.fill('#pfrom', date)
        await pg.dispatch_event('#pfrom', 'change')
        await pg.wait_for_timeout(350)


VN = [0]
async def open_with(p, mutate=None, width=1440, height=1000, url=None, script=None, ana=None):
    """The page fed with a changed copy of the data file, to reach states today's data does not show."""
    V = copy.deepcopy(DATA)
    if mutate: mutate(V)
    VN[0] += 1; path = pathlib.Path(f'/tmp/check-variant-{VN[0]}.json'); path.write_text(json.dumps(V))
    b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    ctx = await b.new_context(viewport={'width': width, 'height': height}); await setup(ctx)
    async def alt(route): await route.fulfill(path=str(path), content_type='application/json')
    await ctx.route('**/latest.json*', alt)
    if ana:
        A = json.load(open(ROOT / 'dist/data/analysis.json')); ana(A)
        apath = pathlib.Path(f'/tmp/check-variant-{VN[0]}-ana.json'); apath.write_text(json.dumps(A))
        async def alt_a(route): await route.fulfill(path=str(apath), content_type='application/json')
        await ctx.route('**/data/analysis.json*', alt_a)
    if script: await ctx.add_init_script(script)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e))); pg.on('console', lambda m: errs.append('CONSOLE ' + m.text) if m.type in ('error', 'warning') else None)
    await pg.goto(url or URL + '#re-entry'); await pg.wait_for_timeout(1800)  # most checks read the Re-entry section
    return b, pg, errs


def light_cell(pg, lid): return pg.evaluate("(id) => document.querySelector('#reentry tr[data-light=\"' + id + '\"] td:nth-child(3)').innerText", lid)


async def fix_pass(p, labels):
    """States and wording found wrong by the independent review of phase 1."""
    # ---- the sentence under a light names the clause that really failed
    def mixed(V):
        S = V['reentry']['signals']
        S[1].update(status='amber', legs={'contained': False, 'capitulation': False, 'stress': False}); S[1]['r'].update(hy=4.40, hy_prev=4.60, ccc_gap=150, ccc_gap_prev=160)
        S[2].update(status='amber', legs={'lower_highs': False, 'below_peak': True, 'calm': True, 'new_high': False, 'storm': False}); S[2]['r'].update(highs=[5.29, 5.31, 5.21])
        S[4].update(status='amber', legs={'drag': False, 'n': 3}); S[4]['r'].update(real=-0.81, estr=2.40, hicp=3.21, n=3)
        V['reentry']['cash'].update(real=-0.81, estr=2.40, hicp=3.21)
    b, pg, errs = await open_with(p, mixed)
    t = await light_cell(pg, 'credit')
    ok('credit: with the weakest tier well off its peak, the sentence blames the week high yield was above 4.5%', 'not come 100 bp' not in t and '4.5%' in t and 'two' in t, t)
    t = await light_cell(pg, 'rates')
    ok('rates: when last week’s high failed, the sentence does not blame this week’s', 'latest weekly high was not below' not in t and 'last week' in t, t)
    t = await light_cell(pg, 'cash')
    dek = await pg.evaluate("document.querySelector('#reentry .dek').innerText")
    ok('cash: the light and the paragraph above it read the same number the same way', 'keeps up with inflation' not in t and '0.8' in t and '0.8' in dek, (t, dek[:120]))
    await b.close()
    # ---- grammar of the verdict in every mix of colours
    def allg(V):
        for s in V['reentry']['signals']: s['status'] = 'green'
        V['reentry']['counts'] = {'green': 5, 'amber': 0, 'red': 0, 'none': 0}
    def allr(V):
        for s in V['reentry']['signals']: s['status'] = 'red'
        V['reentry']['counts'] = {'green': 0, 'amber': 0, 'red': 5, 'none': 0}
    heads = []
    for m in (allg, allr):
        b, pg, errs = await open_with(p, m); heads.append(await pg.evaluate("document.querySelector('#reentry h1').innerText")); await b.close()
    ok('the verdict reads as a sentence when a colour has no light', heads[0].startswith('All five lights are green') and heads[1].startswith('No light is green, none is amber and five are red') and not any(' no are ' in h for h in heads), heads)
    # ---- provisional and holiday weeks
    def prov(V): V['reentry'].update(final=False, pending=['hy', 'fund:TDIV', 'stocks'])
    b, pg, errs = await open_with(p, prov); dek = await pg.evaluate("document.querySelector('#reentry .dek').innerText"); await b.close()
    ok('a provisional week says what is not confirmed, in words, and makes no claim about Friday', 'provisional' in dek and 'not confirmed yet' in dek and 'fund:' not in dek and 'Friday’s' not in dek and 'AI stocks' in dek, dek)
    def hol(V): V['reentry'].update(final=True, pending=[], week_ending='2026-12-03', short={'spy': '2026-12-03', 'hy': '2026-12-03', 'world_eur': '2026-12-03', 'xeon': '2026-12-03'})
    b, pg, errs = await open_with(p, hol); dek = await pg.evaluate("document.querySelector('#reentry .dek').innerText"); await b.close()
    ok('a week with a holiday Friday says its inputs were read at their last session', 'final' in dek and 'holiday' in dek and 'last session of the week' in dek, dek)
    # ---- dates and counts come from the data
    def reb(V): V['reentry']['rebuilt_on'] = '2026-12-15'
    b, pg, errs = await open_with(p, reb)
    cap = await pg.evaluate("document.querySelector('#reentry figure .fs').innerText")
    await pg.evaluate("document.querySelector('[data-k=\"tog-reentry:rules\"]').click()"); await pg.wait_for_timeout(400)
    rules = await pg.evaluate("document.querySelector('#reentry').innerText")
    await b.close()
    ok('the day past weeks were rebuilt is read from the data file', '15 Dec 2026' in cap and '9 Dec 2026' not in cap and '15 Dec 2026' in rules and 'introduced on 9 Dec' not in rules, cap)
    b, pg, errs = await open_page(p, 1440, 1000, url=URL + '#re-entry')
    RE = DATA['reentry']; n, span = len(RE['history']), RE.get('span', 0)
    tz = await pg.evaluate("[...document.querySelectorAll('#reentry details.tog summary')].map(s => s.innerText.replace(/\\s+/g, ' '))")
    want = f'{n} of {span} weeks' if span > n else f'{n} weeks'
    ok('the number of weeks shown is stated against the number on file', any(want in x for x in tz), tz)
    figs = next((x for x in tz if 'Every reading' in x), '')
    await pg.evaluate("document.querySelector('[data-k=\"tog-reentry:readings\"]').click()"); await pg.wait_for_timeout(400)
    rows = await pg.evaluate("[...document.querySelectorAll('#reentry details.tog[open] table tbody tr')].filter(r => r.cells.length >= 2).length")
    ok('the count of readings on the toggle is the number of rows inside it', f'{rows} figures' in figs, (figs, rows))
    # ---- the dollar effect: no false precision, and its date
    await tab(pg, 'cash'); await pg.evaluate("document.querySelector('[data-k=\"tog-cash:fx\"]').click()"); await pg.wait_for_timeout(500)
    fxt = await pg.evaluate("document.querySelector('#cash details.tog[open] .tog-b').innerText")
    w = DATA['fx']['world']
    ok('the dollar effect states both returns and the euro’s move, without claiming a gap to the decimal', 'added' not in fxt.split('\n')[0] and 'different hours' in fxt and 'approximate' in fxt and f"{abs(w['usd']['q']):.1f}%" in fxt and f"{abs(w['eur']['q']):.1f}%" in fxt and 'lost' in fxt and 'and lost' not in fxt, fxt[:300])
    ok('the dollar effect says the day it is measured to', ('to ' + fmt(w.get('date', '0000-00-00'))) in fxt, fxt[:200])
    # ---- period wording
    await period(pg, 'y'); await tab(pg, 'cash')
    sub = await pg.evaluate("[...document.querySelectorAll('#cash figure .fs')].map(e => e.innerText).join(' | ')")
    ok('in the last-session view the chart says it shows ten sessions and where the change is measured from', 'ten sessions' in sub and 'measured from' in sub, sub[:260])
    ys = []
    for view, _ in TABS:
        await tab(pg, view)
        if re.search(r'\byesterday\b', await pg.evaluate("document.getElementById('app').innerText"), re.I): ys.append(view)
    ok('no label says "yesterday": the last session is not always yesterday', not ys, ys)
    cue = {}
    for view in ('reentry', 'macro', 'markets'):
        await tab(pg, view); cue[view] = await pg.evaluate("({ off: document.querySelector('.per').classList.contains('per-off'), r: document.querySelector('.per-r').innerText.trim() })")
    ok('on a tab the period does not change, the menu says so', cue['reentry']['off'] and cue['macro']['off'] and 'Not used on this tab' in cue['reentry']['r'] and not cue['markets']['off'] and '2026' in cue['markets']['r'], cue)
    hb = {}
    for view, per in (('reentry', 'y'), ('markets', 'y'), ('markets', 'y1'), ('markets', 'so'), ('macro', 'y1')):
        await tab(pg, 'markets'); await period(pg, per); await tab(pg, view)
        hb[view + ':' + per] = await pg.evaluate("Math.round(document.querySelector('nav.bar').getBoundingClientRect().height)")
    ok('on a desktop the bar keeps one height whatever the tab and the period (one row of tabs, the Period menu beside them)', len(set(hb.values())) == 1 and max(hb.values()) <= 120, hb)
    rows = await pg.evaluate("(() => { const ys = [...document.querySelectorAll('nav.bar .tab')].map(t => Math.round(t.getBoundingClientRect().top)); return [...new Set(ys)].map(y => ys.filter(v => v === y).length); })()")
    vis = await pg.evaluate("(() => { const ys = [...document.querySelectorAll('nav.bar .tabs > .tab, nav.bar .tabs > .more > .tab')].map(t => Math.round(t.getBoundingClientRect().top)); return [...new Set(ys)].map(y => ys.filter(v => v === y).length); })()")
    ok('on a desktop the four tabs and More sit in one row, with no sideways scrolling', vis == [5] and await pg.evaluate("(() => { const t = document.querySelector('nav.bar .tabs'); return t.scrollWidth <= t.clientWidth + 1; })()"), rows)
    # ---- controls a finger can hit, and no generic "more" label
    await period(pg, 'm3'); await pg.reload(); await pg.wait_for_timeout(1800)
    ok('the chosen period survives a reload', await pg.evaluate("document.getElementById('period').value") == 'm3', await pg.evaluate("document.getElementById('period').value"))
    await period(pg, 'y')
    await pg.evaluate("document.querySelector('[data-k=\"refresh\"]').click()"); await pg.wait_for_timeout(3000)
    st = await pg.evaluate("document.querySelector('header.band .mast-r [role=status]').innerText")
    ok('after "Refresh data" the date of the prices is still on screen', 'Prices to' in st and not re.search(r'\b(AM|PM)\b', st), st)
    ok('no page errors in these states', not errs, errs[:3])
    await b.close()
    b, pg, errs = await open_page(p, 820, 1180)
    hs = await pg.evaluate("[document.getElementById('period'), ...document.querySelectorAll('header.band .mast-r .b'), document.querySelector('header.band .mini')].map(e => Math.round(e.getBoundingClientRect().height))")
    ok('the period menu, the two header buttons and the lights button are at least 44 px high', all(h >= 44 for h in hs), hs)
    await b.close()
    b, pg, errs = await open_page(p, 1440, 1000, url=URL + '?all=1')
    allt = await pg.evaluate("document.getElementById('app').innerText")
    ok('no generic "Full reading" toggle is left', await pg.evaluate("document.querySelectorAll('details.pq-m').length") == 0 and 'Full reading' not in allt)
    leg = await pg.evaluate("[...document.querySelectorAll('#markets .lg span')].map(s => s.innerText).filter(t => /1\\.00/.test(t)).join(' | ')")
    ok('one name for the long average, and "backwardation" comes with its meaning', allt.count('200-day') <= 1 and '50-day' not in allt and ('backwardation' not in leg or 'near-term' in leg), (allt.count('200-day'), leg))      # one mention is allowed: the reading guide says what the usual name is
    ft = await pg.evaluate("({ n: document.querySelectorAll('footer.foot details.tog').length, open: [...document.querySelectorAll('footer.foot details.tog')].every(d => d.open) })")
    await b.close()
    b, pg, errs = await open_page(p, 1440, 1000)
    fc = await pg.evaluate("({ n: document.querySelectorAll('footer.foot details.tog').length, open: [...document.querySelectorAll('footer.foot details.tog')].some(d => d.open), h: Math.round(document.querySelector('footer.foot').getBoundingClientRect().height) })")
    ok('sources and the reading guide are two named toggles at the foot of each tab, closed until asked for and open in the all-in-one view', fc['n'] == 2 and not fc['open'] and fc['h'] < 330 and ft['n'] == 2 and ft['open'], (fc, ft))
    await pg.evaluate("document.querySelector('[data-k=\"brief\"]').click()"); await pg.wait_for_timeout(700)
    br = await pg.evaluate("({ lead: document.querySelector('.sheet-r').innerText, h3: [...document.querySelectorAll('.sheet .b3 h3')].map(h => h.innerText), all: document.querySelector('.sheet').innerText })")
    ok('the one-page brief leads with the live lights, marks each sample chart and claims no authorship for placeholders', 'light' in br['lead'].lower() and 'Hot' not in br['lead'] and len(br['h3']) == 3 and all('sample' in h.lower() for h in br['h3']) and 'Analysis written by' not in br['all'], (br['lead'][:120], br['h3']))
    await b.close()
    # ---- funds that the price source delivers a session late
    def lag(V):
        for a in V['assets']:
            if re.search(r'\.(DE|AS|PA)$', a['sym']): a['last_date'] = '2026-12-07'
        V['fx']['world']['date'] = '2026-12-07'
    nlag = sum(1 for a in DATA['assets'] if re.search(r'\.(DE|AS|PA)$', a['sym'])); ntot = len(DATA['assets'])
    b, pg, errs = await open_with(p, lag)
    seen = {}
    for view in ('cash', 'compare'):
        await tab(pg, view); seen[view] = await pg.evaluate("document.querySelector('main > section').innerText")
    foot = await pg.evaluate("(() => { const d = document.querySelector('[data-k=\"tog-foot:sources\"]'); if (d) d.click(); return 1; })()"); await pg.wait_for_timeout(400)
    foot = await pg.evaluate("document.querySelector('footer.foot').innerText")
    pat = re.compile(rf'{nlag} of {ntot} funds[^.]*7 Dec')
    ok('funds that end a session earlier are counted and dated on Cash & bonds, Side by side and in the sources', all(pat.search(seen[v]) for v in seen) and pat.search(foot) is not None, {v: bool(pat.search(seen[v])) for v in seen})
    await b.close()
    # ---- a reader who opens the page days later, and a run that reported problems
    late = "(() => { const D = Date, off = 3 * 864e5; class L extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } } window.Date = L; })()"
    b, pg, errs = await open_with(p, None, script=late)
    st = await pg.evaluate("document.querySelector('header.band').innerText"); await tab(pg, 'news')
    nt = await pg.evaluate("document.querySelector('#news').innerText")
    ok('three days after the snapshot the page says the data is old and news ages are not frozen', re.search(r'\b3 days old\b', st) is not None and not re.search(r'\b\d+ min ago\b', nt) and not re.search(r'\b\d+ h ago\b', nt), (st[:160], re.findall(r'\d+ (?:min|h) ago', nt)[:3]))
    await b.close()
    def bad(V):
        V['errors'] = ['fred DGS10: HTTPError', 'SEC_USER_AGENT missing']; V['evc'].pop('sec', None)
    b, pg, errs = await open_with(p, bad)
    await pg.evaluate("(() => { const d = document.querySelector('[data-k=\"tog-foot:sources\"]'); if (d) d.click(); })()"); await pg.wait_for_timeout(400)
    foot = await pg.evaluate("document.querySelector('footer.foot').innerText")
    ok('problems reported by the daily run are shown, and a missing SEC block is not given a date', 'Problems in the last update' in foot and '10-year' in foot and 'not loaded' in foot.lower(), foot[-700:])
    await b.close()


MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
def fmt(iso): y, m, d = iso[:10].split('-'); return f'{int(d)} {MONS[int(m) - 1]} {y}'


async def open_tog(pg, tid):
    await pg.evaluate("(k) => { const s = document.querySelector('summary[data-k=\"tog-' + k + '\"]'); if (s && !s.parentElement.open) s.click(); }", tid)
    await pg.wait_for_timeout(700)
    return await pg.evaluate("(k) => { const s = document.querySelector('summary[data-k=\"tog-' + k + '\"]'); return s ? s.parentElement.innerText : ''; }", tid)


from decimal import Decimal, ROUND_HALF_UP
def hu(x, d=0): return str(abs(Decimal(str(x))).quantize(Decimal(1).scaleb(-d), rounding=ROUND_HALF_UP))


async def phase_two(p):
    """Valuation, capex against cash flow, net liquidity and the euro pulse (phase 2)."""
    V, CX, LQ, EU, RT = (DATA.get(k) for k in ('valuation', 'capex', 'liquidity', 'euro', 'rates'))
    have = bool(V and CX and EU)
    b, pg, errs = await open_with(p)
    names = {'MSFT': 'Microsoft', 'GOOGL': 'Alphabet', 'AMZN': 'Amazon', 'META': 'Meta', 'ORCL': 'Oracle', 'NVDA': 'Nvidia'}
    tv = await open_tog(pg, 'reentry:val')
    erp = (V or {}).get('erp') or {}
    ok('valuation toggle: the S&P 500 fund\'s trailing P/E, its earnings yield and the premium over the 10-year, as in the data file',
       have and hu(erp['pe_ttm'], 1) in tv and hu(erp['ey'], 2) + '%' in tv and hu(erp['erp'], 2) in tv and 'trailing' in tv.lower(), tv[:400])
    ok('valuation toggle: forward P/E of the six companies, each named', have and all(names[s['sym']] in tv and (s['pe_fwd'] is None or hu(s['pe_fwd'], 1) in tv) for s in V['stocks']), tv[:500])
    ok('valuation toggle says forward figures are analysts\' estimates from Yahoo and the fund figures use past earnings', 'estimate' in tv.lower() and 'Yahoo' in tv and 'past' in tv.lower(), tv[-400:])
    tc = await open_tog(pg, 'reentry:capex')
    rows = (CX or {}).get('rows', [])
    ok('capex toggle: each company with its ratio, or "not available" when no source has four quarters',
       have and all(names[r['sym']] in tc for r in rows) and all((hu(r['ratio']) + '%' in tc) if r['ratio'] is not None else ('not available' in tc.lower()) for r in rows), tc[:600])
    ok('capex toggle names the source of each row and the twelve months it covers', have and all((('SEC' in tc) if r['src'] == 'sec' else ('Yahoo' in tc)) for r in rows if r['src']) and 'leases' in tc.lower() and 'twelve months' in tc.lower(), tc[-500:])
    head = await pg.evaluate("(() => { const s = document.querySelector('summary[data-k=\"tog-reentry:capex\"]'); return s ? s.textContent : ''; })()")
    worst = max((r for r in rows if r['ratio'] is not None), key=lambda r: r['ratio'], default=None)
    ok('the capex toggle shows its strongest figure before it is opened', bool(worst) and hu(worst['ratio']) + '%' in head and names[worst['sym']] in head, head)
    await tab(pg, 'cash')
    tl = await open_tog(pg, 'cash:liq')
    ok('liquidity toggle: the net figure, its three parts and the 4- and 13-week change, as in the data file',
       bool(LQ) and all(hu(LQ[k], 2) in tl for k in ('net', 'walcl', 'tga')) and hu(LQ['rrp'] * 1000) + ' billion' in tl and hu(LQ['d4w'], 1) + ' billion' in tl and hu(LQ['d13w'], 1) + ' billion' in tl and 'trillion' in tl and 'billion' in tl, tl[:500])
    ok('liquidity toggle draws its 52-week chart', await pg.evaluate("!!document.querySelector('summary[data-k=\"tog-cash:liq\"]') && !!document.querySelector('summary[data-k=\"tog-cash:liq\"]').parentElement.querySelector('canvas')"))
    te = await open_tog(pg, 'cash:euro')
    ok('euro toggle: inflation, deposit rate, overnight rate, real rate and both Bund yields with their dates',
       bool(EU) and all(hu(EU[k], 2) + '%' in te for k in ('hicp', 'dfr', 'bund2', 'bund10')) and hu(EU['real'], 2) in te and 'Bundesbank' in te, te[:500])
    ok('euro toggle: the two-year gap between the United States and Germany', bool(RT) and hu(RT['us2'], 2) + '%' in te and hu(RT['gap'], 2) in te, te[-400:])
    allt = tv + tc + tl + te
    ok('no broken text in the four new toggles and no page errors', have and not BAD.search(allt) and not errs, (BAD.findall(allt)[:3], errs[:2]))
    await b.close()
    # ---- found by the independent review of phase 2
    b, pg, errs = await open_with(p)
    tv = await open_tog(pg, 'reentry:val'); tc = await open_tog(pg, 'reentry:capex'); await tab(pg, 'cash'); tl = await open_tog(pg, 'cash:liq'); te = await open_tog(pg, 'cash:euro')
    r0 = DATA['reentry']['signals'][0]['r']; y10d = DATA['macro']['y10']['date']
    def dm(iso): return str(int(iso[8:10])) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][int(iso[5:7]) - 1]
    ok('the valuation toggle gives the premium the light read at the weekly close as a separate figure, and dates the 10-year', hu(r0['erp'], 2) in tv and 'weekly close' in tv and dm(y10d) in tv, tv[:500])
    ok('forward P/E is not said to cover the next twelve months; the note says fiscal years differ', 'next twelve months' not in tv and 'fiscal year' in tv and 'not strictly comparable' in tv, tv[-500:])
    ok('liquidity and the two-year gap are described as gauges, without causal claims', not re.search(r'money behind the market|holds the dollar up|left in the banking system|drains support', tl + te) and 'tend to' in tl and 'reserves' in tl, (tl[-400:], te[:300]))
    ok('the capex headline does not date all companies by the first one', 'latest twelve months' in tc.split('\n')[1].lower() + tc.split('\n')[2].lower(), tc[:300])
    amzn = next(r for r in DATA['capex']['rows'] if r['sym'] == 'AMZN')
    ok('a row with no second source says it was not cross-checked', amzn['check_pct'] is not None or 'not cross-checked' in tc.lower(), tc[-500:])
    ok('the two-year gap shows both yields of the day it is measured on, and the deposit rate has its date', bool(RT) and hu(RT['de2'], 2) + '%' in te.split('US two-year yield')[1] and (not EU.get('dfr_date') or dm(EU['dfr_date']) in te.split('ECB deposit rate')[1][:40]), te[-500:])
    await b.close()
    def odd(V):
        R = V['capex']['rows']; R[0].update(ocf=-5.0, ratio=None, nm='negative', fcf=-140.9, fcf_yield=-4.0); R[1].update(ocf=0.04, ratio=None, nm='tiny')
    b, pg, errs = await open_with(p, odd)
    tc = await open_tog(pg, 'reentry:capex')
    ok('a company with negative or near-zero operating cash flow leads the reading with the reason, not a dash', 'Microsoft' in tc.split('\n')[1] + tc.split('\n')[2] and 'negative' in tc and 'too small' in tc and not BAD.search(tc) and not errs, tc[:500])
    await b.close()
    # the foot names the new sources and words their failures in plain English
    def errs2(V):
        V['errors'] = ['sec facts AMZN: no twelve-month figure', 'liquidity: ValueError', 'bundesbank bund2: Timeout', 'yahoo cash flow META: KeyError', 'phase-two blocks: X']
    b, pg, errs = await open_with(p, errs2)
    await pg.evaluate("document.querySelector('summary[data-k=\"tog-foot:sources\"]').click()"); await pg.wait_for_timeout(500)
    foot = await pg.evaluate("document.querySelector('summary[data-k=\"tog-foot:sources\"]').parentElement.innerText")
    ok('the foot lists the SEC cash-flow figures, the Bundesbank and the Fed balance sheet among its sources', all(s in foot for s in ('Bundesbank', 'cash flow', 'balance sheet')), foot[:900])
    ok('failures of the new sources are worded for a reader, not as code', all(s in foot for s in ('Amazon', 'net liquidity', 'German yields', 'Meta')) and not re.search(r'ValueError|KeyError|Timeout|phase-two|bund2', foot), foot[-600:])
    await b.close()
    # a row whose two sources disagree says so
    def gap(V):
        r = V['capex']['rows'][0]; r.update(src='sec', check_pct=3.4, warn=True)
    b, pg, errs = await open_with(p, gap)
    tc = await open_tog(pg, 'reentry:capex')
    ok('a company whose SEC and Yahoo figures differ by more than 2% is flagged with the gap', '3.4%' in tc and 'differ' in tc.lower(), tc[-400:])
    await b.close()
    # sources down: the toggles stay honest
    def down(V):
        V['liquidity'] = None; V['rates'] = None
        for r in V['capex']['rows']: r.update(src=None, period=None, ocf=None, capex=None, ratio=None, fcf=None, fcf_yield=None, q=[])
        V['valuation']['erp'] = None; V['euro'].update(bund2=None, bund10=None, bund_date=None, slope=None)
        for s in V['valuation']['stocks']: s.update(pe_fwd=None, ey_fwd=None, erp_fwd=None)
    b, pg, errs = await open_with(p, down)
    tv = await open_tog(pg, 'reentry:val'); tc = await open_tog(pg, 'reentry:capex'); await tab(pg, 'cash'); tl = await open_tog(pg, 'cash:liq'); te = await open_tog(pg, 'cash:euro')
    allt = tv + tc + tl + te
    ok('with the phase-two sources down the page says what is missing and shows no broken text', not errs and not BAD.search(allt) and 'not available' in allt.lower(), (errs[:2], BAD.findall(allt)[:3], allt[:300]))
    await b.close()


P3 = {'cohort': [{'sym': 'APP', 'next': '2027-02-10', 'est': True, 'last': '2026-11-04'}, {'sym': 'META', 'next': '2027-01-27', 'est': True, 'last': '2026-10-21'},
                 {'sym': 'TTD', 'next': '2027-02-25', 'est': True, 'last': '2026-11-09'}, {'sym': 'U', 'next': '2027-02-10', 'est': False, 'last': '2026-11-05'},
                 {'sym': 'CRTO', 'next': None, 'est': None, 'last': '2026-11-04'}],
      'short_hist': [{'date': '2026-10-15', 'shares': 7384517, 'pct_float': None, 'days': None}, {'date': '2026-11-13', 'shares': 7222444, 'pct_float': 16.29, 'days': 4.86}],
      'debt': {'period': '2026-09-30', 'form': '10-Q', 'filed': '2026-11-05', 'src': 'sec', 'debt': 152.344, 'cash': 87.349, 'securities': 2.355, 'net': 64.995,
               'repaid_ytd': 15.0, 'repaid_q': 5.0, 'interest_ytd': 9.516, 'interest_q': 3.055}}
ERP = {'erp_median': 1.63, 'erp_ref_now': -1.14, 'erp_ref_date': '2026-09-30'}


def with_p3(V):
    V['evc'].update(copy.deepcopy(P3))
    V['reentry']['signals'][0]['r'].update(ERP)


async def phase_three(p):
    """Entravision's cohort, short interest, debt and compute costs, and the dated research rows (phase 3)."""
    A = json.load(open(ROOT / 'dist/data/analysis.json')); REF = A.get('ref') or {}
    def row(block, k): return next((r for r in REF.get(block, []) if r.get('k') == k), {})
    b, pg, errs = await open_with(p, with_p3)
    tv = await open_tog(pg, 'reentry:val')
    f, tp, e = row('val', 'fpe'), row('val', 'tpe'), row('val', 'erp')
    ok('valuation toggle: FactSet forward and trailing P/E against their 5- and 10-year averages, dated', bool(f) and all(hu(x, 1) in tv for x in (f['v'], f['avg5'], f['avg10'], tp['v'], tp['avg5'])) and '4 Dec 2026' in tv and 'FactSet' in tv, tv[-900:])
    ok('valuation toggle: the premium on reported earnings against its 10-year median, with its window and sources', bool(e) and hu(e['v'], 2) in tv and hu(e['median'], 2) in tv and 'Sep 2026' in tv and 'Shiller' in tv and 'median' in tv, tv[-700:])
    ok('the valuation quote says the light shows this premium but judges its leg on the reported-earnings reference', 'would count only' not in tv and 'premium leg is judged on' in tv, tv[:500])
    await tab(pg, 'reentry')
    trig = await pg.evaluate("document.querySelector('#reentry tr[data-light=\"broad\"]').innerText")
    ok('the first light says the premium leg compares the reference premium with its median, with both figures', '+1.63' in trig and '1.14' in trig and 'reported earnings' in trig, trig)
    await tab(pg, 'cash')
    te = await open_tog(pg, 'cash:euro')
    pm, ec, hf, co = row('euro', 'pmi'), row('euro', 'ecb'), row('euro', 'hicp_flash'), row('euro', 'core')
    ok('euro toggle: composite PMI, ECB market pricing, and the flash headline and core inflation, each dated', bool(pm) and hu(pm['v'], 1) in te and hu(ec['v'], 1) + '%' in te and str(ec['bp']) + ' bp' in te and
       hu(hf['v'], 1) + '%' in te and hu(co['v'], 1) + '%' in te and '3 Dec 2026' in te and '27 Nov 2026' in te and '1 Dec 2026' in te, te[-900:])
    await tab(pg, 'evc')
    tpp = await open_tog(pg, 'evc:peers')
    ok('peers toggle: the mobile ad-tech cohort with change, distance from the 200-session average and results dates', all(n in tpp for n in ('AppLovin', 'Meta', 'Trade Desk', 'Unity', 'Criteo')) and '27 Jan 2027' in tpp and 'estimate' in tpp.lower() and '200-session' in tpp, tpp[:900])
    ok('the cohort reading says who reports first and that they report before Entravision', 'Meta' in tpp and 'before Entravision' in tpp, tpp[:600])
    td = await open_tog(pg, 'evc:debt')
    ok('debt toggle: debt, cash, net debt and the quarter\'s repayment from the 10-Q, as in the data file', all(s in td for s in ('$152.3m', '$87.3m', '$65.0m', '$5.0m')) and '30 Sep 2026' in td and 'SEC' in td, td[:700])
    ok('debt toggle: floating-rate share, rate, rate sensitivity and the station sale, dated research', all(s in td for s in ('100%', '6.61%', '$1.5m', '$30.0m')) and '3 Nov 2026' in td, td[-800:])
    ts = await open_tog(pg, 'evc:short')
    ok('short-interest toggle: the record with shares, share of float and days to cover', all(s in ts for s in ('7.2m', '4.9', '7.4m', '13 Nov 2026', '15 Oct 2026')), ts[:700])
    ok('with fewer than three readings the toggle says how the record grows instead of drawing a chart', 'twice a month' in ts and not await pg.evaluate("!!document.querySelector('summary[data-k=\"tog-evc:short\"]')?.parentElement.querySelector('canvas')"), ts[-400:])
    tc = await open_tog(pg, 'evc:compute')
    h1, b2, ec2 = row('gpu', 'h100'), row('gpu', 'b200'), row('gpu', 'evc_cloud')
    ok('compute toggle: H100 and B200 rental indices, the multiyear cuts and Entravision\'s cloud costs, dated', bool(h1) and '$' + hu(h1['v'], 2) in tc and '$' + hu(b2['v'], 2) in tc and '30% to 40%' in tc and '$13.7m' in tc and '8 Dec 2026' in tc, tc[:900])
    ok('compute toggle names both links: the glut check and Entravision\'s costs', 'glut' in tc.lower() and 'Entravision' in tc, tc[:500])
    allt = tv + te + tpp + td + ts + tc
    ok('no broken text in the phase-three sections and no page errors', not BAD.search(allt) and not errs, (BAD.findall(allt)[:3], errs[:2]))
    await b.close()
    # a longer record draws its chart
    def longer(V):
        with_p3(V); V['evc']['short_hist'] = [{'date': d, 'shares': s, 'pct_float': q, 'days': 4.5} for d, s, q in (('2026-09-30', 7.9e6, 17.8), ('2026-10-15', 7.4e6, 16.7), ('2026-10-31', 7.3e6, 16.5), ('2026-11-13', 7.2e6, 16.3))]
    b, pg, errs = await open_with(p, longer)
    await tab(pg, 'evc'); await open_tog(pg, 'evc:short')
    ok('with three readings or more the short-interest toggle draws its chart', await pg.evaluate("!!document.querySelector('summary[data-k=\"tog-evc:short\"]')?.parentElement.querySelector('canvas')") and not errs, errs[:2])
    await b.close()
    # an old dated row is marked as such
    def stale(A):
        r = A['ref']['euro'][0]; r['date'] = '2026-09-01'
        for s in (r['src'] if isinstance(r['src'], list) else [r['src']]): A['sources'][s]['d'] = '2026-09-02'
    b, pg, errs = await open_with(p, with_p3, ana=stale)
    await tab(pg, 'cash'); te = await open_tog(pg, 'cash:euro')
    ok('a dated-research row older than 45 days says so', 'over 45 days old' in te.lower(), te[-600:])
    await b.close()
    # a figure for an earlier period, published recently, is not old: what counts is when a newer figure could exist
    import datetime as _dt
    def recent(A):
        today = _dt.date.today()
        A['sources']['evc-10q-q3']['d'] = (today - _dt.timedelta(days=10)).isoformat()
        for r in A['ref']['evc_debt']:
            if r['src'] == 'evc-10q-q3': r['date'] = (today - _dt.timedelta(days=70)).isoformat()
    b, pg, errs = await open_with(p, with_p3, ana=recent)
    await tab(pg, 'evc'); td = await open_tog(pg, 'evc:debt')
    ok('a figure published within 45 days is not marked old, whatever period it describes', 'over 45 days old' not in td.lower() and '100%' in td, td[-500:])
    await b.close()
    # a week locked before the premium reference was in place: the light says so, without calling a fresh reference missing
    def locked(V):
        with_p3(V)
        for k in ('erp_median', 'erp_ref_now', 'erp_ref_date'): V['reentry']['signals'][0]['r'][k] = None
    b, pg, errs = await open_with(p, locked)
    await tab(pg, 'reentry')
    trig = await pg.evaluate("document.querySelector('#reentry tr[data-light=\"broad\"]').innerText")
    tw = await open_tog(pg, 'reentry:readings')
    ok('a week read without a fresh premium reference says the leg did not count when that week was read', 'when this week was read' in trig and 'missing' not in trig and 'when this week was read' in tw and not errs, (trig[-300:], tw[:200]))
    await b.close()
    # on a phone the history table keeps its labels readable: no label squeezed into a narrow column many lines tall
    b, pg, errs = await open_with(p, with_p3, width=390, height=844)
    await tab(pg, 'reentry'); await open_tog(pg, 'reentry:val')
    lab = await pg.evaluate("""() => { const t = [...document.querySelector('summary[data-k="tog-reentry:val"]').parentElement.querySelectorAll('table.t')].pop();
      const c = [...t.querySelectorAll('tbody tr')].map(r => r.firstElementChild.getBoundingClientRect()); return [Math.min(...c.map(x => x.width)), Math.max(...c.map(x => x.height))]; }""")
    ok('on a phone the valuation history table gives its labels room (first column 150 px or wider, no label over 90 px tall)', lab[0] >= 150 and lab[1] <= 90 and not errs, lab)
    await b.close()
    # ---------- review of phase 3 ----------
    import datetime as _dt
    T0 = _dt.date.today()
    def D(n): return (T0 + _dt.timedelta(days=n)).isoformat()
    def L(n): d = T0 + _dt.timedelta(days=n); return f"{d.day} {d.strftime('%b %Y')}"
    COHQ = """() => { const h = [...document.querySelectorAll('h3')].find(x => x.innerText.startsWith('Mobile user-acquisition')); const q = h && h.parentElement.querySelector('blockquote.pq');
      return [q ? q.innerText : '', h ? h.parentElement.innerText : '']; }"""
    def coh(rows, evc_date=None, evc_est=None, errors=None):
        def m(V):
            with_p3(V); V['evc']['cohort'] = rows
            pr = V['evc'].setdefault('profile', {})
            if evc_date is not None: pr.setdefault('calendar', {})['Earnings Date'] = [evc_date]
            if evc_est is not None: pr.setdefault('info', {})['isEarningsDateEstimate'] = evc_est
            if errors: V['errors'] = errors
        return m
    async def coh_read(m):
        b, pg, errs = await open_with(p, m)
        await tab(pg, 'evc'); await open_tog(pg, 'evc:peers')
        q, sec = await pg.evaluate(COHQ)
        return b, pg, errs, q, sec
    r = lambda s, n, e=True, last='2026-11-04': {'sym': s, 'next': D(n) if n is not None else None, 'est': e if n is not None else None, 'last': last}
    # nobody before Entravision, a tie for first, and a member the page has no name for
    b, pg, errs, q, sec = await coh_read(coh([r('APP', 60), r('META', 60), r('TTD', 75), r('U', 68), r('XYZ', 80, last=None)], evc_date=D(40), evc_est=True))
    ok('cohort reading: a tie names both, and none before Entravision reads as plain English', 'AppLovin and Meta report first, on ' + L(60) in q and 'none of the five reports before Entravision' in q and L(40) in q
       and 'undefined' not in sec and 'no of the' not in q, q)
    await b.close()
    # Entravision's date and one leader's date already past for the reader
    b, pg, errs, q, sec = await coh_read(coh([r('META', -8), r('APP', 60), r('TTD', 75), r('U', 68), r('CRTO', 68)], evc_date=D(-30)))
    ok('cohort reading: dates already past for the reader are not given as coming', q.startswith('AppLovin reports first, on ' + L(60)) and L(-30) not in q and L(-8) not in q, q)
    await b.close()
    # a confirmed date for Entravision is not called an estimate
    b, pg, errs, q, sec = await coh_read(coh([r('META', 30), r('APP', 60), r('TTD', 75), r('U', 68), r('CRTO', 90)], evc_date=D(70), evc_est=False))
    ok('cohort reading: a confirmed Entravision date is not called an estimate', 'estimated' not in q and 'Entravision' in q and L(70) in q, q)
    await b.close()
    # Yahoo answered with nothing: the dates say not available, and the run's notes say what failed
    b, pg, errs, q, sec = await coh_read(coh([r(s, None, last=None) for s in ('APP', 'META', 'TTD', 'U', 'CRTO')],
                                         errors=['dated research: the premium reference could not be read', 'yahoo info APP: no results dates']))
    await pg.evaluate("(() => { const d = document.querySelector('[data-k=\"tog-foot:sources\"]'); if (d) d.click(); })()"); await pg.wait_for_timeout(400)
    foot = await pg.evaluate("document.querySelector('footer.foot').innerText")
    ok('cohort without dates: the table says not available, and the footer names the reference file and the Yahoo failure', sec.lower().count('not available') >= 5 and 'No date yet' not in sec
       and 'premium reference' in foot and 'AppLovin' in foot and not errs, (sec[:400], foot[-400:]))
    await b.close()
    # one share of the float for one date: the headline figure and the record agree
    b, pg, errs = await open_with(p, with_p3)
    await tab(pg, 'evc')
    head = await pg.evaluate("() => { const d = [...document.querySelectorAll('.stat')].find(x => x.querySelector('dt').innerText.startsWith('Sold short')); return d ? d.querySelector('dd').innerText : ''; }")
    ts2 = await open_tog(pg, 'evc:short')
    tsum = await pg.evaluate("() => document.querySelector('summary[data-k=\"tog-evc:compute\"]').innerText")
    ok('short interest: the record gives the same share of the float as the headline figure, for the same date', bool(head) and head + ' of the free float' in ts2 and '16.3% of the free float' not in ts2 and ('16.3%' not in ts2 or 'Yahoo’s own percentage, 16.3%' in ts2), (head, ts2[:300]))
    ok('compute teaser: the yearly change carries the date it was measured', 'in a year' not in tsum or '29 Nov' in tsum, tsum)
    await tab(pg, 'cash'); te2 = await open_tog(pg, 'cash:euro')
    ok('euro quote: FRED’s inflation figure is not called the latest while a newer flash estimate sits in the table', 'last one published' not in te2, te2[:400])
    await tab(pg, 'reentry'); rr = await open_tog(pg, 'reentry:rules'); tv2 = await open_tog(pg, 'reentry:val')
    ok('the 100-day rule reads as the code counts it, up to the week and no later', 'less than 100 days' not in rr + tv2 and '100 days' in rr, rr[:300])
    await b.close()
    # on an upright iPad the valuation history table fits its column
    b, pg, errs = await open_with(p, with_p3, width=820, height=1180)
    await tab(pg, 'reentry'); await open_tog(pg, 'reentry:val')
    fit = await pg.evaluate("""() => { const t = [...document.querySelector('summary[data-k="tog-reentry:val"]').parentElement.querySelectorAll('.tw')].pop(); return [t.scrollWidth, t.clientWidth]; }""")
    ok('on an upright iPad (820 px) the valuation history table fits without sideways scrolling', fit[0] <= fit[1] + 1, fit)
    await b.close()
    # without the phase-three data the page stays whole and says what is missing
    def none3(V):
        for k in ('cohort', 'short_hist', 'debt'): V['evc'].pop(k, None)
    def noref(A): A.pop('ref', None)
    b, pg, errs = await open_with(p, none3, ana=noref)
    texts = []
    for view, ids in (('reentry', ['reentry:val']), ('cash', ['cash:euro']), ('evc', ['evc:peers', 'evc:debt', 'evc:short', 'evc:compute'])):
        await tab(pg, view)
        for i in ids: texts.append(await open_tog(pg, i))
    allt = '\n'.join(texts)
    ok('without the phase-three data the page shows no broken text and says what is not available', not errs and not BAD.search(allt) and 'not available' in allt.lower(), (errs[:2], BAD.findall(allt)[:3]))
    await b.close()


async def main():
    async with async_playwright() as p:
        b, pg, errs = await open_page(p, 1440, 1000)
        # ---------- tabs
        labels = await pg.evaluate("[...document.querySelectorAll('nav.bar [data-k^=\"tab-\"]')].map(x => x.innerText.trim())")
        ok('four tabs, More and the ten tabs under it, in order', labels == BAR, labels)
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        ok('the page opens on News, one section at a time', await pg.evaluate("[...document.querySelectorAll('main > section')].map(s => s.id)") == ['news'])
        await pg.goto(URL + '#re-entry'); await pg.wait_for_timeout(1500)
        ok('the open tab is marked: AI Markets in the bar, Re-entry among its sub-tabs', await pg.evaluate("[...document.querySelectorAll('nav.bar [aria-current=\"page\"], .subtabs [aria-current=\"page\"]')].map(x => x.innerText.trim())") == ['AI Markets', 'Re-entry'])
        st = await pg.evaluate("""() => { const t = [...document.querySelectorAll('nav.bar [data-k^="tab-"]')].filter(x => x.getBoundingClientRect().height > 0).map(x => { const c = getComputedStyle(x); return { h: x.getBoundingClientRect().height, fs: parseFloat(c.fontSize), fw: +c.fontWeight, col: c.color, cur: x.getAttribute('aria-current') }; });
            const probe = c => { const e = document.createElement('span'); e.style.color = c; document.body.appendChild(e); const v = getComputedStyle(e).color; e.remove(); return v; };
            return { t, ink: probe('var(--ink)'), ink2: probe('var(--ink-2)') }; }""") if labels else {'t': []}
        ok('tabs are large: at least 44 px high, 15 px type, weight 600', bool(st['t']) and all(x['h'] >= 44 and x['fs'] >= 15 and x['fw'] >= 600 for x in st['t']), st['t'][:2])
        ok('on the light bar the inactive tabs are in the secondary ink and the open tab is a dark pill with paper-coloured text', bool(st['t']) and all(x['col'] == st['ink2'] for x in st['t'] if not x['cur']) and all(x['col'] != st['ink2'] for x in st['t'] if x['cur']), ([x['col'] for x in st['t']][:3], st.get('ink'), st.get('ink2')))
        ok('the tab bar is on the first screen, under the colour swatches and the title row', await pg.evaluate("(() => { const n = document.querySelector('nav.bar'); return !!n && n.getBoundingClientRect().top + window.scrollY < 170; })()"))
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
        ok('every tab but Deep dives has named toggles', all(len(tg[v]) >= 1 for v, _ in TABS if v not in ('dives', 'spill', 'adtech', 'adnews', 'global')), {v: len(x) for v, x in tg.items()})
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
        ok('the tab opens with the five lights in the title band', hero == [s['status'] or 'none' for s in RE.get('signals', [])] and len(hero) == 5, hero)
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
        ok('an unknown address opens the first tab', unk == ['news'], unk)
        ok('no page errors while moving by address', not errs, errs[:3])
        await b.close()
        await fix_pass(p, labels)
        await phase_two(p)
        await phase_three(p)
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
        ok('on a phone every tab is on screen at once, with no sideways scrolling', await pg.evaluate("(() => { const t = document.querySelector('nav.bar .tabs'); if (!t) return false; const a = t.getBoundingClientRect(); return t.scrollWidth <= t.clientWidth + 1 && [...t.children].every(x => { const r = x.getBoundingClientRect(); return r.left >= a.left - 1 && r.right <= a.right + 1 && r.right <= window.innerWidth; }); })()"))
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
        ok('no page errors on a phone', not errs, errs[:3])
        await b.close()
        b, pg, errs = await open_page(p, 820, 1180)
        fit = await pg.evaluate("(() => { const t = document.querySelector('nav.bar .tabs'); return { sw: t.scrollWidth, cw: t.clientWidth, h: Math.min(...[...t.children].map(x => x.getBoundingClientRect().height)), fs: parseFloat(getComputedStyle(t.children[0]).fontSize) }; })()") if labels else {'sw': 1, 'cw': 0, 'h': 0, 'fs': 0}
        ok('on an iPad held upright (820 px) the tabs fit with no sideways scrolling, still 44 px high', fit['sw'] <= fit['cw'] + 1 and fit['h'] >= 44 and fit['fs'] >= 15, fit)
        await b.close()
        if OLD:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
            from shot import setup
            ctx = await b.new_context(viewport={'width': 1440, 'height': 1000}); await setup(ctx)
            async def old(route): await route.fulfill(path=str(OLD), content_type='application/json')
            await ctx.route('**/latest.json*', old)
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
