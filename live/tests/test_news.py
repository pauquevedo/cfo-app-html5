import datetime as dt
import time

from live.news import classify, collect, merge, split_gnews_title

NOW = dt.datetime(2026, 12, 8, 12, tzinfo=dt.timezone.utc)


def entry(title, hours_ago, link, summary=""):
    t = (NOW - dt.timedelta(hours=hours_ago)).timetuple()
    return {"title": title, "link": link, "summary": summary, "published_parsed": time.struct_time(t)}


def test_ai_chain_items_are_kept_and_tagged():
    c = classify("Nvidia supplier SK Hynix raises HBM prices as AI demand grows", "", "CNBC Technology")
    assert c and c["layer"] == "Chips" and c["region"] == "Asia ex-CN"
    c = classify("CoreWeave prices $2bn bond to fund AI data centers", "", "CNBC Technology")
    assert c and c["layer"] == "Infrastructure" and c["fin"] and c["region"] == "US"


def test_off_topic_items_are_dropped():
    assert classify("Apple unveils new iPhone colours", "", "CNBC Technology") is None
    assert classify("Fed announces board meeting schedule", "", "Federal Reserve") is None


def test_google_news_title_split_keeps_publisher():
    assert split_gnews_title("Oracle raises $18bn in debt - Reuters", "Google News · AI debt") == ("Oracle raises $18bn in debt", "Reuters")
    assert split_gnews_title("A - B", "CNBC Technology") == ("A - B", None)


def test_collect_survives_a_failing_feed_and_merge_dedups():
    feeds = [("Bad", "x", 1.0), ("CNBC Technology", "y", 1.0)]
    def fetcher(name, url):
        if name == "Bad":
            raise TimeoutError()
        return [entry("Microsoft lifts AI data center capex guidance", 3, "https://a/1"),
                entry("Microsoft lifts AI data-center capex guidance again", 5, "https://a/2"),
                entry("Apple unveils new iPhone", 2, "https://a/3")]
    items, status = collect(NOW, feeds, fetcher)
    assert status[0]["ok"] is False and status[1]["kept"] == 2
    merged = merge([], items)
    assert len(merged) == 1 and merged[0]["link"] == "https://a/1"
    assert len(merge(merged, items)) == 1


def test_low_quality_publishers_rank_below_known_ones():
    feeds = [("Google News · AI debt", "x", 1.0)]
    def fetcher(name, url):
        return [entry("Oracle sells $18bn of bonds to fund AI data centers - Reuters", 3, "https://r/1"),
                entry("Meta data center developer seeks $1.5bn debt for AI campus - Coinpaper", 3, "https://c/1")]
    items, _ = collect(NOW, feeds, fetcher)
    by = {i["source"]: i for i in items}
    assert by["Reuters"]["tier"] == 1 and by["Coinpaper"]["tier"] == 3
    assert by["Reuters"]["rel"] > by["Coinpaper"]["rel"]
