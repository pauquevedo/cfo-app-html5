# Global markets tab (preview)

**Status, 12 Dec 2026:** the tab is live (`page/src/69-global.js`) and reads only `latest.json`: no example number is left. Built from data already in the file: ranking of the funds in `assets` plus the AI basket, regional indexes from `regions`, sector funds, style ratios (RSP, VTV, SCHD, QQQ over SPY, weekly), gold fund against the FRED real yield, and what each asset pays (FRED rates, `valuation.erp`, fund yields). **Not drawn until a real source exists:** sovereign debt and spreads, forward P/E by country, defence and other themes, ETF flows, and the Claude | Gemini readings under each chart (these need the daily job to write them for these charts and validate every figure, as it does for Markets). The sections below describe the original plan.

Place: second tab, after News. Purpose: the world outside AI next to the AI basket — regions, styles, sectors and themes (defence, banks, utilities, gold miners), havens, what each asset pays, sovereign debt.

## Layout
1. Verdict, six KPIs, six rule-based readings.
2. Ranking of 26 assets on one scale (filters: all, markets, styles, sectors, havens and bonds; the AI basket stays on every filter).
3. Regions heat table (local currency, euros, dollars), forward P/E against own 10-year average, share above 200-day.
4. Styles: value, dividend, equal weight and world-ex-AI against growth, world, S&P 500 and AI, since Nov 2022; US against Europe table.
5. Sectors and themes heat table; defence against AI; gold against the real yield.
6. Havens and raw materials strip.
7. What each asset pays: cash, 10-year bonds, stock earnings and dividend yields.
8. Sovereign debt: debt to GDP against yield, spreads over the Bund, country table.
9. Toggles (currencies, index concentration, flows) and the 3-to-6-month watch list.
10. Under every chart and analysis table: a reading by Claude and one by Gemini, switchable in the same box. Same rules as the Markets reading: each model writes without seeing the other, every figure is checked against the data file, a reading with a figure that fails is dropped.

## Data plan (all inside the one daily job; no new key needed)
| Block | Source | Status |
|---|---|---|
| Indexes, styles, sectors, themes, havens, commodities, FX, bitcoin | Yahoo, as the pipeline already does (about 50 more symbols in the same download) | New symbols only |
| World ex-AI | Computed from the AI basket weights we already track | One calculation |
| Cash yields, US 10-year, real yield, money-market assets | FRED (connected) | Already in `latest.json` |
| Bund 10-year | Bundesbank (connected) | Ready |
| IT, FR, ES, UK, JP 10-year | ECB Data Portal and OECD via FRED, monthly | Monthly is the free cadence |
| Debt and deficit by country | IMF DataMapper, no key, cached (twice a year) | New |
| Readings and headline | Claude and Gemini in the daily job, validated against the file | Extra paragraphs in the prompts |

## Open decisions
1. **Forward P/E by country:** no free source. Use trailing P/E and label it, or drop the column.
2. **Euro sovereign yields other than the Bund:** monthly only, with free sources.
3. **ETF flows:** no free daily source. Keep money-market assets (FRED) and mark the rest as dated research, or drop it.
4. **Credit ratings:** typed by hand in `analysis.json` when they change.

The Period menu does not apply to this tab while it holds example data. When it goes live, the ranking, regions and themes should follow the Period menu like Markets does.

Informational tool. Not investment advice.
