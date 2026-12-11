"""The issue types every system is scored against (see eval/taxonomy.json)."""

import json
from dataclasses import dataclass
from functools import cache

from .paths import TAXONOMY

OTHER = "other"


@dataclass(frozen=True)
class Issue:
    id: str
    category: str  # "rule-catchable" or "judgment"
    description: str
    axe: tuple[str, ...]
    extension: tuple[str, ...]
    guidance: tuple[str, ...]  # official USWDS guidance item ids (guidance/guidance.json)


@cache
def issues() -> dict[str, Issue]:
    data = json.loads(TAXONOMY.read_text())
    return {
        item["id"]: Issue(
            id=item["id"],
            category=item["category"],
            description=item["description"],
            axe=tuple(item["axe"]),
            extension=tuple(item["extension"]),
            guidance=tuple(item.get("guidance", [])),
        )
        for item in data["issues"]
    }


def issue_for_tool_rule(tool: str, rule_id: str) -> str:
    """Maps an axe or extension rule id to a taxonomy issue id, or OTHER if it has none."""
    for issue in issues().values():
        if rule_id in getattr(issue, tool):
            return issue.id
    return OTHER
