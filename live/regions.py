"""Regional markets next to the AI basket: Europe (EU), Asia-Pacific without China, China and Spain.

For each region: the main indexes, a few funds (sectors or countries), the largest listed companies, the currencies
and the 10-year government yields. Closes come from Yahoo (local currency, adjusted for dividends where Yahoo has
them), yields from FRED (OECD monthly series). A symbol that fails is reported in `errors` and left out; the block
never stops the rest of the snapshot.
"""
from __future__ import annotations

import datetime as dt
import time

import pandas as pd

from live.extra import _r, annual_vol, first_series, high_low, rel_stats, weekly_returns

# id, Yahoo symbol, name, group (idx = index, fund, stock, fx), currency, sector (stocks only)
def _i(sym, name, ccy):
    return {"sym": sym, "name": name, "grp": "idx", "ccy": ccy}


def _f(sym, name, ccy):
    return {"sym": sym, "name": name, "grp": "fund", "ccy": ccy}


def _s(sym, name, ccy, sector):
    return {"sym": sym, "name": name, "grp": "stock", "ccy": ccy, "sector": sector}


def _x(sym, name):
    return {"sym": sym, "name": name, "grp": "fx", "ccy": ""}


REGIONS = [
    {"id": "eu", "name": "EU", "lead": "^STOXX50E", "ccy": "EUR",
     "items": [
         _i("^STOXX50E", "Euro Stoxx 50", "EUR"), _i("^STOXX", "STOXX Europe 600", "EUR"), _i("^GDAXI", "DAX (Alemania)", "EUR"),
         _i("^FCHI", "CAC 40 (Francia)", "EUR"), _i("FTSEMIB.MI", "FTSE MIB (Italia)", "EUR"), _i("^AEX", "AEX (Países Bajos)", "EUR"),
         _i("^IBEX", "IBEX 35 (España)", "EUR"),
         # STOXX Europe 600 sector funds (iShares, Xetra)
         _f("EXV1.DE", "Bancos", "EUR"), _f("EXH5.DE", "Seguros", "EUR"), _f("EXV3.DE", "Tecnología", "EUR"), _f("EXV4.DE", "Salud", "EUR"),
         _f("EXH4.DE", "Industria", "EUR"), _f("EXH1.DE", "Petróleo y gas", "EUR"), _f("EXH9.DE", "Utilities", "EUR"),
         _f("EXV6.DE", "Materias primas", "EUR"), _f("EXV5.DE", "Automóvil", "EUR"), _f("EXV2.DE", "Telecos", "EUR"),
         _f("EXH3.DE", "Alimentación y bebidas", "EUR"),
         _s("ASML.AS", "ASML", "EUR", "Tecnología"), _s("SAP.DE", "SAP", "EUR", "Tecnología"), _s("MC.PA", "LVMH", "EUR", "Consumo"),
         _s("NOVO-B.CO", "Novo Nordisk", "DKK", "Salud"), _s("SIE.DE", "Siemens", "EUR", "Industria"), _s("TTE.PA", "TotalEnergies", "EUR", "Energía"),
         _s("ALV.DE", "Allianz", "EUR", "Seguros"), _s("SU.PA", "Schneider Electric", "EUR", "Industria"), _s("AIR.PA", "Airbus", "EUR", "Industria"),
         _s("DTE.DE", "Deutsche Telekom", "EUR", "Telecos"), _s("SAN.MC", "Banco Santander", "EUR", "Bancos"), _s("RMS.PA", "Hermès", "EUR", "Consumo"),
         _s("OR.PA", "L'Oréal", "EUR", "Consumo"), _s("ENEL.MI", "Enel", "EUR", "Utilities"), _s("UCG.MI", "UniCredit", "EUR", "Bancos"),
         _s("RHM.DE", "Rheinmetall", "EUR", "Defensa"),
         _x("EURUSD=X", "Dólares por euro"), _x("EURGBP=X", "Libras por euro"), _x("EURCHF=X", "Francos suizos por euro"),
     ],
     "rates": [("de", "Alemania", ("IRLTLT01DEM156N",)), ("fr", "Francia", ("IRLTLT01FRM156N",)), ("it", "Italia", ("IRLTLT01ITM156N",)),
               ("es", "España", ("IRLTLT01ESM156N",)), ("nl", "Países Bajos", ("IRLTLT01NLM156N",))]},
    {"id": "apac", "name": "APAC ex CN", "lead": "^N225", "ccy": "",
     "items": [
         _i("^N225", "Nikkei 225 (Japón)", "JPY"), _i("^KS11", "KOSPI (Corea)", "KRW"), _i("^TWII", "Taiex (Taiwán)", "TWD"),
         _i("^AXJO", "ASX 200 (Australia)", "AUD"), _i("^NSEI", "Nifty 50 (India)", "INR"), _i("^STI", "STI (Singapur)", "SGD"),
         # country funds in dollars, so the regions can be set side by side in one currency
         _f("EWJ", "Japón (USD)", "USD"), _f("EWY", "Corea (USD)", "USD"), _f("EWT", "Taiwán (USD)", "USD"), _f("EWA", "Australia (USD)", "USD"),
         _f("INDA", "India (USD)", "USD"), _f("EWS", "Singapur (USD)", "USD"), _f("AAXJ", "Asia ex Japón (USD)", "USD"),
         _s("2330.TW", "TSMC", "TWD", "Semiconductores"), _s("005930.KS", "Samsung Electronics", "KRW", "Semiconductores"),
         _s("000660.KS", "SK Hynix", "KRW", "Semiconductores"), _s("7203.T", "Toyota", "JPY", "Automóvil"), _s("6758.T", "Sony", "JPY", "Consumo"),
         _s("8306.T", "Mitsubishi UFJ", "JPY", "Bancos"), _s("8035.T", "Tokyo Electron", "JPY", "Semiconductores"), _s("9984.T", "SoftBank Group", "JPY", "Inversión"),
         _s("6861.T", "Keyence", "JPY", "Industria"), _s("BHP.AX", "BHP", "AUD", "Minería"), _s("CBA.AX", "Commonwealth Bank", "AUD", "Bancos"),
         _s("RELIANCE.NS", "Reliance Industries", "INR", "Energía"), _s("HDFCBANK.NS", "HDFC Bank", "INR", "Bancos"), _s("INFY.NS", "Infosys", "INR", "Tecnología"),
         _s("D05.SI", "DBS", "SGD", "Bancos"),
         _x("JPY=X", "Yenes por dólar"), _x("KRW=X", "Wones por dólar"), _x("TWD=X", "Dólares taiwaneses por dólar"),
         _x("AUDUSD=X", "Dólares por dólar australiano"), _x("INR=X", "Rupias por dólar"),
     ],
     "rates": [("jp", "Japón", ("IRLTLT01JPM156N",)), ("kr", "Corea", ("IRLTLT01KRM156N",)), ("au", "Australia", ("IRLTLT01AUM156N",)),
               ("in", "India", ("INDIRLTLT01STM",))]},
    {"id": "cn", "name": "CN", "lead": "000300.SS", "ccy": "CNY",
     "items": [
         _i("000300.SS", "CSI 300", "CNY"), _i("000001.SS", "Shanghái Composite", "CNY"), _i("399001.SZ", "Shenzhen Component", "CNY"),
         _i("399006.SZ", "ChiNext", "CNY"), _i("^HSI", "Hang Seng (Hong Kong)", "HKD"), _i("^HSCE", "Hang Seng China Enterprises", "HKD"),
         _f("MCHI", "China amplio (USD)", "USD"), _f("FXI", "China gran capitalización (USD)", "USD"), _f("KWEB", "Internet chino (USD)", "USD"),
         _f("ASHR", "Acciones A, CSI 300 (USD)", "USD"), _f("3033.HK", "Hang Seng Tech", "HKD"),
         _s("0700.HK", "Tencent", "HKD", "Internet"), _s("9988.HK", "Alibaba", "HKD", "Internet"), _s("1810.HK", "Xiaomi", "HKD", "Consumo"),
         _s("3690.HK", "Meituan", "HKD", "Internet"), _s("1211.HK", "BYD", "HKD", "Automóvil"), _s("300750.SZ", "CATL", "CNY", "Baterías"),
         _s("600519.SS", "Kweichow Moutai", "CNY", "Consumo"), _s("1398.HK", "ICBC", "HKD", "Bancos"), _s("0939.HK", "China Construction Bank", "HKD", "Bancos"),
         _s("0981.HK", "SMIC", "HKD", "Semiconductores"), _s("9618.HK", "JD.com", "HKD", "Internet"), _s("0883.HK", "CNOOC", "HKD", "Energía"),
         _s("2318.HK", "Ping An", "HKD", "Seguros"), _s("688256.SS", "Cambricon", "CNY", "Semiconductores"),
         _x("CNY=X", "Yuanes por dólar"), _x("HKD=X", "Dólares de Hong Kong por dólar"), _x("EURCNY=X", "Yuanes por euro"),
     ],
     "rates": []},
    {"id": "es", "name": "España", "lead": "^IBEX", "ccy": "EUR",
     "items": [
         _i("^IBEX", "IBEX 35", "EUR"), _f("EWP", "España (USD)", "USD"),
         _s("ITX.MC", "Inditex", "EUR", "Consumo"), _s("SAN.MC", "Banco Santander", "EUR", "Bancos"), _s("IBE.MC", "Iberdrola", "EUR", "Utilities"),
         _s("BBVA.MC", "BBVA", "EUR", "Bancos"), _s("CABK.MC", "CaixaBank", "EUR", "Bancos"), _s("AENA.MC", "Aena", "EUR", "Infraestructuras"),
         _s("FER.MC", "Ferrovial", "EUR", "Infraestructuras"), _s("AMS.MC", "Amadeus", "EUR", "Tecnología"), _s("TEF.MC", "Telefónica", "EUR", "Telecos"),
         _s("REP.MC", "Repsol", "EUR", "Energía"), _s("ACS.MC", "ACS", "EUR", "Infraestructuras"), _s("CLNX.MC", "Cellnex", "EUR", "Telecos"),
         _s("ELE.MC", "Endesa", "EUR", "Utilities"), _s("NTGY.MC", "Naturgy", "EUR", "Utilities"), _s("SAB.MC", "Banco Sabadell", "EUR", "Bancos"),
         _s("BKT.MC", "Bankinter", "EUR", "Bancos"), _s("IAG.MC", "IAG", "EUR", "Transporte"), _s("IDR.MC", "Indra", "EUR", "Defensa y tecnología"),
         _s("MAP.MC", "Mapfre", "EUR", "Seguros"), _s("GRF.MC", "Grifols", "EUR", "Salud"), _s("RED.MC", "Redeia", "EUR", "Utilities"),
         _s("MTS.MC", "ArcelorMittal", "EUR", "Materiales"), _s("SLR.MC", "Solaria", "EUR", "Renovables"),
         _x("EURUSD=X", "Dólares por euro"),
     ],
     "rates": [("es", "España", ("IRLTLT01ESM156N",)), ("de", "Alemania", ("IRLTLT01DEM156N",))]},
]

