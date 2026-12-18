"""Extracts the official USWDS component guidance into one citable list.

Source: the USWDS website repository (public domain, CC0), pinned to one commit so every citation
points at the exact text it came from. Each component has a `guidance/` folder with files like
`when-to-use.md`, `when-to-consider-something-else.md`, `usability.md` and `accessibility.md`; each
file is a list of items that start with a bold heading. Every item gets a stable id:
`<component>/<section>/<n>`, e.g. `alert/accessibility/2`.

Usage (from eval/):
    uv run guidance extract    # check out the pinned commit, write guidance/guidance.json
    uv run guidance report     # render guidance/classification.md from guidance.json + classification.json
    uv run guidance cite       # copy each issue's guidance citations from classification.json into taxonomy.json
"""

import argparse
import functools
import html
import json
import re
import subprocess
from collections import Counter
from pathlib import Path

from .paths import EVAL_DIR, TAXONOMY

REPO_URL = "https://github.com/uswds/uswds-site.git"
COMMIT = "af13d80f071c3d897bee422f51954d9d7d156474"  # Oct 19, 2026; built against @uswds/uswds 3.14.0

GUIDANCE_DIR = EVAL_DIR / "guidance"
CHECKOUT = GUIDANCE_DIR / ".uswds-site"  # gitignored
GUIDANCE_JSON = GUIDANCE_DIR / "guidance.json"
CLASSIFICATION_JSON = GUIDANCE_DIR / "classification.json"
CLASSIFICATION_MD = GUIDANCE_DIR / "classification.md"

# Section files in the order the website shows them; anything else in guidance/ is appended after.
SECTION_ORDER = ["when-to-use", "when-to-consider-something-else", "usability", "accessibility", "implementation"]

GROUPS = {
    "judgment": "Judgment, visible in one component snippet: the model's job",
    "code": "Checkable by code: the rules' job (extension rules or axe)",
    "page": "Needs the whole page or site: out of scope for snippet review",
    "not-checkable": "Not checkable from markup (visual design, research, process)",
}

# "- **Title.** Body" (most files) or "**Title.** Body" as a plain paragraph (a few files).
_ITEM_START = re.compile(r"^(?:- )?\*\*(.+?)\*\*\s*(.*)$")
_CODE_SPAN = re.compile(r"`([^`]+)`")


@functools.cache
def _guidance_items() -> dict[str, dict]:
    return {i["id"]: i for i in json.loads(GUIDANCE_JSON.read_text())["items"]}


def load_guidance(ids: tuple[str, ...] | list[str]) -> list[dict]:
    """The guidance items with these ids (as cited in checks.json and taxonomy.json), in that order. guidance.json
    is read once per process."""
    items = _guidance_items()
    return [{k: items[g][k] for k in ("id", "title", "text", "source")} for g in ids]


def _git(*args: str, cwd: Path | None = None) -> str:
    return subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


def checkout() -> Path:
    """A sparse checkout of the pinned commit (the component folders only)."""
    if not (CHECKOUT / ".git").exists():
        _git("clone", "--filter=blob:none", "--no-checkout", "--quiet", REPO_URL, str(CHECKOUT))
        _git("sparse-checkout", "set", "_components", cwd=CHECKOUT)
    try:
        _git("cat-file", "-e", f"{COMMIT}^{{commit}}", cwd=CHECKOUT)
    except subprocess.CalledProcessError:
        _git("fetch", "--quiet", "origin", COMMIT, cwd=CHECKOUT)
    _git("checkout", "--quiet", "--detach", COMMIT, cwd=CHECKOUT)
    return CHECKOUT


def _plain(markdown: str) -> str:
    """Markdown/Liquid/HTML to readable plain text (for the review page and prompts)."""
    # Code spans are kept verbatim (they often contain markup, like `<button type="button">`), so set
    # them aside before stripping HTML tags and put them back afterwards.
    spans: list[str] = []

    def keep(match: re.Match[str]) -> str:
        spans.append(match.group(1))
        return f"\x00{len(spans) - 1}\x00"

    text = _CODE_SPAN.sub(keep, markdown)
    text = re.sub(r"\{%.*?%\}|\{\{.*?\}\}", "", text, flags=re.DOTALL)
    text = re.sub(r"<[^>]+>", "", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)  # links: keep the text
    text = re.sub(r"\*\*", "", text)
    text = html.unescape(text)
    text = re.sub(r"\x00(\d+)\x00", lambda m: spans[int(m.group(1))], text)
    return re.sub(r"[ \t]+", " ", re.sub(r"\n\s*\n+", "\n", text)).strip()


def parse_items(markdown: str) -> list[tuple[str, str]]:
    """(title, body markdown) for each top-level bold item. An item runs until the next one, or until a
    non-indented line that isn't part of a list (a heading, a table, a Liquid tag)."""
    items: list[tuple[str, list[str]]] = []
    for line in markdown.splitlines():
        start = _ITEM_START.match(line)
        if start:
            items.append((start.group(1).strip(), [start.group(2)]))
        elif items and (not line.strip() or line[0].isspace()):
            items[-1][1].append(line)
        elif items and line.strip():
            items.append(("", []))  # sentinel: closes the current item; dropped below
    return [(title, "\n".join(body).strip()) for title, body in items if title]


