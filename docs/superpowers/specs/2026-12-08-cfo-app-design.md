# CFO App HTML5 — Design document v2.0

**Date:** 2026-12-08 · **Status:** approved by Pau (2026-12-08), with his three decisions of that day folded in · **Authors:** Claude with Pau · **Supersedes:** v1.0 (approved earlier on 2026-12-08)

**Where v2 comes from.** On 8 December 2026 Pau asked for global coverage, NVIDIA's layers, a daily Claude + Gemini assessment of yesterday and of the last 7 days, links to the news behind it, and everything in English. Claude researched the data sources and debated the approach with Gemini in two rounds. The result is the plan "AI Cycle Monitor: global monitoring plan" (a Claude Doc; summary in the Claude project as `claude/ai-cycle-monitor-plan-v2-summary.md`), which Pau approved the same day. This document folds that plan into the design. Pau then read the proposed v2.0 and settled three points, recorded in section 0.

**Who decided what.** `[Pau]` = stated or approved by Pau. `[Claude]` = Claude's call, open to correction. `[Open]` = pending decision with a working default (section 15).

Facts about sources, prices and licence terms were read on 8 December 2026; Phase 0 re-checks them. Readings of licence terms are not legal advice.

---

## 0. What changed from v1.0

| Area | v1.0 | v2.0 |
|---|---|---|
| Language | Spanish | English everywhere: app, prompts, analysis, identifiers `[Pau]` |
| Regions | US core plus one China/Taiwan block | US, Europe, China/HK, Asia ex-China (Taiwan, Korea, Japan) `[Pau]` |
| Layers | Five metric blocks only | NVIDIA's five layers by four regions on top, ten sub-layers on drill-down; the five metric blocks keep feeding the index `[Pau]` |
| News | Hand-kept event log | Daily news pool from allow-listed feeds, ranked by both models, with links `[Pau: links; Claude: method]` |
| Time lens | Deltas in text | Six windows drive the whole top block: Yesterday, 7D, 30D, QTD, YTD and Since cycle start `[Pau]` |
| AI flow | Two analyses and a synthesis | The same, plus discovery, independent news scoring by item ID and a merge step `[Claude]` |
| Credit series shown | ICE spreads with history | ICE spreads internal only; Fed-produced stress indices on screen `[Claude]` |
| Repositories | One repo, made public in production | Private pipeline repo plus a public output repo that holds only the published JSON `[Claude]` |
| Schedule | Monday to Friday, plus a weekly summary on Saturday | Monday to Saturday; Saturday's edition covers Friday's close and adds the weekly note `[Claude]` |
| Models | `claude-fable-5-2` everywhere; "latest Gemini Pro" | Pinned IDs: Fable 5.2 for every Claude analysis `[Pau]`; Gemini 4 Carbon `[Claude]` |
| Audience | A CFO and a few friends | A public tool, not a company product `[Pau]` |
| JSON | Spanish keys, `datos.json` | English keys, `data.json`, schema 2.0 `[Claude]` |

Unchanged: single HTML file reading one JSON, GitHub Actions at 06:30 UTC, the AI Temperature index with bands, the back-test, the dot-com panel, API keys kept in GitHub Secrets.

**Pau's decisions on reading this document** (8 December 2026) `[Pau]`:

1. Models: Fable 5.2 for every Claude analysis, daily and weekly (Pau, 8 December 2026, after first choosing Opus 5.5 the same day). Estimate about USD 29 a month, above the EUR 15 target of v1.0. D3 is closed.
2. The tool is not a company product, and it will be public. D2 is closed.
3. Pau pays what GitHub costs.
4. After the first mockup (8 December 2026): six time windows; region, layer and company deep dives; more articles behind a "More" button; and four new views: debt spillovers, AI weight in the main index funds, insider trading, and the five largest listed AI companies (section 12.3).

**What follows from a public tool** `[Claude]`, open to correction:

- Everything the tool shows is display to the public. Licences for internal or personal use do not cover that, so D1 (price data) matters more. It stays open until the Phase 0 terms check (7.3, 15).
- GitHub Pages becomes the first choice to serve the JSON, and it serves the app itself at a web address, so the tool can be shared as a link as well as a file (4.1, 12.4).
- Model-written text carries an "AI-generated" label, and the Method view lists the attribution each source asks for (12.4).
- A public site may need a legal notice and a privacy note where Pau lives. That check is his, before phase 4 (14).

**Claude's calls that are new or sharper than in the approved plan.** Pau was shown this list with the proposal and asked for no change:

1. Two repositories: the pipeline stays private, a second public one holds only the published JSON (4.1).
2. Six editions a week. Saturday's covers Friday's close, which lifts the cost estimate from about USD 16 to about USD 19 a month (6, 10.5).
3. ICE credit spreads stay out of the index as well as off screen; the Fed stress indices carry the credit block (7.3, 9).
4. "Yesterday" means the previous calendar day's sessions in every region (6).
5. Baskets are equal-weight, in local currency, at 100 on 30 November 2022 (5.3).
6. Layer 4 (Models) shows dated entries such as funding rounds, not a price basket (5.3).
7. News feeds are English-language only at first; free coverage of mainland China is thin (7.6).
8. The HTML carries an embedded snapshot, so it shows dated data on its first open (12.4).

## 1. Intent and why

Pau wants a tool to **understand the AI market**: where we are in the cycle, whether it is cooling or overheating, and where it could break (data-centre debt, banks, China). It began as something for a CFO and a few friends. On 8 December 2026 Pau decided that it is not a company product and that it will be public. The reader the design is written for does not change: a CFO, who must be able to use it alone, whenever he wants, without asking Pau for anything and without installing or signing in to anything. It has to be **impressive and technically sound**: that reader will spot any weak number. `[Pau]`

The project is personal and assumed to be non-commercial, with no ads and no revenue `[Claude]`. Several licence terms turn on that.

**Purpose decided by Pau:** understanding the market. It is not for treasury decisions or trading.

**New in v2** `[Pau]`: the monitor covers AI in stock markets worldwide, reads it by NVIDIA's layers, opens with a daily block showing what mattered yesterday and over the last 7 days as judged jointly by Claude and Gemini, links to the most relevant news from credible free sources, and stays rich without being overwhelming.

## 2. Goals, non-goals and anti-goals

**Goals**
- A single `.html` file that works by double-click (`file://`) in any modern browser, on desktop and mobile.
- Public: the same file is also served at a web address, so the tool can be shared as a link `[Claude]`.
- An "Update" button that loads the day's analysis. No accounts or keys for the end user.
- A **100 % automatic** daily update, with no action from Pau.
- A composite "AI Temperature" index (0–100) with a confidence band and its history.
- A top block that answers three questions in under a minute: is risk rising, what moved, and why. A window switch drives it: Yesterday, 7D, 30D, QTD, YTD and Since cycle start `[Pau]`.
- A 5 × 4 matrix: NVIDIA's five layers by four regions, with ten sub-layers on drill-down.
- Top developments with links: three for Yesterday, five for Last 7 days.
- Metrics in five blocks (section 8), each with source, frequency and date.
- Daily analysis by Claude and by Gemini separately, plus a synthesis of agreements and disagreements.
- Comparison with the dot-com bubble (1995–2002).

