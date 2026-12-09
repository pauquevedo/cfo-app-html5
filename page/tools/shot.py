"""Opens the built page in headless Chrome with the chart library and the fonts served from node_modules (no network)."""
import asyncio, sys, json, os, pathlib
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parents[1]
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
URL = os.environ.get('PAGE_URL', 'http://localhost:8770/index.html')
FS = ROOT / 'node_modules/@fontsource'
FACES = [('Red Hat Display', 700, 'red-hat-display/files/red-hat-display-latin-700-normal.woff2'), ('Red Hat Display', 800, 'red-hat-display/files/red-hat-display-latin-800-normal.woff2')] + \
        [('Red Hat Text', w, f'red-hat-text/files/red-hat-text-latin-{w}-normal.woff2') for w in (400, 500, 600, 700)]
CSS = '\n'.join(f"@font-face{{font-family:'{fam}';font-style:normal;font-weight:{w};font-display:swap;src:url(https://fonts.gstatic.com/local/{p}) format('woff2')}}" for fam, w, p in FACES)
async def setup(ctx):
    async def ec(route): await route.fulfill(path=str(ROOT / 'node_modules/echarts/dist/echarts.min.js'), content_type='application/javascript')
    async def css(route): await route.fulfill(body=CSS, content_type='text/css')
    async def font(route):
        rel = route.request.url.split('/local/')[1]
        await route.fulfill(path=str(FS / rel), content_type='font/woff2', headers={'access-control-allow-origin': '*'})
    await ctx.route('**/echarts.min.js', ec)
    await ctx.route('https://fonts.googleapis.com/**', css)
    await ctx.route('https://fonts.gstatic.com/**', font)
    # the page reads the daily files from the live-data branch; the checks serve the local copies in dist/data instead
    async def live(route):
        f = ROOT / 'dist/data' / route.request.url.split('/live/out/')[1].split('?')[0]
        if f.exists(): await route.fulfill(path=str(f), content_type='application/json', headers={'access-control-allow-origin': '*'})
        else: await route.fulfill(status=404, body='', headers={'access-control-allow-origin': '*'})
    await ctx.route('**/live/out/*', live)
async def open_page(p, width=1440, height=1000, scheme='light', url=None):
    b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    ctx = await b.new_context(viewport={'width': width, 'height': height}, color_scheme=scheme, device_scale_factor=1)
    await setup(ctx)
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
    pg.on('console', lambda m: errs.append('CONSOLE ' + m.text) if m.type in ('error', 'warning') else None)
    await pg.goto(url or URL); await pg.wait_for_timeout(1800)
    return b, pg, errs
