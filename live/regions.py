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
         _i("^STOXX50E", "Euro Stoxx 50", "EUR"), _i("^STOXX", "STOXX Europe 600", "EUR"), _i("^GDAXI", "DAX (Germany)", "EUR"),
         _i("^FCHI", "CAC 40 (France)", "EUR"), _i("FTSEMIB.MI", "FTSE MIB (Italy)", "EUR"), _i("^AEX", "AEX (Netherlands)", "EUR"),
         _i("^IBEX", "IBEX 35 (Spain)", "EUR"),
         # STOXX Europe 600 sector funds (iShares, Xetra)
         _f("EXV1.DE", "Banks", "EUR"), _f("EXH5.DE", "Insurance", "EUR"), _f("EXV3.DE", "Technology", "EUR"), _f("EXV4.DE", "Health care", "EUR"),
         _f("EXH4.DE", "Industrials", "EUR"), _f("EXH1.DE", "Oil and gas", "EUR"), _f("EXH9.DE", "Utilities", "EUR"),
         _f("EXV6.DE", "Basic resources", "EUR"), _f("EXV5.DE", "Autos", "EUR"), _f("EXV2.DE", "Telecoms", "EUR"),
         _f("EXH3.DE", "Food and beverages", "EUR"),
         _s("ASML.AS", "ASML", "EUR", "Technology"), _s("SAP.DE", "SAP", "EUR", "Technology"), _s("MC.PA", "LVMH", "EUR", "Consumer"),
         _s("NOVO-B.CO", "Novo Nordisk", "DKK", "Health care"), _s("SIE.DE", "Siemens", "EUR", "Industrials"), _s("TTE.PA", "TotalEnergies", "EUR", "Energy"),
         _s("ALV.DE", "Allianz", "EUR", "Insurance"), _s("SU.PA", "Schneider Electric", "EUR", "Industrials"), _s("AIR.PA", "Airbus", "EUR", "Industrials"),
         _s("DTE.DE", "Deutsche Telekom", "EUR", "Telecoms"), _s("SAN.MC", "Banco Santander", "EUR", "Banks"), _s("RMS.PA", "Hermès", "EUR", "Consumer"),
         _s("OR.PA", "L'Oréal", "EUR", "Consumer"), _s("ENEL.MI", "Enel", "EUR", "Utilities"), _s("UCG.MI", "UniCredit", "EUR", "Banks"),
         _s("RHM.DE", "Rheinmetall", "EUR", "Defence"),
         _x("EURUSD=X", "Dollars per euro"), _x("EURGBP=X", "Pounds per euro"), _x("EURCHF=X", "Swiss francs per euro"),
     ],
     "rates": [("de", "Germany", ("IRLTLT01DEM156N",)), ("fr", "France", ("IRLTLT01FRM156N",)), ("it", "Italy", ("IRLTLT01ITM156N",)),
               ("es", "Spain", ("IRLTLT01ESM156N",)), ("nl", "Netherlands", ("IRLTLT01NLM156N",))]},
    {"id": "apac", "name": "APAC ex CN", "lead": "^N225", "ccy": "",
     "items": [
         _i("^N225", "Nikkei 225 (Japan)", "JPY"), _i("^KS11", "KOSPI (Korea)", "KRW"), _i("^TWII", "Taiex (Taiwan)", "TWD"),
         _i("^AXJO", "ASX 200 (Australia)", "AUD"), _i("^NSEI", "Nifty 50 (India)", "INR"), _i("^STI", "STI (Singapore)", "SGD"),
         # country funds in dollars, so the regions can be set side by side in one currency
         _f("EWJ", "Japan (USD)", "USD"), _f("EWY", "Korea (USD)", "USD"), _f("EWT", "Taiwan (USD)", "USD"), _f("EWA", "Australia (USD)", "USD"),
         _f("INDA", "India (USD)", "USD"), _f("EWS", "Singapore (USD)", "USD"), _f("AAXJ", "Asia ex Japan (USD)", "USD"),
         _s("2330.TW", "TSMC", "TWD", "Semiconductors"), _s("005930.KS", "Samsung Electronics", "KRW", "Semiconductors"),
         _s("000660.KS", "SK Hynix", "KRW", "Semiconductors"), _s("7203.T", "Toyota", "JPY", "Autos"), _s("6758.T", "Sony", "JPY", "Consumer"),
         _s("8306.T", "Mitsubishi UFJ", "JPY", "Banks"), _s("8035.T", "Tokyo Electron", "JPY", "Semiconductors"), _s("9984.T", "SoftBank Group", "JPY", "Investment"),
         _s("6861.T", "Keyence", "JPY", "Industrials"), _s("BHP.AX", "BHP", "AUD", "Mining"), _s("CBA.AX", "Commonwealth Bank", "AUD", "Banks"),
         _s("RELIANCE.NS", "Reliance Industries", "INR", "Energy"), _s("HDFCBANK.NS", "HDFC Bank", "INR", "Banks"), _s("INFY.NS", "Infosys", "INR", "Technology"),
         _s("D05.SI", "DBS", "SGD", "Banks"),
         _x("JPY=X", "Yen per dollar"), _x("KRW=X", "Won per dollar"), _x("TWD=X", "Taiwan dollars per dollar"),
         _x("AUDUSD=X", "Dollars per Australian dollar"), _x("INR=X", "Rupees per dollar"),
     ],
     "rates": [("jp", "Japan", ("IRLTLT01JPM156N",)), ("kr", "Korea", ("IRLTLT01KRM156N",)), ("au", "Australia", ("IRLTLT01AUM156N",)),
               ("in", "India", ("INDIRLTLT01STM",))]},
    {"id": "cn", "name": "CN", "lead": "000001.SS", "ccy": "CNY",
     "items": [
         _i("000001.SS", "Shanghai Composite", "CNY"), _i("399001.SZ", "Shenzhen Component", "CNY"),
         _i("^HSI", "Hang Seng (Hong Kong)", "HKD"), _i("^HSCE", "Hang Seng China Enterprises", "HKD"),
         _f("MCHI", "China, broad (USD)", "USD"), _f("FXI", "China, large caps (USD)", "USD"), _f("KWEB", "China internet (USD)", "USD"),
         _f("ASHR", "China A shares, CSI 300 (USD)", "USD"), _f("3033.HK", "Hang Seng Tech", "HKD"),
         _s("0700.HK", "Tencent", "HKD", "Internet"), _s("9988.HK", "Alibaba", "HKD", "Internet"), _s("1810.HK", "Xiaomi", "HKD", "Consumer"),
         _s("3690.HK", "Meituan", "HKD", "Internet"), _s("1211.HK", "BYD", "HKD", "Autos"), _s("300750.SZ", "CATL", "CNY", "Batteries"),
         _s("600519.SS", "Kweichow Moutai", "CNY", "Consumer"), _s("1398.HK", "ICBC", "HKD", "Banks"), _s("0939.HK", "China Construction Bank", "HKD", "Banks"),
         _s("0981.HK", "SMIC", "HKD", "Semiconductors"), _s("9618.HK", "JD.com", "HKD", "Internet"), _s("0883.HK", "CNOOC", "HKD", "Energy"),
         _s("2318.HK", "Ping An", "HKD", "Insurance"), _s("688256.SS", "Cambricon", "CNY", "Semiconductors"),
         _x("CNY=X", "Yuan per dollar"), _x("HKD=X", "Hong Kong dollars per dollar"), _x("EURCNY=X", "Yuan per euro"),
     ],
     "rates": []},
    {"id": "es", "name": "Spain", "lead": "^IBEX", "ccy": "EUR",
     "items": [
         _i("^IBEX", "IBEX 35", "EUR"), _f("EWP", "Spain (USD)", "USD"),
         _s("ITX.MC", "Inditex", "EUR", "Consumer"), _s("SAN.MC", "Banco Santander", "EUR", "Banks"), _s("IBE.MC", "Iberdrola", "EUR", "Utilities"),
         _s("BBVA.MC", "BBVA", "EUR", "Banks"), _s("CABK.MC", "CaixaBank", "EUR", "Banks"), _s("AENA.MC", "Aena", "EUR", "Infrastructure"),
         _s("FER.MC", "Ferrovial", "EUR", "Infrastructure"), _s("AMS.MC", "Amadeus", "EUR", "Technology"), _s("TEF.MC", "Telefónica", "EUR", "Telecoms"),
         _s("REP.MC", "Repsol", "EUR", "Energy"), _s("ACS.MC", "ACS", "EUR", "Infrastructure"), _s("CLNX.MC", "Cellnex", "EUR", "Telecoms"),
         _s("ELE.MC", "Endesa", "EUR", "Utilities"), _s("NTGY.MC", "Naturgy", "EUR", "Utilities"), _s("SAB.MC", "Banco Sabadell", "EUR", "Banks"),
         _s("BKT.MC", "Bankinter", "EUR", "Banks"), _s("IAG.MC", "IAG", "EUR", "Transport"), _s("IDR.MC", "Indra", "EUR", "Defence and technology"),
         _s("MAP.MC", "Mapfre", "EUR", "Insurance"), _s("GRF.MC", "Grifols", "EUR", "Health care"), _s("RED.MC", "Redeia", "EUR", "Utilities"),
         _s("MTS.MC", "ArcelorMittal", "EUR", "Materials"), _s("SLR.MC", "Solaria", "EUR", "Renewables"),
         _x("EURUSD=X", "Dollars per euro"),
     ],
     "rates": [("es", "Spain", ("IRLTLT01ESM156N",)), ("de", "Germany", ("IRLTLT01DEM156N",))]},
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
