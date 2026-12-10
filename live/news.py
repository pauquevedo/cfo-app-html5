"""Real news feed for the AI Cycle Monitor preview.

Reads public RSS/Atom feeds, keeps items about the AI value chain, tags layer
and region by keyword, scores relevance x recency, removes duplicates and
merges with the archive so history builds up run after run.
Output: headline, link, source, date, tags, a short excerpt of the feed's own
summary. No model involved yet: ranking is rule-based and says so.
"""
from __future__ import annotations

import calendar
import datetime as dt
import html
import json
import re
import sys
import urllib.parse
from pathlib import Path

import feedparser
import requests

UA = "Mozilla/5.0 (compatible; ai-cycle-monitor/0.1; +https://github.com/pauquevedo)"

def gnews(q, days=14):
    return "https://news.google.com/rss/search?" + urllib.parse.urlencode({"q": f"{q} when:{days}d", "hl": "en-US", "gl": "US", "ceid": "US:en"})

FEEDS = [
    ("CNBC Technology", "https://www.cnbc.com/id/19854910/device/rss/rss.html", 1.0),
    ("Data Center Dynamics", "https://www.datacenterdynamics.com/en/rss/", 1.0),
    ("The Register", "https://www.theregister.com/on_prem/headlines.atom", 0.9),
    ("TrendForce", "https://www.trendforce.com/feed/Semiconductors.html", 1.0),
    ("Yonhap", "https://en.yna.co.kr/RSS/news.xml", 0.8),
    ("Korea Times", "https://www.koreatimes.co.kr/www/rss/biz.xml", 0.7),
    ("Federal Reserve", "https://www.federalreserve.gov/feeds/press_all.xml", 0.9),
    ("ECB", "https://www.ecb.europa.eu/rss/press.html", 0.7),
    ("BIS", "https://www.bis.org/doclist/all_pressrels.rss", 0.7),
    ("The Next Platform", "https://www.nextplatform.com/feed/", 0.9),
    ("Tom's Hardware", "https://www.tomshardware.com/feeds/all", 0.7),
    ("TechCrunch AI", "https://techcrunch.com/category/artificial-intelligence/feed/", 0.8),
    ("Utility Dive", "https://www.utilitydive.com/feeds/news/", 0.8),
    ("Data Center Knowledge", "https://www.datacenterknowledge.com/rss.xml", 0.8),
    ("EE Times", "https://www.eetimes.com/feed/", 0.8),
    ("Nikkei Asia", "https://asia.nikkei.com/rss/feed/nar", 0.9),
    ("SCMP Tech", "https://www.scmp.com/rss/36/feed", 0.8),
    ("Google News · AI chips", gnews("(Nvidia OR AMD OR Broadcom OR TSMC OR \"SK Hynix\" OR Micron) AI chips"), 1.0),
    ("Google News · AI capex", gnews("(Microsoft OR Alphabet OR Amazon OR Meta OR Oracle) AI capex data centers"), 1.0),
    ("Google News · AI debt", gnews("AI data center bond OR loan OR \"private credit\" OR financing"), 1.0),
    ("Google News · AI power", gnews("data center power grid electricity AI"), 0.9),
    ("Google News · chip exports", gnews("chip export controls China AI"), 0.9),
    ("Google News · AI labs", gnews("OpenAI OR Anthropic OR xAI funding valuation revenue"), 0.9),
]