INFO = ("marketCap", "trailingPE", "forwardPE", "dividendYield", "priceToBook")


def symbols() -> list:
    out = []
    for r in REGIONS:
        for it in r["items"]:
            if it["sym"] not in out:
                out.append(it["sym"])
    return out


def window_changes_of(s, qs, ys):
    from live.snapshot import window_changes
    return window_changes(s, qs, ys)


def record(it: dict, df: pd.DataFrame, today: dt.date, qs: dt.date, ys: dt.date, basket_w=None) -> dict | None:
    """One index, fund, stock or exchange rate: last close, changes for every window, distance to the 200-day average and to the
    52-week high, volatility, correlation with the AI basket, weekly closes since late 2022 and the last 70 daily closes."""
    from live.snapshot import daily_tail, vs_ma200, weekly
    df = df[df.index.date < today]
    col = "Adj Close" if "Adj Close" in df and df["Adj Close"].notna().sum() > 30 else "Close"
    s, close = df[col].dropna(), df["Close"].dropna()
    if len(s) < 30:
        return None
    w = weekly_returns(s)
    hl = high_low(s)
    rec = {"sym": it["sym"], "name": it["name"], "grp": it["grp"], "ccy": it["ccy"], "last": _r(close.iloc[-1], 4),
           "last_date": close.index[-1].strftime("%Y-%m-%d"), "ch": window_changes_of(s, qs, ys), "ma200": vs_ma200(s),
           "dd": hl["from_hi"], "hi_date": hl["hi_date"], "vol": annual_vol(w), "weekly": weekly(s), "daily": daily_tail(s, 70)}
    if it.get("sector"):
        rec["sector"] = it["sector"]
    if basket_w is not None and len(basket_w):
        rec["c52"] = rel_stats(w, basket_w, 52)["corr"]
    return rec


