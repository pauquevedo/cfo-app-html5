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


def test_google_news_window_can_be_set():
    from live.news import gnews
    assert "when%3A30d" in gnews("Entravision", days=30)
    assert "when%3A14d" in gnews("Nvidia")


def test_company_feed_keeps_only_items_that_name_the_company():
    from live.news import collect_company
    def fetcher(name, url):
        return [entry("Entravision Reports Third Quarter 2026 Results - Business Wire", 30, "https://b/1"),
                entry("Nvidia falls again as AI doubts grow - Reuters", 2, "https://r/1"),
                entry("Smadex adds CTV measurement partner - AdExchanger", 50, "https://a/1"),
                entry("Entravision Communications (NYSE:EVC) Shares Gap Up - MarketBeat", 5, "https://m/1"),
                entry("Double-Digit Media Growth For Entravision In Q3 - Radio & Television Business Report", 60, "https://t/1"),
                entry("Entravision launches Reyna platform - scanx.trade", 70, "https://s/1")]
    items, status = collect_company(NOW, [("Google News · Entravision", "x", 1.0)], fetcher)
    assert [i["source"] for i in items] == ["MarketBeat", "Business Wire", "AdExchanger", "Radio & Television Business Report", "scanx.trade"]
    assert status[0]["kept"] == 5
    assert {i["source"]: i["tier"] for i in items}["Radio & Television Business Report"] == 1
    assert {i["source"]: i["tier"] for i in items}["scanx.trade"] == 3
    by = {i["source"]: i for i in items}
    assert by["MarketBeat"]["tier"] == 3 and by["Business Wire"]["tier"] == 1
    assert by["Business Wire"]["kind"] == "Results"


def test_collect_uses_the_feed_summary_to_classify_but_does_not_keep_it():
    def fetcher(name, url):
        return [entry("CoreWeave results beat expectations", 3, "https://a/9", summary="The company sold a $2bn bond to fund AI data centers, the publisher's own teaser text says.")]
    items, _ = collect(NOW, [("CNBC Technology", "y", 1.0)], fetcher)
    assert len(items) == 1 and items[0]["fin"]          # the summary is what makes it relevant
    assert "summary" not in items[0]                    # the publisher's text is not stored or passed on


def test_main_writes_no_publisher_summaries_even_from_an_older_archive(tmp_path, monkeypatch):
    import json
    from live import news
    old = [{"title": "Oracle raises $18bn in debt for AI data centers", "link": "https://o/1", "source": "Reuters", "via": None, "date": "2026-12-07T10:00Z",
            "summary": "A teaser written by the publisher that should not be passed on.", "layer": "Infrastructure", "region": "US", "fin": True, "rel": 3.0, "tier": 1}]
    (tmp_path / "news_archive.json").write_text(json.dumps(old))
    monkeypatch.setattr(news, "collect", lambda now: ([], []))
    monkeypatch.setattr(news, "collect_company", lambda now: ([], []))
    assert news.main(["x", str(tmp_path)]) == 0
    for name in ("news.json", "news_archive.json", "evc_news_archive.json"):
        assert "summary" not in (tmp_path / name).read_text() and "teaser" not in (tmp_path / name).read_text()
    assert json.loads((tmp_path / "news.json").read_text())["items"][0]["title"].startswith("Oracle raises")


def test_feed_image_is_kept_from_media_tags_enclosures_or_summary():
    from live.news import feed_image
    assert feed_image({"media_content": [{"url": "https://a.com/x.jpg", "medium": "image"}]}) == "https://a.com/x.jpg"
    assert feed_image({"media_thumbnail": [{"url": "https://a.com/t.jpg"}]}) == "https://a.com/t.jpg"
    assert feed_image({"enclosures": [{"href": "https://a.com/e.png", "type": "image/png"}]}) == "https://a.com/e.png"
    assert feed_image({"summary": '<p><img src="https://a.com/s.webp" width="600"></p>'}) == "https://a.com/s.webp"
    assert feed_image({"summary": '<img src="http://insecure.com/s.jpg">'}) is None  # only https images load on an https page
    assert feed_image({"enclosures": [{"href": "https://a.com/a.mp3", "type": "audio/mpeg"}]}) is None
    assert feed_image({}) is None


def test_og_image_is_read_from_the_article_head():
    from live.news import og_image
    html = '<html><head><meta property="og:image" content="https://cdn.site.com/pic.jpg"/></head></html>'
    assert og_image(html) == "https://cdn.site.com/pic.jpg"
    assert og_image('<meta content="https://cdn.site.com/b.jpg" name="twitter:image">') == "https://cdn.site.com/b.jpg"
    assert og_image('<html>no image</html>') is None


def test_collect_keeps_the_feed_image_on_the_item():
    def fetcher(name, url):
        e = entry("Nvidia GPU data center capex rises", 2, "https://cnbc.com/a")
        e["media_content"] = [{"url": "https://cnbc.com/a.jpg", "medium": "image"}]
        return [e]
    items, _ = collect(NOW, [("CNBC Technology", "y", 1.0)], fetcher)
    assert items and items[0]["img"] == "https://cnbc.com/a.jpg"


def test_add_images_fills_missing_ones_from_the_article_but_skips_google_redirects_and_caps_requests():
    from live.news import add_images
    items = [{"link": "https://news.google.com/rss/articles/x"}, {"link": "https://site.com/a"}, {"link": "https://site.com/b", "img": "https://site.com/b.jpg"}, {"link": "https://site.com/c"}]
    asked = []
    def getter(url):
        asked.append(url)
        if url.endswith("/c"): raise TimeoutError()
        return '<meta property="og:image" content="https://site.com/a.jpg">'
    add_images(items, getter, limit=5)
    assert asked == ["https://site.com/a", "https://site.com/c"]
    assert items[1]["img"] == "https://site.com/a.jpg" and "img" not in items[0] and "img" not in items[3]
    asked.clear(); items2 = [{"link": f"https://s.com/{i}"} for i in range(10)]
    add_images(items2, getter, limit=3)
    assert len(asked) == 3


def test_adtech_items_are_kept_tagged_by_company_and_topic():
    from live.news import collect_adtech
    def fetcher(name, url):
        return [entry("AppLovin beats estimates as in-app ad revenue jumps", 3, "https://adexchanger.com/a"),
                entry("The Trade Desk signs CTV deal with Disney", 5, "https://digiday.com/b"),
                entry("Recipe: the best summer salads", 2, "https://digiday.com/c"),
                entry("Google faces EU fine over ad tech business", 8, "https://adweek.com/d")]
    items, status = collect_adtech(NOW, [("AdExchanger", "x", 1.0)], fetcher)
    titles = [i["title"] for i in items]
    assert "Recipe: the best summer salads" not in titles and len(items) == 3
    app = next(i for i in items if i["title"].startswith("AppLovin"))
    assert app["co"] == "AppLovin" and app["topic"] == "Results"
    ttd = next(i for i in items if "Trade Desk" in i["title"])
    assert ttd["co"] == "The Trade Desk" and ttd["topic"] == "CTV"
    g = next(i for i in items if i["title"].startswith("Google"))
    assert g["topic"] == "Regulation and privacy" and status[0]["ok"]