def extract() -> dict:
    root = checkout()
    items = []
    unparsed = []  # files with content but no items (HTML summaries, prose): listed so nothing drops silently
    for component_dir in sorted((root / "_components").iterdir()):
        guidance = component_dir / "guidance"
        if not guidance.is_dir():
            continue
        files = {p.stem: p for p in guidance.glob("*.md")}
        order = [s for s in SECTION_ORDER if s in files] + sorted(set(files) - set(SECTION_ORDER))
        for section in order:
            path = files[section]
            rel = path.relative_to(root).as_posix()
            parsed = parse_items(path.read_text())
            if not parsed and path.read_text().strip():
                unparsed.append(rel)
            for n, (title, body) in enumerate(parsed, start=1):
                items.append(
                    {
                        "id": f"{component_dir.name}/{section}/{n}",
                        "component": component_dir.name,
                        "section": section,
                        "title": _plain(title).rstrip("."),
                        "text": _plain(body),
                        "source": f"https://github.com/uswds/uswds-site/blob/{COMMIT}/{rel}",
                    }
                )
    return {
        "source": {
            "repo": REPO_URL,
            "commit": COMMIT,
            "license": "CC0 1.0 / US public domain",
            "page": "https://designsystem.digital.gov/components/<component>/",
        },
        "items": items,
        "unparsed": unparsed,
    }


def report() -> str:
    """The classification draft as a review document, grouped by component."""
    guidance = {item["id"]: item for item in json.loads(GUIDANCE_JSON.read_text())["items"]}
    draft = json.loads(CLASSIFICATION_JSON.read_text())
    entries = draft["items"]
    unknown = [e["id"] for e in entries if e["id"] not in guidance]
    if unknown:
        raise SystemExit(f"classification.json has ids that aren't in guidance.json: {unknown}")

    counts = Counter(e["group"] for e in entries)
    commit = json.loads(GUIDANCE_JSON.read_text())["source"]["commit"][:7]
    lines = [
        "# Guidance classification (draft)",
        "",
        f"Source: uswds-site @ `{commit}`. {draft['status']}",
        "",
        f"Classified {len(entries)} of {len(guidance)} guidance items (components: {', '.join(draft['components'])}).",
        "",
        "| Group | Meaning | Items |",
        "|---|---|---|",
        *(f"| `{g}` | {meaning} | {counts.get(g, 0)} |" for g, meaning in GROUPS.items()),
    ]

    def table(title: str, key: str, statuses: dict[str, str]) -> list[str]:
        names = sorted({e[key] for e in entries if e.get(key)}, key=lambda n: (statuses.get(n, ""), n))
        rows = [f"## {title}", "", "| Name | Status | Guidance items |", "|---|---|---|"]
        for name in names:
            ids = ", ".join(f"`{e['id']}`" for e in entries if e.get(key) == name)
            rows.append(f"| `{name}` | {statuses.get(name, '')} | {ids} |")
        return ["", *rows]

    lines += table("Judgment issues (the model's job)", "issue", draft["issue_status"])
    lines += table("Rules (code's job)", "rule", draft["rule_status"])

    for component in draft["components"]:
        lines += [
            "",
            f"## {component}",
            "",
            "| Item | Guidance | Group | Issue or rule | Note |",
            "|---|---|---|---|---|",
        ]
        for e in (e for e in entries if guidance[e["id"]]["component"] == component):
            g = guidance[e["id"]]
            short = g["id"].split("/", 1)[1]
            name = e.get("issue") or e.get("rule")
            lines.append(
                f"| [{short}]({g['source']}) | **{g['title']}** | `{e['group']}` | "
                f"{f'`{name}`' if name else ''} | {e.get('note', '').replace('|', '/')} |"
            )
    return "\n".join(lines) + "\n"


def cite() -> list[str]:
    """Fills each taxonomy issue's `guidance` list from the classification (judgment issues by `issue`,
    rule-catchable issues by `rule`). Returns problems that need a person to look at them."""
    taxonomy = json.loads(TAXONOMY.read_text())
    draft = json.loads(CLASSIFICATION_JSON.read_text())
    problems = []
    for issue in taxonomy["issues"]:
        key = "issue" if issue["category"] == "judgment" else "rule"
        issue["guidance"] = [e["id"] for e in draft["items"] if e.get(key) == issue["id"]]
        if issue["category"] == "judgment" and not issue["guidance"]:
            problems.append(f"judgment issue {issue['id']} has no guidance citation")
    in_taxonomy = {i["id"] for i in taxonomy["issues"]}
    for name, status in draft["issue_status"].items():
        if not status.startswith("dropped") and name not in in_taxonomy:
            problems.append(f"kept issue {name} is missing from taxonomy.json")
        if status.startswith("dropped") and name in in_taxonomy:
            problems.append(f"dropped issue {name} is still in taxonomy.json")
    TAXONOMY.write_text(json.dumps(taxonomy, indent=2, ensure_ascii=False) + "\n")
    return problems


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("command", choices=["extract", "report", "cite"])
    args = parser.parse_args()
    if args.command == "extract":
        data = extract()
        GUIDANCE_JSON.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
        per = Counter(i["component"] for i in data["items"])
        print(f"Wrote {len(data['items'])} items from {len(per)} components to {GUIDANCE_JSON}")
        print(f"Files with content but no items ({len(data['unparsed'])}): {', '.join(data['unparsed'])}")
    elif args.command == "report":
        CLASSIFICATION_MD.write_text(report())
        print(f"Wrote {CLASSIFICATION_MD}")
    else:
        problems = cite()
        print(f"Updated guidance citations in {TAXONOMY}")
        if problems:
            raise SystemExit("Problems:\n" + "\n".join(f"- {p}" for p in problems))


if __name__ == "__main__":
    main()