**Non-goals**
- No buy or sell recommendations. No portfolios or trading alerts.
- No intraday or real-time data: daily granularity.
- No users, login or personalisation.
- No article text: headlines and links only.

**Anti-goals (a failure even if it works)**
- Invented, stale or quarterly data presented as today's.
- A sensational tone ("the crash is coming!") that loses a CFO's trust.
- API keys exposed in the HTML or in a repository.
- A day without data leaving the app broken or blank.
- New in v2: a number or a link invented by a model.
- New in v2: publishing data that a source's licence forbids.
- New in v2: a page so dense that the CFO stops reading it.

## 3. Constraints

- An HTML file opened from `file://` cannot call most financial APIs (CORS) or keep secrets. **All computing and all AI happen in the pipeline**; the HTML only reads the JSON.
- `raw.githubusercontent.com` serves with `Access-Control-Allow-Origin: *`, so the HTML can read a public JSON from `file://`. **To verify in Phase 0** in Chrome, Safari and Edge. Plan B: GitHub Pages.
- Data sources are free, or carry a minimal, justified cost. `[Pau]`
- AI API cost: v1.0 set a target under EUR 15 a month. On 8 December Pau chose Fable 5.2 for every Claude analysis, estimated at about USD 29 a month `[Pau]` (section 10.5). The estimate rests on guessed token counts; phase 2 measures them.
- The pipeline repo is private, so its runs draw on the account's included GitHub Actions usage for private repositories: USD 12 a month on GitHub Free and USD 18 on GitHub Pro, at USD 0.006 a minute on a standard Linux runner (GitHub billing documentation, read 8 December 2026). That is 2,000 minutes on the Free plan; 26 runs of ten minutes would use 260. Phase 0 measures the real run time. Pau covers what GitHub costs beyond that `[Pau]`.
- **Licences.** No source found on 8 December 2026 offers daily prices for a global universe that is free, reliable and licensed for publication at once. The publishing rule in section 7.3 follows from this. The tool is public, so the terms that count are those for display to the public.
- **Search grounding is not guaranteed.** In the 8 December test, none of three long Gemini answers on the alias `gemini-pro-latest` carried grounding metadata, and one said its search had returned nothing. The pipeline checks for it on every call that relies on search.
- English for everything a reader or builder sees. `[Pau]`

## 4. Approaches considered

### 4.1 Delivery (decided in v1.0)

| Approach | Pros | Cons | Decision |
|---|---|---|---|
| A. Scheduled task on Pau's Mac (Claude Code on his subscription) | No API cost | Depends on the Mac being on; fragile | Rejected as the final solution |
| B. GitHub Actions + a public JSON + an HTML that reads it | 100 % automatic, reliable, free apart from the APIs, no secrets on the client | What is published is public | **Chosen by Pau** |
| C. Private repo + a Cloudflare Worker in between | Everything private | More parts to build and maintain | Rejected in v1.0; not reopened, since Pau chose a public tool |
| D. A GitHub token inside the HTML to read a private repo | — | Leaks the token to anyone who gets the file | Rejected (insecure) |

**v2 refinement** `[Claude]`: approach B is kept, but the pipeline and the published JSON live in two repositories. `pauquevedo/cfo-app-html5` stays **private** and holds code, raw downloads and history. A second, public repository receives only `data.json` and the published history. Reason: raw vendor prices and ICE data must never be public (section 7.3), and v1.0 would have exposed `data/raw/` when the repo went public.

**Serving a public tool** `[Claude]`: GitHub Pages is the first choice and `raw.githubusercontent.com` the fallback. GitHub has applied rate limits to downloads from `raw.githubusercontent.com` without sign-in since May 2025 (GitHub changelog, 8 May 2025). Pages is meant for public sites: it has a soft limit of 100 GB of traffic a month and may not be used to run a business (GitHub Pages limits, read 8 December 2026). Pages also serves the app itself at a web address. Phase 0 tests both hosts.

**Variant to weigh at phase 4** `[Open D6]`: on the paid GitHub Pro plan, Pages can publish straight from the private repo. That removes the second repo and its deploy credential.

### 4.2 Where the news comes from (new)

| Approach | Pros | Cons | Decision |
|---|---|---|---|
| A. Hand-kept event log (v1.0) | Simple; no link risk | Needs a person; no daily view | Superseded |
| B. The models search the web freely; a script validates quotes afterwards | Wide discovery | Fragile against paywalls and bot blocks; invented or dead links are possible | Rejected |
| C. A deterministic news pool from allow-listed feeds; both models rank items by ID; search only proposes "missed stories" that must pass checks | A link cannot be invented; both models judge the same evidence; auditable | Coverage is limited to the allow-list; feeds need upkeep | **Chosen** `[Claude]`; Gemini accepted it in the debate; approved with the plan |

### 4.3 How the AI step runs

| Approach | Pros | Cons | Decision |
|---|---|---|---|
| A. API keys in the pipeline, fixed versioned prompts | Same procedure every day; strict validation | A monthly bill | **Chosen** (as in v1.0) |
| B. Claude Code GitHub Action with a subscription token | No extra cost; can search and read sources | Anthropic sizes plan limits for ordinary individual use and points developers of products and services to API keys; less uniform output | Not chosen |
| C. Claude cloud scheduled task | Fastest to start; can reuse the Gemini skill | Least uniform output; depends on plan limits | Not chosen for the daily run |

### 4.4 Regional prices `[Open D5]`

Local tickers (SK Hynix in Seoul, Tokyo Electron in Tokyo) give the cleanest regional read but need a source for every exchange. US-listed proxies (ADRs and country or sector ETFs) need one US source, one currency and one calendar, but miss names without a liquid US listing. Phase 0 shows which sources hold up; the decision follows.

## 5. Framework: layers and regions (new)

### 5.1 The matrix