# (pattern, weight, layer)
TERMS = [
    (r"\bnvidia|\bamd\b|broadcom|\barm holdings|marvell|\bgpus?\b|accelerator|\bhbm\b|micron|sk hynix|samsung electronics|memory chip|dram", 3, "Chips"),
    (r"\btsmc\b|foundry|\bsmic\b|intel foundry|wafer|\b2nm\b|\b3nm\b|asml|lithograph|applied materials|lam research|\bkla\b|tokyo electron|chip ?equipment|semiconductor", 3, "Chips"),
    (r"data ?cent(er|re)s?|hyperscal|coreweave|nebius|oracle cloud|equinix|digital realty|colocation|neocloud|server|arista|supermicro|\bdell\b|optical|networking", 3, "Infrastructure"),
    (r"microsoft|azure|alphabet|google cloud|amazon|\baws\b|\bmeta\b|capex|capital expenditure", 2, "Infrastructure"),
    (r"power grid|electricity|utility|utilities|nuclear|gas turbine|grid connection|interconnection|\bpjm\b|ercot|megawatt|gigawatt|\bgw\b|vertiv|ge vernova|constellation|vistra|cooling|copper|rare earth|gallium|germanium|uranium|power demand|power plant", 3, "Energy"),
    (r"openai|anthropic|\bxai\b|mistral|deepseek|foundation model|\bllm\b|large language model|frontier model|chatgpt|gemini|claude", 2, "Models"),
    (r"palantir|servicenow|salesforce|adobe|\bsap\b|copilot|ai agents?|enterprise ai|software", 1, "Applications"),
]
FIN = r"bond|loan|debt|credit|financing|refinanc|spread|default|rating|downgrade|private credit|spv|lease|valuation|funding round|raises \$|ipo|capex|guidance|earnings|revenue|export control|tariff|ban"
AI = r"\bai\b|artificial intelligence|machine learning|genai|generative|data ?cent|gpu|nvidia|openai|anthropic|hyperscal|chip"
REGION = [
    (r"china|chinese|beijing|shanghai|shenzhen|hong kong|alibaba|tencent|baidu|huawei|\bsmic\b|cambricon", "China/HK"),
    (r"taiwan|tsmc|korea|korean|samsung|hynix|japan|japanese|tokyo|softbank|india|singapore|malaysia", "Asia ex-CN"),
    (r"europe|european|\beu\b|germany|german|france|french|\buk\b|britain|british|netherlands|dutch|asml|ecb|nordic|spain|italy", "Europe"),
]
REGION_BY_SOURCE = {"Yonhap": "Asia ex-CN", "Korea Times": "Asia ex-CN", "ECB": "Europe", "Nikkei Asia": "Asia ex-CN", "SCMP Tech": "China/HK", "Federal Reserve": "US"}
TIER1 = r"^(reuters|bloomberg|financial times|ft\.com|the wall street journal|wsj|cnbc|nikkei|barron|marketwatch|the information|axios|associated press|ap news|the economist|fortune|business insider|yahoo finance|forbes|the new york times|the washington post|semafor|bbc|cnn|politico|south china morning post|scmp|data center dynamics|datacenterdynamics|the next platform|trendforce|tom's hardware|the register|techcrunch|the verge|ars technica|wired|ee times|utility dive|data center knowledge|s&p global|moody's|fitch|federal reserve|ecb|bis|yonhap|korea times|the korea herald|digitimes|caixin|quartz|investopedia|seeking alpha|morningstar|the motley fool|tipranks|benzinga|investing\.com|electrek|ieee spectrum|sec\.gov)"
LOW = r"(coinpaper|biggo|carboncredits|startup fortune|equiti|tradingkey|coincentral|blockonomi|ad hoc news|parameter|stocktitan|marketbeat|ainvest|gurufocus|finimize|newsbreak|msn$|scanx|tickerreport|defense world|american banking news|simply wall|investing\.com|insidermonkey|stock traders daily|kalkine)"
# Entravision: a separate, small feed of items that name the company or its ad-tech brands.
COMPANY_FEEDS = [
    ("Google News · Entravision", gnews('Entravision OR "Entravision Communications" OR Smadex OR Adwake', days=45), 1.0),
    ("Google News · EVC", gnews('Entravision "NYSE: EVC" OR "NYSE:EVC"', days=45), 1.0),
]
COMPANY = r"(?i)entravision|smadex|adwake"
COMPANY_TIER1 = r"^(business ?wire|pr newswire|globe ?newswire|radio ink|radio (\+|&|and) television business report|rbr|tv ?news ?check|tv ?technology|inside ?radio|radio world|radio online|broadcasting|next ?tv|media moves|adexchanger|adweek|ad age|digiday|mediapost|variety|deadline|the hollywood reporter|los angeles times|venturebeat|pocket ?gamer|mobile dev memo|zacks|nasdaq|entravision|quartr|sec\.gov)"
KINDS = [
    (r"results|earnings|quarter|\bq[1-4]\b|revenue|\beps\b|transcript|guidance|dividend", "Results"),
    (r"insider|form 4|sells? [\d,.$ a-z]*shares|buys? [\d,.$ a-z]*shares|sold|offloads?|stake|holdings|owner|trust", "Insiders and holders"),
    (r"price target|upgrade|downgrade|rating|shares gap|stock (rises|falls|jumps|drops|surges|plunges|soars)|short interest|52-week|moving average|trading (up|down)|shares (up|down)", "Stock"),
]
CENTRAL_BANK_OK = r"financial stability|interest rate|monetary policy|federal open market|fomc|rate decision|credit|bank"


