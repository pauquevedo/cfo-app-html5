"""The daily written reading of the Markets tab: Claude and Gemini each read the same compact facts from latest.json,
without seeing each other, and write what the moves imply. Every number a model writes must be one of the facts;
a text that fails the check, or that gives advice, is dropped and the page falls back to its own rule-based sentences.
No personal data and nothing from Smadex is sent: only public market figures from latest.json."""
import json
import os
import re
import sys
import datetime as dt
from pathlib import Path

import requests

CLAUDE_MODEL = "claude-sonnet-5-5"
GEMINI_MODEL = "gemini-4-carbon"
LAYERS = ("energy", "chips", "infra", "apps")
PERIODS = ("y", "w", "m", "q")
FIELDS = ("lead", "ai", "semis", "vix", "hy", "y10", "layers", "breadth", "together")
ADVICE = re.compile(r"\b(buy|sell|you should|we recommend|recommend(ed|s)? (buying|selling)|investors should|go long|go short|time to (buy|sell))\b", re.I)


def r2(x):
    return None if x is None else round(float(x), 2)


def mean(xs):
    xs = [x for x in xs if x is not None]
    return round(sum(xs) / len(xs), 2) if xs else None


def facts(d):
    """The compact, public figures the models read. Percent changes are in percent; rates and spreads in percent."""
    cos = d.get("companies") or []
    lay = {L: {p: mean([(c.get("ch") or {}).get(p) for c in cos if c.get("layer") == L]) for p in PERIODS} for L in LAYERS}
    allc = {p: mean([(c.get("ch") or {}).get(p) for c in cos]) for p in PERIODS}
    g, m, ai = d.get("gauges") or {}, d.get("macro") or {}, d.get("ai") or {}
    def mac(k):
        x = m.get(k) or {}
        return {"last": r2(x.get("last")), "prev": r2(x.get("prev")), "a_month_ago": r2(x.get("m30")), "date": x.get("date")}
    br = (d.get("internals") or {}).get("breadth") or {}
    return {
        "asof_utc": d.get("asof_utc"),
        "periods": {"y": "last session", "w": "7 days", "m": "30 days", "q": "quarter to date"},
        "ai_basket_change_pct": allc,
        "ai_basket": {"stocks": ai.get("n"), "peak_date": ai.get("peak"), "pct_below_peak": r2(ai.get("since_peak")), "annualised_volatility_pct": r2(ai.get("vol"))},
        "layer_change_pct": lay,
        "semis_vs_sp500_relative_change_pct": {p: r2(((g.get("semis_vs_spx") or {}).get("ch") or {}).get(p)) for p in PERIODS},
        "vix": mac("vix"), "us_high_yield_spread_pct": mac("hy"), "us_ccc_spread_pct": mac("ccc"),
        "us_10y_yield_pct": mac("y10"), "us_2y_yield_pct": mac("y2"), "us_10y_minus_2y_pct": mac("curve"),
        "breadth_pct_of_stocks_above_moving_average": {k: {"above_20d": v.get("a20"), "above_50d": v.get("a50"), "above_200d": v.get("a200"), "at_10d_low": v.get("low10")} for k, v in br.items()},
    }


PROMPT = """You are a senior markets analyst writing for a company CFO who knows markets well. Below are today's figures for an equal-weight basket of AI-related stocks and the market around it (JSON). Write what the moves imply, not what they are: the reader can see the numbers on the charts.

Rules:
- Use only numbers that appear in the JSON, rounded as they appear or to one decimal. Do not compute new numbers (no sums, differences or ratios) and do not bring in any figure from memory.
- No advice: never say buy, sell, or what anyone should do. Describe conditions and what they usually mean.
- Plain English, short sentences, no jargon a CFO would not use. Each field at most 60 words; "together" at most 90.
- Say when signals disagree. Do not predict prices. Say "in the last session", never "yesterday". Say "50-session" and "200-session" average, not "50-day" or "200-day".

Return only a JSON object with these string fields:
"lead": one sentence, the main conclusion for today.
"ai": what the AI basket's move and distance from its peak imply.
"semis": what chips against the S&P 500 implies.
"vix": what the VIX level and its change imply.
"hy": what the high-yield and CCC spreads imply about credit.
"y10": what the 10-year yield and the curve imply for valuations.
"layers": what the spread between energy, chips, infrastructure and applications implies.
"breadth": what the share of stocks above their 20, 50 and 200-day averages implies.
"together": how these signals read together (for example rotation versus a broad flight from risk).

Figures:
"""


