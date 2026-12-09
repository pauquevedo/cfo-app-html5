# The page

Source of the AI Cycle Monitor page: a single HTML file with ECharts, published as a private artifact on claude.ai.

| Path | What it is |
|---|---|
| `src/*.js`, `src/styles.css` | The page, in load order. `build.py` joins them into one file |
| `data/analysis.json` | Dated research and readings, each with its source and date. Edited by hand |
| `build.py` | Writes `dist/index.html` and copies `data/analysis.json` to `dist/data/` |
| `tools/get_data.py` | Copies `latest.json` and `news.json` (made daily on the `live-data` branch) into `dist/data/` |
| `tools/shot.py` | Opens the built page in headless Chrome for screenshots and checks |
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

The published page holds four files: `index.html`, `data/latest.json`, `data/news.json` and `data/analysis.json`.
A scheduled Claude task copies the two daily files into the artifact every morning; `index.html` changes only when this source changes.

Informational tool. Not investment advice.