def clean(text, n=220):
    t = re.sub(r"<[^>]+>", " ", html.unescape(text or ""))
    t = re.sub(r"\s+", " ", t).strip()
    return t if len(t) <= n else t[: n].rsplit(" ", 1)[0] + "…"


def published(e):
    for k in ("published_parsed", "updated_parsed"):
        if e.get(k):
            return dt.datetime.fromtimestamp(calendar.timegm(e[k]), dt.timezone.utc)
    return None


def split_gnews_title(title, source):
    if source.startswith("Google News") and " - " in title:
        head, pub = title.rsplit(" - ", 1)
        return head.strip(), pub.strip()
    return title, None


def classify(title, summary, source):
    text = (title + " " + summary).lower()
    tl = title.lower()
    score, layers = 0.0, {}
    for pat, w, layer in TERMS:
        if re.search(pat, tl):
            score += w; layers[layer] = layers.get(layer, 0) + w * 2
        elif re.search(pat, text):
            score += w * 0.4; layers[layer] = layers.get(layer, 0) + w
    ai = bool(re.search(AI, text))
    fin = bool(re.search(FIN, text))
    if source in ("Federal Reserve", "ECB", "BIS"):
        if not re.search(CENTRAL_BANK_OK, text):
            return None
        return {"score": 2.5 + (1 if ai else 0), "layer": "Macro", "region": REGION_BY_SOURCE.get(source, "Global"), "fin": True}
    if not ai or score < 2:
        return None
    region = REGION_BY_SOURCE.get(source)
    if not region:
        region = next((r for pat, r in REGION if re.search(pat, text)), "US")
    layer = max(layers, key=layers.get) if layers else "Infrastructure"
    return {"score": score + (1.5 if fin else 0), "layer": layer, "region": region, "fin": fin}


def norm(t):
    return " ".join(sorted(set(w for w in re.findall(r"[a-z0-9]+", t.lower()) if len(w) > 3)))


def similar(a, b):
    sa, sb = set(a.split()), set(b.split())
    return bool(sa and sb) and len(sa & sb) / min(len(sa), len(sb)) >= 0.6


IMG_RE = re.compile(r"<img[^>]+src=[\"'](https://[^\"']+)[\"']", re.I)


def feed_image(e):
    """The picture a feed entry carries (media tags, an image enclosure or an <img> in the summary); https only, else None."""
    def ok(u):
        return u if isinstance(u, str) and u.startswith("https://") else None
    for m in e.get("media_content") or []:
        if (m.get("medium") in (None, "image") or str(m.get("type", "")).startswith("image")) and ok(m.get("url")):
            return m["url"]
    for m in e.get("media_thumbnail") or []:
        if ok(m.get("url")):
            return m["url"]
    for m in e.get("enclosures") or []:
        if str(m.get("type", "")).startswith("image") and ok(m.get("href") or m.get("url")):
            return m.get("href") or m.get("url")
    for k in ("summary", "description"):
        mm = IMG_RE.search(e.get(k) or "")
        if mm:
            return mm.group(1)
    for c in e.get("content") or []:
        mm = IMG_RE.search(c.get("value") or "")
        if mm:
            return mm.group(1)
    return None


OG_RE = [re.compile(r'<meta[^>]+(?:property|name)=["\'](?:og:image|twitter:image)["\'][^>]*content=["\'](https://[^"\']+)', re.I),
         re.compile(r'<meta[^>]+content=["\'](https://[^"\']+)["\'][^>]*(?:property|name)=["\'](?:og:image|twitter:image)', re.I)]


def og_image(html):
    """The share picture an article page declares in its head (og:image or twitter:image), or None."""
    head = html[:200000]
    for r in OG_RE:
        m = r.search(head)
        if m:
            return m.group(1).replace("&amp;", "&")
    return None


