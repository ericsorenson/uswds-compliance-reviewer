"""The common shape every system under test returns for one case.

Historical (D8): part of the feasibility harness (`uv run feasibility`), whose results in feasibility/results/ the
decision log cites. Not part of the current pipeline (docs/DEPLOYMENT.md).
"""

from dataclasses import dataclass, field
from typing import Any, Protocol

from .cases import Case


@dataclass
class Result:
    case_id: str
    detected: set[str]  # taxonomy issue ids, possibly including "other"
    raw: Any  # the system's own output, kept for inspection
    latency_s: float
    error: str | None = None  # set when the system failed or returned unusable output
    extra: dict[str, Any] = field(default_factory=dict)


class System(Protocol):
    name: str

    def run(self, case: Case) -> Result: ...
