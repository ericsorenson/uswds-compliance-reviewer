"""Splits the showcase sites into test / dev / train, then extracts every alert from the survey snapshots.

Historical (D9): produced realworld/alerts.json and site-split.json. Not part of the current pipeline
(docs/DEPLOYMENT.md); `TYPES` is still used by alert-generate.

The split is by site (D9), made once for the whole project and before anyone looks at the extracted alerts:
each USWDS site is assigned by a seeded hash, stratified on whether the site has any alerts, so all three
splits get alert-bearing sites. Re-running gives the same split.

Alerts (`.usa-alert`, `.usa-site-alert`) are read from the rendered snapshots (the survey's, plus the deeper
crawl's when `uv run crawl` has run) with JavaScript and network access off. Identical alerts repeated
across a site's pages are kept once, listing every page.

Usage (from eval/):
    uv run alerts      # writes realworld/site-split.json, realworld/alerts.json, realworld/alerts.md
"""

import hashlib
import json
import re
from collections import Counter

from playwright.sync_api import sync_playwright

from .crawl import CRAWL_JSON
from .survey import REALWORLD_DIR, SITES_JSON, _slug

SPLIT_SEED = "uswds-eval-2026-12-11"
SPLIT_SHARES = {"test": 0.4, "dev": 0.2, "train": 0.4}
SITE_SPLIT_JSON = REALWORLD_DIR / "site-split.json"
ALERTS_JSON = REALWORLD_DIR / "alerts.json"
ALERTS_MD = REALWORLD_DIR / "alerts.md"
MAX_HTML = 6000  # characters of outerHTML kept per alert

TYPES = ("info", "warning", "error", "success", "emergency")
# USWDS 3/2 modifiers (usa-alert--error) and 1.x names (usa-alert-error).
_TYPE_RE = re.compile(r"^usa-(?:site-)?alert-{1,2}(" + "|".join(TYPES) + r")$")

_EXTRACT_JS = """() => {
  const clean = (s) => (s || '').replace(/\\s+/g, ' ').trim();
  const headings = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')];
  return [...document.querySelectorAll('.usa-alert, .usa-site-alert')]
    // A site alert wraps a .usa-alert; report the site alert once.
    .filter((el) => !(el.classList.contains('usa-alert') && el.closest('.usa-site-alert')))
    .map((el) => {
      const before = headings.filter((h) => !el.contains(h)
        && (h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING));
      const heading = el.querySelector('.usa-alert__heading');
      return {
        kind: el.classList.contains('usa-site-alert') ? 'site-alert' : 'alert',
        classes: [...el.classList, ...[...el.querySelectorAll('.usa-alert')].flatMap((a) => [...a.classList])],
        role: el.getAttribute('role') || el.querySelector('[role]')?.getAttribute('role') || null,
        hiddenAttr: el.hidden || el.closest('[hidden], [aria-hidden="true"]') !== null,
        heading: heading ? clean(heading.textContent) : null,
        text: clean(el.textContent),
        html: el.outerHTML,
        pageTitle: clean(document.title),
        precedingHeading: before.length ? clean(before[before.length - 1].textContent) : null,
      };
    });
}"""


def _bucket(name: str) -> float:
    digest = hashlib.sha256(f"{SPLIT_SEED}:{name}".encode()).hexdigest()
    return int(digest[:12], 16) / 16**12


def split_sites(results: list[dict]) -> dict[str, str]:
    """Site name -> split, stratified on whether the site has alerts."""
    uswds = [r for r in results if r.get("uses_uswds")]
    has_alerts = {r["name"] for r in uswds if {"usa-alert", "usa-site-alert"} & set(r["components"])}
    split: dict[str, str] = {}
    for stratum in (sorted(has_alerts), sorted({r["name"] for r in uswds} - has_alerts)):
        ordered = sorted(stratum, key=_bucket)
        cut_test = round(len(ordered) * SPLIT_SHARES["test"])
        cut_dev = cut_test + round(len(ordered) * SPLIT_SHARES["dev"])
        for i, name in enumerate(ordered):
            split[name] = "test" if i < cut_test else "dev" if i < cut_dev else "train"
    return dict(sorted(split.items()))


def alert_type(classes: list[str]) -> str | None:
    found = {m.group(1) for c in classes if (m := _TYPE_RE.match(c))}
    return found.pop() if len(found) == 1 else ("multiple" if found else None)


