#!/usr/bin/env python3
"""Assemble the single-file page from src/ into dist/index.html, and copy the dated-research file next to it.

The page reads three files from ./data/: analysis.json (kept in this repo, page/data/), and latest.json and news.json
(written every day by the pipeline on the live-data branch, live/out/). tools/get_data.py copies those two into dist/data/."""
import glob, pathlib, shutil, sys
root = pathlib.Path(__file__).parent
css = (root / 'src/styles.css').read_text()
dark = "color-scheme:dark;--paper:#14181b;--surface:#1b2024;--well:#22282d;--ink:#edefec;--ink-2:#a8b0b3;--ink-3:#8f989c;--rule:#2b3237;--grid:#20262a;--band:#14181b;--band-ink:#edefec;--band-ink-2:#a3abae;--band-rule:#2b3237;--cool:#5aa2e8;--accent:#d9813f;--warm:#e8925a;--alarm:#f2558d;--neg:#ff7a9f;--link:#7fb6ee;--neutral:#6f7a80;--c1:#d9813f;--c2:#5aa2e8;--c3:#24b497;--cx:#566067;--tip-bg:#edefec;--tip-ink:#1e272d;--go:#34c78a;--hold:#f0b429;--stop:#eb4876;--go-ink:#6fe3b2;--hold-ink:#fad16b;--stop-ink:#ff8aad;--b-cool:#5aa2e8;--b-warm:#e8925a;--b-alarm:#f2558d;--b-go:#34c78a;--b-hold:#f0b429;--b-stop:#eb4876"
css = css.replace('/*DARK-TOKENS*/', ':root[data-mode="dark"]{' + dark + '}')   # dark only when the reader picks it; the page starts light whatever the system says
js = '\n'.join(pathlib.Path(f).read_text() for f in sorted(glob.glob(str(root / 'src/*.js'))))
assert '</script' not in js
EC = '5.6.0'
html = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Simplemente finanzas</title>
<meta name="claude:search" content="Simplemente finanzas: markets for a finance chief, in fourteen tabs (AI Markets with Markets, Re-entry and Spillover as sub-tabs; EU, APAC ex CN, CN and Spain with indexes, sectors, largest companies, yields and currencies), in a calm Nordic style with linen paper and a warm accent and a light or dark mode,: ranked news, US macro, markets by layer and region with breadth and volatility, five weekly rule-based re-entry lights (broad market, credit, rates, AI turn, cash drag), global markets outside AI (preview, example numbers), spillover beyond AI, listed ad tech and its headlines, Entravision (EVC), cash and bonds in dollars and euros, a side-by-side table of funds, and deep dives. One Period menu sets the span; detail sits in named toggles under charts and ruled tables. Prices, rates, filings and news load from data files; the temperature index in the deep dives is a sample.">
<meta name="theme-color" content="#f4f2ed">
<script>try{{if(localStorage.getItem('acm.mode')==='dark')document.documentElement.setAttribute('data-mode','dark')}}catch(e){{}}</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Newsreader:ital,opsz,wght@1,6..72,400&display=swap" rel="stylesheet">
<style>
{css}</style>
</head>
<body>
<div id="app"><header class="band"><div class="wrap"><div class="mast"><div class="brand">Simplemente finanzas</div><div class="mast-r">Loading…</div></div></div></header></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/echarts/{EC}/echarts.min.js" onerror="var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/echarts@{EC}/dist/echarts.min.js';s.onload=function(){{if(window.__ecLate)window.__ecLate()}};document.head.appendChild(s)"></script>
<script>
{{
{js}
}}
</script>
</body>
</html>
'''
out = root / 'dist/index.html'
(out.parent / 'data').mkdir(parents=True, exist_ok=True)
out.write_text(html)
shutil.copyfile(root / 'data/analysis.json', out.parent / 'data/analysis.json')
print('built', out, len(html), 'bytes')
