"""Deeper crawl of the showcase sites that have alerts, to find more real alerts (D21 slice).

Historical (D21): produced realworld/crawl.json. Not part of the current pipeline (docs/DEPLOYMENT.md).

The survey saw 3 pages per site; alerts cluster on specific pages (forms, status pages, announcements). This
visits up to MAX_PAGES same-site pages per alert-bearing site, breadth first, seeded with the links in the
pages the survey already saved (so no page is fetched twice). Same rules as the survey: robots.txt respected,
honest user agent, one page at a time with a pause, images/media/fonts not downloaded.

Usage (from eval/):
    uv run crawl                # all alert-bearing sites
    uv run crawl --limit 2      # first 2 sites, to try it out
Writes realworld/crawl.json (incrementally) and snapshots to realworld/raw/<site>/c<NN>.html.
"""

import argparse
import json
import time
from collections import deque
from html.parser import HTMLParser
from urllib.parse import urljoin, urlparse

import httpx
from playwright.sync_api import sync_playwright

from .survey import PAUSE_S, RAW_DIR, REALWORLD_DIR, SKIP_LINK_RE, USER_AGENT_SUFFIX, RobotsCache, _slug, _visit

MAX_PAGES = 25  # per site, including the survey's pages
CRAWL_JSON = REALWORLD_DIR / "crawl.json"


class _Links(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.hrefs: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "a":
            href = dict(attrs).get("href")
            if href:
                self.hrefs.append(href)


def _clean(url: str) -> str:
    return urlparse(url)._replace(fragment="", query="").geturl().rstrip("/")


def crawl_site(browser, user_agent: str, robots: RobotsCache, site: dict) -> list[dict]:
    done = [p for p in site["pages"] if "snapshot" in p]
    if not done:
        return []
    host = urlparse(done[0].get("final_url") or done[0]["url"]).netloc
    visited = {_clean(p.get("final_url") or p["url"]) for p in site["pages"]} | {
        _clean(p["url"]) for p in site["pages"]
    }
    queue: deque[str] = deque()
    for page in done:  # seed from the saved snapshots, offline
        parser = _Links()
        parser.feed((REALWORLD_DIR / page["snapshot"]).read_text(errors="replace"))
        base = page.get("final_url") or page["url"]
        queue.extend(urljoin(base, href) for href in parser.hrefs)

    records: list[dict] = []
    slug = _slug(site["name"])
    while queue and len(done) + len(records) < MAX_PAGES:
        url = queue.popleft()
        parsed = urlparse(url)
        clean = _clean(url)
        if parsed.scheme not in {"http", "https"} or parsed.netloc != host or clean in visited:
            continue
        visited.add(clean)
        if SKIP_LINK_RE.search(parsed.path) or not robots.allowed(clean):
            continue
        time.sleep(PAUSE_S)
        record = _visit(browser, user_agent, clean, RAW_DIR / slug / f"c{len(records) + 1:02}.html")
        queue.extend(urljoin(record.get("final_url") or clean, href) for href in record.pop("links", []))
        if record.get("final_url"):
            visited.add(_clean(record["final_url"]))
        records.append(record)
    return records


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--limit", type=int, help="Crawl only the first N alert-bearing sites")
    args = parser.parse_args()

    survey = json.loads((REALWORLD_DIR / "survey.json").read_text())["results"]
    sites = [r for r in survey if r.get("uses_uswds") and {"usa-alert", "usa-site-alert"} & set(r["components"])][
        : args.limit
    ]
    out = json.loads(CRAWL_JSON.read_text()) if CRAWL_JSON.exists() else {"sites": {}}
    with sync_playwright() as playwright, httpx.Client(timeout=15, follow_redirects=True) as client:
        browser = playwright.chromium.launch()
        user_agent = browser.new_page().evaluate("navigator.userAgent") + USER_AGENT_SUFFIX
        client.headers["User-Agent"] = user_agent
        robots = RobotsCache(client)
        for i, site in enumerate(sites, start=1):
            if site["name"] in out["sites"]:
                print(f"[{i}/{len(sites)}] {site['name']}: already crawled, skipping", flush=True)
                continue
            records = crawl_site(browser, user_agent, robots, site)
            out["sites"][site["name"]] = {"pages": records}
            ok = sum("error" not in r for r in records)
            alerts = sum(r.get("components", {}).get("usa-alert", 0) for r in records)
            print(
                f"[{i}/{len(sites)}] {site['name']}: {ok}/{len(records)} new pages, {alerts} alert elements", flush=True
            )
            CRAWL_JSON.write_text(json.dumps(out, indent=2) + "\n")  # resumable
        browser.close()
    print(f"\nWrote {CRAWL_JSON}")


if __name__ == "__main__":
    main()