The monitor reads the AI trade as a 5 × 4 matrix. Rows are the five layers Jensen Huang set out at Davos in January 2026 and in the NVIDIA post "AI Is a 5-Layer Cake" (10 March 2026, https://blogs.nvidia.com/blog/ai-5-layer-cake). Columns are four regions. The project's ten sub-layers sit inside the five layers.

| NVIDIA layer | Sub-layers (IDs) |
|---|---|
| 1 Energy | `raw_materials` (copper, rare earths, gallium, germanium, lithium, uranium, gas, electricity); `power_cooling` |
| 2 Chips | `equipment`; `foundry`; `design_memory` |
| 3 Infrastructure | `network_servers` (networking, optics, servers); `datacenters_neoclouds`; `hyperscalers` |
| 4 Models | `model_labs` |
| 5 Applications | `applications` |

Regions: `us`, `europe`, `china_hk`, `asia_ex_china` (Taiwan, Korea, Japan).

Debt and financing is a lens across layers 1 to 3, not a sixth layer. It has its own view (section 12) and its own block of metrics (section 8).

### 5.2 Candidate baskets

Names are candidates. Phase 0 confirms tickers, listing status, liquidity and data availability.

| Layer | United States | Europe | China / HK | Asia ex-China |
|---|---|---|---|---|
| 1 Energy | Constellation, Vistra, GE Vernova, Vertiv, Eaton; Freeport-McMoRan, MP Materials | Siemens Energy, Schneider Electric, ABB, Legrand, Prysmian | Thin | Delta Electronics; HD Hyundai Electric, LS Electric, Doosan Enerbility; Hitachi |
| 2 Chips | Applied Materials, Lam Research, KLA; Intel; NVIDIA, AMD, Broadcom, Marvell, Micron | ASML, ASM International, BE Semiconductor; Infineon, STMicroelectronics; Arm | NAURA, AMEC; SMIC, Hua Hong; Cambricon, Hygon | Tokyo Electron, Advantest, Disco, Lasertec; TSMC, MediaTek; SK Hynix, Samsung |
| 3 Infrastructure | Arista, Cisco, Coherent, Supermicro, Dell; Equinix, Digital Realty, CoreWeave, Oracle; Microsoft, Amazon, Alphabet, Meta | Nokia; Nebius, OVHcloud; no hyperscaler | Innolight, Eoptolink, Foxconn Industrial Internet, Inspur, Lenovo; GDS, Kingsoft Cloud; Alibaba, Tencent, Baidu | Hon Hai, Quanta, Wiwynn, Wistron; Fujikura; SoftBank, Naver |
| 4 Models | Labs such as OpenAI and Anthropic, tracked as dated entries (funding, revenue, cash burn) | Mistral, as dated entries | Labs as dated entries (Alibaba, Tencent and Baidu sit in layer 3) | Thin |
| 5 Applications | Palantir, ServiceNow, Salesforce, Adobe | SAP | Thin | Thin |

### 5.3 Basket rules `[Claude]`

- Each cell and each sub-layer is an **equal-weight basket** of its constituents.
- A basket's daily return is the mean of its constituents' daily returns, each in its listing currency, on adjusted prices where the source provides them. The basket is therefore rebalanced daily and needs no currency conversion. A constituent with no session on a date is left out of that day's mean. The basket's level is the cumulative product of those returns, **rebased to 100 on 2022-11-30** (the launch of ChatGPT, the same start the dot-com panel uses). Method states that these are local-currency moves, not the return of a USD or EUR investor.
- A name joins a basket on its first trading day and leaves on its last. Several candidates listed after the base date, Arm, GE Vernova and CoreWeave among them.
- A name belongs to one sub-layer only, by primary exposure. Membership lives in a versioned file, `config/baskets.yaml`, reviewed quarterly.
- A cell with fewer than three constituents is flagged `thin`. The app shows it in a muted style and never ranks it as best or worst.
- Layer 4 (Models) is thin by design, because most labs are not listed. Its cells show dated entries (funding rounds, reported revenue, cash burn) instead of a price change, unless Phase 0 confirms at least three listed pure plays in a region.
- The "global AI basket" of v1.0 (SMH, SOXX, AIQ, BOTZ, NVDA, AVGO, AMD, TSM, MSFT, GOOGL, AMZN, META, ORCL, CRWV, PLTR) is kept as the headline series for the index and the dot-com panel.

### 5.4 What each cell carries

Change over the last session, change over the last five sessions, distance from the 200-day average, breadth (share of constituents above their 200-day average), and drawdown from the 52-week high. A rotation strip shows the best and the worst sub-layer over the chosen window.

## 6. Architecture

```
┌──────── GitHub Actions in the private repo (cron 06:30 UTC, Mon–Sat; Saturday weekly note) ────────┐
│ 1. ingest/   Prices, macro, official indicators            →  data/raw/YYYY-MM-DD/   (private)     │
│ 2. news/     Allow-listed feeds + GDELT, de-duplicated     →  data/news/pool.json    (private)     │
│ 3. metrics/  Metrics, percentiles, matrix, index and bands →  data/metrics.json      (private)     │
│ 4. ai/       Discovery → independent scoring (Claude, Gemini) → merge → 7-day list                 │
│              → analyst (Claude) and counterpart (Gemini) → synthesis (Claude)                      │
│                                                            →  data/analysis.json     (private)     │
│ 5. publish/  Validate schema and content, strip what is not publishable, assemble                  │
│              and push to the public output repo            →  data.json + history/YYYY-MM-DD.json  │
└────────────────────────────────────────────────────────────────────────────────────────────────────┘
                                   │  HTTPS (raw.githubusercontent.com or GitHub Pages)
                                   ▼
                      CFO-App.html (single file, offline-first)
                      · "Update" button → fetch data.json
                      · keeps the last valid JSON in localStorage
                      · top block, matrix, views, debate, methodology
```

- **Schedule** `[Claude]`: one edition every morning from Monday to Saturday. Tuesday to Saturday each cover the previous day's sessions. Saturday's edition therefore carries Friday's close, and the weekly note is written after it, on a complete week. Monday's edition has no new session (prices stay at Friday's, already shown on Saturday) and adds the weekend's news. v1.0 ran Monday to Friday and left open what Saturday ingested.
- **"Yesterday"** `[Claude]`: every region shows its session dated the previous calendar day (D-1), read in the order Asia → Europe → US, so the three describe the same trading date. By 06:30 UTC part of Asia has already traded day D (Taipei has closed and Hong Kong is still open, for example); those prices wait for the next run. A region with no session on D-1 (a weekend or a holiday) keeps its last session and shows its date.
- **"Last 7 days"** `[Claude]`: the last five sessions for prices; seven calendar days up to the run for news.
- **30D, QTD, YTD** `[Claude]`: the last 21 sessions; from the first session of the quarter; from the first session of the year. News for these windows is the ranked list of that period, built from the stored daily rankings.
- **Since cycle start** `[Open D7]`: Claude proposes 30 November 2022 (the launch of ChatGPT, the base date of the baskets and of the dot-com panel). Pau suggested 1 January 2025. The mockup lets the reader switch between the two.
- **News windows** `[Claude]`: Yesterday holds the items published since the previous run. The switch in the app prints the dates each window covers.
- **Pipeline language:** Python 3.12 (pandas, numpy, requests, jsonschema, the `anthropic` and `google-genai` SDKs). `[Claude]`
- **HTML:** one file with inline CSS and JS. One chart library (Apache ECharts or TradingView lightweight-charts) is **inlined** so the file works without a CDN. `[Claude]`
- **Price sources sit behind one interface** so a source can be swapped without touching the rest. `[Claude]`
- **Secrets:** `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `FRED_API_KEY`, a deploy credential for the output repo, and a price-vendor key if D1 chooses one. All in GitHub Secrets.
- **Failures:** if a step fails, the workflow does not overwrite `data.json`, opens an issue (which reaches Pau by email), and the HTML keeps showing the last valid data with a "Data as of DD/MM" notice.
- **Data without AI:** if the AI APIs fail but the data is fine, metrics are published with the analysis marked "not available today". The matrix, sparklines and outliers still show; the top-developments list is hidden for that day.
- **Partial states** (new): `news_unavailable` (the pool could not be built) and `gemini_ungrounded` (discovery skipped) are published as flags, not as failures. If one model fails in the news steps, the other's scores rank the list and the items are marked as ranked by one model (`single_model_ranking`).
- **Published files:** the app reads only `data.json`. The dated files under `history/` are an archive; browsing past days in the app is out of scope. Until phase 4 the publish step writes to a folder in the private repo, because nothing is public yet.

## 7. Data sources

### 7.1 Grades

**A** = primary or official source with stable access and an open licence. **B** = stable but restricted by licence, lag or format. **Curated** = read by hand each quarter from a cited report, stored with source and date.

### 7.2 Sources by data family

| Data family | Source | Access | Limits and lag | What can be published | Grade |
|---|---|---|---|---|---|
| Fundamentals of US and foreign filers (capex, cash flow, debt) | SEC EDGAR APIs, `data.sec.gov` | JSON, no key | 10 requests a second; real time; forms 10-K, 10-Q, 8-K, 20-F, 40-F, 6-K | Public filings | A |
| Fundamentals of other non-US companies | Company investor pages, exchange filings | By hand | Quarterly | Figures with source and date | Curated |
| US rates, VIX, financial-conditions indices | FRED API | JSON, free key | Daily or weekly | Depends on the owner of each series | A |
| US credit spreads (ICE BofA OAS: `BAMLH0A0HYM2`, `BAMLC0A0CM`) | FRED | JSON, free key | Daily; 3 years of history only since April 2026 | Nothing without ICE's written permission: internal signals only | B |
| Credit stress that can be shown | Chicago Fed NFCI credit sub-index (`NFCICREDIT`, weekly, from 1971); New York Fed CMDI (weekly values, from 2005) | FRED; file download | Weekly | Fed-produced; reuse terms to confirm in Phase 0 | A |
| Euro-area rates, yield curve, bank and securities statistics | ECB Data Portal API (`data-api.ecb.europa.eu`) | SDMX REST | Daily to monthly | Reuse terms to confirm in Phase 0 | A |
| TSMC monthly revenue | TSMC investor page; Form 6-K on EDGAR; TWSE open dataset 18420 | Web page; JSON | Monthly, around the 10th | Open Government Data License (TWSE); public filing (EDGAR) | A |
| Taiwan daily prices and indices | TWSE OpenAPI (`openapi.twse.com.tw`) | JSON | Daily, free | Open Government Data License 1.0 | A |
| Global chip sales | SIA monthly release of WSTS data | Web page | Monthly, about five weeks late; three-month average | Headline figures with source | B |
| Korean chip exports | Korea Customs Service releases for days 1–10 and 1–20, and the monthly figure | Web page (via Yonhap, The Korea Times) | Three releases a month | Headline figures with source | B |
| Memory prices (DRAM, NAND, HBM direction) | TrendForce press centre, with RSS | RSS | Quarterly direction is free; price sheets are paid | Headline and link | B |
| GPU rental prices | Silicon Data SDH100RT public page; getdeploying.com weekly dataset | Web page; file | The public page lags; the free dataset is weekly | Terms to check in Phase 0 | B |
| Margin debt | FINRA margin statistics | Web page, no feed | Monthly, in the third week of the next month | Figures with source | B |
| ETF flows | ICI weekly estimated ETF net issuance | Web page and spreadsheet | Weekly, aggregate only | Figures with source | B |
| US corporate-bond market activity | FINRA fixed income data | Web; API with a free account | Daily aggregates | Free for non-commercial use, with attribution | B |
| US grid interconnection queue | Berkeley Lab "Queued Up" | Excel file | Annual; generation requests only, no data-centre load | CC BY 4.0 | B |
| News discovery | GDELT DOC 2.0 API | JSON, no key | One request every 5 seconds; 250 results a query | Headlines and links | B |
| Daily prices, global | See 7.4 | | | Derived values only | — |

Candidates added by Gemini, to probe in Phase 0: the ENTSO-E Transparency Platform API (European power prices and load), the Hong Kong Monetary Authority API (HIBOR and offshore-yuan liquidity) and the Eurostat API.

Exchange rates are needed in two places only: USD/CNY in block 5 and USD/TWD for the TSMC differential. Phase 0 confirms the source; candidates are the Fed's H.10 rates on FRED and the price source itself.

### 7.3 Publishing rule `[Claude]`

1. **Raw vendor data never leaves the private repo.** That covers prices from any commercial or unofficial source and the ICE spread series.
2. **The published JSON carries derived values only** for such data: baskets rebased to 100, percentage changes, percentiles, z-scores, and the composite index.
3. **Every metric has a `publishable` flag.** A metric with `publishable: false` (today, the ICE spreads) stays out of the index. It is an internal cross-check: it can raise an alert to Pau, and it reaches the models as a direction only. Its value and series are stripped before publishing, and no published text may print them.
4. **News is stored and published as ID, headline, source, URL, date and tags.** No article text is stored. The one-line reading of why an item matters is written fresh by the models.
5. The tool is public `[Pau]`, so everything published is display to the public. Internal-use and personal-use licences do not cover that, and derived values built on unofficial or personal-plan sources are a grey area. D1 settles it before phase 4.

### 7.4 Daily prices: what was found

| Source | Coverage | Cost | Licence | In an unattended run | Verdict |
|---|---|---|---|---|---|
| Yahoo Finance through `yfinance` | Global, local tickers | Free | Unofficial; no right to republish | Rate-limit errors are common | Prototype only |
| Stooq | Global | Free | Unofficial | API key behind a CAPTCHA since about March 2026; daily quota | Fallback at best |
| Alpha Vantage, free plan | Global | Free | Personal | 25 requests a day | Too small |
| Twelve Data, free plan | US only | Free | Evaluation, internal non-display | 800 credits a day | US only |
| Tiingo | US and Chinese stocks, ETFs and funds | Starter free (50 requests an hour, 1,000 a day); Power USD 30 a month; Business USD 50 a month | Starter and Power for individuals; Business for internal commercial use; no display or sharing outside; display rights USD 250 a month (startup rate) | Stable API with key | Cheapest licensed route for a US-listed universe; public display needs its display licence |
| EODHD | 60+ exchanges, local tickers | Personal USD 19.99 a month; commercial internal use USD 499 a month | Personal plans exclude business use and any display of the data to others | Stable API with key | Not usable on a personal plan |
| J-Quants (Japan Exchange) | Japan | Free plan runs 12 weeks late; Light plan JPY 1,650 a month | Individuals only; no corporate use, no redistribution | Stable API | Not usable |
| Korean public APIs (data.go.kr, KRX Open API) | Korea | Free | Redistribution to third parties is forbidden; the KRX key needs approval | Stable API | Compute only, never publish |
| Financial Modeling Prep | US on entry plans | Free 250 calls a day; Starter USD 29 a month | Personal; display and redistribution only on the enterprise plan | Stable API | Not publishable |

**Working default** `[Open D1]`: phases 0 to 2 run on free sources (Yahoo first, Stooq as a second source, official open data wherever it exists), publish nothing, and measure reliability. The route for a public tool is chosen before phase 4. Phase 0 reads each source's terms for exactly this case: public display by a personal, non-commercial project.

### 7.5 No free, reliable feed: handled as curated entries

| Item | Substitute |
|---|---|
| Single-name CDS (Oracle, CoreWeave) | Dated entries from cited press and reports; a daily proxy from bond funds and FINRA aggregates |
| Forward P/E history | Curated quarterly |
| HBM contract prices, AI-server lead times, CoWoS utilisation | TrendForce releases and company calls, as dated entries |
| Semiconductor-equipment book-to-bill | None: SEMI ended it after December 2016 and stopped its free monthly billings release in February 2022 |
| Data-centre load in grid queues | No public series; dated entries from utility filings |
| Fund-level ETF flows | ICI weekly aggregates only |

### 7.6 News pool: initial allow-list `[Claude]`

Candidates; Phase 0 probes each feed and its terms.

| Group | Feeds |
|---|---|
| Official and primary | SEC EDGAR 8-K feeds for the tracked companies; company newsrooms and investor pages (TSMC monthly revenue among them); Fed, ECB and BIS releases; Hong Kong exchange filings |
| Industry | TrendForce press centre; SIA releases |
| Free news | CNBC, The Register, Data Center Dynamics, Focus Taiwan (CNA), Yonhap, The Korea Times |
| Discovery | GDELT DOC 2.0, queries limited to the allow-listed domains |

Metered or paid outlets (Reuters, Bloomberg, Financial Times, Wall Street Journal, Nikkei Asia, South China Morning Post, Caixin, DigiTimes) are linked only when they are the original source of a story. Reuters has run a metered paywall at USD 1 a week since October 2024. Free English coverage of mainland China is thin; the app says so.

Two limits `[Claude]`: the first version of the pool takes English-language feeds only, so every headline can be shown as published; non-English official sources are a later extension. Items get first-pass layer and region tags from a keyword map derived from `config/baskets.yaml` (company names, tickers and a short list of terms per layer); the models set the final tags when they score. To bound cost, the pool handed to the models is capped at 150 new items a run: tagged items first, and the newest first within each group.

### 7.7 Curated entries: how they are kept `[Claude]`

Curated figures live in the private repo as versioned files (`curated/*.yaml`), each with value, date, source and source URL. A reminder issue opens each quarter after the hyperscalers report. Claude drafts the update in a session and Pau approves it. Between updates the app shows each entry's date, and an older entry widens the confidence band (section 9). The daily run itself never waits for a person.

## 8. Metrics (five blocks)

Each metric carries in the JSON: `value`, `as_of`, `frequency`, `source`, `percentile_10y` (percentile against its 10-year history, or the longest available), `signal` (cold, neutral or hot) and `publishable`.

### Block 1 — Price and momentum (daily)
- The matrix baskets of section 5 and the global AI basket.
- Relative performance of the global basket against the S&P 500 (SPY) and its equal-weight version (RSP).
- Distance from the 200-day average (in %) and its z-score.
- **Breadth:** share of the basket above its 200-day average.
- **Concentration:** weight of the top 10 in the S&P 500 (approximated with SPY against RSP, or from issuer holdings files). Weekly.
- Drawdown from the 52-week high.

### Block 2 — Valuation and fundamentals (daily or quarterly)
- Forward P/E of SMH and NVDA against their history. Without a reliable free source, a **curated quarterly** figure.
- **Capex against operating cash flow** for Microsoft, Alphabet, Amazon, Meta and Oracle, from SEC EDGAR XBRL (the exact tags are confirmed per company in phase 1). Quarterly.
- **Capex against AI revenue:** aggregate hyperscaler capex against revenue attributable to AI. **Curated quarterly** from results.
- Price-to-sales ratio of the global basket.

### Block 3 — Credit and data-centre financing (daily, weekly or quarterly)
- **Shown:** Chicago Fed NFCI credit sub-index, New York Fed CMDI, and the 10-year Treasury yield (`DGS10`).
- **Internal only** (`publishable: false`): ICE high-yield and investment-grade spreads from FRED, as a daily cross-check on the weekly Fed indices. They are not in the index and not on screen (section 7.3).
- **Private credit:** BIZD (an ETF of business development companies) and ARCC; their discount or premium to net asset value is a proxy for stress in private credit.
- **Bonds of AI issuers:** the spread of Oracle and CoreWeave bonds over Treasuries if FINRA data supports it. Otherwise a proxy from the shares and a high-yield bond ETF (HYG), with their correlation.
- **Bank exposure (curated quarterly, cited):** financing of data centres and AI at US, European and Japanese banks, from quarterly reports, Fed and ECB publications and the financial press. It includes a "who holds the debt" chart: banks, private credit, the bond market, and off-balance-sheet vehicles (SPVs such as the Meta–Blue Owl one).
- **Banks:** a European bank index (SX7E or an equivalent ETF) and KBE/KRE in the US, with their 60-day rolling correlation to the global AI basket. A rising correlation means more contagion risk.
- **Financing log** (new, curated): dated entries for bond issues, private-credit deals, off-balance-sheet vehicles and circular financing (suppliers that invest in their own customers), each with a source link.
- **GPU depreciation against useful life** (curated quarterly, cited).

### Block 4 — Stress and sentiment (daily to monthly)
- VIX (`VIXCLS`), 30-day realised volatility of NVDA and SMH, and the gap between them.
- Margin debt (FINRA, monthly) and ETF flows (ICI, weekly).
- Put/call ratio if a free source exists; otherwise dropped.
- Skew of the basket (optional, phase 2 or later).

### Block 5 — Geopolitics and regions (daily to monthly)
- KWEB, FXI, TSM against SMH, and the TSMC differential: the gap between its US-listed shares and its Taipei listing.
- USD/CNY.
- **Regional lead indicators** (new): TSMC monthly revenue, Korean chip exports, SIA global chip sales, TrendForce memory-price direction, and the GPU rental index.
- **Event log:** export controls, tariffs, Taiwan tensions. It is now fed by tagged items from the news pool and annotated on the charts.

### Special panel — the dot-com analogy
- Nasdaq 100 from 1995 to 2002, aligned (day 0 = the start of the rally) against the global AI basket since November 2022. With a clear notice: "an analogy is not a forecast".

## 9. The AI Temperature index and its confidence bands

**Construction**
1. Each metric becomes a **percentile against its own history**, oriented so that 100 means "hotter or riskier".
2. Block score = the mean of its metrics.
3. **Index = the weighted mean of the blocks.** Starting weights: Price 25 %, Valuation 20 %, Credit 25 %, Stress 15 %, Geopolitics 15 %.
4. Zones: 0–30 cold · 30–60 normal · 60–80 hot · 80–100 extreme.

**Confidence band of the index (P10–P90)**
- A Monte Carlo of 1,000 runs perturbs the weights (Dirichlet centred on the base weights) and bootstraps the historical window used for the percentiles. Result: a central index and a band.
- Curated or old metrics get more uncertainty: the older the figure, the wider the band.

**Bands on price series**
- Bands of ±1σ and ±2σ around the 200-day average, with 60-day rolling volatility.
- **Scenario cone at 30, 60 and 90 days:** percentiles P5, P25, P50, P75 and P95 from a bootstrap of historical returns (20-day blocks) of the global basket. Presented as a "plausible range", not a forecast.

**Back-test:** the index is recomputed backwards as far as the data allow, and the app shows how it would have behaved in 2000, 2008, 2020 and 2022. *This is the credibility test for the CFO.* It needs long history: the NFCI credit sub-index reaches back to 1971, the ICE spreads on FRED only three years. The back-test therefore uses the long series; Phase 0 lists which metrics can be back-tested and from when.

**Inputs of the index** `[Claude]`: a series enters the index only if it has enough history for a fair percentile and may be published at least as a derived value. The ICE spreads on FRED fail both tests (three years of history; no reproduction without permission), so the credit block rests on the Fed stress indices and the price-based credit proxies, in the live index and in the back-test alike. Index inputs that come from vendor prices are published as derived values only, under the rule of section 7.3 and decision D1.

## 10. AI analysis: the daily two-model protocol

### 10.1 Daily flow

1. **Discovery.** Each model proposes up to three missed stories by search (Claude with the web search tool, Gemini with Google Search grounding). A story enters the pool only after its redirect is resolved, its domain is on the allow-list, the page answers, and the title matches. A Gemini answer counts only when it carries grounding metadata; otherwise one retry, then the step is skipped and flagged.
2. **Independent news scoring** (`prompts/05`, new). Each model receives the run's new items (ID, headline, source, date, first-pass tags) and the market tape (matrix moves, outliers, scheduled releases). It scores items by ID: importance 1–5, layer, region, direction of risk, the metric it relates to, and one line of reasoning. Gemini does not see Claude's scores, and no search runs in this step.
3. **Merge** (script). Scores are averaged and duplicates grouped. The top three form the Yesterday list. Where the two scores differ by two points or more on an item that either model scored 4 or 5, each model sees the other's one-line reasoning and may revise once.
4. **Seven-day list** (script, then Claude). Each past item keeps its merged score multiplied by 0.85 per day of age; today's winners join; duplicates merge. In the synthesis step Claude may keep, merge, promote or demote an item by one rank, with a one-line reason. The top five are shown. `[Claude: the 0.85 factor is a starting value]`
5. **Metric analysis.** Claude as lead analyst (`prompts/01`) and Gemini as independent counterpart (`prompts/02`) each receive `metrics.json`, the changes against yesterday and a week ago, and the merged top developments. Gemini **does not see Claude's analysis**. Each returns structured JSON: thesis, reading by block, scenario probabilities, signals to watch, confidence.
6. **Synthesis** (`prompts/03`, Claude). Agreements, disagreements with each side's argument, a joint verdict, the "data point of the day", a headline of at most 14 words, and one line of "why it matters" for each top development.
7. **Validation** (script, section 10.3).
8. **Weekly note** (Saturdays, `prompts/04`): after Saturday's edition, Claude writes a longer analysis of the week with extended reasoning, from that week's editions.

### 10.2 Standard scenarios (the same every day, so they can be compared)
- **Expansion continues:** the index rises and credit is stable.
- **Orderly correction:** the basket falls 15–25 % without credit stress.
- **Deleveraging:** a fall of more than 30 % with wider spreads or stress in private credit.
- **Geopolitical shock:** a Taiwan or China event dominates.

### 10.3 Rules and checks
- The models may cite **only numbers present in their input**. The validator checks every cited figure against `metrics.json` (with rounding tolerance). On a miss: one retry; on a second miss the analysis is marked.
- The models refer to news **only by pool ID**. The script attaches headline and URL. A model never writes a URL.
- A metric with `publishable: false` reaches the models flagged as internal. They may describe its direction but not print its value; the validator enforces this.
- A Gemini search answer counts as grounded only when its grounding metadata holds at least one search query and one source. Claude's web search is capped at three searches a run.
- Each model's scenario probabilities add up to 100.
- Low temperature, and JSON output validated against a schema.
- Every prompt receives the run date and the date of the sessions it covers.
- Every call has an output cap, because reasoning tokens bill as output.
- Prompts are versioned and their `prompt_version` is written into the JSON.

### 10.4 Prompts
The four v1.0 prompts are translated into English and renamed in phase 2: `01-analyst-claude`, `02-counterpart-gemini`, `03-synthesis`, `04-weekly-note`. Two are new: `05-news-scoring` (shared by both models) and `06-discovery`.

### 10.5 Models and cost

Model IDs are pinned in configuration; no "latest" aliases. On 8 December 2026 the alias `gemini-pro-latest` resolved to `gemini-3.1-pro-preview` while `gemini-4-carbon` was available on the same key. Pau chose Fable 5.2 for every Claude analysis on 8 December 2026 `[Pau]`; Gemini 4 Carbon is Claude's call.

| Setting | Chosen |
|---|---|
| `CLAUDE_MODEL_DAILY` | `claude-fable-5-2` |
| `CLAUDE_MODEL_WEEKLY` | `claude-fable-5-2` |
| `GEMINI_MODEL` | `gemini-4-carbon` (`gemini-4-neon` as the cheaper option) |

Estimated monthly cost at list prices read on 8 December 2026:

| Item | Assumption | Per month |
|---|---|---|
| Claude daily, Fable 5.2 at USD 8 in / USD 40 out per million tokens | 26 runs of about 40,000 input and 12,000 output tokens | USD 20.8 |
| Claude weekly note, Fable 5.2 at USD 8 / USD 40 | 4 notes of about 40,000 and 8,000 tokens | USD 2.6 |
| Claude web search at USD 10 per 1,000 searches | up to 3 searches a run | USD 0.8 |
| Gemini 4 Carbon at USD 4 / USD 20 | 26 runs of about 22,000 and 5,000 tokens | USD 4.9 |
| Gemini search grounding | inside the 5,000 free requests a month on the paid tier | USD 0 |
| **Total** | | **about USD 29** |
| Quarterly earnings register, Fable 5.2 | about 70 calls a quarter | about USD 14 |

With Opus 5.5 daily the total would be about USD 19; with Sonnet 5.5 daily, about USD 13. The new views of section 12.3 add little: their numbers come from scripts, and the models only read them. The plan of 8 December gave about USD 16 because it counted 22 weekday runs; Saturday's edition brings the count to 26. The token counts are guesses, and search results returned to Claude also bill as input tokens. Phase 2 measures real use and reports it to Pau.

## 11. Data contract (`data.json`, summary)

Schema 2.0, English keys. The values below are **illustrative placeholders**, not data.

```json
{
  "schema_version": "2.0",
  "generated": "2026-12-09T06:52:00Z",
  "sessions": { "us": "2026-12-08", "europe": "2026-12-08", "china_hk": "2026-12-08", "asia_ex_china": "2026-12-08" },
  "news_since": "2026-12-08T06:30:00Z",
  "status": "ok | partial | ai_unavailable",
  "flags": ["news_unavailable", "gemini_ungrounded", "single_model_ranking"],
  "index": { "value": 72.4, "p10": 66.1, "p90": 78.0, "zone": "hot",
             "delta_1d": 1.2, "delta_7d": -3.4, "blocks": { "price": 81, "...": 0 },
             "history": [["2026-12-08", 71.2, 65.0, 77.1]] },
  "matrix": { "layers": ["energy", "chips", "infrastructure", "models", "applications"],
              "regions": ["us", "europe", "china_hk", "asia_ex_china"],
              "cells": [ { "layer": "chips", "region": "us", "thin": false, "n": 9,
                           "chg_1d": -1.8, "chg_7d": 2.4, "dist_200d": 14.2, "breadth": 78, "drawdown": -6.0,
                           "sublayers": [ { "id": "equipment", "chg_1d": -2.1, "chg_7d": 1.0 } ] } ],
              "rotation": { "yesterday": { "best": "design_memory", "worst": "applications" }, "last_7d": {} } },
  "top": {
    "yesterday": [ { "id": "n-20261208-014", "headline": "…", "why": "…",
                     "layer": "chips", "region": "asia_ex_china", "risk": "up | down | neutral",
                     "score": { "claude": 4, "gemini": 5 }, "agreed": true,
                     "links": [ { "source": "…", "url": "https://…", "date": "2026-12-08" } ] } ],
    "last_7d": [ { "...": "same shape, plus first_seen and reason" } ] },
  "sparklines": { "credit_stress": [], "semis_vs_spx": [], "vix": [] },
  "outliers": { "yesterday": [ { "name": "…", "layer": "chips", "region": "us", "chg": -6.1, "sigma": -2.4 } ], "last_7d": [] },
  "risk_flags": [ { "metric_id": "…", "threshold": "…", "since": "2026-12-08" } ],
  "metrics": [ { "id": "nfci_credit", "block": "credit", "name": "Chicago Fed NFCI credit sub-index",
                 "value": 0.0, "unit": "index", "as_of": "2026-12-04", "frequency": "weekly",
                 "source": "FRED NFCICREDIT", "percentile_10y": 18, "signal": "cold",
                 "publishable": true, "series": [["2026-01-02", 0.0]] } ],
  "cones": { "global_basket": { "d30": [-14.2, -5.1, 1.0, 6.8, 15.3], "...": 0 } },
  "analysis": { "claude": {}, "gemini": {}, "synthesis": {}, "weekly_note": {}, "prompt_version": "2.0",
                "models": { "claude": "claude-fable-5-2", "gemini": "gemini-4-carbon" } },
  "events": [ { "date": "2026-11-20", "type": "china", "text": "…", "news_id": "…" } ],
  "financing_log": [ { "date": "…", "issuer": "…", "type": "bond | private_credit | spv | circular", "amount": "…", "source_url": "https://…" } ],
  "curated": [ { "id": "…", "layer": "models", "region": "us", "value": "…", "as_of": "…", "source": "…", "source_url": "https://…" } ],
  "dotcom": { "nasdaq_1995": [], "basket_2022": [] },
  "methodology_version": "2.0"
}
```

The builder defines the full JSON schema (`schema/data.schema.json`) in phase 1. The HTML must tolerate missing fields. Metrics with `publishable: false` never appear in the published file. A Models cell has no price fields; the app fills it from the `curated` entries that carry its layer and region.

## 12. The HTML5 app (the CFO's experience)

### 12.1 Top block

It answers three questions in under a minute: is risk rising, what moved, and why.

```
┌────────────────────────────────────────────────────────────────────────────┐
│ AI Temperature  72  (66–78)  hot  ▲ +1.2       [ Yesterday | Last 7 days ] │
│ Headline of the day, one sentence          Data as of 8 Dec 2026  [Update] │
├────────────────────────────────────────────────────────────────────────────┤
│ TOP DEVELOPMENTS                                                           │
│ 1  Headline · Chips · Asia ex-China · both models                          │
│    Why it matters, in one line.                     Source A ↗  Source B ↗ │
│ 2  …                                                                       │
│ 3  …                                                                       │
├─────────────────────────────────────────┬──────────────────────────────────┤
│ LAYER × REGION      US   EU   CN   AS   │ Credit stress        ∿∿∿∿∿∿      │
│ Energy              ▪    ▪    ░    ▪    │ Semis vs S&P 500     ∿∿∿∿∿∿      │
│ Chips               ▪    ▪    ▪    ▪    │ VIX                  ∿∿∿∿∿∿      │
│ Infrastructure      ▪    ▪    ▪    ▪    ├──────────────────────────────────┤
│ Models              ◦    ◦    ◦    ░    │ Outliers: NAME −6.1%, NAME +5.4% │
│ Applications        ▪    ░    ░    ░    │ Flags: none                      │
└─────────────────────────────────────────┴──────────────────────────────────┘
  ▪ = basket   ░ = thin cell   ◦ = dated entries, no price basket   Values are illustrative.
```

| Order | Element | What it shows |
|---|---|---|
| 1 | Status line | AI Temperature with its band, its change over the chosen window, the day's headline, the data date, the Update button and the status light (green = latest edition, amber = older data, red = error) |
| 2 | Window switch | Yesterday, 7D, 30D, QTD, YTD or Since cycle start, with the dates each covers; it drives elements 3 to 6 |
| 3 | Top developments | Three items for Yesterday, five for 7 days: headline, why it matters, layer and region tags, one or two links, and a mark showing whether both models ranked it |
| 4 | Layer-by-region matrix | Twenty cells with the basket change over the window, in neutral shades; thin cells are muted and Models cells show their latest dated entry; a click opens the sub-layers |
| 5 | Three sparklines | A Fed credit-stress index, semiconductors against the S&P 500, and the VIX: the last 60 sessions, each with its change over the window |
| 6 | Outliers and flags | Up to four names that moved more than two standard deviations, and any risk threshold breached |

### 12.2 Views below the top block

1. **Global AI:** the index history with band and event marks; the five block scores, each opening its metrics, charts and the models' reading; the dual verdict (Claude and Gemini in two columns, with thesis and the four scenario probabilities, then agreements and disagreements); the weekly note; the scenario cone; the dot-com panel.
2. **By region:** for each of the four regions, its baskets, its lead indicators (TSMC revenue, Korean exports, ECB data) and its news.
3. **By layer:** the five layers and ten sub-layers, with bellwethers, lead indicators and news.
4. **Debt and financing:** the "who holds the debt" chart, credit stress, capex against operating cash flow, and the financing log.
5. **Method and sources:** how everything is computed, the source table with frequency and date, and the legal notice.

The mockup of 8 December 2026 splits these into nine tabs: Global AI, Regions, Layers, Companies, Debt & spillovers, ETF AI exposure, Insider trading, Big 5 listed, Method.

- **Region deep dive** `[Pau]`: pick a region (or click its column in the matrix) to see its basket, breadth, each layer's change with best and worst name, its lead indicators and every company tracked there.
- **Layer deep dive** `[Pau]`: pick a layer (or click its row) to see its sub-layers and every company in it across regions. The universe grows from about 30 names to about 70 `[Claude]`.
- **Company deep dive** `[Pau]`: click any company to see its price over the window, capex against operating cash flow, forward P/E, insider activity and index weight. Pau asked for capex against operating cash flow month by month; companies report it quarterly, so the view shows the last six quarters `[Claude]`.
- **More articles** `[Pau]`: below the top three or five developments, a "More" button opens the rest of the ranked list for the window.

### 12.3 New views (8 December 2026) `[Pau]`

| View | What it shows | Data | Grade |
|---|---|---|---|
| Debt spillovers | Channels through which data-centre debt could reach the rest of the system: banks, private credit, bond market, data-centre ABS and CMBS, GPU-backed borrowers, vendor financing, utilities, insurers and pensions; each with its gauge and a calm, watch or stress status | Fed stress indices, BDC discounts to NAV, SEC filings, curated entries | Mixed; many curated |
| ETF AI exposure | Weight of the AI universe in the best-known index funds (MSCI World, FTSE All-World, ACWI, S&P 500, Nasdaq 100, MSCI EM, STOXX Europe 600) now, over 30 days, over a year and over time; plus fund flows, because an index fund's weight moves with prices and only flows show investors buying or selling | Issuers' daily holdings files; ICI weekly flows | B; terms to check in Phase 0 |
| Insider trading | Form 4 sales and buys at the largest AI names, split into planned (10b5-1) and unplanned; monthly net selling against its one-year average | SEC EDGAR Form 4, free | A |
| Big 5 listed | Cards for NVIDIA, Microsoft, Alphabet, Amazon and Meta: price, forward P/E against its average, capex against operating cash flow, disclosed AI revenue, insider activity, index weight, link to the company view. Private labs (OpenAI, Anthropic) stay in the Models layer | All of the above | Mixed |

The Phase 0 catalog gains probes for Form 4 feeds and for issuers' holdings files when its plan is approved `[Claude]`.

**Top 10 per layer and the quarterly earnings register** `[Pau]` (8 December 2026):

- Each layer view shows its ten largest companies by market value with their financials over the last twelve months: revenue, revenue growth, EBITDA and EBITDA margin, net debt to EBITDA, free-cash-flow margin and forward P/E, plus the date of the last call.
- Every company in the universe is reviewed after each earnings call, at least once a quarter. The register keeps, per quarter: revenue, growth, EBITDA, margin, capex, net debt to EBITDA, guidance (raised, kept, cut) and a short reading of the call by both models. A view lists the latest season and the calls coming up.
- Data `[Claude]`: figures from the filings (10-Q, 10-K, 20-F and 6-K on SEC EDGAR, interim reports for non-US companies). EBITDA is not a reported line under US GAAP, so it is computed as operating income plus depreciation and amortisation, and Method says so. The call reading uses the earnings release and the prepared remarks that companies publish; full transcripts are mostly behind paid services, which Phase 0 checks.
- Run `[Claude]`: a weekly job finds new filings and releases, and a review run reads them with Fable 5.2. About 70 companies a quarter at roughly 60,000 input and 3,000 output tokens each comes to about USD 42 a quarter, some USD 14 a month on top of the estimate in 10.5. Consensus estimates (beat or miss) are paid data and stay out.

### 12.4 Rules
- **Readable:** red and green mean risk only; the matrix uses neutral shades; nothing moves or flashes; item counts are fixed at three and five.
- **Traceable:** tooltips show value, date and source; a click on a metric opens the full series with its bands.
- **Visual:** a dark financial-terminal look with an optional light mode, monospaced figures, accessible semantic colours (cold blue, neutral grey, hot amber, extreme red), responsive, loading in under a second.
- **Offline-first:** the last valid JSON is kept in `localStorage`, so the file opens at once without a network. The file also carries an embedded snapshot from the day it was built `[Claude]`, so it shows dated data on its very first open and can be reviewed before any JSON is public.
- **Versions:** when the app meets a `schema_version` it does not know, it shows what it can and says that a newer file is available.
- **Export:** an "Export to PDF" button (browser print with a print style sheet).
- **Public** `[Claude]`: the app is also served at a web address by GitHub Pages. The page and the file are the same HTML.
- **AI label** `[Claude]`: every model-written text is marked as AI-generated and not reviewed by a person.
- **Attribution** `[Claude]`: Method and sources lists each source with the attribution its licence asks for.
- **Fixed notice:** "Informational tool. Not investment advice."

## 13. Phases

| Phase | Deliverable | Quality gate |
|---|---|---|
| **0. Verification** | CORS and `localStorage` test from `file://` in Chrome, Safari and Edge, against any public raw file, since the output repo does not exist yet. Probes of every source in section 7 from GitHub Actions on three mornings, with the run time measured and a note of which sources already hold D-1 values at 06:30 UTC (some daily series are published a day later). Probes of the news feeds and of Gemini grounding. A terms check per source for public display by a non-commercial project, with URL and date. A listing check for the baskets | A confirmed source table; every metric confirmed, curated or dropped |
| **1. Data pipeline** | `ingest` + news pool + `metrics` + matrix + index + bands + back-test; `data.json` without AI | A reasonable back-test in 2000, 2008, 2020 and 2022; schema validated |
| **2. AI layer** | Prompts 01–06 in English, validators, merge, synthesis, cost measurement | Five trial days with outputs reviewed by Pau; cost measured and reported |
| **3. HTML5 app** | The complete `CFO-App.html` | Visual review on desktop and mobile; works offline and with old data; the top block reads in under a minute |
| **4. Production** | D1 and D6 closed; public output and web address, cron on, alert issues, a short guide for readers | Seven days in a row without intervention |

The Phase 0 plan drafted on 8 December 2026 predates v2 and was not approved; it is rewritten from this document.

## 14. Steps only Pau can do
1. Create the Anthropic API key (platform.claude.com) and the Gemini API key (aistudio.google.com). The Gemini key must be on the paid tier: search grounding is not offered on the free tier.
2. Set a monthly spend limit or a budget alert for each AI key, where the provider's console offers one.
3. Create the free FRED key (fred.stlouisfed.org → My Account → API Keys).
4. Paste the keys into GitHub → repo → Settings → Secrets and variables → Actions.
5. Approve the quarterly update of the curated figures that Claude drafts (section 7.7).
6. Close decisions D1 and D6 before phase 4, and subscribe to a price feed if D1 chooses one.
7. Create the public output repository at phase 4, or switch on GitHub Pages in the private repo if D6 goes that way (Claude gives the steps). The public address shows the GitHub username.
8. Check what a public site needs where he lives (a legal notice, a privacy note) before phase 4.
9. Replace the Claude project's description and instructions with the English versions Claude drafts.
10. Share the link or the file.

## 15. Open decisions

| ID | Decision | Options | Working default |
|---|---|---|---|
| D1 | Price data for a public tool | Free and official sources, publishing derived values only (a grey area where the source is unofficial); only data whose terms allow public reuse, at the cost of thinner cells; or a display licence (Tiingo quoted USD 250 a month at its startup rate) | Free sources through phases 0 to 2 with nothing published; choose before phase 4, after the Phase 0 terms check |
| D5 | Baskets | Local tickers; or US-listed proxies | Decide after Phase 0 |
| D7 | Since cycle start | 30 November 2022 (ChatGPT launch, base of the baskets); or 1 January 2025 (Pau's suggestion) | 30 November 2022, switchable in the app |
| D6 | Hosting | A public output repo served by GitHub Pages, free; or the private repo publishing to GitHub Pages directly, which needs the paid GitHub Pro plan and removes the second repo and its deploy credential | Two repos, as approved; decide at phase 4 |

Closed `[Pau]`:

- D2 (public or gated output): public.
- D3 (model mix): Fable 5.2 for every Claude analysis.
- D4 (language): English everywhere.

## 16. Left to the builder
- The chart library (ECharts or lightweight-charts) and the detailed visual design, applying the frontend-design skill.
- The exact source for each series, after the Phase 0 verification.
- The full JSON schema and the folder layout of the pipeline.
- The fine-tuning of the index weights, justified by the back-test and documented in Method.
- The duplicate-grouping method for news, the decay factor of the seven-day list, and the outlier and risk-flag thresholds, each documented in Method.
- The exact feeds on the allow-list, after the Phase 0 probes.
- The first-pass keyword map for news tags, and the tie-break when the two models tag an item differently.
