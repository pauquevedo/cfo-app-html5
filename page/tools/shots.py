"""Screenshots of every tab at one width.  Usage: python3 page/tools/shots.py <width> <out-folder> [light|dark] [period] [open]"""
import asyncio, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from shot import open_page
from playwright.async_api import async_playwright
W, OUT = int(sys.argv[1]), pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True)
SCHEME = sys.argv[3] if len(sys.argv) > 3 else 'light'; PERIOD = sys.argv[4] if len(sys.argv) > 4 else ''; OPEN = len(sys.argv) > 5
TABS = ['reentry', 'markets', 'evc', 'cash', 'compare', 'dives', 'macro', 'news']
async def main():
    async with async_playwright() as p:
        b, pg, errs = await open_page(p, W, 1000 if W > 600 else 844, SCHEME)
        if PERIOD: await pg.select_option('#period', PERIOD); await pg.wait_for_timeout(400)
        for t in TABS:
            await pg.evaluate("(v) => document.querySelector('[data-k=\"tab-' + v + '\"]').click()", t); await pg.wait_for_timeout(500)
            if OPEN and await pg.evaluate("!!document.querySelector('[data-k=\"openall\"]')"):
                await pg.evaluate("document.querySelector('[data-k=\"openall\"]').click()"); await pg.wait_for_timeout(900)
            await pg.evaluate("window.scrollTo(0, 0)"); await pg.wait_for_timeout(150)
            await pg.screenshot(path=str(OUT / f"{t}-{W}{'-dark' if SCHEME == 'dark' else ''}{'-open' if OPEN else ''}.png"), full_page=True)
            h = await pg.evaluate("document.documentElement.scrollHeight")
            print(t, 'height', h)
        print('errors:', errs[:6])
        await b.close()
asyncio.run(main())
