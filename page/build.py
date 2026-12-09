#!/usr/bin/env python3
"""Assemble the single-file page from src/ into dist/index.html, and copy the dated-research file next to it.

The page reads three files from ./data/: analysis.json (kept in this repo, page/data/), and latest.json and news.json
(written every day by the pipeline on the live-data branch, live/out/). tools/get_data.py copies those two into dist/data/."""
import glob, pathlib, shutil, sys
root = pathlib.Path(__file__).parent
css = (root / 'src/styles.css').read_text()
dark = "color-scheme:dark;--paper:#070f26;--ink:#eef2fb;--cool:#338ced;--warm:#e8772a;--alarm:#ef3d8f;--ink-2:#a8b3d1;--ink-3:#7f8bb0;--rule:#1f2c57;--grid:#16224a;--well:#0e1a3d;--neg:#ff7aa8;--link:#8bbcf8;--neutral:#6f7ba0;--c1:#338ced;--c2:#00a888;--c3:#9887ef;--cx:#4c5884;--tip-bg:#eef2fb;--tip-ink:#0b1f4b;--go:#4fd1a0;--hold:#e6a100;--stop:#d6336c;--go-ink:#8fe6c5;--hold-ink:#f4c659;--stop-ink:#ff9dbf"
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
<meta name="claude:search" content="A monitor of AI stocks worldwide for a finance chief: a deep blue title band, a thermal strip of how hot the AI cycle has run since 2022, and white pages of charts and ruled tables with a short quote under each. It covers markets by layer and region, Entravision (EVC) against the AI trend with filings, insiders and news, money markets and bonds in dollars and euros, a side-by-side table of AI, index, dividend, bond and cash funds, and the spillover of AI into banks, credit and the economy. Prices, rates, filings and news load from data files; the temperature index is a sample.">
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