def call_claude(prompt, key, timeout=90):
    r = requests.post("https://api.anthropic.com/v1/messages", timeout=timeout,
                      headers={"x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"},
                      json={"model": CLAUDE_MODEL, "max_tokens": 4000, "messages": [{"role": "user", "content": prompt}]})
    r.raise_for_status()
    j = r.json()
    text = "".join(b.get("text", "") for b in j.get("content", []) if b.get("type") == "text")
    u = j.get("usage") or {}
    return text, {"in": u.get("input_tokens"), "out": u.get("output_tokens"), "stop": j.get("stop_reason")}


def call_gemini(prompt, key, timeout=90):
    r = requests.post(f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent", timeout=timeout,
                      headers={"x-goog-api-key": key, "content-type": "application/json"},
                      json={"contents": [{"parts": [{"text": prompt}]}], "generationConfig": {"responseMimeType": "application/json", "maxOutputTokens": 8000}})
    r.raise_for_status()
    j = r.json()
    text = "".join(p.get("text", "") for c in j.get("candidates", [])[:1] for p in (c.get("content") or {}).get("parts", []))
    u = j.get("usageMetadata") or {}
    fin = (j.get("candidates") or [{}])[0].get("finishReason")
    return text, {"in": u.get("promptTokenCount"), "out": u.get("candidatesTokenCount"), "think": u.get("thoughtsTokenCount"), "stop": fin}


def allowed_numbers(f):
    out = set(range(0, 13)) | {20, 50, 100, 200, 500} | set(range(2020, 2031))  # small counts, index and moving-average labels, years
    def walk(x):
        if isinstance(x, bool) or x is None:
            return
        if isinstance(x, (int, float)):
            v = abs(float(x))
            for nd in (0, 1, 2):
                out.add(round(v, nd))
        elif isinstance(x, dict):
            for v in x.values():
                walk(v)
        elif isinstance(x, list):
            for v in x:
                walk(v)
        elif isinstance(x, str):
            for n in re.findall(r"\d+(?:,\d{3})*(?:\.\d+)?", x):
                out.add(float(n.replace(",", "")))  # dates, labels and headline figures inside the facts
    walk(f)
    return out


NUM = re.compile(r"(?<![\w.])\d+(?:,\d{3})*(?:\.\d+)?")


def numbers_ok(text, allowed):
    for n in NUM.findall(text):
        v = float(n.replace(",", ""))
        if not any(abs(v - a) < 1e-9 for a in allowed):
            return False
    return True


def parse(text):
    t = text.strip()
    t = re.sub(r"^```(?:json)?\s*|\s*```$", "", t)
    a, b = t.find("{"), t.rfind("}")
    if a < 0 or b < a:
        return None
    try:
        j = json.loads(t[a:b + 1])
    except ValueError:
        return None
    return j if isinstance(j, dict) else None


def checked(raw, f, fields=FIELDS):
    """Keep only fields that are short strings, give no advice and use only numbers from the facts."""
    allowed, out, dropped = allowed_numbers(f), {}, []
    for k in fields:
        v = raw.get(k) if raw else None
        if not isinstance(v, str) or not v.strip():
            dropped.append(k); continue
        v = " ".join(v.split())
        v = re.sub(r"\byesterday\b", "in the last session", v, flags=re.I)  # the last session is not always yesterday
        if len(v.split()) > 110:
            dropped.append(k + ":long"); continue
        if ADVICE.search(v):
            dropped.append(k + ":advice"); continue
        if not numbers_ok(v, allowed):
            dropped.append(k + ":numbers " + ",".join(x for x in NUM.findall(v) if not any(abs(float(x.replace(",", "")) - a) < 1e-9 for a in allowed))[:80]); continue
        out[k] = v
    return out, dropped