def extract(results: list[dict], split: dict[str, str]) -> list[dict]:
    # Survey pages, plus the deeper crawl of alert-bearing sites (`uv run crawl`) when it has run.
    crawled = json.loads(CRAWL_JSON.read_text())["sites"] if CRAWL_JSON.exists() else {}
    pages_by_site = {
        r["name"]: [p for p in [*r["pages"], *crawled.get(r["name"], {}).get("pages", [])] if "snapshot" in p]
        for r in results
        if r["name"] in split
    }
    alerts: dict[str, dict] = {}
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        context = browser.new_context(java_script_enabled=False)
        context.route("**/*", lambda route: route.abort())  # snapshots only; never touch the network
        for site, pages in pages_by_site.items():
            for page_info in pages:
                page = context.new_page()
                page.set_content((REALWORLD_DIR / page_info["snapshot"]).read_text(errors="replace"))
                found = page.evaluate(_EXTRACT_JS)
                page.close()
                for raw in found:
                    key = hashlib.sha1(f"{site}\n{raw['kind']}\n{sorted(raw['classes'])}\n{raw['text']}".encode())
                    alert_id = f"al-{key.hexdigest()[:10]}"
                    url = page_info.get("final_url") or page_info["url"]
                    if alert_id in alerts:
                        if url not in alerts[alert_id]["pages"]:
                            alerts[alert_id]["pages"].append(url)
                        continue
                    alerts[alert_id] = {
                        "id": alert_id,
                        "site": site,
                        "site_slug": _slug(site),
                        "split": split[site],
                        "pages": [url],
                        "page_title": raw["pageTitle"],
                        "preceding_heading": raw["precedingHeading"],
                        "kind": raw["kind"],
                        "type": alert_type(raw["classes"]),
                        "legacy_markup": any(re.match(r"^usa-(site-)?alert-[a-z]", c) for c in raw["classes"]),
                        "slim": any(c.endswith("--slim") or c.endswith("-slim") for c in raw["classes"]),
                        "role": raw["role"],
                        "hidden": raw["hiddenAttr"],
                        "heading": raw["heading"],
                        "text": raw["text"],
                        "html": raw["html"][:MAX_HTML],
                        "html_truncated": len(raw["html"]) > MAX_HTML,
                    }
        browser.close()
    # The same alert text on several sites is shared boilerplate (e.g. a feedback widget's hidden templates).
    # Copies in more than one split would leak between training and test, so it's marked; see `usable`.
    sites_by_text: dict[str, set[str]] = {}
    for alert in alerts.values():
        sites_by_text.setdefault(_normalize(alert["text"]), set()).add(alert["site"])
    for alert in alerts.values():
        shared = sites_by_text[_normalize(alert["text"])]
        alert["shared_across_sites"] = len(shared)
        # Shared boilerplate is only used for training (one copy is enough); everything else stays in its split.
        alert["usable"] = alert["split"] == "train" if len(shared) > 1 else True
    return sorted(alerts.values(), key=lambda a: (a["split"], a["site"], a["id"]))


def _normalize(text: str) -> str:
    return re.sub(r"[^a-z]+", " ", text.lower()).strip()


def _summary(split: dict[str, str], alerts: list[dict]) -> str:
    """Counts only. Test-split alert content is deliberately not printed here."""
    splits = ("test", "dev", "train")
    sites_per = Counter(split.values())
    alert_sites = {s: len({a["site"] for a in alerts if a["split"] == s}) for s in splits}
    lines = [
        "# Real-world alerts",
        "",
        "Alerts extracted from the survey snapshots (`uv run alerts`). Sites are split once for the whole project",
        f"(seed `{SPLIT_SEED}`, shares {SPLIT_SHARES}), stratified on whether a site has alerts.",
        "This summary has counts only, so test-split content isn't exposed while iterating.",
        "",
        "| Split | USWDS sites | Sites with alerts | Alerts | Site alerts | Hidden | Shared across sites | Usable |",
        "|---|---|---|---|---|---|---|---|",
    ]
    for s in splits:
        mine = [a for a in alerts if a["split"] == s]
        lines.append(
            f"| {s} | {sites_per[s]} | {alert_sites[s]} | {sum(a['kind'] == 'alert' for a in mine)} "
            f"| {sum(a['kind'] == 'site-alert' for a in mine)} | {sum(a['hidden'] for a in mine)} "
            f"| {sum(a['shared_across_sites'] > 1 for a in mine)} | {sum(a['usable'] for a in mine)} |"
        )
    lines += [
        "",
        "*Hidden*: in a hidden container (e.g. a form's error template). *Shared across sites*: the same text on",
        "two or more sites (boilerplate such as a feedback widget); only training uses those, so the same",
        "template can't appear in both training and test data. *Usable*: alerts left for the split's purpose.",
    ]
    lines += [
        "",
        "## Usable alerts by type (from the class)",
        "",
        "| Type | " + " | ".join(splits) + " |",
        "|---|---|---|---|",
    ]
    for t in (*TYPES, "multiple", None):
        counts = [sum(a["type"] == t and a["split"] == s and a["usable"] for a in alerts) for s in splits]
        if any(counts):
            lines.append(f"| {t or '(none)'} | " + " | ".join(map(str, counts)) + " |")
    return "\n".join(lines) + "\n"


def main() -> None:
    results = json.loads((REALWORLD_DIR / "survey.json").read_text())["results"]
    split = split_sites(results)
    SITE_SPLIT_JSON.write_text(
        json.dumps(
            {
                "description": "Project-wide split of USWDS showcase sites (D9). Made before any alert was extracted.",
                "seed": SPLIT_SEED,
                "shares": SPLIT_SHARES,
                "sites_source": str(SITES_JSON.relative_to(REALWORLD_DIR.parent)),
                "split": split,
            },
            indent=2,
        )
        + "\n"
    )
    alerts = extract(results, split)
    ALERTS_JSON.write_text(json.dumps({"alerts": alerts}, indent=2, ensure_ascii=False) + "\n")
    ALERTS_MD.write_text(_summary(split, alerts))
    print(_summary(split, alerts))


if __name__ == "__main__":
    main()
