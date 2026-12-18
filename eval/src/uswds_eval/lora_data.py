"""Training data for the LoRA reviewer (D25): the train split's judge-confirmed examples as chat turns in the
reviewer's exact format, so the trained model is scored by the same `rag-eval` as the prompted one.

Each example is the reviewer's system prompt (its checks and their USWDS guidance, no worked examples), the
review prompt (page title, heading, markup) and a per-check answer:

- **applies** comes from the label. With `--labels judge` (the default, and the first run's labels): the checks
  the judge confirmed (the planted problem, plus any second problem the judge also found), or none for a clean
  example. With `--labels planted`: the planted problem only, as the worked examples and the scoring use (the
  second run D25 suggests).
- **evidence** is one sentence per check, written by the teacher (Gemma 4 31B, reasoning off) with the answer
  given, so it explains the label rather than deciding it.

    uv run lora-data                    # writes generated/lora/{train,valid}.jsonl
    uv run lora-data --labels planted   # writes generated/lora-planted/{train,valid}.jsonl

Answers are saved as they go (generated/lora-answers.json, or lora-answers-planted.json), so a stopped run loses
nothing. Train shares no
scenario with dev or test (D24); valid is a seeded 10% of train, for watching the loss only.
"""

import argparse
import json
import random
import re

import httpx

from .component_generate import checks_by_component, expected_problems, review_prompt, reviewer_prompt
from .generation import TEACHER, GenerationError, chat
from .paths import GENERATED_DIR

VALID_SHARE = 0.1

EVIDENCE_SYSTEM = """You explain reviews of USWDS components on U.S. government websites. You are given a component's
markup, the problems a reviewer checks for, and the correct answer for each. For each problem, write one short
sentence pointing to what in the markup supports that answer. Quote or name the specific text or element. Never
argue against the given answer."""


def evidence_prompt(item: dict, checks: list[dict], applies: set[str]) -> str:
    listed = "\n".join(
        f"- {c['id']} ({'APPLIES' if c['id'] in applies else 'does not apply'}): {c['problem']}" for c in checks
    )
    ids = "\n".join(f"{c['id']}: <one sentence>" for c in checks)
    return f"""{review_prompt(item)}

Problems and the correct answers:
{listed}

Answer with exactly one line per problem, in this order and format, and nothing else:
{ids}"""


def parse_evidence(text: str, checks: list[dict]) -> dict[str, str]:
    found = {}
    for line in text.strip().splitlines():
        match = re.match(r"\s*[-*]?\s*`?([a-z-]+)`?\s*:\s*(.+)", line)
        if match and match.group(1) in {c["id"] for c in checks}:
            found[match.group(1)] = match.group(2).strip()
    missing = [c["id"] for c in checks if not found.get(c["id"])]
    if missing:
        raise ValueError(f"no evidence for {missing}")
    return found


def applies_labels(item: dict, checks: list[dict], labels: str) -> set[str]:
    """The checks the training answer marks as applying (see --labels)."""
    return set(expected_problems(item, include_judge_extras=labels == "judge")) & {c["id"] for c in checks}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--teacher", default=TEACHER)
    parser.add_argument("--host", default="http://localhost:1234")
    parser.add_argument(
        "--labels",
        choices=("judge", "planted"),
        default="judge",
        help="What applies: every check the judge confirmed (default) or the planted problem only",
    )
    args = parser.parse_args()
    suffix = "" if args.labels == "judge" else f"-{args.labels}"
    answers_json = GENERATED_DIR / f"lora-answers{suffix}.json"
    out_dir = GENERATED_DIR / f"lora{suffix}"

    items = [i for i in json.loads((GENERATED_DIR / "components-train.json").read_text())["items"] if i["valid"]]
    by_component = checks_by_component()
    cache = json.loads(answers_json.read_text()) if answers_json.exists() else {}
    with httpx.Client(base_url=args.host, timeout=900) as client:
        for n, item in enumerate(items, 1):
            if item["id"] in cache:
                continue
            checks = by_component[item["component"]]
            applies = applies_labels(item, checks, args.labels)
            try:
                evidence, seconds, _ = chat(
                    client,
                    args.teacher,
                    EVIDENCE_SYSTEM,
                    evidence_prompt(item, checks, applies),
                    lambda text, checks=checks: parse_evidence(text, checks),
                    0,
                    temperature=0.3,
                    max_tokens=800,
                    reasoning=False,
                )
            except GenerationError as error:
                print(f"[{n}/{len(items)}] {item['id']}: skipped ({error}); rerun to retry", flush=True)
                continue
            cache[item["id"]] = {
                c["id"]: {"evidence": evidence[c["id"]], "applies": c["id"] in applies} for c in checks
            }
            answers_json.write_text(json.dumps(cache, indent=2, ensure_ascii=False) + "\n")
            print(f"[{n}/{len(items)}] {seconds:5.1f}s {item['component']:<9} {sorted(applies)}", flush=True)

    rows = []
    for item in items:
        if item["id"] not in cache:
            continue
        checks = by_component[item["component"]]
        answer = cache[item["id"]]
        rows.append(
            {
                "id": item["id"],
                "messages": [
                    {"role": "system", "content": reviewer_prompt(item["component"], checks)},
                    {"role": "user", "content": review_prompt(item)},
                    # Keys in the schema's order, as constrained decoding produces them at inference.
                    {"role": "assistant", "content": json.dumps({c["id"]: answer[c["id"]] for c in checks})},
                ],
            }
        )
    rng = random.Random("uswds-lora-valid-2026-12-18")
    rng.shuffle(rows)
    n_valid = max(1, round(len(rows) * VALID_SHARE))
    out_dir.mkdir(exist_ok=True)
    for name, part in (("valid", rows[:n_valid]), ("train", rows[n_valid:])):
        (out_dir / f"{name}.jsonl").write_text(
            "".join(json.dumps({"messages": r["messages"]}, ensure_ascii=False) + "\n" for r in part)
        )
    print(f"Wrote {out_dir}: {len(rows) - n_valid} train, {n_valid} valid; {len(items) - len(rows)} missing")


if __name__ == "__main__":
    main()
