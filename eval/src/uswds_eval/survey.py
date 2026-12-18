"""Surveys the USWDS showcase sites: which are reachable, which use USWDS (and which version), and
which components they use. Visits each homepage plus up to two same-site linked pages, one page at a
time, respecting robots.txt. Saves rendered HTML snapshots for later snippet extraction.

Historical (D9): produced realworld/survey.json and the snapshots crawl, alerts and class-audit read. Not part of
the current pipeline (docs/DEPLOYMENT.md).

Usage (from eval/):
    uv run survey                 # all sites
    uv run survey --limit 3       # first 3 sites, to try it out
"""

import argparse
import contextlib
import json
import re
import time
import urllib.robotparser
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path
from urllib.parse import urljoin, urlparse

import httpx
from playwright.sync_api import Browser, Error, Page, Response, sync_playwright

from .paths import EVAL_DIR

REALWORLD_DIR = EVAL_DIR / "realworld"
SITES_JSON = REALWORLD_DIR / "showcase-sites.json"
RAW_DIR = REALWORLD_DIR / "raw"

USER_AGENT_TOKEN = "uswds-eval-survey"
USER_AGENT_SUFFIX = f" {USER_AGENT_TOKEN}/0.1 (student research survey of USWDS usage)"
PAGE_TIMEOUT_MS = 30_000
LOAD_GRACE_MS = 10_000  # how long to wait for `load` after the DOM is ready
SETTLE_MS = 1_500  # let USWDS JavaScript finish initializing after load
PAUSE_S = 1.0  # between page loads
LINKED_PAGES = 2

VERSION_RE = re.compile(r"uswds\s+(?:@version\s+)?v?(\d+\.\d+\.\d+)", re.IGNORECASE)
SKIP_LINK_RE = re.compile(r"\.(pdf|docx?|xlsx?|pptx?|zip|csv|txt|xml|json|jpe?g|png|gif|svg|mp[34])$", re.IGNORECASE)

# Component "block" classes on the page (usa-foo, not usa-foo__bar or usa-foo--baz), with counts.
_COMPONENTS_JS = """() => {
  const counts = {};
  for (const el of document.querySelectorAll('[class*="usa-"]')) {
    for (const c of el.classList) {
      if (/^usa-[a-z0-9-]+$/.test(c) && !c.includes('--')) counts[c] = (counts[c] || 0) + 1;
    }
  }
  return { counts, usaElements: document.querySelectorAll('[class*="usa-"]').length };
}"""

# Candidate links for the two extra pages: prefer the primary nav, then main content.
_LINKS_JS = """() => {
  const pick = (sel) => [...document.querySelectorAll(sel)].map((a) => a.href);
  return [...pick('.usa-nav a[href], nav a[href]'), ...pick('main a[href]'), ...pick('a[href]')];
}"""


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:60]


class RobotsCache:
    def __init__(self, client: httpx.Client) -> None:
        self._client = client
        self._parsers: dict[str, urllib.robotparser.RobotFileParser | None] = {}

    def allowed(self, url: str) -> bool:
        origin = f"{urlparse(url).scheme}://{urlparse(url).netloc}"
        if origin not in self._parsers:
            parser: urllib.robotparser.RobotFileParser | None = urllib.robotparser.RobotFileParser()
            try:
                response = self._client.get(f"{origin}/robots.txt")
                if response.status_code == 200:
                    parser.parse(response.text.splitlines())
                else:
                    parser = None  # no robots.txt (or unreadable): treat as allowed
            except httpx.HTTPError:
                parser = None
            self._parsers[origin] = parser
        parser = self._parsers[origin]
        return parser is None or parser.can_fetch(USER_AGENT_TOKEN, url)


def _visit(browser: Browser, user_agent: str, url: str, snapshot: Path) -> dict:
    """Loads one page and returns what it found. Never raises for page-level failures."""
    context = browser.new_context(user_agent=user_agent)
    # Keep the visit light: skip images, media and fonts (the DOM and CSS are all we need).
    context.route(
        "**/*",
        lambda route: route.abort() if route.request.resource_type in {"image", "media", "font"} else route.continue_(),
    )
    page: Page = context.new_page()
    versions: set[str] = set()

    def on_response(response: Response) -> None:
        if "text/css" in (response.headers.get("content-type") or ""):
            # Search the whole file: sites that bundle USWDS into their own stylesheet keep the
            # banner somewhere in the middle (and sometimes without a version number).
            with contextlib.suppress(Error):  # body unavailable (e.g. redirect or aborted)
                versions.update(VERSION_RE.findall(response.text()))

    page.on("response", on_response)
    record: dict = {"url": url}
    try:
        response = page.goto(url, timeout=PAGE_TIMEOUT_MS, wait_until="domcontentloaded")
        # Some pages never fire `load` (long-polling, slow third-party scripts); use what has rendered.
        with contextlib.suppress(Error):
            page.wait_for_load_state("load", timeout=LOAD_GRACE_MS)
        page.wait_for_timeout(SETTLE_MS)
        record["status"] = response.status if response else None
        record["final_url"] = page.url
        components = page.evaluate(_COMPONENTS_JS)
        record["usa_elements"] = components["usaElements"]
        record["components"] = dict(sorted(components["counts"].items(), key=lambda kv: -kv[1]))
        record["uswds_versions"] = sorted(versions)
        record["links"] = page.evaluate(_LINKS_JS)
        snapshot.parent.mkdir(parents=True, exist_ok=True)
        snapshot.write_text(page.content())
        record["snapshot"] = str(snapshot.relative_to(REALWORLD_DIR))
    except Error as exc:
        record["error"] = str(exc).splitlines()[0][:200]
    finally:
        context.close()
    return record


