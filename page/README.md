# The page

Source of the Simplemente finanzas page (formerly AI Cycle Monitor): a single HTML file with ECharts, published on GitHub Pages (branch `gh-pages`) and as a private artifact on claude.ai.

| Path | What it is |
|---|---|
| `src/*.js`, `src/styles.css` | The page, in load order. `build.py` joins them into one file |
| `data/analysis.json` | Dated research and readings, each with its source and date. Edited by hand |
| `build.py` | Writes `dist/index.html` and copies `data/analysis.json` to `dist/data/` |
| `tools/get_data.py` | Copies `latest.json` and `news.json` (made daily on the `live-data` branch) into `dist/data/` |
| `tools/shot.py` | Opens the built page in headless Chrome for screenshots and checks |
| `tools/shots.py` | Full-page screenshots of every tab: `python3 tools/shots.py <width> <folder> [light\|dark] [period] [open]` |
| `tools/check_page.py` | 142 behaviour checks of the built page (tabs, period menu, toggles, lights against the data file, phone, dark mode, printing) |
| `tools/chk.sh` | Syntax check of the joined script |
| `../export/` | The static, script-free export for reading by a person or a language model, and its checks |

## Build and look at it

```bash
cd page
npm install                      # chart library and fonts, only for offline screenshots
python3 build.py
python3 tools/get_data.py        # or: python3 tools/get_data.py ../../live-data-checkout/live/out
python3 -m http.server 8770 --directory dist
```

## How the page is laid out

- Fourteen tabs, four on the bar and ten under a More menu (Regions: EU, APAC ex CN, CN, España; Ad-tech: AdTech, AdTech news, Entravision; Analysis: Cash & bonds, Side by side, Deep dives). On the bar: News, AI Markets (with three sub-tabs: Overview, Re-entry, Spillover; Overview opens with the AI chain pulse), Global markets and US macro. Global markets is live: every number is read from `latest.json` (ranking of about fifty funds and the AI basket, regional indexes, sectors, style ratios against the S&P 500, gold against the real yield, what each asset pays) and follows the Period menu for the ranking. One tab is on screen at a time.
- The four regional tabs read the `regions` block of `latest.json` (live/regions.py on the live-data branch): main indexes, sector or country funds, the largest companies with P/E and dividend yield, 10-year yields (OECD via FRED, monthly) and currencies. China's 10-year yield has no free source and is left out.
- The look is executive editorial: a light title band and a translucent tab bar, charcoal ink on alabaster paper, white cards and ruled tables; red and green only for risk. Dark mode follows the system. The accent swatches under the title row change only the accent colours.
- One Period menu in the same bar, with the chosen dates next to it. Each tab says whether the period applies to it.
- Each tab opens with its conclusion and main charts. The detail sits in named toggles, closed by default.
- `index.html?all=1` shows every tab on one page with every toggle open. The export reads that view; printing a tab also opens its toggles.
- The Re-entry lights are read from the `reentry` block of `latest.json`, breadth and the ratios from `internals`, the dollar effect from `fx`. With a data file from before those blocks the page says so and switches off the periods it cannot serve.

## Check it

```bash
python3 tools/check_page.py [older latest.json]     # needs the page served at http://localhost:8770/
python3 ../export/make_export.py out.html && python3 ../export/check_export.py out.html
```

The published page holds four files: `index.html`, `data/latest.json`, `data/news.json` and `data/analysis.json`.
A scheduled Claude task copies the two daily files into the artifact every morning; `index.html` changes only when this source changes.

Informational tool. Not investment advice.
