"""Issue-level scoring: did a system report the labeled issue, and what else did it report?

Historical (D8): part of the feasibility harness (`uv run feasibility`), whose results in feasibility/results/ the
decision log cites. Not part of the current pipeline (docs/DEPLOYMENT.md).
"""

import statistics
from dataclasses import dataclass

from .cases import Case
from .systems import Result
from .taxonomy import issues


@dataclass
class Score:
    system: str
    caught: dict[str, int]  # category -> expected issues detected
    total: dict[str, int]  # category -> expected issues
    false_positives: int  # reported issue ids that weren't labeled on the case
    clean_cases_flagged: int  # correct snippets where the system reported anything
    clean_cases: int
    errors: int
    median_latency_s: float

    def recall(self, category: str) -> float:
        return self.caught[category] / self.total[category] if self.total[category] else 0.0

    @property
    def precision(self) -> float:
        tp = sum(self.caught.values())
        return tp / (tp + self.false_positives) if tp + self.false_positives else 0.0


def score(system: str, cases: list[Case], results: list[Result]) -> Score:
    by_id = {r.case_id: r for r in results}
    categories = {i.category for i in issues().values()}
    caught = dict.fromkeys(categories, 0)
    total = dict.fromkeys(categories, 0)
    false_positives = clean_flagged = clean = 0
    for case in cases:
        detected = by_id[case.id].detected
        for issue_id in case.expected:
            category = issues()[issue_id].category
            total[category] += 1
            caught[category] += issue_id in detected
        false_positives += len(detected - case.expected)
        if not case.expected:
            clean += 1
            clean_flagged += bool(detected)
    return Score(
        system=system,
        caught=caught,
        total=total,
        false_positives=false_positives,
        clean_cases_flagged=clean_flagged,
        clean_cases=clean,
        errors=sum(r.error is not None for r in results),
        median_latency_s=statistics.median(r.latency_s for r in results),
    )


def summary_table(scores: list[Score]) -> str:
    header = (
        "| System | Rule-catchable recall | Judgment recall | Precision | False positives "
        "| Clean cases flagged | Errors | Median latency |\n"
        "|---|---|---|---|---|---|---|---|"
    )
    rows = [
        f"| {s.system} "
        f"| {s.caught['rule-catchable']}/{s.total['rule-catchable']} ({s.recall('rule-catchable'):.0%}) "
        f"| {s.caught['judgment']}/{s.total['judgment']} ({s.recall('judgment'):.0%}) "
        f"| {s.precision:.0%} | {s.false_positives} "
        f"| {s.clean_cases_flagged}/{s.clean_cases} | {s.errors} | {s.median_latency_s:.2f}s |"
        for s in scores
    ]
    return "\n".join([header, *rows])


def per_case_table(cases: list[Case], all_results: dict[str, list[Result]]) -> str:
    """One row per case: what each system detected (✓ caught, + extra ids, ✗ missed)."""
    systems = list(all_results)
    lines = [
        "| Case | Expected | " + " | ".join(systems) + " |",
        "|---|---|" + "---|" * len(systems),
    ]
    for case in cases:
        cells = []
        for system in systems:
            result = next(r for r in all_results[system] if r.case_id == case.id)
            if result.error:
                cells.append(f"error: {result.error}")
                continue
            hit = "✓" if case.expected and case.expected <= result.detected else ("✗" if case.expected else "")
            extra = sorted(result.detected - case.expected)
            cells.append(" ".join(filter(None, [hit, *(f"+{e}" for e in extra)])) or "-")
        expected = ", ".join(sorted(case.expected)) or "(none)"
        lines.append(f"| {case.id} | {expected} | " + " | ".join(cells) + " |")
    return "\n".join(lines)