def page_get(url):
    r = requests.get(url, headers={"User-Agent": UA, "Accept": "text/html"}, timeout=8)
    r.raise_for_status()
    return r.text


def add_images(items, getter=page_get, limit=60):
    """Fill a missing picture from the article's own page, for at most `limit` articles; Google News redirects are skipped."""
    asked = 0
    for it in items:
        if it.get("img") or "news.google.com" in it.get("link", ""):
            continue
        if asked >= limit:
            break
        asked += 1
        try:
            u = og_image(getter(it["link"]))
        except Exception:
            u = None
        if u:
            it["img"] = u


def fetch(name, url):
    r = requests.get(url, headers={"User-Agent": UA, "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, */*"}, timeout=30)
    r.raise_for_status()
    return feedparser.parse(r.content).entries


def collect(now, feeds=FEEDS, fetcher=fetch):
    items, status = [], []
    for name, url, w in feeds:
        try:
            entries = fetcher(name, url)
        except Exception as e:
            status.append({"source": name, "ok": False, "n": 0, "err": type(e).__name__}); continue
        kept = 0
        for e in entries:
            when = published(e)
            if not when or when > now + dt.timedelta(hours=2) or when < now - dt.timedelta(days=400):
                continue
            title, pub = split_gnews_title(clean(e.get("title"), 300), name)
            link = e.get("link") or ""
            if not title or not link.startswith("http"):
                continue
            if re.match(r"(?i)sponsored\b", title):
                continue
            summary = re.sub(r"\s*The post .* appeared first on .*$", "", clean(e.get("summary") or e.get("description"), 400))[:220]
            if name.startswith("Google News"):
                summary = ""  # Google News summaries repeat the title
            c = classify(title, summary, name)
            if not c:
                continue
            src = (pub or name).lower()
            q = 0.4 if re.search(LOW, src) else 1.0 if (not pub or re.search(TIER1, src)) else 0.7
            kept += 1
            items.append({"title": title, "link": link, "source": pub or name, "via": name if pub else None, "date": when.strftime("%Y-%m-%dT%H:%MZ"),
                          "layer": c["layer"], "region": c["region"], "fin": c["fin"], "rel": round(c["score"] * w * q, 2), "tier": 1 if q == 1.0 else 2 if q == 0.7 else 3})
            if feed_image(e):
                items[-1]["img"] = feed_image(e)
        status.append({"source": name, "ok": True, "n": len(entries), "kept": kept})
    return items, status


def collect_company(now, feeds=COMPANY_FEEDS, fetcher=fetch):
    """Items that name Entravision, Smadex or Adwake, newest first, each tagged by kind and publisher tier."""
    items, status = [], []
    for name, url, _ in feeds:
        try:
            entries = fetcher(name, url)
        except Exception as e:
            status.append({"source": name, "ok": False, "n": 0, "err": type(e).__name__}); continue
        kept = 0
        for e in entries:
            when = published(e)
            if not when or when > now + dt.timedelta(hours=2) or when < now - dt.timedelta(days=400):
                continue
            title, pub = split_gnews_title(clean(e.get("title"), 300), name)
            link = e.get("link") or ""
            if not title or not link.startswith("http"):
                continue
            if not (re.search(COMPANY, title) or re.search(r"\bEVC\b", title)):
                continue
            src = (pub or name).lower()
            tier = 3 if re.search(LOW, src) else 1 if (re.search(TIER1, src) or re.search(COMPANY_TIER1, src)) else 2
            kind = next((k for pat, k in KINDS if re.search(pat, title.lower())), "Company")
            kept += 1
            items.append({"title": title, "link": link, "source": pub or name, "date": when.strftime("%Y-%m-%dT%H:%MZ"), "kind": kind, "tier": tier})
        status.append({"source": name, "ok": True, "n": len(entries), "kept": kept})
    return sorted(items, key=lambda x: x["date"], reverse=True), status