def run(d, callers, now=None, f=None, prompt_head=PROMPT, fields=FIELDS):
    f = f if f is not None else facts(d)
    prompt = prompt_head + json.dumps(f, separators=(",", ":"))
    doc = {"asof_utc": (now or dt.datetime.now(dt.timezone.utc)).strftime("%Y-%m-%dT%H:%M:%SZ"), "data_asof_utc": d.get("asof_utc"), "models": {}}
    for name, (model, fn, key) in callers.items():
        if not key:
            doc["models"][name] = {"model": model, "ok": False, "err": "no key"}; continue
        try:
            text, usage = fn(prompt, key)
            raw = parse(text)
            texts, dropped = checked(raw, f, fields)
            doc["models"][name] = {"model": model, "ok": bool(texts), "texts": texts, "dropped": dropped, "usage": usage, "parsed": raw is not None, "chars": len(text)}
        except Exception as e:
            doc["models"][name] = {"model": model, "ok": False, "err": type(e).__name__}
    return doc


# ---- ad tech: the listed ad-tech companies, Entravision among them, and the latest trade headlines
AD_PERIODS = ("y", "w", "m", "q", "ytd", "y1")
AD_FIELDS = ("lead", "leaders", "laggards", "themes", "entravision", "watch")


def adtech_facts(d, news):
    assets = [a for a in d.get("assets") or [] if a.get("grp") == "adtech" or a.get("id") == "EVC"]
    by = {a["name"]: {p: r2((a.get("ch") or {}).get(p)) for p in AD_PERIODS} for a in assets}
    sp = next((a for a in d.get("assets") or [] if a.get("id") == "SPY"), None)
    heads = [{"title": i["title"], "source": i["source"], "date": i["date"][:10], "company": i.get("co"), "topic": i.get("topic")}
             for i in ((news or {}).get("adtech") or {}).get("items", [])[:25]]
    return {"asof_utc": d.get("asof_utc"), "periods": {"y": "last session", "w": "7 days", "m": "30 days", "q": "quarter to date", "ytd": "year to date", "y1": "one year"},
            "change_pct_by_company": by, "sp500_change_pct": {p: r2(((sp or {}).get("ch") or {}).get(p)) for p in AD_PERIODS},
            "headlines": heads}


AD_PROMPT = """You are a senior ad-tech analyst writing for executives of a mobile and CTV ad-tech company who know the industry well. Below are share-price changes for listed ad-tech companies (Entravision included) and the latest trade headlines (JSON). Say where the industry is heading and what the market is rewarding or punishing.

Rules:
- Use only numbers that appear in the JSON. Do not compute new numbers and do not bring in any figure or fact from memory; when you mention news, it must be one of the headlines.
- No advice: never say buy, sell, or what anyone should do.
- Plain English, short sentences. Each field at most 70 words. Say "in the last session", never "yesterday". Say "50-session" and "200-session" average, not "50-day" or "200-day".

Return only a JSON object with these string fields:
"lead": one or two sentences: the main story in ad tech right now.
"leaders": who the market rewards and what they have in common.
"laggards": who is punished and the likely reason, from the headlines.
"themes": the two or three themes running through the headlines (for example CTV, AI, privacy, retail media, mobile).
"entravision": how Entravision sits against the group.
"watch": what to watch in the coming weeks, from the headlines.

Figures and headlines:
"""


def run_adtech(d, news, callers, now=None):
    return run(d, callers, now, f=adtech_facts(d, news), prompt_head=AD_PROMPT, fields=AD_FIELDS)


def main(argv=None):
    argv = argv or sys.argv
    src = Path(argv[1] if len(argv) > 1 else "live/out/latest.json")
    out = Path(argv[2] if len(argv) > 2 else "live/out/reading.json")
    d = json.loads(src.read_text())
    callers = {"claude": (CLAUDE_MODEL, call_claude, os.environ.get("ANTHROPIC_API_KEY")),
               "gemini": (GEMINI_MODEL, call_gemini, os.environ.get("GEMINI_API_KEY"))}
    doc = run(d, callers)
    news_p = src.parent / "news.json"
    news = json.loads(news_p.read_text()) if news_p.exists() else {}
    doc["adtech"] = run_adtech(d, news, callers)["models"]
    out.write_text(json.dumps(doc, indent=1))
    for k, v in doc["models"].items():
        print(f"reading {k}: ok={v.get('ok')} kept={len(v.get('texts') or {})} dropped={v.get('dropped') or v.get('err')} usage={v.get('usage')}")
    for k, v in doc["adtech"].items():
        print(f"adtech reading {k}: ok={v.get('ok')} kept={len(v.get('texts') or {})} dropped={v.get('dropped') or v.get('err')} usage={v.get('usage')}")
    return 0  # a failed reading never fails the daily job: the page falls back to its rule-based sentences


if __name__ == "__main__":
    sys.exit(main())
