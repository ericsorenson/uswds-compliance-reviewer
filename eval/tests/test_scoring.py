"""Tests for the code that produces the headline numbers: answer parsing, voting, and scoring."""

import json

import pytest

from uswds_eval.paths import EVAL_DIR, GENERATED_DIR
from uswds_eval.rag_eval import score
from uswds_eval.reviewer import expected_problems, majority, parse_answer, reviewer_problems

CHECKS = [{"id": "button-for-navigation"}, {"id": "button-label-unclear"}]


def answer(**applies: bool) -> dict:
    return {check: {"evidence": "...", "applies": value} for check, value in applies.items()}


# parse_answer


def test_parse_answer_reads_a_plain_object():
    raw = json.dumps(answer(**{"button-for-navigation": True, "button-label-unclear": False}))
    assert reviewer_problems(parse_answer(raw, CHECKS)) == ["button-for-navigation"]


def test_parse_answer_accepts_a_code_fence():
    body = json.dumps(answer(**{"button-for-navigation": False, "button-label-unclear": True}))
    assert reviewer_problems(parse_answer(f"Here you go:\n```json\n{body}\n```", CHECKS)) == ["button-label-unclear"]


def test_parse_answer_rejects_a_missing_check():
    with pytest.raises(ValueError, match="missing checks"):
        parse_answer(json.dumps(answer(**{"button-for-navigation": True})), CHECKS)


def test_parse_answer_rejects_a_non_object():
    with pytest.raises(ValueError, match="not a JSON object"):
        parse_answer("[]", CHECKS)


def test_parse_answer_rejects_invalid_json():
    with pytest.raises(json.JSONDecodeError):
        parse_answer("not json", CHECKS)


# reviewer_problems


def test_reviewer_problems_reads_both_answer_shapes():
    assert reviewer_problems({"problems": ["card-misused"]}) == ["card-misused"]
    assert reviewer_problems(answer(**{"a": True, "b": False})) == ["a"]


def test_reviewer_problems_needs_applies_to_be_true_not_truthy():
    assert reviewer_problems({"a": {"applies": "true"}, "b": {"applies": 1}}) == []


# majority


def test_majority_keeps_problems_more_than_half_report():
    votes = [
        answer(**{"button-for-navigation": True, "button-label-unclear": True}),
        answer(**{"button-for-navigation": True, "button-label-unclear": False}),
        answer(**{"button-for-navigation": True, "button-label-unclear": True}),
        answer(**{"button-for-navigation": False, "button-label-unclear": False}),
        answer(**{"button-for-navigation": False, "button-label-unclear": False}),
    ]
    assert majority(votes, CHECKS, votes=5) == ["button-for-navigation"]


def test_majority_needs_more_than_half_not_half():
    votes = [answer(**{"button-for-navigation": True}), answer(**{"button-for-navigation": False})]
    assert majority(votes, CHECKS, votes=2) == []


def test_majority_counts_failed_votes_as_reporting_nothing():
    # 3 of 5 votes failed; the 2 that answered both report the problem, which is not a majority of 5.
    votes = [answer(**{"button-for-navigation": True})] * 2
    assert majority(votes, CHECKS, votes=5) == []


def test_majority_ignores_unknown_checks_and_repeats():
    votes = [{"problems": ["made-up-check", "button-label-unclear", "button-label-unclear"]}]
    assert majority(votes, CHECKS, votes=1) == ["button-label-unclear"]


def test_majority_returns_problems_in_check_order():
    votes = [{"problems": ["button-label-unclear", "button-for-navigation"]}]
    assert majority(votes, CHECKS, votes=1) == ["button-for-navigation", "button-label-unclear"]


# expected_problems


def test_expected_problems_is_the_planted_check_or_nothing():
    assert expected_problems({"check": "card-misused", "judge": {"problems": ["card-misused", "x"]}}) == [
        "card-misused"
    ]
    assert expected_problems({"check": None, "judge": {"problems": []}}) == []


def test_expected_problems_can_add_the_judges_extras():
    item = {"check": "card-misused", "judge": {"problems": ["z", "card-misused", "a"]}}
    assert expected_problems(item, include_judge_extras=True) == ["card-misused", "a", "z"]


# score


def item(id: str, component: str, check: str | None) -> dict:
    return {"id": id, "component": component, "check": check}


def result(id: str, problems: list[str] | None, seconds: float = 1.0, error: str | None = None) -> dict:
    return {"id": id, "problems": problems, "seconds": seconds, "error": error}


def test_score_counts_found_clean_and_extra_findings():
    items = [
        item("p1", "button", "button-for-navigation"),  # found, plus an extra finding
        item("p2", "button", "button-label-unclear"),  # missed
        item("c1", "link", None),  # left alone
        item("c2", "link", None),  # false alarm
    ]
    results = [
        result("p1", ["button-for-navigation", "button-label-unclear"], 1.0),
        result("p2", [], 3.0),
        result("c1", [], 2.0),
        result("c2", ["vague-link-text"], 4.0),
    ]
    summary = score(items, results)
    assert summary["recall"] == "1/2"
    assert summary["clean_accuracy"] == "1/2"
    assert summary["planted_with_extra_findings"] == 1
    assert summary["errors"] == 0
    assert summary["median_seconds"] == 3.0
    assert summary["recall_by_check"] == {"button/button-for-navigation": "1/1", "button/button-label-unclear": "0/1"}
    assert summary["clean_by_component"] == {"link": "1/2"}


def test_score_does_not_count_a_failed_clean_example_as_left_alone():
    summary = score([item("c1", "card", None)], [result("c1", None, error="timeout")])
    assert summary["clean_accuracy"] == "0/1"
    assert summary["errors"] == 1


# The committed results


BASELINES = sorted((EVAL_DIR / "baselines").glob("rag-*.json"))


@pytest.mark.parametrize("path", BASELINES, ids=lambda p: p.stem)
def test_committed_results_rescore_to_their_stored_summary(path):
    """Every result file the docs cite still scores to the summary saved with it."""
    run = json.loads(path.read_text())
    items = json.loads((GENERATED_DIR / f"components-{run['split']}.json").read_text())["items"]
    items = [i for i in items if i["valid"]]
    assert score(items, run["results"]) == run["summary"]


def test_the_shipped_result_is_the_one_the_docs_cite():
    run = json.loads((EVAL_DIR / "baselines" / "rag-test-ollama-qwen3.5-4b-per-check-examples.json").read_text())
    assert (run["summary"]["recall"], run["summary"]["clean_accuracy"]) == ("45/46", "30/32")