# ---- ad tech: trade press and Google News searches, kept when a headline is about advertising technology
ADTECH_FEEDS = [
    ("AdExchanger", "https://www.adexchanger.com/feed/", 1.0),
    ("Digiday", "https://digiday.com/feed/", 0.9),
    ("Adweek", "https://www.adweek.com/feed/", 0.8),
    ("ExchangeWire", "https://www.exchangewire.com/feed/", 1.0),
    ("Ad Age", "https://adage.com/arc/outboundfeeds/rss/", 0.8),
    ("PPC Land", "https://ppc.land/rss/", 0.6),
    ("MarTech", "https://martech.org/feed/", 0.7),
    ("Marketing Dive", "https://www.marketingdive.com/feeds/news/", 0.7),
    # connected TV and video advertising
    ("Beet.TV", "https://www.beet.tv/feed", 0.9),
    ("VideoWeek", "https://videoweek.com/feed/", 0.9),
    # mobile apps, games and user acquisition
    ("PocketGamer.biz", "https://www.pocketgamer.biz/rss/", 0.8),
    ("Google News · ad tech", gnews('"ad tech" OR adtech OR "programmatic advertising"', days=21), 0.9),
    ("Google News · ad-tech companies", gnews('AppLovin OR "The Trade Desk" OR Magnite OR PubMatic OR Criteo OR "Digital Turbine" OR "Unity Ads" OR Viant OR Taboola OR Nexxen', days=21), 1.0),
    ("Google News · CTV and mobile ads", gnews('"connected TV advertising" OR "in-app advertising" OR "mobile ad network" OR "retail media"', days=21), 0.8),
    ("Google News · mobile user acquisition", gnews('"user acquisition" OR "app install ads" OR "mobile DSP" OR SKAdNetwork OR AdAttributionKit OR "mobile measurement"', days=21), 0.9),
]
ADTECH_COS = [("AppLovin", r"applovin"), ("The Trade Desk", r"trade desk|\bttd\b"), ("Magnite", r"magnite"), ("PubMatic", r"pubmatic"), ("Criteo", r"criteo"),
              ("Viant", r"\bviant\b"), ("Perion", r"perion"), ("Digital Turbine", r"digital turbine"), ("Unity", r"\bunity\b"), ("Nexxen", r"nexxen"),
              ("Zeta Global", r"zeta global"), ("Taboola", r"taboola"), ("MNTN", r"\bmntn\b"), ("Entravision", r"entravision|smadex"),
              ("Google", r"google|alphabet"), ("Meta", r"\bmeta\b|facebook|instagram"), ("Amazon", r"amazon"), ("Moloco", r"moloco"), ("Liftoff", r"liftoff")]
ADTECH_WORDS = r"(?i)\bad ?tech\b|advertis|programmatic|\bdsp\b|\bssp\b|\bctv\b|connected tv|streaming ads?|retail media|\bcpm|ad (spend|revenue|network|exchange|server|market|business|sales|budgets?)|ads business|in-app|mobile ads?|cookies?|attribution|\bidfa\b|\batt\b|privacy sandbox|ad[- ]supported|media buy|ad fraud|upfronts?|header bidding|supply path|identity"
ADTECH_TOPICS = [
    (r"(?i)results|earnings|quarter|\bq[1-4]\b|revenue|guidance|beats|misses|outlook|forecast", "Results"),
    (r"(?i)\bctv\b|connected tv|streaming|netflix|disney|roku|upfront", "CTV"),
    (r"(?i)antitrust|\bdoj\b|\bftc\b|\beu\b|fine|lawsuit|court|regulat|privacy|cookie|consent|gdpr|\batt\b|idfa|sandbox", "Regulation and privacy"),
    (r"(?i)acquir|acquisition|merger|deal|buys|to buy|raises|funding|ipo|stake", "Deals"),
    (r"(?i)\bai\b|artificial intelligence|machine learning|agentic|llm|chatgpt|gemini", "AI"),
    (r"(?i)mobile|in-app|app store|gaming|games|sdk|user acquisition", "Mobile and in-app"),
    (r"(?i)retail media|commerce|amazon ads|walmart", "Retail media"),
]


def classify_adtech(title, summary=""):
    text = f"{title} {summary}"
    co = next((n for n, r in ADTECH_COS if re.search(r, title, re.I)), None)
    words = re.search(ADTECH_WORDS, text)
    # the big platforms make news of every kind: a headline about them counts only when it is also about advertising
    if not co and not words:
        return None
    if co in ("Google", "Meta", "Amazon") and not re.search(ADTECH_WORDS, title):
        return None
    topic = next((n for r, n in ADTECH_TOPICS if re.search(r, title)), "Market")
    return {"co": co, "topic": topic}


