"""Test cases: small HTML snippets labeled with the taxonomy issues they contain.

Historical (D8): part of the feasibility harness (`uv run feasibility`), whose results in feasibility/results/ the
decision log cites. Not part of the current pipeline (docs/DEPLOYMENT.md).
"""

import json
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Case:
    id: str
    html: str
    expected: frozenset[str]


def load_cases(cases_json: Path) -> list[Case]:
    data = json.loads(cases_json.read_text())
    return [
        Case(
            id=item["id"],
            html=(cases_json.parent / item["file"]).read_text(),
            expected=frozenset(item["expected"]),
        )
        for item in data["cases"]
    ]


def page_html(snippet: str) -> str:
    """Wraps a snippet in a minimal valid page, so page-level checks (lang, title, main, h1) pass."""
    return f"""<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Snippet under test</title></head>
<body>
<main class="grid-container">
<h1>Snippet under test</h1>
{snippet}
</main>
</body>
</html>"""