def _pick_links(home: dict, robots: RobotsCache) -> list[str]:
    base = urlparse(home.get("final_url") or home["url"])
    picked: list[str] = []
    seen = {base._replace(fragment="", query="").geturl().rstrip("/")}
    for href in home.get("links", []):
        parsed = urlparse(urljoin(home.get("final_url") or home["url"], href))
        if parsed.scheme not in {"http", "https"} or parsed.netloc != base.netloc:
            continue
        clean = parsed._replace(fragment="", query="").geturl().rstrip("/")
        if clean in seen or SKIP_LINK_RE.search(parsed.path) or not robots.allowed(clean):
            continue
        seen.add(clean)
        picked.append(clean)
        if len(picked) == LINKED_PAGES:
            break
    return picked


def survey_site(browser: Browser, user_agent: str, robots: RobotsCache, site: dict) -> dict:
    slug = _slug(site["name"])
    result: dict = {"name": site["name"], "url": site["url"], "pages": []}
    if not robots.allowed(site["url"]):
        result["skipped"] = "disallowed by robots.txt"
        return result
    home = _visit(browser, user_agent, site["url"], RAW_DIR / slug / "0-home.html")
    result["pages"].append(home)
    if "error" not in home:
        for i, link in enumerate(_pick_links(home, robots), start=1):
            time.sleep(PAUSE_S)
            result["pages"].append(_visit(browser, user_agent, link, RAW_DIR / slug / f"{i}.html"))
    for page in result["pages"]:
        page.pop("links", None)  # only needed for picking pages
    ok = [p for p in result["pages"] if "error" not in p]
    result["uses_uswds"] = any(p.get("usa_elements", 0) >= 5 for p in ok)
    result["uswds_versions"] = sorted({v for p in ok for v in p.get("uswds_versions", [])})
    totals: Counter[str] = Counter()
    for p in ok:
        totals.update(p.get("components", {}))
    result["components"] = dict(totals.most_common())
    return result


def _summary(results: list[dict]) -> str:
    reachable = [r for r in results if any("error" not in p for p in r["pages"])]
    uses = [r for r in reachable if r.get("uses_uswds")]
    major = Counter(v.split(".")[0] for r in uses for v in r["uswds_versions"][:1])
    unknown = sum(1 for r in uses if not r["uswds_versions"])
    sites_with: Counter[str] = Counter(c for r in uses for c in r["components"])
    lines = [
        "# USWDS showcase survey",
        "",
        f"- Sites surveyed: {len(results)}",
        f"- Reachable: {len(reachable)}",
        f"- Use USWDS (5+ usa- elements on a page): {len(uses)}",
        "- USWDS major version (from stylesheet banner): "
        + ", ".join(f"v{k}: {n}" for k, n in sorted(major.items()))
        + f", not detected: {unknown}",
        "",
        "## Components: number of USWDS sites using each",
        "",
        "| Component | Sites |",
        "|---|---|",
        *(f"| {c} | {n} |" for c, n in sites_with.most_common(40)),
        "",
        "## Sites",
        "",
        "| Site | Uses USWDS | Version | Pages OK | Problem |",
        "|---|---|---|---|---|",
    ]
    for r in results:
        ok = sum("error" not in p for p in r["pages"])
        problem = r.get("skipped") or next((p["error"] for p in r["pages"] if "error" in p), "")
        versions = ", ".join(r.get("uswds_versions", [])) or "-"
        lines.append(
            f"| [{r['name']}]({r['url']}) | {'yes' if r.get('uses_uswds') else 'no'} "
            f"| {versions} | {ok}/{len(r['pages'])} | {problem.replace('|', '/')} |"
        )
    return "\n".join(lines) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--limit", type=int, help="Survey only the first N sites")
    args = parser.parse_args()

    sites = [s for s in json.loads(SITES_JSON.read_text())["sites"] if "skip" not in s][: args.limit]
    results: list[dict] = []
    out_json = REALWORLD_DIR / "survey.json"
    with sync_playwright() as playwright, httpx.Client(timeout=15, follow_redirects=True) as client:
        browser = playwright.chromium.launch()
        user_agent = browser.new_page().evaluate("navigator.userAgent") + USER_AGENT_SUFFIX
        client.headers["User-Agent"] = user_agent
        robots = RobotsCache(client)
        for i, site in enumerate(sites, start=1):
            result = survey_site(browser, user_agent, robots, site)
            results.append(result)
            pages_ok = sum("error" not in p for p in result["pages"])
            versions = ", ".join(result.get("uswds_versions", []))
            status = f"{pages_ok}/{len(result['pages'])} pages, uses USWDS: {result.get('uses_uswds')} {versions}"
            print(f"[{i}/{len(sites)}] {site['name']}: {status}", flush=True)
            # Write as we go, so a long run can be inspected or resumed by hand.
            out_json.write_text(json.dumps({"surveyed": datetime.now(UTC).isoformat(), "results": results}, indent=2))
            time.sleep(PAUSE_S)
        browser.close()
    (REALWORLD_DIR / "survey.md").write_text(_summary(results))
    print(f"\nWrote {out_json} and {REALWORLD_DIR / 'survey.md'}")


if __name__ == "__main__":
    main()