def collect_adtech(now, feeds=ADTECH_FEEDS, fetcher=fetch):
    """Ad-tech headlines, newest first, each tagged with the company it names (if any) and a topic; picture kept when the feed has one."""
    items, status = [], []
    for name, url, w in feeds:
        try:
            entries = fetcher(name, url)
        except Exception as e:
            status.append({"source": name, "ok": False, "n": 0, "err": type(e).__name__}); continue
        kept = 0
        for e in entries:
            when = published(e)
            if not when or when > now + dt.timedelta(hours=2) or when < now - dt.timedelta(days=60):
                continue
            title, pub = split_gnews_title(clean(e.get("title"), 300), name)
            link = e.get("link") or ""
            if not title or not link.startswith("http") or re.match(r"(?i)sponsored\b", title):
                continue
            c = classify_adtech(title, clean(e.get("summary") or e.get("description"), 400))
            if not c:
                continue
            kept += 1
            it = {"title": title, "link": link, "source": pub or name, "date": when.strftime("%Y-%m-%dT%H:%MZ"), "co": c["co"], "topic": c["topic"], "w": w}
            if feed_image(e):
                it["img"] = feed_image(e)
            items.append(it)
        status.append({"source": name, "ok": True, "n": len(entries), "kept": kept})
    return sorted(items, key=lambda x: x["date"], reverse=True), status


def merge(old, new):
    seen, out = {}, []
    for it in sorted(new + old, key=lambda x: x["date"], reverse=True):
        k = norm(it["title"])
        if it["link"] in seen or any(similar(k, o) for o in list(seen.values())[-400:]):
            continue
        seen[it["link"]] = k
        out.append(it)
    return out


def main(argv=None):
    out_dir = Path(argv[1] if argv and len(argv) > 1 else Path(__file__).resolve().parent / "out")
    now = dt.datetime.now(dt.timezone.utc)
    arch_path = out_dir / "news_archive.json"
    old = json.loads(arch_path.read_text()) if arch_path.exists() else []
    new, status = collect(now)
    items = [i for i in merge(old, new) if i["date"] >= (now - dt.timedelta(days=400)).strftime("%Y-%m-%d")]
    add_images(items[:120])  # newest first: the page shows recent articles, so only those get a picture looked up
    for i in items:
        i.pop("summary", None)  # entries archived before this rule carried the publisher's teaser; it is not passed on
    out_dir.mkdir(parents=True, exist_ok=True)
    arch_path.write_text(json.dumps(items, separators=(",", ":")))
    co_path = out_dir / "evc_news_archive.json"
    co_old = json.loads(co_path.read_text()) if co_path.exists() else []
    co_new, co_status = collect_company(now)
    co_items = [i for i in merge(co_old, co_new) if i["date"] >= (now - dt.timedelta(days=400)).strftime("%Y-%m-%d")]
    co_path.write_text(json.dumps(co_items, separators=(",", ":")))
    ad_path = out_dir / "adtech_news_archive.json"
    ad_old = json.loads(ad_path.read_text()) if ad_path.exists() else []
    ad_new, ad_status = collect_adtech(now)
    ad_items = [i for i in merge(ad_old, ad_new) if i["date"] >= (now - dt.timedelta(days=60)).strftime("%Y-%m-%d")]
    add_images(ad_items[:60], limit=30)
    ad_path.write_text(json.dumps(ad_items, separators=(",", ":")))
    doc = {"asof_utc": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "method": "rule-based: AI value-chain keywords, financing terms, source weight; ranked by relevance and recency",
           "sources": status, "items": items[:600], "evc": {"sources": co_status, "items": co_items[:120]}, "adtech": {"sources": ad_status, "items": ad_items[:300]}}
    (out_dir / "news.json").write_text(json.dumps(doc, separators=(",", ":")))
    ok = sum(1 for s in status if s["ok"])
    print(f"news: {len(new)} new relevant items, {len(items)} in archive, {ok}/{len(status)} feeds ok; company feed: {len(co_new)} new, {len(co_items)} kept")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