def yahoo_numbers(sym: str, errors: list, getter=None) -> dict:
    if getter is None:
        from live.extra import yahoo_info as getter
    return getter(sym, INFO, errors)


def build(prices: dict, today: dt.date, qs: dt.date, ys: dt.date, errors: list, basket_w=None, fred_fetch=None,
          info_getter=None, info_budget_s: float = 240.0) -> dict:
    """The `regions` block of latest.json. `prices` maps Yahoo symbol -> frame with Close (and Adj Close) columns."""
    out, info_cache, t0 = {}, {}, time.monotonic()
    rate_cache = {}
    for r in REGIONS:
        items = []
        for it in r["items"]:
            df = prices.get(it["sym"])
            if df is None or not len(df):
                errors.append(f"regions {r['id']}: no prices {it['sym']}")
                continue
            try:
                rec = record(it, df, today, qs, ys, basket_w)
            except Exception as e:
                errors.append(f"regions {r['id']} {it['sym']}: {type(e).__name__}")
                continue
            if rec is None:
                errors.append(f"regions {r['id']}: too few closes {it['sym']}")
                continue
            if it["grp"] == "stock":
                if it["sym"] not in info_cache:
                    if time.monotonic() - t0 < info_budget_s:
                        info_cache[it["sym"]] = yahoo_numbers(it["sym"], errors, info_getter)
                    else:
                        info_cache[it["sym"]] = {}
                        errors.append(f"regions: no time left for valuation of {it['sym']}")
                info = info_cache[it["sym"]]
                rec["pe"] = _r(info.get("trailingPE"), 1)
                rec["fpe"] = _r(info.get("forwardPE"), 1)
                rec["pb"] = _r(info.get("priceToBook"), 2)
                dy = info.get("dividendYield")
                rec["dy"] = None if dy is None else _r(dy, 2)      # yfinance 1.x gives this one in per cent already
                rec["mcap"] = info.get("marketCap")
            items.append(rec)
        stocks = [x for x in items if x["grp"] == "stock"]
        above = [x for x in stocks if x.get("ma200") is not None]
        pes = sorted(x["pe"] for x in stocks if x.get("pe") is not None and 0 < x["pe"] < 200)
        rates = []
        for key, name, ids in r["rates"]:
            if fred_fetch is None:
                break
            if key not in rate_cache:
                sid, s = first_series(ids, fred_fetch)
                rate_cache[key] = (sid, s)
            sid, s = rate_cache[key]
            if s is None:
                errors.append(f"regions {r['id']}: no 10-year yield for {key}")
                continue
            s = s.dropna()
            m = s.resample("ME").last().dropna()
            rates.append({"key": key, "name": name, "id": sid, "last": _r(s.iloc[-1], 3), "date": s.index[-1].strftime("%Y-%m"),
                          "y1": _r(s.iloc[-1] - s.iloc[-13], 3) if len(s) > 12 else None,
                          "monthly": [[d.strftime("%Y-%m"), _r(v, 3)] for d, v in m["2022-11-01":].items()]})
        out[r["id"]] = {"name": r["name"], "lead": r["lead"], "items": items,
                        "breadth": {"n": len(above), "above": sum(1 for x in above if x["ma200"] > 0)},
                        "pe_median": _r(pes[len(pes) // 2] if len(pes) % 2 else (pes[len(pes) // 2 - 1] + pes[len(pes) // 2]) / 2, 1) if pes else None,
                        "rates": rates}
    return out
