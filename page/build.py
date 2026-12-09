#!/usr/bin/env python3
"""Assemble the single-file page from src/ into dist/index.html, and copy the dated-research file next to it.

The page reads three files from ./data/: analysis.json (kept in this repo, page/data/), and latest.json and news.json
(written every day by the pipeline on the live-data branch, live/out/). tools/get_data.py copies those two into dist/data/."""
import glob, pathlib, shutil, sys
root = pathlib.Path(__file__).parent
css = (root / 'src/styles.css').read_text()
dark = "color-scheme:dark;--paper:#0d0f13;--surface:#15181f;--well:#1c2029;--ink:#f2f4f8;--ink-2:#a0aab8;--ink-3:#838e9f;--rule:#252b36;--grid:#1b202a;--band:#11141a;--band-ink:#f2f4f8;--band-ink-2:#9aa4b4;--band-rule:#252b36;--cool:#4b96ff;--accent:#4b96ff;--warm:#f08a4b;--alarm:#f2558d;--neg:#ff78a5;--link:#7bb4ff;--neutral:#6f7a8c;--c1:#4b96ff;--c2:#24b497;--c3:#9a86f5;--cx:#556075;--tip-bg:#f2f4f8;--tip-ink:#111318;--go:#34c78a;--hold:#f0b429;--stop:#eb4876;--go-ink:#6fe3b2;--hold-ink:#fad16b;--stop-ink:#ff8aad;--b-cool:#4b96ff;--b-warm:#f08a4b;--b-alarm:#f2558d;--b-go:#34c78a;--b-hold:#f0b429;--b-stop:#eb4876"
css = css.replace('/*DARK-TOKENS*/', '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){' + dark + '}}\n:root[data-theme="dark"]{' + dark + '}')
js = '\n'.join(pathlib.Path(f).read_text() for f in sorted(glob.glob(str(root / 'src/*.js'))))
assert '</script' not in js
EC = '5.6.0'
html = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AI Cycle Monitor · preview</title>
<meta name="claude:search" content="A monitor of AI stocks worldwide for a finance chief, in eleven tabs under a light title band: ranked news, US macro, markets by layer and region with breadth and volatility, five weekly rule-based re-entry lights (broad market, credit, rates, AI turn, cash drag), spillover beyond AI, listed ad tech and its headlines, Entravision (EVC), cash and bonds in dollars and euros, a side-by-side table of funds, and deep dives. One Period menu sets the span; detail sits in named toggles under charts and ruled tables. Prices, rates, filings and news load from data files; the temperature index in the deep dives is a sample.">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#11141a" media="(prefers-color-scheme: dark)">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Red+Hat+Display:wght@700;800&family=Red+Hat+Text:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
{css}</style>
</head>
<body>
<div id="app"><header class="band"><div class="wrap"><div class="mast"><div class="brand">AI Cycle Monitor</div><div class="mast-r">Loading…</div></div></div></header></div>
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
