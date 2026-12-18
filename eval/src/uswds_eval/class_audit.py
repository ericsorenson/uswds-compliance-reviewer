"""Counts how the showcase sites' `usa-` classes compare with USWDS 3: current, deprecated (removed in
2.0 or 3.0) or unknown (never a USWDS class). Uses the same class lists as the extension's rules and
the rendered snapshots saved by `uv run survey`; no network access.

Historical (D20): produced realworld/class-audit.{json,md}. Not part of the current pipeline (docs/DEPLOYMENT.md).

Usage (from eval/):
    uv run class-audit     # writes realworld/class-audit.json and realworld/class-audit.md
"""

import json
import re
from collections import Counter
from html.parser import HTMLParser

from .paths import EXTENSION_DIR
from .survey import RAW_DIR, REALWORLD_DIR

RULES_DIR = EXTENSION_DIR / "src/rules"
KNOWN = set(json.loads((RULES_DIR / "known-classes.json").read_text())["classes"])
DEPRECATED: dict[str, dict] = json.loads((RULES_DIR / "deprecated-classes.json").read_text())["classes"]
USA_CLASS = re.compile(r"^usa-[a-zA-Z0-9_-]+$")


class _ClassCollector(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.classes: Counter[str] = Counter()  # class -> number of elements using it

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        for name, value in attrs:
            if name == "class" and value:
                self.classes.update({c for c in value.split() if USA_CLASS.match(c)})


def _survey_snapshots(site_dir) -> list:
    """The survey's pages (0-home.html, 1.html, 2.html), not the crawl's c01.html… saved later in the same folder:
    the audit's cited numbers (D20) come from the survey's pages only."""
    return list(site_dir.glob("[0-9]*.html"))


def audit_site(site_dir) -> dict:
    classes: Counter[str] = Counter()
    for snapshot in sorted(_survey_snapshots(site_dir)):
        collector = _ClassCollector()
        collector.feed(snapshot.read_text(errors="replace"))
        classes.update(collector.classes)
    deprecated = {c: n for c, n in classes.items() if c in DEPRECATED}
    unknown = {c: n for c, n in classes.items() if c not in KNOWN and c not in DEPRECATED}
    return {
        "site": site_dir.name,
        "pages": len(_survey_snapshots(site_dir)),
        "usa_classes": len(classes),
        "deprecated": dict(sorted(deprecated.items(), key=lambda kv: -kv[1])),
        "unknown": dict(sorted(unknown.items(), key=lambda kv: -kv[1])),
    }


def _summary(sites: list[dict]) -> str:
    uswds = [s for s in sites if s["usa_classes"]]
    legacy = [s for s in uswds if s["deprecated"]]
    by_version = Counter(DEPRECATED[c]["removedIn"] for s in uswds for c in s["deprecated"])
    deprecated_sites = Counter(c for s in uswds for c in s["deprecated"])
    unknown_sites = Counter(c for s in uswds for c in s["unknown"])
    deprecated_elements = sum(n for s in uswds for n in s["deprecated"].values())
    lines = [
        "# Class audit of the showcase snapshots",
        "",
        "Each site's `usa-` classes (homepage plus up to two linked pages, as rendered during the survey),",
        "checked against the extension's USWDS 3 class list and its list of classes removed in 2.0 or 3.0.",
        "Counts are by distinct class per site unless they say elements.",
        "",
        f"- Sites with any `usa-` class: {len(uswds)}",
        f"- Sites using at least one deprecated class: {len(legacy)}",
        f"- Distinct deprecated classes per site, summed: {sum(len(s['deprecated']) for s in uswds)} "
        f"({', '.join(f'removed in {v}: {n}' for v, n in sorted(by_version.items()))})",
        f"- Elements with a deprecated class: {deprecated_elements}",
        f"- Sites using at least one unknown (never-USWDS) class: {sum(1 for s in uswds if s['unknown'])}",
        "",
        "## Most widespread deprecated classes",
        "",
        "| Class | Sites | Replacement |",
        "|---|---|---|",
        *(
            f"| `{c}` | {n} | {DEPRECATED[c].get('replacement') or '(none documented)'} |"
            for c, n in deprecated_sites.most_common(20)
        ),
        "",
        "## Most widespread unknown classes",
        "",
        "Typos, site-specific classes using the reserved `usa-` prefix, and classes from other versions or",
        "forks that aren't in the deprecated list.",
        "",
        "| Class | Sites |",
        "|---|---|",
        *(f"| `{c}` | {n} |" for c, n in unknown_sites.most_common(20)),
    ]
    return "\n".join(lines) + "\n"


def main() -> None:
    sites = [audit_site(d) for d in sorted(p for p in RAW_DIR.iterdir() if p.is_dir())]
    (REALWORLD_DIR / "class-audit.json").write_text(json.dumps({"sites": sites}, indent=2) + "\n")
    (REALWORLD_DIR / "class-audit.md").write_text(_summary(sites))
    print(_summary(sites))


if __name__ == "__main__":
    main()
